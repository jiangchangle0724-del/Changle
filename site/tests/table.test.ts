/*
 * The online table (src/online/table): who sits where, tonight's titles, names in a sentence, the way
 * back to a table. Run with `npx tsx tests/table.test.ts`
 */
import { existsSync } from "node:fs";
import { FIRST_SEEN } from "../src/online/games/pictures";
import { lastRoom, saveLastRoom } from "../src/online/phone";
import { amid, first } from "../src/online/names";
import { places, seating, STOOL_UNTIL, toward } from "../src/online/table/layout";
import { isIdea, nameIdea, wardrobe, inSeason } from "../src/online/table/look";
import { nightAwards, nightLength, served } from "../src/online/table/nightAwards";
import { HATS } from "../src/shared/looks";
import { MAX_SEATS, type NightPerson, type NightView } from "../src/shared/protocol";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

/* ---------- what is fetched before a game starts ---------- */
for (const [id, names] of Object.entries(FIRST_SEEN)) for (const name of names) ok(existsSync(new URL(`../public/art/v1/prop/${name}.webp`, import.meta.url)), `${id}: its ${name} is there to fetch`);

/* ---------- who sits where ---------- */
// sizes are px of a 390px phone with the table at 0.77 of the home page's: half the screen is 253 of them
const HALF = 195 / 0.77;
for (let n = 1; n <= MAX_SEATS; n++) {
  const p = places(n);
  ok(p.length === n, `${n} at the table: a place for each`);
  const far = Math.max(...p.map((s) => Math.abs(s.x) + 34 * s.k));
  ok(far <= HALF, `${n}: every face on the screen (${far.toFixed(0)} of ${HALF.toFixed(0)})`);
  const front = p.filter((s) => !s.back);
  ok(front.every((s) => Math.abs(s.x) >= Math.abs(front[0].x) - 0.01), `${n}: the first place is the middle one`);
  const row = [...front].sort((a, b) => a.x - b.x);
  ok(row.every((s, i) => !i || s.x - row[i - 1].x > 28 * s.k), `${n}: nobody sits in anybody's lap`);
  ok(p.every((s) => s.w >= 34), `${n}: room for a name of two characters (${Math.min(...p.map((s) => s.w)).toFixed(0)})`);
}
ok(places(9).every((s) => !s.back) && places(10).some((s) => s.back), "a second row from the tenth on");
ok(places(0).length === 0, "nobody there, no places");

const who = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
{
  const four = seating(who(4), "p2", false);
  ok(four.order[0].id === "p2" && four.stool === null, "the host is seated first, in the middle");
  // someone new sits down at an end: nobody else changes sides
  const side = (x: number) => (Math.abs(x) < 20 ? 0 : Math.sign(x));
  for (let n = 3; n < 9; n++) {
    const a = seating(who(n), "p0", false);
    const b = seating(who(n + 1), "p0", false);
    ok(who(n).slice(1).every((s) => side(a.at.get(s.id)!.x) * side(b.at.get(s.id)!.x) >= 0), `the ${n + 1}th sits at an end: nobody changes sides`);
  }
  const stool = seating(who(STOOL_UNTIL - 1), "p0", true);
  ok(stool.stool && Math.abs(stool.stool.x) > 100, "the empty stool stands at the end of the row");
}
ok(toward(-150, 100) === "right" && toward(150, 0) === "left" && toward(10, 0) === "down", "eyes go the right way");

/* ---------- tonight ---------- */
const person = (id: string, p: Partial<NightPerson>): NightPerson => ({ id, name: id, c: 0, games: 3, won: 0, pens: 0, reacts: 0, pokes: 0, ...p });
const night = (people: NightPerson[], games: NightView["games"] = [{ g: "king", ms: 600_000 }, { g: "draw", ms: 600_000 }, { g: "king", ms: 600_000 }]): NightView => ({ games, last: null, people });
{
  const a = nightAwards(night([person("a", { won: 2, pens: 1 }), person("b", { pens: 5, reacts: 9 }), person("c", {})]), false);
  const of = (k: string) => a.find((x) => x.key === k)?.who.map((p) => p.id).join();
  ok(of("winner") === "a" && of("worst") === "b" && of("clean") === "c" && of("loud") === "b", "the winner, the one who had it worst, the one who got away, the loudest");
  ok(a.find((x) => x.key === "worst")!.line.zh === "喝了 5 回" && nightAwards(night([person("a", { pens: 2 }), person("b", {})]), true).find((x) => x.key === "worst")!.line.zh === "被罚 2 次", "with the table's own penalty nobody drank");
  ok(nightAwards(night([person("a", { won: 1 }), person("b", { won: 1 })]), false).every((x) => x.key !== "winner"), "everyone won as often: nobody is the winner");
  // a tie: whoever hasn't had their picture shown yet stands for it
  const tie = nightAwards(night([person("a", { won: 2, reacts: 5 }), person("b", { won: 1, reacts: 5 }), person("c", { pens: 1 })]), false);
  ok(tie.find((x) => x.key === "winner")!.who[0].id === "a" && tie.find((x) => x.key === "clean")!.who.map((p) => p.id).join() === "b,a", "on a tie the picture goes to someone new");
  ok(nightAwards(night([person("a", { games: 0, won: 9 }), person("b", { won: 1 }), person("c", {})]), false).find((x) => x.key === "winner")!.who[0].id === "b", "someone who only watched wins nothing");
}
ok(served(night([])).join() === "king,draw", "the poster serves what was played most at the front");
ok(nightLength(night([]), "zh") === "30 分钟" && nightLength(night([], Array(8).fill({ g: "king", ms: 600_000 })), "zh") === "1 小时 20 分钟", "how long the evening was");

/* ---------- names ---------- */
ok(`等${amid("小明")}开始` === "等小明开始" && `等${amid("Amy")}开始` === "等 Amy 开始" && `等${amid("阿May")}开始` === "等阿May 开始" && `${first("Amy")}的桌子` === "Amy 的桌子", "a space between Chinese and Latin letters, none between characters");
for (const lang of ["zh", "en"] as const) {
  const a = nameIdea(lang);
  ok(isIdea(a) && nameIdea(lang, a) !== a && a.length <= 14, `an idea for a name (${a}), never the same twice running`);
}
ok(!isIdea("Steve"), "a name of one's own isn't an idea");
ok(wardrobe(new Date(2026, 11, 20))[0] === "santa" && inSeason("ram", new Date(2027, 1, 6)) === true && inSeason("ram", new Date(2027, 5, 1)) === false, "the Santa hat leads in December, the ram's horns at New Year");
ok(wardrobe().length === HATS.length, "every hat can be worn on any day");

/* ---------- the way back ---------- */
{
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  saveLastRoom("KQ7B");
  ok(lastRoom() === "KQ7B" && lastRoom(Date.now() + 6 * 3600_000) === "", "the last table is remembered for an evening");
  saveLastRoom(null);
  ok(lastRoom() === "", "leaving on purpose forgets it");
  store.set("lazysusan.lastRoom", "KQ7B");
  ok(lastRoom() === "", "one saved before it had a time isn't offered");
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
