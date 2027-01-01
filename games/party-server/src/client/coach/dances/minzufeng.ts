// 最炫民族风, whole, as the squares dance it: 王广成's square dance to it, from his own demonstration, looked at half a
// beat at a time (2026-12-31; until then nine moves written down in 2013, and long stretches of one of them). Arms
// waving over your head, a run to one side with your arms thrown open, a willow in the wind, the reach and the swallow of
// the chorus, cloud hands, the yangge's cross step, a squat and up. He starts to his own right, so these do too, and
// every position is hit on its half beat as he hits it. Sides are the screen's.
import { swap } from "../basics";
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part, type Pose } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
/** turned to one side from beat a to beat b, and round again */
const turned = (p: number, yaw: number, a: number, b: number, soft = 0.6) => yaw * [-8, 0, 8].reduce((sum, k) => sum + during(wrap(p) + k, a, b, soft), 0);
const other = (list: readonly Hit[]): Hit[] => list.map(([c, to, takes, via]) => (via ? [c, swap(to), takes, swap(via)] : [c, swap(to), takes]) as Hit);

const SPRING = { bounce: 0.05, hip: 0.8, sink: 0.012 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const LOWFISTS: Part = P(both(0.155, -0.17, 0.25), palms(-0.9, 0, 0), elbows(0.7, -0.5, -0.9));
/** hands by the shoulders, on their way up or down */
const SHOULDERS: Part = P(both(0.25, 0.07, 0.19), palms(-0.2, 0, 1), fingers(0.1, 0.95, 0.2), elbows(0.8, -0.9, -0.2));
const FISTSUP: Part = P(both(0.17, 0.27, 0.16), palms(-0.6, 0, 0.7), elbows(0.9, -0.5, 0.2));

// ---------- before anybody sings

/** both arms over your head and out to one side: that side's long, the other curled over your head; high, or at your shoulders */
const WAVED = (s: Side): Part => P(hand(s, [0.43, 0.36, 0.06], [-0.1, -0.3, 1], [0.9, -0.3, -0.2], [0.85, 0.55, 0]), hand(flip(s), [-0.03, 0.42, 0.07], [0, -0.9, 0.2], [1, 0.3, 0], [-1, 0.1, 0]), { cRoll: -0.09 * s, hRoll: 0.05 * s, hYaw: 0.08 * s, hPitch: -0.06 });
const OVER: Part = P(both(0.2, 0.54, 0.05), palms(-0.3, 0, 1), fingers(0.1, 1, 0), elbows(1, 0, -0.3), { hPitch: -0.06 });
const LEVEL = (s: Side): Part => P(hand(s, [0.54, 0.1, 0.06], [0, -0.9, 0.3], [1, -0.1, -0.3], [1, 0.08, 0]), hand(flip(s), [-0.07, 0.085, 0.25], [0, -0.7, -0.6], [1, 0.1, 0], [-1, 0.05, 0]), { cYaw: 0.08 * s, hYaw: 0.1 * s, hPitch: -0.04 });
const ROUND: Part = P(both(0.3, 0.33, 0.09), palms(-0.2, 0, 1), fingers(0.2, 1, 0), elbows(1, -0.4, -0.2));
const TREAD: Fall[] = [0, 2, 4, 6].flatMap((b) => [R(b, "step", 0.1), L(b + 0.5, "flick", -0.09, -0.07, -0.1, 0.1), L(b + 1, "step", -0.1), R(b + 1.5, "flick", 0.09, -0.07, 0.1, 0.1)]);
move("zx-wave", TREAD, SPRING, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, WAVED(c % 2 ? 1 : -1), 0.4], [c + 0.5, OVER, 0.4]]));
move("zx-wave-low", TREAD, SPRING, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, LEVEL(c % 2 ? 1 : -1), 0.4], [c + 0.5, ROUND, 0.4]]));

// ---------- the verse

/** running: a fist up by your face with every step, the other elbow back */
const PUMP = (s: Side): Part => P(hand(s, [0.16, 0.12, 0.26], [-0.9, 0, 0.2], [0.5, -0.8, 0.3]), hand(flip(s), [0.24, -0.25, -0.06], [-0.9, 0, 0.2], [0.8, -0.2, -1]), { cYaw: -0.16 * s });
const CROSSED: Part = P({ hR: [-0.1, -0.2, 0.27], hL: [0.1, -0.23, 0.22] }, palms(0, -0.4, -0.9), { qR: [-0.8, -0.5, 0.2], qL: [0.8, -0.5, 0.2] }, elbows(1, -0.2, 0), { cPitch: 0.17, hPitch: 0.02, py: -0.045 });
const GATHER: Part = P({ hR: [-0.07, 0.0, 0.28], hL: [0.07, -0.04, 0.24] }, palms(0, -0.5, -0.8), { qR: [-0.95, 0.1, 0.1], qL: [0.95, 0.1, 0.1] }, elbows(1, 0, 0));
/** the lunge: one leg long, both arms open low, leaning away from it */
const OPENED = (s: Side): Part => P(both(0.44, -0.2, 0.14), palms(0, -0.35, 0.9), fingers(0.9, -0.35, 0.15), elbows(1, -0.3, -0.3), { cPitch: -0.1, hPitch: -0.08, cRoll: -0.06 * s, px: 0.05 * s, py: -0.055 });
const RUNNING = (s: Side): Hit[] => [[1, LOWFISTS, 0.4], [1.5, PUMP(flip(s)), 0.4], [2, LOWFISTS, 0.36], [2.5, PUMP(s), 0.4], [3, LOWFISTS, 0.36], [3.5, PUMP(flip(s)), 0.4], [4, P(both(0.17, 0.12, 0.25), palms(-0.9, 0, 0.2), elbows(0.7, -0.9, 0), { cYaw: 0.1 * s }), 0.38], [4.5, GATHER, 0.38], [5, CROSSED, 0.38], [6, OPENED(s), 0.5], [7, CROSSED, 0.5], [8, OPENED(s), 0.5]];
const DASH = { bounce: 0.05, hip: 0.5, sink: 0.02, turn: 0.3 };
move("zx-run", [R(0, "touch", 0.05, 0.02, 0.6), R(0.5, "knee", 0.17, 0.12, 0.8, 0.26), R(1, "step", 0.3, 0, 0.8), L(1.5, "flick", 0.03, -0.17, 0.5, 0.24), L(2, "step", 0.16, 0, 0.7), R(2.5, "knee", 0.33, 0.12, 0.7, 0.26), R(3, "step", 0.4, 0, 0.5), L(3.5, "flick", 0.17, -0.15, 0.1, 0.24), L(4, "touch", 0.27, 0.03, -0.1), L(5, "heel", -0.18, 0.07, -0.5), L(6, "touch", 0.27, 0.03, -0.1), L(7, "step", -0.14, 0.03, -0.45)], DASH, RUNNING(1), { face: (p) => turned(p, 0.85, 0.15, 4.0) });
move("zx-run-l", [R(0, "step", 0.02, 0.02, -0.5), L(0.5, "knee", -0.2, 0.12, -0.8, 0.26), L(1, "step", -0.28, 0, -0.8), R(1.5, "flick", -0.02, -0.17, -0.5, 0.24), R(2, "step", -0.14, 0, -0.7), L(2.5, "knee", -0.31, 0.12, -0.7, 0.26), L(3, "step", -0.4, 0, -0.5), R(3.5, "flick", -0.17, -0.15, -0.1, 0.24), R(4, "touch", -0.27, 0.03, 0.1), R(5, "heel", 0.18, 0.07, 0.5), R(6, "touch", -0.27, 0.03, 0.1), R(7, "heel", 0.18, 0.07, 0.5)], DASH, RUNNING(-1), { face: (p) => turned(p, -0.85, 0.15, 4.0) });

/** a willow: a foot tucked behind and both arms blown low to that side; up, over and over; low; pressed down wide; the other foot behind */
const BLOWN = (s: Side, k = 0): Part => P(hand(s, [0.43, -0.17, 0.14], [0, -0.4, 0.8], [0.9, -0.4, -0.3], [0.85, -0.5, 0.1]), hand(flip(s), [-0.1, -0.13, 0.26], [0, -0.3, -0.9], [1, -0.1, 0], [-0.95, -0.15, 0.1]), { cYaw: (0.16 + 0.12 * k) * s, hYaw: 0.1 * s, cRoll: (0.05 + 0.04 * k) * s, hRoll: -0.05 * s });
const PRESSED: Part = P(both(0.32, -0.4, 0.05), palms(0.1, -1, 0.1), fingers(0.6, 0, 0.8), elbows(0.8, 0, -0.6), { hPitch: -0.1, cPitch: -0.06 });
const ACROSS: Part = P(both(0.16, 0.03, 0.3), palms(0, -0.4, 0.8), fingers(0, 0.9, 0.4), elbows(0.9, -0.5, 0));
move("zx-willow", [R(0, "touch", -0.27, -0.17, 0.5), R(1, "step", 0.26, 0, 0.45), L(2, "lean", -0.2, 0, -0.4), R(3, "lean", 0.26, 0, 0.45), L(4, "step", 0.07, 0, -0.1), R(5, "step", 0.33, 0, 0.5), L(6, "touch", 0.43, -0.17, -0.5), L(7, "step", -0.2, 0, -0.4)], { bounce: 0.045, hip: 0.8, sink: 0.015 }, [[1, BLOWN(-1, 1), 0.42], [1.5, OVER, 0.42], [2, WAVED(1), 0.4], [2.5, OVER, 0.38], [3, WAVED(-1), 0.4], [3.5, OVER, 0.38], [4, LEVEL(1), 0.4], [4.5, ACROSS, 0.38], [5, BLOWN(-1), 0.4], [5.5, SHOULDERS, 0.38], [6, PRESSED, 0.4], [6.5, SHOULDERS, 0.38], [7, BLOWN(1, 1), 0.4], [7.5, SHOULDERS, 0.38], [8, PRESSED, 0.4]]);

// ---------- the chorus

/** both arms up; pulled down to your waist; shot out to the side you face; forearms one on the other, the upper one opening twice; and wide open, one arm high */
const REACHED: Part = P(both(0.12, 0.56, 0.07), palms(-0.9, 0, 0.3), elbows(0.9, 0, 0.3), { hPitch: -0.12, cPitch: -0.05 });
const PULLED: Part = P(both(0.2, -0.18, 0.11), palms(-0.5, 0.8, 0), elbows(0.6, -0.3, -1), { cPitch: 0.05, py: -0.02 });
const SHOT: Part = P(both(0.1, 0.075, 0.53), palms(0, -1, 0.1), fingers(0, 0.05, 1), elbows(0.9, -0.3, 0), { pz: -0.05 });
const LID = (k: number): Part => P({ hL: [0.1, -0.03, 0.29], hR: k ? [0.19, 0.22, 0.28] : [-0.07, 0.055, 0.3] }, { pL: [0, -1, 0], pR: k ? [-0.2, 0, 1] : [0, -1, 0] }, { qL: [1, 0, 0.1], qR: k ? [0, 1, 0.1] : [-1, 0, 0.1] }, { eL: [-1, -0.1, 0], eR: k ? [0.4, -1, 0.3] : [1, 0, 0.1] }, { cPitch: k ? -0.02 : 0.03 });
const SPREAD = (s: Side, k = 0): Part => P(hand(s, [0.54, 0.07, 0.05], [0, -0.3, 0.9], [1, -0.2, -0.3], [1, 0.1, 0]), hand(flip(s), [0.4, 0.41, 0.02], [-0.1, 0, 1], [1, -0.2, -0.2], [0.7, 0.75, 0]), { cRoll: (-0.08 - 0.08 * k) * s, hPitch: -0.13, hYaw: 0.1 * s, cPitch: -0.05, px: 0.03 * k * s });
const REACH: Hit[] = [[1, P(both(0.21, -0.27, 0.08), palms(-0.9, 0, 0.1), elbows(0.8, -0.2, -0.9)), 0.4], [1.5, FISTSUP, 0.38], [2, REACHED, 0.4], [3, PULLED, 0.46, FISTSUP], [4, SHOT, 0.44], [5, LID(0), 0.44], [5.5, LID(1), 0.36], [6, LID(0), 0.36], [6.5, LID(1), 0.36], [7, LID(0), 0.36], [7.5, ROUND, 0.4], [8, SPREAD(1), 0.4]];
const STRIDE = { bounce: 0.04, hip: 0.5, sink: 0.025, turn: 0.2 };
move("zx-reach", [R(0, "touch", 0.0, -0.06, 0.6), R(0.5, "knee", 0.2, 0.1, 0.9, 0.24), R(1, "step", 0.34, 0.12, 1.0), L(2, "lean", -0.16, -0.04, 0.4), R(3, "lean", 0.34, 0.12, 1.0), L(4, "lean", -0.16, -0.04, 0.4), R(5, "lean", 0.34, 0.12, 1.0), L(7, "lean", -0.16, -0.04, 0.0)], STRIDE, REACH, { face: (p) => turned(p, 0.8, -0.1, 7.2) });
move("zx-reach-l", [R(0, "step", 0.06, -0.04, -0.4), L(0.5, "knee", -0.2, 0.1, -0.9, 0.24), L(1, "step", -0.34, 0.12, -1.0), R(2, "lean", 0.16, -0.04, -0.4), L(3, "lean", -0.34, 0.12, -1.0), R(4, "lean", 0.16, -0.04, -0.4), L(5, "lean", -0.34, 0.12, -1.0), R(6, "lean", 0.16, -0.04, -0.2), L(7, "lean", -0.34, 0.12, -0.8)], STRIDE, other(REACH), { face: (p) => turned(p, -0.8, -0.1, 7.2) });

/** a swallow: wings out; down over a long step with both hands low; up; round to the front with an arm up and a hand on your hip; lean; and again */
const SWOOP: Part = P(both(0.13, -0.24, 0.36), palms(0, -0.5, -0.6), fingers(0.05, -0.7, 0.7), elbows(0.9, -0.1, -0.4), { pitch: 0.28, cPitch: 0.34, hPitch: -0.16, py: -0.08 });
const RISE: Part = P(both(0.15, 0.47, 0.23), palms(0, -0.3, 1), fingers(0.05, 0.9, 0.4), elbows(0.9, -0.3, 0.1), { cPitch: -0.12, pitch: -0.05, hPitch: -0.14 });
const FORWARD: Part = P(both(0.14, 0.04, 0.5), palms(0, -0.9, 0.3), fingers(0, 0.2, 1), elbows(0.9, -0.3, -0.1));
const BEHIND: Part = P(both(0.32, -0.34, -0.06), palms(0, 0, -1), fingers(0.4, -0.9, -0.2), elbows(0.8, 0, -0.8));
const PERCHED = (s: Side, k = 0): Part => P(hand(flip(s), [0.12 + 0.2 * k, 0.565 - 0.09 * k, 0.04], [-0.3, 0.2, 0.9], [1, 0, -0.2], [0.02 + 0.6 * k, 1, 0]), HIPHAND(s), { cRoll: (-0.03 - 0.12 * k) * s, hPitch: -0.08, hYaw: 0.06 * s, px: 0.03 * k * s });
const SWALLOW: Hit[] = [[1, SPREAD(1, 1), 0.46], [1.5, BEHIND, 0.38], [2, SWOOP, 0.38], [2.5, FORWARD, 0.36], [3, RISE, 0.38], [4, PERCHED(1), 0.5], [5, PERCHED(1, 1), 0.5], [5.5, BEHIND, 0.38], [6, SWOOP, 0.38], [6.5, FORWARD, 0.36], [7, RISE, 0.38], [8, PERCHED(1), 0.5]];
const FLY = { bounce: 0.045, hip: 0.5, sink: 0.02, turn: 0.2 };
const swooping = (p: number, s: Side) => turned(p, 1.0 * s, 0.95, 3.0, 0.5) + turned(p, 1.0 * s, 4.95, 7.0, 0.5);
move("zx-swallow", [R(0, "step", 0.2, 0, 0.5), L(0.5, "step", 0.04, -0.03, 0.3), R(1, "step", 0.42, 0.07, 1.0), L(2, "step", 0.12, -0.08, 0.8), R(3, "step", 0.18, 0, 0.35), L(3.06, "step", -0.16, 0, -0.35), R(4, "lean", 0.18, 0, 0.5), L(4.5, "step", 0.03, -0.03, 0.3), R(5, "step", 0.42, 0.07, 1.0), L(6, "step", 0.12, -0.08, 0.8), R(7, "step", 0.18, 0, 0.35), L(7.06, "step", -0.16, 0, -0.35)], FLY, SWALLOW, { face: (p) => swooping(p, 1) });
move("zx-swallow-l", [R(0, "step", -0.02, -0.02, -0.3), L(1, "step", -0.42, 0.07, -1.0), R(2, "step", -0.12, -0.08, -0.8), L(3, "step", -0.18, 0, -0.35), R(3.06, "step", 0.16, 0, 0.35), L(4, "lean", -0.18, 0, -0.5), R(4.5, "step", -0.03, -0.03, -0.3), L(5, "step", -0.42, 0.07, -1.0), R(6, "step", -0.12, -0.08, -0.8), R(7, "step", 0.16, 0, 0.35), L(7.06, "step", -0.2, 0, -0.35)], FLY, other(SWALLOW), { face: (p) => swooping(p, -1) });

/** a knee up and a clap in front of your face; then a run on the spot; the other knee */
const CLAP: Part = P(clapAt(0, 0.09, 0.32), { hPitch: -0.04 });
const APART: Part = P(both(0.24, 0.16, 0.24), palms(-0.9, 0, 0.3), fingers(0, 1, 0.1), elbows(0.8, -0.9, 0));
move("zx-jog", [R(0, "knee", 0.09, 0.17, 0.15, 0.36), R(1, "step", 0.11), L(1.5, "flick", -0.09, -0.12, -0.1, 0.17), L(2, "step", -0.11), R(2.5, "flick", 0.09, -0.12, 0.1, 0.17), R(3, "step", 0.11), L(4, "knee", -0.09, 0.17, -0.15, 0.36), L(5, "step", -0.11), R(5.5, "flick", 0.09, -0.12, 0.1, 0.17), R(6, "step", 0.11), L(6.5, "flick", -0.09, -0.12, -0.1, 0.17), L(7, "step", -0.11)], { bounce: 0.055, hip: 0.6, sink: 0.01 }, [[1, CLAP, 0.36], [1.5, PUMP(-1), 0.4], [2, LOWFISTS, 0.36], [2.5, PUMP(1), 0.4], [3, LOWFISTS, 0.36], [3.5, PUMP(-1), 0.4], [4, LOWFISTS, 0.36], [4.5, APART, 0.4], [5, CLAP, 0.36], [5.5, PUMP(1), 0.4], [6, LOWFISTS, 0.36], [6.5, PUMP(-1), 0.4], [7, LOWFISTS, 0.36], [7.5, PUMP(1), 0.4], [8, LOWFISTS, 0.36], [8.5, APART, 0.4]]);

// ---------- between the verses

const shimmy = (o: Pose, p: number, k: number) => {
  const s = Math.sin(2 * TAU * p) * k;
  o.sR = [0.018 * s, 0.036 * s];
  o.sL = [-0.018 * s, -0.036 * s];
  o.cYaw += 0.05 * s;
};
/** the drums stop: a knee and a clap, land with a leg out and your palms pressed down, and shake your shoulders; the other side */
const PENGUIN = (s: Side): Part => P(hand(s, [0.41, -0.27, 0.13], [0, -1, 0.1], [0.9, -0.2, -0.5], [1, 0.15, 0.3]), hand(flip(s), [0.3, -0.33, 0.01], [0, -1, 0.1], [0.9, 0, -0.6], [0.8, 0.15, 0.5]), { cRoll: -0.05 * s, hPitch: -0.1, hYaw: 0.06 * s, px: -0.05 * s, cPitch: -0.06 });
move("zx-shake", [R(0, "knee", 0.08, 0.16, 0.2, 0.34), R(1, "step", 0.3, 0.04, 0.7), L(4, "knee", -0.06, 0.16, -0.2, 0.34), L(5, "step", -0.28, 0.04, -0.7)], { bounce: 0.03, hip: 0.5, sink: 0.02 }, [[1, P(clapAt(0, -0.04, 0.3)), 0.4], [2, PENGUIN(1), 0.46], [3, PENGUIN(1)], [4, PENGUIN(1)], [5, P(clapAt(0, -0.04, 0.3)), 0.46], [6, PENGUIN(-1), 0.46], [7, PENGUIN(-1)], [8, PENGUIN(-1)]], { extra: (p, o) => shimmy(o, p, during(wrap(p), 1.3, 3.6, 0.3) + during(wrap(p), 5.3, 7.6, 0.3)) });

/** a foot tucked behind and your fists thrown down to that side; jump wide and fling them up over the same shoulder; the other way round */
const DUMPED = (s: Side): Part => P(hand(s, [0.34, -0.33, 0.13], [-0.4, 0, 0.9], [0.9, -0.1, -0.5]), hand(flip(s), [0.03, -0.3, 0.24], [-0.5, 0, -0.8], [0.9, -0.1, -0.3]), { cYaw: 0.16 * s, hYaw: 0.08 * s, cRoll: 0.06 * s, cPitch: 0.04 });
const FLUNG = (s: Side): Part => P(hand(s, [0.36, 0.43, 0.12], [-0.3, 0, 0.9], [0.8, -0.5, 0]), hand(flip(s), [0.02, 0.47, 0.17], [-0.3, 0, 0.9], [0.7, 0.3, 0.5]), { cYaw: 0.2 * s, hYaw: 0.16 * s, cRoll: 0.07 * s, hPitch: -0.14 });
move("zx-fling", [0, 4].flatMap((b) => [R(b, "touch", -0.26, -0.16, 0.4), R(b + 1, "step", 0.25, 0, 0.5), L(b + 2, "touch", 0.34, -0.16, -0.4), L(b + 3, "step", -0.2, 0, -0.5)]), { bounce: 0.05, hip: 0.6, sink: 0.015 }, [1, 5].flatMap((c): Hit[] => [[c, DUMPED(-1), 0.4], [c + 0.5, FISTSUP, 0.36], [c + 1, FLUNG(-1), 0.38], [c + 1.5, SHOULDERS, 0.36], [c + 2, DUMPED(1), 0.4], [c + 2.5, FISTSUP, 0.36], [c + 3, FLUNG(1), 0.38], [c + 3.5, SHOULDERS, 0.36]]));

/** cloud hands: a palm pushed up beside your head, the other hand under that elbow; the other forearm goes over your brow, and its palm is pushed up */
const PALM = (s: Side): Part => P(hand(s, [0.29, 0.25, 0.2], [0.5, 0, 0.8], [0.6, -0.9, 0], [0, 1, -0.1]), hand(flip(s), [-0.15, 0.0, 0.28], [0, -0.9, -0.2], [1, -0.2, 0], [-1, 0.15, 0.1]), { cYaw: 0.12 * s, hYaw: 0.16 * s, hRoll: 0.05 * s });
const BROW = (s: Side): Part => P(hand(s, [-0.05, 0.35, 0.16], [0, -0.7, 0.5], [1, 0.45, 0], [-1, 0.05, 0]), hand(flip(s), [0.28, -0.07, 0.27], [0, 1, 0.1], [0.8, -0.8, 0], [0.75, 0.1, 0.6]), { cYaw: -0.08 * s, hYaw: -0.12 * s, hRoll: -0.06 * s, hPitch: 0.02 });
move("zx-cloud", rock(0.12, 0.2), { bounce: 0.03, hip: 1.1, sink: 0.02 }, [1, 5].flatMap((c): Hit[] => [[c, PALM(-1), 0.66], [c + 1, BROW(1), 0.66], [c + 2, PALM(1), 0.66], [c + 3, BROW(-1), 0.66]]));

/** the yangge's cross step: a foot across in front, the other across it, back, back; both arms swinging to the side you lean to */
const SWUNG = (s: Side): Part => P(hand(s, [0.53, 0.06, 0.1], [0, -0.7, 0.6], [1, -0.2, -0.3], [1, 0.05, 0.1]), hand(flip(s), [-0.12, 0.0, 0.265], [0, -0.5, -0.8], [1, -0.05, 0], [-1, 0.05, 0]), { cYaw: 0.18 * s, hRoll: 0.09 * s, hYaw: -0.04 * s, hPitch: -0.05 });
const DANGLE: Part = P(both(0.33, -0.33, 0.12), palms(-0.4, -0.2, 0.8), fingers(0.4, -0.9, 0.1), elbows(0.8, -0.1, -0.5));
move("zx-yangge", [0, 4].flatMap((b) => [R(b, "step", -0.11, 0.13, 0.2), L(b + 0.5, "kick", -0.25, 0.24, 0, 0.09), L(b + 1, "step", 0.11, 0.32, -0.1), R(b + 2, "step", 0.17, -0.06, 0.25), L(b + 3, "step", -0.17, -0.06, -0.25)]), { bounce: 0.05, hip: 1.0, sink: 0.01 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, SWUNG(c % 2 ? 1 : -1), 0.4], [c + 0.5, DANGLE, 0.38]]));

/** a knee and a clap; hands on your hips; and your elbows open into wings */
const WING: Part = P(both(0.44, -0.16, 0.0), palms(0, -0.3, -0.9), fingers(0.1, -1, 0.1), elbows(1, 0.7, -0.2), { hPitch: -0.05 });
const WIDE: Part = P(both(0.54, 0.09, 0.05), palms(0, -0.9, 0.3), fingers(1, 0.1, 0), elbows(1, 0, -0.3), { hPitch: -0.12, cPitch: -0.06 });
move("zx-wings", [0, 4].flatMap((b) => [R(b, "knee", 0.09, 0.17, 0.15, 0.34), R(b + 1, "step", 0.1), L(b + 2, "lean", -0.1)]), { bounce: 0.035, hip: 0.6, sink: 0.01 }, [1, 5].flatMap((c): Hit[] => [[c, CLAP, 0.4], [c + 1, P(HIPHAND(1), HIPHAND(-1)), 0.46], [c + 2, WING, 0.6], [c + 3, WIDE, 0.7]]));

// ---------- the rap

/** a knee and a heel out, leaning away from it: hands up, and flicked down; up; and in to your waist; the other side */
const HEELS: Fall[] = [R(0, "touch", 0.1, 0.03), R(0.5, "knee", 0.16, 0.14, 0.3, 0.26), R(1, "heel", 0.4, 0.14, 0.7), R(2, "knee", 0.18, 0.14, 0.3, 0.24), R(3, "step", 0.09), L(4.5, "knee", -0.16, 0.14, -0.3, 0.26), L(5, "heel", -0.4, 0.14, -0.7), L(6, "knee", -0.18, 0.14, -0.3, 0.24), L(7, "step", -0.09)];
const LEANT = (s: Side): Part => ({ cRoll: 0.15 * s, cPitch: -0.08, px: -0.04 * s, hRoll: -0.05 * s });
const FLICKED = (s: Side): Part => P(both(0.29, -0.36, 0.05), palms(-0.3, 0, -0.9), fingers(0.2, -0.9, -0.1), elbows(0.9, 0, -0.5), LEANT(s));
const WAIST: Part = P({ hR: [0.07, -0.27, 0.215], hL: [-0.07, -0.27, 0.215] }, palms(0, -1, 0), { qR: [-0.95, 0, 0.3], qL: [0.95, 0, 0.3] }, elbows(1, 0.1, -0.2), { cPitch: 0.03 });
const LIFTED: Part = P(both(0.26, 0.05, 0.25), palms(-0.3, 0.3, 0.9), fingers(0.3, 0.9, 0.3), elbows(0.7, -1, 0));
move("zx-heel", HEELS, { bounce: 0.045, hip: 0.5, sink: 0.01 }, [[1, CROSSED, 0.4], [1.5, LIFTED, 0.38], [2, FLICKED(1), 0.38], [3, P(LIFTED, LEANT(1)), 0.46], [3.5, GATHER, 0.38], [4, WAIST, 0.38], [5, CROSSED, 0.46], [5.5, LIFTED, 0.38], [6, FLICKED(-1), 0.38], [7, P(LIFTED, LEANT(-1)), 0.46], [7.5, GATHER, 0.38], [8, WAIST, 0.38]]);
/** the same feet: hands across your face, open beside it like a mirror; and your chin on the backs of your hands */
const VEIL: Part = P({ hR: [-0.07, 0.14, 0.26], hL: [0.07, 0.11, 0.22] }, palms(0, 0, -1), { qR: [-0.9, 0.3, 0], qL: [0.9, 0.3, 0] }, elbows(1, 0.1, 0));
const MIRROR = (s: Side, k = 1): Part => P(both(0.24 + 0.04 * k, 0.28, 0.1), palms(0, 0, 1), fingers(0.2, 1, 0), elbows(0.9, -0.8, 0), LEANT(s), { cRoll: 0.17 * s * k, hPitch: -0.06 });
const CHIN: Part = P({ hR: [0.045, 0.045, 0.215], hL: [-0.045, 0.045, 0.215] }, palms(0, -1, 0.1), { qR: [-1, 0.05, 0], qL: [1, 0.05, 0] }, elbows(1, 0.12, 0.1), { hPitch: -0.06 });
move("zx-mirror", HEELS, { bounce: 0.045, hip: 0.5, sink: 0.01 }, [[1, VEIL, 0.4], [1.5, MIRROR(1, 0.4), 0.38], [2, MIRROR(1), 0.38], [3, MIRROR(1, 0.5), 0.46], [4, CHIN, 0.5], [5, VEIL, 0.4], [5.5, MIRROR(-1, 0.4), 0.38], [6, MIRROR(-1), 0.38], [7, MIRROR(-1, 0.5), 0.46], [8, CHIN, 0.5]]);

// ---------- and up

/** a clap; down into a horse stance; fists rolling over your knees; arms crossed on the way up; and up to the sky */
const ROLLED = (s: Side): Part => P({ hR: [0.17, s > 0 ? -0.2 : -0.33, s > 0 ? 0.35 : 0.24], hL: [-0.17, s < 0 ? -0.2 : -0.33, s < 0 ? 0.35 : 0.24] }, palms(-0.9, 0, 0), elbows(1, -0.1, -0.4), { py: -0.2, pitch: 0.26, cPitch: 0.3, hPitch: -0.3, cYaw: -0.2 * s });
const SKY: Part = P(both(0.35, 0.45, 0.05), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0.1, -0.2), { hPitch: -0.16, cPitch: -0.07, py: -0.02 });
move("zx-finish", [R(0, "knee", 0.1, 0.15, 0.2, 0.3), R(1, "step", 0.33, 0, 0.7), L(1.06, "step", -0.33, 0, -0.7), R(2, "lean", 0.33, 0, 0.7), L(3, "lean", -0.33, 0, -0.7), R(4, "lean", 0.33, 0, 0.7), L(5, "lean", -0.33, 0, -0.7)], { bounce: 0.03, hip: 0.4, sink: 0.02 }, [[1, P(clapAt(0, -0.04, 0.3)), 0.42], [2, P(both(0.24, -0.34, 0.24), palms(0, -1, 0), fingers(-0.4, -0.1, 0.9), elbows(1, 0.1, -0.2), { py: -0.17, pitch: 0.12, cPitch: 0.12, hPitch: -0.14 }), 0.46], [3, ROLLED(1), 0.5], [4, ROLLED(-1), 0.5], [5, P(GATHER, { py: -0.15, cPitch: 0.1 }), 0.5], [6, SKY, 0.46], [7, SKY], [8, P(SKY, { hRoll: 0.05 })]]);

export const MINZUFENG_ANIMS = D;
