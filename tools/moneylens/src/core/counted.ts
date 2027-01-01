/** What one line adds to a figure of `summarize` (analytics.ts): for the lists behind the figures, which open later. */
import { summarize, type Entry } from "./analytics";
import type { CategoryKind } from "./classify";

/**
 * What one entry adds to a category's spending (`category` null: to what went out unsorted), exactly as `summarize`
 * counts it: its own split parts, nothing when it is a move, less for a refund. Null when it adds to none of it. The
 * lines behind a figure of the overview's "where the money went" are the ones this is not null for (`listed`).
 */
export function spentOn(e: Entry, category: string | null, kindOf: (id: string) => CategoryKind | undefined): number | null {
  if (category !== null && kindOf(category) !== "expense") return null;
  const totals = summarize([e], kindOf)[e.currency];
  const amount = totals === undefined ? undefined : category === null ? totals.unsortedOut : totals.byCategory[category];
  return amount === undefined || (category === null && amount === 0) ? null : amount;
}

/**
 * What one entry adds to income (category null: unsorted money in), with the same split, move and reversal rules
 * as summarize. Null means this entry does not contribute to that income figure.
 */
export function receivedFrom(e: Entry, category: string | null, kindOf: (id: string) => CategoryKind | undefined): number | null {
  if (category !== null && kindOf(category) !== "income") return null;
  const totals = summarize([e], kindOf)[e.currency];
  const amount = totals === undefined ? undefined : category === null ? totals.unsortedIn : totals.byCategory[category];
  return amount === undefined || (category === null && amount === 0) ? null : amount;
}
