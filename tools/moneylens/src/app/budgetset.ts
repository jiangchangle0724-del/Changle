/** Setting a budget, removing it, and a first set of them to start from (budgets.ts reads them). */
import type { Day } from "../core/dates";
import { newId } from "../core/ids";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { usualKnown, type Usual } from "./average";
import { amountFits, budgetsOf, compare, fitting, timeOf } from "./budgets";
import { BOOK } from "./ledger";
import { inOne, oneOf } from "./onemoney";
import { rounded } from "./steps";
import type { Changed } from "./transactions";

/** The latest time a budget is given: the last of the year 9999, the last a time in this form can say. */
const LATEST = Date.UTC(9999, 11, 31, 23, 59, 59, 999);
const ofPair = (category: string, currency: string) => (v: Value): boolean => v.category === category && v.currency === currency;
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
