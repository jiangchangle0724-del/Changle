// 拿错行李 on the screen: the page's clock for it (ui/claim.ts), where each suitcase is (world3d/claim.ts), how big it is
// under a finger on the smallest phone, and the carousel and the heap at the lounge, played through without a screen.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { InstancedMesh } from "three";
import { BAGS, BAG_KINDS, LOUNGE, type GameEvent } from "../src/engine";
import { claimZoom, frameOf, freeOf } from "../src/client/ui/frame";
import { goneAt, nextClaim, paidAt, type Claim, type News } from "../src/client/ui/claim";
import { CLAIM, caseAngle, caseAt, lands, type ClaimIn } from "../src/client/world3d/claim";

const ink = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k === "measureText" ? () => ({ width: 10 }) : (o[k as string] ?? (() => {}))), set: (o, k, v) => ((o[k as string] = v), true) });
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ink }) };
const { Carousel } = await import("../src/client/world3d/carousel");
const { MOST_IN, Pot, coinsIn } = await import("../src/client/world3d/pot");

/** Twelve cases, the kinds in turn: 0 1 2 0 1 2 0 1 2 0 1 0 (five pairs of socks, four cameras, three diamonds). */
const BAGS12 = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 0];
const hide = (open: number[]) => BAGS12.map((x, i) => (open.includes(i) ? x : -1));
const live = (open: number[], key = "g:4"): News => ({ live: { key, who: 0, from: 2, bags: hide(open), open }, done: null });
const result = (open: number[], kind: number, amount: number, age = 20, id = 77): News => ({ live: null, done: { id, age, e: { t: "bags", p: 0, from: 2, kind, amount, bags: BAGS12, open } as Extract<GameEvent, { t: "bags" }> } });

test("a claim comes up when the move that led to it is over; each case opens as it's tapped, never before the cases are down; three alike, and it stays to be seen", () => {
  const played = new Set<number>();
  let c = nextClaim(null, live([]), 1000, 2400, played, () => 1300)!;
  assert.deepEqual({ up: c.up, open: c.open.length, has: c.has, win: c.win }, { up: 2400, open: 0, has: 1300, win: null });
  // (the same view again changes nothing: the very same claim)
  assert.equal(nextClaim(c, live([]), 1500, 1500, played), c);
  // The first tap's answer: open at that moment.
  c = nextClaim(c, live([0]), 4400, 4400, played)!;
  assert.deepEqual(c.open, [{ slot: 0, kind: 0, at: 2000 }]);
  // The computer is quicker than the cases coming down: it waits for them here.
  const quick = nextClaim(nextClaim(null, live([]), 0, 0, new Set()), live([3]), 300, 300, new Set())!;
  assert.equal(quick.open[0].at, CLAIM.ready);
  // Three alike: the last is open, they're called, the coins leave with the burst, and then it all goes.
  c = nextClaim(c, live([0, 4, 3]), 5400, 5400, played)!;
  c = nextClaim(c, result([0, 4, 3, 6], 0, 40), 6400, 6400, played)!;
  assert.deepEqual(c.open.map((o) => o.slot), [0, 4, 3, 6]);
  assert.equal(c.key, "g:4", "the same claim to its end");
  assert.equal(c.win!.kind, 0);
  assert.ok(c.win!.at > c.open[3].at && c.win!.at < c.open[3].at + 500);
  assert.equal(paidAt(c), c.up + c.win!.at + CLAIM.burst);
  assert.ok(paidAt(c) < goneAt(c));
  assert.ok(nextClaim(c, result([0, 4, 3, 6], 0, 40, 900), goneAt(c) - 1, 0, played), "still up");
  assert.equal(nextClaim(c, result([0, 4, 3, 6], 0, 40, 4000), goneAt(c), 0, played), null, "gone");
  // …and doesn't come back for the same result still in the feed.
  assert.equal(nextClaim(null, result([0, 4, 3, 6], 0, 40, 1000), goneAt(c) + 50, 0, played), null);
});

test("cases opened in one go open one after another here; a page that comes in the middle of one finds it up; what was over before it came isn't shown", () => {
  // The turn clock ran out on somebody who wasn't there: the room opens the lot.
  const c = nextClaim(nextClaim(null, live([]), 0, 0, new Set()), result([1, 2, 4, 7], 1, 100), 9000, 9000, new Set())!;
  for (let i = 1; i < c.open.length; i++) assert.ok(c.open[i].at - c.open[i - 1].at >= 150, `${c.open[i].at - c.open[i - 1].at} ms`);
  const late = nextClaim(null, live([5, 8]), 5000, 7000, new Set())!;
  assert.ok(late.up < 5000 - CLAIM.ready, "up already");
  assert.deepEqual(late.open.map((o) => o.at), [0, 0]);
  const old = new Set<number>();
  assert.equal(nextClaim(null, result([1, 2, 4, 7], 1, 100, Infinity), 0, 0, old), null);
  assert.ok(old.has(77), "never shown after that either");
  // (a whole claim in one step that is news: shown from the start, its owner's money as it was)
  const all = nextClaim(null, result([1, 2, 4, 7], 1, 100), 0, 500, new Set(), () => 220)!;
  assert.deepEqual({ up: all.up, has: all.has, n: all.open.length }, { up: 500, has: 320, n: 4 });
  // (with each team's money hidden nothing is said of it)
  assert.equal(nextClaim(null, result([1, 2, 4, 7], 1, 100), 0, 500, new Set(), () => -1)!.has, -1);
  // (the game is gone: so is it)
  assert.equal(nextClaim(late, { live: null, done: null }, 6000, 6000, new Set()), null);
});

test("the twelve cases lie evenly round the belt, clear of each other, and go round it slowly; they come down one by one, all of them before they can be opened", () => {
  for (const t of [0, 3300, 60_000]) {
    for (let i = 0; i < BAGS; i++) {
      const [x, y] = caseAt(i, t);
      assert.ok(Math.abs(Math.hypot(x, y) - CLAIM.r) < 1e-9);
      const [a, b] = [caseAt(i, t), caseAt((i + 1) % BAGS, t)];
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > CLAIM.long + 10, "no two touch");
    }
  }
  assert.ok(Math.abs(caseAngle(3, 1000) - caseAngle(3, 0) - CLAIM.spin) < 1e-9);
  assert.ok(CLAIM.r - CLAIM.deep / 2 > CLAIM.inner && CLAIM.r + CLAIM.deep / 2 < CLAIM.outer, "on the belt");
  const down = Array.from({ length: BAGS }, (_, i) => lands(i));
  assert.equal(new Set(down).size, BAGS);
  assert.ok(Math.max(...down) < CLAIM.ready + 60, `${Math.max(...down)}`);
});

test("every case is big enough for a finger, on the smallest phone too, held up or sideways, with the card that counts them up", () => {
  // (the screen, what the teams and the bar take of it, and the card's height or, sideways, its width)
  for (const [w, h, top, bar, card] of [
    [320, 568, 112, 84, 232],
    [360, 640, 100, 84, 232],
    [375, 667, 100, 84, 232],
    [390, 844, 110, 118, 250],
  ]) {
    const frame = frameOf(w, h, { top, right: 0, bottom: bar, left: 0 });
    const free = freeOf(w, h, { top, right: 0, bottom: card, left: 0 });
    const z = claimZoom(frame.size, free);
    const px = (z * frame.size) / 1000;
    // (a case's button: ui/Bags.tsx's .bag, 92 by 80 and five more all round)
    assert.ok(102 * px >= 44, `${w}x${h}: ${(102 * px).toFixed(0)} px wide`);
    assert.ok(2 * (CLAIM.r + CLAIM.long / 2) * px <= w + 24, `${w}x${h}: all in sight, ${(2 * (CLAIM.r + CLAIM.long / 2) * px).toFixed(0)} px`);
  }
});

const at = (c: InstanceType<typeof Carousel>) => c as unknown as { body: InstancedMesh[]; items: InstancedMesh[]; root: { position: { y: number }; visible: boolean } };
const frame = (t: number, more: Partial<ClaimIn> = {}): ClaimIn => ({ key: "k", t, leaving: null, open: [], win: null, color: "#c23a5e", letter: "C", label: "行李提取", press: -1, ...more });
/** Where instance `i` of a mesh is, and how big. */
const where = (m: InstancedMesh, i: number) => {
  const a = m.instanceMatrix.array;
  const o = i * 16;
  return { x: a[o + 12], y: a[o + 13], z: a[o + 14], size: Math.hypot(a[o], a[o + 1], a[o + 2]) };
};

test("the carousel comes up out of the sea as the islands go down, its cases land on it where the page's buttons are, and both go back", () => {
  const c = new Carousel("sans-serif");
  assert.equal(c.update(null, 0), false);
  assert.equal(Carousel.sunk(null), 0);
  let last = -Infinity;
  for (let t = 0; t <= 1600; t += 50) {
    c.update(frame(t), 0.3);
    assert.ok(Carousel.sunk(frame(t)) >= last, "the islands only go down");
    last = Carousel.sunk(frame(t));
  }
  assert.equal(last, 1);
  assert.ok(Math.abs(at(c).root.position.y) < 1, "all the way up");
  for (let i = 0; i < BAGS; i++) {
    const [x, y] = caseAt(i, 1600);
    const b = where(at(c).body[0], i);
    assert.ok(Math.hypot(b.x - x, b.z - y) < 0.5 && Math.abs(b.y - CLAIM.top) < 1, `case ${i}`);
  }
  // (a splash as its rim comes out, and a little dust for each case)
  assert.equal(c.puffs.filter((p) => p.what === "up").length, 1);
  assert.equal(c.puffs.filter((p) => p.what === "land").length, BAGS);
  c.update(frame(4000, { leaving: CLAIM.down }), 0.3);
  assert.ok(at(c).root.position.y < -80);
  assert.equal(Carousel.sunk(frame(4000, { leaving: CLAIM.down + 130 })), 0);
  // (light enough for a phone: under 30,000 triangles with three of a kind out)
  c.update(frame(9000, { open: [0, 3, 6].map((slot, i) => ({ slot, kind: 0, at: 2000 + i })) }), 0.3);
  assert.ok(c.debug().triangles < 30_000, `${c.debug().triangles}`);
});

test("what was in a case hangs over it; three alike line up across the viewer's way over the sign, burst, and the rest make way", () => {
  const c = new Carousel("sans-serif");
  const open = [
    { slot: 0, kind: 1, at: 2000 },
    { slot: 5, kind: 0, at: 2500 },
    { slot: 4, kind: 1, at: 3000 },
    { slot: 7, kind: 1, at: 3500 },
  ];
  c.update(frame(3400, { open: open.slice(0, 3) }), 0);
  const [cam, sock] = [where(at(c).items[1], 0), where(at(c).items[0], 0)];
  for (const [o, item] of [[open[0], cam], [open[1], sock]] as const) {
    const [x, y] = caseAt(o.slot, 3400);
    assert.ok(Math.hypot(item.x - x, item.z - y) < 12 && item.y > CLAIM.top + 30, "over its own case");
  }
  const win = { kind: 1, at: 3760 };
  c.puffs.length = 0;
  c.update(frame(win.at + CLAIM.meet + 700, { open, win }), 0);
  const row = [0, 1, 2].map((i) => where(at(c).items[1], i));
  assert.ok(row[0].x < -60 && Math.abs(row[1].x) < 1 && row[2].x > 60, row.map((r) => Math.round(r.x)).join());
  assert.ok(row.every((r) => Math.abs(r.z) < 1 && r.y > 120 && r.size > 1.5));
  assert.ok(where(at(c).items[0], 0).size < 0.01, "the socks are put away");
  c.update(frame(win.at + CLAIM.burst + 200, { open, win }), 0);
  assert.ok([0, 1, 2].every((i) => where(at(c).items[1], i).size < 0.01));
  assert.equal(c.puffs.filter((p) => p.what === "win").length, 3);
});

test("with reduced motion it's all simply there: the belt stands still, nothing falls, hops or throws sparks", () => {
  const c = new Carousel("sans-serif");
  const still = (t: number) => frame(t, { still: true, open: [{ slot: 2, kind: 2, at: 10 }] });
  c.update(still(40), 0);
  const first = [0, 5, 11].map((i) => where(at(c).body[0], i));
  c.update(still(5000), 0);
  assert.deepEqual([0, 5, 11].map((i) => where(at(c).body[0], i)), first);
  assert.equal(c.puffs.length, 0);
  assert.ok(where(at(c).items[2], 0).size > 1);
});

test("the heap at the lounge: a coin for every $25, the same ones in the same place; it grows once the coins that bring it are down, and when it's taken only the bank's share comes back", () => {
  assert.ok(LOUNGE > 0 && coinsIn(100) === 4 && coinsIn(300) === 12 && coinsIn(0) === 0 && coinsIn(99_999) === MOST_IN);
  const pot = new Pot("#e9b949", "sans-serif");
  const at = (amount: number, took = 0) => ({ x: 0, y: -452, amount, took });
  const run = (p: ReturnType<typeof at>, s: number) => {
    let busy = false;
    for (let t = 0; t < s; t += 1 / 60) busy = pot.update(p, 0.4, 1 / 60, false);
    return busy;
  };
  assert.equal(pot.update(null, 0, 0.016, false), false);
  run(at(100), 0.1);
  assert.deepEqual([pot.debug().coins, pot.debug().said], [4, 100], "there from the first");
  // A tax of $200: nothing yet while its coins are in the air, then twelve.
  run(at(300), 0.5);
  assert.deepEqual([pot.debug().coins, pot.debug().said], [4, 100]);
  assert.equal(run(at(300), 2.6), false, "and at rest");
  assert.deepEqual([pot.debug().coins, pot.debug().said], [12, 300]);
  // Taken: off it goes, and the bank's $100 is put down again.
  run(at(100, 9), 0.6);
  assert.equal(pot.debug().coins, 0);
  run(at(100, 9), 2.4);
  assert.deepEqual([pot.debug().coins, pot.debug().said], [4, 100]);
  // (and the same when all there was was that $100)
  run(at(100, 12), 0.6);
  assert.equal(pot.debug().coins, 0);
});

test("the kinds are told apart by more than their colour, and by their worth", () => {
  assert.deepEqual(BAG_KINDS.map((b) => b.id), ["socks", "camera", "gem"]);
  const takes = BAG_KINDS.map((b) => b.take);
  assert.deepEqual([...takes].sort((a, b) => a - b), takes);
  const c: Claim = { key: "", who: 0, from: 1, up: 0, open: [], win: null, has: 90, pays: 0 };
  assert.equal(goneAt(c), Infinity);
});
