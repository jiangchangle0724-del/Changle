// The days a new gathering starts from: this weekend, unless the host says otherwise. Until
// 2026-12-21 all fourteen days were lit, and asking about one weekend took twelve taps.
import { addDays, weekday } from "./time";
import type { Day } from "./types";

/** A quick choice of days. On a Sunday this weekend is nearly over: the first is the next one. `days`: a call's (callDays in call.ts). */
export type DayPick = { kind: "days" | "weekend" | "nextWeekend" | "weekendAfter" | "twoWeeks"; days: Day[] };

/** The quick choices, the default first. */
export function dayPicks(today: Day): DayPick[] {
  const sunday = weekday(today) === 0;
  // the Saturday of this week; from a Sunday, six days on
  const saturday = addDays(today, sunday ? 6 : 6 - weekday(today));
  const weekend = (from: Day): Day[] => [from, addDays(from, 1)];
  return [
    { kind: sunday ? "nextWeekend" : "weekend", days: weekend(saturday) },
    { kind: sunday ? "weekendAfter" : "nextWeekend", days: weekend(addDays(saturday, 7)) },
    { kind: "twoWeeks", days: Array.from({ length: 14 }, (_, i) => addDays(today, i)) },
  ];
}

/** The quick choice these days are, if they are one. */
export const pickOf = (picks: readonly DayPick[], days: ReadonlySet<Day>): DayPick | undefined => picks.find((pick) => pick.days.length === days.size && pick.days.every((day) => days.has(day)));

/** The weeks of the home page's calendar, Monday first: this one, and enough after it to reach `ahead` more days. */
export function calendarWeeks(today: Day, ahead: number): Day[][] {
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  const weeks: Day[][] = [];
  for (let from = monday; from <= addDays(today, ahead); from = addDays(from, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(from, i)));
  return weeks;
}
