/*
 * The phone is the glass: how beer lies in it when it is tipped, and how much of it stays in. Only
 * sums, no clock and no screen: table.ts asks how much the glass still holds, held like this, and
 * world.ts is told where the surface is.
 *
 * The glass is the screen itself, and its mouth is one edge of it: the one that was on top when the
 * glass was handed over (the phone may turn its picture round while it is being tipped; the mouth stays
 * where it is on the phone). Half the screen's height is 1, half its width is `wide`; directions are
 * the screen's own, x to the right and y up.
 */

export type Vec = { x: number; y: number };

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};
const RAD = Math.PI / 180;

/** Which edge is the mouth, `turn` degrees round (counter-clockwise) from the top. */
export function mouthAt(turn: number): Vec {
  const q = ((Math.round(turn / 90) % 4) + 4) % 4;
  return [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }][q];
}

/** A direction of the phone's own (x to its right edge, y to its top) on a screen turned round by `turn` degrees. */
export function onScreen(x: number, y: number, turn: number): Vec {
  const c = Math.cos(turn * RAD);
  const s = Math.sin(turn * RAD);
  return { x: x * c - y * s, y: x * s + y * c };
}

/** How much of the glass lies below a level line `at` along `up` (0 to 1). */
export function below(at: number, up: Vec, wide: number): number {
  const a = wide * Math.abs(up.x);
  const b = Math.abs(up.y);
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  if (at <= -big - small) return 0;
  if (at >= big + small) return 1;
  if (Math.abs(at) <= big - small) return 0.5 + at / (2 * big);
  // (only a corner of it is under, or over)
  const corner = (big + small - Math.abs(at)) ** 2 / (8 * big * small);
  return at < 0 ? corner : 1 - corner;
}

/** The other way round: where the surface of this much beer lies along `up`. */
export function surface(full: number, up: Vec, wide: number): number {
  const a = wide * Math.abs(up.x);
  const b = Math.abs(up.y);
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const f = clamp(full);
  const corner = small / (2 * big);
  if (f >= corner && f <= 1 - corner) return 2 * big * (f - 0.5);
  const at = big + small - Math.sqrt(8 * big * small * Math.min(f, 1 - f));
  return f < 0.5 ? -at : at;
}

/** From the middle of the glass to its mouth, and to its side. */
const size = (mouth: Vec, wide: number) => (mouth.x ? { along: wide, across: 1 } : { along: 1, across: wide });

/**
 * How the glass is held, from which way the phone says is up (screen axes, z out of the screen): which
 * way is up in the picture, and how far the screen has come over towards the floor, the mouth with it
 * (0 while it stands or lies on its back). Lying on a table it has no up of its own: it counts as standing.
 */
export function heldAs(x: number, y: number, z: number, mouth: Vec): { up: Vec; over: number } {
  const s = Math.hypot(x, y);
  const sure = smooth((s - 0.17) / 0.25);
  const ux = (s ? (x / s) * sure : 0) + mouth.x * (1 - sure);
  const uy = (s ? (y / s) * sure : 0) + mouth.y * (1 - sure);
  const n = Math.hypot(ux, uy) || 1;
  // (a real glass would have to come all the way over; an arm shouldn't have to)
  return { up: { x: ux / n, y: uy / n }, over: (Math.max(0, -z) / Math.max(0.2, s)) * 1.5 };
}

/** How far it is tipped from standing, in degrees, with the phone's right side going down (its left side: below 0). */
export const tipOf = (up: Vec, mouth: Vec) => Math.atan2(mouth.x * up.y - mouth.y * up.x, mouth.x * up.x + mouth.y * up.y) / RAD;

/** And back: which way is up in a glass that stands tipped like that. */
export function upAt(tip: number, mouth: Vec): Vec {
  const c = Math.cos(tip * RAD);
  const s = Math.sin(tip * RAD);
  return { x: mouth.x * c - mouth.y * s, y: mouth.y * c + mouth.x * s };
}

/** How much stays in a glass held like this: more than that runs out over its mouth. */
export function holds(up: Vec, mouth: Vec, wide: number, over = 0): number {
  const { along, across } = size(mouth, wide);
  const lowest = along * (mouth.x * up.x + mouth.y * up.y) - across * Math.abs(mouth.x * up.y - mouth.y * up.x);
  // (a little less than there is room for: the last of it runs out before the arm is quite level)
  return clamp(below(lowest - over * across, up, wide) * 1.08 - 0.08);
}

/** How far such a glass has to be tipped for this much of it to be at its lip, in degrees. */
export function needs(full: number, wide: number): number {
  const top = { x: 0, y: 1 };
  let [a, b] = [0, 100];
  for (let i = 0; i < 12; i++) {
    const c = (a + b) / 2;
    if (holds(upAt(c, top), top, wide) > full) a = c;
    else b = c;
  }
  return b;
}

/** Where it runs out: the lower corner of the mouth; upright, its middle. */
export function spout(up: Vec, mouth: Vec, wide: number): Vec {
  const { along, across } = size(mouth, wide);
  const lean = clamp((mouth.x * up.y - mouth.y * up.x) * 5, -1, 1) * across;
  return { x: mouth.x * along + mouth.y * lean, y: mouth.y * along - mouth.x * lean };
}

/** How many sips are still to go, of `total` for `all` of it (never none while there is some). */
export const sipsLeft = (left: number, all: number, total: number) => (left <= 0 ? 0 : Math.max(1, Math.ceil((left / Math.max(1e-6, all)) * total - 0.12)));
