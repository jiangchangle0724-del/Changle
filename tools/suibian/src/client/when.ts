// A planned meal's time in words, in Vancouver time and the reader's language: "明天 18:30",
// "Fri 6:30 p.m.", or "现在".
import { datedUntil, holidayOn, vancouverDay, vancouverWall } from "../engine";
import { getLang, t, tx } from "./i18n";

const locale = () => (getLang() === "zh" ? "zh-CN" : "en-CA");
const sameDay = (a: { y: number; m: number; d: number }, b: { y: number; m: number; d: number }) => a.y === b.y && a.m === b.m && a.d === b.d;

/** Each kind made once a language: making one takes a phone longer than using it a thousand times, and a list asks for dozens. */
const made = new Map<string, Intl.DateTimeFormat>();
/** Vancouver's clock is read as UTC (engine/clock.ts): the phone's own time-zone table may be out of date. */
function format(kind: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${getLang()}.${kind}`;
  let f = made.get(key);
  if (!f) made.set(key, (f = new Intl.DateTimeFormat(locale(), { timeZone: "UTC", ...options })));
  return f;
}
const clock = () => format("clock", { hour: "numeric", minute: "2-digit", hourCycle: getLang() === "zh" ? "h23" : "h12" });

/** "18:30", "6:30 p.m."; in Chinese the small hours say so, or 1:00 reads as the afternoon: "凌晨1:00". `plain`: where something else says it. */
export const timeLabel = (ms: number, plain = false): string => (getLang() === "zh" && !plain && vancouverWall(ms).getUTCHours() < 5 ? "凌晨" : "") + clock().format(vancouverWall(ms));

/** The same without a.m. and p.m., for where they can't be mixed up (last orders today): "21:45", "9:45". */
export function clockLabel(ms: number): string {
  return clock().formatToParts(vancouverWall(ms)).filter((p) => p.type !== "dayPeriod").map((p) => p.value).join("").trim();
}

/** "今天", "明天", "圣诞节", and within the week only its day: "周六". Further on, or `full`, the date too: "12月26日周六". */
export function dayLabel(ms: number, now = Date.now(), full = false): string {
  const d = vancouverDay(ms);
  if (!full) {
    if (sameDay(d, vancouverDay(now))) return t("today");
    if (sameDay(d, vancouverDay(now, 1))) return t("tomorrow");
    const day = holidayOn(d);
    if (day?.said) return tx(day);
  }
  if (!full && [2, 3, 4, 5, 6].some((k) => sameDay(d, vancouverDay(now, k)))) return weekday(ms);
  return format("date", { weekday: "short", month: "short", day: "numeric" }).format(vancouverWall(ms));
}

/** Only its day of the week: "周五". */
export const weekday = (ms: number): string => format("weekday", { weekday: "short" }).format(vancouverWall(ms));

/** The meal's time, or "now". `full`: with its date, for words that someone reads another day. */
export const whenLabel = (at: number | null | undefined, now = Date.now(), full = false) => (at ? `${dayLabel(at, now, full)} ${timeLabel(at)}` : t("whenNow"));

/** The same inside an English sentence: "tomorrow 11:00 a.m." */
export function whenInside(ms: number, now = Date.now()): string {
  const s = whenLabel(ms, now);
  return s.startsWith(t("today")) || s.startsWith(t("tomorrow")) ? s[0].toLowerCase() + s.slice(1) : s;
}

/** When a place opens next: "11:00", "明天 11:00". */
export const opensLabel = (ms: number, now = Date.now()) => (sameDay(vancouverDay(ms), vancouverDay(now)) ? timeLabel(ms) : whenInside(ms, now));

const DAY = 24 * 3600_000;
const relative = new Map<string, Intl.RelativeTimeFormat>();
/** How long ago, in round words: "3天前", "2个月前", "8年前". */
export function agoLabel(ms: number, now = Date.now()): string {
  const days = Math.floor((now - ms) / DAY);
  if (days < 1) return t("today");
  let f = relative.get(getLang());
  if (!f) relative.set(getLang(), (f = new Intl.RelativeTimeFormat(locale())));
  if (days < 7) return f.format(-days, "day");
  if (days < 30) return f.format(-Math.floor(days / 7), "week");
  if (days < 350) return f.format(-Math.round(days / 30.44), "month");
  return f.format(-Math.max(1, Math.floor(days / 365)), "year");
}

/** What to know about opening hours on the meal's day: a holiday changes them, and a day past the coming week only has the usual ones. */
export function hoursNote(at: number | null | undefined, now = Date.now()): string | null {
  const day = holidayOn(vancouverDay(at ?? now));
  if (day?.shut) return t("holidayHours", { day: tx(day) });
  return at && at >= datedUntil(now) ? t("usualHours") : null;
}
