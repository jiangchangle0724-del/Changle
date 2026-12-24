// Build the pages into dist/client/when (served at changle.ca/when by the Worker):
//   index.html                  the one page (home, and every gathering)
//   assets/app-<hash>.js|css    the script and the styles (fonts, changle.ca's tokens, this tool's own)
//   assets/early.js             opens a page again whose script isn't here, in the seconds of an update
//   assets/fonts/               the site's two fonts
//   assets/art/<name>-<hash>    the pictures a page imports (src/client/art), and only those
//   share/                      the icon, and the pictures a link shows in a chat (src/client/share)
//   licences.txt                the licences of the fonts and of Lucide (the weather icons)
// File names carry a hash of their contents, so phones keep them for a year and still get a new
// version the moment there is one (the page itself is never kept: src/server/worker.ts).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change (plain names, nothing minified)
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const watch = process.argv.includes("--watch");
const out = "dist/client/when";
await rm("dist/client", { recursive: true, force: true });
await mkdir(`${out}/assets/fonts`, { recursive: true });

for (const font of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`src/client/fonts/${font}`, `${out}/assets/fonts/${font}`);

await cp("src/client/share", `${out}/share`, { recursive: true });

const licences = ["Unbounded", "Figtree"].map(async (name) => `${name} (font), SIL Open Font License 1.1\n\n${await readFile(`src/client/fonts/licences/${name}-OFL.txt`, "utf8")}`);
licences.push(readFile("node_modules/lucide-preact/LICENSE", "utf8").then((text) => `Lucide (icons, lucide-preact), ISC License\n\n${text}`));
await writeFile(`${out}/licences.txt`, `约时间 · When Works: third-party fonts, icons and their licences.\n\n${(await Promise.all(licences)).join("\n\n")}`);

// Scripts, styles, fonts and pictures never change under one name: a year, no questions asked. What
// other apps fetch by name (the icon, a link's picture) is looked at again after a day.
await writeFile("dist/client/_headers", "/when/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n/when/share/*\n  Cache-Control: public, max-age=86400\n  X-Content-Type-Options: nosniff\n");

// the stylesheets, in this order, as one (tests/design.test.ts reads the same list)
const sheets = JSON.parse(await readFile("src/client/styles/order.json", "utf8"));
const css = async () => (await Promise.all(sheets.map((file) => readFile(`src/client/${file}`, "utf8")))).join("\n");

async function page(js, cssName) {
  const html = await readFile("src/client/index.html", "utf8");
  await writeFile(`${out}/index.html`, html.replace("__JS__", js).replace("__CSS__", cssName));
}

const options = {
  entryPoints: { app: "src/client/main.tsx" },
  outdir: `${out}/assets`,
  format: "iife",
  bundle: true,
  target: ["es2019", "chrome80", "safari14.1"],
  // (two years younger than es2019, and both of those browsers have it: 两清's sums, src/engine/bill.ts)
  supported: { bigint: true },
  jsx: "automatic",
  jsxImportSource: "preact",
  // `import picture from "./art/x.webp"` is the picture's address: the file goes out beside the
  // scripts under a name with a hash of its contents, in watch mode too
  loader: { ".webp": "file" },
  assetNames: "art/[name]-[hash]",
  publicPath: "/when/assets",
  legalComments: "none",
  logLevel: "info",
};

// (the server gives it by this name: src/server/worker.ts)
await esbuild.build({ ...options, entryPoints: { early: "src/client/early-only.ts" }, minify: true });

if (watch) {
  const styles = async () => writeFile(`${out}/assets/app.css`, await css());
  await styles();
  await page("app.js", "app.css");
  const ctx = await esbuild.context({ ...options, sourcemap: "inline", plugins: [{ name: "styles", setup: (build) => build.onEnd(styles) }] });
  await ctx.watch();
  console.log("watching…");
} else {
  const built = await esbuild.build({ ...options, minify: true, entryNames: "[name]-[hash]", metafile: true });
  const js = Object.keys(built.metafile.outputs).find((file) => file.endsWith(".js")).split("/").pop();
  const { code } = await esbuild.transform(await css(), { loader: "css", minify: true, target: options.target });
  const cssName = `app-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.css`;
  await writeFile(`${out}/assets/${cssName}`, code);
  await page(js, cssName);
}
