/**
 * 额头便利贴's AI pad (worker/aiWords.ts): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-words.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const usage = { input_tokens: 100, cache_read_input_tokens: 900, output_tokens: 450 };
/** as it is asked for: five kinds of seven */
const pad = (kinds: unknown) => Response.json({ content: [{ type: "tool_use", name: "write_pad", input: { idea: "a night at the pictures", kinds } }], usage });
const zh = "一二三四五六七".split("");
const five = ["人", "事", "物", "地", "景"].map((kind, k) => ({ kind, words: zh.map((n, i) => [`${kind}${n}号`, `${["Person", "Deed", "Thing", "Place", "Scene"][k]} ${i + 1}`]) }));
/** one of each kind in turn, thirty of them */
const thirty = zh.flatMap((_, i) => five.map((k) => k.words[i].join("="))).slice(0, 30);
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => pad(five);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
const { checkedWords, PAD } = await import("../worker/aiWords");
const membership = await import("../worker/membership");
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

const wish = { theme: " 港片 ", family: false, had: [] as string[] };
const call = (body: unknown, device = "words-test-phone") => hub.call({ method: "POST", path: "/ai/words", body, token: "", device, ip: "192.0.2.1" });
async function words(body: unknown = wish, device?: string) {
  const r = await call(body, device);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as { words?: string[]; left?: number | null; off?: string };
}

assert.deepEqual(await words(), { off: "key" });
assert.equal(requests.length, 0);
console.log("ok   No key, no request.");

env.ANTHROPIC_API_KEY = "test-only-placeholder";
assert.deepEqual(await words(), { off: "limit" });
assert.equal(requests.length, 0);
console.log("ok   It is the members': anybody else is shown the way in, and nothing is asked for.");

// (three free ones a day from here on, to see them counted)
membership.allowance.free = 3;
for (const no of [{ ...wish, theme: "" }, { ...wish, theme: "  " }, { ...wish, theme: 7 }, { ...wish, theme: "长".repeat(PAD.theme + 1) }, { ...wish, family: "yes" }, { ...wish, had: "none" }, { ...wish, had: [3] }, { ...wish, had: Array(PAD.had + 1).fill("猫") }])
  assert.equal((await call(no)).status, 400, JSON.stringify(no));
assert.equal(requests.length, 0);
console.log("ok   A request that isn't one is turned away before it costs anything.");

const first = await words({ ...wish, had: ["奶茶=Bubble tea"] });
assert.deepEqual(first.words, thirty);
assert.equal(typeof first.left, "number");
const sent = JSON.parse(await requests[0].clone().text()) as { system: { text: string }[]; messages: { content: string }[]; tool_choice: { name: string } };
assert.deepEqual(JSON.parse(sent.messages[0].content), { theme: "港片", family: false, had: ["奶茶"] });
assert.equal(sent.tool_choice.name, "write_pad");
assert.ok(!sent.system[0].text.includes("港片"), "the theme stays out of the instructions");
console.log("ok   Thirty words, and one use taken; the theme goes only in the message.");

const read = (kinds: unknown, theme = "港片", family = false, had: string[] = []) => checkedWords({ content: [{ type: "tool_use", name: "write_pad", input: { kinds } }] } as never, theme, family, had);
const of = (list: unknown, ...more: [theme?: string, family?: boolean, had?: string[]]) => read([{ kind: "all", words: list }], ...more);
const rest = thirty.slice(0, 20);
const one = (w: unknown, ...more: Parameters<typeof of> extends [unknown, ...infer R] ? R : never) => {
  const got = of([w, ...rest], ...more)!;
  return got.length === rest.length ? null : got[0];
};
assert.equal(one("1. 小马哥＝Mark Gor。"), "小马哥=Mark Gor", "a number in front, a wide =, a full stop");
assert.equal(one("墨镜（道具）= Sunglasses (prop) "), "墨镜=Sunglasses", "a note in brackets");
assert.equal(one("KTV"), "KTV", "the same in both languages");
assert.equal(one("KTV=KTV"), "KTV");
assert.equal(one("猫=Cat"), "猫=Cat");
assert.equal(one("卧推=bench press"), "卧推=Bench press", "a capital, as in the decks");
assert.equal(one("苹果手机=iPhone"), "苹果手机=iPhone");
assert.equal(one("赫敏=Hermione Granger, the clever one"), "赫敏=Hermione Granger", "an explanation is left off");
assert.equal(one("赫敏=Hermione - the clever one"), "赫敏=Hermione");
assert.equal(one("小丑=Clown"), null, "an example from the instructions isn't a word");
assert.equal(one("小马哥"), null, "no English");
assert.equal(one("Mark Gor=小马哥"), null, "the wrong way round");
assert.equal(one("小马哥=Mark Gor=hero"), null);
assert.equal(one("小马哥、豪哥=Mark and Ho"), null, "two on one note");
assert.equal(one("站在天台上吹风的那个男人=The man on the roof"), null, "too long for a note");
assert.equal(one("小马哥=The man with the matchstick and the sunglasses"), null);
assert.equal(one(7), null);
assert.equal(one("港片=Hong Kong films"), null, "the theme's own name");
assert.equal(one("奶茶=Milk tea", "港片", false, ["奶茶=Bubble tea"]), null, "one they've had");
assert.equal(one("人二号=Again"), null, "one twice");
assert.deepEqual(of(["方便面=Instant noodles", "泡面=instant noodles", ...rest])!.slice(0, 2), ["方便面=Instant noodles", rest[0]], "two names for one thing");
assert.equal(one("手枪=Pistol"), null, "blocked");
assert.equal(one("干杯=Cheers"), "干杯=Cheers");
assert.equal(one("干杯=Cheers", "港片", true), null, "nothing about alcohol with children there");
assert.deepEqual(read(five), thirty, "one of each kind in turn, and no more than a pad takes");
assert.equal(one(["卧推", "bench press"]), "卧推=Bench press", "a pair");
assert.equal(one(["KTV", "KTV"]), "KTV", "the same in both");
assert.equal(one(["卧推"]), null, "a pair without its English");
assert.equal(one(["卧推", "Bench press", "Squat"]), null);
assert.equal(one([{ zh: "卧推" }, 3]), null);
assert.deepEqual(read(five.map((k) => ({ ...k, words: k.words.map((w) => w.join("=")) }))), thirty, "as strings, with a =");
assert.deepEqual(read(five.map((k) => ({ ...k, words: k.words.flat() }))), thirty, "both in turn, in one long list");
assert.equal(read(five.map((k) => ({ ...k, words: k.words.map((w) => w[0]) }))), null, "a pad without its English is none");
assert.deepEqual(read(JSON.stringify(five)), thirty, "a list written out as text is still a list");
assert.deepEqual(read(five.map((k) => ({ ...k, words: JSON.stringify(k.words) }))), thirty);
assert.equal(read([five[0], { kind: "broken" }, null, five[1]])!.length, 14, "a kind that came to nothing");
assert.equal(of(thirty.slice(0, PAD.least - 1)), null);
assert.equal(read("no words"), null);
assert.equal(checkedWords({} as never, "港片", false), null);
console.log("ok   A word is tidied into 中文=English; what won't do is left out; too few is no pad.");

const uses = () => db.prepare("SELECT n FROM uses").all().reduce((n, r) => n + Number((r as { n: number }).n), 0);
const before = uses();
respond = async () => pad(five.slice(0, 1));
assert.deepEqual(await words(), { off: "error" });
respond = async () => new Response("no", { status: 500 });
assert.deepEqual(await words(), { off: "error" });
assert.equal(uses(), before);
console.log("ok   A pad that didn't work out costs nobody a use.");

respond = async () => pad(five);
let r = await words();
while (!r.off) r = await words();
assert.deepEqual(r, { off: "limit" });
const n = requests.length;
await words();
assert.equal(requests.length, n);
console.log("ok   Once the uses are gone nothing more is asked for.");

// the owner is told what it wrote, and nobody else is
const sql = { exec: ctx.storage.sql.exec } as never;
const { aiWords } = await import("../worker/aiWords");
const asOwner = async () => (await aiWords(sql, { ANTHROPIC_API_KEY: "test-only-placeholder" }, "owner", true, "", wish, Date.now())).json as { off?: string; words?: string[]; said: { kinds: unknown[] } };
const good = await asOwner();
assert.deepEqual([good.words, good.said.kinds], [thirty, five]);
respond = async () => pad(five.slice(0, 1));
const poor = await asOwner();
assert.deepEqual([poor.off, poor.said.kinds.length], ["error", 1]);
assert.ok(!("said" in first));
console.log("ok   The site's owner is told what it wrote, to put the instructions right; nobody else is.");
