/**
 * C77: how much is left to spend this month, with nothing to set up first. It is worked out from the person's own
 * lines: the pay and the bills that keep coming (found in what has already happened, as `findRecurring` finds bills),
 * the goals that have a day, and what has been spent. It describes; it never advises. Every amount stays in its own
 * currency, and nothing is converted.
 *
 * Statements come in late, so "so far" means as far as the lines go (`through`): pay or a bill after that day is
 * still to come, even when today is later. When the lines stop more than a few days before today, the figure says
 * the day it is worked out to, and gives no amount a day.
 */
import { summarize, type Entry } from "../core/analytics";
import { CARD_PAYMENT, classify, type CategoryKind } from "../core/classify";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { add, exponentOf, total } from "../core/money";
import { findRecurring, type Charge, type Recurring, type Rhythm } from "../core/recurring";
import { fold } from "../core/text";
import { tidyName } from "../core/tidyname";
import type { Store } from "../vault/sync";
import { historyOf, netWorth } from "./balances";
import { goalsOf, progressOf } from "./goals";
import { accounts, bookOf, imports, storedTxns, txns } from "./ledger";
import { onceFor } from "./once";
import { overviewData } from "./overview";
import { inUse, reachOf } from "./reach";

/** A line of money in or out, with its account (overviewData). */
export type Line = Charge & { account: string };
export type Data = { entries: (Entry & { account: string })[]; charges: Line[]; incomes: Line[]; kindOf: (id: string) => CategoryKind | undefined };

export type PayRhythm = "weekly" | "fortnightly" | "twice" | "monthly";
/** Pay that keeps coming from one payer: `slots` are its days of the month (31: the month's last day). */
export type Pay = { payer: string; currency: string; account: string; rhythm: PayRhythm; slots: number[]; typical: number; last: Day; ids: string[] };
/** Something that lands on a day: pay (in) or a bill (out), as a positive amount; `landed`: already in the lines. */
export type Due = { day: Day; name: string; amount: number; account: string; kind: "pay" | "bill"; landed: boolean };
export type Left = {
  currency: string;
  /** The lines are known up to this day. */
  through: Day;
  /** `through` is today, or close enough to it for an amount a day. */
  fresh: boolean;
  /** Today to the month's last day, today included. */
  daysLeft: number;
  earned: number;
  expected: Due[];
  spent: number;
  bills: Due[];
  goals: { id: string; name: string; amount: number }[];
  left: number;
  perDay: number | null;
};
/** Not enough to go on: under two months of lines, or no pay that keeps coming. */
export type NoLeft = { currency: string; missing: "history" | "pay" };

/** As the home: 14 months, so a yearly bill can be found. */
const LOOKBACK_MONTHS = 14;
/** About two months of lines before anything is worked out. */
const HISTORY_DAYS = 56;
/** Lines this close to today are up to date. */
const FRESH_DAYS = 3;
/** Still expected this many days after its day (pay is seldom late; a bill's day drifts more). */
const LATE_PAY = 5, LATE_BILL = 10;
/** Pay found this many days before its day, or after it, is that day's pay (weekends, holidays). */
const EARLY = 6, AFTER = 3;

const lastDay = (day: Day): number => Number(addDays(addMonths(`${day.slice(0, 7)}-01`, 1), -1).slice(8));
/** A day of the month, the last three days of a month counting as its end (31). */
const slotOf = (day: Day): number => (Number(day.slice(8)) > lastDay(day) - 3 ? 31 : Number(day.slice(8)));
/** Days apart on the month's circle: the 31st (a month's end) and the 1st are a day apart. */
const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), 31 - Math.abs(a - b));
/** The slot's day in a month: 31 is the month's last day, and a day past a short month's end is its last day. */
export const dayOfSlot = (month: string, slot: number): Day => `${month}-${String(Math.min(slot, lastDay(`${month}-01`))).padStart(2, "0")}`;
const middle = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)]!;

/** The days of the month that every one of `days` is within 3 days of (on the month's circle): one or two of them. */
function slotsOf(days: Day[], count: 1 | 2): number[] | null {
  const slots = days.map(slotOf);
  let best: { at: number[]; cost: number } | null = null;
  for (let a = 1; a <= 31; a++) for (let b = count === 1 ? a : a + 10; b <= (count === 1 ? a : 31); b++) {
    if (count === 2 && apart(a, b) < 10) continue;
    const at = count === 1 ? [a] : [a, b];
    const near = slots.map((s) => Math.min(...at.map((c) => apart(s, c))));
    if (near.some((d) => d > 3)) continue;
    // each of two days has pay of its own, at least twice
    if (count === 2 && at.some((c) => slots.filter((s) => apart(s, c) <= 3).length < 2)) continue;
    const cost = total(near);
    if (!best || cost < best.cost) best = { at, cost };
  }
  return best?.at ?? null;
}

function rhythmOf(days: Day[]): { rhythm: PayRhythm; slots: number[] } | null {
  const gaps = days.slice(1).map((d, i) => daysBetween(days[i]!, d));
  const share = (lo: number, hi: number): number => gaps.filter((g) => g >= lo && g <= hi).length / gaps.length;
  if (share(6, 8) >= 0.75) return { rhythm: "weekly", slots: [] };
  // twice a month before every two weeks: their gaps overlap, but twice a month keeps to its two days
  const twice = days.length >= 4 && share(10, 20) >= 0.75 ? slotsOf(days, 2) : null;
  if (twice) return { rhythm: "twice", slots: twice };
  if (share(13, 15) >= 0.75) return { rhythm: "fortnightly", slots: [] };
  const monthly = share(26, 35) >= 0.75 ? slotsOf(days, 1) : null;
  return monthly ? { rhythm: "monthly", slots: monthly } : null;
}

const PERIOD: Record<PayRhythm, number> = { weekly: 7, fortnightly: 14, twice: 16, monthly: 31 };

/** The pay that keeps coming, as of `through`: at least three times from one payer, in a rhythm, still going. */
export function paysOf(incomes: readonly Line[], through: Day): Pay[] {
  const groups = new Map<string, Line[]>();
  for (const line of incomes) {
    if (line.posted > through || line.amount <= 0 || fold(line.merchant) === "") continue;
    const key = `${line.currency}|${fold(line.merchant)}`;
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  const found: Pay[] = [];
  for (const group of groups.values()) {
    const lines = group.sort((a, b) => (a.posted < b.posted ? -1 : a.posted > b.posted ? 1 : a.id < b.id ? -1 : 1));
    if (lines.length < 3) continue;
    const shape = rhythmOf(lines.map((l) => l.posted));
    if (!shape) continue;
    const last = lines.at(-1)!;
    // still going: the last one no older than a period and a half
    if (daysBetween(last.posted, through) > PERIOD[shape.rhythm] * 1.5) continue;
    const typical = middle(lines.slice(-6).map((l) => l.amount));
    // a few cents of interest every month is not pay
    if (typical < 20 * 10 ** exponentOf(last.currency)) continue;
    found.push({ payer: last.merchant, currency: last.currency, account: last.account, ...shape, typical, last: last.posted, ids: lines.map((l) => l.id) });
  }
  return found.sort((a, b) => b.typical - a.typical || a.payer.localeCompare(b.payer));
}

/** The pay a series brings from `from` to `to` (both included), each already in the lines or still to come after `through`. */
export function payDays(pay: Pay, lines: readonly Line[], from: Day, to: Day, through: Day): Due[] {
  const mine = lines.filter((l) => pay.ids.includes(l.id));
  const out: Due[] = [];
  const put = (day: Day, landed: boolean, amount = pay.typical) => out.push({ day, name: pay.payer, amount, account: pay.account, kind: "pay", landed });
  // what has landed is what the lines say
  for (const l of mine) if (l.posted >= from && l.posted <= to) put(l.posted, true, l.amount);
  if (pay.rhythm === "weekly" || pay.rhythm === "fortnightly") {
    const step = PERIOD[pay.rhythm];
    for (let day = addDays(pay.last, step); day <= to; day = addDays(day, step)) {
      if (day <= through && daysBetween(day, through) > LATE_PAY) continue;
      if (day >= from) put(day, false);
    }
  } else {
    for (let month = monthOf(from); month <= monthOf(to); month = monthOf(addMonths(`${month}-01`, 1))) for (const slot of pay.slots) {
      const day = dayOfSlot(month, slot);
      if (day < from || day > to) continue;
      // paid a few days early (a weekend, a holiday) or a little late: that day's pay has come
      if (mine.some((l) => l.posted >= addDays(day, -EARLY) && l.posted <= addDays(day, AFTER))) continue;
      if (day <= through && daysBetween(day, through) > LATE_PAY) continue;
      if (day > pay.last) put(day, false);
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

const step = (day: Day, rhythm: Rhythm): Day => (rhythm === "weekly" || rhythm === "fortnightly" ? addDays(day, rhythm === "weekly" ? 7 : 14)
  : addMonths(day, rhythm === "monthly" ? 1 : rhythm === "quarterly" ? 3 : 12));

/** A recurring charge's days from `from` to `to`: those in the lines, and those still to come after `through`. */
export function billDays(r: Recurring, charges: readonly Line[], from: Day, to: Day, through: Day): Due[] {
  const byId = new Map(charges.map((c) => [c.id, c]));
  const mine = r.ids.map((id) => byId.get(id)!).filter(Boolean);
  const last = mine.at(-1);
  if (!last) return [];
  // a fixed price that changed is better told by its newest charge; a bill that varies, by its usual one
  const amount = r.varies ? r.typical : -last.amount;
  const out: Due[] = [];
  for (const c of mine) if (c.posted >= from && c.posted <= to) out.push({ day: c.posted, name: r.merchant, amount: -c.amount, account: c.account, kind: "bill", landed: true });
  if (r.active) for (let day = r.next; day <= to; day = step(day, r.rhythm)) {
    if (day <= through && daysBetween(day, through) > LATE_BILL) continue;
    if (day >= from) out.push({ day, name: r.merchant, amount, account: last.account, kind: "bill", landed: false });
  }
  return out;
}

/** The home's data, as `overviewData` gives it, for every account that counts (not closed, not left out). */
export function leftData(store: Store, today: Day): Data {
  const first = `${monthOf(today)}-01`;
  return onceFor(store, `left ${today}`, () => overviewData(store, { from: addMonths(first, -LOOKBACK_MONTHS), to: today, asOf: today }));
}

/**
 * How far the lines go in each currency: the earliest `reachOf` of the accounts in use. Chequing accounts and cards
 * decide, as money is spent from them (a savings statement that comes once a month doesn't hold the figure back);
 * savings accounts only when there is nothing else. No entry: no account in use.
 */
export function throughOf(store: Store, today: Day): Map<string, { through: Day; since: Day }> {
  const out = new Map<string, { through: Day; since: Day; spending: boolean }>();
  const since = new Map<string, Day>();
  for (const reach of reachOf(store, today).values()) if (!reach.excluded) {
    const first = since.get(reach.currency);
    if (first === undefined || reach.since < first) since.set(reach.currency, reach.since);
    if (!inUse(reach, today)) continue;
    const was = out.get(reach.currency);
    if (!was || (reach.spending && !was.spending) || (reach.spending === was.spending && reach.to < was.through)) out.set(reach.currency, { through: reach.to, since: reach.since, spending: reach.spending });
  }
  return new Map([...out].map(([currency, { through }]) => [currency, { through, since: since.get(currency)! }]));
}

/** The pay and the bills that keep coming in one currency, found in what the lines say up to `through`. */
function seriesOf(data: Data, currency: string, held: { has: (account: string) => boolean }, through: Day) {
  // (everything as far as the lines go: after `through`, nothing is known yet)
  const mine = (l: Line): boolean => l.currency === currency && held.has(l.account) && l.posted <= through;
  const incomes = data.incomes.filter(mine), charges = data.charges.filter(mine);
  const pays = paysOf(incomes, through), bills = findRecurring(charges, through);
  return {
    pays,
    payDays: (from: Day, to: Day): Due[] => pays.flatMap((p) => payDays(p, incomes, from, to, through)),
    billDays: (from: Day, to: Day): Due[] => bills.flatMap((r) => billDays(r, charges, from, to, through)),
  };
}

/**
 * What keeps leaving an account for the person's others: a card paid off, an amount put by. Found as bills are, one other
 * account at a time (or, where it is not kept here, by the bank's words). It is no spending and in none of the totals;
 * but the account is down by it all the same, so its balance is never projected without it.
 */
function movesOf(store: Store, main: string, through: Day, data: Data): (from: Day, to: Day) => Move[] {
  const { said, charges, found } = onceFor(store, `moves ${main} ${through}`, () => {
    const book = bookOf(store), named = new Map(accounts(store).map((a) => [a.id, a.name])), lines = txns(store);
    const home = new Map(lines.map((l) => [l.id, l.account]));
    const said = new Map<string, Pick<Move, "kind" | "name">>(), charges: Line[] = [];
    for (const l of lines) {
      if (l.account !== main || l.amount >= 0 || l.posted > through) continue;
      const { category } = classify(l, book);
      if (category === null || data.kindOf(category) !== "transfer") continue;
      const other = l.pair === undefined ? undefined : home.get(l.pair), kind = category === CARD_PAYMENT ? "card" : "move";
      const name = (other === undefined ? undefined : named.get(other)) ?? tidyName(l.description), key = `${kind} ${other ?? fold(name)}`;
      if (!said.has(key)) said.set(key, { kind, name });
      charges.push({ id: l.id, posted: l.posted, amount: l.amount, currency: "", merchant: key, account: main });
    }
    return { said, charges, found: findRecurring(charges, through) };
  });
  return (from, to) => found.flatMap((r) => billDays(r, charges, from, to, through).map((d) => ({ ...d, ...said.get(r.merchant)! })));
}

const heldOf = (store: Store): Set<string> => new Set(accounts(store).filter((a) => !a.closed && !a.excluded).map((a) => a.id));
const byDay = (a: Due, b: Due): number => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === b.kind ? b.amount - a.amount : a.kind === "pay" ? -1 : 1);

/**
 * What should land from today to `to` (both included), soonest first, in each currency: the pay and the bills that keep
 * coming and are not in the lines yet.
 */
export function aheadOf(store: Store, today: Day, to: Day, data: Data = leftData(store, today)): { currency: string; items: Due[] }[] {
  const held = heldOf(store);
  return [...throughOf(store, today)].sort(([a], [b]) => a.localeCompare(b)).map(([currency, { through }]) => {
    const series = seriesOf(data, currency, held, through);
    return { currency, items: [...series.payDays(today, to), ...series.billDays(today, to)].filter((d) => !d.landed).sort(byDay) };
  }).filter((c) => c.items.length > 0);
}

/** How much is left to spend this month, in each currency that has lines. */
export function leftToSpend(store: Store, today: Day, data: Data = leftData(store, today)): (Left | NoLeft)[] {
  const month = monthOf(today), first = `${month}-01`, end = addDays(addMonths(first, 1), -1);
  const held = heldOf(store);
  const out: (Left | NoLeft)[] = [];
  for (const [currency, { through, since }] of [...throughOf(store, today)].sort(([a], [b]) => a.localeCompare(b))) {
    if (daysBetween(since, through) < HISTORY_DAYS) {
      out.push({ currency, missing: "history" });
      continue;
    }
    const series = seriesOf(data, currency, held, through);
    if (!series.pays.length) {
      out.push({ currency, missing: "pay" });
      continue;
    }
    // (still to come after `through`, or a few days late: payDays decides)
    const expected = series.payDays(first, end).filter((d) => !d.landed);
    const bills = series.billDays(first, end).filter((d) => !d.landed).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : b.amount - a.amount));
    const now = summarize(data.entries.filter((e) => e.currency === currency && held.has(e.account)), data.kindOf, { from: first, to: through })[currency];
    const earned = now?.income ?? 0, spent = now?.spending ?? 0;
    const goals = goalsOf(store).filter((g) => g.currency === currency).flatMap((g) => {
      const p = progressOf(g, store, today);
      return p.state === "plan" ? [{ id: g.id, name: g.name, amount: p.perMonth }] : [];
    });
    const left = total([earned, ...expected.map((d) => d.amount), -spent, ...bills.map((d) => -d.amount), ...goals.map((g) => -g.amount)]);
    const fresh = daysBetween(through, today) <= FRESH_DAYS;
    const daysLeft = daysBetween(today, end) + 1;
    out.push({ currency, through, fresh, daysLeft, earned, expected, spent, bills, goals, left, perDay: fresh ? Math.max(0, Math.floor(left / daysLeft)) : null });
  }
  return out;
}

export const isLeft = (x: Left | NoLeft): x is Left => !("missing" in x);

/** What leaves the account without being spent: a card paid off (`name`: the card's), or money put in another account. */
export type Move = Omit<Due, "kind"> & { kind: "card" | "move" };
/** One day in the calendar: what lands on it, and the account's balance at its end where it is known or projected. */
export type PlanDay = { day: Day; items: (Due | Move)[]; balance?: number };
export type Plan = {
  currency: string;
  month: string;
  through: Day;
  days: PlanDay[];
  /** The account whose balance is told, the one most pay lands in: known to the end of the day `known`, projected after it. */
  account?: { id: string; name: string; known: Day };
  /** The days its projected balance is below zero. */
  low: Day[];
};

/**
 * A month's calendar in each currency: the pay and the bills on each day (in the lines up to `through`, expected
 * after it), and the balance of the account most pay lands in: on the days gone by as its statements and lines have it
 * (C63: a day they do not reach has none), and, for this month and the next, from its last known balance with the pay
 * and the bills that land on it after that, and the card payments and moves that keep leaving it (`movesOf`). Nothing
 * else is guessed: what is spent straight from the account is not in it.
 */
export function monthPlan(store: Store, today: Day, month: string, data: Data = leftData(store, today)): Plan[] {
  const first = `${month}-01`, end = addDays(addMonths(first, 1), -1);
  const held = new Map(accounts(store).filter((a) => !a.closed && !a.excluded).map((a) => [a.id, a]));
  const holdings = netWorth(store, today).holdings;
  const out: Plan[] = [];
  for (const [currency, { through }] of [...throughOf(store, today)].sort(([a], [b]) => a.localeCompare(b))) {
    const series = seriesOf(data, currency, held, through), { pays } = series;
    const paid = new Map<string, number>();
    for (const p of pays) if (held.get(p.account)?.kind !== "credit") paid.set(p.account, (paid.get(p.account) ?? 0) + p.typical);
    const main = [...paid].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
    const moves = main ? movesOf(store, main, through, data) : () => [];
    const items = (from: Day, to: Day): (Due | Move)[] => [...series.payDays(from, to), ...series.billDays(from, to), ...moves(from, to)];
    const inMonth = items(first, end);
    if (!inMonth.length && month > monthOf(today)) continue;
    const days: PlanDay[] = [], order = ["pay", "bill", "card", "move"];
    for (let day = first; day <= end; day = addDays(day, 1)) days.push({ day, items: inMonth.filter((d) => d.day === day).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.amount - a.amount) });
    const plan: Plan = { currency, month, through, days, low: [] };
    // the balance, for this month and the next: from the account's known balance, what lands on it after that
    const ahead = month >= monthOf(today) && month <= monthOf(addMonths(`${monthOf(today)}-01`, 1));
    const known = main ? holdings.find((h) => h.account.id === main)?.today : null;
    if (main && first <= today) {
      const history = historyOf(held.get(main)!, imports(store).filter((r) => r.account === main), storedTxns(store).filter((l) => l.account === main));
      for (const at of days) {
        const balance = at.day <= today ? history.on(at.day) : null;
        if (!balance) continue;
        at.balance = balance.amount;
        plan.account = { id: main, name: held.get(main)!.name, known: at.day };
      }
    }
    if (ahead && main && known) {
      // from the balance a statement states (its anchor): the account's own lines after it, then what is still to come
      // after the last of them (else what has landed and what was expected would both be counted)
      const from = known.anchor.on;
      let balance = known.anchor.amount, seen = from;
      const moves = new Map<Day, number>();
      const move = (day: Day, amount: number) => moves.set(day, add(moves.get(day) ?? 0, amount));
      for (const l of txns(store)) if (l.account === main && l.posted > from && l.posted <= today) {
        move(l.posted, l.amount);
        if (l.posted > seen) seen = l.posted;
      }
      for (const d of items(addDays(from, 1), end)) if (!d.landed && d.account === main && d.day > seen) move(d.day, d.kind === "pay" ? d.amount : -d.amount);
      for (let day = addDays(from, 1); day <= end; day = addDays(day, 1)) {
        balance = add(balance, moves.get(day) ?? 0);
        // (a day the records reach is told as they have it: a late bill is still to come after them, not in the past)
        if (day < first || (plan.account && day <= plan.account.known)) continue;
        const at = days[daysBetween(first, day)]!;
        at.balance = balance;
        if (balance < 0) plan.low.push(day);
      }
      plan.account ??= { id: main, name: held.get(main)!.name, known: addDays(first, -1) };
    }
    out.push(plan);
  }
  return out;
}
