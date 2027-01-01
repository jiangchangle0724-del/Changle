// Y.M.C.A. round its letters (songmoves: the crowd gave them to the song), as the Village People dance it in the video
// (half a beat at a time, 2026-12-31): strutting down the street, a leg flicked out, arms up and swaying, side on and
// clapping, backs turned and marching, a squat to jump up out of into the Y; what the man in front does with his fists and
// his helmet; and the crowd's answer to "Young man!". Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { CLAP, P, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { from, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const LOUD = { bounce: 0.055, hip: 1, sink: 0.02 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const SKY = (s: Side): Part => hand(s, [0.20, 0.55, 0.06], [-0.3, 0, 1], [1, 0, -0.2], [0.1, 1, 0]);
const YOU = (s: Side): Part => hand(s, [0.10, 0.07, 0.54], [0, -1, 0.1], [0.7, -0.9, 0], [0, 0.05, 1]);
const PUMP = (k: number): Part => P(both(0.20, -0.10 + 0.13 * k, 0.24 + 0.05 * k), palms(-0.9, 0, 0), elbows(0.8, -1, -0.3), { hPitch: -0.06 });
const APART: Part = P(both(0.17, -0.09, 0.27), palms(-1, 0, 0.1), fingers(0, 0.6, 0.8), elbows(0.8, -0.8, -0.3));

/** "Young man!": a finger at somebody; the band's three stabs, with both fists; a shout through your hands; two claps */
const SHOUT = (k: number): Part => P(both(0.125, 0.15, 0.155), palms(-0.95, 0, 0.1), fingers(-0.1, 0.6, 0.8), elbows(0.9, -0.9, 0), { cPitch: 0.1 * k, hPitch: -0.12 - 0.08 * k });
move("ymca-man", [R(0, "stomp", 0.22, 0.04, 0.35), ...rock(0.2, 0.35).slice(1)], LOUD, [[1, P(YOU(1), HIPHAND(-1), { cYaw: -0.16, hPitch: 0.02 }), 0.38], [2, P(YOU(1), HIPHAND(-1), { cYaw: -0.16, hRoll: -0.08 })], [3, PUMP(1), 0.4], [3.5, PUMP(0), 0.3], [4, PUMP(1), 0.3], [5, SHOUT(1), 0.46], [6, P(SHOUT(1), { hRoll: 0.08 })], [7, CLAP, 0.44], [7.5, APART, 0.36], [8, CLAP, 0.36]]);
/** down the street as if it were yours: a step a beat, shoulders rolling, a snap by your hip on every other one */
const SWAGGER = (s: Side, k: number): Part => P({ hR: [0.27, -0.28 + (s < 0 ? 0.13 : 0), (s < 0 ? 0.20 : -0.10)], hL: [-0.27, -0.28 + (s > 0 ? 0.13 : 0), (s > 0 ? 0.20 : -0.10)] }, palms(-0.8, 0, 0.1), elbows(0.9, -0.4, -0.8), { cYaw: 0.16 * s, cRoll: -0.08 * s, sR: [0.01, 0.04 * s], sL: [0.01, -0.04 * s], hPitch: -0.08 - 0.03 * k });
move("ymca-strut", [0, 2, 4, 6].flatMap((b) => [R(b, "step", 0.06, 0.07, 0.25), L(b + 1, "step", -0.06, 0.07, -0.25)]), { bounce: 0.05, hip: 1.6, sink: 0.015 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, SWAGGER(c % 2 ? 1 : -1, c % 2 ? 0 : 1), 0.6]));
/** step, and flick the other leg out to the side with a clap */
const TUCK = (s: Side): Part => P(both(0.13, -0.13, 0.24), palms(-0.9, 0, 0), elbows(0.9, -0.9, -0.2), { cRoll: 0.04 * s });
move("ymca-kick", [0, 4].flatMap((b) => [R(b, "step", 0.10), L(b + 1, "kick", -0.44, 0.10, -0.6, 0.24), L(b + 2, "step", -0.10), R(b + 3, "kick", 0.44, 0.10, 0.6, 0.24)]), { bounce: 0.06, hip: 0.9, sink: 0.01 }, [[1, TUCK(1), 0.44], [2, P(CLAP, { cRoll: -0.14, hRoll: -0.06 }), 0.44], [3, TUCK(-1), 0.44], [4, P(CLAP, { cRoll: 0.14, hRoll: 0.06 }), 0.44], [5, TUCK(1), 0.44], [6, P(CLAP, { cRoll: -0.14, hRoll: -0.06 }), 0.44], [7, TUCK(-1), 0.44], [8, P(CLAP, { cRoll: 0.14, hRoll: 0.06 }), 0.44]]);
/** one arm up, both, swaying; down and out; arms crossed, and open */
const SWAY = (s: Side): Part => P({ hR: [0.22 + 0.10 * s, 0.50, 0.06], hL: [-0.22 + 0.10 * s, 0.50, 0.06] }, palms(0, 0, 1), fingers(0.15, 1, 0), elbows(1, 0, -0.2), { cRoll: -0.12 * s, hPitch: -0.12 });
const SPREAD: Part = P(both(0.45, -0.22, 0.12), palms(0, 0.2, 1), fingers(0.9, -0.4, 0.1), elbows(1, -0.3, -0.3), { hPitch: -0.06 });
const CROSSED: Part = P({ hR: [-0.13, -0.10, 0.25], hL: [0.13, -0.14, 0.21] }, palms(0, -0.2, -1), { qR: [-0.95, 0.2, 0], qL: [0.95, 0.2, 0] }, elbows(1, -0.3, 0), { cPitch: 0.06 });
move("ymca-reach", rock(0.25, 0.45), LOUD, [[1, P(SKY(1), HIPHAND(-1), { hPitch: -0.12 }), 0.46], [2, SWAY(-1), 0.5], [3, SWAY(1), 0.56], [4, SWAY(-1), 0.56], [5, P(hand(1, [0.44, 0.28, 0.08], [0, 0, 1], [0.9, -0.3, -0.2], [0.85, 0.5, 0]), hand(-1, [0.44, -0.20, 0.10], [0, 0, 1], [0.9, -0.3, -0.3], [0.85, -0.5, 0]), { cRoll: 0.08 }), 0.5], [6, SPREAD, 0.46], [7, CROSSED, 0.44], [8, SPREAD, 0.44]]);
/** the man in front: fists in, show your muscles, an arm to the sky, both hands to your hat; wide open, your heart, the sky */
const FLEX: Part = P(both(0.36, 0.19, 0.06), palms(-0.7, 0, -0.5), fingers(-0.25, 0.95, 0), elbows(0.9, -0.9, -0.1), { cPitch: -0.07, hPitch: -0.06 });
const HAT: Part = P(both(0.155, 0.30, 0.10), palms(-0.8, -0.3, 0.1), fingers(0, 0.7, 0.7), elbows(1, 0, 0), { hPitch: 0.06 });
const HEART: Part = P({ hR: [-0.05, -0.08, 0.19], hL: [0.05, -0.10, 0.225] }, palms(0, 0, -1), { qR: [-0.8, 0.55, 0], qL: [0.8, 0.55, 0] }, elbows(0.9, -0.7, 0), { hPitch: 0.06 });
move("ymca-hero", rock(0.22, 0.35), LOUD, [[1, TUCK(1), 0.44], [2, FLEX, 0.44], [3, P(SKY(1), HIPHAND(-1), { hPitch: -0.14 }), 0.48], [4, HAT, 0.48], [5, P(both(0.50, 0.10, 0.10), palms(0, 0.5, 0.8), fingers(0.95, 0.2, 0.1), elbows(1, -0.4, -0.3), { hPitch: -0.12, cPitch: -0.07 }), 0.46], [6, P(both(0.50, 0.15, 0.09), palms(0, 0.5, 0.8), fingers(0.95, 0.2, 0.1), elbows(1, -0.4, -0.3), { hPitch: -0.14, cPitch: -0.08 })], [7, HEART, 0.48], [8, P(SKY(1), HIPHAND(-1), { hPitch: -0.14, cRoll: 0.05 }), 0.46]]);
/** lean away with both arms out to one side, and to the other; then quicker */
const LEANING = (s: Side): Part => P({ hR: s > 0 ? [0.47, -0.14, 0.14] : [0.05, -0.20, 0.29], hL: s > 0 ? [-0.05, -0.20, 0.29] : [-0.47, -0.14, 0.14] }, palms(0, -0.8, 0.5), { qR: [0.9 * s, -0.25, 0.2], qL: [0.9 * s, -0.25, 0.2] }, elbows(0.9, -0.5, -0.3), { px: -0.05 * s, cRoll: 0.16 * s, cYaw: 0.24 * s, hYaw: -0.1 * s, hRoll: 0.08 * s });
move("ymca-lean", [R(0, "step", 0.28, 0, 0.45), L(2, "lean", -0.28, 0, -0.45), R(4, "lean", 0.28, 0, 0.45), L(5, "lean", -0.28, 0, -0.45), R(6, "lean", 0.28, 0, 0.45), L(7, "lean", -0.28, 0, -0.45)], { bounce: 0.045, hip: 0.9, sink: 0.04 }, [[1, LEANING(1), 0.46], [2, P(LEANING(1), { py: -0.02 })], [3, LEANING(-1), 0.5], [4, P(LEANING(-1), { py: -0.02 })], [5, LEANING(1), 0.5], [6, LEANING(-1), 0.5], [7, LEANING(1), 0.5], [8, LEANING(-1), 0.5]]);
/** four claps over your head; arms wide and shaking; and down into a squat, ready to jump up into the letters */
const OVERHEAD = clapAt(0, 0.50, 0.10), OFF: Part = both(0.17, 0.47, 0.09);
const VEE = (k: number): Part => P(both(0.34 + 0.04 * k, 0.43, 0.06), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0.1, -0.2), { hPitch: -0.14 });
const SQUAT = (k: number): Part => P(both(0.24, -0.33, 0.27), palms(-0.2, -0.9, 0.1), elbows(1, 0.1, -0.2), { py: -0.25 - 0.02 * k, pitch: 0.22, cPitch: 0.26, hPitch: -0.42 });
move("ymca-ready", rock(0.25, 0.5), { bounce: 0.05, hip: 0.7, sink: 0.02 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, OVERHEAD, 0.4], [c + 0.5, OFF, 0.36]]), [5, VEE(1), 0.44], [5.5, VEE(0), 0.34], [6, VEE(1), 0.34], [7, SQUAT(0), 0.5], [8, SQUAT(1)]]);
/** side on, bouncing from foot to foot, a clap on every beat; then the other side */
const SIDE_ON = (p: number) => { const q = wrap(p); return 1 - 2 * from(q, 3.4, 4.1) + 2 * from(q, 7.4, 8.1) - (q < 0.1 ? 2 * (1 - from(q + 8, 7.4, 8.1)) : 0); };
move("ymca-side", [0, 4].flatMap((b) => { const a = b ? -1.05 : 1.05; return [R(b, "step", 0.05, b ? 0.10 : -0.10, a), L(b + 1, "step", -0.05, b ? -0.10 : 0.10, a), R(b + 2, "step", 0.05, b ? 0.10 : -0.10, a), L(b + 3, "step", -0.05, b ? -0.10 : 0.10, a)]; }), { bounce: 0.065, hip: 0.6, sink: 0.03, turn: 0 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => [[c, P(CLAP, { cPitch: 0.06 }), 0.4], [c + 0.5, APART, 0.36]]), { face: (p) => 1.05 * SIDE_ON(p), extra: (p, o) => { o.hYaw -= 0.7 * SIDE_ON(p); } });
/** turn your back, march on the spot with your elbows going, and round again with a clap */
const MARCH = (s: Side): Part => P({ hR: [0.24, s < 0 ? -0.06 : -0.22, s < 0 ? 0.24 : 0.02], hL: [-0.24, s > 0 ? -0.06 : -0.22, s > 0 ? 0.24 : 0.02] }, palms(-1, 0, 0), elbows(0.9, -0.5, -0.8), { cYaw: 0.1 * s });
move("ymca-back", [R(0, "step", 0.02, -0.12, 1.3), L(1, "step", 0.10, 0.0, Math.PI), R(2, "step", -0.10, 0, Math.PI), L(3, "step", 0.10, 0, Math.PI), R(4, "step", -0.10, 0, Math.PI), L(5, "step", 0.10, 0, Math.PI), R(6, "step", 0.06, 0.12, 1.3), L(7, "step", -0.13, 0, -0.2)], { bounce: 0.055, hip: 0.9, sink: 0.015, turn: 0 }, [...[1, 2, 3, 4, 5, 6, 7].map((c): Hit => [c, MARCH(c % 2 ? 1 : -1), 0.5]), [7.5, APART, 0.4], [8, CLAP, 0.36]], {
  face: (p) => { const q = wrap(p); return Math.PI * (from(q, -0.2, 1.1) * (1 - from(q, 5.5, 6.9)) + (q > 7.8 ? from(q - 8, -0.2, 1.1) : 0)); },
});

export const YMCA_ANIMS = D;
