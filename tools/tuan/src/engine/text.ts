// Words as people type them: any characters, trimmed, not too long. Length counts characters as
// people see them, not code units.

// What's in a text and can't be seen. A phone number copied from an iPhone's contacts has a mark on either side of it that says
// which way it reads; words out of a chat or a web page have spaces of no width in them, a field cut short half an emoji.
const UNSEEN = /[\u0080-\u009f\u00ad\u034f\u061c\u180e\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]|\p{Cs}/gu;
/** The joiner that makes one emoji of several (a family, a cook), with what's on either side of it if that's an emoji. */
const JOINER = /(\p{Extended_Pictographic}\ufe0f?[\u{1f3fb}-\u{1f3ff}]?)?\u200d(?=(\p{Extended_Pictographic})?)/gu;
/** Letters that are blank. */
const BLANK = /[\u115f\u1160\u2800\u3164\uffa0]/g;
/** Marks piled on one letter until they cover the lines around it. */
const PILED = /(\p{M}{4})\p{M}+/gu;
/** A text as people see it, with nothing in it that isn't seen (T226): with such a thing two names that look the same are two, and an email has a letter too many. */
export const asSeen = (text: string): string => {
  const seen = text.replace(UNSEEN, "").replace(BLANK, " ").replace(PILED, "$1");
  return seen.includes("\u200d") ? seen.replace(JOINER, (all: string, before?: string, after?: string) => (before && after ? all : (before ?? ""))) : seen;
};

/** One line (a name, a title). Null when nothing is left. */
export function cleanLine(input: unknown, max: number): string | null {
  if (typeof input !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const one = asSeen(input.replace(/[\u0000-\u001f\u007f]+/g, " ")).replace(/\s+/g, " ").trim();
  const cut = cutAt(one, max);
  return cut || null;
}

/** A few lines (a note, an address): line breaks kept, everything else as cleanLine. "" when nothing is left. */
export function cleanLines(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  const lines = asSeen(input)
    .split(/\r?\n/)
    // eslint-disable-next-line no-control-regex
    .map((line) => line.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/[^\S\n]+/g, " ").trim());
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return cutAt(text, max);
}
/** …so many characters of it, and no half of an emoji that was joined at the cut. */
const cutAt = (text: string, max: number): string => Array.from(text).slice(0, max).join("").replace(/\u200d$/, "").trim();

/** Letters with a mark as the letters they are: crème, creme; phở, pho. */
const unmarkedLetters = (text: string): string =>
  /[\u00c0-\u024f\u1e00-\u1eff]/.test(text) ? text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/ø/g, "o").normalize("NFC") : text;
/** A text as searches compare it: width, case and marks set aside, and a phone's own quotes and dashes plain. (In whatever characters it's written too: src/engine/alike.ts.) */
export const asCompared = (text: string): string =>
  unmarkedLetters(asSeen(text).replace(/[\u2018\u2019\u02bc\u00b4`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").normalize("NFKC").toLowerCase());

// What a Chinese keyboard types wide (１２。５, ＠) is what it stands for.
/** A number as it's typed: its digits and its point. */
export const typedNumber = (text: string): string => asSeen(text).normalize("NFKC").replace(/。/g, ".").trim();
/** Its digits alone. */
export const typedDigits = (text: string): string => text.normalize("NFKC").replace(/\D/g, "");
/** An email as it's typed. */
export const typedEmail = typedNumber;
