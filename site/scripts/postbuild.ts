/*
 * Runs after `vite build` (npm run build). Writes pages for each game (dist/g/<slug>.html),
 * collections, the tools tab and individual tools, 许愿罐, 两清 and 跨年夜: the same app as dist/index.html, with each page's own title,
 * description, canonical address and share-card tags, so search engines and chat apps that don't
 * run JavaScript see the right page. Those a search engine should find have one page in each language besides
 * (dist/en/g/<slug>.html, dist/zh/…: `inEach`), as it reads a page that follows the reader's phone in one language only. Cloudflare Pages serves dist/g/truth-or-dare.html at
 * /g/truth-or-dare; every other address falls back to index.html. (Never add a dist/404.html:
 * Pages would stop falling back to index.html, and /t/ABCD, /me and the rest would break. The
 * folders that hold only files each have one of their own: see "Missing files" below.)
 *
 * A share picture is used when there is one: public/og/<slug>.jpg or .png, else public/og/default.jpg.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SCENES } from "../src/data/drama";
import { pageOf } from "../src/data/dramaPages";
import { pagePath } from "../src/data/dramaScriptIds";
import { COLLECTIONS } from "../src/games/collections";
import { HOW } from "../src/games/how";
import { GAMES } from "../src/games/registry";
import type { Lang } from "../src/i18n";
import { RULES_TEXT } from "../src/lib/ahead";
import { gameTitle, pathOf, type Route } from "../src/router";
import { WORLDS, type World } from "../src/split/worlds";
import { titleOf } from "../src/titles";
import { TOOLS, type ToolId } from "../src/tools/ids";
import { csp } from "./csp";
import { drawCards } from "./cards";
import { FOUND, PAGES } from "./found";
import { collectionGuide, gameGuide, GUIDE_CSS, homeGuide, toolGuide } from "./guide";
import { type Built, filesOf, openings, withOpening } from "./openings";
import { openingGuess } from "./openingGuess";
import { openingSerious, SERIOUS } from "./openingSerious";
import { openingsDrawn } from "./openingDrawn";
import { openingWish, WISH_LIGHT } from "./openingWish";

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

/** Only the home page opens on the table drawn in index.html: every other page starts from an empty root (an online table and the big screen have one of their own: openings.ts; a game's page has its card: cards.ts). */
const SHELL = /<div id="root">[\s\S]*?<\/script>\s*<\/div>/;
if (!SHELL.test(html)) throw new Error("dist/index.html has no first picture in #root: did index.html change?");

/**
 * index.html with this page's head: title, description, canonical, Open Graph and Twitter card, after whatever tags of its own it has (`head`).
 * (`path` null: a page that stands in for many addresses says none, or a chat app reads the card off the one it says.)
 * `bright`: a page in daylight (/tools/clock), marked so its wall and the phone's status bar are right from the first paint.
 * `lang`: a page in one language, whichever the reader's phone has.
 */
type Page = { title: string; description: string; path: string | null; image: string | null; head?: string[]; bright?: { mark: string; bar: string }; lang?: Lang };
function page(p: Page) {
  const tags = [
    ...(p.head ?? []),
    ...(p.path === null ? [] : [`<link rel="canonical" href="${SITE}${p.path}" />`]),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(NAME)}" />`,
    ...(p.lang ? [`<meta property="og:locale" content="${p.lang === "zh" ? "zh_CN" : "en_CA"}" />`] : []),
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    ...(p.path === null ? [] : [`<meta property="og:url" content="${SITE}${p.path}" />`]),
    ...(p.image ? [`<meta property="og:image" content="${p.image}" />`, `<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`] : []),
    `<meta name="twitter:card" content="${p.image ? "summary_large_image" : "summary"}" />`,
  ];
  const words = (
    (p.path && /^\/((zh|en)$)?$/.test(p.path) ? html : html.replace(SHELL, '<div id="root"></div>'))
      // the tags index.html carries for the home page give way to this page's
      .replace(/\s*<link rel="canonical"[^>]*>/g, "")
      .replace(/\s*<meta (?:property="og:|name="twitter:)[^>]*>/g, "")
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(p.description)}"`)
      .replace("</head>", `  ${tags.join("\n    ")}\n  </head>`)
      .replace(/<html lang="zh-CN">/, p.bright ? `<html lang="zh-CN" data-page="${p.bright.mark}">` : "$&")
      .replace(/(<meta name="theme-color" content=")[^"]*/, p.bright ? `$1${p.bright.bar}` : "$&")
  );
  // (what it is called on a home screen goes by the language too: src/store.tsx)
  return p.lang !== "en" ? words : words.replace('<html lang="zh-CN"', '<html lang="en"').replace("/manifest.webmanifest", "/manifest-en.webmanifest").replace(/(apple-mobile-web-app-title" content=")[^"]*/, "$1Lazy Susan");
}

const write = (file: string, body: string) => {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), body);
};

const LANGS: Lang[] = ["zh", "en"];
const inLang = (lang: Lang, path: string) => `/${lang}${path.replace(/^\/$/, "")}`;
/** A page's address for each language, and the one that follows the reader's phone. */
const others = (path: string) => [...LANGS.map((lang) => [lang, inLang(lang, path)]), ["x-default", path]].map(([lang, to]) => `<link rel="alternate" hreflang="${lang}" href="${SITE}${to}" />`);
/** What a search engine reads about a page beside its words: whose name goes over the result, and that a game is free. */
const facts = (...things: object[]) => things.map((thing) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...thing }).replace(/</g, "\\u003c")}</script>`);
const site = { "@type": "WebSite", name: NAME, alternateName: ["Lazy Susan", "开席", "changle.ca"], url: `${SITE}/` };
const listed: string[] = [];

/**
 * A page that search engines should find: at its own address, as every link to it has it, in the language of whoever opens
 * it; and once in each language, in the words people look for (found.ts), with more to read on it (`guide`, guide.ts).
 */
function inEach(path: string, p: Omit<Page, "path" | "lang">, said: Record<Lang, { title: string; about: string }>, more: { guide?: (lang: Lang) => string; facts?: (lang: Lang) => object[]; finish?: (page: string, lang?: Lang, guide?: string) => string } = {}) {
  const file = path === "/" ? "/index" : path;
  const finish = more.finish ?? ((body: string) => body);
  write(`${file.slice(1)}.html`, finish(page({ ...p, path, head: [...(p.head ?? []), ...others(path), ...(path === "/" ? facts(site) : [])] })));
  for (const lang of LANGS) {
    const { title, about } = said[lang];
    const guide = more.guide?.(lang);
    const body = page({ ...p, title: `${title} · ${lang === "zh" ? "开席" : "Lazy Susan"}`, description: about, path: inLang(lang, path), lang, head: [...(p.head ?? []), ...others(path), ...facts(...(more.facts?.(lang) ?? [])), ...(guide ? [`<style>${GUIDE_CSS}</style>`] : [])] });
    // (a card has it in its place already: cards.ts)
    write(`${inLang(lang, path).slice(1)}.html`, more.finish ? finish(body, lang, guide) : body.replace("</body>", () => `${guide ?? ""}\n  </body>`));
  }
  listed.push(path, ...LANGS.map((lang) => inLang(lang, path)));
}

const shown = GAMES.filter((g) => g.ready && !g.hidden);
const home = (lang: Lang) => ({ title: PAGES["/"][lang].title, about: PAGES["/"][lang].about.replace("{n}", `${shown.length}`) });
// the home page keeps its own words, and gains the share picture once there is one
inEach("/", { title: NAME, description: homeDescription, image: picture("default") }, { zh: home("zh"), en: home("en") }, { guide: homeGuide, facts: () => [site] });

const MANIFEST = join(dist, ".vite/manifest.json");
const built = JSON.parse(readFileSync(MANIFEST, "utf8")) as Built;

/** What an address of its own is made of, beside the first download instead of after it: that is one or two trips over a phone's line less. (`screens`: the app's list of everything but the home page and its tabs.) */
const early = (...names: string[]) => [...new Set(names.flatMap((name) => filesOf(html, built, name)))];

// a shared game's page has its card in it
const cards = await drawCards(built);

for (const g of GAMES.filter((g) => !g.hidden)) {
  const players = g.minPlayers === g.maxPlayers ? `${g.minPlayers}` : `${g.minPlayers}–${g.maxPlayers}`;
  const found = FOUND[g.id];
  if (!found) throw new Error(`scripts/found.ts has nothing about ${g.id}: a game with a card needs its words for search engines there`);
  const image = picture(g.slug) ?? picture("default");
  inEach(
    `/g/${g.slug}`,
    { title: gameTitle(g.id), description: `${HOW[g.id].how.zh}${players} 人。${g.blurb.en} ${players} players.`, image, head: cards.head(html, g) },
    found,
    {
      facts: (lang) => [
        {
          "@type": ["WebApplication", "VideoGame"],
          name: g.name[lang],
          alternateName: g.name[lang === "zh" ? "en" : "zh"],
          description: found[lang].about,
          url: `${SITE}${inLang(lang, `/g/${g.slug}`)}`,
          image,
          inLanguage: lang,
          applicationCategory: "GameApplication",
          operatingSystem: "Any",
          numberOfPlayers: { "@type": "QuantitativeValue", minValue: g.minPlayers, maxValue: g.maxPlayers },
          offers: { "@type": "Offer", price: 0, priceCurrency: "CAD" },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            [lang === "zh" ? "开席" : "Lazy Susan", inLang(lang, "/")],
            [g.name[lang], inLang(lang, `/g/${g.slug}`)],
          ].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
        },
      ],
      guide: (lang) => gameGuide(g, lang),
      finish: (body, lang, guide) => cards.drawn(body, g, lang && { lang, guide: guide! }),
    },
  );
}
// (these have their first picture in them, drawn by the app's own components: openingDrawn.ts)
const drawn = await openingsDrawn(html, built);
/** The page with it, and with more to read under it where there is some. */
const withDrawn = (id: string) => (body: string, lang?: Lang, guide?: string) => {
  const first = drawn.of(id, lang);
  return (first ? withOpening(body, first, drawn.light(id)) : body).replace("</body>", () => `${guide ?? ""}\n  </body>`);
};
inEach("/tools", { title: `工具 Tools · ${NAME}`, description: "随便吃什么、哪个更划算、汇率、世界时钟。What to eat, which is the better buy, currency, world clock.", image: picture("default"), head: drawn.head("tools") }, PAGES["/tools"], { finish: withDrawn("tools") });
const TOOL_WORDS: Record<ToolId, string> = {
  currency: "实时汇率：加元、人民币、美元、港元一起换算，能加税和小费，能看一年走势。Live exchange rates, tax and tip added, and a year's trend.",
  clock: "世界时间：每个城市一扇窗，看得到那边的天气和灯。拖一下全世界一起转，一键找出大家都醒着的时间，定不下来就让大家投票。World clock: a window on every city's sky and weather. Drag to turn the world, or find when everyone is awake and let them vote on it.",
  price: "两样东西哪个更划算：照着价签打数字，马上知道买哪个、省多少。常买的记一次价，下次看到特价就知道是不是真便宜。斤、磅、公斤、毫升的单价也能换。Type two price tags and see which is the better buy; note what you usually pay, and know a real sale when you see one. Any price per kg, lb, jin or litre too.",
};
const toolIds = Object.keys(TOOLS) as ToolId[];
// (their walls: src/styles/day.css, and src/tools/price/price.css for 哪个更划算)
const BRIGHT: Record<ToolId, { mark: string; bar: string }> = { currency: { mark: "day", bar: "#fffaf1" }, clock: { mark: "day", bar: "#fffaf1" }, price: { mark: "price", bar: "#fff9ee" } };
for (const id of toolIds) {
  inEach(`/tools/${id}`, { title: `${TOOLS[id].zh} ${TOOLS[id].en} · ${NAME}`, description: TOOL_WORDS[id], image: picture(id) ?? picture("default"), bright: BRIGHT[id], head: drawn.head(id) }, PAGES[`/tools/${id}`], { guide: (lang) => toolGuide(id, lang), finish: withDrawn(id) });
}
// 两清 · All Square at /split (a ledger's own address, /split/<id>, is this page too, so an invite link's
// preview in a chat says 两清: public/_redirects; it isn't indexed: public/_headers)
const SPLIT = { title: `两清 All Square · ${NAME}`, description: "一起出去玩，谁付的都记一笔，最后用最少几笔转账两清。不用下载也不用注册，一天记几笔都行，Splitwise 的账本能整本搬过来。Split bills with friends and settle up in the fewest transfers. No app, no sign-up, no daily limit, and Splitwise groups can move in." };
// (the number goes up when a picture changes: Cloudflare and the chat apps keep a picture by its address, and
// a picture asked for before it was live is kept as the page that answered in its place, for a day)
const splitCard = (world: World | "guide") => `${SITE}/og/split/${world}.jpg?v=1`;
inEach("/split", { ...SPLIT, image: splitCard("table"), head: drawn.head("split") }, PAGES["/split"], { finish: withDrawn("split") });
// (a link to a ledger names its little world, /split/<id>/snow, and a chat shows that world with it:
// one page each, which nobody visits by its own address. The pictures: scripts/split_cards.ts)
for (const world of WORLDS.filter((w) => w !== "table"))
  write(`split-in/${world}.html`, withDrawn("ledger")(page({ path: null, title: "两清 · 一起记账 All Square", description: "谁付了什么、该给谁多少，点开就看。不用下载，也不用注册。See who paid for what and who owes whom. No app, no sign-up.", image: splitCard(world), head: drawn.head("ledger") })));
// (and 怎么用, its manual, at /split/guide: for search engines as well. Its picture is split_cards.ts's too)
write("split-in/guide.html", page({ path: "/split/guide", title: "两清怎么用 · How All Square works", description: "每个功能是做什么的、怎么点，一步一步，都有图：记账、结清、代付、导入上一本、提醒。What everything in it is for and how to do it, step by step, with pictures.", image: splitCard("guide"), head: early("screens", "SplitApp", "Manual") }));
// 我的, somebody's profile and a chat (public/_redirects): the app's own waiting shape from the first moment, and their files beside the
// app's instead of after them. They answered with index.html, whose first picture is the home page's: it was there for a blink, and then
// nothing for two seconds and more on a phone's data (2026-12-26). And 隐私说明 and 使用规则, whose words are there without any script
const theirs = (id: string, kind: "me" | "user" | "chat") => {
  const [zh, en] = LANGS.map((lang) => titleOf({ kind, id: "" } as Route, lang).split(" · ")[0]);
  write(`${id}.html`, withDrawn(id)(page({ path: null, title: `${zh} ${en} · ${NAME}`, description: homeDescription, image: picture("default"), head: [`<meta name="robots" content="noindex" />`, ...drawn.head(id)] })));
};
theirs("me", "me");
theirs("u", "user");
theirs("chat", "chat");
for (const [id, title, description] of [
  ["privacy", "隐私说明 Privacy", "changle.ca 知道你什么、存在哪、存多久，怎么拿走、怎么删掉。What changle.ca knows about you, where it is kept and for how long, and how to take it with you or delete it."],
  ["terms", "使用规则 The rules", "在 changle.ca 玩的规矩。The rules for playing on changle.ca."],
])
  write(`${id}.html`, withDrawn(id)(page({ path: `/${id}`, title: `${title} · ${NAME}`, description, image: picture("default"), head: drawn.head(id) })));

// An online table (/t/ABCD is this page) and the big screen (/tv, /tv/ABCD): public/_redirects. Each has a first
// picture of its own (openings.ts), and a link to one says what it is in a chat.
const opening = openings(html, built);
const serious = await openingSerious(html, built);
rmSync(dirname(MANIFEST), { recursive: true });
// 画给朋友猜: a drawing somebody sent is the address itself (/g/draw-and-guess/guess?c=…). What a chat shows of it is
// the question, and it opens on a first picture of its own (openingGuess.ts)
const DRAW = GAMES.find((g) => g.id === "draw")!;
const guessOpening = openingGuess(html, built);
write(
  `g/${DRAW.slug}/guess.html`,
  withOpening(
    page({
      title: "猜猜我画的是什么？ Guess what I drew",
      description: "点开，看它一笔一笔亮起来，猜中了画一幅发回去。不用下载，不用注册。Open it, watch it light up line by line and guess, then draw one back. No app, no sign-up.",
      path: null,
      image: picture("guess-my-drawing"),
      head: guessOpening.head,
    }),
    guessOpening,
    DRAW.gel,
  ),
);
// 猜歌名's challenge links open straight into the game (/g/name-that-tune/play?c=…): a page of its own for that
// address, so a chat app's preview says what it is, and the game's own files come beside the first download
const TUNE = GAMES.find((g) => g.id === "tune")!;
write(
  `g/${TUNE.slug}/play.html`,
  page({
    title: gameTitle("tune"),
    description: `${HOW.tune.how.zh}${HOW.tune.how.en}`,
    path: `/g/${TUNE.slug}`,
    image: picture(TUNE.slug) ?? picture("default"),
    head: [...filesOf(html, built, "Tune"), ...["base", "arm"].map((part) => `<link rel="preload" as="image" href="/art/v1/deck/${part}.webp" />`)],
  }),
);
// 一本正经's: 一个人当裁判 (?c=solo, where a post leads: /cidian) with its first page in it (openingSerious.ts). Whoever has
// played it passes this address on, so what a chat shows of it is the question, with a picture of its own
// (scripts/serious_og.mjs); a search engine finds the game's own page instead
write(
  `g/${SERIOUS.slug}/play.html`,
  withOpening(
    page({
      title: "谁没瞎编？你来当裁判 · Who isn’t making it up?",
      description: "一个没听过的词，三个人都说自己知道，只有一个没瞎编。你来当裁判，每天五个词，一个人就能玩。不用下载，不用注册。A word you’ve never heard, and three people who all swear they know it. You’re the judge: five words a day, on your own. No app, no sign-up.",
      path: null,
      image: `${picture(`${SERIOUS.slug}-solo`)}?v=1`,
      head: [`<meta name="robots" content="noindex" />`, ...serious.head],
    }),
    serious,
    SERIOUS.gel,
  ),
);
write(
  "t.html",
  withOpening(
    page({
      title: "来坐，就差你了 · We saved you a seat",
      description: "点开就能坐下，不用注册，不用下载。每人用自己的手机，一起玩。Open it and sit down: no account, no download. Everyone plays on their own phone.",
      path: null,
      image: picture("table"),
      head: opening.table.head,
    }),
    opening.table,
  ),
);
write(
  "tv.html",
  withOpening(
    page({
      title: `大屏幕 Big screen · ${NAME}`,
      description: "在电视或电脑上打开，大家拿手机扫码坐下，一起玩。Open it on a TV or a computer. Everyone scans the code and sits down with their phone.",
      path: null,
      image: picture("table"),
      head: opening.tv.head,
    }),
    opening.tv,
  ),
);
// 许愿罐 at /wish (one wish's address, /wish/<id>, is this page too, so a shared one previews as the jar: public/_redirects), with its first picture in it: openingWish.ts
const wishOpening = openingWish(html, built);
write(
  "wish.html",
  withOpening(
    page({
      title: `许愿罐 The Wish Jar · ${NAME}`,
      description: "想玩什么游戏、想要什么工具，写一句放进罐子。想要的人多，就先做。Wish for a game or a tool: one line, folded into a star. The most wanted gets built first.",
      path: "/wish",
      image: picture("wish") ?? picture("default"),
      head: wishOpening.head,
    }),
    wishOpening,
    WISH_LIGHT,
  ),
);
// 心里有数 · MoneyLens's page here (/tools/finance: what it is and its demo; the way in from money.changle.ca too)
write("tools/finance.html", page({ title: `心里有数 MoneyLens · ${NAME}`, description: "把银行账单变成一本看得懂的账，一个月开一朵花：钱花在哪、每月进出多少、定期扣的钱；账在你的设备上加密。还在内测，可以先看演示。Your bank statements, turned into a ledger you can read: a flower for every month. Encrypted on your device. In a closed test: try the demo.", path: "/tools/finance", image: picture("finance"), head: early("screens", "Finance") }));
// 见山's (/tools/jian: only the way in from jian.changle.ca, for a member who wants Claude to write; nothing for a search engine)
write("tools/jian.html", page({ title: `见山 Worth the Climb · ${NAME}`, description: "六道题，画出一座你自己的山。Six questions, and a mountain of your own.", path: null, image: picture("default"), head: [`<meta name="robots" content="noindex" />`, ...early("screens", "Jian")] }));
inEach(
  "/nye",
  {
    title: `跨年夜 New Year's Eve · ${NAME}`,
    description: "点一下天空，放一朵烟花。今晚玩什么已经挑好，零点在电视上一起倒数。Tap the sky for fireworks, pick tonight's games, and count down together on the TV.",
    image: `${picture("nye")}?v=2027`, // (scripts/nye_og.mjs)
    head: drawn.head("nye"),
  },
  PAGES["/nye"],
  { finish: withDrawn("nye") },
);
inEach(
  "/cny",
  {
    title: `年夜饭游戏包 · Lunar New Year games · ${NAME}`,
    description: "点一下，放一挂鞭炮，接住红包看看写了什么。年夜饭的游戏已经挑好，零点在电视上一起倒数。Light the firecrackers, catch a red envelope, pick games for the family dinner, and count down together on the TV.",
    image: picture("cny"), // (scripts/cny_og.mjs)
    head: drawn.head("cny"),
  },
  PAGES["/cny"],
  { finish: withDrawn("cny") },
);
for (const { id, seo } of COLLECTIONS) {
  const path = pathOf({ kind: "collection", id });
  inEach(path, { ...seo, image: picture("default"), head: drawn.head(`games/${id}`) }, PAGES[path], { guide: (lang) => collectionGuide(id, lang), finish: withDrawn(`games/${id}`) });
}
console.log(`postbuild: ${listed.length / 3} pages for search engines (${shown.length} games), each once in the reader's language, once in Chinese and once in English; and 许愿罐, 心里有数, 见山, the table and the big screen`);

const paths = [...listed, "/split/guide", "/wish", "/tools/finance", "/eat", "/trip", "/go", "/tuan/"];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${SITE}${esc(path)}</loc></url>`).join("\n")}\n</urlset>\n`);

// The pages' policy (csp.ts), with the fingerprints of the scripts written in index.html, t.html, tv.html, wish.html, guess.html, 一本正经's play.html, the pages with a drawn first picture and the cards themselves and
// of the Tools tab's list of pages to get ready (lib/ahead.ts): any other script written into a page doesn't run.
const inline = [...[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]), opening.table.script, opening.tv.script, ...cards.scripts, wishOpening.script, guessOpening.script, drawn.script, serious.script, RULES_TEXT].map((text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`);
const headers = readFileSync(join(dist, "_headers"), "utf8");
if (!headers.includes("{{csp}}")) throw new Error("dist/_headers has no {{csp}} to fill in: did public/_headers change?");
// (local runs against a rooms server of their own: the pages may ask that one)
const local = (process.env.VITE_ROOMS_URL ?? "").trim().replace(/\/$/, "");
write("_headers", headers.replace("{{csp}}", csp(inline, local ? `${local.replace(/^ws/, "http")} ${local.replace(/^http/, "ws")}` : undefined)));
const long = readFileSync(join(dist, "_headers"), "utf8").split("\n").find((line) => line.length > 2000);
if (long) throw new Error(`dist/_headers: a line of ${long.length} characters (Cloudflare Pages drops one over 2,000): ${long.slice(0, 80)}…`);
const rules = headers.split("\n").filter((line) => /^(?:\/|https:)/.test(line));
const twice = rules.find((rule, i) => rules.indexOf(rule) !== i);
if (twice) throw new Error(`public/_headers has ${twice} twice: Cloudflare keeps what the second says, in the place of the first`);
if (rules.indexOf("/assets/*") < rules.indexOf("/*")) throw new Error("public/_headers: /assets/* has to come after /*, to take a page's own headers off the files again");

// 戏精大赏's book, a page a scene: a phone at the table fetches the one that's on (src/party/drama/book.ts)
for (const s of SCENES) write(pagePath(s.id), JSON.stringify(pageOf(s.id)));

// Missing files. A file under /assets/ or /art/ that isn't there used to answer with the home page, and with
// public/_headers' year of caching: whoever asked for a new file a moment before an update had reached their
// data centre left the home page there in its place, for everyone near it (an empty site on 2026-12-22, and a
// broken picture the same day). With a 404.html in the folder Pages says 404 instead, and "no-store".
for (const folder of ["assets", "art", "sounds", "media", "models", "drama", "icons", "og"]) write(`${folder}/404.html`, `<!doctype html><meta charset="utf-8"><title>404 · changle.ca</title><p>没有这个文件。There is no such file. <a href="/">changle.ca</a>\n`);
if (existsSync(join(dist, "404.html"))) throw new Error("dist/404.html: with it, every address without a page of its own stops opening (see the top of this file)");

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
  .replace("__SHELL__", JSON.stringify([...new Set(shell)]))
  .replace("__FILES__", JSON.stringify(revisions.map(([path]) => /^assets\/([^/]+)$/.exec(path.replace(/\\/g, "/"))?.[1]).filter((f) => f && f !== "404.html").join(" ")));
write("sw.js", worker);
console.log(`postbuild: sitemap (${paths.length} URLs), service worker ${version} (${shell.length} shell files)`);
