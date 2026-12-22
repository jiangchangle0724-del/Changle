import { INK_COLORS, INK_ERASER } from "../../shared/protocol";
import type { Ink } from "./Replay";

/*
 * A drawing as a short string, to keep on this phone until the lap is over: a reload in the middle of a
 * lap still has everyone's drawings for the street at its end. A thousandth of the board is as fine as
 * it needs to be, and a point is mostly one small step from the last: two letters.
 */

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const HALF = 31;
const FAR = "~";
const FINE = 1535;

const two = (n: number) => ABC[(n >> 6) & 63] + ABC[n & 63];
const fine = (v: number) => Math.max(0, Math.min(FINE, Math.round((v + 0.25) * (FINE / 1.5))));

export function pack(lines: readonly Ink[]): string {
  return lines
    .filter((l) => l.p.length >= 2)
    .map((l) => {
      const ink = INK_COLORS.indexOf(l.c);
      // (a color this version doesn't know is kept as it is)
      let out = (l.c === INK_ERASER ? "x" : ink >= 0 ? String(ink) : `#${l.c.slice(1)}`) + two(Math.round(Math.min(1, l.w) * 4000));
      let x = 0;
      let y = 0;
      for (let i = 0; i + 1 < l.p.length; i += 2) {
        const nx = fine(l.p[i]);
        const ny = fine(l.p[i + 1]);
        const dx = nx - x;
        const dy = ny - y;
        if (i && Math.abs(dx) <= HALF && Math.abs(dy) <= HALF) out += ABC[dx + HALF] + ABC[dy + HALF];
        else out += (i ? FAR : "") + two(nx) + two(ny);
        x = nx;
        y = ny;
      }
      return out;
    })
    .join("|");
}

/** null: not one of these strings (another version's, or cut short). */
export function unpack(s: unknown): Ink[] | null {
  if (typeof s !== "string") return null;
  if (!s) return [];
  const read = (a: string) => ABC.indexOf(a);
  const pair = (t: string, i: number) => {
    const a = read(t[i] ?? "");
    const b = read(t[i + 1] ?? "");
    return a < 0 || b < 0 ? -1 : a * 64 + b;
  };
  const out: Ink[] = [];
  for (const t of s.split("|")) {
    const own = t[0] === "#" ? t.slice(0, 7) : t[0];
    const c = own === "x" ? INK_ERASER : own.length === 7 ? own : INK_COLORS[Number(own)];
    let i = own.length;
    const w = pair(t, i);
    i += 2;
    let x = pair(t, i);
    let y = pair(t, i + 2);
    i += 4;
    if (!c || w < 0 || x < 0 || y < 0) return null;
    const p: number[] = [];
    const put = () => p.push(Math.round((x / (FINE / 1.5) - 0.25) * 1e4) / 1e4, Math.round((y / (FINE / 1.5) - 0.25) * 1e4) / 1e4);
    put();
    while (i < t.length) {
      if (t[i] === FAR) {
        x = pair(t, i + 1);
        y = pair(t, i + 3);
        i += 5;
        if (x < 0 || y < 0) return null;
      } else {
        const dx = read(t[i]);
        const dy = read(t[i + 1] ?? "");
        i += 2;
        if (dx < 0 || dy < 0) return null;
        x += dx - HALF;
        y += dy - HALF;
      }
      put();
    }
    out.push({ c, w: w / 4000, p });
  }
  return out;
}
