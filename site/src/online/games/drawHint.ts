/*
 * 你画我猜's hint for an English word, as the rooms server sends it: a blank for each letter, with the
 * word's spaces and hyphens as they are ("______ ________ __ ________" for Living paycheck to paycheck).
 * For a Chinese word it sends how many characters, and how many letters if it has any. As the round
 * runs down a letter or two take the place of their blanks, and the Chinese comes with one character
 * shown ("_伞").
 */

/** The hint in Chinese: "3 个字", or for 深夜emo "2 个字加 3 个字母" (a rooms server from before letters were counted sends none). */
export function hintZh(hint: { zh: number; latin?: number }) {
  return hint.latin ? `${hint.zh} 个字加 ${hint.latin} 个字母` : `${hint.zh} 个字`;
}

/**
 * The hint as a phone shows it: the blanks spaced out, a wide gap between words, and each word's
 * blanks kept together on one line (a no-break space inside a word, an em space between words, where
 * a line may break). Plain spaces would collapse into one and the words would run together.
 */
export function hintBlanks(en: string) {
  return en
    .split(" ")
    .filter(Boolean)
    .map((word) => Array.from(word).join(" "))
    .join(" ");
}

/**
 * What a screen reader says instead of the blanks: "6 letters", "4 words: 6, 8, 2 and 8 letters", and
 * any letters shown as the round runs down ("8 letters; letter 1 is U, letter 5 is e").
 */
export function hintSay(en: string) {
  const lengths = en
    .split(" ")
    .map((word) => (word.match(/[_\p{L}\p{N}]/gu) ?? []).length)
    .filter((n) => n > 0);
  const last = lengths[lengths.length - 1];
  const size = lengths.length <= 1 ? `${lengths[0] ?? 0} letters` : `${lengths.length} words: ${lengths.slice(0, -1).join(", ")} and ${last} letters`;
  const shown = [...en.replace(/[^_\p{L}\p{N}]/gu, "")].flatMap((c, i) => (c === "_" ? [] : [`letter ${i + 1} is ${c}`]));
  return shown.length ? `${size}; ${shown.join(", ")}` : size;
}

/** The Chinese with one character shown, as a phone shows it: "_ 伞", spaced like the English blanks. */
export function hintZhShown(zhShown: string) {
  return Array.from(zhShown).join(" ");
}

/** What a screen reader says for it: "2 个字，第 2 个是伞". */
export function hintZhSay(zhShown: string) {
  const chars = Array.from(zhShown);
  const at = chars.findIndex((c) => c !== "_");
  return at < 0 ? `${chars.length} 个字` : `${chars.length} 个字，第 ${at + 1} 个是${chars[at]}`;
}
