/** Monthly amounts chosen by the person. Records are checked again after every merge. */
import type { Totals } from "../core/analytics";
import { addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { newId } from "../core/ids";
import { isMinor } from "../core/money";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf } from "./ledger";
import type { Changed } from "./transactions";

export { usualOf } from "./insights";
export type Budget = { id: string; category: string; currency: string; amount: number; made: string };
export type Progress = { category: string; currency: string; amount: number; spent: number; left: number; expected: number; state: "within" | "ahead" | "over" };
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
// Leave room for a later edit, as ledger.madeAt does for rules.
const timeOf = (v: Value): number => {
  if (typeof v.made !== "string") return -Infinity;
  const at = Date.parse(v.made);
  return Number.isFinite(at) && at <= 8.64e15 - 86_400_000 && new Date(at).toISOString() === v.made.replace(/(\d{2})Z$/, "$1.000Z") ? at : -Infinity;
};
function pairFits(store: Store, category: unknown, currency: unknown): boolean {
  return typeof category === "string" && typeof currency === "string"
    && bookOf(store).categories.some((c) => c.id === category && c.kind === "expense")
    && accounts(store).some((a) => !a.closed && a.currency === currency);
}
function valid(store: Store): Budget[] {
  return store.list("budget").filter((v) => pairFits(store, v.category, v.currency) && isMinor(v.amount) && v.amount > 0 && timeOf(v) !== -Infinity) as unknown as Budget[];
}
export function budgetsOf(store: Store): Budget[] {
  const chosen = new Map<string, Budget>();
  for (const b of valid(store).sort((a, b) => Date.parse(b.made) - Date.parse(a.made) || compare(a.id, b.id))) {
    const key = JSON.stringify([b.category, b.currency]);
    if (!chosen.has(key)) chosen.set(key, b);
  }
  return [...chosen.values()];
}
const outcome = (o: { ok: boolean; why?: string }): Changed => o.ok ? { ok: true } : { ok: false, why: o.why === "unknown" || o.why === "full" ? o.why : "invalid" };
export function setBudget(store: Store, b: { category: string; currency: string; amount: number }): Changed {
  if (!b || !pairFits(store, b.category, b.currency) || !isMinor(b.amount) || b.amount <= 0) return { ok: false, why: "invalid" };
  const pair = store.list("budget").filter((v) => v.category === b.category && v.currency === b.currency);
  const newest = pair.reduce((at, v) => Math.max(at, timeOf(v)), -Infinity);
  const made = new Date(Math.max(Date.now(), newest + 1)).toISOString();
  const kept = budgetsOf(store).find((v) => v.category === b.category && v.currency === b.currency);
  const fields = { category: b.category, currency: b.currency, amount: b.amount, made };
  const result = outcome(kept ? store.change(kept.id, fields) : store.add("budget", BOOK, { id: newId(), ...fields }));
  if (!result.ok) return result;
  for (const v of pair) if (v.id !== kept?.id) store.remove(v.id);
  return result;
}
export function removeBudget(store: Store, category: string, currency: string): Changed {
  if (!pairFits(store, category, currency)) return { ok: false, why: "invalid" };
  for (const v of store.list("budget")) if (v.category === category && v.currency === currency) {
    const result = outcome(store.remove(v.id));
    if (!result.ok) return result;
  }
  return { ok: true };
}
export function progressOf(budgets: readonly Budget[], totals: Readonly<Record<string, Totals>>, today: Day): Progress[] {
  const first = `${monthOf(today)}-01`, days = daysBetween(first, addMonths(first, 1));
  const order = { over: 0, ahead: 1, within: 2 };
  return budgets.map(({ category, currency, amount }): Progress => {
    const spent = Math.max(0, totals[currency]?.byCategory[category] ?? 0);
    const expected = Math.floor(amount * Number(today.slice(8, 10)) / days);
    return { category, currency, amount, spent, left: amount - spent, expected, state: spent > amount ? "over" : spent - expected >= amount / 10 ? "ahead" : "within" };
  }).sort((a, b) => order[a.state] - order[b.state] || b.spent / b.amount - a.spent / a.amount || compare(a.category, b.category) || compare(a.currency, b.currency));
}
