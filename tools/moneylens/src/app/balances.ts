/** End-of-day account balances, in signed minor units. A missing day is never a zero. */
import { addDays, addMonths, isDay, monthOf, type Day } from "../core/dates";
import { unconfirmed, type Account, type ImportRecord, type Txn } from "../core/model";
import { add, isMinor } from "../core/money";
import type { Store } from "../vault/sync";
import { accounts, imports, storedTxns } from "./ledger";
import { inOne, oneOf, rawOf } from "./onemoney";

type Anchor = { on: Day; amount: number; source: "statement" | "typed" };
type Span = { from: Day; to: Day; anchor?: Anchor; priority?: string };
/** `asOf`: the balance is the end of that earlier day, the latest the records reach (C63 review). */
export type Balance = { amount: number; anchor: Anchor; asOf?: Day };
/** `counted`: the currency its balance is summed in, and `worth` what it comes to there (onemoney.ts); its own, when that is the same. */
export type Holding = { account: Account; today: Balance | null; latest?: Anchor; counted: string; worth: number | null };
export type Net = {
  currency: string;
  today: number | null;
  change: number | null;
  months: { on: Day; amount: number | null }[];
  /** The oldest day an account's balance in `today` comes from, when any is older than today. */
  asOf?: Day;
  /** How many of its accounts nobody has said a balance of: there is no total while there are any. */
  missing?: number;
};

/**
 * Only dates connected by evidence can share an anchor. An older statement still describes
 * its own stretch across a hole in the history. A manual line covers its posted day alone; one the phone wrote down
 * covers none, and moves no balance, until a statement tells of it.
 * On the same closing day, prefer the last import (then id, as for goals), then a typed correction.
 */
export function historyOf(account: Account, records: ImportRecord[], lines: Txn[]) {
  const spans: Span[] = [];
  // Older CSV imports may lack period bounds. Their own rows give coverage, never a closing date.
  const bounds = new Map<string, Span>();
  const posted = lines.filter((line) => isDay(line.posted) && !unconfirmed(line));
  for (const line of posted) {
    const day = line.posted;
    if (line.importId === undefined) spans.push({ from: day, to: day });
    else {
      const range = bounds.get(line.importId);
      if (!range) bounds.set(line.importId, { from: day, to: day });
      else if (day < range.from) range.from = day;
      else if (day > range.to) range.to = day;
    }
  }
  for (const record of records) {
    const range = bounds.get(record.id);
    const to = isDay(record.to) ? record.to : range?.to;
    const from = isDay(record.from) ? record.from : range?.from ?? to;
    if (!from || !to || from > to) continue;
    const anchor: Anchor | undefined = isDay(record.to) && isMinor(record.closing)
      ? { on: record.to, amount: record.closing, source: "statement" } : undefined;
    spans.push({ from, to, anchor, priority: to + "0" + record.at + record.id });
  }
  const typed = account.balance;
  // A typed amount tells us the end of that day, but not what moved during it. Without
  // that day's lines we cannot carry it back into yesterday, even if yesterday is known.
  const typedOnly = typed && !spans.some((s) => s.from <= typed.on && typed.on <= s.to);
  if (typed) spans.push({ from: typed.on, to: typed.on, anchor: { ...typed, source: "typed" }, priority: typed.on + "1" });

  const periods: Span[] = [];
  let latest: Anchor | undefined;
  // Join in start order, choosing the anchor independently of which statement started first.
  for (const span of spans.sort((a, b) => a.from.localeCompare(b.from))) {
    let period = periods.at(-1);
    if (!period || span.from > addDays(period.to, 1) || (typedOnly && span.anchor?.source === "typed")) {
      period = { from: span.from, to: span.to };
      periods.push(period);
    } else if (span.to > period.to) period.to = span.to;
    if (span.anchor && (!period.anchor || span.priority! > period.priority!)) {
      period.priority = span.priority;
      period.anchor = span.anchor;
      latest = span.anchor;
    }
  }
  const on = (day: Day): Balance | null => {
    if (!isDay(day)) return null;
    const anchor = periods.find((p) => p.from <= day && day <= p.to)?.anchor;
    if (!anchor) return null;
    let amount = anchor.amount;
    // The closing balance includes everything on its own day. Transfers count at both ends,
    // and a split is still one posting. Never use the spending report's filtered lines here.
    for (const line of posted) {
      if (day < line.posted && line.posted <= anchor.on) amount = add(amount, -line.amount);
      if (anchor.on < line.posted && line.posted <= day) amount = add(amount, line.amount);
    }
    return { amount, anchor };
  };
  // Statements end before today, so today is usually past every period: the latest known end of day stands in, with
  // its day, rather than leaving almost every account unknown (C63 review).
  const lastKnown = (): Balance | null => {
    const period = [...periods].reverse().find((p) => p.anchor);
    const balance = period ? on(period.to) : null;
    return balance && { ...balance, asOf: period!.to };
  };
  return { on, latest, lastKnown };
}

/** What each open account had at the end of an earlier day, in its own currency and as it is summed (`Holding`); null where its records do not reach that day. */
export function balancesOn(book: Store, day: Day): Map<string, { amount: number; worth: number } | null> {
  const told = inOne(book), one = oneOf(told), store = rawOf(told);
  return new Map(accounts(store).filter((a) => !a.closed).map((a) => {
    const amount = historyOf(a, imports(store).filter((r) => r.account === a.id), storedTxns(store).filter((l) => l.account === a.id)).on(day)?.amount;
    return [a.id, amount === undefined ? null : { amount, worth: one?.told(amount, a.currency, day) ?? amount }];
  }));
}

/**
 * What each account holds, in its own currency, and what they come to: in one currency, each balance told by the rate of
 * the day it is asked for, or in each by itself. An incomplete currency has no total. A known balance of zero still counts.
 */
export function netWorth(book: Store, today: Day): { holdings: Holding[]; totals: Net[] } {
  const told = inOne(book), one = oneOf(told), store = rawOf(told);
  const first = monthOf(today) + "-01";
  const ends = Array.from({ length: 12 }, (_, i) => addDays(addMonths(first, i - 11), -1));
  const byAccount = new Map(accounts(store).filter((a) => !a.closed).map((account) =>
    [account.id, { account, records: [] as ImportRecord[], lines: [] as Txn[] }]));
  for (const record of imports(store)) byAccount.get(record.account)?.records.push(record);
  for (const line of storedTxns(store)) byAccount.get(line.account)?.lines.push(line);
  const holdings: Holding[] = [];
  const currencies = new Map<string, Net>();
  const plus = (sum: number | null, amount: number | null) => (sum === null || amount === null ? null : add(sum, amount));
  for (const { account, records, lines } of byAccount.values()) {
    const history = historyOf(account, records, lines);
    const current = history.on(today) ?? history.lastKnown();
    const worthOn = (balance: Balance | null, day: Day): number | null => (balance ? one?.told(balance.amount, account.currency, day) ?? balance.amount : null);
    const currency = one?.others.has(account.currency) ? one.main : account.currency;
    holdings.push({ account, today: current, latest: history.latest, counted: currency, worth: worthOn(current, today) });
    // (cash, or a payment app, that nobody has said the balance of leaves the rest a whole)
    if (account.excluded || (account.wallet && !current)) continue;
    let net = currencies.get(currency);
    if (!net) {
      net = { currency, today: 0, change: null, months: ends.map((on) => ({ on, amount: 0 })) };
      currencies.set(currency, net);
    }
    net.today = plus(net.today, worthOn(current, today));
    if (!current) net.missing = (net.missing ?? 0) + 1;
    if (current?.asOf && (!net.asOf || current.asOf < net.asOf)) net.asOf = current.asOf;
    for (const month of net.months) month.amount = plus(month.amount, worthOn(history.on(month.on), month.on));
  }
  const totals = [...currencies.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  for (const net of totals) {
    const previous = net.months.at(-1)!.amount;
    // A total gathered from earlier days isn't compared with last month's end: the gap would read as a change.
    if (net.today !== null && previous !== null && !net.asOf) net.change = add(net.today, -previous);
  }
  return { holdings, totals };
}
