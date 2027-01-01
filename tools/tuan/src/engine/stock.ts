// 现在有多少 (T126): how much there is of a good, as whoever sells it counts. The table keeps how much there ever was
// (`stock`) and how much the orders hold (`sold`), so that two buyers can't both have the last one (README, Stock). A
// merchant with the shelf in front of them knows one number, what's there now: that's what their pages say and ask
// everywhere, and here is the sum between the two. And 每天自动补, a good there's as much of again every morning (one that's
// so much for each day it's picked up on isn't counted here: 每天最多做几份, days.ts); and
// 到货告诉我, who of those who wait for a good hears first that it's back. Pure rules (src/server/stock.ts keeps it).
import { MILLI } from "./money";
import { STOCK_MAX } from "./offer";
import { quantity, weighed, WEIGHTS, type Unit } from "./types";
import { typedNumber } from "./text";

/** What the table keeps, from what's there now: `sold` as it stood when that was counted, so what's ordered meanwhile comes off it. Null: no limit. */
export const totalOf = (sold: number, left: number | null): number | null => (left === null ? null : sold + left);
/** …and what's there now, from what the table keeps. */
export const nowOf = (stock: number | null, sold: number): number | null => (stock === null ? null : Math.max(0, stock - sold));

/** …as it's written in a field: nothing for no limit. */
export const leftText = (unit: Unit, left: number | null): string => (left === null ? "" : quantity(unit, left));
/** …and read from one: null for nothing written (no limit), undefined for what isn't an amount of it, in its steps. */
export function readLeft(typed: string, unit: Unit, step: number): number | null | undefined {
  const written = typedNumber(typed).replace(",", ".");
  if (!written) return null;
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(written)) return undefined;
  const exact = Number(written) * (weighed(unit) ? WEIGHTS[unit].scale : MILLI);
  const qty = Math.round(exact);
  // (finer than the table keeps, or between two steps: not an amount of it)
  return Math.abs(exact - qty) < 1e-6 && qty % step === 0 && qty <= STOCK_MAX ? qty : undefined;
}

/** A good on the stock sheet. Amounts in thousandths of its unit, as everywhere. */
export interface StockGood {
  id: string;
  name: string;
  variant: string;
  photo: string | null;
  unit: Unit;
  step: number;
  least: number;
  /** what's there now; null: no limit */
  left: number | null;
  sold: number;
  /** as much of it again every morning, or null */
  daily: number | null;
  /** how many wait to hear it's back (到货告诉我) */
  waiting: number;
}

/** One good's change: what's there now, counted when the orders held `sold` of it, and how much of it each morning. */
export interface StockChange {
  id: string;
  sold: number;
  left: number | null;
  daily: number | null;
}

/** The most goods changed at once: a list holds no more. */
export const STOCK_CHANGES_MAX = 200;
const amount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= STOCK_MAX;

/** What a merchant's phone sent, checked against the goods as they stand (`steps`: each one's smallest change); null for what isn't a change to these. `times`: buyers book a time, so a good may be so much for each day (T156), and isn't counted. */
export function readChanges(input: unknown, steps: ReadonlyMap<string, number>, times = false): StockChange[] | null {
  if (!Array.isArray(input) || !input.length || input.length > STOCK_CHANGES_MAX) return null;
  const seen = new Set<string>();
  const changes: StockChange[] = [];
  for (const one of input) {
    const raw = one && typeof one === "object" ? (one as Record<string, unknown>) : {};
    const { id, sold } = raw;
    const left = raw.left ?? null;
    const daily = raw.daily ?? null;
    const step = typeof id === "string" ? steps.get(id) : undefined;
    if (typeof id !== "string" || !step || seen.has(id) || !amount(sold)) return null;
    if (left !== null && (!amount(left) || left % step !== 0 || sold + left > STOCK_MAX)) return null;
    // (each morning's amount goes with one that's counted: without a limit there's nothing to put back)
    if (daily !== null && (!amount(daily) || daily < step || daily % step !== 0 || (left === null && !times))) return null;
    seen.add(id);
    changes.push({ id, sold, left, daily });
  }
  return changes;
}

/** It can't be had just now: less of it than an order takes. */
export const isOut = (good: { left: number | null; least: number }): boolean => good.left !== null && good.left < good.least;

/** The sheet's order: what's out and waited for first (the most waited for), then what's out, then the list's own order. */
export function stockOrder<T extends { left: number | null; least: number; waiting: number }>(goods: readonly T[]): T[] {
  const rank = (good: T) => (isOut(good) ? (good.waiting ? 0 : 1) : 2);
  return goods.map((good, at) => ({ good, at })).sort((a, b) => rank(a.good) - rank(b.good) || (rank(a.good) === 0 ? b.good.waiting - a.good.waiting : 0) || a.at - b.at).map(({ good }) => good);
}

/**
 * Of the phones that wait for a good that's back, how many hear now: as many as there are orders to be had of it, the
 * ones who asked first; the rest hear at the timer's next look, if there's still some. (Ten told of the last two boxes
 * is eight people sent for nothing.)
 */
export const toTell = (left: number | null, least: number, waiting: number): number => (left === null ? waiting : Math.min(waiting, Math.floor(left / Math.max(1, least))));
