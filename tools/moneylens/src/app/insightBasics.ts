import { summarize, type Entry } from "../core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { txns } from "./ledger";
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
export function usualAmount(sum: number): number { return Math.round(sum / USUAL_MONTHS); }
export type Usual = { category: string; currency: string; amount: number };
/** The three complete calendar months before this one, including months with no lines. */
export const usualOf = (book: Store, today: Day): Usual[] => {
  const store = inOne(book);
  return onceFor(store, `usual ${today}`, () => averages(store, today));
};

/**
 * The month they are the three before: this one, or an earlier one while a statement with something of the month before
 * it is not in yet. Only where the records go back that far: until then, a month that is partly in is better than none.
 */
function countedFrom(store: Store, today: Day): Day {
  const now = `${monthOf(today)}-01`, known = allKnown(reachOf(store, today), today), held = new Set(txns(store).map((t) => monthOf(t.posted)));
  let first = now;
  while (!wholeBy(monthOf(addDays(first, -1)), known)) first = addMonths(first, -1);
  return Array.from({ length: USUAL_MONTHS }, (_, i) => monthOf(addMonths(first, -i - 1))).every((m) => held.has(m)) ? first : now;
}

/** The three months an average is over, first and last, where they are not the latest three: somebody back after a while is told which they were. */
export function usualSpan(book: Store, today: Day): { from: string; to: string } | null {
  const first = countedFrom(inOne(book), today);
  return first >= addMonths(`${monthOf(today)}-01`, -1) ? null : { from: monthOf(addMonths(first, -USUAL_MONTHS)), to: monthOf(addDays(first, -1)) };
}

function averages(store: Store, today: Day): Usual[] {
  const first = countedFrom(store, today);
  const { entries, kindOf } = overviewData(store, { from: addMonths(first, -USUAL_MONTHS), to: addDays(first, -1), asOf: today });
  const whole = summarize(entries, kindOf);
  // (more refunds than spending, or a unit that rounds to nothing: no usual then, as no budget can be that amount)
  return Object.entries(whole).flatMap(([currency, totals]) => Object.entries(totals.byCategory)
    .filter(([category]) => kindOf(category) === "expense")
    .map(([category, sum]) => ({ category, currency, amount: usualAmount(sum) }))
    .filter((usual) => usual.amount > 0));
}

/** Whether each of those three months has any line in a currency: an average over a month not imported yet says too little. */
export function usualKnown(book: Store, today: Day, currency: string): boolean {
  const store = inOne(book);
  const first = countedFrom(store, today);
  const { entries } = overviewData(store, { from: addMonths(first, -USUAL_MONTHS), to: addDays(first, -1), asOf: today });
  return new Set(entries.filter((e) => e.currency === currency).map((e) => monthOf(e.posted))).size === USUAL_MONTHS;
}
