/**
 * Which statements are ready to import, and when the next ones will be, from the statements already imported (Steve,
 * 2026-12-20: 「按照statement的日期在主页告诉我什么时候该导入哪些缺失的账单」). A bank's or a card's statements end on the
 * same day each month, and can be downloaded a few days later. Describing, never fetching: the days come only from
 * the periods the person imported (`ImportRecord.to`; a PDF statement's own period first), and an account whose
 * periods end on no steady day is only said to be behind once its last one is more than a month old.
 */
import { accounts, imports } from "./ledger";
import { addDays, addMonths, daysBetween, isDay, type Day } from "../core/dates";
import type { Store } from "../vault/sync";

/** Days after a statement ends that it is counted ready to import. */
export const READY_AFTER = 3;
/** Days after an unsteady account's last period ends that it is said to be behind. */
export const BEHIND_AFTER = 35;
/** The most statements counted as missing for one account (a year of them). */
const MOST = 12;

export type StatementDue = {
  account: string;
  /** The day the last imported period ends. */
  last: Day;
  /** Statements that have ended since and should be ready, oldest first (none when `next` is unknown). */
  missing: Day[];
  /** The next statement's last day and the day it should be ready; absent when the periods end on no steady day. */
  next?: { end: Day; ready: Day };
  /** An account with no steady day whose last period ended more than `BEHIND_AFTER` days ago. */
  behind?: true;
};

const dayOf = (day: Day): number => Number(day.slice(8, 10));
const monthLast = (day: Day): boolean => addDays(day, 1).endsWith("-01");

/**
 * The day of the month the periods end on, or null when they do not end on one. A month too short for it ends its
 * period on its last day (statements on the 31st end on February 28), so such days agree with any later day.
 */
export function steadyDay(ends: readonly Day[]): number | null {
  const recent = ends.slice(-4);
  const day = Math.max(...recent.map(dayOf));
  return recent.every((end) => dayOf(end) === day || (monthLast(end) && dayOf(end) < day)) ? day : null;
}

/** The last day of the period after one ending on `end`, for periods ending on `day` of the month. */
export const nextEnd = (end: Day, day: number): Day => addMonths(`${end.slice(0, 8)}${String(day).padStart(2, "0")}`, 1);

export function statementsDue(store: Store, today: Day): StatementDue[] {
  // (a PDF statement's period is the statement's own; where an account has any, a CSV or OFX file's dates are left out)
  const ends = new Map<string, { pdf: Set<Day>; all: Set<Day> }>();
  for (const record of imports(store)) {
    if (!isDay(record.to)) continue;
    const days = ends.get(record.account) ?? { pdf: new Set<Day>(), all: new Set<Day>() };
    if (record.parser === "pdf") days.pdf.add(record.to);
    ends.set(record.account, (days.all.add(record.to), days));
  }
  const found: StatementDue[] = [];
  for (const account of accounts(store)) {
    const sets = ends.get(account.id);
    const days = [...(sets?.pdf.size ? sets.pdf : sets?.all ?? [])].sort();
    const last = days.at(-1);
    // (a payment app's lines come when the person brings them: no statement of it is ever late)
    if (account.closed || account.wallet || last === undefined) continue;
    const day = steadyDay(days);
    if (day === null) {
      if (daysBetween(last, today) > BEHIND_AFTER) found.push({ account: account.id, last, missing: [], behind: true });
      continue;
    }
    const missing: Day[] = [];
    let end = nextEnd(last, day);
    while (addDays(end, READY_AFTER) <= today && missing.length < MOST) missing.push(end), end = nextEnd(end, day);
    found.push({ account: account.id, last, missing, next: { end, ready: addDays(end, READY_AFTER) } });
  }
  // (ready ones first, the longest waiting first; then the next to be ready)
  const first = (s: StatementDue): Day => s.missing[0] ?? (s.behind ? s.last : `~${s.next!.ready}`);
  return found.sort((a, b) => (first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : a.account.localeCompare(b.account)));
}
