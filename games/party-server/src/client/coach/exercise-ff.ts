// 第三套全国中小学生广播体操《放飞理想》, the other of the secondary schools' two sets, every section of it, as its film
// dances it (looked at twice a count, 2026-12-31, the picture turned round as in a mirror: the counts, which foot, how
// high, which way the head goes). How a figure is written, and the positions they share: drill.ts.
//
// A section is sixteen counts to the left (two figures, one after the other), the same to the right, and all of it again
// (songs.ts); the cool-down is nine eights. Two figures go on from the one before them (`joins`), the feet still apart.
import {
  AHEAD, BAR, CLASP_FRONT, CROSS_FACE, CROSS_UP, END, FROM, HIPS, HOME_L, HOME_R, KNEES, LOW_AHEAD, LOW_VEE, STAY_L, STAY_R, STILL, TALL, VEE, WIDE,
  barArm, drilled, exercises, film, from, hipArm, march, open, own, sideArm, slant, slants, stillArm, swingUp, turned, twist, upArm, type Down,
} from "./drill";
import { L, R } from "./footwork";
import { P, both, elbows, fingers, palms, type MoveAnim } from "./kit";
import type { Part, V3 } from "./pose";

const { E, gym, jumping } = exercises();

const WIDE_OPEN = open(WIDE);
/** the elbows level and out, the fists in front of the shoulders, pulled back a little */
const PULLED: Part = P(both(0.17, -0.025, 0.175), palms(0, -1, 0), elbows(1, 0.05, -0.75), { cPitch: -0.06 });
/** one arm bent in front of the chest, the other straight out, both pulled back */
const OPEN_TO = (side: 1 | -1): Part => P(barArm(-side as 1 | -1), own(side, [0.72, 0.01, -0.08], [0, -1, 0], [0.1, -0.4, -1]), { cPitch: -0.04 });
/** half way there */
const OPENING_TO = (side: 1 | -1): Part => P(barArm(-side as 1 | -1), own(side, [0.48, 0.0, 0.44], [0, -1, 0], [0.6, -0.6, -0.4]));
const ARMS_BACK: Part = P(both(0.31, -0.45, -0.13), palms(-0.8, 0, 0.3), elbows(0.4, 0, -1));
/** the hands laced or laid together, their backs to the face: this high, that far out */
const TOGETHER = (y: number, z: number, pa: V3 = [0, -1, 0.2]): Part => P({ hR: [0.045, y, z], hL: [-0.045, y - 0.012, z - 0.012], pR: pa, pL: pa }, fingers(-1, 0, 0.35), elbows(1, -0.15, -0.1));

// ---------- 预备节: sixteen counts to the left, sixteen to the right

/** the arms folded level in front of the shoulders, the right one on top */
const FOLDED: Part = P({ hR: [-0.115, 0.015, 0.25], hL: [0.115, -0.045, 0.222], pR: [0, -1, 0.1], pL: [0, -1, 0.1], eR: [1, 0.05, 0.1], eL: [-1, 0.05, 0.1] });
/** on their way down from there, the head too */
const UNFOLDING: Part = P({ hR: [-0.10, -0.10, 0.25], hL: [0.10, -0.145, 0.235], pR: [0, -1, 0], pL: [0, -1, 0], eR: [1, 0.1, 0], eL: [-1, 0.1, 0] }, { hPitch: 0.12, py: -0.03 });
gym("ff-ready-1", [STAY_R, L(4.1, "step", -0.50, 0, -0.4), HOME_L(7.98)], film(
  [1, STILL, 1.3], [2, open(slants(-32))], [2.5, open(slants(4))], [3, open(slants(42))], [3.5, open(both(0.34, 0.52, 0.05))], [4, P(both(0.20, 0.55, 0.04), palms(-1, 0, 0.3), elbows(1, 0, -0.2), { hPitch: -0.2 }), 4.4],
  [5, P(CROSS_UP, { hPitch: -0.06 })], [5.5, P({ hR: [-0.09, 0.27, 0.24], hL: [0.09, 0.24, 0.275], pR: [-0.2, -0.3, 1], pL: [0.2, -0.3, 1], eR: [1, 0.1, 0], eL: [-1, 0.1, 0] })], [6, FOLDED, 8.05],
), { manner: { over: 0.1 } });
const PRESSED = (y: number, z: number): Part => P({ hR: [0.035, y, z], hL: [-0.035, y - 0.02, z - 0.01], pR: [0, -1, 0.2], pL: [0, -1, 0.2], eR: [1, -0.1, -0.2], eL: [-1, -0.1, -0.2] }, fingers(-0.8, 0, 0.6));
gym("ff-ready-2", [STAY_R, L(0, "lean", -0.50, 0, -0.4), HOME_L(5.05)], film(
  [FROM, UNFOLDING], [1, P(PRESSED(-0.24, 0.23), { py: -0.10, cPitch: 0.08, hPitch: 0.34 })], [1.5, P(PRESSED(-0.40, 0.27), { py: -0.18, cPitch: 0.10, hPitch: 0.36 }), 1.7], [2.1, P(TOGETHER(-0.22, 0.44), { py: -0.17, hPitch: 0.1 })],
  [2.55, P(TOGETHER(0.06, 0.52), { py: -0.10 })], [3, P(TOGETHER(0.53, 0.10, [0, 1, 0.1]), { hPitch: -0.05 })], [3.5, P(TOGETHER(0.55, 0.05, [0, 1, 0.05]), { hPitch: -0.16 }), 4.1],
  [4.55, open(both(0.30, 0.52, 0.05))], [5, open(slants(40))], [5.5, WIDE_OPEN], [6, open(slants(-40))], [6.5, open(slants(-64))], [7, STILL, END],
), { manner: { over: 0.1 }, joins: true });

// ---------- 伸展运动

/** a strong man's arms: level to the elbows, the fists up */
const STRONG: Part = P(both(0.465, 0.265, 0.03), palms(-1, 0, 0.15), elbows(1, -0.95, -0.1));
gym("ff-stretch-1", [STAY_R, L(0.1, "step", -0.068, 0.27, -0.12), HOME_L(4.05)], film(
  [1, P(open(VEE), { hPitch: -0.2 }), 1.6], [2, P(both(0.22, 0.52, 0.12), palms(-0.4, 0, 1), elbows(1, 0, -0.1))], [2.5, CROSS_FACE], [3, open(LOW_VEE)], [3.5, open(VEE)], [4, P(TALL, { hPitch: -0.2 }), 4.25],
  [4.6, P(both(0.36, 0.44, 0.04), palms(-1, 0, 0.3), elbows(1, -0.3, -0.1), KNEES(0.05))], [5, P(STRONG, { py: -0.17, pitch: 0.10, hPitch: -0.08 }), 5.55], [6, P(slants(14), KNEES(0.04))], [6.5, open(slants(-38))], [7, STILL, 8.3],
), { manner: { over: 0.7 } });
/** the right arm swings down and up ahead of a body that turns; the left one stays out, behind it by then */
const SWINGS = (h: V3): Part => P(own(1, h, [-0.6, -0.4, 0.6], [0.7, -0.2, -0.8]), own(-1, [0.52, 0.03, -0.42], [0, -1, 0], [0.2, -0.6, -0.8]));
gym("ff-stretch-2", [STAY_R, L(0.1, "touch", -0.5, 0.02, -0.45), L(1.72, "step", -0.42, 0, -1.4), R(1.76, "touch", 0.068, 0, -1.2), R(3.72, "swivel", 0.068, 0, 0.16), L(3.99, "touch", -0.5, 0.02, -0.45), HOME_L(5.99)], film(
  [1, WIDE_OPEN, 1.15], [1.55, open(slants(-24))], [2, P(own(1, [0.26, -0.50, 0.16], [-0.8, 0, 0.5], [0.7, -0.2, -0.8]), own(-1, [0.50, -0.38, -0.10], [0, -1, 0], [0.4, -0.2, -1]))], [2.5, SWINGS([0.17, 0.22, 0.48])],
  [3, P(SWINGS([0.17, 0.55, 0.03]), { hPitch: -0.08 }), 3.3], [3.65, SWINGS([0.18, 0.18, 0.49])], [4.05, P(both(0.28, -0.48, 0.10), palms(-0.8, 0, 0.4), elbows(0.7, -0.2, -0.8))], [4.5, open(slants(-24))], [5, WIDE_OPEN, 5.45],
  [6, open(slants(-40))], [6.8, STILL, 8.3],
), { manner: { over: 0.7 }, face: (q) => -1.35 * (from(q, 0.95, 1.75) - from(q, 3.0, 3.85)) });

// ---------- 扩胸运动

/** both arms wide and back, the palms up, the chest out */
const FLUNG: Part = P(both(0.66, 0.03, -0.24), palms(0, 1, 0.35), elbows(0.1, -1, -0.5), { cPitch: -0.13, hPitch: -0.06, py: -0.13 });
gym("ff-chest-1", [STAY_R, L(0.1, "step", -0.58, 0, -0.4), R(3.72, "swivel", 0.13, 0, -0.85), L(3.99, "swivel", -0.66, 0.02, -1.5), R(5.71, "swivel", 0.068, 0, 0.16), L(5.9, "swivel", -0.58, 0, -0.4), HOME_L(6.72)], film(
  [1, P(CLASP_FRONT, twist(0.62)), 1.7], [2.1, P(OPENING_TO(1), twist(0.25))], [2.55, OPEN_TO(1), 3.1], [3.55, AHEAD], [4, P(both(0.36, 0.0, 0.50), palms(0, -0.6, 0.6), elbows(0.7, -0.7, -0.2), KNEES(0.05))], [4.5, FLUNG, 5.55],
  [6, P(both(0.56, 0.02, 0.36), palms(0, -0.4, 0.8), elbows(0.5, -0.8, -0.4), KNEES(0.05))], [6.5, AHEAD], [7, LOW_AHEAD], [7.45, STILL, 8.1],
), { manner: { over: 0.4 }, face: (q) => -1.3 * (from(q, 3.05, 3.8) - from(q, 5.0, 5.75)) });
const CROSSED_AHEAD: Part = P({ hR: [-0.06, -0.03, 0.50], hL: [0.06, 0.01, 0.50] }, palms(0, -1, 0), elbows(0.9, -0.5, 0));
gym("ff-chest-2", [STAY_R, L(2.05, "step", -0.075, 0.42, -0.1), HOME_L(6.1)], film(
  [1, P(PULLED, KNEES(0.10)), 1.45], [2, AHEAD, 2.1], [2.55, P(OPENING_TO(1), KNEES(0.05))], [3, P(OPEN_TO(1), KNEES(0.11)), 3.55], [4, P(CROSSED_AHEAD, KNEES(0.08))], [4.5, P(OPENING_TO(-1), KNEES(0.09))], [5, P(OPEN_TO(-1), KNEES(0.10)), 5.3],
  [5.6, P(OPENING_TO(-1), own(-1, [0.66, 0.0, 0.18], [0, -1, 0], [0.4, -0.5, -0.8]), KNEES(0.09))], [6, P(OPEN_TO(-1), { py: -0.13, cPitch: -0.09 }), 6.1], [6.55, P(AHEAD, KNEES(0.05))], [7, LOW_AHEAD], [7.45, STILL, 8.3],
), { manner: { over: 0.5 } });

// ---------- 踢腿运动

const kicks = [swingUp(1, 0.46, 1.14, 2.05, 128), swingUp(-1, 4.46, 5.14, 6.05, 128)];
const AT_WAIST: Part = P(both(0.25, -0.25, 0.12), palms(-0.4, -0.8, 0), elbows(0.9, 0, -0.8));
gym("ff-kick-1", [STAY_R, L(0.1, "step", -0.075, 0.24, -0.1), R(1.0, "kick", 0.09, 0.34, 0.05, 0.70), R(2.1, "step", 0.075, -0.02, 0.12), HOME_L(3.05), R(4.1, "step", 0.075, 0.24, 0.1), L(5.0, "kick", -0.09, 0.34, -0.05, 0.70), L(6.1, "step", -0.075, -0.02, -0.12), HOME_R(7.05)], film(
  [1, PULLED, 1.12], [1.55, slants(-42)], [2, P(ARMS_BACK, { cPitch: 0.05 }), 2.3], [2.65, AT_WAIST], [3, PULLED, 3.12], [3.6, AT_WAIST], [4, STILL, 4.25],
  [4.65, P(both(0.17, -0.14, 0.21), palms(0, -0.8, -0.4), elbows(1, 0, -0.4))], [5, PULLED, 5.12], [5.55, slants(-42)], [6, P(ARMS_BACK, { cPitch: 0.05 }), 6.3], [6.65, AT_WAIST], [7, PULLED, 7.12], [7.6, AT_WAIST], [8, STILL, 8.2],
), { manner: { over: 0.75 }, legs: (q, o) => kicks.forEach((k) => k(q, o)) });
const DEEP_SQUAT: Part = P(both(0.185, -0.40, 0.30), palms(-0.3, -1, 0), fingers(-0.8, -0.3, 0.6), elbows(1, 0.1, 0.1), { py: -0.44, pitch: 0.42, cPitch: 0.06, hPitch: -0.10, pz: -0.08 });
gym("ff-kick-2", [R(0, "swivel", 0.068, 0, 0.75), L(0.1, "touch", -0.56, -0.20, 0.15), R(1.75, "swivel", 0.068, 0, 0.16), HOME_L(1.75), L(5.99, "kick", -0.42, 0.06, -0.5, 0.60), HOME_L(7.1)], film(
  [1, P(hipArm(1), own(-1, [0.17, 0.38, 0.40], [0, -1, 0.3], [1, -0.2, 0]), turned(0.62), { py: -0.10, hPitch: -0.16 }), 1.6], [2.05, P(hipArm(1), own(-1, [0.13, 0.02, 0.54], [0, -1, 0], [0.8, -0.6, 0]), turned(0.25))],
  [2.55, P(both(0.17, -0.38, 0.30), palms(-0.2, -1, 0), elbows(1, 0, -0.1), { py: -0.18, pitch: 0.24, cPitch: 0.1, hPitch: 0.2, pz: -0.05 })], [3, DEEP_SQUAT, 3.65], [4.1, P(both(0.30, -0.42, 0.24), palms(-0.4, -0.8, 0.2), elbows(0.9, 0, -0.4), { py: -0.2, pitch: 0.3, cPitch: 0.08, pz: -0.05 })],
  [4.6, P(slants(-62), KNEES(0.02))], [5, STILL, 5.5], [6, slants(-48)], [6.45, WIDE, 7.1], [7.5, slants(-40)], [8, STILL, 8.1],
), { manner: { over: 0.75 }, legs: swingUp(-1, 5.45, 6.12, 7.15, 96, 1) });

// ---------- 体侧运动

/** the left arm on over the head, the right one bent in front of the waist: over to the right, k of the way */
const OVER_RIGHT = (k: number): Part => P(own(-1, [0.05, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), own(1, [0.02, -0.24, 0.21], [0, -0.2, -1], [1, -0.15, 0.1]), { roll: -0.20 * k, cRoll: -0.58 * k, hRoll: -0.12 * k });
gym("ff-side-1", [STAY_R, L(0.1, "step", -0.46, 0, -0.4), R(1.1, "flick", -0.65, -0.20, 1.0, 0.57), R(2.05, "step", 0.13, 0, 0.35), HOME_L(6.05)], film(
  [1, WIDE, 1.1], [1.5, P(slant(1, 42), slant(-1, -24), { cRoll: 0.08, hYaw: -0.3, hPitch: 0.12 })], [2, P(upArm(1), own(-1, [0.24, -0.50, -0.16], [0, 0, 1], [1, 0, -0.6]), { cRoll: 0.20, hYaw: -0.55, hPitch: 0.32 }), 2.15],
  [2.55, P(slant(1, 40), slant(-1, -36), { cRoll: 0.04 })], [3, WIDE, 3.55], [4.05, P(slant(-1, 44), slant(1, -44), { cRoll: -0.06 })], [4.5, OVER_RIGHT(0.5)], [5, OVER_RIGHT(1), 5.6],
  [6.05, P(own(-1, [0.32, 0.50, 0.05], [-0.6, -0.3, 0.6], [1, 0.2, -0.2]), own(1, [0.24, -0.36, 0.14], [-1, 0, 0], [0.9, 0, -0.5]), { cRoll: -0.05 })], [6.5, P(slant(-1, -8), slant(1, -58))], [7, STILL, 7.7],
), { manner: { over: 0.5 } });
/** the left hand on the hip, the right arm over the head: over to the left, k of the way */
const OVER_LEFT = (k: number): Part => P(hipArm(-1), own(1, [0.05, 0.56, 0.05], [-0.5, -0.8, 0.1], [1, 0.4, -0.2]), { roll: 0.17 * k, cRoll: 0.46 * k, hRoll: 0.12 * k });
gym("ff-side-2", [STAY_R, L(0.05, "step", -0.48, 0, -0.4), HOME_L(6.05)], film(
  [0.55, P(hipArm(-1), slant(1, 50), { cRoll: 0.1 })], [1, OVER_LEFT(0.75)], [1.5, OVER_LEFT(0.92)], [2, OVER_LEFT(0.06)], [2.4, OVER_LEFT(0.06)], [3, OVER_LEFT(0.8)], [3.5, OVER_LEFT(1.12), 3.65], [4.1, OVER_LEFT(0.5)],
  [4.55, P(own(-1, [0.42, 0.30, 0.16], [0, 0, 1], [1, -0.8, -0.2]), own(1, [0.28, 0.44, 0.10], [-1, 0, 0.1], [1, -0.4, -0.3]))],
  [5, P(own(-1, [0.17, 0.55, 0.02], [-0.2, 0, 1], [1, 0, -0.2]), own(1, [0.27, -0.01, 0.12], [-1, 0, 0.1], [0.6, -1, -0.5]), { hYaw: -0.3, hPitch: -0.34, cPitch: -0.04 }), 6.0],
  [6.5, P(slant(-1, 2), slant(1, -22))], [7, STILL, 8.05],
), { manner: { over: 0.1 } });

// ---------- 体转运动

const LEFT_AHEAD = own(-1, [0.14, 0.0, 0.53], [0, 0, 1], [0.8, -0.6, 0], [0, 1, 0.1]);
gym("ff-twist-1", [STAY_R, L(0.1, "step", -0.50, 0, -0.4), HOME_L(5.75)], film(
  [1, P(LEFT_AHEAD, upArm(1)), 1.55], [2, P(slant(-1, -18, 0.2), slant(1, 52))], [2.5, P(own(-1, [0.40, -0.10, -0.32], [0, 0, -1], [0.8, 0, -0.8]), own(1, [0.52, 0.02, 0.38], [0, -1, 0], [0.6, -0.6, -0.4]), turned(-0.6))],
  [3, P(own(-1, [-0.03, -0.30, -0.13], [0, 0, -1], [1, 0, -0.5]), barArm(1), turned(-1.0), { hYaw: -0.2 }), 3.55], [4.1, P(own(-1, [0.30, -0.30, 0.16], [0, -0.6, 0.6], [0.8, 0, -0.6]), own(1, [0.30, -0.02, 0.38], [0, -1, 0], [0.9, -0.3, 0]), turned(-0.1))],
  [4.6, P(own(-1, [0.06, -0.10, 0.28], [0, -1, 0.1], [1, 0, 0.05]), sideArm(1), turned(0.65))], [5.05, P(barArm(-1), own(1, [0.72, 0.02, -0.02], [0, 1, 0], [0.1, -0.8, -0.8]), turned(1.05), { hYaw: 0.75 }), 5.55],
  [6, P(own(-1, [0.05, -0.24, 0.24], [0, -1, -0.2], [1, 0, 0]), sideArm(1), turned(0.25))], [6.5, open(slants(-56))], [7, STILL, 7.8],
), { manner: { over: 0.1 } });
/** the hands on the front of the shoulders, the elbows out and down */
const ON_SHOULDERS: Part = P(both(0.12, 0.0, 0.17), palms(0, -0.8, -0.6), fingers(-1, 0.1, -0.2), elbows(1, -0.55, 0.05));
gym("ff-twist-2", [STAY_R, L(0.1, "step", -0.068, 0.26, -0.12), R(1.05, "step", 0.068, 0.26, 0.14), L(4.05, "step", -0.44, 0.13, -0.4), HOME_L(5.75), R(5.95, "step", 0.068, 0, 0.16)], film(
  [1, ON_SHOULDERS, 1.12], [1.55, P(AHEAD, palms(0, 0.6, 0.8))], [2, P(both(0.24, 0.0, 0.53), palms(0, 0.2, 1), elbows(0.8, -0.6, 0)), 2.1], [2.55, P(both(0.60, 0.0, 0.30), palms(0, -0.4, 0.8), elbows(0.5, -0.6, -0.6), turned(0.4), KNEES(0.07))],
  [3, P(WIDE, turned(0.72), KNEES(0.12)), 3.2], [3.6, P(slants(-48), turned(0.3), KNEES(0.03))], [4, P(STILL, twist(0.15))], [4.5, P(slants(6), twist(-0.2))], [5, P(both(0.15, 0.55, -0.03), palms(-1, 0, 0.1), elbows(1, 0, -0.4), turned(-0.62), { cPitch: -0.12, hPitch: -0.16 }), 5.55],
  [6.05, P(open(slants(44)), turned(-0.2))], [6.5, open(slants(-20))], [7, STILL, 7.9],
), { manner: { over: 0.5 } });

// ---------- 腹背运动: sixteen counts to the left

/** bent forward from the hips, the back flat, the head up */
const FLAT: Part = { pitch: 1.18, cPitch: 0.16, hPitch: -0.7, pz: -0.13, py: -0.03 };
gym("ff-bend-1", [STAY_R, L(0.1, "step", -0.52, 0, -0.4), HOME_L(5.75)], film(
  [1, P(both(0.165, 0.0, 0.53), palms(0, 0, 1), fingers(0, 1, 0.1), elbows(0.8, -0.6, 0)), 1.6], [2.1, open(slants(6))], [2.5, P(WIDE, { pitch: 0.55, cPitch: 0.1, hPitch: -0.3, pz: -0.07 })], [3, P(WIDE, FLAT), 3.6], [4.05, P(WIDE, { pitch: 0.62, cPitch: 0.1, hPitch: -0.35, pz: -0.08 })],
  [4.5, open(slants(48))], [5, P(CROSS_UP, { hPitch: -0.3 }), 5.6], [6.05, P(both(0.14, 0.40, 0.20), palms(-0.4, 0, -1), elbows(1, 0.1, 0.2))], [6.5, P(both(0.165, 0.25, 0.28), palms(-0.3, 0, -1), elbows(0.1, -1, 0.7)), 7.5], [8, P(both(0.16, 0.42, 0.24), palms(-0.3, 0, -1), elbows(0.2, -1, 0.6))],
), { manner: { over: 0.1 } });
const TO_FLOOR: Part = P({ hR: [0.13, 0.02, 0.55], hL: [-0.13, 0.02, 0.55], pR: [-0.3, -1, 0.2], pL: [0.3, -1, 0.2], eR: [1, 0.2, 0], eL: [-1, 0.2, 0] }, { pitch: 1.28, cPitch: 0.58, hPitch: 0.2, pz: -0.16, py: -0.02 });
const HALF_DOWN: Part = P({ hR: [0.14, 0.0, 0.53], hL: [-0.14, 0.0, 0.53] }, palms(-0.3, -1, 0.2), elbows(1, 0.2, 0), { pitch: 1.0, cPitch: 0.38, hPitch: 0.1, pz: -0.12, py: -0.01 });
gym("ff-bend-2", [STAY_R, STAY_L], film(
  [0.55, P(LOW_AHEAD, KNEES(0.05))], [1, P(slants(-36, -0.10), palms(-0.4, -0.4, 0.8), KNEES(0.07))], [1.5, open(slants(38))], [2, P(TALL, { hPitch: -0.06 }), 2.1], [2.5, P(both(0.16, -0.06, 0.54), palms(-0.4, -1, 0), elbows(0.9, -0.3, 0), { pitch: 0.5, cPitch: 0.3, hPitch: 0.2, pz: -0.06 })],
  [3, TO_FLOOR, 3.45], [4, HALF_DOWN, 4.35], [5, TO_FLOOR, 5.55], [6.05, P(both(0.34, -0.42, 0.10), palms(-0.6, 0, 0.6), elbows(0.7, -0.2, -0.8), { pitch: 0.36, cPitch: 0.2, pz: -0.04 })], [6.5, open(slants(-64))], [7, STILL, 8.2],
));

// ---------- 跳跃运动

const TOG = { R: [0.075], L: [-0.075] } as const;
const SQUAT = { R: [0.40, 0, 0.45], L: [-0.40, 0, -0.45], low: 0.13 } as const;
/** straight up, the hands a hand's breadth apart */
const UP: Part = P(both(0.10, 0.55, 0.05), palms(-1, 0, 0.1), elbows(1, 0, -0.2));
jumping("ff-jump-1", [SQUAT, { ...SQUAT, stays: true }, TOG, { ...TOG, stays: true }, SQUAT, TOG, SQUAT, TOG], drilled([
  [0.06, PULLED], [1.4, PULLED], [1.74, P(both(0.56, 0.02, 0.26), palms(0, -1, 0), elbows(0.6, -0.3, -0.6))], [2.06, WIDE], [3.4, WIDE], [3.74, open(slants(58))], [4.06, UP], [4.34, UP],
  [4.72, open(slants(22))], [5.06, WIDE], [5.34, WIDE], [5.74, open(slants(54))], [6.06, UP], [6.34, UP], [6.72, open(slants(22))], [7.06, WIDE], [7.42, WIDE],
]));
const LUNGE = (side: 1 | -1): Down => (side < 0 ? { R: [0.36, 0, -0.85], L: [-0.38, 0, -1.5], low: 0.045, to: [-0.13, 0], face: -1.35 } : { R: [0.38, 0, 1.5], L: [-0.36, 0, 0.85], low: 0.045, to: [0.13, 0], face: 1.35 });
const STRIDE = { R: [0.08, -0.20, 0.1], L: [-0.08, 0.26, -0.1], low: 0.07 } as const;
/** the hands still clasped, pulled in under the chin */
const CLASP_CHIN: Part = P({ hR: [0.028, 0.045, 0.235], hL: [-0.028, 0.045, 0.235] }, palms(-1, 0, 0), fingers(-0.35, 1, 0.35), elbows(0.75, -1, 0.1));
jumping("ff-jump-2", [STRIDE, { ...STRIDE, stays: true }, TOG, { ...TOG, stays: true }, LUNGE(-1), TOG, LUNGE(1), TOG], drilled([
  [0.06, CLASP_FRONT], [1.4, P(CLASP_FRONT, both(0.028, 0.05, 0.52))], [2.04, CLASP_CHIN], [3.2, P(CLASP_CHIN, { hYaw: -0.25 })], [3.6, P(BAR, both(0.10, -0.22, 0.24), palms(0, -1, -0.2), elbows(1, 0.05, -0.2))], [4.0, HIPS], [6.45, HIPS], [6.8, P(both(0.28, -0.46, 0.06), palms(-0.8, 0, 0.3), elbows(0.8, 0, -0.6))], [7.06, STILL], [7.4, STILL],
]));

// ---------- 整理运动: nine eights

gym("ff-calm-1", [L(0.1, "step", -0.30, 0, -0.2), R(1.1, "touch", -0.42, 0.14, -0.35), R(2.1, "step", 0.10, 0, 0.2), L(3.1, "touch", 0.24, 0.14, 0.35), HOME_L(4.05), ...march(6, "RLR")], film(
  [1, P(barArm(-1), stillArm(1)), 1.1], [1.6, P(own(-1, [0.42, 0.24, 0.24], [0, 0, 1], [1, -0.6, -0.2]), stillArm(1))], [2, P(slant(-1, 42), stillArm(1), { hYaw: -0.12 }), 2.4], [3, P(slant(-1, 38), barArm(1)), 3.1],
  [3.5, P(slant(-1, 40), own(1, [0.42, 0.24, 0.24], [0, 0, 1], [1, -0.6, -0.2]))], [4, P(open(slants(48)), { hYaw: 0.1 }), 4.45], [5, open(slants(14))], [5.5, open(slants(-6))], [6, open(slants(-32))], [6.5, open(slants(-55))], [7, STILL, 8.3],
), { manner: { over: 0.8 } });
gym("ff-calm-2", [STAY_R, L(0.1, "step", -0.72, 0, -0.6), L(2.5, "lean", -0.72, 0, -0.6), R(4.1, "lean", 0.068, 0, 0.5)], film(
  [1, P(open(slants(-52)), KNEES(0.12))], [1.5, P(open(slants(-22)), KNEES(0.15))], [2, P(WIDE, KNEES(0.17)), 3.55], [4, P(open(slants(-16)), KNEES(0.10))], [4.5, P(open(slants(-38)), KNEES(0.09))], [5, P(open(slants(-56)), KNEES(0.12))],
  [5.6, P(both(0.34, -0.34, 0.04), palms(-0.6, -0.6, 0), elbows(1, 0.1, -0.4), KNEES(0.15))], [6, P(HIPS, KNEES(0.17)), 7.4], [8, P(both(0.32, -0.40, 0.03), palms(-0.8, 0, 0.2), elbows(0.9, 0, -0.5), KNEES(0.13), { hYaw: -0.4 })],
), { manner: { over: 0.85 } });
gym("ff-calm-3", [R(0, "lean", 0.068, 0, 0.5), L(0, "lean", -0.72, 0, -0.6), R(0.6, "touch", 0.068, 0, -0.35), R(4.0, "swivel", 0.068, 0, 0.16), HOME_L(4.7)], film(
  [FROM, P(both(0.32, -0.40, 0.03), palms(-0.8, 0, 0.2), elbows(0.9, 0, -0.5), KNEES(0.13), { hYaw: -0.4 })], [1, P(open(slants(-44)), KNEES(0.12))], [1.5, P(open(slants(-4)), KNEES(0.09))], [2, P(open(slants(38)), KNEES(0.06), { hPitch: -0.1 })],
  [2.6, P(open(both(0.36, 0.51, -0.02)), KNEES(0.05), { cPitch: -0.12, hPitch: -0.2 }), 3.5], [4.05, P(open(slants(24)), KNEES(0.03))], [4.55, open(slants(-2))], [5, open(slants(-30))], [5.55, open(slants(-55))], [6, STILL, END],
), { manner: { over: 0.8 }, joins: true, face: (q) => -0.95 * (from(q, -0.2, 0.7) - from(q, 2.8, 3.9)) });
gym("ff-calm-4", [STAY_R, STAY_L], film(
  [0.7, STILL], [1.5, WIDE_OPEN], [2, open(slants(32))], [2.5, open(slants(50))], [3, P(open(both(0.42, 0.49, 0.03)), { hPitch: -0.2 }), 3.6], [4, open(slants(46))], [4.5, open(slants(12))], [5, open(slants(-16))], [5.5, open(slants(-46))], [6, open(slants(-70))], [6.6, STILL, 8.4],
), {}, false);

export const DREAMS_FLY_ANIMS: Readonly<Record<string, MoveAnim>> = E;
