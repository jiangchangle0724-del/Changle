// A month gone by, as its review tells it (web/app/ui/Review.tsx): in each currency, what was spent and what came in,
// against the month before; where most of it went; what was unlike the usual; its days; how its budgets ended; what is
// paid on a schedule. Descriptions of the person's own past only, read from the vault as the overview reads it: no
// advice, no currency conversion, nothing kept or changed.
import { summarize, type Totals } from "../core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../core/dates";
import { total } from "../core/money";
import type { Store } from "../vault/sync";
import { budgetsOf, progressOf, type Progress } from "./budgets";
import { insightsOf, type Insight } from "./insights";
import { accounts, txns } from "./ledger";
import { standingOf, type Standing } from "./month";
import { inOne } from "./onemoney";
import { overviewData, paceOf, type Share } from "./overview";
import { coverOf, paidOver, reachOf, type Cover } from "./reach";
import { LOOKBACK_MONTHS, SELDOM_MONTHS, seriesOf } from "./series";

export type Change = Extract<Insight, { kind: "rise" | "fall" }>;
export type MonthReview = {
  currency: string;
  spending: number;
  income: number;
  net: number;
  /** False where the month's records do not say what came in (month.ts, `MonthSum`). */
  known?: false;
  /** The month before's spending, when it had any (otherwise there is nothing to set this month against). */
  before: number | null;
  /** How the month stands against the one before it, as the home says it. */
  standing: Standing | Cover | null;
  /** Where the money went, the most first; what nothing filed is under null. */
  shares: Share[];
  /** Spending day by day, added up as the days go (the home's month line), and the month before's the same way. */
  pace: number[];
  previous: number[];
  /** The day the most was spent, and how much. */
  busiest: { day: Day; amount: number } | null;
  /** The days nothing was spent (a day of refunds only spends nothing), and the longest run of them. */
  still: number;
  run: { from: Day; days: number } | null;
  /** What was unlike the three months before it, the largest difference first; at most two. */
  changes: Change[];
  /** The budgets as they are now, against the month's spending, the month's last day taken as today. */
  budgets: Progress[];
  /** What is paid on a schedule and still going at the month's end: how many, and what they come to in a year. */
  recurring: { count: number; yearly: number } | null;
};

/** The first and last days of `month` ("2026-11"). */
const daysOf = (month: string): { first: Day; last: Day } => {
  const first = `${month}-01`;
  return { first, last: addDays(addMonths(first, 1), -1) };
};

/**
 * The month's review in each currency it has lines in, the busiest currency first; none for a month with no lines.
 * `today`: the day it is read, which says how far each account is known by now.
 */
export function reviewOf(book: Store, month: string, today: Day = daysOf(month).last): MonthReview[] {
  const store = inOne(book);
  const { first, last } = daysOf(month);
  const reach = reachOf(store, today);
  const before = addMonths(first, -1);
  const { entries, charges, kindOf } = overviewData(store, { from: addMonths(first, -LOOKBACK_MONTHS), to: last, asOf: last, back: addMonths(first, -SELDOM_MONTHS) });
  const knows = paidOver(store, reach, { entries, kindOf });
  const now = summarize(entries, kindOf, { from: first, to: last });
  const then = summarize(entries, kindOf, { from: before, to: addDays(first, -1) });
  // (as of the month's last day: the whole month against the three before it)
  const found = insightsOf(store, last);
  const budgets = progressOf(budgetsOf(store), now, last);
  const currencies = Object.keys(now)
    .filter((currency) => now[currency]!.count > 0)
    .sort((a, b) => now[b]!.count - now[a]!.count || a.localeCompare(b));
  return currencies.map((currency): MonthReview => {
    const totals: Totals = now[currency]!;
    const shares: Share[] = [
      ...Object.entries(totals.byCategory)
        .filter(([id]) => kindOf(id) === "expense")
        .map(([category, amount]) => ({ category: category as string | null, amount })),
      { category: null, amount: totals.unsortedOut },
    ]
      .filter((share) => share.amount > 0)
      .sort((a, b) => b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? ""));
    const pace = paceOf(entries, kindOf, currency, first, last);
    const daily = pace.map((amount, i) => amount - (pace[i - 1] ?? 0));
    let busiest: MonthReview["busiest"] = null;
    let run: MonthReview["run"] = null;
    for (let i = 0, start = -1; i < daily.length; i++) {
      const amount = daily[i]!;
      if (amount > 0) {
        if (busiest === null || amount > busiest.amount) busiest = { day: addDays(first, i), amount };
        start = -1;
        continue;
      }
      if (start < 0) start = i;
      if (run === null || i - start + 1 > run.days) run = { from: addDays(first, start), days: i - start + 1 };
    }
    const paid = seriesOf(charges.filter((c) => c.currency === currency), (account) => [reach.get(account)?.seen ?? last, last].sort()[0]!);
    return {
      currency,
      spending: totals.spending,
      income: totals.income,
      net: totals.net,
      ...(knows(currency, first, last) ? {} : { known: false as const }),
      before: (then[currency]?.spending ?? 0) > 0 ? then[currency]!.spending : null,
      standing: standingOf({ entries, kindOf }, currency, month, today, reach) ?? coverOf(store, reach, today, first, last, currency),
      shares,
      pace,
      previous: paceOf(entries, kindOf, currency, before, addDays(first, -1)),
      busiest,
      still: daily.filter((amount) => amount <= 0).length,
      // (a run of one day says nothing a count of days doesn't)
      run: run !== null && run.days >= 2 ? run : null,
      changes: found.filter((i): i is Change => (i.kind === "rise" || i.kind === "fall") && i.currency === currency),
      budgets: budgets.filter((p) => p.currency === currency),
      recurring: paid.length ? { count: paid.length, yearly: total(paid.map((r) => r.yearly)) } : null,
    };
  });
}

export { reviewDue } from "./reviewDue";

/** The months that can be reviewed: those gone by that have lines, the latest first. */
export function reviewable(store: Store, today: Day): string[] {
  const open = new Set(accounts(store).filter((a) => !a.closed).map((a) => a.id));
  const now = monthOf(today);
  return [...new Set(txns(store).filter((txn) => open.has(txn.account)).map((txn) => monthOf(txn.posted)))].filter((month) => month < now).sort().reverse();
}
