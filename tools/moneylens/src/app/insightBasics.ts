import { summarize, type Entry } from "../core/analytics";
import { addDays, addMonths, isDay, monthOf, type Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { accounts, imports, txns } from "./ledger";
import { STARTS_BY } from "./month";
import { onceFor } from "./once";
import { inOne } from "./onemoney";
import { overviewData } from "./overview";
import { allKnown, reachOf, wholeBy } from "./reach";

export const MIN_LINES = 20, USUAL_MONTHS = 3;

type ClassifiedMonth = ReturnType<typeof overviewData>;
export function wholeMove(entry: Entry, kindOf: ClassifiedMonth["kindOf"]): boolean {
  return !!entry.pair || (entry.splits?.length
    ? entry.splits.every((part) => kindOf(part.category ?? "") === "transfer")
    : kindOf(entry.category ?? "") === "transfer");
}

/** Reuse this month's classified lines. A transfer, a future posting or an
 * excluded account must not reserve a row that the engine cannot fill. */
export function hasActivity(data: ClassifiedMonth, today: Day, excluded: Set<string>): boolean {
  const counts = new Map<string, number>();
  const first = monthOf(today) + "-01";
  for (const e of data.entries) {
    if (e.posted < first || e.posted > today || excluded.has(e.account) || wholeMove(e, data.kindOf)) continue;
    const count = (counts.get(e.currency) ?? 0) + 1;
    if (count >= MIN_LINES) return true;
    counts.set(e.currency, count);
  }
  return false;
}

/** Shared three-month average: refunds and moves retain summarize's meaning. */
export function usualAmount(sum: number, months = USUAL_MONTHS): number { return Math.round(sum / months); }
export type Usual = { category: string; currency: string; amount: number };
/** What a whole month usually comes to, by category, over the months of `monthsOver`; nothing where there is no whole month yet. */
export const usualOf = (book: Store, today: Day): Usual[] => {
  const store = inOne(book);
  return onceFor(store, `usual ${today}`, () => averages(store, today));
};

/**
 * The first whole month the records tell of in a currency: where the first statement of any account begins, or its
 * first line. (What was written down by hand says nothing of the rest of its month, unless there is nothing else.)
 */
function firstWhole(store: Store, currency: string): string | null {
  const held = new Set(accounts(store).filter((a) => !a.closed && a.currency === currency).map((a) => a.id));
  const files = imports(store).filter((i) => held.has(i.account)), filed = new Set(files.map((i) => i.account)), told = filed.size ? filed : held;
  let first: Day | null = null;
  const from = (day: Day): void => { if (first === null || day < first) first = day; };
  for (const { from: day } of files) if (isDay(day)) from(day);
  for (const t of txns(store)) if (told.has(t.account)) from(t.posted);
  return first === null ? null : monthOf(Number((first as Day).slice(8)) <= STARTS_BY ? first : addMonths(`${monthOf(first)}-01`, 1));
}

/**
 * The months an average is over, first and last: the three whole ones before this, or before an earlier one while a
 * statement with something of the month before is not in yet. Fewer where the records do not go back that far: a month
 * nobody has told of is no month without spending. Null before there is one whole month.
 */
function monthsOver(store: Store, today: Day, currency: string): { from: string; to: string; months: number } | null {
  const now = `${monthOf(today)}-01`, known = allKnown(reachOf(store, today), today), begun = firstWhole(store, currency);
  if (begun === null) return null;
  let first = now;
  while (!wholeBy(monthOf(addDays(first, -1)), known)) first = addMonths(first, -1);
  // (the only month before this one is partly in: better than none)
  if (begun >= monthOf(first)) first = now;
  const back = Array.from({ length: USUAL_MONTHS }, (_, i) => monthOf(addMonths(first, -i - 1))).filter((m) => m >= begun);
  return back.length ? { from: back.at(-1)!, to: back[0]!, months: back.length } : null;
}

/** The months an average is over where they are not the latest three: somebody new, or back after a while, is told which they were. */
export function usualSpan(book: Store, today: Day, currency: string): { from: string; to: string } | null {
  const over = monthsOver(inOne(book), today, currency);
  return !over || (over.months === USUAL_MONTHS && over.to >= monthOf(addMonths(`${monthOf(today)}-01`, -2))) ? null : { from: over.from, to: over.to };
}

function averages(store: Store, today: Day): Usual[] {
  return [...new Set(accounts(store).filter((a) => !a.closed).map((a) => a.currency))].flatMap((currency) => {
    const over = monthsOver(store, today, currency);
    if (!over) return [];
    const { entries, kindOf } = overviewData(store, { from: `${over.from}-01`, to: addDays(addMonths(`${over.to}-01`, 1), -1), asOf: today });
    // (more refunds than spending, or a unit that rounds to nothing: no usual then, as no budget can be that amount)
    return Object.entries(summarize(entries, kindOf)[currency]?.byCategory ?? {})
      .filter(([category]) => kindOf(category) === "expense")
      .map(([category, sum]) => ({ category, currency, amount: usualAmount(sum, over.months) }))
      .filter((usual) => usual.amount > 0);
  });
}

/** Whether what is usual can be said at all: over two whole months at least, each with a line in that currency (one not imported yet says too little). */
export function usualKnown(book: Store, today: Day, currency: string): boolean {
  const store = inOne(book), over = monthsOver(store, today, currency);
  if (!over || over.months < 2) return false;
  const { entries } = overviewData(store, { from: `${over.from}-01`, to: addDays(addMonths(`${over.to}-01`, 1), -1), asOf: today });
  return new Set(entries.filter((e) => e.currency === currency).map((e) => monthOf(e.posted))).size === over.months;
}
