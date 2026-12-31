// The home's heading: a hello by the time of day, and the day under it. That the records are open and saved is the sync
// chip's to say (C74), and the month is the first card's.
import { greetingOf, newYear } from "../../../src/app/greeting";
import { getLang, t } from "../first-words";
import { todayHere } from "./common";

/** `hour`: the browser's own. */
export const homeHeading = (hour = new Date().getHours()): string => t(newYear(todayHere(), getLang()) ? "greetNewYear" : greetingOf(hour, getLang()));

/** "12 月 21 日 周一" or "Mon, December 21". */
export function homeDay(day = todayHere()): string {
  const at = new Date(`${day}T00:00:00Z`);
  if (getLang() !== "zh") return new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "long", day: "numeric", timeZone: "UTC" }).format(at);
  return `${Number(day.slice(5, 7))} 月 ${Number(day.slice(8))} 日 ${new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" }).format(at)}`;
}
