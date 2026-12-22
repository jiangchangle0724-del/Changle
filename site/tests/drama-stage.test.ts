/* 戏精大赏's stage: the paper puppets' wardrobe. Run with `npx tsx tests/drama-stage.test.ts` */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { GROUPS, MOODS, PK_STYLES, SCENES } from "../src/data/drama";
import { CLASSICS } from "../src/data/dramaClassics";
import { costumeOf, lookFor, moodMarks, puppetFace, puppetLayers, puppetSvg, type Look, type Mood } from "../src/party/drama/puppetArt";
import { moodFaces } from "../src/party/drama/moods";
import { bitsOf } from "../src/party/drama/cues";
import { byWord, phrases } from "../src/party/drama/Words";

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
  const heavy = ["src/data/drama.ts", "src/data/dramaClassics.ts", "src/data/dramaReadings.ts", "src/data/dramaBook.ts", "src/data/dramaScripts.ts", "src/data/dramaGuide.ts", "src/shared/engine/games/drama.ts"];
  for (const screen of ["src/party/drama/NetDrama.tsx", "src/party/drama/TvDrama.tsx"]) {
    const all = brings(screen);
    ok(all.has("src/data/dramaKit.ts") && all.size > 40, `${screen}: followed its imports (${all.size} files)`);
    ok(!heavy.some((x) => all.has(x)), `${screen} brings ${heavy.filter((x) => all.has(x)).join(", ")}`);
  }
  // (and the one that does deal them has them, or this test proves nothing)
  ok(heavy.slice(0, 3).every((x) => brings("src/party/drama/Drama.tsx").has(x)), "the one-phone game has the library");
  ok(GROUPS.every((g) => SCENES.filter((s) => s.group === g.key).length >= 2), "every group the setup offers has scenes of its own");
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

if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
console.log("all good");
