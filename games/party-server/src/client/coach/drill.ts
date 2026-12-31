// How a school's morning exercises are written: drill, not dance. Nothing bounces; a body goes from one
// position to the next in half a beat and stays there. A section is eight eights: a figure to the left and to
// the right, a second one to the left and to the right, and all four again. So each figure is one move of
// eight counts that starts to the left, and `…-r` is the same one started to the right (figure()).
//
// The school's own way of leading it: whoever stands on the platform faces everybody and does it the other
// way round. So does the coach (pose.ts: the players' mirror): the exercise starts with the left foot, and
// that's the screen's left. Sides here: L, -1, first.
//
// The three sets of 第三套全国中小学生广播体操 are written with it: exercise.ts (七彩阳光, the primary
// schools'), exercise-wd.ts (舞动青春) and exercise-ff.ts (放飞理想), the secondary schools'.
import { facing } from "./basics";
import { Feet, L, R, mirrored, standOn, type Fall, type Manner } from "./footwork";
import { AKIMBO, P, TAU, both, elbows, fingers, hand, palms, type MoveAnim } from "./kit";
import { BASE, flipped, keys, over, type Ease, type Part, type Pose, type V3 } from "./pose";

/** when, after its count begins, the body is where the count puts it; and how long it takes to get there (beats) */
export const THERE = 0.14;
export const TAKES = 0.6;

/** From count `from` on: this position, by way of `via` when the arms go round and not straight there. */
export type Beat = [from: number, to: Part, via?: Part, takes?: number];

// ---------- positions
export const STILL: Part = P(both(0.212, -0.525, 0.035), palms(-1, 0, 0.12), elbows(0.4, -0.2, -1));
export const ATTENTION: Pose = over(BASE, P(STILL, { cPitch: -0.03, hPitch: 0.02, fR: { x: 0.065, yaw: 0.16 }, fL: { x: -0.065, yaw: -0.16 } }));
/** straight out in front, level */
export const AHEAD: Part = P(both(0.165, -0.005, 0.54), palms(0, -1, 0), elbows(0.8, -0.6, 0));
/** straight out to the sides, level */
export const WIDE: Part = P(both(0.735, 0.0, 0.02), palms(0, -1, 0), elbows(0.1, -0.4, -1));
/** straight up; up and out; down and out */
export const TALL: Part = P(both(0.165, 0.55, 0.02), palms(-1, 0, 0), elbows(1, 0, -0.2));
export const VEE: Part = P(both(0.44, 0.475, 0.03), palms(-0.75, -0.1, 0.6), elbows(1, -0.4, -0.3));
export const LOW_VEE: Part = P(both(0.455, -0.45, 0.07), palms(-0.2, 0, 1), elbows(0.8, -0.2, -0.6));
export const LOW_AHEAD: Part = P(both(0.185, -0.40, 0.36), palms(0, -1, 0), elbows(0.6, -0.4, -0.7));
export const HIGH_AHEAD: Part = P(both(0.17, 0.32, 0.44), palms(0, -0.6, 1), elbows(1, -0.2, 0));
/** the forearms level in front of the chest, the elbows out at its height */
export const BAR: Part = P(both(0.055, -0.045, 0.25), palms(0, -1, 0.1), elbows(1, 0.05, 0.05));
/** elbows bent and pulled back at shoulder height, fists by the armpits */
export const BACK: Part = P(both(0.25, -0.04, 0.17), palms(0, -1, 0), elbows(1, 0.05, -0.75));
/** the forearms up side by side in front of the chest, fists at the chin */
export const UPRIGHT: Part = P(both(0.105, 0.0, 0.27), palms(-1, 0, 0.1), elbows(0.5, -1, 0.1));
export const HIPS = AKIMBO;
export const own = (side: 1 | -1, h: V3, pa: V3, el: V3, fi?: V3): Part => hand(side, h, pa, el, fi);
export const sideArm = (side: 1 | -1): Part => own(side, [0.735, 0.0, 0.02], [0, -1, 0], [0.1, -0.4, -1]);
export const upArm = (side: 1 | -1): Part => own(side, [0.165, 0.55, 0.02], [-1, 0, 0], [1, 0, -0.2]);
export const barArm = (side: 1 | -1): Part => own(side, [-0.02, -0.05, 0.26], [0, -1, 0.1], [1, 0.05, 0.05]);
export const hipArm = (side: 1 | -1): Part => own(side, AKIMBO.hR!, AKIMBO.pR!, AKIMBO.eR!, AKIMBO.qR);
export const stillArm = (side: 1 | -1): Part => own(side, [0.212, -0.525, 0.035], [-1, 0, 0.12], [0.4, -0.2, -1]);

/** the wrists crossed over the head; in front of the face; down in front of the hips */
export const CROSS_UP: Part = P({ hR: [-0.05, 0.545, 0.07], hL: [0.05, 0.535, 0.11], pR: [-0.2, 0, 1], pL: [0.2, 0, 1], eR: [1, 0, -0.1], eL: [-1, 0, -0.1] });
export const CROSS_FACE: Part = P({ hR: [-0.05, 0.12, 0.34], hL: [0.05, 0.11, 0.38], pR: [-0.2, 0, 1], pL: [0.2, 0, 1], eR: [1, -0.5, 0], eL: [-1, -0.5, 0] });
export const CROSS_LOW: Part = P({ hR: [-0.045, -0.37, 0.26], hL: [0.045, -0.375, 0.30], pR: [0, 0, -1], pL: [0, 0, -1], eR: [1, -0.3, -0.2], eL: [-1, -0.3, -0.2] });
/** the hands clasped: straight up; straight out in front */
export const CLASP_UP: Part = P({ hR: [0.028, 0.56, 0.05], hL: [-0.028, 0.56, 0.05] }, palms(-1, 0, 0), fingers(-0.12, 1, 0), elbows(1, 0, -0.2));
export const CLASP_FRONT: Part = P({ hR: [0.028, -0.01, 0.53], hL: [-0.028, -0.01, 0.53] }, palms(-1, 0, 0), fingers(-0.1, 0.12, 1), elbows(0.9, -0.5, 0));
/** the trunk turned against the hips, a (-1 to 1) of the way to the side */
export const twist = (a: number): Part => ({ yaw: 0.3 * a, cYaw: 0.62 * a, hYaw: 0.34 * a });

// ---------- how a figure is put together
/** The positions as key frames: there just after the count, held, and off again in time for the next. */
export function drill(list: Beat[]): (p: number) => Pose {
  const ks: [number, Part, Ease?][] = [];
  const takes = (b: Beat) => b[3] ?? (b[2] ? 0.82 : TAKES);
  list.forEach((b, i) => {
    const [from, to, via] = b;
    const at = from - 1 + THERE;
    if (via) ks.push([at - takes(b) * 0.48, via, "hit"], [at, to, "snap"]);
    else ks.push([at, to, "smooth"]);
    const next = list[i + 1] ?? list[0]!;
    const off = next[0] - 1 + THERE - takes(next) + (i + 1 < list.length ? 0 : 8);
    if (off > at + 0.04) ks.push([off, to]);
  });
  return keys(ATTENTION, 8, ks.map(([at, part, e]) => [wrap(at), part, e]));
}

export interface More {
  manner?: Manner;
  /** how far up on the balls of the feet (0 to 1) */
  heels?: (q: number) => number;
  /** which way the body faces (radians, - to the screen's left); the feet are written as they lie on the floor */
  face?: (q: number) => number;
  extra?: (q: number, o: Pose) => void;
}
export const wrap = (p: number) => ((p % 8) + 8) % 8;
/** 0 to 1 between a and b, softly */
export const from = (q: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (q - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** on from count a, off again at count b */
export const during = (q: number, a: number, b: number) => from(q, a - 1 + THERE - TAKES, a - 1 + THERE) * (1 - from(q, b - 1 + THERE - TAKES, b - 1 + THERE));

/** both feet together on the spot */
export const STAY_R = R(0, "lean", 0.068, 0, 0.16);
export const STAY_L = L(0, "lean", -0.068, 0, -0.16);
export const HOME_R = (at: number) => R(at, "step", 0.068, 0, 0.16);
export const HOME_L = (at: number) => L(at, "step", -0.068, 0, -0.16);
/** Marching on the spot from count `from`: which foot comes down on each count ("LRLR"), up just before it. */
export const march = (from: number, feet: string, high = 0.2): Fall[] =>
  [...feet].flatMap((f, i): Fall[] => {
    const at = from - 1 + i;
    return f === "R" ? [R((at + 7.6) % 8, "knee", 0.07, 0.09, 0.06, high), HOME_R(at + 0.05)] : [L((at + 7.6) % 8, "knee", -0.07, 0.09, -0.06, high), HOME_L(at + 0.05)];
  });
/** up on the toes and down again, on each of these counts */
export const bounces = (...counts: number[]) => (q: number) => counts.reduce((m, c) => Math.max(m, Math.exp(-(((q - (c - 1 + 0.04)) / 0.23) ** 2))), 0);
/** the open hands turned out and in, once a beat, while `on` */
export const shimmer = (q: number, o: Pose, on: number) => {
  const w = 0.75 * Math.sin(TAU * q) * on;
  o.pR = [o.pR[0] + w, o.pR[1], o.pR[2]];
  o.pL = [o.pL[0] + w, o.pL[1], o.pL[2]];
};

/** One landing of a jump. The feet are written as they lie on the floor. */
export interface Down {
  /** where each foot is as it lands, and which way its toes point */
  R: readonly [x: number, z?: number, yaw?: number];
  L: readonly [x: number, z?: number, yaw?: number];
  /** that foot stays in the air, its heel up behind */
  up?: 1 | -1;
  /** the hips this much lower (m): a landing on bent knees */
  low?: number;
  /** which way the body faces there (radians, - to the screen's left) */
  face?: number;
  /** still where the count before put it: no jump into this one */
  stays?: true;
}
const DOWN_AT = 0.06;

// ---------- a set of them

/** One set's figures by their ids, and the three ways to write one into it. */
export function exercises() {
  const E: Record<string, MoveAnim> = {};

  /** One figure, started to the left, and as `…-r` the same one started to the right. */
  function figure(id: string, one: MoveAnim, falls?: readonly Fall[], over?: number) {
    E[id] = one;
    E[`${id}-r`] = { ...one, pose: (p) => flipped(one.pose(p)), ...(falls && one.feet ? { feet: new Feet(8, mirrored(falls), over) } : {}), ...(falls && one.prints ? { prints: new Feet(8, mirrored(falls), over) } : {}) };
  }

  function gym(id: string, falls: readonly Fall[], arms: Beat[] | ((p: number) => Pose), more: More = {}, both = true) {
    const feet = new Feet(8, falls, more.manner?.over);
    const at = typeof arms === "function" ? arms : drill(arms);
    const one: MoveAnim = {
      len: 8,
      groove: 0,
      feet,
      pose: (p) => {
        const q = wrap(p);
        const o = at(p);
        more.extra?.(q, o);
        standOn(o, feet, p, { bounce: 0.004, hip: 0.2, turn: 0, sink: 0.004, ...more.manner });
        const up = more.heels?.(q) ?? 0;
        if (up > 0) {
          o.fR = { ...o.fR, pitch: o.fR.pitch - 0.6 * up };
          o.fL = { ...o.fL, pitch: o.fL.pitch - 0.6 * up };
          o.py += 0.055 * up;
        }
        if (more.face) facing(o, more.face(q));
        return o;
      },
    };
    if (both) figure(id, one, falls, more.manner?.over);
    else E[id] = one;
  }

  // ---------- jumps: off the floor between the counts, down on them

  /** Jumping: a landing on every count, `high` off the floor in between. */
  function jumping(id: string, land: Down[], arms: (p: number) => Pose, high = 0.085) {
    const foot = (side: 1 | -1, k: number): Pose["fR"] => {
      const d = land[(k + 8) % 8]!;
      const [x, z = 0, yaw = 0.15 * side] = side > 0 ? d.R : d.L;
      const up = d.up === side;
      return { x, z: up ? -0.24 : z, lift: up ? 0.36 : 0, yaw, pitch: up ? -1.15 : 0 };
    };
    const one: MoveAnim = {
      len: 8,
      groove: 0,
      pose: (p) => {
        const o = arms(p);
        const t = wrap(p - DOWN_AT);
        const k = Math.floor(t), u = t - k;
        // on the floor for the first bit of the beat (the knees give), then up and over to the next one
        const off = 0.30;
        const here = land[k]!, next = land[(k + 1) % 8]!;
        const v = next.stays ? 0 : Math.min(1, Math.max(0, (u - off) / (1 - off)));
        const air = 4 * v * (1 - v);
        // (the knees give as it lands, and once more to push off; not where it stays)
        const landed = u < 0.5 ? (here.stays ? 0 : Math.exp(-((u / 0.16) ** 2))) : next.stays ? 0 : Math.exp(-(((u - 1) / 0.16) ** 2));
        const give = landed + (next.stays ? 0 : 0.75 * Math.exp(-(((u - off) / 0.10) ** 2)));
        const s = v * v * (3 - 2 * v);
        for (const side of [1, -1] as const) {
          const a = foot(side, k), b = foot(side, k + 1);
          const f = { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, lift: a.lift + (b.lift - a.lift) * s + high * air, yaw: a.yaw + (b.yaw - a.yaw) * s, pitch: a.pitch + (b.pitch - a.pitch) * s - 0.62 * air };
          if (side > 0) o.fR = f;
          else o.fL = f;
        }
        // over the foot (or the feet) it's coming down on
        const between = (of: (d: Down) => number) => of(here) + (of(next) - of(here)) * s;
        o.px = between((d) => (d.up ? (d.up > 0 ? d.L[0] : d.R[0]) * 0.75 : (d.R[0] + d.L[0]) / 2));
        o.pz = between((d) => (d.up ? 0 : ((d.R[1] ?? 0) + (d.L[1] ?? 0)) / 2));
        const apart = between((d) => Math.max(0, Math.hypot(d.R[0] - d.L[0], (d.R[1] ?? 0) - (d.L[1] ?? 0)) - 0.3) * 0.16 + (d.low ?? 0));
        o.py = high * air * 0.95 - 0.05 * give - 0.012 - apart;
        o.cPitch += 0.05 * give;
        o.hPitch += 0.05 * give;
        const face = between((d) => d.face ?? 0);
        if (face) facing(o, face);
        return o;
      },
    };
    const falls = land.flatMap((d, k): Fall[] => (d.stays ? [] : d.up ? [d.up > 0 ? L(k, "step", d.L[0]) : R(k, "step", d.R[0])] : [R(k, "step", ...d.R), L(k, "step", ...d.L)]));
    one.prints = new Feet(8, falls);
    figure(id, one, falls);
  }

  return { E, figure, gym, jumping };
}
