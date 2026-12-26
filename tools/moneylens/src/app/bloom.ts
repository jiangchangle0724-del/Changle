/**
 * A month's money as a flower (Steve, 25 December 2026: 「你能做出的最惊艳的产品」). In Chinese 花 is to spend, and a
 * flower: a petal is so much that was spent, in its category's colour, and a seed at the flower's heart is so much that
 * was kept. 心里有数: there is a number in the heart. It is a chart that can be counted, not an ornament: one petal is
 * worth the same in every month it stands beside, and there are as many as the money comes to.
 */
import type { MonthSum } from "./month";

/** `worth`: what one petal, and one seed, is (in the currency's smallest unit). */
export type Bloom = {
  month: string;
  worth: number;
  /** From the outside of the flower in: the largest category first. Each with how many petals it has. */
  parts: { category: string | null; amount: number; petals: number }[];
  petals: number;
  seeds: number;
  /** What came in is in the records, so that what was kept can be said. Without it the heart stays shut. */
  known: boolean;
};

/** The most petals a flower has, and seeds: past this they can no longer be told apart on a phone. */
export const MOST_PETALS = 90, MOST_SEEDS = 120;
const spent = (m: Pick<MonthSum, "shares">): number => m.shares.reduce((sum, s) => sum + Math.max(0, s.amount), 0);

/** What a petal is worth for these months: a round amount (1, 2 or 5 and noughts), the least that the fullest of them has room for. */
export function worthOf(months: readonly Pick<MonthSum, "shares" | "net" | "income">[], least = 100): number {
  const need = Math.max(least, ...months.map((m) => Math.max(spent(m) / MOST_PETALS, m.income > 0 ? m.net / MOST_SEEDS : 0)));
  for (let ten = least; ; ten *= 10) for (const step of [1, 2, 5]) if (ten * step >= need) return ten * step;
}

/**
 * The flower of one month. The petals come to the whole month (rounded once), and are shared among the categories so
 * that they add up: each gets its whole petals, and those left go where most of one is left over. Money spent at all
 * is a petal at least; a category too small for one has none.
 */
export function bloomOf(month: MonthSum, worth: number): Bloom {
  const rows = month.shares.filter((s) => s.amount > 0), total = spent(month);
  const petals = total > 0 ? Math.min(MOST_PETALS * 2, Math.max(1, Math.round(total / worth))) : 0;
  const parts = rows.map(({ category, amount }) => ({ category, amount, petals: total ? Math.floor(amount / total * petals) : 0 }));
  const over = parts.map((p, i) => ({ i, left: p.amount / total * petals - p.petals })).sort((a, b) => b.left - a.left || a.i - b.i);
  for (let n = petals - parts.reduce((sum, p) => sum + p.petals, 0), k = 0; n > 0; n--, k++) parts[over[k % over.length]!.i]!.petals++;
  const known = month.income > 0;
  return { month: month.month, worth, parts, petals, seeds: known ? Math.min(MOST_SEEDS, Math.max(0, Math.round(month.net / worth))) : 0, known };
}
