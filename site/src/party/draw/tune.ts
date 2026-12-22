import type { Ink } from "./Replay";
import { INK_ERASER } from "../../shared/protocol";

/*
 * Every drawing has its own tune (你画我猜). Light runs along the lines in the order they were drawn,
 * and sixteen times on the way the place it has reached is a note: high on the board is a high note,
 * the ink's color picks the instrument. The notes are all from one scale, over a bass line that goes
 * round under them, so whatever was drawn sounds like music.
 */

export type TuneNote = {
  /** which of the sixteen steps */
  step: number;
  /** degree of the scale, 0 (the bottom of the board) to 10 (the top) */
  deg: number;
  /** the ink it was drawn in */
  c: string;
  /** 0..1 */
  loud: number;
};

export const STEPS = 16;
export const TOP = 10;

/** A height on the board (0 top, 1 bottom) as a degree of the scale. */
export const degreeAt = (y: number) => Math.max(0, Math.min(TOP, Math.round((1 - y) * TOP)));

export function tuneOf(lines: readonly Ink[]): TuneNote[] {
  // how far along the drawing each line starts and ends, as neon.ts counts it (a dot takes a moment too)
  const drawn = lines.filter((l) => l.c !== INK_ERASER && l.p.length >= 2);
  const long = drawn.map((l) => {
    let n = 0.02;
    for (let i = 2; i < l.p.length; i += 2) n += Math.hypot(l.p[i] - l.p[i - 2], l.p[i + 1] - l.p[i - 1]);
    return n;
  });
  const whole = long.reduce((a, b) => a + b, 0);
  if (!whole) return [];
  const heightAt = (d: number): { y: number; c: string } => {
    let left = d;
    for (let k = 0; k < drawn.length; k++) {
      const p = drawn[k].p;
      if (left > long[k] && k < drawn.length - 1) {
        left -= long[k];
        continue;
      }
      for (let i = 2; i < p.length; i += 2) {
        const s = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        if (left <= s) return { y: p[i - 1] + (p[i + 1] - p[i - 1]) * (s ? left / s : 0), c: drawn[k].c };
        left -= s;
      }
      return { y: p[p.length - 1], c: drawn[k].c };
    }
    return { y: 0.5, c: drawn[0].c };
  };
  const out: TuneNote[] = [];
  let was = -1;
  let same = 0;
  for (let step = 0; step < STEPS; step++) {
    const { y, c } = heightAt((whole * (step + 0.5)) / STEPS);
    let deg = degreeAt(y);
    // a line that stays level would knock on one note: every other time it rests, or steps aside
    if (deg === was) {
      same++;
      if (step % 2) continue;
      deg = Math.max(0, Math.min(TOP, deg + (same % 4 < 2 ? 2 : -1)));
    } else same = 0;
    was = degreeAt(y);
    out.push({ step, deg, c, loud: step % 4 === 0 ? 1 : step % 2 === 0 ? 0.8 : 0.65 });
  }
  return out;
}
