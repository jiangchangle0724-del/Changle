/**
 * A price tag as it is read off a photo (worker/aiTag.ts) and put on the shelf at /tools/price
 * (src/tools/price/scan.ts): the price, the size as it is typed there ("12×355" for a multipack), its
 * unit, and the currency when the tag says it.
 */
export type ReadTag = { price: string; qty: string; unit: string; cur?: string };

/** The units a size can be in: the ones the tool's keypad has. */
export const TAG_UNIT_IDS = ["g", "kg", "lb", "oz", "jin", "ml", "l", "floz", "gal", "each", "dozen"] as const;
export const TAG_CURRENCIES = ["CAD", "CNY", "USD", "HKD", "EUR", "GBP", "JPY", "KRW", "TWD", "SGD", "AUD"] as const;
/** The most tags taken off one photo. */
export const MOST_TAGS = 4;
/** The largest photo sent: a shelf seen from arm's length, 1600 pixels on its long side, is about a third of this. */
export const PHOTO_BYTES = 1_200_000;

/** A number as the tool writes it: no more than `places` after the point, no zeros left at the end of a size. */
const plain = (n: number, places: number) => (Number.isInteger(n) ? String(n) : n.toFixed(places));

/** One tag, if it makes sense: a price over nothing, a size, a unit we know, at most 200 in a pack. */
export function readTag(x: unknown): ReadTag | null {
  const o = (x ?? {}) as Record<string, unknown>;
  const { price, amount, count, unit, currency } = o;
  if (typeof price !== "number" || !(price > 0) || price > 99_999) return null;
  if (typeof amount !== "number" || !(amount > 0) || amount > 999_999) return null;
  if (!TAG_UNIT_IDS.includes(unit as (typeof TAG_UNIT_IDS)[number])) return null;
  const many = typeof count === "number" && Number.isInteger(count) && count > 1 && count <= 200 ? count : 1;
  const size = plain(amount, 3).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  if (Number(size) <= 0) return null;
  const cur = TAG_CURRENCIES.find((c) => c === currency);
  return { price: plain(price, 2), qty: many > 1 ? `${many}×${size}` : size, unit: unit as string, ...(cur ? { cur } : {}) };
}
