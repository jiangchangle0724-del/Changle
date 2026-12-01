// A category's colour, apart from anything that draws: the charts, the swatches and the lines all ask here.
import { CATEGORIES } from "../../../src/core/classify";

/** The class of a category's ink (styles.css, `.category-0` to `.category-16`): a category keeps its colour as its amount and position in a list change. */
export function categoryClass(category: string | null): string {
  if (category === null) return "category-unsorted";
  const builtIn = CATEGORIES.findIndex((c) => c.id === category);
  const index = builtIn < 0 ? [...category].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) : builtIn;
  return `category-${index % 17}`;
}
