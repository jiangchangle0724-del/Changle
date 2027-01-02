// Where the board stands on a player's own screen. The table fills the whole screen (its 3D picture is
// drawn edge to edge) and what the page has to say floats over it: the teams along the top, what to do
// at the bottom (or, on a screen wider than it is tall, on the right). So the board is a square of its
// own inside the screen: as big as the whole of it, leaning back, fits the part those leave free, and in
// the middle of that part. Its map (ui/mapView.ts) then looks at the middle of what's free at the
// moment: a card or a sheet coming up moves the view over, never the square.
//
// Pure sums, so the tests can have them; ui/Board.tsx measures the page (`useHud`).

/** How much of each side of the screen is taken (px). */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** The board's square on the screen (px): how wide, and where its top left corner is. */
export interface Frame {
  size: number;
  x: number;
  y: number;
}
/** The part of the screen left free (px): its middle, and how big it is. */
export interface Free {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How tall the whole board shows, leaning back as it rests, of its square's width (ui/Ride.tsx leanFit at
 * LEAN.table3d: 0.68, and a little air). */
export const TALL = 0.7;
/** The least of the screen that counts as free, whatever is up over it (px): a view needs a middle. */
const LEAST = 120;

/** What's left of a screen `w` by `h` once `i` is taken off its sides. (Whole px: the 3D layer reads the
 * page's own numbers, which the browser rounds.) */
export function freeOf(w: number, h: number, i: Insets): Free {
  const fw = Math.max(LEAST, w - i.left - i.right);
  const fh = Math.max(LEAST, h - i.top - i.bottom);
  return { x: Math.round(i.left + fw / 2), y: Math.round(i.top + fh / 2), w: fw, h: fh };
}

/** The board's square on a screen `w` by `h`, with `rest` taken off its sides while nothing else is up. */
export function frameOf(w: number, h: number, rest: Insets): Frame {
  const f = freeOf(w, h, rest);
  const size = 2 * Math.max(60, Math.floor(Math.min(f.w, f.h / TALL) / 2));
  return { size, x: f.x - size / 2, y: f.y - size / 2 };
}

/** The baggage carousel's cases across (world3d/claim.ts), and with what comes up out of them, of the board's width: a
 * phone's map comes as near as shows them all in what's free of the screen, so each is as big under a finger as
 * can be. (`tv`: the big screen's, whose board is big already.) */
export const CLAIM_FIT = { across: 0.53, up: 0.46, most: 2.6, tv: 1.32 };
export const claimZoom = (size: number, free: { w: number; h: number }): number =>
  Math.max(1, Math.min(CLAIM_FIT.most, free.w / (CLAIM_FIT.across * size), free.h / (CLAIM_FIT.up * size)));

/** How far past where the board's edge meets the free part's edge the view may go (board units), once
 * the map is bigger than its square: a token near the rim then stands well inside the screen, the table
 * beyond the board in sight. */
const SLACK = 90;

/**
 * How far from the board's middle the view's own middle may be (board units each way), at zoom `z` with
 * `free` of the screen to show it in: none where all of the board shows. `tall`: how tall the board shows
 * of its width (a flat board 1, one leaning back less).
 */
export function reach(z: number, size: number, free: { w: number; h: number }, tall: number): { x: number; y: number } {
  const k = (z * size) / 1000;
  const slack = SLACK * Math.min(1, Math.max(0, (z - 1) / 0.5));
  return { x: Math.max(0, 500 - free.w / 2 / k) + slack, y: Math.max(0, 500 * tall - free.h / 2 / k) + slack };
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** The view's middle, kept within its reach. */
export const hold = (x: number, y: number, r: { x: number; y: number }): [number, number] => [clamp(x, -r.x, r.x), clamp(y, -r.y, r.y)];

/** A finger dragging past the reach: the map goes along less and less, as something on a spring does. */
export function soft(c: number, lim: number): number {
  const over = Math.abs(c) - lim;
  if (over <= 0) return c;
  const give = 190;
  return Math.sign(c) * (lim + (over * give * 0.55) / (give + 0.55 * over));
}
