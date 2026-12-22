import type { CSSProperties } from "react";

/** how wide each letter is in the display font (Unbounded, bold), in hundredths of its height */
const LETTERS = "a83b81c76d83e73f59g81h78i32j32k74l32m121n79o79p81q81r55s75t60u78v77w114x72y78z69A96B88C93D93E79F77G96H94I35J81K87L76M124N97O96P81Q96R85S84T82U88V93W136X87Y92Z81 25-37'27";
const WIDE = new Map(Array.from(LETTERS.matchAll(/(\D)(\d+)/g), (m) => [m[1], Number(m[2]) / 100 - 0.02]));
/** how wide a word is, in heights of its letters: a Chinese character is one */
export const wide = (text: string) => Array.from(text).reduce((sum, c) => sum + (WIDE.get(c) ?? (c > "\u2e80" ? 1 : 0.8)), 0);

/**
 * How a word to guess is written: on one line, or on two of about the same length when one line would be
 * wider than `most` heights of its letters ("Revenge bedtime procrastination" is 21 of them). `w`: how
 * wide the longer line is.
 */
export function inLines(text: string, most: number): { lines: string[]; w: number } {
  let best = { lines: [text], w: wide(text) };
  if (best.w <= most) return best;
  for (const { index } of text.matchAll(/[\s-]/g)) {
    // (the space stays, for whoever hears it read or copies it)
    const lines = [text.slice(0, index + 1), text.slice(index + 1)];
    const w = Math.max(...lines.map((l) => wide(l.trimEnd())));
    if (w < best.w) best = { lines, w };
  }
  return best;
}

/** The word, as big as its place allows: the place says how much room there is (`--room`) and how big it may get (`--big`). */
export function Word({ text, most, className = "", as: As = "span" }: { text: string; most: number; className?: string; as?: "span" | "b" | "p" }) {
  const { lines, w } = inLines(text, most);
  return (
    <As className={`draw-word ${className}`} style={{ "--w": w.toFixed(2), fontSize: "min(var(--big), calc(var(--room) / var(--w)))" } as CSSProperties} data-lines={lines.length}>
      {lines.length > 1
        ? lines.map((l) => (
            <span key={l} style={{ display: "block" }}>
              {l}
            </span>
          ))
        : text}
    </As>
  );
}
