/**
 * Money (ACC-1). An amount is a whole number of the currency's smallest unit: cents for CAD and
 * USD. Text is read digit by digit and never goes through parseFloat, so there is no fraction
 * anywhere to round.
 *
 * Sign, everywhere in MoneyLens: positive is money into the account (a deposit, a payment made to a
 * credit card, a refund), negative is money out (a withdrawal, a purchase). A credit card that
 * owes $400 has a balance of -40000.
 */

/** Decimal places of a currency's smallest unit where it isn't 2 (ISO 4217). */
const EXPONENTS: Readonly<Record<string, number>> = {
  BIF: 0, CLP: 0, DJF: 0, GNF: 0, ISK: 0, JPY: 0, KMF: 0, KRW: 0, PYG: 0, RWF: 0, UGX: 0, VND: 0, VUV: 0, XAF: 0, XOF: 0, XPF: 0,
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
};

/** A currency code as statements write it: three capital letters. */
export const isCurrency = (s: unknown): s is string => typeof s === "string" && /^[A-Z]{3}$/.test(s);

/** How many decimal places `currency` has. */
export const exponentOf = (currency: string): number => EXPONENTS[currency] ?? 2;

/** The largest single amount taken: 10^13 smallest units ($100 billion). Sums are checked on their own (`add`). */
export const MAX_MINOR = 1e13;

/** Is this a usable amount: a whole number, and not absurdly large? */
export const isMinor = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && Math.abs(n) <= MAX_MINOR;

/** a + b, refusing a result too large to be exact. */
export function add(a: number, b: number): number {
  const sum = a + b;
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(sum)) throw new RangeError("money: not a whole amount");
  return sum;
}

/** The total of a list of amounts. */
export const total = (amounts: Iterable<number>): number => {
  let sum = 0;
  for (const a of amounts) sum = add(sum, a);
  return sum;
};
