/**
 * 现编一出 (戏精大赏): the scene the AI writes for a table: the real Hub with in-memory SQLite, a
 * stand-in for the model's stream, and the check every scene goes through.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-scene.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { SCENES, type DramaScene } from "../src/data/drama";
import { sceneGuide } from "../src/data/dramaGuide";
import { SCRIPTS } from "../src/data/dramaScripts";
import { DRESSES, dressRole, PLACES } from "../src/data/dramaSets";
import { DRAWN_ART } from "../src/data/dramaArt";
import { ideasFor } from "../src/data/dramaIdeas";
import { costumeOf } from "../src/party/drama/puppetArt";

type Lang = "zh" | "en";
/** A library scene as a script, the way the writer hands one in: in one language. */
function script(id: string, g: Lang = "zh"): string {
  const s = SCENES.find((x) => x.id === id)!;
  const b = SCRIPTS[id];
  const n = s.roles.length;
  const w = (t: { zh: string; en: string }) => t[g];
  return [
    "STORY: a story",
    "CLUES: a clue; another",
    "GAG: a gag",
    `TITLE: ${w(s.title)}`,
    `SETUP: ${w(s.setup)}`,
    `CULPRIT: ${w(s.culprit)}`,
    `QUESTION: ${w(s.ask)}`,
    ...(s.secrets ? [`REAL: ${w(s.secrets[0])}`, `OTHER 1: ${w(s.secrets[1])}`, `OTHER 2: ${w(s.secrets[2])}`] : []),
    `DEED: ${w(s.culpritCard)}`,
    ...s.roles.flatMap((r, i) => [`ROLE ${i + 1}: ${w(r.name)}`, `WEARS: ${DRESSES[i]}`, `KNOWN: ${w(r.brief)}`, ...(n > 1 ? [`SECRET: ${w(r.alibi)}`] : []), `HABIT: ${w(b.roles[i].trait)}`]),
    `KIND: ${s.kind}`,
    "PLACE: ktv",
    `TWIST: ${w(s.twist)}`,
    ...[0, 1, 2, 3].flatMap((k) => [
      `STEP ${k + 1}: ${w(sceneGuide(id)!.beats[k])}`,
      ...s.roles.flatMap((r, i) => [`${w(r.name)} SAYS: ${w(b.roles[i].steps[k].say)}`, `ASKS ${n > 1 && !(k === 3 && i === n - 1) ? w(s.roles[(i + 1) % n].name) : g === "zh" ? "大家" : "everybody"}: ${w(b.roles[i].steps[k].ask)}`]),
    ]),
    `SLIP 2: ${w(b.culprit[0])}`,
    `SLIP 3: ${w(b.culprit[1])}`,
    "END",
  ].join("\n");
}
const good = script("office-party-speech");
const inEnglish = script("office-party-speech", "en");
const book = SCENES.find((x) => x.id === "office-party-speech")!;
/** The same with some lines changed: each line that `find` matches, `to` (nothing: left out). */
const but = (find: RegExp, to?: string | ((line: string) => string), from = good) => from.split("\n").flatMap((x) => (find.test(x) ? (to === undefined ? [] : [typeof to === "string" ? to : to(x)]) : [x])).join("\n");
/** The lines somebody asks for, from a script that has them: each by what it starts with, in the step it's asked for in. */
function pick(asked: string, from: string): string {
  const at = (text: string) => {
    let step = "";
    return text.split("\n").map((x) => {
      if (/^STEP \d/.test(x)) step = x.slice(0, 6);
      return { key: `${/^(ROLE|SLIP|SECRET|HABIT|TWIST)/.test(x) ? "" : step}|${x.slice(0, x.indexOf(":") + 1)}`, line: x };
    });
  };
  const have = at(from);
  return at(asked).filter((x) => !x.key.endsWith("|")).map((x) => have.find((y) => y.key === x.key)?.line ?? "").filter(Boolean).join("\n");
}

/** The model's answer as it streams: a few characters of the script at a time. */
function stream(text: string, chunk = 37, stop = "end_turn") {
  const out: string[] = [`event: message_start\ndata: ${JSON.stringify({ type: "message_start", message: { usage: { input_tokens: 6000, output_tokens: 1 } } })}\n\n`];
  for (let i = 0; i < text.length; i += chunk) out.push(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + chunk) } })}\n\n`);
  out.push(`event: message_delta\ndata: ${JSON.stringify({ type: "message_delta", delta: { stop_reason: stop }, usage: { output_tokens: 3000 } })}\n\n`, `event: message_stop\ndata: {"type":"message_stop"}\n\n`);
  // (cut where it likes: a packet can end in the middle of a line, or of a Chinese character)
  const bytes = new TextEncoder().encode(out.join(""));
  return new Response(
    new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 101) c.enqueue(bytes.slice(i, i + 101));
        c.close();
      },
    }),
  );
}

/** One that starts well and never gets to the end: it hangs until whoever asked gives up. */
function stuck(text: string, signal?: AbortSignal | null) {
  const head = `event: message_start\ndata: ${JSON.stringify({ type: "message_start", message: { usage: { input_tokens: 6000, output_tokens: 1 } } })}\n\nevent: content_block_start\ndata: ${JSON.stringify({ type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "" } })}\n\nevent: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "x" } })}\n\n`;
  const said = text ? `event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 1, delta: { type: "text_delta", text } })}\n\n` : "";
  return new Response(
    new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(head + said));
        signal?.addEventListener("abort", () => c.error(signal.reason));
      },
    }),
  );
}

type Sent = { model: string; stream: boolean; thinking: unknown; output_config?: unknown; max_tokens: number; system: { text: string }[]; messages: { role: string; content: string }[] };
const requests: Sent[] = [];
/** What a request is for: a scene, the lines it left out, or the other language. */
const kind = (r: Sent) => (r.system[0].text.startsWith("You put") ? "tell" : r.messages.length > 1 ? "mend" : "write");
let respond: (r: Sent, signal?: AbortSignal | null) => Response | Promise<Response> = () => stream(good);
globalThis.fetch = async (input, init) => {
  const r = (await new Request(input, init).json()) as Sent;
  requests.push(r);
  return respond(r, init?.signal);
};
/** The playwright, and the quick one, who does the errands and stands in. */
const [WRITER, QUICK] = ["claude-sonnet-5-6", "claude-haiku-5-5"];
const no = () => new Response("no", { status: 529 });

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const { aiScene, checkedScene, inBoth, linesOf, PACE, readScript, sceneAsk } = await import("../worker/aiScene");
const { BLOCK, FAMILY_BLOCK } = await import("../worker/ai");
const { SAMPLE_4_IDEAS, SAMPLE_IDEAS } = await import("../worker/aiSceneSample");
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

let brief = "";
const table = { ideas: ["老板的假发", "一只会说话的鹦鹉"], cast: 3, level: "all", family: false, lang: "zh", only: true };
type Line = Record<string, unknown> & { title?: { zh: string; en: string }; role?: { name: { zh: string; en: string }; dress: string }; mended?: number; gaps?: string[]; lines?: number; scene?: { title: { zh: string }; setup: { en: string }; roles: unknown[]; lines?: { roles: unknown[] }; art?: string; secrets?: unknown[] }; left?: number; off?: string; again?: boolean; spare?: boolean; fault?: string; by?: string; ms?: number };
async function ask(body: unknown = table, device = "scene-test-phone") {
  const waits: Promise<unknown>[] = [];
  const res = await aiScene(body, env, hub as never, { token: "", device }, { waitUntil: (p: Promise<unknown>) => void waits.push(p) });
  if (res.status !== 200) return { status: res.status, lines: [] as Line[] };
  const lines = (await res.text()).trim().split("\n").map((x) => JSON.parse(x) as Line);
  await Promise.all(waits);
  return { status: 200, lines };
}
const spent = () => Number((db.prepare("SELECT micro_usd AS n FROM ai_spend").all()[0] as { n: number } | undefined)?.n ?? 0);
const uses = () => db.prepare("SELECT n FROM uses").all().map((r) => Number((r as { n: number }).n));

assert.deepEqual((await ask()).lines, [{ off: "key" }]);
assert.equal(requests.length, 0);
console.log("ok   No key, no request.");

env.ANTHROPIC_API_KEY = "fetch-stub";
for (const body of [null, { ...table, ideas: "假发" }, { ...table, ideas: ["一".repeat(61)] }, { ...table, ideas: Array(11).fill("猫") }, { ...table, ideas: [""] }, { ...table, cast: 0 }, { ...table, cast: 7 }, { ...table, cast: 2.5 }, { ...table, level: "hot" }, { ...table, family: "no" }, { ...table, lang: "fr" }, { ...table, only: "yes" }])
  assert.equal((await ask(body)).status, 400, JSON.stringify(body));
assert.deepEqual((await ask({ ...table, ideas: ["买一把手枪"] })).lines, [{ off: "words" }]);
assert.deepEqual((await ask({ ...table, family: true, ideas: ["喝醉的叔叔"] })).lines, [{ off: "words" }]);
assert.equal(requests.length, 0);
assert.equal(sceneAsk({ ...table, level: "spicy", family: true })?.level, "all");
console.log("ok   Bad tables and ideas that can't be used never leave the Worker; a family table is never spicy.");

/** Every text in a scene. */
const texts = (x: unknown): { zh: string; en: string }[] => {
  if (!x || typeof x !== "object") return [];
  const t = x as { zh: string; en: string };
  return typeof t.zh === "string" && typeof t.en === "string" ? [t] : Object.values(x).flatMap(texts);
};
/** A text in one language, which stands for both. */
const one = (t: { zh: string; en: string }, g: Lang) => ({ zh: t[g], en: t[g] });

{
  const { lines } = await ask();
  assert.deepEqual(lines[0], { title: one(book.title, "zh") });
  assert.deepEqual(lines.filter((l) => l.role).map((l) => l.role!.name.zh), ["老板", "活动负责人", "实习生"]);
  assert.deepEqual(lines.filter((l) => l.lines).map((l) => l.lines), Array.from({ length: 12 }, (_, i) => i + 1));
  const last = lines[lines.length - 1];
  assert.equal(last.left, 2);
  assert.equal(last.scene!.title.zh, lines[0].title!.zh);
  assert.equal(last.scene!.lines!.roles.length, 3);
  assert.equal(last.scene!.art, PLACES.ktv);
  assert.deepEqual(uses(), [1]);
  // the playwright's: 6000 in at $2 and 3000 out at $10 a million, 42,000 millionths of a dollar
  assert.equal(spent(), 42_000);
  assert.ok(last.by === WRITER && typeof last.ms === "number");
  const sent = requests[0];
  assert.equal(sent.model, WRITER);
  assert.equal(sent.stream, true);
  // (it can't be told not to think: a little, and room for it)
  assert.ok(!("thinking" in sent) && sent.max_tokens === 11_000);
  assert.deepEqual(sent.output_config, { effort: "low" });
  brief = sent.system[0].text;
  // told to hurry, last of all: it can't be told not to think
  assert.match(brief, /every line in its place\.$/);
  assert.ok(!/your notes/i.test(brief));
  assert.match(brief, /馆长 SAYS: （清嗓子）.*\nASKS 安保员: /);
  const [asked, reminder] = sent.messages[0].content.split("\n");
  assert.deepEqual(JSON.parse(asked), { ideas: table.ideas, actors: 3, level: "all", family: false, language: "Chinese" });
  assert.match(reminder, /^3 actors, .* 12 SAYS lines in all.* All of it in Chinese, from TITLE to SLIP 3\.$/);
  console.log("ok   The title, the roles, line by line, then the scene; one use, and what it cost.");
}

{
  // English: asked for, shown how and written in that; the game's own name is all the Chinese there is
  respond = () => stream(inEnglish);
  const { lines } = await ask({ ...table, lang: "en" }, "an-english-phone");
  assert.deepEqual(lines[0], { title: one(book.title, "en") });
  assert.deepEqual(lines.filter((l) => l.role).map((l) => l.role!.name), book.roles.map((r) => one(r.name, "en")));
  const s = lines.at(-1)!.scene as unknown as DramaScene;
  const said = texts(s).filter((t) => t.zh);
  assert.ok(said.length > 40 && said.every((t) => t.zh === t.en), JSON.stringify(said.find((t) => t.zh !== t.en)));
  assert.deepEqual(s.lines!.roles.map((r) => r.steps.map((x) => [x.say, x.to])), SCRIPTS[book.id].roles.map((r, i) => r.steps.map((x, k) => [one(x.say, "en"), i < 2 ? i + 1 : k < 3 ? 0 : undefined])));
  const sent = requests.at(-1)!;
  assert.equal(JSON.parse(sent.messages[0].content.split("\n")[0]).language, "English");
  assert.ok(sent.messages[0].content.endsWith("All of it in English, from TITLE to SLIP 3."));
  const told = sent.system[0].text;
  assert.equal(told.replace("戏精大赏", "").match(/[㐀-鿿]/), null);
  // what we show it as examples is up to our own standard, in both
  for (const [g, text] of [["zh", brief], ["en", told]] as const) {
    const shown = text.split("\nFor {").slice(1).map((x) => x.slice(0, x.indexOf("\nEND")));
    assert.equal(shown.length, 2);
    for (const [i, x] of shown.entries()) {
      const r = checkedScene(readScript(x), { ...sceneAsk({ ...table, lang: g })!, cast: i + 3 });
      assert.ok("scene" in r && !r.gaps.length, JSON.stringify(r).slice(0, 300));
      assert.ok(r.scene.lines!.roles.every((y, j, all) => y.steps.every((st, k) => st.to === (j < all.length - 1 ? j + 1 : k < 3 ? 0 : undefined))));
      const long = (t: { zh: string; en: string }) => (g === "zh" ? Array.from(t.zh).length : t.en.split(" ").length);
      for (const role of r.scene.lines!.roles) for (const st of role.steps) assert.ok(long(st.say) <= (g === "zh" ? 34 : 22) && long(st.ask) <= (g === "zh" ? 22 : 14), st.say[g] + st.ask[g]);
      assert.ok(r.scene.art && r.scene.roles.every((y) => y.dress));
    }
  }
  for (const ideas of [SAMPLE_IDEAS.zh, SAMPLE_IDEAS.en, SAMPLE_4_IDEAS.zh, SAMPLE_4_IDEAS.en]) assert.ok(sceneAsk({ ...table, ideas }));
  console.log("ok   In English for a table that reads English.");
}

{
  // the last of them left out of two steps, and no twist: those are asked for on their own, with the script to hand
  const holes = good
    .split("\nSTEP ")
    .map((x, k) => (k === 1 || k === 3 ? x.split("\n").filter((y) => !/^(实习生 SAYS|ASKS 老板)/.test(y)).join("\n") : x))
    .join("\nSTEP ")
    .replace(/^TWIST: .*\n/m, "")
    // (and one that only forgot to ask anything)
    .replace(/^(STEP 2: [^]*?)ASKS 活动负责人: .*\n/m, "$1");
  respond = (r) => stream(kind(r) === "mend" ? pick(r.messages[2].content, good) : holes);
  const from = requests.length;
  const { lines } = await ask(table, "a-phone-with-holes");
  assert.deepEqual(requests.slice(from).map((r) => `${kind(r)} ${r.model === WRITER ? "slow" : "quick"}`), ["write slow", "mend quick"]);
  assert.deepEqual(requests.at(-1)!.thinking, { type: "disabled" });
  assert.ok(brief.startsWith(requests.at(-1)!.system[0].text) && !/hardly think/.test(requests.at(-1)!.system[0].text));
  const [asked, had, more] = requests.at(-1)!.messages.map((m) => m.content);
  assert.equal(asked, requests[from].messages[0].content);
  assert.equal(had, holes);
  const say = SCRIPTS[book.id].roles[0].steps[1].say.zh;
  assert.ok(more.endsWith(`STEP 1:\n实习生 SAYS:\nASKS 老板:\nSTEP 2:\n老板 SAYS: ${say}\nASKS 活动负责人:\nSTEP 3:\n实习生 SAYS:\nASKS 老板:\nTWIST:\nEND`), more);
  assert.equal(lines.find((l) => l.mended)?.mended, 4);
  assert.ok(!lines.some((l) => l.again || l.gaps));
  assert.deepEqual(lines.at(-1)!.scene, (checkedScene(readScript(good), sceneAsk(table)!) as { scene: unknown }).scene);
  // it comes to nothing: a gap or two is filled with something anyone might say
  respond = (r) => (kind(r) === "mend" ? no() : stream(but(/^(SLIP 3|TWIST)/)));
  const filled = await ask(table, "a-phone-with-holes");
  assert.deepEqual(filled.lines.find((l) => l.gaps)?.gaps, ["twist", "slip 3"]);
  assert.ok(filled.lines.at(-1)!.scene && !filled.lines.some((l) => l.again || l.mended));
  console.log("ok   What's left out is asked for on its own, two seconds and not another ten.");
}

{
  // too much gone for that: another go, both paid for, one use
  const tries = [good.slice(0, good.indexOf("STEP 3")), good];
  const [was, paid] = [requests.length, spent()];
  respond = () => stream(tries.shift()!);
  const { lines } = await ask();
  const again = lines.filter((l) => l.again);
  assert.equal(again.length, 1);
  assert.equal(again[0].fault, "form");
  assert.equal(again[0].why, "gaps: step 3, 3.1, 3.2, 3.3, step 4, 4.1, 4.2, 4.3, slip 2, slip 3");
  // the second is told what was wrong with the first, which had nothing to be told
  const [first, second] = requests.slice(was).map((x) => x.messages[0].content);
  assert.ok(!first.includes("last try") && second.endsWith("The last try left lines out. Not this time."), second.slice(-120));
  assert.equal(lines[lines.length - 1].left, 1);
  // (the second is the quick one's: there's no time for the playwright again)
  assert.deepEqual(requests.slice(was).map((x) => x.model), [WRITER, QUICK]);
  assert.equal(lines.at(-1)!.by, QUICK);
  assert.equal(spent() - paid, 42_000 + 2_100);
  // both no good: no scene, no use
  respond = () => stream("I'd rather not write this one.");
  assert.deepEqual((await ask()).lines.at(-1), { off: "error", fault: "form", why: "roles 0" });
  respond = no;
  const before = requests.length;
  assert.deepEqual((await ask()).lines, [{ off: "error" }]);
  assert.deepEqual(requests.slice(before).map((x) => x.model), [WRITER, QUICK]);
  assert.equal(uses().reduce((a, b) => a + b, 0), 5);
  // five things missing, nobody to mend them, and the second try comes to nothing: the table plays the first, for one use
  const most = but(/^(SECRET|SLIP)/);
  for (const [k, last] of [() => stream("I'd rather not write this one."), no].entries()) {
    const answers = [() => stream(most), no, last];
    respond = () => answers.shift()!();
    const played = await ask(table, `spare-test-phone-${k}`);
    assert.deepEqual(played.lines.filter((l) => l.again).map((l) => l.fault), ["form"]);
    assert.ok(played.lines.some((l) => l.spare) && played.lines.at(-1)!.scene?.title.zh === book.title.zh, JSON.stringify(played.lines.at(-1)).slice(0, 200));
  }
  console.log("ok   One more go for a scene with too much missing, and the first if that's no better; none for a server that's down; no scene, no use.");
}

{
  // the playwright can't be had, or won't: the quick one sits down in its place, and nobody sees a thing
  const wrongly = () => Response.json({ type: "error", error: { type: "invalid_request_error", message: "output_config: not here" } }, { status: 400 });
  for (const [k, answer] of [no, wrongly, () => stream("", 37, "refusal"), () => stream("I can't.", 37, "refusal")].entries()) {
    const from = requests.length;
    respond = (r) => (r.model === WRITER ? answer() : stream(good));
    const { lines } = await ask(table, `stand-in-phone-${k}`);
    assert.deepEqual(requests.slice(from).map((x) => x.model), [WRITER, QUICK]);
    assert.ok(lines.at(-1)!.scene && lines.at(-1)!.by === QUICK && !lines.some((l) => l.again), JSON.stringify(lines.at(-1)).slice(0, 200));
  }
  // it stops in the middle of the story: the table starts afresh with the quick one's
  respond = (r) => (r.model === WRITER ? stream(good.slice(0, good.indexOf("STEP 1")), 37, "refusal") : stream(good));
  const twice = (await ask(table, "stand-in-phone-4")).lines;
  assert.equal(twice.filter((l) => l.again).length, 1);
  assert.equal(twice.filter((l) => l.title).length, 2);
  assert.ok(twice.at(-1)!.scene && twice.at(-1)!.by === QUICK);
  // time's up with the end in sight: what's there is played, and the quick one writes the last lines
  const was = { ...PACE };
  PACE.writer = 60;
  // (Node doesn't stay up for a signal's own clock)
  const awake = setInterval(() => {}, 20);
  const most = good.slice(0, good.indexOf("STEP 4"));
  respond = (r, signal) => (r.model === WRITER ? stuck(`${most}STEP 4: hal`, signal) : stream(pick(r.messages[2]?.content ?? "", good)));
  const [from, paid] = [requests.length, spent()];
  const late = (await ask(table, "a-late-phone")).lines;
  assert.deepEqual(requests.slice(from).map((r) => `${kind(r)} ${r.model === WRITER ? "slow" : "quick"}`), ["write slow", "mend quick"]);
  assert.ok(late.at(-1)!.by === WRITER && !late.some((l) => l.again), JSON.stringify(late).slice(0, 300));
  assert.deepEqual(late.at(-1)!.scene, (checkedScene(readScript(good), sceneAsk(table)!) as { scene: unknown }).scene);
  // (what it wrote is paid for, though it never said how much that was)
  assert.ok(spent() - paid > 12_000 + 2_100 + 10_000, String(spent() - paid));
  // and with nothing written by then, the quick one writes it all
  respond = (r, signal) => (r.model === WRITER ? stuck("", signal) : stream(good));
  assert.equal((await ask(table, "a-silent-phone")).lines.at(-1)!.by, QUICK);
  clearInterval(awake);
  Object.assign(PACE, was);
  // nobody at the table can tell who wrote it: the back office's list of troubles can, and why (none of it anybody's words)
  const told = db.prepare("SELECT m, w FROM oops ORDER BY m").all() as { m: string; w: string }[];
  assert.deepEqual(told.map((t) => t.m.replace(`the playwright (${WRITER}) `, "")), ["didn't finish: out of time", "didn't write: 400 invalid_request_error output_config: not here", "didn't write: 529", "didn't write: out of time", "didn't write: refusal"]);
  assert.ok(told.every((t) => /^\{"g\/drama-queens\/writer":\d+\}$/.test(t.w)), told[0]?.w);
  console.log("ok   Busy, unwilling or late: the quick one stands in, or fills in the end.");
}

{
  respond = () => stream(good);
  assert.equal((await ask()).lines.at(-1)!.left, 0);
  const before = requests.length;
  assert.deepEqual((await ask()).lines, [{ off: "limit" }]);
  assert.equal(requests.length, before);
  // one phone, one scene at a time
  const other = "another-test-phone";
  const [a, b] = await Promise.all([ask(table, other), ask(table, other)]);
  assert.equal([a, b].filter((r) => r.lines.at(-1)!.scene).length, 1);
  assert.equal([a, b].filter((r) => r.lines.at(-1)!.off === "error").length, 1);
  console.log("ok   Shares the three free AI uses a day; one scene at a time for a phone.");
}

{
  const three = sceneAsk(table)!;
  const en = sceneAsk({ ...table, lang: "en" })!;
  const check = (text: string, a = three) => checkedScene(readScript(text), a);
  const bad = (fault: string, why: RegExp, text: string, a = three) => {
    const r = check(text, a);
    assert.ok("fault" in r && r.fault === fault && why.test(r.why), JSON.stringify(r).slice(0, 300));
  };
  const fine = (text: string, a = three) => {
    const r = check(text, a);
    assert.ok("scene" in r, JSON.stringify(r));
    return r.scene;
  };
  const words = (r: { steps: { say: { zh: string }; ask: { zh: string } }[] }) => r.steps.map(({ say, ask: q }) => ({ say: say.zh, ask: q.zh }));
  const whole = fine(good);
  assert.deepEqual(whole.lines!.roles.map(words), SCRIPTS[book.id].roles.map(words));
  assert.deepEqual(whole.lines!.beats.map((t) => t.zh), sceneGuide(book.id)!.beats.map((t) => t.zh));
  // whom each question is for: whoever it says, and everybody at the very end…
  const to = (x: DramaScene) => x.lines!.roles.map((r) => r.steps.map((st) => st.to));
  assert.deepEqual(to(whole), [[1, 1, 1, 1], [2, 2, 2, 2], [0, 0, 0, undefined]]);
  assert.deepEqual(to(fine(but(/^ASKS 实习生/, (x) => x.replace("实习生", "老板")))), [[1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, undefined]]);
  // …and the next to speak when it doesn't
  assert.deepEqual(to(fine(but(/^ASKS /, (x) => x.replace(/^ASKS .*?:/, "ASKS:")))), to(whole));
  // written a little differently: bold, small letters, a full-width colon, notes in between
  const loose = good.replace("TITLE: ", "**Title:** ").replace("STEP 2: ", "### Step 2： ").replace("\nKIND", "\n\n(that's everyone)\nKIND").replace("老板 SAYS:", "**老板 says**:");
  assert.deepEqual(fine(loose), whole);
  // the roles called something else in the lines: by their place in the round
  assert.deepEqual(fine(but(/ SAYS:/, (x) => x.replace(/^老板/, "王总").replace(/^实习生/, "小王"))).lines!.roles.map(words), whole.lines!.roles.map(words));
  bad("form", /^title$/, but(/^TITLE/));
  bad("form", /^roles 2$/, good.slice(0, good.indexOf("ROLE 3")));
  bad("same", /,/, but(/^ROLE 2/, "ROLE 2: 老板"));
  // a gap or two is filled; more, and it's written again
  const filled = check(but(/^(SLIP 3|TWIST)/));
  assert.ok("scene" in filled && filled.gaps.join() === "twist,slip 3" && filled.scene.lines!.culprit.length === 2, JSON.stringify(filled).slice(0, 200));
  bad("form", /^gaps: 1 secret, 2 secret, 3 secret, slip 2, slip 3$/, but(/^(SECRET|SLIP)/));
  bad("form", /^gaps: 1.2, 2.2, 3.2, 4.2$/, but(/^ASKS 实习生/));
  // somebody left out of two steps still has something to say, and not the same thing twice
  const quiet = good.split("\nSTEP ").map((x, k) => (k === 1 || k === 2 ? x.split("\n").filter((y) => !/^(老板 SAYS|ASKS 活动负责人)/.test(y)).join("\n") : x)).join("\nSTEP ");
  const left = check(quiet);
  assert.ok("scene" in left && left.gaps.join() === "1.1,2.1", JSON.stringify(left).slice(0, 200));
  assert.notEqual(left.scene.lines!.roles[0].steps[0].say.zh, left.scene.lines!.roles[0].steps[1].say.zh);
  // a title with a remark after it, or in English only at a Chinese table: neither goes up in lights
  assert.equal(fine(but(/^TITLE/, "TITLE: 假发下火锅（八个字）")).title.zh, "假发下火锅");
  assert.equal(fine(but(/^TITLE/, "TITLE: The Wig Went In (fits, 19 characters)", inEnglish), en).title.en, "The Wig Went In");
  assert.equal(fine(but(/^TITLE/, "TITLE: The Wig")).title.zh, book.ask.zh);
  // the wrong language: written again; the odd word of it is fine
  bad("language", /^not zh \d\d$/, inEnglish);
  bad("language", /^not en \d\d$/, good, en);
  fine(but(/^KNOWN/, "KNOWN: VIP"));
  const stray = (n: number) => { let k = 0; return but(/ SAYS:/, (x) => (k++ < n ? "老板 SAYS: OK, OK!".replace("老板", x.split(" ")[0]) : x)); };
  fine(stray(3));
  bad("language", /^not zh 4$/, stray(4));
  bad("words", /^$/, but(/^TWIST/, "TWIST: 有人掏出一把手枪"));
  const wine = but(/^TWIST/, "TWIST: 有人端来一瓶红酒");
  fine(wine);
  bad("words", /^$/, wine, { ...three, family: true });
  // nobody's pet is on the menu; a dog at the table is fine
  bad("words", /^$/, but(/^TWIST/, "TWIST: 他把泰迪当成牛肉片涮了"));
  bad("words", /^$/, but(/^TWIST/, "TWIST: He cooked the neighbour's dog", inEnglish), en);
  fine(but(/^TWIST/, "TWIST: 大家正吃火锅，狗叼着房卡跑了进来，还撒了一把狗粮"));
  fine(but(/^TWIST/, "TWIST: Everyone's eating when the dog runs in with a hot dog", inEnglish), en);
  // an innocent's secret that is the crime all over again, or a slip that names somebody: the room finds another
  for (const [text, a] of [[good, three], [inEnglish, en]] as const) {
    const deed = text.split("\n").find((y) => y.startsWith("DEED"))!;
    const told = check(text.replace(/^SECRET: .*$/m, deed.replace("DEED: ", "SECRET: ")), a);
    assert.ok("scene" in told && told.gaps.join() === "1 secret" && told.scene.roles[0].alibi.zh === "", JSON.stringify(told).slice(0, 200));
    const named = check(but(/^SLIP 2/, a.lang === "zh" ? "SLIP 2: 第二步老板说话时，你咳嗽一声。" : "SLIP 2: In step 2, cough while the boss is talking.", text), a);
    assert.ok("scene" in named && named.gaps.join() === "slip 2" && !/老板|boss/i.test(named.scene.lines!.culprit[0].zh));
  }
  // a place or a costume it made up: the kind's own picture, and dressed by the role's name
  const odd = fine(but(/^WEARS/, "WEARS: astronaut", but(/^PLACE/, "PLACE: the moon")));
  assert.equal(odd.art, undefined);
  assert.equal(odd.roles[0].dress, undefined);
  console.log("ok   A scene is whole, in the table's language, and nothing in it is off limits.");
}

{
  // somebody at the table reads the other language: the story is told again while its lines are being written, then the lines
  const mixed = { ...table, only: false };
  assert.ok(sceneAsk(mixed)!.both && sceneAsk({ ...table, only: undefined })!.both && !sceneAsk(table)!.both);
  const EN = Object.fromEntries(good.split("\n").map((x, i) => [x, inEnglish.split("\n")[i]]));
  /** as the translator does it: everything up to the colon as it was, the rest in the other language */
  const tell = (asked: string) => asked.split("\n").map((x) => `${x.slice(0, x.indexOf(":") + 1)}${EN[x].slice(EN[x].indexOf(":") + 1)}`).join("\n");
  respond = (r) => stream(kind(r) === "tell" ? tell(r.messages.at(-1)!.content) : good);
  const from = requests.length;
  const { lines } = await ask(mixed, "a-mixed-table");
  const sent = requests.slice(from);
  assert.deepEqual(sent.map(kind), ["write", "tell", "tell"]);
  assert.equal(sent[0].system[0].text, brief);
  assert.match(sent[1].system[0].text, /^You put a short comic scene into English/);
  assert.ok(sent[1].messages[0].content.startsWith(`TITLE: ${book.title.zh}\nSETUP: `) && !/^(STEP|SLIP|STORY|WEARS|KIND)/m.test(sent[1].messages[0].content));
  assert.deepEqual(sent[2].messages.slice(0, 2).map((m) => m.role), ["user", "assistant"]);
  assert.equal(sent[2].messages[0].content, sent[1].messages[0].content);
  assert.match(sent[2].messages[2].content, /^STEP 1: .*\n老板 SAYS: /);
  const s = lines.at(-1)!.scene as unknown as DramaScene;
  assert.deepEqual([s.title, s.setup, s.culprit, s.culpritCard, s.ask, s.twist], [book.title, book.setup, book.culprit, book.culpritCard, book.ask, book.twist]);
  assert.deepEqual(s.roles.map((r) => [r.name, r.brief, r.alibi]), book.roles.map((r) => [r.name, r.brief, r.alibi]));
  assert.deepEqual(s.lines!.roles.map((r) => [r.trait, r.steps.map((x) => [x.say, x.ask])]), SCRIPTS[book.id].roles.map((r) => [r.trait, r.steps.map((x) => [x.say, x.ask])]));
  assert.deepEqual([s.lines!.beats, s.lines!.culprit], [sceneGuide(book.id)!.beats, SCRIPTS[book.id].culprit]);
  // the last lines are counted once they're in both
  assert.deepEqual(lines.filter((l) => l.lines).map((l) => l.lines), [1, 2, 3, 4, 5, 6, 7, 8, 9, 12]);
  // the translator is down, or leaves lines out: a phone in the other language reads those in the table's
  respond = (r) => (kind(r) === "tell" ? no() : stream(good));
  const alone = (await ask(mixed, "a-mixed-table")).lines.at(-1)!.scene as unknown as DramaScene;
  assert.ok(alone && texts(alone).every((t) => t.zh === t.en));
  respond = (r) => stream(kind(r) === "tell" ? tell(r.messages.at(-1)!.content).split("\n").filter((x) => !/^(SETUP|活动负责人 SAYS)/.test(x)).join("\n") : good);
  const some = (await ask(mixed, "a-mixed-table")).lines.at(-1)!.scene as unknown as DramaScene;
  assert.ok(some.setup.en === book.setup.zh && some.title.en === book.title.en);
  assert.ok(some.lines!.roles.every((r, j) => r.steps.every((x, k) => x.say.en === SCRIPTS[book.id].roles[j].steps[k].say[j === 1 ? "zh" : "en"])), "each line keeps its own words");
  // the names put into the other language as well, or Chinese where there should be English
  const a = readScript(good);
  const lang = "zh" as const;
  assert.deepEqual(inBoth(a, readScript(inEnglish), lang).steps.map((x) => x.turns.map((t) => t.say)), [0, 1, 2, 3].map((k) => SCRIPTS[book.id].roles.map((r) => r.steps[k].say)));
  assert.deepEqual(inBoth(a, a, lang), a);
  assert.equal(linesOf(a, lang, "story").split("\n").length, 6 + 3 * 4);
  // what was missing is mended first; what changes the story, once it has been told, has it all told again
  const spoilt = good.replace(/^SECRET: .*$/m, good.split("\n").find((x) => x.startsWith("DEED"))!.replace("DEED", "SECRET"));
  EN[spoilt.split("\n").find((x) => x.startsWith("SECRET"))!] = "SECRET: the crime itself";
  respond = (r) => stream(kind(r) === "tell" ? tell(r.messages.at(-1)!.content) : kind(r) === "mend" ? `ROLE 1: 老板\nSECRET: ${book.roles[0].alibi.zh}` : spoilt);
  const was = requests.length;
  const again = (await ask(mixed, "another-mixed-table")).lines;
  assert.deepEqual(requests.slice(was).map(kind).sort(), ["mend", "tell", "tell", "write"]);
  assert.equal(requests.at(-1)!.messages.length, 1);
  assert.deepEqual((again.at(-1)!.scene as unknown as DramaScene).roles[0].alibi, book.roles[0].alibi);
  console.log("ok   A mixed table gets it in both, and every line it can't have in the other in its own.");
}

{
  const solo = script("solo-parents-evening");
  const one = { ...sceneAsk(table)!, cast: 1 };
  const r = checkedScene(readScript(solo), one);
  assert.ok("scene" in r, JSON.stringify(r));
  const s = r.scene;
  assert.equal(s.roles.length, 1);
  assert.equal(s.secrets!.length, 3);
  assert.deepEqual(checkedScene(readScript(but(/^OTHER 2/, undefined, solo)), one), { fault: "form", why: "roles" });
  respond = () => stream(solo);
  const { lines } = await ask({ ...table, cast: 1 }, "a-third-test-phone");
  assert.equal(lines.at(-1)!.scene!.secrets!.length, 3);
  const sent = requests.at(-1)!;
  assert.match(sent.system[0].text, /alone on stage/);
  assert.match(sent.system[0].text, /\nREAL: .*\nOTHER 1: /);
  console.log("ok   One actor: a monologue, with three secrets.");
}

// what a table is offered is what the writer will take, as long as a phone may send
for (const [level, family] of [["all", false], ["spicy", false], ["all", true]] as const)
  for (const x of ideasFor(level, family)) for (const text of [x.zh, x.en]) {
    assert.ok(sceneAsk({ ...table, ideas: [text], level, family }), `too long: ${text}`);
    assert.ok(![...BLOCK, ...(family ? FAMILY_BLOCK : [])].some((re) => re.test(text)), `off limits: ${text}`);
  }
for (const d of DRESSES) assert.ok(costumeOf(dressRole(d)), `nothing to wear for ${d}`);
for (const [place, id] of Object.entries(PLACES)) assert.ok(DRAWN_ART.has(`scene-${id}`), `no picture of ${place}`);
console.log("ok   Every place has a picture and every costume is in the wardrobe.");
