/**
 * Budgets: an amount the person sets for an expense category for a month, in one currency, and how much of it this
 * month has used (budgetset.ts sets them). Records are checked again every time they are read (another device, or
 * another version of the app, may have written them), as ledger.ts does: one that is not what it should be is left out,
 * not trusted.
 */
import type { Totals } from "../core/analytics";
import { addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { isMinor } from "../core/money";
import type { Store } from "../vault/sync";
import { accounts, bookOf } from "./ledger";
import { inOne, moneyOf, oneOf, rawOf } from "./onemoney";

export type Budget = { id: string; category: string; currency: string; amount: number; made: string };
export type Progress = {
  category: string; currency: string; amount: number;
  /** This month's spending in the category, as summarize counts it, never below 0. */
  spent: number;
  /** amount - spent: below 0 when over. */
  left: number;
  /** The part of the amount for the days gone, today included, rounded down. */
  expected: number;
  state: "within" | "ahead" | "over";
};

export const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** A record's time, or NaN when it is not a time as `toISOString` writes one (seconds, or milliseconds too). */
export function timeOf(made: unknown): number {
  if (typeof made !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(made)) return NaN;
  return Date.parse(made);
}

/** What a budget's category and currency may be: an expense category of the book, the currency of an open account. */
export function fitting(store: Store): (category: unknown, currency: unknown) => boolean {
  const expense = new Set(bookOf(store).categories.filter((c) => c.kind === "expense").map((c) => c.id));
  // (and the one the sums are told in, whether or not an account is in it: onemoney.ts)
  const held = new Set([...accounts(store).filter((a) => !a.closed).map((a) => a.currency), ...(oneOf(inOne(store)) ? [moneyOf(rawOf(store)).main] : [])]);
  return (category, currency) => typeof category === "string" && typeof currency === "string" && expense.has(category) && held.has(currency);
}
export const amountFits = (amount: unknown): amount is number => isMinor(amount) && amount > 0;

/** The budgets that count: those that fit, one per category and currency (the newest; the same time, the smaller id). */
export function budgetsOf(store: Store): Budget[] {
  const fits = fitting(store);
  const kept = store.list("budget").filter((v) => fits(v.category, v.currency) && amountFits(v.amount) && !Number.isNaN(timeOf(v.made))) as unknown as Budget[];
  const chosen = new Map<string, Budget>();
  for (const b of kept.sort((a, b) => timeOf(b.made) - timeOf(a.made) || compare(a.id, b.id))) {
    const key = JSON.stringify([b.category, b.currency]);
    if (!chosen.has(key)) chosen.set(key, b);
  }
  return [...chosen.values()];
}

/**
 * How much of each budget the month `today` is in has used, from that month's totals up to `today` (`summarize`, as
 * the dashboard makes them: the same amounts its ring shows). Over first, then ahead, then within; in each the
 * largest share used first; then by category and currency.
 */
export function progressOf(budgets: readonly Budget[], totals: Readonly<Record<string, Totals>>, today: Day): Progress[] {
  const first = `${monthOf(today)}-01`;
  const days = daysBetween(first, addMonths(first, 1));
  const day = daysBetween(first, today) + 1;
  const order = { over: 0, ahead: 1, within: 2 } as const;
  return budgets.map(({ category, currency, amount }): Progress => {
    const spent = Math.max(0, totals[currency]?.byCategory[category] ?? 0);
    const expected = Math.floor((amount * day) / days);
    const state = spent > amount ? "over" : (spent - expected) * 10 >= amount ? "ahead" : "within";
    return { category, currency, amount, spent, left: amount - spent, expected, state };
  }).sort((a, b) => order[a.state] - order[b.state] || b.spent / b.amount - a.spent / a.amount || compare(a.category, b.category) || compare(a.currency, b.currency));
}
