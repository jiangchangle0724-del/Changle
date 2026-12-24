// Every week at the same time (每周都这个时间): a call between places (call.ts) whose host said so. What
// is kept is the time that was set, the first of them. The one the ticket, the calendars and the words
// for the group are about is worked out from it by whoever needs it: the one that is next, or on now.
//
// The same time is the same by the clock of the call's first place, the city it was made in. Nine in
// the evening in Toronto stays that in Toronto when its clocks change, and is an hour off for
// everybody else, on their own ticket too. (Vancouver's and China's clocks don't change any more:
// between those two nothing ever moves.)
import { CITY_BY_ID } from "./cities";
import { midnight, readerZone, slotThere } from "./call";
import { partRange, slotBegins, slotEnds } from "./slots";
import { addDays } from "./time";
import type { Day, EventState, Settled } from "./types";
import { momentAt, phoneZone, VANCOUVER, wallAt } from "./zone";

const WEEK_MS = 7 * 86_400_000;
type Timed = Pick<EventState, "grain" | "hours" | "places" | "settled" | "weekly" | "weeks">;

/** Whose clock it stays the same by. */
export const homeZone = (places: readonly string[] = []): string => CITY_BY_ID[places[0]]?.tz ?? VANCOUVER;

/** One of them: `n` weeks after the first; from when to when; and its time as a gathering keeps one, in Vancouver's minutes. */
export type Turn = { n: number; set: Settled; begins: number; ends: number };

/** The one that is so many weeks after the first. */
function turn({ grain, hours, places }: Timed, first: Settled, n: number): Turn {
  const [begins, ends] = [slotBegins(first, grain, hours), slotEnds(first.day, first.part, grain, hours)];
  if (n === 0) return { n, set: first, begins, ends };
  const tz = homeZone(places);
  const later = (ms: number): number => {
    const { day, minutes } = wallAt(tz, ms);
    return momentAt(tz, addDays(day, 7 * n), minutes);
  };
  const at = later(begins);
  const { day, minutes } = wallAt(VANCOUVER, at);
  const moved = at - begins - n * WEEK_MS;
  if (moved === 0) return { n, set: { ...first, day }, begins: at, ends: later(ends) };
  // the clocks have changed there and not here: its hours in Vancouver are others now
  const range = partRange(grain, first.part, hours) ?? [0, 1440];
  const long = midnight(first.to ?? range[1]) - (first.from ?? range[0]);
  const open = first.from !== undefined && first.to === undefined;
  return { n, set: { ...first, day, from: minutes, ...(open ? {} : { to: minutes + long }) }, begins: at, ends: later(ends) };
}

/** What the ticket is for: the time that was set; in a call that is every week, the one that is next, or on now (until its period is over, like any other). Null while nothing is set. */
export function turnOf(state: Timed, now: number): Turn | null {
  const { settled, weekly, weeks = 0 } = state;
  if (!settled) return null;
  if (!weekly) return turn(state, settled, weeks);
  let n = Math.max(0, Math.floor((now - turn(state, settled, 0).ends) / WEEK_MS));
  while (now >= turn(state, settled, n).ends) n += 1;
  return turn(state, settled, n);
}

/** The day it is set for, as it is here: what this phone's list of gatherings says. */
export const setDay = (state: Timed & Pick<EventState, "days">, now: number, own: string = phoneZone()): Day | undefined => {
  const set = turnOf(state, now)?.set;
  return set && state.places ? slotThere(readerZone(state.places, state.days, own), state, set.day, set.part, set.from).day : set?.day;
};
