/** Read-only descriptions of the person's past (ACC-4): in one currency (onemoney.ts), or in each account's own. */
import { monthly, summarize, type Entry, type Totals } from "../core/analytics";
import { CARD_BILL, classify, merchantOf, whoOf, type CategoryKind, type Classified } from "../core/classify";
import { addDays, addMonths, monthOf, type Day } from "../core/dates";
import { howName, isMove, moveName, said } from "../core/how";
import { add, total } from "../core/money";
import { fold } from "../core/text";
import { tidyName } from "../core/tidyname";
import type { Charge } from "../core/recurring";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { cancelledOf, isOf } from "./cancelled";
import { accounts, bookOf, txns } from "./ledger";
import { onceFor } from "./once";
import { inOne } from "./onemoney";
import { standingOf, type Standing } from "./month";
import { coverOf, lastKnown, paidOver, reachOf, type Cover } from "./reach";
import { LOOKBACK_MONTHS, SELDOM_MONTHS, seriesOf, type Series } from "./series";

export type Share = { category: string | null; amount: number };
/** A month's money in and out. `known`: false where the records do not say what came in (month.ts, `MonthSum`). */
export type Flow = { month: string; income: number; spending: number; net: number; known?: false };
/** A merchant's month: money out less money back, and how many lines (the lines `listed` shows for its `MerchantPick`). */
export type MerchantMonth = { merchant: string; amount: number; lines: number };
export type CurrencyView = {
  currency: string;
  totals: Totals;
  spending: Share[];
  income: Share[];
  flow: Flow[];
  recurring: Series[];
  recurringYearly: number;
  /** C55: the month's top merchants by money out less money back, at most 5; none whose lines net to zero or less. */
  merchants: MerchantMonth[];
  /** What had gone out by the end of each day of the month (as far as it is known, and so far when it is this one), and of the month before. */
  current: number[];
  previous: number[];
  /** How the month stands against the one before it, as the home says it. */
  standing: Standing | Cover | null;
  /** False where the month's records do not say what came in. */
  known?: false;
};
export type Overview = { months: string[]; month: string | null; asOf: Day | null; currencies: CurrencyView[] };

const empty = (): Totals => ({ income: 0, spending: 0, net: 0, byCategory: {}, unsortedOut: 0, unsortedIn: 0, movedOut: 0, movedIn: 0, count: 0 });

export const overviewOf = (book: Store, o: { month?: string; today: Day }): Overview => {
  const store = inOne(book);
  return onceFor(store, `overview ${o.today} ${o.month ?? ""}`, () => draw(store, o));
};

function draw(store: Store, o: { month?: string; today: Day }): Overview {
  const kept = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
  const lines = txns(store).filter((t) => kept.has(t.account));
  const months = [...new Set(lines.map((t) => monthOf(t.posted)))].sort().reverse();
  const month = o.month && months.includes(o.month) ? o.month : months[0] ?? null;
  if (month === null) return { months, month, asOf: null, currencies: [] };
  const first = `${month}-01`;
  const last = addDays(addMonths(first, 1), -1);
  const reach = reachOf(store, o.today, lines);
  const asOf = o.today < last ? o.today : last;
  const from = addMonths(first, -LOOKBACK_MONTHS), back = addMonths(first, -SELDOM_MONTHS);
  const firstMonths = new Map<string, string>();
  for (const txn of lines) {
    const currency = kept.get(txn.account)!.currency;
    const postedMonth = monthOf(txn.posted);
    if (!firstMonths.has(currency) || postedMonth < firstMonths.get(currency)!) firstMonths.set(currency, postedMonth);
  }
  const { entries, charges, kindOf } = overviewData(store, { from, to: last, asOf, back }, lines.map((txn) => ({ txn, currency: kept.get(txn.account)!.currency })));
  const paid = paidOver(store, reach, { entries, kindOf }), blind = (currency: string, month: string): { known?: false } => (paid(currency, `${month}-01`, addDays(addMonths(`${month}-01`, 1), -1)) ? {} : { known: false });
  const chosen = summarize(entries, kindOf, { from: first, to: last });
  const history = monthly(entries, kindOf);
  // (seen from the month's last day, or today; an account as far as its statements go, if that is less)
  const seen = (account: string): Day => [reach.get(account)?.seen ?? asOf, asOf].sort()[0]!;
  const recurring = seriesOf(charges, seen);
  const shares = (totals: Totals, kind: "expense" | "income"): Share[] => {
    const rows: Share[] = Object.entries(totals.byCategory).filter(([id]) => kindOf(id) === kind).map(([category, amount]) => ({ category, amount }));
    rows.push({ category: null, amount: kind === "expense" ? totals.unsortedOut : totals.unsortedIn });
    return rows.filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? ""));
  };
  // (the month's lines by merchant, by the same rule as a merchant's lines, C53: not a move, not a transfer category)
  const book = bookOf(store);
  const merchants = (currency: string): MerchantMonth[] => {
    const by = new Map<string, MerchantMonth>();
    for (const txn of lines) {
      if (txn.posted < first || txn.posted > last || kept.get(txn.account)!.currency !== currency || txn.pair !== undefined) continue;
      const classified = classify(txn, book);
      if (kindOf(classified.category ?? "") === "transfer" || classified.category === CARD_BILL) continue;
      const name = merchantOf(txn, classified), key = fold(name);
      const was = by.get(key);
      by.set(key, was ? { merchant: was.merchant, amount: add(was.amount, -txn.amount), lines: was.lines + 1 } : { merchant: name, amount: -txn.amount, lines: 1 });
    }
    return [...by.values()].filter((m) => m.amount > 0).sort((a, b) => b.amount - a.amount || (a.merchant < b.merchant ? -1 : a.merchant > b.merchant ? 1 : 0)).slice(0, 5);
  };
  const currencies = [...new Set(entries.map((e) => e.currency))].sort((a, b) => (chosen[b]?.count ?? 0) - (chosen[a]?.count ?? 0) || a.localeCompare(b)).map((currency): CurrencyView => {
    const totals = chosen[currency] ?? empty();
    const flow: Flow[] = [];
    const earliest = monthOf(addMonths(first, -5));
    for (let m = firstMonths.get(currency)! > earliest ? firstMonths.get(currency)! : earliest; m <= month; m = monthOf(addMonths(`${m}-01`, 1))) {
      const t = history[m]?.[currency] ?? empty();
      flow.push({ month: m, income: t.income, spending: t.spending, net: t.net, ...blind(currency, m) });
    }
    const found = recurring.filter((r) => r.currency === currency);
    // (day by day as far as anything tells of it: a level end would say that nothing was spent since)
    const known = lastKnown(reach, o.today, currency), through = known >= first && known < asOf ? known : asOf;
    return { currency, totals, spending: shares(totals, "expense"), income: shares(totals, "income"), flow, recurring: found, recurringYearly: total(found.map((r) => r.yearly)), merchants: merchants(currency),
      current: paceOf(entries, kindOf, currency, first, through), previous: paceOf(entries, kindOf, currency, addMonths(first, -1), addDays(first, -1)),
      standing: standingOf({ entries, kindOf }, currency, month, o.today, reach) ?? coverOf(store, reach, o.today, first, addDays(addMonths(first, 1), -1), currency), ...blind(currency, month) };
  });
  return { months, month, asOf, currencies };
}

/** The merchant the overview names (classify.ts). */
export { merchantOf as lineMerchant };

/**
 * What a line is called where nothing knows its merchant: whom the money went to or came from, as its statement says,
 * tidied for showing. Money moved to or from somebody keeps the word that says so ("e-Transfer to Mira"); a line whose
 * wording names nobody is called by how its money moved, without the bank's number.
 */
export function lineTitle(txn: Pick<Txn, "description" | "memo">): string {
  const who = whoOf(txn), { how, who: named } = said(txn.description);
  if (who === txn.description) return tidyName(named === "" && how !== "" ? howName(how) : who);
  // (each tidied by itself: one of the two can be all in capitals and the other not)
  return isMove(how) ? `${tidyName(moveName(how))} ${tidyName(who)}` : tidyName(who);
}

/** The statement's own words for whom a line is about: all of them where they name nobody. */
export function titleWords(txn: Pick<Txn, "description" | "memo">): string {
  const who = whoOf(txn), { how } = said(txn.description);
  return who !== txn.description && isMove(how) ? `${moveName(how)} ${who}` : who;
}

/** What was charged at most this many times since `from` is looked for before it too. */
const SELDOM = 3;
/** A line's words without its numbers, to tell the same payee by: cheaply, and only near enough. */
const wordsOf = (txn: Txn): string => txn.description.replace(/[\d#*.,:/\s-]+/g, " ");

/** The lines from `back` to before `from` whose words were charged from then to `to`, but seldom: a yearly bill's, not a shop's. */
function seldomBefore(source: readonly { txn: Txn; currency: string }[], { back, from, to }: { back: Day; from: Day; to: Day }): readonly { txn: Txn; currency: string }[] {
  const old = source.filter(({ txn }) => txn.posted >= back && txn.posted < from && txn.amount < 0), times = new Map<string, number>();
  if (old.length) for (const { txn } of source) if (txn.posted >= from && txn.posted <= to && txn.amount < 0) {
    const words = wordsOf(txn);
    times.set(words, (times.get(words) ?? 0) + 1);
  }
  return old.filter(({ txn }) => (times.get(wordsOf(txn)) ?? SELDOM + 1) <= SELDOM);
}

/**
 * Shared read-only classification; summarize remains the authority for splits, moves and refunds. `back`: the charges
 * go back to this day for what is seldom charged (the entries do not).
 */
export function overviewData(store: Store, o: { from: Day; to: Day; asOf: Day; back?: Day }, source?: readonly { txn: Txn; currency: string }[]) {
  if (!source) {
    const kept = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
    source = txns(store).filter((txn) => kept.has(txn.account)).map((txn) => ({ txn, currency: kept.get(txn.account)!.currency }));
  }
  const book = bookOf(store);
  const kinds = new Map(book.categories.map((c) => [c.id, c.kind]));
  const kindOf = (id: string) => kinds.get(id);
  const entries: (Entry & { account: string })[] = [];
  const charges: (Charge & { account: string })[] = [];
  // money in that the overview counts as income (an income category, or not filed yet): where pay is found (C77)
  const incomes: (Charge & { account: string })[] = [];
  // (cancelled by then, as the person says: it is among what was charged, and is not to come: ACC-12)
  const gone = cancelledOf(store).filter((c) => c.on <= o.asOf);
  const charge = (txn: Txn, currency: string, classified: Classified): boolean => {
    if (txn.posted > o.asOf || txn.amount >= 0 || txn.pair !== undefined || kindOf(classified.category ?? "") === "transfer") return false;
    const c = { id: txn.id, posted: txn.posted, amount: txn.amount, currency, merchant: merchantOf(txn, classified), account: txn.account, ...(txn.splits?.length ? {} : { category: classified.category }) };
    charges.push(gone.some((g) => c.posted <= g.on && isOf(g, c)) ? { ...c, over: true } : c);
    return true;
  };
  if (o.back !== undefined) for (const { txn, currency } of seldomBefore(source, { back: o.back, from: o.from, to: o.to })) charge(txn, currency, classify(txn, book));
  for (const { txn, currency } of source) {
    // The month list and first month need dates only. Never classify years of history.
    if (txn.posted < o.from || txn.posted > o.to) continue;
    const classified = classify(txn, book);
    entries.push({ account: txn.account, posted: txn.posted, amount: txn.amount, currency, category: classified.category, pair: txn.pair, splits: txn.splits });
    if (charge(txn, currency, classified)) continue;
    if (txn.posted <= o.asOf && txn.amount > 0 && txn.pair === undefined && !txn.splits?.length
      && classified.source !== "back" && (classified.category === null || kindOf(classified.category) === "income")) {
      incomes.push({ id: txn.id, posted: txn.posted, amount: txn.amount, currency, merchant: merchantOf(txn, classified), account: txn.account });
    }
  }
  return { entries, charges, incomes, kindOf };
}

/**
 * Spending so far in one currency, day by day from `start` to `end`: the dashboard's pace line. Each entry is counted
 * once, on its own day, and the days are added up (summarize counts each entry by itself, so the running total is the
 * same as summarizing from `start` to each day, without going over every entry again for every day).
 */
export function paceOf(entries: readonly Entry[], kindOf: (id: string) => CategoryKind | undefined, currency: string, start: Day, end: Day): number[] {
  const days = new Map<Day, Entry[]>();
  for (const e of entries) if (e.currency === currency && e.posted >= start && e.posted <= end) {
    const day = days.get(e.posted) ?? [];
    day.push(e); days.set(e.posted, day);
  }
  const values: number[] = [];
  let spent = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    spent = add(spent, summarize(days.get(day) ?? [], kindOf)[currency]?.spending ?? 0);
    values.push(spent);
  }
  return values;
}
