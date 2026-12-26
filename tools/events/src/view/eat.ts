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

/** What opens from here and shuts from there is a night out: eaten before. A night ends by five. */
const DUSK = 16.5 * HOUR;
const NIGHT = 21 * HOUR;
const DAWN = 5 * HOUR;
/** A meal by its name, whatever kind the source called it: the New Year's Eve banquet, the dinner and dance. */
const MEAL = /\b(breakfast|brunch|lunch(eon)?|dinner|supper|banquet|buffet|feast|(high|afternoon) tea|(\d|two|three|four|five)[- ]course)\b|晚宴|宴会|自助餐|早午餐|下午茶|年夜饭|团圆饭|晚餐|午餐/i;

const minutes = (iso: string) => +iso.slice(11, 13) * HOUR + +iso.slice(14, 16);
const clock24 = (m: number) => `${String(Math.floor(m / HOUR)).padStart(2, "0")}:${String(m % HOUR).padStart(2, "0")}`;
const daysOn = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** The half hour after it's over, not before lunch. */
const afterwards = (end: number) => Math.max(LUNCH, Math.ceil((end + 5) / 30) * 30);

/**
 * The meals to offer by an event on `day`, the earlier first: dinner before what starts in the
 * evening, a bite after what's over by eleven. Two hours long when nobody says. What goes on for days,
 * or for five hours and more, is left when they like: a market, the lights or an exhibition for dinner
 * (or once it shuts, if that's sooner), a party from five till two not until after dinner. None for what is a
 * meal itself, is over or cancelled, or once its hour has gone by.
 */
export function mealsOf(e: Ev, day: string, now: string): Meal[] {
  // (nor by a talk on a screen: there's nowhere to eat near)
  if (e.c === "food" || e.st === "cancelled" || e.q?.includes("w") || isOver(e, now) || MEAL.test(e.o ?? e.t)) return [];
  const meals: Meal[] = [];
  const add = (way: Meal["way"], m: number) => void (m <= LAST && meals.push({ way, at: `${day}T${clock24(m)}` }));
  const before = dayOf(e.a) < day;
  const ends = e.b && e.b.length > 10 ? e.b : null;
  if (e.k) add("after", DINNER);
  else {
    const start = minutes(e.a);
    const end = ends ? minutes(ends) + daysOn(dayOf(e.a), dayOf(ends)) * 24 * HOUR : start + 2 * HOUR;
    if (before || (start < DINNER && end - start >= 5 * HOUR)) {
      const shut = ends ? minutes(ends) : start;
      const last = !!ends && dayOf(ends) === day;
      const late = !!ends && shut <= DAWN;
      // last night's party: over before anyone's hungry
      if (before && late && last) return [];
      if (start >= DUSK && (late || shut >= NIGHT)) add("before", DINNER);
      // (it shuts at that clock on each of its days; earlier than it opens, only on the last; the same: its shows' hour)
      else add("after", !late && (shut > start || (last && shut < start)) ? Math.min(DINNER, afterwards(shut)) : DINNER);
    } else {
      if (start >= DINNER) add("before", Math.min(LATE, Math.max(EARLY, Math.floor((start - 90) / 30) * 30)));
      add("after", afterwards(end));
    }
  }
  return meals.filter((m) => m.at >= now);
}

/** 随便's own words for who's eating: the family, a late bite, friends. */
export const eatLink = (e: Ev, m: Meal) =>
  `/eat/?${new URLSearchParams({ from: "go", date: dayOf(m.at), time: m.at.slice(11), occasion: e.c === "family" ? "family" : minutes(m.at) >= 21.5 * HOUR ? "latenight" : "friends" })}`;
