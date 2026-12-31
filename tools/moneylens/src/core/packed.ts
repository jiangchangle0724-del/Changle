import type { DictionaryEntry } from "./classify";

/**
 * The merchants as the app downloads them (scripts/pack.mjs), taken apart: "#" and a category, then its entries, a line
 * each. What a statement prints, and after "=" the name; a bare "=" is the name of the line before, and no "=" at all
 * the same words with capitals ("NO FRILLS" is No Frills). After a "#" alone come the Chinese names: the name, "=", and
 * what it is in Chinese.
 */
export function unpacked(text: string): { list: DictionaryEntry[]; names: Record<string, string> } {
  const list: DictionaryEntry[] = [], names: Record<string, string> = {};
  let category = "", name = "";
  for (const line of text.split("\n")) {
    if (line[0] === "#") { category = line.slice(1); continue; }
    const [phrase = "", said] = line.split("=");
    if (!category) { names[phrase] = said!; continue; }
    name = said === undefined ? phrase.toLowerCase().replace(/(^| )./g, (c) => c.toUpperCase()) : said || name;
    list.push({ phrase, name, category });
  }
  return { list, names };
}
