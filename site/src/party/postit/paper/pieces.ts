/*
 * Where the words on a note may be broken into lines. Nothing here draws, so it can be tested by itself.
 */

/** Where a line may break: between English words, and where a longer Chinese word falls into parts (`｜` in the decks, data/postit.ts). */
export type Piece = { text: string; space: boolean };

const HAN = /[㐀-鿿豈-﫿]/;
const cutter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("zh", { granularity: "word" }) : null;
/** Six characters and more are too small on one line: nobody marked what people write themselves, so it goes by the words in it. */
const long = (t: string) => (t.match(/[㐀-鿿豈-﫿]/g)?.length ?? 0) >= 6;
/** a name in 《》 or in quotes stays in one piece */
const OPENS = /^[《〈“‘「『（(【]$/;
const CLOSES = /^[》〉”’」』）)】]$/;
/** "this", "one": they begin what comes after them */
const STARTS = /^[这那每某各一二两三四五六七八九十几第半]$/;

/** A long Chinese phrase, in its words (the browser's dictionary cuts fine: 打印|机, so one character left over goes with the word before it). */
function phrase(t: string): string[] {
  const out: string[] = [];
  let open = false;
  for (const { segment: s, isWordLike } of cutter!.segment(t)) {
    const last = out.length - 1;
    const joins = open || (OPENS.test(s) ? false : !isWordLike || (s.length === 1 && HAN.test(s) && !STARTS.test(s) && (out[last]?.length < 5 || CLOSES.test(out[last]?.slice(-1)))));
    if (last >= 0 && joins) out[last] += s;
    else out.push(s);
    open = open ? !CLOSES.test(s) : OPENS.test(s);
  }
  return out;
}

/** The pieces of a word: English at its spaces, Chinese at its marks (when it has none, a short one stays whole). */
export function pieces(text: string, marked?: string): Piece[] {
  if (marked?.includes("｜")) return marked.split("｜").map((t) => ({ text: t, space: false }));
  const all: Piece[] = [];
  for (const t of text.split(/\s+/).filter(Boolean)) {
    if (!cutter || !long(t)) {
      all.push({ text: t, space: true });
      continue;
    }
    phrase(t).forEach((p, i) => all.push({ text: p, space: !i }));
  }
  // (every way of breaking nine is looked at: the two shortest neighbours go together until there are no more)
  while (all.length > 9) {
    let at = 1;
    for (let i = 2; i < all.length; i++) if (all[i - 1].text.length + all[i].text.length < all[at - 1].text.length + all[at].text.length) at = i;
    all.splice(at - 1, 2, { text: all[at - 1].text + (all[at].space ? " " : "") + all[at].text, space: all[at - 1].space });
  }
  return all;
}
