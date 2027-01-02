// The computers' pace (room/beats.ts Quick, room.ts `quick`, `think`): their throws go by quicker than a person's,
// in fast forward (快进) in a moment; and an auction is over as soon as nobody is left in it (不要了).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";
import { random } from "../src/engine/rng";
import { BEAT, beatsOf, playMs, timesFor, type Leg } from "../src/room/beats";
import { TIMING, type ClientMsg, type Settings } from "../src/room/protocol";
import { Room } from "../src/room/room";

const id = (n: number) => n.toString(16).padStart(2, "0").repeat(12);
const key = (n: number) => `key-${n}-secret-xxxx`;

/** A table of `people` teams of one and `computers` computers; `on(n)` sends phone n's message. */
function table(people: number, computers: number, settings: Partial<Settings> = {}, seed = 7) {
  const clock = { t: 1_700_000_000_000 };
  const h = { seed };
  const room = Room.create("1234", { now: () => clock.t, random: () => random(h) }, { trivia: false, world: false, inOrder: true, ...settings });
  const toasts: string[] = [];
  const on = (n: number, msg: ClientMsg) => {
    room.handle(id(n), msg);
    for (const [, m] of room.flush().direct) if (m.t === "toast") toasts.push(m.key);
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
    toasts,
    get g() {
      return room.st.game!;
    },
    view: (n = 1) => room.view(id(n)),
    /** On to the room's next timer. */
    step() {
      clock.t = Math.max(clock.t + 1, room.nextWake()!);
      room.tick();
      room.flush();
    },
  };
}
type T = ReturnType<typeof table>;

/** The table stands at an auction for the city at `at` (nobody has bid), everyone with this much money. */
function auctionAt(t: T, at: number, cash: number[]) {
  const s = t.g.s;
  s.ps.forEach((p, i) => (p.cash = cash[i]));
  s.ps[s.turn].pos = at;
  s.stack = [{ t: "endMove", p: s.turn, again: false }];
  s.pending = { k: "buy", who: s.turn, at, price: E.priceOf(s, at) };
  (t.room as unknown as { afterMove(): void }).afterMove();
  E.act(s, s.turn, { yes: false });
  (t.room as unknown as { afterMove(): void }).afterMove();
  assert.equal(s.pending?.k, "auction");
  return t.g.auction!;
}

const leg = (steps: number): Leg => ({ from: 0, to: steps, dir: 1, steps, salary: 0, by: "dice", cut: false });

test("a computer's throw: the same walk, everything round it quicker; in fast forward, all of it in under a second", () => {
  for (const steps of [2, 7, 12]) {
    const mine = timesFor([leg(steps)], false);
    const theirs = timesFor([leg(steps)], false, 1, true, 1);
    const fast = timesFor([leg(steps)], false, 1, true, 2);
    assert.ok(theirs.legs[0].per >= BEAT.quick, "never quicker on foot than a person at their quickest");
    assert.ok(theirs.ready < mine.ready, `${theirs.ready} of ${mine.ready}`);
    assert.ok(fast.ready < 1000, `${fast.ready} ms for ${steps} spaces`);
    assert.ok(fast.dice < fast.land && fast.land < fast.ready && fast.ready < fast.end, "in the same order");
  }
  assert.equal(beatsOf(undefined), BEAT);
});

test("computers' throws say how quick they go, a person's don't; the table waits for exactly that", () => {
  const t = table(1, 2);
  const mine = t.view().you.seats[0];
  let theirs = 0;
  for (let i = 0; i < 400 && theirs < 6; i++) {
    const before = t.room.st.nextId;
    const pd = t.g.s.pending;
    const at = t.clock.t;
    if (pd && E.whoMustAct(t.g.s).includes(mine)) {
      if (t.clock.t < (t.g.movedAt ?? 0)) t.clock.t = t.g.movedAt!;
      const a = E.decide(t.g.s, mine, t.g.brains);
      t.on(1, { t: "act", d: t.g.decision, a });
    } else t.step();
    const step = t.room.st.feed.filter((f) => f.id >= before && f.t === "game").map((f) => (f as { e: E.GameEvent }).e);
    for (const e of step) {
      if (e.t !== "roll") continue;
      const bot = e.p !== mine;
      assert.equal(e.q, bot ? 1 : undefined);
      if (!bot) continue;
      theirs++;
      const turns = t.g.s.ps[e.p].turns + (t.g.s.turn === e.p ? 1 : 0);
      const ms = playMs(step, turns, 1);
      if (ms && t.clock.t > at) assert.equal(Math.round(t.g.movedAt! - t.clock.t), Math.round(ms));
    }
    if (t.g.s.over) break;
  }
  assert.ok(theirs >= 6);
});

test("a computer throws once a person's board is back: its dice aren't over before the camera is out of their move", () => {
  for (const hurry of [false, true]) {
    const t = table(1, 2);
    if (hurry) t.on(1, { t: "hurry", on: true });
    const mine = t.view().you.seats[0];
    let seen = 0;
    for (let i = 0, back = 0; i < 300 && seen < 4; i++) {
      const before = t.room.st.nextId;
      const pd = t.g.s.pending;
      if (pd && E.whoMustAct(t.g.s).includes(mine)) {
        // (answered at once, as somebody would who taps before their token is even down)
        t.on(1, { t: "act", d: t.g.decision, a: E.decide(t.g.s, mine, t.g.brains) });
      } else t.step();
      const step = t.room.st.feed.filter((f) => f.id >= before && f.t === "game").map((f) => (f as { e: E.GameEvent }).e);
      const roll = step.find((e) => e.t === "roll") as { p: number } | undefined;
      if (!roll) continue;
      if (roll.p === mine) back = t.g.movedAt! + BEAT.pull;
      else if (back) {
        assert.ok(t.clock.t >= back - 1, `thrown ${Math.round(back - t.clock.t)} ms too early`);
        back = 0;
        seen++;
      }
    }
    assert.ok(seen >= 3, `${seen}`);
  }
});

test("fast forward: a round of computers goes by in a moment, and a walk that's on gives way to it", () => {
  const t = table(1, 3, { hotseat: true });
  const mine = t.view().you.seats[0];
  assert.equal(t.view().hurry, false);
  /** One step of the table: what this phone has to answer, answered at once (never a bid), or on to the next timer. */
  const go = () => {
    if (t.g.auction && !t.g.auction.out!.includes(mine) && t.g.auction.leader !== mine) return t.on(1, { t: "pass", aid: t.g.auction.id });
    if (t.g.s.pending?.k === "scores" && t.g.danceAt == null) t.on(1, { t: "dance-go" });
    else if (!t.g.auction && !t.g.quiz && E.whoMustAct(t.g.s).includes(mine) && !(t.g.silenceUntil && t.clock.t < t.g.silenceUntil)) {
      const was = t.g.decision;
      t.on(1, { t: "act", d: was, a: E.decide(t.g.s, mine, t.g.brains) });
      if (t.g.decision !== was) return;
    }
    t.step();
  };
  const round = () => {
    for (let i = 0; i < 300 && t.g.s.turn === mine && !t.g.s.over; i++) go();
    const from = Math.max(t.clock.t, t.g.movedAt ?? 0);
    for (let i = 0; i < 600 && t.g.s.turn !== mine && !t.g.s.over; i++) go();
    return t.clock.t - from;
  };
  const before = [round(), round(), round()];
  // (in the middle of a computer's walk)
  for (let i = 0; i < 600 && !(t.g.s.turn !== mine && (t.g.movedAt ?? 0) > t.clock.t + 500); i++) go();
  assert.ok(t.g.s.turn !== mine && t.g.movedAt! > t.clock.t + 500);
  t.on(1, { t: "hurry", on: true });
  assert.equal(t.view().hurry, true);
  assert.ok((t.g.movedAt ?? 0) <= t.clock.t + TIMING.botHurry, "the one on its way isn't waited for");
  const after = [round(), round(), round(), round()];
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(mean(after) < mean(before) / 2.5, `${after} after ${before}`);
  // (it stays on for the next game, and goes off when it's told to)
  assert.equal(JSON.parse(JSON.stringify(t.room.st)).hurry, true);
  t.on(1, { t: "hurry", on: false });
  assert.equal(t.view().hurry, false);
});

test("fast forward is the host's to turn on", () => {
  const t = table(2, 1);
  t.on(2, { t: "hurry", on: true });
  assert.equal(t.view().hurry, false);
  assert.deepEqual(t.toasts.slice(-1), ["hostOnly"]);
  t.on(1, { t: "hurry", on: true });
  assert.equal(t.view(2).hurry, true);
});

test("computers call a good part of the way to what they'd pay, in tens, never past it", () => {
  for (const limit of [10, 14, 25, 130, 207, 399]) {
    let price = 0;
    let calls = 0;
    while (limit >= (price === 0 ? 10 : price + 10)) {
      const min = price === 0 ? 10 : price + 10;
      const call = E.callBid(price, limit, calls % 2 ? 0.9 : 0.1);
      assert.ok(call >= min && call <= limit && call % 10 === 0, `${call} with ${price} called and ${limit} to spend`);
      price = call;
      calls++;
    }
    assert.ok(calls <= 9, `${calls} calls up to ${limit}`);
  }
});

test("an auction: whoever is out of it says so, and the computers left settle it between them at once", () => {
  const t = table(1, 2);
  const at = E.CITY_SPACE.tokyo;
  const a = auctionAt(t, at, [800, 1200, 1200]);
  const limits = [1, 2].map((seat) => E.auctionLimit(t.g.s, seat, t.g.brains[seat].style));
  assert.ok(Math.min(...limits) >= 20, `both want it: ${limits}`);
  assert.deepEqual(t.view().game!.auction!.out, []);
  const from = t.clock.t;
  t.on(1, { t: "pass", aid: a.id });
  assert.deepEqual(t.view().game!.auction!.out, [0]);
  for (let i = 0; i < 20 && t.g.auction; i++) t.step();
  assert.equal(t.g.auction, null);
  assert.ok(t.clock.t - from < 2500, `${t.clock.t - from} ms`);
  const top = limits[0] >= limits[1] ? 1 : 2;
  const second = Math.floor(Math.min(...limits) / 10) * 10;
  assert.equal(t.g.s.deeds[at]!.owner, top === 1 ? 1 : 2);
  const sold = t.room.st.feed.flatMap((f) => (f.t === "game" && f.e.t === "auction" ? [f.e] : [])).pop()!;
  assert.ok(sold.price >= 10 && sold.price <= Math.max(...limits) && sold.price <= Math.max(second + 10, sold.price), `${sold.price} of ${limits}`);
});

test("an auction: our bid with nobody left to outbid it is ours in a moment; with nobody wanting it, it's over", () => {
  const t = table(1, 2);
  const at = E.CITY_SPACE.cairo;
  const a = auctionAt(t, at, [800, 10, 10]);
  assert.deepEqual([1, 2].map((seat) => E.auctionLimit(t.g.s, seat, t.g.brains[seat].style) >= 10), [false, false]);
  assert.equal(t.view().game!.auction!.going, false, "we could still bid");
  const from = t.clock.t;
  t.on(1, { t: "bid", aid: a.id, amount: 10 });
  for (let i = 0; i < 10 && t.g.auction; i++) t.step();
  assert.equal(t.g.s.deeds[at]!.owner, 0);
  assert.ok(t.clock.t - from <= TIMING.auctionGone + 5, `${t.clock.t - from} ms`);
  // Nobody at all: out, and that's that.
  const u = table(1, 2);
  const b = auctionAt(u, at, [800, 10, 10]);
  u.on(1, { t: "pass", aid: b.id });
  const was = u.clock.t;
  for (let i = 0; i < 10 && u.g.auction; i++) u.step();
  assert.equal(u.g.auction, null);
  assert.equal(u.g.s.deeds[at]!.owner, -1);
  assert.ok(u.clock.t - was <= 260, `${u.clock.t - was} ms`);
});

test("an auction with two people: one of them out of it leaves the other their time; a leader can't leave, and a bid comes back in", () => {
  const t = table(2, 1);
  const at = E.CITY_SPACE.paris;
  const a = auctionAt(t, at, [900, 900, 10]);
  t.on(1, { t: "pass", aid: a.id });
  for (let i = 0; i < 3 && t.g.auction; i++) {
    t.clock.t += 1000;
    t.room.tick();
  }
  assert.ok(t.g.auction, "the other still has their ten seconds");
  t.on(2, { t: "bid", aid: a.id, amount: 50 });
  t.on(2, { t: "pass", aid: a.id });
  assert.deepEqual(t.g.auction!.out, [0], "whoever leads is in it");
  t.room.tick();
  assert.equal(t.view(1).game!.auction!.going, true, "nobody else is left");
  // (until it's gone, the one who was out can think again)
  t.on(1, { t: "bid", aid: a.id, amount: 60 });
  assert.equal(t.g.auction!.leader, 0);
  assert.equal(t.view(1).game!.auction!.going, false);
  assert.deepEqual(t.g.auction!.out, []);
  t.on(2, { t: "pass", aid: 9999 });
  assert.deepEqual(t.toasts.slice(-1), ["tooLate"]);
});
