// 第三套全国中小学生广播体操《七彩阳光》, every section of it, as its film dances it (looked at count by
// count, 2026-12-30: the counts, which foot, how high, which way the head goes). A section is eight eights:
// one figure to the left and to the right, a second one to the left and to the right, then all four again.
// So here each figure is one move of eight counts that starts to the left, and `…-r` is the same one started
// to the right (other()).
//
// The school's own way of leading it: whoever stands on the platform faces everybody and does it the other
// way round. So does the coach (pose.ts: the players' mirror): the exercise starts with the left foot, and
// that's the screen's left. Sides here: L, -1, first.
//
// Drill, not dance: nothing bounces, a body goes from one position to the next in half a beat and stays there.
import { facing, swap } from "./basics";
import { Feet, L, R, mirrored, standOn, type Fall, type Manner } from "./footwork";
import { AKIMBO, P, TAU, both, clapAt, elbows, fingers, hand, palms, type MoveAnim } from "./kit";
import { BASE, flipped, keys, over, type Ease, type Part, type Pose, type V3 } from "./pose";

const E: Record<string, MoveAnim> = {};

/** when, after its count begins, the body is where the count puts it; and how long it takes to get there (beats) */
const THERE = 0.14;
const TAKES = 0.6;

/** From count `from` on: this position, by way of `via` when the arms go round and not straight there. */
type Beat = [from: number, to: Part, via?: Part, takes?: number];

// ---------- positions
const STILL: Part = P(both(0.212, -0.525, 0.035), palms(-1, 0, 0.12), elbows(0.4, -0.2, -1));
const ATTENTION: Pose = over(BASE, P(STILL, { cPitch: -0.03, hPitch: 0.02, fR: { x: 0.065, yaw: 0.16 }, fL: { x: -0.065, yaw: -0.16 } }));
/** straight out in front, level */
const AHEAD: Part = P(both(0.165, -0.005, 0.54), palms(0, -1, 0), elbows(0.8, -0.6, 0));
/** straight out to the sides, level */
const WIDE: Part = P(both(0.735, 0.0, 0.02), palms(0, -1, 0), elbows(0.1, -0.4, -1));
/** straight up; up and out; down and out */
const TALL: Part = P(both(0.165, 0.55, 0.02), palms(-1, 0, 0), elbows(1, 0, -0.2));
const VEE: Part = P(both(0.44, 0.475, 0.03), palms(-0.75, -0.1, 0.6), elbows(1, -0.4, -0.3));
const LOW_VEE: Part = P(both(0.455, -0.45, 0.07), palms(-0.2, 0, 1), elbows(0.8, -0.2, -0.6));
const LOW_AHEAD: Part = P(both(0.185, -0.40, 0.36), palms(0, -1, 0), elbows(0.6, -0.4, -0.7));
const HIGH_AHEAD: Part = P(both(0.17, 0.32, 0.44), palms(0, -0.6, 1), elbows(1, -0.2, 0));
/** the forearms level in front of the chest, the elbows out at its height */
const BAR: Part = P(both(0.055, -0.045, 0.25), palms(0, -1, 0.1), elbows(1, 0.05, 0.05));
/** elbows bent and pulled back at shoulder height, fists by the armpits */
const BACK: Part = P(both(0.25, -0.04, 0.17), palms(0, -1, 0), elbows(1, 0.05, -0.75));
/** the forearms up side by side in front of the chest, fists at the chin */
const UPRIGHT: Part = P(both(0.105, 0.0, 0.27), palms(-1, 0, 0.1), elbows(0.5, -1, 0.1));
const HIPS = AKIMBO;
const own = (side: 1 | -1, h: V3, pa: V3, el: V3, fi?: V3): Part => hand(side, h, pa, el, fi);
const sideArm = (side: 1 | -1): Part => own(side, [0.735, 0.0, 0.02], [0, -1, 0], [0.1, -0.4, -1]);
const upArm = (side: 1 | -1): Part => own(side, [0.165, 0.55, 0.02], [-1, 0, 0], [1, 0, -0.2]);
const barArm = (side: 1 | -1): Part => own(side, [-0.02, -0.05, 0.26], [0, -1, 0.1], [1, 0.05, 0.05]);
const hipArm = (side: 1 | -1): Part => own(side, AKIMBO.hR!, AKIMBO.pR!, AKIMBO.eR!, AKIMBO.qR);
const stillArm = (side: 1 | -1): Part => own(side, [0.212, -0.525, 0.035], [-1, 0, 0.12], [0.4, -0.2, -1]);

/** the wrists crossed over the head; in front of the face; down in front of the hips */
const CROSS_UP: Part = P({ hR: [-0.05, 0.545, 0.07], hL: [0.05, 0.535, 0.11], pR: [-0.2, 0, 1], pL: [0.2, 0, 1], eR: [1, 0, -0.1], eL: [-1, 0, -0.1] });
const CROSS_FACE: Part = P({ hR: [-0.05, 0.12, 0.34], hL: [0.05, 0.11, 0.38], pR: [-0.2, 0, 1], pL: [0.2, 0, 1], eR: [1, -0.5, 0], eL: [-1, -0.5, 0] });
const CROSS_LOW: Part = P({ hR: [-0.045, -0.37, 0.26], hL: [0.045, -0.375, 0.30], pR: [0, 0, -1], pL: [0, 0, -1], eR: [1, -0.3, -0.2], eL: [-1, -0.3, -0.2] });

// ---------- how a figure is put together
/** The positions as key frames: there just after the count, held, and off again in time for the next. */
function drill(list: Beat[]): (p: number) => Pose {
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

interface More {
  manner?: Manner;
  /** how far up on the balls of the feet (0 to 1) */
  heels?: (q: number) => number;
  /** which way the body faces (radians, - to the screen's left); the feet are written as they lie on the floor */
  face?: (q: number) => number;
  extra?: (q: number, o: Pose) => void;
}
const wrap = (p: number) => ((p % 8) + 8) % 8;
/** 0 to 1 between a and b, softly */
const from = (q: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (q - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** on from count a, off again at count b */
const during = (q: number, a: number, b: number) => from(q, a - 1 + THERE - TAKES, a - 1 + THERE) * (1 - from(q, b - 1 + THERE - TAKES, b - 1 + THERE));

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

/** both feet together on the spot */
const STAY_R = R(0, "lean", 0.068, 0, 0.16);
const STAY_L = L(0, "lean", -0.068, 0, -0.16);
const HOME_R = (at: number) => R(at, "step", 0.068, 0, 0.16);
const HOME_L = (at: number) => L(at, "step", -0.068, 0, -0.16);
/** up on the toes and down again, on each of these counts */
const bounces = (...counts: number[]) => (q: number) => counts.reduce((m, c) => Math.max(m, Math.exp(-(((q - (c - 1 + 0.04)) / 0.23) ** 2))), 0);
/** the open hands turned out and in, once a beat, while `on` */
const shimmer = (q: number, o: Pose, on: number) => {
  const w = 0.75 * Math.sin(TAU * q) * on;
  o.pR = [o.pR[0] + w, o.pR[1], o.pR[2]];
  o.pL = [o.pL[0] + w, o.pL[1], o.pL[2]];
};

// ---------- 预备节: four eights, each its own

// the arms from the sides up into a V, all the way in four; then up on the toes four times, the hands turning
gym("gb-ready-1", [STAY_R, STAY_L], keys(ATTENTION, 8, [[0, STILL], [1.1, LOW_VEE], [2.1, P(WIDE, palms(0, -0.2, 1))], [3.2, P(VEE, { hPitch: -0.14 })], [7.2, VEE], [7.99, P(both(0.36, 0.5, 0.05), palms(-0.75, 0, 0.6), elbows(1, -0.4, -0.3))]]), { heels: bounces(5, 6, 7, 8), extra: (q, o) => shimmer(q, o, during(q, 5, 9.4)) }, false);
// crossed over the head, down past the face and out low; the same four
gym("gb-ready-2", [STAY_R, STAY_L], keys(ATTENTION, 8, [[0, VEE], [0.8, CROSS_UP], [1.7, CROSS_FACE], [2.5, CROSS_LOW], [3.3, LOW_VEE], [7.4, LOW_VEE], [7.99, P(both(0.36, -0.49, 0.06), palms(-0.4, 0, 1), elbows(0.7, -0.2, -0.7))]]), { heels: bounces(5, 6, 7, 8), extra: (q, o) => shimmer(q, o, during(q, 5, 9)) }, false);
// a step to the side, that arm out, the other in front of the chest, looking along it; the other side
const OUT_TO = (side: 1 | -1): Part => P(sideArm(side), barArm(-side as 1 | -1), { hYaw: 0.85 * side });
gym("gb-ready-3", [L(0.1, "step", -0.42, 0, -0.3), HOME_L(2.1), R(4.1, "step", 0.42, 0, 0.3), HOME_R(6.1)], [[1, OUT_TO(-1)], [3, STILL], [5, OUT_TO(1)], [7, STILL]], { manner: { over: 0.2 } }, false);
// up on the toes with the arms in front, down; three times more with the hands on the hips
gym("gb-ready-4", [STAY_R, STAY_L], [[1, AHEAD, LOW_AHEAD], [3, STILL, LOW_AHEAD], [5, HIPS], [8, STILL]], { heels: bounces(1, 3, 5, 6, 7) }, false);

// ---------- 伸展运动

gym("gb-stretch-1", [STAY_R, L(0.1, "touch", -0.075, 0.25, -0.1), HOME_L(2.1)], [
  [1, AHEAD, LOW_AHEAD],
  [3, STILL, LOW_AHEAD],
  [5, P(sideArm(-1), upArm(1), { py: -0.1, hYaw: -0.85, hPitch: -0.05 }), P(both(0.6, -0.26, 0.05), palms(0, -0.6, 0.6), elbows(0.4, -0.4, -1), { py: -0.03 })],
  [7, STILL, P(both(0.6, -0.26, 0.05), palms(0, -0.6, 0.6), elbows(0.4, -0.4, -1))],
]);
gym("gb-stretch-2", [STAY_R, L(4.1, "step", -0.36, 0, -0.3), HOME_L(6.1)], [
  [1, P(TALL, { hPitch: -0.24 }), WIDE, 0.95],
  [3, P(CROSS_LOW, { py: -0.14, pitch: 0.12, cPitch: 0.24, hPitch: 0.34 }), P(WIDE, { py: -0.02 }), 1.15],
  [5, P(VEE, { hPitch: -0.26 }), WIDE, 1.0],
  [7, STILL, WIDE, 0.9],
], { heels: (q) => during(q, 1, 2.7), manner: { over: 0.1 } });

// ---------- 扩胸运动

gym("gb-chest-1", [STAY_R, L(4.1, "step", -0.085, 0.27, -0.06), HOME_L(6.1)], [
  [1, P(UPRIGHT, { py: -0.08, hPitch: 0.04 })],
  [2, AHEAD],
  [3, P(BACK, { cPitch: -0.06 })],
  [4, AHEAD],
  [5, P(both(0.70, 0.03, -0.17), palms(0, 1, 0.35), elbows(0.1, -1, -0.5), { cPitch: -0.12, hPitch: -0.08 })],
  [7, STILL, P(both(0.6, -0.26, -0.02), palms(-0.4, 0, 1), elbows(0.4, -0.4, -1))],
], { manner: { over: 0.35 } });
// turned to the side; the last two in a lunge
gym("gb-chest-2", [L(0.1, "step", -0.42, 0.02, -1.5), R(0.25, "swivel", 0.068, 0, -0.95), L(4.1, "lean", -0.42, 0.02, -1.5), HOME_L(6.1), R(6.2, "swivel", 0.068, 0, 0.16)], [
  [1, P(both(0.105, 0.07, 0.40), palms(-1, 0, 0.1), elbows(0.5, -1, 0))],
  [3, P(BACK, { cPitch: -0.06 })],
  [4, AHEAD],
  [5, P(both(0.66, 0.03, -0.24), palms(0, 1, 0.35), elbows(0.1, -1, -0.5), { cPitch: -0.14, hPitch: -0.08, py: -0.13 })],
  [7, STILL, P(both(0.6, -0.26, -0.02), palms(-0.4, 0, 1), elbows(0.4, -0.4, -1))],
], { face: (q) => -1.3 * during(q, 1, 7), manner: { over: 0.45 } });

// ---------- 踢腿运动

const BEHIND: Part = P(both(0.31, -0.45, -0.15), palms(-0.8, 0, 0.3), elbows(0.4, 0, -1));
gym("gb-kick-1", [R(0, "lean", 0.068, 0, 0.12), L(0.1, "step", -0.07, 0.2, -0.1), R(1.2, "kick", 0.09, 0.82, 0.06, 0.74), R(2.1, "step", 0.068, -0.02, 0.12), HOME_L(3.1), R(4.1, "touch", 0.52, 0.02, 0.45), HOME_R(5.1), L(6.1, "touch", -0.52, 0.02, -0.45), HOME_L(7.1)], [
  [1, AHEAD, LOW_AHEAD, 0.7],
  [2, P(BEHIND, { cPitch: 0.05 })],
  [3, AHEAD],
  [4, STILL],
  [5, P(BAR, { py: -0.09 })],
  [6, STILL],
  [7, P(BAR, { py: -0.09 })],
  [8, STILL],
]);
gym("gb-kick-2", [L(0, "knee", -0.07, 0.10, -0.06, 0.25), HOME_L(0.6), R(1, "knee", 0.07, 0.10, 0.06, 0.25), HOME_R(1.6), L(2.1, "kick", -0.66, 0.06, -0.4, 0.46), HOME_L(3.1), R(4.1, "knee", 0.075, 0.17, 0.06, 0.42), HOME_R(5.1), L(6.1, "knee", -0.075, 0.17, -0.06, 0.42), HOME_L(7.1)], [
  [1, HIPS],
  [4, STILL],
  [5, P(WIDE, { hYaw: 0.8 })],
  [6, STILL],
  [7, P(WIDE, { hYaw: -0.8 })],
  [8, STILL],
]);

// ---------- 体侧运动

const TIPS: Part = P(both(0.205, 0.055, 0.075), palms(0, -1, 0), fingers(-0.55, -0.75, -0.3), elbows(1, 0.1, 0.15));
const CHIN = clapAt(0, 0.055, 0.30, 0.9);
const CHIN_OPEN: Part = P(both(0.21, 0.13, 0.25), palms(-1, 0, 0.1), fingers(0, 1, 0.2), elbows(0.8, -0.8, 0));
gym("gb-side-1", [STAY_R, L(4.1, "heel", -0.5, 0.03, -0.35), HOME_L(6.1)], keys(ATTENTION, 8, [
  [THERE, TIPS],
  [1.55, TIPS],
  [1.95, CHIN_OPEN],
  [2 + THERE, CHIN, "hit"],
  [2.6, CHIN_OPEN],
  [2.95, CHIN_OPEN],
  [3 + THERE, CHIN, "hit"],
  [3.5, CHIN],
  [4 + THERE, P(HIPS, { py: -0.1, roll: 0.1, cRoll: 0.26, hRoll: 0.24, hYaw: -0.12 })],
  [5.5, P(HIPS, { py: -0.1, roll: 0.1, cRoll: 0.26, hRoll: 0.24, hYaw: -0.12 })],
  [6 + THERE, STILL],
  [7.55, STILL],
]), { heels: bounces(1, 2, 3, 4) });
gym("gb-side-2", [STAY_R, L(0.1, "step", -0.32, 0, -0.28), HOME_L(6.1)], keys(ATTENTION, 8, [
  [THERE - 0.3, LOW_AHEAD, "hit"],
  [THERE, AHEAD, "snap"],
  [1.5, AHEAD],
  [2 + THERE, P(upArm(-1), stillArm(1), { hPitch: -0.12 })],
  [2.7, P(upArm(-1), stillArm(1), { hPitch: -0.12 })],
  [3.35, P(sideArm(-1), own(1, [0.5, -0.36, 0.06], [-0.4, 0, 1], [0.5, -0.2, -1]))],
  [3.75, P(own(-1, [0.42, -0.30, 0.06], [-0.8, 0, 0.4], [1, 0, -0.5]), sideArm(1), { cRoll: 0.06 })],
  [4.4, P(hipArm(-1), own(1, [0.05, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), { roll: 0.13, cRoll: 0.36, hRoll: 0.2, hYaw: -0.1, px: 0.03 })],
  [5.35, P(hipArm(-1), own(1, [0.02, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), { roll: 0.15, cRoll: 0.42, hRoll: 0.22, hYaw: -0.1, px: 0.03 })],
  [5.8, P(sideArm(1), own(-1, [0.32, -0.45, 0.05], [-0.9, 0, 0.3], [0.6, 0, -1]), { cRoll: 0.08 })],
  [6 + THERE + 0.1, STILL],
  [7.5, STILL],
]), { manner: { over: 0.1 } });

// ---------- 体转运动

const twist = (a: number): Part => ({ yaw: 0.3 * a, cYaw: 0.62 * a, hYaw: 0.34 * a });
const BEHIND_HEAD = own(1, [0.13, 0.15, -0.06], [-0.3, 0.1, 1], [1, 0.35, 0.3]);
gym("gb-twist-1", [STAY_R, L(0.1, "step", -0.32, 0, -0.28), HOME_L(6.1)], keys(ATTENTION, 8, [
  [THERE - 0.35, WIDE, "hit"],
  [THERE, P(VEE, { hPitch: -0.2 }), "snap"],
  [0.55, P(CROSS_UP, { hPitch: -0.22 })],
  [1.05, P(VEE, { hPitch: -0.22 })],
  [1.5, P(CROSS_UP, { hPitch: -0.16 })],
  [2 + THERE, P(hipArm(-1), BEHIND_HEAD, twist(-1))],
  [3.5, P(hipArm(-1), BEHIND_HEAD, twist(-1))],
  [4 + THERE, P(hipArm(1), own(-1, [0.13, 0.0, 0.545], [0, -1, 0], [0.8, -0.6, 0]), twist(1))],
  [5.2, P(hipArm(1), own(-1, [0.13, 0.0, 0.545], [0, -1, 0], [0.8, -0.6, 0]), twist(1))],
  [5.75, P(own(1, [0.27, -0.45, 0.04], [-0.9, 0, 0.3], [0.6, 0, -1]), own(-1, [0.16, -0.36, 0.38], [0, -1, 0], [0.6, -0.4, -0.7]), twist(0.45))],
  [6 + THERE, STILL],
  [7.45, STILL],
]), { manner: { over: 0.1 } });
gym("gb-twist-2", [STAY_R, L(0.1, "step", -0.34, 0, -0.3), HOME_L(6.1)], [
  [1, P(AHEAD, { py: -0.14 }), LOW_AHEAD],
  [3, P(sideArm(-1), barArm(1), twist(-0.95), { hYaw: -0.62 })],
  [5, P(hipArm(1), own(-1, [0.0, -0.05, 0.26], [0, -1, 0.1], [1, 0.05, 0.05]), twist(1), { hYaw: 0.5 })],
  [7, STILL],
], { manner: { over: 0.1 } });

// ---------- 腹背运动

const STACKED: Part = P({ hR: [-0.15, -0.045, 0.235], hL: [0.15, 0.0, 0.285], pR: [0, -1, 0], pL: [0, -1, 0], eR: [1, 0.05, 0.1], eL: [-1, 0.05, 0.1] });
const FLAT_BACK: Part = P(both(0.61, 0.03, -0.33), palms(-0.5, -0.4, -0.9), elbows(0.2, 1, 0.3), { pitch: 0.92, cPitch: 0.1, hPitch: -0.70, pz: -0.10, py: -0.02 });
const DEEP: Part = P({ hR: [-0.07, 0.0, 0.50], hL: [0.07, -0.02, 0.53], pR: [0.1, -1, 0], pL: [-0.1, -1, 0], eR: [1, 0.3, 0], eL: [-1, 0.3, 0] }, { pitch: 1.12, cPitch: 0.42, hPitch: 0.24, pz: -0.14, py: -0.03 });
gym("gb-bend-1", [STAY_R, L(2.1, "step", -0.36, 0, -0.25), HOME_L(6.1)], [
  [1, P(STACKED, { py: -0.09 })],
  [3, FLAT_BACK, undefined, 0.8],
  [5, DEEP, undefined, 0.8],
  [7, STILL, P(LOW_AHEAD, { pitch: 0.35, cPitch: 0.2, pz: -0.06, hPitch: 0.1 }), 1.1],
], { manner: { over: 0.1 } });
const TO_FLOOR: Part = P({ hR: [0.12, 0.02, 0.55], hL: [-0.12, 0.02, 0.55], pR: [-0.3, -1, 0.2], pL: [0.3, -1, 0.2], eR: [1, 0.2, 0], eL: [-1, 0.2, 0] }, { pitch: 1.22, cPitch: 0.5, cYaw: -0.22, hPitch: 0.2, pz: -0.16, py: -0.04 });
const SQUAT: Part = P(both(0.185, -0.40, 0.30), palms(-0.3, -1, 0), fingers(-0.8, -0.3, 0.6), elbows(1, 0.1, 0.1), { py: -0.40, pitch: 0.42, cPitch: 0.06, hPitch: -0.34, pz: -0.08 });
gym("gb-bend-2", [STAY_R, L(0.1, "step", -0.36, 0, -0.28), HOME_L(4.1)], keys(ATTENTION, 8, [
  [THERE - 0.4, CROSS_LOW, "hit"],
  [THERE + 0.05, P(CROSS_UP, { hPitch: -0.16 }), "snap"],
  [0.5, P(CROSS_UP, { hPitch: -0.16 })],
  [1.15, P(VEE, { hPitch: -0.1 })],
  [1.4, P(VEE, { hPitch: -0.1 })],
  [2 + THERE + 0.1, TO_FLOOR],
  [3.35, TO_FLOOR],
  [4 + THERE + 0.1, SQUAT],
  [5.35, SQUAT],
  [6 + THERE + 0.1, STILL],
  [7.4, STILL],
]), { manner: { over: 0.1 } });

// ---------- 跳跃运动: off the floor between the counts, down on them

interface Down {
  /** where each foot is as it lands; `up`: that one stays in the air, its heel up behind */
  R: readonly [x: number, z?: number];
  L: readonly [x: number, z?: number];
  up?: 1 | -1;
}
const DOWN_AT = 0.06;
/** Jumping: a landing on every count, `high` off the floor in between. */
function jumping(id: string, land: Down[], arms: (p: number) => Pose, high = 0.085) {
  const foot = (side: 1 | -1, k: number): Pose["fR"] => {
    const d = land[(k + 8) % 8]!;
    const [x, z = 0] = side > 0 ? d.R : d.L;
    const up = d.up === side;
    return { x, z: up ? -0.24 : z, lift: up ? 0.36 : 0, yaw: 0.15 * side, pitch: up ? -1.15 : 0 };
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
      const v = Math.min(1, Math.max(0, (u - off) / (1 - off)));
      const air = 4 * v * (1 - v);
      const give = Math.exp(-(((u < 0.5 ? u : u - 1) / 0.16) ** 2)) + 0.75 * Math.exp(-(((u - off) / 0.10) ** 2));
      const s = v * v * (3 - 2 * v);
      for (const side of [1, -1] as const) {
        const a = foot(side, k), b = foot(side, k + 1);
        const f = { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, lift: a.lift + (b.lift - a.lift) * s + high * air, yaw: a.yaw, pitch: a.pitch + (b.pitch - a.pitch) * s - 0.62 * air };
        if (side > 0) o.fR = f;
        else o.fL = f;
      }
      // over the foot (or the feet) it's coming down on
      const over = (n: number) => {
        const d = land[(n + 8) % 8]!;
        return d.up ? (d.up > 0 ? d.L[0] : d.R[0]) * 0.75 : (d.R[0] + d.L[0]) / 2;
      };
      o.px = over(k) + (over(k + 1) - over(k)) * s;
      const wide = (n: number) => Math.max(0, Math.abs(land[(n + 8) % 8]!.R[0] - land[(n + 8) % 8]!.L[0]) - 0.3) * 0.16;
      o.py = high * air * 0.95 - 0.05 * give - 0.012 - (wide(k) + (wide(k + 1) - wide(k)) * s);
      o.cPitch += 0.05 * give;
      o.hPitch += 0.05 * give;
      return o;
    },
  };
  const falls = land.flatMap((d, k): Fall[] => (d.up ? [d.up > 0 ? L(k, "step", d.L[0]) : R(k, "step", d.R[0])] : [R(k, "step", d.R[0], d.R[1]), L(k, "step", d.L[0], d.L[1])]));
  one.prints = new Feet(8, falls);
  figure(id, one, falls);
}
const TOG: Down = { R: [0.075], L: [-0.075] };
const WIDEN: Down = { R: [0.27], L: [-0.27] };
/** a clap by one shoulder, looking at it */
const byShoulder = (side: 1 | -1): Part => P(clapAt(0.15 * side, 0.01, 0.27, 0.95), { hYaw: 0.45 * side, hRoll: -0.08 * side, cYaw: 0.12 * side });
const byOpen = (side: 1 | -1): Part => P({ hR: [0.15 * side + 0.15, 0.02, 0.25], hL: [0.15 * side - 0.15, 0.02, 0.25] }, palms(-1, 0, 0.1), fingers(0, 1, 0.3), elbows(0.8, -0.8, -0.1), { hYaw: 0.45 * side, hRoll: -0.08 * side, cYaw: 0.12 * side });
const WINGS: Part = P(both(0.50, 0.0, 0.14), palms(0, -0.5, 1), fingers(0.6, 0.75, 0.2), elbows(0.7, -1, -0.3));
jumping("gb-jump-1", [TOG, TOG, TOG, TOG, { R: [0.07], L: [-0.05], up: 1 }, { R: [0.05], L: [-0.07], up: -1 }, { R: [0.07], L: [-0.05], up: 1 }, TOG], keys(ATTENTION, 8, [
  [0.06, byShoulder(-1), "hit"],
  [0.55, byOpen(-1)],
  [1.06, byShoulder(-1), "hit"],
  [1.6, P(byOpen(-1), { hYaw: 0, cYaw: 0, hRoll: 0 })],
  [2.06, byShoulder(1), "hit"],
  [2.55, byOpen(1)],
  [3.06, byShoulder(1), "hit"],
  [3.6, CHIN_OPEN],
  [4.1, WINGS],
  [7.3, WINGS],
  [7.8, P(both(0.36, -0.1, 0.2), palms(-0.8, 0, 0.6), fingers(0.2, 1, 0.3), elbows(0.7, -1, -0.2))],
]));
{
  // (5 to 8: the bent arms go round, forward, once a count)
  const plain = E["gb-jump-1"]!.pose;
  const round = (p: number): Pose => {
    const o = plain(p);
    const q = wrap(p);
    const k = during(q, 5, 8.8) * 0.06;
    const a = TAU * q;
    for (const h of ["hR", "hL"] as const) o[h] = [o[h][0], o[h][1] + k * Math.cos(a), o[h][2] - k * Math.sin(a)];
    return o;
  };
  E["gb-jump-1"] = { ...E["gb-jump-1"]!, pose: round };
  E["gb-jump-1-r"] = { ...E["gb-jump-1-r"]!, pose: (p) => flipped(round(p)) };
}
jumping("gb-jump-2", [WIDEN, WIDEN, TOG, TOG, WIDEN, TOG, WIDEN, TOG], keys(ATTENTION, 8, [
  [0.06, AHEAD],
  [1.35, AHEAD],
  [1.75, HIGH_AHEAD],
  [2.06, TALL],
  [3.35, TALL],
  [3.75, P(VEE)],
  [4.06, WIDE],
  [4.35, WIDE],
  [5.06, STILL],
  [5.4, STILL],
  [6.06, WIDE],
  [6.35, WIDE],
  [7.06, STILL],
  [7.5, STILL],
]), 0.095);

// ---------- 整理运动

const CLAP_LOW = clapAt(0, -0.06, 0.29, 0.75);
const CLAP_OPEN: Part = P(both(0.17, -0.06, 0.27), palms(-1, 0, 0.1), fingers(0.05, 0.8, 0.6), elbows(0.8, -0.7, -0.2));
const SLAP: Part = P(both(0.215, -0.50, 0.075), palms(-1, 0, -0.1), elbows(0.7, 0, -0.9));
const SLAP_OPEN: Part = P(both(0.40, -0.44, 0.09), palms(-1, 0, 0), elbows(0.7, 0, -0.9));
gym("gb-calm-1", [L(0.1, "step", -0.068, 0.25, -0.14), R(1.1, "step", 0.068, 0.25, 0.14), HOME_L(2.1), HOME_R(3.1)], keys(ATTENTION, 8, [
  [THERE - 0.32, CLAP_OPEN],
  [THERE, CLAP_LOW, "hit"],
  [0.6, CLAP_OPEN],
  [1 + THERE, P(CLAP_LOW, { py: -0.07 }), "hit"],
  [1.45, P(CLAP_OPEN, { py: -0.03 })],
  [2 + THERE - 0.3, SLAP_OPEN],
  [2 + THERE, SLAP, "hit"],
  [2.6, SLAP_OPEN],
  [3 + THERE, SLAP, "hit"],
  [3.4, SLAP_OPEN],
  [4 + THERE - 0.32, P(CLAP_OPEN, { py: -0.03 })],
  [4 + THERE, P(CLAP_LOW, { py: -0.10 }), "hit"],
  [4.6, P(CLAP_OPEN, { py: -0.05 })],
  [5 + THERE, P(CLAP_LOW, { py: -0.10 }), "hit"],
  [5.45, P(CLAP_OPEN, { py: -0.04 })],
  [6 + THERE - 0.3, SLAP_OPEN],
  [6 + THERE, SLAP, "hit"],
  [6.6, SLAP_OPEN],
  [7 + THERE, SLAP, "hit"],
  [7.4, SLAP_OPEN],
]), { manner: { bounce: 0.012 } });
gym("gb-calm-2", [L(0.1, "step", -0.30, 0.06, -0.45), R(1.2, "kick", -0.36, 0.60, -0.40, 0.56), R(2.1, "step", 0.068, 0, 0.16), L(3.1, "step", -0.068, 0, -0.16), R(3.6, "knee", 0.07, 0.09, 0.06, 0.2), HOME_R(4.05), L(4.6, "knee", -0.07, 0.09, -0.06, 0.2), HOME_L(5.05), R(5.6, "knee", 0.07, 0.09, 0.06, 0.2), HOME_R(6.05), L(6.6, "knee", -0.07, 0.09, -0.06, 0.2), HOME_L(7.05)], [
  [1, P(HIPS, { hYaw: -0.25 })],
  [4, STILL],
  [5.4, LOW_VEE, undefined, 0.8],
  [6, P(WIDE, palms(0, -1, 0.2)), undefined, 0.7],
  [7.2, LOW_VEE, undefined, 0.8],
  [8, STILL, undefined, 0.7],
], { manner: { bounce: 0.01 } });

export const EXERCISE_ANIMS: Readonly<Record<string, MoveAnim>> = E;
export const EXERCISE_IDS: readonly string[] = Object.keys(E);
void swap;
void HOME_R;
void STAY_L;
