/** Setting a savings goal, changing it and removing it, and one to start from (goals.ts reads them). */
import { isDay, type Day } from "../core/dates";
import { isId, newId } from "../core/ids";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { goalAccounts, nameOf, targetFits, timeOf } from "./goals";
import { usualKnown, usualOf } from "./insightBasics";
import { BOOK } from "./ledger";
import { goalStep, rounded } from "./steps";
import type { Changed } from "./transactions";

/** What the person gives to add a goal, or to change the one with `id`. `by`: null or left out for none. */
export type GoalInput = { id?: string; name: string; target: number; account: string; by?: Day | null };

/** The latest time a goal is given: the last of the year 9999, the last a time in this form can say (as budgets.ts). */
const LATEST = Date.UTC(9999, 11, 31, 23, 59, 59, 999);
const outcome = (o: { ok: boolean; why?: string }): Changed => (o.ok ? { ok: true } : { ok: false, why: o.why === "unknown" || o.why === "full" ? o.why : "invalid" });

/**
 * Adds a goal, or changes the one with `id` (its time of making stays, so it keeps its place). A new goal's time is now,
 * or just after the newest goal's, whichever is later: a device whose clock is behind still puts it last, where the
 * person sees it appear. Wrong input: `invalid`, an `id` no goal has: `unknown`; nothing written either way.
 */
export function setGoal(store: Store, goal: GoalInput): Changed {
  if (typeof goal !== "object" || goal === null) return { ok: false, why: "invalid" };
  const name = nameOf(goal.name);
  const by = goal.by ?? undefined;
  if (name === null || !targetFits(goal.target) || !goalAccounts(store).some((a) => a.id === goal.account) || (by !== undefined && !isDay(by))) return { ok: false, why: "invalid" };
  const fields = { name, target: goal.target, account: goal.account, by };
  if (goal.id !== undefined) {
    if (!isId(goal.id)) return { ok: false, why: "invalid" };
    const held = store.list("goal").find((v) => v.id === goal.id);
    if (!held) return { ok: false, why: "unknown" };
    // (a record whose time is not one gets one: else it would still not count once changed)
    const made = Number.isNaN(timeOf(held.made)) ? new Date(Math.min(LATEST, Date.now())).toISOString() : undefined;
    return outcome(store.change(goal.id, { ...fields, ...(made ? { made } : {}) }));
  }
  const newest = Math.max(-Infinity, ...store.list("goal").map((v) => timeOf(v.made)).filter((at) => !Number.isNaN(at)));
  const made = new Date(Math.min(LATEST, Math.max(Date.now(), newest + 1))).toISOString();
  const value: Value = { id: newId(), name, target: goal.target, account: goal.account, ...(by !== undefined ? { by } : {}), made };
  return outcome(store.add("goal", BOOK, value));
}

/** Removes the goal with this id, whether or not it counts. */
export function removeGoal(store: Store, id: string): Changed {
  if (!isId(id)) return { ok: false, why: "invalid" };
  if (!store.list("goal").some((v) => v.id === id)) return { ok: false, why: "unknown" };
  return outcome(store.remove(id));
}

/** What is usually spent in a month, in one currency, and three months of it in round figures: a first goal, for a
 * month with no pay or a bill nobody saw coming. Null while there is too little to say what is usual (`usualKnown`). */
export function cushionOf(store: Store, today: Day, currency: string): { month: number; amount: number } | null {
  if (!usualKnown(store, today, currency)) return null;
  const month = usualOf(store, today).filter((u) => u.currency === currency).reduce((sum, u) => sum + u.amount, 0);
  return month > 0 ? { month, amount: rounded(month * 3, currency, goalStep) } : null;
}
