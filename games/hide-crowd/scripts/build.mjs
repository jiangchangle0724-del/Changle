// Build the game's pages into dist/client/hide (served at changle.ca/hide by the Worker):
//   app.html, app.js (the lobby and screens), arena.js (three.js and the 3D arena, loaded when a round
//   starts), app.css (fonts, changle.ca's tokens, the game's styles), fonts/, art/, licences.txt.
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change
//   node scripts/build.mjs --maps    with maps back to the source beside the scripts (scripts/where.mjs; never published)
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { cp, copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { pageHeaders } from "../../../site/scripts/headers.mjs";
import { turnable } from "./turn-css.mjs";

const watch = process.argv.includes("--watch");
const maps = process.argv.includes("--maps");
const out = "dist/client/hide";
await rm("dist/client", { recursive: true, force: true });
await mkdir(out, { recursive: true });

// The art (credited in src/client/ui/Credits.tsx and DESIGN.md) and the fonts ship as files.
await cp("src/client/art", `${out}/art`, { recursive: true });
await mkdir(`${out}/fonts`, { recursive: true });
const fonts = ["unbounded.woff2", "figtree.woff2"];
for (const font of fonts) await copyFile(`src/client/fonts/${font}`, `${out}/fonts/${font}`);

// A phone keeps the art, the fonts and the split-off scripts for good (_headers): each address carries a
// mark of what's in the file (art() in src/client/base.ts), so a release sends again only what changed.
const mark = async (file) => createHash("sha256").update(await readFile(file)).digest("hex").slice(0, 8);
const artMarks = {};
for (const entry of await readdir("src/client/art", { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = `${entry.parentPath}/${entry.name}`;
  artMarks[file.slice("src/client/art/".length)] = await mark(file);
}
const fontMarks = Object.fromEntries(await Promise.all(fonts.map(async (font) => [font, await mark(`src/client/fonts/${font}`)])));
const markFonts = (text) => fonts.reduce((so, font) => so.replaceAll(`fonts/${font}`, `fonts/${font}?v=${fontMarks[font]}`), text);
const FOR_GOOD = "  Cache-Control: public, max-age=31536000, immutable\n";
// (a page that walks itself, for the pictures from Apple's iPhone simulator: scripts/ios-look.mjs; never online)
const look = process.env.LOOK === "1";
if (look) await copyFile("scripts/ios-look-page.js", `${out}/look.js`);
const html = (await readFile("src/client/index.html", "utf8")).replace("  </body>", look ? '    <script src="/hide/look.js"></script>\n  </body>' : "  </body>");
// app.html, not index.html: the bare /hide leads to the game's card on changle.ca, which the Worker
// decides, so no file may answer it first.
await writeFile(`${out}/app.html`, markFonts(html).replace("art/share.jpg", `art/share.jpg?v=${artMarks["share.jpg"]}`));
// What the page says of itself to a browser (site/scripts/headers.mjs): its own scripts only, and
// WebAssembly for the 3D models' decoder.
const said = pageHeaders("/hide/*", { pages: [await readFile(`${out}/app.html`, "utf8")], more: { "script-src": ["'wasm-unsafe-eval'"] } });
await writeFile("dist/client/_headers", ["/hide/art/*", "/hide/fonts/*", "/hide/parts/*"].map((path) => `${path}\n${FOR_GOOD}`).join("\n") + said);
// (the site's tokens have a few sizes by the screen's width: by the picture's, here)
const css = async () =>
  markFonts(await readFile("src/client/fonts/fonts.css", "utf8")) + "\n" + (await readFile("src/client/tokens.css", "utf8")).replace(/([\d.]+)vw\b/g, "calc($1 * var(--vw))") + "\n" + turnable(await readFile("src/client/styles.css", "utf8"));
await writeFile(`${out}/app.css`, await css());

// Third-party licences in full: the bundles carry no comments, so the texts ship beside them.
const MIT = (holder) => `MIT License

Copyright (c) ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES
OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const THIRD_PARTY = [
  ["Preact", "https://preactjs.com/", "node_modules/preact/LICENSE"],
  ["three.js", "https://threejs.org/", "node_modules/three/LICENSE"],
  // its licence is only in the header of its source
  ["qrcode-generator", "https://github.com/kazuhikoarase/qrcode-generator", MIT("2009 Kazuhiko Arase")],
  ["Unbounded (font)", "https://fonts.google.com/specimen/Unbounded", "src/client/fonts/licences/Unbounded-OFL.txt"],
  ["Figtree (font)", "https://fonts.google.com/specimen/Figtree", "src/client/fonts/licences/Figtree-OFL.txt"]
];
let licences = "藏在人群里 · Hide in the Crowd: third-party code and fonts, and their licences.\n" +
  "The art: see the credits page (/hide/credits) and DESIGN.md.\n\n";
for (const [name, url, file] of THIRD_PARTY) {
  const text = file.startsWith("MIT License") ? file : await readFile(file, "utf8").catch(() => null);
  if (!text) throw new Error(`missing licence text for ${name}: ${file}`);
  licences += `${"=".repeat(78)}\n${name}\n${url}\n${"=".repeat(78)}\n\n${text.trim()}\n\n`;
}
await writeFile(`${out}/licences.txt`, licences);

/** the commit: a page that breaks says which one it was built from (src/client/oops.ts) */
const BUILD = (process.env.WORKERS_CI_COMMIT_SHA ?? process.env.GITHUB_SHA ?? "").slice(0, 8) || "here";

const context = await esbuild.context({
  entryPoints: { app: "src/client/main.tsx" },
  outdir: out,
  bundle: true,
  // the 3D arena (three.js) is its own file, fetched when a round starts: the lobby opens fast
  splitting: true,
  format: "esm",
  chunkNames: "parts/[name]-[hash]",
  define: { ART_MARKS: JSON.stringify(artMarks), BUILD: JSON.stringify(BUILD) },
  minify: !watch,
  sourcemap: watch ? "inline" : maps ? "external" : false,
  target: ["es2020", "chrome80", "safari14.1"],
  jsx: "automatic",
  jsxImportSource: "preact",
  legalComments: "none",
  logLevel: "info",
  metafile: true
});
if (watch) {
  await context.watch();
  console.log("watching…");
} else {
  const result = await context.rebuild();
  await context.dispose();
  const sizes = Object.entries(result.metafile.outputs)
    .filter(([file]) => file.endsWith(".js"))
    .map(([file, info]) => `${file.replace(`${out}/`, "")} ${(info.bytes / 1024).toFixed(0)} KB`);
  console.log(sizes.join("\n"));
}
