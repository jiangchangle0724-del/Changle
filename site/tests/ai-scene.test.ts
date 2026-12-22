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

/** A library scene as a script, the way the writer hands one in. */
function script(id: string): string {
  const s = SCENES.find((x) => x.id === id)!;
  const b = SCRIPTS[id];
  const n = s.roles.length;
  const w = (t: { zh: string; en: string }) => `${t.zh} || ${t.en}`;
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
      ...s.roles.flatMap((r, i) => [`${r.name.zh} SAYS: ${w(b.roles[i].steps[k].say)}`, `ASKS ${n > 1 && !(k === 3 && i === n - 1) ? s.roles[(i + 1) % n].name.zh : "大家"}: ${w(b.roles[i].steps[k].ask)}`]),
    ]),
    `SLIP 2: ${w(b.culprit[0])}`,
    `SLIP 3: ${w(b.culprit[1])}`,
    "END",
  ].join("\n");
}
const good = script("office-party-speech");
/** The same with some lines changed: each line that `find` matches, `to` (nothing: left out). */
const but = (find: RegExp, to?: string | ((line: string) => string), from = good) => from.split("\n").flatMap((x) => (find.test(x) ? (to === undefined ? [] : [typeof to === "string" ? to : to(x)]) : [x])).join("\n");

/** The model's answer as it streams: a few characters of the script at a time. */
function stream(text: string, chunk = 37) {
  const out: string[] = [`event: message_start\ndata: ${JSON.stringify({ type: "message_start", message: { usage: { input_tokens: 6000, output_tokens: 1 } } })}\n\n`];
  for (let i = 0; i < text.length; i += chunk) out.push(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + chunk) } })}\n\n`);
  out.push(`event: message_delta\ndata: ${JSON.stringify({ type: "message_delta", usage: { output_tokens: 3000 } })}\n\n`, `event: message_stop\ndata: {"type":"message_stop"}\n\n`);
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

const requests: Request[] = [];
let respond: () => Promise<Response> = async () => stream(good);
globalThis.fetch = async (input, init) => {
  requests.push(new Request(input, init));
  return respond();
};

const { Hub } = await import("../worker/hub");
// (what an AI does is the members' since 2026-12-22; three free ones a day here, to see them counted)
(await import("../worker/membership")).allowance.free = 3;
const { aiScene, checkedScene, readScript, sceneAsk } = await import("../worker/aiScene");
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
const table = { ideas: ["老板的假发", "一只会说话的鹦鹉"], cast: 3, level: "all", family: false, lang: "zh" };
type Line = Record<string, unknown> & { title?: { zh: string }; role?: { name: { zh: string }; dress: string }; lines?: number; scene?: { title: { zh: string }; setup: { en: string }; roles: unknown[]; lines?: { roles: unknown[] }; art?: string; secrets?: unknown[] }; left?: number; off?: string; again?: boolean; spare?: boolean; fault?: string };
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
for (const body of [null, { ...table, ideas: "假发" }, { ...table, ideas: ["一".repeat(61)] }, { ...table, ideas: Array(11).fill("猫") }, { ...table, ideas: [""] }, { ...table, cast: 0 }, { ...table, cast: 7 }, { ...table, cast: 2.5 }, { ...table, level: "hot" }, { ...table, family: "no" }, { ...table, lang: "fr" }])
  assert.equal((await ask(body)).status, 400, JSON.stringify(body));
assert.deepEqual((await ask({ ...table, ideas: ["买一把手枪"] })).lines, [{ off: "words" }]);
assert.deepEqual((await ask({ ...table, family: true, ideas: ["喝醉的叔叔"] })).lines, [{ off: "words" }]);
assert.equal(requests.length, 0);
assert.equal(sceneAsk({ ...table, level: "spicy", family: true })?.level, "all");
console.log("ok   Bad tables and ideas that can't be used never leave the Worker; a family table is never spicy.");

{
  const { lines } = await ask();
  assert.deepEqual(lines[0], { title: SCENES.find((x) => x.id === "office-party-speech")!.title });
  assert.deepEqual(lines.filter((l) => l.role).map((l) => l.role!.name.zh), ["老板", "活动负责人", "实习生"]);
  assert.deepEqual(lines.filter((l) => l.lines).map((l) => l.lines), Array.from({ length: 12 }, (_, i) => i + 1));
  const last = lines[lines.length - 1];
  assert.equal(last.left, 2);
  assert.equal(last.scene!.title.zh, lines[0].title!.zh);
  assert.equal(last.scene!.lines!.roles.length, 3);
  assert.equal(last.scene!.art, PLACES.ktv);
  assert.deepEqual(uses(), [1]);
  // 6000 in at $0.10 and 3000 out at $0.50 a million: 2,100 millionths of a dollar
  assert.equal(spent(), 2100);
  const sent = await requests[0].json();
  assert.equal(sent.model, "claude-haiku-5-5");
  assert.equal(sent.stream, true);
  assert.deepEqual(sent.thinking, { type: "disabled" });
  brief = sent.system[0].text;
  assert.match(brief, /馆长 SAYS: （清嗓子）.* \|\| .*\nASKS 安保员: /);
  const [asked, reminder] = String(sent.messages[0].content).split("\n");
  assert.deepEqual(JSON.parse(asked), { ideas: table.ideas, actors: 3, level: "all", family: false, phones: "most in Chinese, some in English" });
  assert.match(reminder, /^3 actors, .* 12 SAYS lines in all.* 中文 \|\| English\.$/);
  console.log("ok   The title, the roles, line by line, then the scene; one use, and what it cost.");
}

{
  // the first try has a hole in it: another go, both paid for, one use
  const tries = [stream(good.slice(0, good.indexOf("STEP 4"))), stream(good)];
  respond = async () => tries.shift()!;
  const { lines } = await ask();
  const again = lines.filter((l) => l.again);
  assert.equal(again.length, 1);
  assert.equal(again[0].fault, "form");
  assert.equal(again[0].why, "gaps: step 4, 4.1, 4.2, 4.3, slip 2, slip 3");
  // the second is told what was wrong with the first, which had nothing to be told
  const [first, second] = await Promise.all(requests.slice(-2).map(async (x) => String((await x.clone().json()).messages[0].content)));
  assert.ok(!first.includes("last try") && second.endsWith("The last try left lines out. Not this time."), second.slice(-120));
  assert.equal(lines[lines.length - 1].left, 1);
  assert.deepEqual(uses(), [2]);
  assert.equal(spent(), 6300);
  // both no good: no scene, no use
  respond = async () => stream("I'd rather not write this one.");
  assert.deepEqual((await ask()).lines.at(-1), { off: "error", fault: "form", why: "roles 0" });
  respond = async () => new Response("no", { status: 529 });
  const before = requests.length;
  assert.deepEqual((await ask()).lines, [{ off: "error" }]);
  assert.equal(requests.length, before + 1);
  assert.deepEqual(uses(), [2]);
  // English in both halves, and the second try comes to nothing: the table plays the first, for one use
  const plain = good.split("\n").map((x) => x.replace(/^(.*?): (.*) \|\| (.*)$/, "$1: $3 || $3").replace(/^老板 SAYS/, "Boss SAYS")).join("\n");
  for (const [k, second] of [() => stream("I'd rather not write this one."), () => new Response("no", { status: 529 })].entries()) {
    const answers = [() => stream(plain), second];
    respond = async () => answers.shift()!();
    const played = await ask({ ...table, lang: "en" }, `spare-test-phone-${k}`);
    assert.deepEqual(played.lines.filter((l) => l.again).map((l) => l.fault), ["language"]);
    assert.ok(played.lines.some((l) => l.spare) && played.lines.at(-1)!.scene?.setup.en === SCENES.find((x) => x.id === "office-party-speech")!.setup.en, JSON.stringify(played.lines.at(-1)).slice(0, 200));
  }
  console.log("ok   One more go for a scene with a hole in it, and the first if that's no better; none for a server that's down; no scene, no use.");
}

{
  respond = async () => stream(good);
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
  const words = (r: { steps: { say: unknown; ask: unknown }[] }) => r.steps.map(({ say, ask: q }) => ({ say, ask: q }));
  const whole = fine(good);
  assert.deepEqual(whole.lines!.roles.map(words), SCRIPTS["office-party-speech"].roles.map(words));
  assert.deepEqual(whole.lines!.beats, sceneGuide("office-party-speech")!.beats);
  // whom each question is for: whoever it says, and everybody at the very end…
  const to = (x: DramaScene) => x.lines!.roles.map((r) => r.steps.map((st) => st.to));
  assert.deepEqual(to(whole), [[1, 1, 1, 1], [2, 2, 2, 2], [0, 0, 0, undefined]]);
  assert.deepEqual(to(fine(but(/^ASKS 实习生/, (x) => x.replace("实习生", "老板")))), [[1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, undefined]]);
  // …and the next to speak when it doesn't
  assert.deepEqual(to(fine(but(/^ASKS /, (x) => x.replace(/^ASKS .*?:/, "ASKS:")))), to(whole));
  // written a little differently: bold, small letters, a full-width colon, one bar, notes in between
  const loose = good.replace("TITLE: ", "**Title:** ").replace("STEP 2: ", "### Step 2： ").replace(" || ", " | ").replace("\nKIND", "\n\n(that's everyone)\nKIND").replace("老板 SAYS:", "**老板 says**:");
  assert.deepEqual(fine(loose), whole);
  // the roles called something else in the lines: by their place in the round
  assert.deepEqual(fine(but(/ SAYS:/, (x) => x.replace(/^老板/, "王总").replace(/^实习生/, "小王"))).lines!.roles.map(words), whole.lines!.roles.map(words));
  bad("form", /^title$/, but(/^TITLE/));
  bad("form", /^roles 2$/, good.slice(0, good.indexOf("ROLE 3")));
  bad("same", /,/, but(/^ROLE 2/, (x) => x.replace(/: .*/, ": 老板 || Boss")));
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
  // a title with a remark after it, or in English only: neither goes up in lights
  assert.deepEqual(fine(but(/^TITLE/, "TITLE: 假发下火锅（八个字） || The Wig Went In (fits, 19 characters)")).title, { zh: "假发下火锅", en: "The Wig Went In" });
  assert.equal(fine(but(/^TITLE/, "TITLE: The Wig || The Wig")).title.zh, SCENES.find((x) => x.id === "office-party-speech")!.ask.zh);
  // the set-up in the table's own language only: read as it is; in the other's only: written again
  fine(but(/^SETUP/, (x) => x.replace(/\|\|.*/, "|| 全是中文")));
  bad("language", /^zh 1, en 0$/, but(/^SETUP/, "SETUP: All of it in English || All of it in English"));
  bad("words", /^$/, but(/^TWIST/, "TWIST: 有人掏出一把手枪 || Somebody waves a banana"));
  const wine = but(/^TWIST/, "TWIST: 有人端来一瓶红酒 || Somebody brings wine");
  fine(wine);
  bad("words", /^$/, wine, { ...three, family: true });
  // nobody's pet is on the menu; a dog at the table is fine
  bad("words", /^$/, but(/^TWIST/, "TWIST: 他把泰迪当成牛肉片涮了 || He took it for beef"));
  bad("words", /^$/, but(/^TWIST/, "TWIST: 原来是他干的 || He cooked the neighbour's dog"));
  fine(but(/^TWIST/, "TWIST: 大家正吃火锅，狗叼着房卡跑了进来，还撒了一把狗粮 || Everyone's eating when the dog runs in with a hot dog"));
  // an innocent's secret that is the crime all over again, or a slip that names somebody: the room finds another
  const told = check(but(/^SECRET/, (x) => (x === good.split("\n").find((y) => y.startsWith("SECRET")) ? good.split("\n").find((y) => y.startsWith("DEED"))!.replace("DEED: 你", "SECRET: 其实你") : x)));
  assert.ok("scene" in told && told.gaps.join() === "1 secret" && told.scene.roles[0].alibi.zh === "", JSON.stringify(told).slice(0, 200));
  const named = check(but(/^SLIP 2/, "SLIP 2: 第二步老板说话时，你咳嗽一声。 || In step 2, cough when the boss speaks."));
  assert.ok("scene" in named && named.gaps.join() === "slip 2" && !named.scene.lines!.culprit[0].zh.includes("老板"));
  // the English first, as it likes to for an English table: the same scene, whoever is named in either
  const turned = good.split("\n").map((x) => x.replace(/^([^:]*): (.*) \|\| (.*)$/, "$1: $3 || $2").replace(/^老板 SAYS/, "Boss SAYS")).join("\n");
  assert.ok(turned.includes("Boss SAYS: ") && !/^SETUP: [㐀-鿿]/m.test(turned));
  assert.deepEqual(fine(turned), whole);
  assert.deepEqual(check(turned, { ...three, lang: "en" }), check(good, { ...three, lang: "en" }));
  // the odd line with only the table's own language is no reason to have everyone wait for another scene
  const says = (n: number, to: string) => { let k = 0; return but(/ SAYS:/, (x) => (k++ < n ? x.replace(/^(.*?): (.*) \|\| (.*)$/, to) : x)); };
  fine(says(8, "$1: $2 || $2"));
  assert.ok("scene" in check(says(8, "$1: $3 || $3"), { ...three, lang: "en" }));
  bad("language", /^zh 8, en 0$/, says(8, "$1: $3 || $3"));
  bad("language", /^zh 0, en 8$/, says(8, "$1: $2 || $2"), { ...three, lang: "en" });
  // an English table's scene with no Chinese in it: written again, and if that's no better, played as it is
  const english = but(/ \|\| /, (x) => x.replace(/^([A-Z0-9 ]+|.* SAYS|ASKS .*?): .* \|\| (.*)$/, "$1: $2 || $2"), but(/^ROLE /, (x) => x));
  const en = { ...three, lang: "en" as const };
  bad("language", /^zh \d+, en 0$/, english, en);
  assert.ok("scene" in checkedScene(readScript(english), en, true));
  assert.ok("fault" in checkedScene(readScript(english), three, true));
  // a place or a costume it made up: the kind's own picture, and dressed by the role's name
  const odd = fine(but(/^WEARS/, "WEARS: astronaut", but(/^PLACE/, "PLACE: the moon")));
  assert.equal(odd.art, undefined);
  assert.equal(odd.roles[0].dress, undefined);
  // what we show it as examples is up to our own standard
  const shown = brief.split("\nFor {").slice(1).map((x) => x.slice(0, x.indexOf("\nEND")));
  assert.equal(shown.length, 2);
  for (const [i, x] of shown.entries()) {
    const r = check(x, { ...three, cast: i + 3 });
    assert.ok("scene" in r && !r.gaps.length, JSON.stringify(r).slice(0, 300));
    for (const role of r.scene.lines!.roles) for (const st of role.steps) assert.ok(Array.from(st.say.zh).length <= 34 && Array.from(st.ask.zh).length <= 22, st.say.zh + st.ask.zh);
    assert.ok(r.scene.art && r.scene.roles.every((y) => y.dress));
  }
  for (const ideas of [SAMPLE_IDEAS.zh, SAMPLE_IDEAS.en, SAMPLE_4_IDEAS.zh, SAMPLE_4_IDEAS.en]) assert.ok(sceneAsk({ ...table, ideas }));
  console.log("ok   A scene is whole, in both languages, and nothing in it is off limits.");
}

{
  // a table that all reads one language: asked for in that, written in that, half as long
  const book = SCENES.find((x) => x.id === "office-party-speech")!;
  const EN = Object.fromEntries(book.roles.map((r) => [r.name.zh, r.name.en]));
  const half = (g: "zh" | "en", from = good) =>
    from
      .split("\n")
      .map((x) => {
        const m = /^(.*?): (.*) \|\| (.*)$/.exec(x);
        if (!m) return x;
        const key = g === "zh" ? m[1] : m[1].replace(/^(.*)(?= SAYS$)/, (y) => EN[y]).replace(/^ASKS (.*)$/, (_, y: string) => `ASKS ${EN[y] ?? "everybody"}`);
        return `${key}: ${m[g === "zh" ? 2 : 3]}`;
      })
      .join("\n");
  const texts = (x: unknown): { zh: string; en: string }[] => {
    if (!x || typeof x !== "object") return [];
    const t = x as { zh: string; en: string };
    return typeof t.zh === "string" && typeof t.en === "string" ? [t] : Object.values(x).flatMap(texts);
  };
  for (const g of ["zh", "en"] as const) {
    assert.ok(half(g).length < good.length && !half(g).includes("||"));
    respond = async () => stream(half(g));
    const { lines } = await ask({ ...table, lang: g, only: true }, `one-tongue-${g}`);
    const one = (t: { zh: string; en: string }) => ({ zh: t[g], en: t[g] });
    assert.deepEqual(lines[0], { title: one(book.title) });
    assert.deepEqual(lines.filter((l) => l.role).map((l) => l.role!.name), book.roles.map((r) => one(r.name)));
    assert.deepEqual(lines.filter((l) => l.lines).map((l) => l.lines), Array.from({ length: 12 }, (_, i) => i + 1));
    assert.ok(!lines.some((l) => l.again || l.spare));
    const s = lines.at(-1)!.scene as unknown as DramaScene;
    const said = texts(s).filter((t) => t.zh);
    assert.ok(said.length > 40 && said.every((t) => t.zh === t.en), JSON.stringify(said.find((t) => t.zh !== t.en)));
    assert.deepEqual(s.lines!.roles.map((r) => r.steps.map((x) => [x.say, x.to])), SCRIPTS[book.id].roles.map((r, i) => r.steps.map((x, k) => [one(x.say), i < 2 ? i + 1 : k < 3 ? 0 : undefined])));
    const sent = await requests.at(-1)!.json();
    const [asked, reminder] = String(sent.messages[0].content).split("\n");
    assert.deepEqual(JSON.parse(asked), { ideas: table.ideas, actors: 3, level: "all", family: false, language: g === "zh" ? "Chinese" : "English" });
    assert.ok(reminder.endsWith(`All of it in ${g === "zh" ? "Chinese" : "English"}, from TITLE to SLIP 3.`), reminder);
    // the brief says so too, and shows it nothing else (the game's own name apart)
    const told: string = sent.system[0].text;
    assert.ok(!told.includes("||") && told.length < brief.length);
    if (g === "en") assert.equal(told.replace("戏精大赏", "").match(/[㐀-鿿]/), null);
    const shown = told.split("\nFor {").slice(1).map((x) => x.slice(0, x.indexOf("\nEND")));
    for (const [i, x] of shown.entries()) {
      const r = checkedScene(readScript(x, g), { ...sceneAsk({ ...table, lang: g, only: true })!, cast: i + 3 });
      assert.ok("scene" in r && !r.gaps.length, JSON.stringify(r).slice(0, 300));
      assert.ok(r.scene.lines!.roles.every((y, j, all) => y.steps.every((st, k) => st.to === (j < all.length - 1 ? j + 1 : k < 3 ? 0 : undefined))));
      if (g === "en") for (const role of r.scene.lines!.roles) for (const st of role.steps) assert.ok(st.say.en.split(" ").length <= 22 && st.ask.en.split(" ").length <= 14, st.say.en + st.ask.en);
    }
  }
  const only = (lang: "zh" | "en") => sceneAsk({ ...table, lang, only: true })!;
  assert.ok(!only("zh").both && sceneAsk(table)!.both && sceneAsk({ ...table, only: false })!.both && sceneAsk({ ...table, only: "yes" }) === null);
  // in the other language: written again, first try or last; in both after all: the table's half
  for (const last of [false, true]) {
    const r = checkedScene(readScript(half("en"), "zh"), only("zh"), last);
    assert.ok("fault" in r && r.fault === "language" && /^not zh \d\d$/.test(r.why), JSON.stringify(r).slice(0, 200));
    assert.ok("fault" in checkedScene(readScript(half("zh"), "en"), only("en"), last));
  }
  for (const g of ["zh", "en"] as const) assert.deepEqual(checkedScene(readScript(good, g), only(g)), checkedScene(readScript(half(g), g), only(g)));
  const tries = [stream(half("zh")), stream(half("en"))];
  respond = async () => tries.shift()!;
  const { lines } = await ask({ ...table, lang: "en", only: true }, "one-tongue-again");
  assert.deepEqual(lines.filter((l) => l.again).map((l) => l.fault), ["language"]);
  assert.ok(lines.at(-1)!.scene && String((await requests.at(-1)!.json()).messages[0].content).endsWith("A lot of the last try wasn't in English. Not this time."));
  // in English too, an innocent's secret that is the crime all over again is left out, and a slip that names somebody
  const deed = half("en").split("\n").find((x) => x.startsWith("DEED"))!;
  const told = checkedScene(readScript(half("en").replace(/^SECRET: .*$/m, deed.replace("DEED: ", "SECRET: ")).replace(/^SLIP 2: .*$/m, "SLIP 2: In step 2, cough while the boss is talking."), "en"), only("en"));
  assert.ok("scene" in told && told.gaps.join() === "1 secret,slip 2", JSON.stringify(told).slice(0, 300));
  console.log("ok   A table that reads one language gets its scene in that alone.");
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
  respond = async () => stream(solo);
  const { lines } = await ask({ ...table, cast: 1 }, "a-third-test-phone");
  assert.equal(lines.at(-1)!.scene!.secrets!.length, 3);
  const sent = await requests.at(-1)!.json();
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
