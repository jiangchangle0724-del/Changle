import type { CSSProperties } from "react";

/**
 * The word as blanks (你画我猜 online): one for each character or letter, words apart, with whatever is
 * known already in its place ("" for a blank). `pieces`: what has been tapped so far, one place for each
 * piece. `no`: that guess was wrong. `sure`: which of them are known to be right.
 */
export function Slots({ words, label, pieces, no, sure }: { words: string[][]; label?: string; pieces?: boolean; no?: boolean; sure?: readonly boolean[] }) {
  const n = words.reduce((a, w) => a + w.length, 0) + words.length - 1;
  // (a long phrase goes on two lines, broken between words; many pieces on two rows)
  const across = pieces ? (n > 5 ? Math.ceil(n / 2) * 2.9 : n * 1.9) : n > 14 && words.length > 1 ? Math.max(...words.map((w) => w.length), Math.ceil(n / 2) + 2) : n;
  return (
    <span className="dg-slots" data-pieces={pieces ? (n > 5 ? "two" : "") : undefined} data-no={no ? "" : undefined} style={{ "--n": Math.max(4, across), "--k": Math.ceil(n / 2) } as CSSProperties} role="img" aria-label={label}>
      {words.map((w, i) => (
        <span key={i}>
          {w.map((c, k) => (
            <i key={k} data-on={c ? "" : undefined} data-sure={sure?.[k] ? "" : undefined} data-mark={c && !/[\p{L}\p{N}]/u.test(c) ? "" : undefined}>
              {c}
            </i>
          ))}
        </span>
      ))}
    </span>
  );
}

/** "____ __ _a_" as the server sends a hint, for <Slots>: a list of words, each a list of places. */
export const slotsOf = (hint: string): string[][] =>
  hint
    .split(" ")
    .filter(Boolean)
    .map((w) => Array.from(w, (c) => (c === "_" ? "" : c)));
