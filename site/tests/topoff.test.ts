/*
 * 顶住了: when a glass runs, falls or is held on to, which way the water in it goes, and the table's relay.
 * Run with `npx tsx tests/topoff.test.ts`
 */
import assert from "node:assert/strict";
import { Cup } from "../src/party/topoff/cup";
import { Far, TIPPED } from "../src/party/topoff/far";
import { Flow, Shore, WET } from "../src/party/topoff/flow";
import { GRACE, glassJudge, handJudge, HOLD, seenFrom, settling, tiltOf, type Reading, type Up } from "../src/party/topoff/judge";
import { eulerOf } from "../src/party/sensors";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { AWAY_MS, awards, GLASSES, winner, type Glass, type Trip } from "../src/shared/topoff/rules";
import type { Action, PenaltyEvent, RoomEvent, TopoffView } from "../src/shared/protocol";

let passed = 0;
const test = (name: string, f: () => void) => {
  f();
  passed++;
  console.log("ok", name);
};
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const RAD = Math.PI / 180;
/** lying `deg` off flat, to one side */
const lying = (deg: number, way = 0): Up => [Math.sin(deg * RAD) * Math.cos(way), Math.sin(deg * RAD) * Math.sin(way), Math.cos(deg * RAD)];
const hum = (t: number, hz: number, a: number) => Math.abs(Math.sin(t * hz * Math.PI)) * a;

/* ---- a phone on a forehead, made up: 60 readings a second ---- */
type Head = (t: number, r: () => number) => { deg: number; way?: number; acc?: number; rot?: number; weight?: number | null };
const HEADS: Record<string, Head> = {
  still: (_t, r) => ({ deg: 6, acc: 0.05 + r() * 0.1, rot: 1 + r() * 2 }),
  // off the mat and up: the head comes back to 10 degrees off by way of 18
  rising: (t, r) => ({ deg: 6 + 12 * Math.sin(Math.min(1, t / 4) * Math.PI), acc: 0.5 + hum(t, 1.2, 1.4) + r() * 0.2, rot: 12 + hum(t, 1.2, 25) }),
  walking: (t, r) => ({ deg: 9 + hum(t, 2, 5), way: Math.sin(t * 6), acc: 0.6 + hum(t, 2, 2.2) + r() * 0.3, rot: 12 + hum(t, 2, 35), weight: 9.8 + Math.sin(t * 4 * Math.PI) * 3 + r() }),
};
function carry(head: Head, o: { glass?: Glass; seconds?: number; hz?: number; level?: Up } = {}) {
  const { glass = "large", seconds = 25, hz = 60, level = lying(6) } = o;
  const r = dice(7);
  const j = glassJudge(glass, level);
  const seen: number[] = [];
  for (let t = 0; t < seconds; t += 1 / hz) {
    const h = head(t, r);
    const reading: Reading = { t: 1000 + t * 1000, up: lying(h.deg, h.way ?? 0), acc: h.acc ?? 0.2, rot: h.rot ?? 3, weight: h.weight === undefined ? 9.8 : h.weight };
    const fate = j.feed(reading);
    seen.push(j.left);
    if (fate) return { fate, at: t, left: j.left, seen, home: j.home };
  }
  return { fate: null, at: seconds, left: j.left, seen, home: j.home };
}

test("it lies still, then it counts; a head that turns starts it over", () => {
  const s = settling();
  const feed = (from: number, to: number, deg: number, rot: number) => {
    let on = false;
    for (let t = from; t < to; t += 16) on = s.feed({ t, up: lying(deg), acc: 0.1, rot, weight: 9.8 });
    return on;
  };
  assert.equal(feed(0, 1000, 12, 3), false, "a second isn't enough");
  assert.equal(feed(1000, 2000, 12, 3), true);
  assert.ok(Math.abs(Math.acos(s.level()![2]) / RAD - 12) < 0.5, "level is how it lay");
  assert.equal(feed(2000, 2300, 12, 12), true, "breathing");
  assert.equal(feed(2300, 2700, 12, 220), false, "a turn of the head");
  assert.equal(feed(2700, 6000, 40, 2), false, "standing on its edge is not lying");
  assert.equal(s.level(), null, "a friend who says that it's steady: level is how it lies then, not flat");
});
test("held still, risen carefully and walked: most of the glass gets there", () => {
  for (const glass of ["small", "large"] as const) {
    assert.ok(carry(HEADS.still, { glass }).left > 0.99);
    assert.ok(carry(HEADS.rising, { glass, seconds: 6 }).left > 0.9, `rising, ${glass}`);
    const w = carry(HEADS.walking, { glass });
    assert.equal(w.fate, null, "walking is not falling");
    assert.ok(w.left > 0.6, `walking, ${glass}: ${w.left}`);
  }
});
test("leaning further all the time: it runs, faster and faster, to nothing", () => {
  const { seen, fate } = carry((t) => ({ deg: Math.min(75, 6 + t * 4) }), { seconds: 20 });
  assert.equal(fate, "dry");
  const lost = (a: number, b: number) => seen[a * 60] - seen[b * 60];
  assert.ok(lost(5, 6) > 0 && lost(6, 7) > lost(5, 6) && lost(7, 8) > lost(6, 7));
});
test("a fuller glass is harder", () => {
  const at = (glass: Glass) => carry(() => ({ deg: 24 }), { glass, seconds: 8 }).left;
  assert.ok(at("small") > at("large") && at("large") > at("brim"), [at("small"), at("large"), at("brim")].join());
});
test("footsteps don't splash, a real shake does", () => {
  assert.ok(carry((t, r) => ({ ...HEADS.walking(t, r), deg: 6 })).left > 0.99);
  const shaken = carry((t) => ({ deg: 6, acc: t > 3 && t < 3.2 ? 22 : 0.3, rot: t > 3 && t < 3.2 ? 300 : 3 }), { seconds: 6 });
  assert.ok(shaken.left < 0.95 && shaken.left > 0.6, String(shaken.left));
});
test("a fall is a fall: from standing, from the mat, onto its face, and on a phone that reads slowly", () => {
  const fall = (air: number, land: number): Head => (t) => (t < 5 ? { deg: 8 } : t < 5 + air ? { deg: 8 + (t - 5) * 60, weight: 0.8, acc: 9, rot: 120 } : t < 5 + air + 0.05 ? { deg: 20, weight: land, acc: land, rot: 80 } : { deg: 20 });
  for (const hz of [60, 30]) {
    const high = carry(fall(0.5, 60), { hz });
    assert.equal(high.fate, "drop");
    assert.ok(high.at < 5.3);
    assert.equal(carry(fall(0.13, 40), { hz }).fate, "drop", "off a head on the mat");
    assert.equal(carry(fall(0.45, 12), { hz }).fate, "drop", "onto a pillow");
  }
  assert.equal(carry((t) => ({ deg: t < 4 ? 6 : 6 + Math.min(170, (t - 4) * 700), rot: t < 4 ? 3 : 500 })).fate, "drop", "turned over");
  assert.equal(carry((t, r) => ({ ...HEADS.walking(t, r), weight: null })).fate, null, "a phone that can't weigh itself");
});
test("taking it down to press 到了 costs nothing: the last second and a half don't count", () => {
  const r = carry((t) => ({ deg: t < 10 ? 6 : 6 + (t - 10) * 50 }), { seconds: 11.2 });
  assert.ok(r.left < 0.95);
  assert.ok(r.home > 0.99, String(r.home));
  assert.ok(GRACE >= 1200);
});
test("fingers: the edge is skin, one tap is a warning, a second or a long one is holding on", () => {
  const h = handJudge();
  assert.equal(h.down(4, 300, 390, 844, 0), null, "a forehead's edge");
  assert.equal(h.held(5000), false);
  assert.equal(h.down(200, 300, 390, 844, 1000), "warn");
  assert.equal(h.held(1000 + HOLD - 50), false);
  h.up();
  assert.equal(h.held(9000), false);
  assert.equal(h.down(200, 300, 390, 844, 9500), "hand");
  const k = handJudge();
  k.down(200, 300, 390, 844, 0);
  assert.equal(k.held(HOLD), true);
});
test("the awards: most in one go, most lost, quickest home", () => {
  const trip = (ml: number, ms: number, end: Trip["end"] = "home"): Trip => ({ side: "pink", pid: `p${ml}`, ml, ms, end });
  const a = awards([trip(480, 30_000), trip(200, 12_000), trip(0, 5000, "drop")], 500);
  assert.equal(a.iron?.ml, 480);
  assert.equal(a.sprinkler?.lost, 500);
  assert.equal(a.quick?.ms, 12_000);
  assert.deepEqual(awards([], 500), { iron: null, sprinkler: null, quick: null });
  assert.equal(winner([trip(1, 1), { ...trip(1, 1), side: "mint" }]), null);
});

/* ---- the water, in a phone made of nothing but its events ---- */
const page = Object.assign(new EventTarget(), { orientation: 0, screen: {} });
(globalThis as { window?: unknown }).window = page;
let clock = 5000;
performance.now = () => clock;
/** which side is low: 0 the phone's bottom edge, 90 its right one, 180 its top, 270 its left */
const SIDE: Record<string, number> = { bottom: 0, "bottom right": 45, right: 90, "top right": 135, top: 180, "top left": 225, left: 270, "bottom left": 315 };
const upWhen = (lean: number, low: number): Up => [-Math.sin(lean * RAD) * Math.sin(low * RAD), Math.sin(lean * RAD) * Math.cos(low * RAD), Math.cos(lean * RAD)];
/** `apple`: it counts what it weighs and every push the other way round, as an iPhone does */
function phone(apple = false) {
  const cup = new Cup();
  const o = apple ? -1 : 1;
  const flow = new Flow(390, 844, 600);
  let filled = false;
  return {
    cup,
    flow,
    /** held like that for so long, pushed (m/s², the phone's own way round) */
    hold(lean: number, low: number, seconds: number, push = [0, 0]) {
      const up = upWhen(lean, low);
      for (let t = 0; t < seconds; t += 1 / 60) {
        clock += 1000 / 60;
        page.dispatchEvent(Object.assign(new Event("deviceorientation"), eulerOf(up)));
        page.dispatchEvent(Object.assign(new Event("devicemotion"), { acceleration: { x: o * push[0], y: o * push[1], z: 0 }, accelerationIncludingGravity: { x: o * (up[0] * 9.8 + push[0]), y: o * (up[1] * 9.8 + push[1]), z: o * up[2] * 9.8 }, rotationRate: { alpha: 0, beta: 0, gamma: 0 } }));
        const pull = cup.pull(1 / 60);
        if (!filled) flow.fill(0.7, pull);
        filled = true;
        flow.step(1 / 60, pull);
      }
      return this;
    },
  };
}
/** where the middle of it is, −1 to 1 from wall to wall: to the right, to the bottom */
const middle = (f: Flow) => {
  let [x, y] = [0, 0];
  for (let i = 0; i < f.n; i++) [x, y] = [x + f.x[i], y + f.y[i]];
  return { x: (x / f.n / f.nx) * 2 - 1, y: (y / f.n / f.ny) * 2 - 1 };
};
/** how full the strip along that side is, a tenth of the box */
const along = (f: Flow, low: number) => {
  const [dx, dy] = [Math.sin(low * RAD), Math.cos(low * RAD)];
  const at: { s: number; k: number }[] = [];
  for (let y = 0.5; y < f.ny; y++) for (let x = 0.5; x < f.nx; x++) at.push({ s: x * dx + y * dy, k: Math.min(1, f.at(x, y)) });
  at.sort((a, b) => b.s - a.s);
  const strip = at.slice(0, Math.round(at.length / 10));
  return strip.reduce((n, c) => n + c.k, 0) / strip.length;
};

test("whichever side of the phone is lowest, that is where the water runs", () => {
  const p = phone();
  p.cup.listen();
  p.hold(75, 0, 1);
  // round and round, and straight across to the other side
  for (const side of ["bottom", "right", "top", "left", "bottom right", "top left", "top right", "bottom left", "top", "bottom"]) {
    p.hold(70, SIDE[side], 4);
    assert.ok(along(p.flow, SIDE[side]) > 0.95, `${side} is low: there is water there (${along(p.flow, SIDE[side])})`);
    assert.ok(along(p.flow, SIDE[side] + 180) < 0.03, `${side} is low: none on the other side (${along(p.flow, SIDE[side] + 180)})`);
  }
  // a few degrees are enough to see
  p.hold(0, 0, 3).hold(8, SIDE.left, 2.5);
  assert.ok(middle(p.flow).x < -0.1, `a little to the left: ${middle(p.flow).x}`);
  p.hold(0, 0, 4);
  const { x, y } = middle(p.flow);
  assert.ok(Math.hypot(x, y) < 0.03, `lying flat it stands even: ${x}, ${y}`);
  p.cup.close();
});
test("its surface is level, however crooked the phone", () => {
  const f = new Flow(390, 844, 900);
  for (const low of [0, 90, 20, 200, 305]) {
    const [x, y] = [Math.sin(low * RAD), Math.cos(low * RAD)];
    f.fill(0.6, { x: -y, y: x, dish: 0, drag: 1 });
    for (let k = 0; k < 360; k++) f.step(1 / 60, { x, y, dish: 0, drag: 1.5 });
    // the lowest dry place and the highest wet one, along the pull
    let [dry, wet] = [-Infinity, Infinity];
    for (let j = 0.5; j < f.ny; j++)
      for (let i = 0.5; i < f.nx; i++) {
        const s = i * x + j * y;
        if (f.at(i, j) < WET) dry = Math.max(dry, s);
        else wet = Math.min(wet, s);
      }
    assert.ok(dry - wet < 2, `${low}: ${(dry - wet).toFixed(1)} cells between them`);
  }
});
test("the page turning round in the phone doesn't move the water; a phone that feels nothing pours down the page", () => {
  const p = phone();
  p.cup.listen();
  p.hold(80, SIDE.left, 0.5);
  const was = p.cup.pull(0.001);
  page.orientation = 90;
  const is = p.cup.pull(0.001);
  assert.deepEqual([is.x.toFixed(3), is.y.toFixed(3)], [was.x.toFixed(3), was.y.toFixed(3)]);
  p.cup.close();
  // (its top to the left: the bottom of the page is the phone's left side)
  const deaf = new Cup().pull(0.016);
  assert.deepEqual([deaf.x, deaf.y].map((n) => n + 0), [-1, 0]);
  page.orientation = 0;
  const up = new Cup().pull(0.016);
  assert.deepEqual([up.x, up.y].map((n) => n + 0), [0, 1]);
});
test("a jerk throws it the other way, on an iPhone too", () => {
  for (const apple of [false, true]) {
    const p = phone(apple);
    p.cup.listen();
    p.hold(0, 0, 1).hold(0, 0, 0.25, [9, 0]);
    assert.ok(p.cup.pull(0.001).x < -0.2, `pushed to the right, it runs to the left (${apple ? "iPhone" : "Android"})`);
    p.hold(0, 0, 0.4).hold(0, 0, 0.25, [0, 9]);
    assert.ok(p.cup.pull(0.001).y > 0.2, "pushed up, it runs down");
    p.cup.close();
  }
});
test("once it has settled, level is how it lay: the side it runs to is the side it will spill over", () => {
  for (const low of [0, 90, 200]) {
    const level = upWhen(17, low);
    assert.ok(tiltOf(seenFrom(level, level)) < 0.01);
    const off = seenFrom(level, upWhen(29, low));
    assert.ok(Math.abs(tiltOf(off) - 12) < 0.01, "as far off as it is for the judge");
  }
  const p = phone();
  p.cup.listen();
  let still = false;
  p.cup.watch((on) => (still = on));
  p.hold(17, SIDE.top, 0.8);
  assert.ok(middle(p.flow).y < -0.1, "not settled yet: it lies as the ground says");
  p.hold(17, SIDE.top, 3.2);
  assert.ok(still && Math.abs(middle(p.flow).y) < 0.05, `settled: even (${middle(p.flow).y})`);
  let fate: string | null = null;
  p.cup.carry("large", (f) => (fate = f));
  // flat to the ground is 17 degrees off by now, to the bottom: two past what a large glass stands
  p.hold(0, 0, 3);
  assert.ok(p.cup.left < 1 && middle(p.flow).y > 0.1, `it goes where it is about to spill (${middle(p.flow).y})`);
  assert.equal(fate, null);
  p.cup.close();
});
test("tossed about, none of it is lost, it stays in the glass, and it comes to rest", () => {
  const r = dice(3);
  const f = new Flow(390, 844, 900);
  f.fill(0.7, { x: 0, y: 1, dish: 0, drag: 0.7 });
  const n = f.n;
  for (let k = 0; k < 25; k++) {
    const a = r() * 7;
    for (let i = 0; i < 24; i++) f.step(i % 3 ? 1 / 60 : 1 / 30, { x: Math.cos(a) * 1.5, y: Math.sin(a) * 1.5, dish: 0, drag: 0.7 });
  }
  const wet = () => {
    let k = 0;
    for (let y = 0.5; y < f.ny; y++) for (let x = 0.5; x < f.nx; x++) k += Math.min(1, f.at(x, y));
    return k / f.nx / f.ny;
  };
  for (let k = 0; k < 360; k++) f.step(1 / 60, { x: 0, y: 1, dish: 0, drag: 0.7 });
  assert.equal(f.n, n);
  assert.ok(f.x.every((x) => x >= 0 && x <= f.nx) && f.y.every((y) => y >= 0 && y <= f.ny));
  assert.ok(Math.abs(wet() - 0.7) < 0.03, `as much room as before: ${wet()}`);
  let fast = 0;
  for (let i = 0; i < f.n; i++) fast += Math.hypot(f.u[i], f.v[i]) / f.n;
  assert.ok(fast < 3, `still again: ${fast} cells a second`);
});
test("what spills goes over the low side, and what comes back swells", () => {
  const f = new Flow(390, 844, 600);
  f.fill(0.7, { x: 1, y: 0, dish: 0, drag: 1 });
  const from: number[] = [];
  f.spill(200, 1, 0, (x) => from.push(x));
  assert.ok(from.length === 200 && Math.min(...from) > f.nx * 0.6, `the farthest it was taken from: ${Math.min(...from)} of ${f.nx}`);
  const n = f.n;
  f.more(50);
  assert.equal(f.n, n + 50);
  f.spill(1e6, 1, 0);
  assert.equal(f.n, 0, "to the last drop");
  f.more(5);
  f.step(1 / 60, { x: 0, y: 1, dish: 0, drag: 1 });
  assert.equal(f.n, 0, "an empty glass has nothing to swell from, and nothing to move");
});
test("the line round it: one piece at rest, and it closes", () => {
  const f = new Flow(390, 844, 1300);
  f.fill(0.6, { x: 0, y: 0, dish: 0.087, drag: 1 });
  const s = new Shore(f);
  s.look();
  const seen = { moveTo: 0, closePath: 0, arc: 0, quadraticCurveTo: 0 };
  let [left, right] = [Infinity, -Infinity];
  s.draw({ moveTo: () => seen.moveTo++, closePath: () => seen.closePath++, arc: () => seen.arc++, quadraticCurveTo: (_a, _b, x) => (seen.quadraticCurveTo++, (left = Math.min(left, x)), (right = Math.max(right, x))) });
  assert.deepEqual([seen.moveTo, seen.closePath, seen.arc], [1, 1, 0]);
  assert.ok(left > 1 && right < f.nx - 1 && right - left > f.nx * 0.7, `lying flat it stands a little off the walls: ${left} to ${right} of ${f.nx}`);
});

/* ---- the same glass on everybody else's screen: what its phone says of it, and the water there ---- */
test("on the other screens the water runs to the side it runs to on the phone", () => {
  for (const side of ["right", "top", "left", "bottom", "top right"]) {
    const p = phone();
    p.cup.listen();
    const far = new Far();
    const flow = new Flow(190, 411, 420);
    flow.fill(0.7, far.pull(0.001));
    assert.ok(along(flow, SIDE.bottom) > 0.95 && along(flow, SIDE.top) < 0.03, "a glass on a table, until it has said how it is held");
    for (let k = 0; k < 30; k++) {
      p.hold(40, SIDE[side], 0.12);
      const [x, y] = p.cup.lean!;
      far.hear([x, y, 1, 0, 0]);
      for (let i = 0; i < 7; i++) flow.step(0.12 / 7, far.pull(0.12 / 7));
    }
    assert.ok(along(flow, SIDE[side]) > 0.95, `${side} is low: there is water there (${along(flow, SIDE[side])})`);
    assert.ok(along(flow, SIDE[side] + 180) < 0.05, `and none on the other side (${along(flow, SIDE[side] + 180)})`);
    p.cup.close();
  }
});
test("a phone gone quiet is a glass on a table; one that is there is held over the tub and tipped out, by the clock", () => {
  const far = new Far(0.8);
  let there = 0;
  far.arrives(() => there++);
  far.hear([0.5, 0, 0.6, 0.7, 0]);
  assert.ok(far.pull(0.5).x > 0.5 && far.danger > 0.6);
  clock += 3000;
  const { x, y } = far.pull(1);
  assert.ok(Math.abs(x) < 1e-9 && y > 1 && far.danger < 0.01, "nothing heard for three seconds");
  far.hear([0, 0, 0.6, 0, 1]);
  far.hear([0, 0, 0.6, 0, 1]);
  assert.equal(there, 1, "it is there, once");
  far.hold();
  far.hear([0.9, 0, 0.1, 1, 0]);
  assert.equal(far.left, 0.6, "taken down and tipped out in somebody's hand: that isn't lost");
  far.pour(1, 0.6);
  clock += 150;
  far.pull(0.016);
  assert.equal(far.left, 0.6, "nothing comes out before it is tipped");
  clock += 350;
  assert.ok(far.pull(0.016).x > 1.2 && far.turn === TIPPED, "to the right of the page");
  assert.ok(far.left > 0.3 && far.left < 0.5);
  clock += 700;
  far.pull(0.016);
  assert.equal(far.left, 0, "empty, when the tub is done");
  const calm = new Far();
  calm.pour(-1, 1);
  clock += 1200;
  calm.pull(0.016, true);
  assert.deepEqual([calm.turn, calm.left], [0, 0], "less motion: it empties where it is");
  const fallen = new Far();
  fallen.hear([0.1, 0.1, 1, 0, 0]);
  fallen.fall(-1);
  clock += 800;
  fallen.pull(0.016);
  assert.ok(fallen.turn < -2 && fallen.left === 0);
});

/* ---------------------------------------------------------------- at a table */
const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli"];
function table(n: number, set: object = {}) {
  let clock = 1_000_000;
  const eng = new RoomEngine(freshRoom("ABCD", clock), { now: () => clock, rand: dice(99) });
  const events: RoomEvent[] = [];
  /** what the last thing said to the table came to: sent to everybody again or not, and what else they heard */
  let out = { all: false, stored: false, heard: [] as RoomEvent[] };
  const keep = () => {
    const o = eng.flush();
    out = { all: o.changed || o.light, stored: o.changed, heard: o.events };
    events.push(...o.events);
  };
  const ids = NAMES.slice(0, n).map((x) => x.toLowerCase());
  ids.forEach((id, i) => assert.equal(eng.hello(id, NAMES[i], i === 0), null));
  const act = (pid: string, a: Action) => (eng.act(pid, a), keep());
  const at = (ms: number) => {
    const to = clock + ms;
    while (clock < to) {
      clock = Math.min(to, clock + 50);
      eng.due();
    }
    keep();
  };
  const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
  const view = () => eng.view("ana").game as TopoffView;
  act("ana", { a: "start", game: "topoff" });
  g("ana", "set", set);
  const up = () => view().up.map((r) => r.pid);
  const lieDown = () => {
    for (const p of up()) g(p, "settle", { on: true });
    at(4000);
  };
  const home = (pid: string, ml: number, ms = 9000) => g(pid, "end", { end: "home", ml, ms, heat: view().heat });
  const penalties = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  return { act, ids, g, at, view, up, lieDown, home, penalties, out: () => out, online: (p: string, on: boolean) => (eng.setOnline(p, on), keep()) };
}

test("two teams, both at once: a runner each, the smaller team twice, the fuller tub wins", () => {
  const t = table(3);
  t.g("bo", "go");
  assert.equal(t.view().phase, "ready", "only the host starts");
  t.g("ana", "go");
  let v = t.view();
  assert.equal(v.phase, "place");
  assert.equal(v.heats, 2);
  const small = v.teams.pink.length === 1 ? "pink" : "mint";
  const big = small === "pink" ? "mint" : "pink";
  const [a, b] = t.up();
  t.g(a, "settle", { on: true });
  assert.equal(t.view().goAt, 0, "not before both lie still");
  t.g(b, "settle", { on: true });
  assert.ok(t.view().goAt > 0);
  t.g(a, "settle", { on: false });
  assert.equal(t.view().goAt, 0, "somebody moved: from the top");
  t.lieDown();
  assert.equal(t.view().phase, "run");
  t.home(a, 9999);
  assert.equal(t.view().log[0].ml, GLASSES.large.ml, "no more than went in");
  t.g(b, "end", { end: "drop", ml: 400, ms: 3000, heat: 0 });
  v = t.view();
  assert.equal(v.phase, "result");
  assert.equal(v.tubs[v.log[1].side], 0, "a dropped glass brings nothing");
  t.at(12_100);
  assert.equal(t.view().phase, "place", "the next pair, by itself");
  assert.equal(t.view().up.find((r) => r.side === small)!.pid, v.teams[small][0], "the short team's one goes again");
  t.lieDown();
  for (const r of t.view().up) t.home(r.pid, r.side === big ? 450 : 10);
  v = t.view();
  assert.equal(v.phase, "end");
  assert.equal(v.winner, v.tubs.pink > v.tubs.mint ? "pink" : "mint");
  t.at(5000);
  const loser = v.winner === "pink" ? "mint" : "pink";
  assert.deepEqual(t.penalties().map((p) => [...p.who].sort()), [[...v.teams[loser]].sort()]);
  t.g("ana", "again");
  assert.equal(t.view().phase, "ready");
});
test("one after the other, too slow, and 扶了", () => {
  const t = table(2, { both: false, limit: 30, glass: "small" });
  t.g("ana", "go");
  assert.equal(t.up().length, 1);
  assert.equal(t.view().heats, 2);
  t.lieDown();
  t.at(30_000 + 11_500);
  let v = t.view();
  assert.equal(v.log[0].end, "late");
  t.g("ana", "next");
  t.lieDown();
  const [who] = t.up();
  const them = who === "ana" ? "bo" : "ana";
  t.g(them, "foul", { side: t.view().up[0].side });
  v = t.view();
  assert.equal(v.log[1].end, "hand");
  assert.equal(v.phase, "end");
  assert.equal(v.winner, null, "nothing against nothing");
  t.at(5000);
  assert.equal(t.penalties().length, 0);
});
test("foul after they got there, a trip again, and nobody fouls their own", () => {
  const t = table(4);
  t.g("ana", "go");
  t.lieDown();
  const [a, b] = t.up();
  t.home(a, 300);
  t.home(b, 200);
  const side = t.view().log[0].side;
  const mate = t.view().teams[side].find((p) => p !== "ana")!;
  t.g(mate, "foul", { side });
  assert.equal(t.view().tubs[side], t.view().log.find((x) => x.side === side)!.ml);
  assert.ok(t.view().tubs[side] > 0, "not by their own");
  t.g(t.view().teams[side === "pink" ? "mint" : "pink"][0], "foul", { side });
  assert.equal(t.view().tubs[side], 0);
  t.g("ana", "redo");
  assert.equal(t.view().phase, "place");
  assert.equal(t.view().log.length, 0);
  assert.equal(t.view().heat, 0);
});
test("away: eight seconds, then nothing; back in time, it goes on; leaving hands over", () => {
  const t = table(4);
  t.g("ana", "go");
  t.lieDown();
  const [a, b] = t.up();
  t.online(a, false);
  t.at(AWAY_MS - 1000);
  t.online(a, true);
  t.at(3000);
  assert.equal(t.view().log.length, 0);
  t.g(b, "away", { on: true });
  t.at(AWAY_MS + 100);
  assert.deepEqual(t.view().log.map((x) => [x.pid, x.end]), [[b, "away"]]);
  t.home(a, 100);
  t.g("ana", "next");
  const other = t.up().find((p) => p !== "ana")!;
  t.act(other, { a: "leave" });
  assert.ok(!t.up().includes(other) && t.up().length === 2, "their mate lies down instead");
  t.g("ana", "skip");
  assert.equal(t.view().phase, "end");
});
test("how a glass is held is heard on every screen as it happens; what is left is sent again in steps, and stored later", () => {
  const t = table(3);
  t.g("ana", "go");
  const [a] = t.up();
  const idle = t.ids.find((p) => !t.up().includes(p))!;
  const lean = (data: number[]) => [{ k: "fx", fx: "lean", pid: a, data }];
  t.g(a, "w", { at: [0.42, -0.1, 0], left: 1 });
  assert.deepEqual(t.out(), { all: false, stored: false, heard: lean([0.42, -0.1, 1, 0, 0]) }, "already while they lie down");
  t.g(idle, "w", { at: [0.42, -0.1, 0], left: 0.2 });
  assert.deepEqual(t.out(), { all: false, stored: false, heard: [] }, "whoever carries nothing says nothing");
  t.lieDown();
  t.g(a, "w", { at: [0.3, 0, 0.4], left: 0.99 });
  assert.deepEqual(t.out(), { all: false, stored: false, heard: lean([0.3, 0, 0.99, 0.4, 0]) });
  t.g(a, "w", { at: [9, 0, 1], left: 0.9 });
  assert.deepEqual(t.out(), { all: true, stored: false, heard: lean([1, 0, 0.9, 1, 0]) }, "a step: for whoever comes in the middle");
  assert.equal(t.view().up.find((r) => r.pid === a)!.left, 0.9);
  t.g(a, "w", { at: [0, 0, 0], left: 0.9, home: true });
  assert.deepEqual(t.out().heard, lean([0, 0, 0.9, 0, 1]), "there");
  t.g(a, "w", { at: ["x", {}], left: 0.5 });
  assert.deepEqual([t.out().heard, t.view().up.find((r) => r.pid === a)!.left], [[], 0.5], "a phone with yesterday's page says only what is left");
  t.home(a, 200);
  t.g(a, "w", { at: [0, 0, 0], left: 0.1 });
  assert.deepEqual(t.out(), { all: false, stored: false, heard: [] }, "and nothing after it is in the tub");
});
test("made-up messages change nothing", () => {
  const t = table(2);
  t.g("bo", "set", { glass: "brim" });
  t.g("ana", "set", { glass: "ocean", limit: 5, pose: "fly" });
  assert.deepEqual([t.view().glass, t.view().limit, t.view().pose], ["large", 60, "lie"]);
  t.g("ana", "go");
  t.lieDown();
  const [a] = t.up();
  t.g(a, "end", { end: "flew", ml: 1, ms: 1, heat: 0 });
  t.g(a, "end", { end: "home", ml: 1, ms: 1, heat: 4 });
  t.g(a, "w", { left: "x" });
  t.g(a, "foul", { side: "blue" });
  assert.equal(t.view().log.length, 0);
});
console.log(passed, "passed");
