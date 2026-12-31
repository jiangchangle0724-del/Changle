import type { CSSProperties } from "react";
import { useStore } from "../../../store";
import { saidIn, type Said } from "../../../shared/drawPass";
import { wide } from "../Word";

/*
 * What somebody said, written as big as its place allows (传画). A word of ours is short; somebody's own may be a whole
 * sentence, and then it takes two lines or three, broken between words.
 */

type Segments = { segment: (text: string) => Iterable<{ segment: string }> };
const Segmenter = (Intl as unknown as { Segmenter?: new (lang: string, how: { granularity: "word" }) => Segments }).Segmenter;
let zhWords: Segments | null = null;

/** The pieces a line may be broken between: words, each with the space after it (a Chinese sentence says no spaces: the browser knows its words). */
function pieces(text: string): string[] {
  if (/\p{Script=Han}/u.test(text)) {
    try {
      zhWords ??= Segmenter ? new Segmenter("zh", { granularity: "word" }) : null;
      if (zhWords) return Array.from(zhWords.segment(text), (s) => s.segment);
    } catch {
      /* an old browser: letter by letter */
    }
    return Array.from(text);
  }
  return text.match(/\S+\s*/g) ?? [text];
}

/** `text` on as few lines as keep each within `most` heights of its letters (three at the most, as even as they come). `w`: how wide the longest is. */
export function breakUp(text: string, most: number, rows = 3): { lines: string[]; w: number } {
  const all = pieces(text);
  const long = (from: number, to: number) => wide(all.slice(from, to).join("").trimEnd());
  let best = { lines: [text], w: wide(text.trim()) };
  for (let n = 2; n <= Math.min(rows, all.length) && best.w > most; n++) {
    // the longest line as short as it can be: from the last line backwards
    const cut: { w: number; at: number }[][] = Array.from({ length: n + 1 }, () => []);
    for (let i = 0; i <= all.length; i++) cut[1][i] = { w: long(i, all.length), at: all.length };
    for (let k = 2; k <= n; k++)
      for (let i = 0; i <= all.length; i++) {
        let one = { w: Infinity, at: all.length };
        for (let j = i + 1; j < all.length; j++) {
          const w = Math.max(long(i, j), cut[k - 1][j].w);
          if (w < one.w) one = { w, at: j };
        }
        cut[k][i] = one;
      }
    if (!(cut[n][0].w < best.w)) continue;
    const lines: string[] = [];
    for (let i = 0, k = n; k >= 1; k--) {
      const to = k === 1 ? all.length : cut[k][i].at;
      lines.push(all.slice(i, to).join(""));
      i = to;
    }
    best = { lines, w: cut[n][0].w };
  }
  return best;
}

/** `--room` and `--big` come from the place, as for a word to guess (Word.tsx). `most`: how many letters side by side before it takes another line. */
export function SaidText({ said, most = 7, rows, quote = true, className = "" }: { said: Said; most?: number; rows?: number; quote?: boolean; className?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const text = saidIn(said, zh);
  const { lines, w } = breakUp(text, most, rows);
  // (what somebody wrote in English is quoted as English is, whoever reads it)
  const han = /\p{Script=Han}/u.test(text);
  const [a, b] = quote ? (han ? ["「", "」"] : ["“", "”"]) : ["", ""];
  return (
    <span className={`dgp-said ${zh || han ? "zh-display" : "en-display"} ${className}`} style={{ "--w": (w + (quote ? (han ? 1.1 : 0.9) : 0)).toFixed(2), fontSize: "min(var(--big), calc(var(--room) / var(--w)))" } as CSSProperties} data-lines={lines.length}>
      {lines.map((l, i) => (
        <span key={i}>
          {i === 0 && a}
          {l.trim()}
          {i === lines.length - 1 && b}
        </span>
      ))}
    </span>
  );
}
