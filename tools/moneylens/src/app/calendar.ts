/**
 * A month as a calendar (C77): the pay and the bills on each day, what leaves the account for the person's own others,
 * and what that account has at the end of each day, known then projected. Apart from left.ts, which the home needs as
 * it opens: only the calendar's own screen asks for this.
 */
import { CARD_PAYMENT, classify } from "../core/classify";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { add } from "../core/money";
import { findRecurring } from "../core/recurring";
import { fold } from "../core/text";
import { tidyName } from "../core/tidyname";
import type { Store } from "../vault/sync";
import { historyOf, netWorth } from "./balances";
import { accounts, bookOf, imports, storedTxns, txns } from "./ledger";
import { billDays, leftData, seriesOf, throughOf, type Data, type Due, type Line } from "./left";
import { onceFor } from "./once";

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
