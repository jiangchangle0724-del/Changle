/* What the pages for search engines say (scripts/found.ts, scripts/guide.ts): there for every game, true to what the game says of itself, and short enough for a search result. Run with `npx tsx tests/found.test.ts` */
import { COLLECTIONS } from "../src/games/collections";
import { GAMES } from "../src/games/registry";
import type { Lang } from "../src/i18n";
import { inTongues, parse, pathOf } from "../src/router";
import { TOOLS, type ToolId } from "../src/tools/ids";
import { CITY_BY_ID, offsetMin } from "../src/tools/tz";
import { MASS } from "../src/tools/units";
import { FOUND, PAGES } from "../scripts/found";
import { collectionGuide, gameGuide, homeGuide, toolGuide } from "../scripts/guide";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) return;
  failed++;
  console.log("FAIL", msg);
}
const LANGS: Lang[] = ["zh", "en"];
/** a Chinese character takes the room of two letters in a result */
const wide = (s: string) => [...s].reduce((n, c) => n + (/[\u2e80-\uffff]/.test(c) ? 2 : 1), 0);
const TITLE = 66, ABOUT = 165;
/** other people's games: nobody should find ours by their names */
const THEIRS = /heads.?up|pictionary|quiplash|jackbox|monopoly|kahoot|just dance|balderdash|cards against|fall guys|大富翁|狼人杀|剧本杀/i;

const said = (where: string, lang: Lang, { title, about }: { title: string; about: string }) => {
  const full = `${title} · ${lang === "zh" ? "开席" : "Lazy Susan"}`;
  ok(wide(full) <= TITLE, `${where} (${lang}): its title is ${wide(full)} wide, a result shows about ${TITLE}: ${full}`);
  ok(wide(about) <= ABOUT, `${where} (${lang}): what it says is ${wide(about)} wide, a result shows about ${ABOUT}`);
  ok(!THEIRS.test(title + about), `${where} (${lang}) names somebody else's game`);
  if (lang === "en") ok(!/[\u2e80-\uffff]/.test(title + about), `${where}: Chinese in its English`);
};

const games = GAMES.filter((g) => g.ready && !g.hidden);
for (const g of games) {
  const f = FOUND[g.id];
  ok(f, `${g.id} has its words in scripts/found.ts`);
  if (!f) continue;
  for (const lang of LANGS) {
    const own = f[lang];
    said(g.id, lang, own);
    ok(own.steps.length >= 3 && own.steps.length <= 5, `${g.id} (${lang}): a round in three to five steps`);
    ok(own.asks.length >= 2 && own.asks.every(([q, a]) => /[?？]$/.test(q) || lang === "en" && a), `${g.id} (${lang}): at least two questions of its own`);
    const all = [own.title, own.about, ...own.steps, ...own.asks.flat()].join(" ");
    // how many can play is the registry's to say: these have to follow it
    const many = lang === "zh" ? /(\d+) 到 (\d+) 人/g : /(\d+) to (\d+) players/g;
    for (const [, min, max] of own.about.matchAll(many)) ok(+min === g.minPlayers && +max === g.maxPlayers, `${g.id} (${lang}) says ${min} to ${max}, the game takes ${g.minPlayers} to ${g.maxPlayers}`);
    ok(!/NaN|undefined|\$\{|\{[abcn]\}/.test(all), `${g.id} (${lang}): every number is there`);
    const guide = gameGuide(g, lang);
    ok(guide.includes(`data-of="${g.id}"`) && !/undefined|NaN|\{[abc]\}/.test(guide), `${g.id} (${lang}): its guide is whole`);
    for (const [, to] of guide.matchAll(/href="([^"]+)"/g)) ok(inTongues(parse(to)) && /^\/(zh|en)/.test(to), `${g.id} (${lang}): ${to} is a page in one language`);
    for (const x of f.some?.items ?? []) ok(x[lang], `${g.id} (${lang}): its cards are in both languages`);
  }
  ok(new Set(f.like).size === 3 && !f.like.includes(g.id) && f.like.every((id) => games.some((x) => x.id === id)), `${g.id}: three other games that are on the table`);
}
// (each game is somebody's next one, so a search engine finds its way to all of them from any)
for (const g of games) ok(games.some((x) => FOUND[x.id]?.like.includes(g.id)), `${g.id} is on nobody's list of games to go on with`);

const pages = ["/", "/tools", "/split", "/nye", "/cny", ...Object.keys(TOOLS).map((id) => `/tools/${id}`), ...COLLECTIONS.map(({ id }) => pathOf({ kind: "collection", id }))];
for (const path of pages) {
  ok(PAGES[path], `${path} has its words in scripts/found.ts`);
  for (const lang of LANGS) if (PAGES[path]) said(path, lang, { ...PAGES[path][lang], about: PAGES[path][lang].about.replace("{n}", String(games.length)) });
}
for (const lang of LANGS) {
  for (const { id } of COLLECTIONS) ok(!/undefined/.test(collectionGuide(id, lang)), `${id} (${lang}): how each of its games goes`);
  const home = homeGuide(lang);
  for (const g of games) ok(home.includes(`href="/${lang}/g/${g.slug}"`), `the home page (${lang}) leads to ${g.id}`);
}

// the sums on the tools' pages, against the tools' own
const near = (a: number, b: number, by = 0.0006) => Math.abs(a - b) < by;
const size = (id: string) => MASS.find((u) => u.id === id)!.size;
const [lb, jin, hundred] = [size("lb"), size("jin"), size("100g")];
const kg = size("kg");
ok(near(lb / kg, 0.4536) && near(lb / jin, 0.907) && near(kg / lb, 2.205) && near(jin / lb, 1.102) && near(lb / hundred, 4.536), "a pound, a kilogram, a jin and 100 grams");
ok(near((4.99 * kg) / lb, 11.0, 0.005) && near((1.29 * lb) / hundred, 5.85, 0.005), "$4.99 a pound is $11.00 a kilogram, $1.29 per 100 g is $5.85 a pound");
const apart = (a: string, b: string, at: number) => (offsetMin(CITY_BY_ID[b].tz, at) - offsetMin(CITY_BY_ID[a].tz, at)) / 60;
const [january, july] = [Date.UTC(2027, 0, 15, 20), Date.UTC(2027, 6, 15, 20)];
ok(apart("vancouver", "china", january) === 15 && apart("vancouver", "china", july) === 15, "Vancouver and Beijing are 15 hours apart all year");
ok(apart("vancouver", "toronto", january) === 2 && apart("vancouver", "toronto", july) === 3, "Vancouver and Toronto: 2 hours in winter, 3 in summer");
for (const id of Object.keys(TOOLS) as ToolId[]) for (const lang of LANGS) ok(toolGuide(id, lang).includes(`data-of="${id}"`), `${id} (${lang}): what people ask of it`);

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log(`all passed: ${games.length} games and ${pages.length} pages, in both languages`);
