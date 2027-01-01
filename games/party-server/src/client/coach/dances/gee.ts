// Gee as Girls' Generation dance it in the video that's nothing but the dance (looked at half a beat at a time,
// 2026-12-31): shop-window dolls come to life, knees knock, the crab walk on "Gee gee gee gee, baby baby baby", hands
// over the mouth, a V at the temple, asleep on folded hands; then the chorus word by word: 반짝반짝 hands that flash,
// 깜짝깜짝 startled, 짜릿짜릿 a shiver, and the walk in profile. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { AKIMBO, P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { BASE, over, type Part } from "../pose";
import { during, pulse, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const CUTE = { bounce: 0.05, hip: 1.1, sink: 0.02 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
/** hands on the hips, the hips over there */
const HIPS = (s: Side, k = 1): Part => P(AKIMBO, { px: 0.035 * s * k, roll: 0.1 * s * k, cRoll: -0.13 * s * k, hRoll: -0.1 * s * k });
const TOUCH_SIDE: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.2, 0, 0.25), L(b + 1, "touch", 0.0, 0.04), L(b + 2, "step", -0.2, 0, -0.25), R(b + 3, "touch", 0.0, 0.04)]);

// ---------- the shop window

const FOLDED: Part = P({ hR: [-0.115, -0.165, 0.195], hL: [0.115, -0.125, 0.255] }, palms(0.1, -0.3, -1), { qR: [-0.98, 0.05, 0.1], qL: [0.98, 0.05, 0.1] }, elbows(0.9, -0.9, 0.1));
/** one hand at the chin, its elbow in the other */
const CHIN = (s: Side): Part => P(hand(s, [0.055, 0.005, 0.185], [-0.5, -0.1, -0.9], [0.5, -1, 0.15], [-0.25, 0.95, 0.05]), hand(flip(s), [-0.06, -0.235, 0.2], [0.1, 0.6, -0.8], [0.9, -0.8, 0.1], [-0.95, 0.1, 0.1]), { hRoll: -0.12 * s, hYaw: 0.16 * s });
const WIDE_OPEN = (s: Side): Part => P(both(0.46, 0.06, 0.16), palms(0, 0.5, 1), elbows(1, -0.5, -0.3), { cRoll: -0.1 * s, hYaw: 0.2 * s });
move("gee-doll", [R(0, "lean", 0.13, 0, 0.3), L(2, "lean", -0.13, 0, -0.3), R(4, "lean", 0.13, 0, 0.3), L(5, "lean", -0.13, 0, -0.3), R(6, "step", 0.3, 0, 0.5), L(7, "step", -0.14, 0, -0.2)], { bounce: 0.015, hip: 1.4, sink: 0 }, [[1, P(FOLDED, { hRoll: -0.1, cRoll: 0.05 }), 0.5], [3, CHIN(-1), 0.5], [4, P(CHIN(-1), { hYaw: 0.25, hRoll: 0.16 })], [5, HIPS(1), 0.5], [6, HIPS(-1)], [7, WIDE_OPEN(1), 0.36], [8, P(AKIMBO, { hPitch: -0.06 }), 0.5]]);

// ---------- the verse

/** two fingers beside an eye */
const V_EYE = (s: Side): Part => P(hand(s, [0.165, 0.185, 0.105], [-0.3, 0, 1], [1, -0.8, 0.1], [-0.55, 0.8, 0.1]), HIPHAND(flip(s)), { hRoll: -0.16 * s, hYaw: 0.08 * s });
/** the hands turned up at the hips like a penguin's */
const PENGUIN = (s: Side): Part => P(both(0.29, -0.40, 0.04), palms(0, -1, 0.1), fingers(0.9, 0.35, 0.15), elbows(0.9, 0, -0.6), { cRoll: 0.1 * s, hRoll: -0.12 * s });
move("gee-knees", rock(0.115, -0.1), { bounce: 0.045, hip: 1.9, sink: 0.05 }, [[1, HIPS(1, 0.6)], [2, HIPS(-1, 0.6)], [3, HIPS(1, 0.6)], [4, HIPS(-1, 0.6)], [5, V_EYE(1), 0.42], [6, P(V_EYE(1), { hRoll: 0.02 })], [7, PENGUIN(1), 0.42], [7.5, PENGUIN(-1), 0.4], [8, PENGUIN(1), 0.4]]);
/** palms up at the waist: who knows? */
const SHRUG = (s: Side): Part => P(both(0.34, -0.20, 0.2), palms(0, 1, 0.3), fingers(0.75, 0.1, 0.6), elbows(0.4, -1, -0.5), { px: 0.03 * s, roll: 0.1 * s, cRoll: -0.15 * s, hRoll: -0.16 * s, sR: [0.045, 0], sL: [0.045, 0] });
const ON_HEART: Part = P({ hR: [0.045, -0.105, 0.19], hL: [-0.045, -0.13, 0.215] }, palms(-0.15, 0, -1), { qR: [-0.85, 0.5, 0], qL: [0.85, 0.5, 0] }, elbows(0.9, -0.8, 0));
const HAIR: Part = P(both(0.195, 0.19, 0.03), palms(-0.9, 0, 0.2), fingers(-0.25, 0.9, -0.2), elbows(1, 0.05, -0.1), { hPitch: -0.06 });
const ARM_UP = (s: Side): Part => P(hand(s, [0.13, 0.545, 0.09], [-0.3, 0, 1], [1, -0.1, -0.2], [0, 1, 0.05]), HIPHAND(flip(s)), { cRoll: 0.14 * s, hRoll: -0.1 * s, px: -0.035 * s, roll: -0.08 * s });
move("gee-shrug", [...rock(0.17, 0.2, 7), R(7, "knee", 0.13, 0.12, 0.1)], CUTE, [[1, SHRUG(1)], [2, SHRUG(-1)], [3, SHRUG(1)], [4, ON_HEART, 0.42], [5, HAIR, 0.46], [6, ARM_UP(-1), 0.42], [7, ARM_UP(1), 0.5], [8, HIPS(-1), 0.42]]);
const ON_KNEES: Part = P(both(0.165, -0.50, 0.24), palms(0, -0.4, -1), fingers(0, -1, 0.1), elbows(0.9, -0.2, -0.4), { pitch: 0.30, cPitch: 0.34, hPitch: -0.24, py: -0.12 });
const ALONG: Part = P(both(0.17, -0.44, 0.14), palms(-0.5, 0, -1), fingers(0, -1, 0.1), elbows(1, 0, -0.6), { cPitch: 0.06 });
const SWEPT = (s: Side): Part => P({ hR: s > 0 ? [0.5, 0.17, 0.12] : [0.02, 0.06, 0.32], hL: s > 0 ? [-0.02, 0.06, 0.32] : [-0.5, 0.17, 0.12] }, palms(0, 0, 1), elbows(1, -0.3, -0.2), { cRoll: -0.1 * s, hYaw: 0.25 * s, cYaw: 0.1 * s });
move("gee-brush", [R(0, "step", 0.17, 0, 0.2), L(1, "step", -0.17, 0, -0.2), ...rock(0.19, 0.22).slice(2)], CUTE, [[1, P(ALONG, { hPitch: 0.06 }), 0.42], [1.5, ON_KNEES, 0.42], [2, P(ALONG, { cPitch: -0.08, hPitch: -0.14 }), 0.42], [3, P(both(0.16, 0.5, 0.14), palms(0, 0, 1), elbows(1, 0, -0.2), { hPitch: -0.16 }), 0.56, P(both(0.05, 0.1, 0.34), palms(0, 0, -1))], [4, SWEPT(1), 0.46], [5, HAIR, 0.46], [6, ARM_UP(-1), 0.42], [7, HIPS(1), 0.46], [8, HIPS(-1)]]);

/** the crab: hands on the hips, out with a knee and down, in and up, four to the right, four back */
const CRAB_FEET: Fall[] = [
  ...[0, 1, 2, 3].flatMap((k) => [R(k, "step", 0.24 + 0.075 * k, 0, 0.72), L(k + 0.5, "step", -0.04 + 0.075 * (k + 1), 0, -0.1)]),
  ...[0, 1, 2, 3].flatMap((k) => [L(4 + k, "step", 0.06 - 0.1 * k, 0, -0.72), R(4.5 + k, k === 3 ? "touch" : "step", 0.34 - 0.1 * (k + 1), 0, 0.1)]),
];
move("gee-crab", CRAB_FEET, { bounce: 0, hip: 0.8, sink: 0.02 }, (p) => {
  const q = wrap(p), s = q < 3.75 ? 1 : -1;
  const d = pulse(q);
  return over(BASE, P(AKIMBO, { py: -0.15 * d, roll: 0.05 * s * d, cRoll: -0.09 * s * d, hRoll: -0.12 * s * d, hYaw: 0.14 * s, cPitch: 0.05 * d }));
});
const LISTEN = (s: Side): Part => P(hand(s, [0.185, 0.155, 0.035], [-0.6, 0, 0.8], [1, -0.5, -0.1], [-0.3, 0.9, 0.1]), HIPHAND(flip(s)), { hRoll: -0.2 * s, cRoll: -0.08 * s, px: 0.03 * s, roll: 0.07 * s });
const FLOWER: Part = P(both(0.07, -0.035, 0.175), palms(-0.45, 0.35, -0.8), fingers(0.35, 0.9, 0.05), elbows(0.5, -1, 0), { hPitch: -0.06 });
const HUSH: Part = P({ hR: [0.05, 0.045, 0.195], hL: [-0.05, 0.03, 0.2] }, palms(-0.2, 0, -1), { qR: [-0.6, 0.8, 0], qL: [0.6, 0.8, 0] }, elbows(0.7, -1, 0.05));
move("gee-ear", rock(0.16, 0.2), CUTE, [[1, HIPS(1)], [2, HIPS(-1)], [3, LISTEN(-1), 0.46], [4, P(LISTEN(-1), { hRoll: 0.1 })], [5, LISTEN(1), 0.5], [6, P(LISTEN(1), { hRoll: -0.1 })], [7, P(FLOWER, { hRoll: 0.12 }), 0.46], [7.5, P(FLOWER, { hRoll: -0.12 }), 0.4], [8, P(HUSH, { hRoll: 0.08 }), 0.4]]);
/** hands over the mouth, knees together to one side and the other; then away with bent arms swinging */
const SWING = (s: Side): Part => P(hand(s, [0.17, -0.06, 0.30], [-1, 0, 0], [0.4, -1, -0.3]), hand(flip(s), [0.26, -0.24, -0.02], [-1, 0, 0], [0.4, -0.7, -1]), { cYaw: -0.18 * s, hYaw: 0.1 * s, cRoll: 0.05 * s });
move("gee-shy", [R(0, "step", 0.13, 0.02, 0.05), L(0.5, "touch", 0.0, 0.05, 0.1), L(1, "step", -0.13, 0.02, -0.05), R(1.5, "touch", 0.0, 0.05, -0.1), R(2, "step", 0.13, 0.02, 0.05), L(2.5, "touch", 0.0, 0.05, 0.1), L(3, "step", -0.13, 0.02, -0.05), R(3.5, "touch", 0.0, 0.05, -0.1), R(4, "step", 0.12), L(5, "step", -0.12), R(6, "step", 0.12), L(7, "step", -0.12)], { bounce: 0.055, hip: 1.2, sink: 0.06 }, [[1, P(HUSH, { hRoll: -0.14, cRoll: 0.08, cPitch: 0.06 })], [2, P(HUSH, { hRoll: 0.14, cRoll: -0.08, cPitch: 0.06 })], [3, P(HUSH, { hRoll: -0.14, cRoll: 0.08, cPitch: 0.06 })], [4, P(HUSH, { hRoll: 0.14, cRoll: -0.08, cPitch: 0.06 })], [5, SWING(-1), 0.5], [6, SWING(1)], [7, SWING(-1)], [8, SWING(1)]]);
/** arms folded; then a V at the temple, that elbow on the other hand */
const TEMPLE = (s: Side): Part => P(hand(s, [0.15, 0.175, 0.125], [-0.2, 0, 1], [0.55, -1, 0.25], [-0.5, 0.85, 0.05]), hand(flip(s), [-0.085, -0.145, 0.2], [0, 0.55, -0.8], [0.9, -0.9, 0.1], [-0.95, 0.15, 0.1]), { hRoll: -0.14 * s });
move("gee-v", [R(0, "step", 0.15, 0, 0.2), L(1, "touch", 0.01, 0.04), L(2, "step", -0.15, 0, -0.2), R(3, "touch", -0.01, 0.04), ...rock(0.13, 0.15).slice(4)], { bounce: 0.05, hip: 1.2, sink: 0.02 }, [[1, P(FOLDED, { hRoll: -0.08, cRoll: 0.04 }), 0.5], [2, P(FOLDED, { hRoll: 0.1, hYaw: 0.14 })], [3, P(FOLDED, { hRoll: 0.06, cRoll: -0.05, hYaw: -0.14 })], [4, TEMPLE(-1), 0.46], [5, P(TEMPLE(-1), { hRoll: 0.24, px: 0.03 })], [6, P(TEMPLE(-1), { hRoll: 0.02, px: -0.03 })], [7, P(TEMPLE(-1), { hRoll: 0.24, px: 0.03 })], [8, P(clapAt(0, -0.10, 0.24, 1.2), { hPitch: 0.06 }), 0.5]]);
const PLEAD = (s: Side, low: number): Part => P(clapAt(0.0, -0.055, 0.205, 1.6), { hRoll: -0.2 * s, cRoll: -0.12 * s, px: 0.06 * s, roll: 0.08 * s, py: -0.05 * low, cPitch: 0.05 * low });
const BREEZE = (s: Side): Part => P({ hR: [0.26 + 0.14 * s, 0.10 + 0.14 * s, 0.16], hL: [-0.26 + 0.14 * s, 0.10 - 0.14 * s, 0.16] }, palms(0, 0.1, 1), elbows(0.9, -0.8, -0.2), { cRoll: -0.1 * s, hRoll: 0.08 * s, hYaw: 0.16 * s });
move("gee-plead", rock(0.19, 0.22), { bounce: 0.05, hip: 1.2, sink: 0.03 }, [[1, PLEAD(1, 0), 0.46], [2, PLEAD(-1, 1)], [3, PLEAD(1, 0)], [4, PLEAD(-1, 1)], [5, BREEZE(1), 0.5], [6, BREEZE(-1)], [7, BREEZE(1)], [8, BREEZE(-1)]]);
/** asleep on folded hands, leaning on one leg; then wide awake, wagging a finger */
const ASLEEP = (s: Side, k = 1): Part => P({ hR: [0.115 * s + 0.022, 0.045, 0.13], hL: [0.115 * s - 0.022, 0.045, 0.13] }, palms(-1, 0, 0), fingers(0, 0.95, 0.15), elbows(0.8, -0.9, 0.05), { hRoll: -0.34 * s * k, cRoll: -0.14 * s * k, px: 0.07 * s, roll: 0.05 * s });
const WAG = (s: Side, t: Side): Part => P(hand(s, [0.235 + 0.055 * t, 0.10, 0.24], [0, 0, 1], [0.8, -1, -0.1], [0.3 * t, 1, 0]), HIPHAND(flip(s)), { hRoll: -0.09 * t * s, hYaw: 0.06 * s, px: 0.025 * t * s });
move("gee-dream", [R(0, "step", 0.26, 0, 0.4), L(1, "lean", -0.2, 0, -0.2), R(2, "lean", 0.26, 0, 0.4), L(3, "step", -0.2, 0, -0.3), ...rock(0.18, 0.2).slice(4)], CUTE, [[1, ASLEEP(1), 0.5], [2, ASLEEP(1, 0.55)], [3, ASLEEP(1)], [4, P(both(0.42, -0.30, 0.12), palms(0, 0.3, 1), elbows(1, -0.6, -0.3), { hPitch: -0.14, cRoll: 0.1 }), 0.4], [5, WAG(1, 1), 0.5], [5.5, WAG(1, -1), 0.36], [6, WAG(1, 1), 0.36], [7, WAG(-1, 1), 0.5], [7.5, WAG(-1, -1), 0.36], [8, WAG(-1, 1), 0.36]]);
/** two hops; then one hand on the hip, and the other points, hides behind the head, holds a cheek, flies up */
const POINT_SIDE = (s: Side): Part => P(hand(s, [0.40, 0.21, 0.26], [0, -0.6, 0.8], [0.9, -0.5, -0.1], [0.75, 0.45, 0.5]), HIPHAND(flip(s)), { hYaw: 0.28 * s, cRoll: -0.06 * s, px: -0.03 * s, roll: -0.08 * s });
const BEHIND = (s: Side): Part => P(hand(s, [0.175, 0.225, -0.055], [-0.8, 0, 0.5], [1, 0.2, -0.1], [-0.4, 0.75, -0.3]), HIPHAND(flip(s)), { hRoll: 0.12 * s, cRoll: 0.12 * s, px: -0.05 * s, roll: -0.14 * s });
const CHEEK = (s: Side): Part => P(hand(s, [0.125, 0.045, 0.135], [-0.9, 0, -0.35], [0.8, -0.9, 0], [-0.1, 0.95, 0.05]), HIPHAND(flip(s)), { hRoll: -0.2 * s, cRoll: -0.07 * s });
move("gee-tick", [R(0, "knee", 0.12, 0.10, 0.1), R(0.5, "step", 0.13), L(1, "knee", -0.12, 0.10, -0.1), L(1.5, "step", -0.15), R(2, "step", 0.24, 0, 0.4), L(3, "lean", -0.16, 0, -0.2), R(4, "lean", 0.24, 0, 0.4), L(5, "lean", -0.16, 0, -0.2), R(6, "lean", 0.24, 0, 0.3), L(7, "lean", -0.16, 0, -0.2)], { bounce: 0.045, hip: 1.5, sink: 0.01 }, [[1, P(HIPS(-1), { hPitch: -0.08 })], [2, P(HIPS(1), { hPitch: -0.08 })], [3, WAG(-1, 1), 0.46], [4, POINT_SIDE(-1), 0.42], [5, BEHIND(-1), 0.5], [6, P(BEHIND(-1), { px: -0.04, roll: -0.05 })], [7, CHEEK(-1), 0.46], [8, ARM_UP(-1), 0.5]]);

// ---------- the chorus, word by word

/** "so sparkling": hands open by the head, flashing, up and down; "I'm dazzled": over the eyes; "no no no no no": a finger */
const FLASH = (low: number): Part => P(both(0.245 - 0.02 * low, 0.24 - 0.10 * low, 0.13), palms(0, 0, 1), fingers(0.18, 1, 0), elbows(1, -0.9, 0), { py: -0.07 * low, hPitch: -0.06 });
const DAZZLED: Part = P(both(0.085, 0.205, 0.17), palms(0, -0.5, 0.9), { qR: [-0.95, 0.25, 0.1], qL: [0.95, 0.25, 0.1] }, elbows(1, 0.05, 0.1), { hPitch: 0.08, cPitch: -0.06 });
move("gee-sparkle", rock(0.17, 0.25), { bounce: 0.02, hip: 0.9, sink: 0.02 }, [[1, FLASH(0)], [1.5, FLASH(1), 0.4], [2, FLASH(0), 0.4], [2.5, FLASH(1), 0.4], [3, FLASH(0), 0.4], [3.5, FLASH(1), 0.4], [4, FLASH(0), 0.4], [5, DAZZLED, 0.5], [6, WAG(1, 1), 0.46], [6.5, WAG(1, -1), 0.36], [7, WAG(1, 1), 0.36], [7.5, WAG(1, -1), 0.36], [8, WAG(1, 1), 0.36]], {
  extra: (p, o) => {
    const w = during(wrap(p), 0.1, 3.7) * Math.sin(2 * TAU * p);
    o.pR = [o.pR[0] + 0.5 * w, o.pR[1], o.pR[2]];
    o.pL = [o.pL[0] - 0.5 * w, o.pL[1], o.pL[2]];
  },
});
/** "startled, startled": an arm thrown out, a jump with the hands up by the face; "oh oh oh oh oh": the shoulders */
const STARTLED = (s: Side): Part => P(both(0.20, 0.115, 0.17), palms(-0.1, 0, 1), fingers(0.12, 1, 0), elbows(0.9, -1, 0), { hPitch: -0.12, hYaw: 0.12 * s, pitch: -0.05 });
const LOW_OPEN = (s: Side): Part => P(both(0.36, -0.29, 0.14), palms(0, 0.4, 1), fingers(0.6, -0.7, 0.3), elbows(0.8, -0.5, -0.6), { px: 0.045 * s, roll: 0.12 * s, cRoll: -0.15 * s, hRoll: -0.1 * s, sR: [0.03 + 0.04 * s, 0], sL: [0.03 - 0.04 * s, 0] });
move("gee-surprise", [R(0, "step", 0.24, 0, 0.35), L(1, "step", -0.1), R(2, "step", 0.1, -0.04), L(2.06, "step", -0.1, -0.04), R(3, "step", 0.1, -0.04), L(3.06, "step", -0.1, -0.04), ...rock(0.16, 0.2).slice(4)], CUTE, [[1, P(SWEPT(-1), HIPHAND(1)), 0.46], [2, HIPS(1), 0.42], [3, STARTLED(1), 0.3], [3.5, P(HUSH, { hRoll: -0.08 }), 0.34], [4, STARTLED(-1), 0.3], [5, LOW_OPEN(1), 0.5], [6, LOW_OPEN(-1)], [7, LOW_OPEN(1)], [7.5, LOW_OPEN(-1), 0.36], [8, LOW_OPEN(1), 0.36]], {
  extra: (p, o) => {
    const q = wrap(p);
    o.py += 0.05 * (Math.exp(-(((q - 1.8) / 0.13) ** 2)) + Math.exp(-(((q - 2.8) / 0.13) ** 2)));
  },
});
/** "a tingle": an arm up, the other; it runs down the shoulders; "I'm shaking": fists up; "gee gee gee gee gee": two knees of the crab */
const SHAKING: Part = P(both(0.30, -0.28, 0.12), palms(-0.6, 0, 0.6), fingers(0.2, -0.9, 0.3), elbows(0.7, -0.5, -0.7), { hPitch: -0.14, cPitch: -0.05, py: -0.05 });
const MUSCLES: Part = P(both(0.28, 0.24, 0.08), palms(-0.4, 0, 1), elbows(1, -0.45, -0.1), { hPitch: -0.1 });
move("gee-shiver", [...rock(0.17, 0.25, 6), R(6, "step", 0.27, 0, 0.6), L(7, "step", -0.2, 0, -0.5)], CUTE, [[1, ARM_UP(1), 0.46], [2, ARM_UP(-1), 0.5], [3, SHAKING, 0.5], [4, P(SHAKING, { py: -0.08 })], [5, MUSCLES, 0.46], [6, P(FLOWER, { py: -0.09, cPitch: 0.1 }), 0.46], [7, P(HIPS(1), { py: -0.1 }), 0.46], [8, P(HIPS(-1), { py: -0.1 })]], {
  extra: (p, o) => {
    const w = during(wrap(p), 1.7, 3.6) * Math.sin(3 * TAU * p);
    o.sR = [0.02 + 0.035 * w, 0.03 * w];
    o.sL = [0.02 - 0.035 * w, -0.03 * w];
    o.cYaw += 0.09 * w;
    o.px += 0.012 * w;
  },
});
/** "eyes that shine", a kiss of a hand; "oh yeah": both hands push away; "a sweet scent": an arm out, a hand over the brow; then a run in profile */
const KISS: Part = P(hand(-1, [0.05, 0.045, 0.205], [-0.35, -0.2, -1], [0.9, -0.8, 0.2], [-0.4, 0.85, -0.15]), HIPHAND(1), { hRoll: 0.1, cRoll: 0.06 });
const PUSH = (s: Side): Part => P({ hR: [0.14 + 0.26 * s, -0.02, 0.33], hL: [-0.14 + 0.26 * s, -0.02, 0.33] }, palms(0.1, 0, 1), fingers(0, 1, 0.1), elbows(0.7, -1, -0.2), { cYaw: 0.38 * s, hYaw: 0.2 * s });
const OUT = (s: Side): Part => P(hand(s, [0.50, 0.02, 0.14], [0, 0.6, 0.8], [0.8, -0.8, -0.2], [0.95, 0.1, 0.2]), HIPHAND(flip(s)), { cRoll: -0.12 * s, hYaw: 0.22 * s, px: -0.04 * s });
const SALUTE = (s: Side): Part => P(hand(s, [0.135, 0.262, 0.135], [-0.1, -0.9, 0.35], [1, 0.05, 0], [-0.95, 0.12, 0.15]), HIPHAND(flip(s)), { hRoll: -0.1 * s, hYaw: 0.1 * s });
const RUNNING = (s: Side): Part => P(hand(s, [0.17, 0.05, 0.26], [-1, 0, 0], [0.5, -1, -0.1]), hand(flip(s), [0.17, -0.10, 0.21], [-1, 0, 0], [0.5, -1, -0.3]), { cRoll: -0.06 * s, hRoll: 0.05 * s, cPitch: 0.05 });
move("gee-scent", [R(0, "step", 0.25, 0, 0.35), L(1, "lean", -0.2, 0, -0.1), R(2, "lean", 0.2, 0, 0.3), L(3, "touch", -0.34, 0.02, -0.5), L(4, "step", -0.15, 0, -0.1), R(5, "step", 0.13, 0, 0.3), L(6, "step", -0.13, 0.02, 0.2), R(7, "touch", 0.12, 0, 0.3)], CUTE, [[1, KISS, 0.46], [2, PUSH(1), 0.4], [3, HIPS(1), 0.46], [4, OUT(-1), 0.42], [5, SALUTE(-1), 0.46], [6, P(SALUTE(-1), { py: -0.05, hRoll: 0.2, px: 0.03 })], [7, RUNNING(1), 0.46], [7.5, RUNNING(-1), 0.4], [8, RUNNING(1), 0.4]], { face: (p) => 0.55 * during(wrap(p), 6.0, 8.3, 0.5) });
/** half a phrase in profile, hands on the hips, the hips bumped back on every beat (counted from 5) */
const SEAT = (k: number): Part => P(AKIMBO, { pitch: 0.16 + 0.14 * k, cPitch: 0.05 + 0.1 * k, pz: -0.03 - 0.05 * k, py: -0.06 - 0.02 * k, hPitch: -0.14, hYaw: -0.3 });
const BUMPS: Hit[] = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, SEAT(1), 0.3], [c + 0.5, SEAT(0), 0.34]]);
move("gee-bump", [R(0, "lean", 0.14, 0.04, 0.35), L(1, "lean", -0.13, -0.03, 0.15), R(2, "lean", 0.14, 0.04, 0.35), L(3, "lean", -0.13, -0.03, 0.15)], { bounce: 0, hip: 0.5, sink: 0.05, over: 0.5 }, [...BUMPS.slice(0, 8)], { len: 4, face: () => 0.75 });

// ---------- verse two, and the slow part

/** arms spread, up like a muscle man; cheeks; then two fingers up beside the head, like antennae */
const SPREAD: Part = P(both(0.47, -0.17, 0.14), palms(0, 0.3, 1), fingers(0.8, -0.4, 0.2), elbows(1, -0.6, -0.3), { hPitch: -0.05 });
const CHEEKS = (s: Side): Part => P(both(0.118, 0.035, 0.135), palms(-0.85, 0, -0.45), fingers(0, 0.97, -0.1), elbows(0.8, -1, 0), { hRoll: -0.18 * s, cRoll: -0.08 * s });
const ANTENNAE = (s: Side): Part => P(both(0.175, 0.30, 0.07), palms(-0.4, 0, 1), fingers(0.08, 1, 0), elbows(1, -0.55, -0.1), { hRoll: -0.16 * s, cRoll: -0.1 * s, px: 0.04 * s, roll: 0.07 * s });
move("gee-antenna", [R(0, "step", 0.28, 0, 0.35), L(1, "lean", -0.2, 0, -0.25), ...rock(0.19, 0.22).slice(2)], { bounce: 0.06, hip: 1.1, sink: 0.02 }, [[1, SPREAD, 0.5], [2, MUSCLES, 0.46], [3, CHEEKS(1), 0.46], [4, CHEEKS(-1)], [5, ANTENNAE(1), 0.5], [6, ANTENNAE(-1)], [7, ANTENNAE(1)], [8, ANTENNAE(-1)]]);
/** hands folded on the heart, one foot across the other; an arm round and out; a cheek in a hand, the hips in profile */
const HELD = (s: Side): Part => P(ON_HEART, { hRoll: -0.14 * s, cRoll: -0.05 * s, hPitch: 0.05 });
move("gee-heart", [R(0, "step", 0.05, 0.13, 0.1), L(2, "step", -0.05, 0.13, -0.1), R(4, "step", 0.14, 0, 0.2), L(5, "step", -0.15, 0, -0.1), R(6, "lean", 0.15, 0, 0.3), L(7, "lean", -0.15, 0, -0.1)], { bounce: 0.04, hip: 1.3, sink: 0.01 }, [[1, HELD(1), 0.5], [2, P(HELD(1), { hPitch: 0.1 })], [3, HELD(-1), 0.5], [4, P(HELD(-1), { hPitch: 0.1 })], [5, OUT(-1), 0.5], [6, CHEEK(-1), 0.56, P(hand(-1, [0.2, 0.5, 0.1], [0, 0, 1], [1, 0, -0.2]))], [7, P(CHEEK(-1), { px: 0.06, roll: 0.14, hRoll: 0.1 })], [8, P(CHEEK(-1), { px: -0.06, roll: -0.14 })]]);
/** a fist up, across the face and out again, the hips twisting under it; then both hands round the mouth */
const FIST = (s: Side): Part => P(hand(s, [0.265, 0.27, 0.12], [-0.9, 0, 0.3], [1, -0.7, 0]), HIPHAND(flip(s)), { cRoll: 0.05 * s, hYaw: 0.16 * s });
const ACROSS: Part = P(hand(1, [-0.04, 0.10, 0.25], [-0.2, 0, -1], [0.9, -0.3, 0.3], [-0.9, 0.3, 0]), HIPHAND(-1), { hYaw: -0.1, hPitch: 0.06 });
const CALLING = (s: Side): Part => P(...([1, -1] as const).map((k) => hand(k, [0.105, 0.05, 0.19], [-0.85, 0, -0.45], [0.8, -1, 0.1], [0.05, 0.75, 0.6])), { hYaw: 0.3 * s, cYaw: 0.14 * s, hPitch: -0.04, cPitch: 0.08, hRoll: -0.06 * s });
move("gee-knock", rock(0.18, 0.25), { bounce: 0.045, hip: 1.5, sink: 0.01 }, [[1, FIST(1), 0.5], [2, ACROSS, 0.46], [3, FIST(1), 0.46], [3.5, P(FIST(1), hand(1, [0.255, 0.18, 0.17], [-0.9, 0, 0.3], [1, -0.7, 0])), 0.3], [4, FIST(1), 0.3], [5, CALLING(1), 0.5], [6, P(CALLING(1), { py: -0.05 })], [7, CALLING(-1), 0.5], [8, P(CALLING(-1), { py: -0.05 })]]);
/** arms folded, swaying; a duck, and a look out from under a hand */
move("gee-lookout", rock(0.17, 0.2), { bounce: 0.045, hip: 1.2, sink: 0.02 }, [[1, P(FOLDED, { hRoll: -0.12, cRoll: 0.05 }), 0.5], [2, P(FOLDED, { hRoll: 0.12, cRoll: -0.05 })], [3, P(FOLDED, { hRoll: -0.12, cRoll: 0.05 })], [4, P(HAIR, { py: -0.10, cPitch: 0.22, hPitch: 0.12 }), 0.5], [5, SALUTE(1), 0.5], [6, P(SALUTE(1), { hYaw: -0.25, hRoll: 0.06 })], [7, SALUTE(-1), 0.5], [8, P(SALUTE(-1), { hYaw: 0.25, hRoll: -0.06 })]]);

export const GEE_ANIMS = D;
