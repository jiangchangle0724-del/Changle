import { BRUSHES } from "../../../components/plateLabels";
import { EYE_WORDS } from "../../../data/drawEye";
import { DRAW_WORDS } from "../../../data/drawGuess";
import type { T } from "../../../i18n";
import { INK_COLORS, INK_ERASER } from "../../../shared/protocol";
import { eraserWidth } from "../ink";
import { away2, trace } from "../neon/curve";
import type { Ink } from "../Replay";

/*
 * 画给朋友猜 (你画我猜): a drawing sent as a link, for a friend to guess. The whole drawing is in the address
 * and nothing is kept anywhere:
 *
 *   changle.ca/g/draw-and-guess/guess?c=<letters>
 *
 * Six bits a letter (A-Z a-z 0-9 - _), the last two a check of the rest, so a link that lost its end says so:
 *
 *   3 bits   the version (1)
 *   12 bits  the word: which list (0 the game's own, 1 画给团子猜's), and its place there
 *   1 bit    is it an answer to a drawing? Then 34 more: which one (18), the line it was guessed at (6; 0: it
 *            wasn't), only once it was finished (1), after how many tries (3), how many drawings have gone back
 *            and forth so far (6)
 *   ...      each line: a 1, the pen (a 1: the same as before; or a 0, 3 bits of color and 2 of width), and the
 *            points it goes through, each as steps from the one before; a 0 where another line would start
 *
 * Of the hundreds of points a finger leaves only those are kept that a curve through them needs to stay
 * within a hair of the line: most drawings come to 100 to 300 letters. The places of words in both lists are in
 * links people have sent: a list only ever grows at its end.
 */

/** A word by its place: which list, and where in it. */
export type WordAt = { list: 0 | 1; i: number };
/** What this drawing answers: another one (`nameOf` its code), and how the guessing of that went. */
export type Answer = { to: number; /** the line it was guessed at; 0: it wasn't */ at: number; /** only once it was finished */ late: boolean; tries: number; /** this is the how-manieth drawing between the two */ turn: number };
export type Sent = { word: WordAt; lines: readonly Ink[]; answer?: Answer };

/** The most letters a drawing may take: an address is good for more, but people see it in their chats. */
export const MOST = 1500;
const VERSION = 1;
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LISTS: readonly (readonly T[])[] = [DRAW_WORDS, EYE_WORDS];

export const wordOf = (w: WordAt): T => LISTS[w.list][w.i];

/** Where a word stands, by its Chinese (null: in neither list). */
export function findWord(word: T): WordAt | null {
  for (const list of [0, 1] as const) {
    const i = LISTS[list].findIndex((w) => w.zh === word.zh && w.en === word.en);
    if (i >= 0) return { list, i };
  }
  return null;
}

/* ------------------------------------------------------------ a line through few points */

/** steps to the board's width: a point is right to a third of a pixel on a phone */
const GRID = 512;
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
function through(k: readonly number[]): number[] {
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

/* ------------------------------------------------------------ bits */

/**
 * A number is written as its size (how many bits it has: a short code for the common ones), its sign, and
 * the rest of it. How long each size's code is, 0 to 11; along the way a line can also end there (END).
 */
const PLAIN = [7, 5, 4, 3, 2, 2, 3, 3, 6, 8, 9, 9];
const ALONG = [5, 5, 4, 3, 3, 2, 3, 4, 5, 6, 7, 7, 3];
const END = 12;
const codes = (long: readonly number[]) => {
  const out: number[] = [];
  let next = 0;
  for (let l = 1; l <= 9; l++, next *= 2) long.forEach((n, s) => n === l && (out[s] = next++));
  return out;
};
const CODES = new Map([PLAIN, ALONG].map((l) => [l, codes(l)]));

class Out {
  bits: number[] = [];
  put(n: number, size: number) {
    for (let i = size - 1; i >= 0; i--) this.bits.push((n >> i) & 1);
  }
  size(s: number, long: number[]) {
    this.put(CODES.get(long)![s], long[s]);
  }
  num(n: number, long: number[]) {
    const s = 32 - Math.clz32(Math.abs(n));
    this.size(s, long);
    if (!s) return;
    this.put(n < 0 ? 1 : 0, 1);
    this.put(Math.abs(n), s - 1);
  }
}

class In {
  private at = 0;
  constructor(private bits: readonly number[]) {}
  get over() {
    return this.at > this.bits.length;
  }
  /** nothing left but what fills the last letter */
  get done() {
    return !this.over && this.bits.length - this.at < 6 && !this.bits.slice(this.at).some(Boolean);
  }
  get(size: number) {
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 2 + (this.bits[this.at++] ?? 0);
    return n;
  }
  /** null: the line ends here */
  num(long: number[]): number | null {
    const all = CODES.get(long)!;
    let c = 0;
    let s = -1;
    for (let l = 1; s < 0; l++) {
      c = c * 2 + this.get(1);
      s = all.findIndex((x, i) => x === c && long[i] === l);
      if (l > 9) return null;
    }
    if (s === END) return null;
    if (!s) return 0;
    const minus = this.get(1);
    const n = 2 ** (s - 1) + this.get(s - 1);
    return minus ? -n : n;
  }
}

/** what the pen was, and where, after the line before */
type Pen = { c: number; w: number; x: number; y: number };
const FRESH: Pen = { c: 0, w: 1, x: GRID / 2, y: GRID / 2 };
const ERASER = INK_COLORS.length;

const channel = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
/** the ink nearest to a color (a drawing kept from before an ink changed) */
const nearest = (c: string) => {
  const far = INK_COLORS.map((k) => [0, 1, 2].reduce((sum, i) => sum + (channel(k, i) - channel(c, i)) ** 2, 0));
  return Math.max(0, far.indexOf(Math.min(...far)));
};
const widths = (eraser: boolean) => (eraser ? BRUSHES.map(eraserWidth) : BRUSHES);

function putLine(out: Out, l: Ink, pen: Pen, off: number): Pen {
  const eraser = l.c === INK_ERASER;
  const c = eraser ? ERASER : INK_COLORS.indexOf(l.c) >= 0 ? INK_COLORS.indexOf(l.c) : nearest(l.c);
  const wide = widths(eraser).map((w) => Math.abs(w - l.w));
  const w = wide.indexOf(Math.min(...wide));
  const k = few(l.p, off);
  out.put(1, 1);
  if (c === pen.c && w === pen.w) out.put(1, 1);
  else {
    out.put(0, 1);
    out.put(c, 3);
    out.put(w, 2);
  }
  let { x, y } = pen;
  for (let i = 0; i < k.length; i += 2) {
    out.num(k[i] - x, i ? ALONG : PLAIN);
    out.num(k[i + 1] - y, PLAIN);
    [x, y] = [k[i], k[i + 1]];
  }
  out.size(END, ALONG);
  return { c, w, x, y };
}

/* ------------------------------------------------------------ letters */

/** FNV-1a */
const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
};
/** (no - or _ at the very end: a chat may take one there for the sentence's) */
const check = (s: string) => ABC[hash(s) % 62] + ABC[Math.floor(hash(s) / 62) % 62];

/** Which drawing it is, as an answer to it says. */
export const nameOf = (code: string) => hash(code) % 2 ** 18;

const clamp = (n: number, most: number) => Math.max(0, Math.min(most, Math.round(n)));

/** how far from the line as it was drawn (board widths): a pixel and a half of a phone's, and what is tried for a drawing too long for a link */
const OFF = [0.0045, 0.008, 0.014, 0.025];

/** The drawing as letters; null when there are too many of them, however roughly it is told. */
export function write({ word, lines, answer }: Sent): string | null {
  const drawn = lines.filter((l) => l.p.length >= 2);
  for (const off of OFF) {
    const out = new Out();
    out.put(VERSION, 3);
    out.put(word.list, 1);
    out.put(word.i, 11);
    out.put(answer ? 1 : 0, 1);
    if (answer) {
      out.put(answer.to, 18);
      out.put(clamp(answer.at, 63), 6);
      out.put(answer.late ? 1 : 0, 1);
      out.put(clamp(answer.tries, 7), 3);
      out.put(clamp(answer.turn, 63), 6);
    }
    let pen = FRESH;
    for (const l of drawn) pen = putLine(out, l, pen, off);
    out.put(0, 1);
    while (out.bits.length % 6) out.bits.push(0);
    let s = "";
    for (let i = 0; i < out.bits.length; i += 6) s += ABC[out.bits.slice(i, i + 6).reduce((n, b) => n * 2 + b, 0)];
    if (s.length + 2 <= MOST) return s + check(s);
  }
  return null;
}

/** A drawing from its letters, or null when they aren't one (cut short, mistyped, made up). */
export function read(code: unknown): Sent | null {
  if (typeof code !== "string" || code.length < 6 || code.length > MOST || !/^[\w-]+$/.test(code)) return null;
  const body = code.slice(0, -2);
  if (check(body) !== code.slice(-2)) return null;
  const all = new In([...body].flatMap((a) => [5, 4, 3, 2, 1, 0].map((i) => (ABC.indexOf(a) >> i) & 1)));
  if (all.get(3) !== VERSION) return null;
  const word: WordAt = { list: all.get(1) as 0 | 1, i: all.get(11) };
  if (!wordOf(word)) return null;
  const answer = all.get(1) ? { to: all.get(18), at: all.get(6), late: !!all.get(1), tries: all.get(3), turn: all.get(6) } : undefined;
  const lines: Ink[] = [];
  let pen = FRESH;
  while (all.get(1)) {
    const [c, w] = all.get(1) ? [pen.c, pen.w] : [all.get(3), all.get(2)];
    let x = pen.x + (all.num(PLAIN) ?? 0);
    let y = pen.y + (all.num(PLAIN) ?? 0);
    const k = [x, y];
    for (let dx = all.num(ALONG); dx !== null; dx = all.num(ALONG)) {
      x += dx;
      y += all.num(PLAIN) ?? 0;
      k.push(x, y);
    }
    if (all.over || w > 2 || k.some((n) => n < -GRID / 2 || n > 1.5 * GRID)) return null;
    lines.push({ c: c === ERASER ? INK_ERASER : INK_COLORS[c], w: widths(c === ERASER)[w], p: through(k.map((n) => n / GRID)) });
    pen = { c, w, x, y };
  }
  return all.done && lines.length ? { word, lines, ...(answer ? { answer } : {}) } : null;
}

const costs = new WeakMap<Ink, number>();
/** How many letters a line takes. */
export function costOf(l: Ink): number {
  let n = costs.get(l);
  if (n === undefined) {
    const out = new Out();
    // (its pen said, and from the middle of the board: about what it comes to beside others)
    if (l.p.length >= 2) putLine(out, l, { ...FRESH, w: -1 }, OFF[0]);
    costs.set(l, (n = out.bits.length / 6));
  }
  return n;
}

/** The address of a drawing. */
export const linkOf = (code: string, origin = typeof location === "undefined" ? "https://changle.ca" : location.origin) => `${origin}/g/draw-and-guess/guess?c=${code}`;
