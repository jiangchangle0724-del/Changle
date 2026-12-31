// 第三套全国中小学生广播体操《舞动青春》, one of the secondary schools' two sets, every section of it, as its film dances
// it (looked at twice a count, 2026-12-31, the picture turned round as in a mirror: the counts, which foot, how high,
// which way the head goes). How a figure is written, and the positions they share: drill.ts.
//
// A section is sixteen counts to the left (two figures, one after the other), the same to the right, and all of it
// again (songs.ts). In some the second figure goes on from where the first one ends, the feet still apart
// (`joins`, FROM and END in drill.ts).
import {
  AHEAD, BAR, CLASP_FRONT, CLASP_UP, CROSS_FACE, CROSS_LOW, CROSS_UP, END, FROM, HIPS, HOME_L, HOME_R, KNEES, LOW_AHEAD, LOW_VEE, STAY_L, STAY_R, STILL, TALL, UPRIGHT, VEE, WIDE,
  barArm, drilled, exercises, film, from, hipArm, march, open, own, sideArm, slant, slants, stillArm, swingUp, turned, upArm,
} from "./drill";
import { L, R } from "./footwork";
import { P, both, elbows, fingers, meet, palms, type MoveAnim } from "./kit";
import type { Part, V3 } from "./pose";

const { E, gym, jumping } = exercises();

const WIDE_OPEN = open(WIDE);
/** the arms a little under level */
const UNDER: Part = open(both(0.66, -0.27, 0.05));

// ---------- 预备节

gym("wd-ready-1", [STAY_R, STAY_L, ...march(5, "LRLR")], film(
  [1, STILL], [1.5, open(LOW_VEE)], [2, WIDE_OPEN], [2.5, open(VEE)], [3, P(CROSS_UP, { hPitch: -0.06 })], [3.5, open(both(0.33, 0.52, 0.05))], [4, P(CROSS_UP, { hPitch: -0.06 }), 4.35],
  [5, open(VEE)], [6, WIDE_OPEN], [6.5, open(LOW_VEE)], [7, STILL, 8.3],
));
const LEFT_OUT: Part = P(sideArm(-1), barArm(1));
gym("wd-ready-2", [STAY_R, L(0.1, "step", -0.44, 0, -0.35), HOME_L(5.99)], film(
  [1, LEFT_OUT, 2.2], [2.75, P(LEFT_OUT, { hYaw: -1.1 }), 3.2], [3.75, LEFT_OUT, 4.05],
  [4.5, P(slant(-1, 40), own(1, [0.34, 0.12, 0.40], [-0.4, -0.4, 1], [1, -0.4, 0]))],
  [5, P(own(-1, [0.24, 0.52, 0.08], [-0.3, 0, 1], [1, 0, -0.2]), own(1, [0.27, 0.50, 0.12], [-0.3, 0, 1], [1, 0, -0.2]), { hPitch: -0.06 })],
  [5.5, P(own(-1, [-0.20, 0.10, 0.42], [0, -0.6, 1], [1, -0.4, 0.2]), own(1, [0.70, 0.06, 0.12], [0, -0.4, 1], [0.2, -0.4, -1]), { cYaw: 0.18, hYaw: 0.16 })],
  [6, P(own(-1, [0.06, -0.38, 0.33], [-0.4, -0.6, 0.5], [0.9, -0.4, -0.3]), own(1, [0.46, -0.42, 0.07], [-0.5, 0, 1], [0.5, -0.2, -1]), { cYaw: 0.06 })],
  [6.5, STILL, 8.3],
), { manner: { over: 0.1 } });

// ---------- 伸展运动

const TOE_L = (at: number) => L(at, "touch", -0.52, 0.02, -0.5);
const TOE_R = (at: number) => R(at, "touch", 0.52, 0.02, 0.5);
gym("wd-stretch-1", [STAY_R, TOE_L(0.1), HOME_L(1.99), TOE_R(4.0), HOME_R(5.0), TOE_L(6.0), HOME_L(7.0)], film(
  [1, P(upArm(-1), stillArm(1), KNEES(0.10)), 1.75], [2.25, P(slant(-1, 5), stillArm(1), KNEES(0.02))], [2.8, STILL, 3.9],
  [4.45, P(slant(1, 0), stillArm(-1), KNEES(0.03))], [5, P(upArm(1), stillArm(-1), KNEES(0.10)), 5.2], [5.6, P(slant(1, 0), stillArm(-1), KNEES(0.02))], [6.05, STILL, 6.25],
  [7, P(sideArm(-1), stillArm(1), KNEES(0.10), { hYaw: -0.85 }), 7.3], [8, STILL, 8.35],
));
gym("wd-stretch-2", [STAY_R, L(0.1, "step", -0.44, 0, -0.35), HOME_L(5.99)], film(
  [1, BAR, 2.15], [3, P(VEE, { hPitch: -0.24 }), 3.4], [4, WIDE_OPEN], [4.5, P(both(0.24, -0.42, 0.30), palms(-0.4, 0, 0.8), elbows(0.7, -0.3, -0.7))], [5, CROSS_FACE],
  [5.5, open(both(0.24, 0.53, 0.06))], [6, WIDE_OPEN], [6.5, open(LOW_VEE)], [7, STILL, 8.35],
), { manner: { over: 0.1 } });

// ---------- 扩胸运动

/** straight out in front, the left hand on the right one */
const STACKED_FRONT: Part = P({ hR: [0.045, -0.035, 0.52], hL: [-0.045, 0.012, 0.525], pR: [0, -1, 0], pL: [0, -1, 0], eR: [0.8, -0.6, 0], eL: [-0.8, -0.6, 0] }, fingers(-0.4, 0, 1));
const PULLED: Part = P(both(0.27, -0.03, 0.13), palms(0, -1, 0), elbows(1, 0.05, -0.9), { cPitch: -0.08 });
gym("wd-chest-1", [STAY_R, TOE_L(0.1), HOME_L(1.99), TOE_R(3.99), HOME_R(4.99)], film(
  [1, P(STACKED_FRONT, KNEES(0.10)), 1.7], [2.1, P(LOW_AHEAD, KNEES(0.02))], [2.6, STILL, 3.75],
  [4.3, P(open(LOW_VEE), KNEES(0.03))], [5, P(WIDE, KNEES(0.09)), 5.2], [6, STACKED_FRONT, 6.2], [7, P(PULLED, KNEES(0.10)), 7.25], [8, AHEAD, 8.4],
));
/** the left arm up, the right one down: a K, seen from the side. Thrown back, and let come forward again */
const KAY: Part = P(own(-1, [0.21, 0.54, -0.04], [-1, 0, 0], [1, 0, -0.3]), own(1, [0.26, -0.49, -0.13], [-1, 0, 0], [0.4, 0, -1]), { cPitch: -0.09 });
const KAY_EASY: Part = P(own(-1, [0.17, 0.48, 0.25], [-1, 0, 0], [1, 0, -0.2]), own(1, [0.20, -0.47, 0.22], [-1, 0, 0], [0.6, -0.4, -0.8]));
gym("wd-chest-2", [STAY_R, STAY_L, L(4.05, "knee", -0.045, 0.15, -0.15, 0.44), HOME_L(5.0)], film(
  [1, P(KAY, KNEES(0.09)), 1.3], [2, KAY_EASY, 2.15], [3, P(KAY, KNEES(0.09)), 3.3], [4, AHEAD, 4.25],
  [5, P(sideArm(-1), own(1, [0.06, -0.03, 0.17], [0, -1, 0.1], [1, 0.05, -0.5]), KNEES(0.03), { hYaw: -0.9 }), 5.3], [6, AHEAD, 6.2], [6.55, P(LOW_AHEAD)], [7, STILL, 8.35],
));

// ---------- 踢腿运动

const ARMS_BACK: Part = P(both(0.30, -0.47, -0.10), palms(-0.8, 0, 0.3), elbows(0.4, 0, -1));
const FISTS_UP: Part = P(both(0.20, 0.55, 0.04), palms(-1, 0, 0), elbows(1, 0, -0.2));
gym("wd-kick-1", [R(7.42, "lean", 0.075, 0, 0.12), L(0.1, "step", -0.075, 0.44, -0.08), R(2.1, "knee", 0.075, 0.60, 0.04, 0.36), R(3.05, "step", 0.075, 0, 0.12), R(4.0, "kick", 0.10, 0.34, 0.05, 0.70), R(5.5, "step", 0.075, 0, 0.12), HOME_L(7.0)], film(
  [1, P(FISTS_UP, KNEES(0.12)), 2.1], [2.6, P(both(0.14, 0.30, 0.24), palms(-1, 0, 0.1), elbows(0.7, -0.6, 0.2), KNEES(0.02))], [3, P(UPRIGHT, { cPitch: 0.08 }), 3.1],
  [3.5, P(FISTS_UP, KNEES(0.07))], [4, P(both(0.27, 0.52, 0.04), palms(-1, 0, 0), elbows(1, 0, -0.2), KNEES(0.09))], [4.55, P(UNDER, palms(0, -1, 0))], [5, P(ARMS_BACK, { cPitch: 0.06 }), 5.4],
  [6, P(slants(-22, -0.02), palms(0, -1, 0.1), KNEES(0.05))], [6.5, P(WIDE, KNEES(0.07)), 6.7], [7.1, P(slants(-35), palms(0, -1, 0.1), KNEES(0.02))], [7.6, STILL, 7.75],
), { manner: { over: 0.45 }, legs: swingUp(1, 3.46, 4.12, 5.12, 116) });
const CROSSED_CHEST: Part = P({ hR: [-0.13, 0.0, 0.215], hL: [0.13, -0.03, 0.265], pR: [0, 0, -1], pL: [0, 0, -1], eR: [1, -0.6, 0.1], eL: [-1, -0.6, 0.1] }, fingers(-0.7, 0.7, -0.1));
const ON_KNEES: Part = P(both(0.30, -0.47, 0.22), palms(-0.2, -1, -0.1), fingers(-0.4, -0.6, 0.7), elbows(1, 0.1, -0.35), { py: -0.25, pitch: 0.34, cPitch: 0.08, hPitch: -0.3, pz: -0.09 });
gym("wd-kick-2", [STAY_R, L(0.1, "step", -0.54, 0, -0.55), HOME_L(1.75), L(4.0, "step", 0.07, 0.24, -0.12), R(4.99, "kick", 0.42, 0.06, 0.5, 0.70), R(6.1, "step", 0.075, -0.03, 0.16), HOME_L(7.0)], film(
  [0.55, P(CROSS_LOW, KNEES(0.08))], [1, ON_KNEES, 1.95, "snap"], [2.55, STILL, 3.6], [4.15, P(CROSSED_CHEST, both(-0.06, -0.10, 0.25))], [4.55, CROSSED_CHEST, 4.7], [5.05, open(LOW_VEE)], [5.5, WIDE, 7.1], [7.55, slants(-28)], [8, STILL, 8.1],
), { manner: { over: 0.6 }, legs: swingUp(1, 4.45, 5.12, 6.08, 110, 1) });

// ---------- 体侧运动: sixteen counts to the left, the feet apart from the third to the fourteenth

/** upright between the two leans */
const BETWEEN_LEANS: Part = P(slant(-1, 25), slant(1, -40));
gym("wd-side-1", [L(0.1, "step", -0.12, 0.17, -0.12), R(2.05, "step", 0.38, 0.15, 0.3), L(4.0, "knee", 0.10, 0.25, -0.15, 0.44), L(5.1, "step", -0.14, 0.15, -0.3), HOME_R(7.98)], film(
  [1, P(TALL, { hPitch: -0.1 }), 1.75], [2.1, open(VEE)], [2.6, WIDE, 3.6], [4.1, P(slant(1, 35), slant(-1, -30))], [4.55, P(upArm(1), stillArm(-1)), 4.95],
  [5.6, P(slant(1, 5), slant(-1, -10))], [6.15, P(own(-1, [0.40, 0.46, 0.05], [-0.6, -0.2, 0.8], [1, 0.2, -0.2]), own(1, [0.30, -0.36, 0.08], [-1, 0, 0], [1, 0, -0.35]), { roll: -0.05, cRoll: -0.14 })],
  [7, P(hipArm(1), own(-1, [0.05, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), { roll: -0.20, cRoll: -0.60, hRoll: -0.12, hYaw: 0.08 }), 7.6], [8.2, P(BETWEEN_LEANS, { roll: -0.04, cRoll: -0.12 })],
), { manner: { over: 0.35 } });
/** bent to the left till the arms are one line up and down: that hand by the shin, eyes on the other one */
const LINE_UP = (k: number): Part => P(own(-1, [0.60, -0.34 - 0.02 * k, 0.07], [0, 0, 1], [0.6, -0.4, -1]), own(1, [0.60, 0.35, 0.02], [0, 0, 1], [0.6, -0.4, -1]), { roll: 0.22 * k, cRoll: 0.66 * k, hYaw: 0.62 * k, hPitch: -0.24 * k, hRoll: -0.1 * k });
gym("wd-side-2", [R(0, "lean", 0.38, 0.15, 0.3), L(0, "lean", -0.14, 0.15, -0.3), HOME_R(5.99), HOME_L(6.4)], film(
  [FROM, BETWEEN_LEANS], [1.6, P(slant(-1, -30), slant(1, 5), { roll: 0.05, cRoll: 0.14, hYaw: 0.35 })], [2.7, LINE_UP(1), 3.75], [4.3, LINE_UP(0.4)], [5, WIDE, 5.7], [6.1, open(UNDER)], [6.8, STILL, END],
), { manner: { over: 0.2 }, joins: true });

// ---------- 体转运动: sixteen counts to the left

const TO_LEFT = (a: number): Part => P(sideArm(-1), barArm(1), turned(-a), { hYaw: -0.62 * a });
const RIGHT_AHEAD = own(1, [0.10, 0.0, 0.54], [0, -1, 0], [0.8, -0.6, 0]);
gym("wd-twist-1", [STAY_R, L(2.0, "step", -0.42, 0, -0.35), HOME_L(7.98)], film(
  [1.05, P(HIPS, KNEES(0.10)), 1.4], [1.95, HIPS, 2.05], [2.5, P(both(0.40, -0.34, 0.26), palms(-0.5, -0.4, 0.6), elbows(0.7, -0.3, -0.7))], [3, CLASP_FRONT, 4.1],
  [4.8, P(barArm(-1), RIGHT_AHEAD, turned(-0.7)), 5.1], [5.7, P(barArm(-1), own(1, [0.52, 0.0, 0.40], [0, -1, 0], [0.6, -0.6, -0.4]), turned(0.05))], [6.6, P(barArm(-1), sideArm(1), turned(1.05), { hYaw: 0.7 }), 7.3],
  [8, P(own(-1, [0.62, 0.0, 0.30], [0, -1, 0], [0.4, -0.5, -0.7]), barArm(1), turned(-0.05))],
), { manner: { over: 0.1 } });
gym("wd-twist-2", [STAY_R, L(0, "lean", -0.42, 0, -0.35), HOME_L(5.99)], film(
  [FROM, TO_LEFT(0.85)], [1.15, TO_LEFT(1.0), 1.45], [2.05, TO_LEFT(0.65)], [2.8, TO_LEFT(1.12), 3.25], [3.7, P(slant(-1, -20), own(1, [0.26, -0.36, 0.24], [-0.4, 0, 1], [0.8, -0.3, -0.6]), turned(-0.35))],
  [4.1, P(UNDER)], [4.55, P(open(VEE), { hPitch: -0.2 })], [5, P(CROSS_UP, { hPitch: -0.24 }), 5.3], [5.7, open(VEE)], [6.1, WIDE_OPEN], [6.55, open(LOW_VEE)], [7, STILL, END],
), { manner: { over: 0.1 }, joins: true });

// ---------- 腹背运动: sixteen counts to the left

const BEHIND_HEAD = own(-1, [0.13, 0.15, -0.06], [-0.3, 0.1, 1], [1, 0.35, 0.3]);
/** bent right over: the fingertips of `side`'s hand by the other foot's toes; the other arm as given */
const TO_TOES = (side: 1 | -1, other: Part): Part =>
  P(own(side, [0.28, -0.02, 0.545], [-0.3, -1, 0.2], [1, 0.2, 0]), other, { yaw: -0.45 * side, pitch: 1.2, cPitch: 0.45, cYaw: -0.65 * side, hPitch: 0.1, pz: -0.14, py: -0.03 });
/** the left arm straight up over it */
const LEFT_OVER = own(-1, [0.50, 0.04, -0.46], [-0.4, 0, -1], [0.2, 1, 0.3]);
/** from one foot's toes to the other's: half up, that arm out to its side */
const OVER_THERE: Part = P(own(-1, [0.62, 0.0, 0.26], [0, -0.6, -1], [0.2, 0.6, 0.6]), own(1, [0.08, -0.20, 0.46], [-0.4, -1, 0.1], [1, 0.1, -0.2]), { pitch: 0.86, cPitch: 0.34, hPitch: 0.05, pz: -0.11, py: -0.02 });
gym("wd-bend-1", [STAY_R, L(1.99, "step", -0.46, 0, -0.4), HOME_L(7.98)], film(
  [1, P(CLASP_UP, { hPitch: -0.14 }), 2.1], [2.6, P(own(-1, [0.20, 0.42, 0.10], [-0.6, 0, 1], [1, 0.2, 0.2]), own(1, [0.16, 0.50, 0.22], [-0.4, -0.6, 0.4], [1, 0, -0.1]), turned(-0.5))],
  [3, P(BEHIND_HEAD, own(1, [0.15, 0.36, 0.41], [0, -1, 0.2], [1, -0.2, 0]), turned(-0.85), { cPitch: -0.10, hPitch: -0.08 }), 3.55],
  [4.1, P(both(0.16, -0.06, 0.26), palms(0, -1, 0.1), elbows(1, -0.1, 0), turned(-0.1))], [4.6, HIPS, 5.7], [6.1, P(hipArm(1), own(-1, [0.12, -0.36, 0.36], [-0.5, -0.8, 0.2], [0.9, -0.2, -0.3]), { yaw: 0.2, pitch: 0.42, cPitch: 0.2, cYaw: 0.4, pz: -0.05 })],
  [6.65, TO_TOES(-1, hipArm(1)), 7.4], [8, OVER_THERE],
), { manner: { over: 0.1 } });
const TO_FLOOR: Part = P({ hR: [0.10, 0.02, 0.55], hL: [-0.10, 0.02, 0.55], pR: [-0.3, -1, 0.2], pL: [0.3, -1, 0.2], eR: [1, 0.2, 0], eL: [-1, 0.2, 0] }, { pitch: 1.22, cPitch: 0.5, hPitch: 0.2, pz: -0.16, py: -0.04 });
const SQUAT: Part = P(both(0.185, -0.40, 0.30), palms(-0.3, -1, 0), fingers(-0.8, -0.3, 0.6), elbows(1, 0.1, 0.1), { py: -0.42, pitch: 0.42, cPitch: 0.06, hPitch: -0.34, pz: -0.08 });
gym("wd-bend-2", [STAY_R, L(0, "lean", -0.46, 0, -0.4), HOME_L(3.1)], film(
  [FROM, TO_TOES(1, own(-1, [0.60, 0.04, -0.34], [-0.4, 0, -1], [0.2, 1, 0.3]))], [1, TO_TOES(1, LEFT_OVER), 1.45], [2.15, P(both(0.34, 0.0, 0.46), palms(-0.2, -1, 0.2), elbows(1, 0.2, 0), { pitch: 0.98, cPitch: 0.40, hPitch: 0.14, pz: -0.13, py: -0.03 })],
  [2.65, TO_FLOOR, 3.25], [4.1, P(both(0.21, -0.38, 0.30), palms(-0.2, -1, 0), elbows(1, 0.1, 0), { py: -0.16, pitch: 0.62, cPitch: 0.16, hPitch: -0.2, pz: -0.10 })], [4.75, SQUAT, 5.6], [6.7, STILL, END],
), { manner: { over: 0.1 }, joins: true });

// ---------- 跳跃运动

const LUNGE_L = { R: [0.30, -0.18, 0.1], L: [-0.30, 0.24, -0.8], low: 0.05, to: [-0.10, 0.07], face: -0.55 } as const;
const TOG = { R: [0.075], L: [-0.075] } as const;
const HORSE = { R: [0.38, 0, 0.45], L: [-0.38, 0, -0.45], low: 0.13 } as const;
const CLAP_UP: Part = P({ hR: [0.032, 0.566, 0.09], hL: [-0.032, 0.566, 0.09] }, palms(-1, 0, 0), fingers(0.1, 1, 0.1), elbows(1, 0, -0.1));
jumping("wd-jump-1", [LUNGE_L, TOG, LUNGE_L, TOG, TOG, TOG, HORSE, TOG], drilled([
  [0.06, BAR], [0.36, BAR], [0.72, P(both(0.30, -0.44, 0.10), palms(-0.8, 0, 0.4), elbows(0.6, 0, -0.9))], [1.06, open(LOW_VEE)], [1.3, open(LOW_VEE)], ...meet(2.06, CLAP_UP, 0.16), [2.32, CLAP_UP], [2.44, P(CLAP_UP, both(0.12, 0.56, 0.08))],
  [2.76, WIDE], [3.06, STILL], [3.34, STILL], [3.74, BAR], [5.32, BAR], [5.64, open(both(0.40, 0.50, 0.05))], [6.06, P(VEE, { hPitch: -0.1 })], [6.36, VEE], [6.74, open(LOW_VEE)], [7.06, STILL], [7.5, STILL],
]));
jumping("wd-jump-2", [{ R: [0.05], L: [-0.05], up: 1 }, { R: [0.05], L: [-0.05], up: -1 }, { R: [0.05], L: [-0.05], up: 1 }, TOG, HORSE, { ...HORSE, stays: true }, TOG, { ...TOG, stays: true }], drilled([
  [0.06, UPRIGHT], [0.38, UPRIGHT], [0.74, STILL], [1.06, P(LOW_VEE, palms(-0.8, 0, 0.3))], [1.36, P(LOW_VEE, palms(-0.8, 0, 0.3))], [2.06, WIDE], [2.38, WIDE], [2.74, open(LOW_VEE)],
  [3.06, P(CROSS_LOW, both(-0.04, -0.24, 0.32))], [3.3, P(CROSS_LOW, both(-0.04, -0.22, 0.33))], [3.7, open(both(0.24, 0.53, 0.06))], [4.12, WIDE], [5.35, WIDE], [5.74, open(LOW_VEE)], [6.08, STILL], [7.5, STILL],
]));

// ---------- 整理运动

gym("wd-calm-1", march(1, "LRLRLRLR"), film(
  [1, STILL], [2, open(LOW_VEE)], [3, WIDE_OPEN], [4, open(VEE), 4.2], [5, WIDE_OPEN], [5.55, open(LOW_VEE)], [6, P(both(0.36, -0.36, 0.12), palms(-0.4, -0.6, 0.4), elbows(1, 0.2, -0.3))],
  [6.5, P(both(0.10, -0.06, 0.27), palms(0, -1, 0.1), elbows(1, -0.1, 0))], [7, P(both(0.60, 0.05, 0.19), palms(0, 0.3, 1), fingers(0.9, 0.35, 0.3), elbows(0.7, -1, -0.2))], [7.5, open(both(0.54, -0.38, 0.08))], [8, STILL, 8.4],
));
gym("wd-calm-2", [STAY_R, L(0.1, "step", -0.068, 0.24, -0.14), R(1.1, "touch", 0.068, 0.20, 0.14), R(2.1, "step", 0.068, -0.02, 0.16), L(3.1, "touch", -0.068, 0.03, -0.14), ...march(5, "RLRL")], film(
  [1, STILL, 1.1], [2, AHEAD, 2.15], [2.75, LOW_AHEAD], [3.1, P(both(0.27, -0.50, 0.06), palms(-0.9, 0, 0.3), elbows(0.5, 0, -1))], [3.5, open(LOW_VEE)], [4, WIDE, 4.6], [5.3, open(UNDER)], [6, open(both(0.40, -0.47, 0.07))], [7, STILL, 8.35],
));
const LACED_LOW: Part = P({ hR: [0.035, 0.0, 0.54], hL: [-0.035, 0.0, 0.54] }, palms(0, -1, 0.2), fingers(-1, 0, 0.2), elbows(1, 0.2, 0), { pitch: 1.22, cPitch: 0.62, hPitch: 0.05, pz: -0.15, py: -0.04 });
const LACED_UP: Part = P({ hR: [0.05, 0.545, 0.05], hL: [-0.05, 0.545, 0.05] }, palms(0, 1, 0.05), fingers(-1, 0.1, 0.1), elbows(1, 0, -0.2));
const LACED_AHEAD = (y: number, z: number): Part => P({ hR: [0.05, y, z], hL: [-0.05, y, z] }, palms(0, -0.4, 1), fingers(-1, 0, 0.1), elbows(1, -0.3, 0));
/** (turned to the left from the third count on, and still a little at the end) */
const TURN_AWAY = 1.05;
gym("wd-calm-3", [R(2.0, "step", 0.34, -0.02, 0.1), L(2.15, "swivel", -0.068, 0.02, -1.0), L(7.85, "swivel", -0.068, 0, -0.16), HOME_R(7.98)], film(
  [1, WIDE, 2.05], [3, CLASP_FRONT, 3.6], [4.15, P(LACED_AHEAD(-0.10, 0.30), { pitch: 0.28, cPitch: 0.1 })], [5, LACED_LOW, 5.6], [6.1, P(LACED_AHEAD(0.16, 0.50), { pitch: 0.72, cPitch: 0.22, hPitch: -0.1, pz: -0.09, py: -0.02 })],
  [6.7, P(LACED_AHEAD(0.42, 0.34), { pitch: 0.2, cPitch: 0.06 })], [7.15, P(LACED_UP, { hPitch: -0.12 }), 8.2],
), { manner: { over: 0.1 }, face: (q) => -TURN_AWAY * from(q, 1.45, 2.35) + (TURN_AWAY - 0.4) * from(q, 6.0, 7.3) + 0.4 * from(q, 7.4, 7.99) });
/** the left arm up, the other on its way down in front, eyes going with it */
const ONE_DOWN = (h: V3, look: number): Part => P(own(-1, [0.25, 0.53, 0.04], [-0.6, 0, 0.8], [1, 0, -0.2]), own(1, h, [-0.8, -0.3, 0.2], [0.7, -0.4, -0.6]), { hPitch: look });
gym("wd-calm-4", [R(0, "lean", 0.34, -0.02, 0.1), L(0, "lean", -0.068, 0.02, -1.0), L(4.6, "swivel", -0.068, 0.01, -0.2), L(5.7, "step", -0.068, 0, -0.16), HOME_R(5.85)], film(
  [FROM, P(both(0.12, 0.55, 0.06), palms(-0.8, 0.2, 0.4), elbows(1, 0, -0.2))], [1.4, ONE_DOWN([0.12, 0.26, 0.44], 0)], [2, ONE_DOWN([0.12, -0.08, 0.53], 0.14)], [2.7, ONE_DOWN([0.12, -0.40, 0.36], 0.30), 3.8],
  [4.6, P(slant(-1, 62), stillArm(1), { hYaw: -0.2, hPitch: 0.02 })], [5.1, P(slant(-1, 38), stillArm(1), { hYaw: -0.55, hPitch: -0.06 })], [5.6, P(slant(-1, 5), stillArm(1), { hYaw: -0.45 })], [6.2, P(slant(-1, -35), stillArm(1), { hYaw: -0.15 })], [7, STILL, END],
), { manner: { over: 0.1 }, joins: true, face: (q) => -0.4 * (1 - from(q, 3.2, 4.8)) });

export const DANCING_YOUTH_ANIMS: Readonly<Record<string, MoveAnim>> = E;
