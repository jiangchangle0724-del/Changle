import type { DictionaryEntry, Hint } from "./classify";

/**
 * The merchants as the app downloads them (scripts/pack.mjs), taken apart: "#" and a category, then its entries, a line
 * each. What a statement prints ("^" before it: only as the whole of a name), and after "=" the name; a bare "=" is the
 * name of the line before, and no "=" at all the same words with capitals ("NO FRILLS" is No Frills). "*" and a category
 * begins the words that say a place is of it, all on one line ("^" before one that is a person's name too). After a "#"
 * alone come the Chinese names: the name, "=", and what it is in Chinese.
 */
export function unpacked(text: string): { list: DictionaryEntry[]; names: Record<string, string>; words: Hint[] } {
  const list: DictionaryEntry[] = [], names: Record<string, string> = {}, words: Hint[] = [];
  let category = "", name = "";
  for (const line of text.split("\n")) {
    if (line[0] === "#") { category = line.slice(1); continue; }
    if (line[0] === "*") {
      const [of = "", all = ""] = line.slice(1).split("=");
      for (const word of all.split(",")) words.push(word[0] === "^" ? { phrase: word.slice(1), category: of, name: true } : { phrase: word, category: of });
      continue;
    }
    const [said = "", called] = line.split("=");
    if (!category) { names[said] = called!; continue; }
    const whole = said[0] === "^", phrase = whole ? said.slice(1) : said;
    name = called === undefined ? phrase.toLowerCase().replace(/(^| )./g, (c) => c.toUpperCase()) : called || name;
    list.push({ phrase, name, category, ...(whole ? { whole } : {}) });
  }
  return { list, names, words };
}
