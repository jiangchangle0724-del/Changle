/**
 * One day a month for bringing the statements in, for the person's own calendar (ics.ts). Every account's statements end
 * on a day of their own, and people sit down to them once a month or not at all: so it is the day by which the month's
 * statements are all there, the last one before the longest stretch of the month in which none comes.
 *
 * The calendar does the reminding, on the person's own phone: no server of ours knows of it. What the vault keeps is
 * which day was handed over (a `notice`), so that it is not offered again each month, and so that handing it over once
 * more, on another day, is the same thing in the calendar and no second one.
 */
import { addDays, addMonths, monthOf, type Day } from "../core/dates";
import { newId } from "../core/ids";
import type { Store } from "../vault/sync";
import { BOOK } from "./ledger";
import { rawOf } from "./onemoney";
import type { StatementDue } from "./statements";

/** `at`: the day of the month, 28 at most, so that every month has it. `first`: the next of them on which there is something new. `kept`: it is the one the calendar has. */
export type Sitting = { at: number; first: Day; kept: boolean };

/** Days left for a statement that is late, a weekend at its end: where there are as many before the next one comes. */
const LATE = 2;
/** Where no account keeps to a day: when the month before is over, and its last lines are there. */
const ANY = 3;
const LAST = 28, ROUND = 31;
/** A stretch this many days shorter than the longest will do as well for a day the calendar has already. */
const NEARLY = 4;

/** `had`: the day the calendar has, kept to for as long as it is about as good as another. */
export function sittingOf(list: readonly StatementDue[], today: Day, had?: number): Sitting | null {
  if (!list.length) return null;
  const days = [...new Set(list.flatMap((s) => (s.next ? [Number(s.next.ready.slice(8))] : [])))].sort((a, b) => a - b);
  // (round the month: after its last day comes the first again)
  const gaps = days.map((day, i) => ({ day, long: (days[i + 1] ?? days[0]! + ROUND) - day })), most = Math.max(0, ...gaps.map((g) => g.long));
  const kept = had !== undefined && (!gaps.length || gaps.some(({ day, long }) => (had - day + ROUND) % ROUND < long && long >= most - NEARLY));
  const last = gaps.filter((g) => g.long === most).at(-1), day = last ? last.day + Math.min(LATE, most - 1) : ANY;
  const at = kept ? had : day > LAST ? Math.max(1, day - ROUND) : day;
  // (not before the first of the next ones is out)
  const from = list.flatMap((s) => (s.next ? [s.next.ready] : [])).sort()[0] ?? addDays(today, 1), here = `${monthOf(from)}-${String(at).padStart(2, "0")}`;
  return { at, first: here >= from ? here : addMonths(here, 1), kept };
}

const isAt = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= LAST;

/** The day that was handed to the calendar, if one was. */
export function remindedOf(store: Store): { id: string; at: number } | null {
  const word = store.list("notice").find((n) => isAt(n.remind));
  return word ? { id: word.id as string, at: word.remind as number } : null;
}

/** It is handed over now: by which name the calendar knows it; null when the vault takes nothing more. */
export function remind(book: Store, at: number): string | null {
  const store = rawOf(book), had = remindedOf(store), id = had?.id ?? newId();
  return (had ? store.change(id, { remind: at }) : store.add("notice", BOOK, { id, remind: at })).ok ? id : null;
}
