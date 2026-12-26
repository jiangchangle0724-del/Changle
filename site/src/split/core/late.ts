/**
 * 过几天没转加利息 (Steve, 2026-12-24: 是不是也可以设置超过三天几天不给可以自动 apply 可以 customize 的 interest 可以用推荐的).
 * Off until somebody in the ledger switches it on, for everyone (Ledger.late). Then:
 *
 *  - Nothing is added for the first few days (`days`), counted from the last thing that changed what is owed (an expense
 *    recorded, or taken out), or from the day it was switched on or changed when that is later: nobody owes interest for days
 *    before they could know of it.
 *  - After that, each transfer still to be made grows by the same small part of itself every day (`rate`, in ten-thousandths;
 *    simple, never interest on interest), rounded down to the cent. It goes to whoever that transfer is to.
 *  - It is worked out, not recorded: nothing in the ledger changes as the days go by. What was paid on top is kept with the
 *    transfer that paid it (Transfer.late), beside its amount: it squares nothing, so who owes what never depends on it.
 *
 * The day is B.C.'s, for every phone and the server alike, wherever they are (UTC-7 all year since March 2026), so everyone
 * reads the same sum. In Canada a rate over 35% a year is a crime (Criminal Code, s. 347), so the most is 0.09% a day, 32.85%
 * a year; and one said by the day has to say what it is by the year beside it (Interest Act, s. 4): lines.ts, rateYear.
 */
import type { Late, Ledger } from "./types";

/** The most days with nothing added, and the most a day after them, in ten-thousandths. */
export const LATE_DAYS_MOST = 60;
export const LATE_RATE_MOST = 9;
/** What it is unless somebody says otherwise: three days, then 0.05% a day (18.25% a year). */
export const LATE_BEST = { days: 3, rate: 5 } as const;

const whole = (n: unknown, from: number, to: number) => Number.isSafeInteger(n) && (n as number) >= from && (n as number) <= to;
/** Days and a rate that can be chosen. */
export const soundLate = (x: Pick<Late, "days" | "rate">) => whole(x.days, 1, LATE_DAYS_MOST) && whole(x.rate, 1, LATE_RATE_MOST);

/** The day in B.C. a moment falls on, counted from 1970. */
export const bcDay = (ms: number) => Math.floor((ms - 7 * 3_600_000) / 86_400_000);

/** When what is owed last changed: the last expense recorded, or taken out; 0 when there has been none. (Not for what two people change between them: the rest have waited as long as they had.) */
export const changedAt = (l: Ledger): number => l.entries.reduce((at, e) => (e.kind === "expense" && !e.offset ? Math.max(at, e.at, e.gone ?? 0) : at), 0);

/** The last day to pay with nothing added; null while it isn't switched on. */
export const graceDay = (l: Ledger): number | null => (l.late ? bcDay(Math.max(l.late.since, changedAt(l))) + l.late.days : null);

/** How many days late whatever is unpaid is, at this moment: 0 up to the end of the last free day, or while it isn't switched on. */
export function daysLate(l: Ledger, now: number): number {
  const last = graceDay(l);
  return last === null ? 0 : Math.max(0, bcDay(now) - last);
}

/** What `days` at `rate` add to an amount, rounded down: never more than the rate says, nor (years on) than the amount itself. */
export const interestOn = (amount: number, rate: number, days: number) => Math.min(amount, Math.floor((amount * rate * days) / 10_000));

/** What is on top of one transfer: paid, what was paid with it; still to be made, what it has grown by so far. */
export const lateOn = (l: Ledger, s: { amount: number; paid?: string; late?: number }, now: number): number => (s.paid ? (s.late ?? 0) : l.late ? interestOn(s.amount, l.late.rate, daysLate(l, now)) : 0);
