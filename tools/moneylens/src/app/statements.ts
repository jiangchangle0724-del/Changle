/**
 * Which statements are missing, and when the next ones will be, from the statements already imported (Steve,
 * 2026-12-20: 「按照statement的日期在主页告诉我什么时候该导入哪些缺失的账单」). A bank's or a card's statements end on about
 * the same day each month, or that day moved off a weekend, and can be downloaded a few days later. One may also be
 * missing between two that are here: what one closed with is not what the next one opened with. Describing, never
 * fetching: the days come only from the periods the person imported (`ImportRecord.to`; a PDF statement's own period
 * first), and an account whose periods end on no day that can be told is only said to be behind once its last one is
 * more than a month old.
 */
import { accounts, imports } from "./ledger";
import { addDays, daysBetween, isDay, type Day } from "../core/dates";
import type { ImportRecord } from "../core/model";
import { following, rhythmOf, slackOf, slotOf, type Kept, type Rhythm } from "../core/rhythm";
import type { Store } from "../vault/sync";
import { toldTo } from "./reach";

/** Days after a statement ends that it is counted ready to import. */
export const READY_AFTER = 3;
/** Days after an unsteady account's last period ends that it is said to be behind. */
export const BEHIND_AFTER = 35;
/** The most statements counted as missing for one account (a year of them). */
const MOST = 12;
/** Fewer days than this between two statements are how they are dated, not one that is missing. */
const HOLE = 10;
/** One missing in between is something to do while it is this recent; an older one is only told where the statements are listed. */
const RECENT = 190;
/** So many missing in a row are where somebody began, not what was forgotten. */
const FORGOTTEN = 3;
/** An end this many days from where the one before it pointed is no steady day's. */
const STEADY = 5;

/** Days that no statement tells of, between two that do; `ends`: the last days of the statements that would have. */
export type Hole = { from: Day; to: Day; ends: Day[] };
export type StatementDue = {
  account: string;
  /** The day the last imported period ends. */
  last: Day;
  /** The last days of the statements that should be here, oldest first: those in between of late, and those that have ended since the last (none when `next` is unknown). */
  missing: Day[];
  /** What is missing between two that are here, oldest first, for a year back. */
  holes?: Hole[];
  /** The next statement's last day and the day it should be ready; absent when it can't be told. `about`: they end a day or a few apart. */
  next?: { end: Day; ready: Day; about?: true };
  /** An account with no steady day whose last period ended more than `BEHIND_AFTER` days ago. */
  behind?: true;
};

const monthLast = (day: Day): boolean => addDays(day, 1).endsWith("-01");

/** A PDF statement's period is the statement's own: where an account has any, a CSV or OFX file's dates are left out. */
export const ownOf = (records: readonly ImportRecord[]): readonly ImportRecord[] => (records.some((r) => r.parser === "pdf") ? records.filter((r) => r.parser === "pdf") : records);

/** A statement of so many months, as its period says. */
const MONTHS: Record<number, Rhythm> = { 1: "monthly", 2: "twomonthly", 3: "quarterly", 4: "fourmonthly", 6: "halfyearly", 12: "yearly" };

/** How often an account's statements come, by how long each of them is, and the day they end on; `slack`: how far apart those days are. Null where they keep to none. */
export function endsOn(records: readonly ImportRecord[]): { kept: Kept; slack: number; sure: boolean } | null {
  const ends = [...new Set(records.map((r) => r.to!))].sort(), last = ends.at(-1)!, recent = ends.slice(-8);
  const long = records.flatMap((r) => (r.parser === "pdf" && isDay(r.from) ? [daysBetween(r.from, r.to!) + 1] : [])).sort((a, b) => a - b), usual = long[Math.floor((long.length - 1) / 2)];
  const rhythm = usual === undefined ? "monthly" : MONTHS[Math.round(usual / 30.44)];
  // (of one or two: the last one's day)
  const slots = recent.length < 3 ? { at: [monthLast(last) ? 31 : Number(last.slice(8))], weekend: 0 as const } : slotOf(recent, -1) ?? slotOf(recent.slice(-4), -1);
  const kept: Kept | undefined = rhythm && slots ? { rhythm, slots } : rhythm === "monthly" ? rhythmOf(recent, { steady: true, loose: false }) : undefined;
  if (!kept || (usual === undefined && recent.length > 1 && !recent.slice(1).some((day, i) => daysBetween(recent[i]!, day) < 40))) return null;
  // (a download ends where its last line does: only when that is the same day every time is it a statement's)
  const slack = slackOf(recent.slice(-4), kept);
  return slack > (usual === undefined ? 0 : STEADY) ? null : { kept, slack, sure: recent.length > 2 && slack === 0 };
}

/** The stretches between an account's statements that none of them tells of, where the money says that something is missing: or, where a balance could not be read, two statements that do not follow on. */
function holesOf(records: readonly ImportRecord[], kept: Kept | undefined, today: Day): (Hole & { sure: boolean })[] {
  const spans = records.flatMap((r) => (isDay(r.from) && isDay(r.to) ? [{ r, from: r.from, to: toldTo(r) ?? r.to }] : [])).sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  const holes: (Hole & { sure: boolean })[] = [];
  let at = spans[0];
  for (const next of spans.slice(1)) {
    const from = addDays(at!.to, 1), to = addDays(next.from, -1), closed = at!.r.closing, opened = next.r.opening;
    if (daysBetween(from, to) >= HOLE && daysBetween(to, today) < 365) {
      const sure = closed !== undefined && opened !== undefined;
      if (sure ? closed !== opened : at!.r.parser === "pdf" && next.r.parser === "pdf") holes.push({ from, to, ends: endsIn(from, to, kept), sure });
    }
    if (next.to > at!.to) at = next;
  }
  return holes;
}

/** The statements' ends in a stretch of days: the last is the stretch's own. */
function endsIn(from: Day, to: Day, kept: Kept | undefined): Day[] {
  const ends: Day[] = [];
  for (let end = kept ? following(addDays(from, -1), kept) : to; end < addDays(to, -HOLE) && ends.length < MOST; end = following(end, kept!)) ends.push(end);
  return [...ends, to];
}

export function statementsDue(store: Store, today: Day): StatementDue[] {
  const by = new Map<string, ImportRecord[]>();
  for (const record of imports(store)) if (isDay(record.to)) by.set(record.account, [...(by.get(record.account) ?? []), record]);
  const found: StatementDue[] = [];
  for (const account of accounts(store)) {
    // (a payment app's lines come when the person brings them: no statement of it is ever late)
    const records = by.get(account.id);
    if (account.closed || account.wallet || !records) continue;
    const own = ownOf(records);
    const last = own.map((r) => r.to!).sort().at(-1)!, steady = endsOn(own);
    const holes = holesOf(records, steady?.kept, today), lately = holes.filter((h) => h.sure && h.ends.length <= FORGOTTEN && daysBetween(h.to, today) < RECENT).flatMap((h) => h.ends);
    const told = holes.length ? { holes: holes.map(({ sure: _, ...hole }) => hole) } : {};
    if (!steady) {
      const behind = daysBetween(last, today) > BEHIND_AFTER;
      if (behind || holes.length) found.push({ account: account.id, last, missing: lately, ...told, ...(behind && { behind: true as const }) });
      continue;
    }
    const { kept, slack, sure } = steady, wait = READY_AFTER + slack, missing: Day[] = [];
    let end = following(last, kept);
    while (addDays(end, wait) <= today && missing.length < MOST) missing.push(end), end = following(end, kept);
    found.push({ account: account.id, last, missing: [...lately, ...missing].slice(-MOST), ...told, next: { end, ready: addDays(end, wait), ...(!sure && { about: true as const }) } });
  }
  // (ready ones first, the longest waiting first; then the next to be ready)
  const first = (s: StatementDue): Day => s.missing[0] ?? (s.behind ? s.last : `~${s.next?.ready ?? ""}`);
  return found.sort((a, b) => (first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : a.account.localeCompare(b.account)));
}
