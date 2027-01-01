// 团团圆圆, the New Year's big circle and a hug. (The New Year songs' other moves are in dances/newyear.ts since 2027-01-01, full
// size; src/shared/songmoves.ts names them all.) Written like songmoves.ts: `p` is the beat position in the move's 8-count
// (0 is count 1). Sides are the players': R is their right, the screen's right (+x); the coach is their mirror.
import { P, both, elbows, feet, fingers, hand, palms, type MoveAnim } from "./kit";
import { BASE, keys, type Part } from "./pose";
import { onFeet } from "./songfeet";

const S: Record<string, MoveAnim> = {};

// ---------- 团团圆圆: the arms drawing a big circle up over the head, then a hug

// (the left arm over the right, as in the hug it comes out of: changing over on the way made a hand jump)
const LOW_X: Part = P({ hR: [-0.05, -0.42, 0.17], hL: [0.05, -0.4, 0.26], pR: [0, 0, 1], pL: [0, 0, 1], eR: [0.8, -0.4, -0.4], eL: [-0.8, -0.4, -0.4] }, feet(0.14));
const SIDES: Part = P(both(0.54, 0, 0.08), palms(0, -0.2, 1), elbows(1, -0.2, -0.3), feet(0.14));
const RING: Part = P({ hR: [0.04, 0.48, 0.14], hL: [-0.04, 0.48, 0.14], pR: [-1, 0, 0], pL: [1, 0, 0], eR: [1, 0.3, -0.2], eL: [-1, 0.3, -0.2] }, feet(0.14), { hPitch: -0.1 });
// (one arm over the other, each hand on the other arm)
const HUG: Part = P({ hR: [-0.11, -0.13, 0.19], hL: [0.11, -0.06, 0.28], pR: [-0.2, 0, -1], pL: [0.2, 0, -1], qR: [-0.93, 0.35, -0.1], qL: [0.93, 0.35, -0.1], eR: [0.55, -1, 0.2], eL: [-0.55, -1, 0.2] }, feet(0.12), { hRoll: 0.12, py: -0.02 });
S["ny-circle"] = {
  len: 8,
  groove: 0.4,
  pose: keys(BASE, 8, [
    [0, LOW_X],
    [2, SIDES],
    [3.6, RING],
    [4.2, P(RING, { px: 0.05, roll: -0.05 })],
    [5.2, P(RING, { px: -0.05, roll: 0.05 })],
    [6, RING],
    // (down past the face with the arms open, then round yourself)
    [6.5, P(both(0.34, 0.14, 0.34), palms(-0.7, 0, -0.7), fingers(-0.2, 0.7, 0.7), elbows(1, -0.5, -0.1), feet(0.13), { hPitch: -0.04 })],
    // (the right arm first, and the left over it)
    [6.75, P(HUG, hand(-1, [0.3, 0.02, 0.38], [-0.3, 0, -0.9], [0.8, -0.8, 0.1]))],
    [7.05, HUG],
    [7.6, HUG],
  ]),
};

export const NY_ANIMS: Record<string, MoveAnim> = onFeet(S);
