// 空投 on a screen (room/drop.ts has the fall itself): how big what falls is drawn on a screen of a given size, where that
// is in px, and how near a finger has to come. Plain sums: the 3D layer draws the parcels by them (rain.ts), and the page
// knows by the same ones which of them is under a finger (ui/Drop.tsx), without the layer's own code in its download.
import { BIG, along, placeAt, type DropLook, type Falling } from "../../room/drop";

/** A parcel under its parachute, a red envelope, and the big one of each: half as wide and half as high as they're drawn (px,
 * at a phone's size). */
export const HALF: Record<DropLook, [w: number, h: number]> = { air: [44, 57], red: [31, 45] };
/** Their pictures (scripts/toys/drop.ts) are this much wider and higher all round than that, so that nothing is cut off. */
export const ROOM = 1.1;
const BIG_BY: Record<DropLook, number> = { air: 1.55, red: 2 };
/** A finger this far outside it still has it (px). */
const SLOP = 13;

export const RAIN = {
  /** One that's caught swells and is gone, in so long (ms). */
  pop: 210,
  /** Its coins: how many come out of a parcel and of the big one; one leaves so long after the last, and takes so long
   * to where the money's counted (ms). */
  coins: 3,
  bigCoins: 16,
  each: 38,
  air: 540,
  /** A knock on the big one shakes it for so long (ms). */
  shake: 420,
  /** The plane is over this screen from … to … before the first parcel sets out (ms). */
  plane: [2250, 350],
} as const;

/** How much bigger than on a phone things are drawn on a screen this big. */
export const sizeOn = (w: number, h: number): number => Math.max(0.72, Math.min(1.7, Math.sqrt(w * h) / Math.sqrt(390 * 844)));

export interface Spot {
  /** Its middle (px), how far it leans (degrees), and how big it is (1: as made). */
  x: number;
  y: number;
  lean: number;
  s: number;
  /** How near to you (0 to 1), and how far down it has come (0 to 1). */
  near: number;
  k: number;
}

/** Where number `i` of a fall is on a screen `w` by `h`, `t` ms into it; null when it isn't there. */
export function spotOf(fall: readonly Falling[], i: number, t: number, w: number, h: number, look: DropLook, still = false): Spot | null {
  const f = fall[i];
  const p = placeAt(f, t, still);
  if (!p) return null;
  const s = sizeOn(w, h) * (i === BIG ? BIG_BY[look] : 0.78 + 0.28 * f.near);
  // (never so far to a side that a finger can't get at it)
  const edge = Math.min(w / 2, HALF[look][0] * s * 0.8);
  return { x: Math.max(edge, Math.min(w - edge, p.x * w)), y: p.y * h, lean: p.lean, s, near: f.near, k: along(f, t) };
}

/** Which of them a finger at (`x`, `y`) has, or -1: the one it's most in the middle of, and of two, the nearer. `gone`: caught already. */
export function under(fall: readonly Falling[], x: number, y: number, t: number, w: number, h: number, look: DropLook, gone: (i: number) => boolean, still = false): number {
  let best = -1;
  let least = 1;
  fall.forEach((_, i) => {
    if (gone(i)) return;
    const p = spotOf(fall, i, t, w, h, look, still);
    if (!p) return;
    const [hw, hh] = HALF[look];
    const far = Math.max(Math.abs(x - p.x) / (hw * p.s + SLOP), Math.abs(y - p.y) / (hh * p.s + SLOP)) - 0.12 * p.near;
    if (far < least) {
      least = far;
      best = i;
    }
  });
  return best;
}

/** What the page tells the layer of a drop, each frame (ui/stage3d.ts). */
export interface RainIn {
  /** One drop: another number is another. */
  key: number;
  fall: readonly Falling[];
  look: DropLook;
  /** Ms into the fall (before it: below zero). */
  t: number;
  /** It's on its way out: since when (ms), or null. */
  leaving: number | null;
  /** Knocks on the big one: how many, and when the last was (ms into the fall). */
  knocks: { n: number; t: number };
  /** What has been caught, here (gone with it) or on another phone (`stays`: it falls on): when (ms into the fall), and where its coins go (px). */
  bursts: readonly { i: number; t: number; to: { x: number; y: number }; stays?: boolean; color?: string }[];
}
