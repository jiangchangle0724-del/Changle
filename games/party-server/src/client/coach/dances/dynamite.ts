// Dynamite as BTS dance it (their mirrored practice-room video, half a beat at a time, 2026-12-31): verse one acts out its
// words (a sip of milk, King Kong, kick the drum, LeBron, the phone, ping pong), a finger that points from the sky down to
// the floor, the collar pulled on "let's go"; the chorus with its deep lunge, the bow over the knees and the hand on the
// hat, the limbo, the big kick on "dynamite"; "dyna-na-na": crossing over to one side and back with an arm flung up.
// Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, both, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const POP = { bounce: 0.055, hip: 1.2, sink: 0.02 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
/** one hand hanging loose, a little out */
const LOOSE = (s: Side): Part => hand(s, [0.27, -0.44, 0.08], [-0.8, 0, 0.5], [0.6, -0.4, -0.9]);
const LOW: Part = P(both(0.27, -0.43, 0.08), palms(-0.8, 0, 0.5), elbows(0.6, -0.4, -0.9));
const WIDE_LOW: Part = P(both(0.44, -0.27, 0.1), palms(0, -0.2, 1), fingers(0.85, -0.5, 0.1), elbows(1, -0.4, -0.4));
const WIDE: Part = P(both(0.51, 0.0, 0.1), palms(0, 0.2, 1), fingers(1, 0.05, 0.1), elbows(1, -0.5, -0.3));
const GOALS: Part = P(both(0.36, 0.33, 0.08), palms(0, 0, 1), fingers(0.25, 1, 0), elbows(1, -0.2, -0.2), { hPitch: -0.08 });
const VEE: Part = P(both(0.34, 0.45, 0.06), palms(0, 0, 1), fingers(0.5, 0.9, 0), elbows(1, 0.1, -0.2), { hPitch: -0.16, cPitch: -0.07 });
/** an arm flung up to one side, a finger at the sky; the other hand on the hip */
const SKY = (s: Side, x = 0.15, y = 0.555): Part => P(hand(s, [x, y, 0.08], [-0.3, 0, 1], [1, -0.1, -0.2], [x > 0.2 ? 0.6 : 0.05, 1, 0]), HIPHAND(flip(s)), { cRoll: 0.13 * s, px: -0.04 * s, roll: -0.08 * s, hRoll: -0.05 * s, hYaw: 0.12 * s, hPitch: -0.14 });
const SNAPS = (s: Side): Part => P(hand(s, [0.35, 0.02, 0.17], [-0.3, 0.3, 0.9], [0.8, -0.9, -0.3]), LOOSE(flip(s)), { px: 0.035 * s, roll: 0.09 * s, cRoll: -0.11 * s, hRoll: -0.1 * s, hYaw: 0.14 * s });
/** each step out, the other foot tapped beside it */
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.20, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.20, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);

// ---------- the opening

/** hips, and a hand that floats up past your face to the stars */
const FLOAT = (y: number): Part => P(hand(1, [0.17, y, 0.27], [-0.2, 0.2, 1], [0.9, -0.8, -0.2], [0, 1, 0.1]), LOOSE(-1), { hPitch: -0.04 - 0.1 * (y + 0.2), hYaw: 0.06 });
move("dyn-sky", rock(0.15, 0.2), { bounce: 0.045, hip: 1.5, sink: 0.01 }, [[1, P(LOW, { hRoll: -0.06 })], [2, P(LOW, { hRoll: 0.06 })], [3, FLOAT(-0.2), 0.8], [4, FLOAT(0.14), 0.9], [5, SKY(1), 0.7], [6, P(SKY(1), { px: 0.03, roll: 0.1, cRoll: -0.04 })], [7, SKY(1)], [8, P(WIDE_LOW, { hPitch: 0.04 }), 0.8, P(hand(1, [0.48, 0.25, 0.1], [0, 0, 1], [1, -0.3, -0.2]))]]);
/** strolling with snaps; an arm out to one side, flicked up, and down */
const OUT = (s: Side, up = 0): Part => P(hand(s, [0.50 - 0.16 * up, 0.02 + 0.22 * up, 0.1], [0, -0.2, 1], [1, -0.5, -0.2], [1 - 0.8 * up, 0.1 + 0.9 * up, 0.05]), LOOSE(flip(s)), { hYaw: 0.26 * s, cRoll: -0.06 * s });
move("dyn-snap", STEP_TAP, POP, [[1, LOW], [2, SNAPS(1), 0.42], [3, LOW], [4, SNAPS(-1), 0.42], [5, OUT(-1), 0.5], [6, OUT(-1, 1), 0.4], [7, P(LOW, { hYaw: 0.1 }), 0.5], [8, SNAPS(1), 0.42]]);

// ---------- verse one: what it says

/** strolling in, a hand to the hair, a sip; then the knees: out, one up, out, and twisted */
const HAIR = (s: Side): Part => P(hand(s, [0.175, 0.225, 0.09], [-0.8, -0.3, 0.3], [1, 0, -0.1], [-0.5, 0.7, 0.2]), LOOSE(flip(s)), { hRoll: 0.08 * s, hYaw: -0.12 * s });
const SIP: Part = P(hand(1, [0.05, 0.075, 0.215], [-0.8, 0, -0.4], [0.9, -0.5, 0.1]), hand(-1, [0.46, -0.12, 0.1], [0, -0.2, 1], [1, -0.5, -0.3], [1, 0, 0.1]), { hPitch: -0.2, cPitch: -0.05 });
const BELLY: Part = P(both(0.10, -0.24, 0.215), palms(-0.1, 0, -1), fingers(-0.9, 0.2, 0), elbows(1, -0.4, -0.3), { hPitch: 0.08 });
const KNEES_OUT: Part = P(WIDE_LOW, { py: -0.10, cPitch: 0.08, hPitch: -0.1 });
move("dyn-shoes", [R(0, "step", 0.14), L(1, "step", -0.13), R(2, "step", 0.12), L(3, "step", -0.12), R(4, "step", 0.12), L(5, "step", -0.15, 0, -0.5), R(5.5, "lean", 0.15, 0, 0.5), L(6, "knee", -0.02, 0.15, -0.1), L(6.5, "step", -0.14), R(7, "step", 0.14, 0, 0.3), L(7.5, "lean", -0.18, 0, -0.5)], POP, [[1, P(LOW, { cYaw: 0.14 })], [2, P(LOW, { cYaw: -0.14 })], [3, P(LOW, { cYaw: 0.1 })], [3.5, HAIR(-1), 0.4], [4, SIP, 0.42], [5, P(LOW, { hYaw: 0.2 }), 0.5], [6, BELLY, 0.42], [6.5, KNEES_OUT, 0.38], [7, WIDE_LOW, 0.36], [7.5, WIDE_LOW], [8, P(BELLY, { cYaw: 0.2, hYaw: -0.1 }), 0.4], [8.5, KNEES_OUT, 0.36]]);
/** King Kong's chest, a big kick for the drum and a small one, two running steps, and land wide */
const KONG: Part = P(both(0.115, -0.07, 0.19), palms(-0.1, 0, -1), elbows(1, 0.25, 0), { cPitch: -0.08, hPitch: -0.08, sR: [0, 0.03], sL: [0, 0.03] });
const ONE_IN: Part = P(hand(1, [0.07, 0.02, 0.22], [-0.3, 0, -0.9], [1, -0.3, 0]), hand(-1, [0.47, -0.05, 0.1], [0, -0.2, 1], [1, -0.4, -0.3], [1, 0, 0.1]), { hYaw: 0.12 });
const KICKING: Part = P(hand(-1, [0.20, 0.42, -0.02], [-0.3, 0, 1], [1, 0, -0.2]), hand(1, [0.40, -0.22, -0.06], [0, 0, 1], [0.9, -0.2, -0.7], [0.9, -0.4, 0]), { cPitch: -0.14, hPitch: 0.12, cRoll: 0.06 });
const RUN = (s: Side): Part => P({ hR: [0.20, s > 0 ? -0.05 : -0.3, s > 0 ? 0.24 : -0.05], hL: [-0.20, s < 0 ? -0.05 : -0.3, s < 0 ? 0.24 : -0.05] }, palms(-0.9, 0, 0.2), elbows(0.6, -0.7, -0.9), { cYaw: -0.2 * s, cPitch: 0.1 });
move("dyn-kick", [R(0, "knee", 0.05, 0.15, 0.2, 0.3), R(0.5, "step", 0.18, 0, 0.35), L(1.5, "lean", -0.16, 0, -0.2), R(2.2, "lean", 0.14), L(3, "step", -0.10), R(3.5, "kick", 0.17, 0.60, 0.1, 0.82), R(4.5, "kick", 0.34, 0.20, 0.4, 0.14), R(5, "step", 0.1), L(5.5, "knee", -0.08, 0.12, 0), L(6, "step", -0.13), R(6.5, "step", 0.35, 0, 0.5), L(6.56, "step", -0.35, 0, -0.5)], { bounce: 0.05, hip: 0.9, sink: 0.02 }, [[1, WIDE_LOW, 0.5], [2, ONE_IN, 0.46], [2.5, KONG, 0.36], [3, WIDE, 0.4], [3.5, P(KONG, { cYaw: 0.12 }), 0.34], [4.5, KICKING, 0.5], [5.5, P(WIDE_LOW, { cPitch: 0.06 }), 0.46], [6, RUN(1), 0.4], [6.5, RUN(-1), 0.36], [7.5, P(both(0.28, -0.36, 0.2), palms(-0.2, -0.5, 0.8), elbows(1, -0.3, -0.4), { py: -0.10, cPitch: 0.12, hPitch: -0.12 }), 0.42], [8, P(GOALS, { py: -0.02 }), 0.42]]);
/** arms crossed, out wide with rolling shoulders; then a lunge with an arm straight up, and dunk it */
const CROSSED: Part = P({ hR: [-0.115, -0.085, 0.185], hL: [0.115, -0.06, 0.235] }, palms(0.1, 0, -1), { qR: [-0.7, 0.7, 0.05], qL: [0.7, 0.7, 0.05] }, elbows(0.7, -1, 0.05), { hPitch: 0.06 });
const SPREAD = (s: Side): Part => P(WIDE, { sR: [0.03, 0.05 * s], sL: [0.03, -0.05 * s], cRoll: -0.1 * s, hPitch: 0.1, hRoll: 0.08 * s });
const REACH = (k: number): Part => P(hand(1, [0.13, 0.57 - 0.03 * k, 0.1], [-0.8, 0, 0.4], [1, 0, -0.2], [0, 1, 0.1]), hand(-1, [0.27, -0.33, 0.02], [-0.8, 0, 0.5], [0.7, -0.3, -0.9]), { hYaw: 0.5, hPitch: -0.16, cYaw: 0.2, cRoll: -0.12, py: -0.03 * k });
const DUNK: Part = P(hand(1, [0.42, 0.30, 0.22], [0.2, -0.9, 0.3], [0.9, 0.2, -0.3], [0.75, -0.5, 0.3]), LOOSE(-1), { hYaw: 0.5, cYaw: 0.25, cRoll: -0.1 });
move("dyn-jump", [R(0, "step", 0.10), L(1, "step", -0.08), R(1.5, "step", 0.30, 0, 0.4), L(2, "step", -0.30, 0, -0.4), R(3, "lean", 0.28, 0, 0.4), L(3.5, "lean", -0.28, 0, -0.4), R(4.5, "lean", 0.32, 0, 0.75), L(6.5, "step", -0.08), R(7, "step", 0.14, 0, 0.5), L(7.6, "lean", -0.10)], { bounce: 0.04, hip: 0.8, sink: 0.03 }, [[1, P(hand(1, [0.05, -0.03, 0.24], [-0.2, 0, -1], [1, -0.3, 0], [-0.9, 0.3, 0]), LOOSE(-1), { hYaw: 0.3 }), 0.5], [2, CROSSED, 0.44], [2.5, SPREAD(1), 0.38], [3, SPREAD(-1), 0.4], [3.5, SPREAD(1), 0.4], [4, SPREAD(-1), 0.4], [4.5, SPREAD(1), 0.4], [5, P(hand(1, [0.36, 0.20, 0.12], [-0.3, 0, 1], [1, -0.4, -0.2]), LOOSE(-1), { hYaw: 0.2 }), 0.42], [5.5, REACH(0), 0.42], [6, REACH(1)], [6.5, REACH(0)], [7, REACH(1)], [7.5, P(LOW, { py: -0.09, cPitch: 0.16, hPitch: -0.1, hYaw: 0.3 }), 0.42], [8, DUNK, 0.4]]);
/** ding, dong up at the bell; the phone at your ear; iced tea; ping, and pong */
const BELL = (k: number): Part => P(hand(1, [0.17, 0.44 + 0.06 * k, 0.18 + 0.06 * k], [-0.2, -0.3, 1], [1, 0, -0.1], [-0.05, 0.9, 0.4]), LOOSE(-1), { hYaw: 0.3, hPitch: -0.16, cRoll: -0.06 });
const PHONE = (k: Side): Part => P(hand(1, [0.155, 0.075, 0.075], [-0.95, 0, 0.1], [0.9, -0.9, 0.1], [-0.2, 0.9, 0.2]), HIPHAND(-1), { hRoll: -0.14 + 0.04 * k, hYaw: -0.1 });
const PADDLE = (s: Side): Part => P(hand(1, s > 0 ? [0.42, -0.14, 0.18] : [-0.06, -0.02, 0.33], s > 0 ? [-0.3, 0.1, 1] : [0.6, 0, -0.8], [0.9, -0.8, -0.3], s > 0 ? [0.8, 0.5, 0.2] : [-0.6, 0.7, 0.3]), hand(-1, [0.26, -0.20, 0.14], [-0.5, -0.5, 0.5], [0.9, -0.6, -0.5]), { cYaw: 0.24 * s, hYaw: -0.1 * s, cPitch: 0.1, py: -0.04 });
move("dyn-phone", [R(0, "step", 0.14, 0, 0.35), L(1, "touch", 0.0, 0.05), L(2, "step", -0.15), R(3, "touch", 0.0, 0.05), R(4, "step", 0.15), L(5, "touch", 0.0, 0.05), L(6, "step", -0.22, 0, -0.35), R(7, "step", 0.22, 0, 0.35), L(7.6, "lean", -0.18)], POP, [[1, BELL(1), 0.5], [1.5, BELL(0), 0.34], [2, BELL(1), 0.34], [3, PHONE(1), 0.5], [4, PHONE(-1)], [5, P(SIP, LOOSE(-1)), 0.46], [6, P(SIP, LOOSE(-1), { hPitch: -0.3 })], [7, PADDLE(1), 0.5], [8, PADDLE(-1), 0.42]]);

// ---------- what leads up to the chorus

/** heavy: everything drops to one side on the beat, and comes up */
const HEAVY = (s: Side): Part => P({ hR: [0.24 + 0.05 * s, -0.43, 0.15], hL: [-0.24 + 0.05 * s, -0.43, 0.15] }, palms(-0.6, 0, 0.6), elbows(0.9, -0.2, -0.6), { py: -0.09, cPitch: 0.15, hPitch: -0.04, cRoll: -0.12 * s, hRoll: -0.12 * s, sR: [0.03, -0.03 * s], sL: [0.03, 0.03 * s] });
const UPRIGHT = (s: Side): Part => P(LOW, { cRoll: 0.08 * s, hRoll: 0.08 * s, hPitch: -0.08, cPitch: -0.05, hYaw: 0.1 * s });
move("dyn-heavy", rock(0.19, 0.3), { bounce: 0.02, hip: 1.1, sink: 0.01 }, [[1, HEAVY(1), 0.5], [2, UPRIGHT(1), 0.5], [3, HEAVY(1), 0.5], [4, UPRIGHT(1), 0.5], [5, HEAVY(-1), 0.5], [6, UPRIGHT(-1), 0.5], [7, HEAVY(1), 0.5], [8, P(WIDE, { hPitch: -0.1 }), 0.44]]);
/** a knee up high, stomp it wide, all the way down with the arms out; up, hands on your hips */
const ON_KNEE: Part = P(both(0.12, -0.27, 0.26), palms(-0.2, -0.8, -0.2), elbows(1, -0.1, -0.4), { cPitch: 0.1 });
const THIGHS: Part = P(both(0.21, -0.40, 0.2), palms(-0.2, -0.7, -0.5), fingers(-0.3, -0.5, 0.7), elbows(1, 0, -0.4), { py: -0.07, cPitch: 0.22, hPitch: -0.16 });
move("dyn-honey", [R(0, "step", 0.20, 0, 0.3), L(1, "touch", 0.03, 0.05), L(2, "step", -0.18, 0, -0.3), R(3, "touch", -0.02, 0.05), R(4, "knee", 0.1, 0.17, 0.1, 0.34), R(4.5, "step", 0.28, 0, 0.55), L(5, "lean", -0.26, 0, -0.55), R(6.2, "lean", 0.2, 0, 0.3), L(7, "step", -0.13)], { bounce: 0.045, hip: 1.2, sink: 0.02 }, [[1, SNAPS(1), 0.46], [2, LOW], [3, SNAPS(-1), 0.46], [4, LOW], [5, ON_KNEE, 0.46], [6, THIGHS, 0.5], [6.5, P(WIDE, { py: -0.17, cPitch: 0.16, hPitch: -0.16 }), 0.4], [7.2, P(LOW, { hRoll: 0.1, cRoll: 0.1 }), 0.6], [8, P(HIPHAND(1), HIPHAND(-1), { hPitch: -0.1, cPitch: -0.06 }), 0.5]]);
/** disco: a finger at the sky, comes down in steps; across, in, fingers at your chin, and a hand over your head */
const DISCO = (x: number, y: number): Part => P(hand(1, [x, y, 0.1], [-0.2, 0, 1], [1, -0.3, -0.3], [x, y + 0.03, 0.05]), HIPHAND(-1), { cRoll: 0.16 * (y / 0.5), px: -0.03, roll: -0.08, hYaw: 0.24, hPitch: -0.1 - 0.1 * y });
const CHIN: Part = P(hand(1, [0.09, 0.03, 0.205], [-0.2, 0.2, -1], [0.9, -0.8, 0.1], [-0.3, 0.9, 0]), HIPHAND(-1), { hRoll: -0.1, hPitch: -0.05 });
const OVER: Part = P(hand(1, [0.05, 0.43, 0.1], [-0.3, -0.5, 0.6], [1, 0.1, -0.1], [-0.6, 0.6, 0.1]), HIPHAND(-1), { hPitch: -0.08, cRoll: 0.08 });
move("dyn-disco", [R(0, "step", 0.25, 0, 0.35), L(1, "lean", -0.20, 0, -0.25), R(2, "lean", 0.24, 0, 0.35), L(3, "lean", -0.20, 0, -0.25), R(4, "lean", 0.24, 0, 0.35), L(5, "lean", -0.20, 0, -0.25), R(6, "step", 0.13), L(7, "step", -0.13)], { bounce: 0.05, hip: 1.8, sink: 0.02 }, [[1, DISCO(0.36, 0.46), 0.46], [2, DISCO(0.34, 0.47)], [3, DISCO(0.51, 0.08), 0.42], [4, DISCO(0.44, -0.27), 0.42], [5, P(hand(1, [-0.06, -0.33, 0.24], [0, 0, -1], [0.9, -0.3, 0.1], [-0.7, -0.7, 0.1]), HIPHAND(-1), { cYaw: -0.12, cRoll: -0.08 }), 0.5], [6, P(hand(1, [0.30, -0.13, 0.16], [-0.6, 0, 0.5], [0.9, -0.6, -0.6]), HIPHAND(-1)), 0.46], [7, CHIN, 0.46], [8, OVER, 0.46]]);
/** knees and kicks on the run, a low lunge; then arms flung wide, hands on your chest, and the collar: let's go! */
const LAPELS = (k: number): Part => P(both(0.10 + 0.05 * k, -0.085 + 0.03 * k, 0.19 + 0.04 * k), palms(-0.3, 0, -0.9), fingers(-0.35, 0.9, 0), elbows(1, -0.3 + 0.3 * k, -0.05), { hPitch: -0.08 - 0.06 * k, cPitch: -0.05 * k });
move("dyn-glow", [R(0, "knee", 0.07, 0.15, 0.1, 0.3), R(0.5, "step", 0.12), L(1, "kick", -0.26, 0.12, -0.3, 0.15), L(1.6, "step", -0.12), R(2, "kick", 0.26, 0.12, 0.3, 0.15), R(2.6, "step", 0.12), L(3, "step", -0.13), R(4, "step", 0.36, 0, 0.55), L(5, "lean", -0.12), R(6, "step", 0.1), L(6.5, "step", -0.1), R(7, "lean", 0.1), L(7.6, "lean", -0.1)], { bounce: 0.07, hip: 0.8, sink: 0.01 }, [[1, OVER, 0.5], [2, P(hand(1, [0.49, 0.1, 0.1], [0, 0, 1], [1, -0.3, -0.3], [1, 0.1, 0.1]), LOOSE(-1), { hYaw: 0.2 }), 0.46], [3, DISCO(0.36, 0.44), 0.46], [4, WIDE_LOW, 0.46], [5, P(hand(1, [0.30, -0.42, 0.2], [-0.5, -0.3, 0.5], [0.9, -0.2, -0.5], [0.3, -0.9, 0.2]), hand(-1, [0.45, 0.02, 0.0], [0, 0, 1], [1, -0.2, -0.4], [0.9, 0.3, 0]), { py: -0.09, cRoll: -0.18, cPitch: 0.12 }), 0.5], [6, LOW, 0.5], [7, P(WIDE, { hPitch: -0.24, cPitch: -0.12 }), 0.46], [7.6, LAPELS(0), 0.42], [8, LAPELS(1), 0.36], [8.5, LAPELS(0), 0.36]]);

// ---------- the chorus

/** the collar, an elbow over your head; two easy steps with open arms; wide, an arm over your face, and a deep lunge each way; in, hands at your mouth */
const ELBOW_UP: Part = P(hand(1, [0.10, 0.285, 0.08], [-0.3, -0.9, 0], [1, 0.45, 0], [-0.9, 0.2, 0.1]), hand(-1, [0.06, -0.22, 0.215], [0, 0, -1], [0.9, -0.5, -0.2], [-0.9, 0.1, 0]), { hYaw: 0.16, cRoll: 0.1 });
const LUNGE = (s: Side): Part => P({ hR: s > 0 ? [0.47, -0.16, 0.12] : [0.10, -0.38, 0.28], hL: s > 0 ? [-0.10, -0.38, 0.28] : [-0.47, -0.16, 0.12] }, palms(-0.1, -0.3, 0.9), fingers(0.6, -0.5, 0.2), elbows(1, -0.3, -0.4), { py: -0.13, cRoll: -0.2 * s, hYaw: 0.28 * s, cPitch: 0.16, hPitch: -0.08, cYaw: 0.16 * s, hRoll: 0.06 * s });
const AT_MOUTH: Part = P({ hR: [0.035, 0.035, 0.215], hL: [-0.035, 0.03, 0.235] }, palms(-0.5, 0, -0.9), fingers(-0.3, 0.9, 0), elbows(0.9, -0.9, 0), { hPitch: 0.06 });
move("dyn-stars", [R(0, "step", 0.10, 0.02), L(1, "step", -0.09, 0.04), R(2, "step", 0.11, 0.02), L(3, "step", -0.09, 0.03), R(3.5, "step", 0.44, 0, 0.5), L(4.5, "lean", -0.24, 0, -0.5), R(6, "lean", 0.44, 0, 0.5), L(7, "step", -0.07), R(7.3, "step", 0.07), L(7.7, "lean", -0.07)], { bounce: 0.05, hip: 1, sink: 0.02 }, [[1, LAPELS(1), 0.42], [2, ELBOW_UP, 0.46], [2.5, BELLY, 0.36], [3, WIDE_LOW, 0.4], [4, P(WIDE_LOW, { hRoll: 0.08 })], [4.5, AT_MOUTH, 0.38], [5, ELBOW_UP, 0.4], [6, LUNGE(-1), 0.5], [7, LUNGE(1), 0.54], [7.5, P(CHIN, LOOSE(-1)), 0.4], [8, AT_MOUTH, 0.4]]);
/** elbows, one arm up, both; then bow over your knees with swinging arms; a hand on the hat, one on the belt, hips; and jump wide */
const ELBOWS: Part = P(both(0.10, -0.03, 0.2), palms(0, -0.9, -0.3), fingers(-0.9, 0, 0.1), elbows(1, 0.15, 0), { sR: [0.02, 0], sL: [0.02, 0] });
const SCARE: Part = P(both(0.37, -0.15, 0.09), palms(0, 0, -1), fingers(-0.1, -1, 0.05), elbows(0.9, 1, -0.1), { hPitch: 0.06 });
const BENT = (s: Side): Part => P({ hR: [0.20 + 0.09 * s, -0.42, 0.25], hL: [-0.20 + 0.09 * s, -0.42, 0.25] }, palms(-0.3, 0, -0.8), fingers(0.1, -0.9, 0.3), elbows(1, 0.1, -0.4), { cPitch: 0.36, pitch: 0.16, hPitch: -0.12, cRoll: -0.08 * s, py: -0.04 });
const HAT = (s: Side): Part => P(hand(1, [0.155, 0.255, 0.1], [-0.5, -0.7, 0.3], [1, 0.1, -0.1], [-0.7, 0.4, 0.3]), hand(-1, [0.06, -0.335, 0.19], [-0.1, 0, -1], [1, -0.1, -0.4], [-0.8, -0.3, 0.2]), { px: 0.05 * s, roll: 0.16 * s, cRoll: -0.16 * s, hRoll: -0.06 * s, hPitch: 0.14, py: -0.03 });
move("dyn-fire", [R(0, "step", 0.12), L(1, "step", -0.12), R(1.5, "knee", 0.1, 0.13, 0.1), R(2, "step", 0.13), L(3, "step", -0.12, 0.03), R(4, "step", 0.12, 0.03), L(5, "step", -0.18, 0, -0.3), R(6, "lean", 0.18, 0, 0.3), L(6.5, "lean", -0.18, 0, -0.3), R(7, "step", 0.33, 0, 0.45), L(7.5, "step", -0.33, 0, -0.45)], { bounce: 0.05, hip: 1, sink: 0.02 }, [[1, ELBOWS, 0.42], [1.5, P(hand(-1, [0.22, 0.49, 0.06], [-0.2, 0, 1], [1, 0, -0.2], [0.3, 0.9, 0]), hand(1, [0.49, 0.04, 0.1], [0, 0, 1], [1, -0.4, -0.3], [1, 0.1, 0])), 0.38], [2, GOALS, 0.36], [2.5, P(GOALS, { hRoll: 0.08 })], [3, SCARE, 0.42], [4, BENT(1), 0.5], [4.5, BENT(-1), 0.4], [5, BENT(1), 0.4], [6, HAT(-1), 0.46], [6.5, HAT(1), 0.36], [7, HAT(-1), 0.36], [7.5, HAT(1), 0.36], [8, VEE, 0.42]]);
/** hands behind your head, a palm up; knees open with arms up; pull it down; limbo back; stroll; and a big lunge, hands over your head */
const BEHIND: Part = P(both(0.15, 0.245, -0.05), palms(-0.85, 0.2, 0.3), fingers(-0.5, 0.7, -0.3), elbows(1, 0.3, 0), { hPitch: -0.04 });
const PULL = (k: number): Part => P({ hR: [0.045, 0.40 - 0.36 * k, 0.15 + 0.09 * k], hL: [-0.045, 0.39 - 0.36 * k, 0.16 + 0.1 * k] }, palms(-0.9, 0, -0.1), fingers(-0.1, 0.95, 0.1), elbows(1, -0.3, 0.1), { hPitch: -0.14 + 0.14 * k });
const LIMBO: Part = P(both(0.30, -0.33, -0.08), palms(-0.3, 0, 1), fingers(0.3, -0.9, 0), elbows(0.8, -0.2, -1), { pitch: -0.14, cPitch: -0.24, hPitch: -0.16, py: -0.07 });
const OVERHEAD = (s: Side, k = 0): Part => P({ hR: [0.05 - 0.09 * s, 0.42, 0.10 + 0.02 * k], hL: [-0.05 - 0.09 * s, 0.43 - 0.03 * k, 0.12] }, palms(-0.5, -0.3, 0.5), fingers(-0.5, 0.8, 0), elbows(1, 0.1, -0.05), { cRoll: 0.18 * s, hRoll: 0.06 * s, py: -0.06, hPitch: -0.04 });
move("dyn-funk", [R(0, "step", 0.13), L(1, "step", -0.15, 0, -0.3), R(2, "step", 0.22, 0, 0.5), L(3, "step", -0.13), R(4, "step", 0.17, 0, 0.35), L(5, "step", -0.12, 0.02), R(6, "step", 0.11, 0.03), L(7, "step", -0.34, 0, -0.5)], { bounce: 0.05, hip: 1.1, sink: 0.02 }, [[1, P(LOW, { cYaw: 0.14 })], [2, BEHIND, 0.5], [2.5, P(hand(1, [0.19, -0.02, 0.36], [0, 0.9, 0.3], [0.8, -0.9, -0.2], [0.1, 0.3, 0.9]), LOOSE(-1)), 0.42, hand(-1, [0.42, 0.0, 0.16], [-0.6, 0, 0.6], [1, -0.4, -0.4])], [3, LOW, 0.38], [3.5, P(GOALS, { py: -0.08 }), 0.4], [4, PULL(0), 0.4], [4.5, PULL(1), 0.4], [5, P(BELLY, { py: -0.03 }), 0.4], [5.5, LIMBO, 0.44], [6.2, P(LOW, { cPitch: 0.08 }), 0.6], [7, P(LOW, { cYaw: 0.16 }), 0.5], [7.5, WIDE, 0.38], [8, OVERHEAD(-1), 0.42]], {
  // (the limbo starts in the knees and goes up)
  extra: (p, o) => {
    const w = during(wrap(p), 4.2, 5, 0.3);
    o.pz = (o.pz ?? 0) + 0.05 * w;
  },
});
/** still in the lunge: an arm round your head, and draw the bow; stand; twist with your hands up; arms wide and the big kick */
const ARROW: Part = P(hand(1, [0.47, 0.09, 0.2], [-0.2, -0.8, 0.3], [0.9, -0.3, -0.3], [0.95, 0.15, 0.2]), hand(-1, [0.03, 0.055, 0.23], [-0.2, -0.3, -0.9], [1, 0, 0], [-0.9, 0.1, 0.2]), { cRoll: 0.12, cYaw: 0.16, hYaw: 0.34, hPitch: -0.06, py: -0.05 });
const PALMS_UP = (s: Side): Part => P(both(0.255, 0.06, 0.16), palms(-0.1, 0, 1), fingers(0.1, 1, 0), elbows(0.9, -0.9, -0.2), { cYaw: 0.26 * s, hYaw: -0.1 * s, hRoll: -0.08 * s, cRoll: -0.06 * s });
const BOOM: Part = P(WIDE, { cPitch: -0.12, hPitch: 0.06, hR: [0.49, 0.12, 0.04], hL: [-0.49, 0.12, 0.04] });
move("dyn-light", [R(0, "touch", 0.28, 0.02, 0.35), R(2, "step", 0.11), L(3, "step", -0.14, 0, -0.3), R(4, "step", 0.14, 0, 0.3), L(5, "step", -0.11), R(5.5, "kick", 0.2, 0.60, 0.15, 0.82), R(6.5, "step", 0.12), L(7, "step", -0.1)], { bounce: 0.045, hip: 0.9, sink: 0.01 }, [[1, OVERHEAD(-1, 1), 0.4], [2, ARROW, 0.5], [2.5, P(ARROW, { hPitch: -0.12 })], [3, LOW, 0.5], [3.5, P(hand(1, [0.24, 0.28, 0.12], [-0.1, 0, 1], [1, -0.4, -0.1], [0.1, 1, 0]), LOOSE(-1)), 0.4], [4, PALMS_UP(1), 0.42], [4.5, PALMS_UP(-1), 0.4], [5, PALMS_UP(1), 0.4], [5.5, PALMS_UP(-1), 0.4], [6, WIDE, 0.4], [6.5, BOOM, 0.3], [7, P(AT_MOUTH, { cPitch: 0.06 }), 0.44], [7.5, ELBOWS, 0.38], [8, P(LOW, { hPitch: -0.05 }), 0.42]]);

// ---------- verse two

/** call them over, hands at your mouth; wave them in; then sway, and strut */
const CALL = (s: Side): Part => P(both(0.085, 0.045, 0.235), palms(-0.9, 0, -0.3), fingers(0, 0.85, 0.5), elbows(0.9, -0.9, 0), { hPitch: -0.14, hYaw: 0.24 * s, cRoll: 0.05 * s });
const BECKON = (k: number): Part => P(hand(1, [0.25, 0.0 + 0.05 * k, 0.40 - 0.13 * k], [0, 0.6 - 0.6 * k, 0.1 - 1 * k], [0.8, -0.9, -0.2], [0, 0.4 + 0.6 * k, 0.9 - 0.9 * k]), HIPHAND(-1), { hYaw: 0.1 });
const SWING = (s: Side): Part => P({ hR: [0.28, -0.38, 0.07 - 0.13 * s], hL: [-0.28, -0.38, 0.07 + 0.13 * s] }, palms(-0.9, 0, 0.3), elbows(0.7, -0.3, -1), { cYaw: 0.16 * s, hRoll: -0.08 * s, cRoll: -0.07 * s, sR: [0.03, 0], sL: [0.03, 0] });
move("dyn-crowd", rock(0.2, 0.3), { bounce: 0.045, hip: 1.9, sink: 0.02 }, [[1, WIDE_LOW, 0.46], [2, CALL(-1), 0.46], [3, CALL(1), 0.5], [4, BECKON(0), 0.42], [4.5, BECKON(1), 0.36], [5, BECKON(0), 0.36], [5.5, BECKON(1), 0.36], [6, SWING(-1), 0.5], [7, SWING(1), 0.5], [8, SWING(-1), 0.5]]);
/** point straight out to the side; lean on the wall that isn't there; then walk up slowly, wrists crossed, and open your hands at your face */
const WALL: Part = P({ hR: [0.36, 0.10, 0.25], hL: [0.17, 0.02, 0.31] }, { pR: [0.9, 0, 0.1], pL: [0.9, 0, 0.1], qR: [0, 1, 0], qL: [0, 1, 0] }, elbows(0.5, -1, -0.1), { cYaw: 0.5, hYaw: 0.2, cRoll: -0.08 });
const WRISTS = (s: Side): Part => P({ hR: [-0.035, -0.33, 0.235], hL: [0.035, -0.31, 0.275] }, palms(0, -0.3, -0.9), { qR: [-0.5, -0.85, 0.1], qL: [0.5, -0.85, 0.1] }, elbows(0.9, -0.5, -0.3), { hRoll: -0.1 * s, cRoll: -0.06 * s, hPitch: -0.05 });
const FACE_OPEN: Part = P(both(0.155, 0.05, 0.215), palms(-0.1, 0.1, 1), fingers(0.2, 0.95, 0), elbows(0.8, -1, -0.1), { hPitch: -0.08 });
move("dyn-wall", [R(0, "step", 0.16, 0, 0.3), L(1, "touch", 0.03, 0.04), L(2, "step", -0.13), R(3, "step", 0.15, 0, 0.5), L(4, "step", -0.06, 0.04), R(5, "step", 0.06, 0.04), L(6, "step", -0.06, 0.04), R(7, "touch", 0.06, 0.03)], { bounce: 0.04, hip: 1.4, sink: 0.01 }, [[1, SWING(1), 0.5], [2, P(hand(1, [0.53, 0.06, 0.1], [0, -0.9, 0.3], [1, -0.3, -0.3], [1, 0.05, 0.05]), HIPHAND(-1), { hYaw: 0.45, cRoll: -0.05 }), 0.42], [3, P(hand(1, [0.14, -0.05, 0.25], [-0.2, 0, -0.9], [1, -0.4, -0.1], [-0.8, 0.5, 0]), HIPHAND(-1), { hYaw: 0.1 }), 0.46], [4, WALL, 0.46], [5, WRISTS(1), 0.6], [6, WRISTS(-1)], [7, WRISTS(1)], [8, FACE_OPEN, 0.56]]);
/** hips, slow and low, hands on your thighs; a hand up to the sky, and round */
const ON_THIGHS = (s: Side): Part => P(both(0.20, -0.41, 0.15), palms(-0.7, 0, -0.5), fingers(-0.2, -0.95, 0.2), elbows(1, -0.1, -0.5), { px: 0.04 * s, roll: 0.13 * s, cRoll: -0.18 * s, hRoll: -0.1 * s, hPitch: -0.06 });
move("dyn-dawn", rock(0.18, 0.3), { bounce: 0.035, hip: 2.1, sink: 0.03 }, [[1, P(FACE_OPEN, { hR: [0.25, 0.06, 0.19], hL: [-0.25, 0.06, 0.19] }), 0.5], [2, ON_THIGHS(-1), 0.6], [3, ON_THIGHS(1), 0.5], [4, ON_THIGHS(-1), 0.5], [5, P(SKY(1), { px: 0.03, roll: 0.1, cRoll: -0.02 }), 0.56], [6, SKY(1), 0.5], [7, P(WIDE, { cRoll: -0.1, hRoll: -0.08 }), 0.6], [8, ON_THIGHS(-1), 0.56]]);
/** a gentleman's bow, all the way down, and wait; leap out of it with a kick; two fingers at your eyes: on the ball */
const WELCOME: Part = P(both(0.46, -0.09, 0.18), palms(0, 0.9, 0.4), fingers(0.9, 0, 0.3), elbows(0.9, -0.8, -0.3), { hPitch: -0.06 });
const BOW = (k: number): Part => P(hand(1, [-0.03, -0.25, 0.225], [0, 0, -1], [0.9, -0.4, 0], [-0.95, 0.1, 0]), hand(-1, [0.38, -0.25 + 0.05 * k, -0.06], [0, 0.3, 0.8], [0.9, 0, -0.7], [0.9, -0.3, -0.1]), { pitch: 0.24 * k, cPitch: 0.36 * k, hPitch: 0.3 * k, py: -0.03 * k });
const EYES: Part = P(hand(1, [0.085, 0.165, 0.195], [-0.1, 0.1, -1], [0.9, -0.7, 0.2], [-0.35, 0.3, -0.9]), HIPHAND(-1), { hPitch: 0.05 });
move("dyn-ball", [R(0, "step", 0.15), L(1, "step", 0.10, -0.12, -0.25), R(4.5, "step", 0.28, 0, 0.4), L(5, "kick", -0.30, 0.12, -0.3, 0.2), L(5.6, "step", -0.13), R(6, "step", 0.13), L(7, "step", -0.13)], { bounce: 0.035, hip: 0.8, sink: 0.01 }, [[1, WELCOME, 0.5], [2, BOW(0.6), 0.56], [2.6, BOW(1), 0.5], [3, BOW(1)], [4, BOW(1.03)], [4.6, P(BOW(0.5)), 0.4], [5, WIDE_LOW, 0.4], [6, P(WIDE, { cPitch: -0.06 }), 0.46], [7, SWING(1), 0.5], [8, EYES, 0.46]]);

// ---------- the na-na-na

/** down, and across the floor: cross, out, behind, out; an arm flung up to that side, held; hands in */
const DROP: Part = P(both(0.13, -0.27, 0.22), palms(-0.4, 0, -0.5), elbows(1, -0.3, -0.3), { py: -0.11, cPitch: 0.22, hPitch: -0.06 });
const TILTED = (s: Side, low: number): Part => P({ hR: [0.49, -0.08 - 0.1 * s, 0.12], hL: [-0.49, -0.08 + 0.1 * s, 0.12] }, palms(0, -0.5, 0.8), fingers(1, 0, 0.1), elbows(1, -0.4, -0.3), { py: -0.1 * low, cPitch: 0.24 * low, cRoll: -0.13 * s, hYaw: 0.16 * s, hPitch: -0.1 * low });
const FLUNG = (s: Side, k = 0): Part => P(hand(s, [0.41, 0.41 + 0.02 * k, 0.07], [0, -0.1, 1], [1, 0, -0.2], [0.75, 0.7, 0]), hand(flip(s), [0.22, -0.40, 0.06], [-0.8, 0, 0.3], [0.9, -0.2, -0.7]), { cRoll: 0.14 * s, hYaw: 0.28 * s, hPitch: -0.14, px: 0.02 * s * k });
const HELD_IN: Part = P({ hR: [0.05, -0.12, 0.22], hL: [-0.04, -0.15, 0.25] }, palms(-0.3, -0.2, -0.9), fingers(-0.6, 0.6, 0), elbows(1, -0.5, -0.1));
const NANA = (s: Side): Hit[] => [[1, DROP, 0.5], [1.5, TILTED(flip(s), 1), 0.4], [2, TILTED(s, 1), 0.4], [3, TILTED(flip(s), 0.6), 0.5], [4, TILTED(s, 0.3), 0.5], [5, P(WIDE, { cRoll: -0.06 * s }), 0.46], [6, FLUNG(s), 0.44], [6.5, FLUNG(s, 1), 0.4], [7, FLUNG(s), 0.4], [8, HELD_IN, 0.46]];
const NANA_STYLE = { bounce: 0.035, hip: 0.8, sink: 0.01 };
move("dyn-nana", [R(0, "step", 0.10, -0.02), L(0.5, "step", 0.17, 0.13, 0.05), R(1, "step", 0.32, 0, 0.3), L(2, "step", 0.15, -0.13, -0.05), R(3, "step", 0.34, 0, 0.3), L(3.5, "step", 0.14, 0.02), R(4, "step", 0.46, 0, 0.35), L(5, "step", 0.34, 0.14, 0.15), R(6.5, "lean", 0.46, 0, 0.35), L(7, "step", -0.04, 0.02)], NANA_STYLE, NANA(1));
move("dyn-nana-l", [R(0, "step", 0.12), L(0.5, "step", -0.14, 0, -0.3), R(1, "step", -0.03, 0.13, -0.05), L(2, "step", -0.30, 0, -0.3), R(3, "step", -0.14, -0.13, 0.05), L(4, "step", -0.46, 0, -0.35), R(5, "step", -0.34, 0.14, -0.15), L(6.5, "lean", -0.46, 0, -0.35)], NANA_STYLE, NANA(-1));
/** a salute, a trumpet of your hands, twisting down; stir it; stand, and open your arms: life is dynamite */
const SALUTE: Part = P(hand(1, [0.125, 0.225, 0.13], [-0.2, -0.8, 0.5], [1, 0, 0], [-0.8, 0.4, 0.2]), hand(-1, [0.06, -0.335, 0.19], [-0.1, 0, -1], [1, -0.1, -0.4], [-0.8, -0.3, 0.2]), { hYaw: 0.14, hRoll: -0.05 });
const TRUMPET = (s: Side): Part => P({ hR: [0.045, 0.035, 0.235], hL: [-0.03, 0.03, 0.30] }, palms(-0.9, 0, -0.1), fingers(-0.2, 0.5, 0.8), elbows(1, -0.5, -0.1), { cYaw: 0.14 * s, hRoll: -0.1 * s, py: -0.05 });
const STIR = (s: Side): Part => P({ hR: [0.13 + 0.05 * s, -0.24, 0.34], hL: [-0.13 + 0.05 * s, -0.24, 0.34] }, palms(0, -1, 0.1), fingers(0, 0, 1), elbows(1, -0.3, -0.4), { py: -0.06, cPitch: 0.14, hPitch: -0.08, cYaw: 0.1 * s });
move("dyn-life", [R(0, "step", 0.15, 0, 0.2), L(1, "step", -0.13), R(2, "step", 0.16, 0, 0.4), L(3, "lean", -0.15, 0, -0.4), R(4, "lean", 0.16, 0, 0.4), L(5, "lean", -0.15, 0, -0.3), R(6, "step", 0.09), L(7, "step", -0.15, 0, -0.2)], { bounce: 0.05, hip: 1.5, sink: 0.01 }, [[1, SWING(1), 0.5], [1.5, SALUTE, 0.42], [2, P(SALUTE, { hYaw: -0.1 })], [2.5, P(SALUTE, { hYaw: 0.2 })], [3, TRUMPET(1), 0.42], [3.5, TRUMPET(-1), 0.36], [4, TRUMPET(1), 0.36], [4.5, TRUMPET(-1), 0.36], [5, STIR(1), 0.42], [5.5, STIR(-1), 0.36], [6, STIR(1), 0.36], [7, P(HELD_IN, { hPitch: -0.06 }), 0.5], [8, P(WIDE, { hPitch: -0.12, cPitch: -0.06 }), 0.46]]);
/** a fist straight up and keep it there, hips and a knee going; then a hand on your head and the big kick */
const FIST_UP = (s: Side): Part => P(hand(1, [0.15, 0.56, 0.05], [-0.4, 0, 1], [1, 0, -0.2]), HIPHAND(-1), { px: 0.045 * s, roll: 0.13 * s, cRoll: -0.14 * s + 0.05, hRoll: -0.06 * s, hPitch: -0.12 });
move("dyn-arm", [R(0, "step", 0.12), L(1, "step", -0.26, 0, -0.45), R(2, "lean", 0.14, 0, 0.3), L(3, "lean", -0.24, 0, -0.45), R(4, "lean", 0.14, 0, 0.3), L(5, "step", -0.11), R(5.5, "kick", 0.2, 0.60, 0.15, 0.78), R(6.5, "step", 0.12), L(7, "step", -0.1)], { bounce: 0.05, hip: 1.7, sink: 0.01 }, [[1, P(HELD_IN, { py: -0.03 }), 0.46], [1.5, FIST_UP(1), 0.34], [2, FIST_UP(-1), 0.4], [3, FIST_UP(1), 0.5], [4, FIST_UP(-1), 0.5], [5, FIST_UP(1), 0.5], [5.6, LOW, 0.4], [6.5, P(HAIR(-1), hand(1, [0.42, -0.1, -0.02], [0, 0, 1], [1, -0.2, -0.6], [0.95, -0.1, 0]), { cPitch: -0.1, hPitch: 0.1 }), 0.44], [7.5, ELBOWS, 0.46], [8, P(LOW, { hPitch: -0.04 }), 0.42]]);
/** the quiet part: arms round your friends' shoulders, and sway together */
const FRIENDS = (s: Side): Part => P(both(0.52, 0.01, 0.0), palms(0, -0.9, 0.3), fingers(0.9, -0.2, 0.1), elbows(1, -0.2, -0.3), { px: 0.05 * s, roll: 0.05 * s, cRoll: -0.1 * s, hRoll: -0.14 * s });
move("dyn-friends", [R(0, "step", 0.15), L(2, "lean", -0.15), R(4, "lean", 0.15), L(6, "lean", -0.15)], { bounce: 0.02, hip: 0.9, sink: 0 }, [[1, FRIENDS(1), 0.9], [2, P(FRIENDS(1), { py: -0.015 })], [3, FRIENDS(-1), 0.9], [4, P(FRIENDS(-1), { py: -0.015 })], [5, FRIENDS(1), 0.9], [6, P(FRIENDS(1), { py: -0.015 })], [7, FRIENDS(-1), 0.9], [8, P(FRIENDS(-1), { py: -0.015 })]]);
export const DYNAMITE_ANIMS = D;
