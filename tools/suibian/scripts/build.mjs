// Build the web pages into dist/client/eat (served at changle.ca/eat).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change
//   PLAIN=1 node scripts/build.mjs   with every name readable, to see in a profile what takes the time
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { pageHeaders } from "../../../site/scripts/headers.mjs";

const watch = process.argv.includes("--watch");
const minify = !watch && !process.env.PLAIN;
// Everything the worker serves sits under /eat, so the files do too (dist/client is the root).
const out = "dist/client/eat";
await rm("dist/client", { recursive: true, force: true });
await mkdir(`${out}/fonts`, { recursive: true });

for (const font of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`src/client/fonts/${font}`, `${out}/fonts/${font}`);
const licences = await Promise.all(["Unbounded", "Figtree"].map(async (name) => `${name} (font), SIL Open Font License 1.1\n\n${await readFile(`src/client/fonts/licences/${name}-OFL.txt`, "utf8")}`));
await writeFile(`${out}/licences.txt`, `随便 · Whatever's Fine: third-party fonts and their licences.\n\n${licences.join("\n\n")}`);

// Every dish as a picture (scripts/pictures.mjs), under one fingerprint: a page asks for them with it, so a
// phone keeps them for good, and a page still open from before a deploy finds them too (same names).
await mkdir(`${out}/dish`, { recursive: true });
const fingerprint = createHash("sha256");
for (const file of (await readdir("src/client/pictures/dish")).filter((f) => f.endsWith(".webp")).sort()) {
  fingerprint.update(await readFile(`src/client/pictures/dish/${file}`));
  await copyFile(`src/client/pictures/dish/${file}`, `${out}/dish/${file}`);
}

const target = ["es2019", "chrome80", "safari14.1"];
// The shared styles first, then each screen's (styles/*.css by name), and the motion rules last.
const sheets = async () => {
  const own = (await readdir("src/client/styles")).filter((f) => f.endsWith(".css") && f !== "motion.css").sort();
  return ["src/client/fonts/fonts.css", "src/client/tokens.css", "src/client/styles.css", ...own.map((f) => `src/client/styles/${f}`), "src/client/styles/motion.css"];
};
const styles = async () => {
  const css = (await Promise.all((await sheets()).map((file) => readFile(file, "utf8")))).join("\n");
  const { code } = await esbuild.transform(css, { loader: "css", minify, target });
  await writeFile(`${out}/app.css`, code);
};

const ctx = await esbuild.context({
  entryPoints: { app: "src/client/main.tsx" },
  outdir: out,
  format: "iife",
  bundle: true,
  minify,
  sourcemap: watch ? "inline" : false,
  target,
  jsx: "automatic",
  jsxImportSource: "preact",
  define: { DISHES: JSON.stringify(fingerprint.digest("hex").slice(0, 8)) },
  legalComments: "none",
  logLevel: "info",
  plugins: [{ name: "styles", setup: (build) => build.onEnd(styles) }],
});
// The app's page: /eat/ (home), and the worker serves it for /eat/r/1234 and /eat/r/1234/rate too.
// Beside it, plain pages at /eat/privacy and /eat/terms (Google sign-in needs both to be public), the
// icons and the picture a link shows (scripts/pictures.mjs), and how long each may be kept.
const pages = ["index.html", "privacy.html", "terms.html"];
for (const file of pages) await copyFile(`src/client/${file}`, `${out}/${file}`);
for (const file of (await readdir("src/client/pictures")).filter((f) => f.includes("."))) await copyFile(`src/client/pictures/${file}`, `${out}/${file}`);
await copyFile("src/client/manifest.webmanifest", `${out}/manifest.webmanifest`);
/** What the pages say of themselves to a browser (site/scripts/headers.mjs): their own scripts only. From elsewhere: Google's photos of a place. */
async function said() {
  const texts = await Promise.all(pages.map((file) => readFile(`${out}/${file}`, "utf8")));
  await writeFile("dist/client/_headers", (await readFile("src/client/_headers", "utf8")) + pageHeaders("/eat/*", { pages: texts, more: { "img-src": ["https://*.googleusercontent.com"] }, may: ["geolocation"] }));
}

/** app.js → app.3f9c2a71.js, in every page: a phone keeps it until there's a new one, without asking. */
async function named() {
  for (const file of ["app.js", "app.css"]) {
    const hash = createHash("sha256").update(await readFile(`${out}/${file}`)).digest("hex").slice(0, 8);
    const name = file.replace(".", `.${hash}.`);
    await rename(`${out}/${file}`, `${out}/${name}`);
    for (const page of pages) await writeFile(`${out}/${page}`, (await readFile(`${out}/${page}`, "utf8")).replaceAll(`/eat/${file}`, `/eat/${name}`));
  }
}

if (watch) {
  await said();
  await ctx.watch();
  console.log("watching…");
} else {
  await ctx.rebuild();
  await ctx.dispose();
  await named();
  await said();
}
