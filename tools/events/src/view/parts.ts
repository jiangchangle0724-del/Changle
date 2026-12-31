// What the page is made of, as HTML: the same templates draw the page as it arrives (the Worker) and
// every change after that (the phone's script), so the two can't disagree. Everything a reader taps
// is a link or a button that works without script where it can: a day, a kind, an event's own page.
import { AREA_LABEL, CATEGORY_LABEL, degrees, esc, shortDate, STATUS_LABEL, two, WEEKDAY, weekday, type Lang, type Pair } from "../labels";
import { addDays } from "../time";
import { onlyTown } from "../towns";
import { AREAS, CATEGORIES, type Category } from "../types";

import { countOf, deckOf, hourOf, href, inView, isOver, kindCounts, km, lasting, onDay, opensOn, PARTS, passes, rowsOf, shownIn, weekendOf, type Card, type Price, type Shown, type View, type World } from "./days";
import { eatLink, mealsOf } from "./eat";
import { dayOf, srcOf, type Ev, type Sky } from "./ev";
import * as I from "./icons";
import { ART, REST } from "./sky";
import { WEATHER_LABEL, weatherIcon, type WeatherKind } from "./wx";

export const pick2 = (lang: Lang) => (zh: string, en: string) => (lang === "zh" ? zh : en);
const of = (p: Pair, lang: Lang) => (lang === "zh" ? p[0] : p[1]);

/** What each kind is called next to its toy: what you'd say you want to do. */
export const WANT: Record<Category | "all" | "free", Pair> = {
  all: ["全都要", "Everything"],
  free: ["免费的", "Free"],
  festivals: ["过节", "Festive"],
  concerts: ["演唱会", "Concerts"],
  shows: ["看演出", "Shows"],
  food: ["吃喝", "Food"],
  family: ["带娃", "Kids"],
  outdoors: ["户外", "Outdoors"],
  arts: ["看展", "Arts"],
  nightlife: ["夜生活", "Nightlife"],
  social: ["交朋友", "Meet people"],
  career: ["找工作", "Jobs"],
};
const WANT_ORDER = ["festivals", "concerts", "shows", "food", "family", "outdoors", "arts", "nightlife", "social", "career"] as const satisfies readonly Category[];

/** A kind's toy (art/toys.py). Decorative: its name is next to it. */
export const toy = (name: string, size: 96 | 288 = 96) => `<img class="toy" src="${ART}/toy/${name}${size === 288 ? "" : "-s"}.webp" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;

/** Words only a screen reader hears. */
export const hidden = (text: string) => `<span class="vh">${text}</span>`;

const titleLang = (title: string): Lang => (/[\u3400-\u9fff]/.test(title) ? "zh" : "en");
/** A title's own language, so a screen reader reads an English title in an English voice on the Chinese page. */
export const langAttr = (text: string, lang: Lang) => {
  const own = titleLang(text);
  return own === lang ? "" : ` lang="${own === "zh" ? "zh-CN" : "en"}"`;
};

/** The part of the day, as people say it. */
export const period = (h: number) => (h < 1 ? "半夜" : h < 5 ? "凌晨" : h < 9 ? "早上" : h < 12 ? "上午" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上");
/** "晚上 7:30" / "7:30 pm": the table's edge has a clock's hours, so the words do too. */
export function clock(iso: string, lang: Lang): string {
  const h = +iso.slice(11, 13);
  const m = iso.slice(14, 16);
  const t = h % 12 || 12;
  return lang === "zh" ? `${period(h)} ${t}:${m}` : `${t}${m === "00" ? "" : `:${m}`} ${h < 12 ? "am" : "pm"}`;
}
/** "12/24" / "24 Dec" */
export const brief = (d: string, lang: Lang) => (lang === "zh" ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : shortDate(d, lang));

/** "今天 12月21日 周一" / "Today, Mon 21 Dec" */
export function dayName(d: string, w: Pick<World, "lang" | "today">): string {
  const zh = w.lang === "zh";
  const near = d === w.today ? (zh ? "今天 " : "Today, ") : d === addDays(w.today, 1) ? (zh ? "明天 " : "Tomorrow, ") : "";
  return near + (zh ? `${shortDate(d, "zh")} ${WEEKDAY.zh[weekday(d)]}` : `${WEEKDAY.en[weekday(d)]} ${shortDate(d, "en")}`);
}

export const dollars = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
export const priceOf = (e: Ev, lang: Lang) => (e.f ? (lang === "zh" ? "免费" : "Free") : e.p !== undefined ? (lang === "zh" ? `${dollars(e.p)} 起` : `From ${dollars(e.p)}`) : "");

/** When it is, on a day it's shown for: the line people read first, and the small one after it. */
export function whenOf(e: Ev, day: string, lang: Lang): { big: string; small: string } {
  const zh = lang === "zh";
  const start = dayOf(e.a);
  const end = dayOf(e.b ?? e.a);
  // a night that ends by 05:00 the next day ends at a time, not on a day (with only the date of its end given, neither)
  const overnight = start === day && e.b !== undefined && end === addDays(day, 1) && (e.b.length > 10 ? e.b.slice(11, 16) <= "05:00" : e.a.slice(11, 13) >= "17");
  const until = end > day && !overnight ? (zh ? `到 ${brief(end, lang)}` : `until ${brief(end, lang)}`) : "";
  if (start < day) return { big: zh ? "天天都在" : "On now", small: until };
  if (e.k === 2) return { big: zh ? "时间待定" : "Time TBA", small: until };
  if (e.k === 1) return { big: zh ? "全天" : "All day", small: until };
  if (until) return { big: clock(e.a, lang), small: until };
  return { big: clock(e.a, lang), small: e.b && e.b.length > 10 && (end === start || overnight) ? (zh ? `到 ${clock(e.b, lang)}` : `to ${clock(e.b, lang)}`) : "" };
}

/** How soon, today: "40 分钟后", "正在进行"; "" when it's a way off. */
export function soonOf(e: Ev, w: Pick<World, "lang" | "today" | "now">): string {
  if (e.k || dayOf(e.a) !== w.today) return "";
  const zh = w.lang === "zh";
  const min = Math.round((Date.parse(`${e.a}:00Z`) - Date.parse(`${w.now}:00Z`)) / 60_000);
  if (min <= 0) return isOver(e, w.now) ? "" : zh ? "正在进行" : "On now";
  if (min < 60) return zh ? `${min} 分钟后` : `in ${min} min`;
  if (min < 300) return zh ? `${Math.round(min / 30) / 2} 小时后` : `in ${Math.round(min / 30) / 2} h`;
  return "";
}

/** How far, once the reader has said where they are. */
export function farOf(e: Ev, w: Pick<World, "lang" | "me">): string {
  if (!w.me || e.y === undefined || e.z === undefined) return "";
  const d = km(w.me, e.y, e.z);
  const zh = w.lang === "zh";
  return d < 1 ? `${Math.round(d * 10) * 100}${zh ? " 米" : " m"}` : `${d < 10 ? d.toFixed(1) : Math.round(d)}${zh ? " 公里" : " km"}`;
}

const plain = (s: string) => s.toLowerCase().replace(/[\s.,]/g, "");
/** On a screen, nowhere to go (a career talk by Zoom). */
const isOnline = (e: Ev) => !!e.q?.includes("w");
/** "Orpheum · 温哥华市": the place, then the area; the area alone when the place only names it ("Vancouver"). */
export const placeOf = (e: Ev, lang: Lang) => {
  if (isOnline(e)) return lang === "zh" ? "线上" : "Online";
  const place = e.v ?? e.d;
  const area = e.r ? AREA_LABEL[e.r] : null;
  return [place && !(area && plain(place) === plain(area[1])) ? place : null, area ? of(area, lang) : null].filter(Boolean).join(" · ");
};
export const mapsLink = (e: Ev) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.v, e.d, e.r ? AREA_LABEL[e.r][1] : null].filter(Boolean).join(", ") || `${e.y},${e.z}`)}`;

const eventLink = (e: Ev, lang: Lang) => `/go/e/${e.s}?lang=${lang}`;
/** A picture, or its kind's toy where it has none of its own. `eager`: the first one seen. */
const thumb = (e: Ev, cls: string, eager = false) =>
  e.g
    ? `<span class="${cls}"><img ${srcOf(e)} alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer"></span>`
    : `<span class="${cls} no-pic k-${e.c ?? "all"}">${toy(e.c ?? "all", cls === "ev-pic" ? 96 : 288)}</span>`;

/** The heart: saves it to 想去. Hidden until the script is there to do it. */
export const heart = (lang: Lang, on = false) => `<button type="button" class="save" aria-pressed="${on}" aria-label="${on ? pick2(lang)("从想去拿掉", "Remove from saved") : pick2(lang)("加到想去", "Save")}">${I.HEART}</button>`;

const flag = (e: Ev, lang: Lang) => (e.st ? `<span class="flag">${of(STATUS_LABEL[e.st], lang)}</span>` : "");
const money = (e: Ev, lang: Lang) => {
  const p = priceOf(e, lang);
  return p ? `<span class="${e.f ? "free" : "price"}">${esc(p)}</span>` : "";
};

/** One of the deck's tickets: its poster, and the stub with when, what and where. */
export function ticket(c: Card, first: boolean, w: World): string {
  const { e, day } = c;
  const lang = w.lang;
  const { big, small } = whenOf(e, day, lang);
  const soon = soonOf(e, w);
  // under way: until when, not since when
  const on = soon && dayOf(e.a) === day && e.a <= w.now;
  const when = on ? `<i>${esc(soon)}</i>${small ? `<small>${esc(small)}</small>` : ""}` : `<b>${esc(big)}</b>${soon ? `<i>${esc(soon)}</i>` : small ? `<small>${esc(small)}</small>` : ""}`;
  return (
    `<li class="tk k-${e.c ?? "all"}" data-s="${e.s}" data-h="${c.h.toFixed(2)}" data-day="${day}"><a class="tk-a" href="${eventLink(e, lang)}">${thumb(e, "tk-pic", first)}` +
    `<span class="tk-body"><span class="tk-when">${when}</span>` +
    `<span class="tk-name"${langAttr(e.t, lang)}>${esc(e.t)}</span><span class="tk-where">${flag(e, lang)}${money(e, lang)}${esc(placeOf(e, lang))}</span></span></a>${e.g ? toy(e.c ?? "all") : ""}${heart(lang)}</li>`
  );
}

/**
 * The deck's tickets; `at`: the one it opens on, whose picture is wanted first. With nothing to show, a
 * blank one in their place: it says so, and what to do about it. (Nothing at all when only the list has something.)
 */
export function deckHtml(cards: Card[], w: World, at: number, v: View, s: Shown, open: string): string {
  if (cards.length) return cards.map((c, i) => ticket(c, i === at, w)).join("");
  if (countOf(s)) return "";
  const t = pick2(w.lang);
  const today = v.day === w.today && !v.weekend;
  const next = addDays(v.day, 1);
  const [words, link, label] =
    s.over.length && today && next <= w.to
      ? [t("今天的都结束了。", "Today's are over."), href(v, { day: next }, open), t("看明天的", "See tomorrow's")]
      : v.cat || v.area || v.price
        ? [t("这样挑，一个都没有。", "Nothing matches that."), href(v, { cat: null, area: null, price: null }, open), t("放宽一点，看全部", "Show everything")]
        : [t("这天还没有活动。", "Nothing on that day yet."), "#days", t("看别的日子", "Another day")];
  return (
    `<li class="tk tk-none" data-h="${(today ? hourOf(w.now) : REST).toFixed(2)}" data-day="${s.days[0]?.day ?? v.day}"><div class="blank"><img src="${ART}/mascot/look.webp" width="132" height="132" alt="">` +
    `<p>${words}</p><a class="btn" href="${esc(link)}"${link === "#days" ? ' data-open="days"' : ""}>${label}</a></div></li>`
  );
}

/** One line of the list: an event, or one name's several sessions ("8 场，最早…"): its sheet has them all. */
export function row(events: Ev[], day: string, w: World): string {
  const lang = w.lang;
  const zh = lang === "zh";
  const e = events.find((x) => x.g) ?? events[0];
  const first = events[0];
  const { big, small } = whenOf(first, day, lang);
  const many = events.length > 1;
  const soon = soonOf(first, w);
  const on = soon && first.a <= w.now;
  const far = farOf(first, w);
  const places = new Set(events.map((x) => x.v ?? x.d ?? ""));
  const where = many && places.size > 1 ? (zh ? `${places.size} 个地方` : `${places.size} places`) : placeOf(first, lang);
  return (
    `<li class="ev${many ? " many" : ""}" data-s="${first.s}" data-day="${day}"><a class="ev-a" href="${eventLink(first, lang)}">${thumb(e, "ev-pic")}` +
    `<span class="ev-body"><span class="ev-when">${on ? `<i>${esc(soon)}</i>` : `<b>${esc(big)}</b>`}${soon && !on ? `<i>${esc(soon)}</i>` : small && !many ? `<small>${esc(small)}</small>` : ""}${many ? `<small>${zh ? `共 ${events.length} 场` : `${events.length} sessions`}</small>` : ""}</span>` +
    `<span class="ev-name"${langAttr(e.t, lang)}>${esc(e.t)}</span>` +
    `<span class="ev-where">${flag(first, lang)}${events.every((x) => x.f) ? `<span class="free">${zh ? "免费" : "Free"}</span>` : first.p !== undefined && !many ? `<span class="price">${esc(priceOf(first, lang))}</span>` : ""}${esc([far, where].filter(Boolean).join(" · "))}</span></span></a>${heart(lang)}</li>`
  );
}

const skyWords = (s: Sky, lang: Lang) => `${of(WEATHER_LABEL[s.k as WeatherKind] ?? WEATHER_LABEL.cloudy, lang)} ${degrees(s.lo, s.hi, lang)}`;
/** A day's weather: its icon and its words. */
export const skyHtml = (s: Sky | undefined, lang: Lang) => (s ? `<span class="wx">${weatherIcon(s.k as WeatherKind)}${esc(skyWords(s, lang))}</span>` : "");

/** 今天 · 明天 · 周末 · 选日子: when, the first thing asked. */
export function whenNav(v: View, w: World, open: string): string {
  const t = pick2(w.lang);
  const days: [string, Partial<View>, boolean][] = [];
  const at = (d: string) => v.day === d && !v.weekend && !v.q;
  if (w.today >= w.first && w.today <= w.to) days.push([t("今天", "Today"), { day: w.today, weekend: false, q: null }, at(w.today)]);
  const tomorrow = addDays(w.today, 1);
  if (tomorrow >= w.first && tomorrow <= w.to) days.push([t("明天", "Tomorrow"), { day: tomorrow, weekend: false, q: null }, at(tomorrow)]);
  if (weekendOf(w.today, w.to).days.length) days.push([t("周末", "Weekend"), { weekend: true, q: null }, v.weekend && !v.q]);
  const other = !days.some(([, , on]) => on) && !v.q;
  return (
    `<nav class="when" aria-label="${t("哪天", "When")}"><span class="when-pill" aria-hidden="true"></span>` +
    days.map(([name, change, on]) => `<a href="${esc(href(v, change, open))}"${on ? ' aria-current="page"' : ""}>${name}</a>`).join("") +
    `<a class="when-cal" href="#days"${other ? ' aria-current="page"' : ""} aria-haspopup="dialog">${other ? esc(w.lang === "zh" ? `${brief(v.day, "zh")} ${WEEKDAY.zh[weekday(v.day)]}` : `${WEEKDAY.en[weekday(v.day)]} ${+v.day.slice(8, 10)}`) : `${I.CAL}${hidden(t("选日子", "Pick a day"))}`}</a></nav>`
  );
}

/** Days people know by name: written on the calendar. */
const NAMED: Record<string, Pair> = {
  "12-24": ["平安夜", "Christmas Eve"],
  "12-25": ["圣诞节", "Christmas"],
  "12-26": ["节礼日", "Boxing Day"],
  "12-31": ["跨年夜", "New Year's Eve"],
  "01-01": ["元旦", "New Year's Day"],
  "02-14": ["情人节", "Valentine's"],
  "03-17": ["圣帕特里克节", "St Patrick's"],
  "07-01": ["国庆日", "Canada Day"],
  "10-31": ["万圣节", "Halloween"],
  "11-11": ["阵亡将士日", "Remembrance"],
};

/** The two weeks to pick a day from: each with its weather and how much is on. */
export function dayGrid(v: View, w: World, open: string): string {
  const lang = w.lang;
  const zh = lang === "zh";
  const counts: { d: string; n: number }[] = [];
  const pool = w.evs.filter((e) => passes(e, v));
  for (let d = w.first; d <= w.to; d = addDays(d, 1)) counts.push({ d, n: pool.filter(inView(w, { day: d, weekend: false })).length });
  const most = Math.max(1, ...counts.map((c) => c.n));
  // the first row starts on its own weekday (Monday first)
  const lead = (weekday(counts[0]?.d ?? w.first) + 6) % 7;
  const heads = (zh ? ["一", "二", "三", "四", "五", "六", "日"] : ["M", "T", "W", "T", "F", "S", "S"]).map((x) => `<li class="dg-h" aria-hidden="true">${x}</li>`).join("");
  const cells = counts
    .map(({ d, n }) => {
      const s = w.days[d];
      const name = NAMED[d.slice(5)];
      const top = name ? of(name, lang) : d === w.today ? (zh ? "今天" : "Today") : +d.slice(8, 10) === 1 || d === w.first ? (zh ? `${+d.slice(5, 7)}月` : shortDate(d, "en").slice(-3)) : "";
      return (
        `<li><a class="dg${weekday(d) % 6 === 0 ? " we" : ""}${name ? " named" : ""}" href="${esc(href(v, { day: d, weekend: false, q: null }, open))}" data-day="${d}"${d === v.day && !v.weekend && !v.q ? ' aria-current="date"' : ""} style="--n:${(n / most).toFixed(2)}">` +
        `<small>${esc(top)}</small><b>${+d.slice(8, 10)}</b>${s ? `<span class="dg-wx">${weatherIcon(s.k as WeatherKind)}${s.hi}°</span>` : ""}<i aria-hidden="true"></i>${hidden(`${esc(dayName(d, w))}${zh ? `，${n} 个活动` : `, ${n} events`}${s ? `${zh ? "，" : ", "}${esc(skyWords(s, lang))}` : ""}`)}</a></li>`
      );
    })
    .join("");
  return `<ol class="days">${heads}${Array.from({ length: lead }, () => '<li aria-hidden="true"></li>').join("")}${cells}</ol>`;
}

/** The same days as plain links, for a page without script. */
export function dayLinks(v: View, w: World, open: string): string {
  let out = "";
  for (let d = w.first; d <= w.to; d = addDays(d, 1)) out += `<li><a class="area" href="${esc(href(v, { day: d, weekend: false, q: null }, open))}"><span>${esc(dayName(d, w))}</span></a></li>`;
  return `<ul class="areas">${out}</ul>`;
}

/** 想玩什么: the kinds as toys, with how many each has; tapping the chosen one again lets it go. */
export function wantHtml(v: View, w: World, open: string): string {
  const lang = w.lang;
  const n = kindCounts(w, v);
  const one = (key: Category | "all" | "free", change: Partial<View>, on: boolean, count: number) =>
    `<li><a class="want-a k-${key}" href="${esc(href(v, change, open))}" data-k="${key}"${on ? ' aria-current="true"' : ""}>${toy(key, 96)}<span>${of(WANT[key], lang)}</span><small>${count}${hidden(lang === "zh" ? " 个活动" : " events")}</small></a></li>`;
  const none = !v.cat && !v.price;
  return (
    one("all", { cat: null, price: null, area: null }, none && !v.area, n.every) +
    one("free", { price: v.price === "free" ? null : "free" }, v.price === "free", v.price === "free" ? n.all : n.free) +
    WANT_ORDER.filter((c) => n[c] > 0 || v.cat === c)
      .map((c) => one(c, { cat: v.cat === c ? null : c }, v.cat === c, n[c]))
      .join("")
  );
}

/** Where, and up to how much: the quieter choices, as pills. */
export function moreHtml(v: View, w: World, open: string): string {
  const lang = w.lang;
  const t = pick2(lang);
  return (
    `<a class="pill" href="#areas" data-open="areas" aria-haspopup="dialog"${v.area ? ' aria-current="true"' : ""}>${I.PIN}<span>${v.area ? esc(of(AREA_LABEL[v.area], lang)) : t("哪一带", "Where")}</span></a>` +
    `<a class="pill" href="${esc(href(v, { price: v.price === "20" ? null : "20" }, open))}"${v.price === "20" ? ' aria-current="true"' : ""}>${I.TAG}<span>${t("$20 以内", "Under $20")}</span></a>` +
    `<button type="button" class="pill" data-do="near" aria-pressed="${!!w.me}">${I.LOCATE}<span>${t("离我近的", "Near me")}</span></button>`
  );
}

/** The areas to choose from, with how many each has. */
export function areaList(v: View, w: World, open: string): string {
  const lang = w.lang;
  const all = w.evs.filter((e) => passes(e, { ...v, area: null })).filter(inView(w, v));
  const one = (label: string, change: Partial<View>, on: boolean, n: number) => `<li><a class="area" href="${esc(href(v, change, open))}"${on ? ' aria-current="true"' : ""}><span>${esc(label)}</span><small>${n}</small></a></li>`;
  return `<ul class="areas">${one(pick2(lang)("大温都行", "Anywhere"), { area: null }, !v.area, all.length)}${AREAS.map((a) => one(of(AREA_LABEL[a], lang), { area: a }, v.area === a, all.filter((e) => e.r === a).length)).join("")}</ul>`;
}

/** Rows shown of a part of the day before "再看…": the rest are one tap away. */
const ROWS = 8;

function rowsHtml(rows: Ev[][], day: string, w: World, id: string): string {
  const zh = w.lang === "zh";
  const head = rows.slice(0, ROWS + 2 >= rows.length ? rows.length : ROWS);
  const rest = rows.slice(head.length);
  return (
    `<ol class="events">${head.map((r) => row(r, day, w)).join("")}</ol>` +
    (rest.length ? `<details class="rest" id="${id}"><summary>${zh ? `再看 ${rest.length} 个` : `${rest.length} more`}${I.DOWN}</summary><ol class="events">${rest.map((r) => row(r, day, w)).join("")}</ol></details>` : "")
  );
}

/** What's been on for weeks: pictures side by side, the season's big draws first. */
export function lastingHtml(picks: Ev[], day: string, w: World): string {
  if (picks.length < 2) return "";
  const lang = w.lang;
  const t = pick2(lang);
  return `<section class="lasting"><h2>${t("这几周随时能去", "On for weeks")}</h2><ul class="shelf">${picks
    .map((e) => `<li data-s="${e.s}" data-day="${day}"><a class="shelf-a" href="${eventLink(e, lang)}">${thumb(e, "shelf-pic")}<b${langAttr(e.t, lang)}>${esc(e.t)}</b><small>${esc([whenOf(e, day, lang).small, e.v].filter(Boolean).join(" · "))}</small></a>${heart(lang)}</li>`)
    .join("")}</ul></section>`;
}

/** The list under the deck: what's been on for weeks, the day's events by part of the day, the libraries' many small ones and the rest folded. */
export function listHtml(v: View, w: World, s: Shown, open: string): string {
  const lang = w.lang;
  const zh = lang === "zh";
  const t = pick2(lang);
  const n = countOf(s);
  const filtered = v.cat !== null || v.area !== null || v.price !== null;
  const clear = filtered ? `<a class="clear" href="${esc(href(v, { cat: null, area: null, price: null }, open))}">${t("看全部", "Show all")}</a>` : "";
  const chosen = [v.cat ? of(CATEGORY_LABEL[v.cat], lang) : "", v.area ? of(AREA_LABEL[v.area], lang) : "", v.price ? (v.price === "free" ? t("免费", "free") : t("$20 以内", "under $20")) : ""].filter(Boolean).join(" · ");
  const day = s.days[0]?.day ?? v.day;
  const span = v.weekend ? t("这个周末", "This weekend") : dayName(v.day, w);
  const head = `<div class="list-h"><h2>${esc(span)}</h2><p>${v.weekend ? "" : skyHtml(w.days[v.day], lang)}<span>${chosen ? `${esc(chosen)} · ` : ""}${zh ? `${n} 个活动` : `${n} ${n === 1 ? "event" : "events"}`}</span>${clear}</p></div>`;
  // (the blank ticket above says the rest: deckHtml)
  if (!n && !s.over.length) return head;
  let body = "";
  for (const d of s.days) {
    const mine = w.me ? [...d.list].sort((a, b) => dist(a, w) - dist(b, w)) : d.list;
    const out = mine.filter((e) => !e.lib);
    // the libraries' programs: many and small. Folded, unless they're what was asked for
    const lib = filtered || out.length < 4 ? [] : mine.filter((e) => e.lib);
    const rows = rowsOf(lib.length ? out : mine);
    if (v.weekend && d.list.length) body += `<h3 class="day-h">${esc(dayName(d.day, w))}${skyHtml(w.days[d.day], lang)}</h3>`;
    if (w.me) body += rows.length ? `<section class="part"><h3>${t("从近到远", "Nearest first")}</h3>${rowsHtml(rows, d.day, w, `near-${d.day}`)}</section>` : "";
    else {
      // today, first what's under way: go now, and until when
      const now = d.day === w.today ? rows.filter((r) => !r[0].k && r[0].a <= w.now) : [];
      if (now.length) body += `<section class="part"><h3>${t("现在就能去", "On right now")}<small>${now.reduce((k, r) => k + r.length, 0)}</small></h3>${rowsHtml(now, d.day, w, `now-${d.day}`)}</section>`;
      for (const p of PARTS) {
        const its = rows.filter((r) => p.has(r[0]) && !now.includes(r));
        if (its.length) body += `<section class="part"><h3>${zh ? p.zh : p.en}<small>${its.reduce((k, r) => k + r.length, 0)}</small></h3>${rowsHtml(its, d.day, w, `p-${d.day}-${p.en.slice(0, 3)}`)}</section>`;
      }
    }
    if (lib.length)
      body += `<details class="fold"><summary>${toy("family")}<span><b>${zh ? `图书馆的 ${lib.length} 个小活动` : `${lib.length} at the libraries`}</b><small>${t("多半免费，故事会、手工、桌游", "Mostly free: storytimes, crafts, games")}</small></span>${I.DOWN}</summary><ol class="events">${rowsOf(lib).map((r) => row(r, d.day, w)).join("")}</ol></details>`;
  }
  const picks = lasting(s.running);
  const shelf = lastingHtml(picks, day, w);
  const on = shelf ? s.running.filter((e) => !picks.includes(e)) : s.running;
  if (on.length)
    body += `<details class="fold"${body ? "" : " open"}><summary>${toy("arts")}<span><b>${zh ? `还有 ${on.length} 个这几天都在办` : `${on.length} more on every day`}</b><small>${t("展览、电影、系列活动", "Exhibitions, films, series")}</small></span>${I.DOWN}</summary><ol class="events">${on.map((e) => row([e], day, w)).join("")}</ol></details>`;
  if (s.over.length)
    body += `<details class="fold"${body ? "" : " open"}><summary>${toy("all")}<span><b>${zh ? `今天早些时候的 ${s.over.length} 个` : `${s.over.length} earlier today`}</b><small>${t("已经结束，或者开始很久了", "Over, or started hours ago")}</small></span>${I.DOWN}</summary><ol class="events">${s.over.map((e) => row([e], v.day, w)).join("")}</ol></details>`;
  return head + shelf + body;
}

const dist = (e: Ev, w: World) => (w.me && e.y !== undefined && e.z !== undefined ? km(w.me, e.y, e.z) : 9999);

/** What's done once it's over, as you'd say it: a show watched, a class finished, the rest played. */
const DONE: Partial<Record<Category, string>> = { shows: "看完", concerts: "看完", arts: "看完", career: "结束", social: "结束" };

/** Where to eat before it or after it: a table in 随便 for that day and hour. */
function mealHtml(e: Ev, day: string, w: World): string {
  const meals = mealsOf(e, day, w.now);
  if (!meals.length) return "";
  const t = pick2(w.lang);
  const name = { before: t("先吃再去", "Eat first"), after: t(`${DONE[e.c ?? "festivals"] ?? "玩完"}去吃`, "Afterwards") };
  return (
    `<section class="meal">${toy("food")}<div><h3>${t("去哪吃", "Where to eat")}</h3><p>${t("和朋友一人一票，挑一家", "Vote on a place with friends")}</p></div>` +
    `<div class="meal-acts">${meals.map((m) => `<a class="btn" href="${esc(eatLink(e, m))}"><span>${name[m.way]}</span><small>${esc(clock(m.at, w.lang))}</small></a>`).join("")}</div></section>`
  );
}

/** Everything about one event: its sheet in the app, and its own page (/go/e/<slug>). `h`: the heading's level. */
export function eventHtml(e: Ev, day: string, w: World, h: 1 | 2): string {
  const lang = w.lang;
  const zh = lang === "zh";
  const t = pick2(lang);
  const { big, small } = whenOf(e, day, lang);
  const soon = soonOf(e, w);
  const far = farOf(e, w);
  const price = priceOf(e, lang);
  const key = (e.o ?? e.t).toLowerCase();
  const same = w.evs.filter((x) => x !== e && (x.o ?? x.t).toLowerCase() === key && dayOf(x.a) >= w.first && !isOver(x, w.now)).sort((a, b) => (a.a < b.a ? -1 : a.a > b.a ? 1 : 0));
  // a Latin name in Chinese words gets a space either side ("去 Showpass 看详情", "去温哥华公共图书馆看详情")
  const spaced = `${/^[A-Za-z0-9]/.test(e.n) ? " " : ""}${e.n}${/[A-Za-z0-9.]$/.test(e.n) ? " " : ""}`;
  const venueIsStreet = !!(e.v && e.d && plain(e.v) === plain(e.d));
  // (a town for a place: its page says where; no way there to show)
  const town = !!e.v && !e.d && onlyTown(e.v);
  const placed = (e.v || e.d) && !town;
  const facts =
    `<li class="fact">${I.CLOCK}<div><b>${esc(big)}${small ? ` <span>${esc(small)}</span>` : ""}</b><small>${esc(dayName(day, w))}${soon ? ` · <i>${esc(soon)}</i>` : ""}</small></div></li>` +
    (placed
      ? `<li class="fact"><a href="${esc(mapsLink(e))}" target="_blank" rel="noopener noreferrer">${I.PIN}<div><b>${esc(e.v ?? e.d!)}</b><small>${esc([far ? (zh ? `离你 ${far}` : `${far} away`) : "", venueIsStreet || !e.v ? "" : (e.d ?? ""), e.r ? of(AREA_LABEL[e.r], lang) : ""].filter(Boolean).join(" · ") || t("在地图上看", "See it on a map"))}</small></div><em>${t("怎么去", "Directions")}</em></a></li>`
      : town || e.r
        ? `<li class="fact">${I.PIN}<div><b>${esc(placeOf(e, lang))}</b><small>${t("具体地点见主办方的页面", "The exact place is on the organiser's page")}</small></div></li>`
        : isOnline(e)
          ? `<li class="fact">${I.PIN}<div><b>${esc(placeOf(e, lang))}</b><small>${t("怎么参加见主办方的页面", "How to join is on the organiser's page")}</small></div></li>`
          : `<li class="fact">${I.PIN}<div><b>${t("地点见主办方的页面", "Place on the organiser's page")}</b></div></li>`) +
    `<li class="fact">${I.TAG}<div><b class="${e.f ? "free-ink" : ""}">${esc(price || t("票价见主办方的页面", "Price on the organiser's page"))}</b><small>${esc([of(CATEGORY_LABEL[e.c ?? "social"], lang), e.l === "zh" ? t("中文活动", "In Chinese") : e.l === "both" ? t("中英双语", "Chinese and English") : ""].filter(Boolean).join(" · "))}</small></div></li>`;
  const also = (e.also ?? []).map(([name, url]) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>` : esc(name)));
  return (
    `<article class="one k-${e.c ?? "all"}" data-s="${e.s}" data-day="${day}"><div class="hero">${e.g ? `<img class="hero-b" src="${esc(e.g)}" alt="" aria-hidden="true" referrerpolicy="no-referrer"><img class="hero-i" ${srcOf(e)} alt="" referrerpolicy="no-referrer">` : toy(e.c ?? "all", 288)}</div>` +
    `<div class="one-in"><p class="one-flags">${flag(e, lang)}${e.w ? `<span class="picked">${t("本周推荐", "Our pick")}</span>` : ""}</p><h${h} class="one-name"${langAttr(e.t, lang)}>${esc(e.t)}</h${h}>${e.o ? `<p class="one-orig"${langAttr(e.o, lang)}>${esc(e.o)}</p>` : ""}${e.x ? `<p class="one-sum">${esc(e.x)}</p>` : ""}` +
    `<ul class="facts">${facts}</ul>` +
    `<div class="acts"><button type="button" class="act save-big" aria-pressed="false">${I.HEART}<span>${t("想去", "Save")}</span></button><button type="button" class="act" data-do="share">${I.SHARE}<span>${t("叫上朋友", "Invite")}</span></button><a class="act" href="/go/e/${e.s}.ics?lang=${lang}">${I.CAL_ADD}<span>${t("加进日历", "Calendar")}</span></a></div>` +
    (e.u ? `<a class="btn wide" href="${esc(e.u)}" target="_blank" rel="noopener noreferrer"><span>${esc(e.f || e.p === undefined ? (zh ? `去${spaced}看详情` : `See it on ${e.n}`) : zh ? `去${spaced}买票` : `Tickets on ${e.n}`)}</span>${I.OUT}</a>` : "") +
    mealHtml(e, day, w) +
    (same.length
      ? `<section class="others"><h3>${zh ? `还有 ${same.length} 场` : `${same.length} more ${same.length === 1 ? "session" : "sessions"}`}</h3><ul>${same
          .slice(0, 12)
          .map((x) => `<li><a href="${eventLink(x, lang)}" data-s="${x.s}"><b>${esc(`${brief(dayOf(x.a), lang)} ${WEEKDAY[lang][weekday(dayOf(x.a))]} ${x.k ? "" : clock(x.a, lang)}`.trim())}</b><small>${esc(placeOf(x, lang))}</small>${I.MORE}</a></li>`)
          .join("")}</ul></section>`
      : "") +
    `<p class="fine">${zh ? `来自${esc(spaced.trimEnd())}` : `From ${esc(e.n)}`}${also.length ? `${t("，也在 ", ", also on ")}${also.join(t("、", ", "))}` : ""}${t("。时间、地点和票价以主办方的页面为准。", ". Check the organiser's page for the latest times, places and prices.")}</p></div></article>`
  );
}

/** The dock: the list, the map, the die in the middle, the search, the saved tickets. */
export function dockHtml(v: View, w: World, open: string): string {
  const t = pick2(w.lang);
  const one = (key: string, ic: string, name: string, to: string, on = false, extra = "") => `<a class="dk" data-go="${key}" href="${esc(to)}"${on ? ' aria-current="page"' : ""}>${ic}<span>${name}</span>${extra}</a>`;
  return (
    `<nav class="dock" aria-label="${t("主菜单", "Main")}">` +
    // (the house is changle.ca's own way back, at the top left)
    one("home", I.LIST, t("清单", "List"), href(v, { map: false, q: null }, open), !v.map && !v.q) +
    one("map", I.MAP, t("地图", "Map"), href(v, { map: true }, open), v.map) +
    `<button type="button" class="dk-roll" data-go="roll"><img src="${ART}/mascot/dice.webp" width="64" height="64" alt=""><span>${t("帮我挑", "Pick one")}</span></button>` +
    one("search", I.SEARCH, t("搜索", "Search"), href(v, { q: null }, open) + "#find", v.q !== null) +
    `<button type="button" class="dk" data-go="mine">${I.TICKET}<span>${t("票夹", "Saved")}</span><i class="n" hidden>0</i></button></nav>`
  );
}

/** The search's results: by day (the first of those asked for that it's on), each day by time. */
export function resultsHtml(found: Ev[], w: World, asked: string[] | null = null): string {
  const zh = w.lang === "zh";
  const on = (e: Ev) => asked?.find((d) => onDay(e, d)) ?? (dayOf(e.a) < w.first ? w.first : dayOf(e.a));
  const sorted = [...found].sort((a, b) => (on(a) < on(b) ? -1 : on(a) > on(b) ? 1 : (a.k ?? 0) - (b.k ?? 0) || (a.a < b.a ? -1 : a.a > b.a ? 1 : 0)));
  const shown = sorted.slice(0, 120);
  const days = [...new Set(shown.map(on))];
  return (
    days
      .map((d) => {
        const its = shown.filter((e) => on(e) === d);
        return `<section class="part"><h3>${esc(dayName(d, w))}<small>${its.length}</small></h3><ol class="events">${rowsOf(its).map((r) => row(r, d, w)).join("")}</ol></section>`;
      })
      .join("") + (sorted.length > shown.length ? `<p class="fine">${zh ? "只列了前 120 个，多写一个词能缩小范围。" : "Showing the first 120: another word narrows it."}</p>` : "")
  );
}

/** What a page needs of a view, worked out once. `must`: a shared link's own event, which it opens on. */
export function scene(w: World, v: View, must?: string): { shown: Shown; deck: Card[]; at: number } {
  const shown = shownIn(w, v);
  const deck = deckOf(w, v, shown, must);
  const own = must ? deck.findIndex((c) => c.e.s === must) : -1;
  return { shown, deck, at: own >= 0 ? own : opensOn(deck, w, v) };
}

export { CATEGORIES, onDay, passes, two };
