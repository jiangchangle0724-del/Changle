// Gentleman as PSY plays it in his video (half a beat at a time, 2026-12-31): the anything-but-gentleman. Strutting with
// shopping bags, fists up by the head with the hips going, "you!", boxing in the playground, flicking his hands, the
// treadmill, the chair pulled away, every button in the lift, the ball kicked out of the children's game, noodles, hands
// through his hair, a hug for himself. The arrogant hips and the turn to show his back stay as they
// were (hits.ts). Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { AKIMBO, P, both, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;

/** feet wide, knees bent, and hips that never stop */
const WIDE = rock(0.25, 0.5);
const HIPS = { bounce: 0.03, hip: 2, sink: 0.05 };
const COCKY = { bounce: 0.05, hip: 1.2, sink: 0.02 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const LOOSE = (s: Side): Part => hand(s, [0.27, -0.44, 0.08], [-0.8, 0, 0.5], [0.6, -0.4, -0.9]);

/** fists up by the head, elbows out, pumping */
const UP = (k: number, s: Side): Part => P(both(0.30 + 0.02 * k, 0.17 + 0.07 * k, 0.1), palms(-0.7, 0, 0.7), elbows(1, -0.5, -0.1), { cRoll: -0.1 * s, hRoll: 0.05 * s, hPitch: -0.1, cPitch: -0.05 });
const PUMP = (from = 1, to = 8): Hit[] => { const l: Hit[] = []; for (let c = from; c <= to; c++) l.push([c, UP(1, c % 2 ? 1 : -1), 0.34], [c + 0.5, UP(0, c % 2 ? 1 : -1), 0.34]); return l; };
move("gm-up", WIDE, HIPS, PUMP());
/** home from the shops: bags on both arms, chin up, a swagger */
const BAGS = (s: Side): Part => P({ hR: [0.43, -0.27, 0.05 - 0.1 * s], hL: [-0.43, -0.27, 0.05 + 0.1 * s] }, palms(-1, 0, 0.1), fingers(0, -1, 0.2), elbows(1, -0.1, -0.5), { cYaw: 0.14 * s, cRoll: -0.08 * s, hRoll: 0.06 * s, hPitch: -0.14, cPitch: -0.08 });
move("gm-bags", Array.from({ length: 8 }, (_, i) => (i % 2 ? L(i, "step", -0.09, 0.05, -0.3) : R(i, "step", 0.09, 0.05, 0.3))), COCKY, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, BAGS(c % 2 ? 1 : -1), 0.6]));
/** you!; fists up; and a flat hand held out to one side: not now */
const YOU = (k: number): Part => P(hand(1, [0.17, 0.05 - 0.02 * k, 0.50 - 0.14 * k], [0, -0.9, 0.2], [0.9, -0.5, -0.2], [0, 0.05, 1]), LOOSE(-1), { cYaw: -0.14, cPitch: 0.07, hPitch: -0.06 });
const NOT_NOW: Part = P(hand(1, [0.50, 0.05, 0.12], [1, 0, 0.1], [0.8, -0.6, -0.3], [0.1, 1, 0]), HIPHAND(-1), { hYaw: -0.3, hPitch: -0.1, cRoll: -0.06 });
move("gm-point", WIDE, { ...HIPS, hip: 1.5 }, [[1, YOU(0), 0.42], [1.5, YOU(1), 0.34], [2, YOU(0), 0.34], ...PUMP(3, 6), [7, NOT_NOW, 0.44], [8, P(NOT_NOW, { hRoll: 0.08 })]]);
/** in the playground: guard, one, two, a block, a kick, and bounce on your toes */
const GUARD = (s: Side): Part => P({ hR: [0.10, 0.02, 0.24], hL: [-0.10, 0.02, 0.24] }, palms(-0.8, 0, -0.5), elbows(0.7, -1, 0), { cPitch: 0.1, hPitch: -0.04, cYaw: 0.12 * s, sR: [0.02, 0.02], sL: [0.02, 0.02] });
const PUNCH = (s: Side): Part => P(GUARD(s), hand(s, [0.06, 0.03, 0.53], [-0.2, -1, 0], [0.9, -0.5, -0.2]), { cYaw: -0.34 * s, cPitch: 0.1 });
const BLOCK: Part = P(GUARD(1), hand(-1, [0.06, 0.33, 0.16], [-0.3, -0.5, 0.8], [1, 0, 0]), { hPitch: -0.04 });
move("gm-box", [R(0, "step", 0.22, -0.02, 0.5), L(1, "lean", -0.18, 0, -0.1), R(2, "lean", 0.18, 0, 0.4), L(3, "lean", -0.18, 0, -0.1), R(4, "kick", 0.26, 0.45, 0.25, 0.42), R(5, "step", 0.2, -0.02, 0.5), L(6, "lean", -0.18, 0, -0.1), R(6.5, "lean", 0.18, 0, 0.4), L(7, "lean", -0.18, 0, -0.1)], { bounce: 0.05, hip: 0.7, sink: 0.03 }, [[1, GUARD(1), 0.46], [2, PUNCH(1), 0.34], [2.5, GUARD(1), 0.3], [3, PUNCH(-1), 0.34], [3.5, GUARD(-1), 0.3], [4, BLOCK, 0.4], [5, P(GUARD(1), { cPitch: -0.06 }), 0.42], [6, GUARD(-1), 0.4], [7, PUNCH(1), 0.34], [7.5, PUNCH(-1), 0.34], [8, GUARD(1), 0.36]]);
/** a knee up, then the hands flicked away to that side, as if shooing a cat */
const GATHER = (s: Side): Part => P({ hR: [0.02 - 0.12 * s, -0.06, 0.27], hL: [-0.02 - 0.12 * s, -0.09, 0.25] }, palms(0, -0.5, -0.8), fingers(0, -0.8, 0.3), elbows(1, 0.1, -0.1), { cYaw: -0.24 * s, hYaw: 0.3 * s, cRoll: 0.06 * s });
const SHOO = (s: Side): Part => P({ hR: s > 0 ? [0.47, -0.1, 0.16] : [0.06, -0.12, 0.30], hL: s > 0 ? [-0.06, -0.12, 0.30] : [-0.47, -0.1, 0.16] }, palms(0, -0.3, 0.9), { qR: [0.8 * s, 0.5, 0.2], qL: [0.8 * s, 0.5, 0.2] }, elbows(0.9, -0.6, -0.3), { cYaw: 0.24 * s, hYaw: 0.1 * s, cRoll: -0.1 * s, hPitch: -0.06 });
move("gm-shoo", [0, 4].flatMap((b) => [R(b, "knee", 0.05, 0.16, 0.2), R(b + 1, "step", 0.22, 0, 0.4), L(b + 2, "knee", -0.05, 0.16, -0.2), L(b + 3, "step", -0.22, 0, -0.4)]), { bounce: 0.06, hip: 1, sink: 0.01 }, [[1, GATHER(1), 0.46], [2, SHOO(1), 0.36], [3, GATHER(-1), 0.5], [4, SHOO(-1), 0.36], [5, GATHER(1), 0.5], [6, SHOO(1), 0.36], [7, GATHER(-1), 0.5], [8, SHOO(-1), 0.36]]);
/** the treadmill: running, then a finger on the button: faster! */
const RUNNING: Fall[] = [0, 2, 4, 6].flatMap((b) => [R(b, "knee", 0.07, 0.13, 0.1, 0.24), R(b + 0.5, "step", 0.09), L(b + 1, "knee", -0.07, 0.13, -0.1, 0.24), L(b + 1.5, "step", -0.09)]);
const ARMS = (s: Side): Part => P({ hR: [0.19, s < 0 ? 0.0 : -0.24, s < 0 ? 0.26 : -0.06], hL: [-0.19, s > 0 ? 0.0 : -0.24, s > 0 ? 0.26 : -0.06] }, palms(-0.9, 0, 0.1), elbows(0.5, -0.7, -1), { cYaw: 0.18 * s, cPitch: 0.12, hPitch: -0.06 });
const BUTTON = (k: number): Part => P(hand(1, [0.12, -0.13, 0.36 + 0.1 * k], [0, -1, 0.1], [0.9, -0.5, -0.3], [0, -0.1, 1]), hand(-1, [0.19, -0.1, 0.2], [-0.9, 0, 0.1], [0.6, -0.7, -0.8]), { cPitch: 0.12, hPitch: 0.1 });
move("gm-run", RUNNING, { bounce: 0.07, hip: 0.5, sink: 0 }, [[1, ARMS(1), 0.6], [2, ARMS(-1), 0.6], [3, ARMS(1), 0.6], [4, ARMS(-1), 0.6], [5, ARMS(1), 0.6], [6, ARMS(-1), 0.6], [7, BUTTON(1), 0.44], [7.5, BUTTON(0), 0.34], [8, BUTTON(1), 0.34]]);
/** "after you, madam": a hand to the chair; take it by the back, and pull it away; then point, hold your belly and laugh */
const PLEASE: Part = P(hand(1, [0.43, -0.25, 0.2], [0, 0.9, 0.4], [0.9, -0.6, -0.4], [0.8, -0.3, 0.5]), hand(-1, [0.0, -0.25, 0.22], [0, 0, -1], [0.9, -0.4, 0], [-0.95, 0.1, 0]), { cPitch: 0.16, hYaw: 0.3, hPitch: 0.04 });
const GRAB = (k: number): Part => P({ hR: [0.36 - 0.34 * k, -0.28, 0.25], hL: [0.14 - 0.44 * k, -0.28, 0.25] }, palms(0, -0.8, -0.3), fingers(0, -0.5, 0.8), elbows(0.9, -0.2, -0.4), { cPitch: 0.16, cYaw: 0.24 - 0.5 * k, hYaw: 0.3, py: -0.04 });
const LAUGH = (k: number): Part => P(hand(1, [0.34, -0.12, 0.38], [0, -0.9, 0.2], [0.9, -0.5, -0.3], [0.4, -0.35, 0.85]), hand(-1, [0.01, -0.26, 0.225], [0, 0, -1], [0.95, -0.3, 0], [-0.95, 0, 0]), { cPitch: -0.08 + 0.14 * k, hPitch: -0.2 + 0.2 * k, hYaw: 0.2, py: -0.02 * k });
move("gm-chair", [R(0, "step", 0.2, 0, 0.35), L(1, "touch", 0.0, 0.05), L(2, "step", -0.13, 0, -0.1), R(3, "lean", 0.14), L(3.5, "step", -0.3, 0, -0.35), R(4, "step", 0.15, 0, 0.3), L(5, "lean", -0.18), R(6, "lean", 0.15, 0, 0.3), L(7, "lean", -0.18)], COCKY, [[1, PLEASE, 0.56], [2, P(PLEASE, { hPitch: 0.1 })], [3, GRAB(0), 0.5], [4, GRAB(1), 0.36], [5, LAUGH(0), 0.46], [5.5, LAUGH(1), 0.34], [6, LAUGH(0), 0.34], [6.5, LAUGH(1), 0.34], [7, LAUGH(0), 0.34], [7.5, LAUGH(1), 0.34], [8, LAUGH(0), 0.34]]);
/** in the lift with somebody who has to go: every button, all the way down; then hop about with your knees together */
const PRESS = (y: number, k: number): Part => P(hand(1, [0.15, y, 0.38 + 0.12 * k], [0, -0.8, 0.5], [0.9, -0.5, -0.3], [0, 0.1, 1]), HIPHAND(-1), { cPitch: 0.08, hPitch: -0.4 * y - 0.02, cYaw: -0.1, py: -0.03 });
const HOLD_IT = (s: Side): Part => P({ hR: [0.055, -0.41, 0.22], hL: [-0.045, -0.395, 0.26] }, palms(-0.4, 0, -0.9), fingers(-0.1, -0.95, 0.2), elbows(1, -0.1, -0.3), { py: -0.06, cPitch: 0.24, hPitch: -0.2, px: 0.035 * s, roll: 0.1 * s, hRoll: -0.14 * s, cRoll: -0.06 * s });
move("gm-lift", Array.from({ length: 16 }, (_, i) => (i % 2 ? L(i / 2, "step", -0.055, 0, 0.12) : R(i / 2, "step", 0.055, 0, -0.12))), { bounce: 0.03, hip: 0.8, sink: 0.03 }, [[1, PRESS(0.24, 1), 0.3], [1.5, PRESS(0.16, 0), 0.26], [2, PRESS(0.1, 1), 0.26], [2.5, PRESS(0.02, 0), 0.26], [3, PRESS(-0.06, 1), 0.26], [3.5, PRESS(-0.14, 0), 0.26], [4, PRESS(-0.22, 1), 0.26], [5, HOLD_IT(1), 0.5], [6, HOLD_IT(-1), 0.5], [7, HOLD_IT(1), 0.5], [8, HOLD_IT(-1), 0.5]]);
/** the children's football: look at it, step back, and kick it as far as you can; then cheer yourself */
const SWUNG: Part = P(hand(-1, [0.30, 0.08, 0.34], [0, -0.5, 0.5], [0.9, -0.5, -0.2], [0.3, 0.2, 0.9]), hand(1, [0.40, -0.14, -0.14], [0, -0.3, 0.8], [0.9, -0.1, -0.7], [0.8, -0.4, -0.4]), { cPitch: 0.04, cYaw: 0.22 });
const KICKED: Part = P(hand(1, [0.33, 0.03, 0.30], [0, -0.5, 0.5], [0.9, -0.5, -0.2], [0.4, 0.3, 0.8]), hand(-1, [0.46, 0.0, -0.1], [0, -0.3, 0.8], [0.9, -0.1, -0.7], [0.9, 0, -0.3]), { cPitch: -0.14, hPitch: 0.08, cYaw: -0.2 });
const GOAL = (k: number): Part => P(both(0.30 + 0.06 * k, 0.45, 0.06), palms(0, 0, 1), fingers(0.4, 0.9, 0), elbows(1, 0.05, -0.2), { hPitch: -0.18, cPitch: -0.07 });
move("gm-ball", [R(0, "step", 0.11), L(1, "step", -0.11), R(2, "step", 0.14, -0.16, 0.2), L(3, "step", -0.10, 0.06), R(4, "kick", 0.15, 0.62, 0.05, 0.62), R(5, "step", 0.16, 0.06), L(6, "step", -0.2, 0, -0.3), R(7, "step", 0.2, 0, 0.3), L(7.6, "lean", -0.2, 0, -0.3)], COCKY, [[1, P(AKIMBO, { hPitch: 0.24, cPitch: 0.08 }), 0.5], [2, P(AKIMBO, { hPitch: 0.24, hYaw: 0.14 })], [3, SWUNG, 0.5], [4, P(SWUNG, { cPitch: 0.1 })], [5, KICKED, 0.4], [6, P(HIPHAND(-1), hand(1, [0.155, 0.235, 0.16], [-0.2, -0.85, 0.45], [1, 0.1, 0], [-0.85, 0.35, 0.3]), { hPitch: -0.14 }), 0.46], [7, GOAL(0), 0.44], [7.5, GOAL(1), 0.36], [8, GOAL(0), 0.36]]);
/** noodles: out of the bowl, up over your head, down into your mouth; again; wipe it, and thumbs up */
const BOWL: Part = hand(-1, [0.05, -0.1, 0.25], [-0.3, 0.9, -0.2], [0.9, -0.8, -0.1], [-0.6, 0, 0.7]);
const STICKS = (k: number): Part => P(BOWL, hand(1, [0.05, -0.02 + 0.33 * k, 0.28], [-0.5, -0.5, -0.3], [1, 0, 0], [-0.6, -0.6, 0.1]), { hPitch: 0.1 - 0.36 * k, cPitch: 0.06 - 0.08 * k });
const WIPE: Part = P(BOWL, hand(1, [0.03, 0.06, 0.205], [0, -0.3, 0.9], [1, -0.2, 0], [-0.95, 0.1, 0]), { hYaw: 0.14 });
const THUMB: Part = P(BOWL, hand(1, [0.22, 0.02, 0.42], [-1, 0, 0], [0.8, -0.9, -0.2], [0, 0.1, 1]), { hRoll: -0.1, hPitch: -0.05 });
move("gm-noodle", rock(0.16, 0.25), { bounce: 0.04, hip: 1.1, sink: 0.01 }, [[1, STICKS(0), 0.5], [2, STICKS(1), 0.56], [3, STICKS(0.1), 0.46], [4, STICKS(1), 0.56], [5, STICKS(0.25), 0.46], [5.5, P(STICKS(0.15), { hRoll: 0.06 }), 0.34], [6, P(STICKS(0.25), { hRoll: -0.06 }), 0.34], [7, WIPE, 0.46], [8, THUMB, 0.42]]);
/** both hands in your hair, rubbing, hips wide; then flung open: here I am */
const HAIR = (k: number): Part => P({ hR: [0.115, 0.285 + 0.02 * k, 0.075], hL: [-0.115, 0.285 - 0.02 * k, 0.075] }, palms(-0.9, -0.3, 0.1), fingers(-0.4, 0.8, -0.3), elbows(1, 0.2, 0.05), { hRoll: 0.07 * k, hPitch: 0.04 });
const FLUNG: Part = P(both(0.45, 0.17, 0.1), palms(0, 0.3, 1), fingers(0.9, 0.4, 0), elbows(1, -0.3, -0.3), { hPitch: -0.16, cPitch: -0.1 });
move("gm-hair", WIDE, HIPS, [[1, HAIR(1), 0.5], [1.5, HAIR(-1), 0.34], [2, HAIR(1), 0.34], [2.5, HAIR(-1), 0.34], [3, HAIR(1), 0.34], [3.5, HAIR(-1), 0.34], [4, HAIR(1), 0.34], [4.5, HAIR(-1), 0.34], [5, HAIR(1), 0.34], [5.5, HAIR(-1), 0.34], [6, HAIR(1), 0.34], [7, FLUNG, 0.46], [8, P(FLUNG, { hRoll: 0.08 })]]);
/** hug yourself and sway, turned a little to one side and the other; then let go, arms wide, and a salute (in the video he does it with his back to us, and it looks like two people) */
const HUG = (s: Side): Part => P({ hR: [-0.155, 0.02, 0.155], hL: [0.155, -0.015, 0.20] }, palms(0.2, 0, -1), { qR: [-0.75, 0.6, -0.1], qL: [0.75, 0.6, -0.1] }, elbows(0.6, -1, 0.1), { cRoll: -0.1 * s, hRoll: -0.18 * s, hPitch: 0.06, px: 0.03 * s });
move("gm-hug", [R(0, "step", 0.15, 0, 0.2), L(2, "lean", -0.15), R(4, "lean", 0.15, 0, 0.2), L(5, "lean", -0.15), R(6, "lean", 0.15, 0, 0.2), L(7, "lean", -0.15)], { bounce: 0.03, hip: 1.5, sink: 0.01 }, [[1, HUG(1), 0.5], [2, P(HUG(1), { hPitch: 0.1 })], [3, HUG(-1), 0.7], [4, P(HUG(-1), { hPitch: 0.1 })], [5, HUG(1), 0.5], [6, HUG(-1), 0.5], [7, FLUNG, 0.44], [8, P(hand(1, [0.16, 0.21, 0.13], [-0.2, -0.8, 0.5], [1, 0, 0], [-0.7, 0.6, 0.2]), HIPHAND(-1), { hRoll: -0.1 }), 0.46]], {
  face: (p) => 0.5 * (during(wrap(p), 0, 1.7, 0.4) - during(wrap(p), 2, 3.7, 0.4) + during(wrap(p), 4, 4.8, 0.3) - during(wrap(p), 5, 5.8, 0.3)),
});
/** everybody at once: hop from foot to foot with a knee and a kick, fists in the air */
move("gm-hop", [0, 2, 4, 6].flatMap((b) => [R(b, "knee", 0.08, 0.17, 0.2, 0.34), R(b + 0.5, "step", 0.11), L(b + 1, "kick", -0.24, 0.16, -0.25, 0.22), L(b + 1.5, "step", -0.11)]), { bounce: 0.08, hip: 0.7, sink: 0 }, PUMP(), {
  extra: (p, o) => {
    // (the whole crowd leans back on the last two)
    o.cPitch -= 0.06 * during(wrap(p), 6, 7.8, 0.3);
  },
});
export const GENTLEMAN_ANIMS = D;
