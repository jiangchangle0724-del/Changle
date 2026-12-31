// 第三套全国中小学生广播体操《放飞理想》, the other of the secondary schools' two sets.
// How a figure is written, and the positions they share: drill.ts.
import {
  AHEAD, ATTENTION, BACK, BAR, CLASP_FRONT, CROSS_LOW, CROSS_UP, HIPS, HOME_L, HOME_R, LOW_AHEAD, LOW_VEE, STAY_L, STAY_R, STILL, TALL, THERE, UPRIGHT, VEE, WIDE,
  barArm, during, exercises, hipArm, march, own, sideArm, stillArm, twist, upArm,
} from "./drill";
import { L, R } from "./footwork";
import { P, both, elbows, fingers, palms, type MoveAnim } from "./kit";
import { keys, type Part } from "./pose";

const { E, gym, jumping } = exercises();

const OPEN_VEE: Part = P(VEE, palms(-0.3, 0, 1));
const PULLED: Part = P(BACK, { cPitch: -0.07 });
/** elbows bent by the ribs, fists at the shoulders */
const AT_SHOULDERS: Part = P(both(0.235, -0.02, 0.13), palms(-1, 0, -0.2), elbows(0.5, -1, -0.3));
/** one arm bent in front of the chest, the other straight out, both pulled back */
const OPEN_TO = (side: 1 | -1): Part => P(barArm(-side as 1 | -1), own(side, [0.72, 0.01, -0.08], [0, -1, 0], [0.1, -0.4, -1]));

// ---------- 预备节: sixteen counts to the left, sixteen to the right

/** the arms folded at the chest, the right one on top */
const FOLDED: Part = P({ hR: [-0.15, -0.02, 0.255], hL: [0.15, -0.075, 0.235], pR: [0, -1, 0.1], pL: [0, -1, 0.1], eR: [1, 0.05, 0.1], eL: [-1, 0.05, 0.1] });
gym("ff-ready-1", [STAY_R, STAY_L, L(4.1, "step", -0.34, 0, -0.3)], keys(ATTENTION, 8, [
  [0, STILL],
  [1.6, P(WIDE, palms(0, -0.4, 1))],
  [3.1, P(TALL, { hPitch: -0.24 })],
  [3.5, P(TALL, { hPitch: -0.24 })],
  [4.1, P(both(0.34, 0.12, 0.34), palms(-0.4, -0.6, 0.4), elbows(1, -0.4, 0.1))],
  [4.6, FOLDED],
  [7.5, FOLDED],
]), { manner: { over: 0.1 } });
const PRESSED: Part = P({ hR: [0.035, -0.36, 0.30], hL: [-0.035, -0.38, 0.29], pR: [0, -1, 0.2], pL: [0, -1, 0.2], eR: [1, -0.1, -0.2], eL: [-1, -0.1, -0.2] }, fingers(-0.8, 0, 0.6));
gym("ff-ready-2", [R(0, "lean", 0.068, 0, 0.16), L(0.1, "lean", -0.34, 0, -0.3), HOME_L(4.1)], keys(ATTENTION, 8, [
  [THERE, P(PRESSED, { py: -0.16, cPitch: 0.1, hPitch: 0.3 })],
  [1.55, P(PRESSED, { py: -0.16, cPitch: 0.1, hPitch: 0.3 })],
  [2.3, P(AHEAD, { hPitch: 0 })],
  [3.1, P(TALL, { hPitch: -0.2 })],
  [3.6, P(TALL, { hPitch: -0.2 })],
  [5.4, P(WIDE, palms(0, -0.4, 1))],
  [7.1, STILL],
  [7.5, STILL],
]), { manner: { over: 0.1 } });

// ---------- 伸展运动

gym("ff-stretch-1", [R(0, "lean", 0.068, 0, 0.14), L(0.1, "step", -0.068, 0.34, -0.12), HOME_L(4.1)], [
  [1, P(VEE, { hPitch: -0.22 }), AHEAD, 0.95],
  [3, P(TALL, { hPitch: -0.2 }), CROSS_LOW, 1.15],
  [5, P(AT_SHOULDERS, { py: -0.34, pitch: 0.3, hPitch: -0.2, pz: -0.06 }), undefined, 0.8],
  [7, STILL],
], { manner: { over: 0.8 } });
gym("ff-stretch-2", [STAY_R, L(0.1, "touch", -0.5, 0.02, -0.45), L(2.05, "step", -0.42, 0, -1.5), R(2.3, "swivel", 0.068, 0, -1.1), L(4.1, "touch", -0.5, 0.02, -0.45), R(4.12, "lean", 0.068, 0, 0.16), HOME_L(6.1)], [
  [1, WIDE],
  [3, P(upArm(1), sideArm(-1), { hPitch: -0.05 }), P(own(1, [0.40, -0.42, 0.10], [-0.6, 0, 1], [0.7, -0.2, -0.8]), sideArm(-1)), 0.9],
  [5, WIDE],
  [7, STILL],
], { face: (q) => -1.45 * during(q, 3, 5), manner: { over: 0.8 } });

// ---------- 扩胸运动

gym("ff-chest-1", [STAY_R, L(0.1, "step", -0.36, 0, -0.3), L(4.1, "step", -0.44, 0.02, -1.5), R(4.25, "swivel", 0.068, 0, -0.95), HOME_L(7.1), R(7.12, "swivel", 0.068, 0, 0.16)], [
  [1, P(CLASP_FRONT, twist(0.55))],
  [3, OPEN_TO(1)],
  [4, AHEAD],
  [5, P(both(0.66, 0.03, -0.24), palms(0, 1, 0.35), elbows(0.1, -1, -0.5), { cPitch: -0.12, hPitch: -0.06, py: -0.13 }), P(AHEAD, { py: -0.06 }), 0.9],
  [7, P(AHEAD, { py: -0.1 })],
  [8, STILL],
], { face: (q) => -1.3 * during(q, 5, 8), manner: { over: 0.45 } });
gym("ff-chest-2", [STAY_R, L(2.1, "step", -0.075, 0.42, -0.1), HOME_L(6.1)], [
  [1, P(PULLED, { py: -0.08 })],
  [2, AHEAD],
  [3, P(OPEN_TO(1), { py: -0.11, cPitch: -0.06 })],
  [4, P({ hR: [-0.06, -0.03, 0.50], hL: [0.06, 0.01, 0.50] }, palms(0, -1, 0), elbows(0.9, -0.5, 0), { py: -0.06 })],
  [5, P(OPEN_TO(-1), { py: -0.11, cPitch: -0.06 })],
  [6, P(OPEN_TO(-1), { py: -0.13, cPitch: -0.09 })],
  [7, STILL],
], { manner: { over: 0.5 } });

// ---------- 踢腿运动

const BEHIND: Part = P(both(0.31, -0.45, -0.15), palms(-0.8, 0, 0.3), elbows(0.4, 0, -1));
gym("ff-kick-1", [R(0, "lean", 0.075, 0, 0.12), L(0.1, "step", -0.075, 0.24, -0.1), R(1.1, "kick", 0.09, 0.98, 0.05, 0.80), R(2.1, "step", 0.075, 0, 0.12), HOME_L(3.1), R(4.1, "step", 0.075, 0.24, 0.1), L(5.1, "kick", -0.09, 0.98, -0.05, 0.80), L(6.1, "step", -0.075, 0, -0.12), HOME_R(7.1)], [
  [1, PULLED],
  [2, P(BEHIND, { cPitch: 0.05 })],
  [3, PULLED],
  [4, STILL],
  [5, PULLED],
  [6, P(BEHIND, { cPitch: 0.05 })],
  [7, PULLED],
  [8, STILL],
], { manner: { over: 0.75 } });
const DEEP_SQUAT: Part = P(both(0.185, -0.40, 0.30), palms(-0.3, -1, 0), fingers(-0.8, -0.3, 0.6), elbows(1, 0.1, 0.1), { py: -0.44, pitch: 0.42, cPitch: 0.06, hPitch: -0.34, pz: -0.08 });
gym("ff-kick-2", [R(0, "lean", 0.068, 0, 0.5), L(0.1, "touch", -0.42, -0.32, -0.1), HOME_L(2.1), L(6.1, "kick", -0.80, 0.08, -0.5, 0.70), HOME_L(7.1)], [
  [1, P(hipArm(1), own(-1, [0.20, 0.36, 0.40], [0, -1, 0.3], [1, -0.2, 0]), { py: -0.12, yaw: 0.3, cYaw: 0.3, hPitch: -0.16 })],
  [3, DEEP_SQUAT, undefined, 0.8],
  [5, STILL, undefined, 0.8],
  [7, WIDE],
  [8, STILL],
], { manner: { over: 0.8 } });

// ---------- 体侧运动

gym("ff-side-1", [STAY_R, L(0.1, "step", -0.36, 0, -0.3), R(1.1, "flick", -0.02, -0.20, 0.3, 0.42), R(2.1, "step", 0.068, 0, 0.16), HOME_L(6.1)], [
  [1, WIDE],
  [2, P(upArm(1), own(-1, [-0.06, -0.50, -0.12], [0, 0, 1], [1, 0, -0.6]), { cRoll: 0.24, hYaw: 0.5, hPitch: 0.3, cYaw: 0.2 })],
  [3, WIDE],
  [5, P(upArm(-1), own(1, [-0.03, -0.30, -0.13], [0, 0, -1], [1, 0, -0.5]), { roll: -0.12, cRoll: -0.36, hRoll: -0.16 })],
  [7, STILL, WIDE],
], { manner: { over: 0.4 } });
const LEAN_L = (a: number): Part => P(hipArm(-1), own(1, [0.05, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), { roll: 0.13 * a, cRoll: 0.38 * a, hRoll: 0.18 * a });
gym("ff-side-2", [STAY_R, L(0.1, "step", -0.36, 0, -0.3), HOME_L(6.1)], [
  [1, LEAN_L(0.85)],
  [2, LEAN_L(0)],
  [3, LEAN_L(1.1)],
  [5, P(own(-1, [0.165, 0.55, 0.02], [-0.2, 0, 1], [1, 0, -0.2]), own(1, [0.25, -0.02, 0.12], [-1, 0, 0.1], [0.6, -1, -0.4]), { hYaw: -0.3, hPitch: -0.32 })],
  [7, STILL],
], { manner: { over: 0.1 } });

// ---------- 体转运动

gym("ff-twist-1", [STAY_R, L(0.1, "step", -0.34, 0, -0.3), HOME_L(6.1)], [
  [1, P(own(-1, [0.14, 0.0, 0.52], [0, 0, 1], [0.8, -0.6, 0], [0, 1, 0.1]), own(1, [0.165, 0.54, 0.05], [-1, 0, 0], [1, 0, -0.2])), P(both(0.24, -0.26, 0.10), palms(-1, 0, 0), elbows(0.4, -0.2, -1)), 0.8],
  [3, P(own(-1, [-0.03, -0.30, -0.13], [0, 0, -1], [1, 0, -0.5]), own(1, [-0.15, -0.02, 0.25], [0, -1, 0.1], [1, 0.05, 0.05]), twist(-1.05))],
  [5, P(barArm(-1), own(1, [0.72, 0.02, -0.02], [0, 1, 0], [0.1, -0.8, -0.8]), twist(1.05), { hYaw: 0.85 })],
  [7, STILL],
], { manner: { over: 0.1 } });
gym("ff-twist-2", [STAY_R, L(0.1, "step", -0.068, 0.24, -0.12), R(1.1, "step", 0.068, 0.24, 0.14), R(3.1, "step", 0.068, 0.12, 0.16), L(3.15, "step", -0.068, 0.12, -0.16), L(4.1, "step", -0.34, 0.06, -0.3), R(4.4, "lean", 0.068, 0.06, 0.16), HOME_L(6.1), HOME_R(6.4)], [
  [1, UPRIGHT],
  [2, AHEAD, P(both(0.10, -0.10, 0.26), palms(0, -0.6, -1), fingers(-0.9, 0.2, 0.3), elbows(1, -0.4, 0)), 0.8],
  [3, P(own(-1, [0.12, -0.005, 0.54], [0, -1, 0], [0.8, -0.6, 0]), own(1, [0.12, -0.04, 0.18], [0, -1, 0.1], [1, 0.05, -0.6]), twist(1.0), { py: -0.1 })],
  [4, STILL],
  [5, P(OPEN_VEE, twist(-1.0), { hPitch: -0.14 }), P(WIDE, twist(-0.5)), 0.95],
  [7, STILL, P(WIDE, twist(-0.4)), 0.95],
], { manner: { over: 0.6 } });

// ---------- 腹背运动: sixteen counts to the left

const FLAT: Part = { pitch: 1.18, cPitch: 0.16, hPitch: -0.7, pz: -0.13, py: -0.03 };
gym("ff-bend-1", [STAY_R, L(0.1, "step", -0.36, 0, -0.3), HOME_L(6.1)], [
  [1, P(both(0.165, 0.0, 0.52), palms(0, 0, 1), fingers(0, 1, 0.1), elbows(0.8, -0.6, 0))],
  [3, P(WIDE, FLAT), undefined, 0.8],
  [5, P(CROSS_UP, { hPitch: -0.32 }), P(WIDE, { pitch: 0.4 }), 1.0],
  [7, UPRIGHT],
], { manner: { over: 0.1 } });
const TO_FLOOR: Part = P({ hR: [0.10, 0.02, 0.55], hL: [-0.10, 0.02, 0.55], pR: [-0.3, -1, 0.2], pL: [0.3, -1, 0.2], eR: [1, 0.2, 0], eL: [-1, 0.2, 0] }, { pitch: 1.24, cPitch: 0.52, hPitch: 0.2, pz: -0.16, py: -0.02 });
const HALF_DOWN: Part = P({ hR: [0.10, 0.06, 0.52], hL: [-0.10, 0.06, 0.52] }, palms(0, -1, 0.2), elbows(1, 0.2, 0), { pitch: 0.95, cPitch: 0.36, hPitch: 0.1, pz: -0.12, py: -0.01 });
gym("ff-bend-2", [STAY_R, STAY_L], keys(ATTENTION, 8, [
  [0.05, P(LOW_AHEAD, { py: -0.09 })],
  [0.55, P(both(0.30, -0.47, -0.10), palms(-0.8, 0, 0.3), elbows(0.4, 0, -1), { py: -0.05 })],
  [1.1, P(both(0.17, -0.20, 0.40), palms(0, -0.8, 0.5), elbows(0.8, -0.6, 0))],
  [1.6, P(TALL, palms(0, 0, 1), { hPitch: -0.14 })],
  [2 + THERE, TO_FLOOR],
  [3.3, TO_FLOOR],
  [3.75, HALF_DOWN],
  [4 + THERE, TO_FLOOR],
  [5.4, TO_FLOOR],
  [6 + THERE + 0.1, STILL],
  [7.5, STILL],
]));

// ---------- 跳跃运动

const TOG = { R: [0.075], L: [-0.075] } as const;
const WIDEN = { R: [0.28], L: [-0.28] } as const;
const HORSE = { R: [0.36, 0, 0.4], L: [-0.36, 0, -0.4], low: 0.13 } as const;
const CLAP_UP: Part = P({ hR: [0.026, 0.54, 0.09], hL: [-0.026, 0.54, 0.09] }, palms(-1, 0, 0), fingers(0, 1, 0.1), elbows(1, 0, -0.1));
jumping("ff-jump-1", [HORSE, { ...HORSE, stays: true }, TOG, { ...TOG, stays: true }, WIDEN, TOG, WIDEN, TOG], keys(ATTENTION, 8, [
  [0.06, PULLED],
  [1.5, PULLED],
  [2.06, WIDE],
  [3.55, WIDE],
  [4.06, CLAP_UP, "hit"],
  [4.35, CLAP_UP],
  [5.06, WIDE],
  [5.4, WIDE],
  [6.06, CLAP_UP, "hit"],
  [6.35, CLAP_UP],
  [7.06, WIDE],
  [7.5, WIDE],
]));
const LUNGE = (side: 1 | -1) => (side < 0 ? { R: [0.14, 0, -0.9], L: [-0.34, 0, -1.5], low: 0.10, face: -1.35 } : { R: [0.34, 0, 1.5], L: [-0.14, 0, 0.9], low: 0.10, face: 1.35 }) as import("./drill").Down;
const LUNGE_AHEAD = { R: [0.09, -0.22, 0.1], L: [-0.09, 0.26, -0.1], low: 0.09 } as const;
const HUNG: Part = P(both(0.10, 0.0, 0.25), palms(0, -0.4, -1), fingers(0, -1, 0.1), elbows(1, 0.25, 0));
jumping("ff-jump-2", [LUNGE_AHEAD, { ...LUNGE_AHEAD, stays: true }, TOG, { ...TOG, stays: true }, LUNGE(-1), TOG, LUNGE(1), TOG], keys(ATTENTION, 8, [
  [0.06, CLASP_FRONT],
  [1.5, CLASP_FRONT],
  [2.06, HUNG],
  [3.5, HUNG],
  [4.06, HIPS],
  [6.4, HIPS],
  [7.06, STILL],
  [7.5, STILL],
]));

// ---------- 整理运动: nine eights

gym("ff-calm-1", [STAY_R, L(0.1, "step", -0.30, 0, -0.2), R(1.1, "touch", -0.36, 0.16, -0.1), R(2.1, "step", 0.10, 0, 0.2), L(3.1, "touch", 0.16, 0.16, 0.1), ...march(5, "LRLR")], [
  [1, P(barArm(-1), stillArm(1))],
  [2, P(own(-1, [0.42, 0.42, 0.10], [0, 0, 1], [1, -0.3, -0.3]), stillArm(1), { hYaw: -0.3, hPitch: -0.1 })],
  [3, P(barArm(1), stillArm(-1))],
  [4, P(own(1, [0.42, 0.42, 0.10], [0, 0, 1], [1, -0.3, -0.3]), stillArm(-1), { hYaw: 0.3, hPitch: -0.1 })],
  [6, WIDE, undefined, 0.9],
  [8, STILL, undefined, 1.2],
], { manner: { over: 0.8 } });
gym("ff-calm-2", [R(0, "lean", 0.068, 0, 0.2), L(0.1, "step", -0.62, 0, -0.5), R(4.1, "lean", 0.068, 0, 0.5)], [
  [2, P(WIDE, { py: -0.16 }), undefined, 1.4],
  [6, P(HIPS, { py: -0.16 }), undefined, 1.4],
], { manner: { over: 0.8 } });
gym("ff-calm-3", [R(0, "lean", 0.068, 0, 0.3), L(0.1, "step", -0.42, 0, -0.8), R(2.1, "touch", 0.05, -0.05, -0.4), HOME_L(5.1), HOME_R(5.4)], keys(ATTENTION, 8, [
  [0.4, P(STILL, { py: -0.14 })],
  [1.6, P(both(0.36, -0.36, 0.2), palms(-0.4, 0, 1), elbows(0.8, -0.3, -0.5), { py: -0.1 })],
  [3.1, P(OPEN_VEE, { yaw: -0.3, cYaw: -0.4, hPitch: -0.18 })],
  [3.7, P(OPEN_VEE, { yaw: -0.3, cYaw: -0.4, hPitch: -0.18 })],
  [5.4, P(LOW_VEE)],
  [7.0, STILL],
  [7.5, STILL],
]), { manner: { over: 0.8 } });
gym("ff-calm-4", [STAY_R, STAY_L], keys(ATTENTION, 8, [
  [0, STILL],
  [1.8, P(WIDE, palms(0, -0.4, 1))],
  [3.2, P(OPEN_VEE, { hPitch: -0.22 })],
  [3.8, P(OPEN_VEE, { hPitch: -0.22 })],
  [5.6, P(WIDE, palms(0, -0.4, 1))],
  [7.2, STILL],
  [7.7, STILL],
]), {}, false);

void BAR;
export const DREAMS_FLY_ANIMS: Readonly<Record<string, MoveAnim>> = E;
