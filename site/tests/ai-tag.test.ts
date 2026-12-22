/**
 * 拍价签 (/tools/price): price tags read off a photo: the real Hub with in-memory SQLite, a stand-in for the
 * model, and the check every number goes through.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-tag.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { MOST_TAGS, PHOTO_BYTES, readTag } from "../src/shared/priceTag";
import { judge, tagUnit } from "../src/tools/price/compare";

const requests: Request[] = [];
const say = (tags: unknown, usage = { input_tokens: 3000, output_tokens: 90 }) => Response.json({ content: [{ type: "tool_use", name: "read_tags", input: { tags } }], usage });
const TWO = [
  { price: 5.49, amount: 355, unit: "ml", count: 1 },
  { price: 12.49, amount: 650, unit: "ml", count: 1 },
];
let respond: () => Promise<Response> = async () => say(TWO);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const { aiTag, checkedTags } = await import("../worker/aiTag");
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
const env: { DEV_SHOW_CODES: string; MASTER_EMAIL: string; ANTHROPIC_API_KEY: string; AI_MONTHLY_CAP_USD?: string; DEV_FAKE_TAG?: string } = { DEV_SHOW_CODES: "1", MASTER_EMAIL: "owner@example.test", ANTHROPIC_API_KEY: "" };
const hub = new Hub(ctx as never, env);
await ready!;

const photo = (bytes = 2000, type = "image/jpeg") => new Request("https://rooms.test/api/ai/tag", { method: "POST", headers: { "Content-Type": type, "Content-Length": String(bytes) }, body: new Uint8Array(bytes).fill(7) });
type Reply = { tags?: { price: string; qty: string; unit: string; cur?: string }[]; left?: number | null; off?: string; error?: string };
async function snap(device = "tag-test-phone", req = photo()): Promise<{ status: number } & Reply> {
  const res = await aiTag(req, env, hub as never, { token: "", device });
  return { status: res.status, ...((await res.json()) as Reply) };
}
const spent = () => Number((db.prepare("SELECT micro_usd AS n FROM ai_spend").all()[0] as { n: number } | undefined)?.n ?? 0);
const uses = () => db.prepare("SELECT n FROM uses").all().map((r) => Number((r as { n: number }).n));

// 1. nothing leaves without a key, or for something that isn't a photo
assert.deepEqual(await snap(), { status: 200, off: "key" });
env.ANTHROPIC_API_KEY = "fetch-stub";
assert.equal((await snap("p", photo(2000, "application/pdf"))).status, 400);
assert.equal((await snap("p", photo(20))).status, 400);
assert.equal((await snap("p", photo(PHOTO_BYTES + 1))).status, 413);
assert.equal(requests.length, 0);
console.log("ok   No key, not a picture, nothing in it, too big: nothing is asked.");

// 2. two tags: the numbers as someone would type them, one use taken, the cost recorded
assert.deepEqual(await snap(), { status: 200, tags: [{ price: "5.49", qty: "355", unit: "ml" }, { price: "12.49", qty: "650", unit: "ml" }], left: 2 });
assert.equal(requests.length, 1);
const sent = (await requests[0].json()) as { model: string; tool_choice: { name: string }; messages: { content: { type: string; source?: { media_type: string; data: string } }[] }[] };
assert.equal(sent.model, "claude-haiku-5-5");
assert.equal(sent.tool_choice.name, "read_tags");
assert.equal(sent.messages[0].content[0].source!.media_type, "image/jpeg");
assert.equal(Buffer.from(sent.messages[0].content[0].source!.data, "base64").length, 2000);
assert.equal(spent(), Math.ceil(3000 * 0.1 + 90 * 0.5));
assert.deepEqual(uses(), [1]);
console.log("ok   Two tags read, one use taken, the photo sent whole and once.");

// 3. a photo with nothing to read costs nobody a use; neither does a failure
respond = async () => say([]);
assert.deepEqual(await snap(), { status: 200, off: "none" });
respond = async () => new Response("busy", { status: 529 });
assert.deepEqual(await snap(), { status: 200, off: "error" });
respond = async () => {
  throw new Error("no route");
};
assert.deepEqual(await snap(), { status: 200, off: "error" });
assert.deepEqual(uses(), [1]);
assert.equal(spent(), 2 * Math.ceil(3000 * 0.1 + 90 * 0.5));
console.log("ok   Nothing on the photo, or no answer: no use is taken (what it cost is still counted).");

// 4. three a day, all AI features together; another phone has its own
respond = async () => say(TWO);
assert.equal((await snap()).left, 1);
assert.equal((await snap()).left, 0);
const asked = requests.length;
assert.deepEqual(await snap(), { status: 200, off: "limit" });
assert.equal(requests.length, asked);
assert.equal((await snap("another-phone")).left, 2);
console.log("ok   Three free a day, then no more is asked.");

// 5. the month's money
env.AI_MONTHLY_CAP_USD = "0.0001";
assert.deepEqual(await snap("third-phone"), { status: 200, off: "cap" });
delete env.AI_MONTHLY_CAP_USD;
env.DEV_FAKE_TAG = "1";
const before = requests.length;
assert.equal((await snap("local")).tags?.length, 2);
assert.equal(requests.length, before);
delete env.DEV_FAKE_TAG;
console.log("ok   Over the month's cap nothing is asked; the local stand-in asks nobody.");

// 6. every number is checked, and reads as the tool writes it
const read = (x: unknown) => readTag(x);
assert.deepEqual(read({ price: 7.99, amount: 355, unit: "ml", count: 12 }), { price: "7.99", qty: "12×355", unit: "ml" });
assert.deepEqual(read({ price: 5, amount: 1.89, unit: "l", count: 1 }), { price: "5", qty: "1.89", unit: "l" });
assert.deepEqual(read({ price: 3.5, amount: 1, unit: "lb", count: 1, currency: "USD" }), { price: "3.50", qty: "1", unit: "lb", cur: "USD" });
assert.deepEqual(read({ price: 12.8, amount: 1, unit: "jin", count: 0, currency: "CNY" }), { price: "12.80", qty: "1", unit: "jin", cur: "CNY" });
assert.deepEqual(read({ price: 2, amount: 0.5, unit: "kg", count: 1.5, currency: "XYZ" }), { price: "2", qty: "0.5", unit: "kg" });
for (const bad of [null, "tag", {}, { price: 0, amount: 1, unit: "g" }, { price: -2, amount: 1, unit: "g" }, { price: "5", amount: 1, unit: "g" }, { price: 5, amount: 0, unit: "g" }, { price: 5, amount: 1, unit: "cup" }, { price: 1e6, amount: 1, unit: "g" }, { price: 5, amount: NaN, unit: "g" }, { price: 5, amount: 0.00001, unit: "g" }])
  assert.equal(read(bad), null, JSON.stringify(bad));
assert.equal(checkedTags({ content: [{ type: "tool_use", name: "read_tags", input: { tags: Array(9).fill(TWO[0]) } }] }).length, MOST_TAGS);
assert.deepEqual(checkedTags({ content: [{ type: "text" }] }), []);
assert.deepEqual(checkedTags({}), []);
console.log("ok   Only prices, sizes and units that make sense; four tags at most.");

// 7. what is read goes on the shelf as it is
const tags = checkedTags({ content: [{ type: "tool_use", name: "read_tags", input: { tags: [{ price: 7.99, amount: 355, unit: "ml", count: 12 }, { price: 3.29, amount: 2, unit: "l", count: 1 }] } }] });
const look = judge(tags, null);
assert.equal(look.verdict, "win");
assert.deepEqual(look.best, [1]);
assert.equal(look.pct, 12);
assert.ok(tags.every((t) => tagUnit(t.unit).id === t.unit));
console.log("ok   A 12-pack and a 2 L bottle, straight onto the shelf.");
console.log("\nall good");
