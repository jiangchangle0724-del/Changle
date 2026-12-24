// Every week at the same time (每周都这个时间), once the host has said so: badminton on Saturdays, or a call home
// on Sundays (call.ts). What is kept is the time that was set, the first of them. The one the ticket, the
// calendars and the words for the group are about is worked out from it by whoever needs it: the one that is
// next, or on now.
//
// The people are the same every week, and so is the place. What one of them has of its own is kept beside
// that (`once`): who can't make that one, or comes to that one alone; another place, this time; that it isn't
// on at all. The weather is that day's, and so is the bill.
//
// The same time is the same by the clock of a call's first place, the city it was made in. Nine in the
// evening in Toronto stays that in Toronto when its clocks change, and is an hour off for everybody else, on
// their own ticket too. (Vancouver's and China's clocks don't change any more: between those two nothing ever
// moves, and people who meet do so in Vancouver.)
import { CITY_BY_ID } from "./cities";
import { midnight, readerZone, slotThere } from "./call";
import { counted, type Tally } from "./rank";
import { partRange, slotBegins, slotEnds } from "./slots";
import { isNamed, type Spot } from "./spot";
import { addDays } from "./time";
import type { Day, EventState, Once, Person, Settled } from "./types";
import { momentAt, phoneZone, VANCOUVER, wallAt } from "./zone";

const WEEK_MS = 7 * 86_400_000;
type Timed = Pick<EventState, "grain" | "hours" | "places" | "settled" | "weekly" | "weeks" | "once">;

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

/** The one that is so many weeks after the first, whether it was on or not. */
export const turnAt = (state: Timed, n: number): Turn | null => state.settled && turn(state, state.settled, n);
/** What the ticket is for: the time that was set; in one that is every week, the one that is next, or on now (until its period is over, like any other), past those that are off. Null while nothing is set. */
export function turnOf(state: Timed, now: number): Turn | null {
  const { settled, weekly, weeks = 0, once } = state;
  if (!settled) return null;
  if (!weekly) return turn(state, settled, weeks);
  let n = Math.max(0, Math.floor((now - turn(state, settled, 0).ends) / WEEK_MS));
  while (now >= turn(state, settled, n).ends || once?.[n]?.off) n += 1;
  return turn(state, settled, n);
}

/** So many of those to come stand under the ticket: a month, for whoever is away for some of it. */
export const COMING = 4;
/** Those that haven't begun, the next one first, and the ones that are off among them: as far as the one the ticket is for, however many before it are. */
export function turnsToCome(state: Timed, now: number, most = COMING): Turn[] {
  const { settled, weekly } = state;
  if (!settled || !weekly) return [];
  let n = Math.max(0, Math.floor((now - turn(state, settled, 0).begins) / WEEK_MS));
  while (now >= turn(state, settled, n).begins) n += 1;
  return Array.from({ length: Math.max(most, turnOf(state, now)!.n - n + 1) }, (_, i) => turn(state, settled, n + i));
}
/** The one before the ticket's: somebody may still have to say what it came to (算账). Null for the first, once the next has begun, and after a week. */
export function turnBefore(state: Timed, now: number): Turn | null {
  const next = state.weekly ? turnOf(state, now) : null;
  if (!next || now >= next.begins) return null;
  for (let n = next.n - 1; n >= 0; n--) {
    const it = turn(state, state.settled!, n);
    if (now - it.ends > WEEK_MS) return null;
    if (!state.once?.[n]?.off) return it;
  }
  return null;
}
/** Which of them a bill that is put on the ticket now is for: the one that has begun, or else the one before it. */
export const billedAt = (state: Timed, now: number): number => {
  const next = turnOf(state, now);
  return (next && now >= next.begins ? next : (turnBefore(state, now) ?? next))?.n ?? 0;
};

/** Which of those to come are off, by how many weeks after the one that is next they would be: what a calendar leaves out. */
export const offAfter = ({ once = {} }: Pick<EventState, "once">, next: number): number[] => Object.keys(once).map(Number).filter((n) => n > next && once[n].off).map((n) => n - next);

/** The day it is set for, as it is here: what this phone's list of gatherings says. */
export const setDay = (state: Timed & Pick<EventState, "days">, now: number, own: string = phoneZone()): Day | undefined => {
  const set = turnOf(state, now)?.set;
  return set && state.places ? slotThere(readerZone(state.places, state.days, own), state, set.day, set.part, set.from).day : set?.day;
};

// ---------- what one of them has of its own ----------
/** Who can make one of them: as every week (`usual`), but for whoever has said otherwise for that one. */
export function tallyOnce(usual: Tally, people: readonly Pick<Person, "id">[], { who = {} }: Once = {}): Tally {
  if (!people.some(({ id }) => who[id] !== undefined)) return usual;
  const { yes, maybe } = counted(usual);
  const says = (id: string) => (who[id] === undefined ? (yes.includes(id) ? "yes" : maybe.includes(id) ? "maybe" : "no") : who[id] ? "yes" : "no");
  const those = (what: string) => people.map(({ id }) => id).filter((id) => says(id) === what);
  return { ...usual, yes: those("yes"), maybe: those("maybe"), no: those("no"), meet: null };
}
/** Who is there as a rule and has said that they can't make that one. */
export const awayOnce = (usual: Tally, { who = {} }: Once = {}): string[] => [...counted(usual).yes, ...counted(usual).maybe].filter((id) => who[id] === false);
/** Where one of them is: a place for it alone, or where they always are. */
export const spotOnce = ({ spot, once }: Pick<EventState, "spot" | "once">, n: number): Spot | null => once?.[n]?.spot ?? spot;

type Kept = EventState["once"];
/** With something else of one of them; nothing is kept of one that has nothing of its own, nor of any where none has. */
function withOne(once: Kept, n: number, more: Once): Kept {
  const one: Once = { ...once?.[n], ...more };
  if (!one.off) delete one.off;
  if (!one.spot) delete one.spot;
  if (!one.who || !Object.keys(one.who).length) delete one.who;
  const { [n]: _was, ...rest } = once ?? {};
  const all = Object.keys(one).length ? { ...rest, [n]: one } : rest;
  return Object.keys(all).length ? all : undefined;
}
/** Whether that one is on. */
export const putOff = (once: Kept, n: number, off: boolean): Kept => withOne(once, n, { off });
/** Someone comes to that one, or doesn't. */
export const putWho = (once: Kept, n: number, id: string, comes: boolean): Kept => withOne(once, n, { who: { ...once?.[n]?.who, [id]: comes } });
/**
 * Where they are from now on, or (`only`) where the one the ticket is for is. A table in 随便 is where that one
 * eats, and no other. Null takes it off again: first what is that one's own, so they are where they always are.
 */
export function putSpot({ spot, once }: Pick<EventState, "spot" | "once">, n: number, next: Spot | null, only = false): Pick<EventState, "spot" | "once"> {
  if (next && (only || !isNamed(next))) return { spot, once: withOne(once, n, { spot: next }) };
  if (!next && once?.[n]?.spot) return { spot, once: withOne(once, n, { spot: undefined }) };
  return { spot: next, once: withOne(once, n, { spot: undefined }) };
}
/** Someone has left; and what has gone by long since is let go of. */
export function tidyOnce(once: Kept, from: number, gone?: string): Kept {
  let kept = once;
  for (const key of Object.keys(once ?? {}).map(Number)) {
    const { [gone ?? ""]: _gone, ...who } = kept?.[key]?.who ?? {};
    kept = key < from ? withOne(kept, key, { off: false, spot: undefined, who: undefined }) : withOne(kept, key, { who });
  }
  return kept;
}
