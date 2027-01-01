// 爱你 as its dance video has it (王心凌's own, and a school's copy of it seen from the front; half a beat at a time,
// 2026-12-31): hands turned out like little wings, heels that kick up behind, hands folded shyly in front of the
// skirt, a rainbow over the head, two hands on the hips and the shuttlecock kicks; the chorus is danced in a row, hand
// in hand: here the hands are held out to whoever's beside you. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { AKIMBO, P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const SWEET = { bounce: 0.055, hip: 1, sink: 0.01 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const TILT = (s: Side): Part => ({ hRoll: -0.13 * s, cRoll: -0.06 * s, px: 0.03 * s, roll: 0.06 * s });

// ---------- the beginning

/** little wings: arms out and down, the hands turned up */
const WINGS = (s: Side, up = 0): Part => P({ hR: [0.40, -0.33 + 0.07 * (s > 0 ? up : -up), 0.07], hL: [-0.40, -0.33 + 0.07 * (s < 0 ? up : -up), 0.07] }, palms(0, -1, 0.15), fingers(0.95, 0.25, 0.1), elbows(1, -0.1, -0.5), TILT(s));
move("aini-wings", rock(0.12, 0.1), { bounce: 0.05, hip: 0.9, sink: 0 }, [[1, WINGS(1)], [1.5, WINGS(1, 0.6), 0.4], [2, WINGS(1), 0.4], [3, WINGS(-1)], [3.5, WINGS(-1, 0.6), 0.4], [4, WINGS(-1), 0.4], [5, WINGS(1, 1)], [6, WINGS(-1, 1)], [7, WINGS(1, 1)], [8, WINGS(-1, 1)]]);
/** heels up behind, hands folded in front of the skirt; then out, up, round and down */
const FOLDED = (s: Side): Part => P({ hR: [0.022, -0.365, 0.215], hL: [-0.03, -0.375, 0.235] }, palms(0, -0.35, -1), { qR: [-0.75, -0.65, 0], qL: [0.75, -0.65, 0] }, elbows(0.9, -0.5, -0.3), { hRoll: -0.14 * s, cRoll: -0.05 * s, sR: [0.02 + 0.025 * s, 0.02], sL: [0.02 - 0.025 * s, 0.02] });
const OUT = P(both(0.50, 0.0, 0.1), palms(0, 0.3, 1), fingers(1, 0.05, 0.1), elbows(1, -0.5, -0.3));
const TOP = P(both(0.10, 0.55, 0.07), palms(-0.5, 0, 0.8), fingers(-0.35, 0.95, 0), elbows(1, 0.1, -0.2), { hPitch: -0.14 });
const WAIST: Part = P(both(0.16, -0.25, 0.19), palms(-0.3, 0.2, -1), fingers(-0.7, -0.3, 0.3), elbows(1, -0.3, -0.5));
move("aini-heels", [R(0, "step", 0.12), L(0.9, "flick", -0.05, -0.17, -0.1), L(1.5, "step", -0.12), R(1.9, "flick", 0.05, -0.17, 0.1), R(2.5, "step", 0.12), L(2.9, "flick", -0.05, -0.17, -0.1), L(3.5, "step", -0.12), ...rock(0.15).slice(4)], SWEET, [[1, FOLDED(1)], [2, FOLDED(-1)], [3, FOLDED(1)], [4, FOLDED(-1)], [5, P(OUT, { hPitch: -0.06 }), 0.5], [6, P(TOP, { hRoll: -0.06 }), 0.5], [7, P(both(0.34, 0.33, 0.1), palms(0, 0, 1), elbows(1, -0.1, -0.2), { hPitch: -0.1 }), 0.5], [8, WAIST, 0.5]]);
/** skipping on the spot, arms swinging across and open */
const ACROSS = (s: Side): Part => P({ hR: s > 0 ? [0.0, -0.27, 0.27] : [0.40, -0.25, 0.12], hL: s > 0 ? [-0.40, -0.25, 0.12] : [0.0, -0.27, 0.27] }, palms(-0.3, 0, 0.9), fingers(0.2, -0.9, 0.3), elbows(0.8, -0.5, -0.4), { cYaw: -0.16 * s, hYaw: 0.12 * s, hRoll: -0.1 * s });
move("aini-skip", [0, 2, 4, 6].flatMap((b) => [R(b, "knee", 0.11, 0.11, 0.1), R(b + 0.5, "step", 0.12), L(b + 1, "knee", -0.11, 0.11, -0.1), L(b + 1.5, "step", -0.12)]), { bounce: 0.07, hip: 0.8, sink: 0 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, ACROSS(c % 2 ? 1 : -1), 0.6]));
/** arms up in a wave to one side, down, and the other; out with a kick; up again */
const WAVED = (s: Side): Part => P({ hR: [0.20 + 0.16 * s, 0.50, 0.1], hL: [-0.20 + 0.16 * s, 0.50, 0.1] }, palms(0, 0, 1), fingers(0.15, 1, 0), elbows(1, 0, -0.2), { cRoll: -0.15 * s, hRoll: 0.06 * s, hPitch: -0.12 });
const LOW: Part = P(both(0.27, -0.42, 0.1), palms(-0.5, 0, 0.7), elbows(0.6, -0.4, -0.9), { hPitch: 0.05 });
move("aini-waves", [R(0, "step", 0.16, 0, 0.2), L(1, "lean", -0.15), R(2, "lean", 0.16, 0, 0.2), L(3, "lean", -0.15), R(4, "kick", 0.34, 0.14, 0.3, 0.16), R(4.6, "step", 0.15), L(5, "lean", -0.15), R(6, "lean", 0.16, 0, 0.2), L(7, "lean", -0.15)], SWEET, [[1, WAVED(1), 0.5], [2, LOW, 0.5], [3, WAVED(-1), 0.5], [4, LOW, 0.5], [5, OUT, 0.46], [6, P(LOW, { hRoll: 0.1 }), 0.5], [7, WAVED(1), 0.5], [8, LOW, 0.5]]);
/** hands at the collar with the elbows up, a knee with every beat; an arm swung up, the other down */
const COLLAR: Part = P(both(0.115, -0.01, 0.17), palms(-0.3, -0.7, -0.5), fingers(-0.85, 0.3, 0.1), elbows(1, 0.25, -0.1));
const SLANT = (s: Side): Part => P(hand(s, [0.40, 0.33, 0.1], [0, 0, 1], [1, -0.2, -0.2], [0.8, 0.6, 0]), hand(flip(s), [0.43, -0.27, 0.1], [0, 0.2, 1], [1, -0.3, -0.3], [0.85, -0.5, 0]), { cRoll: 0.13 * s, hYaw: 0.18 * s, hPitch: -0.06 });
const BY_HEAD: Part = P(both(0.215, 0.235, 0.09), palms(-0.3, 0, 1), fingers(-0.05, 1, 0), elbows(1, -0.3, -0.1), { hPitch: -0.05 });
move("aini-collar", [R(0, "knee", 0.11, 0.12, 0.1), R(0.5, "step", 0.14), L(1, "lean", -0.13), R(1.9, "knee", 0.11, 0.12, 0.1), R(2.5, "step", 0.14), L(3, "lean", -0.13), R(4, "step", 0.2, 0, 0.3), L(4.9, "knee", -0.11, 0.12, -0.1), L(5.5, "step", -0.13), R(6, "lean", 0.16), L(7, "step", -0.2, 0, -0.3)], SWEET, [[1, BY_HEAD, 0.46], [2, P(COLLAR, { hRoll: 0.1 }), 0.42], [3, P(COLLAR, { hRoll: -0.1, cPitch: 0.05 })], [4, SLANT(-1), 0.5], [5, SLANT(1), 0.56], [6, BY_HEAD, 0.46], [7, P(COLLAR, { hRoll: -0.1 }), 0.42], [8, SLANT(-1), 0.5]]);

// ---------- the verse

/** shy: hands folded in front of the skirt, a shoulder and a knee at a time; then round the head and a clap up there */
move("aini-shy", rock(0.10, -0.08), { bounce: 0.05, hip: 1.5, sink: 0.02 }, [[1, SLANT(1), 0.5], [2, FOLDED(1), 0.5], [3, FOLDED(-1)], [4, FOLDED(1)], [5, FOLDED(-1)], [6, FOLDED(1)], [7, P(OUT, { hPitch: -0.08 }), 0.5], [8, P(clapAt(0, 0.44, 0.13, 3), { hPitch: -0.2 }), 0.5]]);
/** hands open by the face (a sneeze!); then in profile, a finger up, "that's me, thinking of you" */
const SNEEZE: Part = P(both(0.19, 0.02, 0.21), palms(0, 0.1, 1), fingers(0.3, 0.95, 0), elbows(0.7, -1, -0.1), { hPitch: -0.12 });
const FINGER = (s: Side, t: number): Part => P(hand(s, [0.205, 0.235 + 0.04 * t, 0.16], [-0.3, 0, 1], [0.9, -0.9, 0], [0.05, 1, 0]), hand(flip(s), [0.13, -0.13, 0.19], [-0.6, 0, -0.5], [0.8, -0.9, -0.2], [-0.5, 0.6, 0.3]), { hRoll: -0.12 * s * t, hYaw: 0.2 * s });
move("aini-think", [R(0, "step", 0.15, 0, 0.2), L(1, "lean", -0.14), R(2, "step", 0.13, 0, 0.2), L(3, "touch", -0.02, 0.05), L(4, "step", -0.13), R(5, "touch", 0.02, 0.05), R(6, "step", 0.13), L(7, "step", -0.13)], SWEET, [[1, P(TOP, { hPitch: -0.16 }), 0.5], [2, SNEEZE, 0.42], [2.5, P(SNEEZE, { hPitch: 0.16, cPitch: 0.12 }), 0.3], [3, FINGER(-1, 1), 0.46], [4, FINGER(-1, -0.6)], [5, FINGER(-1, 1)], [6, FINGER(-1, -0.6)], [7, ACROSS(1), 0.5], [8, ACROSS(-1), 0.6]]);
/** a rainbow with one arm; hands on the hips, a hip at a time; a hand to the ear; a kick with both arms up */
const RAINBOW = (s: Side): Part => P(hand(s, [0.06, 0.50, 0.12], [-0.5, -0.6, 0.5], [1, 0.2, -0.1], [-0.9, 0.3, 0]), hand(flip(s), [-0.02, -0.24, 0.215], [0, -0.1, -1], [0.9, -0.5, -0.2], [-0.95, 0, 0]), { cRoll: 0.17 * s, hRoll: 0.08 * s, px: -0.05 * s, roll: -0.06 * s, hPitch: -0.04 });
const HIPS = (s: Side): Part => P(AKIMBO, { px: 0.03 * s, roll: 0.09 * s, cRoll: -0.13 * s, hRoll: -0.1 * s });
const EAR = (s: Side): Part => P(hand(s, [0.155, 0.12, 0.05], [-0.95, 0, 0.1], [0.9, -0.9, 0.1], [-0.1, 0.9, 0.1]), HIPHAND(flip(s)), { hRoll: -0.18 * s, cRoll: -0.05 * s });
const VEE: Part = P(both(0.30, 0.48, 0.08), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0.1, -0.2), { hPitch: -0.14 });
move("aini-ring", [...rock(0.15, 0.2, 6), R(6, "lean", 0.15, 0, 0.2), L(7, "kick", -0.36, 0.1, -0.35, 0.18), L(7.6, "step", -0.14)], { bounce: 0.045, hip: 1.4, sink: 0.01 }, [[1, WAIST, 0.5], [2, RAINBOW(1), 0.56, P(hand(1, [0.42, 0.2, 0.12], [0, 0, 1], [1, -0.2, -0.2]))], [3, HIPS(1), 0.5], [4, HIPS(-1)], [5, HIPS(1)], [6, HIPS(-1)], [7, EAR(1), 0.46], [8, P(VEE, { cRoll: -0.06 }), 0.5]]);
/** the shuttlecock: hands on the hips, a foot up on the inside on every beat */
const JIANZI: Fall[] = [0, 2, 4, 6].flatMap((b) => [R(b, "knee", 0.0, 0.13, 1.1, 0.26), R(b + 0.5, "step", 0.12), L(b + 1, "knee", 0.0, 0.13, -1.1, 0.26), L(b + 1.5, "step", -0.12)]);
move("aini-jianzi", JIANZI, { bounce: 0.06, hip: 0.8, sink: 0.01 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, P(AKIMBO, { hPitch: 0.06, hRoll: c % 2 ? -0.1 : 0.1, cRoll: c % 2 ? 0.05 : -0.05 })]));

// ---------- what leads up to the chorus

/** both arms up with a kick to the side, together over the head, open and down; then waves pushed out to one side */
const PUSH = (s: Side, k: number): Part => P({ hR: [0.16 + 0.24 * s, 0.05 + 0.05 * k, 0.24 + 0.05 * k], hL: [-0.16 + 0.24 * s, 0.05 + 0.05 * k, 0.24 + 0.05 * k] }, palms(0.1, 0.1 - 0.5 * (k < 0 ? 1 : 0), 1), fingers(0.1, 1 - 1.3 * (k < 0 ? 1 : 0), 0.3), elbows(0.8, -0.9, -0.2), { cYaw: 0.34 * s, hYaw: 0.22 * s, cPitch: 0.04 * k });
move("aini-push", [R(0, "kick", 0.38, 0.06, 0.4, 0.16), R(0.6, "step", 0.15, 0, 0.2), L(1, "lean", -0.14), R(2, "lean", 0.15, 0, 0.2), L(3, "lean", -0.14), R(4, "step", 0.16, 0, 0.35), L(5, "lean", -0.13), R(6, "lean", 0.16, 0, 0.35), L(7, "lean", -0.13)], SWEET, [[1, VEE, 0.5], [2, P(TOP, { hPitch: -0.16 }), 0.46], [3, OUT, 0.5], [4, FOLDED(-1), 0.5], [5, PUSH(1, 1), 0.46], [5.5, PUSH(1, -1), 0.4], [6, PUSH(1, 1), 0.4], [6.5, PUSH(1, -1), 0.4], [7, PUSH(1, 1), 0.4], [7.5, PUSH(1, -1), 0.4], [8, PUSH(1, 1), 0.4]]);
/** an arm over the head like a rainbow, to one side and the other; then stretched out, and folded with a twist */
const STRETCH = (s: Side): Part => P(both(0.52, 0.03, 0.08), palms(0, -0.4, 1), fingers(1, 0.05, 0.05), elbows(1, -0.3, -0.3), { cRoll: -0.09 * s, px: 0.05 * s, hYaw: 0.22 * s });
const TWISTED = (s: Side): Part => P({ hR: [-0.10, -0.175, 0.195], hL: [0.10, -0.135, 0.255] }, palms(0.1, -0.3, -1), { qR: [-0.98, 0.05, 0.1], qL: [0.98, 0.05, 0.1] }, elbows(0.9, -0.9, 0.1), { cYaw: 0.3 * s, yaw: 0.16 * s, hYaw: -0.2 * s });
move("aini-arc", [R(0, "step", 0.18, 0, 0.2), L(1, "lean", -0.18, 0, -0.2), R(2, "lean", 0.18, 0, 0.2), L(3, "lean", -0.18, 0, -0.2), R(4, "step", 0.24, 0, 0.3), L(5, "touch", 0.04, 0.03), L(6, "step", -0.24, 0, -0.3), R(7, "touch", -0.04, 0.03)], SWEET, [[1, RAINBOW(-1), 0.6], [2, RAINBOW(1), 0.6], [3, RAINBOW(-1), 0.6], [4, RAINBOW(1), 0.6], [5, STRETCH(1), 0.46], [6, TWISTED(1), 0.46], [7, STRETCH(-1), 0.46], [8, TWISTED(-1), 0.46]]);
/** arms up, hands behind the head; folded, standing like a good child; then open, crossed on the chest, a flash up there, and out to both sides */
const BEHIND: Part = P(both(0.15, 0.245, -0.05), palms(-0.85, 0.2, 0.3), fingers(-0.5, 0.7, -0.3), elbows(1, 0.3, 0), { hPitch: -0.06 });
const CROSSED: Part = P({ hR: [-0.115, -0.085, 0.185], hL: [0.115, -0.06, 0.235] }, palms(0.1, 0, -1), { qR: [-0.7, 0.7, 0.05], qL: [0.7, 0.7, 0.05] }, elbows(0.7, -1, 0.05), { hPitch: 0.08 });
const TO_FRIENDS = (s: Side, k = 1): Part => P(both(0.43, -0.29, 0.06), palms(0, 0.1, 1), fingers(0.75, -0.65, 0.05), elbows(0.9, -0.4, -0.5), { hRoll: -0.14 * s * k, cRoll: -0.06 * s * k });
move("aini-good", [R(0, "step", 0.15, 0, 0.2), L(1, "lean", -0.14), R(2, "step", 0.085), L(3, "step", -0.085), R(4, "step", 0.13), L(5, "lean", -0.13), R(6, "lean", 0.13), L(7, "lean", -0.13)], { bounce: 0.045, hip: 0.9, sink: 0 }, [[1, VEE, 0.5], [2, BEHIND, 0.5], [3, FOLDED(1), 0.5], [4, P(FOLDED(-1), { hRoll: 0.16 })], [5, OUT, 0.46], [6, CROSSED, 0.46], [7, P(VEE, { hPitch: -0.16 }), 0.46], [8, TO_FRIENDS(1), 0.5]]);

// ---------- the chorus: a row of friends, hand in hand

/** hands held out to both sides: a heel up behind to the right, to the left, then knees, one after the other */
move("aini-hands", [R(0, "step", 0.13), L(0.9, "flick", -0.03, -0.17, -0.1), L(1.5, "step", -0.13), R(1.9, "flick", 0.03, -0.17, 0.1), R(2.5, "step", 0.13), L(3, "knee", -0.05, 0.13, -0.6, 0.2), L(3.5, "step", -0.13), R(4, "knee", 0.05, 0.13, 0.6, 0.2), R(4.5, "step", 0.13), L(5, "knee", -0.05, 0.13, -0.6, 0.2), L(5.5, "step", -0.13), R(6, "knee", 0.05, 0.13, 0.6, 0.2), R(6.5, "step", 0.13), L(7, "knee", -0.05, 0.13, -0.6, 0.2), L(7.5, "step", -0.13)], { bounce: 0.07, hip: 0.8, sink: 0 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, TO_FRIENDS(c % 2 ? 1 : -1, 1.2), 0.5]));
/** the whole row walks: one foot over the other to the right, and back; hands still held */
move("aini-row", [R(0, "step", 0.22, 0, 0.1), L(1, "step", 0.30, 0.16, 0.1), R(2, "step", 0.44, 0, 0.1), L(3, "touch", 0.30, 0.05), L(4, "step", 0.10, 0, -0.1), R(5, "step", 0.0, 0.16, -0.1), L(6, "step", -0.14, 0, -0.1), R(7, "touch", 0.0, 0.05)], { bounce: 0.06, hip: 1, sink: 0.01 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, TO_FRIENDS(c < 5 ? 1 : -1, c === 4 || c === 8 ? 1.5 : 0.7), 0.5]));
/** hands brushing in front of you, to one side and the other, arms folded with a heel up behind, arms out */
const BRUSH = (s: Side): Part => P({ hR: [0.13 + 0.20 * s, -0.13, 0.29], hL: [-0.13 + 0.20 * s, -0.13, 0.29] }, palms(0, -0.6, 0.8), fingers(0.15 * s, 0.35, 0.95), elbows(0.9, -0.8, -0.2), { cYaw: 0.2 * s, hYaw: 0.1 * s, hRoll: -0.1 * s });
move("aini-pat", [R(0, "step", 0.15, 0, 0.2), L(1, "lean", -0.14), R(2, "step", 0.13), L(2.9, "flick", -0.03, -0.17, -0.1), L(3.6, "step", -0.15), R(4, "lean", 0.15, 0, 0.2), L(5, "lean", -0.14), R(6, "step", 0.13), L(6.9, "flick", -0.03, -0.17, -0.1), L(7.6, "step", -0.15)], SWEET, [[1, BRUSH(1), 0.5], [1.5, BRUSH(-1), 0.42], [2, BRUSH(1), 0.42], [3, P(TWISTED(1), { cYaw: 0.1, yaw: 0, hYaw: 0.1 }), 0.46], [4, STRETCH(1), 0.46], [5, BRUSH(-1), 0.5], [5.5, BRUSH(1), 0.42], [6, BRUSH(-1), 0.42], [7, P(TWISTED(-1), { cYaw: -0.1, yaw: 0, hYaw: -0.1 }), 0.46], [8, STRETCH(-1), 0.46]]);
/** running on the spot; arms out and a leg kicked to the side, and the other; a clap */
const RUN = (s: Side): Part => P(hand(s, [0.20, -0.06, 0.27], [-1, 0, 0], [0.4, -1, -0.3]), hand(flip(s), [0.24, -0.24, -0.04], [-1, 0, 0], [0.4, -0.7, -1]), { cYaw: -0.12 * s, hRoll: -0.05 * s, cPitch: 0.07 });
move("aini-run", [R(0, "knee", 0.1, 0.1, 0.05), R(0.5, "step", 0.11), L(1, "knee", -0.1, 0.1, -0.05), L(1.5, "step", -0.11), R(2, "knee", 0.1, 0.1, 0.05), R(2.5, "step", 0.11), L(3, "knee", -0.1, 0.1, -0.05), L(3.5, "step", -0.11), R(4, "kick", 0.38, 0.1, 0.35, 0.17), R(4.6, "step", 0.13), L(5, "lean", -0.12), R(5.5, "lean", 0.13), L(6, "kick", -0.38, 0.1, -0.35, 0.17), L(6.6, "step", -0.13)], { bounce: 0.065, hip: 0.8, sink: 0 }, [[1, RUN(-1), 0.5], [2, RUN(1), 0.5], [3, RUN(-1), 0.5], [4, RUN(1), 0.5], [5, STRETCH(-1), 0.46], [6, P(clapAt(0, -0.05, 0.28), { hPitch: 0.03 }), 0.46], [7, STRETCH(1), 0.46], [8, P(clapAt(0, -0.05, 0.28), { hPitch: -0.05 }), 0.46]]);

// ---------- between

/** you; a finger high over the head, rocking; then hands low, swinging home */
const ONE = (s: Side, t: number): Part => P(hand(s, [0.14 + 0.03 * t, 0.53, 0.09], [-0.3, 0, 1], [1, 0, -0.2], [0.08 * t, 1, 0]), HIPHAND(flip(s)), { hRoll: -0.07 * t * s, cRoll: 0.07 * s, px: 0.03 * t * s, roll: 0.05 * t * s, hPitch: -0.08 });
const YOU: Part = P(hand(-1, [0.20, 0.03, 0.47], [0, -0.9, 0.2], [0.8, -0.7, -0.2], [0.05, 0.05, 1]), HIPHAND(1), { hRoll: 0.08, cPitch: 0.03 });
move("aini-one", rock(0.15, 0.2), { bounce: 0.05, hip: 1.2, sink: 0 }, [[1, YOU, 0.46], [2, ONE(-1, 1), 0.56], [3, ONE(-1, -1)], [4, ONE(-1, 1)], [5, ONE(-1, -1)], [6, FOLDED(-1), 0.6], [7, FOLDED(1)], [8, P(hand(-1, [0.155, 0.12, 0.05], [-0.95, 0, 0.1], [0.9, -0.9, 0.1], [-0.1, 0.9, 0.1]), hand(1, [0.02, -0.15, 0.2], [0, 0, -1], [0.9, -0.8, 0]), { hRoll: 0.18 }), 0.5]]);
/** an arm up, a hand through the hair, the other; down into the knees, and both hands round the head */
const HAIR = (s: Side): Part => P(hand(s, [0.145, 0.21, 0.015], [-0.9, -0.1, 0.1], [1, 0.1, -0.1], [-0.4, 0.75, -0.3]), hand(flip(s), [0.13, -0.24, 0.2], [-0.3, 0, -1], [0.9, -0.5, -0.3], [-0.8, 0, 0.2]), { hRoll: -0.16 * s, cRoll: 0.06 * s });
const UP_ONE = (s: Side): Part => P(hand(s, [0.13, 0.545, 0.09], [-0.3, 0, 1], [1, -0.1, -0.2], [0, 1, 0.05]), hand(flip(s), [0.16, 0.19, 0.05], [-0.9, 0, 0.2], [1, 0, 0], [-0.3, 0.9, 0]), { cRoll: 0.13 * s, hRoll: -0.06 * s });
move("aini-hair", rock(0.17, 0.2), { bounce: 0.045, hip: 1.3, sink: 0.02 }, [[1, UP_ONE(-1), 0.5], [2, HAIR(-1), 0.46], [3, UP_ONE(1), 0.5], [4, HAIR(1), 0.46], [5, P(FOLDED(1), { py: -0.06, cPitch: 0.14 }), 0.5], [6, P(FOLDED(-1), { py: -0.03 })], [7, P(BY_HEAD, { hRoll: -0.12 }), 0.5], [8, P(BY_HEAD, { hRoll: 0.12, hPitch: -0.1 })]], {
  extra: (p, o) => {
    const w = during(wrap(p), 6, 7.9) * Math.sin(2 * TAU * p);
    o.hR = [o.hR[0] + 0.02 * w, o.hR[1] + 0.02 * w, o.hR[2]];
    o.hL = [o.hL[0] + 0.02 * w, o.hL[1] - 0.02 * w, o.hL[2]];
  },
});
/** hands at the chest, up over the head like a flower, swaying; down; an arm out to one side and the other */
const BUD: Part = P(both(0.07, -0.05, 0.19), palms(-0.45, 0.35, -0.8), fingers(0.3, 0.9, 0.05), elbows(0.6, -1, 0), { hPitch: 0.05 });
const FLOWER = (s: Side): Part => P({ hR: [0.17 + 0.09 * s, 0.53, 0.08], hL: [-0.17 + 0.09 * s, 0.53, 0.08] }, palms(0, 0.7, 0.5), fingers(0.75, 0.6, 0), elbows(1, 0.1, -0.1), { cRoll: -0.1 * s, hPitch: -0.14, hRoll: 0.04 * s });
const REACH = (s: Side): Part => P(hand(s, [0.53, 0.05, 0.1], [0, 0.4, 1], [0.9, -0.5, -0.2], [0.98, 0.1, 0.1]), hand(flip(s), [-0.02, -0.13, 0.2], [0, 0, -1], [0.9, -0.8, 0], [-0.9, 0.2, 0]), { hYaw: 0.28 * s, cRoll: -0.1 * s, px: 0.05 * s });
move("aini-flower", rock(0.15, 0.2), SWEET, [[1, BUD, 0.5], [2, FLOWER(1), 0.56], [3, FLOWER(-1), 0.56], [4, FOLDED(1), 0.6], [5, REACH(1), 0.46], [6, REACH(-1), 0.5], [7, REACH(1), 0.5], [8, P(WAIST, { hRoll: 0.1 }), 0.5]]);

// ---------- verse two, the slow part, the end

/** arms open, and round yourself: a hug, rocked from side to side; hands held out; up to a friend's, on both sides */
const HUG = (s: Side): Part => P({ hR: [-0.205, -0.065, 0.135], hL: [0.205, -0.10, 0.185] }, palms(-0.4, 0, -0.9), { qR: [-0.85, 0.45, -0.25], qL: [0.85, 0.45, -0.25] }, elbows(0.6, -0.9, 0.5), { hRoll: -0.2 * s, cRoll: -0.08 * s, px: 0.04 * s, roll: 0.06 * s, hPitch: 0.06 });
const HIGH_FIVE = (s: Side): Part => P({ hR: [0.30, s > 0 ? 0.33 : -0.26, 0.12], hL: [-0.30, s > 0 ? -0.26 : 0.33, 0.12] }, palms(0.5, 0, 0.7), fingers(0.1, s > 0 ? 1 : -0.6, 0), { qL: [-0.1, s > 0 ? -0.6 : 1, 0] }, elbows(1, -0.6, -0.2), { hYaw: 0.3 * s, cRoll: 0.1 * s });
move("aini-hug", [R(0, "step", 0.16, 0, 0.2), L(1, "step", -0.13), ...rock(0.14, 0.15).slice(2)], SWEET, [[1, OUT, 0.5], [2, HUG(1), 0.56], [3, HUG(-1)], [4, HUG(1)], [5, TO_FRIENDS(1), 0.5], [6, TO_FRIENDS(-1)], [7, HIGH_FIVE(1), 0.5], [8, HIGH_FIVE(-1), 0.5]]);
/** both hands up to your friends', swaying; clap with one, with the other; then hands at the chest */
const BRIDGE = (s: Side): Part => P(both(0.33, 0.36, 0.06), palms(0.6, 0, 0.6), fingers(0.2, 1, 0), elbows(1, -0.3, -0.2), { cRoll: -0.12 * s, hRoll: -0.06 * s, px: 0.05 * s, hPitch: -0.06 });
const PARTNER = (s: Side): Part => P({ hR: [0.10 + 0.24 * s, 0.05, 0.25], hL: [-0.10 + 0.24 * s, 0.05, 0.25] }, palms(s * 0.9, 0, 0.5), { pL: [s * 0.9, 0, 0.5] }, fingers(0, 1, 0.1), elbows(0.7, -1, -0.2), { cYaw: 0.42 * s, hYaw: 0.35 * s });
move("aini-bridge", rock(0.16, 0.2), SWEET, [[1, BRIDGE(1), 0.5], [2, BRIDGE(-1)], [3, PARTNER(1), 0.5], [3.5, P(clapAt(0, -0.05, 0.26)), 0.42], [4, PARTNER(-1), 0.42], [5, BUD, 0.5], [6, P(BUD, { hRoll: 0.14 })], [7, P(BUD, { hRoll: -0.14 })], [8, FOLDED(-1), 0.5]]);
/** the slow part: arms round your own neck, a dream; hands on the hips; then wings, over the head, and a wish */
const DREAM = (s: Side): Part => P({ hR: [0.085 * s + 0.06, 0.03, 0.155], hL: [0.085 * s - 0.05, 0.005, 0.185] }, palms(-0.7, -0.2, -0.6), { qR: [-0.5, 0.8, 0], qL: [0.5, 0.8, 0] }, elbows(0.9, -0.6, 0.1), { hRoll: -0.3 * s, hYaw: 0.1 * s, cRoll: -0.1 * s, px: 0.05 * s });
move("aini-slow", rock(0.13, 0.15), { bounce: 0.035, hip: 1.1, sink: 0 }, [[1, DREAM(1), 0.7], [2, P(DREAM(1), { hRoll: -0.18 })], [3, DREAM(-1), 0.7], [4, P(DREAM(-1), { hRoll: 0.18 })], [5, HIPS(1), 0.6], [6, HIPS(-1)], [7, HIPS(1)], [8, HIPS(-1)]]);
move("aini-wish", rock(0.13, 0.15), { bounce: 0.035, hip: 1, sink: 0 }, [[1, P(OUT, { cRoll: 0.06 }), 0.7], [2, P(both(0.49, 0.10, 0.08), palms(0, -0.8, 0.6), fingers(1, -0.2, 0.1), elbows(1, -0.2, -0.3), { cRoll: -0.06 }), 0.6], [3, TOP, 0.7], [4, P(clapAt(0, 0.46, 0.13, 3), { hPitch: -0.18 }), 0.5], [5, P(clapAt(0, -0.05, 0.205, 1.6), { hPitch: 0.1 }), 0.7], [6, P(clapAt(0, -0.05, 0.205, 1.6), { hPitch: 0.06, hRoll: 0.12 })], [7, VEE, 0.6], [8, TO_FRIENDS(1), 0.6]]);
/** the last words: an arm waved slowly overhead, down by the cheek; a walk, a bow, and arms open */
move("aini-bye", rock(0.15, 0.2), { bounce: 0.03, hip: 1, sink: 0 }, [[1, P(UP_ONE(-1), HIPHAND(1)), 0.7], [2, P(UP_ONE(-1), HIPHAND(1), hand(-1, [0.02, 0.54, 0.11], [-0.3, 0, 1], [1, 0, -0.1], [-0.3, 1, 0])), 0.6], [3, P(UP_ONE(-1), HIPHAND(1), hand(-1, [0.22, 0.51, 0.09], [-0.3, 0, 1], [1, 0, -0.1], [0.3, 1, 0])), 0.6], [4, P(UP_ONE(-1), HIPHAND(1), hand(-1, [0.04, 0.54, 0.11], [-0.3, 0, 1], [1, 0, -0.1], [-0.3, 1, 0])), 0.6], [5, P(EAR(-1)), 0.6], [6, P(EAR(-1), { hRoll: 0.06 })], [7, TO_FRIENDS(-1), 0.6], [8, FOLDED(1), 0.6]]);
const BOW: Part = P(FOLDED(1), { pitch: 0.26, cPitch: 0.34, hPitch: 0.1, hRoll: 0, cRoll: 0 });
move("aini-end", [R(0, "step", 0.1, 0.03), L(1, "step", -0.1, 0.03), R(2, "step", 0.1), L(3, "step", -0.1), R(4, "step", 0.1), L(5, "step", -0.1), R(6, "step", 0.24, 0, 0.35), L(7, "lean", -0.22, 0, -0.3)], { bounce: 0.03, hip: 1, sink: 0 }, [[1, FOLDED(1), 0.6], [2, FOLDED(-1)], [3, UP_ONE(-1), 0.6], [4, P(BY_HEAD, { hRoll: 0.1 }), 0.6], [5, BOW, 0.7], [6, BOW], [7, P(OUT, { hPitch: -0.08 }), 0.5], [8, P(OUT, { hPitch: -0.1, hRoll: -0.1 })]]);

export const AINI_ANIMS = D;
