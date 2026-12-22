import { ROLL_MS } from "../../shared/engine/games/dice";
import type { DiceFling } from "../../shared/protocol";

/*
 * Two dice thrown into a porcelain bowl, worked out in full before the first frame: a small rigid-body
 * solver of our own (cubes with round corners, a bowl, bounces, friction). What the dice will show is
 * already decided (by the phone, or by the rooms server); the throw is played out for real and the
 * pips are put on the faces afterwards so that the right two come up. A die is a cube: turned round
 * before it is thrown, it flies exactly the same.
 *
 * Every screen works out the same throw from the same few numbers, so nothing here may differ from one
 * browser to the next: only + − × ÷ and √ (Math.sin and friends are allowed to round differently).
 *
 * Lengths are in sides of a die. The bowl's floor is y = 0, its middle x = z = 0, and z comes towards
 * whoever is looking.
 */

/** The bowl's inside: flat out to FLOOR, then curving up to the rim. */
export const FLOOR = 1.45;
export const RIM = 2.85;
export const DEEP = 1.3;
/** A die's corners are this round. */
export const ROUND = 0.23;
const CORE = 0.5 - ROUND;

/** How high the bowl's inside is, `r` from its middle. */
export function bowlAt(r: number): number {
  if (r <= FLOOR) return 0;
  const k = (Math.min(r, RIM) - FLOOR) / (RIM - FLOOR);
  const k2 = k * k;
  return DEEP * (0.62 * k2 + 0.38 * k2 * k2);
}

/** The dice are picked up for this long before they fly; and lie still this long before the number is up. */
export const LIFT_MS = 170;
const STILL_MS = 130;
const FLY_MS = ROLL_MS - LIFT_MS - STILL_MS;

const STEP = 1 / 240;
const PER_FRAME = 4;
const GRAVITY = 88;
const MAX_STEPS = 460;

/** a die knocking: when (ms from the throw), how hard (0…1), on what, and where in the bowl (−1…1 across) */
export type Hit = { at: number; hard: number; on: "bowl" | "die"; x: number };
export type Throw = {
  /** where both dice are, one frame after another: x y z, then the turn (x y z w), for the first and then the second */
  frames: Float32Array;
  /** frames, and how long each lasts */
  count: number;
  each: number;
  hits: Hit[];
};
const STRIDE = 14;

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- turning things (quaternions as x y z w) ---------------- */

type Q = [number, number, number, number];
type V = [number, number, number];
const H = Math.sqrt(0.5);

const mul = (a: Q, b: Q): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

function turned(q: Q, v: V): V {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}

/** Which way each number faces on the drawn die (scripts/art/kit.py; opposite faces add up to 7). */
export const FACE: Record<number, V> = { 5: [0, 0, 1], 2: [0, 0, -1], 4: [0, -1, 0], 3: [0, 1, 0], 6: [1, 0, 0], 1: [-1, 0, 0] };

/** The quarter turns that bring face `from` round to where `to` points. */
function between(from: V, to: V): Q {
  const dot = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
  if (dot > 0.5) return [0, 0, 0, 1];
  if (dot < -0.5) return from[0] ? [0, 1, 0, 0] : [1, 0, 0, 0];
  return [(from[1] * to[2] - from[2] * to[1]) * H, (from[2] * to[0] - from[0] * to[2]) * H, (from[0] * to[1] - from[1] * to[0]) * H, H];
}
const quarter = (axis: V, n: number): Q => {
  const [s, c] = [
    [0, 1],
    [H, H],
    [1, 0],
    [H, -H],
  ][n & 3];
  return [axis[0] * s, axis[1] * s, axis[2] * s, c];
};

/* ---------------- the solver ---------------- */

type Body = { p: V; q: Q; v: V; w: V };
/** where a die is held against something: the point from its middle, the way out, how deep, and what has been pushed so far */
type Touch = { a: Body; b: Body | null; ax: number; ay: number; az: number; bx: number; by: number; bz: number; nx: number; ny: number; nz: number; back: number; push: number; fx: number; fy: number; fz: number };

/** a cube's moment of inertia is the same every way: m s² ÷ 6 */
const SPIN = 6;
const BOUNCE = { bowl: 0.5, die: 0.42 };
const GRIP = { bowl: 0.24, die: 0.16 };

const CORNERS: V[] = [];
for (const x of [-CORE, CORE]) for (const y of [-CORE, CORE]) for (const z of [-CORE, CORE]) CORNERS.push([x, y, z]);
/** (corner against face is most of what two dice do; the middles of the edges catch edge against edge) */
const POINTS: V[] = [...CORNERS];
for (const u of [-CORE, CORE]) for (const v of [-CORE, CORE]) POINTS.push([0, u, v], [u, 0, v], [u, v, 0]);

function bowlTouches(d: Body, out: Touch[]) {
  for (const c of CORNERS) {
    const [ox, oy, oz] = turned(d.q, c);
    const x = d.p[0] + ox;
    const y = d.p[1] + oy;
    const z = d.p[2] + oz;
    const r = Math.sqrt(x * x + z * z);
    let nx = 0;
    let ny = 1;
    let nz = 0;
    let deep = 0;
    if (r > RIM - ROUND && y > DEEP * 0.7) {
      // over the rim there is a wall nobody sees: the dice stay in the bowl
      deep = r - (RIM - ROUND);
      nx = -x / r;
      ny = 0;
      nz = -z / r;
    } else {
      const k = Math.max(0, Math.min(r, RIM) - FLOOR) / (RIM - FLOOR);
      const slope = (DEEP * (1.24 * k + 1.52 * k * k * k)) / (RIM - FLOOR);
      const len = Math.sqrt(1 + slope * slope);
      deep = ROUND - (y - bowlAt(r)) / len;
      if (r > 1e-6) {
        nx = (-slope * x) / r / len;
        nz = (-slope * z) / r / len;
      }
      ny = 1 / len;
    }
    if (deep <= 0) continue;
    out.push({ a: d, b: null, ax: ox - nx * ROUND, ay: oy - ny * ROUND, az: oz - nz * ROUND, bx: 0, by: 0, bz: 0, nx, ny, nz, back: deep, push: 0, fx: 0, fy: 0, fz: 0 });
  }
}

function diceTouches(a: Body, b: Body, out: Touch[]) {
  const dx = a.p[0] - b.p[0];
  const dy = a.p[1] - b.p[1];
  const dz = a.p[2] - b.p[2];
  if (dx * dx + dy * dy + dz * dz > 2.2) return;
  const inv: Q = [-b.q[0], -b.q[1], -b.q[2], b.q[3]];
  for (const c of POINTS) {
    const o = turned(a.q, c);
    const l = turned(inv, [o[0] + dx, o[1] + dy, o[2] + dz]);
    const near: V = [Math.max(-CORE, Math.min(CORE, l[0])), Math.max(-CORE, Math.min(CORE, l[1])), Math.max(-CORE, Math.min(CORE, l[2]))];
    let g: V = [l[0] - near[0], l[1] - near[1], l[2] - near[2]];
    const far = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
    let deep: number;
    if (far > 1e-6) {
      deep = 2 * ROUND - far;
      g = [g[0] / far, g[1] / far, g[2] / far];
    } else {
      // right inside the other die: out through the nearest side
      const side = [CORE - Math.abs(l[0]), CORE - Math.abs(l[1]), CORE - Math.abs(l[2])];
      const i = side[0] < side[1] ? (side[0] < side[2] ? 0 : 2) : side[1] < side[2] ? 1 : 2;
      deep = 2 * ROUND + side[i];
      g = [0, 0, 0];
      g[i] = l[i] < 0 ? -1 : 1;
    }
    if (deep <= 0) continue;
    const n = turned(b.q, g);
    const ax = o[0] - n[0] * ROUND;
    const ay = o[1] - n[1] * ROUND;
    const az = o[2] - n[2] * ROUND;
    out.push({ a, b, ax, ay, az, bx: ax + dx, by: ay + dy, bz: az + dz, nx: n[0], ny: n[1], nz: n[2], back: deep, push: 0, fx: 0, fy: 0, fz: 0 });
  }
}

/** Push `a` (and `b` the other way) at the touch. */
function shove(t: Touch, x: number, y: number, z: number) {
  const { a, b } = t;
  a.v[0] += x;
  a.v[1] += y;
  a.v[2] += z;
  a.w[0] += (t.ay * z - t.az * y) * SPIN;
  a.w[1] += (t.az * x - t.ax * z) * SPIN;
  a.w[2] += (t.ax * y - t.ay * x) * SPIN;
  if (!b) return;
  b.v[0] -= x;
  b.v[1] -= y;
  b.v[2] -= z;
  b.w[0] -= (t.by * z - t.bz * y) * SPIN;
  b.w[1] -= (t.bz * x - t.bx * z) * SPIN;
  b.w[2] -= (t.bx * y - t.by * x) * SPIN;
}

/** How fast the two sides of a touch are moving past each other. */
function slip(t: Touch, out: V) {
  const { a, b } = t;
  out[0] = a.v[0] + a.w[1] * t.az - a.w[2] * t.ay;
  out[1] = a.v[1] + a.w[2] * t.ax - a.w[0] * t.az;
  out[2] = a.v[2] + a.w[0] * t.ay - a.w[1] * t.ax;
  if (!b) return;
  out[0] -= b.v[0] + b.w[1] * t.bz - b.w[2] * t.by;
  out[1] -= b.v[1] + b.w[2] * t.bx - b.w[0] * t.bz;
  out[2] -= b.v[2] + b.w[0] * t.by - b.w[1] * t.bx;
}

/** How much a push along `x y z` at the touch would have to move. */
function weight(t: Touch, x: number, y: number, z: number) {
  const cx = t.ay * z - t.az * y;
  const cy = t.az * x - t.ax * z;
  const cz = t.ax * y - t.ay * x;
  let k = 1 + (cx * cx + cy * cy + cz * cz) * SPIN;
  if (t.b) {
    const dx = t.by * z - t.bz * y;
    const dy = t.bz * x - t.bx * z;
    const dz = t.bx * y - t.by * x;
    k += 1 + (dx * dx + dy * dy + dz * dz) * SPIN;
  }
  return 1 / k;
}

function solve(touches: Touch[], bounce: Float64Array) {
  const s: V = [0, 0, 0];
  for (let i = 0; i < touches.length; i++) {
    const t = touches[i];
    slip(t, s);
    const into = -(s[0] * t.nx + s[1] * t.ny + s[2] * t.nz);
    // (slow ones don't bounce: that is what lets a die lie down)
    const e = into > 2.2 ? (t.b ? BOUNCE.die : BOUNCE.bowl) : 0;
    bounce[i] = Math.max(into * e, Math.min(4, Math.max(0, t.back - 0.006) * 34));
  }
  for (let round = 0; round < 7; round++) {
    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      slip(t, s);
      const vn = s[0] * t.nx + s[1] * t.ny + s[2] * t.nz;
      const more = Math.max(-t.push, (bounce[i] - vn) * weight(t, t.nx, t.ny, t.nz));
      t.push += more;
      shove(t, t.nx * more, t.ny * more, t.nz * more);
      // and the grip, never more than its share of the push
      slip(t, s);
      const n = s[0] * t.nx + s[1] * t.ny + s[2] * t.nz;
      const tx = s[0] - n * t.nx;
      const ty = s[1] - n * t.ny;
      const tz = s[2] - n * t.nz;
      const speed = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (speed < 1e-6) continue;
      const m = -speed * weight(t, tx / speed, ty / speed, tz / speed);
      let fx = t.fx + (tx / speed) * m;
      let fy = t.fy + (ty / speed) * m;
      let fz = t.fz + (tz / speed) * m;
      const most = t.push * (t.b ? GRIP.die : GRIP.bowl);
      const f = Math.sqrt(fx * fx + fy * fy + fz * fz);
      if (f > most) {
        fx *= most / f;
        fy *= most / f;
        fz *= most / f;
      }
      shove(t, fx - t.fx, fy - t.fy, fz - t.fz);
      t.fx = fx;
      t.fy = fy;
      t.fz = fz;
    }
  }
}

function move(d: Body) {
  for (let i = 0; i < 3; i++) d.p[i] += d.v[i] * STEP;
  const [x, y, z, w] = d.q;
  const h = STEP / 2;
  const [a, b, c] = d.w;
  const q: Q = [x + h * (a * w + b * z - c * y), y + h * (b * w + c * x - a * z), z + h * (c * w + a * y - b * x), w - h * (a * x + b * y + c * z)];
  const len = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
  for (let i = 0; i < 4; i++) d.q[i] = q[i] / len;
}

/** Which way is up on a die lying in the bowl, as one of its own sides, and how flat it lies (1 is flat). */
function topOf(d: Body): { side: V; flat: number } {
  const up = turned([-d.q[0], -d.q[1], -d.q[2], d.q[3]], [0, 1, 0]);
  const i = Math.abs(up[0]) > Math.abs(up[1]) ? (Math.abs(up[0]) > Math.abs(up[2]) ? 0 : 2) : Math.abs(up[1]) > Math.abs(up[2]) ? 1 : 2;
  const side: V = [0, 0, 0];
  side[i] = up[i] < 0 ? -1 : 1;
  return { side, flat: Math.abs(up[i]) };
}

/** One go at the throw. `bad` is how poorly it went: 0 lies flat, in good time. */
function tryThrow(fling: DiceFling, seed: number) {
  const rand = mulberry32(seed);
  const between01 = (a: number, b: number) => a + (b - a) * rand();
  // which way the hand went (straight up the screen when it didn't say), and how hard
  let dx = fling.x / 100;
  let dz = fling.z / 100;
  const len = Math.sqrt(dx * dx + dz * dz);
  const hard = Math.min(1, len);
  if (len < 0.12) {
    dx = between01(-0.5, 0.5);
    dz = -1;
  }
  const n = Math.sqrt(dx * dx + dz * dz);
  dx /= n;
  dz /= n;
  const hand = rand() < 0.5 ? 1 : -1;
  const px = -dz * hand;
  const pz = dx * hand;
  const speed = 9.5 + 5 * hard;
  /* the button throws them along one side of the bowl, so they run round its wall before they drop to
     the middle; a hand lets go wherever it is, the two side by side as it held them, and they go on the
     way it was going */
  let cx = -dx * 1.25 + px * 1.15;
  let cz = -dz * 1.25 + pz * 1.15;
  let [ax, az] = [dx, dz];
  if (fling.from) {
    cx = (fling.from[0] / 100) * RIM;
    cz = (fling.from[1] / 100) * RIM;
    const r = Math.sqrt(cx * cx + cz * cz);
    const most = 1.45;
    if (r > most) {
      cx *= most / r;
      cz *= most / r;
    }
    [ax, az] = [1, 0];
  }
  const dice: Body[] = [0, 1].map((i) => {
    const apart = i ? 0.62 : -0.62;
    const q: Q = [between01(-1, 1), between01(-1, 1), between01(-1, 1), between01(-1, 1)];
    const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    const go = speed * between01(0.9, 1.12);
    const aside = fling.from ? between01(1.5, 5) : between01(-0.6, 0.9);
    return {
      p: [cx + ax * apart + between01(-0.08, 0.08), 2.35 + 0.35 * i + between01(-0.1, 0.1), cz + az * apart + between01(-0.08, 0.08)],
      q: [q[0] / l, q[1] / l, q[2] / l, q[3] / l],
      v: [dx * go + px * aside, between01(-4.5, -2.5), dz * go + pz * aside],
      // rolling the way they fly, and a twist of their own
      w: [dz * go * 1.3 + between01(-7, 7), between01(-9, 9), -dx * go * 1.3 + between01(-7, 7)],
    };
  });

  const frames: number[] = [];
  const hits: Hit[] = [];
  const lastHit = [-1, -1, -1];
  const bounce = new Float64Array(128);
  let calm = 0;
  let steps = 0;
  const keep = () => {
    for (const d of dice) frames.push(d.p[0], d.p[1], d.p[2], d.q[0], d.q[1], d.q[2], d.q[3]);
  };
  keep();
  for (; steps < MAX_STEPS; steps++) {
    for (const d of dice) d.v[1] -= GRAVITY * STEP;
    const touches: Touch[] = [];
    bowlTouches(dice[0], touches);
    bowlTouches(dice[1], touches);
    const onBowl = touches.length;
    diceTouches(dice[0], dice[1], touches);
    diceTouches(dice[1], dice[0], touches);
    // what will be heard: the hardest knock of each die, and of the two on each other
    const s: V = [0, 0, 0];
    const hardest = [0, 0, 0];
    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      slip(t, s);
      const into = -(s[0] * t.nx + s[1] * t.ny + s[2] * t.nz);
      const k = i >= onBowl ? 2 : t.a === dice[0] ? 0 : 1;
      if (into > hardest[k]) hardest[k] = into;
    }
    for (let k = 0; k < 3; k++) {
      if (hardest[k] < (k === 2 ? 1.6 : 2.6) || steps - lastHit[k] < 7) continue;
      lastHit[k] = steps;
      const x = k === 2 ? (dice[0].p[0] + dice[1].p[0]) / 2 : dice[k].p[0];
      hits.push({ at: steps * STEP * 1000, hard: Math.min(1, hardest[k] / 17), on: k === 2 ? "die" : "bowl", x: Math.max(-1, Math.min(1, x / RIM)) });
    }
    solve(touches, bounce);
    let busy = 0;
    for (const d of dice) {
      // the drag of the porcelain on a die lying or rolling in it
      const touching = touches.some((t) => t.a === d || t.b === d);
      const slow = touching ? 0.9955 : 0.9995;
      for (let i = 0; i < 3; i++) {
        d.v[i] *= slow;
        d.w[i] *= touching ? 0.991 : 0.9995;
      }
      busy = Math.max(busy, Math.sqrt(d.v[0] * d.v[0] + d.v[1] * d.v[1] + d.v[2] * d.v[2]), Math.sqrt(d.w[0] * d.w[0] + d.w[1] * d.w[1] + d.w[2] * d.w[2]) * 0.6);
      move(d);
    }
    if ((steps + 1) % PER_FRAME === 0) keep();
    calm = busy < 0.55 ? calm + 1 : 0;
    if (calm > 14) break;
  }
  const tops = dice.map(topOf);
  const flat = Math.min(tops[0].flat, tops[1].flat);
  const took = steps * STEP;
  const bad = (flat < 0.996 ? 10 + (1 - flat) * 40 : 0) + (steps >= MAX_STEPS ? 6 : 0) + Math.max(0, took - 1.32) * 4 + Math.max(0, 0.95 - took) * 4;
  return { frames, hits, tops, bad, took };
}

const DICE_SEEDS = 9;
const made = new Map<string, Throw>();

/** The whole throw: `dice` is what it will show, `fling` how it left the hand. The same numbers, the same throw. */
export function throwOf(dice: readonly [number, number], fling: DiceFling): Throw {
  const key = `${dice[0]}${dice[1]} ${fling.x} ${fling.z} ${fling.seed} ${fling.from ?? ""}`;
  const known = made.get(key);
  if (known) return known;
  let best: ReturnType<typeof tryThrow> | null = null;
  for (let i = 0; i < DICE_SEEDS; i++) {
    const go = tryThrow(fling, (fling.seed + Math.imul(i, 0x9e3779b1)) | 0);
    if (!best || go.bad < best.bad) best = go;
    if (best.bad < 0.05) break;
  }
  const { frames, hits, tops } = best!;
  const rand = mulberry32(fling.seed ^ 0x5bd1e995);
  // the pips go on now: each die is turned, before it ever leaves the hand, so that its number ends on top
  const turns = tops.map((top, i) => mul(between(FACE[dice[i]], top.side), quarter(FACE[dice[i]], Math.floor(rand() * 4))));
  const count = frames.length / STRIDE;
  const out = new Float32Array(frames);
  for (let f = 0; f < count; f++) {
    for (let i = 0; i < 2; i++) {
      const o = f * STRIDE + i * 7 + 3;
      const q = mul([frames[o], frames[o + 1], frames[o + 2], frames[o + 3]], turns[i]);
      for (let k = 0; k < 4; k++) out[o + k] = q[k];
    }
  }
  // every throw lies still by the same moment, a touch slower or faster
  const each = Math.min(20, Math.max(12.5, FLY_MS / Math.max(1, count - 1)));
  const stretch = each / (PER_FRAME * STEP * 1000);
  const t: Throw = { frames: out, count, each, hits: hits.map((h) => ({ ...h, at: LIFT_MS + h.at * stretch })) };
  if (made.size > 12) made.delete(made.keys().next().value!);
  made.set(key, t);
  return t;
}

/** Where die `i` is `ms` after the throw (before it flies: where it starts from), into `p` (x y z) and `q` (x y z w). */
export function poseAt(t: Throw, i: 0 | 1, ms: number, p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number; w: number }) {
  const at = Math.max(0, Math.min(t.count - 1, (ms - LIFT_MS) / t.each));
  const f = Math.min(t.count - 2, Math.floor(at));
  const k = t.count < 2 ? 0 : at - f;
  const a = Math.max(0, f) * STRIDE + i * 7;
  const b = Math.min(t.count - 1, f + 1) * STRIDE + i * 7;
  const F = t.frames;
  p.x = F[a] + (F[b] - F[a]) * k;
  p.y = F[a + 1] + (F[b + 1] - F[a + 1]) * k;
  p.z = F[a + 2] + (F[b + 2] - F[a + 2]) * k;
  // (the short way round, then back to a whole turn: two frames are never far apart)
  const same = F[a + 3] * F[b + 3] + F[a + 4] * F[b + 4] + F[a + 5] * F[b + 5] + F[a + 6] * F[b + 6] < 0 ? -1 : 1;
  const x = F[a + 3] + (F[b + 3] * same - F[a + 3]) * k;
  const y = F[a + 4] + (F[b + 4] * same - F[a + 4]) * k;
  const z = F[a + 5] + (F[b + 5] * same - F[a + 5]) * k;
  const w = F[a + 6] + (F[b + 6] * same - F[a + 6]) * k;
  const len = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
  q.x = x / len;
  q.y = y / len;
  q.z = z / len;
  q.w = w / len;
}

/** The number on top of die `i` once it lies still (for the tests: it must be the one that was asked for). */
export function shows(t: Throw, i: 0 | 1): { n: number; flat: number } {
  const o = (t.count - 1) * STRIDE + i * 7 + 3;
  const q: Q = [t.frames[o], t.frames[o + 1], t.frames[o + 2], t.frames[o + 3]];
  let n = 0;
  let flat = -1;
  for (const k of [1, 2, 3, 4, 5, 6]) {
    const up = turned(q, FACE[k])[1];
    if (up > flat) {
      flat = up;
      n = k;
    }
  }
  return { n, flat };
}

/** How the dice lie before anyone has thrown. */
export const OPENING: DiceFling = { x: 30, z: -60, seed: 23 };
