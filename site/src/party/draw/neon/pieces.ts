import { away2, trace } from "./curve";
import type { Ink } from "../Replay";
import { INK_ERASER } from "../../../shared/protocol";

/** a piece: two ends, radius, line, where it starts and ends along the drawing, color */
export const FLOATS = 9;
/** how many lines the depth can tell apart */
export const LINES = 4096;

const channels = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** A color as four bytes; the last one says what the piece belongs to (INK_F in glsl.ts). */
export function packed(c: string, kind = 0) {
  const [r, g, b] = channels(c);
  return ((kind << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/**
 * Lines as the straight pieces the graphics card draws (an instance each). The board under a finger
 * adds to them as the line grows; a finished drawing is laid out whole.
 */
export class Pieces {
  data = new Float32Array(FLOATS * 4096);
  bits = new Uint32Array(this.data.buffer);
  count = 0;
  /** how many of them the graphics card already has (0: send them all) */
  sent = 0;

  /** Space for `n` more. */
  room(n: number) {
    if ((this.count + n) * FLOATS <= this.data.length) return;
    const bigger = new Float32Array(Math.max(this.data.length * 2, (this.count + n) * FLOATS));
    bigger.set(this.data.subarray(0, this.count * FLOATS));
    this.data = bigger;
    this.bits = new Uint32Array(bigger.buffer);
    this.sent = 0;
  }

  add(x0: number, y0: number, x1: number, y1: number, r: number, line: number, t0: number, t1: number, color: number) {
    const i = this.count++ * FLOATS;
    const d = this.data;
    d[i] = x0;
    d[i + 1] = y0;
    d[i + 2] = x1;
    d[i + 3] = y1;
    d[i + 4] = r;
    d[i + 5] = line;
    d[i + 6] = t0;
    d[i + 7] = t1;
    this.bits[i + 8] = color;
  }

  /** The eraser went this way: pieces whose middle it passed over are gone (those before `from` stay). True if any were. */
  cut(v: readonly number[], r: number, from = 0): boolean {
    const d = this.data;
    let keep = from;
    let x0 = 9;
    let y0 = 9;
    let x1 = -9;
    let y1 = -9;
    for (let i = 0; i < v.length; i += 2) {
      x0 = Math.min(x0, v[i]);
      x1 = Math.max(x1, v[i]);
      y0 = Math.min(y0, v[i + 1]);
      y1 = Math.max(y1, v[i + 1]);
    }
    for (let i = from; i < this.count; i++) {
      const o = i * FLOATS;
      const mx = (d[o] + d[o + 2]) / 2;
      const my = (d[o + 1] + d[o + 3]) / 2;
      const reach = r + d[o + 4] * 0.4;
      let hit = false;
      if (mx > x0 - reach && mx < x1 + reach && my > y0 - reach && my < y1 + reach) {
        const far = reach * reach;
        if (v.length === 2) hit = away2(mx, my, v[0], v[1], v[0], v[1]) < far;
        for (let j = 2; j < v.length && !hit; j += 2) hit = away2(mx, my, v[j - 2], v[j - 1], v[j], v[j + 1]) < far;
      }
      if (!hit) {
        if (keep !== i) d.copyWithin(keep * FLOATS, o, o + FLOATS);
        keep++;
      }
    }
    if (keep === this.count) return false;
    this.count = keep;
    this.sent = 0;
    return true;
  }

  /**
   * A whole drawing, line after line, with what the eraser took off gone. `ordered`: each piece knows
   * where along the drawing it is (0..1), so light can run through it in the order it was drawn.
   */
  lay(lines: readonly Ink[], ordered: boolean) {
    const from = this.count;
    const traced = lines.map((l) => trace(l.p));
    const lengths = traced.map((v) => {
      let n = 0.02; // (a dot takes a moment too)
      for (let i = 2; i < v.length; i += 2) n += Math.hypot(v[i] - v[i - 2], v[i + 1] - v[i - 1]);
      return n;
    });
    const total = lines.reduce((n, l, i) => n + (l.c === INK_ERASER ? 0 : lengths[i]), 0) || 1;
    let along = 0;
    lines.forEach((l, k) => {
      const v = traced[k];
      if (!v.length) return;
      if (l.c === INK_ERASER) {
        this.cut(v, l.w / 2, from);
        return;
      }
      const start = along;
      let here = 0;
      this.room(v.length);
      const color = packed(l.c);
      const t = (n: number) => (ordered ? (start + n) / total : 0);
      if (v.length === 2) this.add(v[0], v[1], v[0], v[1], l.w / 2, k + 1, t(0), t(0), color);
      for (let i = 2; i < v.length; i += 2) {
        const step = Math.hypot(v[i] - v[i - 2], v[i + 1] - v[i - 1]);
        this.add(v[i - 2], v[i - 1], v[i], v[i + 1], l.w / 2, k + 1, t(here), t(here + step), color);
        here += step;
      }
      along += lengths[k];
    });
  }
}
