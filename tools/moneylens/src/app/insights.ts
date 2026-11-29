/** Descriptions of the person's own past. No recommendations or currency conversion. */
import { summarize, type Totals } from "../core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../core/dates";
import { exponentOf, total } from "../core/money";
import { findRecurring } from "../core/recurring";
import type { Store } from "../vault/sync";
import { overviewData } from "./overview";

/** Shared three-month average: refunds and moves retain summarize's meaning. */
export function usualAmount(sum: number): number { return Math.round(sum / 3); }
export type Usual = { category: string; currency: string; amount: number };
/** The three complete calendar months before this one, including months with no lines. */
export function usualOf(store: Store, today: Day): Usual[] {
  const first = `${monthOf(today)}-01`;
  const { entries, kindOf } = overviewData(store, { from: addMonths(first, -3), to: addDays(first, -1), asOf: today });
  const whole = summarize(entries, kindOf);
  // (more refunds than spending, or a unit that rounds to nothing: no usual then, as no budget can be that amount)
  return Object.entries(whole).flatMap(([currency, totals]) => Object.entries(totals.byCategory)
    .filter(([category]) => kindOf(category) === "expense")
    .map(([category, sum]) => ({ category, currency, amount: usualAmount(sum) }))
    .filter((usual) => usual.amount > 0));
}

export type Insight =
  | { kind: "over"; month: string; currency: string; by: number }
  | { kind: "under"; month: string; currency: string; by: number }
  | { kind: "rise"; category: string; currency: string; now: number; usual: number }
  | { kind: "fall"; category: string; currency: string; now: number; usual: number }
  | { kind: "kept"; currency: string; share: number; months: number }
  | { kind: "recurring"; currency: string; yearly: number; count: number };

/** `share` is a percentage. Three whole months precede today; category comparisons use only
 * their first N days (or their last day when shorter). Average amounts round to the nearest
 * smallest unit only for display: the thresholds use the exact three-month sum. */
export function insightsOf(store: Store, today: Day): Insight[] {
  const first = `${monthOf(today)}-01`;
  const prior = [1, 2, 3].map((n) => addMonths(first, -n));
  const { entries, charges, kindOf } = overviewData(store, { from: addMonths(first, -14), to: today, asOf: today });
  if (!entries.length) return [];
  const current = summarize(entries, kindOf, { from: first, to: today });
  const previous = prior.map((from, i) => summarize(entries, kindOf, { from, to: addMonths(today, -(i + 1)) }));
  const whole = summarize(entries, kindOf, { from: prior[2]!, to: addDays(first, -1) });
  const currencies = [...new Set(entries.map((e) => e.currency))].sort();
  const balance: Insight[] = [], changes: { insight: Insight; difference: number }[] = [], kept: Insight[] = [], recurring: Insight[] = [];
  const spending = (t: Totals | undefined, category: string): number => t?.byCategory[category] ?? 0;
  for (const currency of currencies) {
    const now = current[currency];
    if (now && now.net !== 0) balance.push({ kind: now.net < 0 ? "over" : "under", month: monthOf(today), currency, by: Math.abs(now.net) });
    const categories = new Set([...(Object.keys(now?.byCategory ?? {})), ...previous.flatMap((p) => Object.keys(p[currency]?.byCategory ?? {}))]);
    for (const category of categories) {
      if (kindOf(category) !== "expense") continue;
      const amount = spending(now, category);
      const sum = total(previous.map((p) => spending(p[currency], category)));
      const difference = amount * 3 - sum;
      // No invented percentage for a category with no positive usual amount, or net refunds.
      if (sum <= 0 || amount < 0 || Math.abs(difference) * 4 < sum || Math.abs(difference) < 3 * 50 * 10 ** exponentOf(currency)) continue;
      changes.push({ insight: { kind: difference > 0 ? "rise" : "fall", category, currency, now: amount, usual: usualAmount(sum) }, difference: Math.abs(difference) });
    }
    const history = whole[currency];
    if (history && history.income > 0 && history.net >= 0) kept.push({ kind: "kept", currency, share: history.net / history.income * 100, months: 3 });
    const found = findRecurring(charges.filter((c) => c.currency === currency), today).filter((r) => r.active);
    if (found.length) recurring.push({ kind: "recurring", currency, yearly: total(found.map((r) => r.yearly)), count: found.length });
  }
  changes.sort((a, b) => b.difference - a.difference || a.insight.currency.localeCompare(b.insight.currency) || ("category" in a.insight && "category" in b.insight ? a.insight.category.localeCompare(b.insight.category) : 0));
  return [...balance, ...changes.slice(0, 2).map((c) => c.insight), ...kept, ...recurring];
}
