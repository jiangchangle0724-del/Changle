// How a shop is doing, at the top of its panel on the merchant's home (Today.tsx), the way a shop
// admin's home opens (Steve 2026-11-30: learning from Shopify): today and the last seven days, what
// came in and how many orders, a bar a day; what's waiting to be done; what sells best. Pure rules:
// the server reads the orders (src/server/store.ts shopsOf).
import type { NextHand } from "./desk";
import { dueOf } from "./summary";
import { vancouverDay, vancouverTime } from "./time";
import { fullName, type Unit } from "./types";

/** The bars: the last seven days, today the last. */
export const PULSE_DAYS = 7;
/** How far back what's waiting and what sells best look, in days (today among them). */
export const PULSE_WINDOW = 30;
export const PULSE_BEST = 3;
/** Goods running low, at most; and what counts as low: three steps or fewer left (three things, a pound and a half). */
export const PULSE_LOW = 5;
export const LOW_STEPS = 3;

/** A good with a limit, on a list taking orders. */
export interface StockedGood {
  id: string;
  offerId: string;
  name: string;
  variant: string;
  unit: Unit;
  stock: number;
  sold: number;
  least: number;
  step: number;
  /** how many wait to hear it's back (到货告诉我, T126) */
  waiting: number;
}

/** What an order brings to the pulse. */
export interface PulseOrder {
  status: "new" | "confirmed" | "cancelled";
  goods: number;
  fee: number;
  final: number | null;
  /** what deals took off, and what the shop gave back for a problem with it (退款入账) */
  off: number;
  refunded: number;
  paidAt: number | null;
  pickedAt: number | null;
  createdAt: number;
}

export interface Pulse {
  /** the last seven days, today the last: what came in (cents, as the orders stand now) and how many orders */
  days: { day: string; sales: number; orders: number }[];
  /** the seven days together */
  week: { sales: number; orders: number };
  /** of the window's orders that stand: not yet confirmed, not yet paid, not yet handed over */
  todo: { confirm: number; pay: number; hand: number };
  /** the goods in the most of the window's orders that stand, as they were ordered */
  best: { name: string; orders: number }[];
  /** goods taking orders that are running low, the most waited for first, then the fewest left: what's left in thousandths of its unit (sold out: less than an order takes), and which they are, for the stock sheet (T126) */
  low: { id: string; offerId: string; name: string; unit: Unit; left: number; out: boolean; waiting: number }[];
  /** 接下来 (T81): the next booked times orders are to be handed over at, the soonest first */
  next: NextHand[];
}

/** Goods running low among these: sold out (less left than an order takes), or LOW_STEPS steps or fewer left; the most waited for first, then the fewest left. */
export function lowOf(goods: readonly StockedGood[]): Pulse["low"] {
  return goods
    .map((good) => ({ id: good.id, offerId: good.offerId, name: fullName(good), unit: good.unit, left: Math.max(0, good.stock - good.sold), out: good.stock - good.sold < good.least, step: good.step, waiting: good.waiting }))
    .filter((good) => good.out || good.left <= LOW_STEPS * good.step)
    .sort((a, b) => Number(b.out) - Number(a.out) || (a.out ? b.waiting - a.waiting : 0) || a.left / a.step - b.left / b.step)
    .slice(0, PULSE_LOW)
    .map(({ step: _step, ...good }) => good);
}

/** The day `by` days from `day` ("2026-11-30", -6 → "2026-11-24"). */
function dayFrom(day: string, by: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
}

/** Since when the server reads a shop's orders: the start, on Vancouver's clock, of the window's first day. */
export const pulseSince = (now: number): number => vancouverTime(dayFrom(vancouverDay(now), -(PULSE_WINDOW - 1)), 0);

/** The pulse of a shop from its orders since pulseSince(now) and its goods counted by orders (most first); `made`: 定制 (T84), what it agreed to make to order, when and for how much: among what came in, with a list of its own for what's to be done. */
export function pulseOf(orders: readonly PulseOrder[], best: readonly { name: string; orders: number }[], now: number, stocked: readonly StockedGood[] = [], next: NextHand[] = [], made: readonly { at: number; price: number }[] = []): Pulse {
  const today = vancouverDay(now);
  const days = Array.from({ length: PULSE_DAYS }, (_, at) => ({ day: dayFrom(today, at - (PULSE_DAYS - 1)), sales: 0, orders: 0 }));
  const todo = { confirm: 0, pay: 0, hand: 0 };
  const came = (at: number, sales: number) => {
    const bar = days.find((one) => one.day === vancouverDay(at));
    if (!bar) return;
    bar.sales += sales;
    bar.orders += 1;
  };
  for (const { at, price } of made) came(at, price);
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    came(order.createdAt, dueOf(order));
    if (order.status === "new") todo.confirm += 1;
    if (order.paidAt === null) todo.pay += 1;
    if (order.pickedAt === null) todo.hand += 1;
  }
  const week = days.reduce((sum, day) => ({ sales: sum.sales + day.sales, orders: sum.orders + day.orders }), { sales: 0, orders: 0 });
  return { days, week, todo, best: best.filter((good) => good.orders > 0).slice(0, PULSE_BEST), low: lowOf(stocked), next };
}
