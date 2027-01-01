// Can't Stop the Feeling as its video has it (looked at half a beat at a time, 2026-12-31): everybody in town dances where they
// work, each in their own way, and then all together under the bridge. So a move is a person: the waitress, the barber, the
// woman at the laundromat, the car wash, the florist, the man in the suit… each where they are in the video. The wind
// man (cs-tube) is in hits.ts, the shopping cart in basics.ts. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, from, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const each = (list: readonly number[], of: (c: number, s: Side) => Hit[]): Hit[] => list.flatMap((c, i) => of(c, i % 2 ? -1 : 1));
const ALL8 = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const GROOVE = { bounce: 0.05, hip: 1.2, sink: 0.02 };
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.2, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.2, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);
/** all the way round on the spot, landing wide on the last of them */
const spin = (b: number, w = 0.14): Fall[] => [R(b, "step", 0.08, 0.04, 2.2), L(b + 1, "step", -0.08, 0, 4.4), R(b + 1.6, "step", w - 0.02, 0, TAU + 0.2), L(b + 2, "step", -w, 0, TAU - 0.3)];
const round = (b: number) => (p: number) => TAU * from(wrap(p), b - 0.5, b + 1.9);

const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const EASY = (s: Side): Part => hand(s, [0.25, -0.4, 0.06], [-0.9, 0, 0.3], [0.6, -0.3, -0.9]);
const HIGH = (s: Side): Part => hand(s, [0.3, 0.5, 0.05], [-0.3, 0, 1], [1, -0.1, -0.2], [0.4, 0.9, 0]);
const VEE = (k = 0): Part => P(both(0.33 + 0.05 * k, 0.46, 0.05), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0, -0.2), { hPitch: -0.14, cPitch: -0.06 });
const WIDE: Part = P(both(0.53, 0.07, 0.07), palms(0, -0.3, 1), fingers(1, 0.1, 0), elbows(1, -0.2, -0.3), { hPitch: -0.06 });
const TUCK: Part = P(both(0.11, -0.08, 0.22), palms(-0.8, 0, 0.3), fingers(-0.1, 0.9, 0.2), elbows(0.9, -0.9, 0));
const FLEX = (k = 0): Part => P(both(0.34, 0.19 + 0.04 * k, 0.05), palms(-0.7, 0, -0.5), elbows(0.9, -0.9, -0.1), { cPitch: -0.07, hPitch: -0.05 });
/** both arms thrown to one side at shoulder height */
const THROWN = (s: Side, high = 0.06): Part => P(hand(s, [0.5, high, 0.14], [0, -0.7, 0.6], [1, -0.3, -0.2], [0.95, 0.1, 0.1]), hand(flip(s), [-0.12, high - 0.03, 0.29], [0, -0.7, -0.5], [1, 0, 0], [-0.95, 0.1, 0.1]), { cYaw: 0.3 * s, hYaw: 0.1 * s, cRoll: -0.06 * s });
const CLAP = (x: number, y: number): Part => P(clapAt(x, y, 0.27), { hYaw: x * 0.8, cRoll: -x * 0.3 });

/** the waitress: hands up to her hair, shoulders and hips between the tables, her apron smoothed down, and a heel */
const PAWS = (s: Side): Part => P({ hR: [0.12, -0.06 + 0.035 * s, 0.24], hL: [-0.12, -0.06 - 0.035 * s, 0.24] }, palms(-0.3, -0.9, 0.2), fingers(-0.1, 0, 1), elbows(1, -0.3, -0.1), { sR: [0, 0.03 * s], sL: [0, -0.03 * s], cRoll: -0.09 * s, hRoll: 0.07 * s });
move("cs-waitress", [...rock(0.15, 0.25).slice(0, 6), R(6, "heel", 0.14, 0.26, 0.2), R(7, "touch", 0.08, 0.02)], { bounce: 0.04, hip: 1.8, sink: 0.015 }, [[1, P(both(0.205, 0.17, 0.05), palms(-0.9, -0.1, 0.2), fingers(-0.2, 0.9, -0.2), elbows(1, -0.1, 0), { hPitch: -0.04 }), 0.68], [2, P(both(0.21, 0.19, 0.04), palms(-0.9, -0.1, 0.2), fingers(-0.2, 0.9, -0.2), elbows(1, 0.15, 0), { hRoll: -0.08 })], [3, PAWS(1), 0.46], [4, PAWS(-1), 0.4], [5, PAWS(1), 0.4], [6, PAWS(-1), 0.4], [7, P(both(0.13, -0.32, 0.2), palms(0, 0, -1), fingers(-0.1, -1, 0.1), elbows(1, -0.1, -0.3), { hPitch: 0.08 }), 0.5], [8, P(HIPHAND(1), HIPHAND(-1), { hPitch: -0.08, hRoll: 0.08 }), 0.46]]);
/** just imagine: two fingers of each hand at your temples, and out it all comes; again, bigger */
const TEMPLES: Part = P(both(0.2, 0.155, 0.12), palms(-0.3, 0, -0.9), fingers(-0.65, 0.75, -0.1), elbows(1, -0.4, 0), { hPitch: 0.03 });
const OUTOFIT = (k: number): Part => P(both(0.33 + 0.07 * k, 0.24 + 0.14 * k, 0.16), palms(-0.1, 0, 1), fingers(0.3, 0.95, 0), elbows(0.9, -0.8, 0), { hPitch: -0.06 - 0.08 * k, cPitch: -0.05 * k });
move("cs-imagine", rock(0.15, 0.25), { bounce: 0.04, hip: 1.1, sink: 0.01 }, [[1, TEMPLES, 0.5], [2, P(TEMPLES, { hRoll: 0.09 })], [3, OUTOFIT(0), 0.46], [4, P(OUTOFIT(0), { hRoll: -0.09 })], [5, TEMPLES, 0.5], [6, P(TEMPLES, { hRoll: 0.09 })], [7, OUTOFIT(1), 0.46], [8, OUTOFIT(1)]]);
/** the barber: a toe out and a flick of the fingers, twice; an arm out, up, all the way round under it, and there: that way */
const FLICK: Part = P(hand(1, [0.46, -0.23, 0.1], [0, -0.3, 0.9], [0.9, -0.3, -0.4], [0.8, -0.6, 0.1]), HIPHAND(-1), { cRoll: -0.1, hYaw: 0.14, hPitch: 0.03 });
const BELT: Part = P(both(0.14, -0.3, 0.17), palms(-0.5, 0, -0.8), fingers(-0.3, -0.8, 0.2), elbows(1, -0.1, -0.3));
move("cs-barber", [R(0, "touch", 0.3, 0.04, 0.5), R(1, "touch", 0.08, 0.03), R(2, "touch", 0.3, 0.04, 0.5), R(3, "step", 0.1), L(4, "step", -0.11), ...spin(5)], { bounce: 0.045, hip: 0.9, sink: 0.015, turn: 0.3 }, [[1, FLICK, 0.4], [2, BELT, 0.46], [3, FLICK, 0.4], [4, BELT, 0.46], [5, P(hand(1, [0.52, 0.1, 0.08], [0, -0.5, 0.8], [1, -0.2, -0.2], [1, 0.1, 0]), HIPHAND(-1), { hYaw: 0.2 }), 0.46], [6, P(HIGH(1), HIPHAND(-1), { hPitch: -0.1 }), 0.46], [7, P(HIGH(1), HIPHAND(-1))], [8, P(hand(1, [0.42, 0.38, 0.14], [-0.1, -0.3, 0.9], [1, -0.3, -0.1], [0.8, 0.6, 0.1]), HIPHAND(-1), { hYaw: 0.26, hPitch: -0.12, cRoll: -0.06 }), 0.4]], { face: round(5) });
/** the laundromat: a walk across herself, arms wrapped round her; her hair; and everything thrown to one side and the other */
const WRAPPED = (s: Side): Part => P({ hR: [-0.09, -0.15, 0.24], hL: [0.09, -0.22, 0.18] }, palms(0, 0, -1), { qR: [-1, 0, -0.25], qL: [1, 0, -0.25] }, elbows(1, -0.4, 0), { cYaw: 0.18 * s, hRoll: 0.08 * s });
move("cs-laundry", [R(0, "step", -0.07, 0.12, 0.15), L(1, "step", 0.08, 0.2, -0.15), R(2, "step", 0.21, 0.02, 0.3), L(3, "step", -0.19, 0, -0.3), R(4, "lean", 0.21, 0.02, 0.35), L(5, "lean", -0.19, 0, -0.3), R(6, "lean", 0.21, 0.02, 0.3), L(7, "lean", -0.19, 0, -0.35)], { bounce: 0.045, hip: 1.5, sink: 0.015 }, [[1, WRAPPED(-1), 0.5], [2, WRAPPED(1), 0.5], [3, P(both(0.17, 0.19, 0.0), palms(-0.9, -0.2, 0.2), fingers(-0.3, 0.7, -0.5), elbows(1, 0.1, 0.1), { hRoll: 0.1 }), 0.5], [4, P(both(0.17, 0.19, 0.0), palms(-0.9, -0.2, 0.2), fingers(-0.3, 0.7, -0.5), elbows(1, 0.1, 0.1), { hRoll: -0.1 })], [5, THROWN(1), 0.46], [6, P(THROWN(1), { hRoll: 0.1 })], [7, THROWN(-1), 0.5], [8, P(THROWN(-1), { hRoll: -0.1 })]]);
/** the car wash: elbows out, hands by your ears, and shake, shake, shake */
const SHAKEN = (k: number): Part => P(both(0.31 + 0.02 * k, 0.17 + 0.05 * k, 0.09), palms(-0.2, 0, 1), fingers(k > 0 ? 0.5 : -0.3, 0.9, 0), elbows(1, -0.25, -0.1), { hPitch: -0.05 });
move("cs-carwash", rock(0.2, 0.4), { bounce: 0.065, hip: 1.1, sink: 0.035 }, ALL8.flatMap((c): Hit[] => [[c, P(SHAKEN(1), { hRoll: c % 2 ? 0.07 : -0.07 }), 0.24], [c + 0.25, SHAKEN(0), 0.24], [c + 0.5, SHAKEN(1), 0.24], [c + 0.75, SHAKEN(0), 0.24]]));
/** the florist: both arms to the sky and pulled down, twice; a hand behind one ear: louder; behind the other */
const PULLED: Part = P(both(0.29, -0.06, 0.12), palms(-0.4, 0, 0.9), elbows(0.7, -1, -0.3), { hPitch: 0.03, py: -0.02 });
const LISTEN = (s: Side): Part => P(hand(s, [0.19, 0.15, 0.06], [-0.3, 0, 0.9], [0.9, -0.5, 0], [-0.1, 1, 0]), HIPHAND(flip(s)), { cRoll: -0.14 * s, hRoll: -0.12 * s, hYaw: -0.14 * s, px: 0.02 * s });
move("cs-florist", rock(0.19, 0.3), GROOVE, [[1, VEE(0), 0.44], [2, PULLED, 0.4], [3, VEE(1), 0.44], [4, PULLED, 0.4], [5, LISTEN(1), 0.5], [6, P(LISTEN(1), { cRoll: -0.18 })], [7, LISTEN(-1), 0.7], [8, P(LISTEN(-1), { cRoll: 0.18 })]]);

/** he leans over his knees by the blue car: fists pumping; arms spread low; a hand drawn down his arm; and palms out at you */
const PUMPED = (s: Side): Part => P({ hR: [0.13, -0.09 + 0.09 * s, 0.33], hL: [-0.13, -0.09 - 0.09 * s, 0.33] }, palms(-0.9, 0, 0), elbows(0.9, -0.5, -0.4), { pitch: 0.2, cPitch: 0.26, hPitch: -0.36, py: -0.05, cYaw: 0.1 * s });
const LOWDOWN: Part = { pitch: 0.2, cPitch: 0.24, hPitch: -0.36, py: -0.05 };
move("cs-groove", rock(0.2, 0.4), { bounce: 0.05, hip: 0.8, sink: 0.03 }, [[1, PUMPED(1), 0.46], [2, PUMPED(-1), 0.4], [3, PUMPED(1), 0.4], [4, PUMPED(-1), 0.4], [5, P(WIDE, both(0.5, -0.1, 0.12), LOWDOWN, { hYaw: 0.24 }), 0.46], [6, P({ hL: [-0.12, -0.04, 0.5], hR: [-0.02, 0.0, 0.28] }, palms(0, 0.9, 0), { pR: [0, -1, 0], qR: [-0.7, 0, 0.7], qL: [0, 0, 1] }, elbows(0.9, -0.6, 0), LOWDOWN), 0.5], [7, P({ hL: [-0.12, -0.07, 0.5], hR: [-0.09, 0.0, 0.42] }, palms(0, 0.9, 0), { pR: [0, -1, 0], qR: [-0.5, 0, 0.9], qL: [0, 0, 1] }, elbows(0.9, -0.6, 0), LOWDOWN), 0.8], [8, P(both(0.24, 0.0, 0.46), palms(0, 0.1, 1), fingers(0.1, 1, 0), elbows(0.9, -0.7, 0), LOWDOWN, { hPitch: -0.3 }), 0.44]]);
/** the garden: everything to one side, wide open, to the other, wide open; quicker; and your arms rolling */
const ROLL = (k: number): Part => P({ hR: [0.05, -0.02 + 0.055 * k, 0.27 + 0.045 * k], hL: [-0.05, -0.02 - 0.055 * k, 0.27 - 0.045 * k] }, palms(-0.1, -0.4, -0.9), { qR: [-0.95, 0.1, 0], qL: [0.95, 0.1, 0] }, elbows(1, -0.1, -0.1));
move("cs-garden", rock(0.2, 0.35), { bounce: 0.045, hip: 1.3, sink: 0.015, turn: 0.4 }, [[1, THROWN(1), 0.46], [2, WIDE, 0.46], [3, THROWN(-1), 0.46], [4, WIDE, 0.46], [5, THROWN(1), 0.46], [6, THROWN(-1), 0.5], [7, ROLL(1), 0.44], [7.5, ROLL(-1), 0.36], [8, ROLL(1), 0.36], [8.5, ROLL(-1), 0.36]]);
/** the clerk and his price gun: take aim, blow on it; then one arm up high and the other, hips out */
const AIM: Part = P(hand(1, [0.5, 0.09, 0.16], [0, -1, 0.1], [0.9, -0.5, -0.2], [0.95, 0.05, 0.2]), HIPHAND(-1), { cYaw: 0.24, hYaw: 0.4 });
const BLOW: Part = P(hand(1, [0.13, 0.06, 0.28], [-0.9, 0, 0.2], [0.8, -0.9, 0], [-0.1, 1, 0]), HIPHAND(-1), { hYaw: 0.05, hPitch: 0.03 });
const ONEUP = (s: Side): Part => P(hand(s, [0.34, 0.47, 0.06], [-0.2, 0, 1], [1, -0.2, -0.2], [0.5, 0.85, 0]), HIPHAND(flip(s)), { cRoll: 0.1 * s, hYaw: 0.16 * s, hPitch: -0.12, hRoll: -0.04 * s });
move("cs-clerk", rock(0.22, 0.4), { bounce: 0.045, hip: 1.7, sink: 0.015 }, [[1, AIM, 0.42], [2, BLOW, 0.44], ...each([3, 4, 5, 6, 7, 8], (c, s) => [[c, ONEUP(s), 0.46]])]);
/** a clap up at one side and the other, arms open in between; two sharp elbows; a clap over your head; and shake them */
const ELBOWS: Part = P(both(0.07, 0.03, 0.2), palms(0, -0.9, -0.3), { qR: [-0.9, 0, 0.1], qL: [0.9, 0, 0.1] }, elbows(1, 0.35, -0.05), { hPitch: 0.04 });
move("cs-clap", STEP_TAP, { bounce: 0.045, hip: 1.0, sink: 0.01 }, [[1, WIDE, 0.46], [2, CLAP(0.22, 0.16), 0.42], [3, WIDE, 0.46], [4, CLAP(-0.22, 0.16), 0.42], [5, ELBOWS, 0.42], [6, WIDE, 0.4], [7, clapAt(0, 0.48, 0.1), 0.46], [8, VEE(1), 0.4]]);

// ---------- dance, dance, dance

/** the donut shop: scoop it up low on one side, and the other; then your hands rolling, and your knees with them */
const SCOOPED = (s: Side): Part => P({ hR: [0.12 + 0.16 * s, -0.33, 0.28], hL: [-0.12 + 0.16 * s, -0.33, 0.28] }, palms(-0.3, 0.8, 0.2), fingers(0, -0.3, 0.9), elbows(0.9, -0.2, -0.4), { pitch: 0.16, cPitch: 0.24, hPitch: -0.2, cYaw: 0.22 * s, py: -0.07 });
move("cs-donut", rock(0.21, 0.45), { bounce: 0.055, hip: 1.1, sink: 0.03 }, [[1, SCOOPED(1), 0.46], [2, P(ROLL(1), { hPitch: -0.06 }), 0.44], [3, SCOOPED(-1), 0.46], [4, P(ROLL(1), { hPitch: -0.06 }), 0.44], ...[5, 6, 7, 8].flatMap((c): Hit[] => [[c, P(ROLL(1), { hRoll: c % 2 ? 0.08 : -0.08 }), 0.36], [c + 0.5, ROLL(-1), 0.36]])]);
/** the dryer: curled up, and thrown out to one side, hair and all; curled up, and out to the other */
const FLUNG = (s: Side): Part => P(both(0.5, 0.1, 0.1), palms(0, -0.3, 1), fingers(1, 0.2, 0), elbows(1, -0.2, -0.3), { cRoll: -0.22 * s, hRoll: -0.2 * s, hYaw: 0.16 * s, px: 0.05 * s, hPitch: -0.08 });
const CURLED: Part = P({ hR: [-0.07, -0.05, 0.22], hL: [0.07, -0.08, 0.19] }, palms(0, 0, -1), { qR: [-0.8, 0.5, 0], qL: [0.8, 0.5, 0] }, elbows(0.9, -0.8, 0), { cPitch: 0.24, hPitch: 0.2, py: -0.06 });
move("cs-dryer", [R(0, "step", 0.25, 0, 0.45), L(2, "lean", -0.24, 0, -0.45), R(4, "lean", 0.25, 0, 0.45), L(6, "lean", -0.24, 0, -0.45)], { bounce: 0.045, hip: 0.8, sink: 0.02 }, [[1, FLUNG(1), 0.44], [2, CURLED, 0.46], [3, FLUNG(-1), 0.44], [4, CURLED, 0.46], [5, FLUNG(1), 0.44], [6, CURLED, 0.46], [7, FLUNG(-1), 0.44], [8, CURLED, 0.46]]);
/** the skater: down as wide as you go; arms level, a wave through them; duck under your cap; and up */
const LEVEL = (k: number): Part => P({ hR: [0.52, 0.06 + 0.14 * k, 0.08], hL: [-0.52, 0.06 - 0.14 * k, 0.08] }, palms(0, -0.9, 0.3), { qR: [0.9, 0.4 * k, 0], qL: [-0.9, -0.4 * k, 0] }, elbows(1, 0, -0.3), { cRoll: 0.08 * k });
move("cs-skater", [R(0, "step", 0.33, 0, 0.65), L(0.06, "step", -0.33, 0, -0.65), L(1, "lean", -0.33, 0, -0.65), R(2, "lean", 0.33, 0, 0.65), L(3, "lean", -0.33, 0, -0.65), R(4, "lean", 0.33, 0, 0.65), L(5, "lean", -0.33, 0, -0.65), R(6, "lean", 0.33, 0, 0.65), L(7, "lean", -0.33, 0, -0.65)], { bounce: 0.05, hip: 0.6, sink: 0.11 }, [[1, P(both(0.22, -0.32, 0.26), palms(-0.3, -0.8, 0), elbows(0.9, 0, -0.5), { cPitch: 0.2, hPitch: -0.16 }), 0.46], [2, LEVEL(0), 0.44], [3, LEVEL(1), 0.5], [4, LEVEL(-1), 0.6], [5, LEVEL(0), 0.5], [6, P(both(0.18, 0.2, 0.08), palms(-0.8, -0.2, 0.2), fingers(-0.3, 0.9, 0), elbows(1, -0.1, 0.1), { py: -0.06, cPitch: 0.2, hPitch: 0.12 }), 0.46], [7, P(VEE(0), { py: 0.06 }), 0.46], [8, LEVEL(0), 0.46]]);
/** a snap up at each side; both hands up, shaking; and brush the dust off one shoulder, and the other */
const SNAP = (s: Side): Part => P(hand(s, [0.34, 0.2, 0.16], [-0.3, 0, 0.9], [0.7, -0.9, 0], [0.1, 1, 0]), EASY(flip(s)), { hYaw: 0.14 * s, cRoll: -0.06 * s });
const DUST = (s: Side, k: number): Part => P(hand(s, [-0.14 - 0.03 * k, 0.05 - 0.02 * k, 0.13 + 0.05 * k], [0.3, -0.6, -0.7], [1, -0.2, 0.3], [-0.9, 0.2, -0.2]), EASY(flip(s)), { hYaw: -0.3 * s, hPitch: 0.07, cYaw: -0.1 * s });
move("cs-brush", STEP_TAP, { bounce: 0.045, hip: 1.2, sink: 0.01 }, [[1, SNAP(1), 0.44], [2, SNAP(1)], [3, SNAP(-1), 0.46], [4, VEE(0), 0.42], [5, DUST(1, 0), 0.46], [5.5, DUST(1, 1), 0.3], [6, DUST(1, 0), 0.34], [6.5, DUST(1, 1), 0.3], [7, DUST(-1, 0), 0.44], [7.5, DUST(-1, 1), 0.3], [8, DUST(-1, 0), 0.34], [8.5, DUST(-1, 1), 0.3]]);

// ---------- and there are more of them

/** the man in the suit: one arm right over your head, and dropped; your lapels; the other arm; hands on your shoulders, and open */
const OVERIT = (s: Side): Part => P(hand(s, [-0.05, 0.4, 0.06], [0, -0.9, 0.1], [1, 0.3, 0.1], [-1, -0.1, 0]), hand(flip(s), [-0.02, -0.16, 0.21], [0, 0, -1], [1, -0.4, 0], [-1, 0.1, 0]), { cRoll: 0.07 * s, hYaw: -0.16 * s });
const DROPPED = (s: Side): Part => P(hand(s, [-0.02, 0.0, 0.24], [0, -0.4, -0.8], [1, 0.25, 0.1], [-0.6, -0.7, 0]), hand(flip(s), [-0.02, -0.16, 0.21], [0, 0, -1], [1, -0.4, 0], [-1, 0.1, 0]), { hPitch: 0.04 });
const LAPELS: Part = P(both(0.085, -0.02, 0.185), palms(-0.6, 0, -0.7), fingers(-0.2, 0.9, 0), elbows(0.9, -0.5, 0), { hPitch: -0.1, cPitch: -0.06 });
move("cs-suit", rock(0.12, 0.2), { bounce: 0.035, hip: 0.9, sink: 0.01 }, [[1, OVERIT(1), 0.5], [2, DROPPED(1), 0.42], [3, LAPELS, 0.46], [4, OVERIT(-1), 0.5], [5, DROPPED(-1), 0.42], [6, P(both(0.175, 0.085, 0.1), palms(-0.2, -0.9, -0.2), fingers(-0.5, 0, -0.85), elbows(1, 0.25, 0.3)), 0.46], [7, P(both(0.34, 0.24, 0.1), palms(0, 0, 1), fingers(0.1, 1, 0), elbows(1, -0.7, 0), { hPitch: -0.08 }), 0.42], [8, P(both(0.34, 0.24, 0.1), palms(0, 0, 1), fingers(0.1, 1, 0), elbows(1, -0.7, 0), { hPitch: -0.08, hRoll: 0.1 })]]);
/** arms wide, a kick across with both of them up, down; and all the way round */
move("cs-hop", [R(0, "step", 0.16, 0.02, 0.3), L(1, "step", -0.13), R(2, "kick", -0.06, 0.3, -0.2, 0.34), R(3, "step", 0.15, 0, 0.3), L(4, "step", -0.15, 0, -0.3), ...spin(5)], { bounce: 0.06, hip: 0.8, sink: 0.01, turn: 0.3 }, [[1, P(EASY(1), EASY(-1)), 0.46], [2, WIDE, 0.46], [3, VEE(1), 0.44], [4, P(both(0.2, -0.3, 0.2), palms(-0.5, 0, -0.5), elbows(0.9, -0.2, -0.5), { py: -0.06, cPitch: 0.1 }), 0.46], [5, P(both(0.2, -0.3, 0.2), palms(-0.5, 0, -0.5), elbows(0.9, -0.2, -0.5), { py: -0.04 })], [6, TUCK, 0.46], [7, TUCK], [8, VEE(1), 0.44]], { face: round(5) });
/** the TV shop: hands on your chest, out; round your face, up; in, an arm out and up high, and your hair */
const ONCHEST: Part = P({ hR: [-0.05, -0.03, 0.19], hL: [0.05, -0.07, 0.19] }, palms(0, 0, -1), { qR: [-0.85, 0.5, 0], qL: [0.85, 0.5, 0] }, elbows(0.9, -0.6, 0));
const FACED: Part = P(both(0.19, 0.16, 0.16), palms(-0.6, 0, -0.5), fingers(0, 1, 0), elbows(0.9, -0.9, 0), { hRoll: 0.08 });
move("cs-tv", rock(0.15, 0.25), { bounce: 0.045, hip: 1.1, sink: 0.01 }, [[1, ONCHEST, 0.46], [2, P(both(0.42, -0.16, 0.14), palms(0, 0.2, 0.9), fingers(0.9, -0.3, 0.2), elbows(1, -0.4, -0.3), { cPitch: -0.06 }), 0.42], [3, FACED, 0.44], [4, P(both(0.17, 0.46, 0.06), palms(0, 0, 1), fingers(-0.1, 1, 0), elbows(1, -0.1, 0), { hPitch: -0.08 }), 0.44], [5, ONCHEST, 0.5], [6, P(hand(1, [0.44, -0.14, 0.12], [0, -0.3, 0.9], [0.9, -0.3, -0.3], [0.85, -0.4, 0.1]), HIPHAND(-1), { hYaw: 0.2 }), 0.42], [7, P(hand(1, [0.38, 0.42, 0.08], [-0.1, -0.2, 0.9], [1, -0.2, -0.1], [0.7, 0.7, 0]), HIPHAND(-1), { hYaw: 0.2, hPitch: -0.12 }), 0.44], [8, P(hand(1, [0.17, 0.2, -0.01], [-0.9, -0.1, 0.2], [1, 0.2, 0.1], [-0.4, 0.7, -0.5]), HIPHAND(-1), { hRoll: 0.1 }), 0.46]]);
/** the running man: a knee up on every beat, the other foot sliding back under you */
const ARMRUN = (s: Side): Part => P({ hR: [0.17, s < 0 ? 0.0 : -0.2, s < 0 ? 0.3 : 0.02], hL: [-0.17, s > 0 ? 0.0 : -0.2, s > 0 ? 0.3 : 0.02] }, palms(-1, 0, 0), elbows(0.5, -0.6, -1), { cYaw: 0.14 * s });
move("cs-run", [0, 2, 4, 6].flatMap((b) => [R(b, "knee", 0.06, 0.16, 0.5, 0.36), R(b + 0.5, "step", 0.08, 0.1, 0.5), L(b + 1, "knee", -0.06, 0.16, 0.3, 0.36), L(b + 1.5, "step", -0.08, 0.1, 0.3)]), { bounce: 0.06, hip: 0.4, sink: 0.01, up: true }, ALL8.map((c): Hit => [c, ARMRUN(c % 2 ? 1 : -1), 0.5]), { face: (p) => 0.55 * (during(wrap(p), 0.2, 3.7, 0.5) - during(wrap(p), 4.2, 7.7, 0.5)) });
/** the boy by the pool: muscles; hands on your hips, and bump, bump; the biggest muscles of all; one arm, and the other */
const CRAB = (k: number): Part => P({ hR: [0.05, -0.17 - 0.02 * k, 0.24], hL: [-0.05, -0.17 - 0.02 * k, 0.24] }, palms(0, 0, -1), { qR: [-1, 0, 0], qL: [1, 0, 0] }, elbows(1, 0.3, -0.1), { cPitch: 0.12 + 0.05 * k, hPitch: -0.1, py: -0.03 });
const ONEARM = (s: Side): Part => P(hand(s, [0.33, 0.2, 0.06], [-0.7, 0, -0.5], [0.9, -0.9, 0]), HIPHAND(flip(s)), { hYaw: 0.3 * s, cRoll: -0.08 * s, hPitch: -0.06 });
move("cs-boy", rock(0.17, 0.35), { bounce: 0.045, hip: 1.9, sink: 0.015 }, [[1, FLEX(0), 0.46], [1.5, FLEX(1), 0.3], [2, FLEX(0), 0.34], [3, P(HIPHAND(1), HIPHAND(-1), { roll: 0.12, cRoll: -0.14 }), 0.46], [4, P(HIPHAND(1), HIPHAND(-1), { roll: -0.12, cRoll: 0.14 }), 0.46], [5, CRAB(0), 0.44], [5.5, CRAB(1), 0.3], [6, CRAB(0), 0.34], [7, ONEARM(1), 0.46], [8, ONEARM(-1), 0.5]]);
/** the mechanic: thumbs in your belt, and nothing but shoulders; and a look over each of them */
const THUMBS = (s: Side): Part => P(BELT, { sR: [0.02, 0.055 * s], sL: [0.02, -0.055 * s], cRoll: -0.1 * s, hRoll: 0.06 * s });
move("cs-mechanic", rock(0.18, 0.4), { bounce: 0.05, hip: 1.2, sink: 0.03 }, [...each([1, 2, 3, 4, 5, 6], (c, s) => [[c, THUMBS(s), 0.42]]), [7, P(THUMBS(1), { hYaw: 0.5, hPitch: -0.04 }), 0.44], [8, P(THUMBS(-1), { hYaw: -0.5, hPitch: -0.04 }), 0.5]]);
/** side on: reach down and roll up through your chest, three times; round to the front, a hand at your chin */
const REACHED: Part = P(both(0.13, -0.24, 0.38), palms(0, -0.5, -0.5), fingers(0, -0.4, 0.9), elbows(0.9, -0.3, -0.3), { cPitch: 0.2, pitch: 0.1, hPitch: 0.04, py: -0.03 });
const ROLLED: Part = P(both(0.16, -0.16, 0.14), palms(-0.7, 0, 0), elbows(0.7, -0.3, -1), { cPitch: -0.16, pitch: -0.05, hPitch: -0.06 });
move("cs-roll", [R(0, "step", 0.06, -0.1, 1.2), L(1, "step", -0.05, 0.1, 1.2), R(2, "lean", 0.06, -0.1, 1.2), L(3, "lean", -0.05, 0.1, 1.2), R(4, "lean", 0.06, -0.1, 1.2), L(5, "lean", -0.05, 0.1, 1.2), R(6, "step", 0.13, 0, 0.3), L(7, "step", -0.13, 0, -0.25)], { bounce: 0.03, hip: 0.5, sink: 0.02, turn: 0 }, [[1, REACHED, 0.5], [2, ROLLED, 0.6], [3, REACHED, 0.5], [4, ROLLED, 0.6], [5, REACHED, 0.5], [6, ROLLED, 0.6], [7, P(hand(1, [0.1, -0.02, 0.25], [-0.3, 0.4, -0.85], [0.9, -1, 0], [-0.4, 0.9, -0.1]), hand(-1, [-0.02, -0.22, 0.2], [0, 0, -1], [1, -0.4, 0], [-1, 0.05, 0]), { hPitch: -0.04 }), 0.5], [8, P(hand(1, [0.1, -0.02, 0.25], [-0.3, 0.4, -0.85], [0.9, -1, 0], [-0.4, 0.9, -0.1]), hand(-1, [-0.02, -0.22, 0.2], [0, 0, -1], [1, -0.4, 0], [-1, 0.05, 0]), { hRoll: 0.1, hPitch: -0.04 })]], { face: (p) => 1.1 * (during(wrap(p), 0.1, 6.2, 0.6) + during(wrap(p) - 8, 0.1, 6.2, 0.6)) });

// ---------- everybody

/** all the way round, and down; and up into a star, bouncing */
move("cs-star", [R(0, "step", 0.1, -0.06, 1.2), L(1, "step", 0.12, 0.04, 2.7), R(2, "step", -0.12, 0.02, 4.3), L(3, "step", -0.13, 0, TAU - 0.15), R(4, "step", 0.3, 0, 0.55), L(4.06, "step", -0.3, 0, -0.55), L(5, "lean", -0.3, 0, -0.55), R(6, "lean", 0.3, 0, 0.55), L(7, "lean", -0.3, 0, -0.55)], { bounce: 0.05, hip: 0.5, sink: 0.015, turn: 0.2 }, [[1, TUCK, 0.5], [2, TUCK], [3, TUCK], [4, P(CURLED, { py: -0.09 }), 0.5], [5, VEE(1), 0.42], [6, P(VEE(0), { hRoll: 0.07 }), 0.46], [7, P(VEE(1), { hRoll: -0.07 }), 0.46], [8, VEE(0), 0.46]], { face: (p) => TAU * (from(wrap(p), -0.2, 3.4) + from(wrap(p) - 8, -0.2, 3.4)) });
/** under the bridge: along to one side, elbows back, and clap; along to the other, and clap */
const ROW = (k: number): Part => P(both(0.19 - 0.03 * k, -0.15 + 0.03 * k, 0.08 + 0.24 * k), palms(-0.9, 0, 0), elbows(0.7, -0.5, -1), { cPitch: 0.06 * k - 0.04 });
move("cs-everybody", [R(0, "step", 0.22, 0, 0.3), L(1, "step", 0.03, 0.0), R(2, "step", 0.34, 0, 0.3), L(3, "touch", 0.16, 0.05), L(4, "step", -0.14, 0, -0.3), R(5, "step", 0.05, 0.0), L(6, "step", -0.28, 0, -0.3), R(7, "touch", -0.1, 0.05)], { bounce: 0.055, hip: 0.9, sink: 0.02 }, [[1, ROW(0), 0.46], [2, ROW(1), 0.44], [3, ROW(0), 0.44], [4, clapAt(0.03, 0.02, 0.31), 0.42], [5, ROW(0), 0.46], [6, ROW(1), 0.44], [7, ROW(0), 0.44], [8, clapAt(-0.03, 0.02, 0.31), 0.42]]);
/** a long lunge, your arms one line from the floor to the sky, bouncing in it; and the other way */
const LINE = (s: Side, k: number): Part => P(hand(s, [0.42 + 0.02 * k, 0.37 + 0.05 * k, 0.07], [-0.1, -0.2, 1], [1, -0.2, -0.2], [0.75, 0.65, 0]), hand(flip(s), [0.44 + 0.02 * k, -0.24 - 0.05 * k, 0.07], [0, -0.2, 1], [0.9, -0.2, -0.4], [0.8, -0.6, 0]), { cRoll: 0.16 * s, hYaw: 0.2 * s, hPitch: -0.12, px: 0.02 * s });
move("cs-diagonal", [R(0, "step", 0.32, 0.05, 0.6), L(0.06, "step", -0.3, 0.02, -0.3), L(4, "lean", -0.3, 0.02, -0.6)], { bounce: 0.055, hip: 0.6, sink: 0.05 }, ALL8.flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, LINE(s, 1), c % 4 === 1 ? 0.5 : 0.36], ...(c % 4 === 0 ? [] : [[c + 0.5, LINE(s, 0), 0.36] as Hit])]; }));

export const CANTSTOP_ANIMS = D;
