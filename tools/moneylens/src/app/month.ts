/**
 * The home's months: what each of the last few came to in one currency, by category, and how the one shown stands
 * against the month before it, with the category that did most of it. Statements come in late, so a month is set
 * against another only as far as the lines go. It describes what the lines say; it never advises.
 */
import { summarize, type Entry, type Totals } from "../core/analytics";
import type { CategoryKind } from "../core/classify";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import type { Share } from "./overview";
import { FRESH_DAYS, type Paid } from "./reach";

type Line = Entry & { account: string };
type Told = { entries: readonly Line[]; kindOf: (id: string) => CategoryKind | undefined };
/**
 * A month in one currency. `spending` is what went out up to today; `shares`, the whole month by category. `known`: false
 * where the records do not say what came in (reach.ts, `paidOver`), so that nothing is said of what was kept either.
 */
export type MonthSum = { month: string; spending: number; income: number; net: number; lines: number; shares: Share[]; known?: false };

/** A month whose first line comes later than this is only partly in the records. */
export const STARTS_BY = 5;

const firstOf = (month: string): Day => `${month}-01`;
const lastOf = (month: string): Day => addDays(addMonths(firstOf(month), 1), -1);
export const monthBefore = (month: string): string => monthOf(addMonths(firstOf(month), -1));

/** Spending by category, the largest first; what is not filed yet as `null`. */
export function sharesOf(total: Totals | undefined, kindOf: Told["kindOf"]): Share[] {
  if (!total) return [];
  const rows: Share[] = Object.entries(total.byCategory).filter(([id]) => kindOf(id) === "expense").map(([category, amount]) => ({ category, amount }));
  rows.push({ category: null, amount: total.unsortedOut });
  return rows.filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? ""));
}

/** The months up to this one, at most `most` of them, from the first of those that has a line in `currency`. */
export function monthsOf({ entries, kindOf }: Told, currency: string, today: Day, most: number, paid?: Paid): MonthSum[] {
  const now = monthOf(today);
  const byMonth = new Map<string, Line[]>();
  for (const e of entries) if (e.currency === currency) {
    const month = monthOf(e.posted), list = byMonth.get(month);
    if (list) list.push(e);
    else byMonth.set(month, [e]);
  }
  if (!byMonth.size) return [];
  let month = monthOf(addMonths(firstOf(now), 1 - most));
  while (month < now && !byMonth.has(month)) month = monthOf(addMonths(firstOf(month), 1));
  const out: MonthSum[] = [];
  for (; month <= now; month = monthOf(addMonths(firstOf(month), 1))) {
    const list = byMonth.get(month) ?? [];
    const whole = summarize(list, kindOf)[currency];
    // (a line dated after today, which a statement may hold: in the month's categories, as in its transactions, but
    // not in what has gone out so far)
    const soFar = month === now ? summarize(list, kindOf, { to: today })[currency] : whole;
    out.push({ month, spending: soFar?.spending ?? 0, income: soFar?.income ?? 0, net: soFar?.net ?? 0, lines: whole?.count ?? 0, shares: sharesOf(whole, kindOf), ...(paid?.(currency, firstOf(month), lastOf(month)) === false ? { known: false as const } : {}) });
  }
  return out;
}

/** How far each account is known (reach.ts). */
type Known = ReadonlyMap<string, { to: Day; since: Day }>;

/**
 * The month the home opens on: the latest with a line in it. But this month only once at least half of its days so far
 * are known, over the accounts in use: statements come in late, and a month that has barely begun to arrive says less
 * than the one before it. `reaches`: the last day each of those accounts is known to.
 */
export function monthShown(months: readonly MonthSum[], today: Day, reaches: readonly Day[] = []): string | undefined {
  const kept = months.filter((m) => m.lines > 0), latest = kept.at(-1);
  if (!latest) return months.at(-1)?.month;
  if (latest.month !== monthOf(today) || kept.length < 2 || !reaches.length) return latest.month;
  const first = firstOf(latest.month), gone = daysBetween(first, today) + 1;
  const known = reaches.reduce((sum, to) => sum + Math.max(0, Math.min(gone, daysBetween(first, to) + 1)), 0);
  return known * 2 >= gone * reaches.length ? latest.month : kept.at(-2)!.month;
}

export type Standing = {
  /** "whole": two whole months; "today": the same days of each so far; "reach": as far as each account's lines go. */
  span: "whole" | "today" | "reach";
  /** What went out, less what had gone out by then the month before. */
  by: number;
  /** Too close to call it more or less. */
  near: boolean;
  /** The category that did most of the difference, when one did. (Lines nothing has filed are no reason: nobody knows what they were for.) */
  why?: { category: string; by: number };
};

/**
 * How `month` stands against the month before it, like for like: each account over the days it is known for, and over
 * the same days of the month before; an account whose records begin only in that month is left out. Null when nothing
 * is left to set it against.
 */
export function standingOf(told: Told, currency: string, month: string, today: Day, known: Known): Standing | null {
  const both = likeForLike(told, currency, month, today, known);
  if (!both) return null;
  const { span, now, was } = both, by = now.spending - was.spending;
  const most = differences(both, told.kindOf)[0], way = by < 0 ? -1 : 1;
  return {
    span, by, near: Math.abs(by) * 100 < was.spending * 3,
    // (at least two fifths of the difference: less than that explains nothing)
    ...(most && most.category !== null && way * most.by * 5 >= Math.abs(by) * 2 && most.by !== 0 ? { why: { category: most.category, by: most.by } } : {}),
  };
}

/** What each category did to the difference, the one that did most of it first, with what it came to in `month`. */
export function movedOf(told: Told, currency: string, month: string, today: Day, known: Known): { category: string | null; by: number; now: number }[] {
  const both = likeForLike(told, currency, month, today, known);
  return both ? differences(both, told.kindOf) : [];
}

type Both = { span: Standing["span"]; now: Totals; was: Totals };
function differences({ now, was }: Both, kindOf: Told["kindOf"]): { category: string | null; by: number; now: number }[] {
  const moved = new Map<string | null, { by: number; now: number }>(sharesOf(now, kindOf).map((s) => [s.category, { by: s.amount, now: s.amount }]));
  for (const s of sharesOf(was, kindOf)) moved.set(s.category, { by: (moved.get(s.category)?.by ?? 0) - s.amount, now: moved.get(s.category)?.now ?? 0 });
  const way = now.spending - was.spending < 0 ? -1 : 1;
  return [...moved].map(([category, m]) => ({ category, ...m })).sort((a, b) => way * (b.by - a.by) || (a.category ?? "").localeCompare(b.category ?? ""));
}

function likeForLike({ entries, kindOf }: Told, currency: string, month: string, today: Day, known: Known): Both | null {
  const first = firstOf(month), end = lastOf(month), before = monthBefore(month), then = firstOf(before), last = lastOf(before);
  const full = end < today ? end : today;
  const spends = (e: Line): boolean => e.pair === undefined && (e.category === null ? e.amount < 0 || e.splits !== undefined : kindOf(e.category) === "expense");
  const mine = entries.filter((e) => e.currency === currency && e.posted >= then && e.posted <= full);
  let span: Standing["span"] = full === end ? "whole" : "today";
  const days = new Map<string, { to: Day; then: Day }>();
  for (const account of new Set(mine.filter(spends).map((e) => e.account))) {
    const reach = known.get(account);
    if (!reach) continue;
    const limit = daysBetween(reach.to, today) <= FRESH_DAYS ? today : reach.to;
    const to = limit < full ? limit : full;
    if (to < full) span = "reach";
    if (to < first || reach.since > addDays(then, STARTS_BY - 1)) {
      span = "reach";
      continue;
    }
    const same = `${before}-${to.slice(8)}`;
    days.set(account, { to, then: to === end || same > last ? last : same });
  }
  const now = summarize(mine.filter((e) => e.posted >= first && e.posted <= (days.get(e.account)?.to ?? "")), kindOf)[currency];
  const was = summarize(mine.filter((e) => e.posted <= last && e.posted <= (days.get(e.account)?.then ?? "")), kindOf)[currency];
  return now && was && was.spending > 0 ? { span, now, was } : null;
}

/** The categories the bars name in colour: the largest over all the months shown. The rest are drawn as one. */
export function namedOf(months: readonly MonthSum[], most = 5): (string | null)[] {
  const sums = new Map<string | null, number>();
  for (const m of months) for (const s of m.shares) if (s.amount > 0) sums.set(s.category, (sums.get(s.category) ?? 0) + s.amount);
  return [...sums].sort((a, b) => b[1] - a[1] || (a[0] ?? "").localeCompare(b[0] ?? "")).slice(0, most).map(([category]) => category);
}

/**
 * One month's bar, from the bottom up: the named categories in their fixed order, then the rest as one (`rest`). A
 * named one under `least` is too thin to be seen for what it is, and goes with the rest.
 */
export function stackOf(shares: readonly Share[], named: readonly (string | null)[], least = 0): { category: string | null; amount: number; rest?: true }[] {
  const by = new Map(shares.filter((s) => s.amount > 0).map((s) => [s.category, s.amount]));
  const out: { category: string | null; amount: number; rest?: true }[] = [];
  for (const category of named) {
    const amount = by.get(category);
    if (!amount || amount < least) continue;
    out.push({ category, amount });
    by.delete(category);
  }
  const rest = [...by.values()].reduce((sum, n) => sum + n, 0);
  return rest > 0 ? [...out, { category: null, amount: rest, rest: true }] : out;
}
