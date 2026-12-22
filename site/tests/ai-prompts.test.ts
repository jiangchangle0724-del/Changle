/**
 * 我从来没有's AI cards (worker/aiPrompts.ts): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-prompts.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const usage = { input_tokens: 100, cache_read_input_tokens: 900, output_tokens: 500 };
const deal = (cards: unknown) => Response.json({ content: [{ type: "tool_use", name: "deal_cards", input: { table: "old classmates", cards } }], usage });
const things = ["迟到", "早退", "发错消息", "认错人", "坐过站", "叫错名字", "装没看见", "手机外放", "忘了生日", "说漏嘴"];
const ten = things.map((zh, i) => ({ zh, en: `done thing number ${i}` }));
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => deal(ten);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; a few free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const { checkedPrompts } = await import("../worker/aiPrompts");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const db = new DatabaseSync(":memory:");
let ready: Promise<unknown>;
const ctx = {
  storage: {
    sql: {
      exec(query: string, ...args: SQLInputValue[]) {
        if (!args.length && /;\s*\S/.test(query)) return db.exec(query);
        const rows = db.prepare(query).all(...args).map((r) => ({ ...r }));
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

const table = { game: "never", spicy: true, family: false, theme: " 大学室友 ", players: 6 };
const call = (body: unknown, device = "prompts-test-phone") => hub.call({ method: "POST", path: "/ai/prompts", body, token: "", device, ip: "192.0.2.1" });
async function cards(body: unknown = table, device?: string) {
  const r = await call(body, device);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as { cards?: { zh: string; en: string }[]; left?: number | null; off?: string };
}

assert.deepEqual(await cards(), { off: "key" });
assert.equal(requests.length, 0);
console.log("ok   No key, no request.");

env.ANTHROPIC_API_KEY = "test-only-placeholder";
for (const bad of [{ ...table, game: "truth" }, { ...table, spicy: 1 }, { ...table, family: undefined }, { ...table, players: 16 }, { ...table, players: 2.5 }, { ...table, theme: "长".repeat(41) }, { ...table, theme: 7 }])
  assert.equal((await call(bad)).status, 400, JSON.stringify(bad));
assert.equal(requests.length, 0);
console.log("ok   A request that isn't one is turned away before it costs anything.");

const first = await cards();
assert.equal(first.cards?.length, 10);
assert.equal(typeof first.left, "number");
const sent = JSON.parse(await requests[0].clone().text()) as { system: { text: string }[]; messages: { content: string }[]; tool_choice: { name: string } };
assert.deepEqual(JSON.parse(sent.messages[0].content), { game: "never", spicy: true, family: false, theme: "大学室友", players: 6 });
assert.equal(sent.tool_choice.name, "deal_cards");
assert.ok(!sent.system[0].text.includes("大学室友"), "the table's words stay out of the instructions");
console.log("ok   Ten cards, and one use taken; the table's words go only in the message.");

await cards({ ...table, family: true });
assert.equal(JSON.parse(JSON.parse(await requests.at(-1)!.clone().text()).messages[0].content).spicy, false);
console.log("ok   全家模式 is never spicy.");

const of = (list: unknown, family = false) => checkedPrompts({ content: [{ type: "tool_use", name: "deal_cards", input: { cards: list } }] } as never, family);
const five = ten.slice(0, 5);
const lead = of([{ zh: "我曾经……在飞机上哭过。", en: "Never have I ever cried on a plane." }, ...five])!;
assert.deepEqual(lead[0], { zh: "在飞机上哭过", en: "cried on a plane" });
assert.deepEqual(of([{ zh: "在座谁最有可能忘记自己的生日", en: "Who's most likely to forget their own birthday" }, ...five])![0], { zh: "忘记自己的生日", en: "forget their own birthday" });
assert.equal(of([{ zh: "用AI写过3封情书", en: "had AI write three love letters" }, ...five])![0].zh, "用 AI 写过 3 封情书", "a space around a Latin word, as in the deck");
assert.equal(of([{ zh: "Cried on a plane", en: "cried on a plane" }, ...five])!.length, 5, "Chinese in Chinese");
const shown = sent.system[0].text.match(/^- never, a choir: (\S+)/m)![1];
assert.equal(of([{ zh: shown, en: "copied" }, ...five])!.length, 5, "an example from the instructions isn't a card");
assert.equal(of([{ zh: "把".repeat(31), en: "too long" }, ten[0], ...five])!.length, 5, "too long, and one twice");
assert.equal(of([{ zh: "偷过一把手枪", en: "stolen a gun" }, ...five])!.length, 5, "blocked words");
assert.equal(of([{ zh: "偷偷喝过爸爸的酒", en: "sneaked a sip" }, ...five], true)!.length, 5, "nothing about alcohol with children there");
assert.equal(of(five.slice(0, 4)), null);
assert.equal(of("no cards"), null);
assert.equal(checkedPrompts({} as never, false), null);
console.log("ok   A repeated lead line and a full stop come off; what won't do is left out; under five is no deal.");

const uses = () => db.prepare("SELECT n FROM uses").all().reduce((n, r) => n + Number((r as { n: number }).n), 0);
const before = uses();
respond = async () => deal(five.slice(0, 3));
assert.deepEqual(await cards(), { off: "error" });
assert.equal(uses(), before);
respond = async () => new Response("no", { status: 500 });
assert.deepEqual(await cards(), { off: "error" });
assert.equal(uses(), before);
console.log("ok   A deal that didn't work out costs the table nothing.");

respond = async () => deal(ten);
let r = await cards();
while (!r.off) r = await cards();
assert.deepEqual(r, { off: "limit" });
const n = requests.length;
await cards();
assert.equal(requests.length, n);
assert.equal((await cards(table, "another-phone")).cards?.length, 10);
console.log("ok   Once today's free uses are gone nothing more is asked for; another phone has its own.");
