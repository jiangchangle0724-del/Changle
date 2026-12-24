// Time, as the booking pages say it: how long, when, and the clock on a page that goes on by itself.
import { useEffect, useRef, useState } from "preact/hooks";
import { clockOf } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { getLang, slotDayWords, t } from "../i18n";

/** "1.5 小时", "45 minutes" */
export const longText = (minutes: number): string => (minutes >= 60 && minutes % 30 === 0 ? t("longHours", { n: minutes / 60 }) : t("longMinutes", { n: minutes }));
/** To the minute: "1 小时 24 分钟" */
export const spanText = (minutes: number): string => (minutes < 60 ? t("longMinutes", { n: minutes }) : minutes % 60 ? `${t("longHours", { n: Math.floor(minutes / 60) })} ${t("longMinutes", { n: minutes % 60 })}` : t("longHours", { n: minutes / 60 }));
/** About so long, as people say it: past an hour, to the next half. */
export const aboutText = (minutes: number): string => longText(minutes < 60 ? minutes : Math.ceil(minutes / 30) * 30);
/** "今天 19:00", "明天 14:00", "周六 12月26日 14:00" */
export function whenShort(at: number, now: number): string {
  const { top, date } = slotDayWords(vancouverDay(at), vancouverDay(now));
  const near = at - now < 2 * 86_400_000;
  return near ? `${top} ${clockOf(at)}` : `${top} ${date} ${clockOf(at)}`;
}
/** …said inside a sentence: "opens tomorrow 10:00" */
export const whenIn = (at: number, now: number): string => (getLang() === "en" ? whenShort(at, now).replace(/^T(oday|omorrow)\b/, "t$1") : whenShort(at, now));

/** A day, said the same way: "明天", "周六 12月26日"; "tomorrow", "Sat Dec 26" */
export function dayIn(day: string, today: string): string {
  const { top, date } = slotDayWords(day, today);
  return top === t("slotToday") || top === t("slotTomorrow") ? (getLang() === "en" ? top.toLowerCase() : top) : `${top} ${date}`;
}

/** The server's clock as this page goes on: read once, then this phone's own hand moves it. */
export function useClock(now: number, every = 30_000): number {
  const ahead = useRef(now - Date.now());
  const [at, setAt] = useState(now);
  useEffect(() => {
    ahead.current = now - Date.now();
    setAt(now);
  }, [now]);
  useEffect(() => {
    const timer = setInterval(() => setAt(Date.now() + ahead.current), every);
    return () => clearInterval(timer);
  }, [every]);
  return at;
}
