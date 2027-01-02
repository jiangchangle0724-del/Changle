// Build the pages into dist/client/tuan (served at changle.ca/tuan by the Worker):
//   index.html                  buyer and sell shell
//   merchant.html               merchant shell, served by the Worker at /my and its subpages
//   assets/app-<hash>.js        each shell's own startup (main.tsx or my.tsx)
//   assets/Home-<hash>.js…      a buyer's pages, each a script of its own (src/client/ui/lazy.tsx): index.html names them
//                               all, marked with the page they're for, and the Worker leaves in the one that's opened
//   assets/my-<hash>.js         merchant home (ui/Today.tsx); every page of the merchant's comes with its own script too
//   assets/chunk-<hash>.js      what the two share (Preact, the words and parts both use)
//   assets/app-<hash>.css       the styles (fonts, changle.ca's tokens, this tool's own), all of them, for the merchant's
//                               pages; for a buyer's, the same rules in the same order without what a page can't use
//                               (scripts/styles.mjs): home-<hash>.css… for the page opened first, usual-<hash>.css for
//                               the usual ones, which comes after it, other-<hash>.css with those few people open
//   assets/fonts/               the site's two fonts
//   licences.txt                the licences of what others made: the fonts, and the search's table of characters
//   assets/media/               the 开店 page's films and their first pictures (src/client/media/)
//   share/sell.jpg              the 开店 page's picture, for a link to it sent on
//   demo/                       photos for the example shops
//   manifest.webmanifest, icons/  what a phone needs to put it on its home screen as an app
//   sw.js                       the service worker (src/client/sw.js, with this build's files in it)
// A buyer's phone downloads app and the page it opens first, then the other usual pages: the build stops if any of
// the merchant's ends up in them, and says how big each part is.
// File names carry a hash of their contents, so phones keep them for a year and still get a new
// version the moment there is one (the page itself is never kept: src/server/worker.ts).
// wrangler runs this before `wrangler dev` and `wrangler deploy` (build.command in wrangler.jsonc).
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --watch   rebuild on change (plain names, nothing minified)
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { gzipSync } from "node:zlib";
import { mixer } from "./mix.mjs";
import { withOlder } from "./older.mjs";
import { motionFor, stylesFor, wordsIn } from "./styles.mjs";

const watch = process.argv.includes("--watch");
const out = "dist/client/tuan";
await rm("dist/client", { recursive: true, force: true });
await mkdir(`${out}/assets/fonts`, { recursive: true });

for (const font of ["unbounded.woff2", "figtree.woff2"]) await copyFile(`src/client/fonts/${font}`, `${out}/assets/fonts/${font}`);
// on a phone's home screen: the app's name, colors and icons (drawn by scripts/icons.mjs)
await mkdir(`${out}/icons`, { recursive: true });
for (const icon of ["icon-192.png", "icon-512.png", "icon-maskable.png", "apple-touch-icon.png", "badge.png", "my-192.png", "my-512.png", "my-maskable.png", "my-touch-icon.png"]) await copyFile(`src/client/icons/${icon}`, `${out}/icons/${icon}`);
// (the back office is an app of its own, opening on 今天: src/client/my.webmanifest says only what it has different. An
// iPhone writes the manifest's short name under the icon, so there's one for each language; and it shows what's outside
// an app's scope in a browser of its own, while the site's sign-in page is outside /tuan/, so there the scope is all of
// changle.ca: src/client/ui/install.tsx asks for these)
const app = JSON.parse(await readFile("src/client/manifest.webmanifest", "utf8"));
const office = { ...app, ...JSON.parse(await readFile("src/client/my.webmanifest", "utf8")) };
for (const [name, one, english] of [["manifest", app, "Van Finds"], ["my", office, "Van Finds Shop"]]) {
  const iphone = { ...one, scope: "/" };
  await writeFile(`${out}/${name}.webmanifest`, JSON.stringify(one));
  await writeFile(`${out}/${name}-ios.webmanifest`, JSON.stringify(iphone));
  await writeFile(`${out}/${name}-ios-en.webmanifest`, JSON.stringify({ ...iphone, lang: "en-CA", short_name: english }));
}

// the 开店 page's picture for a link sent on, the halls' and a gift's (src/server/worker.ts): plain names, as a card's picture wants
await mkdir(`${out}/share`, { recursive: true });
for (const file of ["sell.jpg", "hall.jpg", "present.jpg"]) await copyFile(`src/client/share/${file}`, `${out}/share/${file}`);

await mkdir(`${out}/demo`, { recursive: true });
for (const file of await readdir("src/client/demo")) {
  if (file.endsWith(".jpg")) await copyFile(`src/client/demo/${file}`, `${out}/demo/${file}`);
}

const licences = [
  ...["Unbounded", "Figtree"].map(async (name) => `${name} (font), SIL Open Font License 1.1\n\n${await readFile(`src/client/fonts/licences/${name}-OFL.txt`, "utf8")}`),
  // (the search's table of characters: src/engine/alike.ts)
  readFile("src/engine/alike-licence.txt", "utf8").then((text) => `Open Chinese Convert (OpenCC), its dictionaries of characters, changed: https://github.com/BYVoid/OpenCC, Apache License 2.0\n\n${text}`),
];
await writeFile(`${out}/licences.txt`, `温村好物 · Van Finds: what others made in it, and its licences.\n\n${(await Promise.all(licences)).join("\n\n")}`);

// Scripts, styles and fonts never change under one name: a year, no questions asked.
await writeFile("dist/client/_headers", "/tuan/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n");

// (the colours that never change are mixed here, not on the phone: mix.mjs)
const css = async () => {
  const whole = (await Promise.all(["src/client/fonts/fonts.css", "src/client/tokens.css", "src/client/styles.css"].map((file) => readFile(file, "utf8")))).join("\n");
  return mixer(whole)(whole);
};

/**
 * `preload`: the scripts the app's own script imports, fetched alongside it rather than after it. `parts`: the pages,
 * each with its script, what that imports and, a buyer's, its styles. `side`: whose app it is (its build's name starts
 * with it: src/engine/has.ts). `always`: scripts every page of it runs first.
 *
 * They run in this order, the app's own last: by then the page's is here, and it's drawn with the first frame. One that
 * doesn't come leaves the app to run all the same, and to say so when it asks for it. (A script, not a modulepreload:
 * WebKit can reuse one of those across reloads, even a failure.)
 */
/** What the back office's page says otherwise of the app it is on a phone. */
const ASIDE = [["/tuan/manifest.webmanifest", "/tuan/my.webmanifest"], ["/tuan/icons/apple-touch-icon.png", "/tuan/icons/my-touch-icon.png"], ['title" content="温村好物"', 'title" content="温村好物商家"'], ['<div id="tuan-boot"', '<div id="tuan-boot" data-grey']];
const buildOf = (js, side) => side + (/-([A-Z0-9]{8})\.js$/.exec(js)?.[1] ?? "");
async function page(js, cssName, { preload = [], file = "index.html", parts = [], always = [], side = "b", other = "" } = {}) {
  const buyers = await readFile("src/client/index.html", "utf8");
  const html = side === "b" ? buyers : ASIDE.reduce((text, [was, is]) => {
    if (!text.includes(was)) throw new Error(`index.html: no ${was}`);
    return text.replace(was, is);
  }, buyers);
  const links = preload.map((name) => `    <link rel="modulepreload" href="/tuan/assets/${name}" />\n`).join("");
  // (marked with the page each is for: the Worker takes the others out, src/server/worker.ts shell)
  const heads = parts.flatMap((part) => part.imports.map((name) => `    <link rel="modulepreload" data-for="${part.name}" href="/tuan/assets/${name}" />\n`)).join("");
  const scripts = [...always.map((name) => `    <script type="module" src="/tuan/assets/${name}"></script>\n`), ...parts.map((part) => `    <script type="module" data-for="${part.name}" src="/tuan/assets/${part.script}"></script>\n`)].join("");
  const own = parts.filter((part) => part.styles);
  const styles = [...own.map((part) => `    <link rel="stylesheet" data-for="${part.name}" href="/tuan/assets/${part.styles}" />\n`), `    <link rel="stylesheet"${own.length ? ' data-for=""' : ""} href="/tuan/assets/${cssName}" />\n`].join("");
  const names = own.length ? `    <meta name="usual-styles" content="/tuan/assets/${cssName}" />\n    <meta name="other-styles" content="/tuan/assets/${parts.other}" />\n` : "";
  const build = buildOf(js, side);
  await writeFile(`${out}/${file}`, html.replace("__BUILD__", build.length > 1 ? build : "").replace("__OTHER__", other).replace("__JS__", js).replace("__STYLES__", names + styles).replace("__PRELOAD__", links + heads).replace("__PAGES__", scripts));
}

/** The merchant's pages: none may be in what a buyer downloads. */
const SIDE = ["Growth", "Weekly", "Report", "Payments", "Customers", "CustomerNote", "ShopEdit", "MyOffer", "Board", "BoardLine", "BoardParts", "BoardWants", "BookSetup", "Opened", "TellSheet", "AwaySheet", "StockSheet", "PictureSheet", "PhotoCells", "PhotoLight", "Retouch", "Moments", "TableSetup", "Screen", "CustomDesk", "CustomSetup", "Words", "Faults", "Promos", "Reports", "PromoNews", "MyTop", "Run", "ShortSheet", "NotEnough", "LabelSheet", "PasteSheet", "MyOrders", "ShopTalk", "WriteDoor", "WriteOrder", "ChainSheet", "OwedDoor", "OwedSheet", "Earned", "CostSheet", "PrepDoor", "PrepSheet", "Paper", "EveryWeek", "MyGoods", "MyShopTab", "SiteTab", "Owner", "Review", "Talk", "Rail", "Mirror", "Unsaved", "Give", "TakeShop"].map(name => `src/client/ui/${name}.tsx`);
const MERCHANT = [
  ...SIDE, "src/client/my.tsx", "src/client/i18n-my.ts", "src/client/ui/My.tsx", "src/client/ui/Desk.tsx", "src/client/ui/Today.tsx", "src/client/ui/Waits.tsx", "src/client/ui/Lists.tsx", "src/client/ui/Step.tsx", "src/client/ui/Editor.tsx", "src/client/ui/DoorField.tsx", "src/client/ui/AwayBar.tsx", "src/client/ui/StockBar.tsx", "src/client/ui/photos-my.ts", "src/client/ui/Daily.tsx", "src/client/ui/Frame.tsx",
  "src/client/nav-my.ts", "src/client/waiting.ts", "src/client/ui/some.ts", "src/client/api-run.ts", "src/client/i18n-run.ts", "src/client/i18n-paste.ts", "src/client/i18n-file.ts", "src/client/ui/table-text.ts", "src/engine/table-file.ts", "src/client/i18n-labels.ts", "src/client/i18n-write.ts", "src/client/i18n-chain.ts", "src/engine/chain-read.ts", "src/client/i18n-owe.ts", "src/client/i18n-moments.ts", "src/client/i18n-short.ts", "src/engine/moments.ts", "src/client/ui/squares.ts", "src/client/i18n-cost.ts", "src/engine/cost.ts", "src/client/i18n-prep.ts", "src/engine/prep.ts", "src/client/i18n-week.ts", "src/client/ui/owing.ts", "src/client/ui/labels.ts", "src/engine/labels.ts", "src/client/ui/paged.ts", "src/client/api-give.ts", "src/engine/paste.ts", "src/engine/terms.ts", "src/client/ui/arrange.ts", "src/client/ui/Apply.tsx", "src/client/ui/sheets.ts",
  "src/client/ui/poster.ts", "src/client/ui/icons-my.tsx", "src/client/ui/PosterView.tsx", "src/client/ui/ShopPoster.tsx", "src/client/ui/MomentsDoor.tsx", "src/client/ui/mosaic.ts",
  "node_modules/uqr/dist/index.mjs", "src/engine/chain.ts", "src/client/ui/SignIn.tsx", "src/client/ui/ding.tsx", "src/client/ui/Gifts.tsx", "src/client/ui/MyBadges.tsx",
];

/** A buyer's pages and the script each is in (src/client/ui/lazy.tsx, src/engine/routes.ts); `rare`: one few people open. */
const PAGES = [
  { name: "home", from: "Home" },
  { name: "shops", from: "Shops" },
  { name: "shop", from: "Shop" },
  { name: "offer", from: "Offer" },
  { name: "checkout", from: "Checkout" },
  { name: "good", from: "GoodPage" },
  { name: "order", from: "Order" },
  { name: "me", from: "Me" },
  { name: "privacy", from: "Privacy" },
  { name: "book", from: "Book", rare: true },
  { name: "line", from: "Line", rare: true },
  { name: "custom", from: "Custom", rare: true },
  { name: "table", from: "TableTop", rare: true },
  { name: "present", from: "Present", rare: true },
  { name: "party", from: "Party", rare: true },
  { name: "sell", from: "Sell", rare: true },
  { name: "hall", from: "Hall", rare: true },
];

/** A merchant's pages (src/engine/routes.ts) and the script each is in (src/client/my.tsx openPage). */
const MERCHANT_PAGES = {
  home: "Today", list: "MyOrders", goods: "MyGoods", mine: "MyShopTab", site: "SiteTab", apply: "Apply", take: "TakeShop", growth: "Growth", weekly: "Weekly", orders: "MyOffer", edit: "Editor", create: "Editor",
  shop: "ShopEdit", customers: "Customers", report: "Report", payments: "Payments", bookings: "Board", booking: "BookSetup", screen: "Screen", codes: "TableSetup", customs: "CustomDesk", custom: "CustomDesk", makes: "CustomSetup", words: "Words", top: "MyTop", run: "Run",
};

// Left to itself the split would make a dozen crumbs of what the pages share, one for every set of pages that shares a
// thing, each asked for and compressed on its own. So what goes together goes in one file: a page that needs one of a
// group brings in all of it.
const GROUPS = [
  // what every page has
  { of: ["nav.ts", "pictures.ts", "api.ts", "again.ts", "halfway.ts", "i18n.ts", "track.ts", "look.ts", "ui/common.tsx", "ui/install.tsx", "ui/push.tsx", "ui/Slip.tsx", "ui/Ticket.tsx", "ui/ToCalendar.tsx", "ui/confetti.ts", "ui/haptic.ts", "ui/clock.ts", "ui/lazy.tsx", "ui/pace.ts"], into: ["main.tsx", ...PAGES.map((one) => `ui/${one.from}.tsx`), "ui/LineWatch.tsx", "ui/photos.ts", "ui/Near.tsx", "ui/ShareSheet.tsx", "ui/flyer.ts", "ui/flyers.ts", "i18n-my.ts", "ui/arrows.ts", "ui/table-text.ts", "../engine/pdf-rows.ts"] },
  // goods as tiles, the days to have them, and what's in a cart: not for a group buy's page, nor its checkout (T242)
  { of: ["ui/Good.tsx", "ui/Ways.tsx", "ui/CartLines.tsx"], into: ["ui/Home.tsx", "ui/Shops.tsx", "ui/Shop.tsx", "ui/GoodPage.tsx", "ui/Me.tsx", "ui/Near.tsx", "ui/CartSheet.tsx", "ui/flyers.ts"] },
  // goods: how they're sold and spoken of
  { of: ["ui/Sale.tsx", "ui/Deals.tsx", "ui/Stamps.tsx", "ui/Tabs.tsx", "ui/fly.ts", "ui/ShopParts.tsx", "ui/PicStepper.tsx", "ui/Mini.tsx", "ui/How.tsx"], into: ["ui/Home.tsx", "ui/Shops.tsx", "ui/Shop.tsx", "ui/Offer.tsx", "ui/GoodPage.tsx", "ui/Order.tsx", "ui/Me.tsx", "ui/Custom.tsx", "ui/Near.tsx", "ui/flyers.ts", "ui/CartSheet.tsx", "ui/ChooseSheet.tsx", "ui/BillSheet.tsx"] },
  // what buyers said of them, and the pictures sent with it (not on a group buy's own page, T167)
  { of: ["ui/Reviews.tsx", "ui/PrivatePicture.tsx"], into: ["ui/Shops.tsx", "ui/Shop.tsx", "ui/GoodPage.tsx", "ui/Order.tsx", "ui/Custom.tsx"] },
  // a shop's other sides: its tables, what it makes, its badges
  { of: ["ui/BookCard.tsx", "ui/CustomCard.tsx", "ui/Badges.tsx"], into: ["ui/Home.tsx", "ui/Shops.tsx", "ui/Shop.tsx", "ui/Me.tsx", "ui/Book.tsx", "ui/Custom.tsx"] },
];
/** A merchant's pages each say that their script is here (src/client/came-my.ts), so the one that's opened is drawn with the first frame. */
const theirPages = {
  name: "their-pages",
  setup(build) {
    const files = new Set(Object.values(MERCHANT_PAGES).map((from) => `ui/${from}.tsx`));
    build.onLoad({ filter: /[\\/]src[\\/]client[\\/]ui[\\/]\w+\.tsx$/ }, async ({ path }) => {
      const file = path.replaceAll("\\", "/").split("/src/client/")[1];
      if (!files.has(file)) return undefined;
      const name = file.slice(3, -4);
      return { contents: `${withOlder(await readFile(path, "utf8"), path)}\nimport * as thisPage from "./${name}";\nimport { cameMy } from "../came-my";\ncameMy("${name}", thisPage);\n`, loader: "tsx", resolveDir: dirname(path) };
    });
  },
};
/** What no other step has changed: its patterns as an older iPhone can read them (scripts/older.mjs). */
const olderPhones = {
  name: "older-phones",
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/](?:client|engine)[\\/].*\.tsx?$/ }, async ({ path }) => {
      const text = await readFile(path, "utf8");
      const contents = withOlder(text, path);
      return contents === text ? undefined : { contents, loader: path.endsWith("x") ? "tsx" : "ts", resolveDir: dirname(path) };
    });
  },
};
/** A buyer's scripts as they're built: the groups above, and the words each needs (`moved`: by file, lines of i18n.ts's list). */
const together = (moved = new Map()) => ({
  name: "together",
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/](?:client|engine)[\\/].*\.tsx?$/ }, async ({ path }) => {
      // (as src/client/ has it: a rule's own script, asked for later, is ../engine/…)
      const file = path.replaceAll("\\", "/").split("/src/")[1].replace(/^client\//, "").replace(/^engine\//, "../engine/");
      const asks = GROUPS.filter((group) => group.into.includes(file)).flatMap((group) => group.of).filter((one) => one !== file);
      const lines = moved.get(file) ?? [];
      const gone = file === "i18n.ts" ? new Set([...moved.values()].flat()) : null;
      if (!asks.length && !lines.length && !gone?.size) return undefined;
      const up = file.startsWith("../") ? "../client/" : "../".repeat(file.split("/").length - 1) || "./";
      let text = withOlder(await readFile(path, "utf8"), path);
      if (gone) text = text.split("\n").filter((line) => !gone.has(line)).join("\n");
      const brought = lines.length ? `import { addStrings as bringWords } from "${up}i18n";\nbringWords({\n${lines.join("\n")}\n});\n` : "";
      return { contents: `${brought}${text}\n${asks.map((one) => `import "${up}${one.replace(/\.tsx?$/, "")}";`).join("\n")}\n`, loader: path.endsWith("x") ? "tsx" : "ts", resolveDir: dirname(path) };
    });
  },
});

/**
 * Every word a buyer's pages say is written in one list (src/client/i18n.ts), in two languages, and most of it is one
 * page's: how checkout goes wrong, how an order stands. Each line goes with the code that says it: into the file that
 * asks for it, or, asked for by several, into one that every page with any of those has; what every page has says stays.
 * `graph`: what each file brings in (a build's metafile), the groups in it.
 */
async function wordsByFile(graph) {
  const from = (file) => file.replace("src/client/", "");
  const reach = (file, seen = new Set()) => {
    if (seen.has(file)) return seen;
    seen.add(file);
    for (const one of graph[file]?.imports ?? []) if (one.kind === "import-statement" && graph[one.path]) reach(one.path, seen);
    return seen;
  };
  const everywhere = reach("src/client/main.tsx");
  // which of the scripts that are asked for later each file is in
  const later = [...new Set(Object.values(graph).flatMap((one) => one.imports).filter((one) => one.kind === "dynamic-import").map((one) => one.path))];
  const inPages = new Map();
  for (const page of later) for (const file of reach(page)) if (!everywhere.has(file)) (inPages.get(file) ?? inPages.set(file, new Set()).get(file)).add(page);
  const code = new Map(await Promise.all(Object.keys(graph).filter((file) => /^src\/.*\.tsx?$/.test(file)).map(async (file) => [file, await readFile(file, "utf8")])));
  const list = code.get("src/client/i18n.ts");
  const start = list.indexOf("const STRINGS = {");
  const end = list.indexOf("\n} as const;", start);
  if (start < 0 || end < 0) throw new Error("words: i18n.ts's list isn't where it was");
  const rest = list.slice(0, start) + list.slice(end);
  const moved = new Map();
  for (const line of list.slice(start, end).split("\n")) {
    const key = /^ {2}(\w+): \{ zh: .*\},$/.exec(line)?.[1];
    if (!key) continue;
    const asked = `"${key}"`;
    const users = [...code].filter(([file, text]) => file !== "src/client/i18n.ts" && text.includes(asked)).map(([file]) => file);
    if (!users.length || rest.includes(asked) || users.some((file) => everywhere.has(file))) continue;
    const pages = new Set(users.flatMap((file) => [...inPages.get(file)]));
    const holds = (file) => /^src\/client\//.test(file) && [...pages].every((page) => inPages.get(file).has(page));
    const [home] = [...inPages.keys()].filter(holds).sort((a, b) => inPages.get(a).size - inPages.get(b).size || Number(users.includes(b)) - Number(users.includes(a)) || (a < b ? -1 : 1));
    if (home) (moved.get(from(home)) ?? moved.set(from(home), []).get(from(home))).push(line);
  }
  return moved;
}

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
  await page("merchant/app.js", "app.css", { file: "merchant.html", side: "m" });
  const ctx = await esbuild.context({ ...options, sourcemap: "inline", plugins: [olderPhones, { name: "styles", setup: (build) => build.onEnd(styles) }] });
  await ctx.watch();
  console.log("watching…");
} else {
  // Split within each audience so a merchant-only import cannot fragment the
  // first buyer download into extra chunks (and vice versa).
  const build = async (entryPoints, plugins = []) => (await esbuild.build({
    ...options, entryPoints, plugins: [...plugins, olderPhones], minify: true, entryNames: "[name]-[hash]", metafile: true,
  })).metafile.outputs;
  const { app, ...merchantEntries } = options.entryPoints;
  const { inputs: graph } = (await esbuild.build({ ...options, entryPoints: { app }, plugins: [together(), olderPhones], write: false, metafile: true, logLevel: "error" })).metafile;
  const buyerFiles = await build({ app }, [together(await wordsByFile(graph))]);
  const merchantFiles = await build(merchantEntries, [theirPages]);
  const outputs = { ...buyerFiles, ...merchantFiles };
  const entry = (name, files = outputs) => Object.keys(files).find(file => files[file].entryPoint === name);
  const buyer = closure(outputs, entry("src/client/main.tsx"));
  const buyerPages = PAGES.map(({ name, from, rare = false }) => {
    const script = entry(`src/client/ui/${from}.tsx`, buyerFiles);
    if (!script) throw new Error(`no script for the page ${name}`);
    return { name, rare, script, files: [...closure(buyerFiles, script)].filter((file) => !buyer.has(file)) };
  });
  // Preload the home and its static imports alongside the small merchant bootstrap.
  // Keep the dynamic boundary so a missing chunk can still show a retry action.
  const boot = entry("src/client/my.tsx");
  const homeEntry = entry("src/client/ui/Today.tsx");
  const home = closure(outputs, homeEntry, closure(outputs, boot));
  closure(outputs, entry("src/client/i18n-my.ts", merchantFiles), home);
  const eager = [...home].flatMap(file => Object.keys(outputs[file].inputs)).filter(input => SIDE.includes(input));
  if (eager.length) throw new Error(`side pages in the merchant startup: ${eager.join(", ")}`);
  const strayed = [...buyer, ...buyerPages.flatMap(({ files }) => files)].flatMap((file) => Object.keys(outputs[file].inputs)).filter((input) => MERCHANT.includes(input));
  if (strayed.length) throw new Error(`a buyer's page would download the merchant's: ${strayed.join(", ")}`);
  const size = async (files) => {
    const bytes = await Promise.all(files.map((file) => readFile(file)));
    const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
    return `${kb(bytes.reduce((sum, one) => sum + one.length, 0))} (${kb(bytes.reduce((sum, one) => sum + gzipSync(one).length, 0))} gzipped)`;
  };
  console.log(`  a buyer's first download: ${await size([...buyer])}, and ${(await Promise.all(buyerPages.map(async (one) => `${one.name} ${await size(one.files)}`))).join(", ")}; merchant home: ${await size([...home])}`);

  const name = (file) => file.split("/").pop();
  const { code } = await esbuild.transform(await css(), { loader: "css", minify: true, target: options.target });
  const styles = async (code, kind = "app") => {
    const file = `${kind}-${createHash("sha256").update(code).digest("hex").slice(0, 8).toUpperCase()}.css`;
    await writeFile(`${out}/assets/${file}`, code);
    return file;
  };
  // (a class is a page's when a script that may run on it has it as a word, and so has the code it was made from: the
  // script holds what people read too, half the dictionary of it; the code, what the split left out)
  const read = new Map();
  const source = (file) => {
    if (!read.has(file)) read.set(file, readFile(file, "utf8").then((text) => esbuild.transform(text, { loader: file.endsWith("x") ? "tsx" : "ts", jsx: "preserve", minifyWhitespace: true })).then((one) => one.code));
    return read.get(file);
  };
  const dressed = async (files) => {
    const html = await readFile("src/client/index.html", "utf8");
    const inputs = new Set(files.flatMap((file) => Object.keys(buyerFiles[file].inputs)).filter((file) => /^src\/.*\.tsx?$/.test(file) && !/\/i18n[\w-]*\.ts$/.test(file)));
    const scripts = [html, ...(await Promise.all(files.map((file) => readFile(file, "utf8"))))];
    const [inScripts, inCode] = [wordsIn(scripts), wordsIn([html, ...(await Promise.all([...inputs].map(source)))])];
    return motionFor(stylesFor(code, (one) => inScripts.has(one) && inCode.has(one)), scripts.join("\n"));
  };
  // (with what some scripts may bring in later on, and what that may: a line's own watch, a
  // picture made ready to send; another page has styles of its own)
  const withLater = (files) => {
    const all = new Set(files);
    for (const file of all) for (const one of buyerFiles[file].imports) if (one.kind === "dynamic-import" && buyerFiles[one.path] && !buyerPages.some((page) => page.script === one.path)) for (const each of closure(buyerFiles, one.path)) all.add(each);
    return [...all];
  };
  const kb = (text) => `${(gzipSync(text).length / 1024).toFixed(1)} KB`;
  const usual = await dressed(withLater([...buyer, ...buyerPages.filter((one) => !one.rare).flatMap(({ files }) => files)]));
  const other = await dressed(Object.keys(buyerFiles).filter((file) => file.endsWith(".js")));
  const [cssName, otherName] = [await styles(usual, "usual"), await styles(other, "other")];
  const said = [];
  const parts = await Promise.all(buyerPages.map(async (one) => {
    const own = await dressed(withLater([...buyer, ...one.files]));
    said.push(`${one.name} ${kb(own)}`);
    return { name: one.name, script: name(one.script), imports: one.files.filter((file) => file !== one.script).map(name), styles: await styles(own, one.name) };
  }));
  console.log(`  styles, gzipped: ${said.join(", ")}; the usual pages ${kb(usual)}, all of a buyer's ${kb(other)}, a merchant's ${kb(code)}`);
  const sides = { b: buildOf(name(entry("src/client/main.tsx")), "b"), m: buildOf(name(boot), "m") };
  await page(name(entry("src/client/main.tsx")), cssName, { other: sides.m, preload: [...buyer].filter((file) => file !== entry("src/client/main.tsx")).map(name), parts: Object.assign(parts, { other: otherName }) });

  // A merchant's page comes with its own script too (T107), and what every one of them says (src/client/i18n-my.ts).
  const startup = closure(outputs, boot);
  const words = entry("src/client/i18n-my.ts", merchantFiles);
  const first = new Set([...startup, ...closure(outputs, words)]);
  const theirs = Object.entries(MERCHANT_PAGES).map(([route, from]) => {
    const script = entry(`src/client/ui/${from}.tsx`, merchantFiles);
    if (!script) throw new Error(`no script for the merchant's page ${route}`);
    return { name: route, script: name(script), imports: [...closure(outputs, script)].filter((file) => file !== script && !first.has(file)).map(name) };
  });
  const merchantCss = await styles(code);
  await page(name(boot), merchantCss, { preload: [...first].filter((file) => file !== boot && file !== words).map(name), file: "merchant.html", parts: theirs, always: [name(words)], side: "m", other: sides.b });

  // What each side brings in of the other's, for a merchant going to and fro (src/client/ahead.ts): its usual pages, whole.
  const side = async (build, pages, files) => writeFile(`${out}/assets/side-${build}.json`, JSON.stringify({ pages, files: [...new Set(files)] }));
  const often = buyerPages.filter((one) => !one.rare && one.name !== "privacy");
  await side(sides.b, often.map((one) => one.name), [cssName, ...[...buyer, ...often.flatMap(({ files }) => files)].map(name)]);
  // (…and 今天 and 订单, where they come back to; the rest follows once they're there: src/client/my.tsx fetchPlaces)
  const tabs = ["home", "list"];
  await side(sides.m, tabs, [merchantCss, ...[...first, ...tabs.flatMap((route) => [...closure(outputs, entry(`src/client/ui/${MERCHANT_PAGES[route]}.tsx`, merchantFiles))])].map(name)]);

  // the service worker, with what it keeps first: the page (home), the usual pages' scripts, their styles and the
  // font of their words (the site's other face isn't on any page here); its version from all of that, so each new build is a new worker (and drops the old files)
  const kept = new Set([...buyer, ...buyerPages.filter((one) => !one.rare).flatMap(({ files }) => files)].map(name));
  const shell = ["/tuan/", ...[...kept, parts.find((one) => one.name === "home").styles, cssName].map((file) => `/tuan/assets/${file}`), "/tuan/assets/fonts/figtree.woff2"];
  const worker = await readFile("src/client/sw.js", "utf8");
  const version = createHash("sha256").update(worker).update(JSON.stringify(shell)).digest("hex").slice(0, 10);
  await writeFile(`${out}/sw.js`, worker.replace("__VERSION__", version).replace("__SHELL__", JSON.stringify(shell)));
}
// (the pages as an iPhone 7 has them, to try and to test)
if (process.env.OLDER_PHONE) (await import("./older-phone.mjs")).makeOlder(out);
