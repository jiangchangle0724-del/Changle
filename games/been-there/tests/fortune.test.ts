// 休息室奖池 and 拿错行李 (engine/fortune.ts): what goes into the pot and who takes it; whose suitcases come out
// at an airport, what opening them does, and that nobody can know what's in one before it's open.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";
import { random } from "../src/engine/rng";
import { DROP } from "../src/room/drop";
import { Room } from "../src/room/room";
import { TIMING, type ClientMsg, type Settings } from "../src/room/protocol";

const AIRPORT = E.ROUTE_SPACES[0];
/** (the last of them: a team that comes there hasn't just been paid for passing Departure) */
const TAX = E.BOARD.map((s) => s.k).lastIndexOf("tax");

/** A game of `n` teams with both rules on, its dice `forced`, the first team to throw. */
function game(n = 3, forced: number[] = [], cfg: Partial<E.GameConfig> = {}) {
  const s = E.newGame({ ...E.defaultConfig(n), pot: true, bags: true, ...cfg }, Array.from({ length: n }, (_, i) => `T${i}`), 11, { events: true });
  s.forced = forced;
  return s;
}
const of = <T extends E.GameEvent["t"]>(s: E.GameState, t: T) => s.events!.filter((e): e is Extract<E.GameEvent, { t: T }> => e.t === t);
/** The team on turn throws and goes to `at` (from five spaces before it). */
function goTo(s: E.GameState, at: number, then = at) {
  s.ps[s.turn].pos = (at - 5 + E.BOARD_SIZE) % E.BOARD_SIZE;
  s.forced = [2, 3];
  assert.ok(E.act(s, s.turn, {}));
  assert.equal(s.ps[s.turn].pos, then, "(a card there may send it on)");
}
/** What the game waits for now (read afresh: an assertion on it narrows it for good). */
const asks = (s: E.GameState) => s.pending as { k: string } | null;
type Bags = Extract<E.Pending, { k: "bags" }>;
const claim = (s: E.GameState) => {
  assert.equal(asks(s)?.k, "bags");
  return s.pending as unknown as Bags;
};
const sum = (s: E.GameState) => s.ps.reduce((a, p) => a + p.cash, 0);

test("the pot: taxes, fines and cards' payments to the bank go in; a purchase doesn't; whoever comes to the lounge takes it all", () => {
  const s = game(3);
  assert.equal(E.potOf(s), E.POT_SEED, "the bank's own share from the start");
  goTo(s, TAX);
  const tax = (E.BOARD[TAX] as { amount: number }).amount;
  assert.equal(E.potOf(s), E.POT_SEED + tax);
  assert.ok(E.act(s, 0, {}));
  // A city bought: that's the bank's.
  goTo(s, E.CITY_SPACE.cairo);
  assert.equal(asks(s)?.k, "buy");
  E.act(s, 1, { yes: true });
  assert.equal(E.potOf(s), E.POT_SEED + tax);
  E.act(s, 1, {});
  // A fine (a wrong answer in the quiz): in.
  assert.equal(E.fine(s, 0, 10, "quiz"), 10);
  assert.equal(E.potOf(s), E.POT_SEED + tax + 10);
  const before = s.ps[2].cash;
  goTo(s, E.LOUNGE);
  assert.equal(s.ps[2].cash, before + E.POT_SEED + tax + 10);
  assert.deepEqual(of(s, "pot").at(-1), { t: "pot", p: 2, amount: E.POT_SEED + tax + 10 });
  assert.equal(E.potOf(s), E.POT_SEED, "and the bank starts the next one");
});

test("the pot: money a team had to raise goes in as it's paid; a card that flies a team to the lounge takes it too; off, there is none", () => {
  const s = game(3);
  s.ps[0].cash = 20;
  s.deeds[E.CITY_SPACE.cairo]!.owner = 0;
  goTo(s, TAX);
  assert.equal(asks(s)?.k, "debt");
  assert.equal(E.potOf(s), E.POT_SEED, "not while it's owed");
  s.ps[0].cash = 500;
  E.act(s, 0, { pay: true });
  const now = E.potOf(s);
  assert.ok(now > E.POT_SEED);
  E.act(s, 0, {});
  const card = E.JOURNEY_CARDS.findIndex((c) => c.id === "lounge");
  const deck = card >= 0 ? "journey" : "postcard";
  const index = card >= 0 ? card : E.POSTCARDS.findIndex((c) => c.id === "airport");
  s.decks[deck].push(index);
  const before = s.ps[1].cash;
  goTo(s, E.BOARD.findIndex((x) => x.k === deck), E.LOUNGE);
  assert.ok(s.ps[1].cash >= before + now, "with the salary, if it passed Departure");
  assert.equal(of(s, "pot").length, 1);
  const off = game(3, [], { pot: false });
  goTo(off, TAX);
  E.act(off, 0, {});
  const was = off.ps[1].cash;
  goTo(off, E.LOUNGE);
  assert.equal(off.ps[1].cash, was);
  assert.equal(E.potOf(off), 0);
  assert.equal(off.pot, undefined);
});

test("an airport: bought or paid for first, then twelve suitcases of the rival with the most cash; three alike and it pays", () => {
  const s = game(3);
  s.ps[1].cash = 900;
  s.ps[2].cash = 1400;
  goTo(s, AIRPORT);
  assert.equal(asks(s)?.k, "buy");
  E.act(s, 0, { yes: true });
  const pd = claim(s);
  assert.deepEqual([pd.who, pd.from, pd.open], [0, 2, []]);
  assert.deepEqual(E.BAG_KINDS.map((k, i) => pd.bags.filter((b) => b === i).length === k.n), [true, true, true]);
  assert.equal(pd.bags.length, 12);
  // Only the team that's there opens them, each once, and only cases there are.
  assert.equal(E.act(s, 1, { bag: 0 }), false);
  assert.equal(E.act(s, 0, { bag: 12 }), false);
  assert.equal(E.act(s, 0, { bag: 1.5 }), false);
  assert.equal(E.act(s, 0, {}), false);
  const gems = pd.bags.flatMap((b, i) => (b === 2 ? [i] : []));
  const socks = pd.bags.flatMap((b, i) => (b === 0 ? [i] : []));
  const [mine, theirs, all] = [s.ps[0].cash, s.ps[2].cash, sum(s)];
  for (const i of [gems[0], socks[0], gems[1]]) assert.ok(E.act(s, 0, { bag: i }));
  assert.equal(E.act(s, 0, { bag: gems[1] }), false, "open already");
  assert.equal(asks(s)?.k, "bags", "two of a kind is nothing yet");
  assert.ok(E.act(s, 0, { bag: gems[2] }));
  assert.equal(s.ps[0].cash, mine + 250);
  assert.equal(s.ps[2].cash, theirs - 250);
  assert.equal(sum(s), all, "nothing made, nothing lost");
  const e = of(s, "bags")[0];
  assert.deepEqual([e.p, e.from, e.kind, e.amount, e.open], [0, 2, 2, 250, [gems[0], socks[0], gems[1], gems[2]]]);
  assert.equal(asks(s)?.k, "end");
});

test("the suitcases: never more than the rival has; the next round the table when two have as much; none when nobody has any money, or the rule's off", () => {
  const s = game(4);
  s.ps.forEach((p, i) => (p.cash = i === 0 ? 500 : 70));
  assert.equal(E.bagsOf(s, 0), 1);
  s.turn = 2;
  s.pending = { k: "roll", who: 2, jail: false };
  assert.equal(E.bagsOf(s, 2), 0, "the richest, wherever they sit");
  s.ps[0].cash = 70;
  assert.equal(E.bagsOf(s, 2), 3, "the next one round");
  s.deeds[AIRPORT]!.owner = 2;
  goTo(s, AIRPORT);
  const pd = claim(s); // (its own airport has a baggage claim too)
  for (const i of pd.bags.flatMap((b, j) => (b === 2 ? [j] : []))) E.act(s, 2, { bag: i });
  assert.equal(s.ps[3].cash, 0);
  assert.equal(s.ps[2].cash, 140);
  const poor = game(3);
  poor.ps[1].cash = poor.ps[2].cash = 30;
  poor.deeds[AIRPORT]!.owner = 0;
  goTo(poor, AIRPORT);
  assert.equal(asks(poor)?.k, "end");
  const off = game(3, [], { bags: false });
  off.deeds[AIRPORT]!.owner = 0;
  goTo(off, AIRPORT);
  assert.equal(asks(off)?.k, "end");
});

test("computers play both through to the end, and the rules at their defaults are the step-3 game's", () => {
  let claims = 0;
  let pots = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = E.newGame({ ...E.defaultConfig(4), pot: true, bags: true }, ["a", "b", "c", "d"], seed, { events: true });
    const brains = Object.values(E.STYLES).slice(0, 4).map((st, i) => E.newBrain(st, seed * 31 + i));
    for (let i = 0; i < 20_000 && !s.over; i++) {
      const seat = E.whoMustAct(s)[0];
      const k = s.pending!.k;
      if (!E.act(s, seat, E.decide(s, seat, brains))) assert.ok(E.act(s, seat, E.fallbackAction(s, seat, k)), k);
    }
    assert.ok(s.over);
    claims += of(s, "bags").length;
    pots += of(s, "pot").length;
  }
  assert.ok(claims > 60 && pots > 20, `${claims} claims, ${pots} pots`);
  assert.equal(E.defaultConfig(4).pot, undefined);
  assert.equal(E.defaultConfig(4).bags, undefined);
});

// ---------- in a room ----------

const id = (n: number) => n.toString(16).padStart(2, "0").repeat(12);
function room(settings: Partial<Settings> = {}, people = 2) {
  const clock = { t: 1_700_000_000_000 };
  const h = { seed: 5 };
  const r = Room.create("1234", { now: () => clock.t, random: () => random(h) }, { trivia: false, world: false, inOrder: true, ...settings });
  const on = (n: number, msg: ClientMsg) => (r.handle(id(n), msg), r.flush());
  for (let n = 1; n <= people; n++) {
    r.join(id(n), `key-${n}-secret-xxxx`, { name: `P${n}` });
    on(n, { t: "team", op: "create" });
  }
  on(1, { t: "bot", op: "add", style: "balanced" });
  on(1, { t: "start" });
  return { clock, r, on, g: r.st.game!, view: (n: number) => r.view(id(n)) };
}

test("a room: both rules are on unless the host turns them off, the target moves with the pot; nobody is told what's in a shut case", () => {
  const t = room();
  assert.deepEqual([t.g.s.cfg.pot, t.g.s.cfg.bags], [true, true]);
  assert.deepEqual(t.g.s.cfg.end, { kind: "target", amount: E.TARGETS.more + E.POT_TARGET + DROP.target });
  const off = room({ pot: false, bags: false, drops: false });
  assert.deepEqual([off.g.s.cfg.pot, off.g.s.cfg.bags], [false, false]);
  assert.deepEqual(off.g.s.cfg.end, { kind: "target", amount: E.TARGETS.more });
  assert.deepEqual([t.view(1).settings.pot, off.view(1).settings.bags], [true, false]);
  // (a switch in the lobby)
  const l = Room.create("2222", { now: () => 1, random: () => 0.5 });
  l.join(id(1), "key-1-secret-xxxx", { name: "P1" });
  l.handle(id(1), { t: "settings", pot: false });
  assert.deepEqual([l.view(id(1)).settings.pot, l.view(id(1)).settings.bags], [false, true]);

  const { s } = t.g;
  s.deeds[AIRPORT]!.owner = 0;
  s.ps[0].pos = (AIRPORT - 5 + E.BOARD_SIZE) % E.BOARD_SIZE;
  s.forced = [2, 3];
  t.on(1, { t: "act", d: t.g.decision, a: {} });
  const real = claim(s).bags;
  const seen = (n: number) => (t.view(n).game!.s.pending as Extract<E.Pending, { k: "bags" }>).bags;
  for (const n of [1, 2]) assert.deepEqual(seen(n), real.map(() => -1));
  assert.ok(!JSON.stringify(t.view(1)).includes(JSON.stringify(real)));
  // One after another under the same question, each told to everyone as it opens.
  const d = t.g.decision;
  t.on(2, { t: "act", d, a: { bag: 3 } });
  assert.deepEqual(seen(2), real.map(() => -1), "not the other team's to open");
  t.on(1, { t: "act", d, a: { bag: 3 } });
  assert.equal(t.g.decision, d, "the same question still");
  assert.deepEqual(seen(2), real.map((x, i) => (i === 3 ? x : -1)));
  for (let i = 0; i < 12 && asks(s)?.k === "bags"; i++) t.on(1, { t: "act", d, a: { bag: i } });
  const e = t.r.st.feed.flatMap((f) => (f.t === "game" && f.e.t === "bags" ? [f.e] : [])).at(-1)!;
  assert.deepEqual(e.bags, real);
});

test("a room: a computer opens one case at a time, for the table to see; then its next move waits for what came of it", () => {
  const t = room({}, 1);
  const { s } = t.g;
  s.turn = 1;
  s.pending = { k: "roll", who: 1, jail: false };
  s.deeds[AIRPORT]!.owner = 1;
  s.ps[1].pos = (AIRPORT - 5 + E.BOARD_SIZE) % E.BOARD_SIZE;
  s.forced = [2, 3];
  (t.r as unknown as { afterMove(): void }).afterMove();
  const step = () => {
    t.clock.t = Math.max(t.clock.t + 1, t.r.nextWake()!);
    t.r.tick();
    t.r.flush();
  };
  for (let i = 0; i < 20 && asks(s)?.k !== "bags"; i++) step();
  assert.equal(asks(s)?.k, "bags");
  const times: number[] = [];
  for (let i = 0; i < 40 && asks(s)?.k === "bags"; i++) {
    const open = (s.pending as unknown as { open: number[] }).open.length;
    step();
    const now = s.pending as unknown as Bags | null;
    if (now?.k !== "bags" || now.open.length > open) times.push(t.clock.t);
  }
  assert.ok(times.length >= 3 && times.length <= 7, `${times.length} cases`);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= TIMING.botBag - 1, `${times[i] - times[i - 1]} ms between two`);
  const done = times.at(-1)!;
  for (let i = 0; i < 10 && s.turn === 1; i++) step();
  assert.ok(t.clock.t - done >= TIMING.bagsShow, `${t.clock.t - done} ms`);
});
