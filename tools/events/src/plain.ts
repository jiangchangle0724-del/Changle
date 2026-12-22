// The pages beside the app: the weekend's pictures to post (src/weekly.ts), sending an event in and the
// owner's (src/forms.ts). The same look (src/view/style.ts), a bar with the way back, no stage. And what
// they and the pictures ask of a published event as it is (the app has its own form of it: src/view/).
import { degrees, esc, weekday, WEEKDAY, type Lang } from "./labels";
import { documentOf, type Head } from "./hub";
import { dayOf } from "./query";
import type { PublicEvent } from "./types";
import { BACK } from "./view/icons";
import { kindOf, WEATHER_LABEL, type DayWeather } from "./weather";

export { isFree, LIBRARY, sharedPictures } from "./evs";
export { cmp, PASS, weekendOf } from "./view/days";
export { dollars } from "./view/parts";

/** Friday's part of the weekend: what starts at 17:00 or later, or lasts the day. */
export const fridayEvening = (e: PublicEvent) => e.allDay || e.timeTBD || e.start.slice(11, 13) >= "17";
/** Within a day: by time, then all day, then time to be announced. */
export const order = (e: PublicEvent) => (e.timeTBD ? 2 : e.allDay ? 1 : 0);
/** An event's name to group by: case, punctuation and spacing aside ("Baby Stay & Play" is one name). */
export const nameKey = (e: PublicEvent) => e.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A day's weather in words: "有雨 4–8°" (with how likely the rain is, when it may rain). */
export function weatherWords(w: DayWeather, lang: Lang): string {
  const zh = lang === "zh";
  const kind = kindOf(w.code);
  const wet = w.rain !== null && w.rain >= 30 && kind !== "rain" && kind !== "drizzle" && kind !== "snow" && kind !== "storm" ? (zh ? `，降雨 ${w.rain}%` : `, ${w.rain}% rain`) : "";
  return `${WEATHER_LABEL[kind][zh ? 0 : 1]} ${degrees(w.lo, w.hi, lang)}${wet}`;
}

/** What these pages have that the app doesn't. */
const PLAIN_CSS = `
.plain{padding:calc(var(--safe-t) + 72px) var(--gutter) calc(var(--safe-b) + 48px)}
.plain h1{font-size:var(--text-2xl);font-weight:800;line-height:1.25;letter-spacing:-.015em}
.plain .top .round{box-shadow:none;background:var(--raised)}.plain-bar::before{opacity:1!important}
.plain-bar{justify-content:space-between}
.plain .btn{width:100%;margin:0;background:var(--gel-amber);color:var(--night);font-size:var(--text-md);min-height:54px}
.plain .btn2{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:var(--tap-crowded);padding:0 22px;border-radius:var(--r-pill);background:var(--raised);font-weight:700}
.plain .acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}`;

/** A page beside the app. `script`: its own, at the end. */
export function plainPage(o: { lang: Lang; title: string; back: [href: string, label: string]; other?: string; body: string; css?: string; script?: string; hour: number }): string {
  const { lang } = o;
  const zh = lang === "zh";
  const bar = `<header class="top plain-bar"><a class="round" href="${esc(o.back[0])}" aria-label="${esc(o.back[1])}">${BACK}</a>${o.other ? `<a class="round lang" href="${esc(o.other)}" lang="${zh ? "en" : "zh-CN"}" aria-label="${zh ? "EN, English" : "中文"}">${zh ? "EN" : "中"}</a>` : ""}</header>`;
  const head: Head = { title: o.title };
  return documentOf({ lang, head, hour: o.hour, script: false, body: `${bar}<main class="wrap plain"><style>${PLAIN_CSS}${o.css ?? ""}</style>${o.body}</main>${o.script ? `<script>${o.script}</script>` : ""}` });
}

export { dayOf, weekday, WEEKDAY };
