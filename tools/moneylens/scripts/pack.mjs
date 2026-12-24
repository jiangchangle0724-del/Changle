// The dictionary of merchants (src/app/dictionary.ts) goes out as text, a third of its size as code: a line for each
// entry, under a line for its category. The app takes it apart again as it starts (src/core/packed.ts, which says how
// it is written). The source stays a list of entries: this runs only where the app is built.
import * as esbuild from "esbuild";
import { readFile } from "node:fs/promises";
import { dirname } from "node:path";

const titled = (phrase) => phrase.toLowerCase().replace(/(^| )./g, (c) => c.toUpperCase());

export function pack(entries) {
  const lines = [];
  let category = "", name = "";
  for (const entry of entries) {
    if (/[=\n]|^#/.test(entry.phrase) || /[=\n]/.test(entry.name) || !entry.name) throw new Error(`An entry that cannot be packed: ${entry.phrase}`);
    if (entry.category !== category) lines.push(`#${(category = entry.category)}`);
    lines.push(entry.phrase + (entry.name === titled(entry.phrase) ? "" : entry.name === name ? "=" : `=${entry.name}`));
    name = entry.name;
  }
  return lines.join("\n");
}

/** For esbuild: the dictionary's module, its list packed. */
export const packed = {
  name: "packed",
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/]app[\\/]dictionary\.ts$/ }, async ({ path }) => {
      const { code } = await esbuild.transform(await readFile(path, "utf8"), { loader: "ts", format: "esm" });
      const { DICTIONARY } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
      return { contents: `import { unpacked } from "../core/packed";\nexport const DICTIONARY = /* @__PURE__ */ unpacked(${JSON.stringify(pack(DICTIONARY))});\n`, loader: "ts", resolveDir: dirname(path) };
    });
  },
};
