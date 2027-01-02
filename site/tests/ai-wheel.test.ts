/**
 * 命运转盘's 说一句，AI 来做 (worker/aiWheel.ts): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-wheel.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { existsSync } from "node:fs";
import { BUILT_IN, OWN_TOYS, WIDTHS, type Slice } from "../src/data/wheel";
import { playOf } from "../src/data/wheelPlays";
import { packWheel, readWheel } from "../src/games/wheel/code";
import { toyPic } from "../src/games/wheel/pictures";

const usage = { input_tokens: 1200, output_tokens: 500 };
type Row = { kind: string; toy?: string; zh?: string; en?: string; size?: string };
const own = (toy: string, zh: string, en: string, size = "normal"): Row => ({ kind: "own", toy, zh, en, size });
const ours = (kind: string, size = "normal"): Row => ({ kind, toy: "star", zh: "", en: "", size });
const NAME = { name_zh: "寿星专场", name_en: "Birthday Star" };
const STAR = [
  own("cat", "寿星学猫叫", "Star meows"), own("sing", "唱句生日歌", "Sing Happy Birthday"), own("gift", "说件寿星糗事", "A funny star story"),
  own("heart", "夸寿星三句", "Praise the star x3"), own("photo", "和寿星自拍", "Selfie with the star"), own("dance", "带全场跳一段", "Lead a group dance", "big"),
];
const GOOD = [STAR[0], ours("two"), STAR[1], ours("safe"), STAR[2], STAR[3], ours("all", "small"), STAR[4], ours("again"), STAR[5]];
const made = (slices: unknown, name: Record<string, string> = NAME) => Response.json({ content: [{ type: "tool_use", name: "make_wheel", input: { ...name, slices } }], usage });
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => made(GOOD);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
const { filled } = await import("../worker/aiWheel");
const { allowance } = await import("../worker/membership");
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

const call = (body: unknown, token = "", device = "wheel-test-phone") => hub.call({ method: "POST", path: "/ai/wheel", body, token, device, ip: "192.0.2.1" });
const SAID = { words: "生日局，寿星多喝", drinks: true, family: false };
type Made = { name: { zh: string; en: string } | null; slices: Slice[]; left: number | null };
async function wheel(body: unknown = SAID, token?: string, device?: string) {
  const r = await call(body, token, device);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as Made;
}
/** what the AI said, without the games and the rule that go between (worker/aiWheel.ts `filled`) */
const theirs = (m: Made) => m.slices.filter((x) => x.kind !== "game" && x.kind !== "rule");
const said = (m: Made) => theirs(m).map((x) => x.label.zh);
const uses = () => db.prepare("SELECT n FROM uses").all().map((r) => Number((r as { n: number }).n));

assert.deepEqual(await wheel(), { off: "key" });
env.ANTHROPIC_API_KEY = "fetch-stub";
assert.deepEqual(await wheel(), { off: "limit" });
assert.equal((await call(SAID, "", "")).status, 401);
assert.equal(requests.length, 0);
console.log("ok   No key, or not a member: nobody is asked.");

const req = async (path: string, body: unknown, token = "") => (await hub.call({ method: "POST", path, body, token, device: "wheel-test-0001", ip: "192.0.2.9" })).json as Record<string, string>;
const email = "ann@example.test";
const { ticket } = await req("/auth/verify", { email, code: (await req("/auth/code", { email, lang: "zh" })).dev });
const { token } = await req("/auth/signup", { ticket, name: "Ann", phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", agree: true, adult: true });
assert.deepEqual(await wheel(SAID, token), { off: "limit" });
db.prepare("INSERT INTO members (uid, tier, until, since, source, note, by) SELECT id, 'life', NULL, 0, 'admin', '', '' FROM users WHERE email = ?").run(email);
for (const body of [{}, { ...SAID, words: "嗨" }, { ...SAID, words: "x".repeat(61) }, { ...SAID, words: { a: 1 } }, { words: "生日局", drinks: true }, { ...SAID, drinks: "yes" }])
  assert.equal((await call(body, token)).status, 400, JSON.stringify(body).slice(0, 60));
assert.equal(requests.length, 0);
console.log("ok   Nonsense never leaves the hub.");

const hers = await wheel(SAID, token);
assert.equal(hers.left, null);
assert.deepEqual(hers.name, { zh: "寿星专场", en: "Birthday Star" });
assert.deepEqual(said(hers), ["寿星学猫叫", "喝两口", "唱句生日歌", "免罪", "说件寿星糗事", "夸寿星三句", "全桌喝", "和寿星自拍", "再转一次", "带全场跳一段"]);
assert.deepEqual(theirs(hers)[1], BUILT_IN.find((x) => x.id === "two"), "one of our own slices, by its name: it does what it always does");
const between = hers.slices.filter((x) => playOf(x.id));
assert.ok(hers.slices.length === 16 && between.length === 6 && between.filter((x) => x.kind === "rule").length === 1 && new Set(hers.slices.map((x) => x.label.zh)).size === 16, "as much on it as on a ready-made one: five games and a rule of ours");
assert.ok(hers.slices.every((x, i) => !playOf(x.id) || !playOf(hers.slices[(i + 1) % 16].id) || !playOf(hers.slices[(i + 2) % 16].id)), "spread round the wheel");
assert.deepEqual(theirs(hers).map((x) => x.w), [undefined, undefined, undefined, undefined, undefined, undefined, WIDTHS.small, undefined, undefined, WIDTHS.big]);
assert.deepEqual(uses(), [], "nothing is counted for a member");
const sent = await requests[0].json();
assert.equal(sent.model, "claude-haiku-5-5");
assert.deepEqual(sent.tool_choice, { type: "tool", name: "make_wheel" });
assert.deepEqual(JSON.parse(sent.messages[0].content), SAID, "the words and the table's two settings, and nothing else");
const toys: (typeof OWN_TOYS)[number][] = sent.tools[0].input_schema.properties.slices.items.properties.toy.enum;
assert.ok(toys.length > 20 && toys.every((x) => OWN_TOYS.includes(x) && existsSync(`public${toyPic(x)}`)), "it chooses among toys we have");
// (every wheel fits in a link and comes back the same)
const back = readWheel(packWheel("寿星专场", hers.slices, "zh"));
assert.deepEqual(back?.slices.map((x) => [x.kind, x.label.zh, x.label.en, x.w]), hers.slices.map((x) => [x.kind, x.label.zh, x.label.en, x.w]));
console.log("ok   A member says a line and has a wheel: our own slices by name, theirs in both languages; it goes in a link.");

// (three free ones a day from here, to see them counted)
allowance.free = 3;
const phone = (body: unknown = SAID, device = "phone-2") => wheel(body, "", device);
assert.equal((await phone()).left, 2);

// no drinking, or children there: no drink in it, whatever comes back
for (const table of [{ drinks: false, family: false }, { drinks: true, family: true }]) {
  respond = async () => made([...GOOD, own("star", "寿星干一杯", "Star has a sip")]);
  const dry = await phone({ words: "爸妈和小孩都在", ...table }, table.family ? "phone-4" : "phone-3");
  assert.deepEqual(said(dry), ["寿星学猫叫", "唱句生日歌", "免罪", "说件寿星糗事", "夸寿星三句", "和寿星自拍", "再转一次", "带全场跳一段"]);
  assert.deepEqual(JSON.parse((await requests.at(-1)!.json()).messages[0].content), { words: "爸妈和小孩都在", drinks: false, family: table.family });
}
assert.ok(Array.from({ length: 200 }, () => filled(theirs(hers), true)).every((w) => w.length === 16 && !w.some((x) => x.id === "g-single")), "a family's table isn't asked who is single");
console.log("ok   Not drinking, or a family's table: not a drop, in the slices of ours or of theirs.");

// what won't do is left out: too long, twice, nothing to say, not for this site; there is always a way out
respond = async () => made([
  own("star", "把今天发生的事从头到尾说一遍", "Tell us your whole day"), own("star", "说段绕口令", "A sentence much too long for a slice"), own("star", "脱一件", "Take one off"), own("star", "干三杯", "Three glasses"), own("nope", "学机器人", "Do the robot."),
  own("cat", "学机器人", "The robot again"), own("cat", "", ""), ...STAR.slice(0, 4), own("dance", "说段脱口秀", "Do a bit of stand-up"),
]);
const kept = await phone(SAID, "phone-5");
assert.deepEqual(said(kept), ["学机器人", "寿星学猫叫", "唱句生日歌", "免罪", "说件寿星糗事", "夸寿星三句", "说段脱口秀"]);
assert.ok(theirs(kept)[0].id.startsWith("own-star-") && theirs(kept)[0].label.en === "Do the robot", "a toy we don't have is a star, and a slice has no full stop");
assert.equal(new Set(kept.slices.map((x) => x.id)).size, kept.slices.length);
console.log("ok   What won't fit or won't do is left out, and there is always a way out.");

for (const [name, want] of [
  [{ name_zh: "脱衣舞之夜", name_en: "Strip night" }, null],
  [{ name_zh: "“寿星专场”", name_en: "The Birthday Star's Own Wheel" }, { zh: "寿星专场", en: "The Birthday" }],
  [{ name_zh: "", name_en: "Birthday" }, null],
] as const) {
  respond = async () => made(GOOD, name);
  assert.deepEqual((await phone(SAID, `phone-n${name.name_en.length}`)).name, want);
}
console.log("ok   A name that won't do is left off, a long one ends with a whole word.");

const taken = uses();
for (const answer of [
  () => made(GOOD.slice(0, 5)), () => made([...STAR.slice(0, 3), ours("safe"), ours("again"), ours("truth"), ours("dare")]), () => made("no"), () => made([]),
  () => Response.json({ content: [{ type: "text", text: "No." }], usage }), () => new Response("overloaded", { status: 529 }),
]) {
  respond = async () => answer();
  assert.deepEqual(await phone(SAID, "phone-6"), { off: "error" });
}
assert.deepEqual(uses(), taken);
console.log("ok   Too little of a wheel, or no answer: none, and nothing counted.");

respond = async () => made(GOOD);
for (const left of [1, 0]) assert.equal((await phone()).left, left);
assert.deepEqual(await phone(), { off: "limit" });
db.prepare("UPDATE ai_spend SET micro_usd = 20000000").run();
const asked = requests.length;
assert.deepEqual(await wheel(SAID, token), { off: "cap" });
assert.equal(requests.length, asked);
db.close();
console.log("ok   Past the day's, or the month's: nobody is asked.");
