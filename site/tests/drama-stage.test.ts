/* 戏精大赏's stage: the paper puppets' wardrobe. Run with `npx tsx tests/drama-stage.test.ts` */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { GROUPS, MOODS, PK_STYLES, SCENES } from "../src/data/drama";
import { CLASSICS } from "../src/data/dramaClassics";
import { pageOf, type BookPage } from "../src/data/dramaPages";
import { hasScript, pagePath } from "../src/data/dramaScriptIds";
import { FX, PLACES, TUNES } from "../src/data/dramaFoley";
import { STAGING } from "../src/data/dramaStaging";
import { readSets } from "../src/data/dramaReadSets";
import { readStaging } from "../src/data/dramaReadStaging";
import { READINGS } from "../src/data/dramaReadings";
import { DRESSES } from "../src/data/dramaSets";
import { TWIST_S } from "../src/data/dramaTwistTimes";
import { LEAD, VOICE } from "../src/data/dramaVoice";
import { ACTS, GALA, NG, openingOf, SHOW, stamp } from "../src/data/dramaVoiceWords";
import { costumeOf, lookFor, moodMarks, puppetFace, puppetLayers, puppetSvg, type Look, type Mood } from "../src/party/drama/puppetArt";
import { ceremonySteps } from "../src/party/drama/awards";
import { moodFaces } from "../src/party/drama/moods";
import { bitsOf } from "../src/party/drama/cues";
import { byWord, phrases } from "../src/party/drama/Words";
import { NG_CHECK, NG_STOP } from "../src/shared/dramaTimes";
import { CAPTIONS, FILLERS, HEADS, QUOTES } from "../src/data/dramaPaper";
import { beatOf, frontPage, type Story } from "../src/party/drama/frontPage";
import { BLOWS } from "../src/party/drama/blows";
import { FLIES, FLY } from "../src/party/drama/flyIns";
import { DIRECTED, heardIn } from "../src/party/drama/directions";
import { heardAt, paceOf, READ_PACE, readOne, stagingOf, stepOf, wordEnd } from "../src/party/drama/scape";
import { KINDS } from "../src/data/dramaKit";
import { READ_KINDS } from "../src/data/dramaReadingKinds";

/** a few of the site's player colours (account/Avatar.tsx) */
const AV_COLORS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e"];

let failed = 0;
const ok = (cond: unknown, what: string) => {
  if (!cond) {
    failed++;
    console.log(`  FAIL ${what}`);
  }
};
const test = (name: string, fn: () => void) => {
  const before = failed;
  fn();
  console.log(`${failed === before ? "ok  " : "FAIL"} ${name}`);
};

const FACES: Mood[] = ["calm", "cry", "laugh", "angry", "shy", "scared", "love", "drunk", "sleepy", "sly", "proud", "sad"];
/** Drawn right: nothing missing in the markup, and every tag closed. */
const drawn = (svg: string) => !/undefined|NaN|null|\[object/.test(svg) && (svg.match(/<g\b/g) ?? []).length === (svg.match(/<\/g>/g) ?? []).length;

test("every role in the library, the famous scenes and the duels has something to wear, and it draws", () => {
  const roles = [...SCENES.flatMap((s) => s.roles.map((r) => ({ name: r.name, palace: s.kind === "palace" }))), ...CLASSICS.flatMap((c) => c.roles.map((r) => ({ name: r.name, palace: false }))), ...PK_STYLES.map((p) => ({ name: p.s, palace: false }))];
  const outfits = new Set<string>();
  const tops = new Set<string>();
  roles.forEach(({ name, palace }, i) => {
    const l = lookFor(name, `p${i}`, AV_COLORS[i % AV_COLORS.length], palace);
    outfits.add(l.outfit);
    tops.add(l.top);
    ok(drawn(puppetSvg(l)), `${name.zh} draws`);
  });
  ok(outfits.size >= 26 && tops.size >= 28, `most of the wardrobe is worn (${outfits.size} outfits, ${tops.size} hats and hair)`);
});

test("a phone or a TV at the table opens the game without the library: that is for whoever deals the scenes", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const resolve = (from: string, to: string) => ["", ".ts", ".tsx", "/index.ts"].map((x) => join(dirname(from), to) + x).find((x) => /\.tsx?$/.test(x) && existsSync(x));
  // everything a file brings with it (`import type` brings nothing, and `import()` comes later)
  const brings = (start: string) => {
    const seen = new Set<string>();
    const go = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      for (const m of readFileSync(file, "utf8").matchAll(/^(?:import|export)\s+(?!type\b)[^;"]*?(?:from\s+)?"(\.[^"]+)";/gm)) {
        const next = resolve(file, m[1]);
        if (next) go(next);
      }
    };
    go(join(root, start));
    return new Set([...seen].map((x) => relative(root, x)));
  };
  const heavy = ["src/data/drama.ts", "src/data/dramaClassics.ts", "src/data/dramaReadings.ts", "src/data/dramaBook.ts", "src/data/dramaPages.ts", "src/data/dramaScripts.ts", "src/data/dramaGuide.ts", "src/shared/engine/games/drama.ts"];
  for (const screen of ["src/party/drama/NetDrama.tsx", "src/party/drama/TvDrama.tsx"]) {
    const all = brings(screen);
    ok(all.has("src/data/dramaKit.ts") && all.size > 40, `${screen}: followed its imports (${all.size} files)`);
    ok(!heavy.some((x) => all.has(x)), `${screen} brings ${heavy.filter((x) => all.has(x)).join(", ")}`);
  }
  // (and the one that does deal them has them, or this test proves nothing)
  ok(heavy.slice(0, 3).every((x) => brings("src/party/drama/Drama.tsx").has(x)), "the one-phone game has the library");
  ok(GROUPS.every((g) => SCENES.filter((s) => s.group === g.key).length >= 2), "every group the setup offers has scenes of its own");
});

test("the book is a page a scene, small enough to come before the first line", () => {
  let most = 0;
  for (const s of SCENES) {
    const p = JSON.parse(JSON.stringify(pageOf(s.id))) as BookPage;
    ok(p.roles.join() === s.roles.map((r) => r.name.zh).join() && new Set(p.roles).size === p.roles.length, `${s.id}: its roles, each found by name`);
    ok(p.script?.roles.length === s.roles.length && p.guide?.beats.length === 4 && p.guide.roles.length === s.roles.length, `${s.id}: everyone's lines, and how to play them`);
    ok(hasScript(s.id) && /^drama\/lines\/[a-z0-9-]+\.json$/.test(pagePath(s.id)), `${s.id}: a phone asks for it, by a plain name`);
    most = Math.max(most, new TextEncoder().encode(JSON.stringify(p)).length);
  }
  ok(most < 24_000, `the longest is ${most} bytes, before it's packed`);
});

test("a line of Chinese breaks between words, never before a comma, and loses nothing", () => {
  const texts = [...SCENES.flatMap((x) => [x.title.zh, x.setup.zh, x.ask.zh]), ...CLASSICS.flatMap((x) => [x.title.zh, x.setup.zh]), "周一啊！！！你为什么又来了！！！", "（拍桌子）这个我来处理！马桶会说话——是我的错觉吧？", "Costco 的水饺", ""];
  for (const x of texts) {
    const cut = phrases(x);
    ok(cut.join("") === x, `all of it: ${x}`);
    ok(!cut.some((w, k) => k > 0 && /^[，。！？、：；」』）]/.test(w)), `no line starts with a comma: ${cut.join("|")}`);
    ok(!cut.some((w, k) => k < cut.length - 1 && /[「『（]$/.test(w)), `none ends with an opening quote: ${cut.join("|")}`);
    const bits = bitsOf(x, true);
    ok(byWord(bits).flatMap((w) => w.bits).every((b, k) => b === bits[k]) && byWord(bits).reduce((n, w) => n + w.bits.length, 0) === bits.length, `every character lights up in its turn: ${x}`);
  }
  ok(phrases("天台上的「对不起，我是警察」").includes("「对不起，"), phrases("天台上的「对不起，我是警察」").join("|"));
  // a number and what it counts
  ok(phrases("冤！老王 被指 2 票，真凶在旁边点头").includes("2 票，") && phrases("骗过 12 个人").includes("12 个人") && phrases("赔了899块").includes("899块"), phrases("冤！老王 被指 2 票，真凶在旁边点头").join("|"));
});

test("the costume fits the part", () => {
  const wears = (zh: string) => costumeOf({ zh, en: "" })?.outfit;
  ok(wears("奶奶") === "cardigan" && wears("皇上") === "robe" && wears("贵妃") === "gown" && wears("老板") === "suit", "grandma, the emperor, the consort, the boss");
  ok(wears("贵妃的贴身宫女") === "servant" && wears("太后身边的宫女") === "servant", "a consort's maid is a maid");
  ok(wears("主播的老公") === "vest" && wears("小美的前任") === "trench" && wears("新娘的前男友") === "trench", "a streamer's husband isn't the streamer, Mia's ex isn't Mia");
  ok(wears("班主任") === "office", "a class teacher isn't a director");
  // the palace never sends anyone on in a hoodie
  const court = new Set(["robe", "gown", "official", "servant", "armor", "chef", "captain"]);
  for (const s of SCENES.filter((x) => x.kind === "palace")) for (const r of s.roles) ok(court.has(lookFor(r.name, "p", AV_COLORS[0], true).outfit), `${s.id}: ${r.name.zh} dresses for the palace`);
  // a scene a player wrote in English
  ok(costumeOf({ zh: "Grandma", en: "Grandma" })?.top === "granny" && costumeOf({ zh: "The boss", en: "The boss" })?.outfit === "suit", "English names are read too");
});

test("nobody in a famous scene is dressed by chance", () => {
  const library = new Set(SCENES.flatMap((s) => s.roles.map((r) => r.name.zh)));
  for (const c of CLASSICS)
    for (const r of c.roles) {
      const wears = costumeOf(r.name);
      ok(!!wears, `${c.id}: ${r.name.zh} has something to wear`);
      const l = lookFor(r.name, "p", AV_COLORS[1]);
      ok(Object.values(puppetLayers(l)).every(drawn) && drawn(puppetSvg(l, "laugh", true)), `${c.id}: ${r.name.zh} draws`);
    }
  const outfit = (zh: string) => costumeOf({ zh, en: "" })?.outfit;
  ok(outfit("李云龙") === "army" && outfit("苏丽珍") === "qipao" && outfit("白素贞") === "hanfu" && outfit("刘启") === "space", "soldiers, a qipao, silks, a space suit");
  // a second child in a family scene is no bandit: a name the library has too keeps the library's clothes
  ok(library.has("老二") && outfit("老二") === undefined && outfit("老二（弟兄）") === "servant", "and a name of the library's isn't taken");
  ok(costumeOf({ zh: "constructor", en: "" }) === null, "nor is one that isn't a name at all");
});

test("the same person looks the same all night, in their own colour", () => {
  const a = lookFor({ zh: "老板", en: "Boss" }, "steve", "#4be38f");
  const b = lookFor({ zh: "厨师", en: "Chef" }, "steve", "#4be38f");
  ok(a.skin === b.skin && a.hair === b.hair && a.color === b.color, "skin, hair and colour go with the person, not the role");
});

test("every feeling has a face, shut and talking, and every mood the house can call has one", () => {
  const l: Look = lookFor({ zh: "女朋友", en: "Girlfriend" }, "a", "#ff5fa2");
  for (const m of FACES) {
    const f = puppetFace(m);
    ok(f.eyes && f.shut && f.open && drawn(f.eyes + f.shut + f.open + moodMarks(m)), `${m} draws`);
    ok(drawn(puppetSvg(l, m, true)), `${m} on a puppet`);
  }
  const calls = MOODS.map((_, mood) => ({ by: "x", kind: "mood" as const, to: `a${mood}`, mood, at: 0 }));
  const faces = moodFaces(calls);
  ok(MOODS.every((_, i) => !!faces[`a${i}`]), "each of the house's moods is on a face");
  ok(Object.values(puppetLayers(l)).every(drawn), "each piece is whole by itself");
});

test("the paper has a front page for every act that was seen to the end, in both languages, and never the same joke twice running", () => {
  const names: Record<string, string> = { a: "小美", b: "Kelly", c: "老王" };
  const nameOf = (p: string) => names[p];
  const scene = SCENES.find((x) => x.roles.length === 3 && !x.secrets)!;
  const cast = scene.roles.map((r, j) => ({ pid: "abc"[j], role: r.name }));
  const act = (more: Partial<Story>, no = 1): Story => ({ no, mode: "show", cast, culprit: "b", label: scene.culprit, caught: true, best: ["a"], stars: { a: 4.8, b: 3.6, c: 2.5 }, ...more });
  const told = (s: Story) => beatOf(s) && `${beatOf(s)!.beat} ${beatOf(s)!.pid}`;
  ok(told(act({})) === "caught b", "the culprit, caught");
  ok(told(act({ caught: false })) === "escaped b", "or away with it");
  const framed = { caught: false, framed: { pid: "c", votes: 3 } };
  ok(told(act(framed, 2)) === "framed c" && told(act(framed, 3)) === "escaped b", "an innocent with all the votes, every other time");
  ok(told(act({ quiet: true })) === "quiet b", "nobody voted: the truth is news enough");
  const alone = { cast: cast.slice(1, 2) };
  ok(told(act(alone)) === "guessed b" && told(act({ ...alone, caught: false })) === "kept b", "a monologue's secret, out or safe");
  const pk = { mode: "pk" as const, culprit: null, cast: cast.slice(0, 2) };
  ok(told(act(pk)) === "pk a" && told(act({ ...pk, best: ["a", "b"] })) === "tie a" && told(act({ ...pk, best: [] })) === "tie a", "a duel, won or drawn");
  ok(told(act({ ...pk, mode: "classic" })) === "classic a", "a famous scene, stolen");
  ok(told(act({ ...pk, mode: "read", cast: cast.slice(0, 1) })) === "read a" && told(act({ ...pk, mode: "read", cast: cast.slice(2) })) === "polite c", "a reading, moving or not");
  ok(told(act({ cast: [] })) === null && frontPage(act({ culprit: "gone" }), nameOf) === null, "nobody left to photograph: no paper");

  const stories: Partial<Story>[] = [{}, { caught: false }, framed, { quiet: true }, alone, { ...alone, caught: false }, pk, { ...pk, best: ["a", "b"] }, { ...pk, mode: "classic" }, { ...pk, mode: "read", cast: cast.slice(0, 1) }, { ...pk, mode: "read", cast: cast.slice(2) }, { ...pk, thrown: { a: [7, 1] } }, { ...pk, thrown: { a: [0, 6] } }];
  const seen = new Set<string>();
  for (const more of stories)
    for (let no = 1; no <= 20; no++) {
      const page = frontPage(act(more, no), nameOf)!;
      const texts = [page.head, page.caption, page.quote, page.critic, page.filler];
      for (const t of texts) for (const x of [t.zh, t.en]) ok(!!x && !/[{}]|undefined|NaN|\bthe the\b|  /i.test(x), `something's missing: ${x}`);
      ok(!/\b(the|a) [a-z]/.test(page.head.en), `a headline in capitals: ${page.head.en}`);
      ok(!/[㐀-鿿]/.test(page.quote.en.replaceAll("小美", "").replaceAll("老王", "")) && !/[㐀-鿿]/.test(page.filler.en), page.quote.en);
      // two lines of headline, three or four of what the critic says, one along the bottom
      ok(Array.from(page.head.zh).length <= 28 && page.head.en.length <= 58, `a long headline: ${page.head.zh} / ${page.head.en}`);
      ok(Array.from(page.quote.zh).length <= 36 && page.quote.en.length <= 96, `a long quote: ${page.quote.zh} / ${page.quote.en}`);
      ok(Array.from(page.filler.zh).length <= 24 && page.filler.en.length <= 54, `a long line at the bottom: ${page.filler.zh} / ${page.filler.en}`);
      const next = frontPage(act(more, no + 1), nameOf)!;
      ok(JSON.stringify(page) === JSON.stringify(frontPage(act(more, no), nameOf)), "the same on every screen");
      if (beatOf(act(more, no))!.beat === beatOf(act(more, no + 1))!.beat) ok(page.head.zh !== next.head.zh, `twice running: ${page.head.zh}`);
      ok(page.filler.zh !== next.filler.zh, `twice running: ${page.filler.zh}`);
      seen.add(page.head.zh);
    }
  ok(seen.size >= 30, `${seen.size} different headlines`);
  for (const list of [...Object.values(HEADS), ...Object.values(QUOTES), ...Object.values(CAPTIONS), FILLERS]) ok(list.every((t) => t.zh && t.en), "in both languages");
});

test("the narrator: every line of his is recorded in both languages, where the table says, and no recording says what a scene no longer does", () => {
  const cjk = /[一-鿿]/;
  const site = join(dirname(fileURLToPath(import.meta.url)), "..");
  // (48 kbit/s: 6000 bytes a second)
  const seconds = (lang: string, name: string) => {
    const f = join(site, "public/sounds/drama", lang, `${name}.mp3`);
    return existsSync(f) ? statSync(f).size / 6000 : 0;
  };
  ok(MOODS.every((_, i) => `mood${i}` in SHOW) && !(`mood${MOODS.length}` in SHOW), "a line for each mood the house can call for");
  ok(Array.from({ length: ACTS }, (_, i) => `act${i + 1}`).every((k) => k in SHOW), "a number for each act");
  const old: string[] = [];
  for (const lang of ["zh", "en"] as const) {
    for (const [name, lines] of [["show", SHOW], ["gala", GALA], ["ng", NG]] as const) {
      let end = 0;
      for (const [k, at] of Object.entries(VOICE[lang][name])) {
        ok(at[0] > end && at[1] > 0.4 && at[1] < 8, `${lang} ${name} ${k}: after the line before it, and a line long (${at})`);
        end = at[0] + at[1];
      }
      const none = Object.keys(lines).filter((k) => !(k in VOICE[lang][name]));
      ok(!none.length, `${lang} ${name}: recorded (${none.join(", ")})`);
      ok(Math.abs(seconds(lang, name) - end) < 1.5, `${lang} ${name}.mp3 is as long as its lines (${seconds(lang, name).toFixed(1)} s, ${end.toFixed(1)} s)`);
      ok(Object.values(lines).every((w) => (lang === "zh" ? cjk.test(w.zh) : !!w.en && !cjk.test(w.en))), `${name}: words in ${lang}`);
    }
    // (a scene's twist, a famous scene's four steps)
    const book = new Map([...SCENES.map((s) => [s.id, [openingOf(s), s.twist]] as const), ...CLASSICS.map((c) => [`classic-${c.id}`, [openingOf(c), ...c.beats]] as const)]);
    for (const [id, [open, long, ...rest]] of Object.entries(VOICE[lang].scenes)) {
      const words = book.get(id);
      ok(!!words, `${lang} ${id}: still in the book`);
      ok(rest.length % 3 === 0 && rest.length / 3 + 1 === (words?.length ?? 0), `${lang} ${id}: every line of it (${rest.length / 3 + 1})`);
      let end = LEAD + Number(long);
      const marks = [open];
      for (let i = 0; i < rest.length; i += 3) {
        marks.push(rest[i]);
        ok(Number(rest[i + 1]) > end && Number(rest[i + 2]) > 0.4, `${lang} ${id}: line ${i / 3 + 2} after the one before it`);
        end = Number(rest[i + 1]) + Number(rest[i + 2]);
      }
      ok(Math.abs(seconds(lang, id) - end) < 1.5, `${lang} ${id}.mp3 is as long as the table says`);
      if (words?.some((w, i) => stamp(w[lang]) !== marks[i])) old.push(`${lang} ${id}`);
    }
    // the twist has the stage until it's been said; and an award's name, before its winner is out
    for (const s of SCENES) {
      const row = VOICE[lang].scenes[s.id];
      if (row?.length === 5) ok(TWIST_S[s.id] >= VOICE[lang].show.twist[1] + 0.3 + Number(row[4]), `${lang} ${s.id}: the stage holds for its twist`);
    }
    const steps = ceremonySteps(2, 3);
    const slot = (i: number) => steps.find((x) => x.s.k === "award" && x.s.i === i && x.s.open)!.from - steps.find((x) => x.s.k === "award" && x.s.i === i && !x.s.open)!.from;
    for (const [k, [, long]] of Object.entries(VOICE[lang].gala)) if (k.startsWith("award-")) ok(long < (k === "award-best" ? slot(1) : slot(0)), `${lang} ${k}: said before the winner is out (${long} s)`);
    // 不 NG 挑战: a second for each of the count, NG said before they're back in their places, and the check over before it's decided
    const ng = VOICE[lang].ng;
    for (const k of ["three", "two", "one"]) ok(ng[k][1] < 0.95, `${lang} ${k}: within its second (${ng[k][1]} s)`);
    for (const k of ["cut0", "cut1", "cut2"]) ok(0.42 + ng[k][1] < NG_STOP / 1000, `${lang} ${k}: said before the next take (${ng[k][1]} s)`);
    ok(ng.check[1] < NG_CHECK / 2000 && ng.crew[1] < slot(0), `${lang}: asked in time`);
    for (const id of book.keys()) if (!(id in VOICE[lang].scenes)) old.push(`${lang} ${id}`);
  }
  // (not a failure: the game announces such a scene without its story until scripts/drama_voice.py is run again)
  if (old.length) console.log(`     to record again: ${old.length} (${old.slice(0, 4).join(", ")}${old.length > 4 ? "…" : ""})`);
});

test("every story is staged: its place, its effects and its music are recorded, and each of its four steps has a light", () => {
  const site = join(dirname(fileURLToPath(import.meta.url)), "..");
  const file = (dir: string, name: string) => existsSync(join(site, "public/sounds/drama", dir, `${name}.mp3`));
  const css = readFileSync(join(site, "src/party/drama/living.css"), "utf8");
  const sky = readFileSync(join(site, "src/party/drama/sky.ts"), "utf8");
  const want = [...SCENES.map((s) => s.id), ...CLASSICS.map((c) => `classic-${c.id}`), ...READ_KINDS.map((k) => `read-${k.key}`), "pk", ...KINDS.map((k) => `kind-${k.key}`)];
  const none = want.filter((id) => !STAGING.has(id));
  ok(!none.length, `a line for every story, reading and duel (${none.slice(0, 5).join(", ")})`);
  ok([...STAGING.keys()].every((id) => want.includes(id)), "and none for a story that's gone");
  const missing = new Set<string>();
  for (const [id, s] of STAGING) {
    for (const [b, loud] of s.beds) if (!PLACES[b] || !file("place", b) || !(loud >= 1 && loud <= 9)) missing.add(`${id}: place ${b}.${loud}`);
    for (const t of s.tune) if (!TUNES[t]?.length) missing.add(`${id}: tune ${t}`);
    for (const x of [...s.now, ...s.steps.flat(), ...s.twist]) if (!FX[x] || !file("fx", x)) missing.add(`${id}: ${x}`);
    if (s.looks.length !== 4) missing.add(`${id}: ${s.looks.length} lights`);
    for (const [light, k] of s.looks) {
      if (!css.includes(`.dm-look[data-light="${light}"]`) || !css.includes(`.dm-spill-light[data-light="${light}"]`)) missing.add(`${id}: light ${light}`);
      if (k && !new RegExp(`^  ${k}: \\{ |"${k}"`, "m").test(sky)) missing.add(`${id}: sky ${k}`);
    }
  }
  ok(!missing.size, `everything a story asks for is there (${[...missing].slice(0, 6).join("; ")})`);
  for (const [mood, list] of Object.entries(TUNES)) for (const [f, from, to] of list) ok(file("tune", f) && to - from > 10 && from > 0, `${mood}: ${f} goes round`);
  for (const [name, [from, to]] of Object.entries(PLACES)) ok(to - from > 6, `${name} goes round (${from} to ${to})`);
  // what comes down on strings, and what shakes the set, go with sounds there are
  ok(Object.entries(FLIES).every(([x, art]) => x in FX && art in FLY), `every prop goes with a sound (${Object.keys(FLIES).filter((x) => !(x in FX)).join(", ")})`);
  ok(Object.keys(FLY).every((k) => Object.values(FLIES).includes(k as keyof typeof FLY)), "and every prop is somebody's");
  ok(Object.keys(BLOWS).every((x) => x in FX), `every blow goes with a sound (${Object.keys(BLOWS).filter((x) => !(x in FX)).join(", ")})`);
  ok(Object.values(FLY).every((x) => drawn(x)), "the props draw");
  // 台词里的动作: a direction in brackets is heard as the words get to it, in either language
  ok(DIRECTED.every((x) => x in FX), `every direction's sound is recorded (${DIRECTED.filter((x) => !(x in FX)).join(", ")})`);
  const toast = { say: { zh: "欢迎大家——（噗——）谁干的！", en: "Welcome, everyone... (pffbbt!) Who did that!" }, ask: { zh: "（举杯）你来说。", en: "(raises a glass) You tell us." } };
  const [zh, en] = [heardIn(toast, true), heardIn(toast, false)];
  ok(zh.map((x) => x.name).join() === "fart,clink" && en.map((x) => x.name).join() === "fart,clink" && zh[0].at > 600 && zh[1].at > zh[0].at + 1000, `in its place (${JSON.stringify(zh)}, ${JSON.stringify(en)})`);
  ok(!heardIn({ say: { zh: "（微笑）没事。", en: "(smiles) It's nothing." }, ask: null }, true).length, "and one with nothing to hear is only played");
  // a story written at the table has the place of the scene whose picture it borrowed, and sounds that go with any
  const own = stagingOf({ mode: "show", scene: { id: "x-own", kind: "love", art: "love-rainy-umbrella" } } as never, STAGING);
  ok(own?.beds.some(([b]) => b === "rain") && own.steps === STAGING.get("kind-love")!.steps, "one written at the table: the rain of its picture");
  ok(stagingOf({ mode: "show", scene: { id: "x-own", kind: "crime" } } as never, STAGING) === STAGING.get("kind-crime"), "and with no picture, its kind's");
  const at = (kind: string, i: number, n: number, step = 0, free = false) => stepOf({ phase: "act" } as never, { kind, i, n, step, free } as never);
  ok(at("read", 0, 12) === 0 && at("read", 6, 12) === 2 && at("read", 11, 12) === 3 && at("turn", 1, 2, 1) === 2 && at("line", 5, 8, 2) === 2 && at("line", 8, 8, 3, true) === 3, "a reading goes through all four lights, a duel through two");
});

test("every reading has its own set, clothes, place and music, and each of its sounds comes with a word that's there", () => {
  const site = join(dirname(fileURLToPath(import.meta.url)), "..");
  const css = readFileSync(join(site, "src/party/drama/living.css"), "utf8");
  const all = readStaging();
  const bad: string[] = [];
  ok(all.size === READINGS.length && READINGS.every((r) => all.has(r.id)), `a line for every piece (${READINGS.filter((r) => !all.has(r.id)).map((r) => r.id).join(", ")})`);
  for (const r of READINGS) {
    const s = all.get(r.id);
    if (!s) continue;
    const say = (x: string) => bad.push(`${r.id}: ${x}`);
    if (!existsSync(join(site, "public/drama", `${s.set}.webp`))) say(`no picture ${s.set}`);
    if (!DRESSES.includes(s.dress)) say(`no clothes ${s.dress}`);
    for (const [b, loud] of s.beds) if (!PLACES[b] || !(loud >= 1 && loud <= 9)) say(`place ${b}`);
    for (const x of s.tune) if (!TUNES[x]?.length) say(`music ${x}`);
    if ((s.tune[0] !== s.tune[1]) !== s.turn > 0 || s.turn === 1 || s.turn > r.lines.length) say(`turns on ${s.turn} of ${r.lines.length}`);
    if (s.looks.length !== 4 || s.looks.some(([l]) => !css.includes(`.dm-look[data-light="${l}"]`))) say("its lights");
    let before = [-1, 0];
    for (const x of s.cues) {
      const line = r.lines[x.line];
      if (!FX[x.name]) say(`no sound ${x.name}`);
      if (!line) {
        say(`${x.name} on line ${x.line + 1}`);
        continue;
      }
      // (the word is in its line, whole, in the language it's written in)
      const own = r.set !== "en";
      for (const zh of [true, false]) {
        const word = typeof x.at === "object" ? (zh ? x.at.zh : x.at.en) : undefined;
        if (word && wordEnd(zh ? line.zh : line.en, word, zh) < 0) say(`「${word}」 on line ${x.line + 1}`);
      }
      if (typeof x.at === "object" && !(own ? x.at.zh : x.at.en)) say(`line ${x.line + 1}: a word of the other language`);
      const at = heardAt(x, line, own);
      if (x.line < before[0] || (x.line === before[0] && at < before[1])) say(`${x.name} is out of order on line ${x.line + 1}`);
      before = [x.line, at];
    }
    if (new Set(s.cues.map((x) => x.line)).size < r.lines.length * 0.7) say("quiet on too many lines");
  }
  ok(!bad.length, `${bad.length} to put right: ${bad.slice(0, 8).join("; ")}`);
  ok(readSets().size === READINGS.length && readSets().get("zh-cry-ex-message")?.turn === 13, "the rules have every piece's set, and find its turn");
  // the sounds come as the words do, in either language: a word it doesn't know in this one, as far in as in its own
  const say = { zh: "你坐在我前排，马尾辫扫过我的作业本。", en: "You sat in front of me, and your ponytail swept across my homework." };
  const x = { line: 0, name: "giggle", at: { zh: "马尾辫" } };
  const [zh, en, whole] = [heardAt(x, say, true), heardAt(x, say, false), heardAt({ ...x, at: "end" }, say, false)];
  ok(zh > 1500 && zh < 2600 && en > whole * 0.45 && en < whole * 0.75, `after the word, or about there (${zh}, ${en} of ${whole})`);
  ok(heardAt({ ...x, at: { en: "me" } }, { zh: "", en: "Some came to me." }, false) === bitsOf("Some came to me", false).reduce((n, b) => n + b.ms, 0), "a whole word, not a piece of another");
  // ...at the pace of whoever is reading: somebody twice as fast, somebody who takes their time, and one long laugh
  const goes = (took: number[]) => paceOf(took.reduce((r, ms) => readOne(r, 4000, ms), { easy: 0, took: 0 }));
  ok(paceOf({ easy: 0, took: 0 }) === READ_PACE, "nobody has read a line yet: at anybody's");
  ok(goes([2000, 2000, 2000, 2000]) > 1.5 && goes([2000]) < 1.4 && goes([6400, 6400, 6400, 6400]) < 0.7, `they set it (${goes([2000, 2000, 2000, 2000]).toFixed(2)}, ${goes([6400, 6400, 6400, 6400]).toFixed(2)})`);
  ok(goes([4000, 4000, 30_000, 4000]) > 0.7 && goes([4000, 4000, 90, 4000]) < 1.35, "a laugh or a flick doesn't");
  ok(stagingOf({ mode: "read", read: { id: "zh-cry-ex-message", kind: "cry" } } as never, STAGING, all) === all.get("zh-cry-ex-message") && stagingOf({ mode: "read", read: { id: "gone", kind: "cry" } } as never, STAGING, all) === STAGING.get("read-cry"), "its own line, or its kind's");
});

if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
console.log("all good");
