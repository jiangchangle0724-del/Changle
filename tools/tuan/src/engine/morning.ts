// 早上一条 (T119): what's due at a shop today, for the one word its people's phones get in the morning
// (src/server/morning.ts reads it, src/engine/push.ts says it). Only what has a day: orders with a time booked, deliveries
// whose goods are in, what was made to order, bookings, group buys that close; and what waits for the shop's word. Nothing
// of that: nothing is said.
import { vancouverHour } from "./time";

export interface Morning {
  /** orders to be picked up today, and the first of their times */
  pick: number;
  pickAt: number | null;
  /** …and to be brought to people's doors */
  bring: number;
  /** 定制 for today, fetched or brought */
  made: number;
  /** bookings still to come today, and the first of their times */
  booked: number;
  bookedAt: number | null;
  /** group buys that close today, the first of them */
  closing: number;
  closes: { title: string; at: number } | null;
  /** orders, bookings and requests that wait for the shop's word */
  waiting: number;
  /** people who wait for something that's sold out (到货告诉我, T126): said along with the rest, and never by itself */
  wanted: number;
}
export const NOTHING_DUE: Morning = { pick: 0, pickAt: null, bring: 0, made: 0, booked: 0, bookedAt: null, closing: 0, closes: null, waiting: 0, wanted: 0 };

/** From eight on; whoever isn't told by ten hears tomorrow (the timer comes every ten minutes, a few accounts at a time). */
export const morningNow = (now: number): boolean => vancouverHour(now) >= 8 && vancouverHour(now) < 10;

/** What's to be handed over today. */
export const toHand = (day: Morning): number => day.pick + day.bring + day.made;
/** A day with nothing in it to say. */
export const quietDay = (day: Morning): boolean => !toHand(day) && !day.booked && !day.closing && !day.waiting;

const sooner = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b));
/** Two shops of the same person's, in one word. */
export const together = (a: Morning, b: Morning): Morning => ({
  pick: a.pick + b.pick, pickAt: sooner(a.pickAt, b.pickAt), bring: a.bring + b.bring, made: a.made + b.made,
  booked: a.booked + b.booked, bookedAt: sooner(a.bookedAt, b.bookedAt),
  closing: a.closing + b.closing, closes: !a.closes || (b.closes && b.closes.at < a.closes.at) ? b.closes : a.closes,
  waiting: a.waiting + b.waiting, wanted: a.wanted + b.wanted,
});
