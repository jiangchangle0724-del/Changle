// 第三套全国中小学生广播体操《七彩阳光》, the primary schools', every section of it, as its film dances it (looked at
// count by count, 2026-12-30: the counts, which foot, how high, which way the head goes). How a figure is
// written, and the positions they share: drill.ts. The secondary schools' two sets: exercise-wd.ts and
// exercise-ff.ts.
import {
  AHEAD, ATTENTION, BACK, BAR, CROSS_FACE, CROSS_LOW, CROSS_UP, HIGH_AHEAD, HIPS, HOME_L, HOME_R, LOW_AHEAD, LOW_VEE, STAY_L, STAY_R, STILL, TALL, THERE, UPRIGHT, VEE, WIDE,
  barArm, bounces, during, exercises, hipArm, own, shimmer, sideArm, stillArm, twist, upArm, wrap, type Down,
} from "./drill";
import { DREAMS_FLY_ANIMS } from "./exercise-ff";
import { DANCING_YOUTH_ANIMS } from "./exercise-wd";
import { L, R } from "./footwork";
import { P, TAU, both, clapAt, elbows, fingers, palms, type MoveAnim } from "./kit";
import { flipped, keys, type Part, type Pose } from "./pose";

const { E, gym, jumping } = exercises();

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
  [5, P(sideArm(-1), upArm(1), { py: -0.1, hYaw: -0.85, hPitch: -0.05 }), P(both(0.6, -0.26, 0.05), palms(0, -0.6, 0.6), elbows(0.4, -0.4, -1), { py: -0.03 }), 1.05],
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
  [THERE - 0.48, CROSS_LOW, "hit"],
  [THERE + 0.08, P(CROSS_UP, { hPitch: -0.16 }), "snap"],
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

// ---------- 跳跃运动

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
gym("gb-calm-2", [L(0.1, "step", -0.30, 0.06, -0.45), R(1.2, "kick", -0.36, 0.60, -0.40, 0.56), R(2.1, "step", 0.068, 0, 0.16), L(3.02, "step", -0.068, 0, -0.16), L(3.6, "knee", -0.07, 0.09, -0.06, 0.2), HOME_L(4.05), R(4.6, "knee", 0.07, 0.09, 0.06, 0.2), HOME_R(5.05), L(5.6, "knee", -0.07, 0.09, -0.06, 0.2), HOME_L(6.05), R(6.6, "knee", 0.07, 0.09, 0.06, 0.2), HOME_R(7.05)], [
  [1, P(HIPS, { hYaw: -0.25 })],
  [4, STILL],
  [5.4, LOW_VEE, undefined, 0.8],
  [6, P(WIDE, palms(0, -1, 0.2)), undefined, 0.7],
  [7.2, LOW_VEE, undefined, 0.8],
  [8, STILL, undefined, 0.7],
], { manner: { bounce: 0.01 } });

/** all three sets' */
export const EXERCISE_ANIMS: Readonly<Record<string, MoveAnim>> = { ...E, ...DANCING_YOUTH_ANIMS, ...DREAMS_FLY_ANIMS };
