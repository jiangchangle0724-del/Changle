// Where a line drawn on a picture may end (src/client/ui/brush.ts): a page's own text breaks itself, a canvas's doesn't.
// Chinese between two words, where the phone knows what a word is (Intl.Segmenter; else between any two characters),
// never before a comma or a closing bracket nor after an opening one; everything else at its spaces.
const HAN = "⺀-鿿豈-﫿＀-￯　-〿";
const RUNS = new RegExp(`[${HAN}]+|[^\\s${HAN}]+\\s*|\\s+`, "gu");
const FULL = new RegExp(`^[${HAN}]`, "u");
const CLOSES = /^[，。、！？；：）」』】》〉…·,.!?;:)\]}%]/u;
const OPENS = /[（「『【《〈([{]\s*$/u;

let words: Intl.Segmenter | null | undefined;
function wordsOf(run: string): string[] {
  words ??= typeof Intl.Segmenter === "function" ? new Intl.Segmenter("zh", { granularity: "word" }) : null;
  return words ? [...words.segment(run)].map((one) => one.segment) : [...run];
}

/** A text in the pieces that stay whole on a line, each with the spaces after it. */
export function piecesOf(text: string): string[] {
  const out: string[] = [];
  for (const run of text.match(RUNS) ?? [])
    for (const piece of FULL.test(run) ? wordsOf(run) : [run]) {
      const last = out.length - 1;
      if (last >= 0 && (/^\s+$/.test(piece) || CLOSES.test(piece) || OPENS.test(out[last]))) out[last] += piece;
      else out.push(piece);
    }
  return out;
}
