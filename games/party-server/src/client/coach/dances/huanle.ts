// 欢乐中国年 as it's danced in the square: 玫香广场舞's own demonstration, to the same recording and at the same speed
// (looked at half a beat at a time, 2026-12-31). Four eights for a verse, four for a chorus, and that is the whole dance,
// so a room has it by the second time round. Sides are the screen's.
import { L, R } from "../footwork";
import { P, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const SPRING = { bounce: 0.05, hip: 0.8, sink: 0.01 };

const DOWN: Part = P(both(0.27, -0.4, 0.1), palms(-0.9, 0, 0.3), elbows(0.7, -0.3, -0.9));
const VEE: Part = P(both(0.31, 0.45, 0.06), palms(0, 0, 1), fingers(0.35, 0.95, 0), elbows(1, -0.1, -0.2), { hPitch: -0.14, cPitch: -0.07 });
const SIDES: Part = P(both(0.52, 0.04, 0.08), palms(0, -0.4, 0.9), fingers(1, 0.05, 0), elbows(1, -0.25, -0.3));
/** hands together in front of you, on their way up */
const GATHERED: Part = P(both(0.07, -0.13, 0.25), palms(-0.5, 0, -0.8), fingers(-0.2, 0.95, 0.1), elbows(1, -0.3, 0), { cPitch: 0.06, hPitch: 0.03 });
/** both hands swung low, and on up to one side: one arm out level, the other hand at your chest */
const SWINGLOW = (s: Side): Part => P(hand(s, [0.34, -0.33, 0.16], [-0.4, 0, 0.9], [0.7, -0.5, -0.7]), hand(flip(s), [-0.02, -0.3, 0.24], [0, 0, -1], [1, -0.3, 0], [-0.6, -0.7, 0.2]), { cYaw: 0.12 * s });
const SWUNG = (s: Side): Part => P(hand(s, [0.52, 0.08, 0.12], [0, -0.5, 0.85], [1, -0.25, -0.3], [1, 0.1, 0.1]), hand(flip(s), [0.02, 0.0, 0.24], [0, -0.4, -0.9], [1, 0.1, 0], [-0.95, 0.2, 0]), { cYaw: 0.2 * s, hYaw: 0.24 * s, cRoll: -0.05 * s });
/** a knee up with your hands at your chest, and they burst open over your head; down at your sides as the foot comes down */
const BURST = (c: number): Hit[] => [[c, GATHERED, 0.44], [c + 0.6, VEE, 0.44], [c + 1.1, SIDES, 0.44], [c + 1.6, DOWN, 0.4]];

/** four steps up, arms swinging to one side and the other; a knee, twice, and your arms burst open */
move("hn-walk", [R(0, "step", 0.07, 0.1), L(1, "step", -0.07, 0.19), R(2, "step", 0.07, 0.28), L(3, "step", -0.09, 0.3), R(4, "knee", 0.09, 0.46, 0.1, 0.34), R(5, "touch", 0.12, 0.34), R(6, "knee", 0.09, 0.46, 0.1, 0.34), R(7, "touch", 0.12, 0.34)], SPRING, [[1, SWINGLOW(1), 0.44], [1.7, SWUNG(1), 0.5], [2.2, SWUNG(1)], [3, SWINGLOW(-1), 0.6], [3.7, SWUNG(-1), 0.5], [4.2, SWUNG(-1)], ...BURST(5), ...BURST(7)]);
/** four steps back the same way, and the other knee */
move("hn-back", [R(0, "step", 0.08, 0.2), L(1, "step", -0.07, 0.11), R(2, "step", 0.08, 0.02), L(3, "touch", -0.1, 0.02), L(4, "knee", -0.09, 0.14, -0.1, 0.34), L(5, "touch", -0.12, 0.02), L(6, "knee", -0.09, 0.14, -0.1, 0.34), L(7, "step", -0.11, 0)], SPRING, [[1, SWINGLOW(1), 0.44], [1.7, SWUNG(1), 0.5], [2.2, SWUNG(1)], [3, SWINGLOW(-1), 0.6], [3.7, SWUNG(-1), 0.5], [4.2, SWUNG(-1)], ...BURST(5), ...BURST(7)]);
/** along to one side with the arm behind you high, like a long sleeve; and back with the other */
const SLEEVE = (s: Side, k: number): Part => P(hand(s, [0.42 - 0.07 * k, 0.16 + 0.28 * k, 0.05], [0, -0.3, 1], [1, -0.2, -0.3], [0.85 - 0.3 * k, 0.3 + 0.6 * k, 0]), hand(flip(s), [0.0, -0.06, 0.24], [0, -0.3, -0.9], [1, -0.1, 0], [-0.95, 0.25, 0]), { cRoll: -0.1 * s * k, hYaw: -0.16 * s, cYaw: -0.08 * s, hPitch: -0.05 * k });
move("hn-sleeve", [R(0, "step", 0.22, 0, 0.3), L(1, "step", 0.04, 0), R(2, "step", 0.36, 0, 0.3), L(3, "touch", 0.17, 0.05), L(4, "step", -0.13, 0, -0.3), R(5, "step", 0.05, 0), L(6, "step", -0.28, 0, -0.3), R(7, "touch", -0.1, 0.05)], { bounce: 0.05, hip: 1.1, sink: 0.01 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 5 ? -1 : 1; return [[c, SLEEVE(s, 0.1), 0.44], [c + 0.7, SLEEVE(s, 1), 0.5], [c + 1.7, SLEEVE(s, 0.45), 0.5], [c + 2.5, SLEEVE(s, 1), 0.5], [c + 3.1, SLEEVE(s, 1)], [c + 3.6, DOWN, 0.4]]; }));
/** wings: forearms up on every beat, and a wave to one side and the other between them, walking up; hands at your chest and your shoulders going, walking back */
const WINGS: Part = P(both(0.38, 0.23, 0.08), palms(0, 0.3, 0.95), fingers(0.3, 0.95, 0), elbows(1, -0.45, -0.1), { hPitch: -0.07, cPitch: -0.05 });
const SWAYED = (s: Side): Part => P(hand(s, [0.51, 0.02, 0.1], [0, -0.7, 0.7], [1, -0.1, -0.3], [1, -0.1, 0.1]), hand(flip(s), [0.16, 0.02, 0.24], [0, -0.6, -0.7], [1, 0, 0], [-0.9, 0, 0.3]), { cRoll: -0.06 * s, hRoll: -0.06 * s });
const SHOULDERS = (s: Side): Part => P(both(0.075, -0.06, 0.21), palms(-0.2, -0.3, -0.9), fingers(-0.7, 0.6, 0.1), elbows(1, 0.1 + 0.1, -0.05), { sR: [0, 0.05 * s], sL: [0, -0.05 * s], cRoll: -0.08 * s, hRoll: 0.08 * s, hPitch: 0.02 });
move("hn-wings", [R(0, "step", 0.08, 0.1), L(1, "step", -0.08, 0.2), R(2, "step", 0.08, 0.3), L(3, "step", -0.09, 0.3), R(4, "step", 0.09, 0.2), L(5, "step", -0.08, 0.11), R(6, "step", 0.09, 0.03), L(7, "step", -0.1, 0)], { bounce: 0.05, hip: 1.0, sink: 0.01 }, [[1, WINGS, 0.4], [1.55, SWAYED(1), 0.4], [2, WINGS, 0.4], [2.55, SWAYED(-1), 0.4], [3, WINGS, 0.4], [3.55, SWAYED(1), 0.4], [4, WINGS, 0.4], ...[5, 6, 7, 8].flatMap((c): Hit[] => [[c, SHOULDERS(1), c === 5 ? 0.5 : 0.34], [c + 0.5, SHOULDERS(-1), 0.34]])]);

// ---------- the chorus

/** a salute to one side with a heel, and to the other: 恭喜 */
const SALUTE = (s: Side, k: number): Part => P({ hR: [0.2 * s * k + 0.012, -0.19 + 0.22 * k, 0.29], hL: [0.2 * s * k - 0.014, -0.195 + 0.22 * k, 0.31] }, { pR: [-1, 0, 0.3], pL: [1, 0, 0.3] }, elbows(0.9, -0.3, -0.2), { cYaw: 0.2 * s * k, hYaw: 0.18 * s * k, cRoll: -0.1 * s * k, cPitch: 0.1 * k, hPitch: 0.06 });
move("hn-salute", [0, 4].flatMap((b) => [R(b, "heel", 0.26, 0.14, 0.5), R(b + 1, "step", 0.1), L(b + 2, "heel", -0.26, 0.14, -0.5), L(b + 3, "step", -0.1)]), { bounce: 0.055, hip: 0.9, sink: 0.02 }, [1, 3, 5, 7].flatMap((c, i): Hit[] => { const s: Side = i % 2 ? -1 : 1; return [[c, SALUTE(s, 0.25), 0.4], [c + 0.5, SALUTE(s, 1), 0.4], [c + 0.9, SALUTE(s, 0.84), 0.3], [c + 1.2, SALUTE(s, 1), 0.28], [c + 1.6, SALUTE(s, 0), 0.34]]; }));
/** four steps, lifting something good up to one side and the other; and a knee each, and it all flies up */
const LIFTED = (s: Side, k: number): Part => P({ hR: [0.05 + 0.2 * s * k, -0.28 + 0.3 * k, 0.28], hL: [-0.05 + 0.2 * s * k, -0.28 + 0.3 * k, 0.28] }, palms(-0.2, 0.7, -0.6), fingers(-0.5, 0.2, 0.8), elbows(0.9, -0.4, -0.2), { cYaw: 0.14 * s * k, hYaw: 0.14 * s * k, cRoll: -0.07 * s * k, hPitch: 0.05 - 0.06 * k });
move("hn-lift", [R(0, "step", 0.08, 0.1), L(1, "step", -0.08, 0.18), R(2, "step", 0.09, 0.1), L(3, "step", -0.09, 0.02), R(4, "knee", 0.09, 0.14, 0.1, 0.34), R(5, "step", 0.11, 0), L(6, "knee", -0.09, 0.14, -0.1, 0.34), L(7, "step", -0.11, 0)], SPRING, [[1, LIFTED(1, 0), 0.44], [1.7, LIFTED(1, 1), 0.5], [2.3, LIFTED(1, 1)], [3, LIFTED(-1, 0), 0.5], [3.7, LIFTED(-1, 1), 0.5], [4.3, LIFTED(-1, 1)], ...BURST(5), ...BURST(7)]);
/** a clap under your chin; turned to one side, and your arms open in one long line; and the other side */
const CHIN: Part = P(clapAt(0, -0.08, 0.26, 0.9), { hPitch: -0.03 });
const OPENED = (s: Side): Part => P(hand(s, [0.5, 0.08, 0.16], [0, 0.4, 0.9], [0.9, -0.4, -0.3], [0.95, 0.15, 0.1]), hand(flip(s), [0.4, 0.38, -0.02], [0, 0, 1], [1, -0.2, -0.3], [0.6, 0.8, 0]), { cRoll: 0.12 * s, hYaw: 0.16 * s, hPitch: -0.1, cPitch: -0.06 });
move("hn-open", [R(0, "step", 0.2, 0, 0.3), L(1, "step", 0.0, 0), R(2, "step", 0.28, 0.06, 0.9), L(3, "touch", 0.06, -0.1, 0.5), L(4, "step", -0.18, 0, -0.3), R(5, "step", 0.0, 0), L(6, "step", -0.28, 0.06, -0.9), R(7, "touch", -0.06, -0.1, -0.5)], { bounce: 0.045, hip: 0.8, sink: 0.01 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, SALUTE(s, 0), 0.4], [c + 0.6, CHIN, 0.42], [c + 1.2, CHIN], [c + 1.75, SALUTE(s, 0), 0.4], [c + 2.6, OPENED(s), 0.6], [c + 3.2, OPENED(s)], [c + 3.65, DOWN, 0.4]]; }), { face: (p) => { const q = wrap(p); return 0.7 * (during(q, 2.1, 3.5, 0.5) - during(q, 6.1, 7.5, 0.5)); } });
/** both arms over your head to one side, and open to the sky, four times; the last two with a foot flicked up behind */
const RAINBOW: Part = P({ hL: [-0.5, 0.14, 0.06], hR: [-0.12, 0.43, 0.08] }, { pL: [0, -0.5, 0.9], pR: [0, -0.8, 0.5] }, { qL: [-1, 0.1, 0], qR: [-0.95, -0.1, 0] }, elbows(1, 0, 0), { cRoll: 0.12, hRoll: 0.07, hPitch: -0.05 });
move("hn-sky", [R(0, "step", 0.1, 0.1), L(1, "step", -0.08, 0.18), R(2, "step", 0.1, 0.1), L(3, "step", -0.1, 0.02), R(4, "step", 0.1, 0), L(5, "flick", -0.12, -0.1, -0.2, 0.24), L(6, "step", -0.1, 0), R(7, "flick", 0.12, -0.1, 0.2, 0.24)], { bounce: 0.055, hip: 1.1, sink: 0.01 }, [1, 3, 5, 7].flatMap((c): Hit[] => [[c, RAINBOW, 0.5], [c + 0.65, VEE, 0.5], [c + 1.3, P(VEE, { hRoll: -0.06 })]]));

export const HUANLE_ANIMS = D;
