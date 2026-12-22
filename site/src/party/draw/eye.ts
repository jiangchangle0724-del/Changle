import { INK_ERASER } from "../../shared/protocol";
import { Pieces } from "./neon/pieces";
import type { Ink } from "./Replay";

/*
 * 团子's eye (你画我猜 for one: 画给团子猜): a small net that says what a drawing is of. It runs on the
 * phone, a few thousandths of a second a look, and nothing drawn leaves it. It learnt from 3.4 million
 * drawings of the Quick, Draw! dataset (Google, CC BY 4.0); what it knows is data/drawEye.ts, and its
 * weights are eye.bin.
 *
 * The drawing is made small and gray first, always in the same way: as big as fits, in the middle, every
 * line as thin as every other. Then eight layers of 3x3 squares, each time half as many of them and
 * twice as many things to tell apart.
 */

/** the small picture's side, its margin, and half a line's width on it */
const S = 32;
const PAD = 2;
const R = 0.85;

/** what each layer takes in and gives out, and how far apart its squares are */
const LAYERS: readonly [number, number, number][] = [
  [24, 48, 2],
  [48, 48, 1],
  [48, 96, 2],
  [96, 96, 1],
  [96, 96, 1],
  [96, 192, 2],
  [192, 192, 1],
];

/** A drawing as the net sees it (null: nothing drawn). */
export function small(lines: readonly Ink[]): Float32Array | null {
  const all = new Pieces();
  all.lay(lines, false);
  if (!all.count) return null;
  const d = all.data;
  let [x0, y0, x1, y1] = [9, 9, -9, -9];
  for (let i = 0; i < all.count; i++) {
    const o = i * 9;
    x0 = Math.min(x0, d[o], d[o + 2]);
    x1 = Math.max(x1, d[o], d[o + 2]);
    y0 = Math.min(y0, d[o + 1], d[o + 3]);
    y1 = Math.max(y1, d[o + 1], d[o + 3]);
  }
  const k = (S - 2 * PAD) / Math.max(x1 - x0, y1 - y0, 1 / 255);
  const ox = S / 2 - (k * (x0 + x1)) / 2;
  const oy = S / 2 - (k * (y0 + y1)) / 2;
  const im = new Float32Array(S * S);
  const r = R + 0.5;
  for (let i = 0; i < all.count; i++) {
    const o = i * 9;
    const ax = d[o] * k + ox;
    const ay = d[o + 1] * k + oy;
    const bx = d[o + 2] * k + ox;
    const by = d[o + 3] * k + oy;
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy;
    const to = long > 1e-9 ? 1 / long : 0;
    const xa = Math.max(0, Math.floor(Math.min(ax, bx) - r));
    const xb = Math.min(S - 1, Math.ceil(Math.max(ax, bx) + r));
    const ya = Math.max(0, Math.floor(Math.min(ay, by) - r));
    const yb = Math.min(S - 1, Math.ceil(Math.max(ay, by) + r));
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++) {
        const px = x + 0.5 - ax;
        const py = y + 0.5 - ay;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) * to));
        const v = Math.min(1, r - Math.hypot(px - t * dx, py - t * dy));
        if (v > im[y * S + x]) im[y * S + x] = v;
      }
  }
  return im;
}

type Layer = { w: Float32Array; b: Float32Array };

export class Eye {
  private layers: Layer[] = [];
  /** how many things it can tell apart */
  readonly knows: number;

  constructor(file: ArrayBuffer) {
    // each output's scale and its own number for every layer, then all the weights, a byte each
    const outs = [24, ...LAYERS.flatMap(([a, c]) => [a, c])];
    const sizes = [24 * 9, ...LAYERS.flatMap(([a, c]) => [a * 9, a * c])];
    const last = LAYERS[LAYERS.length - 1][1];
    const floats = outs.reduce((n, o) => n + o * 8, 0);
    const bytes = sizes.reduce((n, s) => n + s, 0);
    // (what is left is the last layer: `last` weights, a scale and a number for each thing it knows)
    this.knows = (file.byteLength - floats - bytes) / (last + 8);
    if (!Number.isInteger(this.knows) || this.knows < 2) throw new Error("not an eye");
    outs.push(this.knows);
    sizes.push(this.knows * last);
    let f = 0;
    let w = outs.reduce((n, o) => n + o * 8, 0);
    outs.forEach((o, i) => {
      const scale = new Float32Array(file, f, o);
      const b = new Float32Array(file, f + o * 4, o);
      f += o * 8;
      const small = new Int8Array(file, w, sizes[i]);
      w += sizes[i];
      const each = sizes[i] / o;
      const big = new Float32Array(sizes[i]);
      for (let j = 0; j < sizes[i]; j++) big[j] = small[j] * scale[Math.floor(j / each)];
      this.layers.push({ w: big, b });
    });
  }

  /** How sure it is of each thing it knows (they add up to 1), or null for an empty board. */
  look(lines: readonly Ink[]): Float32Array | null {
    const im = small(lines);
    return im && this.see(im);
  }

  see(im: Float32Array): Float32Array {
    let side = S;
    let x = first(im, this.layers[0]);
    LAYERS.forEach(([a, c, step], i) => {
      const y = each(x, side, a, step, this.layers[1 + i * 2]);
      const now = Math.ceil(side / step);
      const z = mix(y, now, a, c, this.layers[2 + i * 2]);
      if (a === c && step === 1) for (let j = 0; j < z.length; j++) z[j] += x[j];
      for (let j = 0; j < z.length; j++) if (z[j] < 0) z[j] = 0;
      x = z;
      side = now;
    });
    const n = LAYERS[LAYERS.length - 1][1];
    const mean = new Float32Array(n);
    for (let j = 0; j < x.length; j++) mean[j % n] += x[j];
    const { w, b } = this.layers[this.layers.length - 1];
    const out = new Float32Array(this.knows);
    let top = -1e9;
    for (let o = 0; o < out.length; o++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += mean[j] * w[o * n + j];
      out[o] = s / (side * side) + b[o];
      top = Math.max(top, out[o]);
    }
    let sum = 0;
    for (let o = 0; o < out.length; o++) sum += out[o] = Math.exp(out[o] - top);
    for (let o = 0; o < out.length; o++) out[o] /= sum;
    return out;
  }
}

// Pictures are kept point by point: for each place, every number of it side by side.

/** The first layer: one gray picture in, `b.length` numbers a place out. */
function first(im: Float32Array, { w, b }: Layer): Float32Array {
  const n = b.length;
  const out = new Float32Array(S * S * n);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const at = (y * S + x) * n;
      for (let c = 0; c < n; c++) out[at + c] = b[c];
      for (let j = 0; j < 9; j++) {
        const yy = y + Math.floor(j / 3) - 1;
        const xx = x + (j % 3) - 1;
        if (yy < 0 || xx < 0 || yy >= S || xx >= S) continue;
        const v = im[yy * S + xx];
        if (v) for (let c = 0; c < n; c++) out[at + c] += v * w[c * 9 + j];
      }
      for (let c = 0; c < n; c++) if (out[at + c] < 0) out[at + c] = 0;
    }
  return out;
}

/** Each number with its own neighbours only. */
function each(x: Float32Array, side: number, n: number, step: number, { w, b }: Layer): Float32Array {
  const now = Math.ceil(side / step);
  const out = new Float32Array(now * now * n);
  for (let y = 0; y < now; y++)
    for (let q = 0; q < now; q++) {
      const at = (y * now + q) * n;
      for (let c = 0; c < n; c++) out[at + c] = b[c];
      for (let j = 0; j < 9; j++) {
        const yy = y * step + Math.floor(j / 3) - 1;
        const xx = q * step + (j % 3) - 1;
        if (yy < 0 || xx < 0 || yy >= side || xx >= side) continue;
        const from = (yy * side + xx) * n;
        for (let c = 0; c < n; c++) out[at + c] += x[from + c] * w[c * 9 + j];
      }
      for (let c = 0; c < n; c++) if (out[at + c] < 0) out[at + c] = 0;
    }
  return out;
}

/** All the numbers of a place, mixed into new ones. */
function mix(x: Float32Array, side: number, a: number, c: number, { w, b }: Layer): Float32Array {
  const out = new Float32Array(side * side * c);
  for (let p = 0; p < side * side; p++)
    for (let o = 0; o < c; o++) {
      let s = b[o];
      const from = p * a;
      const k = o * a;
      for (let i = 0; i < a; i++) s += x[from + i] * w[k + i];
      out[p * c + o] = s;
    }
  return out;
}

/** Whether there is anything on the board but the eraser's marks. */
export const drawn = (lines: readonly Ink[]) => lines.some((l) => l.c !== INK_ERASER && l.p.length >= 2);
