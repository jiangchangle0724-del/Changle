// 一起涨价或降价 (T194): a price so many percent up or down, rounded the way it's written: $22 stays in whole and half
// dollars, $8.99 still ends in a nine. For the editor's one list of every price (ui/Editor.tsx). Pure.
import { MONEY_MAX } from "./offer";

/** How far apart prices of about this much are usually written, in cents. */
const usual = (price: number): number => (price < 100 ? 5 : price < 500 ? 10 : price < 1_500 ? 25 : price < 5_000 ? 50 : 100);

/** `price` in cents, `percent` up, or down where it's below nothing. As it was where that comes to less than a nickel. */
export function raised(price: number, percent: number): number {
  const wanted = price * (1 + percent / 100);
  // ($8.99, $12.95, $7.48: what it ends with stays)
  const ends = price % 10 >= 8 || price % 50 === 45;
  const written = ends ? (price < 5_000 ? 50 : 100) : ([100, 50, 25, 10, 5].find((step) => step <= usual(price) && price % step === 0) ?? 1);
  for (const step of [written, ends ? 10 : 5]) {
    const off = ends ? price % step : 0;
    const to = Math.round((wanted - off) / step) * step + off;
    // (so little that it would be the same price again: in smaller steps)
    if (to !== price && to > 0) return Math.min(to, MONEY_MAX);
  }
  return price;
}
/** The most a shop would put its prices up or down in one go. */
export const RAISE_MOST = 90;
/** "5", "+5", "-10%", "７.5": so many percent; null for anything else, or nothing. */
export function percentIn(typed: string): number | null {
  const m = /^([+＋\-−－]?) ?(\d{1,2}(?:\.\d)?) ?[%％]?$/.exec(typed.normalize("NFKC").trim());
  const by = m ? Number(m[2]) * (/[-−]/.test(m[1]) ? -1 : 1) : 0;
  return by && Math.abs(by) <= RAISE_MOST ? by : null;
}
