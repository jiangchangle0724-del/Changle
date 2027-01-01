/** Amounts as people say them: in round steps that grow with the amount, whatever the currency's smallest unit. */
import { parseAmount, toDecimalString } from "../core/amounts";
import { exponentOf } from "../core/money";

/** The step for a month's budget of this size: 5, 10 or 50 of the currency. */
export function budgetStep(amount: number, currency: string): number {
  const unit = 10 ** exponentOf(currency);
  return unit * (amount >= 1000 * unit ? 50 : amount >= 100 * unit ? 10 : 5);
}

/** The step for a sum to save up: 50, 100, 500 or 1,000 of the currency. */
export function goalStep(amount: number, currency: string): number {
  const unit = 10 ** exponentOf(currency);
  return unit * (amount >= 50_000 * unit ? 1000 : amount >= 5000 * unit ? 500 : amount >= 1000 * unit ? 100 : 50);
}

/** An amount up to its next step: $412.37 for a month is $420. */
export function rounded(amount: number, currency: string, step = budgetStep): number {
  const by = step(amount, currency);
  return Math.ceil(amount / by) * by;
}

/** The next multiple of its step above or below an amount, as typed; one that would come to nothing leaves it as it is. */
export function nudged(value: string, dir: 1 | -1, currency: string, step: (amount: number, currency: string) => number): string {
  const amount = Math.max(0, parseAmount(value, currency) ?? 0);
  // (going down from the edge of a wider step, by the narrower one under it)
  const by = step(dir < 0 ? Math.max(0, amount - 1) : amount, currency);
  const next = dir > 0 ? (Math.floor(amount / by) + 1) * by : (Math.ceil(amount / by) - 1) * by;
  return next > 0 ? toDecimalString(next, currency) : value;
}
