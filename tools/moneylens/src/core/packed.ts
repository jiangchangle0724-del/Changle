import type { DictionaryEntry } from "./classify";

/**
 * The dictionary as the app downloads it (scripts/pack.mjs), taken apart: "#" and a category, then its entries, a line
 * each. What a statement prints, and after "=" the name; a bare "=" is the name of the line before, and no "=" at all
 * the same words with capitals ("NO FRILLS" is No Frills).
 */
export function unpacked(text: string): DictionaryEntry[] {
  const entries: DictionaryEntry[] = [];
  let category = "", name = "";
  for (const line of text.split("\n")) {
    if (line[0] === "#") { category = line.slice(1); continue; }
    const [phrase = "", said] = line.split("=");
    name = said === undefined ? phrase.toLowerCase().replace(/(^| )./g, (c) => c.toUpperCase()) : said || name;
    entries.push({ phrase, name, category });
  }
  return entries;
}
