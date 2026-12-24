// Names and titles as people type them: any characters, trimmed, one line, not too long.

/** Null when nothing is left. Length counts characters as people see them, not code units. */
export function cleanText(input: unknown, max: number): string | null {
  if (typeof input !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const one = input.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  const cut = Array.from(one).slice(0, max).join("").trim();
  return cut || null;
}

const HAN = /\p{Script=Han}/u;
const LATIN = /[\p{Script=Latin}\d]/u;
/**
 * A name where it stands in a Chinese sentence: one that starts or ends in Latin letters has a space
 * between it and the Chinese beside it ("你该给 Kevin", "Kevin 付的"). `before` and `after`: what stands there.
 */
export function spaced(name: string, before = "", after = ""): string {
  const letters = [...name];
  const gap = (mine = "", theirs: string) => (LATIN.test(mine) && HAN.test(theirs) ? " " : "");
  return `${gap(letters[0], before)}${name}${gap(letters[letters.length - 1], after)}`;
}

/** The same words at the head of a line: "every Saturday", "Every Saturday". */
export const capital = (words: string): string => words.slice(0, 1).toUpperCase() + words.slice(1);
