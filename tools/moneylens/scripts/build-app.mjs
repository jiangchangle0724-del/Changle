// Builds the app's pages (web/app) into dist/app, which the Worker hands out (src/server/worker.ts,
// and `assets` in wrangler.jsonc):
//   index.html                  the app's page
//   demo.html                   the separate demo page
//   assets/demo-<hash>.js       the demo entry and invented vault (never loaded by the app)
//   assets/app-<hash>.js|css    the script and the styles (the fonts, changle.ca's tokens, the app's own)
//   assets/pdf-<hash>.js        PDF.js, loaded only when a PDF is chosen (src/web/pdfload.ts)
//   assets/pdf-worker-<hash>.js PDF.js's worker, where a PDF's text is taken out (IMP-4)
//   assets/reader-<hash>.js     the readers' worker, where a file is read, with a clock (IMP-4, UX-7: the readers'
//                               code is in it alone, loaded when a file is first read; src/web/readerload.ts)
//   assets/fonts/               the site's two fonts
//   assets/icon.svg             the tab's icon
//   licences.txt                the licences of the fonts, of Preact and of PDF.js
// A file under assets/ never changes under one name (its name carries a hash of what is in it, and
// the fonts and the icon do not change), so browsers keep them for a year; the page itself is
// never kept. Nothing is loaded from anywhere else, and no script is written into the page: the
// page's content security policy allows neither.
//   node scripts/build-app.mjs           build once
//   node scripts/build-app.mjs --watch   rebuild on change (plain names, nothing minified)
import * as esbuild from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const watch = process.argv.includes("--watch");
const out = "dist/app";
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/assets/fonts`, { recursive: true });

for (const font of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`web/app/fonts/${font}`, `${out}/assets/fonts/${font}`);
await copyFile("web/app/icon.svg", `${out}/assets/icon.svg`);

const licences = ["Unbounded", "Figtree"].map(async (name) => `${name} (font), SIL Open Font License 1.1\n\n${await readFile(`web/app/fonts/licences/${name}-OFL.txt`, "utf8")}`);
licences.push(readFile("node_modules/preact/LICENSE", "utf8").then((text) => `Preact, MIT License\n\n${text}`));
licences.push(readFile("node_modules/pdfjs-dist/LICENSE", "utf8").then((text) => `PDF.js (pdfjs-dist), Apache License 2.0\n\n${text}`));
await writeFile(`${out}/licences.txt`, `心里有数 · MoneyLens: third-party fonts and code, and their licences.\n\n${(await Promise.all(licences)).join("\n\n")}`);

const css = async () => (await Promise.all(["web/app/fonts/fonts.css", "web/app/tokens.css", "web/app/styles.css"].map((file) => readFile(file, "utf8")))).join("\n");

async function page(js, cssName, name = "index.html") {
  const html = await readFile("web/app/index.html", "utf8");
  await writeFile(`${out}/${name}`, html.replace("__JS__", js).replace("__CSS__", cssName));
}

// PDF.js and its worker, each a plain script of its own (the page's policy lets scripts and workers come only from here).
// The worker says that it is up once it has started (src/web/pdfload.ts). They are the build for browsers that are not
// the newest, as on the statement check (scripts/build-check.mjs).
const hashed = (name, code) => `${name}-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.js`;
const plain = (entry) => esbuild.build({ entryPoints: [entry], bundle: true, format: "iife", target: "es2022", minify: true, write: false, legalComments: "none", logLevel: "warning" });
const pdfCode = (await plain("web/app/pdfjs.ts")).outputFiles[0].text;
const workerCode = `${(await plain("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs")).outputFiles[0].text}\n;postMessage("moneylens-reader-up");\n`;
const pdfName = watch ? "pdf.js" : hashed("pdf", pdfCode);
const workerName = watch ? "pdf-worker.js" : hashed("pdf-worker", workerCode);
await writeFile(`${out}/assets/${pdfName}`, pdfCode);
await writeFile(`${out}/assets/${workerName}`, workerCode);
// the readers, in a worker of their own (src/web/readerload.ts): not in the app's script
const readerCode = (await plain("web/app/reader.ts")).outputFiles[0].text;
const readerName = watch ? "reader.js" : hashed("reader", readerCode);
await writeFile(`${out}/assets/${readerName}`, readerCode);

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

const options = {
  entryPoints: { app: "web/app/main.tsx", demo: "web/demo/main.tsx" },
  define: { PDF_SCRIPT: JSON.stringify(`/assets/${pdfName}`), PDF_WORKER: JSON.stringify(`/assets/${workerName}`), READER_WORKER: JSON.stringify(`/assets/${readerName}`), APP_VERSION: JSON.stringify(appVersion) },
  // (the documents a person agrees to, legal/*.md, taken in as their text: web/app/legal.ts)
  loader: { ".md": "text" },
  outdir: `${out}/assets`,
  format: "iife",
  bundle: true,
  target: ["es2019", "chrome80", "safari14.1"],
  jsx: "automatic",
  jsxImportSource: "preact",
  legalComments: "none",
  logLevel: "warning",
};

if (watch) {
  const styles = async () => writeFile(`${out}/assets/app.css`, await css());
  await styles();
  await page("app.js", "app.css");
  await page("demo.js", "app.css", "demo.html");
  const ctx = await esbuild.context({ ...options, sourcemap: "inline", plugins: [{ name: "styles", setup: (build) => build.onEnd(styles) }] });
  await ctx.watch();
  console.log("watching…");
} else {
  const built = await esbuild.build({ ...options, minify: true, entryNames: "[name]-[hash]", metafile: true });
  const js = Object.keys(built.metafile.outputs)
    .find((file) => /\/app-[^/]+\.js$/.test(file))
    .split("/")
    .pop();
  const { code } = await esbuild.transform(await css(), { loader: "css", minify: true, target: options.target });
  const cssName = `app-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.css`;
  await writeFile(`${out}/assets/${cssName}`, code);
  await page(js, cssName);
  const demoJs = Object.keys(built.metafile.outputs).find((file) => /\/demo-[^/]+\.js$/.test(file)).split("/").pop();
  await page(demoJs, cssName, "demo.html");
  const size = Object.values(built.metafile.outputs).reduce((sum, file) => sum + file.bytes, 0);
  console.log(`dist/app: scripts (app and demo) ${Math.round(size / 1024)} KB, styles ${Math.round(code.length / 1024)} KB, the readers ${Math.round(readerCode.length / 1024)} KB (when a file is read), PDF.js ${Math.round(pdfCode.length / 1024)} KB and its worker ${Math.round(workerCode.length / 1024)} KB (when a PDF is chosen)`);
}
