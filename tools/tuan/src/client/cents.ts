// An amount of money as it's typed, and as a field shows it: the merchant's pages.
import { MONEY_MAX } from "../engine/offer";
import { typedNumber } from "../engine/text";

/** "12", "12.5", "$12.50", "12,50", "1,200": cents. Null when it isn't an amount of money this takes. */
export function cents(text: string): number | null {
  const m = /^\$?\s*(\d{1,5})(?:\.(\d{1,2}))?$/.exec(typedNumber(text).replace(/,(?=\d{3}(?!\d))/g, "").replace(",", "."));
  if (!m) return null;
  const value = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return value <= MONEY_MAX ? value : null;
}
export const centsText = (value: number): string => (value % 100 === 0 ? String(value / 100) : (value / 100).toFixed(2));
