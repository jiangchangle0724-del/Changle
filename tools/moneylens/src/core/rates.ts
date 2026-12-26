/**
 * What other currencies are worth, day by day (Steve, 24 December 2026: "记得需要转换汇率"). The figures are the Bank of
 * Canada's daily average rates, how many Canadian dollars one of each currency is, one for each business day since
 * January 2017. The server hands them out a year at a time (src/server/rates.ts); here they are checked again, looked
 * up by day, and an amount is told in another currency.
 *
 * What comes out is what an amount was worth, not what a bank took for it: nobody pays the average rate. It is for the
 * sums and never kept: a line stays as its statement has it, in its own currency (ACC-1, ACC-6).
 */
import { isDay, type Day } from "./dates";
import { exponentOf, isMinor } from "./money";

/** The currencies there are rates for, besides the Canadian dollar they are all told in. */
export const RATED = ["AUD", "CNY", "EUR", "GBP", "HKD", "JPY", "KRW", "SGD", "TWD", "USD"] as const;
/** The year the Bank's daily rates begin with. */
export const FIRST_YEAR = 2017;

/** A year's rates: its business days ("MM-DD", in order), and one figure of each currency for each of them (null: none that day). */
export type YearOfRates = { year: number; days: string[]; rates: Record<string, (number | null)[]> };

const isRate = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x > 0 && x < 1e6;

/** What the server (or this device's copy) gave, when it is a year of rates; null for anything else. */
export function yearOf(raw: unknown, year: number): YearOfRates | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { year: said, days, rates } = raw as Partial<YearOfRates>;
  if (said !== year || !Array.isArray(days) || days.length === 0 || days.length > 366 || typeof rates !== "object" || rates === null) return null;
  if (!days.every((day, i) => typeof day === "string" && isDay(`${year}-${day}`) && (i === 0 || days[i - 1]! < day))) return null;
  const kept: YearOfRates["rates"] = {};
  for (const code of RATED) {
    const of: unknown = (rates as Record<string, unknown>)[code];
    if (Array.isArray(of) && of.length === days.length && of.every((x) => x === null || isRate(x)) && of.some((x) => x !== null)) kept[code] = of as (number | null)[];
  }
  return Object.keys(kept).length ? { year, days: [...days], rates: kept } : null;
}

/** The rates of some years, looked up by day. */
export class RateTable {
  /** For each currency its days and its figures, the oldest first. */
  private readonly of = new Map<string, { days: Day[]; rates: number[] }>();
  /** The last day there is a rate of, in any currency. */
  readonly to: Day | null;

  constructor(years: readonly YearOfRates[]) {
    for (const { year, days, rates } of [...years].sort((a, b) => a.year - b.year)) for (const [code, list] of Object.entries(rates)) {
      const own = this.of.get(code) ?? { days: [], rates: [] };
      this.of.set(code, own);
      list.forEach((rate, i) => {
        if (rate !== null) (own.days.push(`${year}-${days[i]!}`), own.rates.push(rate));
      });
    }
    this.to = [...this.of.values()].reduce<Day | null>((last, { days }) => (last === null || days[days.length - 1]! > last ? days[days.length - 1]! : last), null);
  }

  has(currency: string): boolean {
    return currency === "CAD" || this.of.has(currency);
  }

  /**
   * How many Canadian dollars one of it was on a day: that day's rate, or on a weekend, a holiday or a day still to come
   * the last one before it; before the first there is, the first. Null for a currency with none.
   */
  on(currency: string, day: Day): number | null {
    if (currency === "CAD") return 1;
    const own = this.of.get(currency);
    if (!own) return null;
    let [low, high] = [0, own.days.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (own.days[middle]! <= day) low = middle + 1;
      else high = middle;
    }
    return own.rates[Math.max(0, low - 1)]!;
  }

  /** An amount told in another currency at a day's rate, to the nearest of its smallest unit; null when there is no rate for one of them. */
  told(amount: number, from: string, to: string, day: Day): number | null {
    if (from === to) return amount;
    const [a, b] = [this.on(from, day), this.on(to, day)];
    if (a === null || b === null) return null;
    const worth = Math.round(((Math.abs(amount) / 10 ** exponentOf(from)) * a * 10 ** exponentOf(to)) / b);
    return isMinor(worth) ? (amount < 0 && worth !== 0 ? -worth : worth) : null;
  }
}
