// 好运来, whole, as the squares dance it: 王广成's square dance to it, from his own demonstration to the very recording the
// song's video has (112 beats a minute; the one lies 1.5 s later than the other, heard by where the drums are), looked at a
// quarter of a beat at a time (2027-01-01; until then eleven New Year moves, a gesture a line, and no dance). One arm flung
// up with every step, low swings along, the yangge's cross step, a ball rolled from hip to hip, a lunge into the sky and a
// turn; the verse's second half is its first to the other side. He starts to his own right, so these do too. Sides are
// the screen's.
import { swap } from "../basics";
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, from, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const other = (list: readonly Hit[]): Hit[] => list.map(([c, to, takes, via]) => (via ? [c, swap(to), takes, swap(via)] : [c, swap(to), takes]) as Hit);
/** turned to one side from beat a to beat b, and round again */
const turned = (p: number, yaw: number, a: number, b: number, soft = 0.5) => yaw * [-8, 0, 8].reduce((sum, k) => sum + during(wrap(p) + k, a, b, soft), 0);

const SPRING = { bounce: 0.06, hip: 1.0, sink: 0.012 };
const CROSSED: Part = P({ hR: [-0.08, 0.02, 0.27], hL: [0.08, -0.01, 0.23] }, palms(0, 0.2, -1), { qR: [-0.7, 0.7, 0.1], qL: [0.7, 0.7, 0.1] }, elbows(0.9, -0.6, 0.1));
const ROOF: Part = P(both(0.1, 0.5, 0.1), palms(0, 0.5, 0.9), fingers(-0.75, 0.6, 0.1), elbows(1, 0, 0), { hPitch: -0.12, cPitch: -0.03 });
const VEE: Part = P(both(0.36, 0.46, 0.04), palms(-0.1, 0.1, 1), fingers(0.6, 0.85, 0), elbows(1, -0.2, -0.3), { hPitch: -0.12, cPitch: -0.07 });
const LEVEL: Part = P(both(0.54, 0.07, 0.06), palms(0, -0.4, 0.9), fingers(1, 0.1, 0), elbows(1, -0.2, -0.3), { hPitch: -0.05 });
const LOW: Part = P(both(0.3, -0.34, 0.1), palms(-0.2, -0.3, 0.9), fingers(0.5, -0.85, 0.2), elbows(0.9, -0.1, -0.5));
/** both hands on their way through, in front of your hips */
const THROUGH: Part = P(both(0.1, -0.31, 0.21), palms(-0.2, 0.1, -1), fingers(-0.3, -0.85, 0.4), elbows(0.9, -0.1, -0.4), { py: -0.015 });

// ---------- the chorus

/** the arm over the foot you step on flung up to the sky, the other one out to its side; and on its way there, the elbow first */
const FLUNG = (s: Side, k = 0): Part => P(hand(s, [0.2, 0.52 - 0.05 * k, 0.11], [-0.35, 0.15, 0.9], [1, -0.1, 0], [-0.05 - 0.3 * k, 1, 0.1 * k]), hand(flip(s), [0.5, -0.03 - 0.04 * k, 0.1], [0, -0.6, 0.75], [0.95, -0.3, -0.25], [0.95, 0.3, 0.1]), { cRoll: 0.07 * s, hRoll: -0.06 * s, hYaw: 0.12 * s, hPitch: -0.09 + 0.05 * k, cYaw: 0.07 * s, py: -0.02 * k });
const ELBOWED = (s: Side): Part => P(hand(s, [0.19, 0.06, 0.25], [0, -0.7, -0.7], [1, 0.35, 0.1], [-0.5, -0.8, 0.1]), hand(flip(s), [0.24, -0.2, 0.2], [0, -0.3, -0.9], [0.9, -0.2, -0.3], [-0.2, -0.9, 0.3]), { py: -0.02 });
const SIDES: Side[] = [1, -1, 1, 1, -1, 1, -1, -1];
const SKIP: Fall[] = SIDES.flatMap((s, i) => {
  const again = i % 4 === 3;
  return s > 0 ? [R(i, again ? "lean" : "step", 0.1, 0, 0.2), L(i + (again ? 0.34 : 0.3), "flick", -0.09, -0.14, -0.2, 0.3)] : [L(i, again ? "lean" : "step", -0.1, 0, -0.2), R(i + (again ? 0.34 : 0.3), "flick", 0.09, -0.14, 0.2, 0.3)];
});
move("hy-fling", SKIP, SPRING, SIDES.flatMap((s, i): Hit[] => (i % 4 === 3 ? [[i + 0.5, FLUNG(s, 1), 0.34], [i + 1, FLUNG(s), 0.34]] : [[i + 1, FLUNG(s), 0.44, ELBOWED(s)]])));

/** both arms swung to one side, one long and the other across you; and, every fourth time, up there and leaning after them */
const SWUNG = (s: Side, k = 0): Part => P(hand(s, [0.5 - 0.02 * k, -0.06 + 0.22 * k, 0.12], [0, -0.75, 0.6], [0.95, -0.25, -0.25], [0.97, 0.12 + 0.2 * k, 0.1]), hand(flip(s), [-0.07 - 0.04 * k, -0.13 + 0.19 * k, 0.28], [0, -0.35, -0.9], [1, -0.1, 0], [-0.97, 0.1, 0.1]), { cYaw: 0.2 * s, hYaw: 0.05 * s, cRoll: (0.04 - 0.14 * k) * s, hRoll: -0.05 * s, hPitch: -0.03 - 0.06 * k, cPitch: -0.05 * k });
const SWAY: Side[] = [-1, 1, -1, -1, 1, -1, 1, 1];
const SWAYED: Hit[] = SWAY.flatMap((s, i): Hit[] => (i % 4 === 3 ? [[i + 1, SWUNG(s, 1), 0.5], [i + 1.4, SWUNG(s, 1)]] : [[i + 1, SWUNG(s), 0.46, THROUGH]]));
move("hy-low", [R(0, "step", 0.32, 0, 0.35), L(1, "step", 0.12, 0, -0.05), R(2, "step", 0.46, 0, 0.35), L(3, "touch", 0.27, 0.03, -0.1), L(4, "step", 0.02, 0, -0.35), R(5, "step", 0.22, 0, 0.05), L(6, "step", -0.14, 0, -0.35), R(7, "touch", 0.05, 0.03, 0.1)], { bounce: 0.05, hip: 1.0, sink: 0.02 }, SWAYED);
/** the yangge's cross step: one foot over, the other foot over, back, back, an arm out low with each; and both arms open */
const TWIST = (s: Side): Part => P(hand(s, [0.43, -0.2, 0.12], [0, -0.6, 0.8], [0.95, -0.2, -0.3], [0.9, -0.3, 0.1]), hand(flip(s), [-0.05, -0.19, 0.26], [0, -0.3, -0.9], [1, -0.1, -0.1], [-0.95, -0.1, 0.2]), { cYaw: 0.24 * s, hYaw: -0.1 * s, cRoll: 0.06 * s, hRoll: -0.09 * s });
const CROSS: Fall[] = [0, 4].flatMap((b) => [R(b, "step", -0.05, 0.13, -0.15), L(b + 1, "step", 0.08, 0.26, 0.15), R(b + 2, "step", 0.13, -0.04, 0.25), L(b + 3, "step", -0.12, -0.03, -0.25)]);
move("hy-ten", [...CROSS, R(7.34, "flick", 0.1, -0.12, 0.2, 0.22)], { bounce: 0.055, hip: 1.4, sink: 0.015, turn: 0.2 }, [...[1, 2, 3, 4, 5, 6, 7].map((c): Hit => [c, TWIST(c % 2 ? -1 : 1), 0.5, THROUGH]), [8, P(both(0.45, -0.06, 0.12), palms(0, -0.3, 0.95), fingers(0.95, -0.1, 0.1), elbows(0.95, -0.3, -0.3), { hPitch: -0.08, cPitch: -0.05 }), 0.5]]);

// ---------- between two verses

/** arms crossed, up over your head, and open as slowly as four beats go; then low, and gathered */
move("hy-open", [R(0, "lean", 0.1, 0, 0.1), L(2, "lean", -0.1, 0, -0.1), R(4, "lean", 0.1, 0, 0.1), L(6, "lean", -0.1, 0, -0.1)], { bounce: 0.03, hip: 0.7, sink: 0.01 }, [[1, CROSSED, 0.46], [2, ROOF, 0.6], [3, P(both(0.24, 0.53, 0.07), palms(-0.1, 0.2, 1), fingers(0.2, 1, 0), elbows(1, 0, -0.1), { hPitch: -0.13 }), 0.8], [4, VEE, 0.9], [5, LEVEL, 0.9], [6, LOW, 0.9], [7, THROUGH, 0.7], [8, P(both(0.12, -0.1, 0.26), palms(0, 0.3, -1), fingers(-0.8, 0.4, 0.2), elbows(0.9, -0.5, 0)), 0.5]]);
/** sitting wide, one arm curled high over your head and shaken, the other long: three times; and over to the other side */
const RIDE = (s: Side, k: number): Part => P(hand(s, [0.13 + 0.03 * k, 0.5 - 0.06 * k, 0.09], [-0.2, 0.75, 0.6], [1, 0.1, -0.1], [-0.75, 0.55, 0.2]), hand(flip(s), [0.5, -0.04 - 0.05 * k, 0.1], [0, -0.7, 0.7], [0.95, -0.3, -0.3], [0.97, 0.2, 0.1]), { cRoll: 0.11 * s, hRoll: -0.08 * s, hYaw: 0.1 * s, hPitch: -0.07, cPitch: -0.04, py: -0.1 - 0.03 * k });
const RIDES = (c: number, s: Side): Hit[] => [[c, RIDE(s, 0), 0.5], ...[0.5, 1, 1.5, 2, 2.5].map((d, i): Hit => [c + d, RIDE(s, i % 2 ? 0 : 1), 0.3]), [c + 3, P(THROUGH, { cYaw: 0.1 * flip(s) }), 0.5]];
move("hy-horse", [R(0, "step", 0.36, 0, 0.5), L(1, "lean", -0.16, 0, -0.45), R(2, "lean", 0.36, 0, 0.5), L(2.5, "lean", -0.16, 0, -0.3), R(3, "step", 0.1, 0, 0.1), L(4, "step", -0.36, 0, -0.5), R(5, "lean", 0.16, 0, 0.45), L(6, "lean", -0.36, 0, -0.5), R(6.5, "lean", 0.16, 0, 0.3), L(7, "step", -0.1, 0, -0.1)], { bounce: 0.04, hip: 0.5, sink: 0.03 }, [...RIDES(1, 1), ...RIDES(5, -1)]);
/** both arms up; fists in; one arm up; in; the other; in; both; and crossed */
const PACKED: Part = P(both(0.24, 0.02, 0.2), palms(-0.8, 0, 0.3), elbows(0.9, -0.6, -0.2), { py: -0.03, cPitch: 0.06 });
const ONEUP = (s: Side): Part => P(PACKED, hand(s, [0.16, 0.53, 0.07], [-0.3, 0.1, 0.9], [1, -0.1, -0.1], [-0.2, 1, 0]), { cRoll: -0.1 * s, hYaw: 0.1 * s, hPitch: -0.12, cPitch: -0.04, py: 0, px: 0.04 * s });
move("hy-vee", [R(0, "step", 0.28, 0, 0.45), L(1, "step", -0.28, 0, -0.45), R(2, "lean", 0.28, 0, 0.45), L(3, "lean", -0.28, 0, -0.45), R(4, "lean", 0.28, 0, 0.45), L(5, "lean", -0.28, 0, -0.45), R(6, "step", 0.14, 0, 0.2), L(7, "step", -0.1, 0, -0.1)], { bounce: 0.055, hip: 0.6, sink: 0.02 }, [[1, VEE, 0.46], [2, PACKED, 0.44], [3, ONEUP(1), 0.44], [4, PACKED, 0.44], [5, ONEUP(-1), 0.44], [6, PACKED, 0.44], [7, VEE, 0.46], [8, CROSSED, 0.5]]);
/** arms up over your head, wide open, and a bow as deep as you can, both arms sweeping down with you; and up again */
const BOWED = (k: number): Part => P(both(0.46 - 0.3 * k, -0.12 - 0.24 * k, 0.12 + 0.1 * k), palms(0, -0.5, 0.8 - 1.6 * k), fingers(0.9 - 0.8 * k, -0.3 - 0.6 * k, 0.2), elbows(0.95, 0, -0.4), { pitch: 0.34 + 0.2 * k, cPitch: 0.2 + 0.08 * k, hPitch: 0.02, pz: -0.07, py: -0.02 - 0.02 * k });
move("hy-bow", [R(0, "lean", 0.08, 0, 0.1), L(1, "lean", -0.08, 0, -0.1), R(4, "lean", 0.08, 0, 0.1), L(5, "lean", -0.08, 0, -0.1)], { bounce: 0.02, hip: 0.4, sink: 0.01 }, [[1, CROSSED, 0.5], [2, ROOF, 0.6], [3, VEE, 0.8], [4, LEVEL, 0.7], [5, BOWED(0), 0.8], [6, BOWED(1), 0.8], [7, P(THROUGH, { pitch: 0.14, cPitch: 0.1 }), 0.8], [8, P(both(0.1, -0.16, 0.26), palms(0, 0, -1), fingers(-0.8, 0.2, 0.2), elbows(0.9, -0.5, -0.1)), 0.6]]);

// ---------- the verse, and the same to the other side

/** one foot over the other, going forward, an arm out level with each step and the other hand at your chest; then point along to the side */
const STRIDE = (s: Side): Part => P(hand(s, [0.5, 0.0, 0.12], [0, -0.6, 0.8], [0.95, -0.3, -0.3], [0.98, 0.05, 0.1]), hand(flip(s), [-0.02, -0.07, 0.27], [0, -0.3, -0.95], [1, -0.15, 0], [-0.95, 0.2, 0.1]), { cYaw: 0.3 * s, hYaw: -0.12 * s, cRoll: 0.06 * s, hRoll: -0.08 * s, hPitch: -0.03 });
const ALONG = (s: Side): Part => P(hand(s, [0.53, 0.05, 0.14], [0, -0.9, 0.3], [0.9, -0.3, -0.2], [1, 0.05, 0.1]), hand(flip(s), [0.26, -0.28, 0.06], [-0.4, 0, -0.9], [0.9, 0, -0.5], [0.2, -0.9, 0.3]), { cYaw: 0.1 * s, hYaw: 0.34 * s, cRoll: -0.06 * s, px: 0.03 * s });
/** a ball in both hands, rolled up against one side of your chest and then the other, by way of your belt */
const BALL = (s: Side): Part => P(hand(s, [0.42, 0.02, 0.22], [0.75, -0.2, 0.55], [0.9, 0.1, -0.35], [0.35, 0.8, 0.4]), hand(flip(s), [-0.2, -0.05, 0.33], [-0.75, -0.3, 0.5], [1, 0.1, 0.1], [-0.6, 0.6, 0.5]), { cYaw: 0.24 * s, hYaw: 0.14 * s, cRoll: -0.1 * s, hRoll: 0.06 * s, px: 0.03 * s });
const BELT: Part = P(both(0.07, -0.27, 0.25), palms(-0.3, 0.9, 0.1), fingers(-0.75, 0, 0.6), elbows(1, -0.1, -0.3), { py: -0.02, cPitch: 0.05 });
/** both arms thrown up the way you lunge; swept down in front of that knee; and up you come: one arm long behind you, the other hand turned out at your chin */
const THROWN = (s: Side): Part => P(hand(s, [0.34, 0.47, 0.1], [0, 0, 1], [1, -0.1, -0.2], [0.55, 0.85, 0]), hand(flip(s), [-0.06, 0.5, 0.12], [0, 0, 1], [1, 0.1, 0], [-0.5, 0.85, 0]), { cRoll: -0.15 * s, hYaw: 0.22 * s, hPitch: -0.14, cPitch: -0.05, px: 0.1 * s, py: -0.07 });
const SWEPT = (s: Side): Part => P(hand(s, [0.36, -0.2, 0.3], [0.1, -0.9, 0.3], [0.9, 0, -0.4], [0.7, -0.4, 0.6]), hand(flip(s), [-0.02, -0.24, 0.35], [0, -0.9, 0.2], [0.9, 0, -0.3], [-0.6, -0.4, 0.7]), { cRoll: -0.16 * s, cYaw: 0.14 * s, pitch: 0.13, cPitch: 0.16, hPitch: 0.04, px: 0.12 * s, py: -0.11 });
const PERCHED = (s: Side, k = 0): Part => P(hand(flip(s), [0.54, 0.05 + 0.03 * k, -0.02], [0, -0.6, 0.7], [0.9, -0.3, -0.4], [1, 0.1, -0.1]), hand(s, [0.1, -0.13 + 0.02 * k, 0.28], [0.1, 0.15, 1], [1, -0.15, 0], [-0.8, 0.55, 0.1]), { cYaw: 0.2 * s, hYaw: 0.24 * s, hPitch: -0.12 - 0.03 * k, cRoll: -0.06 * s, cPitch: -0.07, py: 0.012 * k });
const LUNGE = (c: number, s: Side): Hit[] => [[c, THROWN(s), 0.5, P(THROUGH, { cYaw: -0.12 * s })], [c + 1, SWEPT(s), 0.5], [c + 2, PERCHED(s), 0.54, THROUGH], [c + 2.5, PERCHED(s, 1), 0.3], [c + 3, PERCHED(s), 0.3]];
const FOLDED: Part = P(both(0.1, -0.06, 0.26), palms(0, 0.1, -1), fingers(-0.9, 0.2, 0.2), elbows(1, -0.3, 0));
const WALK = { bounce: 0.055, hip: 1.3, sink: 0.015, turn: 0.24 };
const DEEP = { bounce: 0.035, hip: 0.6, sink: 0.015, turn: 0.2 };

const CROSSING: Hit[] = [...[1, 2, 3, 4, 5, 6].map((c): Hit => [c, STRIDE(c % 2 ? -1 : 1), 0.5, THROUGH]), [7, ALONG(1), 0.5, THROUGH], [8, BELT, 0.5]];
move("hy-cross", [R(0, "step", -0.07, 0.15, -0.25), L(1, "step", 0.08, 0.27, 0.25), R(2, "step", 0.16, 0.1, 0.3), L(3, "step", -0.14, 0.02, -0.3), R(4, "step", -0.07, 0.15, -0.25), L(5, "step", 0.08, 0.25, 0.25), R(6, "step", 0.22, 0.04, 0.5), L(7, "step", -0.06, 0, -0.1)], WALK, CROSSING);
move("hy-cross-l", [R(0, "step", -0.07, 0.15, -0.25), L(1, "step", 0.08, 0.27, 0.25), R(2, "step", 0.16, 0.1, 0.3), L(3, "step", -0.14, 0.02, -0.3), R(4, "step", -0.07, 0.15, -0.25), L(5, "step", -0.22, 0.04, -0.5), R(6, "step", 0.06, 0.02, 0.1), L(7, "step", -0.1, 0, -0.1)], WALK, [...[1, 2, 3, 4, 5].map((c): Hit => [c, STRIDE(c % 2 ? -1 : 1), 0.5, THROUGH]), [6, ALONG(-1), 0.5, THROUGH], [7, ALONG(-1)], [8, BELT, 0.5]]);

const ROLLED: Hit[] = [...[1, 2, 3, 4, 5, 6].flatMap((c): Hit[] => [[c, BALL(c % 2 ? -1 : 1), 0.44], [c + 0.5, BELT, 0.4]]), [7, P(BELT, { py: -0.13, cPitch: 0.1, hPitch: 0.02 }), 0.4], [8, P(both(0.12, 0.0, 0.25), palms(0, -0.9, 0.2), fingers(-0.9, 0, 0.3), elbows(1, 0.3, 0), { py: 0.02, hPitch: -0.06 }), 0.5]];
const ROLL = { bounce: 0.045, hip: 0.9, sink: 0.03 };
move("hy-ball", [R(0, "step", 0.2, 0.02, 0.4), L(1, "step", 0.06, -0.15, 0.2), R(2, "step", 0.34, 0.02, 0.4), L(3, "step", 0.2, -0.15, 0.2), R(4, "step", 0.44, 0.02, 0.4), L(5, "step", 0.18, 0, -0.3), R(6, "lean", 0.44, 0.02, 0.4), L(7, "step", 0.2, 0, 0)], ROLL, ROLLED);
move("hy-ball-l", [R(0, "step", -0.05, -0.15, -0.2), L(1, "step", -0.3, 0.02, -0.4), R(2, "step", -0.16, -0.15, -0.2), L(3, "step", -0.42, 0.02, -0.4), R(4, "step", -0.18, 0, 0.3), L(5, "lean", -0.42, 0.02, -0.4), R(6, "lean", -0.18, 0, 0.3), L(7, "step", -0.36, 0, 0)], ROLL, other(ROLLED));

move("hy-lunge", [0, 4].flatMap((b) => [R(b, "step", 0.48, 0.05, 0.7), L(b + 2, "step", -0.04, -0.02, 0.2), R(b + 2.06, "touch", -0.03, 0.14, 0.35)]), DEEP, [...LUNGE(1, 1), ...LUNGE(5, 1)], { face: (p) => turned(p, 0.18, -0.1, 7.6) });
move("hy-lunge-l", [R(0, "step", 0.05, -0.02, -0.2), L(0.06, "step", -0.48, 0.05, -0.7), R(2, "step", 0.04, -0.02, -0.2), L(2.06, "touch", 0.03, 0.14, -0.35), L(4, "step", -0.48, 0.05, -0.7), R(6, "step", 0.04, -0.02, -0.2), L(6.06, "step", -0.08, 0.06, -0.3)], DEEP, [...LUNGE(1, -1), ...LUNGE(5, -1)], { face: (p) => turned(p, -0.18, -0.1, 7.6) });

/** two counts to gather; the lunge; and right round */
const WHEEL = (s: Side): Hit[] => [[1, FOLDED, 0.5], [2, P(FOLDED, { cYaw: -0.14 * s }), 0.5], [3, THROWN(s), 0.5, P(THROUGH, { cYaw: -0.12 * s })], [4, SWEPT(s), 0.5], [5, PERCHED(s), 0.5, THROUGH], [6, P(PERCHED(s), { cYaw: 0, hYaw: 0.1 * s }), 0.5], [7, LEVEL, 0.6], [8, P(both(0.3, -0.1, 0.22), palms(-0.3, 0, 0.9), fingers(0.6, 0.3, 0.6), elbows(0.9, -0.5, -0.2)), 0.5]];
move("hy-turn", [R(0, "step", 0.1, 0, 0.1), L(1, "step", -0.1, 0, -0.1), R(2, "step", 0.46, 0.05, 0.7), L(3, "lean", -0.06, 0, 0.3), R(4, "step", 0.12, -0.04, 1.5), L(5, "step", 0.1, 0.06, 3.3), R(6, "step", -0.06, 0.02, 5.2), L(7, "step", -0.1, 0, TAU - 0.15)], DEEP, WHEEL(1), { face: (p) => TAU * from(wrap(p), 3.6, 7.2) });
move("hy-turn-l", [R(0, "step", 0.1, 0, 0.1), L(1, "lean", -0.1, 0, -0.1), R(1.5, "lean", 0.1, 0, 0.1), L(2, "step", -0.46, 0.05, -0.7), R(3, "lean", 0.06, 0, -0.3), L(4, "step", -0.12, -0.04, -1.5), R(5, "step", -0.1, 0.06, -3.3), L(6, "step", 0.06, 0.02, -5.2), R(6.7, "step", 0.1, 0, 0.15 - TAU), L(7, "step", -0.1, 0, -TAU - 0.1)], DEEP, WHEEL(-1), { face: (p) => -TAU * from(wrap(p), 3.6, 7.2) });

// ---------- and the end of it

/** both arms swept up to one side, and to the other; then open, and right round with them */
const SAIL = (s: Side): Part => P(hand(s, [0.48, 0.24, 0.06], [0, 0.2, 1], [1, -0.3, -0.2], [0.9, 0.5, 0]), hand(flip(s), [-0.1, 0.07, 0.27], [0, 0.2, 1], [1, 0, 0], [-0.9, 0.4, 0.1]), { cRoll: -0.1 * s, cYaw: 0.16 * s, hYaw: 0.16 * s, hPitch: -0.13, cPitch: -0.06, px: 0.04 * s });
move("hy-finish", [R(0, "lean", 0.13, 0, 0.25), L(2, "lean", -0.13, 0, -0.25), R(4, "step", 0.1, -0.04, 1.4), L(5, "step", 0.1, 0.05, 3.2), R(6, "step", -0.06, 0.02, 5.1), L(7, "step", -0.1, 0, TAU - 0.15)], { bounce: 0.04, hip: 0.6, sink: 0.01 }, [[1, SAIL(1), 0.6, THROUGH], [2, SAIL(1)], [3, SAIL(-1), 0.7, THROUGH], [4, SAIL(-1)], [5, LEVEL, 0.6], [6, P(LEVEL, { hPitch: -0.1 }), 0.5], [7, P(LEVEL, { hPitch: -0.12 }), 0.5], [8, VEE, 0.5]], { face: (p) => TAU * from(wrap(p), 3.5, 7.2) });

export const HAOYUN_ANIMS = D;
