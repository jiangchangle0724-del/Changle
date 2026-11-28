/**
 * What a layout keeps of a column's name (IMP-6), apart from the CSV reader: the import screen makes a layout from the
 * columns a person names (src/app/answers.ts), and the reader itself is loaded only where a file is read (UX-7).
 */
import { maskNumbers, tidy } from "./text";

/** A cell's words as the readers compare them: no accents, no case, words split by anything but letters, digits, $ and #. */
export const plain = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}$#]+/gu, " ").trim();

/** A cell as it may be shown or kept: numbers masked to their last four digits, spaces tidied, at most `most` characters. */
export const shown = (cell: string, most: number): string => tidy(maskNumbers(cell), most);

/** FNV-1a over a text's UTF-16 units, from a given start: a number the same text always gives. */
const fnv = (text: string, start: number): number => {
  let h = start >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
};

/**
 * What a layout keeps of a column's name: a mark the same name gives again, and not the name.
 * A header is meant to say "Date" or "Amount", but one may name the holder ("Description for
 * …"), and IMP-6 keeps no name. Two 32-bit FNV-1a hashes of the name's plain words: enough to
 * tell one bank's header from another's, and nothing to read the words back from. A layout kept
 * before marks were (its names as words) is still matched by the words.
 */
export const headerMark = (name: string): string => {
  const words = plain(shown(name, 40));
  return `~${fnv(words, 0x811c9dc5).toString(16).padStart(8, "0")}${fnv(words, 0x9e3779b9).toString(16).padStart(8, "0")}`;
};
