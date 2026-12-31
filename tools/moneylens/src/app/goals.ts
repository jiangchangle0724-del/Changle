/**
 * Savings goals: an amount the person wants one account to reach, by a day or not, and how far the account has come.
 * How far is the account's own balance at the end of its latest statement that states one; nothing here advises.
 * Records are checked again every time they are read (another device, or another version of the app, may have written
 * them), as ledger.ts and budgets.ts do: one that does not fit is left out, not trusted.
 * (Setting one, changing it and removing it: goalset.ts, which only the goals' own screen needs.)
 */
import { addDays, addMonths, isDay, monthOf, type Day } from "../core/dates";
import type { Account } from "../core/model";
import { isMinor } from "../core/money";
import { tidy } from "../core/text";
import type { Store } from "../vault/sync";
import { accounts, imports } from "./ledger";

/** A goal as it counts. `currency` is not kept in the record: it is the account's, read each time. */
export type Goal = { id: string; name: string; target: number; account: string; by?: Day; made: string; currency: string };

export type GoalProgress = { currency: string; target: number } & (
  /** The account has no statement that states a balance yet. */
  | { state: "none" }
  /** `reached`: the balance is the target or more (`left` 0). `open`: not reached, no day. */
  | { state: "reached" | "open"; saved: number; asOf: Day; left: number }
  /** Not reached, and its day is on or before the statement's end, or before today. */
  | { state: "past"; saved: number; asOf: Day; left: number; by: Day }
  /** Not reached, its day still to come: `months` from the statement's end to it (a part month counts as one). */
  | { state: "plan"; saved: number; asOf: Day; left: number; by: Day; months: number; perMonth: number }
);

/** The longest a name may be, in characters, once trimmed. */
export const NAME_MAX = 60;

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** A record's time, or NaN when it is not a time as `toISOString` writes one (seconds, or milliseconds too). */
export function timeOf(made: unknown): number {
  if (typeof made !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(made)) return NaN;
  return Date.parse(made);
}

/**
 * A name that fits: text that is 1 to 60 characters (not UTF-16 units) once tidied (spaces trimmed and run together,
 * control and direction marks out, as a merchant's name is). The tidied name, or null.
 */
export function nameOf(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const trimmed = tidy(name, Infinity);
  const length = Array.from(trimmed).length;
  return length >= 1 && length <= NAME_MAX ? trimmed : null;
}
export const targetFits = (target: unknown): target is number => isMinor(target) && target > 0;
/** The accounts a goal can be in: not closed, and neither a credit card nor cash or a payment app, whose balance no statement says. */
export const goalAccounts = (store: Store): Account[] => accounts(store).filter((a) => !a.closed && a.kind !== "credit" && !a.wallet);

/** The goals that count, in the order they were made (the same time: by id). */
export function goalsOf(store: Store): Goal[] {
  const held = new Map(goalAccounts(store).map((a) => [a.id, a]));
  const kept: Goal[] = [];
  for (const v of store.list("goal")) {
    const name = nameOf(v.name), account = typeof v.account === "string" ? held.get(v.account) : undefined;
    if (name === null || !account || !targetFits(v.target) || Number.isNaN(timeOf(v.made))) continue;
    if (v.by !== undefined && !isDay(v.by)) continue;
    kept.push({ id: v.id, name, target: v.target, account: account.id, ...(v.by !== undefined ? { by: v.by as Day } : {}), made: v.made as string, currency: account.currency });
  }
  return kept.sort((a, b) => timeOf(a.made) - timeOf(b.made) || compare(a.id, b.id));
}

/** The last day of a day's month. */
const lastOf = (day: Day): Day => addDays(addMonths(`${monthOf(day)}-01`, 1), -1);

/**
 * The months from `from` to `to`, a part month counting as one: the fewest `n` (at least 1) such that `n` months after
 * `from` is `to` or later. From the last day of a month, a month later is the last day of the next one (February 28,
 * then March 31): else a month-end statement would count a month too many.
 */
export function monthsBetween(from: Day, to: Day): number {
  const end = from === lastOf(from);
  const at = (n: number): Day => (end ? lastOf(addMonths(from, n)) : addMonths(from, n));
  const apart = (Number(to.slice(0, 4)) * 12 + Number(to.slice(5, 7))) - (Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)));
  let n = Math.max(1, apart - 1);
  while (at(n) < to) n++;
  return n;
}

/**
 * How far a goal's account has come. `saved` is the account's balance at the end of its latest statement that states
 * one: among the account's imports with a `closing`, the one with the latest `to` (the same `to`: the one saved last,
 * then by id). `asOf` is that `to`.
 */
export function progressOf(goal: Goal, store: Store, today: Day): GoalProgress {
  const base = { currency: goal.currency, target: goal.target };
  const latest = imports(store)
    .filter((i) => i.account === goal.account && isMinor(i.closing) && isDay(i.to))
    .sort((a, b) => compare(b.to!, a.to!) || compare(b.at, a.at) || compare(b.id, a.id))[0];
  if (!latest) return { ...base, state: "none" };
  const saved = latest.closing!, asOf = latest.to!;
  const left = Math.max(0, goal.target - saved);
  if (left === 0) return { ...base, state: "reached", saved, asOf, left };
  if (goal.by === undefined) return { ...base, state: "open", saved, asOf, left };
  const by = goal.by;
  if (by <= asOf || by < today) return { ...base, state: "past", saved, asOf, left, by };
  const months = monthsBetween(asOf, by);
  return { ...base, state: "plan", saved, asOf, left, by, months, perMonth: Math.ceil(left / months) };
}
