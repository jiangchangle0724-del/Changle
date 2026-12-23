// The pages at changle.ca/go: 玩什么 · What's On. One page, really: a little Vancouver on the site's
// lazy Susan at the hour it is, the day's picks as tickets under it, what kind of thing as toys, and
// the list. An event's own address (/go/e/…), a friend's saved list (/go/s/…) and a search (?q=) are
// the same page with that sheet already open, so whoever follows a link lands in the app and not in a
// corner of it. Everything is there in the HTML: the days, the kinds and the events are links, and a
// sheet closes by a link, so it reads without script, opens at once and can be found by a search
// engine. src/client/ takes over from there; both draw with the templates in src/view/.
import { ourScript } from "./scripts";
import { esc, shortDate, two, weekday, WEEKDAY, webUrl, type Lang } from "./labels";
import names from "../dist/names.json";
import { evOf, sharedPictures, sourceName } from "./evs";
import { appHead } from "./pwa";
import { addDays, vanParts } from "./time";
import type { Published } from "./types";
import { cmp, href, inView, openDay, readView, weekendOf, type Card, type View, type World } from "./view/days";
import { dayOf, type Deck, type Ev, type Sky } from "./view/ev";
import * as I from "./view/icons";
import { areaList, brief, clock, dayLinks, dayName, deckHtml, dockHtml, eventHtml, heart, hidden, listHtml, moreHtml, period, pick2, placeOf, resultsHtml, scene, skyHtml, wantHtml, whenNav, whenOf } from "./view/parts";
import { findHtml, goneHtml, hourHtml, openSheet, stubHtml } from "./view/sheets";
import { ART, cityAt, dullness, frameAt, isNight, lightWords, onTable, REST, skyAt, skyCss } from "./view/sky";
import { CSS, TOKENS } from "./view/style";
import { kindOf, type Weather } from "./weather";

export { TOKENS };

/**
 * The language: ?lang= if it's given, otherwise the first language the browser asks for, as the rest
 * of changle.ca decides on a first visit (Chinese if that's Chinese, English otherwise). The script
 * on the page then follows the language chosen on changle.ca, if it's another.
 */
export function pickLang(params: URLSearchParams, acceptLanguage: string | null): Lang {
  const asked = params.get("lang");
  if (asked === "zh" || asked === "en") return asked;
  const first = (acceptLanguage ?? "").split(",")[0]?.trim();
  return first ? (/^zh\b/i.test(first) ? "zh" : "en") : "zh";
}

/** A published list's events as the page has them, worked out once a language for as long as the Worker holds the list. */
const EVS = new WeakMap<Published, Partial<Record<Lang, Ev[]>>>();
export function evsOf(pub: Published, lang: Lang): Ev[] {
  const kept = EVS.get(pub) ?? {};
  if (!kept[lang]) {
    const shared = sharedPictures(pub.events);
    kept[lang] = pub.events.map((e) => evOf(e, lang, shared));
    EVS.set(pub, kept);
  }
  return kept[lang]!;
}

const skies = (weather: Weather | null): Record<string, Sky> => Object.fromEntries(Object.entries(weather?.days ?? {}).map(([d, x]) => [d, { k: kindOf(x.code), lo: x.lo, hi: x.hi, r: x.rain }]));

export function worldOf(pub: Published, lang: Lang, now: number, weather: Weather | null): World {
  const p = vanParts(now);
  const first = p.date < pub.from ? pub.from : p.date > pub.to ? pub.to : p.date;
  return { lang, today: p.date, now: `${p.date}T${two(p.hour)}:${two(p.minute)}`, off: p.offset, first, to: pub.to, evs: evsOf(pub, lang), days: skies(weather) };
}

/** GET /go/api/deck: the two weeks for the page's script, in one language (src/view/ev.ts). */
export function deckFile(pub: Published, lang: Lang, now: number, weather: Weather | null): string {
  const w = worldOf(pub, lang, now, weather);
  const file: Deck = { at: pub.generatedAt, from: w.first, to: w.to, days: w.days, evs: w.evs.filter((e) => dayOf(e.b ?? e.a) >= w.first) };
  return JSON.stringify(file);
}

/** A link preview's picture when the event has none of its own: the city at dusk (art/og.html). */
const OG_DEFAULT = "https://changle.ca/go/a/v1/og.jpg";

/** A page's search and link-preview metadata; indexing is opt-in. */
export interface Head {
  index?: boolean;
  alternates?: [hreflang: string, href: string][];
  /** The tab's title, and the link preview's. */
  title?: string;
  description?: string;
  /** Its own address: with it, a chat app's link preview (Open Graph) and the canonical link. */
  url?: string;
  /** The preview's picture: the event's own, else the city's. */
  image?: string | null;
}

/**
 * First thing in the head. The script is on (.js: what only it can do shows). Followed from the rest
 * of changle.ca with another language chosen there: the page again in that one. Opened from a tile of
 * the site: the site's own "opening" screen stays up until the city is there, so it's one movement
 * (site/src/lib/launch.ts). A picture that doesn't come: the one it was made from, else its place is
 * left to the colour behind it. (The click on <html>: iPhone Safari only heeds touch-action near a
 * listener.)
 */
const FIRST = ourScript(`(function(d){var H=d.documentElement;H.className="js";H.addEventListener("click",function(){});d.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG")return;var f=t.getAttribute("data-full");if(f){t.removeAttribute("data-full");t.src=f}else t.style.visibility="hidden"},true);try{var K="lazysusan.settings.v1",u=new URL(location.href),s=JSON.parse(localStorage.getItem(K)||"{}"),l=H.getAttribute("data-lang");if(!u.searchParams.has("lang")&&(s.lang==="zh"||s.lang==="en")&&s.lang!==l){u.searchParams.set("lang",s.lang);if(u.pathname==="/go")u.pathname="/go/";location.replace(u.href);return}var r=d.referrer&&new URL(d.referrer),n=performance.getEntriesByType("navigation")[0];if(r&&r.origin===location.origin&&!/^\\/go(\\/|$)/.test(r.pathname)&&(!n||n.type==="navigate"))H.classList.add("boot")}catch(_){}})(document);`);

/** Straight after a deck that doesn't open on its first ticket: to the one it does, before anything is seen. */
const TO_IT = ourScript(`(function(o){var l=o.children[+o.getAttribute("data-at")];if(l)o.scrollLeft=l.offsetLeft+l.offsetWidth/2-o.clientWidth/2})(document.currentScript.previousElementSibling)`);

const BOOT = `<style>#boot{display:none}.boot #boot{position:fixed;inset:0;z-index:999;display:grid;place-content:center;justify-items:center;gap:12px;padding:16px;text-align:center;background:#0e0c22;color:#f5f4fd;font:600 16px/1.5 system-ui;transition:opacity .28s linear}.boot #boot.off{opacity:0;pointer-events:none}
#boot svg:first-child{width:58px;height:58px;transform-origin:50% 90%;filter:drop-shadow(0 3px 5px #0e0c2233)}
#boot svg+svg{width:24px;height:24px;background:#ffb82e;color:#0e0c22;border-radius:14px;padding:10px;box-sizing:content-box}
#boot .boot-bar{width:144px;height:3px;background:#ffb82e40;border-radius:3px;overflow:hidden}
#boot .boot-bar:after{content:"";display:block;width:40%;height:100%;background:#ffb82e;border-radius:inherit}
#boot div{text-wrap:balance}#boot span{display:inline-block}
@media(prefers-reduced-motion:no-preference){#boot svg:first-child{animation:boot-hop .64s ease-in-out infinite}#boot .boot-bar:after{animation:boot-run .64s ease-in-out alternate infinite}@keyframes boot-hop{10%{transform:scaleY(.92)}55%{transform:translateY(-10px)}}@keyframes boot-run{to{transform:translateX(150%)}}}</style>
<div id="boot" role="status" aria-hidden="true"><svg viewBox="0 0 58 58" fill="#0e0c22" stroke-linecap="round"><rect x="6" y="10" width="44" height="42" rx="15" fill="#f5f4fd"/><circle cx="28" cy="18" r="3" fill="#ff5fa2"/><circle cx="20" cy="31" r="2.6"/><circle cx="36" cy="31" r="2.6"/><path d="M24 38q4 3 8 0" stroke="#0e0c22" stroke-width="2" fill="none"/><g fill="#ff9cc5"><ellipse cx="14" cy="37" rx="4" ry="2.4"/><ellipse cx="42" cy="37" rx="4" ry="2.4"/></g><path d="M50 30q6-4 4-10" stroke="#f5f4fd" stroke-width="4" fill="none"/></svg><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM13 5v2m0 4v2m0 4v2"/></svg><div><span lang="zh-CN">正在打开玩什么…</span> · <span lang="en">Opening What's On…</span></div><span class="boot-bar"></span></div>`;

/** The document around a page's body. */
export function documentOf(o: { lang: Lang; body: string; head: Head; world?: World; view?: View; open?: string; hour?: number; dull?: number; script?: boolean; first?: string }): string {
  const zh = o.lang === "zh";
  const { head } = o;
  const h = o.hour ?? 12;
  const title = head.title ?? (zh ? "玩什么 · 大温这两周去哪玩" : "What's On · Greater Vancouver");
  const description = head.description ?? (zh ? "大温哥华未来两周的活动，每天早上更新。" : "What's on around Greater Vancouver in the next two weeks, updated every morning.");
  const preview = head.url
    ? `<link rel="canonical" href="${esc(head.url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="changle.ca"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(head.url)}"><meta property="og:image" content="${esc(head.image ?? OG_DEFAULT)}"><meta name="twitter:card" content="summary_large_image">`
    : "";
  const alternates = (head.alternates ?? []).map(([lang, url]) => `<link rel="alternate" hreflang="${esc(lang)}" href="${esc(url)}">`).join("");
  const data = o.world ? ` data-today="${o.world.today}" data-now="${o.world.now}" data-off="${o.world.off ?? -420}" data-open="${o.open ?? ""}" data-day="${o.view?.weekend ? "weekend" : (o.view?.day ?? "")}"` : "";
  const top = skyAt(h, o.dull ?? 0)[0];
  return (
    `<!doctype html><html lang="${zh ? "zh-CN" : "en"}" data-lang="${o.lang}" data-sky="${isNight(h) ? "night" : "day"}"${data} style="--sky-top:${top}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">` +
    `${head.index ? "" : '<meta name="robots" content="noindex">'}<meta name="theme-color" content="${top}"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">${appHead(o.lang)}${preview}${alternates}` +
    `<script>${FIRST}</script>${o.first ? `<link rel="preload" as="image" href="${o.first}" fetchpriority="high">` : ""}<style>${CSS}</style>` +
    `${o.script === false ? "" : `<script type="module" src="/go/a/${names.app}"></script>`}</head><body>${o.world ? BOOT : ""}${o.body}<p class="toast" role="status" aria-live="polite"></p></body></html>`
  );
}

/** The calendar feed for the kind and the area shown (the day and the price aren't part of a feed). */
function feedLinks(v: View): string {
  const t = pick2(v.lang);
  const p = new URLSearchParams();
  if (v.cat) p.set("cat", v.cat);
  if (v.area) p.set("area", v.area);
  if (v.price === "free") p.set("tag", "free");
  const query = p.toString();
  const apple = `webcal://changle.ca/go/api/events.ics${query ? `?${query}` : ""}`;
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(apple)}`;
  return `<a href="${esc(apple)}">${I.CAL_ADD}<span>${t("订阅到苹果日历，天天自动更新", "Subscribe in Apple Calendar")}</span>${I.MORE}</a><a href="${esc(google)}" target="_blank" rel="noopener noreferrer">${I.CAL_ADD}<span>${t("订阅到 Google 日历", "Subscribe in Google Calendar")}</span>${I.MORE}</a>`;
}

/** The page's foot: what else can be done with the list, and where it all comes from. */
function footer(pub: Published, v: View, weather: boolean): string {
  const lang = v.lang;
  const zh = lang === "zh";
  const t = pick2(lang);
  const sources = [...new Set(pub.events.map((e) => sourceName(e.sourceName, lang)))];
  const g = vanParts(Date.parse(pub.generatedAt));
  const updated = `${shortDate(g.date, lang)} ${clock(`${g.date}T${two(g.hour)}:${two(g.minute)}`, lang)}`;
  const osm = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
  return (
    `<footer><div class="do"><a href="/go/weekly?lang=${lang}">${I.PICTURE}<span>${t("这周末的精选做成图，发群、发小红书", "This weekend's picks as pictures to post")}</span>${I.MORE}</a>` +
    `<a href="/go/submit?lang=${lang}">${I.TICKET}<span>${t("清单上没有的活动，告诉我们", "Know one that isn't here? Send it in")}</span>${I.MORE}</a>${feedLinks(v)}` +
    `<button type="button" class="install" hidden>${I.PHONE}<span>${t("装到手机桌面，像 App 一样打开", "Add it to your home screen")}</span>${I.MORE}</button></div>` +
    `<p>${zh ? `每天早上 6 点更新，上次 ${updated}。时间、地点和票价以主办方的页面为准。` : `Updated every morning at 6, last ${updated}. Check the organiser's page for the latest times, places and prices.`}</p>` +
    `<p>${sources.length ? (zh ? `活动来自 ${sources.map(esc).join("、")}。` : `Events from ${sources.map(esc).join(", ")}. `) : ""}${weather ? (zh ? `天气来自 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>。` : `Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>. `) : ""}` +
    `${zh ? `地图 © ${osm} 贡献者；地点由 OpenStreetMap 和 BC Address Geocoder 查到（含 Open Government Licence – British Columbia 授权的信息），可能有偏差，以主办方写的地址为准。` : `Map © ${osm} contributors; places found with OpenStreetMap and the BC Address Geocoder (contains information licensed under the Open Government Licence – British Columbia) may be off, so go by the organiser's address.`}</p>` +
    `<p><a href="https://changle.ca/">changle.ca</a></p></footer>`
  );
}

interface Options {
  params: URLSearchParams;
  lang: Lang;
  now?: number;
  weather?: Weather | null;
}

/** The page: the stage, the deck, the kinds, the list, and a sheet over it when the address asks for one. */
function app(pub: Published, w: World, v: View, open: string, o: Options, sheet: string, head: Head, at?: { day: string; h: number; s: string }): string {
  const lang = w.lang;
  const t = pick2(lang);
  const { shown, deck, at: i } = scene(w, v, at?.s);
  const first = deck[i];
  const nowHour = +w.now.slice(11, 13) + +w.now.slice(14, 16) / 60;
  const live = !at && !v.weekend && v.day === w.today;
  const hour = at ? at.h : live ? nowHour : (first?.h ?? REST);
  const h = onTable(hour);
  const sky = w.days[v.weekend ? (first?.day ?? w.today) : v.day];
  const dull = dullness(sky?.k);
  const still = cityAt(frameAt(h));
  const other = href(v, { lang: lang === "zh" ? "en" : "zh" }, open);
  const tickets = deckHtml(deck, w, i, v, shown, open);
  const late = open !== w.first && v.day === open && !v.weekend;
  // the runs stopped: say so, rather than show an old list as today's
  const stale = pub.runId < addDays(w.today, -1);
  const notes =
    (stale ? `<p class="note">${t(`这几天没有更新，下面是 ${shortDate(pub.runId, lang)} 抓到的，有些活动可能变了。`, `No update for a few days: this is what was found on ${shortDate(pub.runId, lang)}, and some events may have changed.`)}</p>` : "") +
    (late && w.now.slice(11, 13) >= "20" ? `<p class="note late">${t("今晚差不多了，先给你看明天的。", "Tonight's nearly done, so here's tomorrow.")}</p>` : "");
  const body =
    `<header class="top"><a class="hall" href="/tools" aria-label="${t("回大厅", "Back to changle.ca's home page")}">${I.HOME}<span>${t("大厅", "Home")}</span></a>${whenNav(v, w, open)}<a class="round lang" href="${esc(other)}" data-lang="${lang === "zh" ? "en" : "zh"}" lang="${lang === "zh" ? "en" : "zh-CN"}" aria-label="${lang === "zh" ? "EN, English" : "中文"}">${lang === "zh" ? "EN" : "中"}</a></header>` +
    `<main class="two"><h1 class="vh">${t("玩什么 · 大温这两周去哪玩", "What's On · Greater Vancouver")}</h1><div class="left"><div class="stage" role="img" style="--on-sky:var(--${lightWords(h) ? "moon" : "night"})" aria-label="${t("转盘上的温哥华：转一转，看一天里几点有什么", "Vancouver on a turntable: turn it to see what's on by the hour")}">` +
    `<div class="sky"><div class="sky-in" style="background:${skyCss(h, dull)}"><div class="stars"${isNight(h) ? ' style="opacity:1"' : ""}></div></div></div>` +
    `<div class="table"><img class="still" src="${still}" width="1320" height="924" alt="" fetchpriority="high" decoding="async"></div>${hourHtml(w, v, hour, live)}</div>` +
    `<section class="deck" aria-label="${t("先看这几个", "Start with these")}"${tickets ? "" : " hidden"}><ol data-at="${i}">${tickets}</ol>${i ? `<script>${TO_IT}</script>` : ""}</section></div>` +
    `<div class="right"><section class="want wrap${v.cat || v.price ? " on" : ""}">${notes ? `<div class="notes">${notes}</div>` : ""}<h2>${t("想玩什么？", "In the mood for…")}</h2><ul>${wantHtml(v, w, open)}</ul><div class="pills">${moreHtml(v, w, open)}</div></section>` +
    `<section class="list wrap" id="list">${listHtml(v, w, shown, open)}</section><div class="wrap">${footer(pub, v, !!o.weather)}</div></div></main>${dockHtml(v, w, open)}${sheet}` +
    // where the pill's "选日子" and "哪一带" go without script; with it they open as sheets
    `<noscript><section class="wrap" id="days">${dayLinks(v, w, open)}</section><section class="wrap" id="areas">${areaList(v, w, open)}</section></noscript>`;
  return documentOf({ lang, body, head, world: w, view: v, open, hour: h, dull, first: still });
}

const notYet = (lang: Lang) => {
  const t = pick2(lang);
  const body = `<main><div class="wrap" style="padding-top:22vh"><h1>${t("玩什么", "What's On")}</h1><p class="lead">${t("大温这两周去哪玩。每天早上 6 点更新，第一轮还没跑完，过一会儿再来看。", "What's on around Greater Vancouver in the next two weeks. It updates every morning at 6, and the first run isn't done yet: try again soon.")}</p></div></main>`;
  return documentOf({ lang, body, head: {}, script: false });
};

/** /go/: the page for the published events (null before the first run), a query and a language. */
export function renderPage(pub: Published | null, params: URLSearchParams, lang: Lang, now = Date.now(), weather: Weather | null = null): string {
  if (!pub) return notYet(lang);
  const w = worldOf(pub, lang, now, weather);
  const open = openDay(w);
  const v = readView(params, w, open);
  const zh = lang === "zh";
  const plain = !v.cat && !v.area && !v.price && !v.q && !v.map;
  const head: Head = {};
  if (plain && (v.weekend || v.day === open)) {
    // The hub's title counts the two weeks' events, as its words say ("这两周"); the weekend's, that view's.
    const base = `https://changle.ca/go/${v.weekend ? "?day=weekend" : ""}`;
    const address = (l: Lang) => `${base}${v.weekend ? "&" : "?"}lang=${l}`;
    const wk = weekendOf(w.today, w.to).days;
    const dates = wk.length ? (zh ? `${shortDate(wk[0], lang)}${wk.length > 1 ? `–${+wk[wk.length - 1].slice(8, 10)}日` : ""}` : `${shortDate(wk[0], lang)}${wk.length > 1 ? `–${shortDate(wk[wk.length - 1], lang)}` : ""}`) : "";
    const n = v.weekend ? w.evs.filter(inView(w, v)).filter((e) => dayOf(e.a) >= (wk[0] ?? "")).length : pub.events.length;
    Object.assign(head, {
      index: true,
      url: address(lang),
      alternates: [["zh", address("zh")], ["en", address("en")], ["x-default", base]],
      title: v.weekend
        ? zh ? `温哥华这周末去哪玩：${n} 个活动 · 玩什么` : `Things to do in Vancouver this weekend: ${n} events · What's On`
        : zh ? `大温这两周去哪玩：${n} 个活动 · 玩什么` : `Things to do in Greater Vancouver: ${n} events · What's On`,
      description: v.weekend
        ? zh ? `这个周末（${dates}）大温的演唱会、市集、展览、亲子活动，按时间排好，每天早上更新。` : `This weekend (${dates}) around Greater Vancouver: concerts, markets, shows and family days, in order, updated every morning.`
        : zh ? "温哥华、列治文、本拿比……演唱会、市集、展览、亲子，每天早上更新，中英双语，免费看。" : "Concerts, markets, shows, family days and more across Vancouver, Richmond, Burnaby and beyond, updated every morning, free.",
    } satisfies Head);
  }
  const sheet = v.q ? openSheet("s-find", findHtml(v.q, w), href(v, { q: null }, open), lang, true) : "";
  return app(pub, w, v, open, { params, lang, now, weather }, sheet, head);
}

/** What's behind an event's or a list's sheet: its day (today when it began before). */
function behind(w: World, e: Ev | undefined, open: string): { v: View; day: string } {
  const day = e ? (dayOf(e.a) < w.first ? w.first : dayOf(e.a)) : open;
  return { v: { lang: w.lang, day, weekend: false, cat: null, area: null, price: null, q: null, map: false }, day };
}

const hourOf = (e: Ev, day: string) => (e.k || dayOf(e.a) < day ? 13 : +e.a.slice(11, 13) + +e.a.slice(14, 16) / 60);

/**
 * One event's own address, /go/e/<slug> (src/share.ts): what a shared link opens. Its sheet over its
 * day, with the city at its hour; the tab's title, the words and the picture are the link's preview
 * in a chat app (Open Graph). An event no longer listed (over, or changed at its source) gets a 404
 * that says so, over what's on now.
 */
export function renderEventPage(pub: Published | null, slug: string, lang: Lang, now = Date.now(), weather: Weather | null = null): { status: number; html: string } {
  if (!pub) return { status: 404, html: notYet(lang) };
  const w = worldOf(pub, lang, now, weather);
  const open = openDay(w);
  const t = pick2(lang);
  const e = w.evs.find((x) => x.s === slug && dayOf(x.b ?? x.a) >= w.first);
  const { v, day } = behind(w, e, open);
  const o = { params: new URLSearchParams(), lang, now, weather };
  const close = href(v, {}, open);
  if (!e) return { status: 404, html: app(pub, w, v, open, o, openSheet("s-one", goneHtml(t("这个活动已经结束了，或者主办方改了它的信息。", "This event is over, or its organiser changed it."), close, lang), close, lang), { title: t("找不到这个活动 · 玩什么", "Event not found · What's On") }) };
  const { big } = whenOf(e, day, lang);
  const description = [`${brief(day, lang)} ${WEEKDAY[lang][weekday(day)]} ${big}`.trim(), placeOf(e, lang), e.x].filter(Boolean).join(" · ");
  const picture = e.h ?? e.g ?? null;
  const head: Head = { title: `${e.t} · ${t("玩什么", "What's On")}`, description, url: `https://changle.ca/go/e/${slug}`, image: picture ? webUrl(picture) : null };
  const page = app(pub, w, v, open, o, openSheet("s-one", eventHtml(e, day, w, 2), close, lang), head, { day, h: hourOf(e, day), s: e.s });
  return { status: 200, html: page };
}

/**
 * A saved list as a page, /go/s/<slug>,… (30 at most, src/share.ts): what "把票夹发给朋友" sends. The
 * tickets by day in a sheet over the first one's day, all of them kept with one tap or put in the
 * phone's calendar; the first picture and names are a chat app's link preview. All of them gone from
 * the list: a 404 that says so, over what's on now.
 */
export function renderPlan(pub: Published | null, slugs: string[], lang: Lang, now = Date.now(), weather: Weather | null = null): { status: number; html: string } {
  if (!pub) return { status: 404, html: notYet(lang) };
  const w = worldOf(pub, lang, now, weather);
  const open = openDay(w);
  const zh = lang === "zh";
  const t = pick2(lang);
  const want = new Set(slugs);
  const on = (e: Ev) => (dayOf(e.a) < w.first ? w.first : dayOf(e.a));
  const found = w.evs.filter((e) => want.has(e.s) && dayOf(e.b ?? e.a) >= w.first).sort((a, b) => cmp(on(a), on(b)) || (a.k ?? 0) - (b.k ?? 0) || cmp(a.a, b.a) || cmp(a.t, b.t));
  const o = { params: new URLSearchParams(), lang, now, weather };
  const { v, day } = behind(w, found[0], open);
  const close = href(v, {}, open);
  if (!found.length) return { status: 404, html: app(pub, w, v, open, o, openSheet("s-plan", goneHtml(t("这份票夹里的活动都已经结束了。", "Everything in this list is over."), close, lang), close, lang), { title: t("票夹过期了 · 玩什么", "List over · What's On") }) };
  const title = zh ? `朋友约你去这 ${found.length} 场` : `${found.length} ${found.length === 1 ? "thing" : "things"} to go to together`;
  const inner =
    `<h2 class="panel-h">${esc(title)}</h2><ol class="stubs">${found.map((e) => stubHtml(e, on(e), w, false)).join("")}</ol>` +
    `<div class="mine-acts"><button type="button" class="btn main" data-do="keep-all">${I.TICKET}<span>${t("都收进我的票夹", "Keep them all")}</span></button><a class="btn" href="/go/e/${slugs.join(",")}.ics?lang=${lang}">${I.CAL_ADD}<span>${t("加进日历", "Calendar")}</span></a><button type="button" class="btn" data-do="share-plan">${I.SHARE}<span>${t("再转给别人", "Pass it on")}</span></button></div>`;
  const names = found.map((e) => e.t);
  const listed = names.slice(0, 3).join(t("、", ", ")) + (names.length > 3 ? t(" 等", "…") : "");
  const picture = found.map((e) => e.h ?? e.g).find((g) => g && webUrl(g)) ?? null;
  const head: Head = {
    title: `${title} · ${t("玩什么", "What's On")}`,
    description: found.slice(0, 4).map((e) => `${brief(on(e), lang)} ${e.t}`).join(zh ? "；" : "; ") || listed,
    url: `https://changle.ca/go/s/${slugs.join(",")}`,
    image: picture,
  };
  return { status: 200, html: app(pub, w, v, open, o, openSheet("s-plan", inner, close, lang), head, { day, h: hourOf(found[0], day), s: found[0].s }) };
}

/**
 * With no network and no copy of the page asked for (src/pwa.ts: the service worker keeps this from
 * when it installs): says so; the saved tickets are still there, from the phone.
 */
export function renderOffline(lang: Lang): string {
  const t = pick2(lang);
  const body = `<main><div class="wrap" style="padding-top:16vh;text-align:center"><img src="${ART}/mascot/look.webp" width="132" height="132" alt="" style="margin:0 auto"><h1 style="font-size:var(--text-xl)">${t("没有网络", "You're offline")}</h1><p class="lead">${t("打开过的页面没网也能看，这一页还没存在手机上。连上网再打开就好。", "The pages you've opened can be read offline; this one isn't on your phone yet. Open it again once you're online.")}</p><a class="btn" style="margin-top:18px;background:var(--gel-amber);color:var(--night)" href="/go/?lang=${lang}">${t("再试一次", "Try again")}</a></div></main>`;
  return documentOf({ lang, body, head: { title: t("没有网络 · 玩什么", "Offline · What's On") }, script: false, hour: 21 });
}

export { dayName, hidden, type Card };
