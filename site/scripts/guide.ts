import { readFileSync } from "node:fs";
import { COLLECTIONS } from "../src/games/collections";
import { HOW } from "../src/games/how";
import { GAME_BY_ID, GAMES, type GameMeta } from "../src/games/registry";
import type { Lang } from "../src/i18n";
import { art } from "../src/lib/art";
import { COLLECTION_TITLES, type CollectionId, pathIn } from "../src/router";
import { ONLINE_GAMES } from "../src/shared/protocol";
import { TOOLS, type ToolId } from "../src/tools/ids";
import { FOUND, PAGES } from "./found";

/**
 * What stands under a card, the home page and a collection on their pages in one language (/en/…, /zh/…): for somebody a
 * search engine sent, who wants to know what this is before they start, and for the search engine. The app only puts it in
 * its place (src/ui/Guide.tsx); its styles come with these pages alone.
 */
export const GUIDE_CSS = readFileSync(new URL("./guide.css", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s*\n\s*/g, " ")
  .trim();

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tag = (lang: Lang) => (lang === "zh" ? "zh-CN" : "en");
const other = (lang: Lang): Lang => (lang === "zh" ? "en" : "zh");
const card = (g: GameMeta) => ({ kind: "home", tab: "party", game: g.id }) as const;
const open = GAMES.filter((g) => g.ready && !g.hidden);

const SAY = {
  round: { zh: "一局怎么玩", en: "How a round goes" },
  asks: { zh: "大家常问", en: "Good to know" },
  like: { zh: "接着玩这些", en: "Games to go on with" },
  all: { zh: `全部 ${open.length} 个游戏`, en: `All ${open.length} games` },
  tools: { zh: "全部工具", en: "All tools" },
  games: { zh: "都有哪些游戏", en: "What's on the table" },
  each: { zh: "每个怎么玩", en: "How each one goes" },
  more: { zh: "按场合挑", en: "By occasion" },
};

/** (one phone can't be passed round for these) */
const OWN_PHONES = ["euchre", "hide"];

/** What people ask of every game, answered from what the game says of itself. */
function everyGame(g: GameMeta, lang: Lang): [string, string][] {
  const zh = lang === "zh";
  const drinks = g.drinking || !!HOW[g.id].custom;
  const asks: [string, string][] = [];
  // (the DJ booth's own questions say it already)
  if (!g.speaker) asks.push(zh ? ["要下载或者注册吗？", "都不用。打开网页就能玩，免费，不限次数。"] : ["Do we need an app or an account?", "Neither. It runs in the browser, free, as often as you like."]);
  if (!g.speaker && !g.stage) {
    const own = OWN_PHONES.includes(g.id);
    asks.push(
      zh
        ? ["几个人能玩？每个人都要有手机吗？", `${g.minPlayers} 到 ${g.maxPlayers} 个人${own ? "，各用各的手机：开一桌，别人扫码或者点链接就能坐下。" : "。一部手机传着玩就行；想各用各的，就开一桌，别人扫码或者点链接就能坐下。"}`]
        : ["How many can play, and does everyone need a phone?", `${g.minPlayers} to ${g.maxPlayers}${own ? ", each on their own phone: open a table, and the others scan the code or tap the link." : ". One phone passed round is enough. If everyone wants their own screen, open a table, and the others scan the code or tap the link."}`],
    );
  }
  if (g.category !== "body" && !g.stage && (ONLINE_GAMES as readonly string[]).includes(g.id))
    asks.push(zh ? ["不在一起能玩吗？", "能。开一桌，把链接发过去，开着微信语音玩。"] : ["Can we play from different places?", "Yes. Open a table, send the link, and keep a call going."]);
  if (drinks)
    asks.push(zh ? ["不喝酒怎么玩？", "在设置里把惩罚改成你们自己的，比如做十个深蹲。带着老人小孩，就打开全家模式。"] : ["We don't drink. Can we still play?", "Yes. Write a penalty of your own in Settings, ten squats say. With kids or grandparents at the table, turn on Family mode."]);
  return asks;
}

const questions = (asks: [string, string][]) => `<div class="guide-asks">${asks.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
/** The way to the same page in the other language, and to all the games or tools. */
const foot = (lang: Lang, there: string, up?: "all" | "tools") => `<p class="guide-foot">${up ? `<a href="/${lang}${up === "tools" ? "/tools" : ""}">${SAY[up][lang]}</a>` : ""}<a href="${there}" hreflang="${other(lang)}" lang="${tag(other(lang))}">${lang === "zh" ? "English" : "中文"}</a></p>`;
const section = (of: string, lang: Lang, inside: string, hidden = false) => `<section id="guide" class="guide" data-of="${of}" lang="${tag(lang)}"${hidden ? " hidden" : ""}>${inside}</section>`;

export function gameGuide(g: GameMeta, lang: Lang): string {
  const f = FOUND[g.id];
  if (!f) throw new Error(`scripts/found.ts has nothing about ${g.id}: a game with a card needs its words for search engines there`);
  const { steps, asks } = f[lang];
  // (words side by side, sentences one under the other)
  const short = f.some?.items.every((x) => x[lang].length <= (lang === "zh" ? 12 : 36));
  const some = f.some && `<h3>${esc(f.some.title[lang])}</h3><ul class="guide-some${short ? " is-short" : ""}">${f.some.items.map((x) => `<li>${esc(x[lang])}</li>`).join("")}</ul>${f.some.tail ? `<p class="guide-tail">${esc(f.some.tail[lang])}</p>` : ""}`;
  const like = f.like.map((id) => GAME_BY_ID[id]).map((x) => `<a href="${pathIn(lang, card(x))}"><img src="${art("thumb", x.id)}" alt="" width="288" height="288" loading="lazy" decoding="async" /><span><strong>${esc(x.name[lang])}</strong><small>${esc(x.blurb[lang])}</small></span></a>`).join("");
  return section(
    g.id,
    lang,
    `<h3>${SAY.round[lang]}</h3><ol class="guide-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>${some ?? ""}<h3>${SAY.asks[lang]}</h3>${questions([...asks, ...everyGame(g, lang)])}<h3>${SAY.like[lang]}</h3><nav class="guide-like" aria-label="${SAY.like[lang]}">${like}</nav>${foot(lang, pathIn(other(lang), card(g)), "all")}`,
  );
}

/** What people ask of a tool, at the end of its page. */
export function toolGuide(id: ToolId, lang: Lang): string {
  const { asks } = PAGES[`/tools/${id}`][lang];
  if (!asks) throw new Error(`scripts/found.ts has no questions for ${id}`);
  return section(id, lang, `<h2>${SAY.asks[lang]}</h2>${questions(asks)}${foot(lang, pathIn(other(lang), { kind: "tool", id }), "tools")}`, true);
}

/** A list of games with the way each one goes: a collection's page. */
export function collectionGuide(id: CollectionId, lang: Lang): string {
  const { pick } = COLLECTIONS.find((c) => c.id === id)!;
  const each = pick
    .map((g) => {
      const how = HOW[g.id];
      const players = lang === "zh" ? `${g.minPlayers} 到 ${g.maxPlayers} 人，${g.minutes} 分钟左右。` : `${g.minPlayers} to ${g.maxPlayers} players, about ${g.minutes} minutes.`;
      return `<li><h3><a href="${pathIn(lang, card(g))}">${esc(g.name[lang])}</a></h3><p>${esc((id === "drinking" ? how.how : ((id === "family" && how.family) || how.custom || how.how))[lang])}</p><small>${players}</small></li>`;
    })
    .join("");
  return section(id, lang, `<h2>${SAY.each[lang]}</h2><ul class="guide-each">${each}</ul>${foot(lang, pathIn(other(lang), { kind: "collection", id }), "all")}`, true);
}

const KINDS = [
  ["drink", { zh: "喝酒局", en: "Drinking" }],
  ["brain", { zh: "动脑", en: "Brain" }],
  ["body", { zh: "动身体", en: "On your feet" }],
  ["online", { zh: "线上", en: "Online" }],
] as const;

/** The whole table in words, on the home page. */
export function homeGuide(lang: Lang): string {
  const zh = lang === "zh";
  const link = (href: string, name: string) => `<a href="${href}">${esc(name)}</a>`;
  const rows = [
    ...KINDS.map(([kind, name]) => [name[lang], open.filter((g) => g.category === kind).map((g) => link(pathIn(lang, card(g)), g.name[lang])).join("")] as const),
    [SAY.more[lang], (Object.keys(COLLECTION_TITLES) as CollectionId[]).map((id) => link(pathIn(lang, { kind: "collection", id }), COLLECTION_TITLES[id][lang])).join("")] as const,
    [
      zh ? "生活工具" : "Tools",
      [
        ...(Object.keys(TOOLS) as ToolId[]).map((id) => link(pathIn(lang, { kind: "tool", id }), TOOLS[id][lang])),
        link(`/${lang}/split`, zh ? "两清" : "All Square"),
        link("/when", zh ? "约时间" : "When Works"),
        link("/eat", zh ? "随便" : "Whatever's Fine"),
        link("/go", zh ? "玩什么" : "What's On"),
      ].join(""),
    ] as const,
  ];
  const asks: [string, string][] = zh
    ? [
        ["这是什么？", "一张能转的桌子，上面摆着聚会游戏。挑一个就开始：一部手机传着玩，或者各用各的手机，还能投到电视上。"],
        ["要下载、注册、付钱吗？", "都不用。打开网页就能玩，游戏和工具全部免费，不限次数。"],
        ["不在一起能玩吗？", "能。开一桌，把链接发过去，每人在自己手机上玩。"],
        ["不喝酒怎么玩？", "在设置里把惩罚改成你们自己的，或者打开全家模式，桌上就只剩全家能玩的游戏。"],
      ]
    : [
        ["What is this?", "A table that turns, with party games on it. Pick one and start: pass one phone round, let everyone use their own, or put it on the TV."],
        ["Do we need an app, an account or money?", "None of them. It runs in the browser, and every game and tool is free, as often as you like."],
        ["Can we play from different places?", "Yes. Open a table and send the link. Everyone plays on their own phone."],
        ["We don't drink.", "Write a penalty of your own in Settings. Or turn on Family mode, and only games for all ages stay on the table."],
      ];
  return section("home", lang, `<h2>${SAY.asks[lang]}</h2>${questions(asks)}<h2>${SAY.games[lang]}</h2><dl class="guide-index">${rows.map(([name, links]) => `<div><dt>${esc(name)}</dt><dd>${links}</dd></div>`).join("")}</dl>${foot(lang, `/${other(lang)}`)}`, true);
}
