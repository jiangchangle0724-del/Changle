// Levitating as Dua Lipa dances it in the video (half a beat at a time, 2026-12-31). The choruses are her dance in the
// lift, count for count: palms low, a finger at you and an arm to the sky; an arm over her head, round to show her back,
// looking over her shoulder; a hand in front of her face, one arm up and one down, and palms up. Then the disco on the
// lit floor, the finger and the claps, and what goes on around it: a button pressed and off it goes, the lift jolting,
// roller skates, no gravity, hands framing a face. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part, type Pose } from "../pose";
import { from, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const SMOOTH = { bounce: 0.03, hip: 1.5, sink: 0.015 };
const TAPS: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.20, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.20, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const LOW = (s: Side): Part => hand(s, [0.25, -0.44, 0.06], [-0.9, 0, 0.3], [0.6, -0.3, -0.9]);
/** a hand on the front of the thigh */
const THIGH = (s: Side): Part => hand(s, [0.19, -0.47, 0.12], [-0.3, -0.2, -0.9], [0.9, 0.1, -0.5], [-0.1, -1, 0.1]);
/** palms pressing the air down by the hips */
const PRESS = (k = 0, wide = 0): Part => P(both(0.33 + 0.1 * wide, -0.34 - 0.035 * k + 0.08 * wide, 0.16), palms(-0.1, -1, 0.15), fingers(0.6, 0.05, 0.8), elbows(0.9, -0.1, -0.7), { hPitch: -0.04 });
const SKY = (s: Side): Part => hand(s, [0.20, 0.56, 0.05], [-0.3, 0, 1], [1, 0, -0.2], [0.1, 1, 0]);
/** an arm out to the side, palm up, at the shoulder */
const OUT = (s: Side): Part => hand(s, [0.52, 0.03, 0.15], [0, 0.75, 0.6], [0.3, -1, -0.1], [0.95, 0.05, 0.25]);
/** an arm bent over the head */
const OVERHEAD = (s: Side): Part => hand(s, [-0.03, 0.49, 0.0], [0, -1, 0], [1, 0.45, 0], [-1, 0, 0.1]);
const INHAIR = (s: Side): Part => hand(s, [0.150, 0.235, -0.06], [-0.9, 0.1, 0.2], [1, 0.25, 0.1], [-0.7, 0.3, -0.62]);
const WAIST = (s: Side): Part => hand(s, [-0.07, -0.20, 0.215], [0, 0, -1], [1, -0.4, 0], [-1, 0, 0]);
const CHEST = (s: Side): Part => hand(s, [-0.03, -0.07, 0.205], [0, 0, -1], [1, -0.6, 0], [-0.85, 0.5, 0]);
const HEART: Part = P({ hR: [-0.05, -0.08, 0.19], hL: [0.05, -0.10, 0.225] }, palms(0, 0, -1), { qR: [-0.8, 0.55, 0], qL: [0.8, 0.55, 0] }, elbows(0.9, -0.7, 0), { hPitch: 0.06 });
const WIDE = (k = 0): Part => P(both(0.53, 0.07 + 0.05 * k, 0.07), palms(0, 0.4, 0.9), fingers(1, 0.15, 0.1), elbows(1, -0.3, -0.3), { hPitch: -0.1, cPitch: -0.07 });
/** a finger held up in front of the shoulder */
const FINGER = (s: Side): Part => hand(s, [0.17, 0.10, 0.30], [-0.1, 0, 1], [0.8, -0.9, 0], [0, 1, 0.05]);
const YOU = (s: Side): Part => hand(s, [0.07, 0.05, 0.53], [0, -1, 0.1], [0.7, -0.9, 0], [0, 0.05, 1]);

// ---------- the chorus, in the lift

/** the shoulders, one up and then the other, twice a beat */
const shimmy = (o: Pose, p: number, k: number) => {
  const s = Math.sin(2 * TAU * p) * k;
  o.sR = [0.018 * s, 0.034 * s];
  o.sL = [-0.018 * s, -0.034 * s];
};
/** palms low and the shoulders going; a finger at you, in to the chest; the other arm out, and up to the sky */
move("lev-moon", rock(0.17, 0.3), SMOOTH, [[1, PRESS(1), 0.5], [2, PRESS(0)], [3, PRESS(1)], [4, PRESS(0)], [5, P(FINGER(-1), LOW(1), { hYaw: -0.08 }), 0.42], [5.5, P(YOU(-1), LOW(1), { cYaw: 0.12 }), 0.34], [6, P(CHEST(-1), LOW(1), { cYaw: 0.04 }), 0.4], [6.5, P(OUT(1), LOW(-1), { hYaw: 0.24 }), 0.4], [7, P(SKY(1), LOW(-1), { hPitch: -0.2, hYaw: 0.14, cRoll: -0.06 }), 0.4], [8, P(SKY(1), LOW(-1), { hPitch: -0.2, hYaw: 0.14, cRoll: 0.06 })]], { extra: (p, o) => shimmy(o, p, 1 - from(wrap(p), 3.4, 4)) });

const BACKED = 2.4;
const BACKWARDS: Fall[] = [R(0, "step", 0.17, 0, 0.3), L(1, "step", -0.15, 0, -0.2), R(1.7, "step", 0.03, -0.12, 1.3), L(2.3, "step", 0.15, 0.03, BACKED), R(3, "step", -0.13, -0.02, BACKED), L(4, "lean", 0.15, 0.03, BACKED), R(5, "lean", -0.13, -0.02, BACKED), L(6, "lean", 0.15, 0.03, BACKED), R(6.55, "step", 0.02, 0.13, 0.9), L(7.05, "step", -0.16, 0, -0.25)];
/** an arm over your head, out; round to the back, both arms up; look over your shoulder, hips; and open to the front */
move("lev-need", BACKWARDS, { bounce: 0.03, hip: 1.3, sink: 0.015, turn: 0 }, [[1, P(OVERHEAD(-1), THIGH(1), { cRoll: 0.1, hRoll: 0.08 }), 0.5], [1.5, P(INHAIR(-1), THIGH(1), { cRoll: 0.08, hPitch: -0.1 }), 0.36], [2, P(OUT(-1), HIPHAND(1), { hYaw: -0.2 }), 0.4], [3, P(HIPHAND(1), HIPHAND(-1)), 0.5], [4, P(SKY(1), SKY(-1), { hPitch: -0.14 }), 0.46], [4.6, P(SKY(1), INHAIR(-1), { hYaw: -0.5 }), 0.4], [5, P(SKY(1), LOW(-1), { hYaw: -1.15, cYaw: -0.45, hPitch: 0.04 }), 0.4], [6, P(SKY(1), LOW(-1), { hYaw: -1.15, cYaw: -0.45, hPitch: 0.04 })], [7, P(CHEST(1), LOW(-1), { hYaw: -0.3 }), 0.44], [8, P(both(0.44, 0.34, 0.10), palms(0, 0.2, 1), fingers(0.75, 0.65, 0), elbows(1, -0.2, -0.2), { hPitch: -0.12, cPitch: -0.08 }), 0.44]], {
  face: (p) => { const q = wrap(p); return BACKED * from(q, 1.5, 2.7) * (1 - from(q, 5.75, 6.95)); },
});

const PUSH = (s: Side, k = 1): Part => hand(s, [0.0, 0.14, 0.34 + 0.08 * k], [0, 0.1, 1], [1, -0.5, 0], [-0.35, 0.95, 0]);
const DIAGONAL = (s: Side, k = 0): Part => P(hand(s, [0.40 + 0.02 * k, 0.40 + 0.03 * k, 0.08], [-0.2, 0, 1], [0.8, -0.5, -0.2], [0.7, 0.75, 0]), hand(flip(s), [0.38 + 0.02 * k, -0.30 - 0.03 * k, 0.10], [-0.3, -0.2, 0.9], [0.9, -0.2, -0.5], [0.8, -0.65, 0.1]), { hYaw: 0.28 * s, hPitch: -0.12, cRoll: 0.1 * s });
/** a palm in front of your face, twice; an arm over your head, one round your waist; one up and one down; down, out, in; palms up */
move("lev-shine", rock(0.19, 0.3), SMOOTH, [[1, P(PUSH(1), LOW(-1)), 0.46], [1.5, P(PUSH(1, 0), LOW(-1)), 0.34], [2, P(PUSH(1), LOW(-1), { hRoll: 0.05 }), 0.34], [2.5, P(OUT(-1), WAIST(1), { hYaw: -0.24 }), 0.4], [3, P(OVERHEAD(-1), WAIST(1), { cRoll: 0.08, hRoll: 0.06 }), 0.4], [3.5, P(both(0.27, 0.10, 0.18), palms(0, 0, 1), fingers(0.1, 1, 0), elbows(0.9, -0.9, -0.2)), 0.36], [4, DIAGONAL(1), 0.36], [4.5, DIAGONAL(1, 1), 0.32], [5, P({ hR: [0.24, -0.34, 0.2], hL: [0.04, -0.33, 0.28] }, palms(0, -0.6, -0.6), fingers(0.2, -0.8, 0.5), elbows(0.8, -0.1, -0.5), { cYaw: 0.24, cPitch: 0.1 }), 0.4], [5.5, P(OUT(1), HIPHAND(-1), { hYaw: 0.3 }), 0.38], [6, P(CHEST(1), HIPHAND(-1), { hPitch: -0.04 }), 0.4], [7, PRESS(1, 1), 0.46], [7.5, P(both(0.40, -0.20, 0.20), palms(0, 1, 0.2), fingers(0.75, 0, 0.6), elbows(0.7, -0.9, -0.3), { hPitch: -0.24, cPitch: -0.07 }), 0.4], [8, P(both(0.42, -0.17, 0.20), palms(0, 1, 0.2), fingers(0.75, 0, 0.6), elbows(0.7, -0.9, -0.3), { hPitch: -0.28, cPitch: -0.09 })]]);

// ---------- at night, by the car; and into the lift

const REACH = (s: Side): Part => P({ hR: [0.10 + 0.14 * s, 0.50, 0.16], hL: [-0.10 + 0.14 * s, 0.50, 0.16] }, palms(0, 0.3, 0.9), fingers(0.1, 0.9, 0.3), elbows(1, -0.3, 0), { hPitch: -0.24, hYaw: 0.2 * s, cPitch: -0.06 });
/** come here with one finger; your hair behind your ear; both hands up for a star, and bring it home */
move("lev-beckon", TAPS, { bounce: 0.025, hip: 1.1, sink: 0 }, [[1, P(hand(1, [0.10, 0.0, 0.48], [0, 1, 0.1], [0.6, -1, 0], [0, 0.1, 1]), HIPHAND(-1), { hPitch: 0.04 }), 0.46], [1.5, P(hand(1, [0.10, 0.05, 0.38], [0, 0.3, -1], [0.6, -1, 0], [0, 1, -0.2]), HIPHAND(-1), { hPitch: 0.02 }), 0.36], [2, P(hand(1, [0.10, 0.0, 0.48], [0, 1, 0.1], [0.6, -1, 0], [0, 0.1, 1]), HIPHAND(-1), { hPitch: 0.04 }), 0.36], [2.5, P(hand(1, [0.10, 0.05, 0.38], [0, 0.3, -1], [0.6, -1, 0], [0, 1, -0.2]), HIPHAND(-1)), 0.36], [3, P(hand(1, [0.135, 0.20, 0.13], [-0.8, 0, -0.4], [1, -0.4, 0], [-0.3, 0.9, -0.2]), HIPHAND(-1), { hRoll: -0.1, hYaw: -0.1 }), 0.44], [4, P(hand(1, [0.175, 0.17, 0.01], [-0.9, 0, 0.1], [1, -0.4, 0], [-0.1, 0.8, -0.6]), HIPHAND(-1), { hRoll: -0.12, hYaw: -0.16 }), 0.6], [5, REACH(-1), 0.56], [6, P(REACH(-1), { py: 0.015 })], [7, HEART, 0.6], [8, P(HEART, { hRoll: 0.1 })]]);
/** a shooting star: your finger follows it from low to high, and your eyes too; and one the other way */
const STAR = (s: Side): Hit[] => {
  const at = (x: number, y: number, z: number, o: Part): Part => P(hand(s, [x, y, z], [-0.2, -0.3, 0.9], [1, -0.5, 0], [0.5, 0.8, 0.3]), HIPHAND(flip(s)), o);
  return [[1, at(-0.18, -0.10, 0.34, { hYaw: -0.34 * s, hPitch: 0.06 }), 0.5], [2, at(0.03, 0.20, 0.42, { hYaw: -0.1 * s, hPitch: -0.1 }), 0.9], [3, at(0.33, 0.46, 0.12, { hYaw: 0.34 * s, hPitch: -0.26, cRoll: -0.06 * s }), 0.9], [4, at(0.35, 0.49, 0.10, { hYaw: 0.36 * s, hPitch: -0.28, cRoll: -0.08 * s })]];
};
move("lev-star", TAPS, { bounce: 0.025, hip: 1.1, sink: 0 }, [...STAR(1), ...STAR(-1).map(([c, to, t]): Hit => [c + 4, to, t])]);
/** to the light, shading your eyes; press the button, twice; squeeze down small; and off */
const LOOKING: Part = P(hand(1, [0.11, 0.285, 0.15], [-0.1, -1, 0.15], [1, 0, -0.1], [-0.9, 0.1, 0.3]), HIPHAND(-1), { hPitch: -0.04 });
const BUTTON = (k: number): Part => P(hand(1, [0.20, 0.03, 0.42 + 0.08 * k], [0, -1, 0], [0.7, -0.8, 0], [0, 0.05, 1]), HIPHAND(-1), { cYaw: -0.08 * k, hYaw: 0.1 });
move("lev-lift", [R(0, "step", 0.09, 0.02), L(1, "step", -0.09, 0.02), R(2, "step", 0.09, 0.02), L(3, "step", -0.09, 0.02), R(4, "step", 0.15, 0, 0.25), L(5, "step", -0.15, 0, -0.25), R(6, "lean", 0.13, 0, 0.25), L(7, "lean", -0.15, 0, -0.25)], { bounce: 0.045, hip: 1, sink: 0 }, [[1, P(LOOKING, { hYaw: 0.16 }), 0.5], [2, P(LOOKING, { hYaw: -0.1 })], [3, P(LOOKING, { hYaw: 0.16 })], [4, P(LOOKING, { hYaw: -0.1 })], [5, BUTTON(1), 0.42], [5.5, BUTTON(0), 0.3], [6, BUTTON(1), 0.3], [7, P(both(0.13, -0.14, 0.23), palms(-1, 0, 0), elbows(0.9, -0.8, -0.3), { py: -0.13, cPitch: 0.24, pitch: 0.1, hPitch: -0.1 }), 0.5], [8, P(SKY(1), SKY(-1), { py: 0.03, hPitch: -0.2 }), 0.4]]);

// ---------- what he gets up to in there

const TALK = (s: Side, k: number): Part => P(hand(s, [0.15, 0.02 - 0.09 * k, 0.40], [-0.5, -0.7, 0.2], [0.8, -0.7, 0], [0, 0.35, 0.95]), hand(flip(s), [0.19, -0.16, 0.28], [-0.5, 0.2, -0.5], [0.9, -0.7, -0.2], [-0.2, 0.3, 0.9]), { cYaw: -0.12 * s, hRoll: 0.06 * s });
/** his hands do the talking: chop, chop, both out, and himself */
move("lev-rap", rock(0.2, 0.35), { bounce: 0.055, hip: 0.9, sink: 0.035 }, [[1, TALK(1, 1), 0.4], [1.5, TALK(1, 0), 0.34], [2, TALK(1, 1), 0.34], [3, TALK(-1, 1), 0.44], [3.5, TALK(-1, 0), 0.34], [4, TALK(-1, 1), 0.34], [5, P(both(0.40, 0.0, 0.26), palms(0, 0.8, 0.5), fingers(0.6, 0.2, 0.7), elbows(0.7, -1, -0.2), { cPitch: 0.06 }), 0.44], [6, P(CHEST(1), CHEST(-1), { hR: [0.07, -0.05, 0.205], hL: [-0.07, -0.05, 0.205] }, { hPitch: -0.08 }), 0.44], [7, P(YOU(1), hand(-1, [0.2, -0.2, 0.2], [-0.8, 0, -0.3], [0.9, -0.6, -0.3]), { cYaw: -0.14 }), 0.44], [8, P(YOU(1), hand(-1, [0.2, -0.2, 0.2], [-0.8, 0, -0.3], [0.9, -0.6, -0.3]), { cYaw: -0.14, hRoll: -0.1 })]]);
/** step and tap with one arm up in the air, pumping; then the other */
const PUMP = (s: Side, k: number): Part => P(hand(s, [0.20, 0.42 + 0.13 * k, 0.07], [-0.2, 0, 1], [1, 0, -0.2], [0.1, 1, 0]), LOW(flip(s)), { hPitch: -0.1, cRoll: -0.05 * s });
move("lev-two", TAPS, { bounce: 0.055, hip: 1.2, sink: 0.02 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, PUMP(c < 5 ? 1 : -1, 1), c % 4 === 1 ? 0.46 : 0.36], [c + 0.5, PUMP(c < 5 ? 1 : -1, 0), 0.36]]));
/** the lift jolts: thrown against one wall, then the other, quicker; down with the knees, and up again */
const THROWN = (s: Side): Part => P(hand(s, [0.50, 0.08, 0.10], [1, 0.1, 0.2], [0.3, -0.9, -0.5], [0.1, 0.95, 0]), hand(flip(s), [0.40, 0.20, 0.12], [1, 0.1, 0.2], [0.5, -0.8, -0.3], [0.1, 0.95, 0]), { px: 0.10 * s, cRoll: 0.16 * s, hRoll: 0.2 * s, hYaw: -0.1 * s });
move("lev-shake", [R(0, "stomp", 0.28, 0, 0.4), L(2, "lean", -0.28, 0, -0.4), R(4, "lean", 0.28, 0, 0.4), L(5, "lean", -0.28, 0, -0.4), R(6, "lean", 0.26, 0, 0.4), L(7, "lean", -0.26, 0, -0.4)], { bounce: 0.03, hip: 1.2, sink: 0.04 }, [[1, THROWN(1), 0.34], [2, P(THROWN(1), { px: 0.06 })], [3, THROWN(-1), 0.34], [4, P(THROWN(-1), { px: -0.06 })], [5, THROWN(1), 0.34], [6, THROWN(-1), 0.34], [7, P(both(0.45, -0.02, 0.16), palms(0, -0.8, 0.5), fingers(0.9, 0.2, 0.3), elbows(0.9, -0.5, -0.4), { py: -0.13, cPitch: 0.14, hPitch: 0.06 }), 0.36], [8, P(both(0.45, 0.10, 0.14), palms(0, -0.6, 0.7), fingers(0.9, 0.3, 0.2), elbows(0.9, -0.5, -0.4), { py: 0.01, hPitch: -0.14 }), 0.42]]);
/** who, me? palms up by your shoulders; a finger says no, no; who, me? and both thumbs at yourself */
const SHRUG = (s: Side): Part => P(both(0.34, 0.04, 0.17), palms(0, 0.6, 0.8), fingers(0.55, 0.8, 0), elbows(0.75, -1, -0.2), { sR: [0.01, 0.045], sL: [0.01, 0.045], hRoll: 0.16 * s, hPitch: -0.03 });
const NO = (s: Side): Part => P(hand(1, [0.17 + 0.05 * s, 0.07, 0.34], [-0.1, 0, 1], [0.8, -0.9, 0], [0.35 * s, 0.95, 0]), HIPHAND(-1), { hYaw: -0.14 * s });
move("lev-who", TAPS, { bounce: 0.04, hip: 1, sink: 0.01 }, [[1, SHRUG(1), 0.46], [2, SHRUG(-1), 0.5], [3, NO(1), 0.44], [3.5, NO(-1), 0.34], [4, NO(1), 0.34], [5, SHRUG(-1), 0.46], [6, SHRUG(1), 0.5], [7, P({ hR: [0.13, -0.06, 0.25], hL: [-0.13, -0.06, 0.25] }, palms(0.2, 0.2, -0.9), elbows(1, -0.5, 0), fingers(-0.9, 0, -0.2), { cPitch: -0.05, hPitch: -0.06 }), 0.44], [8, P({ hR: [0.13, -0.05, 0.22], hL: [-0.13, -0.05, 0.22] }, palms(0.2, 0.2, -0.9), elbows(1, -0.5, 0), fingers(-0.9, 0, -0.2), { cPitch: -0.07, hPitch: -0.1 }), 0.4]]);
/** an arm round a friend's shoulders, laughing and bouncing; then round the friend on the other side too */
const MATES = (s: Side, two: boolean): Part => P(hand(-1, [0.47, 0.05, 0.10], [-0.2, -0.8, 0.5], [0.9, -0.2, -0.4], [0.6, -0.4, 0.5]), two ? hand(1, [0.47, 0.05, 0.10], [-0.2, -0.8, 0.5], [0.9, -0.2, -0.4], [0.6, -0.4, 0.5]) : hand(1, [0.22 + 0.06 * s, 0.34, 0.2], [0, 0, 1], [0.9, -0.5, 0], [0.3 * s, 0.95, 0]), { px: 0.05 * s, roll: 0.05 * s, cRoll: -0.08 * s, hRoll: (two ? -0.14 : 0.12) * s, hPitch: -0.1 });
move("lev-pals", rock(0.17, 0.3), { bounce: 0.065, hip: 0.8, sink: 0.015 }, [[1, MATES(1, false), 0.46], [2, MATES(-1, false), 0.5], [3, MATES(1, false), 0.5], [4, MATES(-1, false), 0.5], [5, MATES(1, true), 0.5], [6, MATES(-1, true), 0.6], [7, MATES(1, true), 0.6], [8, MATES(-1, true), 0.6]]);
/** on wheels: a long glide to one side, the other leg trailing behind, arms swinging; and back */
const GLIDE = (s: Side): Part => P({ hR: s > 0 ? [0.44, -0.10, -0.12] : [-0.02, -0.06, 0.34], hL: s > 0 ? [0.02, -0.06, 0.34] : [-0.44, -0.10, -0.12] }, palms(-0.3, -0.6, 0.3), elbows(0.9, -0.4, -0.4), { cPitch: 0.24, pitch: 0.08, hPitch: -0.24, cYaw: 0.16 * s, cRoll: -0.1 * s, px: 0.05 * s });
move("lev-skate", [0, 4].flatMap((b) => [R(b, "step", 0.34, 0.02, 0.45), L(b + 1, "flick", 0.02, -0.34, -0.3, 0.16), L(b + 2, "step", -0.34, 0.02, -0.45), R(b + 3, "flick", -0.02, -0.34, 0.3, 0.16)]), { bounce: 0.02, hip: 1, sink: 0.05, every: 2 }, [[1, GLIDE(1), 0.9], [2, P(GLIDE(1), { px: 0.1, py: -0.02 }), 0.9], [3, GLIDE(-1), 0.9], [4, P(GLIDE(-1), { px: -0.1, py: -0.02 }), 0.9], [5, GLIDE(1), 0.9], [6, P(GLIDE(1), { px: 0.1, py: -0.02 }), 0.9], [7, GLIDE(-1), 0.9], [8, P(GLIDE(-1), { px: -0.1, py: -0.02 }), 0.9]]);

// ---------- the lit floor

const TOGETHER: Part = P({ hR: [0.05, -0.05, 0.25], hL: [-0.05, -0.05, 0.25] }, palms(-0.9, 0, 0.2), fingers(0, 0.95, 0.2), elbows(0.9, -0.8, 0), { py: -0.05, cPitch: 0.1, hPitch: 0.02 });
/** an arm to the sky and one to the floor, and change; wide open, a clap beside your face; a leg kicked up; and small */
move("lev-disco", [R(0, "step", 0.20, 0, 0.35), L(1, "lean", -0.2, 0, -0.35), R(2, "lean", 0.2, 0, 0.35), L(3, "lean", -0.2, 0, -0.35), R(4, "lean", 0.18, 0, 0.35), L(6, "kick", -0.42, 0.34, -0.5, 0.42), L(6.6, "step", -0.09), R(7, "touch", 0.05, 0.05)], SMOOTH, [[1, P(SKY(-1), hand(1, [0.36, -0.30, 0.12], [-0.3, -0.2, 0.9], [0.9, -0.2, -0.5], [0.8, -0.65, 0.1]), { hYaw: -0.16, hPitch: -0.1 }), 0.46], [2, P(SKY(-1), hand(1, [0.37, -0.32, 0.12], [-0.3, -0.2, 0.9], [0.9, -0.2, -0.5], [0.8, -0.65, 0.1]), { hYaw: -0.2, hPitch: -0.14, cRoll: 0.06 })], [3, P(SKY(1), hand(-1, [0.36, -0.30, 0.12], [-0.3, -0.2, 0.9], [0.9, -0.2, -0.5], [0.8, -0.65, 0.1]), { hYaw: 0.16, hPitch: -0.1 }), 0.5], [4, P(SKY(1), hand(-1, [0.37, -0.32, 0.12], [-0.3, -0.2, 0.9], [0.9, -0.2, -0.5], [0.8, -0.65, 0.1]), { hYaw: 0.2, hPitch: -0.14, cRoll: -0.06 })], [4.5, PRESS(0, 1), 0.38], [5, WIDE(1), 0.36], [6, P(clapAt(-0.25, 0.10, 0.25), { hYaw: 0.1, cYaw: -0.16, hRoll: -0.06 }), 0.44], [6.5, PRESS(0, 1), 0.36], [7, P(WIDE(0), { cPitch: -0.12 }), 0.38], [8, TOGETHER, 0.42]]);
/** come on, both hands, palms up; lean in and hold one out; and both arms over your head */
const COME = (k: number): Part => P(both(0.16, 0.0 + 0.05 * k, 0.33 - 0.07 * k), palms(0, 0.9 - 0.9 * k, -0.2 - 0.8 * k), fingers(0, 0.15 + 0.85 * k, 0.95 - 1.1 * k), elbows(0.7, -1, 0), { hPitch: 0.02 - 0.04 * k });
const RING = (s: Side): Part => P({ hR: [0.07, 0.54, 0.02], hL: [-0.07, 0.50, 0.05] }, palms(-0.3, 0, 0.9), fingers(-0.6, 0.75, 0), elbows(1, 0.2, 0), { cRoll: -0.13 * s, hRoll: 0.05 * s, hPitch: -0.1, px: 0.03 * s });
move("lev-come", TAPS, { bounce: 0.035, hip: 1.3, sink: 0.01 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, COME(1), 0.4], [c + 0.5, COME(0), 0.36]]), [5, P(hand(1, [0.12, -0.03, 0.53], [0, 1, 0.1], [0.6, -1, 0], [0, 0, 1]), HIPHAND(-1), { cPitch: 0.16, hPitch: -0.12, pz: 0.03 }), 0.5], [6, P(hand(1, [0.12, -0.03, 0.53], [0, 1, 0.1], [0.6, -1, 0], [0, 0, 1]), HIPHAND(-1), { cPitch: 0.16, hPitch: -0.12, pz: 0.03, hRoll: 0.1 })], [7, RING(1), 0.6], [8, RING(-1), 0.5]]);
/** both arms in a ring over your head, and hips, as far as they go */
move("lev-halo", rock(0.2, 0.3), { bounce: 0.025, hip: 2, sink: 0.03 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, RING(c % 2 ? 1 : -1), 0.6]), { extra: (p, o) => { o.yaw += 0.5 * from(wrap(p), 3.2, 4) * (1 - from(wrap(p), 7.2, 8)); } });
/** one arm up, waving from side to side; then everybody's arms up, bouncing */
const OVER = (s: Side): Part => P(hand(1, [0.20 + 0.15 * s, 0.53, 0.07], [-0.1, 0, 1], [1, 0, -0.2], [0.3 * s, 0.95, 0]), HIPHAND(-1), { cRoll: -0.1 * s, hPitch: -0.12 });
const UP = (k: number): Part => P(both(0.25, 0.45 + 0.09 * k, 0.07), palms(0, 0, 1), fingers(0.2, 1, 0), elbows(1, 0, -0.2), { hPitch: -0.16 });
move("lev-wave", rock(0.18, 0.3), { bounce: 0.065, hip: 1.1, sink: 0.01 }, [[1, OVER(1), 0.5], [2, OVER(-1), 0.56], [3, OVER(1), 0.56], [4, OVER(-1), 0.56], ...[5, 6, 7, 8].flatMap((c): Hit[] => [[c, UP(1), 0.4], [c + 0.5, UP(0), 0.36]])]);

// ---------- and on through the night

/** a finger up, looking away; two claps over your head; both arms thrown to one side, and to the other */
const FLUNG = (s: Side): Part => P({ hR: s > 0 ? [0.47, 0.22, 0.1] : [-0.02, 0.10, 0.27], hL: s > 0 ? [0.02, 0.10, 0.27] : [-0.47, 0.22, 0.1] }, palms(0, 0.2, 1), { qR: [0.8 * s, 0.6, 0], qL: [0.8 * s, 0.6, 0] }, elbows(0.9, -0.5, -0.1), { cRoll: -0.12 * s, cYaw: 0.16 * s, hYaw: 0.12 * s });
const FOLDED: Part = P({ hR: [-0.10, 0.02, 0.25], hL: [0.10, -0.03, 0.21] }, palms(0, -0.3, -0.9), { qR: [-0.95, 0.2, 0], qL: [0.95, 0.2, 0] }, elbows(1, -0.1, 0));
move("lev-clap", rock(0.19, 0.3), { bounce: 0.04, hip: 1.5, sink: 0.015 }, [[1, P(FINGER(-1), HIPHAND(1), { hYaw: 0.4, hPitch: -0.06 }), 0.46], [2, P(FINGER(-1), HIPHAND(1), { hYaw: -0.06 }), 0.6], [3, clapAt(0, 0.50, 0.10), 0.5], [3.5, both(0.16, 0.48, 0.09), 0.34], [4, clapAt(0, 0.50, 0.10), 0.34], [5, FOLDED, 0.46], [5.5, FLUNG(1), 0.42], [6, P(FLUNG(1), { py: -0.01 })], [7, FOLDED, 0.46], [7.5, FLUNG(-1), 0.42], [8, P(FLUNG(-1), { py: -0.01 })]]);
/** pat one hand, palms together at your side, a finger at yourself and at you; then side on, and only hips */
const SIDEWAYS = (s: Side): Part => P(THIGH(1), THIGH(-1), { hYaw: -0.75, hPitch: -0.04, cPitch: 0.1, hRoll: 0.05 * s });
move("lev-slide", rock(0.17, 0.3), { bounce: 0.03, hip: 1.5, sink: 0.02 }, [[1, P(clapAt(-0.06, -0.12, 0.30, 0.6), { hPitch: 0.06 }), 0.46], [2, P(clapAt(-0.25, -0.02, 0.25), { cYaw: -0.24, hYaw: 0.14, hRoll: -0.08 }), 0.46], [3, P(hand(1, [0.02, -0.02, 0.25], [0, 0, -1], [0.9, -0.7, 0], [-0.6, 0.3, -0.7]), HIPHAND(-1), { hPitch: 0.02 }), 0.44], [4, P(YOU(1), HIPHAND(-1), { cYaw: -0.1 }), 0.44], [5, SIDEWAYS(1), 0.6], [6, SIDEWAYS(-1)], [7, SIDEWAYS(1)], [8, SIDEWAYS(-1)]], {
  face: (p) => 1.25 * from(wrap(p), 3.3, 4.1) * (1 - from(wrap(p), 7.2, 8)),
  extra: (p, o) => { const k = from(wrap(p), 3.6, 4.1) * (1 - from(wrap(p), 7.1, 7.6)), w = Math.sin(TAU * p + 0.4); o.roll += 0.13 * w * k; o.cRoll -= 0.15 * w * k; },
});
/** a finger drawing circles, and up; then lean back and snap, hips to it */
const CIRCLE = (a: number): Part => P(hand(-1, [0.20 - 0.07 * Math.cos(a), 0.06 + 0.07 * Math.sin(a), 0.34], [-0.1, 0, 1], [0.8, -0.9, 0], [0, 0.95, 0.3]), HIPHAND(1), { hYaw: -0.14 });
const SNAP = (k: number): Part => P(hand(-1, [0.24, 0.10 + 0.05 * k, 0.24], [-0.4, 0, 0.9], [0.9, -0.8, 0], [-0.1, 1, 0]), hand(1, [0.21, -0.30, -0.04], [-0.9, 0, 0.1], [0.9, 0, -0.7], [-0.3, -0.4, 0.84]), { cPitch: -0.16, pitch: -0.05, hPitch: 0.06, hRoll: -0.08 + 0.1 * k, hYaw: -0.1 });
move("lev-snap", rock(0.2, 0.3), { bounce: 0.03, hip: 1.9, sink: 0.03 }, [[1, CIRCLE(0), 0.46], [1.5, CIRCLE(Math.PI), 0.4], [2, CIRCLE(TAU), 0.4], [2.5, CIRCLE(3 * Math.PI), 0.4], [3, P(FINGER(-1), HIPHAND(1), { hPitch: -0.06 }), 0.4], [4, P(FINGER(-1), HIPHAND(1), { hPitch: -0.06, hRoll: 0.1 })], ...[5, 6, 7, 8].flatMap((c): Hit[] => [[c, SNAP(1), 0.36], [c + 0.5, SNAP(0), 0.36]])]);
/** no gravity: side on, lean out over one leg, the other drifting up behind, arms reaching; and slowly round to the other side */
const DRIFT = (k: number): Part => P({ hR: [0.13, 0.26 + 0.06 * k, 0.46], hL: [-0.13, 0.26 - 0.06 * k, 0.46] }, palms(0, -0.8, 0.5), fingers(0.05, 0.6, 0.8), elbows(0.8, -0.6, 0), { pitch: 0.42, cPitch: 0.22, hPitch: -0.5, py: 0.012 * k });
/** 1 side on to the screen's right, -1 to its left */
const SIDE_ON = (p: number) => { const q = wrap(p); return 1 - 2 * from(q, 3.3, 4.3) + 2 * from(q, 7.3, 8.3) - (q < 0.3 ? 2 * (1 - from(q + 8, 7.3, 8.3)) : 0); };
const ADRIFT = (b: number, s: Side): Fall[] => {
  const [stand, trail] = s > 0 ? [R, L] : [L, R];
  return [stand(b, "step", 0.06 * s, 0.02, 1.2 * s), ...[1, 1.8, 2.8].map((t, i) => trail(b + t, "flick", (-0.58 - 0.02 * i) * s, -0.06, 1.2 * s, 0.34 + 0.06 * (i % 2)))];
};
move("lev-zero", [...ADRIFT(0, 1), ...ADRIFT(4, -1)], { bounce: 0.01, hip: 0.3, sink: 0.02, every: 2, up: true, turn: 0 }, [[1, DRIFT(0), 1], [2, DRIFT(1), 1], [3, DRIFT(-1), 1], [4, DRIFT(0), 1], [5, DRIFT(0), 1], [6, DRIFT(-1), 1], [7, DRIFT(1), 1], [8, DRIFT(0), 1]], {
  face: (p) => 1.2 * SIDE_ON(p),
  // (looking round at everybody)
  extra: (p, o) => { o.hYaw -= 0.6 * SIDE_ON(p); },
});
/** one arm over your head, a hand at your cheek, and change; both hands round your face; and let them fall open */
const CHEEK = (s: Side): Part => hand(s, [0.105, 0.20, 0.135], [-0.9, 0, -0.3], [0.9, -0.9, 0.1], [-0.1, 0.9, 0.2]);
const FRAMED = (k: number): Part => P(both(0.13 + 0.03 * k, 0.24 + 0.05 * k, 0.11), palms(-0.95, 0, -0.1), fingers(-0.1, 1, 0), elbows(1, -0.7 + 0.9 * k, 0.1), { hPitch: -0.06 });
move("lev-frame", TAPS, { bounce: 0.02, hip: 1.2, sink: 0.01 }, [[1, P(OVERHEAD(1), CHEEK(-1), { hRoll: -0.1, hYaw: 0.1 }), 0.56], [2, P(OVERHEAD(1), CHEEK(-1), { hRoll: -0.1, hYaw: -0.1 })], [3, P(OVERHEAD(-1), CHEEK(1), { hRoll: 0.1, hYaw: -0.1 }), 0.56], [4, P(OVERHEAD(-1), CHEEK(1), { hRoll: 0.1, hYaw: 0.1 })], [5, FRAMED(0), 0.5], [6, P(FRAMED(0), { hRoll: 0.08 })], [7, P(both(0.34, 0.12, 0.2), palms(0, 0.7, 0.7), fingers(0.6, 0.6, 0.3), elbows(0.9, -0.8, -0.1), { hPitch: -0.12 }), 0.5], [8, P(WIDE(0), { hPitch: -0.2 }), 0.6]]);

export const LEVITATING_ANIMS = D;
