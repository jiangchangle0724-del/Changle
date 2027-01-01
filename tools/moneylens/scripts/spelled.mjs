// What a PDF spells out for a glyph that is no letter by itself ("ActualText"). A browser prints a minus between figures,
// or figures all of one width, as such glyphs of the font's own, and says beside each what it reads as; PDF.js passes
// over that, and "−$12.34" came out as "$12.34" with a mark nobody can read before it. This adds one property to what its
// worker sends of marked content, as the worker is built (build-app.mjs, build-check.mjs); src/web/pdf.ts puts it in the
// glyph's place.
// PDF.js is kept at one version: written another way in a new one, this stops the build instead of doing nothing.
import { readFile } from "node:fs/promises";

const MARK = /(=(\w+)\[1\]instanceof (\w+)\?\2\[1\]\.get\("MCID"\):null;[^;]{1,60}type:"beginMarkedContentProps",id:[^;]{1,120},tag:\2\[0\]instanceof \w+\?\2\[0\]\.name:null)\}/g;

export function spelled(worker) {
  let found = 0;
  const made = worker.replace(MARK, (_, item, args, dict) => {
    found++;
    const said = `${args}[1].get("ActualText")`;
    return `${item},said:${args}[1]instanceof ${dict}&&"string"==typeof ${said}?${said}:null}`;
  });
  if (found !== 1) throw new Error(`PDF.js's worker names its marked content ${found} times, not once: look at scripts/spelled.mjs`);
  return made;
}

/** The same as a plugin of esbuild's, for a build that takes the worker in. */
export const spelling = {
  name: "spelled",
  setup: (build) => build.onLoad({ filter: /pdf\.worker\.min\.mjs$/ }, async ({ path }) => ({ contents: spelled(await readFile(path, "utf8")), loader: "js" })),
};

// What scanners write black and white pages in (JBIG2, and a fax's coding), and what some write colours in (JPEG 2000),
// PDF.js opens with WebAssembly, or, where that is not to be had, with a script that does the same, fetched when such a
// picture is met. No policy of ours lets its worker do either (src/server/worker.ts). A scan's worker has those scripts in
// it from the start (web/app/pdfscans.ts), and asks for them there.
const FETCHED = /await\(import\(\s*(?:\/\*[^*]*\*\/\s*)*`\$\{[^`}]+\}\$\{this\._noWasmFilename\}`\)\)/g;

export function unpacked(worker) {
  let found = 0;
  const made = worker.replace(FETCHED, () => (found++, "{default:globalThis.MoneyLensScans[this._noWasmFilename]}"));
  if (found !== 1) throw new Error(`PDF.js's worker fetches what opens a scan's pictures in ${found} places, not one: look at scripts/spelled.mjs`);
  return made;
}
export const unpacking = {
  name: "unpacked",
  setup: (build) => build.onLoad({ filter: /pdf\.worker\.min\.mjs$/ }, async ({ path }) => ({ contents: unpacked(spelled(await readFile(path, "utf8"))), loader: "js" })),
};
