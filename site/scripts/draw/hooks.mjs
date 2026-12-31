// Node module hooks for drawing the site's own pages while it is built (scripts/draw/page.ts): a component brings its
// styles along, and here only its words and shapes are wanted; what Vite writes into a file is filled in; and what a page
// subscribes to in a browser (useSyncExternalStore) is read once.
const instead = { react: new URL("./react.mjs", import.meta.url).href, "react-dom": new URL("./react-dom.mjs", import.meta.url).href };

export async function resolve(specifier, context, next) {
  return instead[specifier] && context.parentURL?.includes("/site/src/") ? { url: instead[specifier], format: "module", shortCircuit: true } : next(specifier, context);
}

export async function load(url, context, next) {
  if (/\.css(\?|$)/.test(url)) return { format: "module", source: "", shortCircuit: true };
  const file = await next(url, context);
  if (!url.includes("/site/src/") || !file.source) return file;
  const source = typeof file.source === "string" ? file.source : Buffer.from(file.source).toString("utf8");
  return source.includes("import.meta.env") ? { ...file, source: `import.meta.env ??= { DEV: false, PROD: true, MODE: "production", BASE_URL: "/" };${source}` } : file;
}
