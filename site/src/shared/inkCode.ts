import { INK_COLORS } from "./protocol";

/*
 * A drawing of 你画我猜 as letters (A-Z a-z 0-9 - _, six bits each), as few as will do: the points each line needs, on a
 * grid of 512 to the board, each as steps from the one before. 画给朋友猜 puts a whole drawing in a link this way
 * (party/draw/friend/link.ts), and 传画 hands one from phone to phone (party/draw/lines.ts). Which points a line needs, and
 * the curve that goes back through them, is the phones' business (party/draw/lines.ts); here are only the bits, so the rooms
 * server can tell a drawing from nonsense without drawing anything.
 */

export const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** steps to the board's width: a point is right to a third of a pixel on a phone */
export const GRID = 512;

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

export class Out {
  bits: number[] = [];
  put(n: number, size: number) {
    for (let i = size - 1; i >= 0; i--) this.bits.push((n >> i) & 1);
  }
  private size(s: number, long: number[]) {
    this.put(CODES.get(long)![s], long[s]);
  }
  private num(n: number, long: number[]) {
    const s = 32 - Math.clz32(Math.abs(n));
    this.size(s, long);
    if (!s) return;
    this.put(n < 0 ? 1 : 0, 1);
    this.put(Math.abs(n), s - 1);
  }
  /** One line: a 1, its pen (or a 1: the same as before), and the points it goes through. Returns the pen after it. */
  line({ c, w, k }: Keys, pen: Pen): Pen {
    this.put(1, 1);
    if (c === pen.c && w === pen.w) this.put(1, 1);
    else {
      this.put(0, 1);
      this.put(c, 3);
      this.put(w, 2);
    }
    let { x, y } = pen;
    for (let i = 0; i < k.length; i += 2) {
      this.num(k[i] - x, i ? ALONG : PLAIN);
      this.num(k[i + 1] - y, PLAIN);
      [x, y] = [k[i], k[i + 1]];
    }
    this.size(END, ALONG);
    return { c, w, x, y };
  }
  /** All of it as letters, the last two a check of the rest. */
  letters(): string {
    while (this.bits.length % 6) this.bits.push(0);
    let s = "";
    for (let i = 0; i < this.bits.length; i += 6) s += ABC[this.bits.slice(i, i + 6).reduce((n, b) => n * 2 + b, 0)];
    return s + check(s);
  }
}

export class In {
  private at = 0;
  private constructor(private bits: readonly number[]) {}
  /** null: not letters of ours, or not all of them (cut short, mistyped, made up). */
  static from(code: unknown, most: number): In | null {
    if (typeof code !== "string" || code.length < 6 || code.length > most || !/^[\w-]+$/.test(code)) return null;
    const body = code.slice(0, -2);
    if (check(body) !== code.slice(-2)) return null;
    return new In([...body].flatMap((a) => [5, 4, 3, 2, 1, 0].map((i) => (ABC.indexOf(a) >> i) & 1)));
  }
  /** nothing left but what fills the last letter */
  private get done() {
    return this.at <= this.bits.length && this.bits.length - this.at < 6 && !this.bits.slice(this.at).some(Boolean);
  }
  get(size: number) {
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 2 + (this.bits[this.at++] ?? 0);
    return n;
  }
  /** null: the line ends here */
  private num(long: number[]): number | null {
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
  /** Every line to the end, or null when there is none, or something else comes in between. */
  lines(): Keys[] | null {
    const out: Keys[] = [];
    let pen = FRESH;
    while (this.get(1)) {
      const [c, w] = this.get(1) ? [pen.c, pen.w] : [this.get(3), this.get(2)];
      let x = pen.x + (this.num(PLAIN) ?? 0);
      let y = pen.y + (this.num(PLAIN) ?? 0);
      const k = [x, y];
      for (let dx = this.num(ALONG); dx !== null; dx = this.num(ALONG)) {
        x += dx;
        y += this.num(PLAIN) ?? 0;
        k.push(x, y);
      }
      if (this.at > this.bits.length || w > 2 || k.some((n) => n < -GRID / 2 || n > 1.5 * GRID)) return null;
      out.push({ c, w, k });
      pen = { c, w, x, y };
    }
    return this.done && out.length ? out : null;
  }
}

/** A line's pen (its color's place in INK_COLORS, or ERASER; its width's, thin to thick), and the points it needs (x, y, x, y…, in steps of the grid). */
export type Keys = { c: number; w: number; k: number[] };
/** what the pen was, and where, after the line before */
export type Pen = { c: number; w: number; x: number; y: number };
export const FRESH: Pen = { c: 0, w: 1, x: GRID / 2, y: GRID / 2 };
export const ERASER = INK_COLORS.length;

/** FNV-1a */
export const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
};
/** (no - or _ at the very end: a chat may take one there for the sentence's) */
const check = (s: string) => ABC[hash(s) % 62] + ABC[Math.floor(hash(s) / 62) % 62];

/* ------------------------------------------------------------ a drawing by itself (传画) */

/** The most letters one may take on its way round the table: most take 100 to 300. */
export const INK_MOST = 1500;
/** (1 is a drawing in a link, which says its word first: party/draw/friend/link.ts) */
const ALONE = 2;

export function packKeys(all: readonly Keys[]): string {
  const out = new Out();
  out.put(ALONE, 3);
  let pen = FRESH;
  for (const l of all) pen = out.line(l, pen);
  out.put(0, 1);
  return out.letters();
}

export function readKeys(code: unknown): Keys[] | null {
  const all = In.from(code, INK_MOST);
  return all && all.get(3) === ALONE ? all.lines() : null;
}

/** It's a drawing, and there is something to see on it (not only what the eraser did). */
export const isInk = (code: unknown): code is string => !!readKeys(code)?.some((l) => l.c !== ERASER);
