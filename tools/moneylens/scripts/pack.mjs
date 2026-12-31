// The merchants the app knows (src/app/dictionary.ts, dictionary-zh.ts, placewords.ts) go out as text, a third of their
// size as code: a line for each entry, under a line for its category, then the words that say what a place is, a line
// for each category, and then the Chinese names. It is a file of its own, which the
// app fetches beside the opening of a vault and takes apart (src/web/shopsload.ts; src/core/packed.ts says how it is
// written). The sources stay lists: this runs only where the app is built.
import * as esbuild from "esbuild";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const titled = (phrase) => phrase.toLowerCase().replace(/(^| )./g, (c) => c.toUpperCase());

export function pack(entries, names = {}, words = []) {
  const lines = [];
  let category = "", name = "";
  for (const entry of entries) {
    if (/[=\n]|^[#*^]/.test(entry.phrase) || /[=\n]/.test(entry.name) || !entry.phrase || !entry.name || !entry.category) throw new Error(`An entry that cannot be packed: ${entry.phrase}`);
    if (entry.category !== category) lines.push(`#${(category = entry.category)}`);
    lines.push((entry.whole ? "^" : "") + entry.phrase + (entry.name === titled(entry.phrase) ? "" : entry.name === name ? "=" : `=${entry.name}`));
    name = entry.name;
  }
  for (const { phrase, flow } of words) if (flow || !/^[^=\n,^]+$/.test(phrase)) throw new Error(`A word that cannot be packed: ${phrase}`);
  for (const of of new Set(words.map((w) => w.category))) lines.push(`*${of}=${words.filter((w) => w.category === of).map((w) => (w.name ? "^" : "") + w.phrase).join(",")}`);
  if (Object.keys(names).length) lines.push("#");
  for (const [name, chinese] of Object.entries(names)) {
    if (/[=\n]|^[#*]/.test(name) || /[=\n]/.test(chinese) || !name || !chinese) throw new Error(`A name that cannot be packed: ${name}`);
    lines.push(`${name}=${chinese}`);
  }
  return lines.join("\n");
}

/** The file: the three lists, packed. */
export async function shops() {
  const [{ DICTIONARY }, { ZH_NAMES }, { WORDS }] = await Promise.all(["dictionary", "dictionary-zh", "placewords"].map(async (name) => {
    const { code } = await esbuild.transform(await readFile(`src/app/${name}.ts`, "utf8"), { loader: "ts", format: "esm" });
    return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
  }));
  return pack(DICTIONARY, ZH_NAMES, WORDS);
}

/** For esbuild: the app's own `shops`, which fetches that file, in place of the one that has the lists in it. */
export const later = {
  name: "later",
  setup: (build) => build.onResolve({ filter: /\/shops$/ }, ({ resolveDir, path }) => (resolve(resolveDir, path) === resolve("src/app/shops") ? { path: resolve("src/web/shopsload.ts") } : undefined)),
};
