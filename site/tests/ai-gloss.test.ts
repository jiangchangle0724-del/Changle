/**
 * 神回复's answers in the other language, and the cards and penalties a table writes for itself (worker/aiGloss.ts): real Hub
 * routes, in-memory SQLite, a stand-in for fetch.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-gloss.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const usage = { input_tokens: 90, cache_read_input_tokens: 700, output_tokens: 40 };
const requests: Request[] = [];
type Sent = { model: string; max_tokens: number; system: { text: string }[]; messages: { content: string }[]; tool_choice: { name: string } };
type Said = { n: number; prompt: string; answer: string; into: string };
const sentLast = async () => JSON.parse(await requests.at(-1)!.clone().text()) as Sent;
/** these lines, each for the answer it was asked for, as it should be */
const said = async (lines: string[]) => {
  const { answers } = JSON.parse((await sentLast()).messages[0].content) as { answers: Said[] };
  return Response.json({ content: [{ type: "tool_use", name: "translate", input: { lines: lines.map((line, i) => ({ n: answers[i].n, answer: answers[i].answer, means: "", line })) } }], usage });
};
let respond: () => Promise<Response> = async () => said(["The delivery guy is my ex", "法庭见"]);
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

const wish = {
  lines: [
    { ask: "工作群里最怕看到的一句话", asked: "The worst thing to see in the work chat", text: " 外卖小哥是我前任 " },
    { ask: "A new name for your Wi-Fi", text: "See you in court" },
  ],
};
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
  {}, { lines: [] }, { lines: "外卖" }, { lines: [null] }, { lines: ["外卖"] }, { lines: [{ ...one, text: "" }] }, { lines: [{ ...one, text: 7 }] },
  { lines: [{ ...one, text: "长".repeat(GLOSS.line + 1) }] }, { lines: [{ ...one, ask: "长".repeat(GLOSS.ask + 1) }] }, { lines: [{ ...one, asked: 7 }] }, { lines: [{ text: "没有题目" }] },
  { lines: [{ ...one, text: "666" }] }, { lines: Array(GLOSS.many + 1).fill(one) },
]) assert.equal((await call(no)).status, 400, JSON.stringify(no));
assert.equal(requests.length, 0);
console.log("ok   A request that isn't one is turned away before it costs anything.");

const rows = (table: string) => db.prepare(`SELECT * FROM ${table}`).all().map((r) => ({ ...r })) as Record<string, string | number>[];
assert.deepEqual(await gloss(), { lines: ["The delivery guy is my ex", "法庭见"] });
assert.equal(rows("uses").length, 0);
console.log("ok   Anybody's phone may ask, signed in or not, and it is nobody's use of the members' AI.");

const sent = await sentLast();
assert.deepEqual(JSON.parse(sent.messages[0].content), {
  answers: [{ n: 1, prompt: "工作群里最怕看到的一句话 / The worst thing to see in the work chat", answer: "外卖小哥是我前任", into: "English" }, { n: 2, prompt: "A new name for your Wi-Fi", answer: "See you in court", into: "Simplified Chinese" }],
});
assert.equal(sent.tool_choice.name, "translate");
assert.ok(!sent.system[0].text.includes("外卖小哥"), "what people wrote stays out of the instructions");
assert.ok(sent.max_tokens < 2500);
console.log("ok   Each line comes back in its place, in the other language; what people wrote goes only in the message.");

type Ask = [text: string, to: "zh" | "en", prompt?: string];
/** what is made of what came back: `asked` with the prompt in the language the line is to be in */
const read = (lines: unknown, ...asked: Ask[]) =>
  checkedGloss({ content: [{ type: "tool_use", name: "translate", input: { lines } }] } as never, asked.map(([text, to, prompt = ""]) => ({ text, to, ask: "", asked: prompt })));
const line = (n: number, answer: string, l: unknown) => ({ n, answer, means: "", line: l });
const back = (l: unknown, text = "快报警", to: "zh" | "en" = "en", prompt = "") => read([line(1, text, l)], [text, to, prompt])?.[0];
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
assert.equal(back(null), undefined, "none came at all");
assert.equal(back("x".repeat(GLOSS.out + 1)), "", "an essay is no line");
// the prompt comes along now and then (all of these came from the real one on the first evening): the answer is what stands after it
assert.equal(back("Boss says we're one big family, you reply → So how do we split the inheritance", "那遗产怎么分"), "So how do we split the inheritance");
assert.equal(back("健身房最没用的东西：那个哼哧哼哧喘粗气的哥们", "the guy grunting", "zh", "健身房里最没用的器械"), "那个哼哧哼哧喘粗气的哥们");
assert.equal(back("Its real job: providing emotional value", "提供情绪价值", "en", "Your cat's real job"), "providing emotional value");
assert.equal(back("老板说我们是一家人，你说", "not my circus not my monkeys", "zh", "老板说「我们是一家人」，你回"), undefined, "the prompt in its place is no answer");
assert.equal(back("Barbecue, we're cooked (芭比Q了)", "芭比Q了"), "Barbecue, we're cooked", "nor does it need a note");
assert.equal(back("Plot twist: it was me", "没想到吧，是我", "en", "Who ate the cake"), "Plot twist: it was me", "a colon of its own stays");
assert.equal(back("Home → bar → home", "家→酒吧→家"), "Home → bar → home", "and an arrow");
assert.equal(back("温哥华灰熊队球迷会（3）", "Vancouver Grizzlies fan club (3)", "zh"), "温哥华灰熊队球迷会（3）", "and a bracket");
assert.equal(back("The one line that you are the most afraid to see in the work group chat: are you there?", "在吗"), "", "too long to be the answer");
assert.equal(back("Asking for a friend: how long can a houseplant live on nothing but red wine", "帮朋友问一下，绿萝只喝红酒能活多久"), "Asking for a friend: how long can a houseplant live on nothing but red wine", "a long answer may take as long");
// each line goes to the answer it was made for, whatever number it says (one slipped by a line, too)
const three: Ask[] = [["not my circus not my monkeys", "zh"], ["cool, can I borrow the car", "zh"], ["在吗", "en"]];
assert.deepEqual(read([line(1, three[0][0], "关我什么事"), line(2, three[1][0], "行，车借我开开"), line(3, "在吗？", "You there?")], ...three), ["关我什么事", "行，车借我开开", "You there?"]);
assert.deepEqual(read([line(2, three[0][0], "关我什么事"), line(3, three[1][0], "行，车借我开开")], ...three), ["关我什么事", "行，车借我开开", null], "one that didn't come is asked for again");
assert.deepEqual(read([line(1, "something else entirely", "关我什么事"), null, "x", line(3, "在吗", 7)], ...three), null, "nobody's line under an answer");
assert.deepEqual(read([line(1, "Not my circus, not my monkey", "关我什么事")], three[0]), ["关我什么事"], "a slip in the copy is no other answer");
assert.equal(read([], three[0]), null);
assert.equal(read("Call the police", three[0]), null);
assert.equal(checkedGloss({} as never, [{ text: "快报警", to: "en", ask: "", asked: "" }]), null);
console.log("ok   A line belongs to its answer, without the prompt, and one that says nothing new to anybody is left out.");

// 大家出的题 (真心话大冒险) and the table's penalty go the same way, with what they are in place of a prompt
type Carded = { n: number; kind: string; card: string; into: string };
const carded = async (lines: unknown[]) => {
  const { cards } = JSON.parse((await sentLast()).messages[0].content) as { cards: Carded[] };
  return Response.json({ content: [{ type: "tool_use", name: "translate", input: { lines: lines.map((l, i) => ({ n: cards[i].n, card: cards[i].card, means: "", line: l })) } }], usage });
};
const asking = requests.length;
for (const no of [
  { cards: [] }, { cards: "真心话" }, { cards: [null] }, { cards: [{ text: "学猫叫" }] }, { cards: [{ kind: "secret", text: "学猫叫" }] }, { cards: [{ kind: "dare", text: "" }] },
  { cards: [{ kind: "dare", text: "长".repeat(GLOSS.card + 1) }] }, { cards: [{ kind: "truth", text: "666" }] }, { cards: Array(GLOSS.many + 1).fill({ kind: "dare", text: "学猫叫" }) },
]) assert.equal((await call(no, "card-phone")).status, 400, JSON.stringify(no));
assert.equal(requests.length, asking);
const cards = { cards: [{ kind: "truth", text: "在座谁最抠门" }, { kind: "dare", text: "Sing to P1 for ten seconds" }, { kind: "penalty", text: "十个俯卧撑" }] };
// (in English with a name in Chinese in it: it goes into Chinese)
respond = async () => carded(["你会跟老王约会吗？"]);
assert.deepEqual(await gloss({ cards: [{ kind: "truth", text: "Would you ever go on a date with 老王?" }] }, "card-phone"), { lines: ["你会跟老王约会吗？"] });
respond = async () => carded(["Who here hates spending money the most?", "对着 P1 唱十秒。", "10 push-ups"]);
assert.deepEqual(await gloss(cards, "card-phone"), { lines: ["Who here hates spending money the most?", "对着 P1 唱十秒。", "10 push-ups"] });
const card = await sentLast();
assert.deepEqual(JSON.parse(card.messages[0].content), {
  cards: [{ n: 1, kind: "truth", card: "在座谁最抠门", into: "English" }, { n: 2, kind: "dare", card: "Sing to P1 for ten seconds", into: "Simplified Chinese" }, { n: 3, kind: "penalty", card: "十个俯卧撑", into: "English" }],
});
assert.ok(card.system[0].text !== sent.system[0].text && card.system[0].text.includes("Truth or Dare") && !card.system[0].text.includes("抠门"), "a card has instructions of its own, and stays out of them");
assert.equal(rows("uses").length, 0, "nobody's use of the members' AI either");
const turned = (l: unknown, text: string, to: "zh" | "en" = "en", kind = "dare") =>
  checkedGloss({ content: [{ type: "tool_use", name: "translate", input: { lines: [{ n: 1, card: text, means: "", line: l }] } }] } as never, [{ text, to, kind, ask: "", asked: "" }])?.[0];
assert.equal(turned("Dare: Kiss the person on your left on the cheek.", "亲一下左边的人的脸"), "Kiss the person on your left on the cheek.", "what it is isn't said again");
assert.equal(turned("Truth: a game you hate?", "真心话：你讨厌什么游戏"), "Truth: a game you hate?", "(unless the card says so itself)");
assert.equal(turned("Kiss the person on your right on the cheek.", "亲一下左边的人的脸"), undefined, "the wrong person: asked for again");
assert.equal(turned("Arm-wrestle the person opposite you.", "和对面的人掰手腕"), "Arm-wrestle the person opposite you.");
assert.equal(turned("Arm-wrestle the person next to you.", "和对面的人掰手腕"), undefined);
assert.equal(turned("Everyone on both sides of you gets a hug.", "抱一下左右两边的人"), "Everyone on both sides of you gets a hug.", "both sides are neither");
assert.equal(turned("亲一下右边的人。", "Kiss the person on your right.", "zh"), "亲一下右边的人。");
assert.equal(turned("亲一下左边的人。", "Kiss the person on your right.", "zh"), undefined);
assert.equal(turned("现在就唱。", "Sing right now.", "zh"), "现在就唱。", "right now is no seat");
assert.ok(turned("If you had to live with someone here for a whole year, and you could not say no to anything they asked you to do at home, from the dishes to the cat, who would you pick, and what is the very first thing that you would fight about, do you think?", "如果必须和在座的一个人同居一整年，而且家里的事都得听 TA 的，从洗碗到喂猫，你选谁？你们第一次吵架会是因为什么？", "en", "truth"), "a long card may take as long");
assert.equal(turned("十个俯卧撑", "十个俯卧撑", "en", "penalty"), "", "said back as it was");
assert.equal(turned("唱一句 Let It Go，要大声", "大声唱 Let It Go"), "", "or in the language it came in");
assert.equal(turned("Say “我爱你” to P1.", "对P1说我爱你"), "Say “我爱你” to P1.", "what somebody is to say may stay in it");
assert.equal(turned("Do ten push-ups in front of everybody while they count out loud", "十个俯卧撑", "en", "penalty"), "", "too long for its stamp");
console.log("ok   A card somebody wrote goes the same way: what it is, its words, and the same seat in both languages.");

respond = async () => said([]);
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
