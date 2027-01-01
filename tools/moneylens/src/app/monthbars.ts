/** Each month as one bar of its categories (ui/Bloom.tsx). Apart from month.ts, which the first screen needs. */
import type { MonthSum } from "./month";
import type { Share } from "./overview";

/** The categories the bars name in colour: the largest over all the months shown. The rest are drawn as one. */
export function namedOf(months: readonly MonthSum[], most = 5): (string | null)[] {
  const sums = new Map<string | null, number>();
  for (const m of months) for (const s of m.shares) if (s.amount > 0) sums.set(s.category, (sums.get(s.category) ?? 0) + s.amount);
  return [...sums].sort((a, b) => b[1] - a[1] || (a[0] ?? "").localeCompare(b[0] ?? "")).slice(0, most).map(([category]) => category);
}

/**
 * One month's bar, from the bottom up: the named categories in their fixed order, then the rest as one (`rest`). A
 * named one under `least` is too thin to be seen for what it is, and goes with the rest.
 */
export function stackOf(shares: readonly Share[], named: readonly (string | null)[], least = 0): { category: string | null; amount: number; rest?: true }[] {
  const by = new Map(shares.filter((s) => s.amount > 0).map((s) => [s.category, s.amount]));
  const out: { category: string | null; amount: number; rest?: true }[] = [];
  for (const category of named) {
    const amount = by.get(category);
    if (!amount || amount < least) continue;
    out.push({ category, amount });
    by.delete(category);
  }
  const rest = [...by.values()].reduce((sum, n) => sum + n, 0);
  return rest > 0 ? [...out, { category: null, amount: rest, rest: true }] : out;
}
