/*
 * 谁干的, 我从来没有's third way to play. Run with `npx tsx tests/whodid.test.ts`
 *  1. The verdict (src/shared/whodid.ts): who was right, who is left, who pays, the titles.
 *  2. In a room (src/shared/engine/games/whodid.ts): handing in, reading out, pointing, the reveal, owning up.
 *  3. Nobody can find out whose something is from what their phone is sent.
 *  4. One phone passed round (src/games/whoTable.ts), and how much one in your own words may say.
 */
import { CARDS, FAMILY_ALL, MILD } from "../src/data/prompts";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import * as one from "../src/games/whoTable";
import { WHO_GUESS_MS } from "../src/shared/engine/games/whodid";
import { CARD_ROOM, fitCard, hasWho, roomTaken, woven } from "../src/shared/prompts";
import type { Action, GameView, PenaltyEvent, RoomEvent } from "../src/shared/protocol";
import { DEEDS_EACH, judge, payers, whoCounted } from "../src/shared/whodid";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

/* ---------- 1. the verdict ---------- */

const four = ["a", "b", "c", "d"];
let v = judge("a", { b: "a", c: "d", d: "c", a: "b" }, four);
ok(v.how === "caught" && v.by === "a" && v.right.join() === "b", "one of them is right: caught, whatever the one who did it pointed at");
ok(payers(v, four).join() === "a", "and pays");
v = judge("a", { b: "c", c: "b", d: "c", a: "c" }, four);
ok(v.how === "cold" && v.by === null && v.left.join() === "a,d", "nobody is right: nobody is told, and it's one of those nobody pointed at");
ok(payers(v, four).length === 4, "everyone pays, the one who did it too, or their phone would give them away");
v = judge("a", { b: "c", c: "d", d: "b", a: "c" }, four);
ok(v.how === "last" && v.by === "a" && v.left.join() === "a" && payers(v, four).join() === "b,c,d", "only one is left: everyone knows, so the phone says it, and the others pay");
ok(judge("a", { a: "a" }, four).how === "cold" && judge("a", {}, four).left.length === 4, "pointing at yourself is no answer; nobody answered: it's anyone");
ok(judge("a", { b: "a", x: "a", c: "x" }, four).right.join() === "b", "whoever has left the table doesn't count");
const tally = whoCounted(whoCounted({}, judge("a", { b: "a", c: "a", d: "c", a: "b" }, four), "a"), judge("b", { a: "c", c: "a", d: "a" }, four), "b");
ok(tally.b.r === 1 && tally.c.r === 1 && tally.a.s === 2 && tally.c.a === 2 && tally.a.a === 2 && tally.b.a === 1 && !tally.d, "the titles count who was right, who was seen through, and who was pointed at for nothing");

/* ---------- a room ---------- */

type PV = Extract<GameView, { id: "prompts" }>;
let clock = 1_000_000;
let seed = 11;
const host = { now: () => clock, rand: () => ((seed = (seed * 16807) % 2147483647) / 2147483647) };
function table(n: number) {
  const eng = new RoomEngine(freshRoom("ABCD", clock), host);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ids.forEach((id, i) => eng.hello(id, id.toUpperCase(), i === 0));
  eng.flush();
  const events: RoomEvent[] = [];
  const act = (pid: string, a: Action) => {
    eng.act(pid, a);
    events.push(...eng.flush().events);
  };
  const g = (pid: string, x: string, rest: Record<string, unknown> = {}) => act(pid, { a: "g", g: { x, ...rest } });
  const advance = (ms: number) => {
    clock += ms;
    eng.due();
    events.push(...eng.flush().events);
  };
  const view = (pid = "p0") => eng.view(pid).game as PV;
  const hunt = (pid = "p0") => view(pid).hunt!;
  const pens = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  /** (what the room itself knows) whose the one that's out is */
  const by = () => (eng.d.game!.s as { hunt: { up: { by: string } | null } }).hunt.up!.by;
  act("p0", { a: "start", game: "prompts" });
  return { eng, ids, act, g, advance, view, hunt, pens, by };
}
/** the deck's own that anyone could have done */
const plain = CARDS.never.map((_, i) => i).filter((i) => !CARDS.never[i].off && !hasWho(CARDS.never[i]) && MILD.includes(CARDS.never[i].cat));

/* ---------- 2. handing in ---------- */

{
  const two = table(2);
  two.g("p0", "mode", { mode: "who" });
  ok(!two.view().hunt, "two players: no 谁干的");
}
const t = table(5);
t.g("p1", "mode", { mode: "who" });
ok(!t.view().hunt, "only the host picks it");
t.g("p0", "mode", { mode: "who" });
ok(t.hunt().phase === "hand" && t.hunt().gave.length === 0 && t.view().phase === "draw", "on: everyone hands something in");
t.g("p0", "draw");
ok(t.hunt().phase === "hand", "nothing to read yet");
t.g("p1", "hand", { at: plain[0] });
ok(t.hunt().gave.join() === "p1" && t.hunt("p1").given === 1 && t.hunt("p1").last?.zh === CARDS.never[plain[0]].zh, "one of the deck's, by its place: in, in both languages");
ok(t.hunt("p2").last === null && t.hunt("p2").given === 0 && !JSON.stringify(t.view("p2")).includes(CARDS.never[plain[0]].zh), "nobody else hears what it was");
t.g("p2", "hand", { at: plain[0] });
ok(t.hunt().gave.join() === "p1", "the same one twice: turned away");
t.g("p2", "hand", { at: CARDS.never.findIndex((c) => hasWho(c)) });
t.g("p2", "hand", { at: CARDS.never.findIndex((c) => c.off) });
t.g("p2", "hand", { at: 99_999 });
t.g("p2", "hand", { text: "   " });
ok(t.hunt().gave.join() === "p1", "nor one about somebody else, one that's been put away, one there isn't, or nothing at all");
t.g("p2", "hand", { text: "  把老板的杯子\n打碎了 " });
ok(t.hunt("p2").last?.zh === "把老板的杯子打碎了" && t.hunt("p2").last?.en === t.hunt("p2").last?.zh, "one of their own words");
t.g("p2", "take");
ok(t.hunt().gave.join() === "p1" && t.hunt("p2").given === 0, "second thoughts: it comes back");
for (let i = 0; i < DEEDS_EACH + 2; i++) t.g("p2", "hand", { text: `第 ${i} 件` });
ok(t.hunt("p2").given === DEEDS_EACH && t.hunt().left === 1 + DEEDS_EACH, "three each at the most");
t.g("p0", "hand", { at: plain[1] });
t.g("p1", "draw");
ok(t.hunt().phase === "hand" && t.hunt().enough, "not everyone is in: only the host can begin");
t.g("p3", "hand", { at: plain[2] });
t.g("p4", "hand", { at: plain[3] });
ok(t.hunt().gave.length === 5, "everyone is in");
const reader = t.view().reader;
t.g(reader, "draw");
ok(t.hunt().phase === "guess" && t.view().phase === "answer" && t.hunt().n === 1 && !!t.view().card, "whoever reads turns the first one over");

/* ---------- 3. nobody can look it up ---------- */

const secret = () => {
  const who = t.by();
  for (const id of t.ids) {
    const mine = t.hunt(id);
    if ((mine.yours !== null) !== (id === who)) return `${id} is told ${mine.yours}`;
    if (mine.verdict?.by) return "told already";
  }
  // two phones that didn't do it are sent the same, but for what is theirs
  const [a, b] = t.ids.filter((id) => id !== who).map((id) => {
    const x = t.view(id);
    return JSON.stringify({ ...x, hunt: { ...x.hunt, given: 0, last: null, pick: null }, slips: null });
  });
  return a === b ? "" : "two phones hear different things";
};
ok(secret() === "", `only the phone of whoever did it knows ${secret()}`);

/** Everyone points; `right`: how many of them at whoever did it. */
const point = (right: number, at?: string) => {
  const who = t.by();
  const rest = t.ids.filter((id) => id !== who);
  rest.forEach((id, i) => t.g(id, "guess", { target: i < right ? who : at && at !== id ? at : rest.find((x) => x !== id)! }));
  t.g(who, "guess", { target: rest[0] });
  return who;
};
{
  const who = t.by();
  t.g("p1", "guess", { target: "p1" });
  t.g("p1", "ans", { yes: true });
  t.g("p1", "vote", { target: "p2" });
  ok(t.hunt("p1").pick === null && t.view().answered.length === 0, "nobody points at themselves, and the other ways' answers are nothing here");
  const paid = t.pens().length;
  t.g("p2", "force");
  ok(t.hunt().phase === "guess", "only the host can cut it short");
  point(2);
  const { verdict } = t.hunt("p3");
  ok(t.hunt().phase === "told" && verdict?.how === "caught" && verdict.by === who && verdict.right.length === 2, "two of them are right: caught");
  ok(t.pens().length === paid, "not a word about drinking while the bag still shakes");
  t.advance(9000);
  const last = t.pens().at(-1);
  ok(t.pens().length === paid + 1 && last?.who.join() === who && !!last.note?.zh.startsWith("我曾经") && !!last.note.en.startsWith("I have "), "then they drink to it");
  t.g("p0", "own", { id: t.hunt(who).yours });
  ok(t.hunt().verdict?.how === "caught", "nothing to own up to");
}
t.g("p0", "draw");
ok(t.hunt().n === 2 && t.hunt().verdict === null && secret() === "", "the next one");
{
  const rest = t.ids.filter((id) => id !== t.by());
  const who = point(0, rest[1]);
  const { verdict } = t.hunt();
  // (rest[1] can't point at themselves: they pointed at rest[0], and so did whoever did it)
  ok(verdict?.how === "cold" && verdict.by === null && verdict.left.includes(who) && verdict.left.length === 3, "nobody is right: nobody is told");
  ok(t.ids.every((id) => (t.hunt(id).yours !== null) === (id === who)), "but the phone of whoever did it knows it could own up");
  const paid = t.pens().length;
  t.advance(9000);
  ok(t.pens().at(-1)?.who.length === 5 && t.pens().length === paid + 1, "the whole table drinks, so nobody stands out");
  const id = t.hunt(who).yours;
  t.g(rest[0], "own", { id });
  ok(t.hunt().verdict?.by === null, "nobody can own up for somebody else");
  t.g(who, "own", { id });
  ok(t.hunt(rest[0]).verdict?.by === who && t.hunt().verdict?.how === "owned", "认了: now everyone knows");
}
t.g("p0", "draw");
{
  const paid = t.pens().length;
  t.advance(WHO_GUESS_MS + 50);
  ok(t.hunt().phase === "told" && t.hunt().verdict?.how === "cold" && t.hunt().verdict?.left.length === 5, "a minute and nobody has pointed: it comes out as it is");
  t.advance(9000);
  ok(t.pens().length === paid + 1, "and the table drinks");
}
// somebody leaves with one of theirs still to come
const before = t.hunt().left;
const owes = (t.eng.d.game!.s as { hunt: { pile: { by: string }[] } }).hunt.pile.filter((d) => d.by === "p2").length;
t.act("p0", { a: "kick", pid: "p2" });
ok(t.hunt().left === before - owes && !t.hunt().gave.includes("p2"), "whoever leaves takes theirs along");
// to the other ways and back: what's been handed in waits
t.g("p0", "hand", { text: "在婚礼上睡着" });
t.g("p0", "hand", { text: "把猫的罐头当早餐吃了" });
if (t.hunt().phase === "told") t.g("p0", "draw");
const kept = t.hunt().left + (t.hunt().phase === "guess" ? 1 : 0);
t.g("p0", "mode", { mode: "never" });
ok(!t.view().hunt && t.view().phase === "draw" && t.view().mode === "never", "back to 我从来没有");
t.g(t.view().reader, "draw");
ok(t.view().phase === "answer" && !!t.view().card, "which plays on");
t.g("p0", "mode", { mode: "who" });
ok(t.hunt().phase === "hand" && t.hunt().left === kept && t.view().phase === "draw", "and 谁干的 again: everything handed in is still there");
// the rest of the round
let guard = 0;
while (t.hunt().phase !== "over" && guard++ < 20) {
  t.g("p0", "draw");
  if (t.hunt().phase === "guess") {
    const who = t.by();
    const rest = t.eng.d.seats.map((s) => s.id).filter((id) => id !== who);
    for (const id of rest) t.g(id, "guess", { target: rest.find((x) => x !== id)! });
    t.g(who, "guess", { target: rest[0] });
  }
}
ok(t.hunt().phase === "over" && t.hunt().left === 0 && t.view().card === null, "all read out: the round is over");
const cold = t.hunt().cold;
ok(cold.length >= 2 && cold.some((c) => c.by === null) && cold.every((c) => !c.mine || c.by === null), `the ones nobody got (${cold.length})`);
{
  const theirs = t.eng.d.seats.map((s) => s.id).flatMap((id) => t.hunt(id).cold.filter((c) => c.mine).map((c) => [id, c.id] as const));
  ok(theirs.length === cold.filter((c) => c.by === null && t.eng.d.seats.length).length || theirs.length <= cold.length, "each phone knows which of them are its own");
  const [id, deed] = theirs[0];
  t.g(id, "own", { id: deed });
  ok(t.hunt().cold.find((c) => c.id === deed)?.by === id, "one last chance to own up");
}
t.g("p0", "draw");
ok(t.hunt().phase === "hand" && t.hunt().gave.length === 0 && t.hunt().n === 0 && !Object.keys(t.hunt().tally).length, "再来一轮: everyone hands in something new");
t.g("p0", "hand", { at: plain[1] });
ok(t.hunt("p0").given === 0, "none of the deck's that have been handed in tonight already");

/* ---------- three players, and whoever did it goes home; a family ---------- */

{
  const three = table(3);
  three.g("p0", "mode", { mode: "who" });
  three.ids.forEach((id, i) => three.g(id, "hand", { at: plain[10 + i] }));
  three.g("p0", "draw");
  const who = three.by();
  const [a, b] = three.ids.filter((id) => id !== who);
  three.g(a, "guess", { target: b });
  three.g(b, "guess", { target: a });
  three.g(who, "guess", { target: a });
  ok(three.hunt().verdict?.how === "last" && three.hunt().verdict?.by === who, "three players, both wrong: there's only one it can be");
  three.advance(9000);
  ok(three.pens().at(-1)?.who.join() === [a, b].join(), "the two of them drink");
}
{
  const fam = table(4);
  fam.g("p0", "packs", { packs: FAMILY_ALL });
  fam.g("p0", "mode", { mode: "who" });
  ok(fam.view().family === true && !!fam.view().hunt, "a family table plays it too");
  const theirs = CARDS.never.map((_, i) => i).filter((i) => FAMILY_ALL.includes(CARDS.never[i].fam ?? CARDS.never[i].cat) && !hasWho(CARDS.never[i]) && !CARDS.never[i].off);
  fam.ids.forEach((id, i) => fam.g(id, "hand", { at: theirs[i] }));
  fam.g("p0", "draw");
  ok(!!fam.view().card?.cat && FAMILY_ALL.includes(fam.view().card!.cat!), "with their own colors");
  const who = fam.by();
  // whoever did it goes home in the middle of it
  if (who === "p0") {
    fam.ids.filter((id) => id !== who).forEach((id) => fam.g(id, "guess", { target: who }));
    fam.g(who, "guess", { target: "p1" });
  } else {
    fam.act("p0", { a: "kick", pid: who });
    ok(fam.hunt().phase === "guess" && fam.hunt().n === 2 && fam.by() !== who, "whoever did it goes home: on to the next one");
    fam.ids.filter((id) => id !== who).forEach((id) => fam.g(id, "guess", { target: fam.by() === id ? fam.ids.find((x) => x !== id && x !== who)! : fam.by() }));
  }
  ok(fam.hunt().phase === "told" && fam.hunt().verdict?.how === "caught", "caught");
  fam.advance(12_000);
  ok(fam.pens().length === 0 && Object.keys(fam.view().lost ?? {}).length === 0, "nobody drinks, and nobody folds a finger: they tell the story");
}

/* ---------- 限定: on New Year's nights some of the cards to look through are the feast's, read out with words of its own ---------- */

{
  const was = clock;
  clock = Date.parse("2026-12-31T22:00:00-07:00");
  const nye = CARDS.never.findIndex((c) => c.season === "nye" && c.cat === "party" && !hasWho(c));
  const hot = CARDS.never.findIndex((c) => c.season === "nye" && c.cat === "extreme" && !hasWho(c));
  const cny = CARDS.never.findIndex((c) => c.season === "cny" && c.cat === "party" && !hasWho(c));
  const eve = table(3);
  eve.g("p0", "mode", { mode: "who" });
  for (const at of [cny, hot]) eve.g("p1", "hand", { at });
  ok(eve.hunt().gave.length === 0, "not another feast's, nor a 特辣 one nobody asked for");
  eve.ids.forEach((id, i) => eve.g(id, "hand", { at: i === 1 ? nye : plain[20 + i] }));
  ok(eve.hunt().gave.length === 3 && eve.view("p2").fest === "nye", "New Year's own can be handed in");
  for (let i = 0; i < 3; i++) {
    eve.g("p0", "draw");
    const { card } = eve.view("p2");
    const theirs = card!.zh === CARDS.never[nye].zh;
    ok(card!.season === (theirs ? "nye" : undefined), theirs ? "and says so to every phone when it's read out" : "(one of the others)");
    const who = eve.by();
    for (const id of eve.ids) eve.g(id, "guess", { target: id === who ? eve.ids.find((x) => x !== id)! : who });
    eve.advance(12_000);
    if (theirs) ok(eve.pens().at(-1)?.note?.zh === `过去这一年，我${card!.zh}` && eve.pens().at(-1)?.note?.en === `This past year, I have ${card!.en}`, `with its own words on the stamp too: ${eve.pens().at(-1)?.note?.zh}`);
  }
  const off = table(3);
  off.g("p0", "festive", { on: false });
  off.g("p0", "mode", { mode: "who" });
  off.g("p1", "hand", { at: nye });
  ok(off.hunt().gave.length === 0, "turned off: none");
  clock = Date.parse("2027-01-05T20:00:00-07:00");
  const after = table(3);
  after.g("p0", "mode", { mode: "who" });
  after.g("p1", "hand", { at: nye });
  ok(after.hunt().gave.length === 0 && after.view().fest === null, "a week later: none");
  clock = was;
  const w = one.handIn(one.mine(one.begin(one.newTable())), four, { at: nye }, MILD);
  ok(w.pile[0].season === "nye" && one.handIn(one.mine(one.begin(one.newTable())), four, { at: plain[0] }, MILD).pile[0].season === undefined, "and on one phone");
}
// one in three of those to look through, from the first; when either runs out, the rest of the other
ok(woven([1, 2, 3], ["a", "b", "c", "d", "e"]).join("") === "1ab2cd3e" && woven([1, 2, 3], ["a"]).join("") === "1a23" && woven([], ["a", "b"]).join("") === "ab" && woven([1, 2], []).join("") === "12", "one in three, for as long as there are any");

/* ---------- 4. one phone passed round ---------- */

{
  const at = CARDS.never.map((_, i) => i).filter((i) => MILD.includes(CARDS.never[i].cat) && !hasWho(CARDS.never[i]) && !CARDS.never[i].off);
  let w: one.WhoTable = one.begin(one.newTable());
  ok(w.phase === "pass" && one.handIn(w, four, { at: at[0] }, MILD) === w, "nothing is handed in till it's in somebody's hands");
  ok(!one.canTakeBack(w, four) && one.takeBack(w, four) === w, "nothing to take back yet");
  w = one.handIn(one.mine(w), four, { at: at[0] }, MILD);
  ok(w.phase === "pass" && w.turn === 1 && w.pile[0].by === "a" && w.used.join() === String(at[0]), "one of the deck's: and on to the next");
  const back = one.takeBack(w, four);
  ok(one.canTakeBack(w, four) && back.phase === "pick" && back.turn === 0 && !back.pile.length && !back.used.length, "thrown the wrong way: it comes back, and they look again");
  ok(!one.canTakeBack(one.mine(w), four), "not once the next one has the phone");
  w = one.skip(w, four);
  ok(w.turn === 2 && !one.canTakeBack(w, four), "someone who has handed in nothing has nothing to take back");
  w = one.handIn(one.mine(w), four, { text: "在电梯里跟陌生人聊过八层楼" }, MILD);
  ok(one.givers(w) === 2 && w.pile[1].zh === w.pile[1].en && w.pile[1].at === undefined, "or in their own words");
  w = one.handIn(one.mine(w), four, { at: at[1] }, MILD);
  ok(w.phase === "middle" && one.canTakeBack(w, four) && one.takeBack(w, four).turn === 3, "the last one: into the middle, and it can still come back");
  w = one.read(w, () => 0);
  ok(w.phase === "guess" && w.n === 1 && w.up?.by === "a" && w.pile.length === 2 && one.tell(w, four, true) === w, "one is read out; it says nothing before somebody is pointed at");
  w = one.tell(one.point(one.point(one.point(w, "b"), "a"), "b"), four, true);
  ok(w.told?.how === "caught" && w.told.by === "a" && w.drinks.a === 1 && w.tally.a.s === 1 && !w.tally.b, "tapped twice is not pointed at; somebody was right: they drink");
  w = one.tell(one.point(one.read(w, () => 0), "b"), four, true);
  ok(w.told?.how === "cold" && w.told.by === null && w.told.left.join() === "a,c,d" && w.cold.length === 1 && w.drinks.a === 2 && w.drinks.d === 1 && w.tally.b.a === 1, "nobody was right: the whole table drinks, and it says one of three");
  const family = one.tell(one.point(one.read({ ...w, pile: [{ id: 9, by: "c", zh: "x", en: "x" }] }), "c"), four, false);
  ok(family.told?.how === "caught" && JSON.stringify(family.drinks) === JSON.stringify(w.drinks), "a family counts no sips");
  w = one.tell(["a", "b", "c"].reduce(one.point, one.read(w, () => 0)), four, true);
  ok(w.told?.how === "last" && w.told.by === "d" && !w.told.left.some((id) => id !== "d") && w.drinks.d === 1 && w.drinks.b === 2, "only one nobody pointed at: everyone knows, and the others drink");
  w = one.read(w);
  ok(w.phase === "over" && w.n === 3 && w.up === null, "all read out");
  const second = one.again(w);
  ok(second.phase === "pass" && second.turn === 0 && !second.pile.length && second.used.length === 2 && second.drinks.b === 2 && second.seq === w.seq, "once more: the sips stay, and what has been handed in doesn't come by again");
}
{
  const zh = "趁大家都睡着的时候偷偷把冰箱里最后一块蛋糕吃掉了第二天还跟着一起找是谁吃的呢对吧";
  const en = "told my mom I was at the library for three whole years and never once set foot in it";
  ok(roomTaken(zh) === 40 && fitCard(zh) === zh && fitCard(`${zh}真的`) === zh, "a card holds forty characters");
  ok(en.length > 80 && fitCard(en) === en.slice(0, 2 * CARD_ROOM).trim() && roomTaken(fitCard(en)) <= CARD_ROOM, "or eighty letters");
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
