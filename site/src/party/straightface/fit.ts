import { inside, piecesOf } from "./cut";

/**
 * How long a word will be, before it is drawn: about as many ems as it takes on one line, a little on the
 * generous side (letter by letter, by how wide they are in each face). The stylesheets divide the room
 * there is by it (`calc(590px / var(--ems))`), so a long word or name comes out smaller instead of broken in two.
 */
const add = (word: string, of: (c: string) => number) => Math.max(1, Math.round([...word].reduce((n, c) => n + (c > "⺀" ? 1.02 : of(c)), 0) * 100) / 100);

/** …in the dictionary's serif, at its boldest. */
export const serifEms = (word: string) => add(word, (c) => (c === " " ? 0.27 : /[mMW]/.test(c) ? 1.05 : /[ijl'’.,]/.test(c) ? 0.38 : /[ftrs-]/.test(c) ? 0.5 : /[A-Zw]/.test(c) ? 0.8 : 0.66));

/** …in the site's display face, which is a wide one. */
export const displayEms = (word: string) => add(word, (c) => (/[ijl'’.,\- ]/.test(c) ? 0.36 : /[mwMW]/.test(c) ? 1.25 : /[ftr]/.test(c) ? 0.61 : /[A-Z]/.test(c) ? 0.93 : 0.82));

/** How wide a line of the interface's own bold type is, in ems (letter by letter, as measured). */
export const textEms = (s: string) => [...s].reduce((w, c) => w + (c >= "\u2e80" ? 1 : c === " " ? 0.24 : /[iljI'’.,:;!|]/.test(c) ? 0.3 : /[tfr-]/.test(c) ? 0.41 : c === "s" ? 0.49 : /[mwMW]/.test(c) ? 0.88 : /[A-Z]/.test(c) ? 0.7 : 0.59), 0);

const cutter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("zh", { granularity: "word" }) : null;
/** Where each of these ends, in characters from the start. */
const endsOf = (parts: string[]) => {
  let n = 0;
  return parts.map((w) => (n += [...w].length));
};
/** (a Chinese word of one character that belongs to the one before it, and one that leads into the next) */
const CLINGS = /^[的地得了着过们里上下前后内外中时个次句条件张只口岁号元]$/;
const LEADS = /^[不没别很太最更再又也都就还才刚被把跟和与但先在对为给从让替帮用连只每各这那哪某几两一二三四五六七八九十是会能想要像到]$/;

/**
 * A line with `room` for so many ems: as it is if it fits, or in the two halves that make the narrowest bubble round
 * them: after a comma if that is anywhere near the middle, and not through the middle of 「…」 or of a word (秃｜头和尚).
 */
export function inTwo(text: string, room: number): string[] {
  if (textEms(text) <= room) return [text];
  const letters = [...text];
  // (best where a phrase ends, as a line does on a page; next best, where any word does)
  const phrases = new Set(endsOf(piecesOf(text)));
  const bits = cutter ? [...cutter.segment(text)].map((s) => s.segment) : letters;
  const no = inside(text);
  const words = new Set(endsOf(bits).filter((at, i) => !no.has(at) && !LEADS.test(bits[i]) && !CLINGS.test(bits[i + 1] ?? "")));
  let best = -1;
  let least = Infinity;
  for (let i = 1; i < letters.length; i++) {
    const [a, b] = [letters[i - 1], letters[i]];
    if (/[，。、；：？！」』）,.;:?!)’”]/u.test(b) || /[「『（(‘“]/u.test(a)) continue;
    // (Latin words stay whole)
    if (a < "\u2e80" && b < "\u2e80" && a !== " ") continue;
    const left = letters.slice(0, i).join("");
    const right = letters.slice(i).join("");
    const quoted = (left.match(/「/g)?.length ?? 0) > (left.match(/」/g)?.length ?? 0);
    const long = Math.max(textEms(left.trimEnd()), textEms(right));
    const wide = long + (quoted ? 2 : 0) + (/[，,]/.test(a) ? -3 : phrases.has(i) ? (a === "的" ? -0.7 : 0) : words.has(i) ? 0.2 : 6);
    if (wide < least) [least, best] = [wide, i];
  }
  return best < 0 ? [text] : [letters.slice(0, best).join(""), letters.slice(best).join("")];
}
