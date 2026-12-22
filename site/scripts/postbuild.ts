/*
 * Runs after `vite build` (npm run build). Writes pages for each game (dist/g/<slug>.html),
 * collections, the tools tab and individual tools, 两清 and 跨年夜: the same app as dist/index.html, with each page's own title,
 * description, canonical address and share-card tags, so search engines and chat apps that don't
 * run JavaScript see the right page. Cloudflare Pages serves dist/g/truth-or-dare.html at
 * /g/truth-or-dare; every other address falls back to index.html. (Never add a dist/404.html:
 * Pages would stop falling back to index.html, and /t/ABCD, /me and the rest would break.)
 *
 * A share picture is used when there is one: public/og/<slug>.jpg or .png, else public/og/default.jpg.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COLLECTIONS } from "../src/games/collections";
import { HOW } from "../src/games/how";
import { GAMES } from "../src/games/registry";
import { RULES_TEXT } from "../src/lib/ahead";
import { gameTitle, pathOf } from "../src/router";
import { WORLDS, type World } from "../src/split/worlds";
import { TOOLS, type ToolId } from "../src/tools/ids";
import { csp } from "./csp";

const SITE = "https://changle.ca";
const NAME = "开席 Lazy Susan";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const html = readFileSync(join(dist, "index.html"), "utf8");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const picture = (name: string) => {
  const file = [`${name}.jpg`, `${name}.png`].find((f) => existsSync(join(root, "public/og", f)));
  return file ? `${SITE}/og/${file}` : null;
};

if (!/<title>[^<]*<\/title>/.test(html) || !/<meta name="description" content="[^"]*"/.test(html)) {
  throw new Error("dist/index.html has no <title> or description to replace: did index.html change?");
}
const homeDescription = /<meta name="description" content="([^"]*)"/.exec(html)![1];

/** Only the home page opens on the table drawn in index.html: every other page starts from an empty root (an online table has a picture of its own, below). */
const SHELL = /<div id="root">[\s\S]*?<\/script>\s*<\/div>/;
if (!SHELL.test(html)) throw new Error("dist/index.html has no first picture in #root: did index.html change?");

/** index.html with this page's head: title, description, canonical, Open Graph and Twitter card. (`path` null: a page that stands in for many addresses says none, or a chat app reads the card off the one it says.) */
function page(p: { title: string; description: string; path: string | null; image: string | null; head?: string[] }) {
  const tags = [
    ...(p.head ?? []),
    ...(p.path === null ? [] : [`<link rel="canonical" href="${SITE}${p.path}" />`]),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(NAME)}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    ...(p.path === null ? [] : [`<meta property="og:url" content="${SITE}${p.path}" />`]),
    ...(p.image ? [`<meta property="og:image" content="${p.image}" />`, `<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`] : []),
    `<meta name="twitter:card" content="${p.image ? "summary_large_image" : "summary"}" />`,
  ];
  return (
    (p.path === "/" ? html : html.replace(SHELL, '<div id="root"></div>'))
      // the tags index.html carries for the home page give way to this page's
      .replace(/\s*<link rel="canonical"[^>]*>/g, "")
      .replace(/\s*<meta (?:property="og:|name="twitter:)[^>]*>/g, "")
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(p.description)}"`)
      .replace("</head>", `  ${tags.join("\n    ")}\n  </head>`)
  );
}

const write = (file: string, body: string) => {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), body);
};

// the home page keeps its own words, and gains the share picture once there is one
write("index.html", page({ title: NAME, description: homeDescription, path: "/", image: picture("default") }));

let n = 0;
for (const g of GAMES.filter((g) => !g.hidden)) {
  const players = g.minPlayers === g.maxPlayers ? `${g.minPlayers}` : `${g.minPlayers}–${g.maxPlayers}`;
  write(
    `g/${g.slug}.html`,
    page({
      title: gameTitle(g.id),
      description: `${HOW[g.id].how.zh}${players} 人。${g.blurb.en} ${players} players.`,
      path: `/g/${g.slug}`,
      image: picture(g.slug) ?? picture("default"),
    }),
  );
  n++;
}
write("tools.html", page({ title: `工具 Tools · ${NAME}`, description: "随便吃什么、汇率、单价、世界时钟。What to eat, currency, unit price, world clock.", path: "/tools", image: picture("default") }));
const TOOL_WORDS: Record<ToolId, string> = {
  currency: "实时汇率：加元、人民币、美元、港元一起换算。Live exchange rates: dollars, yuan and more, converted together.",
  clock: "世界时间：各地现在几点，拖一下尺子一起变。World clock: the time in every city, all moving together.",
  price: "单价换算：每斤、每磅、每公斤多少钱，两个包装哪个划算。The price per kg, lb or jin, and which pack is the better buy.",
};
const toolIds = Object.keys(TOOLS) as ToolId[];
for (const id of toolIds) {
  write(`tools/${id}.html`, page({ title: `${TOOLS[id].zh} ${TOOLS[id].en} · ${NAME}`, description: TOOL_WORDS[id], path: `/tools/${id}`, image: picture("default") }));
}
// 两清 · All Square at /split (a ledger's own address, /split/<id>, is this page too, so an invite link's
// preview in a chat says 两清: public/_redirects; it isn't indexed: public/_headers)
const SPLIT = { title: `两清 All Square · ${NAME}`, description: "一起出去玩，谁付的都记一笔，拍小票自动填金额，最后用最少几笔转账两清。Log who paid what on a trip, snap receipts to fill in amounts, then settle up in the fewest transfers.", path: "/split" };
const splitCard = (world: World) => `${SITE}/og/split/${world}.jpg`;
write("split.html", page({ ...SPLIT, image: splitCard("table") }));
// (a link to a ledger names its little world, /split/<id>/snow, and a chat shows that world with it:
// one page each, which nobody visits by its own address. The pictures: scripts/split_cards.ts)
for (const world of WORLDS.filter((w) => w !== "table"))
  write(`split-in/${world}.html`, page({ path: null, title: "两清 · 一起记账 All Square", description: "谁付了什么、该给谁多少，点开就看。不用下载，也不用注册。See who paid for what and who owes whom. No app, no sign-up.", image: splitCard(world) }));
// An online table (/t/ABCD is this page, public/_redirects). An invite link's preview says 来坐. Whoever opens
// it, mostly by scanning a code on a restaurant's slow Wi-Fi, sees the table before any script has run: the
// page brings the table's own styles, and its first picture (TABLE) as index.html does for the home page.
// Meanwhile the table's scripts are fetched and the rooms server is called, not one after another.
const MANIFEST = join(dist, ".vite/manifest.json");
type Built = Record<string, { file: string; name?: string; isDynamicEntry?: boolean; css?: string[]; imports?: string[] }>;
const built = JSON.parse(readFileSync(MANIFEST, "utf8")) as Built;
rmSync(dirname(MANIFEST), { recursive: true });
const room = Object.values(built).find((c) => c.name === "OnlineRoom" && c.isDynamicEntry);
if (!room) throw new Error("no OnlineRoom in Vite's manifest: did src/online/OnlineRoom.tsx move?");
/** Its files, in the order Vite would load them: a part's own styles come after those of what it builds on. */
const parts: string[] = [];
const gather = (part: Built[string]) => {
  if (parts.includes(part.file) || html.includes(part.file)) return;
  parts.push(part.file);
  for (const key of part.imports ?? []) if (built[key]) gather(built[key]);
  for (const css of part.css ?? []) if (!parts.includes(css) && !html.includes(css)) parts.push(css);
};
gather(room);
const laid = /<div class="lazy-susan">([\s\S]*?)\s*<img class="susan-mascot"/.exec(html)?.[1];
if (!laid) throw new Error("no covered table in dist/index.html: did its first picture change?");
/**
 * The same picture as src/online/table/TablePage.tsx draws while a phone is being put through, so nothing moves when
 * that takes over: the home page's covered dishes on the online table, with its number in the middle.
 * It lies over the empty #root and goes the moment there is something in there.
 */
const TABLE_SCRIPT = `
        (function () {
          var shell = document.getElementById("shell"), root = document.getElementById("root");
          var code = /^\\/t\\/([a-z0-9]{4})$/i.exec(location.pathname);
          if (!code) return shell.remove();
          code = code[1].toUpperCase();
          var lang;
          try { lang = JSON.parse(localStorage.getItem("lazysusan.settings.v1")).lang; } catch (e) {}
          var zh = /^zh/i.test(lang || (navigator.languages || [])[0] || navigator.language || "zh");
          document.documentElement.lang = zh ? "zh-CN" : "en";
          var sign = shell.querySelector(".rt-sign-code"), line = shell.querySelector(".pick-line");
          sign.textContent = code;
          sign.style.setProperty("--wide", (code.match(/[MWQ]/g) || []).length);
          shell.querySelector(".pick-name").textContent = zh ? "正在入座" : "Sitting down";
          var slow = setTimeout(function () { line.textContent = zh ? "网有点慢，马上就好" : "Slow connection, nearly there"; }, 3000);
          new MutationObserver(function (_, watch) {
            if (!root.querySelector(".screen > *")) return;
            watch.disconnect();
            clearTimeout(slow);
            shell.remove();
          }).observe(root, { childList: true, subtree: true });
        })();
      `;
const gel = GAMES.find((g) => g.id === "truth")!.gel;
const TABLE = `<div id="root"></div>
    <div id="shell" aria-hidden="true" style="position: absolute; inset: 0; overflow: hidden; --gel: ${gel}">
      <div class="room-light"></div>
      <div class="app"><div class="screen"><div class="screen net-screen lobby-screen door">
        <header class="topbar topbar-fit"><div class="topbar-side"><span class="icon-btn"></span></div></header>
        <div class="lobby">
          <div class="lobby-scene">
            <div class="lobby-light"></div>
            <div class="lazy-susan round-table is-waiting">${laid}
              <span class="rt-sign"><img src="/art/v1/table/sign.webp" alt="" width="384" height="384" decoding="sync" /><span class="rt-sign-code"></span></span>
            </div>
          </div>
          <div class="pick lobby-pick"><p class="pick-name"></p><p class="pick-line"></p></div>
        </div>
      </div></div></div>
      <script>${TABLE_SCRIPT}</script>
    </div>`;
const table = page({
  title: "来坐，就差你了 · We saved you a seat",
  description: "点开就能坐下，不用注册，不用下载。每人用自己的手机，一起玩。Open it and sit down: no account, no download. Everyone plays on their own phone.",
  path: null,
  image: picture("table"),
  head: [
    `<meta name="robots" content="noindex" />`,
    `<link rel="preconnect" href="https://rooms.changle.ca" crossorigin />`,
    ...parts.map((file) => (file.endsWith(".css") ? `<link rel="stylesheet" crossorigin href="/${file}" />` : `<link rel="modulepreload" crossorigin href="/${file}" />`)),
  ],
});
// (the room is lit as the app lights it, or the light would glide there in front of everyone)
const lit = table.replace('<html lang="zh-CN">', `<html lang="zh-CN" style="--light: ${gel}">`).replace('<div id="root"></div>', () => TABLE);
if (!lit.includes("--light") || !lit.includes('id="shell"')) throw new Error("t.html has no first picture: did index.html change?");
write("t.html", lit);
// 心里有数 · MoneyLens's page here (/tools/finance: what it is and its demo; the way in from money.changle.ca too)
write("tools/finance.html", page({ title: `心里有数 MoneyLens · ${NAME}`, description: "把银行账单变成看得懂的账：钱花在哪、每月进出多少、定期扣的钱；账在你的设备上加密。还在内测，可以先看演示。Bank statements turned into a ledger you can read, encrypted on your device. In a closed test: try the demo.", path: "/tools/finance", image: picture("default") }));
write(
  "nye.html",
  page({
    title: `跨年夜 New Year's Eve · ${NAME}`,
    description: "跨年夜一起玩五个聚会游戏，打开电视倒数迎新年。Play five party games on your phone and count down to midnight together on the big screen.",
    path: "/nye",
    image: picture("nye") ?? picture("default"),
  }),
);
write(
  "cny.html",
  page({
    title: `年夜饭游戏包 · Lunar New Year games · ${NAME}`,
    description: "年夜饭玩这几个，在电视上倒数，迎接羊年。Games for the family dinner. Count down to the Year of the Goat on the TV.",
    path: "/cny",
    image: picture("default"),
  }),
);
const collectionPaths = COLLECTIONS.map(({ id, seo }) => {
  const path = pathOf({ kind: "collection", id });
  write(`games/${id}.html`, page({ ...seo, path, image: picture("default") }));
  return path;
});
console.log(`postbuild: ${n} game pages, ${collectionPaths.length} collections, the tools page, ${toolIds.length} tool pages, 两清, 心里有数, 跨年夜 and 年夜饭游戏包 in dist/`);

const paths = ["/", "/tools", ...toolIds.map((id) => `/tools/${id}`), "/tools/finance", ...collectionPaths, ...GAMES.filter((g) => g.ready && !g.hidden).map((g) => `/g/${g.slug}`), "/eat", "/trip", "/go", "/tuan/", "/nye", "/cny", "/split"];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${SITE}${esc(path)}</loc></url>`).join("\n")}\n</urlset>\n`);

// The pages' policy (csp.ts), with the fingerprints of the scripts written in index.html and t.html themselves and of
// the Tools tab's list of pages to get ready (lib/ahead.ts): any other script written into a page doesn't run.
const inline = [...[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]), TABLE_SCRIPT, RULES_TEXT].map((text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`);
const headers = readFileSync(join(dist, "_headers"), "utf8");
if (!headers.includes("{{csp}}")) throw new Error("dist/_headers has no {{csp}} to fill in: did public/_headers change?");
// (local runs against a rooms server of their own: the pages may ask that one)
const local = (process.env.VITE_ROOMS_URL ?? "").trim().replace(/\/$/, "");
write("_headers", headers.replace("{{csp}}", csp(inline, local ? `${local.replace(/^ws/, "http")} ${local.replace(/^http/, "ws")}` : undefined)));
const long = readFileSync(join(dist, "_headers"), "utf8").split("\n").find((line) => line.length > 2000);
if (long) throw new Error(`dist/_headers: a line of ${long.length} characters (Cloudflare Pages drops one over 2,000): ${long.slice(0, 80)}…`);

// Include content revisions as well as names: changing only the HTML must also update the worker.
const files = (dir: string): string[] => readdirSync(join(dist, dir), { withFileTypes: true }).flatMap((entry) => {
  const path = dir ? `${dir}/${entry.name}` : entry.name;
  return entry.isDirectory() ? files(path) : path === "sw.js" ? [] : [path];
});
const revisions = files("").sort().map((path) => [path, createHash("sha256").update(readFileSync(join(dist, path))).digest("hex")]);
const version = createHash("sha256").update(JSON.stringify(revisions)).update(readFileSync(join(root, "scripts/sw.template.js"))).digest("hex").slice(0, 20);
const shell = ["/index.html", ...Array.from(html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(\/assets\/[^\"]+\.(?:js|css))"/g), (match) => match[1])];
const worker = readFileSync(join(root, "scripts/sw.template.js"), "utf8")
  .replace("__VERSION__", JSON.stringify(version))
  .replace("__SHELL__", JSON.stringify([...new Set(shell)]));
write("sw.js", worker);
console.log(`postbuild: sitemap (${paths.length} URLs), service worker ${version} (${shell.length} shell files)`);
