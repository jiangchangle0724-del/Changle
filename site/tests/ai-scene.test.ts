/**
 * 现编一出 (戏精大赏): the scene the AI writes for a table: the real Hub with in-memory SQLite, a
 * stand-in for the model's stream, and the check every scene goes through.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/ai-scene.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { SCENES } from "../src/data/drama";
import { sceneGuide } from "../src/data/dramaGuide";
import { SCRIPTS } from "../src/data/dramaScripts";
import { DRESSES, dressRole, PLACES } from "../src/data/dramaSets";
import { DRAWN_ART } from "../src/data/dramaArt";
import { ideasFor } from "../src/data/dramaIdeas";
import { costumeOf } from "../src/party/drama/puppetArt";

type Obj = Record<string, unknown>;
/** A library scene on the writer's form. */
function form(id: string) {
  const s = SCENES.find((x) => x.id === id)!;
  const b = SCRIPTS[id];
  const n = s.roles.length;
  const step = (k: number): Obj => ({
    beat: sceneGuide(id)!.beats[k],
    ...Object.fromEntries(s.roles.map((r, i) => [`role${i + 1}_to_${n > 1 && i < n - 1 ? `role${i + 2}` : n > 1 && k < 3 ? "role1" : "everyone"}`, { who: r.name.zh, say: b.roles[i].steps[k].say, ask: b.roles[i].steps[k].ask }])),
  });
  return {
    plan: { story: "a story", clues: s.roles.map(() => "a clue"), gag: "a gag" },
    title: s.title,
    setup: s.setup,
    culprit: s.culprit,
    ask: s.ask,
    ...(s.secrets ? { secrets: { real: s.secrets[0], other1: s.secrets[1], other2: s.secrets[2] } as Obj } : {}),
    deed: s.culpritCard,
    roles: Object.fromEntries(s.roles.map((r, i) => [`role${i + 1}`, { name: r.name, dress: DRESSES[i], brief: r.brief, ...(n > 1 ? { secret: r.alibi } : {}), habit: b.roles[i].trait }])) as Record<string, Obj>,
    kind: s.kind,
    place: "ktv",
    twist: s.twist,
    step1: step(0),
    step2: step(1),
    step3: step(2),
    step4: step(3),
    slips: { step2: b.culprit[0], step3: b.culprit[1] } as Obj,
  };
}
const good = form("office-party-speech");

/** The model's answer as it streams: a few characters of the form at a time. */
function stream(input: unknown, chunk = 37) {
  const json = typeof input === "string" ? input : JSON.stringify(input);
  const out: string[] = [`event: message_start\ndata: ${JSON.stringify({ type: "message_start", message: { usage: { input_tokens: 6000, output_tokens: 1 } } })}\n\n`];
  for (let i = 0; i < json.length; i += chunk) out.push(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: json.slice(i, i + chunk) } })}\n\n`);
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
const { aiScene, checkedScene, readForm, sceneAsk } = await import("../worker/aiScene");
const { BLOCK, FAMILY_BLOCK } = await import("../worker/ai");
const { SAMPLE, SAMPLE_IDEAS } = await import("../worker/aiSceneSample");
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

const table = { ideas: ["老板的假发", "一只会说话的鹦鹉"], cast: 3, level: "all", family: false, lang: "zh" };
type Line = Record<string, unknown> & { title?: { zh: string }; role?: { name: { zh: string }; dress: string }; lines?: number; scene?: { title: { zh: string }; roles: unknown[]; lines?: { roles: unknown[] }; art?: string; secrets?: unknown[] }; left?: number; off?: string; again?: boolean };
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
  assert.deepEqual(lines[0], { title: good.title });
  assert.deepEqual(lines.filter((l) => l.role).map((l) => l.role!.name.zh), ["老板", "活动负责人", "实习生"]);
  assert.deepEqual(lines.filter((l) => l.lines).map((l) => l.lines), Array.from({ length: 12 }, (_, i) => i + 1));
  const last = lines[lines.length - 1];
  assert.equal(last.left, 2);
  assert.equal(last.scene!.title.zh, good.title.zh);
  assert.equal(last.scene!.lines!.roles.length, 3);
  assert.equal(last.scene!.art, PLACES.ktv);
  assert.deepEqual(uses(), [1]);
  // 6000 in at $0.10 and 3000 out at $0.50 a million: 2,100 millionths of a dollar
  assert.equal(spent(), 2100);
  const sent = await requests[0].json();
  assert.equal(sent.model, "claude-haiku-5-5");
  assert.equal(sent.stream, true);
  assert.deepEqual(sent.tool_choice, { type: "tool", name: "write_scene" });
  assert.equal(sent.tools[0].eager_input_streaming, true);
  // every line has a name of its own: who speaks, and whom they ask
  assert.deepEqual(sent.tools[0].input_schema.properties.step1.required, ["beat", "role1_to_role2", "role2_to_role3", "role3_to_role1"]);
  assert.deepEqual(sent.tools[0].input_schema.properties.step4.required, ["beat", "role1_to_role2", "role2_to_role3", "role3_to_everyone"]);
  assert.deepEqual(JSON.parse(sent.messages[0].content), { ideas: table.ideas, actors: 3, level: "all", family: false, table: "Chinese" });
  console.log("ok   The title, the roles, line by line, then the scene; one use, and what it cost.");
}

{
  // the first try has a hole in it: another go, both paid for, one use
  const tries = [stream({ ...good, step4: {} }), stream(good)];
  respond = async () => tries.shift()!;
  const { lines } = await ask();
  const again = lines.filter((l) => l.again);
  assert.equal(again.length, 1);
  assert.equal(again[0].fault, "form");
  assert.match(String(again[0].why), /^gaps: step4.beat step4.role1_to_role2/);
  assert.equal(lines[lines.length - 1].left, 1);
  assert.deepEqual(uses(), [2]);
  assert.equal(spent(), 6300);
  // both no good: no scene, no use
  respond = async () => stream(JSON.stringify(good).slice(0, 3000));
  assert.deepEqual((await ask()).lines.at(-1), { off: "error", fault: "form", why: "unread" });
  respond = async () => new Response("no", { status: 529 });
  const before = requests.length;
  assert.deepEqual((await ask()).lines, [{ off: "error" }]);
  assert.equal(requests.length, before + 1);
  assert.deepEqual(uses(), [2]);
  console.log("ok   One more go for a scene with a hole in it; none for a server that's down; no scene, no use.");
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
  const check = (change: Record<string, unknown>, a = three) => checkedScene({ ...good, ...change }, a);
  const bad = (fault: string, why: RegExp, change: Record<string, unknown>, a = three) => {
    const r = check(change, a);
    assert.ok("fault" in r && r.fault === fault && why.test(r.why), JSON.stringify([change, r]).slice(0, 300));
  };
  const fine = (change: Record<string, unknown>, a = three) => {
    const r = check(change, a);
    assert.ok("scene" in r, JSON.stringify(r));
    return r.scene;
  };
  const words = (r: { steps: { say: unknown; ask: unknown }[] }) => r.steps.map(({ say, ask: q }) => ({ say, ask: q }));
  assert.deepEqual(fine({}).lines!.roles.map(words), SCRIPTS["office-party-speech"].roles.map(words));
  // whom each question is for: the next to speak, and everybody at the very end…
  const nobody = { zh: "你说呢？", en: "Well?" };
  const plain = Object.fromEntries([1, 2, 3, 4].map((k) => [`step${k}`, Object.fromEntries(Object.entries(good[`step${k}` as "step1"]).map(([key, x]) => [key, key === "beat" ? x : { ...(x as Obj), ask: nobody }]))]));
  assert.deepEqual(fine(plain).lines!.roles.map((r) => r.steps.map((x) => x.to)), [[1, 1, 1, 1], [2, 2, 2, 2], [0, 0, 0, undefined]]);
  // …unless it calls somebody else by name
  const third = String((good.roles.role3.name as { zh: string }).zh);
  assert.equal(fine({ ...plain, step2: { ...(plain.step2 as Obj), role1_to_role2: { ...((plain.step2 as Obj).role1_to_role2 as Obj), ask: { zh: `${third}，你呢？`, en: "You?" } } } }).lines!.roles[0].steps[1].to, 2);
  bad("form", /^title$/, { title: { zh: "", en: "" } });
  bad("form", /^role3$/, { roles: { role1: good.roles.role1, role2: good.roles.role2 } });
  bad("same", /,/, { roles: { ...good.roles, role2: good.roles.role1 } });
  // a gap or two is filled; more, and it's written again
  const without = (k: "step1" | "step2", ...keys: string[]) => ({ [k]: Object.fromEntries(Object.entries(good[k]).filter(([key]) => !keys.includes(key))) });
  const filled = check({ ...without("step2", "role2_to_role3"), slips: { step2: good.slips.step2 } });
  assert.ok("scene" in filled);
  assert.deepEqual(filled.gaps, ["step2.role2_to_role3.ask", "step2.role2_to_role3.say", "slips.step3"]);
  assert.ok(filled.scene.lines!.roles[1].steps[1].say.zh.length > 4 && filled.scene.lines!.culprit.length === 2);
  bad("form", /^gaps: /, { ...without("step1", "beat", "role1_to_role2"), ...without("step2", "role2_to_role3") });
  bad("form", /^gaps: /, { roles: Object.fromEntries(Object.entries(good.roles).map(([key, r]) => [key, { ...r, secret: null }])), slips: {} });
  bad("language", /en 1/, { setup: { zh: good.setup.zh, en: good.setup.zh } });
  bad("words", /^$/, { twist: { zh: "有人掏出一把手枪", en: "Somebody waves a banana" } });
  const wine = { twist: { zh: "有人端来一瓶红酒", en: "Somebody brings wine" } };
  fine(wine);
  bad("words", /^$/, wine, { ...three, family: true });
  // a place or a costume it made up: the kind's own picture, and dressed by the role's name
  const loose = fine({ place: "the moon", roles: Object.fromEntries(Object.entries(good.roles).map(([key, r]) => [key, { ...r, dress: "astronaut" }])) });
  assert.equal(loose.art, undefined);
  assert.equal(loose.roles[0].dress, undefined);
  // what we show it as an example is up to our own standard
  const shown = checkedScene(SAMPLE, three);
  assert.ok("scene" in shown && !shown.gaps.length, JSON.stringify(shown));
  for (const r of shown.scene.lines!.roles) for (const st of r.steps) assert.ok(Array.from(st.say.zh).length <= 34 && Array.from(st.ask.zh).length <= 22, st.say.zh + st.ask.zh);
  assert.ok(sceneAsk({ ...table, ideas: SAMPLE_IDEAS }));
  console.log("ok   A scene is whole, in both languages, and nothing in it is off limits.");
}

{
  // straight quotes nobody escaped, and a line broken inside a text: read all the same
  const raw = '{"habit": {"zh": "口头禅"成何体统！"，说两遍", "en": "Says "This is a museum!", twice"}, "say": {"zh": "他说"好"", "en": "a \\"proper\\" one\nand on"}, "n": [1, "x"]}';
  assert.deepEqual(readForm(raw), { habit: { zh: '口头禅"成何体统！"，说两遍', en: 'Says "This is a museum!", twice' }, say: { zh: '他说"好"', en: 'a "proper" one\nand on' }, n: [1, "x"] });
  assert.equal(readForm('{"title": {"zh": "没写'), null);
  console.log("ok   Quotes inside a text don't lose the scene.");
}

{
  const solo = form("solo-parents-evening");
  const one = { ...sceneAsk(table)!, cast: 1 };
  const r = checkedScene(solo, one);
  assert.ok("scene" in r, JSON.stringify(r));
  const s = r.scene;
  assert.equal(s.roles.length, 1);
  assert.equal(s.secrets!.length, 3);
  assert.deepEqual(checkedScene({ ...solo, secrets: { real: solo.secrets!.real } }, one), { fault: "form", why: "roles" });
  respond = async () => stream(solo);
  const { lines } = await ask({ ...table, cast: 1 }, "a-third-test-phone");
  assert.equal(lines.at(-1)!.scene!.secrets!.length, 3);
  const sent = await requests.at(-1)!.json();
  assert.ok(sent.tools[0].input_schema.required.includes("secrets"));
  assert.match(sent.system[0].text, /alone on stage/);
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
