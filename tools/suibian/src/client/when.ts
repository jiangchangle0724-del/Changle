// A planned meal's time in words, in Vancouver time and the reader's language: "明天 18:30",
// "Fri 6:30 p.m.", or "现在".
import { vancouverDay } from "../engine";
import { getLang, t } from "./i18n";

const TZ = "America/Vancouver";
const locale = () => (getLang() === "zh" ? "zh-CN" : "en-CA");
const sameDay = (a: { y: number; m: number; d: number }, b: { y: number; m: number; d: number }) => a.y === b.y && a.m === b.m && a.d === b.d;

/** "18:30", "6:30 p.m.". */
export function timeLabel(ms: number): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: TZ, hour: "numeric", minute: "2-digit", hourCycle: getLang() === "zh" ? "h23" : "h12" }).format(ms);
}

/** The same without a.m. and p.m., for where they can't be mixed up (last orders today): "21:45", "9:45". */
export function clockLabel(ms: number): string {
  const parts = new Intl.DateTimeFormat(locale(), { timeZone: TZ, hour: "numeric", minute: "2-digit", hourCycle: getLang() === "zh" ? "h23" : "h12" }).formatToParts(ms);
  return parts.filter((p) => p.type !== "dayPeriod").map((p) => p.value).join("").trim();
}

/** "今天", "明天", and within the week only its day: "周六". Further on, or `full`, the date too: "12月26日周六". */
export function dayLabel(ms: number, now = Date.now(), full = false): string {
  const d = vancouverDay(ms);
  if (!full) {
    if (sameDay(d, vancouverDay(now))) return t("today");
    if (sameDay(d, vancouverDay(now, 1))) return t("tomorrow");
  }
  const week = !full && [2, 3, 4, 5, 6].some((k) => sameDay(d, vancouverDay(now, k)));
  return new Intl.DateTimeFormat(locale(), { timeZone: TZ, weekday: "short", ...(week ? {} : { month: "short", day: "numeric" }) }).format(ms);
}

/** The meal's time, or "now". `full`: with its date, for words that someone reads another day. */
export const whenLabel = (at: number | null | undefined, now = Date.now(), full = false) => (at ? `${dayLabel(at, now, full)} ${timeLabel(at)}` : t("whenNow"));

/** The same inside an English sentence: "tomorrow 11:00 a.m." */
export function whenInside(ms: number, now = Date.now()): string {
  const s = whenLabel(ms, now);
  return s.startsWith(t("today")) || s.startsWith(t("tomorrow")) ? s[0].toLowerCase() + s.slice(1) : s;
}

/** When a place opens next: "11:00", "明天 11:00". */
export const opensLabel = (ms: number, now = Date.now()) => (sameDay(vancouverDay(ms), vancouverDay(now)) ? timeLabel(ms) : whenInside(ms, now));
