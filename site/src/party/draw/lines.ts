import { BRUSHES } from "../../components/plateLabels";
import { INK_COLORS, INK_ERASER } from "../../shared/protocol";
import { ERASER, GRID, INK_MOST, packKeys, readKeys, type Keys } from "../../shared/inkCode";
import { eraserWidth } from "./ink";
import { away2, trace } from "./neon/curve";
import type { Ink } from "./Replay";

/*
 * A drawing of 你画我猜 told in as few points as it can be, for a link (friend/link.ts) or on its way round the table
 * (传画, pass/): of the hundreds of points a finger leaves only those are kept that a curve through them needs to stay
 * within a hair of the line. How the points are written down is in shared/inkCode.ts.
 */

/* ------------------------------------------------------------ a line through few points */

/** as far apart as the points of the finished line are (board widths) */
const STEP = 0.012;
/** it turns more sharply than this (a cosine) at a point: that is a corner, and everywhere else the line is one curve */
const CORNER = 0.5;

/** Which way the curve goes at point `i` on its way to the one beside it, `j` (null: a corner, or the line's end). */
function lean(k: readonly number[], i: number, j: number): [number, number] | null {
  const o = 2 * i - j;
  if (o < 0 || 2 * o >= k.length) return null;
  const [dx, dy] = [k[2 * j] - k[2 * i], k[2 * j + 1] - k[2 * i + 1]];
  const [bx, by] = [k[2 * i] - k[2 * o], k[2 * i + 1] - k[2 * o + 1]];
  const d = Math.hypot(dx, dy);
  const b = Math.hypot(bx, by);
  if (!(dx * bx + dy * by > CORNER * d * b)) return null;
  const t = Math.sqrt(d);
  const s = Math.sqrt(b);
  return [dx + t * (bx / s - (dx + bx) / (s + t)), dy + t * (by / s - (dy + by) / (s + t))];
}

/** The line from the `i`th of its points to the next, without the first (x, y, x, y…). */
function piece(k: readonly number[], i: number): number[] {
  const [x, y] = [k[2 * i], k[2 * i + 1]];
  const [dx, dy] = [k[2 * i + 2] - x, k[2 * i + 3] - y];
  const back = lean(k, i + 1, i);
  const a = lean(k, i, i + 1) ?? (back ? [1.5 * dx + back[0] / 2, 1.5 * dy + back[1] / 2] : [dx, dy]);
  const b = back ? [-back[0], -back[1]] : [1.5 * dx - a[0] / 2, 1.5 * dy - a[1] / 2];
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / STEP));
  const out: number[] = [];
  for (let j = 1; j <= n; j++) {
    const u = j / n;
    const [u2, u3] = [u * u, u * u * u];
    const [p, q, r] = [u3 - 2 * u2 + u, 3 * u2 - 2 * u3, u3 - u2];
    out.push(x + p * a[0] + q * dx + r * b[0], y + p * a[1] + q * dy + r * b[1]);
  }
  return out;
}

/** The whole line through its points. */
export function through(k: readonly number[]): number[] {
  const out = [k[0], k[1]];
  for (let i = 0; 2 * i + 2 < k.length; i++) out.push(...piece(k, i));
  return out;
}

/** how far (x, y) is from a line, squared */
function off2(x: number, y: number, v: readonly number[], from = 0, to = v.length / 2 - 1): number {
  let best = Infinity;
  for (let i = from; i < to; i++) best = Math.min(best, away2(x, y, v[2 * i], v[2 * i + 1], v[2 * i + 2], v[2 * i + 3]));
  return best;
}

/** The few points of a line that the curve through them needs, to stay within `off` of it (in steps of the grid). */
function few(p: readonly number[], off: number): number[] {
  const v = trace(p);
  const last = v.length / 2 - 1;
  // (a circle that was made true may reach over the board's edge)
  const step = (n: number) => Math.max(-GRID / 2, Math.min(1.5 * GRID, Math.round(n * GRID)));
  const onGrid = (at: readonly number[]) => at.flatMap((i) => [step(v[2 * i]), step(v[2 * i + 1])]);
  /** the places where the curve through these strays too far */
  const strays = (at: readonly number[]): number[] => {
    const k = onGrid(at).map((n) => n / GRID);
    return at.slice(1).flatMap((to, s) => {
      const from = at[s];
      if (to - from < 2) return [];
      const c = [k[2 * s], k[2 * s + 1], ...piece(k, s)];
      let far = off * off;
      let where = -1;
      for (let i = from + 1; i < to; i++) {
        const d = off2(v[2 * i], v[2 * i + 1], c);
        if (d > far) [far, where] = [d, i];
      }
      // (and the other way round: the curve makes no loop of its own)
      if (where < 0) for (let i = 0; i < c.length; i += 2) if (off2(c[i], c[i + 1], v, from, to) > 2 * off * off) where = (from + to) >> 1;
      return where < 0 ? [] : [where];
    });
  };
  let at = last ? [0, last] : [0];
  for (let more = strays(at); more.length; more = strays(at)) at = [...at, ...more].sort((a, b) => a - b);
  // (points found early may not be needed now that others are there)
  for (let i = at.length - 2; i > 0; i--) {
    const less = at.filter((_, j) => j !== i);
    if (!strays(less).length) at = less;
  }
  return onGrid(at);
}

/* ------------------------------------------------------------ lines and their pens */

const channel = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
/** the ink nearest to a color (a drawing kept from before an ink changed) */
const nearest = (c: string) => {
  const far = INK_COLORS.map((k) => [0, 1, 2].reduce((sum, i) => sum + (channel(k, i) - channel(c, i)) ** 2, 0));
  return Math.max(0, far.indexOf(Math.min(...far)));
};
const widths = (eraser: boolean) => (eraser ? BRUSHES.map(eraserWidth) : BRUSHES);

/** how far from the line as it was drawn (board widths): a pixel and a half of a phone's, and what is tried for a drawing that comes to too many letters */
export const OFF = [0.0045, 0.008, 0.014, 0.025];

const told = new WeakMap<Ink, Keys>();
/** A line as its pen and the few points it needs, `off` from the line as it was drawn. (A drawing is packed many times while it grows, and a line that's done stays as it is.) */
export function keysOf(l: Ink, off: number): Keys {
  if (off !== OFF[0]) return keyed(l, off);
  let k = told.get(l);
  if (!k) told.set(l, (k = keyed(l, off)));
  return k;
}
function keyed(l: Ink, off: number): Keys {
  const eraser = l.c === INK_ERASER;
  const c = eraser ? ERASER : INK_COLORS.indexOf(l.c) >= 0 ? INK_COLORS.indexOf(l.c) : nearest(l.c);
  const wide = widths(eraser).map((w) => Math.abs(w - l.w));
  return { c, w: wide.indexOf(Math.min(...wide)), k: few(l.p, off) };
}

/** ...and back: the line through them. */
export const inkOf = ({ c, w, k }: Keys): Ink => ({ c: c === ERASER ? INK_ERASER : INK_COLORS[c], w: widths(c === ERASER)[w], p: through(k.map((n) => n / GRID)) });

/* ------------------------------------------------------------ a drawing by itself */

/** A whole drawing as letters, however much there is of it: told roughly if it has to be, and as a last resort without its last lines. "": nothing drawn. */
export function packLines(lines: readonly Ink[]): string {
  const drawn = lines.filter((l) => l.p.length >= 2);
  if (!drawn.length) return "";
  for (const off of OFF) {
    const s = packKeys(drawn.map((l) => keysOf(l, off)));
    if (s.length <= INK_MOST) return s;
  }
  const rough = drawn.map((l) => keysOf(l, OFF[OFF.length - 1]));
  let n = rough.length - 1;
  while (n > 1 && packKeys(rough.slice(0, n)).length > INK_MOST) n = Math.floor(n * 0.85);
  return packKeys(rough.slice(0, Math.max(1, n)));
}

const read = new Map<string, readonly Ink[]>();
/** The drawing its letters stand for (the same one each time it is asked for); nothing, when they stand for none. */
export function linesOf(code: string | undefined): readonly Ink[] {
  if (!code) return [];
  const has = read.get(code);
  if (has) return has;
  const lines = (readKeys(code) ?? []).map(inkOf);
  if (read.size > 80) read.delete(read.keys().next().value!);
  read.set(code, lines);
  return lines;
}
