/**
 * 最佳称号's AI awards (worker/aiAwards.ts): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-awards.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const usage = { input_tokens: 100, cache_read_input_tokens: 1400, output_tokens: 600 };
const deal = (awards: unknown) => Response.json({ content: [{ type: "tool_use", name: "write_awards", input: { idea: "A is late, B sings", awards } }], usage });
const things = ["五分钟后到", "群里潜水员", "火锅底料鉴定师", "手机壳收藏家", "电梯按钮守护者", "外卖备注诗人", "停车位雷达", "表情包批发商", "闹钟关掉再睡", "雨天不打伞"];
const ten = things.map((zh, i) => ({ who: i % 2 ? "B" : "A", zh, en: `Award Number ${i} of the Night` }));
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => deal(ten);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
const { checkedAwards } = await import("../worker/aiAwards");
const { allowance } = await import("../worker/membership");
const { TITLES } = await import("../src/data/superlatives");
const { awardsFor } = await import("../src/shared/awardsAi");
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

const people = [{ who: "A", line: " 每次都迟到 " }, { who: "B", line: "唱歌只唱前两句，还抢 A 的麦" }];
const table = { spicy: true, family: false, people };
const call = (body: unknown, device = "awards-test-phone") => hub.call({ method: "POST", path: "/ai/awards", body, token: "", device, ip: "192.0.2.1" });
async function titles(body: unknown = table, device?: string) {
  const r = await call(body, device);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as { titles?: { who: string; zh: string; en: string }[]; left?: number | null; off?: string };
}

assert.deepEqual(await titles(), { off: "key" });
env.ANTHROPIC_API_KEY = "test-only-placeholder";
assert.deepEqual(await titles(), { off: "limit" });
assert.equal(requests.length, 0);
console.log("ok   No key, or nobody's membership: no request.");

allowance.free = 3;
for (const bad of [
  { ...table, spicy: 1 }, { ...table, family: undefined }, { ...table, people: people.slice(0, 1) }, { ...table, people: "A" },
  { ...table, people: [people[0], people[0]] }, { ...table, people: [people[0], { who: "Mia", line: "爱唱歌" }] }, { ...table, people: [people[0], { who: "B", line: "" }] },
  { ...table, people: [people[0], { who: "B", line: "长".repeat(41) }] }, { ...table, people: [people[0], null] }, { ...table, had: "五分钟后到" }, { ...table, had: Array(31).fill("一") },
])
  assert.equal((await call(bad)).status, 400, JSON.stringify(bad));
assert.equal(requests.length, 0);
console.log("ok   A request that isn't one is turned away before it costs anything.");

const first = await titles();
assert.equal(first.titles?.length, 10);
assert.deepEqual(first.titles![1], { who: "B", zh: "群里潜水员", en: "Award Number 1 of the Night" });
assert.equal(first.left, 2);
const sent = JSON.parse(await requests[0].clone().text()) as { system: { text: string }[]; messages: { content: string }[]; tool_choice: { name: string } };
assert.deepEqual(JSON.parse(sent.messages[0].content), { many: 10, spicy: true, family: false, people: [{ who: "A", line: "每次都迟到" }, people[1]] });
assert.equal(sent.tool_choice.name, "write_awards");
assert.ok(!sent.system[0].text.includes("迟到\n") && !sent.system[0].text.includes("抢 A 的麦"), "what they say about each other stays out of the instructions");
console.log("ok   Ten titles, each with the letter it is about, and one use taken; the lines go only in the message.");

await titles({ ...table, family: true, had: things.slice(0, 2) }, "family-phone");
assert.deepEqual(JSON.parse(JSON.parse(await requests.at(-1)!.clone().text()).messages[0].content), { many: 10, spicy: false, family: true, people: [{ who: "A", line: "每次都迟到" }, people[1]], had: things.slice(0, 2) });
console.log("ok   全家模式 is never spicy; what they have had already goes along.");
assert.deepEqual([2, 8, 9, 13, 15].map(awardsFor), [10, 10, 11, 15, 15], "one for everybody, and some over");

const of = (list: unknown, o: { family?: boolean; had?: string[] } = {}) => checkedAwards({ content: [{ type: "tool_use", name: "write_awards", input: { awards: list } }] } as never, ["A", "B"], !!o.family, o.had);
const five = ten.slice(0, 5);
const plus = (a: Record<string, unknown>, o?: { family?: boolean; had?: string[] }) => of([a, ...five], o)!;
assert.deepEqual(plus({ who: "b", zh: "“KTV前两句歌神。”", en: "first Two Lines Only." })[0], { who: "B", zh: "KTV 前两句歌神", en: "First Two Lines Only" }, "without its quotation marks and full stop, a space round the Latin word, a capital in front");
assert.equal(plus({ who: "all", zh: "全桌都不洗碗", en: "Nobody Does the Dishes" })[0].who, "", "about the whole table");
assert.equal(plus({ who: "C", zh: "谁都不认识", en: "Nobody We Know" })[0].who, "", "a letter nobody has is nobody");
const B = "\u200b";
assert.equal(plus({ who: "A", zh: "再见专业户，|一小时起", en: "One Goodbye, Sixty Minutes" })[0].zh, `再见专业户，${B}一小时起`, "where the sign may break it, between two words");
assert.equal(plus({ who: "A", zh: "「唱 K 前两句｜歌神附体。」", en: "Two Lines In" })[0].zh, `唱 K 前两句${B}歌神附体`, "however it was typed");
for (const [zh, clean] of [["KTV|前两句歌神", "KTV 前两句歌神"], ["五分钟|后到|传说", "五分钟后到传说"], ["五分钟后到的传|说", "五分钟后到的传说"], ["|五分钟后到传说", "五分钟后到传说"]])
  assert.equal(plus({ who: "A", zh, en: "Any Other Way" })[0].zh, clean, `not a place to break it: ${zh}`);
const out: [string, Record<string, unknown>, { family?: boolean; had?: string[] }?][] = [
  ["no Chinese", { who: "A", zh: "Always Late", en: "Always Late" }],
  ["Chinese in the English", { who: "A", zh: "永远在路上", en: "永远 on the Way" }],
  ["the letter on the sign says who", { who: "A", zh: "A 的专属麦克风", en: "A Microphone of Their Own" }],
  ["braces", { who: "A", zh: "{A}的麦", en: "Mic" }],
  ["too long for the sign", { who: "A", zh: "长".repeat(17), en: "Too Long" }],
  ["a word that can't be set without cutting it", { who: "A", zh: "睡觉冠军", en: "Hyperprocrastinationist" }],
  ["copied from the instructions", { who: "A", zh: "鸟语八级", en: "Fluent in Parrot" }],
  ["copied, with its line break", { who: "A", zh: "麻将桌上的|慈善家", en: "Mahjong Table Philanthropist" }],
  ["blocked, with a line break in the middle of it", { who: "A", zh: "随身带的手|枪收藏家", en: "Collector" }],
  ["had already, broken somewhere else", { who: "A", zh: "上次|那个", en: "Last Time's" }, { had: ["上次那个"] }],
  ["twice, one of them with its line break", { who: "A", zh: "五分钟|后到", en: "Another One" }],
  ["one the game has already", { who: "A", zh: TITLES[0].zh, en: "Something Else" }],
  ["blocked", { who: "A", zh: "家里有把手枪", en: "Keeps a Gun" }],
  ["twice", { who: "A", zh: "五分钟后到", en: "Another One" }],
  ["the English twice", { who: "A", zh: "又一个", en: "award number 0 of the night" }],
  ["had already", { who: "A", zh: "上次那个", en: "Last Time's" }, { had: ["上次那个"] }],
  ["alcohol with children there", { who: "A", zh: "三杯就倒", en: "Three Beers and Out" }, { family: true }],
];
for (const [why, a, o] of out) assert.equal(plus(a, o).length, 5, why);
assert.equal(plus({ who: "A", zh: "三杯就倒", en: "Three Beers and Out" }).length, 6, "and without them it is a title");
assert.equal(of(ten.slice(0, 4)), null);
assert.equal(of("no awards"), null);
assert.equal(checkedAwards({} as never, ["A"], false), null);
console.log("ok   Only what fits the sign, says nobody's name and is fit for the table is dealt; fewer than five is none.");

const uses = () => Number(db.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM ai_daily").get()!.n);
const spent = () => Number(db.prepare("SELECT COALESCE(SUM(micro_usd), 0) AS n FROM ai_spend").get()!.n);
const before = [uses(), spent()];
respond = async () => deal(ten.slice(0, 2));
assert.deepEqual(await titles(table, "third-phone"), { off: "error" });
assert.equal(uses(), before[0], "nothing to deal: nobody's use");
assert.ok(spent() > before[1], "but it was paid for");
respond = async () => new Response("no", { status: 529 });
assert.deepEqual(await titles(table, "third-phone"), { off: "error" });
console.log("ok   What can't be dealt is nobody's use, and what it cost is on the books.");
