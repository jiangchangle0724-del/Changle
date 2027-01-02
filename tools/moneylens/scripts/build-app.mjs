// Builds the app's pages (web/app) into dist/app, which the Worker hands out (src/server/worker.ts,
// and `assets` in wrangler.jsonc):
//   index.html                  the app's page
//   demo.html                   the separate demo page
//   assets/demo-<hash>.js       the demo entry and invented vault (never loaded by the app)
//   assets/chunk-<hash>.js      shared modules (the page preloads only its static dependencies)
//   assets/<screen>-<hash>.js   on-demand screens (App.tsx)
//   assets/<screen>-<hash>.css  their styles, requested alongside the scripts (screen.tsx)
//   assets/app-<hash>.js|css    the script and the styles (the fonts, changle.ca's tokens, the app's own)
//   assets/pdf-<hash>.js        PDF.js, loaded only when a PDF is chosen (src/web/pdfload.ts)
//   assets/pdf-worker-<hash>.js PDF.js's worker, where a PDF's text is taken out (IMP-4)
//   assets/pdf-scans-<hash>.js  the same with what opens scanners' pictures, loaded only when a PDF turns out to be a scan
//   assets/reader-<hash>.js     the readers' worker, where a file is read, with a clock (IMP-4, UX-7: the readers'
//                               code is in it alone, loaded when a file is first read; src/web/readerload.ts)
//   assets/shops-<hash>.txt     the merchants the app knows, fetched beside the opening of a vault (pack.mjs)
//   assets/places-<hash>.bin    the shops in the cities' own lists, fetched for a line that nothing else files (src/app/local.ts)
//   assets/fonts/               the site's two fonts
//   assets/icon.svg             the tab's icon
//   manifest.webmanifest        the installed app's name, start page and icons
//   version.txt                 the same build id the app carries, served at /version
//   assets/*.png                the Home Screen icons, all drawn from icon.svg
//   licences.txt                the licences of the fonts, of Preact and of PDF.js, and where the lists of shops and the map are from
// A file under assets/ never changes under one name (its name carries a hash of what is in it, and
// the fonts and the icon do not change), so browsers keep them for a year; the page itself is
// never kept. Nothing is loaded from anywhere else, and no script is written into the page: the
// page's content security policy allows neither.
//   node scripts/build-app.mjs           build once
//   node scripts/build-app.mjs --watch   rebuild on change (plain names, nothing minified)
import { checkBudget, DEMO_BUDGET, firstScripts } from "./budget.mjs";
import { spelling, unpacking } from "./spelled.mjs";
import { mixer } from "./mix.mjs";
import { later, shops } from "./pack.mjs";
import * as esbuild from "esbuild";
import sharp from "sharp"; // already pinned in the build toolchain by Miniflare
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const watch = process.argv.includes("--watch");
const out = "dist/app";
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/assets/fonts`, { recursive: true });

for (const font of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`web/app/fonts/${font}`, `${out}/assets/fonts/${font}`);
await copyFile("web/app/icon.svg", `${out}/assets/icon.svg`);
await copyFile("web/app/manifest.webmanifest", `${out}/manifest.webmanifest`);

// Render the 64-unit SVG at 512px before sizing down. Apple and maskable icons need an opaque
// background all the way to the corners. Give the lens a 10% border for Android's circular safe zone.
const svg = await readFile("web/app/icon.svg");
const background = svg.toString().match(/<rect\b[^>]*\sfill="([^"]+)"/)[1];
const icon = (size) => sharp(svg, { density: 72 * 8 }).resize(size).png();
for (const size of [192, 512]) await icon(size).toFile(`${out}/assets/icon-${size}.png`);
await icon(180).flatten({ background }).toFile(`${out}/assets/apple-touch-icon.png`);
const pad = Math.ceil(512 * 0.1);
await icon(512 - 2 * pad).flatten({ background })
  .extend({ top: pad, bottom: pad, left: pad, right: pad, background })
  .toFile(`${out}/assets/icon-maskable-512.png`);

// (the lists and the map first: that is what 「名单的来源和许可」 leads here for)
const licences = [];
licences.push(readFile("web/app/licences/places.txt", "utf8").then((text) => `Lists of businesses that cities in Canada publish\n\n${text}`));
licences.push(readFile("web/app/licences/earth.txt", "utf8").then((text) => `The map: Natural Earth's coasts, and GeoNames' positions of towns\n\n${text}`));
licences.push(...["Unbounded", "Figtree"].map(async (name) => `${name} (font), SIL Open Font License 1.1\n\n${await readFile(`web/app/fonts/licences/${name}-OFL.txt`, "utf8")}`));
licences.push(readFile("node_modules/preact/LICENSE", "utf8").then((text) => `Preact, MIT License\n\n${text}`));
licences.push(readFile("node_modules/pdfjs-dist/LICENSE", "utf8").then((text) => `PDF.js (pdfjs-dist), Apache License 2.0. Changed: its worker also passes on what a PDF spells out for a glyph.\n\n${text}`));
for (const [name, file] of [["PDFium's JBIG2 and fax decoder, as PDF.js carries it", "JBIG2"], ["OpenJPEG, as PDF.js carries it", "OPENJPEG"]]) {
  licences.push(Promise.all([`LICENSE_${file}`, `LICENSE_PDFJS_${file}`].map((part) => readFile(`node_modules/pdfjs-dist/wasm/${part}`, "utf8"))).then((texts) => `${name}\n\n${texts.join("\n\n")}`));
}
licences.push(readFile("web/app/licences/onnxruntime.txt", "utf8").then((text) => `ONNX Runtime Web (onnxruntime-web), MIT License\n\n${text}`));
licences.push(readFile("node_modules/pdfjs-dist/LICENSE", "utf8").then((text) => `PP-OCRv4 mobile (PaddleOCR), Copyright (c) 2016 PaddlePaddle Authors, Apache License 2.0. Changed: put in ONNX's form, made simpler, their weights kept in 16 bits.\n\n${text}`));
await writeFile(`${out}/licences.txt`, `心里有数 · MoneyLens: third-party fonts, code and lists, and their licences.\n\n${(await Promise.all(licences)).join("\n\n")}`);

const first = async () => (await Promise.all(["web/app/fonts/fonts.css", "web/app/tokens.css", "web/app/styles.css"].map((file) => readFile(file, "utf8")))).join("\n");

// CSS entries give the screen sheets the same content hashes and watch behaviour as scripts.
const sheets = Object.fromEntries((await readdir("web/app/styles")).filter((file) => file.endsWith(".css"))
  .map((file) => [file.slice(0, -4), `web/app/styles/${file}`]));
// (the colours that never change are mixed here, not on the phone: mix.mjs)
const mix = async () => mixer([await first(), ...(await Promise.all(Object.values(sheets).map((file) => readFile(file, "utf8"))))].join("\n"));
const css = async () => (await mix())(await first());
const mixed = { name: "mixed", setup: (build) => build.onLoad({ filter: /[\\/]web[\\/]app[\\/]styles[\\/][^\\/]+\.css$/ }, async ({ path }) => ({ contents: (await mix())(await readFile(path, "utf8")), loader: "css" })) };
const sheetNames = (metafile) => Object.keys(metafile.outputs).filter((path) => path.endsWith(".css")).map((path) => path.split("/").pop()).sort();

async function page(metafile, cssName, styles, demo = false) {
  if (demo && Object.keys(metafile.inputs).some((path) => /src\/web\/(?:idbcache|remote)\.ts$/.test(path))) throw new Error("The demo carries the code that keeps a vault on the device, or that talks to the server (web/demo/nowhere.ts)");
  const said = await readFile("web/app/index.html", "utf8");
  // (a link to the demo says that it is one: nobody is asked to sign in, and the money in it is invented)
  const html = demo ? said.replace(/(<meta (?:name="|property="og:)description" content="[^"]*?。)([^"]*)/g, "$1这是演示，不用登录，里面的账都是编的。$2 This is the demo: no sign-in, and the money in it is invented.") : said;
  const filename = (path) => path.split("/").pop();
  const initial = firstScripts(metafile, demo ? "web/demo/main.tsx" : "web/app/main.tsx");
  const [js, ...shared] = initial.map(filename);
  const inputs = new Set(initial.flatMap((path) => Object.keys(metafile.outputs[path].inputs)));
  if (inputs.has("src/app/ask.ts") || inputs.has("web/app/ui/Ask.tsx")) throw new Error("Ask must load with its sheet");
  // Discover static dependencies with the entry, without preloading lazy screens.
  const links = shared.map((file) => '<link rel="modulepreload" href="/assets/' + file + '" />');
  // (the demo opens its vault at once: the merchants are asked for with its script, in the way src/web/shopsload.ts asks)
  if (demo) links.push(`<link rel="preload" href="/assets/${shopsName}" as="fetch" />`);
  // (what stands over the demo's home has styles of its own; its later screens bring theirs, as the app's do)
  const own = demo ? styles.filter((file) => inputs.has(`web/app/ui/${file.split(/[-.]/)[0]}.tsx`)) : [];
  for (const file of own) links.push('<link rel="stylesheet" href="/assets/' + file + '" />');
  // esbuild rewrites literal imports. Keep those same filenames for a retry
  // under a fresh URL, without fetching a second manifest on startup.
  const screens = Object.entries(metafile.outputs)
    .filter(([, output]) => output.entryPoint?.startsWith("web/app/ui/"))
    .map(([path]) => filename(path)).sort();
  const text = html.replace("__JS__", js).replace("__CSS__", cssName)
    .replace("<!-- modulepreload -->", links.join("\n    "))
    .replace("__SCREENS__", [...screens, ...styles.filter((file) => !file.startsWith("Demo"))].join(" "));
  await writeFile(out + (demo ? "/demo.html" : "/index.html"), text);
  return [cssName, ...own].map((file) => `${out}/assets/${file}`);
}

// PDF.js and its worker, each a plain script of its own (the page's policy lets scripts and workers come only from here).
// The worker says that it is up once it has started (src/web/pdfload.ts). They are the build for browsers that are not
// the newest, as on the statement check (scripts/build-check.mjs), with what it leaves to a phone some years old
// (web/app/older.ts) and none of the newer grammar such a phone cannot read (a static block, before iOS 16.4).
const hashed = (name, code, kind = "js") => `${name}-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.${kind}`;
const plain = (entry, taking = spelling) => esbuild.build({ entryPoints: [entry], loader: { ".txt": "text" }, plugins: [taking], bundle: true, format: "iife", target: ["es2022", "ios15"], minify: true, write: false, legalComments: "none", logLevel: "warning" });
const pdfCode = (await plain("web/app/pdfjs.ts")).outputFiles[0].text;
const workerCode = `${(await plain("web/app/pdfworker.ts")).outputFiles[0].text}\n;postMessage("moneylens-reader-up");\n`;
const scansCode = `${(await plain("web/app/pdfscans.ts", unpacking)).outputFiles[0].text}\n;postMessage("moneylens-reader-up");\n`;
const pdfName = watch ? "pdf.js" : hashed("pdf", pdfCode);
const workerName = watch ? "pdf-worker.js" : hashed("pdf-worker", workerCode);
await writeFile(`${out}/assets/${pdfName}`, pdfCode);
await writeFile(`${out}/assets/${workerName}`, workerCode);
const scansName = watch ? "pdf-scans.js" : hashed("pdf-scans", scansCode);
await writeFile(`${out}/assets/${scansName}`, scansCode);
// the readers, in a worker of their own (src/web/readerload.ts): not in the app's script
const readerCode = (await plain("web/app/reader.ts")).outputFiles[0].text;
const readerName = watch ? "reader.js" : hashed("reader", readerCode);
await writeFile(`${out}/assets/${readerName}`, readerCode);

const shopsText = await shops();
const shopsName = watch ? "shops.txt" : hashed("shops", shopsText, "txt");
await writeFile(`${out}/assets/${shopsName}`, shopsText);

// The shops in the cities' own lists (src/core/places.ts, made by scripts/places/build.ts), fetched for a line that nothing else files.
const placesBytes = await readFile("src/app/places.bin");
const placesName = watch ? "places.bin" : hashed("places", placesBytes, "bin");
await writeFile(`${out}/assets/${placesName}`, placesBytes);

// Reading pictures (web/app/ocr.ts): the worker, and what it fetches when a picture is first chosen. The runtime is the
// last one that comes for a single thread, with memory of its own: the newer ones want memory shared between threads
// from the start, four gigabytes of it kept free, which an iPhone does not have.
const ocrCode = (await plain("web/app/ocr.ts")).outputFiles[0].text;
const ocrName = watch ? "ocr.js" : hashed("ocr", ocrCode);
await writeFile(`${out}/assets/${ocrName}`, ocrCode);
const ocrFiles = await Promise.all([["ort", "wasm", "node_modules/onnxruntime-web/dist/ort-wasm-simd.wasm"], ["find", "onnx", "models/find.onnx"], ["read", "onnx", "models/read.onnx"]].map(async ([name, kind, path]) => {
  const bytes = await readFile(path), file = `${name}-${createHash("sha256").update(bytes).digest("hex").slice(0, 8).toUpperCase()}.${kind}`;
  await writeFile(`${out}/assets/${file}`, bytes);
  return { path: `/assets/${file}`, size: bytes.length };
}));
const ocr = { worker: `/assets/${ocrName}`, wasm: ocrFiles[0].path, find: ocrFiles[1].path, read: ocrFiles[2].path, sizes: ocrFiles.map((f) => f.size) };

// The app's version, kept with each consent (CON-4): the commit Cloudflare's build or GitHub's CI builds, or this
// checkout's, or "dev".
const commit = () => {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
const appVersion = (process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || commit() || "dev").replace(/[^A-Za-z0-9]/g, "").slice(0, 12) || "dev";
await writeFile(`${out}/version.txt`, appVersion);

const options = {
  entryPoints: { app: "web/app/main.tsx", ...sheets },
  define: { PLACES: JSON.stringify(`/assets/${placesName}`), PDF_SCRIPT: JSON.stringify(`/assets/${pdfName}`), PDF_WORKER: JSON.stringify(`/assets/${workerName}`), PDF_SCANS: JSON.stringify(`/assets/${scansName}`), READER_WORKER: JSON.stringify(`/assets/${readerName}`), SHOPS: JSON.stringify(`/assets/${shopsName}`), OCR: JSON.stringify(ocr), APP_VERSION: JSON.stringify(appVersion) },
  // (the documents a person agrees to, legal/*.md, taken in as their text: web/app/legal.ts)
  loader: { ".md": "text" },
  outdir: `${out}/assets`,
  format: "esm",
  splitting: true,
  chunkNames: "[name]-[hash]",
  metafile: true,
  bundle: true,
  target: ["es2019", "chrome80", "safari14.1"],
  jsx: "automatic",
  jsxImportSource: "preact",
  legalComments: "none",
  logLevel: "warning",
  plugins: [later, mixed],
};

// Building the demo separately keeps its in-memory server out of the app. Its screens load when they are opened, as the
// app's do, and have the app's names, by which one that failed to load is fetched afresh (web/app/ui/screen.tsx).
const demoScreens = ["Ask", ...[...(await readFile("web/app/ui/screens.ts", "utf8")).matchAll(/import\("\.\/(\w+)"\)/g)].map(([, name]) => name)];
// (what keeps a vault on the device, and what talks to the server, is not in it at all)
const nowhere = { name: "nowhere", setup: (build) => { build.onResolve({ filter: /\/src\/web\/(?:idbcache|remote)$/ }, () => ({ path: resolve("web/demo/nowhere.ts") })); } };
const demoOptions = { ...options, plugins: [nowhere, ...options.plugins], entryPoints: { demo: "web/demo/main.tsx", ...Object.fromEntries(demoScreens.map((name) => [name, `web/app/ui/${name}.tsx`])) }, chunkNames: "demo-[name]-[hash]" };

if (watch) {
  const pages = async ({ metafile }) => {
    if (!metafile) return;
    await writeFile(`${out}/assets/app.css`, await css());
    await page(metafile, "app.css", sheetNames(metafile));
  };
  const ctx = await esbuild.context({ ...options, sourcemap: "inline", plugins: [later, mixed, { name: "pages", setup: (build) => build.onEnd(pages) }] });
  const demo = await esbuild.context({ ...demoOptions, sourcemap: "inline", plugins: [...demoOptions.plugins, { name: "demo", setup: (build) => build.onEnd(({ metafile }) => metafile && page(metafile, "app.css", Object.keys(sheets).map(name => name + ".css"), true)) }] });
  await Promise.all([ctx.watch(), demo.watch()]);
  console.log("watching…");
} else {
  const bundle = (entry) => esbuild.build({ ...entry, minify: true, entryNames: "[name]-[hash]" });
  const [built, demo] = await Promise.all([bundle(options), bundle(demoOptions)]);
  const { code } = await esbuild.transform(await css(), { loader: "css", minify: true, target: options.target });
  const cssName = `app-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.css`;
  await writeFile(`${out}/assets/${cssName}`, code);
  const styles = sheetNames(built.metafile);
  const first = await page(built.metafile, cssName, styles), demoFirst = await page(demo.metafile, cssName, styles, true);
  if (process.argv.includes("--budget")) {
    checkBudget(built.metafile, first);
    checkBudget(demo.metafile, demoFirst, { entry: "web/demo/main.tsx", limits: DEMO_BUDGET, name: "The demo's" });
  }
  const outputs = { ...built.metafile.outputs, ...demo.metafile.outputs };
  const size = (ext) => Object.entries(outputs).reduce((sum, [name, file]) => sum + (name.endsWith(ext) ? file.bytes : 0), 0);
  console.log(`dist/app: scripts (app, demo and all screens) ${Math.round(size(".js") / 1024)} KB, styles ${Math.round(Buffer.byteLength(code) / 1024)} KB first + ${Math.round(size(".css") / 1024)} KB for screens and demo, the readers ${Math.round(readerCode.length / 1024)} KB (when a file is read), PDF.js ${Math.round(pdfCode.length / 1024)} KB and its worker ${Math.round(workerCode.length / 1024)} KB (when a PDF is chosen)`);
}
