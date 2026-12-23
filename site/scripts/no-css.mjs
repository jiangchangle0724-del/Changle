// A Node module hook for drawing the site's own components while it is built (cards.ts): a component brings its styles
// along, and here only its words and shapes are wanted. The page has the styles already.
export async function load(url, context, next) {
  return url.endsWith(".css") ? { format: "module", source: "", shortCircuit: true } : next(url, context);
}
