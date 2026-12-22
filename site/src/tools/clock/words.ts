/** What a window says: the time there, which day it is, how far ahead of you, and whether they're up. */
import type { Lang } from "../../i18n";
import { offsetAt } from "../tz";
import { doingAt, type Doing } from "./sky";

export type Wall = { year: number; month: number; day: number; hour: number; minute: number; weekday: number; /** days since 1970, to compare two places' dates */ date: number };

/** The clock on the wall in a zone. */
export function wallAt(tz: string, ms: number): Wall {
  const d = new Date(ms + offsetAt(tz, ms) * 60_000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay(), date: Math.floor(d.getTime() / 86_400_000) };
}

const ZH_WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const EN_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const EN_MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const two = (n: number) => String(n).padStart(2, "0");

/** 08:15, or 8:15 and am */
export function clockText(w: Pick<Wall, "hour" | "minute">, lang: Lang): { time: string; half: string } {
  if (lang === "zh") return { time: `${two(w.hour)}:${two(w.minute)}`, half: "" };
  return { time: `${w.hour % 12 === 0 ? 12 : w.hour % 12}:${two(w.minute)}`, half: w.hour < 12 ? "am" : "pm" };
}
export const clockLine = (w: Pick<Wall, "hour" | "minute">, lang: Lang) => {
  const { time, half } = clockText(w, lang);
  return half ? `${time} ${half}` : time;
};

/** 今天 周二, or 12月26日 周六 once it's further off; `today` is the reader's own date, today */
export function dayText(w: Wall, today: number, lang: Lang) {
  const near = { zh: ["昨天", "今天", "明天", "后天"], en: ["Yesterday", "Today", "Tomorrow"] }[lang][w.date - today + 1];
  const week = (lang === "zh" ? ZH_WEEK : EN_WEEK)[w.weekday];
  if (lang === "zh") return `${near ?? `${w.month}月${w.day}日`} ${week}`;
  return near ? `${near}, ${week}` : `${week}, ${EN_MONTH[w.month - 1]} ${w.day}`;
}
/** the date in full, for words that travel: 12月23日 周三 */
export const dateText = (w: Wall, lang: Lang) => (lang === "zh" ? `${w.month}月${w.day}日 ${ZH_WEEK[w.weekday]}` : `${EN_WEEK[w.weekday]}, ${EN_MONTH[w.month - 1]} ${w.day}`);

/** 15 小时, 5 个半小时, 3 小时 15 分; 15h, 5½h, 3h 15m */
export function spanText(mins: number, lang: Lang) {
  const a = Math.abs(mins);
  const h = Math.floor(a / 60);
  const m = a % 60;
  if (lang === "zh") return h && m === 30 ? `${h} 个半小时` : [h ? `${h} 小时` : "", m ? `${m} 分` : ""].filter(Boolean).join(" ") || "0 分";
  return h && m === 30 ? `${h}½h` : [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ") || "0m";
}
/** 快 15 小时; 15h ahead */
export function aheadText(mins: number, lang: Lang) {
  if (!mins) return lang === "zh" ? "跟你一样" : "same as you";
  return lang === "zh" ? `${mins > 0 ? "快" : "慢"} ${spanText(mins, lang)}` : `${spanText(mins, lang)} ${mins > 0 ? "ahead" : "behind"}`;
}
/** how far the time on show is from now: 3 小时后, 2 天前; In 3h, 2 days ago */
export function fromNowText(ms: number, now: number, lang: Lang) {
  const exact = Math.round((ms - now) / 60_000);
  // (the time on show is on a quarter and now seldom is: past an hour, "4 小时后" rather than "3 小时 56 分后")
  const mins = Math.abs(exact) < 60 ? exact : Math.round(exact / 15) * 15;
  const days = Math.round(Math.abs(mins) / 1440);
  const span = Math.abs(mins) >= 2880 ? (lang === "zh" ? `${days} 天` : `${days} days`) : spanText(Math.abs(mins), lang);
  if (lang === "zh") return mins >= 0 ? `${span}后` : `${span}前`;
  return mins >= 0 ? `In ${span}` : `${span} ago`;
}

/** a stretch of your own time: 你这里 今天 周二 16:00 – 21:00; Today 4 – 9 pm, your time */
export function stretchText(a: Wall, b: Wall, today: number, lang: Lang) {
  if (lang === "zh") return `你这里 ${dayText(a, today, lang)} ${clockLine(a, lang)} – ${clockLine(b, lang)}`;
  const [from, to] = [clockText(a, lang), clockText(b, lang)];
  const bare = (t: string) => t.replace(":00", "");
  const day = a.date - today <= 1 ? dayText(a, today, lang).split(",")[0] : `${dayText(a, today, lang)},`;
  return `${day} ${bare(from.time)}${from.half === to.half ? "" : ` ${from.half}`} – ${bare(to.time)} ${to.half}, your time`;
}

const DOING: Record<Doing, { zh: string; en: string } | null> = {
  asleep: { zh: "睡了", en: "asleep" },
  up: { zh: "刚起床", en: "just up" },
  late: { zh: "快睡了", en: "nearly asleep" },
  day: null,
};
/** 睡了, 刚起床, 快睡了: only when it bears on calling them, so the middle of the day says nothing */
export const doingText = (hour: number, lang: Lang) => DOING[doingAt(hour)]?.[lang] ?? "";
