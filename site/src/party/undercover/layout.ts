/**
 * 谁是卧底 · where everything stands: the table, the ring of people round it, the line-up, the lamp.
 * Only arithmetic, so the tests can check that nobody is off the screen or on top of anybody.
 *
 * The pictures (scripts/art/undercover.py) look down at the table by 30 degrees from EYE rings away;
 * a point on it lands on the screen by the same sums here. Lengths come in rings (the circle people
 * stand on is one) and in units (a 团子 is 1.18 of them wide).
 */
export const EYE = 3.2;
export const LOOK_DOWN = Math.PI / 6;
const FLAT = Math.cos(LOOK_DOWN);
const TALL = Math.sin(LOOK_DOWN);
/** the little stage in the middle: how high it stands, in rings */
export const HUB_UP = 0.085;
/** a 团子's body across, in units */
export const BODY = 1.18;
/** from its feet to the top of its head as drawn, and to the top of the tallest hat, in units */
export const HEAD = 1.2;
export const HAT = 1.62;

/** A point on the table: `angle` from the front to the right (against the clock, seen from above); `r` in rings; `k`: how much bigger than in the middle. */
export function onTable(angle: number, r = 1): { x: number; y: number; k: number; near: number } {
  const near = r * Math.cos(angle);
  const k = EYE / (EYE - near * FLAT);
  return { x: r * Math.sin(angle) * k, y: near * TALL * k, k, near };
}

/** People online, whose order goes with the clock, for the ring here, which goes against it: then whoever is on your left in the room (报数: online/table/Count.tsx) is on your left on the screen. */
export const asTheySit = <P>(people: readonly P[]): P[] => [...people.slice(0, 1), ...people.slice(1).reverse()];

/** The other way: which angle of the table is under a point of the screen (in rings from its middle). */
export function angleAt(x: number, y: number): { angle: number; r: number } {
  const v = (y * EYE) / (TALL * EYE + FLAT * y);
  const u = (x * (EYE - FLAT * v)) / EYE;
  return { angle: Math.atan2(u, v), r: Math.hypot(u, v) };
}

/** How wide a 团子 is level with the middle, on a table whose ring is 150px: fewer people, bigger people. */
const WIDTH: [number, number][] = [[4, 84], [5, 79], [6, 74], [7, 69], [8, 65], [9, 61], [10, 57], [12, 51], [15, 44], [20, 36]];
export function bodyWidth(n: number): number {
  if (n <= WIDTH[0][0]) return WIDTH[0][1];
  for (let i = 1; i < WIDTH.length; i++) {
    const [b, w] = WIDTH[i];
    if (n > b) continue;
    const [a, v] = WIDTH[i - 1];
    return v + ((w - v) * (n - a)) / (b - a);
  }
  return WIDTH[WIDTH.length - 1][1];
}

/** The part of the screen the picture may use: the whole of it, less the top bar, the words and buttons, and a column at a side. */
export type Frame = { w: number; h: number; top: number; bottom: number; left: number; right: number };

/** Wider than it is tall: a TV, a laptop, a phone on its side. */
export const isWide = (f: { w: number; h: number }) => f.w > f.h * 1.05;

export type Room = {
  /** one ring in px, the middle of the table on the screen, and one unit in px level with that middle */
  R: number;
  cx: number;
  cy: number;
  unit: number;
  /** wider than tall: the wide picture of the room, more people in a row */
  wide: boolean;
};

/** Over the middle of the table there's a lamp to fit in, under it the near edge and the thickness of its rim. */
const ABOVE = 1.52;
const BELOW = 1.26;

export function room(f: Frame, n: number): Room {
  const w = Math.max(1, f.w - f.left - f.right);
  const h = Math.max(1, f.h - f.top - f.bottom);
  const wide = isWide(f);
  // whoever is going by the side is the furthest out: as big a ring as keeps them on the screen
  const reach = 1.039 + (1.09 * bodyWidth(n)) / 300;
  const R = Math.max(40, Math.min(wide ? w * 0.33 : (w / 2 - 2) / reach, h / (ABOVE + BELOW), wide ? f.h * 0.36 : 230));
  const spare = Math.max(0, h - R * (ABOVE + BELOW));
  return { R, cx: f.left + w / 2, cy: f.top + spare * 0.5 + R * ABOVE, unit: ((bodyWidth(n) / BODY) * R) / 150, wide };
}

export type Spot = { x: number; y: number; s: number };

/**
 * A line-up of `n`: rows of people facing us, as big as fits. Points are on the screen, at their
 * feet; `label` px are kept free under each for the name, `head` px over each for a hat or a count.
 */
export function lineup(f: Frame, n: number, opts: { label?: number; gap?: number; max?: number; head?: number } = {}): { spots: Spot[]; cols: number; rows: number; /** px from one to the next */ across: number } {
  const { label = 30, gap = 6, max = 118, head = 0 } = opts;
  const w = Math.max(1, f.w - f.left - f.right);
  const h = Math.max(1, f.h - f.top - f.bottom);
  if (n <= 0) return { spots: [], cols: 0, rows: 0, across: w };
  let best = { s: -1e9, cols: 1, rows: n };
  for (let cols = 1; cols <= Math.min(n, n > 15 ? 10 : 8); cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min(max / BODY, (w / cols - gap) / (BODY * 1.24), (h / rows - label - head - gap) / HAT);
    // shoulder to shoulder looks more like a line-up than a column does: a little bigger isn't worth it
    // (no room for any of them, as with twenty over a list on a phone: the way they come nearest to it)
    const score = s > 0 ? s * (cols >= rows ? 1.2 : 1) : s;
    if (score > best.s + Math.abs(best.s) * 0.001) best = { s: score, cols, rows };
  }
  const { cols, rows } = best;
  const s = Math.max(12, Math.min(max / BODY, (w / cols - gap) / (BODY * 1.24), (h / rows - label - head - gap) / HAT));
  // rows no further apart than they need be, so a few people stand together in the middle
  const across = Math.min(w / cols, s * BODY * 1.62);
  const down = Math.min(h / rows, s * HAT + label + head + gap * 4);
  const spots: Spot[] = [];
  const top = f.top + (h - down * rows) / 2;
  // nobody stands alone in a last row: the rows are as even as they come, the middle ones the longer
  const each = Math.floor(n / rows);
  const extra = n - each * rows;
  const first = Math.floor((rows - extra) / 2);
  for (let row = 0; row < rows; row++) {
    const inRow = each + (row >= first && row < first + extra ? 1 : 0);
    for (let col = 0; col < inRow; col++) spots.push({ x: f.left + w / 2 + (col - (inRow - 1) / 2) * across, y: top + (row + 1) * down - label - gap, s });
  }
  return { spots, cols, rows, across };
}

/** The shortest way round from one angle to another. */
export const shortest = (from: number, to: number) => {
  const d = (to - from) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
};
