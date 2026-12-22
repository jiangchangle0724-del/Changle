/**
 * The categories a person's lines fall into most, for money going out or coming in: shown first wherever a category is
 * chosen, so that the likely ones are always in sight and always in the same place. Where little is filed yet, the rest
 * is filled in the order they are offered: that direction's own kind first.
 */
import type { Category, CategoryKind } from "../core/classify";
import type { Store } from "../vault/sync";
import { bookOf } from "./ledger";

/** The kinds of category, in the order they are offered: money out is most likely spending, money in most likely income. */
const ORDER: Record<"out" | "in", readonly CategoryKind[]> = { out: ["expense", "transfer", "income"], in: ["income", "transfer", "expense"] };

/** More than any screen shows at first (CategoryPick.tsx). */
const MOST = 9;

/** `amount`: of the line a category is wanted for; only its sign counts. `most`: how many there is room for. */
export function usualCategories(filed: Iterable<{ amount: number; category: string | null }>, categories: readonly Category[], amount: number, most: number): string[] {
  // (an income category on a line going out is a correction, a pay taken back: never what the next one is likely to be;
  // money in is often a refund, which spending's categories are right for)
  const out = amount < 0, shown = categories.filter((c) => !c.hidden), known = new Set(shown.filter((c) => !out || c.kind !== "income").map((c) => c.id));
  const times = new Map<string, number>();
  for (const line of filed) {
    if (line.category === null || line.amount < 0 !== out || !known.has(line.category)) continue;
    times.set(line.category, (times.get(line.category) ?? 0) + 1);
  }
  const place = new Map(shown.map((c, i) => [c.id, i]));
  const used = [...times].sort((a, b) => b[1] - a[1] || place.get(a[0])! - place.get(b[0])!).map(([id]) => id);
  const rest = ORDER[out ? "out" : "in"].flatMap((kind) => shown.filter((c) => c.kind === kind && !times.has(c.id)).map((c) => c.id));
  return [...used, ...rest].slice(0, most);
}

/** The first ones each way, for a screen that files lines: worked out once as it opens, so that nothing changes places. */
export type Usual = { in: string[]; out: string[] };
export function usualOf(lines: readonly { txn: { amount: number }; classified: { category: string | null } }[], categories: readonly Category[]): Usual {
  const filed = lines.map((l) => ({ amount: l.txn.amount, category: l.classified.category }));
  return { out: usualCategories(filed, categories, -1, MOST), in: usualCategories(filed, categories, 1, MOST) };
}

/**
 * The categories offered for a line of `amount` (smallest units; below zero is money out), in groups by kind, the
 * likeliest kind first; each group in the book's order. A hidden category is not offered, and an empty group is left out.
 */
export function offeredFor(store: Store, amount: number): { kind: CategoryKind; categories: Category[] }[] {
  const shown = bookOf(store).categories.filter((c) => !c.hidden);
  return ORDER[amount < 0 ? "out" : "in"].map((kind) => ({ kind, categories: shown.filter((c) => c.kind === kind) })).filter((group) => group.categories.length > 0);
}
