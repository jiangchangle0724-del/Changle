// What's in the sheets, and the words over the city: drawn by the Worker when a page comes with one
// open, and by the phone's script for every other.
import { esc, shortDate, two, weekday, WEEKDAY, type Lang } from "../labels";
import { SUGGESTIONS } from "../search";
import { weekendOf, type View, type World } from "./days";
import type { Ev } from "./ev";
import { findIn, understand, type Ask } from "./find";
import * as I from "./icons";
import { brief, heart, period, pick2, placeOf, resultsHtml, skyHtml, whenOf } from "./parts";
import { ART } from "./sky";

/** The words over the city at an hour: the clock, over the day and its weather. (src/client/app.ts writes the same as it turns.) */
export function hourHtml(w: World, v: View, h: number, live: boolean): string {
  const lang = w.lang;
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h % 1) * 60 + 0.001);
  const day = v.weekend ? (weekendOf(w.today, w.to).days[0] ?? v.day) : v.day;
  return `<div class="hour" aria-live="off">${hourWords({ lang, day, hh, mm, now: live, sky: skyHtml(w.days[day], lang), n: 0 })}</div>`;
}
export function hourWords(o: { lang: Lang; day: string; hh: number; mm: number; now: boolean; sky: string; n: number }): string {
  const { lang, day, hh } = o;
  const zh = lang === "zh";
  const time = `${hh % 12 || 12}:${two(o.mm)}`;
  const date = zh ? `${+day.slice(5, 7)}/${+day.slice(8, 10)} ${WEEKDAY.zh[weekday(day)]}` : `${WEEKDAY.en[weekday(day)]} ${shortDate(day, "en")}`;
  const more = o.n ? (zh ? `${o.n} 场开场` : `${o.n} starting`) : o.sky;
  return `<p class="where"><span>${esc(o.now ? (zh ? "现在" : "Now") : date)}</span>${more ? `<span>·</span><span>${more}</span>` : ""}</p><p class="t">${zh ? `<span>${period(hh)}</span><b>${time}</b>` : `<b>${time}</b><span>${hh < 12 ? "am" : "pm"}</span>`}</p>`;
}

/** A sheet that comes open with the page: closed by a link, so it can be without script. */
export const openSheet = (id: string, inner: string, close: string, lang: Lang, full = false) =>
  `<dialog open class="sheet" id="${id}"><a class="scrim" style="opacity:1" href="${esc(close)}" data-close tabindex="-1" aria-hidden="true"></a><div class="panel${full ? " full" : ""}" style="transform:none"><span class="grab"></span><a class="x" href="${esc(close)}" data-close aria-label="${pick2(lang)("关上", "Close")}">${I.X}</a><div class="panel-in">${inner}</div></div></dialog>`;

/** The search's sheet: the box, what it understood, the results, or what to try. */
export function findHtml(q: string, w: World): string {
  const t = pick2(w.lang);
  const ask = q ? understand(q, w) : null;
  const found = ask ? findIn(w, ask) : [];
  // what the season has, while it has it
  const lights = w.today.slice(5) >= "11-15" ? [t("圣诞灯展", "christmas lights")] : [];
  const tries = [
    ...(w.lang === "zh" ? ["今晚免费的", "周末带娃", ...lights, "列治文 吃喝", "约会 看演出", "室内 下雨天"] : ["free tonight", "kids this weekend", ...lights, "food in richmond", "date night", "indoors"]),
    ...SUGGESTIONS[w.lang].slice(5),
  ];
  const label = t("搜活动", "Search events");
  return (
    `<form class="find" role="search" action="/go/" method="get"><input type="hidden" name="lang" value="${w.lang}"><label><span class="vh">${label}</span>${I.SEARCH}<input id="q" type="search" name="q" value="${esc(q)}" placeholder="${esc(t("说一句：周六晚上带娃，免费的", "Try: kids, Saturday evening, free"))}" maxlength="60" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label></form>` +
    `<div class="said" aria-live="polite">${ask ? saidHtml(ask.said, found.length, w.lang) : ""}</div><div class="found">${ask && found.length ? resultsHtml(found, w, ask.days) : ""}</div>` +
    `<div class="tries"${ask && found.length ? " hidden" : ""}><h3>${triesHead(ask, w)}</h3><div>${tries.map((s) => `<a href="${esc(`/go/?${new URLSearchParams({ lang: w.lang, q: s })}`)}">${esc(s)}</a>`).join("")}</div></div>`
  );
}
/** Over the words to try: how to ask, or that nothing was found (and that the list ends before the day asked for). */
export const triesHead = (ask: Ask | null, w: World): string => {
  const t = pick2(w.lang);
  if (!ask) return t("可以这样说", "You can say it like this");
  return ask.late ? t(`现在只有到 ${brief(w.to, "zh")} 的活动，再往后的还没出来`, `The list goes up to ${brief(w.to, "en")} for now`) : t("没有找到。换个说法，或者试试这些", "Nothing found. Try another way, or one of these");
};
export const saidHtml = (said: { label: string; src: string }[], n: number, lang: Lang) =>
  said.length ? `<span>${lang === "zh" ? `${n} 个：` : `${n}:`}</span>${said.map((s) => `<button type="button" data-src="${esc(s.src)}" aria-label="${esc(pick2(lang)(`去掉「${s.label}」`, `Remove “${s.label}”`))}">${esc(s.label)}${I.X}</button>`).join("")}` : "";

/** Nothing to show: the event is over, the list has passed. */
export const goneHtml = (words: string, close: string, lang: Lang) =>
  `<div class="none" style="padding:44px 28px 12px"><img src="${ART}/mascot/look.webp" width="132" height="132" alt=""><p>${words}</p><a class="btn" href="${esc(close)}" data-close>${pick2(lang)("看看现在有什么", "See what's on")}</a></div>`;

/** A saved ticket: its day torn off to the left. */
export function stubHtml(e: Ev, day: string, w: World, remove: boolean): string {
  const lang = w.lang;
  const { big } = whenOf(e, day, lang);
  const mon = lang === "zh" ? `${+day.slice(5, 7)}月` : shortDate(day, "en").slice(-3);
  return `<li class="stub" data-s="${e.s}" data-day="${day}"><a href="/go/e/${e.s}?lang=${lang}"><span class="stub-d"><small>${mon}</small><b>${+day.slice(8, 10)}</b><small>${WEEKDAY[lang][weekday(day)]}</small></span><span class="stub-b"><b>${esc(e.t)}</b><small>${esc([big, placeOf(e, lang)].filter(Boolean).join(" · "))}</small></span></a>${remove ? `<button type="button" class="rm" aria-label="${esc(pick2(lang)(`拿掉 ${e.t}`, `Remove ${e.t}`))}">${I.X}</button>` : heart(lang)}</li>`;
}

