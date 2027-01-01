// Time, as the booking pages say it: how long, when, and the clock on a page that goes on by itself.
import { useEffect, useRef, useState } from "preact/hooks";
import { vancouverDay } from "../../engine/time";
import { onReturn } from "../back";
import { clockText, getLang, slotDayWords, t } from "../i18n";
import { nowish } from "../now";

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
  return near ? `${top} ${clockText(at)}` : `${top} ${date} ${clockText(at)}`;
}
/** …said inside a sentence: "opens tomorrow 10:00" */
export const whenIn = (at: number, now: number): string => (getLang() === "en" ? whenShort(at, now).replace(/^T(oday|omorrow)\b/, "t$1") : whenShort(at, now));

/** A day, said the same way: "明天", "周六 12月26日"; "tomorrow", "Sat Dec 26" */
export function dayIn(day: string, today: string): string {
  const { top, date } = slotDayWords(day, today);
  return top === t("slotToday") || top === t("slotTomorrow") ? (getLang() === "en" ? top.toLowerCase() : top) : `${top} ${date}`;
}

/**
 * The server's clock as this page goes on: read once, then this phone's own hand moves it. A page looked at again
 * has the time right at once (a tablet that slept through the night: it's another day), and one that was just read
 * goes by its own time from the first drawing, never by what the clock said before it.
 */
export function useClock(now: number, every = 30_000): number {
  const hand = useRef({ now, at: now, ahead: now - Date.now() });
  if (hand.current.now !== now) hand.current = { now, at: now, ahead: now - Date.now() };
  const [, turn] = useState(0);
  useEffect(() => {
    const tick = () => {
      hand.current.at = Date.now() + hand.current.ahead;
      turn((n) => n + 1);
    };
    const timer = setInterval(tick, every);
    const stop = onReturn(tick);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [every]);
  return hand.current.at;
}
/** What day it is in Vancouver, on a page that may be left open into the next one. */
export function useToday(): string {
  const [day, setDay] = useState(() => vancouverDay(nowish()));
  useEffect(() => {
    const look = () => setDay(vancouverDay(nowish()));
    const timer = setInterval(look, 60_000);
    const stop = onReturn(look);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, []);
  return day;
}
