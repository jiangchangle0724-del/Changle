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
const came = (m: Pick<MonthSum, "income" | "known">): boolean => m.income > 0 && m.known !== false;

/** What a petal is worth for these months: a round amount (1, 2, 5 or 25, and noughts), the least that the fullest of them has room for. */
export function worthOf(months: readonly Pick<MonthSum, "shares" | "net" | "income" | "known">[], least = 100): number {
  const need = Math.max(least, ...months.map((m) => Math.max(spent(m) / MOST_PETALS, came(m) ? m.net / MOST_SEEDS : 0)));
  for (let ten = least; ; ten *= 10) for (const step of ten > least ? [1, 2, 2.5, 5] : [1, 2, 5]) if (ten * step >= need) return ten * step;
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
  const known = came(month);
  return { month: month.month, worth, parts, petals, seeds: known ? Math.min(MOST_SEEDS, Math.max(0, Math.round(month.net / worth))) : 0, known };
}

/** The petals of what was spent, from the outside in, each its category's: for a flower that stands by itself. */
export function spentPetals(shares: MonthSum["shares"]): (string | null)[] {
  const all = { month: "", spending: 0, income: 0, net: 0, lines: 0, shares };
  return bloomOf(all, worthOf([all])).parts.flatMap(({ category, petals }) => Array<string | null>(petals).fill(category));
}

/** The most petals, and the fewest, of a flower whose petals are lines. */
const MOST_LINES = 72, FEW = 8;
/**
 * Lines as petals, from the outside in: the first of them at the heart. Where there are only a few, each has several;
 * where there are more than can be told apart, a petal is that of one in so many.
 */
export function linePetals(lines: readonly (string | null)[]): (string | null)[] {
  const n = lines.length, petals = n > MOST_LINES ? MOST_LINES : n && n * Math.ceil(FEW / n);
  return Array.from({ length: petals }, (_, i) => lines[Math.floor((petals - 1 - i) * n / petals)]!);
}

/**
 * The year's flower, and which of its months each petal is from: a category's petals go to the months as its money did,
 * so that the same petals make the months' flowers and the year's. In the order the year's flower has them.
 */
export function yearBloom(year: MonthSum, months: readonly MonthSum[], worth: number): { bloom: Bloom; from: number[] } {
  const bloom = bloomOf(year, worth), from: number[] = [];
  for (const { category, petals } of bloom.parts) {
    const each = months.map((m) => Math.max(0, m.shares.find((s) => s.category === category)?.amount ?? 0)), sum = each.reduce((a, b) => a + b, 0);
    const got = each.map((n) => (sum ? Math.floor(n / sum * petals) : 0));
    const over = each.map((n, i) => ({ i, left: sum ? n / sum * petals - got[i]! : 0 })).sort((a, b) => b.left - a.left || a.i - b.i);
    for (let n = petals - got.reduce((a, b) => a + b, 0), k = 0; n > 0; n--, k++) got[over[k % over.length]!.i]!++;
    // (dealt round, so that neighbours in the flower come from different months)
    for (let n = petals; n > 0; ) got.forEach((left, i) => { if (left > 0) (got[i] = left - 1), n--, from.push(i); });
  }
  return { bloom, from };
}
