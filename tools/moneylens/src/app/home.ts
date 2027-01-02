/**
 * What the home shows, worked out in one go from the person's records: the months, the accounts, what is left to spend
 * and what lands next, the budgets and goals, and what there is to do. The lines are filed once (`overviewData`) and
 * every part reads that, so choosing another month asks nothing of the records again.
 */
import { summarize } from "../core/analytics";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import type { Category } from "../core/classify";
import type { AccountKind, Wallet } from "../core/model";
import type { Store } from "../vault/sync";
import { netWorth, type Net } from "./balances";
import { budgetsOf, progressOf, type Progress } from "./budgets";
import { duesOf, isPaid, type CardDue } from "./dues";
import { goalAccounts, goalsOf, progressOf as goalProgressOf, type Goal, type GoalProgress } from "./goals";
import { hasActivity } from "./insightBasics";
import { aheadOf, billsOf, isLeft, leftToSpend, type Due, type Left } from "./left";
import { accounts, bookOf, txns } from "./ledger";
import { onceFor } from "./once";
import { inOne, rawOf } from "./onemoney";
import { monthsOf, monthShown, standingOf, type MonthSum, type Standing } from "./month";
import { overviewData } from "./overview";
import { coverOf, followedTo, inUse, paidOver, reachOf, stoppedAt, type Cover } from "./reach";
import { LOOKBACK_MONTHS, SELDOM_MONTHS } from "./series";
import { statementsDue, type StatementDue } from "./statements";

export type HomeAccount = {
  id: string; name: string; kind: AccountKind; wallet?: Wallet; currency: string; lines: number;
  /** What it holds (or owes), in its own currency, at the end of `asOf`; null when no statement or person has said. */
  balance: number | null; asOf?: Day;
  /** The currency that is summed in, and what it comes to there (balances.ts, `Holding`). */
  counted: string; worth: number | null;
  /** What went out of it in `month`, the last month it is known in (this one, when it has no lines). */
  spent: number; month: string;
  due?: StatementDue;
  /** A card's: what its last statement asks for, and by when, as long as it is not paid. */
  pay?: CardDue;
};
/** `standing`: how a month stands against the one before; where there is nothing to set it against, how much of it the statements tell of, when that is not all. */
export type HomeMonths = { currency: string; months: MonthSum[]; first: string; standing: (month: string) => Standing | Cover | null };
export type Home = {
  lines: number;
  categories: Category[];
  own: Set<string>;
  months: HomeMonths[];
  accounts: HomeAccount[];
  worth: Net[];
  lefts: Left[];
  ahead: { currency: string; items: Due[] }[];
  budgets: Progress[];
  goals: { goal: Goal; p: GoalProgress }[];
  /** Some account could hold a goal. */
  goalReady: boolean;
  statements: StatementDue[];
  /** This month has lines the findings may speak of. */
  active: boolean;
  /** The accounts are in more than one currency (told in one, or not: onemoney.ts). */
  mixed: boolean;
};

/** What lands in the next two weeks, today included. */
export const AHEAD_DAYS = 14;
/** What is left to spend is only said while the lines are this recent: later than that, too much has gone out unseen. */
const LEFT_DAYS = 7;

/** One account as its transactions show it at their head: what it holds, how far it is known and when its next statement is. */
export function accountNow(store: Store, today: Day, id: string): Pick<HomeAccount, "balance" | "asOf" | "due" | "pay"> {
  const known = netWorth(store, today).holdings.find((h) => h.account.id === id)?.today, due = statementsDue(store, today).find((s) => s.account === id), pay = duesOf(store, today).find((d) => d.card === id && !isPaid(d));
  return { balance: known?.amount ?? null, ...(known?.asOf ? { asOf: known.asOf } : {}), ...(due ? { due } : {}), ...(pay ? { pay } : {}) };
}

/** `most`: how many months the bars show. Drawn once for each version of the book: coming back to the home finds it ready. */
export const homeOf = (book: Store, today: Day, most: number): Home => {
  const store = inOne(book);
  return onceFor(store, `home ${today} ${most}`, () => draw(store, today, most));
};

function draw(store: Store, today: Day, most: number): Home {
  const held = accounts(store).filter((a) => !a.closed), of = new Map(held.map((a) => [a.id, a]));
  const lines = txns(store).filter((l) => of.has(l.account));
  const book = bookOf(store);
  const first = `${monthOf(today)}-01`, end = addDays(addMonths(first, 1), -1);
  // (somebody back after months away sees the last months that are known, not a row of bare stems; one who went on writing down cash was not away)
  const reach = reachOf(store, today, lines), stopped = stoppedAt(reach, today), back = stopped === null || lines.some((l) => l.posted <= today && monthOf(l.posted) > monthOf(stopped)) ? null : `${monthOf(stopped)}-01`;
  const data = overviewData(store, { from: addMonths(back ?? first, -LOOKBACK_MONTHS), to: end, asOf: today, back: addMonths(back ?? first, -SELDOM_MONTHS) }, lines.map((txn) => ({ txn, currency: of.get(txn.account)!.currency })));
  const counts = new Map<string, number>(), perAccount = new Map<string, number>();
  for (const l of lines) {
    perAccount.set(l.account, (perAccount.get(l.account) ?? 0) + 1);
    if (l.posted <= today) counts.set(of.get(l.account)!.currency, (counts.get(of.get(l.account)!.currency) ?? 0) + 1);
  }
  const paid = paidOver(store, reach, data);
  // (the currency most lines are in comes first)
  const months = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([currency]): HomeMonths => {
    const list = monthsOf(data, currency, back === null ? today : addDays(addMonths(back, 1), -1), most, paid);
    const using = [...reach.values()].filter((r) => r.currency === currency && r.spending && !r.excluded && inUse(r, today));
    const known = new Map<string, Standing | Cover | null>();
    return {
      currency, months: list, first: monthShown(list, today, using.map((r) => followedTo(r, today))) ?? monthOf(today),
      standing: (month) => {
        if (!known.has(month)) known.set(month, standingOf(data, currency, month, today, reach) ?? coverOf(store, reach, today, `${month}-01`, addDays(addMonths(`${month}-01`, 1), -1), currency));
        return known.get(month)!;
      },
    };
  }).filter((m) => m.months.length > 0);
  const totals = summarize(data.entries, data.kindOf, { from: first, to: today }), budgets = budgetsOf(store);
  const { holdings, totals: worth } = netWorth(store, today);
  const statements = lines.length ? statementsDue(store, today) : [];
  // (an account is shown in its own currency, and a goal in its account's, whatever the sums are told in)
  const own = rawOf(store), ownAccounts = new Map(accounts(own).map((a) => [a.id, a])), pays = new Map(duesOf(own, today).filter((d) => !isPaid(d)).map((d) => [d.card, d]));
  const ownData = own === store ? data : overviewData(own, { from: addMonths(first, -LOOKBACK_MONTHS), to: end, asOf: today });
  const spentIn = (account: string, currency: string, month: string): number =>
    summarize(ownData.entries.filter((e) => e.account === account), data.kindOf, { from: `${month}-01`, to: today < addDays(addMonths(`${month}-01`, 1), -1) ? today : addDays(addMonths(`${month}-01`, 1), -1) })[currency]?.spending ?? 0;
  return {
    lines: lines.length, categories: [...book.categories], own: new Set(book.aliases.map((a) => a.name)), months, worth, statements,
    accounts: held.map((a) => {
      const holding = holdings.find((h) => h.account.id === a.id)!, known = holding.today, due = statements.find((s) => s.account === a.id);
      const month = monthOf(reach.get(a.id)?.to ?? today), { currency } = ownAccounts.get(a.id)!;
      return {
        id: a.id, name: a.name, kind: a.kind, ...(a.wallet ? { wallet: a.wallet } : {}), currency, lines: perAccount.get(a.id) ?? 0,
        balance: known?.amount ?? null, counted: holding.counted, worth: holding.worth, ...(known?.asOf ? { asOf: known.asOf } : {}), spent: spentIn(a.id, currency, month), month, ...(due ? { due } : {}), ...(pays.has(a.id) ? { pay: pays.get(a.id)! } : {}),
      };
    }),
    lefts: lines.length ? leftToSpend(store, today, data).filter(isLeft).filter((l) => daysBetween(l.through, today) <= LEFT_DAYS) : [],
    ahead: lines.length ? aheadOf(store, today, addDays(today, AHEAD_DAYS - 1), data) : [],
    budgets: budgets.length ? progressOf(budgets, totals, today, billsOf(store, today, data)) : [],
    goals: goalsOf(own).map((goal) => ({ goal, p: goalProgressOf(goal, own, today) })),
    goalReady: goalAccounts(store).length > 0,
    mixed: new Set(held.map((a) => ownAccounts.get(a.id)!.currency)).size > 1,
    active: txns(store).some((t) => t.owed !== undefined) || hasActivity(data, today, new Set(held.filter((a) => a.excluded).map((a) => a.id))),
  };
}
