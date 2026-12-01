// How a shop is doing, at the top of its panel on the merchant's home (My.tsx), the way a shop
// admin's home opens (Steve 2026-11-30: learning from Shopify): today and the last seven days, what
// came in and how many orders, a bar a day; what's waiting to be done; what sells best. Pure rules:
// the server reads the orders (src/server/store.ts shopsOf).
import { dueOf } from "./summary";
import { vancouverDay, vancouverTime } from "./time";

/** The bars: the last seven days, today the last. */
export const PULSE_DAYS = 7;
/** How far back what's waiting and what sells best look, in days (today among them). */
export const PULSE_WINDOW = 30;
export const PULSE_BEST = 3;

/** What an order brings to the pulse. */
export interface PulseOrder {
  status: "new" | "confirmed" | "cancelled";
  goods: number;
  fee: number;
  final: number | null;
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
}

/** The day `by` days from `day` ("2026-11-30", -6 → "2026-11-24"). */
function dayFrom(day: string, by: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
}

/** Since when the server reads a shop's orders: the start, on Vancouver's clock, of the window's first day. */
export const pulseSince = (now: number): number => vancouverTime(dayFrom(vancouverDay(now), -(PULSE_WINDOW - 1)), 0);

/** The pulse of a shop from its orders since pulseSince(now) and its goods counted by orders (most first). */
export function pulseOf(orders: readonly PulseOrder[], best: readonly { name: string; orders: number }[], now: number): Pulse {
  const today = vancouverDay(now);
  const days = Array.from({ length: PULSE_DAYS }, (_, at) => ({ day: dayFrom(today, at - (PULSE_DAYS - 1)), sales: 0, orders: 0 }));
  const todo = { confirm: 0, pay: 0, hand: 0 };
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const bar = days.find((one) => one.day === vancouverDay(order.createdAt));
    if (bar) {
      bar.sales += dueOf(order);
      bar.orders += 1;
    }
    if (order.status === "new") todo.confirm += 1;
    if (order.paidAt === null) todo.pay += 1;
    if (order.pickedAt === null) todo.hand += 1;
  }
  const week = days.reduce((sum, day) => ({ sales: sum.sales + day.sales, orders: sum.orders + day.orders }), { sales: 0, orders: 0 });
  return { days, week, todo, best: best.filter((good) => good.orders > 0).slice(0, PULSE_BEST) };
}
