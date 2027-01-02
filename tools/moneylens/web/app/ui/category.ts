// A category's colour, apart from anything that draws: the charts, the swatches and the lines all ask here.
import { CATEGORIES } from "../../../src/core/classify";

/** A category's name in the middle of an English sentence: in small letters, but one the person named as they wrote it. */
export const inSentence = (category: string | null, name: string): string => (category === null || CATEGORIES.some((c) => c.id === category) ? name.toLowerCase() : name);

/** (not one that is never offered: a category of the person's own keeps the colour it has, whatever is added to those) */
const LENT = CATEGORIES.filter((c) => !c.hidden);
/** The palette in styles.css is keyed by permanent ids. Only custom or unknown ids
 * borrow a colour, and no user-supplied text ever becomes a class name. */
export function categoryClass(category: string | null): string {
  if (category === null) return "category-unsorted";
  const builtIn = CATEGORIES.find((c) => c.id === category);
  if (builtIn) return `category-${builtIn.id}`;
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return `category-${LENT[hash % LENT.length]!.id}`;
}
