/**
 * The door for tools on their own address (worker/tool.ts): the real Hub on in-memory SQLite and a
 * stand-in for Claude. What a phone may ask, what it costs, and what gets counted.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/tool-door.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { FREE_TOOLS } from "../worker/aiFree";
import { eventReport } from "../worker/events";
import { Handoff } from "../worker/handoff";
import { Hub } from "../worker/hub";
import { allowance } from "../worker/membership";
import { oopsReport } from "../worker/oops";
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
const written = () => Number((db.prepare("SELECT SUM(n) AS n FROM ai_daily").get() as { n: number | null }).n ?? 0);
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
/** How long the door waited for each, in milliseconds. */
const waited: number[] = [];
const timeout = AbortSignal.timeout.bind(AbortSignal);
AbortSignal.timeout = (ms) => (waited.push(ms), timeout(ms));
const usage = { input_tokens: 1000, output_tokens: 400 };
const says = (text: string, stop_reason = "end_turn") => () => Response.json({ stop_reason, content: [{ type: "thinking", thinking: "" }, { type: "text", text }], usage });
const schema = { type: "object", properties: { line: { type: "string" } }, required: ["line"], additionalProperties: false };
const ask = { system: "Write a line.", content: "tea", schema, maxTokens: 9000 };

const req = async (path: string, body: unknown, token = "") => (await hub.call({ method: "POST", path, body, token, device: "phone-0001", ip: "192.0.2.9" })).json as Record<string, string>;
const verify = async (email: string) => req("/auth/verify", { email, code: (await req("/auth/code", { email, lang: "en" })).dev });
/** A new account, signed in. */
const signUp = async (email: string, name: string, phone: string) => {
  const { ticket } = await verify(email);
  const { token } = await req("/auth/signup", { ticket, name, phone, city: "Vancouver", gender: "private", bio: "", agree: true, adult: true });
  assert.ok(token);
  return token;
};

try {
  // ---------- whose AI it is: the members' ----------
  {
    const email = "ann@example.test";
    const token = await signUp(email, "Ann", "+1 604 555 0199");
    const id = String((db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string }).id);
    for (const nobody of ["phone-0", ""]) assert.deepEqual(await door.aiOpen(nobody), { off: "limit" });
    assert.deepEqual(await door.aiOpen("phone-0", token), { off: "limit" });
    assert.deepEqual(await door.aiOpen("phone-0", "not-a-session-not-a-session"), { off: "signin" });

    // from an address of its own, where the sign-in never goes: a code brought back, traded for a pass
    const nonce = "tea-house_nonce-0123456789";
    const bring = async () => (await req("/handoff", { aud: "jian", nonce }, token)).code;
    assert.deepEqual(await door.aiPass(await bring(), nonce, "jian"), { off: "limit" });

    db.prepare("INSERT INTO members (uid, tier, until, since, source, note, by) SELECT id, 'life', NULL, 0, 'admin', '', '' FROM users WHERE email = ?").run(email);
    const hers = await door.aiOpen("phone-0", token);
    assert.ok("turn" in hers);
    assert.deepEqual(await door.aiClose(hers.turn, [], true), { left: null });
    console.log("ok   Only a member's sign-in opens it: a phone alone, or an account that isn't a member's, gets the way to membership.");

    const code = await bring();
    assert.deepEqual(await door.aiPass(code, "somebody-elses_nonce-0123", "jian"), { off: "signin" });
    assert.deepEqual(await door.aiPass(code, nonce, "jian"), { off: "signin" });
    const got = await door.aiPass(await bring(), nonce, "jian");
    assert.ok("pass" in got);
    const told: unknown[] = [got];
    for (let i = 0; i < 2; i++) {
      const again = await door.aiOpen("", got.pass);
      assert.ok("turn" in again);
      const closed = await door.aiClose(again.turn, [], true);
      assert.deepEqual(closed, { left: null });
      told.push(again, closed);
    }
    console.log("ok   A member's code is traded, once and by the browser it was made for, for a pass that opens it all day.");
    assert.equal(await new Handoff({} as never, { HUB: { idFromName: () => "hub", get: () => hub } } as never).redeem(await bring(), "jian"), null);
    assert.ok(id && !JSON.stringify(told).includes(id));
    console.log("ok   The tool is never told whose it is, not even at the door where MoneyLens learns it.");

    assert.equal((await hub.call({ method: "GET", path: "/me", body: {}, token: got.pass, device: "phone-0001", ip: "192.0.2.9" })).status, 401);
    assert.deepEqual(await hub.aiSceneOpen({ token: got.pass, device: "phone-0001" }), { off: "limit" });
    console.log("ok   A pass is no sign-in: anywhere but at this door it is nobody's.");

    db.prepare("DELETE FROM members").run();
    assert.deepEqual(await door.aiOpen("", got.pass), { off: "limit" });
    db.prepare("UPDATE users SET banned = 1").run();
    assert.deepEqual(await door.aiOpen("", got.pass), { off: "signin" });
    db.prepare("UPDATE users SET banned = 0").run();
    await req("/auth/logout", {}, token);
    assert.deepEqual(await door.aiOpen("", got.pass), { off: "signin" });
    console.log("ok   It opens nothing once the membership is over, the account is stopped, or it has signed out.");

    // two phones: the second signs the first one out while something is being written for its pass
    db.prepare("INSERT INTO members (uid, tier, until, since, source, note, by) VALUES (?, 'life', NULL, 0, 'admin', '', '')").run(id);
    const [first, second] = [(await verify(email)).token, (await verify(email)).token];
    const pass = await door.aiPass((await req("/handoff", { aud: "jian", nonce }, first)).code, nonce, "jian");
    assert.ok("pass" in pass);
    const open = await door.aiOpen("", pass.pass);
    assert.ok("turn" in open);
    assert.equal((await hub.call({ method: "POST", path: "/me/sessions/others", body: {}, token: second, device: "phone-0002", ip: "192.0.2.9" })).status, 200);
    assert.deepEqual(await door.aiOpen("", pass.pass), { off: "signin" });
    const before = [spent(), written()];
    assert.deepEqual(await door.aiClose(open.turn, [usage], true), { off: "error" });
    assert.deepEqual([spent() - before[0], written() - before[1]], [300, 0]);
    db.prepare("DELETE FROM ai_spend").run();
    console.log("ok   退出其他手机 ends the passes too; what was being written then is paid for all the same.");
  }

  // ---------- a tool that has some for everybody (worker/aiFree.ts) ----------
  {
    // (the month's money is Steve's to say)
    assert.deepEqual(FREE_TOOLS, { jian: { net: 60, atOnce: 10, dayUsd: 0.5, usd: 5 } });
    const { net, atOnce, dayUsd, usd } = FREE_TOOLS.jian;
    const home = { tool: "jian", ip: "192.0.2.77" }, next = { tool: "jian", ip: "2001:db8:1:2" };
    const PURSE = "LIKE 'jian@____-__'", TODAY = "LIKE 'jian@____-__-__'";
    const micro = (which: string) => Number((db.prepare(`SELECT SUM(micro_usd) AS n FROM ai_spend WHERE month ${which}`).get() as { n: number | null }).n ?? 0);
    /** What has been spent: by everybody here this month, by whoever isn't a member this month, and today. */
    const books = () => [micro("NOT LIKE '%@%'"), micro(PURSE), micro(TODAY)];
    const leave = (which: string, part: number, micro: number) => assert.equal(db.prepare(`UPDATE ai_spend SET micro_usd = ? WHERE month ${which}`).run(part * 1_000_000 - micro).changes, 1);
    const have = async (session: string, free: typeof home, at = door) => {
      const got = await at.aiOpen("", session, free);
      assert.ok("turn" in got, JSON.stringify(got));
      return got.turn;
    };
    const now = Date.now;
    const later = async (ms: number, what: () => Promise<unknown>) => {
      Date.now = () => now() + ms;
      try {
        await what();
      } finally {
        Date.now = now;
      }
    };
    let asked = 0;
    const free = async (session = "", from = home) => {
      const turn = await have(session, from);
      if (from === home) asked++;
      // (it says that it is one of the free ones, and nothing of what was brought)
      assert.deepEqual([turn.phone, turn.session], ["", ""]);
      assert.match(turn.free!, /^jian:[0-9a-f-]{36}$/);
      return turn;
    };

    const before = written();
    // two people on one network, at once
    const [one, two] = [await free(), await free()];
    assert.deepEqual(await door.aiClose(one, [usage, usage], true), { left: null });
    assert.deepEqual([...books(), written() - before], [600, 600, 600, 1]);
    assert.deepEqual(await door.aiClose(two, [usage, undefined], false), { off: "error" });
    assert.deepEqual([...books(), written() - before], [900, 900, 900, 1]);
    for (const tool of ["teahouse", "constructor", ""]) assert.deepEqual(await door.aiOpen("", "", { tool, ip: home.ip }), { off: "limit" });
    console.log("ok   Where a tool has some for everybody, nobody signs in for one; it costs the month, and the tool's own part of it and of the day.");

    // a sign-in that is over, and an account that isn't a member's: one of these, and nobody's use
    const ben = await signUp("ben@example.test", "Ben", "+1 604 555 0142");
    for (const session of ["not-a-session-not-a-session", ben]) await door.aiClose(await free(session), [], true);
    assert.deepEqual(db.prepare("SELECT * FROM uses").all(), []);
    db.prepare("INSERT INTO members (uid, tier, until, since, source, note, by) SELECT id, 'life', NULL, 0, 'admin', '', '' FROM users WHERE name = 'Ben'").run();
    // a member's stays a member's, whatever network it comes from
    const theirs = async () => {
      const was = books();
      const turn = await have(ben, home);
      assert.deepEqual(turn, { phone: "", session: ben });
      // (one at a time, and the second isn't one of the free ones)
      assert.deepEqual(await door.aiOpen("", ben, home), { off: "error" });
      assert.deepEqual(await door.aiClose(turn, [usage], true), { left: null });
      assert.deepEqual(books().map((n, i) => n - was[i]), [300, 0, 0]);
    };
    await theirs();
    console.log("ok   Whoever may not have a member's turn has one of those, and a member's never comes out of them.");

    while (asked < net) await door.aiClose(await free(), [], true);
    assert.deepEqual(await door.aiOpen("", "", home), { off: "day" });
    assert.deepEqual(await door.aiOpen("", "not-a-session-not-a-session", home), { off: "day" });
    await door.aiClose(await free("", next), [], true);
    await theirs();
    await later(86_400_000, async () => door.aiClose(await have("", home), [], true));
    console.log("ok   One network has so many a day; the next one has its own, members go on, and tomorrow it starts again.");

    // a crowd: so many are out at once, whoever they are, and a member's turn isn't one of them
    const member = await have(ben, home), out = [];
    for (let i = 0; i < atOnce; i++) out.push(await have("", { tool: "jian", ip: `198.51.100.${i}` }));
    assert.deepEqual(await door.aiOpen("", "", next), { off: "error" });
    await door.aiClose(member, [], true);
    await theirs();
    await door.aiClose(out.pop()!, [], true);
    out.push(await have("", next));
    assert.deepEqual(await door.aiOpen("", "", next), { off: "error" });
    // one that never comes back keeps its place for a minute: longer than any asking takes
    await later(59_000, async () => assert.deepEqual(await door.aiOpen("", "", next), { off: "error" }));
    await later(61_000, async () => out.push(await have("", next)));
    for (const turn of out) await door.aiClose(turn, [], true);
    console.log("ok   Only so many are out at once, and members have their turns beside them.");

    // the last of a part's money: the one that is out holds back all that it may cost, two of the longest tries, and then it is spent
    const longest = { input_tokens: 3000, output_tokens: 6000 };
    for (const [which, part, off] of [[TODAY, dayUsd, "day"], [PURSE, usd, "month"]] as const) {
      leave(which, part, 6600);
      const last = await free("", next);
      assert.deepEqual(await door.aiOpen("", "", next), { off: "error" });
      await theirs();
      assert.deepEqual(await door.aiClose(last, [longest, longest], true), { left: null });
      assert.equal(micro(which), part * 1_000_000);
      for (const from of [home, next]) assert.deepEqual(await door.aiOpen("", "", from), { off });
      await theirs();
      if (off === "month") break;
      // a hub that has slept forgets which network had how many, and not what was spent
      const slept = new Hub({ ...ctx, storage: { ...ctx.storage, sql: { ...ctx.storage.sql } } } as never, env);
      await ready;
      const woken = new Tool({} as never, { ...env, HUB: { idFromName: () => "hub", get: () => slept } } as never);
      assert.deepEqual(await woken.aiOpen("", "", home), { off });
      await later(86_400_000, async () => woken.aiClose(await have("", home, woken), [], true));
      leave(TODAY, dayUsd, 100_000);
      await woken.aiClose(await have("", home, woken), [], true);
    }
    console.log("ok   All of them together spend no more than their part of the day and of the month, also when the hub has slept, and members go on past it.");

    db.prepare("DELETE FROM ai_spend WHERE month LIKE 'jian@%'").run();
    const site = hub as unknown as { paused: boolean };
    site.paused = true;
    assert.deepEqual(await door.aiOpen("", "", next), { off: "error" });
    site.paused = false;
    db.prepare("UPDATE ai_spend SET micro_usd = 20000000").run();
    assert.deepEqual(await door.aiOpen("", "", next), { off: "cap" });
    db.prepare("DELETE FROM ai_spend").run();
    const kept = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t) => JSON.stringify(db.prepare(`SELECT * FROM "${(t as { name: string }).name}"`).all()));
    assert.ok(!kept.some((rows) => rows.includes(home.ip) || rows.includes(next.ip)));
    console.log("ok   None while the site is paused or its month is spent, and no address is stored anywhere.");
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
  assert.deepEqual(sent[0].body.thinking, { type: "disabled" });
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

  {
    answer = says('{"line":"Tea."}');
    const sends = async (more: Partial<Parameters<typeof door.aiAsk>[0]>) => {
      assert.deepEqual(await door.aiAsk({ ...ask, ...more }), { value: { line: "Tea." }, usage });
      const { thinking, max_tokens } = sent.at(-1)!.body;
      return [(thinking as { type: string }).type, max_tokens, waited.at(-1)];
    };
    assert.deepEqual(await sends({}), ["disabled", 1500, 15_000]);
    assert.deepEqual(await sends({ think: true }), ["adaptive", 6000, 27_000]);
    assert.deepEqual(await sends({ think: true, maxTokens: 4000, ms: 9_000 }), ["adaptive", 4000, 9_000]);
    // it never waits longer than it would by itself
    for (const ms of [90_000, 0, -1, Number.NaN]) assert.deepEqual(await sends({ think: true, ms }), ["adaptive", 6000, 27_000], String(ms));
    assert.deepEqual(await sends({ ms: 90_000 }), ["disabled", 1500, 15_000]);

    // still being written when time ran out: nobody says what it cost, so it counts as the most it can have
    answer = () => new Promise((_, no) => setTimeout(() => no(new Error("aborted")), 60));
    const turn = await door.aiOpen("phone-1"), before = spent();
    assert.ok("turn" in turn);
    const late = await door.aiAsk({ ...ask, think: true, ms: 20 });
    assert.deepEqual(late, { off: "timeout", usage: { output_tokens: 6000 } });
    await door.aiClose(turn.turn, [late.usage], false);
    assert.equal(spent(), before + 6000 * 0.5);
  }
  console.log("ok   A tool may have Claude think first, for longer and for more, up to the door's own limits; one that runs out of time is counted too.");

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

  const broke = { m: "TypeError: x is not a function", s: "at /assets/app-0a1b2c3d.js:1:23", w: "teahouse/cup", b: "iOS 18 WeChat 8", v: "0a1b2c3d" };
  for (const k of ["error", "error", "spill"]) await door.oops(ip, { ...broke, k });
  const { problems } = oopsReport(ctx.storage.sql as never, Date.now());
  assert.deepEqual(problems.map((p) => [p.k, p.m, p.s, p.w, p.b, p.v]), [["error", broke.m, broke.s, { "teahouse/cup": 2 }, { "iOS 18 WeChat 8": 2 }, { "0a1b2c3d": 2 }]]);
  console.log("ok   A tool's page that broke is in the back office's list, like the site's own.");

  db.prepare("INSERT INTO events VALUES (date('now', '-300 days'), 'step', 'teahouse-poured', 'one', 'wx', 5)").run();
  assert.deepEqual(eventReport(ctx.storage.sql as never, "14", Date.now()).steps, [{ i: "other", n: 1 }, { i: "teahouse-poured", n: 7 }]);
  console.log("ok   The owner sees each step's whole count, however long ago.");
} finally {
  globalThis.fetch = real;
  db.close();
}
