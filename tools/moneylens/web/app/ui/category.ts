// A category's colour, apart from anything that draws: the charts, the swatches and the lines all ask here.
import { CATEGORIES } from "../../../src/core/classify";

/** The palette in styles.css is keyed by permanent ids. Only custom or unknown ids
 * borrow a colour, and no user-supplied text ever becomes a class name. */
export function categoryClass(category: string | null): string {
  if (category === null) return "category-unsorted";
  const builtIn = CATEGORIES.find((c) => c.id === category);
  if (builtIn) return `category-${builtIn.id}`;
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return `category-${CATEGORIES[hash % CATEGORIES.length]!.id}`;
}
