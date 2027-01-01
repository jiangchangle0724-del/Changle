/**
 * A month as a calendar (C77): the pay and the bills on each day, what leaves the account for the person's own others,
 * and what that account has at the end of each day, known then projected. Apart from left.ts, which the home needs as
 * it opens: only the calendar's own screen asks for this.
 */
import { CARD_PAYMENT, classify } from "../core/classify";
import { addDays, addMonths, daysBetween, isDay, monthOf, type Day } from "../core/dates";
import { add, isMinor, total } from "../core/money";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { historyOf } from "./balances";
import { duesOf, isPaid } from "./dues";
import { accounts, bookOf, imports, storedTxns, txns } from "./ledger";
import { billDays, knownOf, leftData, seriesOf, throughOf, type Data, type Due, type Line } from "./left";
import { onceFor } from "./once";
import { inOne } from "./onemoney";
import { lineTitle } from "./overview";
import { reachOf } from "./reach";
import { comingRound } from "./series";

/** What leaves the account without being spent: a card paid off (`name`: the card's), or money put in another account (`to`, when it is kept here). */
export type Move = Omit<Due, "kind"> & {
  kind: "card" | "move"; to?: string;
  /** The amount is what the card's last statement says is owed, not the usual one. */
  stated?: true;
  /** The day the card's statement says it has to be paid by. */
  by?: Day;
};
/** `missing`: its day has gone by and so have the records of its account, without it. (Of one whose statement is not in yet, nothing is said.) */
export type Item = (Due | Move) & { missing?: true };
/** One day in the calendar: what lands on it, and the account's balance at its end where it is known or projected. */
export type PlanDay = { day: Day; items: Item[]; balance?: number };
export type Plan = {
  currency: string;
  month: string;
  days: PlanDay[];
  /** The account whose balance is told, the one most pay lands in: known to the end of the day `known`, projected after it. */
  account?: { id: string; name: string; known: Day };
  /** What that account has as its last line leaves it, and that line's day. */
  now?: { amount: number; on: Day };
  /** What is still to land on it before the month's first day: a bill that is late, or the rest of this month when it is the next one. */
  before: Item[];
  /** The days its projected balance is below zero. */
  low: Day[];
};

/**
 * What keeps leaving an account for the person's others: a card paid off, an amount put by. Found as bills are, one other
 * account at a time (or, where it is not kept here, by the bank's words). It is no spending and in none of the totals;
 * but the account is down by it all the same, so its balance is never projected without it. A card that has been paid
 * just what its statement said, time after time, will be paid what its last one says; any other, the usual amount.
 */
function movesOf(store: Store, main: string, through: Day, data: Data): (from: Day, to: Day) => Move[] {
  const { said, charges, found, stated } = onceFor(store, `moves ${main} ${through}`, () => {
    const book = bookOf(store), named = new Map(accounts(store).map((a) => [a.id, a.name])), lines = txns(store);
    const home = new Map(lines.map((l) => [l.id, l.account]));
    const said = new Map<string, Pick<Move, "kind" | "name" | "to">>(), charges: Line[] = [];
    const out = lines.flatMap((l) => {
      if (l.account !== main || l.amount >= 0 || l.posted > through) return [];
      const { category } = classify(l, book);
      if (category === null || data.kindOf(category) !== "transfer") return [];
      return [{ l, kind: category === CARD_PAYMENT ? "card" as const : "move" as const, words: lineTitle(l), other: l.pair === undefined ? undefined : home.get(l.pair) }];
    });
    // (one whose other side is not in yet goes where the bank's same words have always gone before)
    const goes = new Map<string, Set<string>>();
    for (const { words, other } of out) if (other !== undefined) goes.set(fold(words), (goes.get(fold(words)) ?? new Set()).add(other));
    for (const { l, kind, words, ...x } of out) {
      const usual = goes.get(fold(words)), other = x.other ?? (usual?.size === 1 ? [...usual][0] : undefined);
      const name = (other === undefined ? undefined : named.get(other)) ?? words, key = `${kind} ${other ?? fold(name)}`;
      if (!said.has(key)) said.set(key, { kind, name, ...(other === undefined ? {} : { to: other }) });
      charges.push({ id: l.id, posted: l.posted, amount: l.amount, currency: "", merchant: key, account: main });
    }
    const found = comingRound(charges, through), stated = new Map<string, { day: Day; amount: number }>();
    for (const r of found) {
      const { kind, to } = said.get(r.merchant)!, next = kind === "card" && to !== undefined ? owedOn(store, to, charges.filter((c) => r.ids.includes(c.id))) : null;
      const day = next && billDays(r, charges, next.on, addDays(through, 62), through).find((d) => !d.landed && d.day > next.on)?.day;
      if (day) stated.set(r.merchant, { day, amount: next.owed });
    }
    return { said, charges, found, stated };
  });
  return (from, to) => found.flatMap((r) => billDays(r, charges, from, to, through).map((d) => {
    const next = d.landed ? undefined : stated.get(r.merchant), { about, like, ...own } = d;
    return { ...own, ...said.get(r.merchant)!, ...(next?.day === d.day ? { amount: next.amount, stated: true as const } : { ...(about && { about }), ...(like && { like }) }) };
  }));
}

/** A payment that usually comes this many days after the day a statement gives is still the one it asks for. */
const LATE = 10;
/** A statement is paid within this many days of its end. */
const PAID_WITHIN = 40;
/** What the last statement of a card says is owed, when the last two payments were each just what the statement before them said, and this one is not paid yet. */
function owedOn(store: Store, card: string, payments: readonly Line[]): { on: Day; owed: number } | null {
  const stated = imports(store).flatMap((r) => (r.account === card && isDay(r.to) && isMinor(r.closing) ? [{ on: r.to, owed: -r.closing }] : [])).sort((a, b) => a.on.localeCompare(b.on));
  const paid = [...payments].sort((a, b) => a.posted.localeCompare(b.posted)).slice(-2), last = stated.at(-1);
  const whole = paid.length === 2 && paid.every((p) => stated.filter((s) => s.on < p.posted && daysBetween(s.on, p.posted) <= PAID_WITHIN).at(-1)?.owed === -p.amount);
  return whole && last && last.on >= paid[1]!.posted && last.owed > 0 ? last : null;
}

/** What it does to the account: pay is more, everything else is less. */
const signed = (d: Due | Move): number => (d.kind === "pay" ? d.amount : -d.amount);

/**
 * A month's calendar in each currency: the pay and the bills on each day (in the lines as far as each account's go,
 * expected after that), and the balance of the account most pay lands in: on the days gone by as its statements and lines have it
 * (C63: a day they do not reach has none), and, for this month and the next, from its last known balance with the pay
 * and the bills that land on it after that, and the card payments and moves that keep leaving it (`movesOf`). Nothing
 * else is guessed: what is spent straight from the account is not in it.
 */
export function monthPlan(book: Store, today: Day, month: string, data: Data = leftData(book, today)): Plan[] {
  const store = inOne(book);
  const first = `${month}-01`, end = addDays(addMonths(first, 1), -1);
  const held = new Map(accounts(store).filter((a) => !a.closed && !a.excluded).map((a) => [a.id, a]));
  const reach = knownOf(store, today), reached = reachOf(store, today);
  const out: Plan[] = [];
  for (const currency of [...throughOf(store, today).keys()].sort()) {
    const series = seriesOf(data, currency, held, reach), { pays } = series;
    const paid = new Map<string, number>();
    for (const p of pays) if (held.get(p.account)?.kind !== "credit") paid.set(p.account, (paid.get(p.account) ?? 0) + p.typical);
    const main = [...paid].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
    // a card whose statement says when it has to be paid: what is left of it, on the day such a payment is usually made; on
    // the last day it can be, where that comes sooner, where the usual one has gone by without it, or where nothing says how
    // the card is paid: then out of the chequing account, if there is one only, and else out of none (the list has it, and
    // no account's balance)
    const asked = duesOf(store, today).filter((d) => !isPaid(d) && held.get(d.card)?.currency === currency), usual = main ? movesOf(store, main, reach(main), data) : () => [];
    const everyday = [...held.values()].filter((a) => a.kind === "chequing" && a.currency === currency && !a.wallet), lone = everyday.length === 1 ? everyday[0]!.id : undefined;
    const moves = (from: Day, to: Day): Move[] => {
      const next = new Map(asked.map((d) => [d.card, usual(addDays(d.on, 1), addDays(d.by, LATE)).find((m) => m.kind === "card" && m.to === d.card && !m.landed)]));
      const other = usual(from, to).filter((m) => ![...next.values()].some((n) => n && n.to === m.to && n.day === m.day && !m.landed));
      return [...other, ...asked.map((d): Move => {
        const { about: _, like: __, ...has } = next.get(d.card) ?? { day: d.by, name: d.name, account: lone ?? d.card, kind: "card" as const, to: d.card, landed: false };
        return { ...has, day: has.day > d.by || has.day < today ? d.by : has.day, amount: d.left, stated: true, by: d.by };
      }).filter((m) => m.day >= from && m.day <= to)];
    };
    const items = (from: Day, to: Day): Item[] => [...series.payDays(from, to), ...series.billDays(from, to), ...moves(from, to)]
      .map((d) => (d.landed || d.day >= today || d.day > (reached.get(d.account)?.seen ?? today) ? d : { ...d, missing: true }));
    const inMonth = items(first, end);
    if (!inMonth.length && month > monthOf(today)) continue;
    const days: PlanDay[] = [], order = ["pay", "bill", "card", "move"];
    for (let day = first; day <= end; day = addDays(day, 1)) days.push({ day, items: inMonth.filter((d) => d.day === day).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.amount - a.amount) });
    const plan: Plan = { currency, month, days, low: [], before: [] };
    // the balance, for this month and the next: from the account's known balance, what lands on it after that
    const ahead = month >= monthOf(today) && month <= monthOf(addMonths(`${monthOf(today)}-01`, 1));
    const history = main ? historyOf(held.get(main)!, imports(store).filter((r) => r.account === main), storedTxns(store).filter((l) => l.account === main)) : null;
    const known = history && (history.on(today) ?? history.lastKnown());
    if (main && history && first <= today) {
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
      let balance = known.anchor.amount, now = balance, seen = from;
      const moves = new Map<Day, number>();
      const move = (day: Day, amount: number) => moves.set(day, add(moves.get(day) ?? 0, amount));
      for (const l of txns(store)) if (l.account === main && l.posted > from && l.posted <= today) {
        move(l.posted, l.amount);
        now = add(now, l.amount);
        if (l.posted > seen) seen = l.posted;
      }
      plan.now = { amount: now, on: seen };
      for (const d of items(addDays(from, 1), end)) if (!d.landed && d.account === main && d.day > seen) {
        move(d.day, signed(d));
        if (d.day < first) plan.before.push(d);
      }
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

/** What the account pay lands in has at the end of a day still to come, as the calendar has it, and how it gets there. */
export type Then = {
  currency: string;
  account: { id: string; name: string };
  day: Day;
  balance: number;
  /** In the records already, rather than projected. */
  known: boolean;
  /** What it has as its last line leaves it, and that line's day. */
  now: number;
  asOf: Day;
  /** What is still to land on it by then, soonest first. */
  items: Item[];
  /** Its balance at the end of each day from today to that one. */
  daily: number[];
};
/** The last day that is looked ahead to: the next month's end. */
export const lastPlanned = (today: Day): Day => addDays(addMonths(`${monthOf(today)}-01`, 2), -1);

export function thenOf(store: Store, today: Day, to: Day): Then[] {
  if (to < today || to > lastPlanned(today)) return [];
  return monthPlan(store, today, monthOf(to)).flatMap(({ currency, account, now, before, days }) => {
    const balance = days.find((d) => d.day === to)?.balance;
    if (!account || !now || balance === undefined) return [];
    const items = [...before, ...days.flatMap((d) => d.items)].filter((d) => !d.landed && d.account === account.id && d.day > now.on && d.day <= to).sort((a, b) => a.day.localeCompare(b.day) || signed(b) - signed(a));
    const daily = Array.from({ length: daysBetween(today, to) + 1 }, (_, i) => total([now.amount, ...items.filter((d) => d.day <= addDays(today, i)).map(signed)]));
    return [{ currency, account: { id: account.id, name: account.name }, day: to, balance, known: to <= account.known, now: now.amount, asOf: now.on, items, daily }];
  });
}

/** The payments of the person's own cards still to come, from a day to another. */
export function cardsAhead(store: Store, today: Day, from: Day, to: Day): { currency: string; items: Move[] }[] {
  const out = new Map<string, Move[]>();
  for (let month = monthOf(from); month <= monthOf(to); month = monthOf(addMonths(`${month}-01`, 1))) for (const plan of monthPlan(store, today, month))
    for (const d of plan.days.flatMap((x) => x.items)) if (d.kind === "card" && !d.landed && d.day >= from && d.day <= to) out.set(plan.currency, [...(out.get(plan.currency) ?? []), d as Move]);
  return [...out].map(([currency, items]) => ({ currency, items }));
}
