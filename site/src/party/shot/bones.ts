import { SHOT_POSES } from "../../shared/shot/poses";

/*
 * The body under a big head, on a board 100 wide and 120 tall: joints from the pose's angles (shared/shot/poses.ts,
 * 0 straight down, 90 to the right of the picture), as the freeze poses have them (party/freeze/poses.tsx), only
 * shorter in the back and longer in the arms, so that a hand still gets round that head.
 */
export type P = readonly [number, number];
const R = Math.PI / 180;
const at = ([x, y]: P, a: number, len: number): P => [x + Math.sin(a * R) * len, y + Math.cos(a * R) * len];
const LEGS = { ll: [-8, -3], rl: [8, 3] } as const;
/** how wide the head is, on that board */
export const HEAD = 31;
/** the drawing's edges: hats go over the board, a lunge out of it */
export const VIEW = { x: -10, y: -14, w: 120, h: 140 };

/** Where the hand of an arm that ends at the pictogram's little head goes on a big one: to its edge, the same way out of it. Null: it doesn't. */
function onHead(from: P, [a, b]: readonly [number, number], reach: number, head0: P, head: P): P | null {
  const end = at(at(from, a, 18 * reach), b, 17 * reach);
  const [dx, dy] = [end[0] - head0[0], end[1] - head0[1]];
  const far = Math.hypot(dx, dy);
  if (far > 14 || far < 1) return null;
  const [ux, uy] = [dx / far, dy / far];
  const edge = Math.min(HEAD * 0.6, HEAD / 2 / Math.max(Math.abs(ux), Math.abs(uy))) + 1;
  return [head[0] + ux * edge, head[1] + uy * edge];
}
/** The elbow between two points, on the outside. */
function elbow(from: P, to: P, l1: number, l2: number, side: number): P[] {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const [ux, uy] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const both = [1, -1].map((k): P => [from[0] + ux * along - uy * off * k, from[1] + uy * along + ux * off * k]);
  return [from, both[0][0] * side > both[1][0] * side ? both[0] : both[1], [from[0] + ux * d, from[1] + uy * d]];
}

export function bones(pose: number) {
  const p = SHOT_POSES[pose] ?? SHOT_POSES[SHOT_POSES.length - 1];
  const hip: P = [50, 80 + (p.drop ?? 0)];
  const up = 180 - (p.lean ?? 0);
  const neck = at(hip, up, 26);
  const shoulder = at(hip, up, 21);
  const long = (p.reach ?? 1) * 1.16;
  const limb = (from: P, [a, b]: readonly [number, number], l1: number, l2: number): P[] => {
    const mid = at(from, a, l1);
    return [from, mid, at(mid, b, l2)];
  };
  const head = at(neck, up, 13);
  // (the same body as party/freeze/poses.tsx draws it, to see where its hands are)
  const hip0: P = [50, 70 + (p.drop ?? 0)];
  const shoulder0 = at(hip0, up, 28);
  const arm = (side: 1 | -1, way: readonly [number, number]): P[] => {
    const from = at(shoulder, up - 90 * side, 8);
    const hand = onHead(at(shoulder0, up - 90 * side, 7), way, p.reach ?? 1, at(hip0, up, 44), head);
    return hand ? elbow(from, hand, 17.5 * long, 17 * long, side) : limb(from, way, 17.5 * long, 17 * long);
  };
  return {
    lean: p.lean ?? 0,
    head,
    torso: [hip, at(hip, up, 21)] as P[],
    arms: [arm(-1, p.la), arm(1, p.ra)],
    legs: [limb([hip[0] - 5, hip[1]], p.ll ?? LEGS.ll, 18, 18), limb([hip[0] + 5, hip[1]], p.rl ?? LEGS.rl, 18, 18)],
  };
}
