/**
 * Budgets: an amount the person sets for an expense category for a month, in one currency, and how much of it this
 * month has used. Records are checked again every time they are read (another device, or another version of the app,
 * may have written them), as ledger.ts does: one that is not what it should be is left out, not trusted.
 */
import type { Totals } from "../core/analytics";
import { addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { newId } from "../core/ids";
import { isMinor } from "../core/money";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf } from "./ledger";
import { usualKnown, usualOf, usualSpan, type Usual } from "./insightBasics";
import { rounded } from "./steps";
import { inOne, moneyOf, oneOf, rawOf } from "./onemoney";
import type { Changed } from "./transactions";

export { usualOf, usualSpan, type Usual };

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

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** The latest time a budget is given: the last of the year 9999, the last a time in this form can say. */
const LATEST = Date.UTC(9999, 11, 31, 23, 59, 59, 999);
/** A record's time, or NaN when it is not a time as `toISOString` writes one (seconds, or milliseconds too). */
function timeOf(made: unknown): number {
  if (typeof made !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(made)) return NaN;
  return Date.parse(made);
}

/** What a budget's category and currency may be: an expense category of the book, the currency of an open account. */
function fitting(store: Store): (category: unknown, currency: unknown) => boolean {
  const expense = new Set(bookOf(store).categories.filter((c) => c.kind === "expense").map((c) => c.id));
  // (and the one the sums are told in, whether or not an account is in it: onemoney.ts)
  const held = new Set([...accounts(store).filter((a) => !a.closed).map((a) => a.currency), ...(oneOf(inOne(store)) ? [moneyOf(rawOf(store)).main] : [])]);
  return (category, currency) => typeof category === "string" && typeof currency === "string" && expense.has(category) && held.has(currency);
}
const amountFits = (amount: unknown): amount is number => isMinor(amount) && amount > 0;
const ofPair = (category: string, currency: string) => (v: Value): boolean => v.category === category && v.currency === currency;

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

const outcome = (o: { ok: boolean; why?: string }): Changed => (o.ok ? { ok: true } : { ok: false, why: o.why === "unknown" || o.why === "full" ? o.why : "invalid" });

/**
 * Sets a category's amount for a month in one currency: changes the budget that counts for that pair, or adds one. Its
 * time is now, or just after the newest for the pair, whichever is later: a device whose clock is behind still makes
 * the newest change (as rules do), so it is the one that counts. Another record for the pair (two devices may each have
 * added one) is left as it is: it no longer counts, and removing it here could, with two devices doing this at once,
 * remove the one the other device had just changed (the second model's review, finding 6). `removeBudget` takes them all.
 */
export function setBudget(store: Store, b: { category: string; currency: string; amount: number }): Changed {
  if (typeof b !== "object" || b === null || !fitting(store)(b.category, b.currency) || !amountFits(b.amount)) return { ok: false, why: "invalid" };
  const pair = store.list("budget").filter(ofPair(b.category, b.currency));
  const newest = Math.max(-Infinity, ...pair.map((v) => timeOf(v.made)).filter((at) => !Number.isNaN(at)));
  const made = new Date(Math.min(LATEST, Math.max(Date.now(), newest + 1))).toISOString();
  const counted = budgetsOf(store).find((v) => v.category === b.category && v.currency === b.currency);
  const fields = { category: b.category, currency: b.currency, amount: b.amount, made };
  return outcome(counted ? store.change(counted.id, fields) : store.add("budget", BOOK, { id: newId(), ...fields }));
}

/**
 * A first set of budgets, from what is usually spent (`usualOf`): each category that makes a fiftieth of it or more,
 * at its average rounded up, largest first. The small change of a dozen other categories is left alone: a budget for
 * it would only be one more bar to read. Categories that have a budget keep theirs. None while one of the months has no
 * lines yet, its averages would be too low to live by; and none from a single month (`usualKnown`).
 */
export function firstBudgets(store: Store, usual: readonly Usual[], currency: string, today: Day): Usual[] {
  if (!usualKnown(store, today, currency)) return [];
  const set = new Set(budgetsOf(store).filter((b) => b.currency === currency).map((b) => b.category));
  const mine = usual.filter((u) => u.currency === currency), whole = mine.reduce((sum, u) => sum + u.amount, 0);
  return mine.filter((u) => u.amount * 50 >= whole && !set.has(u.category))
    .map((u) => ({ ...u, amount: rounded(u.amount, currency) }))
    .sort((a, b) => b.amount - a.amount || compare(a.category, b.category));
}

/** Removes a category's budget in one currency: every record for that pair. */
export function removeBudget(store: Store, category: string, currency: string): Changed {
  if (!fitting(store)(category, currency)) return { ok: false, why: "invalid" };
  // (one set in a currency that is told in this one would take its place: it goes too)
  const one = oneOf(inOne(store)), told = one?.main === currency ? one.others : null;
  const pair = store.list("budget").filter((v) => ofPair(category, currency)(v) || (v.category === category && told?.has(v.currency as string) === true));
  if (!pair.length) return { ok: false, why: "unknown" };
  for (const v of pair) {
    const result = outcome(store.remove(v.id));
    if (!result.ok) return result;
  }
  return { ok: true };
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
