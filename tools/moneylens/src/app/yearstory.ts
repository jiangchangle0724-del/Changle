/**
 * A year told as a story (25 December 2026): what its flowers are made of, the month that stood out, the place gone to
 * most, how the week goes, what was kept, and what the flower means. All of it from the person's own lines, on the
 * device; it describes and never judges. Read by the year's story (web/app/ui/Year.tsx) and its poster.
 */
import { summarize } from "../core/analytics";
import { CARD_BILL, classify } from "../core/classify";
import { daysBetween, dayNumber, type Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";
import { monthsOf, sharesOf, type MonthSum } from "./month";
import { onceFor } from "./once";
import { inOne } from "./onemoney";
import { lineMerchant, overviewData, type Share } from "./overview";
import { paidOver, reachOf } from "./reach";

export type YearStory = {
  year: string;
  currency: string;
  /** Its months, from the first with a line to the last. */
  months: MonthSum[];
  lines: number;
  /** The whole year, as one month would be: its categories, what came in and what was left. */
  whole: MonthSum;
  /** The month most was spent in, what the others come to on average, and the category that made most of the difference. */
  most: { month: string; amount: number; usual: number; why?: { category: string; by: number } } | null;
  /** Where they went most often. */
  place: { merchant: string; category: string; times: number; amount: number } | null;
  /** What each day of the week comes to on average, Monday first, and the one most is spent on. */
  week: { days: number[]; top: number } | null;
  /** The day most was spent on, and where, when it was one place. */
  day: { day: Day; amount: number; merchant?: string } | null;
  /** What the flower means: the category there was most of beside the bills, "kept" or "mixed". */
  meaning: string;
};

/** Paid because it is due, whatever the year was like: no part of what the person chose. */
const DUE = new Set(["housing", "utilities", "insurance", "fees", "taxes", "subscriptions", CARD_BILL]);
/** Places one goes to for themselves. (Not the bus, the pharmacy, or a name nothing has filed: that may be a person's.) */
const PLACES = new Set(["groceries", "dining", "shopping", "entertainment"]);
/** With fewer months or lines than this there is no story yet. */
const MONTHS = 2, LINES = 20;

/** The year's story, in the currency most of its lines are in; null when there is too little of it to tell. */
export const storyOf = (book: Store, year: string, today: Day): YearStory | null => {
  const store = inOne(book);
  return onceFor(store, `story ${year} ${today}`, () => tell(store, year, today));
};

function tell(store: Store, year: string, today: Day): YearStory | null {
  const first = `${year}-01-01`, end = `${year}-12-31`, last = today < end ? today : end;
  const held = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a.currency]));
  const all = txns(store).filter((l) => held.has(l.account) && l.posted >= first && l.posted <= last);
  const count = new Map<string, number>();
  for (const l of all) count.set(held.get(l.account)!, (count.get(held.get(l.account)!) ?? 0) + 1);
  const currency = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  if (currency === undefined) return null;
  const lines = all.filter((l) => held.get(l.account) === currency);
  const data = overviewData(store, { from: first, to: last, asOf: last }, lines.map((txn) => ({ txn, currency })));
  const months = monthsOf(data, currency, last, Number(last.slice(5, 7)), paidOver(store, reachOf(store, last), data));
  while (months.at(-1)?.lines === 0) months.pop();
  if (lines.length < LINES || months.filter((m) => m.spending > 0).length < MONTHS) return null;
  const total = summarize(data.entries, data.kindOf)[currency]!;
  const whole: MonthSum = { month: year, spending: total.spending, income: total.income, net: total.net, lines: lines.length, shares: sharesOf(total, data.kindOf),
    // (what was kept of a year is only known where every month of it says what came in)
    ...(months.some((m) => m.lines > 0 && m.known === false) ? { known: false as const } : {}) };

  // what they chose to spend: each line by its category, and where
  const book = bookOf(store), places = new Map<string, NonNullable<YearStory["place"]>>(), days = new Map<Day, { amount: number; at: Map<string, number> }>();
  const week = [0, 0, 0, 0, 0, 0, 0];
  let chosen = 0;
  for (const txn of lines) {
    if (txn.pair !== undefined || txn.splits?.length || txn.amount >= 0) continue;
    const classified = classify(txn, book), { category } = classified;
    if (category === null || data.kindOf(category) !== "expense" || DUE.has(category)) continue;
    const merchant = lineMerchant(txn, classified), day = txn.date ?? txn.posted, amount = -txn.amount;
    chosen++;
    week[(dayNumber(day) + 3) % 7]! += amount; // (1 January 1970 was a Thursday)
    const on = days.get(day) ?? { amount: 0, at: new Map<string, number>() };
    on.amount += amount;
    on.at.set(merchant, (on.at.get(merchant) ?? 0) + amount);
    days.set(day, on);
    if (!PLACES.has(category) || !merchant) continue;
    const place = places.get(merchant) ?? { merchant, category, times: 0, amount: 0 };
    place.times++;
    place.amount += amount;
    places.set(merchant, place);
  }
  const place = [...places.values()].sort((a, b) => b.times - a.times || b.amount - a.amount || a.merchant.localeCompare(b.merchant))[0];
  return {
    year, currency, months, lines: lines.length, whole,
    most: mostOf(months), place: place && place.times >= 3 ? place : null,
    week: chosen >= 30 ? weekOf(week, days) : null, day: dayOf(days), meaning: meaningOf(whole),
  };
}

function mostOf(months: readonly MonthSum[]): YearStory["most"] {
  const lived = months.filter((m) => m.spending > 0), most = lived.reduce((best, m) => (m.spending > best.spending ? m : best), lived[0]!), others = lived.filter((m) => m !== most);
  if (others.length < 2) return null;
  const mean = (of: (m: MonthSum) => number): number => Math.round(others.reduce((sum, m) => sum + of(m), 0) / others.length);
  const usual = mean((m) => m.spending), by = most.spending - usual;
  // (hardly more than the others: no month stood out)
  if (by * 20 < usual) return null;
  const why = most.shares.filter((s): s is Share & { category: string } => s.category !== null)
    .map(({ category, amount }) => ({ category, by: amount - mean((m) => m.shares.find((s) => s.category === category)?.amount ?? 0) })).sort((a, b) => b.by - a.by)[0];
  return { month: most.month, amount: most.spending, usual, ...(why && why.by * 5 >= by * 2 ? { why } : {}) };
}

/** Only when one day of the week really stands out, over two months at least. */
function weekOf(sums: readonly number[], days: ReadonlyMap<Day, unknown>): YearStory["week"] {
  const known = [...days.keys()].sort(), from = known[0]!, to = known.at(-1)!, span = daysBetween(from, to) + 1;
  if (span < 56) return null;
  const each = sums.map((sum, i) => {
    const ahead = (i - (dayNumber(from) + 3) % 7 + 7) % 7;
    return Math.round(sum / Math.max(1, Math.floor((span - 1 - ahead) / 7) + 1));
  });
  const top = each.indexOf(Math.max(...each)), others = each.reduce((sum, n, i) => sum + (i === top ? 0 : n), 0) / 6;
  return each[top]! >= others * 1.25 ? { days: each, top } : null;
}

function dayOf(days: ReadonlyMap<Day, { amount: number; at: ReadonlyMap<string, number> }>): YearStory["day"] {
  const sorted = [...days].sort((a, b) => b[1].amount - a[1].amount || a[0].localeCompare(b[0]));
  if (sorted.length < 10) return null;
  const [day, { amount, at }] = sorted[0]!, [merchant, there] = [...at].sort((a, b) => b[1] - a[1])[0]!;
  return { day, amount, ...(merchant && there * 5 >= amount * 3 ? { merchant } : {}) };
}

/** What the flower of a year, or of a month, means. */
export function meaningOf(year: Pick<MonthSum, "shares" | "income" | "net" | "known">): string {
  const chosen = year.shares.filter((s): s is Share & { category: string } => s.amount > 0 && s.category !== null && s.category !== "other" && !DUE.has(s.category));
  if (year.known !== false && year.income > 0 && year.net * 5 >= year.income * 2) return "kept";
  const sum = chosen.reduce((sum, s) => sum + s.amount, 0);
  return chosen[0] && chosen[0].amount * 100 >= sum * 28 ? chosen[0].category : "mixed";
}
