/**
 * 神回复's answers in the other language (worker/aiGloss.ts): real Hub routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-gloss.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const usage = { input_tokens: 90, cache_read_input_tokens: 700, output_tokens: 40 };
const said = (lines: unknown) => Response.json({ content: [{ type: "tool_use", name: "translate", input: { lines } }], usage });
const requests: Request[] = [];
let respond: () => Promise<Response> = async () => said(["So what. What are you going to do about it", "哈哈"]);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
const { checkedGloss, FREE_GLOSS, GLOSS } = await import("../worker/aiGloss");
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

const wish = { lines: [{ ask: "工作群里最怕看到的一句话", text: " 如何呢，又能怎 " }, { ask: "A new name for your Wi-Fi", text: "h h" }] };
const call = (body: unknown, device = "gloss-test-phone") => hub.call({ method: "POST", path: "/ai/gloss", body, token: "", device, ip: "192.0.2.1" });
async function gloss(body: unknown = wish, device?: string) {
  const r = await call(body, device);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json as { lines?: string[]; off?: string };
}

assert.deepEqual(await gloss(), { off: "key" });
assert.equal(requests.length, 0);
console.log("ok   No key, no request.");

env.ANTHROPIC_API_KEY = "test-only-placeholder";
const one = wish.lines[0];
for (const no of [
  {}, { lines: [] }, { lines: "如何呢" }, { lines: [null] }, { lines: ["如何呢"] }, { lines: [{ ...one, text: "" }] }, { lines: [{ ...one, text: 7 }] },
  { lines: [{ ...one, text: "长".repeat(GLOSS.line + 1) }] }, { lines: [{ ...one, ask: "长".repeat(GLOSS.ask + 1) }] }, { lines: [{ text: "没有题目" }] },
  { lines: [{ ...one, text: "666" }] }, { lines: Array(GLOSS.many + 1).fill(one) },
]) assert.equal((await call(no)).status, 400, JSON.stringify(no));
assert.equal(requests.length, 0);
console.log("ok   A request that isn't one is turned away before it costs anything.");

const rows = (table: string) => db.prepare(`SELECT * FROM ${table}`).all().map((r) => ({ ...r })) as Record<string, string | number>[];
assert.deepEqual(await gloss(), { lines: ["So what. What are you going to do about it", "哈哈"] });
assert.equal(rows("uses").length, 0);
console.log("ok   Anybody's phone may ask, signed in or not, and it is nobody's use of the members' AI.");

const sent = JSON.parse(await requests[0].clone().text()) as { model: string; max_tokens: number; system: { text: string }[]; messages: { content: string }[]; tool_choice: { name: string } };
assert.deepEqual(JSON.parse(sent.messages[0].content), { answers: [{ ask: "工作群里最怕看到的一句话", text: "如何呢，又能怎", to: "en" }, { ask: "A new name for your Wi-Fi", text: "h h", to: "zh" }] });
assert.equal(sent.tool_choice.name, "translate");
assert.ok(!sent.system[0].text.includes("如何呢"), "what people wrote stays out of the instructions");
assert.ok(sent.max_tokens < 2000);
console.log("ok   Each line comes back in its place, in the other language; what people wrote goes only in the message.");

const read = (lines: unknown, ...asked: [text: string, to: "zh" | "en"][]) => checkedGloss({ content: [{ type: "tool_use", name: "translate", input: { lines } }] } as never, asked.map(([text, to]) => ({ text, to })));
const back = (line: unknown, text = "快报警", to: "zh" | "en" = "en") => read([line], [text, to])?.[0];
assert.equal(back("Call the police"), "Call the police");
assert.equal(back(' "Call the police" '), "Call the police", "not in quotes");
assert.equal(back("“Call the police”"), "Call the police");
assert.equal(back('The Wi-Fi is called "Stop Stealing"', "Wi-Fi 名叫「别偷了」"), 'The Wi-Fi is called "Stop Stealing"', "quotes of its own stay");
assert.equal(back('"Hi" and "bye"', "「你好」和「再见」"), '"Hi" and "bye"');
assert.equal(back("Call\nthe   police"), "Call the police", "on one line");
assert.equal(back("Where did 老王 go", "老王去哪了"), "Where did 老王 go", "a name in its own letters");
assert.equal(back("去问 Kev", "Ask Kev", "zh"), "去问 Kev");
assert.equal(back("快报警"), "", "said back as it was");
assert.equal(back("快，报警！"), "", "or nearly");
assert.equal(back("赶紧叫警察"), "", "in the language it came in");
assert.equal(back("Call the police!", "Call the police", "zh"), "");
assert.equal(back("Ring the cops", "Call the police", "zh"), "");
assert.equal(back("666", "厉害"), "666", "nothing in letters is nobody's language");
assert.equal(back(""), "", "it would rather not");
assert.equal(back(null), "");
assert.equal(back("x".repeat(GLOSS.out + 1)), "", "an essay is no line");
assert.deepEqual(read(["Call the police", 3, "哈哈"], ["快报警", "en"], ["加钱", "en"], ["haha", "zh"]), ["Call the police", "", "哈哈"], "one that won't do leaves the others");
assert.equal(read(["Call the police"], ["快报警", "en"], ["加钱", "en"]), null, "one too few: whose is whose?");
assert.equal(read("Call the police", ["快报警", "en"]), null);
assert.equal(checkedGloss({} as never, [{ text: "快报警", to: "en" }]), null);
console.log("ok   A line that says nothing new to anybody is left out; a list that doesn't match is no answer.");

respond = async () => said(["only one"]);
assert.deepEqual(await gloss(), { off: "error" });
respond = async () => new Response("no", { status: 500 });
assert.deepEqual(await gloss(), { off: "error" });
respond = async () => said(["So what", "哈哈"]);
console.log("ok   An answer that didn't work out is no answer.");

// what strangers may spend has its ends: so many times a day from a phone, and from a network
const lines = { lines: ["So what", "哈哈"] };
FREE_GLOSS.phone = 5;
let had = 0;
while (!(await gloss(wish, "another-phone")).off) had++;
assert.equal(had, 5);
assert.deepEqual(await gloss(wish, "another-phone"), { off: "limit" });
assert.deepEqual(await gloss(wish, "a-third-phone"), lines, "the next phone at the table still can");
FREE_GLOSS.net = 12;
for (had = 0; had < 50 && !(await gloss(wish, `phone-${had}`)).off; ) had++;
assert.ok(had > 0 && had < 12, `the network's own (${had})`);
const asked = requests.length;
assert.deepEqual(await gloss(wish, "one-more-phone"), { off: "limit" });
assert.equal(requests.length, asked);
console.log("ok   So many a day from one phone, and from one network; past that nothing is asked for.");

// and so has the money: their part of the month's, counted beside the whole
const { aiGloss } = await import("../worker/aiGloss");
const sql = { exec: ctx.storage.sql.exec } as never;
const now = Date.now();
const from = (uid: string, master: boolean, allow = () => true) => aiGloss(sql, { ANTHROPIC_API_KEY: "test-only-placeholder" }, uid, master, "", wish, now, allow).then((x) => x.json);
const spend = () => Object.fromEntries(rows("ai_spend").map((x) => [String(x.month).split("@").length > 1 ? "free" : "all", Number(x.micro_usd)]));
const was = spend();
assert.ok(was.free > 0 && was.all === was.free, JSON.stringify(was));
assert.deepEqual(await from("somebody", false), lines);
assert.ok(spend().free > was.free && spend().all > was.all);
db.prepare("UPDATE ai_spend SET micro_usd = ? WHERE month LIKE 'gloss@%'").run(FREE_GLOSS.usd * 1_000_000);
assert.deepEqual(await from("somebody", false), { off: "cap" });
console.log("ok   Their part of the month's money is counted beside the whole, and ends by itself.");

// a member's phone, or the owner's, goes on past both, and spends none of theirs
db.prepare("INSERT INTO members (uid, tier, until, since, source) VALUES ('a-member', 'gift', ?, 0, 'admin')").run(now + 86400_000);
const theirs = spend().free;
for (const [uid, master] of [["owner", true], ["a-member", false]] as const) for (let i = 0; i < 8; i++) assert.deepEqual(await from(uid, master, () => false), lines, uid);
assert.equal(spend().free, theirs);
assert.equal(rows("uses").length, 0);
console.log("ok   A member's and the owner's go on all night.");
