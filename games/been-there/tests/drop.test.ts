// 空投 (room/drop.ts, and the room's part of it): a fall everyone has the same one of, when one comes, who may catch
// what, how it's shared out, and that the table stands still for exactly as long as there's something to see.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";
import { random } from "../src/engine/rng";
import { BIG, DROP, DROP_ALL, along, botCatch, dropLook, fallOf, placeAt, readCatch, shareBy, worthOf } from "../src/room/drop";
import { carryOf } from "../src/room/carry";
import { TIMING, type ClientMsg, type ServerMsg, type Settings } from "../src/room/protocol";
import { Room } from "../src/room/room";

const id = (n: number) => n.toString(16).padStart(2, "0").repeat(12);
const key = (n: number) => `key-${n}-secret-xxxx`;
type Caught = Extract<ServerMsg, { t: "caught" }>;

/** A table of `people` teams of one and `computers` computers, a drop every turn unless told otherwise. */
function table(people: number, computers: number, settings: Partial<Settings> = {}, seed = 7) {
  const clock = { t: Date.UTC(2027, 5, 1) };
  const h = { seed };
  const room = Room.create("1234", { now: () => clock.t, random: () => random(h) }, { trivia: false, world: false, inOrder: true, dropEvery: 1, ...settings });
  const told: [string, Caught][] = [];
  const on = (n: number, msg: ClientMsg) => {
    room.handle(id(n), msg);
    for (const [to, m] of room.flush().direct) if (m.t === "caught") told.push([to, m]);
  };
  for (let n = 1; n <= people; n++) {
    room.join(id(n), key(n), { name: `P${n}` });
    on(n, { t: "team", op: "create" });
  }
  for (let i = 0; i < computers; i++) on(1, { t: "bot", op: "add", style: "balanced" });
  on(1, { t: "start" });
  return {
    clock,
    room,
    on,
    told,
    get g() {
      return room.st.game!;
    },
    view: (n = 1) => room.view(id(n)),
    to(at: number) {
      clock.t = at;
      room.tick();
      room.flush();
    },
    step() {
      this.to(Math.max(clock.t + 1, room.nextWake()!));
    },
    events: <T extends E.GameEvent["t"]>(t: T) => room.st.feed.flatMap((f) => (f.t === "game" && f.e.t === t ? [f.e as Extract<E.GameEvent, { t: T }>] : [])),
  };
}
type T = ReturnType<typeof table>;

/** What seat `seat`'s team has to answer, answered as the computer would; or on to the room's next timer. */
function answer(t: T, n: number) {
  const { g } = t;
  const seat = t.view(n).you.seats[0];
  if (!g.drop && !g.auction && !g.quiz && E.whoMustAct(g.s).includes(seat) && !(g.silenceUntil && t.clock.t < g.silenceUntil)) {
    const was = [g.decision, JSON.stringify(g.s.pending)];
    t.on(n, { t: "act", d: g.decision, a: E.decide(g.s, seat, g.brains) });
    if (g.decision !== was[0] || JSON.stringify(g.s.pending) !== was[1]) return;
  }
  t.step();
}
/** Play on till a drop is up. */
function toDrop(t: T) {
  for (let i = 0; i < 600 && !t.g.drop; i++) answer(t, i % 2 ? 1 : t.room.st.members[id(2)] ? 2 : 1);
  assert.ok(t.g.drop, "a drop has come");
  return t.g.drop!;
}
/** The drop that's on, to its end, and who caught what looked at: the table is back. */
function seen(t: T) {
  while (t.g.drop) t.step();
  t.to(Math.max(t.clock.t, t.g.worldHold ?? 0));
}
const all = [...Array(BIG + 1).keys()];

test("a fall: the same for everyone from its number, all of it down in time, each parcel in reach for a good two seconds", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const f = fallOf(seed);
    assert.deepEqual(f, fallOf(seed));
    assert.equal(f.length, DROP.parcels + 1);
    for (const [i, x] of f.entries()) {
      assert.ok(x.at >= 0 && x.at + x.dur <= DROP.fall, `${seed}/${i} is down by ${x.at + x.dur}`);
      let seen = 0;
      for (let t = 0; t <= DROP.fall; t += 50) {
        const p = placeAt(x, t);
        if (!p) continue;
        assert.ok(p.x > 0.04 && p.x < 0.96, "never half off the side");
        if (p.y > 0.05 && p.y < 0.95) seen += 50;
      }
      assert.ok(seen >= 1700, `${seed}/${i} can be tapped for ${seen} ms`);
      assert.equal(placeAt(x, x.at - 1), null);
      assert.equal(placeAt(x, x.at + x.dur + 1), null);
      assert.ok(along(x, x.at + x.dur / 2) === 0.5);
      // (with less motion: in one place the whole time, well inside the screen)
      const still = placeAt(x, x.at + 10, true)!;
      assert.deepEqual(still, placeAt(x, x.at + x.dur - 10, true));
      assert.ok(still.y > 0.15 && still.y < 0.8);
    }
  }
  assert.equal(worthOf(all), DROP_ALL);
  assert.equal(DROP_ALL, 160);
});

test("what a page says it caught: places in the fall, each once, or nothing", () => {
  assert.deepEqual(readCatch([3, 1, BIG]), [3, 1, BIG]);
  assert.deepEqual(readCatch([2, 2, 2]), [2]);
  for (const bad of [null, "all", {}, [1.5], [-1], [BIG + 1], ["3"], Array(99).fill(1)]) assert.equal(readCatch(bad), null, JSON.stringify(bad));
});

test("a computer team catches 42 to 82 of every 100 there are, in whole parcels, and its count goes up as they fall", () => {
  const h = { seed: 5 };
  const got = Array.from({ length: 500 }, () => botCatch(() => random(h)));
  assert.ok(got.every((x) => x % DROP.each === 0 && x >= 0.4 * DROP_ALL && x <= 0.84 * DROP_ALL));
  assert.ok(Math.max(...got) - Math.min(...got) > 50);
  assert.equal(shareBy(0), 0);
  assert.equal(shareBy(DROP.fall), 1);
  for (let t = 0; t < DROP.fall; t += 100) assert.ok(shareBy(t + 100) >= shareBy(t));
});

test("red envelopes from a week before Chinese New Year to the Lantern Festival, by Vancouver's clock; parcels otherwise", () => {
  const at = (y: number, m: number, d: number, h = 12) => dropLook(Date.UTC(y, m - 1, d, h + 7));
  assert.equal(at(2027, 1, 29), "air");
  assert.equal(at(2027, 1, 30, 0), "red");
  assert.equal(at(2027, 2, 6), "red");
  assert.equal(at(2027, 2, 20, 23), "red");
  assert.equal(at(2027, 2, 21, 0), "air");
  assert.equal(at(2027, 10, 1), "air");
  assert.equal(at(2028, 1, 26), "red");
  assert.equal(at(2040, 2, 1), "air", "(a year nobody has written down yet)");
});

test("the first drop comes after eight turns, at the start of one, the next twenty on; none with the switch off", () => {
  const t = table(1, 3, { dropEvery: undefined });
  toDrop(t);
  assert.ok(t.g.s.turns >= DROP.first && t.g.s.turns <= DROP.first + 2, `turn ${t.g.s.turns}`);
  assert.equal(t.g.s.pending?.k, "roll");
  assert.equal(t.g.s.ps[t.g.s.turn].dbl, 0);
  assert.equal(t.g.dropTurn, t.g.s.turns + DROP.every);
  const off = table(1, 3, { drops: false });
  for (let i = 0; i < 400 && !off.g.s.over; i++) {
    answer(off, 1);
    assert.ok(!off.g.drop);
  }
  assert.equal(off.view().settings.drops, false);
});

test("people who throw the moment they can still see every drop: the next throw waits till the last move has been seen, a moment", () => {
  // (with a computer among them: nobody presses the end of its turn)
  const t = table(2, 1);
  let drops = 0;
  let held = 0;
  let longest = 0;
  for (let i = 0; i < 4000 && drops < 10 && !t.g.s.over; i++) {
    const { g } = t;
    if (g.drop) {
      // (every drop comes at the turn it's due, never one put off)
      drops++;
      assert.equal(g.dropTurn, g.s.turns + 1);
      seen(t);
      continue;
    }
    const n = [1, 2].find((x) => t.view(x).game!.mustAct.some((seat) => t.view(x).you.seats.includes(seat)));
    if (n) {
      const was = g.decision;
      t.on(n, { t: "act", d: g.decision, a: E.decide(g.s, t.view(n).you.seats[0], g.brains) });
      if (t.g.decision !== was) continue;
    }
    // Nobody is asked, though it's somebody's throw: a throw sent all the same isn't taken, and the plane is on its way.
    else if (g.s.pending?.k === "roll" && g.s.ps[g.s.turn].dbl === 0 && !g.trivia) {
      // (from when the token is down: till then there's the last move to watch)
      const from = Math.max(t.clock.t, g.movedAt ?? 0);
      const who = [1, 2].find((x) => t.view(x).you.seats.includes(g.s.turn))!;
      const before = g.decision;
      t.on(who, { t: "act", d: g.decision, a: {} });
      assert.equal(t.g.decision, before, "the throw waits");
      for (let k = 0; k < 20 && !t.g.drop; k++) t.step();
      assert.ok(t.g.drop, "and the drop comes");
      held++;
      longest = Math.max(longest, t.clock.t - from);
      continue;
    }
    t.step();
  }
  assert.ok(drops >= 8, `${drops} drops`);
  assert.ok(held > 0, "some of them had to be waited for");
  assert.ok(longest <= DROP.stamp + 20, `${longest} ms at the longest: a new stamp's postcard`);
});

test("a turn ended with a press has been seen: a drop that's due comes in the same moment, a new stamp's postcard or not", () => {
  const t = table(2, 0);
  let at = 0;
  for (let i = 0; i < 4000 && at < 5 && !t.g.s.over; i++) {
    const { g } = t;
    if (g.drop) {
      seen(t);
      continue;
    }
    const n = [1, 2].find((x) => t.view(x).game!.mustAct.some((seat) => t.view(x).you.seats.includes(seat)));
    if (!n) {
      t.step();
      continue;
    }
    const ends = g.s.pending?.k === "end";
    const was = g.decision;
    t.on(n, { t: "act", d: g.decision, a: E.decide(g.s, t.view(n).you.seats[0], g.brains) });
    if (ends && !t.g.s.over) {
      assert.ok(t.g.drop, "the plane is on its way as the turn is over");
      at++;
    }
    if (t.g.decision === was) t.step();
  }
  assert.equal(at, 5);
});

test("a phone that's held up: its catches count however close together they come, and without a last word too", () => {
  const t = table(2, 0);
  const d = toDrop(t);
  const a = t.view(1).you.seats[0];
  t.clock.t = d.at + 8000;
  for (const got of [[1], [1, 2], [1, 2, 3]]) {
    t.on(1, { t: "catch", id: d.id, got });
    t.clock.t += 30;
  }
  while (t.g.drop) t.step();
  assert.equal(t.events("drop").at(-1)!.got[a], 3 * DROP.each);
});

test("nobody throws while it falls; the phones' catches are told to the others, and the bank pays when it's down", () => {
  const t = table(2, 1);
  const d = toDrop(t);
  const { s } = t.g;
  const now = t.clock.t;
  assert.equal(d.at, now + DROP.fly);
  assert.deepEqual(
    { ...t.view().game!.drop, bots: 0 },
    { id: d.id, seed: d.seed, look: "air", at: d.at, pace: 1, bots: 0, mine: [] },
  );
  const [a, b] = [t.view(1).you.seats[0], t.view(2).you.seats[0]];
  const bot = [0, 1, 2].find((x) => x !== a && x !== b)!;
  assert.deepEqual(t.view().game!.drop!.bots.map((x) => x > 0), [0, 1, 2].map((x) => x === bot), "only the computer's is settled already");
  // The team on turn can't throw.
  const turn = s.turn;
  const was = t.g.decision;
  for (const n of [1, 2]) t.on(n, { t: "act", d: was, a: {} });
  assert.equal(s.pending?.k, "roll");
  assert.equal(s.turn, turn);
  assert.equal(t.g.decision, was);
  const cash = s.ps.map((p) => p.cash);
  t.clock.t = d.at + 2000;
  t.on(1, { t: "catch", id: d.id, got: [0, 1, 2] });
  assert.deepEqual(t.told.at(-1), [id(2), { t: "caught", id: d.id, seat: a, sum: 15, got: [0, 1, 2] }]);
  // (too soon after: it goes with the next)
  t.clock.t += 50;
  t.on(1, { t: "catch", id: d.id, got: [0, 1, 2, 3] });
  assert.equal(t.told.length, 1);
  assert.deepEqual(t.view(1).game!.drop!.mine, [0, 1, 2, 3], "it counts all the same");
  t.clock.t += TIMING.catchEvery;
  t.on(1, { t: "catch", id: d.id, got: [0, 1, 2, 3, 4] });
  assert.deepEqual(t.told.at(-1)![1], { t: "caught", id: d.id, seat: a, sum: 25, got: [3, 4] });
  assert.deepEqual(t.view(1).game!.drop!.mine, [0, 1, 2, 3, 4], "a page loaded again goes on from there");
  t.on(2, { t: "catch", id: d.id, got: [7] });
  // Down: both have said so, so nobody waits for stragglers.
  t.clock.t = d.at + DROP.fall - 20;
  t.on(1, { t: "catch", id: d.id, got: [0, 1, 2, 3, 4], done: true });
  t.on(2, { t: "catch", id: d.id, got: [7, BIG], done: true });
  assert.equal(t.room.nextWake(), d.at + DROP.fall);
  t.to(d.at + DROP.fall);
  assert.equal(t.g.drop, null);
  const e = t.events("drop").at(-1)!;
  assert.equal(e.got[a], 25);
  assert.equal(e.got[b], 45);
  assert.equal(e.got[bot], d.bots[bot]);
  const top = Math.max(...e.got);
  assert.deepEqual(e.best, [0, 1, 2].filter((x) => e.got[x] === top));
  assert.deepEqual(
    s.ps.map((p, i) => p.cash - cash[i]),
    e.got.map((x) => x + (x === top ? DROP.most : 0)),
  );
  // It's seen first, and then the game goes on: the same decision as before.
  assert.equal(t.g.decision, was);
  assert.equal(t.g.worldHold, t.clock.t + DROP.show);
});

test("a phone that says nothing is waited for a moment, and has nothing; a team's best phone is the one that counts; a computer plays for a team that's away", () => {
  const t = table(2, 1);
  // A second phone in team 1.
  t.room.join(id(9), key(9), { name: "P9" });
  t.on(9, { t: "team", op: "join", team: t.room.st.members[id(1)].team! });
  const d = toDrop(t);
  const [a, b] = [t.view(1).you.seats[0], t.view(2).you.seats[0]];
  t.clock.t = d.at + 4000;
  t.on(1, { t: "catch", id: d.id, got: [0, 1] });
  t.on(9, { t: "catch", id: d.id, got: [0, 5, 6, 7] });
  assert.equal(t.told.filter(([to]) => to === id(1)).at(-1)![1].sum, 20, "its best phone's, not both together");
  t.clock.t = d.at + DROP.fall;
  for (const n of [1, 9]) t.on(n, { t: "catch", id: d.id, got: [], done: true });
  assert.equal(t.room.nextWake(), d.at + DROP.fall + DROP.late, "phone 2 hasn't said");
  t.to(d.at + DROP.fall + DROP.late);
  const e = t.events("drop").at(-1)!;
  assert.equal(e.got[a], 20);
  assert.equal(e.got[b], 0);
  // …and once its phone has been gone a while, the computer catches for it.
  t.room.leave(id(2));
  t.to(t.clock.t + TIMING.takeover + 1);
  const d2 = toDrop(t);
  while (t.g.drop) t.step();
  assert.equal(t.events("drop").at(-1)!.got[b], d2.bots[b]);
  assert.ok(d2.bots[b] > 0);
});

test("one phone that plays for several teams catches for all of them; somebody only watching catches nothing", () => {
  const t = table(1, 1, { hotseat: true });
  t.room.st.game = null;
  t.on(1, { t: "team", op: "create" });
  t.on(1, { t: "start" });
  t.room.join(id(8), key(8), { name: "P8", role: "screen" });
  const seats = t.view(1).you.seats;
  assert.equal(seats.length, 2);
  const d = toDrop(t);
  t.clock.t = d.at + 5000;
  t.on(8, { t: "catch", id: d.id, got: all });
  assert.equal(Object.keys(d.by).length, 0);
  t.on(1, { t: "catch", id: d.id, got: [0, 1, 2, 3], done: true });
  assert.deepEqual(t.told.map(([to, m]) => [to, m.seat]), seats.map((x) => [id(8), x]), "a big screen hears of each team");
  while (t.g.drop) t.step();
  const e = t.events("drop").at(-1)!;
  for (const x of seats) assert.equal(e.got[x], 20);
});

test("the table stands still from the plane till everyone has seen who has what, and not a moment longer", () => {
  const t = table(1, 3);
  let drops = 0;
  for (let i = 0; i < 3000 && drops < 12 && !t.g.s.over; i++) {
    if (!t.g.drop) {
      answer(t, 1);
      continue;
    }
    drops++;
    const d = t.g.drop;
    const { turns, turn } = t.g.s;
    const before = t.room.st.nextId;
    t.clock.t = d.at + DROP.fall;
    t.on(1, { t: "catch", id: d.id, got: [1, 2], done: true });
    t.step();
    assert.equal(t.g.drop, null);
    const shared = t.clock.t;
    assert.equal(shared, d.at + DROP.fall + 1);
    const since = t.room.st.feed.filter((f) => f.id >= before);
    assert.deepEqual(since.map((f) => (f.t === "game" ? f.e.t : f.t)), ["drop"], "nothing else happened meanwhile");
    assert.equal(t.g.s.turns, turns);
    // A computer's turn: it throws right when the hold is over.
    if (t.view().you.seats.includes(turn)) continue;
    const from = t.room.st.nextId;
    while (t.clock.t < shared + DROP.show - 1) {
      t.to(Math.min(shared + DROP.show - 1, Math.max(t.clock.t + 1, t.room.nextWake()!)));
      assert.ok(!t.room.st.feed.some((f) => f.id >= from && f.t === "game"), "not before");
    }
    t.to(shared + DROP.show);
    for (let k = 0; k < 4 && !t.room.st.feed.some((f) => f.id >= from && f.t === "game"); k++) t.step();
    assert.ok(t.clock.t <= shared + DROP.show + 20, `it throws ${t.clock.t - shared - DROP.show} ms after`);
    assert.ok(t.room.st.feed.some((f) => f.id >= from && f.t === "game" && f.e.t === "roll"));
  }
  assert.ok(drops >= 8, `${drops} drops`);
});

test("a pause in the middle of it: it goes on from where it stood; a saved game comes back without it, the next one still due", () => {
  const t = table(1, 2);
  const d = toDrop(t);
  const at = d.at;
  t.clock.t = at + 3000;
  t.on(1, { t: "pause", on: true });
  t.on(1, { t: "catch", id: d.id, got: [0, 1] });
  assert.equal(d.by[id(1)], undefined, "not while it stands still");
  t.clock.t += 60_000;
  t.room.tick();
  assert.ok(t.g.drop);
  t.on(1, { t: "pause", on: false });
  assert.equal(t.g.drop!.at, at + 60_000);
  t.on(1, { t: "catch", id: d.id, got: [0, 1] });
  assert.equal(d.by[id(1)].length, 2);
  // Saved right now, and opened again.
  t.on(1, { t: "save" });
  const file = (t.room as unknown as { exportSave(): Parameters<typeof Room.fromSave>[1] }).exportSave();
  const back = Room.fromSave("5678", JSON.parse(JSON.stringify(file)), { now: () => t.clock.t, random: () => 0.5 });
  assert.equal(back.st.game!.drop, null);
  assert.equal(back.st.game!.dropTurn, t.g.dropTurn);
  // Moved to a room of friends: so many turns to go.
  const c = carryOf(t.room.st, id(1), t.clock.t)!;
  assert.equal(c.dropIn, t.g.dropTurn! - t.g.s.turns);
});

test("one thing after another: a landing's question gives way to a drop, and a world event and a drop keep apart", () => {
  const t = table(1, 2, { world: true, trivia: true, dropEvery: undefined });
  const { g } = t;
  // A world event due just as the plane comes: a minute after it's over. One due long after isn't moved.
  for (let i = 0; i < 400 && g.s.turns < DROP.first - 1; i++) answer(t, 1);
  g.worldAt = t.clock.t + 30_000;
  for (let i = 0; i < 200 && !g.drop; i++) {
    g.triviaDue ??= { city: "cairo", seat: 1, at: t.clock.t + 1e9 };
    answer(t, 1);
  }
  assert.ok(g.drop);
  assert.equal(g.triviaDue, null);
  assert.ok(g.worldAt! >= g.worldHold! + DROP.quiet);
  while (g.drop) t.step();
  // A drop due just as the world turns upside down: a round later.
  g.dropTurn = g.s.turns + 1;
  g.worldAt = t.clock.t;
  const count = g.worldCount!;
  for (let i = 0; i < 400 && g.worldCount === count; i++) {
    g.dropTurn = Math.max(g.dropTurn!, g.s.turns + 1);
    answer(t, 1);
  }
  assert.equal(g.worldCount, count + 1);
  assert.ok(g.dropTurn! >= g.s.turns + 3, `${g.dropTurn} from ${g.s.turns}`);
  assert.ok(!g.drop);
});

test("what each team has caught over the game is counted, for the trip report", () => {
  const t = table(1, 2, { dropEvery: 2, testRounds: 8 });
  const sums = [0, 0, 0];
  for (let i = 0; i < 4000 && !t.g.s.over; i++) {
    const before = t.room.st.nextId;
    if (t.g.drop) t.step();
    else answer(t, 1);
    for (const f of t.room.st.feed) if (f.id >= before && f.t === "game" && f.e.t === "drop") f.e.got.forEach((x, p) => (sums[p] += x));
  }
  assert.ok(t.g.s.over);
  assert.ok(sums.some((x) => x > 0));
  assert.deepEqual(t.g.tally!.map((x) => x.caught), sums);
});

test("a game to the target goes as much further as the drops bring in; the lobby says the same", () => {
  const goal = (settings: Partial<Settings>) => {
    const end = table(1, 2, settings).g.s.cfg.end;
    return end.kind === "target" ? end.amount : 0;
  };
  assert.equal(goal({}) - goal({ drops: false }), DROP.target);
  assert.equal(goal({ pot: false }) - goal({ drops: false, pot: false }), DROP.target);
});

test("whole games with a drop every other turn end, and every dollar that falls is in somebody's pocket", () => {
  for (const seed of [3, 4, 5]) {
    const t = table(1, 2, { dropEvery: 2, testRounds: 14 }, seed);
    let paid = 0;
    let seen = 0;
    for (let i = 0; i < 6000 && !t.g.s.over; i++) {
      const before = t.room.st.nextId;
      const cash = t.g.s.ps.reduce((a, p) => a + p.cash, 0);
      if (t.g.drop) {
        t.step();
        const e = t.room.st.feed.find((f) => f.id >= before && f.t === "game" && f.e.t === "drop") as { e: Extract<E.GameEvent, { t: "drop" }> } | undefined;
        if (!e) continue;
        seen++;
        const sum = e.e.got.reduce((a, b) => a + b, 0) + e.e.best.length * e.e.more;
        assert.equal(t.g.s.ps.reduce((a, p) => a + p.cash, 0) - cash, sum);
        paid += sum;
      } else answer(t, 1);
    }
    assert.ok(t.g.s.over, `seed ${seed} ends`);
    assert.ok(seen > 8 && paid > 0);
  }
});
