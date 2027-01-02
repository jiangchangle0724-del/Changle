/*
 * The online table (src/online/table): who sits where, tonight's titles, names in a sentence, the way
 * back to a table. Run with `npx tsx tests/table.test.ts`
 */
import { goesOn } from "../src/online/goesOn";
import { roomLeft } from "../src/online/roomLeft";
import { lastRoom, saveLastRoom } from "../src/online/phone";
import { amid, first } from "../src/online/names";
import { knownSeats, places, seating, STOOL_UNTIL, toward } from "../src/online/table/layout";
import { isIdea, nameIdea, wardrobe, inSeason } from "../src/online/table/look";
import { dishes, isOver, nextDish, servable } from "../src/online/table/menu";
import { nightAwards, nightLength, served } from "../src/online/table/nightAwards";
import { HATS } from "../src/shared/looks";
import { GAME_BY_ID, type GameId } from "../src/games/registry";
import { MAX_SEATS, ONLINE_GAMES, ONLINE_MIN, type GameView, type NightPerson, type NightView, type SeatView } from "../src/shared/protocol";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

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
/* 报数 (Count.tsx): once the table has counted off, the row in the lobby is the real one. p0 to pn as a clock goes round the real table, and p2 hosts */
for (let n = 3; n <= MAX_SEATS; n++) {
  const known = who(n).map((s) => s.id);
  const { at, order } = seating(who(n), "p2", false, known);
  const place = (i: number) => at.get(`p${((i % n) + n) % n}`)!;
  ok(at.size === n && new Set([...at.values()].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)).size === n && order.length === n, `${n} counted off: a place for each, and one only`);
  const all = [...at.values()];
  const front = all.filter((p) => !p.back);
  const across = [...front].sort((a, b) => a.x - b.x);
  ok(Math.min(...front.map((p) => Math.abs(p.x))) > Math.abs(place(2).x) - 0.01 && !place(2).back, `${n}: the host in the middle still`);
  // whoever is next as a clock goes, on the host's left, is on the right of them for somebody across the table; along the back it goes on the other way
  const next = (i: number) => {
    const [a, b] = [place(i), place(i + 1)];
    if (!a.back && !b.back) return across.indexOf(b) === across.indexOf(a) + 1;
    if (a.back && b.back) return b.x < a.x;
    // (round the corner, from one row to the other)
    return a.back ? b === across[0] : a === across[across.length - 1];
  };
  const beside = known.filter((_, i) => next(i)).length;
  // (with one row its two ends are neighbours as well, across the front of the table)
  ok(beside === (front.length === n ? n - 1 : n), `${n}: whoever sits beside you in the room sits beside you here (${beside})`);
}
{
  const seats = [...who(6), { id: "tv", watch: true }, { id: "new" }];
  const room = { seats, late: ["new"] };
  const known = knownSeats(room)!;
  ok(known.join() === "p0,p1,p2,p3,p4,p5", "a screen that only looks on isn't in the ring, nor is whoever hasn't said where they are");
  const { at, stool } = seating(seats, "p0", true, known);
  const x = [...at].sort((a, b) => a[1].x - b[1].x).map(([id]) => id);
  ok(Math.min(x.indexOf("tv"), x.indexOf("new")) === 0 && Math.max(x.indexOf("tv"), x.indexOf("new")) >= 6 && !!stool, `they are at the ends, and so is the stool (${x})`);
  ok(x.filter((id) => id.startsWith("p")).join() === "p4,p5,p0,p1,p2,p3", `and the six between them as they sit (${x})`);
  ok(knownSeats({ seats: who(4) }) === undefined && seating(who(4), "p2", false, undefined).order[0].id === "p2", "before anybody has counted off it is as it always was");
}
ok(toward(-150, 100) === "right" && toward(150, 0) === "left" && toward(10, 0) === "down", "eyes go the right way");

/* ---------- what comes next ---------- */
{
  const menu = dishes("truth");
  const seated = (n: number, more: Record<number, Partial<SeatView>> = {}): SeatView[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `p${i}`, on: true, ...more[i] }));
  const next = (n: number, had: GameId[], more?: Record<number, Partial<SeatView>>) => nextDish(menu, seated(n, more), had, had[had.length - 1])?.id;
  // a whole evening of saying yes: everything once, never twice running, and always something this many can play
  for (const n of [2, 4, 7, 15]) {
    const had: GameId[] = ["truth"];
    for (let i = 0; i < 40; i++) had.push(next(n, had) as GameId);
    const all = menu.filter((g) => servable(g, n)).length;
    ok(had.every((id) => id && servable(GAME_BY_ID[id], n)), `${n} at the table: only dishes for ${n}, none that needs a stage of its own`);
    ok(new Set(had.slice(0, all)).size === all, `${n}: every one of the ${all} once before any comes round again`);
    ok(had.every((id, i) => !i || id !== had[i - 1]), `${n}: never the same one twice running`);
  }
  const first = next(6, ["truth"]) as GameId;
  ok(GAME_BY_ID[first].category !== GAME_BY_ID.truth.category, `after 真心话大冒险, another kind of game (${first})`);
  ok(next(6, ["truth"], { 1: { want: "draw" }, 2: { want: "king" }, 3: { want: "king" } }) === "king", "what somebody asked for comes first, the most asked for before the rest");
  ok(next(6, ["king", "truth"], { 2: { want: "king" } }) === "king", "asked for again: it comes again");
  ok(next(6, ["truth"], { 2: { want: "truth" } }) !== "truth", "but not the one they have just had");
  ok(next(6, ["truth"], { 1: { want: "euchre" } }) !== "euchre", "nor one that seats four, for six");
  ok(next(4, ["truth"], { 0: { watch: true }, 1: { watch: true } }) === next(2, ["truth"]), "whoever only watches isn't counted");
  ok(ONLINE_GAMES.every((id) => !servable(GAME_BY_ID[id], ONLINE_MIN[id] - 1)), "too few people: never served");
  ok(isOver({ id: "tune", phase: "end" } as GameView) && isOver({ id: "superlatives", phase: "ceremony" } as GameView) && !isOver({ id: "truth", phase: "card" } as GameView) && !isOver(null), "a game's last screen is known for one");
}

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
  saveLastRoom("KQ7B", true);
  ok(lastRoom() === "" && lastRoom(undefined, true) === "KQ7B", "left on purpose: nobody is taken back there, but the home page can offer it");
  ok(lastRoom(Date.now() + 6 * 3600_000, true) === "", "for an evening too");
  saveLastRoom(null);
  ok(lastRoom(undefined, true) === "", "不回去了 forgets it");
  store.set("lazysusan.lastRoom", "KQ7B");
  ok(lastRoom() === "", "one saved before it had a time isn't offered");

  // which tables there is something to come back to
  const at = { exists: true, seated: 3, online: 0, host: "Steve", game: null, full: false, screens: 0 };
  ok(goesOn({ ...at, online: 2 }) && goesOn({ ...at, screens: 1 }), "somebody is there, or the big screen is");
  ok(!goesOn(at) && !goesOn({ ...at, game: "undercover" }), "everybody gone home: not offered");
  ok(goesOn({ ...at, game: "hide", out: 40 * 60_000 }), "all of them in 藏在人群里, which has a page of its own: offered, though nobody's line to the table is open");
  const left = (from: string) => roomLeft(from, "https://changle.ca");
  ok(left("https://changle.ca/hide/r/4072")?.href === "/hide/r/4072" && left("https://changle.ca/trip/r/6501?table=KQ7B")?.href === "/trip/r/6501?table=KQ7B", "straight out of 藏在人群里 or 到此一游: back into the same room");
  ok(left("https://changle.ca/party/join?code=CUHY")?.ask === "/party/api/rooms/CUHY" && left("https://changle.ca/hang-on/pad/?code=D2GN&auto=1")?.game === "hangon", "一起跳 and 抓紧了 have the code after the ?");
  ok(["", "https://changle.ca/", "https://changle.ca/hide/practice", "https://changle.ca/trip/demo", "https://changle.ca/party/join", "https://changle.ca/hang-on/pad/?code=<b>", "https://elsewhere.example/hide/r/4072"].every((x) => !left(x)), "not from anywhere else, nor from another site");
  ok(!goesOn({ ...at, game: "hide", out: 4 * 3600_000 }) && !goesOn({ ...at, seated: 0, game: "hide", out: 1000 }), "but not one left like that hours ago, nor an empty one");
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
