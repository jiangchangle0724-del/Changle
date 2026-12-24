// How feet dance. A real step is written the way a step sheet says it: which foot comes down on which
// count, where, and whether it takes the weight. From that alone comes everything a body can't do
// without and a teacher never has to say: the foot with the weight on it stays put, the other one swings
// over and lands on the beat, the hips travel to whichever leg they're standing on and give at the knees,
// the trunk turns a little against the legs. A move's lesson reads its words and its footprints from the
// same list (shared words: cuesOf). Sides are the screen's: +1 is the screen's right, the players' own right.
import type { Foot, Pose } from "./pose";
import { ANKLE_Y, HIP_W, HIP_Y, SHIN, THIGH } from "./sizes";

/**
 * What a foot does as it comes down.
 * With the weight on it: step, stomp (harder), lean (it's down already: the weight goes over to it),
 * swivel (it turns and creeps along on its heel or its ball).
 * Without: touch (on the ball), heel (toes up), toe (the very tip), slide (dragged back, never lifted).
 * In the air at its count: kick (out in front), knee (lifted under a bent knee), flick (the heel up behind).
 */
export type Does = "step" | "stomp" | "lean" | "swivel" | "touch" | "heel" | "toe" | "slide" | "kick" | "knee" | "flick";
const BEARS: ReadonlySet<Does> = new Set(["step", "stomp", "lean", "swivel"]);
const FLIES: ReadonlySet<Does> = new Set(["kick", "knee", "flick"]);

export interface Fall {
  /** the beat it's there on, from 0 (count 1); .5 is the "and" */
  at: number;
  foot: 1 | -1;
  does: Does;
  /** where (m): across and forward, from the middle of the spot */
  x: number;
  z: number;
  /** which way the toes point (+: the screen's right) */
  yaw: number;
  /** in the air: how high */
  high: number;
}

const HIGH: Record<string, number> = { kick: 0.24, knee: 0.36, flick: 0.36 };
/** the screen-right foot (the player's right) on this beat */
export const R = (at: number, does: Does, x: number, z = 0, yaw = 0.14, high = HIGH[does] ?? 0): Fall => ({ at, foot: 1, does, x, z, yaw, high });
/** the screen-left one: x is as the screen has it, so left of the middle is minus */
export const L = (at: number, does: Does, x: number, z = 0, yaw = -0.14, high = HIGH[does] ?? 0): Fall => ({ at, foot: -1, does, x, z, yaw, high });
/** The same steps later, or on the other side. */
export const later = (list: readonly Fall[], by: number): Fall[] => list.map((f) => ({ ...f, at: f.at + by }));
export const mirrored = (list: readonly Fall[]): Fall[] => list.map((f) => ({ ...f, foot: -f.foot as 1 | -1, x: -f.x, yaw: -f.yaw }));

/** how a foot that's there holds itself: toes up (+) or down (-) */
const TILT: Record<Does, number> = { step: 0, stomp: 0, lean: 0, swivel: 0, touch: -0.42, heel: 0.55, toe: -0.98, slide: -0.36, kick: -0.42, knee: -0.55, flick: -1.05 };
/** how long before its count a foot sets off (beats) */
const SWING: Record<Does, number> = { step: 0.64, stomp: 0.58, lean: 0.4, swivel: 0.45, touch: 0.58, heel: 0.58, toe: 0.6, slide: 0.5, kick: 0.56, knee: 0.56, flick: 0.56 };

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A line through points that never overshoots them, going round: x at each t. */
class Line {
  private readonly m: number[];
  constructor(
    private readonly t: number[],
    private readonly y: number[],
    private readonly len: number,
  ) {
    const n = t.length;
    const h = t.map((a, i) => (i + 1 < n ? t[i + 1]! - a : t[0]! + len - a));
    const d = y.map((a, i) => (y[(i + 1) % n]! - a) / Math.max(1e-6, h[i]!));
    this.m = d.map((b, i) => {
      const a = d[(i + n - 1) % n]!;
      if (a * b <= 0) return 0;
      const h0 = h[(i + n - 1) % n]!, h1 = h[i]!;
      const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / a + w2 / b);
    });
  }
  at(p: number): number {
    const { t, y, len, m } = this;
    const n = t.length;
    if (n === 1) return y[0]!;
    let q = ((p % len) + len) % len;
    if (q < t[0]!) q += len;
    let i = n - 1;
    while (i > 0 && t[i]! > q) i--;
    const j = (i + 1) % n;
    const h = (j ? t[j]! : t[0]! + len) - t[i]!;
    if (h < 1e-6) return y[j]!;
    const u = clamp((q - t[i]!) / h);
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y[i]! + (u3 - 2 * u2 + u) * h * m[i]! + (-2 * u3 + 3 * u2) * y[j]! + (u3 - u2) * h * m[j]!;
  }
}

/** How a dance holds itself on those feet. */
export interface Manner {
  /** the bounce (m): how far the knees give on every beat */
  bounce?: number;
  /** up on the beat instead of down */
  up?: boolean;
  /** beats to a bounce (1), or two to a beat (0.5) */
  every?: number;
  /** always this much lower (m): bent knees */
  sink?: number;
  /** how much the hips go out over the standing leg (0 to 1.5) */
  hip?: number;
  /** how much the trunk turns against the legs (0 to 1.5) */
  turn?: number;
  /** how far over the standing foot the hips go (0 to 1) */
  over?: number;
}

export interface Stand {
  R: Foot;
  L: Foot;
  /** the weight: -1 all on the screen-left foot, 1 on the other, 0 both */
  w: number;
  px: number;
  pz: number;
}

/** Where the feet are before a move that starts from standing easy. */
const START = { 1: R(-9, "step", 0.11), "-1": L(-9, "step", -0.11) } as const;

/**
 * A move's feet: `len` beats of them, round and round. Or, one that `goes`: it starts from standing easy
 * and ends somewhere else (a slide to the left), where whatever comes next goes on from (flow.ts).
 */
export class Feet {
  readonly list: readonly Fall[];
  /** after each of them, who has the weight (1, -1, or 0: both) */
  readonly bears: readonly (1 | 0 | -1)[];
  private readonly by: { 1: Fall[]; "-1": Fall[] };
  private readonly px: Line;
  private readonly pz: Line;
  private readonly wt: { t: number; w: number }[];
  private readonly bows = new Map<string, { x: number; z: number }>();

  constructor(
    readonly len: number,
    list: readonly Fall[],
    over = 0.8,
    readonly goes = false,
  ) {
    const all = [...list].sort((a, b) => a.at - b.at || b.foot - a.foot);
    this.list = all;
    const by = { 1: all.filter((f) => f.foot === 1), "-1": all.filter((f) => f.foot === -1) };
    // (a foot that never moves stands where it stands)
    if (!by[1].length) by[1].push(R(0, "lean", 0.12));
    if (!by["-1"].length) by["-1"].push(L(0, "lean", -0.12));
    this.by = by;
    const n = all.length;
    const bears: (1 | 0 | -1)[] = [];
    // (twice round: what the first beat stands on is the last one's; one that goes starts on both)
    let w: 1 | 0 | -1 = 0;
    for (let k = goes ? n : 0; k < 2 * n; k++) {
      const f = all[k % n]!;
      const together = BEARS.has(f.does) && all.some((g) => g !== f && g.foot !== f.foot && BEARS.has(g.does) && Math.abs(g.at - f.at) < 0.02);
      if (together) w = 0;
      else if (BEARS.has(f.does)) w = f.foot;
      else if (w !== -f.foot) w = -f.foot as 1 | -1;
      if (k >= n) bears.push(w);
    }
    this.bears = bears;
    // where the hips want to be at each of them: over the standing foot, a little towards the other
    const t: number[] = [], xs: number[] = [], zs: number[] = [];
    this.wt = [];
    const put = (at: number, x: number, z: number) => {
      const last = t.length - 1;
      if (last >= 0 && at - t[last]! < 0.04) {
        xs[last] = x;
        zs[last] = z;
        return;
      }
      t.push(at);
      xs.push(x);
      zs.push(z);
    };
    // (one that goes: the hips are in the middle till its first foot sets off)
    const first = all[0]!;
    if (goes && first.at > 0.5) {
      put(0, 0, 0);
      put(first.at - 0.45, 0, 0);
    } else if (goes) put(-0.08, first.x * 0.3, first.z * 0.3);
    for (let k = 0; k < n; k++) {
      const f = all[k]!;
      const a = this.placeAt(1, f.at), b = this.placeAt(-1, f.at);
      const s = bears[k]!;
      let x: number, z: number;
      if (s === 0) {
        x = (a.x + b.x) / 2;
        z = (a.z + b.z) / 2;
      } else {
        const on = s > 0 ? a : b, off = s > 0 ? b : a;
        const away = Math.hypot(on.x - off.x, on.z - off.z);
        // (both feet down and far apart: between them; else nearly over the one)
        const reach = FLIES.has(off.does) ? 0.10 : BEARS.has(off.does) || off.does === "slide" ? (1 - over) * 0.5 + 0.10 * clamp((away - 0.45) / 0.3) : 0.16;
        x = on.x + (off.x - on.x) * reach;
        z = on.z + (off.z - on.z) * reach;
      }
      const gap = (all[(k + 1) % n]!.at + (k + 1 === n ? len : 0)) - f.at;
      put(f.at + 0.10, x, z);
      // (nothing for a while: it waits there, and sets off with the next foot)
      if (gap > 1.05) put(f.at + gap - 0.75, x, z);
      this.wt.push({ t: f.at, w: s });
    }
    // (and they stay where it ends)
    if (goes) put(len - 0.1, xs[xs.length - 1]!, zs[zs.length - 1]!);
    this.px = new Line(t, xs, len);
    this.pz = new Line(t, zs, len);
  }

  /** p in this move's own loop (one that goes: before it starts, it hasn't) */
  private in(p: number): number {
    return this.goes && p < 0 ? p : ((p % this.len) + this.len) % this.len;
  }

  /** Where a foot is (or is on its way from) at beat `at`, its own count included. */
  placeAt(foot: 1 | -1, at: number): Fall {
    const list = this.by[foot];
    const q = this.in(at + 1e-6);
    let f = this.goes ? START[foot] : list[list.length - 1]!;
    for (const g of list) if (g.at <= q + 1e-6) f = g;
    return f;
  }

  /**
   * A foot that has to pass the one that's standing goes round it, on its own side of it: how far its path
   * bows out (m) and which way. Crossing in front or behind, turning, walking past yourself.
   */
  private round(side: 1 | -1, a: Fall, b: Fall): { x: number; z: number } {
    const k = `${side}:${b.at}`;
    const known = this.bows.get(k);
    if (known) return known;
    const none = { x: 0, z: 0 };
    let bow = none;
    const dx = b.x - a.x, dz = b.z - a.z;
    const far = Math.hypot(dx, dz);
    if (far > 0.05) {
      const c = this.placeAt(-side as 1 | -1, b.at - SWING[b.does] * 0.45);
      const t = ((c.x - a.x) * dx + (c.z - a.z) * dz) / (far * far);
      if (t > -0.05 && t < 1.05 && !FLIES.has(c.does)) {
        // its own side, as the body is turned halfway there
        const yaw = (a.yaw + b.yaw) / 2;
        const own = { x: side * Math.cos(yaw), z: -side * Math.sin(yaw) };
        let nx = -dz / far, nz = dx / far;
        // how far from the standing foot the straight way would go; well past it already: on that side
        let clear = (a.x - c.x) * nx + (a.z - c.z) * nz;
        if (Math.abs(clear) > 0.08 ? clear < 0 : nx * own.x + nz * own.z < 0) [nx, nz, clear] = [-nx, -nz, -clear];
        const need = 0.175 - clear;
        if (need > 0) {
          const by = Math.min(0.24, need) * Math.min(1, Math.sin(Math.PI * clamp(t, 0.12, 0.88)) + 0.35);
          bow = { x: nx * by, z: nz * by };
        }
      }
    }
    this.bows.set(k, bow);
    return bow;
  }

  /** The next time a foot comes down after beat `at`: what, and in how many beats. */
  nextOf(foot: 1 | -1, at: number): { fall: Fall; in: number } {
    const list = this.by[foot];
    const q = this.in(at);
    for (const g of list) if (g.at > q + 1e-6) return { fall: g, in: g.at - q };
    if (this.goes) return { fall: { ...list[list.length - 1]!, does: "lean" }, in: 99 };
    return { fall: list[0]!, in: list[0]!.at + this.len - q };
  }

  /** The feet, the weight and the hips at p. */
  at(p: number): Stand {
    const q = this.in(p);
    if (this.goes && q < this.wt[0]!.t) {
      // not begun yet: on both feet, leaning over onto the one that stays as the other sets off
      const next = this.wt[0]!;
      const soon = clamp(1 - (next.t - q) / 0.62);
      return { R: this.foot(1, q), L: this.foot(-1, q), w: next.w * 0.5 * smooth(clamp(1 - (next.t - q) / 0.34)), px: q < 0 ? this.px.at(0) * smooth(soon) : this.px.at(q), pz: q < 0 ? this.pz.at(0) * smooth(soon) : this.pz.at(q) };
    }
    let w = this.wt[this.wt.length - 1]!.w;
    let k = this.wt.length - 1;
    for (let i = 0; i < this.wt.length; i++) if (this.wt[i]!.t <= q + 1e-6) [w, k] = [this.wt[i]!.w, i];
    const next = this.wt[(k + 1) % this.wt.length]!;
    const until = next.t - q + (k + 1 === this.wt.length ? this.len : 0);
    const since = q - this.wt[k]!.t + (this.wt[k]!.t > q ? this.len : 0);
    const was = this.wt[(k + this.wt.length - 1) % this.wt.length]!.w;
    // it's halfway over as the foot lands, all there a moment after
    let weight = since < 0.16 ? was + (w - was) * (0.5 + 0.5 * smooth(clamp(since / 0.16))) : w;
    if (until < 0.34) weight = weight + (next.w - weight) * 0.5 * smooth(1 - until / 0.34);
    return { R: this.foot(1, q), L: this.foot(-1, q), w: weight, px: this.px.at(q), pz: this.pz.at(q) };
  }

  /** Where a foot is between two of its counts: from a to b, how long since, how long until, how far it has swung (u). */
  private leg(side: 1 | -1, q: number) {
    const a = this.placeAt(side, q);
    const { fall: b, in: until } = this.nextOf(side, q);
    let gap = b.at - a.at;
    if (gap <= 0) gap += this.len;
    const since = gap - until;
    const flying = FLIES.has(a.does), kicks = FLIES.has(b.does);
    // it sets off just in time; one that's up in the air comes down straight away
    let sets = Math.max(0, gap - SWING[b.does]);
    let lands = gap;
    if (flying) {
      sets = Math.min(0.10, gap * 0.2);
      lands = Math.min(gap, 1);
    }
    return { a, b, until, since, sets, flying, kicks, u: clamp((since - sets) / Math.max(1e-6, lands - sets)) };
  }

  /**
   * How far a foot is on its way to its next place (0 to 1), or null while it stands (or is there
   * already). A foot that's only leant on again could be put down anew: `lean` says so.
   */
  swing(side: 1 | -1, p: number): { u: number | null; lean: number | null } {
    const q = this.in(p);
    const { a, b, until, flying, u } = this.leg(side, q);
    if (b.does === "lean" && !flying) return { u: null, lean: a !== b || this.by[side].length > 1 ? until : null };
    if (a === b && this.by[side].length === 1) return { u: null, lean: null };
    return { u: u > 0 && u < 1 ? u : null, lean: null };
  }

  /** how much of the weight each foot has at p: 0 to 1, the screen-right one's */
  share(p: number): number {
    return (1 + this.at(p).w) / 2;
  }

  private foot(side: 1 | -1, q: number): Foot {
    const { a, b, until, since, sets, flying, kicks, u } = this.leg(side, q);
    if (b.does === "lean" && !flying) {
      // it stays where it is; with no weight on it, a foot that's behind comes up on its ball
      const free = 1 - this.w0(side, q);
      const other = this.placeAt(-side as 1 | -1, q);
      const late = clamp(since / 0.35) * clamp((until - 0.12) / 0.4);
      return { x: a.x, z: a.z, lift: 0, yaw: a.yaw, pitch: TILT[a.does] - 0.34 * free * late * clamp((other.z - a.z + 0.05) / 0.2) };
    }
    if (a === b && this.by[side].length === 1) return { x: a.x, z: a.z, lift: 0, yaw: a.yaw, pitch: 0 };
    const s = smooth(u ** 0.94);
    const dx = b.x - a.x, dz = b.z - a.z;
    const far = Math.hypot(dx, dz);
    let lift = a.high + (b.high - a.high) * (kicks ? 1 - (1 - u) ** 1.8 : flying ? u ** 1.4 : s);
    let pitch = TILT[a.does] + (TILT[b.does] - TILT[a.does]) * s;
    const low = b.does === "slide" || b.does === "swivel";
    if (!low && !kicks && !flying) lift += Math.min(0.12, 0.035 + 0.15 * far + (b.does === "stomp" ? 0.05 : 0)) * 2.6 * u ** 0.8 * (1 - u) ** 0.95 * (u < 1 ? 1 : 0);
    if (u > 0 && u < 1) {
      // the heel comes up first; then the foot gets ready for how it lands: heel first going forward, on the ball going back or to the side
      if (b.does === "swivel") pitch += (b.yaw * side > a.yaw * side ? -0.22 : 0.16) * Math.sin(Math.PI * u);
      else if (b.does !== "slide") pitch -= 0.55 * Math.sin(Math.PI * clamp(u / 0.55)) * (flying ? 0.3 : 1);
      if (BEARS.has(b.does) && !low) pitch += (dz > 0.12 ? 0.34 : -0.20) * Math.sin(Math.PI * clamp((u - 0.45) / 0.62)) * clamp(far / 0.2);
    } else if (u <= 0 && !flying && BEARS.has(a.does) && sets - since < 0.3 && this.w0(side, q) < 0.2) {
      // (no weight on it, about to go: up on its ball already)
      pitch -= 0.30 * smooth(1 - (sets - since) / 0.3);
    }
    const bow = this.round(side, a, b);
    const out = low ? 0 : Math.sin(Math.PI * s);
    return { x: a.x + dx * s + bow.x * out, z: a.z + dz * s + bow.z * out, lift: Math.max(0, lift), yaw: a.yaw + (b.yaw - a.yaw) * s, pitch };
  }

  /** how much of the weight this foot has at q (0 to 1), roughly */
  private w0(side: 1 | -1, q: number): number {
    let w = this.goes ? 0 : this.wt[this.wt.length - 1]!.w;
    for (const k of this.wt) if (k.t <= q + 1e-6) w = k.w;
    return w === 0 ? 0.5 : w === side ? 1 : 0;
  }
}

const LEG = THIGH + SHIN - 0.006;
/** the lower of two, softly */
const soft = (a: number, b: number, k = 55) => -Math.log(Math.exp(-k * a) + Math.exp(-k * b)) / k;

/** Put a pose on its feet: where they are, the hips over them, the bounce, the trunk against the legs. */
export function standOn(o: Pose, F: Feet, p: number, m: Manner = {}): Pose {
  const s = F.at(p);
  o.fR = s.R;
  o.fL = s.L;
  const every = m.every ?? 1;
  const beat = 0.5 + 0.5 * Math.cos((2 * Math.PI * p) / every);
  const down = (m.up ? 1 - beat : beat) ** 1.35;
  const b = m.bounce ?? 0.03;
  const hip = m.hip ?? 0.6;
  const turn = m.turn ?? 0.6;
  o.px += s.px + 0.014 * hip * s.w;
  o.pz += s.pz;
  // over a bent leg the hip goes out and up; the chest leans back over it, so the shoulders stay level
  const tilt = 0.075 * hip * s.w;
  o.roll += tilt;
  o.cRoll -= tilt * 0.9;
  // the hip goes with its own foot; the shoulders the other way
  const twist = clamp((s.L.z - s.R.z) * 1.1, -0.4, 0.4) * turn;
  o.yaw += twist * 0.7;
  o.cYaw -= twist * 1.25;
  o.hYaw += twist * 0.4;
  // as low as the bounce wants, and never so high that a leg can't reach its foot
  let y = o.py - (m.sink ?? 0.012) - b * down;
  for (const [f, side] of [[s.R, 1], [s.L, -1]] as const) {
    const dx = f.x - (o.px + side * HIP_W), dz = f.z - o.pz;
    const d2 = dx * dx + dz * dz;
    const top = ANKLE_Y + f.lift + Math.max(0, -Math.sin(f.pitch) * 0.09) + Math.sqrt(Math.max(0.04, LEG * LEG - d2)) - (HIP_Y - 0.04);
    y = soft(y, top);
  }
  o.py = y;
  o.cPitch += 0.9 * b * down;
  o.hPitch += 1.6 * b * down;
  return o;
}
