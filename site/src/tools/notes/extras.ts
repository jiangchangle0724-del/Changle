/**
 * What a price in Vancouver comes to at the till. British Columbia charges 5% GST and 7% PST on most
 * goods; food for people to eat, restaurant meals included, is exempt from PST, so a meal has the 5%
 * only (gov.bc.ca, PST exemptions and Small business guide to PST, checked 2026-12-22). A tip is
 * worked out on the price before tax.
 */
export const TAXES = [0, 5, 12] as const;
export const TIPS = [0, 15, 18, 20] as const;
export type Extras = { tax: (typeof TAXES)[number]; tip: (typeof TIPS)[number] };
export const NONE: Extras = { tax: 0, tip: 0 };

const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Each line of the bill, to the cent, and what they come to. */
export function bill(price: number, { tax, tip }: Extras) {
  const [t, p] = [cents((price * tax) / 100), cents((price * tip) / 100)];
  return { price, tax: t, tip: p, total: tax || tip ? cents(price + t + p) : price };
}
