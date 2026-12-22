import type { T } from "../../i18n";
import { INK_ERASER } from "../../shared/protocol";
import { mainColor } from "./neon/show";
import { ON, type Lit, type Sign } from "./neon/street";
import type { Ink } from "./Replay";

const GEL = "#ff5fa2";
const kept = new WeakMap<readonly Ink[], readonly Ink[]>();

/**
 * A drawing as it hangs on the street: moved to the middle of its sign and, a small one, made bigger, so
 * nobody's cat is a speck in a corner of the wall. The same one every time it is asked for.
 */
export function fitted(lines: readonly Ink[]): readonly Ink[] {
  const was = kept.get(lines);
  if (was) return was;
  let [x0, y0, x1, y1] = [9, 9, -9, -9];
  for (const l of lines) {
    if (l.c === INK_ERASER) continue;
    for (let i = 0; i + 1 < l.p.length; i += 2) {
      x0 = Math.min(x0, l.p[i] - l.w / 2);
      x1 = Math.max(x1, l.p[i] + l.w / 2);
      y0 = Math.min(y0, l.p[i + 1] - l.w / 2);
      y1 = Math.max(y1, l.p[i + 1] + l.w / 2);
    }
  }
  if (x1 < x0) return lines;
  const k = Math.max(0.92, Math.min(1.5, 0.94 / Math.max(x1 - x0, y1 - y0, 0.02)));
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  // (its tubes grow half as much as it does: a small drawing isn't fat)
  const thick = Math.sqrt(k);
  const out = lines.map((l) => ({ c: l.c, w: l.w * (l.c === INK_ERASER ? k : thick), p: l.p.map((v, i) => (v - (i % 2 ? cy : cx)) * k + 0.5) }));
  kept.set(lines, out);
  return out;
}

const NONE: readonly Ink[] = [];

/** The signs of a lap: its drawings, the word under each in the reader's language. */
export const signsOf = (pieces: readonly { ink: readonly Ink[] | null; word: T }[], zh: boolean): Sign[] =>
  pieces.map((p) => ({ lines: p.ink ? fitted(p.ink) : NONE, word: zh ? p.word.zh : p.word.en, color: mainColor(p.ink ?? NONE, GEL) }));

/** How lit a sign is when nothing is happening to it: one that nobody could read has a bad contact. */
export function resting(guessed: boolean, now: number, i: number): Lit {
  if (guessed) return ON;
  const t = (now / 1000 + i * 1.7) % 4.6;
  const dip = t < 0.07 ? 0.35 : t > 0.9 && t < 1.02 ? 0.55 : 1;
  return { ...ON, lit: 0.62 * dip };
}
