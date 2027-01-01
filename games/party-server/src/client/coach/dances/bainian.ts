// 拜新年: the verses' and the chorus's steps as the squares dance them, from 玫香广场舞's own demonstration to the very
// recording (106 beats a minute; its captions put it 16 beats before our own count), looked at a quarter of a beat at a
// time (2027-01-01). Seven eights, and the song goes round them; the lines that tell you what to do (knock at the door,
// taste a dumpling, raise your cup) keep the New Year's own moves. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, both, elbows, fingers, fistInPalm, hand, palms } from "../kit";
import { type Part } from "../pose";
import { routine, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const SPRING = { bounce: 0.055, hip: 1.0, sink: 0.012 };

/** the cross step: one foot over, the other over, back, back */
const CROSS = (b: number): Fall[] => [R(b, "step", -0.05, 0.13, -0.15), L(b + 1, "step", 0.08, 0.26, 0.15), R(b + 2, "step", 0.13, -0.03, 0.25), L(b + 3, "step", -0.12, -0.02, -0.25)];
/** wrists: the elbows lift and the hands hang; the elbows drop and the hands flip up */
const LIFTED: Part = P(both(0.12, 0.04, 0.25), palms(0, -0.35, -0.9), fingers(-0.35, -0.9, 0.2), elbows(1, 0.4, 0), { py: 0.01, cPitch: -0.03 });
const FLIPPED: Part = P(both(0.15, 0.02, 0.24), palms(-0.2, 0.15, 1), fingers(0.05, 0.98, 0.1), elbows(0.7, -1, 0), { py: -0.02, cPitch: 0.03 });
const WRISTS = (a: number, n: number): Hit[] => Array.from({ length: n }, (_, i): Hit[] => [[a + i, P(LIFTED, { hRoll: 0.07 * (i % 2 ? 1 : -1), cRoll: 0.03 * (i % 2 ? -1 : 1) }), 0.42], [a + i + 0.5, FLIPPED, 0.4]]).flat();
move("bx-wrists", [...CROSS(0), ...CROSS(4)], { ...SPRING, hip: 1.3, turn: 0.2 }, WRISTS(1, 8));

/** a knee up across you as the hands burst open over your head; the foot down as they come down at your sides; each knee twice */
const MET: Part = P(both(0.05, 0.12, 0.27), palms(-0.3, 0, -1), fingers(-0.3, 0.95, 0.1), elbows(0.9, -0.5, 0));
const BURST: Part = P(both(0.3, 0.5, 0.07), palms(-0.1, 0.1, 1), fingers(0.45, 0.9, 0), elbows(1, 0, -0.2), { hPitch: -0.12, cPitch: -0.06 });
const SIDES: Part = P(both(0.37, -0.3, 0.08), palms(0, -0.3, 0.9), fingers(0.6, -0.8, 0.2), elbows(0.9, -0.3, -0.5));
move("bx-knees", [R(0, "knee", 0.02, 0.17, -0.3, 0.38), R(1, "touch", 0.1, 0.05), R(2, "knee", 0.02, 0.17, -0.3, 0.38), R(3, "step", 0.1, 0), L(4, "knee", -0.02, 0.17, 0.3, 0.38), L(5, "touch", -0.1, 0.05), L(6, "knee", -0.02, 0.17, 0.3, 0.38), L(7, "step", -0.1, 0)], { bounce: 0.06, hip: 0.7, sink: 0.01 }, [1, 3, 5, 7].flatMap((c): Hit[] => [[c, BURST, 0.5, MET], [c + 0.3, BURST], [c + 1, SIDES, 0.5]]));

/** four steps, one arm up in a long slant and the other hand on your heart; then a heel out to each side with both palms turned up */
const SLANT = (s: Side): Part => P(hand(s, [0.4, 0.42, 0.06], [-0.1, 0.1, 1], [1, -0.2, -0.3], [0.7, 0.75, 0]), hand(flip(s), [-0.02, -0.03, 0.25], [0, 0.1, -1], [1, -0.2, 0], [-0.95, 0.3, 0.1]), { cRoll: 0.09 * s, hRoll: -0.06 * s, hYaw: 0.18 * s, hPitch: -0.1, cYaw: 0.08 * s });
const OFFERED = (s: Side): Part => P(both(0.38, 0.02, 0.2), palms(0, 1, 0.15), fingers(0.75, 0.05, 0.6), elbows(0.8, -0.9, -0.2), { cRoll: 0.08 * s, hRoll: 0.1 * s, cPitch: -0.05, px: -0.03 * s });
const DROPPED: Part = P(both(0.24, -0.34, 0.12), palms(-0.3, -0.2, 0.9), fingers(0.3, -0.9, 0.3), elbows(0.9, -0.3, -0.5));
move("bx-slant", [R(0, "step", 0.09, 0.1), L(1, "step", -0.08, 0.17), R(2, "step", 0.09, 0.2), L(3, "touch", -0.07, 0.16), L(4, "heel", -0.28, 0.22, -0.5), L(5, "step", -0.09, 0.06), R(6, "heel", 0.28, 0.14, 0.5), R(7, "touch", 0.07, 0.02)], SPRING, [[1, SLANT(-1), 0.5], [1.7, SLANT(-1)], [2.3, DROPPED, 0.5], [3, SLANT(1), 0.5], [3.7, SLANT(1)], [4.3, DROPPED, 0.5], [5, OFFERED(-1), 0.5], [5.5, OFFERED(-1)], [6, DROPPED, 0.46], [7, OFFERED(1), 0.5], [7.5, OFFERED(1)], [8, DROPPED, 0.46]]);

/** both arms swung up to one side and let fall, twice; and twice to the other */
const SWUNG = (s: Side): Part => P(hand(s, [0.43, 0.14, 0.18], [-0.3, -0.5, 0.8], [0.9, -0.7, -0.2], [0.6, 0.75, 0.2]), hand(flip(s), [-0.13, 0.07, 0.31], [0.3, -0.5, 0.8], [1, -0.2, 0], [-0.6, 0.7, 0.3]), { cYaw: 0.2 * s, hYaw: 0.06 * s, cRoll: -0.08 * s, hPitch: -0.07, px: 0.03 * s });
const FALLEN = (s: Side): Part => P(hand(s, [0.34, -0.33, 0.12], [-0.3, -0.2, 0.9], [0.9, -0.2, -0.5], [0.3, -0.9, 0.3]), hand(flip(s), [0.03, -0.31, 0.22], [0, -0.1, -1], [0.9, -0.1, -0.3], [-0.3, -0.9, 0.3]), { cYaw: 0.1 * s, cRoll: 0.04 * s, py: -0.02, hPitch: 0.03 });
move("bx-swing", [R(0, "step", 0.26, 0, 0.3), L(1, "touch", 0.1, 0.03, -0.1), L(2, "step", -0.22, 0, -0.3), R(3, "touch", -0.06, 0.03, 0.1), R(4, "step", 0.22, 0, 0.3), L(5, "touch", 0.06, 0.03, -0.1), L(6, "step", -0.22, 0, -0.3), R(7, "touch", -0.06, 0.03, 0.1)], SPRING, [1, 3, 5, 7].flatMap((c): Hit[] => { const s: Side = c < 4 ? -1 : 1; return [[c, SWUNG(s), 0.5], [c + 1, FALLEN(s), 0.5]]; }));

/** a hand up by your ear, waving, the other arm out low; the other side; and the wrists over the cross step */
const WAVING = (s: Side, k: number): Part => P(hand(s, [0.24 + 0.05 * k, 0.17, 0.17], [-0.1, 0, 1], [0.8, -1, 0], [0.5 * k, 1, 0]), hand(flip(s), [0.43, -0.22, 0.1], [0, -0.7, 0.7], [0.95, -0.2, -0.3], [0.9, -0.2, 0.3]), { hRoll: -0.1 * s, cRoll: -0.05 * s, hYaw: 0.08 * s });
move("bx-ear", [R(0, "step", 0.1, 0.1, 0.1), L(1, "touch", -0.06, 0.07), L(2, "step", -0.14, 0.0, -0.1), R(3, "touch", 0.05, 0.04), ...CROSS(4)], { ...SPRING, turn: 0.2 }, [...[1, 3].flatMap((c): Hit[] => { const s: Side = c < 2 ? 1 : -1; return [[c, WAVING(s, 0.6), 0.5], [c + 0.5, WAVING(s, -0.6), 0.4], [c + 1, WAVING(s, 0.6), 0.4], [c + 1.35, WAVING(s, 0)]]; }), ...WRISTS(5, 4)]);

/** a heel out, and fist in palm you bow to that side; in again; four times */
const GREET = (s: Side): Part => P(fistInPalm(0.2 * s, -0.1, 0.3), { cYaw: 0.18 * s, hYaw: 0.12 * s, cRoll: -0.1 * s, pitch: 0.1, cPitch: 0.17, hPitch: 0.06, px: -0.04 * s, py: -0.05 });
const GATHERED: Part = P(fistInPalm(0, -0.06, 0.3), { hPitch: -0.03, py: 0.005 });
move("bx-greet", [0, 4].flatMap((b) => [R(b, "heel", 0.3, 0.12, 0.55), R(b + 1, "step", 0.1), L(b + 2, "heel", -0.3, 0.12, -0.55), L(b + 3, "step", -0.1)]), { bounce: 0.05, hip: 0.8, sink: 0.02 }, [1, 3, 5, 7].flatMap((c, i): Hit[] => { const s: Side = i % 2 ? -1 : 1; return [[c, GREET(s), 0.5], [c + 0.45, GREET(s)], [c + 1, GATHERED, 0.48]]; }));

/** four steps forward, arms crossed under your chin, round, and thrown up wide; and four steps back with the same */
const FOLDED: Part = P({ hR: [-0.09, 0.05, 0.26], hL: [0.09, 0.03, 0.22] }, palms(0, 0.1, 1), { qR: [-0.5, 0.86, 0.05], qL: [0.5, 0.86, 0.05] }, elbows(0.9, -0.8, 0.1), { hPitch: -0.02 });
const THROWN: Part = P(both(0.38, 0.45, 0.04), palms(-0.1, 0.1, 1), fingers(0.65, 0.75, 0), elbows(1, -0.2, -0.3), { hPitch: -0.13, cPitch: -0.08 });
move("bx-cross", [R(0, "step", 0.08, 0.09), L(1, "step", -0.08, 0.17), R(2, "step", 0.08, 0.25), L(3, "step", -0.08, 0.27), R(4, "step", 0.08, 0.17), L(5, "step", -0.08, 0.1), R(6, "step", 0.09, 0.04), L(7, "step", -0.09, 0)], { bounce: 0.05, hip: 0.9, sink: 0.012 }, [1, 5].flatMap((c): Hit[] => [[c, FOLDED, 0.46], [c + 0.5, FOLDED], [c + 1.2, SIDES, 0.5], [c + 2, THROWN, 0.55], [c + 2.6, THROWN], [c + 3.2, SIDES, 0.5]]));

export const BAINIAN_ANIMS = D;
