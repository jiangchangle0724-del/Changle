/**
 * The recap poster's AI line (grow-C12): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-line.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const usage = { input_tokens: 100, output_tokens: 40 };
const write = (input: unknown) => Response.json({ content: [{ type: "tool_use", name: "write_line", input }], usage });
const good = { zh: "{A} 今晚喝了 5 次，酒神就是你", en: "{A} drank 5 times tonight. Crown them." };
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => write(good);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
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
const env = { DEV_SHOW_CODES: "1", MASTER_EMAIL: "owner@example.test", ANTHROPIC_API_KEY: "" };
const hub = new Hub(ctx as never, env);
await ready!;

const phone = "line-test-phone";
const table = { game: { zh: "真心话大冒险", en: "Truth or Dare" }, drinks: true, family: false, counts: [5, 3, 0] };
const call = (body: unknown, device = phone) =>
  hub.call({ method: "POST", path: "/ai/line", body, token: "", device, ip: "192.0.2.1" });
async function line(body: unknown = table, device = phone) {
  const result = await call(body, device);
  assert.equal(result.status, 200, JSON.stringify(result.json));
  return result.json as Record<string, unknown>;
}
const uses = () => db.prepare("SELECT n FROM uses").all().map((r) => Number((r as { n: number }).n));

assert.deepEqual(await line(), { off: "key" });
assert.equal(requests.length, 0);
console.log("ok   No key, no request.");

env.ANTHROPIC_API_KEY = "fetch-stub";
assert.equal((await call(table, "")).status, 401);
for (const body of [
  { ...table, counts: [5] },
  { ...table, counts: [3, 5] },
  { ...table, counts: [5, 3, 2, 2, 1, 1, 0, 0, 0] },
  { ...table, counts: [5, 1.5] },
  { ...table, family: "no" },
  { ...table, drinks: undefined },
  { ...table, game: { zh: "一个特别特别长的游戏名字啊啊", en: "Truth or Dare" } },
  { ...table, game: null },
]) assert.equal((await call(body)).status, 400, JSON.stringify(body));
assert.equal(requests.length, 0);
console.log("ok   Bad tables never leave the hub.");

assert.deepEqual(await line(), { line: good, left: 2 });
const sent = await requests[0].json();
assert.equal(sent.model, "claude-haiku-5-5");
assert.equal(sent.max_tokens, 300);
assert.deepEqual(sent.tool_choice, { type: "tool", name: "write_line" });
assert.deepEqual(sent.tools.map((t: { name: string }) => t.name), ["write_line"]);
assert.deepEqual(JSON.parse(sent.messages[0].content), {
  game: table.game, drinks: true, family: false,
  table: [{ slot: "{A}", penalties: 5 }, { slot: "{B}", penalties: 3 }, { slot: "{C}", penalties: 0 }],
});
assert.match(sent.system[0].text, /write_line/);
console.log("ok   Slots and counts only, forced one-line tool, a use taken.");

const before = requests.length;
for (const input of [
  { zh: "{D} 今晚最会玩", en: "{D} ruled the night." },
  { zh: "今晚大家都很会玩", en: "Everyone ruled tonight." },
  { zh: "{A} 今晚最会玩", en: "The night belonged to them." },
  { zh: "{A} 今晚最会玩 {x}", en: "{A} ruled the night." },
  { zh: "{A}", en: "{A} ruled the night." },
  { zh: "{A} 今晚喝到吸毒一样嗨", en: "{A} partied like on drugs." },
]) {
  respond = async () => write(input);
  assert.deepEqual(await line(), { off: "error" }, JSON.stringify(input));
}
assert.equal(requests.length, before + 12);
assert.deepEqual(uses(), [1]);
console.log("ok   Unknown or missing slots, stray braces, too short or blocked: one more try, then no line and no use.");

// a refused first line gets a second try; full-width or spaced slots are still slots
const answers = [write({ zh: "今晚大家都很会玩", en: "Everyone ruled tonight." }), write({ zh: "｛A｝今晚最会玩", en: "{ a } ruled the night." })];
respond = async () => answers.shift()!;
assert.deepEqual(await line(), { line: { zh: "{A}今晚最会玩", en: "{A} ruled the night." }, left: 1 });
assert.deepEqual(uses(), [2]);
console.log("ok   A refused line gets one more try; ｛A｝ and { a } read as {A}; one use for both calls.");

respond = async () => write(good);
assert.deepEqual(await line({ ...table, drinks: false }), { off: "error" });
assert.deepEqual(await line({ ...table, family: true }), { off: "error" });
const dry = { zh: "{A} 罚了 5 次，今晚的 MVP", en: "{A} took 5 penalties: tonight's MVP." };
respond = async () => write(dry);
assert.deepEqual(await line({ ...table, family: true }), { line: dry, left: 0 });
console.log("ok   A table that didn't drink never reads drinking on its poster.");

assert.deepEqual(await line(), { off: "limit" });
assert.deepEqual(uses(), [3]);
console.log("ok   Shares the three free AI uses a day with AI 出题.");
