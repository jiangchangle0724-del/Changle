// Build the pages into dist/client/tuan (served at changle.ca/tuan by the Worker):
//   index.html                  buyer and sell shell
//   merchant.html               merchant shell, served by the Worker at /my and its subpages
//   assets/app-<hash>.js        each shell's own startup (main.tsx or my.tsx)
//   assets/my-<hash>.js         merchant home (ui/Today.tsx), loaded only at /tuan/my…
//   assets/chunk-<hash>.js      what the two share (Preact, the words and parts both use)
//   assets/app-<hash>.css       the styles (fonts, changle.ca's tokens, this tool's own): one file for the
//                               merchant's pages, and a smaller one for a buyer's (scripts/styles.mjs)
//   assets/fonts/               the site's two fonts
//   licences.txt                the fonts' licences
//   assets/media/               the 开店 page's films and their first pictures (src/client/media/)
//   share/sell.jpg              the 开店 page's picture, for a link to it sent on
//   demo/                       photos for the example shops
//   manifest.webmanifest, icons/  what a phone needs to put it on its home screen as an app
//   sw.js                       the service worker (src/client/sw.js, with this build's files in it)
// A buyer's phone downloads app and its chunks only: the build stops if any of the merchant's
// pages ends up in them, and says how big each part is.
// File names carry a hash of their contents, so phones keep them for a year and still get a new
// version the moment there is one (the page itself is never kept: src/server/worker.ts).
// wrangler runs this before `wrangler dev` and `wrangler deploy` (build.command in wrangler.jsonc).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change (plain names, nothing minified)
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { motionFor, stylesFor, wordsIn } from "./styles.mjs";

const watch = process.argv.includes("--watch");
const out = "dist/client/tuan";
await rm("dist/client", { recursive: true, force: true });
await mkdir(`${out}/assets/fonts`, { recursive: true });

for (const font of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`src/client/fonts/${font}`, `${out}/assets/fonts/${font}`);
// on a phone's home screen: the app's name, colors and icons (drawn by scripts/icons.mjs)
await mkdir(`${out}/icons`, { recursive: true });
await copyFile("src/client/manifest.webmanifest", `${out}/manifest.webmanifest`);
for (const icon of ["icon-192.png", "icon-512.png", "icon-maskable.png", "apple-touch-icon.png", "badge.png"]) await copyFile(`src/client/icons/${icon}`, `${out}/icons/${icon}`);

// the 开店 page's picture for a link sent on (src/server/worker.ts): a plain name, as a card's picture wants
await mkdir(`${out}/share`, { recursive: true });
await copyFile("src/client/share/sell.jpg", `${out}/share/sell.jpg`);

await mkdir(`${out}/demo`, { recursive: true });
for (const file of await readdir("src/client/demo")) {
  if (file.endsWith(".jpg")) await copyFile(`src/client/demo/${file}`, `${out}/demo/${file}`);
}

const licences = ["Unbounded", "Figtree"].map(async (name) => `${name} (font), SIL Open Font License 1.1\n\n${await readFile(`src/client/fonts/licences/${name}-OFL.txt`, "utf8")}`);
await writeFile(`${out}/licences.txt`, `跟一单 · Count Me In: third-party fonts and their licences.\n\n${(await Promise.all(licences)).join("\n\n")}`);

// Scripts, styles and fonts never change under one name: a year, no questions asked.
await writeFile("dist/client/_headers", "/tuan/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n");

const css = async () => (await Promise.all(["src/client/fonts/fonts.css", "src/client/tokens.css", "src/client/styles.css"].map((file) => readFile(file, "utf8")))).join("\n");

/** `preload`: the scripts the page's own script imports, fetched alongside it rather than after it. */
async function page(js, cssName, preload = [], file = "index.html", asyncModule) {
  const html = await readFile("src/client/index.html", "utf8");
  // WebKit can reuse a modulepreload result across reloads, even a failure.
  // Start the home in parallel as a module instead. The bootstrap's import()
  // shares it in this document and can still show the retry UI if it fails.
  const links = preload.map((name) => name === asyncModule
    ? `    <script type="module" async src="/tuan/assets/${name}"></script>\n`
    : `    <link rel="modulepreload" href="/tuan/assets/${name}" />\n`).join("");
  await writeFile(`${out}/${file}`, html.replace("__JS__", js).replace("__CSS__", cssName).replace("__PRELOAD__", links));
}

/** The merchant's pages: none may be in what a buyer downloads. */
const SIDE = ["Growth", "Weekly", "Report", "Payments", "Customers", "ShopEdit", "MyOffer", "Board", "BoardLine", "BoardParts", "BoardWants", "BookSetup", "TableSetup", "Screen", "CustomDesk", "CustomSetup", "Words", "MyOrders", "MyGoods", "MyShopTab", "SiteTab", "Owner", "Review", "Talk"].map(name => `src/client/ui/${name}.tsx`);
const MERCHANT = [
  ...SIDE, "src/client/my.tsx", "src/client/i18n-my.ts", "src/client/ui/My.tsx", "src/client/ui/Desk.tsx", "src/client/ui/Today.tsx", "src/client/ui/Lists.tsx", "src/client/ui/Editor.tsx",
  "src/client/nav-my.ts", "src/client/ui/Apply.tsx", "src/client/ui/sheets.ts",
  "src/client/ui/poster.ts", "src/client/ui/icons-my.tsx", "src/client/ui/PosterView.tsx", "src/client/ui/ShopPoster.tsx",
  "node_modules/uqr/dist/index.mjs", "src/engine/chain.ts", "src/client/ui/SignIn.tsx", "src/client/ui/ding.tsx", "src/client/ui/Gifts.tsx", "src/client/ui/MyBadges.tsx",
];

/** The files a script brings in before it runs: itself, and what it imports (not what it may import later). */
function closure(outputs, file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const one of outputs[file].imports) if (one.kind === "import-statement") closure(outputs, one.path, seen);
  return seen;
}

const options = {
  entryPoints: { app: "src/client/main.tsx", "merchant/app": "src/client/my.tsx", my: "src/client/ui/Today.tsx" },
  outdir: `${out}/assets`,
  format: "esm",
  splitting: true,
  chunkNames: "chunk-[hash]",
  bundle: true,
  target: ["es2019", "chrome80", "safari14.1"],
  jsx: "automatic",
  jsxImportSource: "preact",
  legalComments: "none",
  logLevel: "info",
  // a film or a picture a page imports (the 开店 page's, src/client/media/): copied under a name
  // with its hash, its import the address it's served at (the Worker plays it: src/server/media.ts)
  loader: { ".mp4": "file", ".jpg": "file" },
  assetNames: "media/[name]-[hash]",
  publicPath: "/tuan/assets/",
};

if (watch) {
  const styles = async () => writeFile(`${out}/assets/app.css`, await css());
  await styles();
  await page("app.js", "app.css");
  await page("merchant/app.js", "app.css", [], "merchant.html");
  const ctx = await esbuild.context({ ...options, sourcemap: "inline", plugins: [{ name: "styles", setup: (build) => build.onEnd(styles) }] });
  await ctx.watch();
  console.log("watching…");
} else {
  // Split within each audience so a merchant-only import cannot fragment the
  // first buyer download into extra chunks (and vice versa).
  const build = async entryPoints => (await esbuild.build({
    ...options, entryPoints, minify: true, entryNames: "[name]-[hash]", metafile: true,
  })).metafile.outputs;
  const { app, ...merchantEntries } = options.entryPoints;
  const buyerFiles = await build({ app });
  const merchantFiles = await build(merchantEntries);
  const outputs = { ...buyerFiles, ...merchantFiles };
  const entry = (name, files = outputs) => Object.keys(files).find(file => files[file].entryPoint === name);
  const buyer = closure(outputs, entry("src/client/main.tsx"));
  // Preload the home and its static imports alongside the small merchant bootstrap.
  // Keep the dynamic boundary so a missing chunk can still show a retry action.
  const boot = entry("src/client/my.tsx");
  const homeEntry = entry("src/client/ui/Today.tsx");
  const home = closure(outputs, homeEntry, closure(outputs, boot));
  closure(outputs, entry("src/client/i18n-my.ts", merchantFiles), home);
  const eager = [...home].flatMap(file => Object.keys(outputs[file].inputs)).filter(input => SIDE.includes(input));
  if (eager.length) throw new Error(`side pages in the merchant startup: ${eager.join(", ")}`);
  const strayed = [...buyer].flatMap((file) => Object.keys(outputs[file].inputs)).filter((input) => MERCHANT.includes(input));
  if (strayed.length) throw new Error(`a buyer's page would download the merchant's: ${strayed.join(", ")}`);
  const size = async (files) => {
    const bytes = await Promise.all(files.map((file) => readFile(file)));
    const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
    return `${kb(bytes.reduce((sum, one) => sum + one.length, 0))} (${kb(bytes.reduce((sum, one) => sum + gzipSync(one).length, 0))} gzipped)`;
  };
  console.log(`  a buyer's page: ${await size([...buyer])}; merchant home: ${await size([...home])}`);

  const name = (file) => file.split("/").pop();
  const { code } = await esbuild.transform(await css(), { loader: "css", minify: true, target: options.target });
  const styles = async (code) => {
    const file = `app-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.css`;
    await writeFile(`${out}/assets/${file}`, code);
    return file;
  };
  // (a class is a buyer's when a buyer's script has it as a word, whichever page it comes with)
  const scripts = await Promise.all(["src/client/index.html", ...Object.keys(buyerFiles).filter((file) => file.endsWith(".js"))].map((file) => readFile(file, "utf8")));
  const words = wordsIn(scripts);
  const buyerCode = motionFor(stylesFor(code, (one) => words.has(one)), scripts.join("\n"));
  const kb = (text) => `${(gzipSync(text).length / 1024).toFixed(1)} KB`;
  console.log(`  styles, gzipped: ${kb(buyerCode)} for a buyer, ${kb(code)} for a merchant`);
  const cssName = await styles(buyerCode);
  await page(name(entry("src/client/main.tsx")), cssName, [...buyer].filter((file) => file !== entry("src/client/main.tsx")).map(name));

  await page(name(boot), await styles(code), [...home].map(name), "merchant.html", name(homeEntry));

  // the service worker, with what it keeps first: the page, a buyer's scripts, the styles and the
  // fonts; its version from all of that, so each new build is a new worker (and drops the old files)
  const shell = ["/tuan/", ...[...buyer].map((file) => `/tuan/assets/${name(file)}`), `/tuan/assets/${cssName}`, "/tuan/assets/fonts/unbounded.woff2", "/tuan/assets/fonts/figtree.woff2"];
  const worker = await readFile("src/client/sw.js", "utf8");
  const version = createHash("sha256").update(worker).update(JSON.stringify(shell)).digest("hex").slice(0, 10);
  await writeFile(`${out}/sw.js`, worker.replace("__VERSION__", version).replace("__SHELL__", JSON.stringify(shell)));
}
