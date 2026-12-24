// 去哪吃: from an event to 随便, changle.ca's own way for friends to pick a restaurant
// (tools/suibian), with the day, the hour and who's coming already set (Steve, 24 December 2026).
// 随便 reads `date`, `time` and `occasion` from its address, as 约时间 sends them
// (tools/when/src/engine/after.ts); both can be changed there.
import { isOver } from "./days";
import { dayOf, type Ev } from "./ev";

/** A meal by an event: before it or after it, and when: "2026-12-26T17:30". */
export interface Meal {
  way: "before" | "after";
  at: string;
}

const HOUR = 60;
const DINNER = 18.5 * HOUR;
/** Nobody eats lunch before this, whenever storytime ends. */
const LUNCH = 11.5 * HOUR;
/** The last meal worth looking for after an event, and the first and last dinners before one. */
const LAST = 23 * HOUR;
const EARLY = 17 * HOUR;
const LATE = 19.5 * HOUR;

const minutes = (iso: string) => +iso.slice(11, 13) * HOUR + +iso.slice(14, 16);
const clock24 = (m: number) => `${String(Math.floor(m / HOUR)).padStart(2, "0")}:${String(m % HOUR).padStart(2, "0")}`;
const daysOn = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * The meals to offer by an event on `day`, the earlier first: dinner before what starts in the
 * evening, a bite after what's over by eleven. Two hours long when nobody says; what goes on for
 * five or more (a market, the lights) or all day is left when they like, for dinner. None for what is a
 * meal itself, is over or cancelled, or once its hour has gone by.
 */
export function mealsOf(e: Ev, day: string, now: string): Meal[] {
  if (e.c === "food" || e.st === "cancelled" || isOver(e, now)) return [];
  const meals: Meal[] = [];
  const add = (way: Meal["way"], m: number) => void meals.push({ way, at: `${day}T${clock24(m)}` });
  if (e.k || dayOf(e.a) < day) add("after", DINNER);
  else {
    const start = minutes(e.a);
    const end = e.b && e.b.length > 10 ? minutes(e.b) + daysOn(dayOf(e.a), dayOf(e.b)) * 24 * HOUR : start + 2 * HOUR;
    if (start >= DINNER) add("before", Math.min(LATE, Math.max(EARLY, Math.floor((start - 90) / 30) * 30)));
    const over = start <= EARLY && end - start >= 5 * HOUR && end >= DINNER ? DINNER : Math.max(LUNCH, Math.ceil((end + 5) / 30) * 30);
    if (over <= LAST) add("after", over);
  }
  return meals.filter((m) => m.at >= now);
}

/** 随便's own words for who's eating: the family, a late bite, friends. */
export const eatLink = (e: Ev, m: Meal) =>
  `/eat/?${new URLSearchParams({ from: "go", date: dayOf(m.at), time: m.at.slice(11), occasion: e.c === "family" ? "family" : minutes(m.at) >= 21.5 * HOUR ? "latenight" : "friends" })}`;
