// 照上次的来一份 (T187): somebody's last order at a shop, as what's sold there now has it: which of its goods can be had again
// and how much of each, and which can't. A good is known by its whole name, so next week's group buy has last week's.
// Pure rules; what was in it stays on the phone that ordered it (src/client/api.ts).
import { fullName, type Unit } from "./types";

/** A good of an order, as its buyer's phone keeps it. */
export interface LastLine {
  itemId: string;
  /** its whole name, the option it was with it: "巴斯克蛋糕 · 6寸" */
  name: string;
  unit: Unit;
  /** thousandths of its unit */
  qty: number;
  /** cents, what one was then */
  price: number;
}
export interface LastOrder {
  code: string;
  /** the group buy it was placed in (a shop's own goods have one that never closes) */
  offerId: string;
  at: number;
  /** it's in its buyer's hands */
  done: boolean;
  lines: LastLine[];
}
interface Sold {
  id: string;
  name: string;
  variant: string;
  unit: Unit;
  step: number;
  least: number;
}
/** What can be had of it, in the order it was in, and the names of what can't. */
export interface Again<G> {
  lines: { good: G; qty: number }[];
  gone: string[];
}

/** An order nobody marked as handed over is over with by now. */
export const OVER_AFTER = 3 * 86_400_000;
/**
 * Whether it's offered again: once it's over with, not while it's still on its way. In a group buy it isn't offered to
 * whoever has ordered in that very one.
 */
export const mayRepeat = (last: LastOrder, offerId: string, store: boolean, now: number): boolean => (last.done || now - last.at > OVER_AFTER) && (store || last.offerId !== offerId);

/** `most`: the most of a good this buyer can take now. Null where none of it can be had. */
export function againOf<G extends Sold>(last: readonly LastLine[], goods: readonly G[], most: (good: G) => number): Again<G> | null {
  const lines: Again<G>["lines"] = [];
  const gone: string[] = [];
  for (const { name, unit, qty } of last) {
    const good = goods.find((one) => one.unit === unit && fullName(one) === name);
    const fit = good ? Math.floor(Math.min(most(good), qty) / good.step) * good.step : 0;
    if (good && fit > 0 && fit >= good.least) lines.push({ good, qty: fit });
    else gone.push(name);
  }
  return lines.length ? { lines, gone } : null;
}
