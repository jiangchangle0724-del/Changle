// 限时特价: a good's price for a while (Steve's "继续", 2026-12-02). From one moment to a later one, a
// month at most, buyers order it at its sale price, its price struck through beside it and the time
// left counting down; before and after, its price is its price. The server reckons what an order
// costs from the same rule, at the moment the order goes in.

export interface Sale {
  /** cents for one unit, under the good's price */
  price: number;
  /** when it starts and when it's over (ms) */
  from: number;
  until: number;
}

/** The longest a sale lasts: 31 days. */
export const SALE_MAX_MS = 31 * 86_400_000;

const whole = (v: unknown, min: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min;

/** A sale as the merchant's page sent it: null for none, undefined when it isn't one (no price, an end before its start, too long). */
export function readSale(raw: unknown): Sale | null | undefined {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const { price, from, until } = raw as Record<string, unknown>;
  if (!whole(price, 1) || !whole(from, 0) || !whole(until, 0) || until <= from || until - from > SALE_MAX_MS) return undefined;
  return { price, from, until };
}

type Priced = { price: number; sale: Sale | null };

/** On at this moment, and under the good's price. */
export const onSale = (item: Priced, now: number): boolean => item.sale !== null && item.sale.price < item.price && item.sale.from <= now && now < item.sale.until;

/** What one unit costs at this moment. */
export const priceAt = (item: Priced, now: number): number => (onSale(item, now) ? item.sale!.price : item.price);

/**
 * A good's price as buyers see it at this moment: on sale, the sale's price, with its price struck
 * through beside it; and its sale while it's to come or on (none once it's over, or one that isn't
 * under its price).
 */
export function pricedAt(item: Priced & { compareAt: number | null }, now: number): { price: number; compareAt: number | null; sale: Sale | null } {
  const sale = item.sale !== null && item.sale.price < item.price && now < item.sale.until ? item.sale : null;
  return sale && sale.from <= now ? { price: sale.price, compareAt: item.price, sale } : { price: item.price, compareAt: item.compareAt, sale };
}
