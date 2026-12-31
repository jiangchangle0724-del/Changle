// 第三套全国中小学生广播体操《舞动青春》, one of the secondary schools' two sets.
// How a figure is written, and the positions they share: drill.ts.
import {
  AHEAD, ATTENTION, BACK, BAR, CLASP_FRONT, CLASP_UP, CROSS_FACE, CROSS_LOW, CROSS_UP, HIPS, HOME_L, HOME_R, LOW_AHEAD, LOW_VEE, STAY_L, STAY_R, STILL, TALL, THERE, UPRIGHT, VEE, WIDE,
  barArm, during, exercises, hipArm, march, own, sideArm, stillArm, twist, upArm,
} from "./drill";
import { L, R } from "./footwork";
import { P, both, clapAt, elbows, fingers, palms, type MoveAnim } from "./kit";
import { keys, type Part } from "./pose";

const { E, gym, jumping } = exercises();

const DEEP_L = { py: -0.1 };

// ---------- 预备节: the first two eights the same to each side, and the next two

const OPEN_VEE: Part = P(VEE, palms(-0.3, 0, 1));
gym("wd-ready-1", [STAY_R, STAY_L, ...march(5, "LRLR")], keys(ATTENTION, 8, [
  [THERE - 0.42, P(WIDE, palms(0, -0.2, 1)), "hit"],
  [THERE, P(OPEN_VEE, { hPitch: -0.12 }), "snap"],
  [1.55, P(OPEN_VEE, { hPitch: -0.12 })],
  [2.1, CROSS_UP],
  [2.6, OPEN_VEE],
  [3.1, CROSS_UP],
  [3.6, OPEN_VEE],
  [5.6, P(WIDE, palms(0, -0.4, 1))],
  [7.1, STILL],
  [7.5, STILL],
]));
gym("wd-ready-2", [STAY_R, L(0.1, "step", -0.36, 0, -0.3), HOME_L(6.1)], keys(ATTENTION, 8, [
  [THERE, P(sideArm(-1), barArm(1))],
  [1.55, P(sideArm(-1), barArm(1))],
  [2 + THERE - 0.05, P(sideArm(-1), barArm(1), { hYaw: -1.1 })],
  [2.6, P(sideArm(-1), barArm(1), { hYaw: -1.1 })],
  [3 + THERE - 0.05, P(sideArm(-1), barArm(1))],
  [3.5, P(sideArm(-1), barArm(1))],
  [4.3, P(own(-1, [0.12, 0.53, 0.12], [-0.6, 0, 1], [1, 0, -0.1]), own(1, [0.16, 0.45, 0.28], [-0.6, 0, 1], [1, -0.2, 0]))],
  [5.1, P(own(-1, [-0.22, 0.14, 0.40], [0, -0.6, 1], [1, -0.4, 0.2]), own(1, [0.70, 0.12, 0.10], [0, -0.4, 1], [0.2, -0.4, -1]), { cYaw: 0.18, hYaw: 0.2 })],
  [5.8, P(own(-1, [0.05, -0.36, 0.34], [-0.4, -0.6, 0.5], [0.9, -0.4, -0.3]), own(1, [0.50, -0.38, 0.06], [-0.5, 0, 1], [0.5, -0.2, -1]), { cYaw: 0.08 })],
  [6.6, STILL],
  [7.5, STILL],
]), { manner: { over: 0.1 } });

// ---------- 伸展运动

const TOE_L = (at: number) => L(at, "touch", -0.5, 0.02, -0.45);
const TOE_R = (at: number) => R(at, "touch", 0.5, 0.02, 0.45);
gym("wd-stretch-1", [STAY_R, TOE_L(0.1), HOME_L(2.1), TOE_R(4.1), HOME_R(5.1), TOE_L(6.1), HOME_L(7.1)], [
  [1, P(upArm(-1), stillArm(1), DEEP_L), P(sideArm(-1), stillArm(1)), 0.95],
  [3, STILL, P(sideArm(-1), stillArm(1)), 0.95],
  [5, P(upArm(1), stillArm(-1), DEEP_L), P(sideArm(1), stillArm(-1)), 0.8],
  [6, STILL, P(sideArm(1), stillArm(-1)), 0.75],
  [7, P(sideArm(-1), stillArm(1), { py: -0.1, hYaw: -0.85 })],
  [8, STILL],
]);
gym("wd-stretch-2", [STAY_R, L(0.1, "step", -0.36, 0, -0.3), HOME_L(6.1)], keys(ATTENTION, 8, [
  [THERE, BAR],
  [1.5, BAR],
  [2 + THERE, P(VEE, { hPitch: -0.24 })],
  [3.4, P(VEE, { hPitch: -0.24 })],
  [4.05, P(WIDE, palms(0, -0.4, 1))],
  [4.55, CROSS_LOW],
  [5.05, CROSS_FACE],
  [5.45, CROSS_UP],
  [6.1, P(WIDE, palms(0, -0.4, 1))],
  [6.8, STILL],
  [7.5, STILL],
]), { manner: { over: 0.1 } });

// ---------- 扩胸运动

/** straight out in front, the left hand on the right one */
const STACKED_FRONT: Part = P({ hR: [0.045, -0.035, 0.52], hL: [-0.045, 0.012, 0.525], pR: [0, -1, 0], pL: [0, -1, 0], eR: [0.8, -0.6, 0], eL: [-0.8, -0.6, 0] }, fingers(-0.4, 0, 1));
const PULLED: Part = P(BACK, { cPitch: -0.07 });
/** the left arm up in front, the right one down in front: a K seen from the side */
const KAY: Part = P(own(-1, [0.17, 0.44, 0.31], [-1, 0, 0], [1, 0, -0.2]), own(1, [0.19, -0.45, 0.27], [-1, 0, 0], [0.6, -0.4, -0.8]));
gym("wd-chest-1", [STAY_R, TOE_L(0.1), HOME_L(2.1), TOE_R(4.1), HOME_R(5.1)], [
  [1, P(STACKED_FRONT, { py: -0.1 }), LOW_AHEAD, 0.8],
  [3, STILL, LOW_AHEAD, 0.8],
  [5, P(WIDE, { py: -0.1 })],
  [6, STACKED_FRONT],
  [7, P(PULLED, { py: -0.1 })],
  [8, AHEAD],
]);
gym("wd-chest-2", [STAY_R, STAY_L, L(4.1, "knee", -0.03, 0.10, -0.2, 0.42), HOME_L(5.1)], [
  [1, P(KAY, { py: -0.09, cPitch: -0.05 })],
  [2, AHEAD],
  [3, P(KAY, { py: -0.09, cPitch: -0.05 })],
  [4, AHEAD],
  [5, P(sideArm(-1), barArm(1), { py: -0.08, hYaw: -0.9 })],
  [6, AHEAD],
  [7, STILL, LOW_AHEAD],
]);

// ---------- 踢腿运动

const FISTS_UP: Part = TALL;
gym("wd-kick-1", [R(0, "lean", 0.075, 0, 0.12), L(0.1, "step", -0.075, 0.46, -0.08), R(2.1, "knee", 0.075, 0.62, 0.04, 0.42), R(3.1, "step", 0.075, 0, 0.12), R(4.1, "kick", 0.09, 1.02, 0.05, 0.74), R(6.1, "step", 0.075, 0, 0.12), HOME_L(7.1)], [
  [1, P(FISTS_UP, { py: -0.13 }), AHEAD, 0.95],
  [3, UPRIGHT],
  [4, P(FISTS_UP, { py: -0.1 })],
  [5, P(both(0.30, -0.47, -0.06), palms(-1, 0, 0), elbows(0.4, 0, -1)), WIDE, 0.8],
  [7, P(WIDE, { py: -0.08 })],
  [8, STILL],
], { manner: { over: 0.45 } });
const CROSSED_CHEST: Part = P({ hR: [-0.13, -0.02, 0.215], hL: [0.13, -0.05, 0.265], pR: [0, 0, -1], pL: [0, 0, -1], eR: [1, -0.6, 0.1], eL: [-1, -0.6, 0.1] }, fingers(-0.7, 0.7, -0.1));
const ON_KNEES: Part = P(both(0.27, -0.44, 0.23), palms(-0.2, -1, -0.1), fingers(-0.5, -0.5, 0.7), elbows(1, 0.1, -0.3), { py: -0.24, pitch: 0.36, cPitch: 0.1, hPitch: -0.3, pz: -0.09 });
gym("wd-kick-2", [STAY_R, L(0.1, "step", -0.50, 0, -0.5), HOME_L(2.1), L(4.1, "step", 0.02, 0.22, -0.2), R(5.1, "kick", 0.78, 0.10, 0.5, 0.66), R(6.1, "step", 0.075, 0, 0.16), HOME_L(7.1)], [
  [1, ON_KNEES, CROSS_LOW, 0.9],
  [3, STILL],
  [5, P(CROSSED_CHEST, { py: -0.04 })],
  [6, WIDE, CROSS_LOW, 0.8],
  [7, WIDE],
  [8, STILL],
], { manner: { over: 0.5 } });

// ---------- 体侧运动: sixteen counts to the left, the feet apart from the third to the fourteenth

const APART_L = -0.30, APART_R = 0.30;
gym("wd-side-1", [R(0, "lean", 0.068, 0, 0.16), L(0.1, "step", APART_L + 0.14, 0.16, -0.2), R(2.1, "step", APART_R, 0.0, 0.3), L(2.3, "step", APART_L, 0.0, -0.3), L(4.1, "knee", 0.05, 0.12, -0.2, 0.42), L(6.1, "step", APART_L, 0, -0.3)], [
  [1, P(TALL, { hPitch: -0.12 }), AHEAD, 0.95],
  [3, WIDE],
  [5, P(upArm(1), stillArm(-1))],
  [7, P(hipArm(1), own(-1, [0.05, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), { roll: -0.13, cRoll: -0.36, hRoll: -0.18, hYaw: 0.1 })],
], { manner: { over: 0.35 } });
gym("wd-side-2", [R(0, "lean", APART_R, 0, 0.3), L(0.1, "lean", APART_L, 0, -0.3), HOME_L(6.1), HOME_R(6.3)], [
  [1, P(own(-1, [0.27, -0.52, 0.05], [-1, 0, 0.1], [0.6, 0, -1]), own(1, [0.36, 0.42, 0.06], [-0.6, 0, 1], [1, -0.3, -0.3]), { roll: 0.16, cRoll: 0.44, hYaw: 0.5, hPitch: -0.2, py: -0.06 }), undefined, 1.1],
  [5, WIDE],
  [7, STILL],
], { manner: { over: 0.1 } });

// ---------- 体转运动: sixteen counts to the left

gym("wd-twist-1", [STAY_R, STAY_L, L(2.1, "step", -0.34, 0, -0.3)], [
  [1, P(HIPS, { py: -0.1 })],
  [2, HIPS],
  [3, CLASP_FRONT],
  [5, P(barArm(-1), own(1, [0.10, -0.005, 0.54], [0, -1, 0], [0.8, -0.6, 0]), twist(-1))],
  [7, P(barArm(-1), sideArm(1), twist(1), { hYaw: 0.75 })],
], { manner: { over: 0.1 } });
gym("wd-twist-2", [R(0, "lean", 0.068, 0, 0.16), L(0.1, "lean", -0.34, 0, -0.3), HOME_L(6.1)], keys(ATTENTION, 8, [
  [THERE, P(sideArm(-1), barArm(1), twist(-1), { hYaw: -0.75 })],
  [1.6, P(sideArm(-1), barArm(1), twist(-0.8), { hYaw: -0.6 })],
  [2 + THERE, P(sideArm(-1), barArm(1), twist(-1.25), { hYaw: -0.7 })],
  [3.4, P(sideArm(-1), barArm(1), twist(-1), { hYaw: -0.6 })],
  [3.85, P(LOW_VEE, twist(-0.3))],
  [4 + THERE, P(CROSS_UP, { hPitch: -0.22 })],
  [5.4, P(CROSS_UP, { hPitch: -0.22 })],
  [5.75, P(WIDE, palms(0, -0.4, 1))],
  [6 + THERE, STILL],
  [7.5, STILL],
]), { manner: { over: 0.1 } });

// ---------- 腹背运动: sixteen counts to the left

const BEHIND_HEAD = own(-1, [0.13, 0.15, -0.06], [-0.3, 0.1, 1], [1, 0.35, 0.3]);
/** bent right over: the fingertips of `side`'s hand by the other foot's toes, the other arm out behind and up */
const TO_TOES = (side: 1 | -1, other: Part): Part =>
  P(own(side, [-0.20, 0.03, 0.53], [-0.3, -1, 0.2], [1, 0.2, 0]), other, { pitch: 1.12, cPitch: 0.42, cYaw: -0.55 * side, hPitch: 0.1, pz: -0.14, py: -0.03 });
gym("wd-bend-1", [STAY_R, STAY_L, L(2.1, "step", -0.38, 0, -0.3)], [
  [1, P(CLASP_UP, { hPitch: -0.12 }), WIDE, 0.95],
  [3, P(BEHIND_HEAD, own(1, [0.15, 0.36, 0.40], [0, -1, 0.2], [1, -0.2, 0]), twist(-0.6), { hPitch: -0.12 })],
  [5, HIPS],
  [7, TO_TOES(-1, hipArm(1)), undefined, 0.9],
], { manner: { over: 0.1 } });
const TO_FLOOR: Part = P({ hR: [0.10, 0.02, 0.55], hL: [-0.10, 0.02, 0.55], pR: [-0.3, -1, 0.2], pL: [0.3, -1, 0.2], eR: [1, 0.2, 0], eL: [-1, 0.2, 0] }, { pitch: 1.22, cPitch: 0.5, hPitch: 0.2, pz: -0.16, py: -0.04 });
const SQUAT: Part = P(both(0.185, -0.40, 0.30), palms(-0.3, -1, 0), fingers(-0.8, -0.3, 0.6), elbows(1, 0.1, 0.1), { py: -0.40, pitch: 0.42, cPitch: 0.06, hPitch: -0.34, pz: -0.08 });
gym("wd-bend-2", [R(0, "lean", 0.068, 0, 0.16), L(0.1, "lean", -0.38, 0, -0.3), HOME_L(4.1)], [
  [1, TO_TOES(1, own(-1, [0.60, 0.05, -0.30], [-0.4, 0, -1], [0.2, 1, 0.3])), undefined, 0.8],
  [3, TO_FLOOR, undefined, 0.8],
  [5, SQUAT, undefined, 0.9],
  [7, STILL, undefined, 0.9],
], { manner: { over: 0.1 } });

// ---------- 跳跃运动

const LUNGE_L = { R: [0.16, -0.14, 0.05], L: [-0.24, 0.26, -0.8], low: 0.10, face: -0.6 } as const;
const TOG = { R: [0.075], L: [-0.075] } as const;
const CLAP_UP: Part = P({ hR: [0.026, 0.54, 0.09], hL: [-0.026, 0.54, 0.09] }, palms(-1, 0, 0), fingers(0, 1, 0.1), elbows(1, 0, -0.1));
jumping("wd-jump-1", [LUNGE_L, TOG, LUNGE_L, TOG, TOG, TOG, { R: [0.30], L: [-0.30], low: 0.07 }, TOG], keys(ATTENTION, 8, [
  [0.06, PULLED],
  [0.4, PULLED],
  [1.06, STILL],
  [1.35, STILL],
  [1.75, P(VEE)],
  [2.06, CLAP_UP, "hit"],
  [2.4, CLAP_UP],
  [2.75, WIDE],
  [3.06, STILL],
  [3.4, STILL],
  [4.06, PULLED],
  [5.4, PULLED],
  [5.72, CROSS_LOW],
  [6.06, P(OPEN_VEE, { hPitch: -0.1 })],
  [6.4, OPEN_VEE],
  [7.06, STILL],
  [7.5, STILL],
]));
jumping("wd-jump-2", [{ R: [0.05], L: [-0.05], up: 1 }, { R: [0.05], L: [-0.05], up: -1 }, { R: [0.05], L: [-0.05], up: 1 }, TOG, { R: [0.36, 0, 0.4], L: [-0.36, 0, -0.4], low: 0.13 }, { R: [0.36, 0, 0.4], L: [-0.36, 0, -0.4], low: 0.13, stays: true }, TOG, { ...TOG, stays: true }], keys(ATTENTION, 8, [
  [0.06, UPRIGHT],
  [0.4, UPRIGHT],
  [1.06, STILL],
  [1.4, STILL],
  [2.06, WIDE],
  [2.4, WIDE],
  [3.06, STILL],
  [3.35, STILL],
  [3.72, CROSS_LOW],
  [4.1, WIDE],
  [5.45, WIDE],
  [6.08, STILL],
  [7.5, STILL],
]));

// ---------- 整理运动

gym("wd-calm-1", march(1, "LRLRLRLR"), keys(ATTENTION, 8, [
  [0, STILL],
  [1.6, P(WIDE, palms(0, -0.2, 1))],
  [3.1, OPEN_VEE],
  [3.6, OPEN_VEE],
  [4.9, P(both(0.40, 0.10, 0.16), palms(-0.6, 0, 1), fingers(-0.3, 1, 0.2), elbows(0.8, -1, -0.2))],
  [5.7, P(both(0.12, -0.10, 0.27), palms(0, -0.4, -1), fingers(-0.8, 0.4, 0.2), elbows(1, -0.7, 0))],
  [6.5, P(both(0.34, -0.40, 0.16), palms(-0.6, 0, 1), elbows(0.7, -0.2, -0.8))],
  [7.2, STILL],
  [7.7, STILL],
]));
gym("wd-calm-2", [R(0, "lean", 0.068, 0, 0.16), L(0.1, "step", -0.068, 0.24, -0.14), R(1.1, "touch", 0.068, 0.20, 0.14), R(2.1, "step", 0.068, -0.02, 0.16), L(3.1, "touch", -0.068, 0.03, -0.14), ...march(5, "RLRL")], keys(ATTENTION, 8, [
  [0.0, LOW_AHEAD],
  [0.6, AHEAD],
  [1.5, AHEAD],
  [2.0, LOW_AHEAD],
  [2.3, P(both(0.30, -0.48, 0.08), palms(-0.8, 0, 0.4), elbows(0.5, 0, -1))],
  [2.9, WIDE],
  [3.8, WIDE],
  [6.8, STILL],
  [7.5, STILL],
]));
const LACED_LOW: Part = P({ hR: [0.035, 0.02, 0.50], hL: [-0.035, 0.02, 0.50] }, palms(0, -1, 0.2), fingers(-1, 0, 0.2), elbows(1, 0.2, 0), { pitch: 1.05, cPitch: 0.4, hPitch: 0.15, pz: -0.13, py: -0.03 });
const LACED_UP: Part = P({ hR: [0.05, 0.545, 0.05], hL: [-0.05, 0.545, 0.05] }, palms(0, 1, 0.05), fingers(-1, 0.1, 0.1), elbows(1, 0, -0.2));
gym("wd-calm-3", [STAY_L, R(0, "lean", 0.068, 0, 0.16), R(2.1, "step", 0.32, 0, 0.3)], [
  [1, WIDE],
  [3, P(clapAt(0, -0.02, 0.52, 0.3), twist(-0.6))],
  [5, LACED_LOW, undefined, 0.9],
  [7, P(LACED_UP, { hPitch: -0.14 }), P({ hR: [0.05, 0.1, 0.42], hL: [-0.05, 0.1, 0.42] }, palms(0, -0.5, -1), fingers(-1, 0, 0.2), elbows(1, -0.3, 0), { pitch: 0.3, cPitch: 0.1 }), 1.1],
], { manner: { over: 0.1 } });
gym("wd-calm-4", [R(0, "lean", 0.32, 0, 0.3), L(0.1, "lean", -0.068, 0, -0.16), L(4.1, "step", -0.068, 0, -0.16), HOME_R(4.1)], keys(ATTENTION, 8, [
  [0, P(upArm(-1), own(1, [0.165, 0.5, 0.2], [-1, 0, 0], [1, 0, -0.2]))],
  [1.5, P(upArm(-1), own(1, [0.165, -0.005, 0.54], [-1, 0, 0], [0.8, -0.6, 0]), { hPitch: 0.1 })],
  [3.1, P(upArm(-1), stillArm(1), { hPitch: 0.2 })],
  [3.7, P(upArm(-1), stillArm(1), { hPitch: 0.2 })],
  [5.5, P(sideArm(-1), stillArm(1), { hPitch: 0.05 })],
  [7.1, STILL],
  [7.5, STILL],
]), { manner: { over: 0.1 } });

void during;
export const DANCING_YOUTH_ANIMS: Readonly<Record<string, MoveAnim>> = E;
