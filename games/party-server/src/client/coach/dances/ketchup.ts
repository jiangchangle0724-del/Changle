// What happens between the choruses of The Ketchup Song: in its video (looked at half a beat at a time, 2026-12-31) the
// three of them run a beach bar, so the verses do too: a tray of drinks, the shaker, arms up over the counter, a deck
// chair and a look over the sunglasses, a beach ball. The chorus everybody knows is in partymoves.ts. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;

const SWAY = { bounce: 0.03, hip: 1.9, sink: 0.02 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.2, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.2, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);

/** a tray on one palm, the other hand on your hip, strutting between the tables; a drink off it, and here you are */
const TRAY = (k: number): Part => hand(1, [0.3 + 0.01 * k, 0.07 + 0.035 * k, 0.17], [0, 1, 0.05], [0.7, -1, 0], [0.5, 0.05, 0.6]);
const SERVED = (k: number): Part => P(hand(1, [0.2, -0.08, 0.34], [0, 1, 0.05], [0.8, -0.9, 0], [0, 0.1, 1]), hand(-1, [0.05 + 0.07 * k, 0.04 + 0.02 * k, 0.33 + 0.18 * k], [-0.9, 0, 0.1], [0.8, -0.8, 0], [0, 0.35, 0.95]), { cYaw: 0.14 * k, hRoll: -0.1 * k, hPitch: -0.03 });
move("kt-tray", STEP_TAP, { bounce: 0.03, hip: 1.7, sink: 0.012 }, [[1, P(TRAY(0), HIPHAND(-1), { hYaw: 0.16, cRoll: -0.05 }), 0.5], [2, P(TRAY(1), HIPHAND(-1), { hYaw: 0.16, cRoll: -0.05 })], [3, P(TRAY(0), HIPHAND(-1), { hYaw: -0.2, cRoll: 0.07 }), 0.5], [4, P(TRAY(1), HIPHAND(-1), { hYaw: -0.2, cRoll: 0.07 })], [5, SERVED(0), 0.5], [6, P(SERVED(0), { hPitch: 0.05 })], [7, SERVED(1), 0.5], [8, P(SERVED(1), { hRoll: -0.16 })]]);

/** the shaker, by one shoulder and then the other; poured from as high as you can reach; cheers; and a sip */
const SHAKER = (s: Side, k: number): Part => P({ hR: [0.2 * s + 0.01, 0.0 + 0.075 * k, 0.23], hL: [0.2 * s - 0.01, -0.145 + 0.075 * k, 0.25] }, { pR: [0, -1, 0.1], pL: [0, 1, 0.1] }, { qR: [-0.5, 0, 0.85], qL: [0.5, 0, 0.85] }, elbows(1, -0.2, 0), { cRoll: 0.05 * s, hYaw: -0.14 * s, hRoll: -0.06 * s });
const POUR = (k: number): Part => P(hand(1, [0.15, 0.36 + 0.06 * k, 0.24], [-0.8, -0.4, 0.2], [1, 0, 0], [-0.7, 0.2, 0.6]), hand(-1, [0.0, -0.24, 0.3], [-0.9, 0, 0.2], [0.9, -0.5, 0], [0, 0.2, 1]), { hPitch: 0.08, hRoll: -0.06 });
const GLASS: Part = P(hand(1, [0.22, 0.15, 0.42], [-1, 0, 0.1], [0.8, -0.9, 0], [0, 0.9, 0.5]), HIPHAND(-1), { cYaw: -0.1, hPitch: -0.06, hRoll: 0.06 });
const SIP: Part = P(hand(1, [0.075, 0.075, 0.235], [-1, 0.1, 0], [0.9, -0.6, 0], [-0.35, 0.8, -0.3]), HIPHAND(-1), { hPitch: -0.16, cPitch: -0.05 });
move("kt-shaker", rock(0.17, 0.3), { bounce: 0.035, hip: 1.5, sink: 0.015 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => { const s: Side = c < 3 ? 1 : -1; return [[c, SHAKER(s, 1), c % 2 ? 0.42 : 0.24], [c + 0.25, SHAKER(s, 0), 0.24], [c + 0.5, SHAKER(s, 1), 0.24], [c + 0.75, SHAKER(s, 0), 0.24]]; }), [5, POUR(0), 0.46], [6, POUR(1), 0.8], [7, GLASS, 0.46], [8, SIP, 0.5]]);

/** arms up, wrists crossed, and nothing but hips; one hand down through your hair to your hip; the other */
const CROSSUP = (s: Side): Part => P({ hR: [-0.02 + 0.04 * s, 0.5, 0.06], hL: [0.03 + 0.04 * s, 0.53, 0.02] }, palms(0, 0, 1), { qR: [-0.4, 0.9, 0], qL: [0.4, 0.9, 0] }, elbows(1, 0, -0.1), { cRoll: 0.07 * s, hRoll: -0.06 * s, hPitch: -0.06 });
const UPONE = (s: Side): Part => hand(s, [0.06, 0.54, 0.05], [-0.2, 0, 1], [1, 0, -0.1], [-0.2, 1, 0]);
const INHAIR = (s: Side): Part => hand(s, [0.2, 0.16, 0.04], [-0.9, -0.2, 0.2], [1, 0.1, 0.1], [-0.3, 0.7, -0.5]);
/** round the outside of the head, not through it */
const ASIDE = (s: Side): Part => hand(s, [0.36, 0.36, 0.06], [-0.4, 0, 0.9], [1, -0.3, -0.1], [0.1, 1, 0]);
const DOWNASIDE = (s: Side): Part => hand(s, [0.33, -0.08, 0.1], [-0.7, 0, 0.3], [1, -0.3, -0.3], [-0.1, 0.2, 0.9]);
move("kt-snake", rock(0.19, 0.35), SWAY, [[1, CROSSUP(1), 0.75, P(ASIDE(1), ASIDE(-1))], [2, CROSSUP(-1), 0.6], [3, CROSSUP(1), 0.6], [4, CROSSUP(-1), 0.6], [5, P(INHAIR(1), UPONE(-1), { hRoll: 0.1, cRoll: -0.05 }), 0.75, P(ASIDE(1), UPONE(-1))], [6, P(HIPHAND(1), UPONE(-1), { hRoll: 0.06, cRoll: 0.06 }), 0.8, P(DOWNASIDE(1), UPONE(-1))], [7, P(HIPHAND(1), INHAIR(-1), { hRoll: -0.1, cRoll: 0.05 }), 0.75, P(HIPHAND(1), ASIDE(-1))], [8, P(HIPHAND(1), HIPHAND(-1), { hRoll: -0.06, cRoll: -0.06 }), 0.8, P(HIPHAND(1), DOWNASIDE(-1))]]);

/** the deck chair: hands behind your head, leaning back; the sunglasses pulled down for a look; and up again: nothing to see */
const LOLL = (s: Side): Part => P(both(0.145, 0.24, -0.07), palms(-0.9, 0.1, 0.2), fingers(-0.7, 0.3, -0.62), elbows(1, 0.25, 0.1), { pitch: -0.08, cPitch: -0.12, hPitch: 0.06, hRoll: 0.07 * s, cRoll: 0.04 * s });
const PEEP = (s: Side): Part => P(hand(1, [0.165, 0.11, 0.17], [-0.8, 0, -0.4], [0.8, -0.9, 0], [-0.2, 1, 0]), HIPHAND(-1), { cPitch: 0.1, hPitch: 0.14, hYaw: 0.16 * s });
move("kt-sun", [R(0, "step", 0.14, 0, 0.3), L(1, "lean", -0.14, 0, -0.2), R(2, "touch", 0.18, 0.16, 0.5), R(4, "step", 0.16, 0.02, 0.3), L(5, "lean", -0.14, 0, -0.25), R(6, "lean", 0.16, 0.02, 0.3), L(7, "lean", -0.14, 0, -0.25)], { bounce: 0.02, hip: 1.3, sink: 0.02 }, [[1, LOLL(1), 0.75, P(ASIDE(1), ASIDE(-1))], [2, LOLL(-1), 0.6], [3, LOLL(1), 0.6], [4, LOLL(-1), 0.6], [5, PEEP(1), 0.7, P(ASIDE(1), ASIDE(-1))], [6, PEEP(-1), 0.6], [7, P(hand(1, [0.17, 0.165, 0.15], [-0.8, 0, -0.4], [0.9, -0.7, 0], [-0.2, 1, 0]), HIPHAND(-1), { hPitch: -0.1, cPitch: -0.04 }), 0.46], [8, P(HIPHAND(1), HIPHAND(-1), { hPitch: -0.12, hRoll: 0.08, cPitch: -0.05 }), 0.5]]);

/** a beach ball: down, and up it goes; watch it; caught; down, and hit it over; and a clap for that */
const SCOOP: Part = P(both(0.17, -0.22, 0.34), palms(-0.3, 0.9, 0), fingers(-0.1, 0, 1), elbows(1, -0.3, -0.2), { py: -0.08, pitch: 0.12, cPitch: 0.14, hPitch: -0.12 });
const TOSSED: Part = P(both(0.21, 0.5, 0.17), palms(-0.2, 0.3, 0.9), fingers(0, 1, 0.1), elbows(1, -0.1, 0), { hPitch: -0.26, cPitch: -0.08 });
const WATCH: Part = P(both(0.3, 0.16, 0.24), palms(-0.3, 0.6, 0.5), fingers(0.2, 0.9, 0.4), elbows(0.9, -0.8, 0), { hPitch: -0.28, cPitch: -0.06 });
const CAUGHT: Part = P(both(0.16, -0.03, 0.31), palms(-1, 0, 0.1), fingers(0, 0.4, 0.9), elbows(1, -0.4, 0), { hPitch: 0.02 });
const SPIKE: Part = P(hand(1, [0.12, 0.44, 0.27], [0, 0, 1], [1, 0, -0.1], [-0.1, 0.9, 0.4]), hand(-1, [0.2, 0.02, 0.28], [0, 0, 1], [0.9, -0.8, 0], [0, 0.9, 0.4]), { cYaw: -0.2, hPitch: -0.14, cPitch: 0.04 });
move("kt-ball", [R(0, "step", 0.2, 0, 0.35), L(1, "lean", -0.18, 0, -0.3), R(2, "lean", 0.2, 0, 0.35), L(3, "lean", -0.18, 0, -0.3), R(4, "lean", 0.2, 0, 0.35), L(5, "lean", -0.18, 0, -0.3), R(6, "step", 0.11), L(7, "step", -0.11)], { bounce: 0.045, hip: 0.9, sink: 0.015 }, [[1, SCOOP, 0.5], [2, TOSSED, 0.44], [3, WATCH, 0.6], [4, CAUGHT, 0.44], [5, SCOOP, 0.5], [6, SPIKE, 0.42], [7, P(both(0.34, 0.3, 0.1), palms(0, 0, 1), fingers(0.4, 0.9, 0), elbows(1, -0.3, -0.2), { hPitch: -0.14 }), 0.5], [8, clapAt(0, 0.0, 0.31), 0.46]], {
  extra: (p, o) => {
    // (up on your toes as it goes)
    o.py += 0.03 * during(wrap(p), 0.8, 1.6, 0.3) * Math.abs(Math.cos((TAU * p) / 8));
  },
});

export const KETCHUP_ANIMS = D;
