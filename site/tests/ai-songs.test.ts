/**
 * 打碟's DJ 配歌 (worker/aiSongs.ts): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-songs.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { DJ_SONGS } from "../src/data/djSongs";
import { PLAN } from "../src/shared/dj/plan";

const usage = { input_tokens: 100, cache_read_input_tokens: 6000, output_tokens: 60 };
const pick = (input: unknown) => Response.json({ content: [{ type: "tool_use", name: "pick_songs", input }], usage });
const SAY = { say_zh: "先放爸妈的老歌下饭，吃饱了一起唱", say_en: "Mom and Dad's favourites for dinner, then we all sing" };
const NAME = { name_zh: "爸妈也会唱", name_en: "Mom knows this one", ...SAY };
const say = { zh: SAY.say_zh, en: SAY.say_en };
/** eight of our songs by eight singers, four more as spares, and three more by the first one's singer */
const singers = new Set<string>();
const each = DJ_SONGS.flatMap(([, , a], i) => (singers.has(a) ? [] : (singers.add(a), [i + 1])));
const eight = each.slice(0, 8), spare = each.slice(8, 12);
const same = DJ_SONGS.flatMap(([, , a], i) => (a === DJ_SONGS[eight[0] - 1][2] && i + 1 !== eight[0] ? [i + 1] : [])).slice(0, 3);
const row = (n: number) => DJ_SONGS[n - 1].slice(0, 3);
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => pick({ songs: eight, spare, one_singer: false, ...NAME });
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const { listed } = await import("../worker/aiSongs");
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

const call = (body: unknown, device = "songs-test-phone") => hub.call({ method: "POST", path: "/ai/songs", body, token: "", device, ip: "192.0.2.1" });
async function songs(body: unknown = { words: "爸妈也在，先吃饭再唱 K", played: [] }, device?: string) {
  const r = await call(body, device);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as Record<string, unknown>;
}
const uses = () => db.prepare("SELECT n FROM uses").all().map((r) => Number((r as { n: number }).n));

assert.deepEqual(await songs(), { off: "key" });
assert.equal(requests.length, 0);
console.log("ok   No key, no request.");

env.ANTHROPIC_API_KEY = "fetch-stub";
assert.equal((await call({ words: "跳舞", played: [] }, "")).status, 401);
for (const body of [{}, { words: "跳", played: [] }, { words: "跳舞" }, { words: "跳舞", played: "x" }, { words: "跳舞", played: [1] }, { words: "跳舞", played: Array(PLAN.played + 1).fill("abcdefghijk") }, { words: "x".repeat(PLAN.max + 1), played: [] }, { words: { a: 1 }, played: [] }])
  assert.equal((await call(body)).status, 400, JSON.stringify(body).slice(0, 60));
assert.equal(requests.length, 0);
console.log("ok   Nonsense never leaves the hub.");

assert.deepEqual(await songs(), { songs: eight.map(row), name: { zh: "爸妈也会唱", en: "Mom knows this one" }, say, left: 2 });
const sent = await requests[0].json();
assert.equal(sent.model, "claude-haiku-5-5");
assert.deepEqual(sent.tool_choice, { type: "tool", name: "pick_songs" });
assert.deepEqual(JSON.parse(sent.messages[0].content), { words: "爸妈也在，先吃饭再唱 K", played: [] });
const read = sent.system[0].text as string;
assert.ok(sent.system[0].cache_control, "kept between calls");
DJ_SONGS.forEach(([, t, a], i) => assert.equal(read.split(`\n${i + 1}|${t}|${a}`).length, 2, `${i + 1} ${t}: on the list once, by its number`));
assert.ok(read.indexOf("|月亮代表我的心|") > read.indexOf("## Chinese, what parents") && read.indexOf("|Shape of You|") > read.indexOf("## English"), "each under its own heading");
assert.deepEqual(Object.keys(sent.tools[0].input_schema.properties).slice(0, 2), ["guests", "mix"], "who's there and what mix they want, before any song");
assert.deepEqual(uses(), [1]);
console.log("ok   The words and our own list go out; eight of our songs and a name come back; a use taken.");

// what the table heard is said by number, and never comes back, whatever it answers; nor one twice, nor one that isn't there: a spare in its place
const [a, b, c, d, e2] = eight;
respond = async () => pick({ songs: [a, b, b, c, d, e2, 0, 9999, 2.5, "7"], spare: [], ...NAME });
assert.deepEqual((await songs({ words: "跳舞", played: [DJ_SONGS[a - 1][0], "notonourlst"] }, "phone-2") as { off?: string }).off, "error", "four left of five: too few");
respond = async () => pick({ songs: [a, b, b, c, d, e2, 0, 9999], spare, ...NAME });
assert.deepEqual((await songs({ words: "跳舞", played: [DJ_SONGS[a - 1][0], "notonourlst"] }, "phone-2")).songs, [spare[0], b, spare[1], c, d, e2, spare[2], spare[3]].map(row));
assert.deepEqual(JSON.parse((await requests.at(-1)!.json()).messages[0].content).played, [a]);
console.log("ok   None heard tonight, none twice, only songs off the list; spares where one won't do.");

// two by one singer at most, unless it's that singer's night
respond = async () => pick({ songs: [a, ...same, ...eight.slice(1, 5)], spare, one_singer: false, ...NAME });
assert.deepEqual((await songs(undefined, "phone-2")).songs, [a, same[0], spare[0], spare[1], ...eight.slice(1, 5)].map(row));
respond = async () => pick({ songs: [a, ...same, ...eight.slice(1, 5)], spare, one_singer: true, ...NAME });
assert.deepEqual((await songs(undefined, "phone-2")).songs, [a, ...same, ...eight.slice(1, 5)].map(row));
console.log("ok   Two by one singer at most, unless they asked for one singer's songs.");

const taken = uses();
for (const input of [{ songs: eight.slice(0, 4), ...NAME }, { songs: "1,5,9,13,17", ...NAME }, { ...NAME }]) {
  respond = async () => pick(input);
  assert.deepEqual(await songs(), { off: "error" });
}
respond = async () => new Response("overloaded", { status: 529 });
assert.deepEqual(await songs(), { off: "error" });
assert.deepEqual(uses(), taken);
console.log("ok   Too few, or no answer: none, and no use taken (the phone's rules pick then).");

respond = async () => pick({ songs: eight, spare, name_zh: "脱衣舞之夜", name_en: "Strip night", ...SAY });
assert.deepEqual(await songs(), { songs: eight.map(row), name: null, say, left: 1 });
respond = async () => pick({ songs: eight, spare, ...NAME, name_en: "Cry It Out First, Then Dance All Night With the Girls Tonight", say_zh: "" });
assert.deepEqual(await songs(), { songs: eight.map(row), name: { zh: "爸妈也会唱", en: "Cry It Out First, Then Dance All Night" }, say: null, left: 0 });
assert.deepEqual(await songs(), { off: "limit" });
console.log("ok   A name or a line that won't do is left off, a long English one cut between words; three free uses a day, shared with the other AI.");

// a line that runs on stops after its last whole sentence
respond = async () => pick({ songs: eight, spare, ...NAME, say_en: "Five gentlemen at the mahjong table, tonight we turn the volume up! Tiles down, voices up, let's make the neighbours jealous" });
assert.deepEqual((await songs(undefined, "phone-3")).say, { zh: SAY.say_zh, en: "Five gentlemen at the mahjong table, tonight we turn the volume up!" });
console.log("ok   A line too long ends with a whole sentence.");

// each hour the songs stand in another order under their headings, each still by its own number
const [one, two] = [listed(1), listed(2)].map((x) => x.split("\n"));
assert.notDeepEqual(one, two);
assert.deepEqual([...one].sort(), [...two].sort());
assert.deepEqual(one.filter((l) => l.startsWith("## ")), two.filter((l) => l.startsWith("## ")));
assert.equal(listed(1), one.join("\n"), "and the same within the hour");
console.log("ok   Another order each hour, the same songs and numbers.");
