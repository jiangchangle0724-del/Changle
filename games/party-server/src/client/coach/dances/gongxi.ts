// 恭喜发财's steps between its greetings: what the squares dance to it, from 王广成's demonstration (the sweep, hands
// clasped under the chin over quick crossing steps, fists rolled from side to side) and 玫香广场舞's (one arm up, a hand on
// your hip, and along), looked at a quarter of a beat at a time (2027-01-01). Both are to other recordings of the song, so the
// steps are theirs and where they lie is ours; the chorus stays what the singer does in its video: the salute, a thumb
// up, come here and go away, the bow. Sides are the screen's.
import { L, R } from "../footwork";
import { P, both, elbows, fingers, fistInPalm, hand, palms } from "../kit";
import { type Part } from "../pose";
import { routine, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

/** hands crossed at your chest, up over your head, and swept wide open along one long leg; and to the other side */
const CROSSED: Part = P({ hR: [-0.08, -0.02, 0.27], hL: [0.08, -0.05, 0.23] }, palms(0, 0.1, -1), { qR: [-0.8, 0.55, 0.1], qL: [0.8, 0.55, 0.1] }, elbows(1, -0.3, 0), { cPitch: 0.04 });
const OVER: Part = P({ hR: [-0.04, 0.55, 0.1], hL: [0.05, 0.53, 0.06] }, palms(0, 0.2, 1), { qR: [-0.35, 0.94, 0], qL: [0.35, 0.94, 0] }, elbows(1, 0, 0), { hPitch: -0.13, cPitch: -0.05, py: 0.012 });
const SWEPT = (s: Side, k = 0): Part => P(hand(s, [0.48, -0.17 - 0.03 * k, 0.17], [0, 0.3, 1], [0.95, -0.2, -0.3], [0.9, -0.4, 0.2]), hand(flip(s), [0.45, 0.3 + 0.03 * k, -0.01], [0, 0.1, 1], [1, -0.2, -0.3], [0.8, 0.6, -0.05]), { cRoll: 0.17 * s, hRoll: 0.04 * s, hYaw: 0.24 * s, hPitch: -0.03, cYaw: 0.14 * s, px: -0.08 * s, py: -0.07 - 0.01 * k });
move("gx-sweep", [R(0, "step", 0.08), L(1, "step", -0.08), R(2, "heel", 0.44, 0.16, 0.7), R(4, "step", 0.08), L(6, "heel", -0.44, 0.16, -0.7), L(7.4, "step", -0.08)], { bounce: 0.04, hip: 0.6, sink: 0.015 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 4 ? 1 : -1; return [[c, CROSSED, 0.46], [c + 1, OVER, 0.5], [c + 2, SWEPT(s), 0.56], [c + 2.6, SWEPT(s, 1), 0.4], [c + 3.2, SWEPT(s), 0.4]]; }));

/** fist in palm under your chin, your head going from side to side, over quick crossing steps: three to the left and a tap, and back */
const WISHED = (s: Side): Part => P(fistInPalm(0.02 * s, -0.07, 0.31), { hRoll: -0.16 * s, hYaw: 0.06 * s, cRoll: -0.05 * s, hPitch: 0.02 });
move("gx-wish", [R(0, "step", -0.12, 0.13, -0.3), L(1, "step", -0.26, 0, -0.3), R(2, "step", -0.3, 0.13, -0.3), L(3, "touch", -0.44, 0.02, -0.4), L(4, "step", -0.06, 0.13, 0.3), R(5, "step", 0.12, 0, 0.3), L(6, "step", 0.1, 0.14, 0.3), R(7, "touch", 0.28, 0.02, 0.4)], { bounce: 0.06, hip: 1.0, sink: 0.015 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => { const s: Side = c % 2 ? -1 : 1; return [[c, WISHED(s), 0.4], [c + 0.5, P(WISHED(s), fistInPalm(0.01 * s, -0.13, 0.31)), 0.36]]; }));

/** both fists rolled round each other, up at one side of your face for two and then at the other, and you lean after them */
const ROLLED = (s: Side, k: number): Part => P(hand(s, k ? [0.24, 0.13, 0.24] : [0.27, -0.06, 0.28], [-0.7, 0, -0.7], [1, -0.3, 0], [-0.1, 1, 0.1]), hand(flip(s), k ? [-0.13, -0.06, 0.3] : [-0.12, 0.09, 0.27], [-0.2, -0.3, -0.9], [1, 0.1, 0], [-0.97, 0.1, 0.1]), { cYaw: 0.12 * s, cRoll: -0.12 * s, hRoll: -0.1 * s, hYaw: 0.08 * s, px: 0.04 * s });
move("gx-roll", [R(0, "step", 0.22, 0, 0.3), L(1, "touch", 0.06, 0.06, 0.2), L(2, "step", -0.2, 0, -0.3), R(3, "touch", -0.05, 0.06, -0.2), R(4, "step", 0.2, 0, 0.3), L(5, "touch", 0.06, 0.06, 0.2), L(6, "step", -0.2, 0, -0.3), R(7, "touch", -0.05, 0.06, -0.2)], { bounce: 0.055, hip: 1.0, sink: 0.015 }, [1, 3, 5, 7].flatMap((c, i): Hit[] => { const s: Side = i % 2 ? -1 : 1; return [[c, ROLLED(s, 1), 0.44], [c + 0.5, ROLLED(s, 0), 0.34], [c + 1, ROLLED(s, 1), 0.34], [c + 1.5, ROLLED(s, 0), 0.34]]; }));

/** one arm up in a long slant, a hand on your hip, and along: side, together, side, tap; and back with the other */
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const LOOKED = (s: Side, k = 0): Part => P(hand(s, [0.37 + 0.03 * k, 0.46 - 0.03 * k, 0.05], [0, -0.5, 0.85], [1, -0.1, -0.3], [0.8, 0.55 - 0.5 * k, 0]), HIPHAND(flip(s)), { cRoll: 0.09 * s, hYaw: -0.34 * s, hPitch: -0.1, hRoll: -0.04 * s, cYaw: -0.06 * s });
move("gx-along", [R(0, "step", 0.22, 0, 0.3), L(1, "step", 0.04, 0), R(2, "step", 0.36, 0, 0.3), L(3, "touch", 0.18, 0.03), L(4, "step", -0.04, 0, -0.3), R(5, "step", 0.12, 0), L(6, "step", -0.2, 0, -0.3), R(7, "touch", -0.02, 0.03)], { bounce: 0.05, hip: 1.1, sink: 0.012 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 4 ? -1 : 1; return [[c, LOOKED(s), 0.55, P(hand(s, [0.24, 0.14, 0.24], [-0.2, 0, 1], [1, -0.5, 0], [0, 1, 0.1]), HIPHAND(flip(s)))], [c + 1, LOOKED(s, 1), 0.4], [c + 2, LOOKED(s), 0.4], [c + 3, LOOKED(s, 1), 0.4]]; }));

export const GONGXI_ANIMS = D;
