/**
 * The door for tools on their own address (worker/tool.ts): the real Hub on in-memory SQLite and a
 * stand-in for Claude. What a phone may ask, what it costs, and what gets counted.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/tool-door.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { eventReport } from "../worker/events";
import { Hub } from "../worker/hub";
import { allowance } from "../worker/membership";
import { Tool } from "../worker/tool";

const db = new DatabaseSync(":memory:");
let ready: Promise<unknown>;
const ctx = {
  storage: {
    sql: {
      exec(query: string, ...args: SQLInputValue[]) {
        if (!args.length && /;\s*\S/.test(query)) return db.exec(query);
        const rows = db.prepare(query).all(...args).map((row) => ({ ...row }));
        return { one: () => rows[0], toArray: () => rows, [Symbol.iterator]: () => rows[Symbol.iterator]() };
      },
    },
    getAlarm: async () => null,
  },
  blockConcurrencyWhile: (f: () => Promise<unknown>) => (ready = f()),
  getWebSockets: () => [],
};
const env = { DEV_SHOW_CODES: "1", MASTER_EMAIL: "owner@example.test", ANTHROPIC_API_KEY: "test-key", AI_MONTHLY_CAP_USD: "" };
const hub = new Hub(ctx as never, env);
await ready!;
const door = new Tool({} as never, { ...env, HUB: { idFromName: () => "hub", get: () => hub } } as never);

const spent = () => Number((db.prepare("SELECT SUM(micro_usd) AS n FROM ai_spend").get() as { n: number | null }).n ?? 0);
const counted = () => db.prepare("SELECT e, i, m, s, n FROM events ORDER BY e, i").all().map((r) => ({ ...r }));

type Sent = { url: string; headers: Headers; body: Record<string, unknown> };
const sent: Sent[] = [];
let answer: () => Response | Promise<Response> = () => Response.json({});
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  sent.push({ url: req.url, headers: req.headers, body: (await req.json()) as Record<string, unknown> });
  return answer();
};
const usage = { input_tokens: 1000, output_tokens: 400 };
const says = (text: string, stop_reason = "end_turn") => () => Response.json({ stop_reason, content: [{ type: "thinking", thinking: "" }, { type: "text", text }], usage });
const schema = { type: "object", properties: { line: { type: "string" } }, required: ["line"], additionalProperties: false };
const ask = { system: "Write a line.", content: "tea", schema, maxTokens: 9000 };

try {
  // ---------- whose AI it is: the members' ----------
  {
    const req = async (path: string, body: unknown, token = "") => (await hub.call({ method: "POST", path, body, token, device: "phone-0001", ip: "192.0.2.9" })).json as Record<string, string>;
    const email = "ann@example.test";
    const { dev } = await req("/auth/code", { email, lang: "en" });
    const { ticket } = await req("/auth/verify", { email, code: dev });
    const { token } = await req("/auth/signup", { ticket, name: "Ann", phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", agree: true, adult: true });
    assert.ok(token);
    assert.deepEqual(await door.aiOpen("phone-0"), { off: "limit" });
    assert.deepEqual(await door.aiOpen("phone-0", "not-a-session"), { off: "limit" });
    assert.deepEqual(await door.aiOpen("phone-0", token), { off: "limit" });
    db.prepare("INSERT INTO members (uid, tier, until, since, source, note, by) SELECT id, 'life', NULL, 0, 'admin', '', '' FROM users WHERE email = ?").run(email);
    const hers = await door.aiOpen("phone-0", token);
    assert.ok("turn" in hers);
    assert.deepEqual(await door.aiClose(hers.turn, [], true), { left: null });
    console.log("ok   Only a member's sign-in opens it: a phone alone, or an account that isn't a member's, gets the way to membership.");
  }

  // (from here on three free ones a day, to see them counted)
  allowance.free = 3;
  const open = await door.aiOpen("phone-1");
  assert.ok("turn" in open);
  // (one at a time for a phone)
  assert.deepEqual(await door.aiOpen("phone-1"), { off: "error" });
  answer = says('{"line":"Tea first."}');
  const got = await door.aiAsk(ask);
  assert.deepEqual(got, { value: { line: "Tea first." }, usage });
  assert.equal(sent[0].url, "https://api.anthropic.com/v1/messages");
  assert.equal(sent[0].headers.get("x-api-key"), "test-key");
  assert.equal(sent[0].body.model, "claude-haiku-5-5");
  assert.equal(sent[0].body.max_tokens, 1500);
  assert.deepEqual(sent[0].body.output_config, { effort: "medium", format: { type: "json_schema", schema } });
  assert.deepEqual(await door.aiClose(open.turn, [got.usage], true), { left: 2 });
  assert.equal(spent(), 1000 * 0.1 + 400 * 0.5);
  console.log("ok   A tool asks with its own words and shape; the site's key, model and limit are the door's.");

  for (const [what, make] of [
    ["a refusal", says("", "refusal")],
    ["an answer cut short", says('{"line":"Tea', "max_tokens")],
    ["something that isn't JSON", says("Tea first.")],
  ] as const) {
    answer = make;
    const before = spent();
    const turn = await door.aiOpen("phone-1");
    assert.ok("turn" in turn, what);
    const bad = await door.aiAsk(ask);
    assert.deepEqual(bad, { off: "error", usage }, what);
    assert.deepEqual(await door.aiClose(turn.turn, [bad.usage], false), { off: "error" }, what);
    assert.equal(spent(), before + 300, what);
  }
  answer = () => new Response("busy", { status: 529 });
  assert.deepEqual(await door.aiAsk(ask), { off: "error" });
  answer = () => Promise.reject(new Error("no network"));
  assert.deepEqual(await door.aiAsk(ask), { off: "error", usage: undefined });
  console.log("ok   What can't be shown still counts toward the month, and never toward the phone's three.");

  answer = says('{"line":"Tea."}');
  for (const left of [1, 0]) {
    const o = await door.aiOpen("phone-1");
    assert.ok("turn" in o);
    assert.deepEqual(await door.aiClose(o.turn, [usage], true), { left });
  }
  assert.deepEqual(await door.aiOpen("phone-1"), { off: "limit" });
  assert.ok("turn" in (await door.aiOpen("phone-2")));
  assert.deepEqual(await door.aiOpen("not a name"), { off: "error" });
  console.log("ok   Three a day for a phone; another phone has its own.");

  db.prepare("UPDATE ai_spend SET micro_usd = 20000000").run();
  assert.deepEqual(await door.aiOpen("phone-3"), { off: "cap" });
  const bare = new Tool({} as never, { HUB: { idFromName: () => "hub", get: () => hub } } as never);
  const calls = sent.length;
  assert.deepEqual(await bare.aiAsk(ask), { off: "key" });
  assert.equal(sent.length, calls);
  console.log("ok   At the month's cap, or without a key, nobody is asked.");

  const ip = "192.0.2.1";
  await door.count(ip, { e: "visit", i: "teahouse", m: "-", s: "wx" });
  await door.count(ip, { e: "step", i: "teahouse-poured", m: "one", s: "wx" });
  await door.count(ip, { e: "step", i: "teahouse-poured", m: "one", s: "wx" });
  await door.count(ip, { e: "step", i: "Not A Name", m: "one", s: "wx" });
  await door.count(ip, { e: "spill", i: "teahouse", m: "one", s: "wx" });
  // from a page, straight to the counter: a step isn't one of its events, and a visit goes by the site's paths
  const page = (body: unknown) => hub.call({ method: "POST", path: "/ev", body, token: "", device: "", ip });
  assert.equal((await page({ e: "step", i: "teahouse-poured", m: "one", s: "wx" })).status, 204);
  assert.equal((await page({ e: "visit", i: "teahouse", m: "-", s: "wx" })).status, 204);
  assert.deepEqual(counted(), [
    { e: "step", i: "other", m: "one", s: "wx", n: 1 },
    { e: "step", i: "teahouse-poured", m: "one", s: "wx", n: 2 },
    { e: "visit", i: "other", m: "-", s: "wx", n: 1 },
    { e: "visit", i: "teahouse", m: "-", s: "wx", n: 1 },
  ]);
  console.log("ok   Steps and a tool's own visits are counted through the door, and only through it.");

  db.prepare("INSERT INTO events VALUES (date('now', '-300 days'), 'step', 'teahouse-poured', 'one', 'wx', 5)").run();
  assert.deepEqual(eventReport(ctx.storage.sql as never, "14", Date.now()).steps, [{ i: "other", n: 1 }, { i: "teahouse-poured", n: 7 }]);
  console.log("ok   The owner sees each step's whole count, however long ago.");
} finally {
  globalThis.fetch = real;
  db.close();
}
