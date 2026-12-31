// 有一样不够 (T200): there's only so much of one good, and all the orders that still wait for it. A group buy's leader finds out
// as the boxes are opened: 25 bags were ordered, 17 came. It goes to whoever ordered first; each of the rest is changed as
// 有一样没货了 changes one order (src/engine/short.ts), all of them in one go: less of it, or something else in its place, or, with
// nothing else in it, called off. Pure rules; the merchant's phone sends the orders one by one (src/client/ui/NotEnough.tsx).
import { MILLI } from "./money";
import { shorten, standsIn, type Shelf, type ShortAsk } from "./short";
import { dueOf } from "./summary";
import { vancouverDay } from "./time";
import { weighed, type Order, type OrderLine } from "./types";

/** As much of `good` as goes in where some of a line isn't there (`qty` of it is): as many, or one for what's weighed; no more than there is of it (`left`; null: no limit). */
export const asMuch = (line: Pick<OrderLine, "qty" | "unit">, good: Pick<Shelf, "unit">, qty: number, left: number | null): number => {
  const missing = weighed(good.unit) || !weighed(line.unit) ? line.qty - qty : MILLI;
  return left === null ? missing : Math.min(missing, left);
};

const lineOf = (order: Order, itemId: string): OrderLine | undefined => order.lines.find((line) => line.itemId === itemId);
/** The orders that still wait for a good, the first to order first: not called off, not handed over, and (sold by weight) not on the scale yet. */
export const waitFor = <T extends Order>(orders: readonly T[], itemId: string): T[] =>
  orders.filter((order) => order.status !== "cancelled" && order.pickedAt === null && lineOf(order, itemId)?.actual === null).sort((a, b) => a.seq - b.seq);
/** 预约时间: the day an order is booked for, or "" for one with no time of its own. */
export const dayOf = (order: Pick<Order, "slotAt">): string => (order.slotAt ? vancouverDay(order.slotAt) : "");

/** An order there isn't enough for: how much it wanted and gets, and what's sent for it. */
export interface Without<T extends Order = Order> {
  order: T;
  unit: OrderLine["unit"];
  was: number;
  now: number;
  /** null: it's called off, with nothing left of it, or since its buyer said so for when something's out (万一没货, T199) */
  ask: ShortAsk | null;
  /** cents: how much less it comes to, and how much of that was paid already */
  less: number;
  back: number;
}

/**
 * Who goes without, of those who `wait` for it. `put`: what goes in its place, where it can (those who said to leave out what's gone get none
 * of it, and once that's run out too, nobody does). `goods`: the list's, each with how much there is of it (null: no limit).
 */
export function without<T extends Order>(wait: readonly T[], itemId: string, have: number, how: { put: string | null; words: string; out: boolean }, goods: ReadonlyMap<string, Shelf & { left: number | null }>, now: number): Without<T>[] {
  const other = how.put ? goods.get(how.put) : undefined;
  let left = have;
  let spare = other?.left ?? null;
  return wait.flatMap((order): Without<T>[] => {
    const line = lineOf(order, itemId)!;
    // (what's weighed is there for them or it isn't)
    const gets = weighed(line.unit) ? (line.qty <= left ? line.qty : 0) : Math.min(line.qty, Math.floor(left / MILLI) * MILLI);
    left -= gets;
    if (gets === line.qty) return [];
    const was = dueOf(order);
    const said = { words: how.words, out: how.out };
    const instead = other && order.ifOut !== "drop" && standsIn(line, other) ? asMuch(line, other, gets, spare) : 0;
    const asks: ShortAsk[] = order.ifOut === "cancel" && !gets ? [] : [...(instead > 0 ? [{ lines: [{ itemId, qty: gets, put: { itemId: other!.id, qty: instead } }], ...said }] : []), { lines: [{ itemId, qty: gets }], ...said }];
    for (const ask of asks) {
      const got = shorten(order, ask, goods, now);
      if (!got.ok) continue;
      if (ask.lines[0].put && spare !== null) spare -= instead;
      const less = was - got.short.now;
      return [{ order, unit: line.unit, was: line.qty, now: gets, ask, less, back: order.paidAt === null ? 0 : less }];
    }
    return [{ order, unit: line.unit, was: line.qty, now: gets, ask: null, less: was, back: order.paidAt === null ? 0 : was }];
  });
}
