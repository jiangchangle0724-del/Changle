// Waka Waka as Shakira and everybody else dance it in the video (half a beat at a time, 2026-12-31): palms pressed at the
// heart with the elbows going, arms thrown open; hips in profile with the arms up; the stamp, bent low, and the
// swing from side to side; a long line with arms round shoulders. Where the video is football (a shot and an aeroplane, a
// goalkeeper's leap) or she only sings (of a soldier), it does that. Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const AFRO = { bounce: 0.05, hip: 1.9, sink: 0.03 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.20, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.20, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);

/** palms pressed together at the heart, elbows wide, one shoulder up and then the other */
const PRESSED = (s: Side, k = 0): Part => P({ hR: [0.028, -0.10, 0.23 + 0.05 * k], hL: [-0.028, -0.10, 0.23 + 0.05 * k] }, palms(-1, 0, 0), fingers(0, 0.85, 0.5), elbows(1, 0.05, 0.05), { sR: [0.02, 0.05 * s], sL: [0.02, -0.05 * s], cRoll: -0.21 * s, hRoll: 0.12 * s, px: 0.03 * s, roll: 0.12 * s });
const OPEN = (k = 0): Part => P(both(0.49, 0.02 + 0.05 * k, 0.12), palms(0, 0.5, 0.8), fingers(0.95, 0.2, 0.1), elbows(1, -0.4, -0.3), { hPitch: -0.14, cPitch: -0.08 });
const VEE = (k = 0): Part => P(both(0.34 + 0.04 * k, 0.44, 0.06), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0.1, -0.2), { hPitch: -0.16, cPitch: -0.07 });
const AT_HEAD: Part = P(both(0.19, 0.22, 0.1), palms(-0.4, 0, 0.9), fingers(-0.1, 1, 0), elbows(1, -0.1, 0), { hPitch: -0.04 });

/** the one everybody knows: elbows and hips, and the arms thrown open */
move("waka-eh", rock(0.17, 0.3), AFRO, [[1, PRESSED(1), 0.42], [2, PRESSED(-1), 0.42], [3, PRESSED(1), 0.42], [4, PRESSED(-1), 0.42], [5, PRESSED(1, 1), 0.42], [5.5, OPEN(), 0.38], [6, OPEN(1)], [6.5, OPEN()], [7, PRESSED(1), 0.42], [8, PRESSED(-1), 0.42]]);
/** the line that names the song: flicked up to your head twice, and both arms up to the sky */
move("waka-africa", rock(0.17, 0.3), AFRO, [[1, PRESSED(1), 0.42], [2, PRESSED(-1), 0.42], [3, AT_HEAD, 0.36], [3.5, PRESSED(1), 0.34], [4, AT_HEAD, 0.34], [4.5, PRESSED(-1), 0.34], [5, OPEN(), 0.36], [5.5, VEE(0), 0.36], [6, VEE(1), 0.36], [6.5, VEE(0), 0.36], [7, OPEN(), 0.44], [8, PRESSED(-1), 0.44]]);
/** side on, arms up over your head, and nothing but hips */
const OVER = (s: Side): Part => P({ hR: [0.06, 0.52, 0.06], hL: [-0.06, 0.50, 0.10] }, palms(-0.4, 0, 0.9), fingers(-0.25, 0.95, 0), elbows(1, 0, 0), { hYaw: -0.6, hPitch: -0.08, hRoll: 0.08 * s });
move("waka-hips", [0, 2, 4, 6].flatMap((b) => [R(b, "step", 0.1, -0.06, 0.7), L(b + 1, "step", -0.03, 0.07, 0.4)]), { bounce: 0.03, hip: 1, sink: 0.02 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, OVER(c % 2 ? 1 : -1), 0.6]), {
  face: (p) => 0.95 * during(wrap(p), 0, 7.5, 0.6) + 0.95 * during(wrap(p), 8.1, 9, 0.4),
  extra: (p, o) => {
    // (twice a beat)
    const w = Math.sin(TAU * 2 * p);
    o.roll += 0.13 * w;
    o.cRoll -= 0.15 * w;
    o.px += 0.02 * w;
  },
});
/** bent low, stamping, a knee and both fists with every beat */
const FISTS = (up: number): Part => P(both(0.19 + 0.02 * up, -0.37 + 0.27 * up, 0.25), palms(-0.7, -0.3, 0.2), elbows(1, -0.1, -0.5), { cPitch: 0.34 - 0.06 * up, pitch: 0.12, hPitch: -0.3, py: -0.04 });
move("waka-stomp", [0, 2, 4, 6].flatMap((b) => [R(b, "stomp", 0.16, 0, 0.3), L(b + 0.5, "knee", -0.1, 0.13, -0.2, 0.26), L(b + 1, "stomp", -0.16, 0, -0.3), R(b + 1.5, "knee", 0.1, 0.13, 0.2, 0.26)]), { bounce: 0.06, hip: 0.7, sink: 0.04 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, FISTS(0), 0.32], [c + 0.5, FISTS(1), 0.36]]));
/** everything thrown to one side and the other, low, hair and all; then round and up */
const SWUNG = (s: Side): Part => P({ hR: s > 0 ? [0.47, -0.16, 0.16] : [0.02, -0.36, 0.3], hL: s > 0 ? [-0.02, -0.36, 0.3] : [-0.47, -0.16, 0.16] }, palms(-0.1, -0.4, 0.8), fingers(0.7, -0.4, 0.3), elbows(1, -0.2, -0.3), { cPitch: 0.3, pitch: 0.12, cYaw: 0.34 * s, hYaw: 0.1 * s, hPitch: -0.1, cRoll: -0.2 * s, hRoll: -0.14 * s, py: -0.06 });
move("waka-whip", rock(0.26, 0.45), { bounce: 0.03, hip: 1, sink: 0.04 }, [[1, SWUNG(1), 0.5], [2, SWUNG(-1), 0.5], [3, SWUNG(1), 0.5], [4, SWUNG(-1), 0.5], [5, SWUNG(1), 0.5], [6, SWUNG(-1), 0.5], [7, VEE(0), 0.5], [7.5, VEE(1), 0.36], [8, VEE(0), 0.36]]);
/** arms wide open; given to everybody in front; and back to the heart */
const GIVE: Part = P(both(0.15, -0.02, 0.48), palms(0, 0.5, 0.8), fingers(0.1, 0.5, 0.8), elbows(0.8, -0.9, -0.2), { cPitch: 0.06 });
const HEART: Part = P({ hR: [-0.05, -0.08, 0.19], hL: [0.05, -0.10, 0.225] }, palms(0, 0, -1), { qR: [-0.8, 0.55, 0], qL: [0.8, 0.55, 0] }, elbows(0.9, -0.7, 0), { hPitch: 0.06, hRoll: 0.08 });
move("waka-open", STEP_TAP, { bounce: 0.05, hip: 1.2, sink: 0.01 }, [[1, OPEN(), 0.5], [2, OPEN(1)], [3, GIVE, 0.5], [4, HEART, 0.5], [5, OPEN(), 0.5], [6, OPEN(1)], [7, GIVE, 0.5], [8, HEART, 0.5]]);
/** forearms rolling; a wave thrown to one side and the other; a clap, and an arm up */
const ROLL = (k: number): Part => P({ hR: [0.05, -0.11 + 0.055 * k, 0.26 + 0.045 * k], hL: [-0.05, -0.11 - 0.055 * k, 0.26 - 0.045 * k] }, palms(-0.1, -0.4, -0.9), { qR: [-0.95, 0.1, 0], qL: [0.95, 0.1, 0] }, elbows(1, -0.2, -0.1), { cPitch: 0.05 });
const THROWN = (s: Side): Part => P({ hR: s > 0 ? [0.45, 0.24, 0.1] : [-0.02, 0.12, 0.27], hL: s > 0 ? [0.02, 0.12, 0.27] : [-0.45, 0.24, 0.1] }, palms(0, 0, 1), { qR: [0.7 * s, 0.7, 0], qL: [0.7 * s, 0.7, 0] }, elbows(0.9, -0.5, -0.1), { cRoll: -0.12 * s, cYaw: 0.16 * s, hYaw: 0.1 * s });
move("waka-roll", rock(0.19, 0.3), { bounce: 0.05, hip: 1.5, sink: 0.02 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, ROLL(1), 0.36], [c + 0.5, ROLL(-1), 0.36]]), [5, THROWN(1), 0.44], [6, THROWN(-1), 0.46], [7, clapAt(0, -0.02, 0.30), 0.42], [8, P(hand(1, [0.15, 0.55, 0.05], [-0.3, 0, 1], [1, 0, -0.2], [0.05, 1, 0]), HIPHAND(-1), { hPitch: -0.14, cRoll: 0.06 }), 0.46]]);
/** knees as wide as they go, as low as they go, palms pressed, bouncing */
move("waka-low", [R(0, "step", 0.34, 0, 0.65), L(0.06, "step", -0.34, 0, -0.65), L(1, "lean", -0.34, 0, -0.65), R(2, "lean", 0.34, 0, 0.65), L(3, "lean", -0.34, 0, -0.65), R(4, "lean", 0.34, 0, 0.65), L(5, "lean", -0.34, 0, -0.65), R(6, "lean", 0.34, 0, 0.65), L(7, "lean", -0.34, 0, -0.65)], { bounce: 0.05, hip: 0.5, sink: 0.16 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, P(PRESSED(c % 2 ? 1 : -1, c % 2), { py: -0.05, hPitch: -0.06 }), 0.44]));

// ---------- what she sings about, and what's on the pitch

/** down you go, and up you get with both arms in the air; and again */
const DOWN = (k = 0): Part => P(both(0.21 + 0.02 * k, -0.10, 0.49), palms(0, -0.6, 0.8), fingers(0.15, 0.8, 0.6), elbows(1, -0.1, -0.2), { pitch: 0.42, cPitch: 0.50, hPitch: -0.62, py: -0.27 - 0.015 * k });
const UP = (s: Side): Part => P(VEE(1), { py: 0.01, cRoll: -0.06 * s, hRoll: 0.05 * s, px: 0.03 * s });
move("waka-fall", rock(0.27, 0.5), { bounce: 0.03, hip: 0.5, sink: 0.02 }, [[1, DOWN(), 0.44], [2, DOWN(1)], [3, UP(1), 0.5], [3.5, UP(-1), 0.36], [4, UP(1), 0.36], [5, DOWN(), 0.44], [6, DOWN(1)], [7, UP(1), 0.5], [7.5, UP(-1), 0.36], [8, UP(1), 0.36]]);
/** the verse's soldier: salute, march; dust one shoulder off and the other; up on the horse and ride */
const SALUTE: Part = P(hand(1, [0.135, 0.225, 0.13], [-0.1, -0.75, 0.6], [1, 0, 0], [-0.8, 0.5, 0.2]), hand(-1, [0.235, -0.47, 0.03], [-1, 0, 0], [0.5, -0.2, -1]), { hPitch: -0.05 });
const MARCH = (s: Side): Part => P({ hR: [0.20, s < 0 ? -0.06 : -0.38, s < 0 ? 0.24 : -0.10], hL: [-0.20, s > 0 ? -0.06 : -0.38, s > 0 ? 0.24 : -0.10] }, palms(-1, 0, 0), elbows(0.5, -0.6, -1), { cYaw: 0.1 * s, hPitch: -0.06 });
const DUST = (s: Side, k: number): Part => P(hand(s, [-0.135 - 0.05 * k, 0.045 + 0.02 * k, 0.16], [-0.3, -0.5, -0.7], [0.7, -0.5, 0.5], [-0.9, 0.3, -0.1]), hand(flip(s), [0.26, -0.42, 0.06], [-0.9, 0, 0.3], [0.6, -0.3, -0.9]), { hYaw: -0.24 * s, hRoll: 0.06 * s });
const REINS = (k: number): Part => P({ hR: [0.06, -0.19 + 0.05 * k, 0.33], hL: [-0.06, -0.19 + 0.05 * k, 0.33] }, palms(-0.5, -0.5, 0.2), elbows(1, -0.5, -0.4), { py: -0.03, cPitch: -0.04 });
const MARCHING: Fall[] = [0, 2, 4, 6].flatMap((b) => [R(b, "knee", 0.08, 0.13, 0.1, 0.28), R(b + 0.5, "step", 0.09), L(b + 1, "knee", -0.08, 0.13, -0.1, 0.28), L(b + 1.5, "step", -0.09)]);
move("waka-soldier", MARCHING, { bounce: 0.05, hip: 0.5, sink: 0 }, [[1, SALUTE, 0.44], [2, P(SALUTE, { hYaw: 0.1 })], [3, MARCH(1), 0.5], [4, MARCH(-1), 0.56], [5, DUST(1, 0), 0.46], [5.5, DUST(1, 1), 0.3], [6, DUST(-1, 0), 0.44], [6.5, DUST(-1, 1), 0.3], [7, REINS(0), 0.44], [7.5, REINS(1), 0.34], [8, REINS(0), 0.34]]);
/** run up, shoot, and away with your arms out like an aeroplane */
const SHOT: Part = P(hand(1, [0.36, 0.0, 0.24], [0, -0.5, 0.5], [0.9, -0.5, -0.2], [0.6, 0.2, 0.7]), hand(-1, [0.46, 0.02, -0.06], [0, -0.3, 0.8], [0.9, -0.1, -0.7], [0.9, 0.1, -0.2]), { cPitch: -0.14, hPitch: 0.1, cYaw: -0.2 });
const PLANE = (s: Side): Part => P({ hR: [0.52, 0.03 - 0.1 * s, 0.03], hL: [-0.52, 0.03 + 0.1 * s, 0.03] }, palms(0, -1, 0.1), fingers(1, 0, 0), elbows(1, 0, -0.3), { cRoll: -0.2 * s, cPitch: 0.1, hPitch: -0.16, hRoll: 0.08 * s, px: 0.03 * s });
move("waka-goal", [R(0, "knee", 0.08, 0.13, 0.1, 0.26), R(0.5, "step", 0.09), L(1, "knee", -0.08, 0.13, -0.1, 0.26), L(1.5, "step", -0.09), R(2, "knee", 0.08, 0.13, 0.1, 0.26), R(2.5, "step", 0.1, -0.06), L(3, "step", -0.1, 0.06), R(4, "kick", 0.15, 0.62, 0.05, 0.6), R(5, "step", 0.2, 0, 0.35), L(6, "step", -0.2, 0, -0.35), R(7, "step", 0.2, 0, 0.35), L(7.6, "lean", -0.18, 0, -0.35)], { bounce: 0.06, hip: 0.8, sink: 0.01 }, [[1, MARCH(1), 0.5], [2, MARCH(-1), 0.56], [3, MARCH(1), 0.56], [4, P(MARCH(-1), { cPitch: 0.1, hPitch: 0.1 }), 0.5], [5, SHOT, 0.4], [6, PLANE(1), 0.5], [7, PLANE(-1), 0.6], [8, PLANE(1), 0.6]]);
/** in goal: crouch and bounce, ready; leap and catch it; hug the ball; and throw it out */
const READY_FOR = (s: Side): Part => P(both(0.31, -0.20, 0.27), palms(-0.2, 0, 1), fingers(0.2, 0.9, 0.2), elbows(0.9, -0.5, -0.3), { py: -0.08, cPitch: 0.24, hPitch: -0.24, px: 0.04 * s, cRoll: -0.08 * s, hYaw: 0.12 * s });
const CATCH: Part = P({ hR: [0.33, 0.43, 0.14], hL: [0.14, 0.44, 0.16] }, palms(-0.4, 0, 0.8), { qR: [0.2, 0.95, 0.1], qL: [0.35, 0.9, 0.1] }, elbows(1, 0, 0), { cRoll: -0.2, px: 0.05, hYaw: 0.2, hPitch: -0.2 });
const BALL: Part = P({ hR: [0.04, -0.19, 0.27], hL: [-0.04, -0.09, 0.27] }, palms(-0.3, 0.2, -1), fingers(-0.9, 0.1, 0), elbows(1, -0.3, 0), { cPitch: 0.16, hPitch: 0.1 });
const WIND: Part = P(hand(1, [0.34, 0.20, -0.08], [0, 0.6, 0.6], [1, 0, -0.3], [0.2, 0.9, 0]), hand(-1, [0.16, 0.05, 0.42], [0, -0.5, 0.6], [0.8, -0.7, 0], [0, 0.2, 1]), { cYaw: 0.3, hYaw: -0.2 });
const LET_GO: Part = P(hand(1, [0.10, 0.08, 0.50], [0, -0.6, 0.6], [0.9, -0.4, 0], [-0.1, 0.1, 1]), hand(-1, [0.25, -0.3, 0.02], [-0.6, 0, 0.6], [0.8, -0.3, -0.8]), { cYaw: -0.3, cPitch: 0.14 });
move("waka-keeper", [R(0, "step", 0.26, 0, 0.45), L(1, "lean", -0.24, 0, -0.45), R(2, "lean", 0.26, 0, 0.45), L(3, "lean", -0.24, 0, -0.45), R(4, "step", 0.34, 0, 0.4), L(4.5, "touch", 0.1, 0.04), L(5.5, "step", -0.05), R(6, "step", 0.15, -0.08, 0.3), L(7, "step", -0.12, 0.08)], { bounce: 0.05, hip: 0.6, sink: 0.02 }, [[1, READY_FOR(1), 0.46], [2, READY_FOR(-1), 0.46], [3, READY_FOR(1), 0.46], [4, READY_FOR(-1), 0.46], [5, CATCH, 0.42], [6, BALL, 0.46], [7, WIND, 0.5], [8, LET_GO, 0.38]]);
/** the children: hopping from foot to foot, heels up behind, both arms waving over their heads */
const WAVE = (s: Side): Part => P({ hR: [0.19 + 0.15 * s, 0.48, 0.07], hL: [-0.19 + 0.15 * s, 0.48, 0.07] }, palms(0, 0, 1), fingers(0.1, 1, 0), elbows(1, 0, -0.2), { cRoll: -0.14 * s, hRoll: -0.06 * s, hPitch: -0.12 });
move("waka-jump", [0, 2, 4, 6].flatMap((b) => [R(b, "flick", 0.08, -0.18, 0.1), R(b + 0.5, "step", 0.1), L(b + 1, "flick", -0.08, -0.18, -0.1), L(b + 1.5, "step", -0.1)]), { bounce: 0.08, hip: 0.6, sink: 0 }, [[1, WAVE(1), 0.6], [2, WAVE(-1), 0.7], [3, WAVE(1), 0.7], [4, WAVE(-1), 0.7], [5, WAVE(1), 0.7], [6, WAVE(-1), 0.7], [7, WAVE(1), 0.7], [8, WAVE(-1), 0.7]]);
/** one long line, arms round each other's shoulders, swaying */
const LINE = (s: Side): Part => P(both(0.52, 0.01, 0.0), palms(0, -0.9, 0.3), fingers(0.9, -0.2, 0.1), elbows(1, -0.2, -0.3), { px: 0.05 * s, roll: 0.05 * s, cRoll: -0.1 * s, hRoll: -0.14 * s, hPitch: -0.05 });
move("waka-line", [R(0, "step", 0.16), L(2, "lean", -0.16), R(4, "lean", 0.16), L(6, "lean", -0.16)], { bounce: 0.03, hip: 1, sink: 0 }, [[1, LINE(1), 0.9], [2, P(LINE(1), { py: -0.015 })], [3, LINE(-1), 0.9], [4, P(LINE(-1), { py: -0.015 })], [5, LINE(1), 0.9], [6, P(LINE(1), { py: -0.015 })], [7, LINE(-1), 0.9], [8, P(LINE(-1), { py: -0.015 })]]);

export const WAKA_ANIMS = D;
