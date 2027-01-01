// Watch Me as its video has it (looked at half a beat at a time, 2026-12-31): a school gym, and the singer doing every dance he
// calls. Between the calls the teacher is one of the people who can't keep still there: the boy in the red shirt, the one
// with the basketball, the three mothers with their handbags, the cheerleaders, the referees, the whole stand. Sides are
// the screen's.
import { L, R, type Fall } from "../footwork";
import { P, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const ALL8 = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const EASY = (s: Side): Part => hand(s, [0.25, -0.38, 0.06], [-0.9, 0, 0.3], [0.6, -0.3, -0.9]);
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const VEE: Part = P(both(0.32, 0.46, 0.05), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0, -0.2), { hPitch: -0.14, cPitch: -0.06 });
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.2, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.2, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);

// ---------- the calls

/** watch this: two fingers at your own eyes, and out at everybody; and with the other hand */
const EYES = (s: Side): Part => P(hand(s, [0.11, 0.03, 0.26], [-0.1, 0, -1], [0.9, -0.7, 0], [-0.3, 0.95, -0.1]), HIPHAND(flip(s)), { hPitch: 0.03, cRoll: -0.04 * s });
const OUTTHERE = (s: Side): Part => P(hand(s, [0.3, 0.04, 0.48], [-0.2, -1, 0], [0.8, -0.7, -0.2], [0.12, 0.05, 1]), HIPHAND(flip(s)), { cYaw: -0.12 * s, hYaw: 0.06 * s, pz: 0.03, cPitch: 0.05 });
move("wm-watch", rock(0.19, 0.35), { bounce: 0.055, hip: 0.9, sink: 0.02 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, EYES(s), 0.46], [c + 1, P(EYES(s), { hRoll: 0.06 * s })], [c + 2, OUTTHERE(s), 0.4], [c + 3, P(OUTTHERE(s), { hRoll: -0.06 * s })]]; }));
/** the whip: hands on the wheel, and one arm straight out, leaning back from it */
const WHEEL = (s: Side): Part => P({ hR: [0.14, -0.05 + 0.06 * s, 0.33], hL: [-0.14, -0.05 - 0.06 * s, 0.33] }, palms(-0.5, -0.5, 0.5), elbows(1, -0.3, -0.1), { cRoll: -0.06 * s, hPitch: 0.02 });
const WHIPPED = (k: number): Part => P(hand(1, [0.3, 0.1 - 0.02 * k, 0.52 - 0.03 * k], [-0.3, -0.9, 0], [1, 0, -0.1], [0.1, 0, 1]), hand(-1, [0.24, -0.02, 0.14], [0, -0.8, -0.3], [1, 0.25, -0.2], [-0.4, 0, 0.9]), { pitch: -0.1, cPitch: -0.12, cYaw: -0.16, hPitch: -0.08, hYaw: -0.08, py: -0.05 + 0.02 * k });
/** the nae nae: that arm up as high as it goes, over to one side and the other, all of you swaying under it */
const NAE = (k: number): Part => P(hand(1, [0.2 + 0.17 * k, 0.5 - 0.04 * Math.abs(k), 0.06], [-0.1 * k, 0, 1], [1, -0.05, -0.2], [0.5 * k, 0.9, 0]), hand(-1, [0.3 - 0.06 * k, -0.37, 0.08], [-0.6, 0, 0.7], [0.7, -0.3, -0.7], [0.3, -0.9, 0]), { roll: -0.07 * k, cRoll: -0.06 * k, hRoll: 0.08 * k, hPitch: -0.1, py: -0.03 });
const NAENAE: Hit[] = [[5, NAE(1), 0.5], [6, NAE(-1), 0.62], [7, NAE(1), 0.62], [8, NAE(-1), 0.62]];
const SWAYING: Fall[] = [R(4, "step", 0.2, 0, 0.35), L(5, "lean", -0.19, 0, -0.35), R(6, "lean", 0.2, 0, 0.35), L(7, "lean", -0.19, 0, -0.35)];
move("wm-whip", [R(0, "lean", 0.18, 0, 0.3), L(1, "lean", -0.18, 0, -0.3), R(2, "heel", 0.2, 0.26, 0.25), ...SWAYING], { bounce: 0.055, hip: 1.3, sink: 0.03 }, [[1, WHEEL(1), 0.46], [2, WHEEL(-1), 0.46], [3, WHIPPED(0), 0.38], [3.5, WHIPPED(1), 0.3], [4, WHIPPED(0), 0.3], ...NAENAE]);
/** twice */
move("wm-whip2", [R(0, "heel", 0.2, 0.26, 0.25), R(1, "step", 0.17, 0.02, 0.2), R(2, "heel", 0.2, 0.26, 0.25), ...SWAYING], { bounce: 0.055, hip: 1.3, sink: 0.03 }, [[1, WHIPPED(0), 0.4], [2, WHEEL(-1), 0.44], [3, WHIPPED(0), 0.4], [3.5, WHIPPED(1), 0.3], [4, WHIPPED(0), 0.3], ...NAENAE]);
/** the stanky leg: one leg out on its toes, the knee rolled in and out, your arms swinging with it; then the other */
const KNEEIN = (s: Side): Part => P(hand(s, [0.02, -0.27, 0.26], [0, 0, -1], [1, -0.2, 0], [-0.7, -0.5, 0.4]), hand(flip(s), [0.36, -0.3, 0.14], [-0.3, 0, 0.9], [0.9, -0.4, -0.4], [0.5, -0.8, 0]), { roll: 0.06 * s, cRoll: 0.06 * s, cYaw: -0.14 * s, hRoll: -0.06 * s });
const KNEEOUT = (s: Side): Part => P(hand(s, [0.24, 0.06, 0.2], [0, -0.9, 0.2], [1, 0.3, -0.1], [-0.6, -0.2, 0.7]), hand(flip(s), [0.4, -0.26, 0.1], [-0.3, 0, 0.9], [0.9, -0.3, -0.4], [0.6, -0.7, 0]), { roll: -0.03 * s, cRoll: -0.08 * s, cYaw: 0.14 * s, hRoll: 0.07 * s });
move("wm-stanky", [R(0, "touch", 0.13, 0.07, -0.75), R(1, "touch", 0.32, 0.03, 0.8), R(2, "touch", 0.13, 0.07, -0.75), R(3, "step", 0.24, 0, 0.6), L(4, "touch", -0.13, 0.07, 0.75), L(5, "touch", -0.32, 0.03, -0.8), L(6, "touch", -0.13, 0.07, 0.75), L(7, "step", -0.24, 0, -0.6)], { bounce: 0.045, hip: 1.0, sink: 0.05 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, KNEEIN(s), 0.48], [c + 1, KNEEOUT(s), 0.5], [c + 2, KNEEIN(s), 0.5], [c + 3, KNEEOUT(s), 0.5]]; }));
/** break your legs: down over them, knees in and arms crossed; knees out and arms open; over and over */
const KNOCKED = (k: number): Part => P({ hR: [-0.07, -0.3 + 0.03 * k, 0.3], hL: [0.07, -0.33 - 0.03 * k, 0.26] }, palms(0, -0.8, -0.4), { qR: [-0.8, -0.3, 0.5], qL: [0.8, -0.3, 0.5] }, elbows(1, -0.1, -0.2), { pitch: 0.12, cPitch: 0.2, hPitch: -0.24, py: -0.07 });
const UNKNOCKED: Part = P(both(0.42, -0.27, 0.16), palms(0, -0.9, 0.3), fingers(0.8, -0.3, 0.4), elbows(1, 0.05, -0.4), { pitch: 0.06, cPitch: 0.1, hPitch: -0.16, py: -0.02 });
move("wm-break", ALL8.flatMap((c) => { const y = c % 2 ? -0.62 : 0.66; return [R(c - 1, "step", 0.22, 0, y, 0.035), L(c - 0.94, "step", -0.22, 0, -y, 0.035)]; }), { bounce: 0.05, hip: 0.3, sink: 0.06 }, ALL8.map((c): Hit => [c, c % 2 ? KNOCKED(c % 4 === 1 ? 1 : -1) : UNKNOCKED, 0.46]));
/** the bop: wide, close, wide, close, off to one side, your fists rowing by that hip; and back again with them up at your chest */
const ROWED = (s: Side, k: number, up: number): Part => P({ hR: [0.14 * s * k + 0.07, -0.25 + 0.16 * up, 0.24 + 0.08 * (1 - k)], hL: [0.14 * s * k - 0.07, -0.25 + 0.16 * up, 0.24 + 0.08 * (1 - k)] }, palms(-0.7, -0.6, 0), elbows(0.9, -0.2 + 0.2 * up, -0.4), { cYaw: 0.24 * s * k, hYaw: -0.06 * s * k, cRoll: -0.06 * s * k, cPitch: 0.08 });
move("wm-bop", [R(0, "step", 0.3, 0, 0.5), L(1, "step", 0.08, 0, 0.1), R(2, "step", 0.42, 0, 0.5), L(3, "touch", 0.2, 0.05, 0.1), L(4, "step", -0.14, 0, -0.5), R(5, "step", 0.08, 0, -0.1), L(6, "step", -0.3, 0, -0.5), R(7, "touch", -0.06, 0.05, -0.1)], { bounce: 0.075, hip: 1.1, sink: 0.04 }, ALL8.flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1, up = c < 5 ? 0 : 1; return [[c, ROWED(s, 1, up), 0.44], [c + 0.5, ROWED(s, 0.1, up), 0.36]]; }));
/** the yule: fists rolling by your hip, leaning back, and flung out high to the other side; and Superman: down, and off you fly */
const CRANKED = (k: number): Part => P({ hR: [0.25, -0.26 + 0.05 * k, 0.22 + 0.05 * k], hL: [0.14, -0.26 - 0.05 * k, 0.25 - 0.05 * k] }, palms(-0.1, -0.4, -0.9), { qR: [-0.8, 0.1, 0.4], qL: [0.95, 0.1, 0.1] }, elbows(0.9, -0.2, -0.3), { pitch: -0.06, cPitch: -0.06, cYaw: 0.2, cRoll: -0.1, hPitch: 0.03 });
const FLUNG: Part = P({ hL: [-0.5, 0.26, 0.12], hR: [-0.15, 0.03, 0.27] }, palms(0, -0.8, 0.5), { qL: [-0.9, 0.4, 0.1], qR: [-0.95, 0.3, 0] }, elbows(0.9, 0.1, 0.2), { cRoll: 0.12, cYaw: -0.2, hYaw: -0.2, hPitch: -0.06 });
const DOWNLOW: Part = P(both(0.2, -0.3, 0.16), palms(-0.8, 0, 0), elbows(0.7, -0.3, -0.9), { py: -0.1, cPitch: 0.14, hPitch: -0.12 });
const FLYING: Part = P({ hR: [0.14, 0.16, 0.56], hL: [-0.14, 0.16, 0.56] }, palms(0, -1, 0.1), fingers(0, 0.2, 1), elbows(1, -0.1, -0.2), { pitch: 0.3, cPitch: 0.06, hPitch: -0.34, py: -0.02, pz: 0.03 });
move("wm-yule", [R(0, "lean", 0.2, 0, 0.35), L(1, "lean", -0.18, 0, -0.3), R(2, "step", 0.3, 0, 0.5), L(3, "lean", -0.18, 0, -0.35), R(4, "step", 0.11, 0, 0.1), L(4.06, "step", -0.1, 0, -0.1), R(5, "flick", 0.1, -0.34, 0.1, 0.3)], { bounce: 0.045, hip: 0.8, sink: 0.025 }, [[1, CRANKED(1), 0.44], [1.5, CRANKED(-1), 0.34], [2, CRANKED(1), 0.34], [2.5, CRANKED(-1), 0.34], [3, P(CRANKED(1), { py: -0.05 }), 0.34], [3.6, FLUNG, 0.44], [4.3, FLUNG], [5, DOWNLOW, 0.46], [6, FLYING, 0.5], [7, P(FLYING, { roll: 0.05 }), 0.5], [8, P(FLYING, { roll: -0.05 }), 0.5]], {
  // (the foot stays up behind for as long as you fly)
  legs: (p, o) => {
    const k = during(wrap(p), 5.1, 7.5, 0.4);
    const f = o.fR;
    o.fR = { ...f, x: f.x + (0.1 - f.x) * k, z: f.z + (-0.38 - f.z) * k, lift: f.lift + (0.3 - f.lift) * k, pitch: f.pitch + (-1.05 - f.pitch) * k };
    o.px -= 0.05 * k;
  },
});
/** the duff: one elbow up high with the hand at your chest, and the other; open them, close them; one, and the other */
const DUFFED = (s: Side): Part => P(hand(s, [0.08, 0.05, 0.22], [0, -0.7, -0.7], [1, 0.5, 0.05], [-0.95, -0.25, 0]), hand(flip(s), [0.3, -0.35, 0.0], [-0.7, 0, 0.5], [0.8, -0.3, -0.8], [0.1, -0.95, 0.2]), { cRoll: 0.09 * s, cYaw: -0.12 * s, hRoll: -0.06 * s, hYaw: 0.06 * s });
const DUFFOPEN: Part = P(both(0.42, -0.2, 0.12), palms(0, 0.1, 1), fingers(0.9, -0.4, 0), elbows(1, -0.3, -0.4), { cPitch: -0.06, hPitch: -0.06 });
const DUFFSHUT: Part = P({ hR: [-0.07, -0.2, 0.28], hL: [0.07, -0.23, 0.24] }, palms(0, 0, -1), { qR: [-0.9, -0.2, 0.2], qL: [0.9, -0.2, 0.2] }, elbows(1, -0.3, -0.1), { cPitch: 0.1, hPitch: 0.03 });
move("wm-duff", rock(0.2, 0.35), { bounce: 0.06, hip: 1.9, sink: 0.025 }, [[1, DUFFED(1), 0.46], [2, P(DUFFED(1), { hRoll: 0.06 }), 0.3], [3, DUFFED(-1), 0.5], [4, P(DUFFED(-1), { hRoll: -0.06 }), 0.3], [5, DUFFOPEN, 0.46], [6, DUFFSHUT, 0.44], [7, DUFFED(1), 0.46], [8, DUFFED(-1), 0.5]]);

// ---------- and between them

/** the boy in the red shirt: arms crossed, thrown open; that's me; a swing low, a fist on top; hands up, and hide behind your arm */
const CROSSED: Part = P({ hR: [-0.07, 0.0, 0.2], hL: [0.07, -0.03, 0.24] }, palms(0, 0, -1), { qR: [-0.8, 0.55, 0], qL: [0.8, 0.55, 0] }, elbows(0.9, -0.8, 0), { hPitch: 0.06 });
const THROWN: Part = P(both(0.44, -0.24, 0.1), palms(0, 0.2, 0.95), fingers(0.8, -0.6, 0), elbows(1, -0.3, -0.4), { cPitch: -0.1, hPitch: -0.1 });
const ME: Part = P(hand(1, [0.03, -0.04, 0.2], [-0.2, 0, -0.95], [0.9, 0.1, 0], [-0.95, -0.1, -0.1]), EASY(-1), { cPitch: -0.08, hPitch: -0.06, cRoll: -0.06 });
const ELBOWED: Part = P(both(0.24, -0.26, 0.14), palms(-0.3, 0, -0.9), elbows(1, 0.1, -0.3), { cPitch: 0.08, py: -0.02 });
const LOWSWING: Part = P({ hR: [0.3, -0.27, 0.31], hL: [0.06, -0.3, 0.22] }, palms(-0.3, 0, -0.9), { qR: [0.5, -0.5, 0.6], qL: [0.6, -0.4, 0.6] }, elbows(1, -0.3, -0.2), { cYaw: 0.24, cPitch: 0.16, hPitch: -0.1, py: -0.04 });
const STACKED: Part = P({ hR: [0.05, 0.05, 0.27], hL: [0.1, -0.12, 0.21] }, palms(0, -0.9, -0.2), { qR: [-0.6, 0.7, 0.2], qL: [0.95, 0, 0.2] }, elbows(0.9, -0.5, 0), { cYaw: -0.1, hYaw: 0.1 });
const BYHEAD: Part = P(both(0.215, 0.17, 0.07), palms(-0.5, 0, 0.8), fingers(0, 1, 0), elbows(1, -0.5, 0), { hPitch: 0.03 });
const DAB: Part = P({ hR: [-0.34, 0.24, 0.24], hL: [-0.5, 0.3, 0.05] }, palms(0, -0.8, 0.5), { qR: [-0.95, 0.3, 0], qL: [-0.9, 0.45, 0] }, elbows(0.8, 0, 0.5), { cRoll: 0.16, cYaw: -0.24, hYaw: -0.2, hPitch: 0.28, hRoll: 0.06, cPitch: 0.08 });
move("wm-me", [R(0, "step", 0.1), L(1, "step", -0.28, 0, -0.5), R(2, "step", 0.14, 0, 0.2), L(3, "lean", -0.24, 0, -0.4), R(4, "step", 0.24, 0.04, 0.5), L(5, "lean", -0.22, 0, -0.3), R(6, "lean", 0.22, 0.02, 0.3), L(7, "step", -0.3, 0, -0.6)], { bounce: 0.06, hip: 0.8, sink: 0.03 }, [[1, CROSSED, 0.42], [2, THROWN, 0.4], [3, ME, 0.42], [3.5, P(ME, { cPitch: -0.02 }), 0.3], [4, ELBOWED, 0.42], [5, LOWSWING, 0.44], [6, STACKED, 0.46], [7, BYHEAD, 0.66, P({ hR: [0.2, 0.1, 0.27], hL: [-0.13, -0.1, 0.27] })], [8, DAB, 0.44]]);
/** the one with the ball: bounce it, change hands, bounce it; down with it in both hands, and let it fly */
const DRIBBLE = (s: Side, k: number): Part => P(hand(s, [0.3, -0.24 - 0.13 * k, 0.26], [0, -1, 0.1], [1, -0.2, -0.3], [0.1, -0.3 * k, 0.95]), hand(flip(s), [0.2, -0.14, 0.26], [-0.3, -0.5, 0.7], [1, -0.3, -0.2], [-0.2, 0.3, 0.9]), { cYaw: -0.12 * s, hYaw: 0.1 * s, cPitch: 0.14, hPitch: -0.12, cRoll: -0.08 * s, py: -0.03 });
const HELD = (y: number): Part => P({ hR: [0.13, y, 0.28], hL: [-0.13, y, 0.28] }, palms(-0.9, 0, 0.3), fingers(0, 0.6, 0.75), elbows(0.9, -0.7, -0.1), { hPitch: -0.04 });
const SHOT: Part = P({ hR: [0.12, 0.52, 0.2], hL: [-0.13, 0.46, 0.15] }, { pR: [0, -0.5, 0.85], pL: [0.9, 0, 0.2] }, { qR: [0, -0.3, 0.95], qL: [0, 1, 0.1] }, elbows(0.9, 0, 0.2), { hPitch: -0.24, cPitch: -0.06, py: 0.03 });
move("wm-ball", [R(0, "step", 0.24, 0, 0.5), L(1, "lean", -0.22, 0, -0.5), R(2, "lean", 0.24, 0, 0.5), L(3, "lean", -0.22, 0, -0.5), R(4, "step", 0.14, 0, 0.1), L(5, "step", -0.12, 0, -0.1), R(6, "lean", 0.14, 0, 0.1), L(7, "lean", -0.12, 0, -0.1)], { bounce: 0.055, hip: 0.6, sink: 0.05 }, [[1, DRIBBLE(1, 1), 0.34], [1.5, DRIBBLE(1, 0), 0.34], [2, DRIBBLE(1, 1), 0.34], [2.5, DRIBBLE(1, 0), 0.34], [3, DRIBBLE(-1, 1), 0.44], [3.5, DRIBBLE(-1, 0), 0.34], [4, DRIBBLE(-1, 1), 0.34], [4.5, DRIBBLE(-1, 0), 0.34], [5, HELD(-0.14), 0.44], [6, P(HELD(-0.2), { py: -0.09, cPitch: 0.1, hPitch: -0.16 }), 0.5], [7, SHOT, 0.46], [8, SHOT]]);
/** the mothers: a handbag on one arm, two small steps one way and two the other, a shoulder each; and a very small wave */
const BAG = (k: number, wave = 0): Part => P(hand(-1, [0.15, -0.16, 0.2], [0, 0.4, -0.9], [0.7, -1, -0.2], [-0.5, 0.5, 0.5]), hand(1, [0.2 + 0.05 * wave, -0.06 + 0.13 * Math.abs(wave), 0.2], [-0.4, 0, 0.9], [0.7, -1, -0.1], [0.1 + 0.4 * wave, 1, 0]), { sR: [0, 0.035 * k], sL: [0, -0.035 * k], cRoll: -0.07 * k, hRoll: 0.09 * k, hPitch: 0.03 });
move("wm-moms", [R(0, "step", 0.14, 0, 0.15), L(1, "touch", 0.0, 0.03), L(2, "step", -0.12, 0, -0.15), R(3, "touch", 0.0, 0.03), R(4, "step", 0.14, 0, 0.15), L(5, "touch", 0.0, 0.03), L(6, "step", -0.12, 0, -0.15), R(7, "touch", 0.0, 0.03)], { bounce: 0.03, hip: 1.1, sink: 0.01 }, [[1, BAG(1), 0.5], [2, BAG(-1), 0.5], [3, BAG(1), 0.5], [4, BAG(-1), 0.5], [5, BAG(1, 1), 0.5], [5.5, BAG(0, -0.6), 0.4], [6, BAG(-1, 1), 0.4], [6.5, BAG(0, -0.6), 0.4], [7, BAG(1, 1), 0.4], [7.5, BAG(0, -0.6), 0.4], [8, BAG(-1, 1), 0.4]]);
/** the cheerleaders: in, a V; in, a T; in, a V upside down; clap, and punch */
const IN: Part = P(both(0.15, -0.03, 0.2), palms(-0.6, 0, -0.7), elbows(0.9, -0.8, 0), { hPitch: 0.03 });
const TEE: Part = P(both(0.56, 0.06, 0.06), palms(0, -1, 0), fingers(1, 0, 0), elbows(1, -0.1, -0.2));
const LOWV: Part = P(both(0.4, -0.34, 0.1), palms(0, -0.3, -0.9), fingers(0.7, -0.7, 0), elbows(1, -0.3, -0.3), { cPitch: 0.04 });
const PUNCH: Part = P(hand(1, [0.2, 0.55, 0.06], [-1, 0, 0], [1, -0.1, 0], [0, 1, 0]), HIPHAND(-1), { hPitch: -0.12, cRoll: -0.06, hYaw: 0.12 });
move("wm-cheer", STEP_TAP, { bounce: 0.05, hip: 0.8, sink: 0.01 }, [[1, IN, 0.4], [2, VEE, 0.4], [3, IN, 0.4], [4, TEE, 0.4], [5, IN, 0.4], [6, LOWV, 0.4], [7, clapAt(0, 0.03, 0.29), 0.42], [8, PUNCH, 0.42]]);
/** the referees: travelling, and it goes that way; time out; and it counts, three points */
const ROLL = (k: number): Part => P({ hR: [0.05, -0.02 + 0.055 * k, 0.27 + 0.045 * k], hL: [-0.05, -0.02 - 0.055 * k, 0.27 - 0.045 * k] }, palms(-0.1, -0.4, -0.9), { qR: [-0.95, 0.1, 0], qL: [0.95, 0.1, 0] }, elbows(1, -0.1, -0.1));
const THATWAY: Part = P(hand(1, [0.54, 0.1, 0.12], [0, -1, 0.2], [1, -0.2, -0.2], [1, 0.05, 0.05]), HIPHAND(-1), { hYaw: 0.5, cRoll: -0.05 });
const TIMEOUT: Part = P({ hR: [0.04, 0.05, 0.27], hL: [-0.005, -0.1, 0.25] }, { pR: [0, -1, 0], pL: [1, 0, 0] }, { qR: [-1, 0, 0], qL: [0, 1, 0] }, elbows(1, -0.1, 0), { hPitch: -0.02 });
const COUNTS: Part = P(both(0.19, 0.53, 0.05), palms(-0.9, 0, 0.3), fingers(0, 1, 0), elbows(1, 0, -0.2), { hPitch: -0.1 });
move("wm-ref", rock(0.19, 0.35), { bounce: 0.055, hip: 1.0, sink: 0.02 }, [[1, ROLL(1), 0.4], [1.5, ROLL(-1), 0.34], [2, ROLL(1), 0.34], [2.5, ROLL(-1), 0.34], [3, THATWAY, 0.42], [4, P(THATWAY, { hRoll: 0.08 })], [5, TIMEOUT, 0.46], [6, P(TIMEOUT, { hRoll: 0.09 })], [7, COUNTS, 0.46], [8, P(COUNTS, { hRoll: -0.08 })]]);
/** the stand: all the way down; up with it, arms and all; and wave from side to side */
const CROUCH: Part = P(both(0.18, -0.3, 0.24), palms(-0.2, -0.9, 0), fingers(-0.1, 0, 1), elbows(1, -0.2, -0.4), { cPitch: 0.24, pitch: 0.08, hPitch: -0.24, py: -0.16 });
const SWAY = (k: number): Part => P({ hR: [0.27 + 0.13 * k, 0.47 - 0.04 * k, 0.07], hL: [-0.27 + 0.13 * k, 0.47 + 0.04 * k, 0.07] }, palms(0, 0, 1), { qR: [0.5 * k, 0.9, 0], qL: [0.5 * k, 0.9, 0] }, elbows(1, -0.1, -0.2), { cRoll: -0.1 * k, hRoll: -0.07 * k, hPitch: -0.12 });
move("wm-crowd", rock(0.2, 0.35), { bounce: 0.05, hip: 0.9, sink: 0.01 }, [[1, CROUCH, 0.5], [2, P(CROUCH, { hRoll: 0.07 })], [3, P(both(0.3, 0.12, 0.26), palms(-0.1, 0.3, 0.9), fingers(0.2, 0.9, 0.2), elbows(1, -0.5, -0.1), { py: -0.04 }), 0.7], [3.9, P(VEE, { py: 0.03 }), 0.7], [5, SWAY(1), 0.5], [6, SWAY(-1), 0.6], [7, SWAY(1), 0.6], [8, SWAY(-1), 0.6]]);

export const WATCHME_ANIMS = D;
