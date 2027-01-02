/**
 * Ask answers a question from the same open ledger as every other screen, on this device: what the lines add up to, and
 * where things stand (balances, what is left to spend, budgets, goals, what is due). What a question says is read by
 * asked.ts; here it is decided what it asks for, and worked out. The caller owns the clock, the question's lifetime and
 * the words around the figures. A question it does not wholly understand is never answered as if it did.
 */
import { summarize } from "../core/analytics";
import { CARD_BILL, CARD_PAYMENT, haystack, whoOf, writtenMerchant } from "../core/classify";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { parseAmount } from "../core/amounts";
import { add, total } from "../core/money";
import type { Rhythm } from "../core/recurring";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { feastAt } from "./feasts";
import { isETransfer } from "../core/how";
import { fits, read, type Asked, type LinesOf, type Part, type Word } from "./asked";
import { tripAsked, type TripsTold } from "./asktrips";
import { tripsOf } from "./trips";
import { balancesOn } from "./balances";
import { budgetsOf, progressOf, type Progress } from "./budgets";
import { cardsAhead, lastPlanned, thenOf, type Move, type Then } from "./calendar";
import type { Goal, GoalProgress } from "./goals";
import { homeOf, type Home, type HomeAccount } from "./home";
import { wholeMove } from "./insightBasics";
import { insightsOf, visibleInsights, type Insight } from "./insights";
import { cancelledOf, isOf, type Cancelled } from "./cancelled";
import { accounts as accountsOf } from "./ledger";
import { duesOf, isPaid } from "./dues";
import { aheadOf, isLeft, leftToSpend, type Due, type Left } from "./left";
import { movedOf, standingOf, type Standing } from "./month";
import { onceFor } from "./once";
import { inOne, rawOf } from "./onemoney";
import { lineMerchant } from "./overview";
import { stillOut } from "./paidback";
import { taxSeason } from "./taxseason";
import { fileBy, taxTimeOf, type TaxKind, type TaxTime } from "./taxtime";
import { inCategories, queryIndex, queryLines } from "./query";
import { allKnown, coverOf, FRESH_DAYS, knownTo, paidOver, reachOf, STARTS_BY, stoppedAt, wholeBy, type Cover, type Reach } from "./reach";
import { nextOf, seriesOf, type Known, type Series } from "./series";
import { statementsDue } from "./statements";
import { counted, nearTwice, twice, type Shown } from "./transactions";
import { before, covers, nextDay, unitOf, written, type Unit, type When } from "./when";

/** What is asked of the lines. */
export type Intent = "total" | "count" | "average" | "compare" | "extreme" | "list" | "trend" | "forecast" | "yearly"
  | "where" | "kept" | "why" | "latest" | "recurring" | "first" | "every" | "share" | "rise" | "fresh" | "newShops";
export type Chip = {
  kind: Part["kind"] | "text"; text: string;
  /** The question without it. */
  without: string;
  not?: boolean;
  /** What it stands for, to be said in the other language than it was asked in: a category's ids, a time. */
  ids?: string[]; when?: When;
  /** A thing that is bought ("咖啡"), not a shop. */
  thing?: boolean;
  /** Lines of a kind that has a name of its own (asked.ts). */
  of?: LinesOf;
  /** What a part of it is asked of, and not the part ("房租占收入多少"). */
  whole?: true;
  /** Money that was moved, or paid to a card, and not spent. */
  moved?: true;
};
/** `ids`: the lines behind it; `category`: the one its last line is in. */
export type Bar = { label: string; value: number; ids?: string[]; category?: string | null; account?: string };
/** One line as an answer shows it. `amount`: what it adds to the answer, with the bank's sign. */
export type AskLine = { id: string; posted: Day; merchant: string; category: string | null; amount: number };
export type AskFigure = {
  currency: string;
  /** Whole minor units, except a count. The lines are the evidence for an estimate or average. */
  value: number;
  ids: string[];
  /** Only split lines whose contribution differs from the full posting. Keep the bank's sign. */
  parts?: Map<string, number>;
  count: number;
  /** How many an average of single payments is shared by: what was given back is none of them. */
  times?: number;
  bars: Bar[];
  chart?: "months" | "merchants" | "periods" | "categories";
  /** The lines to show, the first few of them. */
  lines?: AskLine[];
  /** Where it went, by category, the most first, with the lines of each. */
  shares?: { category: string | null; amount: number; ids: string[]; parts?: Map<string, number> }[];
  months?: number;
  /** An average for each day or week of `days` days; a year of it at the rate of `months` months. Tenths of a time, where it is how often (`often`). */
  per?: "day" | "week" | "year";
  days?: number;
  baseline?: number;
  /** The earlier one of two times over the days that the later one is known for, when that is not all of it: what the two are set against each other by. */
  same?: number;
  /** Which of the two that is: what is asked about, when it is the earlier one ("上个月比这个月多吗"). */
  sameOf?: "now" | "then";
  /** Some account's statements do not go as far as today, or as the later time does. */
  partial?: true;
  /** The baseline is what is usual: the average of so many months. */
  usual?: number;
  /** The two times that are compared, when the question named only one of them, or none. */
  now?: When;
  then?: When;
  extreme?: "month" | "day" | "merchant" | "line" | "account";
  least?: boolean;
  /** So many shops together, and whether it is how often rather than how much. */
  top?: number;
  often?: boolean;
  label?: string;
  on?: Day;
  /** How a month stands against the one before it, and what did it. */
  standing?: Standing;
  month?: string;
  moved?: { name: string | null; by: number; now: number }[];
  income?: number;
  spending?: number;
  series?: { merchant: string; category: string | null; amount: number; rhythm: Rhythm; next: Day; yearly: number; ids: string[] }[];
  last?: number;
  /** The last few of them, and no more. */
  few?: number;
  /** So many days from one time to the next. */
  every?: number;
  /** The first of each came on this day or later. */
  since?: Day;
  /** So many accounts are on neither side of a comparison: their records begin after the earlier of the two times. */
  apart?: number;
  /** What it is a part of: all that was spent, or all that came in (`ofIncome`). */
  whole?: number;
  ofIncome?: boolean;
  /** What a steady charge, or pay, was and is, and since when; and how many were looked at. */
  rises?: { merchant: string; category: string | null; from: number; to: number; on: Day; ids: string[] }[];
  steady?: { merchant: string; category: string | null; amount: number; ids: string[] }[];
  /** A weekend's day against a day between them, without what keeps coming (`value` against `baseline`). */
  week?: true;
};
/** Where things stand, which no list of lines says. */
export type Told =
  /** `on`: an earlier day that is asked about, with what there is now beside it (`now`, where both are known). */
  | { about: "have" | "owe"; accounts: HomeAccount[]; totals: { currency: string; amount: number | null; owed: number; asOf?: Day; now?: number }[]; all: boolean; on?: Day }
  /** `none`: why it cannot be told: too few months, no pay that keeps coming, or statements that end too long ago (`through`). */
  | { about: "left"; lefts: Left[]; none?: { missing: "history" | "pay" } | { missing: "recent"; through: Day; some?: true }; cost?: { amount: number; currency: string }; daily: boolean }
  /** What came in is not in the records, over some of the time asked about (`part`) or all of it: nor is what was kept. */
  | { about: "blind"; part: boolean }
  /** The months that went over, of those looked at, by the budgets there are now: in each, which ones, and by how much together. */
  | { about: "overMonths"; of: number; months: { month: string; categories: string[]; by: number; currency: string }[] }
  /** `month`: one that is over, by the budgets there are now. */
  | { about: "budget"; budgets: Progress[]; missing: string[]; month?: When }
  | { about: "goals"; goals: { goal: Goal; p: GoalProgress }[] }
  /** `named`: not pay, but something else by its name that keeps coming in. */
  | { about: "bills" | "payday"; from: Day; to: Day; ahead: { currency: string; items: Due[] }[]; named?: true }
  /** What the account pay lands in will have: on a day, after a bill, or on its lowest day up to one. `last`: as far as that can be told; `other`: the account the bill comes from, when it is not that one; `enough`: whether there is enough for it is what was asked. */
  | { about: "then"; why: "day" | "bill" | "enough"; on: Day; last: Day; thens: Then[]; bill?: Due | Move; enough?: boolean; other?: HomeAccount }
  /** `least`: the least each card's last statement asks for, where that is what was asked. */
  | { about: "card"; ahead: { currency: string; items: Move[] }[]; owed: HomeAccount[]; least?: { card: string; amount: number }[] }
  /** What others still owe the person (ACC-11), the longest waited for first: what is left of each, and the line it is of. */
  | { about: "waiting"; totals: { currency: string; left: number; lines: AskLine[] }[] }
  /** What of a year is for its tax return (ACC-9), all of it or the one kind that is asked about (`only`), and by when it is filed. `back`: what comes back of it is what was asked about, and none has come yet; `owed`: how much is to be paid, which only the return says. */
  | { about: "tax"; year: string; by: Day; time: TaxTime | null; only?: TaxKind; back?: boolean; owed?: boolean }
  /** What the home noticed (insights.ts), when that is what is asked for. */
  | { about: "findings"; items: Insight[] }
  /** What can be looked at first to spend less: what keeps coming and is a choice, a year of it; what the banks took in a year; and what the home noticed of it. */
  | { about: "save"; sums: { what: "subscriptions" | "fees"; n: number; yearly: number; currency: string; ids: string[] }[]; items: Insight[] }
  /** Each account's statements, as the home and the import page tell of them (statements.ts): how many are missing, and when the next one can be had. */
  | { about: "statements"; items: { account: string; name: string; last: Day; missing: number; next?: { ready: Day; about?: true } }[] }
  /** Days of a month with nothing bought, out of so many: `days` has each of them. */
  | { about: "quiet"; when: When; days: Day[]; of: number }
  /** What was bought inside a shop, which no statement says; or at what hour. */
  | { about: "inside"; hours?: true }
  /** What the person said is cancelled (ACC-12), each by the last it took before that. */
  | { about: "stopped"; items: { currency: string; lines: AskLine[] }[] }
  /** How long until so much more is kept, at what is kept in a month. */
  | { about: "saveup"; currency: string; amount: number; each: number; months: number }
  /** How many months what there is would last, at what a month takes. */
  | { about: "runway"; currency: string; have: number; each: number; months: number }
  /** Where they have been, and what it took (ACC-13). */
  | TripsTold;
/** `cover`: how much of what is asked about the statements tell of, when that is not all; or, with nothing in for two months, where they stopped. */
export type AskResult =
  | { status: "unknown"; word?: string; help?: boolean }
  | { status: "ambiguous"; number: string }
  | { status: "told"; told: Told; chips: Chip[]; cover?: Cover }
  | { status: "answer"; intent: Intent; chips: Chip[]; income: boolean; results: AskFigure[]; when?: When; cover?: Cover };

type Index = ReturnType<typeof queryIndex>;
function ledger(store: Store, today: Day): Index {
  const index = queryIndex(store);
  return { ...index, rows: index.rows.filter(({ txn, account, classified }) => !account.closed && !account.excluded &&
    txn.posted <= today && !wholeMove({ ...txn, currency: account.currency, category: classified.category }, (id) => index.kinds.get(id))) };
}

// ---- lines, and what they add up to

/**
 * An earlier time beside a later one, like for like, as the home sets a month against the one before it (month.ts): each
 * account over the days of the later one that it is known for (`upTo`), and the same days of the earlier. One whose
 * records only begin after the earlier one did is on neither side (`both`); against a whole year, all there is counts.
 */
function alike(reach: ReadonlyMap<string, Reach>, today: Day, later: When, earlier: When) {
  const upTo = (account: string): Day => {
    const to = reach.get(account)?.to ?? today, known = daysBetween(to, today) <= FRESH_DAYS ? today : to;
    return known < later.to ? known : later.to;
  };
  return {
    upTo,
    both: (l: { account: string }): boolean => earlier.unit === "year" || (reach.get(l.account)?.since ?? "") <= addDays(earlier.from, STARTS_BY - 1),
    same: (l: { account: string; posted: Day }, of: When = earlier): boolean => l.posted <= of.to && (upTo(l.account) >= later.to || l.posted <= addDays(of.from, daysBetween(later.from, upTo(l.account)))),
  };
}

/** What is paid and is no shop that anybody goes to. */
const NO_SHOP: ReadonlySet<string> = new Set(["housing", "utilities", "insurance", "fees", "taxes", "subscriptions", "investing", CARD_BILL]);
const inSubscriptions = inCategories(new Set(["subscriptions"]));

/** `from`: who sent it, where it is somebody's part of what `merchant` was paid (ACC-10). */
type Line = { id: string; account: string; posted: Day; currency: string; merchant: string; from?: string; category: string | null; value: number; part?: number };
type Money = { income: boolean; ids?: readonly string[]; out: readonly string[] };
/** What each row adds to the figure asked for: its part in the categories asked about, or all of it, less what is left out. */
function amounts(rows: Shown[], index: Index, { income, ids, out }: Money): Line[] {
  const lines: Line[] = [];
  for (const { txn, account: { currency }, classified } of rows) {
    const sums = summarize([{ ...txn, currency, category: classified.category }], (id) => index.kinds.get(id))[currency]!;
    const of = (list: readonly string[]): number => total(list.map((id) => sums.byCategory[id] ?? 0));
    const value = (ids ? of(ids) : income ? sums.income : sums.spending) - of(out);
    if (!value) continue;
    const signed = income ? value : -value;
    lines.push({ id: txn.id, posted: txn.posted, account: txn.account, currency, merchant: lineMerchant(txn, classified), category: ids?.length === 1 ? ids[0]! : classified.category,
      value, part: signed === txn.amount ? undefined : signed, ...(classified.of === undefined ? {} : { from: classified.merchant ?? writtenMerchant(whoOf(txn)) }) });
  }
  return lines;
}

function evidence(lines: Line[]) {
  const parts = new Map<string, number>();
  for (const { id, part } of lines) if (part !== undefined) parts.set(id, part);
  return { ids: lines.map((l) => l.id), count: lines.length, ...(parts.size ? { parts } : {}) };
}

function group<T, K>(lines: readonly T[], key: (line: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const line of lines) {
    const k = key(line), list = groups.get(k);
    if (list) list.push(line);
    else groups.set(k, [line]);
  }
  return groups;
}

const sum = (lines: Line[]): number => total(lines.map((l) => l.value));
/** How many times: what was given back, or what friends sent for their part of it, is not one more. */
const visits = (lines: readonly Line[]): number => lines.filter((l) => l.value > 0).length || lines.length;
const descending = (a: Bar, b: Bar): number => b.value - a.value || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
const byMonth = (l: { posted: Day }): string => monthOf(l.posted);
const merchants = (lines: Line[]) => [...group(lines, (l) => fold(l.merchant)).values()].map((hits) => ({ label: hits[0]!.merchant, value: sum(hits), hits })).sort(descending);
const barOf = ({ label, value, hits }: { label: string; value: number; hits: Line[] }): Bar => ({ label, value, ids: hits.map((l) => l.id), category: hits[0]!.category });

/** The charges that keep coming, still going. Two accounts paying one merchant can have different days, as in Insights. */
function active(lines: Line[], seen: Known, gone: readonly Cancelled[]): (Series & { category: string | null })[] {
  const category = new Map(lines.map((l) => [l.id, l.category]));
  return [...group(lines, (l) => l.account).values()].flatMap((list) => seriesOf(list.filter((line) => line.value > 0).map((line) => ({ ...line, amount: -line.value, ...(gone.some((c) => line.posted <= c.on && isOf(c, { ...line, amount: -line.value })) ? { over: true as const } : {}) })), seen))
    .map((r) => ({ ...r, category: category.get(r.ids.at(-1)!) ?? null }));
}

const lastOf = (month: string): Day => addDays(addMonths(`${month}-01`, 1), -1);
/**
 * The months that are wholly in the records: not this one, nor one that some account's statements do not go to the end
 * of (`known`), nor a first one that they begin in the middle of, nor one with hardly a line in it beside the others (a
 * card whose first statement reaches a day or two back).
 */
function wholeMonths(index: Index, currency: string, today: Day, known: Day): string[] {
  const days = index.rows.filter((r) => r.account.currency === currency).map((r) => r.txn.posted), first = days.reduce((a, b) => (b < a ? b : a), today);
  const months = group(days, monthOf), counts = [...months.values()].map((d) => d.length).sort((a, b) => a - b), usual = counts[Math.floor(counts.length / 2)] ?? 0;
  return [...months].filter(([m, d]) => m !== monthOf(today) && wholeBy(m, known) && d.length * 5 >= usual && (m !== monthOf(first) || Number(first.slice(8)) <= STARTS_BY)).map(([m]) => m).sort();
}
/** The month the home opens on: what "so far" is about when no time is said. */
function openOn(store: Store, today: Day): When {
  const month = homeOf(store, today, 6).months[0]?.first ?? monthOf(today);
  return { ...unitOf("month", 0, `${month}-01`), back: month === monthOf(today) ? 0 : 1 };
}

/** The most lines an answer shows by itself; the rest are a press away, in Transactions. */
const SHOWN = 6;
const shownLines = (lines: Line[], income: boolean, most = SHOWN): AskLine[] => lines.slice(0, most).map((l) => ({ id: l.id, posted: l.posted, merchant: l.from ?? l.merchant, category: l.category, amount: income ? l.value : -l.value }));
const largestFirst = (lines: Line[]): Line[] => [...lines].sort((a, b) => b.value - a.value || (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : 1));

/** What went out in each category, the most first: the lines of each are what a press on it opens. */
function sharesIn(rows: Shown[], index: Index, currency: string, out: readonly string[]): NonNullable<AskFigure["shares"]> {
  const by = new Map<string | null, { amount: number; lines: { id: string; part?: number }[] }>();
  for (const { txn, account, classified } of rows) {
    if (account.currency !== currency) continue;
    const sums = summarize([{ ...txn, currency, category: classified.category }], (id) => index.kinds.get(id))[currency]!;
    const put = (category: string | null, amount: number): void => {
      if (!amount || (category !== null && out.includes(category))) return;
      const was = by.get(category) ?? { amount: 0, lines: [] };
      was.amount += amount;
      was.lines.push({ id: txn.id, ...(-amount === txn.amount ? {} : { part: -amount }) });
      by.set(category, was);
    };
    for (const [id, amount] of Object.entries(sums.byCategory)) if (index.kinds.get(id) === "expense") put(id, amount);
    put(null, sums.unsortedOut);
  }
  return [...by].map(([category, { amount, lines }]) => {
    const parts = new Map(lines.flatMap((l) => (l.part === undefined ? [] : [[l.id, l.part] as const])));
    return { category, amount, ids: lines.map((l) => l.id), ...(parts.size ? { parts } : {}) };
  }).filter((s) => s.amount !== 0).sort((a, b) => b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? ""));
}

// ---- which question it is

const unknown = (word?: string): AskResult => ({ status: "unknown", ...(word ? { word } : {}) });
/** Words that say nothing by themselves about what is asked. */
const PLAIN: readonly Word[] = ["filler", "join", "outside", "total", "what", "line", "list", "spent"];
/** What is asked of lines, each a different sum: two of them in one question would need two answers. */
const OPERATIONS: readonly (readonly Word[])[] = [["forecast"], ["yearly"], ["trend"], ["compare", "more"], ["average", "monthly", "weekly", "daily"], ["count", "every"], ["extreme", "least", "month", "topday", "account"], ["where"], ["often"], ["why"], ["kept"], ["latest", "first"], ["share"], ["rise"]];

/** The time a question is about when it names one: everything else it says of time is a day of the week. */
const timesOf = (parts: Part[]): Part[] => parts.filter((p) => p.kind === "time" && !p.when!.days);

/** What a horizon ("下个月", "未来 10 天") means from today. `open`: no end was said ("coming up"), and it is thirty days. */
function horizonOf({ words, parts }: Asked, today: Day): { from: Day; to: Day; open?: true } {
  const next = words.get("next"), said = timesOf(parts)[0], time = said?.when;
  // (「月底前」 is from today on, and 「最近要扣的」 is what comes soon)
  if (time && !(time.to === today && !time.unit && !said.last)) return { from: today > time.from || said.last ? today : time.from, to: time.to };
  if (/月[底末]|end of/.test(words.get("forecast")?.[0] ?? "")) return { from: today, to: unitOf("month", 0, today).to };
  const open = { from: today, to: addDays(today, 30), open: true } as const;
  if (!next) return open;
  const days = /^(?:大后天|后天|明|听|(?:the )?(day after )?tomorrow)/.exec(next[0]);
  if (days) {
    const day = addDays(today, /^大/.test(days[0]) ? 3 : /^后/.test(days[0]) || days[1] ? 2 : 1);
    return { from: day, to: day };
  }
  const zh = /^下一?个?(月|周|星期|礼拜)/.exec(next[0]), en = /^(?:in the |over the )?next (?:(\S+(?: of)?) )?(month|week|day)s?$/.exec(next[0]);
  const count = zh ? null : next[1] ?? en?.[1], unit = zh ? (zh[1] === "月" ? "month" : "week") : en ? en[2]! : next[2] ? (/天|日/.test(next[2]) ? "day" : /周|星期/.test(next[2]) ? "week" : "month") : null;
  const NAMED: Record<string, number> = { two: 2, three: 3, four: 4, six: 6, few: 3, "couple of": 2 };
  if (count) {
    const n = /^\d+$/.test(count) ? Number(count) : NAMED[count] ?? 1;
    return { from: today, to: unit === "month" ? addMonths(today, n) : addDays(today, unit === "week" ? n * 7 : n) };
  }
  if (unit === "month") {
    const first = addMonths(`${monthOf(today)}-01`, 1);
    return { from: first, to: addDays(addMonths(first, 1), -1) };
  }
  if (unit === "week") {
    const monday = addDays(unitOf("week", 0, today).from, 7);
    return { from: monday, to: addDays(monday, 6) };
  }
  return open;
}

/** A time nobody typed, beside what was. */
const during = (when: When): Part => ({ at: 0, end: 0, kind: "time", text: "", when });
/** The accounts that are named, or none of them. */
const idsOf = (accounts: Part[]): ReadonlySet<string> | null => (accounts.length ? new Set(accounts.flatMap((p) => [...p.accounts!])) : null);
/** The bills still to come between two days; those asked about by a name or a kind are the ones its lines were paid to. */
function billsAhead(store: Store, today: Day, index: Index, wanted: Part[], from: Day, to: Day): { currency: string; items: Due[] }[] {
  const names = wanted.length ? new Set(index.rows.filter((r) => wanted.some((p) => fits(p)(r))).map((r) => fold(lineMerchant(r.txn, r.classified)))) : null;
  return aheadOf(store, today, to).map((a) => ({ ...a, items: a.items.filter((d) => d.kind === "bill" && d.day >= from && (!names || names.has(fold(d.name)))) })).filter((a) => a.items.length);
}

/**
 * How things will stand, as the calendar has it (calendar.ts): what there is at the month's end or on another day, what
 * is left after a bill, whether it is enough up to a day, and when a card is to be paid. A day gone by is told as the
 * records have it. `null`: it asks for that, with something in it that cannot be told; `undefined`: it does not ask for it.
 */
function aheadStands(asked: Asked, home: Home, store: Store, today: Day, index: Index, answer: (told: Told) => AskResult): AskResult | null | undefined {
  if (asked.words.has("budget")) return undefined;
  const { words, parts, text } = asked, has = (...list: Word[]): boolean => list.some((w) => words.has(w)), said = (w: Word): string => words.get(w)?.[0] ?? "";
  const only = (...allowed: Word[]): boolean => [...words.keys()].every((w) => (PLAIN.includes(w) && w !== "spent") || allowed.includes(w));
  // (「还信用卡」 is the name of a category too)
  const pays = (p: Part): boolean => p.ids?.length === 1 && p.ids[0] === CARD_PAYMENT, repay = has("repay") || parts.some(pays);
  const rest = parts.some((p) => p.kind === "rest" || p.not), times = timesOf(parts), named = parts.filter((p) => p.kind !== "time" && p.kind !== "amount" && p.kind !== "rest" && !pays(p));
  const accounts = named.filter((p) => p.kind === "account"), bills = named.filter((p) => p.kind !== "account" && p.search === undefined), ids = idsOf(accounts);
  const kindOf = (id: string) => home.accounts.find((a) => a.id === id)?.kind, cards = repay || (accounts.length > 0 && [...ids!].every((id) => kindOf(id) === "credit"));
  const last = lastPlanned(today), monthEnd = unitOf("month", 0, today).to;
  // (「信用卡」 is any of them, one whose payment only the bank's words tell of too; a card by its name is that one)
  const these = accounts.some((p) => p.accountKind === undefined) ? ids : null, mine = (d: Move): boolean => !these || (d.to !== undefined && these.has(d.to));

  // the last payment to a card, or what was paid to it in a time: moves, which no sum of spending has
  if (cards && !bills.length && repay && (has("latest") || (times.length === 1 && times[0]!.when!.from <= today && !has("when", "next", "bills"))) && only("repay", "latest", "when", "owe") && !rest && accounts.length === named.length) return paidToCard(store, today, ids, times[0]?.when);

  // a card's next payment
  if (cards && !bills.length && (has("when", "next", "bills") || has("repay")) && !has("latest", "enough", "after", "afford", "left", "have", "held", "will")) {
    if (rest || accounts.length !== named.length || times.length || !only("repay", "when", "next", "bills", "owe")) return null;
    const { from, to } = /月|month/.test(said("next")) ? horizonOf(asked, today) : { from: today, to: last };
    const ahead = cardsAhead(store, today, from, to).map((a) => ({ ...a, items: a.items.filter((d, i, list) => mine(d) && (from > today || list.findIndex((x) => x.name === d.name) === i)) })).filter((a) => a.items.length);
    const least = /最低|minimum/.test(said("repay")) ? duesOf(store, today).flatMap((d) => (isPaid(d) || d.least === undefined ? [] : [{ card: d.card, amount: d.least }])) : undefined;
    return answer({ about: "card", ahead, owed: home.accounts.filter((a) => a.kind === "credit" && (!these || these.has(a.id))), ...(least ? { least } : {}) });
  }

  // (「还能花」 is what may be spent, a question of its own: 「还剩」 is what there is)
  const holds = has("have", "held", "will") || (has("left") && !/[花用使]|[闲余]钱|spend|use/.test(said("left")));
  // (「发工资前还能花多少」: what is not needed until then)
  const enough = has("enough") || (has("payday") && has("left") && !has("daily") && /[花用使]|spend|use/.test(said("left")) && /前|before|until|till/.test(said("payday"))) || (has("afford") && /[付担受]|afford|pay/.test(said("afford")) && (bills.length > 0 || cards || has("bills")));
  // (what was spent after something is a question about lines)
  const after = has("after") && !has("spent") && (bills.length > 0 || cards || has("bills"));
  if (!holds && !enough && !after) return undefined;
  /** The day it asks about: by its date, a month's end, the end of a time still to come, or the day before pay. */
  const day = ((): Day | null => {
    if (has("payday")) {
      const pay = aheadOf(store, today, addDays(today, 45)).flatMap((a) => a.items).filter((d) => d.kind === "pay").map((d) => d.day).sort()[0];
      return !pay || (!enough && !/前|before|until|till/.test(said("payday"))) ? null : pay > today ? addDays(pay, -1) : today;
    }
    const soon = enough || after || has("will") || /^[还仲]|still/.test(said("left") || said("have"));
    if (times.length) {
      const { when, text: phrase, last: end } = times[0]!, { unit, from, to } = when!;
      if (times.length > 1) return null;
      if (unit !== "day") return soon && !/^[还仲]/.test(said("have")) && today >= from && today <= to ? to : null;
      const near = end || when!.named ? from : nextDay(phrase.toLowerCase(), from, today);
      // ("how much did I have at the end of November", asked in July: the one that has been)
      const next = end && near > today && /\bdid\b|\bhad\b|当时|那时/i.test(text) ? lastOf(monthOf(addMonths(`${monthOf(near)}-01`, -12))) : near;
      return next !== from && (soon || daysBetween(today, next) < daysBetween(from, today)) ? next : from;
    }
    if (/月[底末]|end of/.test(said("forecast"))) return monthEnd;
    if (/[月周天日]|星期|礼拜|month|week|day|tomorrow/.test(said("next"))) return horizonOf(asked, today).to;
    return after || has("will") ? monthEnd : null;
  })();
  if (!enough && !after) {
    // (with a kind of spending or a shop beside it, it asks what went there)
    if (day === null || accounts.length !== named.length || !only("have", "held", "left", "will", "forecast", "next", "payday", "bills")) return undefined;
    if (rest) return null;
    if (day < today) return hadOn(day, ids, home, store, answer);
    if (day === today && times.length && !times[0]!.last) return undefined;
    const all = thenOf(store, today, day), thens = all.filter((x) => !ids || ids.has(x.account.id));
    // (only the account pay lands in is looked ahead for: another is told as it is now)
    const other = ids?.size === 1 && !thens.length ? home.accounts.find((a) => ids.has(a.id)) : undefined;
    return ids && !thens.length && !other ? null : answer({ about: "then", why: "day", on: day, last, thens, ...(other ? { other } : {}) });
  }
  if (rest || named.some((p) => p.search !== undefined) || (accounts.length > 0 && !cards) || (bills.length > 0 && cards)
    || !only("enough", "after", "afford", "bills", "next", "have", "held", "left", "will", "forecast", "payday", "repay", "owe", "regular")) return null;
  if (bills.length || cards) {
    const due = cards ? cardsAhead(store, today, today, last).flatMap((a) => a.items.filter(mine).map((bill) => ({ bill: bill as Due | Move, currency: a.currency })))
      : billsAhead(store, today, index, bills, today, last).flatMap((a) => a.items.map((bill) => ({ bill: bill as Due | Move, currency: a.currency })));
    const next = due.sort((a, b) => a.bill.day.localeCompare(b.bill.day))[0];
    // (「买得起衣服吗」 is about no bill)
    const budgets = home.budgets.filter((b) => bills.some((p) => p.ids?.includes(b.category)));
    if (!next && budgets.length) return answer({ about: "budget", budgets, missing: [] });
    if (!next) return has("afford") ? null : cards ? answer({ about: "card", ahead: [], owed: home.accounts.filter((a) => a.kind === "credit") }) : answer({ about: "bills", from: today, to: last, ahead: [] });
    const { bill, currency } = next, thens = thenOf(store, today, bill.day).filter((x) => x.currency === currency), other = thens.every((x) => x.account.id !== bill.account) ? home.accounts.find((a) => a.id === bill.account) : undefined;
    return answer({ about: "then", why: "bill", on: bill.day, last, thens: other ? [] : thens, bill, enough, ...(other ? { other } : {}) });
  }
  const on = day ?? (enough ? horizonOf(asked, today).to : monthEnd);
  return on < today ? null : answer({ about: "then", why: enough ? "enough" : "day", on, last, thens: thenOf(store, today, on) });
}

/** What came to the cards to pay them off, and what went to one that is not here, the newest first: said as the last time it was done, or as what it comes to in a time. */
function paidToCard(store: Store, today: Day, ids: ReadonlySet<string> | null, when?: When): AskResult {
  const rows = queryIndex(store).rows.filter(({ txn, account, classified }) => !account.closed && txn.posted <= today && (!when || covers(when, txn.posted)) && (account.kind === "credit"
    ? txn.amount > 0 && (!ids || ids.has(account.id)) && (classified.category === CARD_PAYMENT || txn.pair !== undefined) : !ids && classified.category === CARD_BILL));
  const lines = rows.map(({ txn, account, classified }): Line => ({ id: txn.id, account: account.id, posted: txn.posted, currency: account.currency, merchant: account.kind === "credit" ? account.name : lineMerchant(txn, classified), category: classified.category ?? CARD_PAYMENT, value: Math.abs(txn.amount) }));
  const chips: Chip[] = [{ kind: "category", text: "还信用卡", without: "", ids: [CARD_PAYMENT, CARD_BILL], moved: true }, ...(when ? [{ kind: "time" as const, text: written(when), without: "", when: { ...when, named: true as const } }] : [])];
  return { status: "answer", intent: when ? "list" : "latest", chips, income: false, ...(when ? { when } : {}), results: [...group(lines, (l) => l.currency)].map(([currency, of]) => ({
    currency, value: when ? sum(of) : of[0]!.value, ...evidence(of), bars: [], label: of[0]!.merchant, on: of[0]!.posted, extreme: "line", lines: shownLines(of, true) })) };
}

/** What there was at the end of an earlier day, as the records have it, beside what there is now. */
function hadOn(on: Day, ids: ReadonlySet<string> | null, home: Home, store: Store, answer: (told: Told) => AskResult): AskResult {
  const then = balancesOn(store, on), left = new Set(accountsOf(store).filter((a) => a.excluded).map((a) => a.id));
  const shown = home.accounts.filter((a) => (ids ? ids.has(a.id) : !left.has(a.id))), sumOf = (list: (number | null)[]): number | null => (list.length && list.every((n) => n !== null) ? total(list as number[]) : null);
  const totals = [...group(shown, (a) => a.counted)].map(([currency, list]) => {
    const had = list.map((a) => then.get(a.id)?.worth ?? null), amount = sumOf(had), now = sumOf(list.map((a) => a.worth));
    return { currency, amount, owed: total(had.map((n) => (n !== null && n < 0 ? -n : 0))), ...(amount !== null && now !== null ? { now } : {}) };
  });
  return answer({ about: "have", accounts: shown.map(({ asOf: _, ...a }) => ({ ...a, balance: then.get(a.id)?.amount ?? null, worth: then.get(a.id)?.worth ?? null })), totals, all: !ids, on });
}

/** Where things stand: a question no list of lines answers. `null`: it asks about lines after all. */
function standOf(asked: Asked, store: Store, today: Day, index: Index, answer: (told: Told) => AskResult): AskResult | null {
  const { words, parts } = asked, has = (...list: Word[]): boolean => list.some((w) => words.has(w));
  const rest = parts.filter((p) => p.kind === "rest"), times = timesOf(parts), named = parts.filter((p) => p.kind !== "time" && p.kind !== "amount" && p.kind !== "rest");
  const now = times.every((p) => today >= p.when!.from && today <= p.when!.to) && times.length < 2;
  const home = homeOf(store, today, 6);
  /** Nothing is said that the answer would leave out. */
  const only = (...allowed: Word[]): boolean => [...words.keys()].every((w) => PLAIN.includes(w) || allowed.includes(w));
  const no = unknown(rest[0]?.text);

  /** What is left to spend; where the home says nothing of it, why. */
  const left = (lefts: Left[], more: { cost?: { amount: number; currency: string }; daily: boolean }): AskResult => {
    if (lefts.length) return answer({ about: "left", lefts, ...more });
    const all = leftToSpend(store, today), late = all.find((l) => isLeft(l) || l.missing === "recent"), why = all.flatMap((l) => (isLeft(l) || l.missing === "recent" ? [] : [l.missing]))[0];
    // (every account has to be known for it: where only one of them ends early, it is some of the statements that do)
    const some = late && "through" in late && knownTo(reachOf(store, today), today, addDays(late.through, 1))?.some;
    return answer({ about: "left", lefts, none: late && "through" in late ? { missing: "recent", through: late.through, ...(some ? { some } : {}) } : { missing: why ?? "pay" }, ...more });
  };
  const priced = parts.filter((p) => p.kind === "amount" && p.amount!.from !== undefined && p.amount!.from === p.amount!.to);
  const bare = rest.filter((p) => /^\d+(?:\.\d+)?$/.test(p.text)), prices = priced.length + bare.length;
  const ahead = aheadStands(asked, home, store, today, index, answer);
  if (!prices && ahead !== undefined) return ahead ?? no;

  // "能花 200 块吗": the price may stand by itself, and what it is the price of says nothing here
  if (has("afford") && !prices && now && only("afford", "left", "when", "have", "list", "enough", "what") && !named.some((p) => p.kind === "account" || p.search !== undefined)) return left(home.lefts.slice(0, 1), { daily: false });
  if (has("afford") || (has("left", "enough") && prices > 0)) {
    const price = priced[0]?.amount!.from ?? bare[0]?.text;
    if (price === undefined || prices > 1 || !now || !only("afford", "left", "when", "have", "list", "enough")) return no;
    const lefts = home.lefts.slice(0, 1), currency = lefts[0]?.currency ?? home.months[0]?.currency ?? "CAD", amount = parseAmount(price, currency);
    return amount === null ? no : left(lefts, { cost: { amount: Math.abs(amount), currency }, daily: false });
  }
  if (has("budget") && has("daily") && !named.length && !rest.length && now) return left(home.lefts, { daily: true });
  if (has("budget")) {
    /** What a time took of each budget there is now, to that time's last day. */
    const took = (when: When): Progress[] => progressOf(budgetsOf(store), summarize(index.rows.filter((r) => covers(when, r.txn.posted)).map(({ txn, account, classified }) => ({ ...txn, currency: account.currency, category: classified.category })), (id) => index.kinds.get(id)), when.to);
    if (has("month") && !rest.length && !named.length && times.length < 2 && home.budgets.length && only("budget", "month", "more", "have")) {
      const currency = home.budgets[0]!.currency, asked = times[0]?.when, months = wholeMonths(index, currency, today, allKnown(reachOf(store, today), today, currency)).slice(-12).filter((m) => !asked || (`${m}-01` >= asked.from && `${m}-01` <= asked.to));
      return answer({ about: "overMonths", of: months.length, months: months.flatMap((month) => {
        const over = took({ from: `${month}-01`, to: lastOf(month) }).filter((b) => b.state === "over" && b.currency === currency);
        return over.length ? [{ month, categories: over.map((b) => b.category), by: total(over.map((b) => -b.left)), currency }] : [];
      }) });
    }
    // (「上个月超预算了吗」: what that month took, by the budgets there are now)
    const past = times.length === 1 && times[0]!.when!.unit === "month" && times[0]!.when!.to < today ? times[0]!.when! : undefined;
    if (rest.length || (!now && !past) || named.some((p) => p.kind !== "category" || p.not) || !only("budget", "left", "monthly", "list", "more", "have", "where", "which", "share", "enough")) return no;
    const ids = named.flatMap((p) => p.ids!), all = past ? took(past) : home.budgets;
    return answer({ about: "budget", budgets: ids.length ? all.filter((b) => ids.includes(b.category)) : all, missing: ids.filter((id) => !all.some((b) => b.category === id)), ...(past ? { month: past } : {}) });
  }
  if (has("goal") && now && only("goal", "left", "kept", "have", "when", "list", "more", "sum")) {
    // (「买房目标」: the ones whose name has it; each is told by its name, so all of them where none has)
    const said = [...rest, ...named].map((p) => fold(p.text).toLowerCase()), known = home.goals.filter(({ goal }) => said.some((word) => fold(goal.name).toLowerCase().includes(word)));
    return answer({ about: "goals", goals: known.length ? known : home.goals });
  }
  const pay = named.length > 0 && named.every((p) => p.search === "收入" || (p.ids?.length === 1 && p.ids[0] === "pay"));
  // (「这周末能花多少」: the month's, and so much a day)
  if (has("left") && /[花用使]|spend|use/.test(words.get("left")![0]) && !named.length && !rest.length && !has("bills", "payday", "after") && ((has("next") && !times.length) || (times.length === 1 && /^(?:这|本|今|this|today)/i.test(times[0]!.text)))) return left(home.lefts, { daily: true });
  if (has("payday") && has("left") && has("daily") && !named.length && !rest.length && now) return left(home.lefts, { daily: true });
  // (a benefit, or anything else that comes in: the next of it)
  const comes = !pay && named.length > 0 && named.every((p) => !p.not && p.ids?.length && p.ids.every((id) => index.kinds.get(id) === "income")) && has("when") && !has("latest", "first");
  if (has("payday") || comes || (pay && has("when") && !has("latest"))) {
    if (rest.length || !now || (named.length && !pay && !comes) || !only("payday", "when", "next", "earned", "left", "monthly")) return no;
    const to = addDays(today, comes ? 120 : 45), names = comes ? new Set(index.rows.filter((r) => named.some((p) => fits(p)(r))).map((r) => fold(lineMerchant(r.txn, r.classified)))) : null;
    return answer({ about: "payday", from: today, to, ahead: aheadOf(store, today, to).map((a) => ({ ...a, items: a.items.filter((d) => d.kind === "pay" && (!names || names.has(fold(d.name)))) })).filter((a) => a.items.length), ...(comes ? { named: true } : {}) });
  }
  const noun = named.length > 0 && /^bills?$/.test(words.get("bills")?.[0] ?? "") && !has("next", "when", "left", "owe", "regular", "extreme");
  if (((has("bills", "next") && !noun) || (has("when") && named.length > 0)) && !has("latest", "kept", "first")) {
    // (「二月份有什么要付的」, asked in December: the one to come)
    const month = times.length === 1 && times[0]!.when!.unit === "month" && times[0]!.when!.to < today && /[要该待得将]|due|pay/.test(words.get("bills")?.[0] ?? "") && !/[上去前]|last|previous|\d{4}/i.test(times[0]!.text) ? addMonths(times[0]!.when!.from, 12) : undefined;
    const again = month ? { from: month, to: lastOf(monthOf(month)), open: undefined } : undefined;
    // (「上个月的账单」 is about what has gone out: lines)
    if (!now && !again && !(times.length === 1 && times[0]!.last && times[0]!.when!.to >= today)) return times.length === 1 && has("bills") && !rest.length ? null : no;
    if (rest.length || named.some((p) => p.not || p.kind === "account") || !only("bills", "next", "regular", "when", "left", "owe", "count", "have", "extreme", "forecast")) return no;
    const { from, to, open } = again ?? horizonOf(asked, today), wanted = named.filter((p) => p.search === undefined), far = wanted.length && !has("next") ? addDays(today, 400) : to;
    const due = (to: Day) => billsAhead(store, today, index, wanted, from, to), near = due(far);
    // (none in the thirty days that nobody asked for: up to the next one there is)
    const next = open && !near.length ? due(addDays(today, 62)).flatMap((a) => a.items.map((d) => d.day)).sort()[0] : undefined, ahead = next ? due(next) : near;
    return answer({ about: "bills", from, to: next ?? far, ahead: wanted.length ? ahead.map((a) => ({ ...a, items: a.items.slice(0, 3) })) : ahead });
  }
  const accounts = named.filter((p) => p.kind === "account" && !p.not);
  const held = (told: "have" | "owe"): AskResult => {
    if (rest.length || !now || accounts.length !== named.length || !only("have", "owe", "held", "left", "list", "bills")) return no;
    const ids = idsOf(accounts);
    const shown = home.accounts.filter((a) => (!ids || ids.has(a.id)) && (told === "have" || (a.balance ?? 0) < 0 || (a.kind === "credit" && a.balance === null)));
    const totals = [...group(shown, (a) => a.counted)].map(([currency, list]) => {
      const known = list.filter((a) => a.worth !== null), asOf = known.map((a) => a.asOf).filter((d) => d !== undefined).sort()[0];
      // (a whole that leaves an account out would not be the whole: then none is given, as in "what you have")
      const whole = !ids && told === "have" ? home.worth.find((w) => w.currency === currency) : undefined;
      return { currency, amount: whole ? whole.today : known.length === list.length ? total(known.map((a) => a.worth!)) : null, owed: total(known.filter((a) => a.worth! < 0).map((a) => -a.worth!)), ...(asOf ? { asOf } : {}) };
    });
    return answer({ about: told, accounts: shown, totals, all: !ids });
  };
  // 「净资产涨了吗」: beside what there was when the last month ended, or before the time that is named
  if (has("have") && has("compare", "more") && !has("rise") && times.length === 1 && times[0]!.when!.to < today && !named.length && !rest.length && only("have", "held", "compare", "more")) return hadOn(times[0]!.when!.to, null, home, store, answer);
  if (has("have") && has("rise") && !named.length && !rest.length && times.length < 2 && only("have", "held", "rise", "compare", "more")) return hadOn(addDays(times[0]?.when!.from ?? `${monthOf(today)}-01`, -1), null, home, store, answer);
  // 「上个月我有多少钱」: what there was when it ended
  if (has("have") && times.length === 1 && times[0]!.when!.unit && times[0]!.when!.to < today && times[0]!.when!.unit !== "day" && !rest.length && accounts.length === named.length && only("have", "held")) return hadOn(times[0]!.when!.to, idsOf(accounts), home, store, answer);
  if (has("owe")) return held("owe");
  if (has("left") && !has("held") && !accounts.length) {
    const untilEnd = times.every((p) => p.last && p.when!.to === unitOf("month", 0, today).to), forecast = /月[底末]|end of/.test(words.get("forecast")?.[0] ?? "");
    // (「到月底还能花多少」, 「付完账单还能花多少」: the bills are off it already)
    if (!named.length && !rest.length && (now || untilEnd) && (!words.has("forecast") || forecast) && only("left", "daily", "have", "list", "forecast", "after", "bills")) return left(home.lefts, { daily: has("daily") });
    if (!now && times.length === 1 && today > times[0]!.when!.to) return null; // (what was left of a month that is over: what was kept)
    if (named.length) return named.every((p) => p.kind === "category" && !p.not) && now && !rest.length && only("left", "have", "list")
      ? answer({ about: "budget", budgets: home.budgets.filter((b) => named.some((p) => p.ids!.includes(b.category))), missing: named.flatMap((p) => p.ids!).filter((id) => !home.budgets.some((b) => b.category === id)) }) : no;
    return rest.length || !now || !only("left", "daily", "have", "list") ? no : left(home.lefts, { daily: has("daily") });
  }
  // (with a kind of spending, a shop or a time beside it, 「有多少钱」 asks what went there; an account by itself, what it holds)
  const asks = has("have", "held") || (accounts.length > 0 && !rest.length && only("have", "held") && !has("spent", "list", "line") && !parts.some((p) => p.kind === "amount"));
  if (asks && accounts.length === named.length && times.every((p) => p.when!.unit === "day" && p.when!.back === 0) && !parts.some((p) => p.when?.days) && !has("spent", "earned", "kept")) return held("have");
  return null;
}

/** What friends have sent already, and not what is still to come: 「朋友还了我多少」. */
const PAID_BACK = /还(?:给)?了我(?:多少|几多)|\bhow much (?:have|has|did) .{0,30}\bpa(?:id|y) me back\b/i;
/** What others owe the person, said with the words for what the person owes: met before those are. */
const OWED_ME = /欠我|谁(?:还|都)?[没未](?:有)?还(?:钱|我)?|[没未不]有?(?:还|给|转|退)给?我(?!的(?:信用)?[卡账贷])|还我(?:钱|多少)|\bow(?:es?|ing) me\b|\bowed to me\b|\b(?:am i|i'm|i am) (?:still |currently )?owed\b|\bpa(?:y|id) me back\b/i;
/** And where nothing else answers: what comes back. */
const COMES_BACK = /[没未]有?(?:收|还|退|拿)?回来|收(?:得|了)?回来|垫(?:了|付|的)|(?:^|[^a-z])aa(?![a-z])|退款|退的.{0,3}(?:钱|款)|退货|报销|在等的钱|等.{0,8}(?:回来|还钱)|\brefund|\breimburse|\bcom(?:e|ing) back\b|\bwaiting (?:for|on)\b|\bstill waiting\b/i;
/** A year's tax return, by the words for it, its slips and the plans that lower it: what was paid in taxes is a category's sum, and is asked about without them. */
const TAXES = /报税|税.{0,4}(?:什么时候|几时|哪天|几号|截止)|(?:什么时候|几时|哪天|几号).{0,3}(?:交|缴)税|\btax(?:es)? (?:are |is )?(?:due|deadline)\b|抵税|免税|税表|税单|(?:要|该|得|需要)(?:交|补|缴)(?:多少|几多)?(?:的)?税|\bhow much tax (?:will|do|would) i (?:still )?(?:owe|pay|have to pay)\b|(?:^|[^a-z])(?:t4a?|t4e|t5|t2202|rrsp|fhsa)(?![a-z0-9])|\btax (?:returns?|times?|slips?|season|credits?|deductions?|filing)\b|\b(?:fil(?:e|ing)|do|for|on) (?:my )?tax(?:es)?\b|\bdeduct\w*|\bwrite[- ]?offs?\b/i;
const TAX_OWED = /(?:要|该|得|需要)(?:交|补|缴)(?:多少|几多)?(?:的)?税|\bhow much tax (?:will|do|would) i (?:still )?(?:owe|pay|have to pay)\b/i;
const TAX_WORDS: readonly (readonly [TaxKind, RegExp])[] = [
  ["rrsp", /rrsp/i], ["fhsa", /fhsa/i], ["rent", /房租|租金|租房|\brent\b/i], ["medical", /医药|医疗|看病|牙|药费|\bmedical|\bdental/i], ["childcare", /托儿|幼儿园|日托|保姆|\bchild ?care|\bday ?care/i], ["tuition", /学费|\btuition/i],
  ["donations", /捐款|慈善|\bdonat|\bcharit/i], ["moving", /搬家|\bmoving/i], ["dues", /会费|\bdues\b/i], ["interest", /利息|\binterest\b/i],
];
/** The year that is asked about: the one said; else the one whose return is next to be filed. */
function taxYear(text: string, today: Day): string {
  const now = Number(today.slice(0, 4)), said = /(?:^|\D)(20\d\d)(?!\d)/.exec(text)?.[1];
  if (said) return said;
  if (/前年/.test(text)) return String(now - 2);
  if (/去年|\blast year/i.test(text)) return String(now - 1);
  return String(/今年|\bthis year/i.test(text) || fileBy(String(now - 1)) < today ? now : now - 1);
}
function taxesOf(text: string, book: Store, today: Day, back = false): AskResult {
  const store = inOne(book), year = taxYear(text, today), only = TAX_WORDS.find(([, is]) => is.test(text))?.[0];
  return { status: "told", told: { about: "tax", year, by: fileBy(year), time: taxTimeOf(store, year, today), ...(only ? { only } : {}), ...(back ? { back } : {}), ...(TAX_OWED.test(text) ? { owed: true } : {}) }, chips: [] };
}
/** What comes back of the taxes paid: the last of it that came (in the time asked about), by the name a statement's line of it has (dictionary.ts); before any has, the return it comes of. */
const TAX_BACK = /\bget back (?:in|on|from) (?:my )?tax|退税|退(?:了|回|到|我)?.{0,3}税|\btax(?:es)? (?:refund|rebate|back)s?\b|\brefund.{0,12}\btax/i;
function taxBack(text: string, book: Store, today: Day): AskResult {
  const time = read(text, inOne(book), today).parts.find((p) => p.kind === "time")?.text ?? "";
  for (const question of [text, `${time}最近一笔 Tax Refund`]) {
    const found = look(question, book, today);
    if (found.status === "answer" && found.results.length) return found;
  }
  return taxesOf(text, book, today, true);
}

function waitingFor(book: Store): AskResult {
  const totals = new Map<string, { currency: string; left: number; lines: AskLine[] }>();
  for (const { row, left } of stillOut(rawOf(book))) {
    const { currency } = counted(row), of = totals.get(currency) ?? { currency, left: 0, lines: [] };
    totals.set(currency, { currency, left: add(of.left, left), lines: [...of.lines, { id: row.txn.id, posted: row.txn.date ?? row.txn.posted, merchant: lineMerchant(row.txn, row.classified), category: row.classified.category, amount: -left }] });
  }
  return { status: "told", told: { about: "waiting", totals: [...totals.values()] }, chips: [] };
}

/** What the home has noticed, in the words for it, where nothing else is asked: 「有什么要注意的」, "anything unusual?". */
const NOTICED = /好消息|\bgood news\b|\bwhat's new\b|(?:要|该|应该|需要|值得)(?:我)?(?:注意|知道|留意|关注|当心|小心|担心|看一?看)|不认识的|多(?:扣|收)(?:了)?(?:我|钱)|乱(?:收|扣)|盗刷|被盗|不是我(?:刷|买|花|付)的|\b(?:don't|didn't|do not|did not) (?:recogni[sz]e|make|authori[sz]e)\b|\b(?:fraud\w*|unauthori[sz]ed|overcharg\w*|scam\w*)\b|异常|可疑|不正常|不对劲|奇怪的|\b(?:unusual|abnormal|weird|odd|strange|suspicious|surprising)\b|\bshould i (?:be )?worr(?:y|ied)\b|\b(?:anything|something|what) (?:should i|i should|(?:do )?i need to|to|worth) (?:know|watch|notice|look|checking|knowing)|\banything (?:new|wrong)\b|\bany surprises\b/i;
/** Spending less: what can be looked at first. What to give up is the person's to say. */
const SAVING = /(?:怎么|怎样|如何|想|帮我|帮忙|教我)(?:才能|能|可以)?(?:再|多)?(?:省|少花|节省|节约)(?!了)|(?:哪里|哪儿|哪些|哪|什么)(?:地方|东西|钱)?(?:还)?(?:可以|能|该)(?:再)?(?:省|少花|砍|不花)|省钱(?!了)|(?:不|没)必要的|浪费|\b(?:how (?:can|could|do|should) (?:i|we)|how to|help me|ways? to|want to|trying to|tips? (?:to|for|on)|where (?:can|could|should|do) i) (?:\w+ ){0,2}(?:sav(?:e|ing)|cut|spend less)\b|\bcut(?:ting)? (?:back|down|costs?|spending|expenses)\b|\bsave on\b|\bwhat (?:should|can|could) i (?:cut|cancel|stop|give up|drop|reduce|skip)\b|(?:该|可以|能)(?:砍|取消|退掉)(?:什么|哪些|哪个)|(?:可以|能)不花|能不能(?:再)?(?:少|省)(?:花)?(?:点|一点|些)|(?:什么|哪些|哪个).{0,4}(?:该|可以|能)(?:砍|取消|退)/i;
/** How long what there is lasts. */
const LASTS = /(?:够|能|可以)(?:我)?(?:用|花|撑|活|坚持|生活|过)(?:得了|到)?(?:多久|多长时间|几个?月|几年)|撑(?:得了)?(?:多久|几个?月)|(?:够|能)(?:用|花|撑)(?:几|多少)(?:天|周|个?星期)|\bhow (?:long|many months) (?:will|would|can|could|do|does|is|are) .{0,40}\b(?:last|live|survive|enough)\b|\brunway\b|(?:能不能|可以|想)?辞职|失业|没(?:了)?工作|不(?:上班|工作)|\b(?:los[et] my job|quit(?: my job)?|stop working|without (?:a job|work|working|income))\b/i;
/** (「有什么我该知道的」: without this, a list of everything) */
const ANYTHING = /(?:有没有|有|还有)?(?:什么|啥)事?(?:是)?我?(?:要|该|应该|需要|值得)我?(?:注意|知道|留意|关注|当心|小心|看)/;
const WORTH_SAVING: ReadonlySet<Insight["kind"]> = new Set(["again", "copies", "price", "rise", "over"]);

/** A card not paid by its day: whether one is missing cannot be told (dues.ts), only which day is next, and how much. */
const OVERDUE = /逾期|过期(?:没|未)还|拖欠|\b(?:over|past) ?due\b|\blate (?:on|payments?)\b/i;
/** Money put into a plan or investments, or moved between one's own accounts: no spending, and told as what it is. */
const MOVES: readonly (readonly [RegExp, RegExp | null])[] = [[/\btfsa\b/i, /\bTFSA\b/], [/\bresp\b/i, /\bRESP\b/], [/(?:^|[^a-z])(?:invest(?:ed|ing|ments?)?)(?![a-z])|投资|定投/i, null]];
const TO_SAVINGS = /(?:转|存|放|挪)(?:进|到|去|入|了)*.{0,4}(?:储蓄|存款)(?:账户|户口|账号)|\b(?:transfer|mov|put|sen)\w* .{0,20}(?:in)?to (?:my )?savings\b/i;
function movedInto(text: string, book: Store, today: Day): AskResult | null {
  const store = inOne(book), saved = TO_SAVINGS.test(text), which = saved ? undefined : MOVES.find(([said]) => said.test(text)), own = !which && !saved && /^(?:我的?|列出|看看|有哪些|(?:show |list )?(?:me )?(?:all )?(?:my )?)*(?:转账|transfers)(?:有哪些|记录|明细|多少)?$/i.test(text);
  if (!which && !own && !saved) return null;
  const when = read(text, store, today).parts.find((p) => p.kind === "time")?.when, kinds = queryIndex(store).kinds;
  const lines = queryIndex(store).rows.filter(({ txn, account, classified: { category } }) => !account.closed && (saved ? txn.amount > 0 && account.kind === "savings" : txn.amount < 0) && txn.posted <= today && (!when || covers(when, txn.posted)) && (own || saved ? category !== null && kinds.get(category) === "transfer" && category !== CARD_PAYMENT
    : which![1] ? which![1].test(haystack(txn)) : category === "investing"))
    .map(({ txn, account, classified }): Line => ({ id: txn.id, account: account.id, posted: txn.posted, currency: account.currency, merchant: lineMerchant(txn, classified), category: classified.category, value: Math.abs(txn.amount) }));
  const english = /[a-z]{3}/i.test(text), name = saved ? english ? "moved to savings" : "转进储蓄账户的" : own ? english ? "transfers" : "转账" : which![0].exec(text)![0].replace(/[^\p{L}]/gu, "");
  return { status: "answer", intent: "list", chips: [{ kind: "merchant", text: name, without: "", thing: true, moved: true }, ...(when ? [{ kind: "time" as const, text: written(when), without: "", when: { ...when, named: true as const } }] : [])], income: false, ...(when ? { when } : {}),
    results: [...group(lines, (l) => l.currency)].map(([currency, of]) => ({ currency, value: sum(of), ...evidence(of), bars: [], lines: shownLines(of, saved) })) };
}

/** Money that came back for what had been bought, by the lines that brought it; what is still to come is `COMES_BACK`. */
const REFUNDED = /退(?:款|货)(?:的)?(?:钱|款)?|退(?:了|过|回)+(?:给)?我?(?=多少|几多|哪些|什么|几笔|几次|的?(?:钱|款|货|东西))(?:的?(?:钱|款|货|东西))?|\b(?:refunds?|refunded|(?:money|amounts?) (?:back|returned))\b/gi;
const STILL_TO_COME = /[没未]|等|(?:什么|啥)时候|几时|(?:到|回来)账?了?(?:没|吗)|回来|\b(?:wait\w*|still|com(?:e|ing)|came|arriv\w+|land(?:ed)?|(?:show|go|gone)(?:ed|n)? (?:up|through)|pending|will|when|yet|owed?|tax(?:es)?)\b/i;
const LAST_ONE = /上一?[次笔]|最近(?:的?一[次笔])|\b(?:last|latest|most recent) refund/i;
const OF_REFUNDS: ReadonlySet<Word> = new Set<Word>(["total", "count", "list", "latest", "when", "which", "what", "where", "line", "have", "filler"]);
function refunded(text: string, book: Store, today: Day): AskResult | null {
  REFUNDED.lastIndex = 0;
  if (!REFUNDED.test(text)) return null;
  const last = LAST_ONE.test(text), store = inOne(book), index = queryIndex(store), { parts, words } = read(text.replace(REFUNDED, " ").replace(/\s+/g, " ").trim() || "多少", store, today);
  // (「GST 退了多少」: a benefit that is paid, and no purchase given back)
  if (parts.some((p) => p.ids?.length && p.ids.every((id) => index.kinds.get(id) === "income"))) return look(`${text.replace(REFUNDED, " ").trim()}${/\p{Script=Han}/u.test(text) ? "一共多少" : " total"}`, book, today);
  // (「退款到了吗」: what is still to come, where no shop is named whose last one it might be)
  if (!last && STILL_TO_COME.test(text.replace(/有没有/g, "有"))) {
    if (parts.some((p) => p.kind !== "rest")) return null;
    const still = waitingFor(book), came = still.status === "told" && still.told.about === "waiting" && !still.told.totals.length && /到|回来|\b(?:com(?:e|ing)|came|arrive)/i.test(text) ? refunded("上次退款", book, today) : null;
    // (with nothing still to come, the last one that came)
    return came?.status === "answer" && came.results.length ? came : still;
  }
  if (parts.some((p) => p.kind === "rest" || p.kind === "amount" || p.not) || parts.filter((p) => p.kind === "time").length > 1 || [...words.keys()].some((w) => !OF_REFUNDS.has(w))) return null;
  const when = parts.find((p) => p.kind === "time")?.when, rows = index.rows.filter((r) => r.txn.amount > 0 && r.txn.posted <= today && r.classified.category !== null && index.kinds.get(r.classified.category) === "expense" && !isETransfer(haystack(r.txn)) && parts.every((p) => p.search === "支出" || fits(p)(r)));
  const lines = rows.map(({ txn, account, classified }): Line => ({ id: txn.id, account: account.id, posted: txn.posted, currency: account.currency, merchant: lineMerchant(txn, classified), category: classified.category, value: txn.amount }));
  return { status: "answer", intent: last ? "latest" : "list", chips: [...parts.filter((p) => p.search !== "支出").map((p): Chip => ({ kind: p.kind as Chip["kind"], text: p.text, without: "", ...(p.ids ? { ids: p.ids } : {}), ...(p.thing ? { thing: true } : {}), ...(p.when ? { when: p.when } : {}) })), { kind: "merchant", text: "退款", without: "", thing: true, of: "refunds", moved: true }], income: false, ...(when ? { when } : {}),
    results: [...group(lines, (l) => l.currency)].map(([currency, of]) => ({ currency, ...evidence(of), bars: [], lines: shownLines(of, true), ...(last ? { value: of[0]!.value, label: of[0]!.merchant, on: of[0]!.posted, extreme: "line" as const } : { value: sum(of) }) })) };
}

const noticed = (book: Store, today: Day): Insight[] => visibleInsights(book, insightsOf(book, today)).visible;
function savingOf(book: Store, today: Day): AskResult {
  const store = inOne(book), index = ledger(store, today), reach = reachOf(store, today), year = addDays(today, -365);
  const of = (ids: readonly string[], rows = index.rows): [string, Line[]][] => [...group(amounts(rows, index, { income: false, ids, out: [] }), (l) => l.currency)];
  const subscriptions = of(["subscriptions"]).flatMap(([currency, lines]) => {
    const going = active(lines, (account) => reach.get(account)?.seen ?? today, cancelledOf(store));
    return going.length ? [{ what: "subscriptions" as const, n: going.length, yearly: total(going.map((r) => r.yearly)), currency, ids: going.flatMap((r) => r.ids) }] : [];
  });
  const fees = of(["fees"], index.rows.filter((r) => r.txn.posted > year)).flatMap(([currency, lines]) => sum(lines) > 0 ? [{ what: "fees" as const, n: lines.length, yearly: sum(lines), currency, ids: lines.map((l) => l.id) }] : []);
  return { status: "told", told: { about: "save", sums: [...subscriptions, ...fees], items: noticed(book, today).filter((i) => WORTH_SAVING.has(i.kind)) }, chips: [] };
}
/** What there is, less what is owed, over what a month takes; nothing where either is not known, or there is nothing. */
function lasting(book: Store, today: Day): AskResult {
  const each = look("平均每个月花多少", book, today), worth = homeOf(inOne(book), today, 6).worth;
  const found = each.status === "answer" ? each.results.flatMap((f) => { const have = worth.find((w) => w.currency === f.currency)?.today; return have && have > 0 && f.value > 0 && f.months ? [{ currency: f.currency, have, each: f.value, months: f.months }] : []; })[0] : undefined;
  return found ? { status: "told", told: { about: "runway", ...found }, chips: [] } : look("一共有多少钱", book, today);
}

/** 「多久能存到一万」, "how long to save $10,000". */
const SAVE_UP = /(?:多久|多长时间|几个?月|几年|什么时候|啥时候).{0,6}?(?:存|攒)(?:到|够|满|出|下|得到)?.{0,3}?(\d[\d,.]*)|(?:存|攒)(?:到|够|满|出|下)?.{0,2}?(\d[\d,.]*).{0,8}?(?:多久|多长时间|几个?月|几年|什么时候|啥时候)|(?:存|攒)(?:多久|多长时间|几个?月).{0,6}?(\d[\d,.]*)|能(?:不能|否)?(?:存|攒)(?:到|够|满|下|出)?.{0,2}?(\d[\d,.]*)|\bcan i (?:ever )?save (?:up )?\$?(\d[\d,.]*)|\bhow (?:long|many months|soon)\b.{0,40}?\bsave (?:up )?\$?(\d[\d,.]*)|\bwhen (?:will|can|could) i (?:have saved|save|have) \$?(\d[\d,.]*)/i;
function savingUp(said: string, book: Store, today: Day): AskResult | null {
  const each = look("平均每个月存多少", book, today), f = each.status === "answer" ? each.results[0] : undefined, amount = f && parseAmount(said, f.currency);
  return f && f.months && amount ? { status: "told", told: { about: "saveup", currency: f.currency, amount: Math.abs(amount), each: f.value, months: f.months }, chips: [] } : null;
}

/** 「两百块」 as 200: only where it is an amount that is said, and not 「三笔」 or 「一月」. */
const ZH_AMOUNT = /(超过|大于|高于|多于|不少于|至少|低于|少于|小于|不到|不超过|最多)? *([零一二两三四五六七八九十百千万]+)(?= *(?:块|元(?!店)|刀|蚊|加币|加元|以上|以下|以内|之内)|([^个笔次天周月年家店名项类大条]|$))/g;
function zhNumber(text: string): number {
  let whole = 0, part = 0, digit = 0, unit = 1;
  for (const c of text.replace(/两/g, "二")) {
    const d = "零一二三四五六七八九".indexOf(c), u = "个十百千".indexOf(c);
    if (d >= 0) [digit, unit] = [d, d ? unit : 1];
    else if (c === "万") [whole, part, digit, unit] = [whole + (part + digit) * 10000, 0, 0, 10000];
    else [part, digit, unit] = [part + (digit || 1) * 10 ** u, 0, 10 ** u];
  }
  // (「一百五」 is a hundred and fifty)
  return whole + part + (unit > 10 ? digit * (unit / 10) : digit);
}
/** 「50 块左右」, "around $50": a tenth of it to either side, which the answer then says. */
const nearly = (n: string): [number, number] => [Math.floor(Number(n.replace(/,/g, "")) * 0.9), Math.ceil(Number(n.replace(/,/g, "")) * 1.1 - 1e-9)];
const around = (text: string): string => text
  .replace(/(^|[^\d.,])(\d[\d,]*(?:\.\d+)?) ?(?:块钱?|元|刀)?(?:左右|上下)/g, (_, lead: string, n: string) => `${lead}${nearly(n).join(" 到 ")} 块`)
  .replace(/\b(?:around|about|roughly|approximately|close to) \$(\d[\d,]*(?:\.\d+)?)/gi, (_, n: string) => `$${nearly(n).join(" to $")}`);
const inFigures = (text: string): string => text.replace(ZH_AMOUNT, (all, beyond: string | undefined, number: string, other: string | undefined) => (beyond === undefined && other !== undefined ? all : `${beyond ?? ""}${zhNumber(number)}`));
/** What is said shortly, and a longer way of saying the same. */
const SHORT: readonly (readonly [RegExp, string])[] = [
  // "did I get paid yet?", "did my paycheque come in", 「上次发工资是哪天」: the last pay that came
  [/^(?:did i get|have i (?:been|gotten)|was i) paid(?: (?:yet|already))?$/i, "latest salary"],
  [/^(?:did|has) my (?:pay|pay ?che(?:que|ck)|salary|wages?)(?: been)? (?:come|arrived?|land(?:ed)?|clear(?:ed)?|hit|(?:go(?:ne)?|get) (?:in|through|here)|deposited)\b.*$/i, "latest salary"],
  [/上一?(?:次|回)(?:给我)?(?:发|出|领)了?(?:工资|薪水?|粮|人工)/, "最近一笔工资"],
  // "how does this month compare to last"
  [/\b(month|week|year)\b(.*\b(?:to|than|vs\.?|versus|with|from|and) (?:the )?(?:last|previous|past))(?: one)?$/i, "$1$2 $1"],
  // "is rent paid", "has my rent been paid yet"
  [/^(?:is|was|has) (?:my |the )?(.{2,40}?) (?:been )?paid(?: yet| already)?$/i, "last $1"],
  [/^how much (?:money )?do i (?:make|earn|bring in|get paid)(?: (?:a|per|each|every) month)?$/i, "average monthly income"],
  // what a life costs, and what it brings in, in a month or a year
  [/^(?:what(?:'s| is) )?(?:my )?burn rate$|\bcost of living\b|^how much do i need (?:to live )?(?:a|per|each|every) month$/i, "average monthly spending"],
  [/^(?:我的?)?月(?:收入|薪)(?:是)?(?:多少)?$/, "平均每个月收入多少"],
  [/^(?:我的?)?年(?:收入|薪)(?:是)?(?:多少)?$/, "过去一年收入一共多少"],
  // 「所有账单加起来一个月多少」
  [/^.{0,6}账单.{0,8}(?:一个月|每个?月).{0,6}$|^.{0,4}(?:一个月|每个?月).{0,4}账单.{0,6}$/, "每个月固定支出多少"],
  // (「比去年省了多少」 is what was spent less, and not what was kept)
  [/^(.*?)比(?!较)(.{1,8}?)省了?(?:多少钱?|吗|没有|没)?$/, "$1比$2少花多少"],
  [/最近一?[次笔]大额/, "最近的大额"],
  // (a month that cost more than came in is the one with the least kept; and what a budget could be is what a month has taken)
  [/哪(?:一?个|几个)月(?:花?超支?(?!预算)|入不敷出|透支|亏)了?/, "哪个月存得最少"],
  [/^how much (more|less) (?:did|do|have) i (?:spend|spent) than (.+)$/i, "did i spend $1 than $2"],
  [/^how much (?:will|would|do|can) i have left(?: over)?(?: this month| at the end of (?:the|this) month| by (?:the )?(?:month end|end of (?:the|this) month))?$/i, "how much is left to spend this month"],
  // (one month of two years, and the halves of one)
  [/^(january|february|march|april|may|june|july|august|september|october|november|december) this year (?:vs\.?|versus|and|or|compared (?:to|with)|against|than) last year$/i, "$1 this year vs $1 last year"],
  [/^(?:the )?first half (?:vs\.?|versus|and|or|compared (?:to|with)|against) (?:the )?second half(?: of (?:the|this) year)?$/i, "first half of the year vs second half of the year"],
  [/^(?:did|has|have) my (?:pay|wages?) (?:go(?:ne)? up|increased?|risen|rise|changed?)\b.*$/i, "did my salary go up"],
  [/(?:赚|挣)(?:了)?的(?:钱)?(?:和|跟|与|减去?)(?:花|用)(?:了)?的(?:钱)?(?:差|相差|之差)?(?:多少|几多)?/, "赚了多少花了多少"],
  [/^(?:下一?个|接下来|先|最先)(?:要)?(?:还|付)(?:的)?(?:是)?哪(?:一)?张(?:信用)?卡$|^(?:信用卡)?(?:先还哪张|哪张(?:信用)?卡?先还)$/, "信用卡什么时候还"],
  [/^(?:which|what) (?:credit )?card (?:is |comes )?(?:due |up )?(?:next|first)(?: due)?$/i, "when is my credit card due"],
  // (two months, each by its name: 「十月比九月多花在哪」)
  [/^(.+?)比(.+?)(多|少)花?(?:在|了)*哪(?:里|儿|些?(?:地方|方面))?$/, "为什么$1比$2花得$3"],
  [/^where did i spend (more|less) (?:in |on )?(.+?) than (?:in |on )?(.+)$/i, "why did i spend $1 in $2 compared to $3"],
  [/^(why .*?\b(?:more|less|higher|lower|cheaper|pricier)\b.*?) than (?:in |on )?(?!usual|normal|average|i usually)(.+)$/i, "$1 compared to $2"],
  [/(?:总共|一共)?刷了?(?:多少|几多)(?:信用)?卡/, "信用卡刷了多少"],
  [/(?:公司|老板|单位|雇主)(?:一共|总共)?给(?:了|过)?我(?:的)?(?:钱)?(?=多少|几多)/, "工资一共"],
  // (「一年要交多少保险」, 「每个月交多少房租」)
  [/^(?:我)?(?:每)?(一年|每年|一个月|每个?月)(?:大概|大约)?(?:要|得|该|需要)?(?:交|付|缴)(?:多少|几多)(?:钱)?(?:的)?(\p{Script=Han}{2,6})$/u, "$2$1多少钱"],
  [/^(.*?)(?:多久|多长时间|几天)(?:会|要|才|得)?(买|吃|喝|看|加|交|打|点|叫|剪|洗|逛)(?:一|1)(?:次|回|趟)(\p{Script=Han}{1,6})$/u, "$1$2$3多久一次"],
  [/^(?:一|1)(?:杯|份|瓶|张|盒|件|碗)(\p{Script=Han}{2,6}?)(?:平均|一般|大概|大约)*(?:要|是)?(?:多少钱|多少|几钱)$/u, "$1平均每次多少钱"],
  [/^(?:我)?订(?:阅)?了(?:什么|啥|哪些|多少|几个)(?:会员|服务|东西|订阅)?$/, "有哪些订阅"],
  [/^(.*?)(?:是)?在?哪(?:里|儿|家|些?(?:店|餐厅|饭店))?吃(?:的|了|过)*(?:饭|东西)?$/, "$1外食哪些店"],
  [/^where did i (?:eat|dine)(?: out)?( .+)?$/i, "list restaurants$1"],
  [/^am i (?:eating|dining|ordering) out too (?:much|often)$/i, "why so much eating out"],
  [/^am i (?:drinking|eating|buying|ordering|spending) too much (?:on )?(.+)$/i, "why so much $1"],
  [/^what do i (?:have to )?pay (?:for )?(?:every|each|per|a) month$/i, "what are my regular payments"],
  [/\bhow much ((?:credit card |loan |mortgage |overdraft )?)interest (?:did|have|do) i (?:pay|paid)\b/i, "how much $1interest charged"],
  // (presents are bought in the weeks before, and a festival's days are its own)
  [/圣诞(?:节)?的?礼物/, "12月礼物"],
  [/\b(?:christmas|xmas|holiday) (?:gifts?|presents?)\b/i, "gifts in December"],
  [/^(?:are|is) my (?:savings?|money|net worth|balance|wealth) (?:growing|going up|increasing|rising|shrinking|going down)$/i, "has my net worth gone up"],
  [/^(?:my )?savings (this|last) (year|month|week)$/i, "how much did I save $1 $2"],
  [/\blast (?:big|large|major) (?:purchase|expense|charge|payment)\b/i, "largest purchase lately"],

  [/^(?:我的?)?(.{1,6}?)的?预算(?:应该|该|要)?(?:设|定)(?:成|为|到)?多少.*$/, "$1平均每个月花多少"],
  [/^(?:what|how (?:much|big)) should my (.{2,20}?) budget be$/i, "average monthly $1"],
  // 「信用卡还了吗」, "did I pay my credit card", "did rent come out"
  [/^(?:我的?)?(?:信用卡|卡)(?:账单)?(?:已经)?(?:还|付)(?:清|完|掉)?(?:过)?了(?:吗|没有|没|么|多少)?$/, "上次还信用卡"],
  [/^(?:did|have) i (?:already )?(?:pay|paid)(?: off)? (?:my |the )?(?:credit )?card(?: bill)?(?: yet| already)?$/i, "last credit card payment"],
  [/^(?:did|has) (?!(?:my |the )?refund)(?:my |the )?(.{2,30}?) (?:come|came|gone|go|been taken) (?:out|through)(?: yet)?$/i, "last $1"],
  [/\b(?:am i|have i (?:gotten|got|become)|did i get) (?:any )?(?:richer|poorer|wealthier|better off)\b.*$/i, "has my net worth gone up"],
  [/^how much was i worth (?:at the end of )?(last (?:month|year))$/i, "how much did I have at the end of $1"],
  [/^(?:我的?)?(?:资产|财富|身家|钱)(?:有没有|是不是)?(?:变)?(?:多|少)了?(?:没有|没|吗)?$/, "净资产涨了吗"],
];
/** 「有几天没花钱」, "no-spend days". */
const QUIET = /(?:几|多少|哪些|哪几)天(?:是)?(?:一分钱?)?(?:都)?没(?:有)?(?:花|用|消费)|没(?:有)?(?:花|用)(?:过)?钱的(?:日子|天|那几天)|零(?:消费|花费|支出)|\b(?:no|zero)[- ]spend(?:ing)?\b|\bdays? (?:without|with no|i didn't) (?:spend|buy)|\bspen[dt] nothing\b/i;
function quietDays(text: string, book: Store, today: Day): AskResult {
  const store = inOne(book), index = ledger(store, today), said = read(text, store, today).parts.find((p) => p.kind === "time" && p.when!.unit)?.when, when = said ?? openOn(store, today), reach = allKnown(reachOf(store, today), today);
  // (as far as every account is known: a day no statement has told of yet is no quiet one)
  const end = [when.to, today, daysBetween(reach, today) <= FRESH_DAYS ? today : reach].sort()[0]!, of = daysBetween(when.from, end) + 1;
  const busy = new Set(amounts(index.rows.filter((r) => covers(when, r.txn.posted)), index, { income: false, out: [] }).filter((l) => l.value > 0).map((l) => l.posted));
  const days = of > 0 ? Array.from({ length: of }, (_, i) => addDays(when.from, i)).filter((d) => !busy.has(d)) : [];
  return of > 0 && of < 400 ? { status: "told", told: { about: "quiet", when, days, of }, chips: [] } : unknown();
}
/** What is bought inside a shop, and not the shop. */
const INSIDE = /水果|零食|蔬菜|青菜|牛奶|鸡蛋|猪肉|牛肉|鸡肉|海鲜|饮料|纸巾|日用品|尿布|奶粉|调料|大米|\b(?:snacks?|fruits?|vegetables?|veggies|milk|eggs|meat|seafood|soft drinks|toilet paper|diapers?|cheese)\b/i;
const GAVE_ME = /给(?:了|过)?我(?:的)?(?:钱)?(?=多少|几多)/;
/** At what hour, which no statement says. */
const HOURS = /晚上|半夜|凌晨|深夜|早上|早晨|上午|中午|下午|傍晚|夜里|几点|\b(?:at night|in the (?:morning|afternoon|evening)|what time|(?:mornings?|afternoons?|evenings?|nights?))\b/i;
/** When the next statement comes, and which are missing. */
const STATEMENTS = /(?:^|[^最多])少了?(?:几份|哪份|哪些|什么)?(?:账单|结单)|账单日|结单日|(?:账单|结单|对账单)(?:大概|一般)?(?:什么时候|哪天|几号|几时)(?:才|会|能)?(?:出|来|有|生成|下载)|(?:缺|漏了?|没(?:有)?(?:导入|传|上传)|(?:该|要)(?:导入|上传|传)).{0,6}(?:账单|结单)|(?:账单|结单).{0,6}(?:没(?:有)?(?:导入|传|上传)|缺|(?:该|要)(?:导入|上传|传)|漏)|\bstatements?(?: (?:date|day|close|closing|closes|come|ready|due))|\b(?:missing|next|which|any) statements?\b|\bstatements? .{0,20}\b(?:missing|import|upload)/i;
/** 「我取消了哪些订阅」. */
const STOPPED = /(?:取消|退订|停)(?:了|过|掉)|\bcancell?ed\b/i;
function stoppedOnes(book: Store, today: Day): AskResult {
  const store = inOne(book), index = ledger(store, today), lines = amounts(index.rows, index, { income: false, out: [] }).filter((l) => l.value > 0);
  const last = cancelledOf(store).flatMap((c) => lines.find((l) => l.posted <= c.on && isOf(c, { ...l, amount: -l.value })) ?? []);
  return { status: "told", told: { about: "stopped", items: [...group(last, (l) => l.currency)].map(([currency, of]) => ({ currency, lines: shownLines(of, false, 20) })) }, chips: [] };
}
/** What is paid for and not used: which that is only the person knows, so all of them. */
const UNUSED = /取消(?!了|过|的|掉)|退订(?!了|过|的)|\bcancel\b|没(?:在)?用|不(?:怎么|太)?用|用不(?:上|着|到)|多余|闲置|\bunused\b|\b(?:don't|not|never|hardly|barely|rarely) (?:really |even )?(?:us(?:e|ing)|need)\b/i;

/** A question as it is read: its marks and spaces put right, its Chinese numbers as figures, and what is said shortly said whole. */
function wordsOf(question: string): string {
  // ("30k", 「3w」)
  const typed = around(inFigures(question.normalize("NFKC").replace(/(^|[^\w.])(\$?)(\d{1,3}(?:\.\d)?)(k|w)(?![a-z0-9])/gi, (all, before: string, sign: string, n: string, unit: string) => (n === "401" ? all : `${before}${sign}${Math.round(Number(n) * (/k/i.test(unit) ? 1000 : 10000))}`)).replace(/[’‘]/g, "'").trim().replace(/[?!.。]+$/, "").trim().replace(/\s+/g, " ")));
  const short = SHORT.find(([said]) => said.test(typed));
  return short ? typed.replace(short[0], short[1]) : typed;
}

/**
 * A question without the words that were not understood, where the rest of it still names something (a kind of spending, a
 * shop, a time) and has an answer. A word is only ever left out by the person, who is told which it is and presses for
 * it: it might have turned the question round.
 */
export function withoutRest(question: string, book: Store, today: Day): { words: string[]; question: string } | null {
  const text = wordsOf(question), store = inOne(book), rest = text.length > 100 ? [] : read(text, store, today).parts.filter((p) => p.kind === "rest");
  if (!rest.length) return null;
  // (from the end, so that what is taken out does not move what comes before it; a 「的」 or 「了」 goes with its word)
  let bare = [...rest].reverse().reduce((left, p) => `${left.slice(0, p.at)} ${left.slice(p.end).replace(/^[的了过]/, "")}`, text).replace(/\s+/g, " ").replace(/(\p{Script=Han}) (?=\p{Script=Han})/gu, "$1").trim();
  // (and without what joined it to them: "groceries with Juno", 「和小明吃饭」)
  for (let was = ""; was !== bare;) { was = bare; bare = bare.replace(/^(?:和|跟|与|给(?!(?:了|过)?我)|在|对|的|了)(?=.)| (?:with|for|at|in|on|to|from|by|of|and|or|the|a|an|my)$/i, "").trim(); }
  if (!bare || (!GAVE_ME.test(bare) && !read(bare, store, today).parts.some((p) => p.kind !== "rest" && p.search !== "支出"))) return null;
  const found = ask(bare, book, today);
  return found.status === "told" || (found.status === "answer" && found.results.length > 0) ? { words: rest.map((p) => p.text), question: bare } : null;
}

export function ask(question: string, book: Store, today: Day): AskResult {
  const text = wordsOf(question);
  // Never answer just the first part of a longer question.
  if (!text || text.length > 100) return unknown();
  if (PAID_BACK.test(text)) return look("朋友转给我的钱一共多少", book, today);
  if (OWED_ME.test(text)) return waitingFor(book);
  // (what can come back is the return's to say; what did, the lines')
  // (「GST 退税」 is a benefit that is paid every quarter, and no return)
  if (TAX_BACK.test(text) && !/gst|hst|碳税|\bcarbon\b/i.test(text)) return /[能可]以?退|\bcan i get\b/i.test(text) ? taxesOf(text, book, today) : taxBack(text, book, today);
  if (TAXES.test(text)) return taxesOf(text, book, today);
  if (SAVING.test(text)) return savingOf(book, today);
  if (LASTS.test(text)) return lasting(book, today);
  // (「一万五」 is an amount here, with no unit after it)
  const up = SAVE_UP.exec(text.replace(/[零一二两三四五六七八九十百千万]*[百千万][零一二两三四五六七八九十百千万]*/g, (n) => String(zhNumber(n)))), much = up?.slice(1).find((x) => x);
  const reached = much && !/目标|\bgoal/.test(text) ? savingUp(much, book, today) : null;
  if (reached) return reached;
  if (QUIET.test(text)) return quietDays(text, book, today);
  if (STATEMENTS.test(text)) {
    const held = accountsOf(rawOf(book));
    return { status: "told", told: { about: "statements", items: statementsDue(rawOf(book), today).map((s) => ({ account: s.account, name: held.find((a) => a.id === s.account)?.name ?? "", last: s.last, missing: s.missing.length || Number(!!s.behind), ...(s.next ? { next: { ready: s.next.ready, ...(s.next.about ? { about: s.next.about } : {}) } } : {}) })) }, chips: [] };
  }
  if (STOPPED.test(text) && /订阅|会员|subscri|member/i.test(text)) return stoppedOnes(book, today);
  if (UNUSED.test(text) && /订阅|会员|subscri|member/i.test(text)) return look("有哪些订阅", book, today);
  if (OVERDUE.test(text)) return look("信用卡什么时候还", book, today);
  const trips = tripAsked(text, book, today);
  if (trips) return { status: "told", told: trips, chips: [] };
  const moves = movedInto(text, book, today);
  if (moves) return moves;
  const back = refunded(text, book, today);
  if (back) return back;
  // (「上个月给了我多少」, with nobody named: whoever it was)
  if (GAVE_ME.test(text) && read(text, inOne(book), today).parts.every((p) => p.kind === "time")) return look(text.replace(GAVE_ME, "别人给我"), book, today);
  const found = ANYTHING.test(text) ? unknown() : look(text, book, today);
  if (found.status !== "unknown") return found;
  if (HOURS.test(text)) return { status: "told", told: { about: "inside", hours: true }, chips: [] };
  if (INSIDE.test(text)) return { status: "told", told: { about: "inside" }, chips: [] };
  if (NOTICED.test(text)) return { status: "told", told: { about: "findings", items: noticed(book, today) }, chips: [] };
  return COMES_BACK.test(text) ? waitingFor(book) : /\bclaim\b|能抵|能报/i.test(text) ? taxesOf(text, book, today) : found;
}

function look(text: string, book: Store, today: Day): AskResult {
  // (every amount in one currency: onemoney.ts)
  const store = inOne(book);
  const asked = read(text, store, today), { words } = asked, index = ledger(store, today);
  const reach = reachOf(store, today), known: Known = (account) => reach.get(account)?.seen ?? today;
  // (「一般多久去一次」: how often says it)
  if (words.has("every")) words.delete("average");
  // (「每个月花多少的趋势」: a line of months)
  if (words.has("trend")) words.delete("monthly");
  // ("uncategorized spending": the other word says which spending)
  // (「收入多少支出多少」: one against the other)
  if (words.has("earned") && words.has("spent") && !words.has("kept") && asked.parts.every((p) => p.kind === "time")) words.set("kept", /^/.exec("")!);
  if (!words.has("kept") && !words.has("share") && ["收入", "支出"].every((k) => asked.parts.some((p) => p.search === k && !p.not))) words.set("kept", /^/.exec("")!);
  const parts = asked.parts.filter((p) => p.search !== "支出" || !asked.parts.some((q) => q.kind === "kind" && q.search !== "支出"))
    .map((p): Part => (p.not && p.search === "订阅" ? { at: p.at, end: p.end, text: p.text, not: true, kind: "category", ids: ["subscriptions"] } : p));
  // (in January 「今年圣诞和去年圣诞」 are both the one just past: the one said to be earlier is the year before's)
  const twins = parts.filter((p) => p.kind === "time" && p.when!.named && !p.not);
  if (twins.length === 2 && twins[0]!.when!.from === twins[1]!.when!.from) {
    const earlier = twins.find((p) => /^(?:去年|上|last )/i.test(p.text)) ?? twins[1]!, was = feastAt(earlier.text.toLowerCase(), addDays(today, -365));
    if (was) earlier.when = was.when;
  }
  const blank = parts.find((p) => p.not && p.search !== undefined);
  if (blank) return unknown(blank.text);
  const has = (...list: Word[]): boolean => list.some((w) => words.has(w));
  const rest = parts.filter((p) => p.kind === "rest");
  const chips = parts.filter((p) => p.kind !== "rest" || !/^\d/.test(p.text)).map((p): Chip => ({
    kind: p.kind === "rest" ? "text" : p.kind, text: text.slice(p.at, p.end), without: (text.slice(0, p.at) + text.slice(p.end)).trim().replace(/\s+/g, " "),
    ...(p.not ? { not: true } : {}), ...(p.ids ? { ids: p.ids } : {}), ...(p.when ? { when: p.when } : {}), ...(p.thing ? { thing: true } : {}), ...(p.of ? { of: p.of } : {}),
  }));
  if (!parts.length && has("help")) return { status: "unknown", help: true };

  const stopped = stoppedAt(reach, today);
  const stands = standOf(asked, store, today, index, (told) => ({ status: "told", told, chips: chips.filter((c) => c.kind !== "text"), ...(stopped ? { cover: { to: stopped } } : {}) }));
  if (stands) return stands;

  // ---- from here on it is about lines
  if (rest.length === 1 && /^\d+(?:\.\d+)?$/.test(rest[0]!.text)) return { status: "ambiguous", number: rest[0]!.text };
  for (const p of parts) if (p.kind === "amount") {
    // A bare dash might be a date (11-12, 2026-11). Keep explicit money ranges.
    if (/^\d{1,4}\s*[-–~]\s*\d{1,4}$/.test(p.text)) return unknown(p.text);
    if (/^\d+ and \d+$/i.test(p.text)) return { status: "ambiguous", number: p.text.split(" ")[0]! };
  }
  // A merchant called "November" or "Over 100" loses to the date or the amount. When the question explicitly asks about
  // that merchant, never substitute the rule.
  for (const p of parts) if ((p.kind === "time" || p.kind === "amount" || p.kind === "kind") && /(?:\bat|在)\s*$/i.test(text.slice(0, p.at)) && index.merchants.has(fold(p.text).toLowerCase())) return unknown(p.text);

  // what is asked for
  // (「最大的几笔」 asks for lines, not how many of them there are)
  const several = words.get("count")?.[0] === "几笔" && has("extreme", "least");
  const seen = OPERATIONS.filter((list) => list.some((w) => words.has(w) && !(several && w === "count")));
  const subscriptions = parts.some((p) => p.search === "订阅" && !p.not) || has("regular");
  let intent: Intent | undefined;
  const visited = /(?:去|吃|逛|光顾|到)过|\b(?:been to|visited|tried)\b/.test(text) && parts.some((p) => p.kind === "category" && !p.not) && has("list");
  // (「周末和平时哪个花得多」: one against the other, whatever 「平时」 is of a month)
  const week = parts.some((p) => p.when?.days && !p.not) && has("compare", "more", "which") && !timesOf(parts).length;
  const usual = has("average") && has("compare", "more") && !has("monthly", "weekly", "daily") && !week;
  // "Costco 和大统华哪个多"
  const which = has("which") && ([...group(parts.filter((p) => !p.not), (p) => p.kind).values()].some((list) => list.length === 2 && list[0]!.kind !== "rest") || parts.filter((p) => !p.not && (p.kind === "category" || p.kind === "merchant")).length === 2);
  if ((has("where") || /地方/.test(words.get("merchant")?.[0] ?? "")) && !week && (has("rise") || (has("more", "compare") && has("average"))) && seen.every((list) => list.some((w) => ["where", "merchant", "rise", "more", "compare", "average", "extreme"].includes(w))) && !has("monthly", "weekly", "daily")) intent = "why";
  else if (has("why")) intent = seen.every((list) => list.some((w) => w === "why" || w === "compare" || w === "more")) ? "why" : undefined;
  else if (week) intent = seen.every((list) => list.some((w) => w === "compare" || w === "more" || w === "average")) && !has("monthly", "weekly", "daily") ? "compare" : undefined;
  else if (has("share") && has("kept")) intent = seen.length === 2 ? "kept" : undefined;
  else if (has("share")) intent = seen.length > 1 ? undefined : parts.some((p) => !p.not && (p.kind === "category" || p.kind === "merchant" || p.search === "订阅")) ? "share" : "where";
  else if (has("rise")) intent = seen.every((list) => list.some((w) => w === "rise" || w === "more")) ? "rise" : undefined;
  else if (has("every", "first")) intent = seen.length > 1 ? undefined : has("every") ? "every" : "first";
  // 「一个月喝几杯咖啡」
  else if (has("count") && has("monthly", "weekly", "daily") && seen.length === 2) intent = "average";
  else if (has("kept") || has("left")) intent = seen.every((list) => list.some((w) => w === "kept" || w === "monthly" || w === "average" || w === "trend" || w === "yearly" || w === "compare" || w === "more" || w === "month" || w === "extreme" || w === "least")) && !has("daily", "weekly", "topday", "line") ? "kept" : undefined;
  else if (has("where") || has("often") || (has("top") && !has("line")) || (has("merchant") && words.get("merchant")![1] && !/^[一1]$/.test(words.get("merchant")![1]!))) {
    intent = seen.every((list) => list.some((w) => w === "where" || w === "often" || w === "extreme" || w === "least" || (w === "count" && has("often")) || (w === "average" && !/平均|average|avg/.test(words.get("average")?.[0] ?? "平均")))) && !has("month", "monthly", "weekly", "daily") ? "where" : undefined;
  } else if (which) intent = seen.every((list) => list.some((w) => w === "compare" || w === "more" || w === "extreme")) ? "compare" : undefined;
  else if (usual) intent = seen.length === 2 ? "compare" : undefined;
  else if (seen.length > 1 && !(seen.length === 2 && has("more") && has("compare"))) intent = undefined;
  else if (has("latest")) intent = "latest";
  else if (subscriptions && !timesOf(parts).length && !has("forecast", "trend", "compare", "more", "extreme", "least", "month", "yearly")) intent = "recurring";
  else if (has("forecast")) intent = "forecast";
  else if (has("yearly")) intent = "yearly";
  else if (has("trend")) intent = "trend";
  else if (has("compare", "more")) intent = "compare";
  else if (/^(?:top|前)/.test(words.get("line")?.[0] ?? "")) intent = "extreme";
  // 「花最多的是什么」 asks for a kind of spending, 「最大的一笔是什么」 for a line
  else if (has("extreme", "least", "month", "topday", "account")) intent = has("what") && !several && !has("line", "month", "merchant", "topday", "account") && !/贵|expensive|pric/.test(words.get("extreme")?.[0] ?? "") ? "where" : "extreme";
  else if (has("average", "monthly", "weekly", "daily")) intent = "average";
  else if (has("count")) intent = "count";
  // (「去过哪些餐厅」: the places, and not each time)
  else if (has("list", "merchant")) intent = (has("merchant") && !has("list")) || visited ? "where" : "list";
  // only what it is about, and nothing asked of it ("上周外食", "大于 200 的支出"): what it came to, or, of amounts, which lines
  else if (has("total", "earned", "spent", "bills", "what", "have", "sum") || parts.some((p) => p.kind !== "rest")) intent = parts.some((p) => p.kind === "amount" || p.search === "没分类" || p.search === "重复") && !has("total", "spent") ? "list" : "total";
  // ("what happened on December 1": its lines)
  if (intent === "why" && timesOf(parts).length === 1 && timesOf(parts)[0]!.when!.unit === "day" && !has("compare", "more")) intent = "list";
  // words of somewhere else beside it would be left out in silence
  if (has("have") && !["total", "list", "where"].includes(intent ?? "")) return unknown(rest[0]?.text ?? words.get("have")![0]);
  const elsewhere = (["afford", "budget", "goal", "payday", "owe", "held", "next", "will", "enough", "after", "repay"] as const).find((w) => words.has(w));
  if (!intent || elsewhere || (has("when") && intent !== "latest" && intent !== "first" && !(intent === "extreme" && has("topday", "month", "line")))) return unknown(rest[0]?.text ?? (elsewhere && words.get(elsewhere)![0]));

  const named = parts.filter((p) => !p.not && p.kind !== "rest" && p.kind !== "time" && p.kind !== "amount");
  const times = timesOf(parts), out = parts.filter((p) => p.not), ends = times.find((p) => p.last);
  // (a month's end is a day, not what was spent up to it: only the estimate of this month's is about that)
  const byEnd = intent === "kept" && ends && ends.when!.to > today && ends.when!.to.endsWith("-12-31") ? ends.when!.to : undefined;
  if (ends && !byEnd && !(intent === "kept" && ends.when!.to === today && today.endsWith("-12-31")) && !(intent === "forecast" && ends.when!.to === lastOf(monthOf(today)))) return unknown(ends.text);
  const categories = named.filter((p) => p.kind === "category"), kinds = named.filter((p) => p.kind === "kind").map((p) => p.search!);
  const modes = new Set(categories.flatMap((p) => p.ids!).map((id) => index.kinds.get(id)));
  // (asked about by name, one that only ever brought money is money that came: a tax refund, an employer)
  const payers = named.filter((p) => p.kind === "merchant"), brings = (p: Part): boolean => !!p.lines?.size && index.rows.every(({ txn, classified: { category } }) => !p.lines!.has(txn.id) || (txn.amount > 0 && (category === null || index.kinds.get(category) === "income")));
  const income = has("earned") || kinds.includes("收入") || (modes.size === 1 && modes.has("income")) || (!modes.size && !kinds.length && !has("spent") && payers.length > 0 && payers.every(brings))
    || (!named.length && /income|earning/.test(words.get("month")?.[0] ?? ""))
    // ("did I get a raise")
    || (!named.length && /raise|薪/.test(words.get("rise")?.[0] ?? ""));
  if (modes.has("transfer") || kinds.includes("转账") || (modes.size > 1 && intent !== "share")) return unknown();
  if (intent !== "share" && intent !== "kept" && income && (has("spent", "where") || modes.has("expense") || kinds.includes("支出") || subscriptions)) return unknown();
  // two of one kind are both sides of a comparison, or taken together ("外食和买菜"); two times are only ever compared
  const repeated = [...group(parts.filter((p) => !p.not && p.kind !== "rest" && !p.when?.days), (p) => p.kind).values()].filter((list) => list.length > 1);
  // (「外卖和堂食哪个花得多」: a kind of spending against a thing, or a shop)
  const mixed = categories.length === 1 && named.length === 2 && named.some((p) => p.kind === "merchant") && has("join", "which", "compare") ? [...named].sort((a, b) => a.at - b.at) : undefined;
  const pair = intent === "compare" || (intent === "why" && has("compare")) ? repeated[0] ?? mixed : undefined;
  if (pair && (repeated.length > 1 || pair.length !== 2 || !["time", "merchant", "account", "category"].includes(pair[0]!.kind) || (pair[0]!.when && pair[0]!.when.from === pair[1]!.when?.from && pair[0]!.when.to === pair[1]!.when?.to))) return unknown();
  // (「上个月比前一个月多存了多少」: the later one is told, with the earlier beside it)
  const [later, earlier] = intent === "kept" && has("compare", "more") && times.length === 2 && times[0]!.when!.unit && times[0]!.when!.unit === times[1]!.when!.unit ? times.map((p) => p.when!).sort((a, b) => (a.from < b.from ? 1 : -1)) : [];
  if (!pair && repeated.some((list) => ["time", "amount", "kind"].includes(list[0]!.kind) && !(later && list[0]!.kind === "time"))) return unknown();
  // a word it does not know, but that lines have in them, is looked for in them, and said so in its chip; any other is not dropped
  if (rest.some((p) => /\d/.test(p.text) || (/\p{Script=Han}/u.test(p.text) ? p.text.length < 2 || /[不没无非别勿]/.test(p.text) : p.text.length < 2 || /^(?:not?|non|never|dont|don|didn|isn|without|if|but)$/i.test(p.text)))) return unknown(rest[0]!.text);

  // ---- the lines it is about
  const drops = out.filter((p) => p.kind !== "category").map(fits), dropped = out.filter((p) => p.kind === "category").flatMap((p) => p.ids!);
  const copies = kinds.includes("重复");
  // subscriptions are what is filed as one; with nothing filed so, and for "fixed costs", all that keeps coming (query.ts)
  const filed = kinds.includes("订阅") && !has("regular") && index.rows.some(inSubscriptions), going = intent === "recurring" || intent === "yearly";
  const search = [...kinds.filter((k) => k !== "订阅" && k !== "支出" && !(k === "收入" && intent === "kept")), ...(!going && !filed && subscriptions ? ["订阅"] : [])].join(" ");
  // (a word of the statement's, whole: "am" is not found in AMAZON)
  const found = rest.map((p) => p.text.toLowerCase()).map((s) => (/\p{Script=Han}/u.test(s) ? (text: string) => text.includes(s) : (text: string) => ` ${text.replace(/[^\p{L}\p{N}&]+/gu, " ")} `.includes(` ${s} `)));
  const holds = ({ txn }: Shown): boolean => found.every((f) => f(index.wording.get(txn.id)!.toLowerCase()));
  const lineOptions = { index, today, near: copies ? nearTwice(rawOf(store)) : [], copies: copies ? twice(rawOf(store)) : [], search };
  /** The rows of some of the parts; parts of one kind are taken together. */
  const either = has("join") && categories.length > 0 && named.some((p) => p.kind === "merchant") && !kinds.length && /(?:和|跟|与|还有|以及|、|,|&|\band\b|\bor\b|\bplus\b)\s*$/i.test(text.slice(0, [...categories, ...named.filter((p) => p.kind === "merchant")].sort((a, b) => b.at - a.at)[0]!.at));
  const rowsOf = (list: Part[]): Shown[] => {
    const kinds = [...group(list.filter((p) => !p.not && p.search === undefined && p.kind !== "rest"), (p) => (p.when?.days ? "days" : either && p.kind === "merchant" ? "category" : p.kind)).values()].map((same) => same.map(fits));
    return queryLines(store, { ...lineOptions, also: (r) => kinds.every((same) => same.some((f) => f(r))) && !drops.some((f) => f(r)) && holds(r) && (going || !filed || inSubscriptions(r)) }).rows;
  };
  // (「总结一下」 is of the month the home opens on; 「年度总结」, of the year, and in January of the one that is over)
  const summed: When | undefined = has("sum") && !times.length ? (/年|year/.test(words.get("sum")![0]) ? unitOf("year", today.slice(5, 7) === "01" ? 1 : 0, today) : openOn(store, today)) : undefined;
  const wanted = [...parts.filter((p) => !p.not), ...(summed ? [during(summed)] : [])];
  if (rest.length && !rowsOf(wanted.filter((p) => p.kind !== "time")).length) return unknown(rest[0]!.text);
  const money = (rows: Shown[], list: Part[] = categories): Line[] =>
    amounts(rows, index, { income, ...(either ? {} : list.length ? { ids: [...new Set(list.flatMap((p) => p.ids!))] } : filed && !going ? { ids: ["subscriptions"] } : {}), out: dropped });
  // (on the year's last day, what is kept by its end is what has been)
  const when = intent === "kept" && ends?.when!.to === today && today.endsWith("-12-31") ? unitOf("year", 0, today) : times.length === 1 ? times[0]!.when : summed;
  const paid = paidOver(store, reach, { entries: index.rows.map((r) => ({ ...r.txn, currency: r.account.currency, category: r.classified.category })), kindOf: (id) => index.kinds.get(id) });
  const blind = (part = false): AskResult => ({ status: "told", told: { about: "blind", part }, chips });
  const answer = (results: AskFigure[], of: Intent = intent!, at = when, over: { from: Day; to: Day } | undefined = at?.days ? undefined : at): AskResult => {
    if (income && !results.length && !paid(index.rows[0]?.account.currency ?? "CAD", at?.from ?? "", at?.to ?? today)) return blind();
    // (nothing found: how far they go is seen from where the time begins)
    const cover = over ? { ...coverOf(store, reach, today, over.from, over.to), ...(results.length ? {} : knownTo(reach, today, over.from)) } : {};
    return { status: "answer", intent: of, chips, income, results, ...(at ? { when: at } : {}), ...(cover.since || cover.to ? { cover } : {}) };
  };
  const each = (rows: Shown[], figure: (lines: Line[], currency: string) => AskFigure | null, list?: Part[]): AskFigure[] =>
    [...group(money(rows, list), (l) => l.currency)].flatMap(([currency, lines]) => figure(lines, currency) ?? []).filter((f) => f.ids.length);
  const made = (lines: Line[], value: number, more: Partial<AskFigure> = {}): AskFigure => ({ currency: lines[0]?.currency ?? "", value, ...evidence(lines), bars: [], ...more });
  // (the last time something was bought there, and not the day a shop gave some of it back)
  const latest = (lines: Line[]): AskFigure => { const last = lines.find((l) => l.value > 0) ?? lines[0]!; return { ...made(lines, last.value), label: last.merchant, on: last.posted, extreme: "line", lines: shownLines(lines, income) }; };
  /** The whole months there are of it, the last twelve. */
  const whole12 = (currency: string): string[] => wholeMonths(index, currency, today, allKnown(reach, today, currency)).slice(-12);

  if (intent === "first") return answer(each(rowsOf(wanted), (lines) => {
    const bought = lines.filter((l) => l.value > 0), one = bought.at(-1);
    return one ? { ...made(lines, one.value), label: one.merchant, on: one.posted, extreme: "line", lines: shownLines([...bought].reverse(), income) } : null;
  }));
  if (intent === "every") return answer(each(rowsOf(wanted), (lines) => {
    // (two on one day are one outing; from two of them on there is a time between)
    const bought = lines.filter((l) => l.value > 0), days = [...new Set(bought.map((l) => l.posted))].sort();
    return days.length ? { ...made(bought, bought.length), ...(days.length > 2 ? { every: daysBetween(days[0]!, days.at(-1)!) / (days.length - 1) } : {}), on: days.at(-1)!, lines: shownLines(bought, income) } : null;
  }));
  if (intent === "share") {
    // "房租占收入多少": of all that came in; of anything else, of all that went out
    const comes = (id: string): boolean => index.kinds.get(id) === "income", ofIncome = has("earned") || kinds.includes("收入") || /income|pay|salary/.test(words.get("share")?.[0] ?? "") || categories.some((p) => p.ids!.every(comes));
    const subject = named.filter((p) => p.kind === "merchant" || p.kind === "account" || (p.kind === "category" && !p.ids!.every(comes))), ids = [...new Set([...subject.flatMap((p) => p.ids ?? []), ...(kinds.includes("订阅") ? ["subscriptions"] : [])])];
    if (!(subject.length || ids.length) || rest.length || out.length || parts.some((p) => p.kind === "amount" || p.when?.days)) return unknown(rest[0]?.text);
    // (pay does not come every day: of what came in, the last whole months, when no time is said)
    const months = whole12(index.rows[0]?.account.currency ?? "CAD").slice(-6), at: When = when ?? (ofIncome && months.length ? { from: `${months[0]}-01`, to: lastOf(months.at(-1)!) } : openOn(store, today));
    for (const p of named) if (!subject.includes(p) && p.search !== "订阅") for (const c of chips) if (c.kind === p.kind && c.text === text.slice(p.at, p.end)) c.whole = true;
    const inside = index.rows.filter((r) => covers(at, r.txn.posted)), of = [...group(subject, (p) => p.kind).values()];
    const all = group(amounts(inside, index, { income: ofIncome, out: [] }), (l) => l.currency);
    const part = group(amounts(inside.filter((r) => of.every((same) => same.some((p) => fits(p)(r)))), index, { income: false, ...(ids.length ? { ids } : {}), out: [] }), (l) => l.currency);
    return answer([...all].flatMap(([currency, lines]): AskFigure[] => {
      const mine = part.get(currency) ?? [], value = sum(mine), total = sum(lines);
      return total > 0 && value > 0 ? [{ ...made(mine, value), currency, whole: total, ...(ofIncome ? { ofIncome } : {}) }] : [];
    }), "share", at);
  }
  if (intent === "rise") {
    if (rest.length || out.length || parts.some((p) => p.kind === "amount" || p.when?.days) || times.length > 1) return unknown(rest[0]?.text);
    const rows = rowsOf(wanted.filter((p) => p.kind !== "time")), since = when?.from ?? addDays(today, -400);
    const found = each(rows, (lines) => {
      const by = new Map(lines.map((l) => [l.id, l])), series = active(lines, known, cancelledOf(store)).filter((r) => !r.varies);
      // (a bill that is another amount every time has no price: it is told month by month)
      if (!series.length || (named.length && active(lines, known, cancelledOf(store)).some((r) => r.varies))) return null;
      const rises = series.flatMap((r) => {
        const paid = r.ids.map((id) => by.get(id)!), now = paid.at(-1)!, last = paid.map((l) => Math.abs(l.value - now.value) > Math.max(1, now.value / 100)).lastIndexOf(true), first = paid[last + 1]!;
        return last < 0 || first.posted < since ? [] : [{ merchant: r.merchant, category: r.category, from: paid[last]!.value, to: now.value, on: first.posted, ids: r.ids }];
      }).sort((a, b) => b.to - b.from - (a.to - a.from));
      const shown = rises.flatMap((r) => r.ids);
      return { ...made(shown.length ? lines.filter((l) => shown.includes(l.id)) : lines, total(rises.map((r) => r.to - r.from))), rises, steady: series.map((r) => ({ merchant: r.merchant, category: r.category, amount: r.typical, ids: r.ids })) };
    });
    if (found.length || !named.length) return answer(found);
    // (nothing of it keeps coming at a price of its own: month by month)
    return answer(each(rows, (lines) => made(lines, sum(lines), { chart: "months", bars: [...group(lines, byMonth)].reverse().map(([label, hits]) => ({ label, value: sum(hits) })).slice(-12) })), "trend");
  }
  const current = monthOf(today);
  const bare = !named.length && !rest.length && !out.length && !parts.some((p) => p.kind === "amount" || p.when?.days);

  if (intent === "forecast") {
    // C69 estimates the whole month's spending. Never silently apply it to a narrower question.
    if (income || rest.length || out.length || named.some((p) => p.search !== "支出") || parts.some((p) => p.kind === "amount" || p.when?.days) || (when && !ends && !(when.unit === "month" && when.back === 0))) return unknown();
    const posted = money(rowsOf([])).filter((l) => byMonth(l) === current);
    return answer(insightsOf(store, today).flatMap((f) => {
      if (f.kind !== "forecast") return [];
      const hits = posted.filter((l) => l.currency === f.currency);
      return [{ currency: f.currency, value: f.amount, ...evidence(hits), bars: [], spending: sum(hits), ...(f.last === null ? {} : { last: f.last }) }];
    }));
  }

  /** What keeps coming among the lines asked about: a month of it, or a year. */
  const coming = (of: "recurring" | "yearly"): AskResult => answer(each(rowsOf(wanted), (lines) => {
      const all = active(lines, known, cancelledOf(store)), only = kinds.includes("订阅") && !has("regular") ? all.filter((r) => r.category === "subscriptions") : all;
      const found = (only.length ? only : all).sort((a, b) => b.yearly - a.yearly || (a.merchant < b.merchant ? -1 : 1));
      if (!found.length) return null;
      const ids = new Set(found.flatMap((r) => r.ids)), yearly = total(found.map((r) => r.yearly));
      const bars = [...group(found, (r) => fold(r.merchant)).values()].map((runs) => ({ label: runs[0]!.merchant, value: total(runs.map((r) => r.yearly)) })).sort(descending);
      return made(lines.filter((l) => ids.has(l.id)), of === "yearly" ? yearly : Math.round(yearly / 12), {
        chart: "merchants", bars: bars.slice(0, 5),
        series: found.map((r) => ({ merchant: r.merchant, category: r.category, amount: r.typical, rhythm: r.rhythm, next: nextOf(r, today), yearly: r.yearly, ids: r.ids })),
      });
    }), of);
  if (has("fresh") && (kinds.includes("订阅") || has("regular"))) {
    if (income || rest.length || out.length || times.length > 1) return unknown(rest[0]?.text);
    const since = when?.from ?? addDays(today, -62), rows = rowsOf(wanted.filter((p) => p.kind !== "time" && p.search === undefined)).filter(inSubscriptions);
    const began = [...group(amounts(rows, index, { income: false, ids: ["subscriptions"], out: [] }).filter((l) => l.value > 0), (l) => fold(l.merchant)).values()].map((list) => list.at(-1)!).filter((l) => l.posted >= since && (reach.get(l.account)?.since ?? today) < addDays(l.posted, -31));
    return answer([...group(began, (l) => l.currency)].map(([currency, lines]) => ({ ...made(lines, sum(lines)), currency, since, lines: shownLines(lines, false) })), "fresh");
  }
  if (has("fresh")) {
    // (shops paid for the first time: told once there have been records for a season before, or every shop would be new)
    if (income || rest.length || out.length || times.length > 1 || kinds.length || seen.some((list) => !list.includes("where")) || parts.some((p) => p.kind === "amount" || p.when?.days)) return unknown(rest[0]?.text ?? words.get("fresh")![0]);
    const since = when?.from ?? addDays(today, -30), until = when?.to ?? today;
    const firsts = [...group(money(rowsOf(wanted.filter((p) => p.kind !== "time"))).filter((l) => l.value > 0 && !NO_SHOP.has(l.category ?? "")), (l) => fold(l.merchant)).values()].map((list) => list.at(-1)!)
      .filter((l) => l.posted >= since && l.posted <= until && (reach.get(l.account)?.since ?? today) < addDays(l.posted, -90));
    return answer([...group(firsts, (l) => l.currency)].map(([currency, lines]) => ({ ...made(lines, sum(lines)), currency, since, lines: shownLines(lines, false) })), "newShops");
  }
  if (intent === "recurring" || intent === "yearly") {
    if (income || times.length) return unknown();
    const found = coming(intent);
    // (what does not keep coming by itself: at the rate of the last whole months)
    if (intent === "recurring" || subscriptions || found.status !== "answer" || found.results.length) return found;
    return answer(each(rowsOf(wanted), (lines, currency) => {
      const months = whole12(currency), mine = lines.filter((l) => months.includes(byMonth(l)));
      return months.length < 3 || !mine.length ? null : made(mine, Math.round(sum(mine) / months.length * 12), { per: "year", months: months.length, chart: "months", bars: months.map((label) => ({ label, value: sum(mine.filter((l) => byMonth(l) === label)) })) });
    }), "average");
  }

  if (intent === "compare") {
    if (week) {
      // (what keeps coming falls on the day it falls on: rent is no habit of a Tuesday)
      const rows = rowsOf(wanted.filter((p) => !p.when?.days));
      return answer(each(rows, (lines, currency) => {
        const months = whole12(currency).slice(-6), steady = new Set(active(lines, known, cancelledOf(store)).flatMap((r) => r.ids)), mine = lines.filter((l) => months.includes(byMonth(l)) && !steady.has(l.id));
        if (!months.length || !mine.length) return null;
        const weekend: When = { from: `${months[0]}-01`, to: lastOf(months.at(-1)!), days: "weekend" }, all = daysBetween(weekend.from, weekend.to) + 1, free = Array.from({ length: all }, (_, i) => addDays(weekend.from, i)).filter((day) => covers(weekend, day)).length;
        const of = (on: boolean): number => sum(mine.filter((l) => covers(weekend, l.posted) === on));
        return { ...made(mine, Math.round(of(true) / free)), currency, baseline: Math.round(of(false) / (all - free)), week: true, months: months.length };
      }));
    }
    if (usual) {
      const at = when ?? unitOf("month", 0, today), rows = rowsOf(wanted.filter((p) => p.kind !== "time" || p.when!.days));
      if (at.unit !== "month") return unknown();
      const spans = [1, 2, 3].map((back) => unitOf("month", back, at.from)), like = alike(reach, today, at, spans[2]!);
      const known = index.rows.map((r) => monthOf(r.txn.posted));
      if (!spans.every((s) => known.includes(monthOf(s.from)))) return answer([]);
      return answer(each(rows, (all, currency) => {
        const lines = all.filter(like.both), now = lines.filter((l) => l.posted >= at.from && l.posted <= at.to);
        const past = spans.map((s) => lines.filter((l) => l.posted >= s.from && like.same(l, s)));
        if (!now.length && !past.some((p) => p.length)) return null;
        const baseline = Math.round(total(past.map(sum)) / spans.length), partial = [...now, ...past.flat()].some((l) => like.upTo(l.account) < (today < at.to ? today : at.to));
        return { ...made(now.length ? now : lines, sum(now)), currency, baseline, usual: spans.length, now: at, ...(partial ? { partial } : {}), chart: "periods", bars: [{ label: "", value: baseline }, { label: monthOf(at.from), value: sum(now) }] };
      }));
    }
    const other = (list: Part[], keep: Part): Part[] => list.filter((p) => p === keep || !pair!.includes(p));
    let here: { rows: Shown[]; list: Part[]; label: string; when?: When }, prior: typeof here;
    if (pair) {
      const [first, second] = [other(wanted, pair[0]!), other(wanted, pair[1]!)];
      if (pair[0]!.kind === "category" && pair[1]!.kind === "category" && index.kinds.get(pair[0]!.ids![0]!) !== index.kinds.get(pair[1]!.ids![0]!)) return unknown();
      here = { rows: rowsOf(first), list: first.filter((p) => p.kind === "category"), label: pair[0]!.text, when: pair[0]!.when };
      prior = { rows: rowsOf(second), list: second.filter((p) => p.kind === "category"), label: pair[1]!.text, when: pair[1]!.when };
    } else {
      // one time is said, or none: the one before it, or the one it is set against ("比上个月多吗" is about this month)
      if (when && !when.unit) return unknown(times[0]!.text);
      const unit: Unit = when?.unit ?? "month", now = when && when.back! > 0 && !(when.back === 1 && has("compare")) ? when : unitOf(unit, 0, today), then = before(now);
      const others = wanted.filter((p) => p !== times[0]);
      const at = (w: When): Shown[] => rowsOf([...others, during(w)]);
      here = { rows: at(now), list: categories, label: "", when: now };
      prior = { rows: at(then), list: categories, label: "", when: then };
    }
    // Removing one side leaves a total for the other side. Re-parsing "Dining vs" as a month-to-month comparison would
    // answer a different, unasked question.
    if (pair) parts.forEach((p) => {
      if (!pair.includes(p)) return;
      const kept = parts.filter((q) => q !== p && q.kind !== "rest").map((q) => text.slice(q.at, q.end)), zh = /\p{Script=Han}/u.test(text), chip = chips.find((c) => c.kind === p.kind && c.text === text.slice(p.at, p.end));
      if (chip) chip.without = (zh ? [...kept, income ? "赚了多少" : "多少"] : [income ? "earned" : "total", ...kept]).join(" ");
    });
    const [a, b] = [here.when, prior.when], timed = a?.unit && a.unit === b?.unit && a.from !== b.from ? (a.from > b.from ? { later: a, earlier: b } : { later: b, earlier: a }) : null;
    const like = timed && alike(reach, today, timed.later, timed.earlier), results: AskFigure[] = [];
    const [ours, theirs] = [here, prior].map((side) => money(side.rows, side.list).filter((l) => !like || like.both(l)));
    // (one of them that was never paid is nothing, and so is a time with none of it, where the records have all of that time)
    const spans = [a, b].filter((w): w is When => !!w && !w.days && (!pair || pair[0]!.kind === "time"));
    const all = (currency: string): boolean => {
      const months = wholeMonths(index, currency, today, allKnown(reach, today, currency));
      return spans.every((w) => !coverOf(store, reach, today, w.from, w.to) && [monthOf(w.from), monthOf(w.to)].every((m) => m === current || months.includes(m)));
    };
    for (const currency of group([...ours!, ...theirs!], (l) => l.currency).keys()) {
      const [lines, against] = [ours!, theirs!].map((side) => side.filter((l) => l.currency === currency)) as [Line[], Line[]];
      if (!(lines.length && against.length) && !all(currency)) continue;
      const value = sum(lines), baseline = sum(against), more: Partial<AskFigure> = {};
      if (like && timed) {
        // the later of two times is not over yet, or its statements are not all in: the earlier one over the same days
        const now = timed.earlier === a, old = now ? lines : against, reached = [...lines, ...against].map((l) => like.upTo(l.account));
        if (reached.some((day) => day < timed.later.to)) Object.assign(more, { same: sum(old.filter((l) => like.same(l))), sameOf: now ? "now" : "then" });
        if (reached.some((day) => day < (today < timed.later.to ? today : timed.later.to))) more.partial = true;
        const apart = new Set([here, prior].flatMap((side) => money(side.rows, side.list)).filter((l) => l.currency === currency && l.value !== 0 && !like.both(l)).map((l) => l.account)).size;
        if (apart) more.apart = apart;
      }
      results.push({ currency, ...evidence(lines.length ? lines : against), value, baseline, ...more, ...(pair ? {} : { now: here.when, then: prior.when }), chart: "periods",
        bars: [{ label: prior.label, value: baseline }, { label: here.label, value }] });
    }
    return answer(results, intent, when, spans.length ? { from: spans.map((w) => w.from).sort()[0]!, to: spans.map((w) => w.to).sort().at(-1)! } : undefined);
  }

  if (intent === "why") {
    if (income || rest.length || parts.some((p) => p.kind === "amount" || p.when?.days)) return unknown(rest[0]?.text);
    // the month asked about (of two, the later), and the one before it
    // (「最近」 is the month that is on)
    const lately = times.length === 1 && !times[0]!.when!.unit && times[0]!.when!.to === today && daysBetween(times[0]!.when!.from, today) < 32;
    const month = times.length && !lately ? times.map((p) => p.when!).sort((a, b) => (a.from < b.from ? 1 : -1))[0]! : openOn(store, today);
    const other = times.length === 2 ? times.map((p) => p.when!).find((w) => w.from !== month.from) : undefined;
    if (month.unit !== "month" || times.length > 2 || (times.length === 2 && other?.unit !== "month")) return unknown();
    const at = monthOf(month.from), narrow = named.some((p) => p.search === undefined);
    const rows = rowsOf(wanted.filter((p) => p.kind !== "time"));
    return answer(each(rows, (lines, currency) => {
      // by category, or, of one kind of spending, by whom it went to: the lines are told as if each shop were a category
      const entries = narrow ? lines.map((l) => ({ account: l.account, posted: l.posted, amount: -l.value, currency, category: fold(l.merchant) }))
        : rows.filter((r) => r.account.currency === currency).map((r) => ({ ...r.txn, currency, category: r.classified.category }));
      const kindOf = narrow ? () => "expense" as const : (id: string) => dropped.includes(id) ? "transfer" as const : index.kinds.get(id);
      const than = other && monthOf(other.from), standing = standingOf({ entries, kindOf }, currency, at, today, reach, than);
      if (!standing) return null;
      const names = new Map(lines.map((l) => [fold(l.merchant), l.merchant])), mine = lines.filter((l) => byMonth(l) === at);
      const moved = movedOf({ entries, kindOf }, currency, at, today, reach, than).map(({ category, ...m }) => ({ ...m, name: narrow ? names.get(category ?? "") ?? null : category }));
      return { ...made(mine.length ? mine : lines, sum(mine)), month: at, ...(other && before(month).from !== other.from ? { then: other } : {}), standing, moved: moved.filter((m) => m.by !== 0), ...(narrow ? { extreme: "merchant" as const } : {}) };
    }));
  }

  // "房租多少钱", "how much rent do I pay": what it is each time, when it keeps coming. What it has come to is asked with 花
  if (intent === "total" && !times.length && !has("spent", "earned") && named.length && !rest.length && !out.length && !parts.some((p) => p.kind === "amount" || p.when?.days)) {
    // (all of it, where that is what is said, or who sent it)
    const lines = money(rowsOf(wanted)), series = active(lines, known, cancelledOf(store)), whole = /一共|总共|合计|总计|累计|\bin (?:all|total)\b|\baltogether\b|\bso far\b|\btotal\b/i.test(text);
    if (income && !whole && !named.some((p) => p.of)) return answer(each(rowsOf(wanted), latest), "latest");
    if (!whole && series.length === 1 && series[0]!.ids.length * 5 >= lines.length * 4) return coming("recurring");
  }
  /** 「花最多的店」 is no landlord, and no bank. */
  const shopsOnly = (lines: Line[]): Line[] => {
    if (income || named.some((p) => p.kind !== "account" && p.search !== "支出") || !/店|餐|超市|地方|store|shop|place|where|常|喜欢|favou?rite|often/.test(`${words.get("merchant")?.[0] ?? ""}${words.get("often")?.[0] ?? ""}`)) return lines;
    const some = lines.filter((l) => !NO_SHOP.has(l.category ?? ""));
    return some.length ? some : lines;
  };
  const rows = rowsOf(wanted);
  if (intent === "kept") {
    if (named.some((p) => p.search !== "收入") || rest.length || out.length || parts.some((p) => p.kind === "amount" || p.when?.days)) return unknown(rest[0]?.text);
    // (six whole months: last month is one of them once every account is known to its end)
    const last = [1, 2, 3].map((back) => unitOf("month", back, today)).find((m) => wholeBy(monthOf(m.from), allKnown(reach, today))) ?? unitOf("month", 1, today);
    if (has("yearly") && when) return unknown(times[0]!.text);
    if (has("month", "extreme", "least")) {
      // (the whole months there are; the one that kept the most, or the least)
      if (!has("month")) return unknown();
      const rows = rowsOf([]), least = has("least") || /worst|lowest|smallest|最(?:少|低|小)/.test(words.get("month")![0]);
      const nets = [...group(rows, (r) => r.account.currency)].flatMap(([currency, list]): AskFigure[] => {
        const months = whole12(currency).filter((m) => paid(currency, `${m}-01`, lastOf(m)) && (!when || (`${m}-01` <= when.to && lastOf(m) >= when.from))), by = group(list, (r) => monthOf(r.txn.posted));
        const bars = months.map((label) => ({ label, value: summarize((by.get(label) ?? []).map(({ txn, classified }) => ({ ...txn, currency, category: classified.category })), (id) => index.kinds.get(id))[currency]?.net ?? 0 }));
        const best = [...bars].sort(descending).at(least ? -1 : 0), of = best && by.get(best.label);
        return best && of ? [{ currency, value: best.value, ids: of.map((r) => r.txn.id), count: of.length, bars, chart: "months", extreme: "month", least, label: best.label }] : [];
      });
      return answer(nets, "kept");
    }
    const at: When = (byEnd ? undefined : later ?? when) ?? (has("monthly", "average", "trend", "yearly") || byEnd ? { from: addMonths(last.from, -5), to: last.to } : openOn(store, today));
    const inside = rowsOf([during(at)]);
    // (what was kept is only known where every month of it says what came in; the currency most of it is in decides)
    const most = [...group(inside, (r) => r.account.currency)].sort(([, a], [, b]) => b.length - a.length)[0], told = most && [...group(most[1], (r) => monthOf(r.txn.posted)).keys()], dark = told?.filter((m) => !paid(most![0], `${m}-01`, lastOf(m)));
    if (dark?.length) return blind(dark.length < told!.length);
    const results = [...group(inside, (r) => r.account.currency)].map(([currency, list]): AskFigure => {
      const sums = (of: Shown[]) => summarize(of.map(({ txn, classified }) => ({ ...txn, currency, category: classified.category })), (id) => index.kinds.get(id))[currency]!;
      const whole = sums(list), months = [...group(list, (r) => monthOf(r.txn.posted))].reverse().map(([label, of]) => ({ label, value: sums(of).net }));
      // (a year of it at the rate of those months)
      const by = has("monthly", "average") ? months.length : has("yearly") ? months.length / 12 : 1;
      if (byEnd) {
        // (what is still to be kept by then, and what has been since the year began)
        const year = rowsOf([during(unitOf("year", 0, today))]).filter((r) => r.account.currency === currency);
        return { currency, value: Math.round(whole.net / months.length * (daysBetween(today, byEnd) / 30.44)), ids: list.map((r) => r.txn.id), count: list.length, bars: [], months: months.length, on: byEnd, baseline: year.length ? sums(year).net : 0 };
      }
      return { currency, value: Math.round(whole.net / by), ids: list.map((r) => r.txn.id), count: list.length, income: Math.round(whole.income / by), spending: Math.round(whole.spending / by),
        ...(has("compare", "more") && at.unit && by === 1 ? { then: earlier ?? before(at), baseline: sums(index.rows.filter((r) => r.account.currency === currency && covers(earlier ?? before(at), r.txn.posted)))?.net ?? 0 } : {}),
        ...(has("yearly") ? { months: months.length, per: "year" as const } : by > 1 || has("monthly", "average") ? { months: by } : {}), ...(months.length > 1 ? { chart: "months" as const, bars: months.slice(-12) } : { bars: [] }) };
    });
    return answer(results.sort((a, b) => b.count - a.count), "kept", at);
  }

  if (intent === "where") {
    const least = has("least"), many = numberIn(words.get("merchant")?.[1] ?? words.get("top")?.[1] ?? words.get("top")?.[2]) || (visited ? 10 : 0);
    if (has("merchant", "often") || categories.length || named.some((p) => p.kind === "merchant")) return answer(each(rows, (all) => {
      const lines = shopsOnly(all), found = merchants(lines).filter((m) => m.value > 0);
      if (has("often")) found.sort((a, b) => visits(b.hits) - visits(a.hits) || descending(a, b));
      if (least) found.reverse();
      const best = found[0];
      if (!best) return null;
      const top = found.slice(0, Math.min(10, many || 5)), hits = top.flatMap((m) => m.hits);
      return made(many ? hits : best.hits, many ? sum(hits) : has("often") ? visits(best.hits) : best.value, { extreme: "merchant", least, label: best.label, chart: "merchants",
        ...(many ? { top: top.length } : {}), ...(has("often") ? { often: true } : {}), bars: top.map((m) => ({ ...barOf(m), value: has("often") ? visits(m.hits) : m.value })) });
    }));
    // with no time said, the month the home opens on: where it all went since the first statement says little
    const at = when ?? (times.length ? undefined : openOn(store, today)), inside = at === when ? rows : rowsOf([...wanted, during(at!)]);
    return answer(each(inside, (lines, currency) => {
      const shares = sharesIn(inside, index, currency, dropped), up = shares.filter((s) => s.amount > 0), best = least ? up.at(-1) : up[0];
      return best ? made(lines, sum(lines), { chart: "categories", shares: least ? [...up].reverse() : shares, least }) : null;
    }), "where", at);
  }

  return answer(each(rows, (lines, currency) => {
    const monthly = [...group(lines, byMonth)].reverse().map(([label, hits]) => ({ label, value: sum(hits), hits }));
    const bars = monthly.slice(-12).map(({ label, value }) => ({ label, value }));
    const shown = shownLines(lines, income);
    if (intent === "latest") return latest(lines);
    if (intent === "count") return made(lines, visits(lines), { lines: shown, ...(bars.length > 1 ? { chart: "months" as const, bars: monthly.slice(-12).map(({ label, hits }) => ({ label, value: visits(hits) })) } : {}) });
    if (intent === "extreme") {
      const least = has("least") || /最(?:少|低|小|便宜|省)|least|cheapest|lowest|smallest/.test(`${words.get("month")?.[0] ?? ""}${words.get("topday")?.[0] ?? ""}`), extreme = has("account") ? "account" : has("topday") ? "day" : has("month") ? "month" : has("merchant") ? "merchant" : "line";
      // (this month is not over, nor did the first one begin with the records: neither is the month that had the least)
      const whole = wholeMonths(index, currency, today, allKnown(reach, today, currency)), over = monthly.filter((m) => whole.includes(m.label));
      const options = extreme === "month" ? (least && over.length ? over : monthly) : extreme === "merchant" ? merchants(shopsOnly(lines)) : extreme === "day" ? [...group(lines, (l) => l.posted)].map(([label, hits]) => ({ label, value: sum(hits), hits })).filter((d) => d.value > 0) : lines.filter((l) => l.value > 0).map((l) => ({ label: l.merchant, value: l.value, hits: [l] }));
      if (extreme === "account") {
        const names = new Map(rows.map((r) => [r.account.id, r.account.name])), by = [...group(lines, (l) => l.account)].map(([account, hits]): Bar => ({ account, label: names.get(account) ?? "", value: sum(hits), ids: hits.map((l) => l.id) })).filter((b) => b.value > 0).sort(descending), first = by.at(least ? -1 : 0);
        return first ? made(lines.filter((l) => l.account === first.account), first.value, { extreme, least, label: first.label, bars: by.slice(0, 8) }) : made([], 0);
      }
      const best = [...options].sort(descending).at(least ? -1 : 0);
      if (!best) return made([], 0);
      const line = extreme === "line" ? best.hits[0]! : undefined, wanted = numberIn(words.get("line")?.[1] ?? words.get("line")?.[2] ?? words.get("extreme")?.[1] ?? words.get("extreme")?.[2] ?? (has("line") ? words.get("top")?.[1] ?? words.get("top")?.[2] : undefined));
      // (the largest of each shop, or the rent of every month would be all there is to see; so many of them when so many are asked for)
      const ranked = least ? largestFirst(lines.filter((l) => l.value > 0)).reverse() : largestFirst(lines), once = [...group(ranked, (l) => fold(l.merchant)).values()].map((of) => of[0]!);
      if (line && wanted > 1) return made(ranked.slice(0, wanted), sum(ranked.slice(0, wanted)), { extreme, least, top: wanted, label: best.label, on: line.posted, lines: shownLines(ranked.slice(0, wanted), income, 20) });
      return made(best.hits, best.value, { extreme, least, label: best.label, ...(line ? { on: line.posted, lines: shownLines(once, income) }
        : extreme === "day" ? { on: best.label, lines: shownLines(largestFirst(best.hits), income) } : extreme === "month" ? { chart: "months", bars } : { chart: "merchants", bars: (least ? merchants(shopsOnly(lines)).reverse() : merchants(shopsOnly(lines))).slice(0, 5).map(barOf) }) });
    }
    if (intent === "average") {
      // (tenths of a time, where it is how often that is asked)
      const often = has("count") ? { often: true } : {}, much = (of: Line[]): number => (has("count") ? 10 * of.filter((l) => l.value > 0).length : sum(of));
      // (over several months it is a month's, unless a visit's is what is said: 「最近三个月平均花多少」, and not 「平均每次」)
      const long = !!when && daysBetween(when.from, when.to < today ? when.to : today) > 61 && !/[每一单][次笔回趟顿杯单]|\b(?:per|each|every|an?|average) (?:time|visit|trip|purchase|transaction|order|meal|cup|coffee)\b/i.test(text);
      if (!has("monthly", "daily", "weekly") && !long && (when || named.length || rest.length || parts.some((p) => p.kind === "amount"))) return made(lines, Math.round(sum(lines) / visits(lines)), { lines: shown, times: visits(lines) });
      // over whole months that the book has lines for, the last twelve: this one is not over, and one with none of it counts too
      const inside = (m: string): boolean => !when || (`${m}-01` <= when.to && lastOf(m) >= when.from);
      const whole = wholeMonths(index, currency, today, allKnown(reach, today, currency)).filter(inside).slice(-12), months = whole.length ? whole : [...new Set(lines.map(byMonth))].sort(), mine = lines.filter((l) => months.includes(byMonth(l)));
      const by = new Map(monthly.map((m) => [m.label, m.value])), chart = { chart: "months" as const, bars: months.map((label) => ({ label, value: by.get(label) ?? 0 })) };
      if (has("daily", "weekly")) {
        // (a month or less that is asked about by itself: its own days so far; else the days of those whole months)
        const short = when && daysBetween(when.from, when.to) < 62, spans = short ? [{ from: when.from, to: when.to < today ? when.to : today }] : months.map((m) => ({ from: `${m}-01`, to: lastOf(m) < today ? lastOf(m) : today }));
        const days = total(spans.map((s) => daysBetween(s.from, s.to) + 1)), of = lines.filter((l) => spans.some((s) => l.posted >= s.from && l.posted <= s.to)), per = has("daily") ? "day" : "week";
        return made(of.length ? of : lines, Math.round(much(of) / days * (per === "day" ? 1 : 7)), { per, days, ...often, ...(short || has("count") ? {} : chart) });
      }
      return made(mine.length ? mine : lines, Math.round(much(mine) / months.length), { months: months.length, ...often, ...(has("count") ? { lines: shown } : chart) });
    }
    if (intent === "trend") return made(lines, sum(lines), { chart: "months", bars });
    if (intent === "list") {
      const few = /^(?:(?:the |my )?(?:last|latest|recent|most recent)|最近)/.test(words.get("list")?.[0] ?? "") ? numberIn(/\d{1,2}|few|couple|three|five|ten|[一二三四五六七八九十]/.exec(words.get("list")![0])?.[0]) || 5 : 0, of = few ? lines.slice(0, few) : lines;
      return made(of, sum(of), { lines: few ? shownLines(of, income, 20) : shown, ...(few ? { few } : {}) });
    }
    // a total: against the month before, when it is a month's
    const month = when?.unit === "month" && !income ? monthOf(when.from) : null;
    const standing = month && !rest.length ? standingFor(month) : null;
    const top = merchants(lines).filter((m) => m.value !== 0).slice(0, 5).map(barOf);
    const seen = { ...(standing ? { standing, month: month! } : {}) };
    if (!income && !categories.length && !named.some((p) => p.kind === "merchant")) return made(lines, sum(lines), { ...seen, chart: "categories", shares: sharesIn(rows, index, currency, dropped), bars: top });
    if (top.length === 1 && bars.length > 1) return made(lines, sum(lines), { ...seen, chart: "months", bars });
    if (top.length === 1) return made(lines, sum(lines), { ...seen, chart: "merchants", bars: top, lines: shown });
    return made(lines, sum(lines), { ...seen, chart: "merchants", bars: top });

    function standingFor(month: string): Standing | null {
      if (bare) {
        const entries = index.rows.filter((r) => r.account.currency === currency).map((r) => ({ ...r.txn, currency, category: r.classified.category }));
        return standingOf({ entries, kindOf: (id) => index.kinds.get(id) }, currency, month, today, reach);
      }
      const wide = money(rowsOf(wanted.filter((p) => p.kind !== "time" || p.when!.days))).filter((l) => l.currency === currency);
      const standing = standingOf({ entries: wide.map((l) => ({ account: l.account, posted: l.posted, amount: -l.value, currency, category: "" })), kindOf: () => "expense" }, currency, month, today, reach);
      // (all of it stands as one here: there is no category to say it was)
      return standing && { span: standing.span, by: standing.by, near: standing.near };
    }
  }));
}

const numberIn = (text: string | undefined): number => {
  if (!text) return 0;
  const EN: Record<string, number> = { two: 2, couple: 2, few: 3, three: 3, four: 4, five: 5, six: 6, ten: 10 }, ZH = "一二三四五六七八九十";
  return /^\d+$/.test(text) ? Number(text) : EN[text] ?? ZH.indexOf(text.replace("两", "二")) + 1;
};

/**
 * "那上个月呢", "what about dining": the question asked before it, with this in place of what that one said of the same
 * kind. Any other question is given back as it is, and so is one that this cannot be put into.
 */
export function inTurn(question: string, last: string | undefined, book: Store, today: Day): string {
  const store = inOne(book);
  const said = question.normalize("NFKC").trim().replace(/[?!.。]+$/, "").trim();
  const m = /^(?:那么?|还有)?\s*(.+?)\s*(?:呢|又怎样)$/.exec(said) ?? /^(?:and|(?:and )?(?:what|how) about|what of)\s+(.+)$/i.exec(said);
  if (!last || !m) return question;
  const now = read(m[1]!, store, today), was = read(last, store, today);
  if (!now.parts.length || now.parts.some((p) => p.kind === "rest") || [...now.words.keys()].some((w) => (!PLAIN.includes(w) && w !== "not") || w === "total")) return question;
  let text = last.replace(/[?!？！.。]+$/, "");
  const zh = /\p{Script=Han}/u.test(last);
  // (from the end, so that what is put in does not move what comes before it)
  const swaps = now.parts.map((p) => ({ p, at: was.parts.filter((q) => q.kind === p.kind && !!q.not === !!p.not && !!q.when?.days === !!p.when?.days) }));
  if (swaps.some((s) => s.at.length > 1)) return question;
  for (const { p, at } of swaps.sort((a, b) => (b.at[0]?.at ?? -1) - (a.at[0]?.at ?? -1))) {
    const [old] = at, words = m[1]!.slice(p.at, p.end);
    if (old) text = text.slice(0, old.at) + words + text.slice(old.end);
    else text = zh ? `${words}${text}` : `${text} ${p.kind === "category" ? "on " : p.kind === "merchant" ? "at " : p.kind === "account" ? "from " : ""}${words}`;
  }
  return text.length > 100 ? question : text;
}

// ---- what to ask

/** What is worth asking of this book today, the most telling first. */
export type Idea = "waiting" | "trips" | "christmas" | "lunar" | "save" | "tax" | "left" | "where" | "why" | "bills" | "end" | "endNext" | "kept" | "subscriptions" | "have" | "largest" | "often" | "payday" | "budget";
export function ideasOf(book: Store, today: Day): { idea: Idea; merchant?: string }[] {
  const store = inOne(book);
  return onceFor(store, `ask ideas ${today}`, () => {
    const home = homeOf(store, today, 6), main = home.months[0], ahead = home.ahead.flatMap((a) => a.items);
    const standing = main?.standing(main.first), out: { idea: Idea; merchant?: string }[] = [];
    if (stillOut(rawOf(store)).length) out.push({ idea: "waiting" });
    // (in the weeks after a feast that much is spent on)
    for (const [idea, name] of [["christmas", "圣诞节"], ["lunar", "春节"]] as const) {
      const at = feastAt(name, today)?.when, since = at ? daysBetween(at.to, today) : -1;
      if (since > -3 && since < 22 && home.months.some((m) => m.first <= monthOf(at!.from))) out.push({ idea });
    }
    if (taxSeason(today)) out.push({ idea: "tax" });
    // (and after a trip, until its last statement has been looked at)
    const trip = tripsOf(rawOf(store))[0];
    if (trip && trip.to <= today && daysBetween(trip.to, today) < 60) out.push({ idea: "trips" });
    if (home.lefts.length) out.push({ idea: "left" });
    out.push({ idea: "where" });
    if (standing && "by" in standing && !standing.near && standing.by > 0 && main!.first === monthOf(today)) out.push({ idea: "why" });
    if (ahead.some((d) => d.kind === "bill")) out.push({ idea: "bills" });
    // (this month's end while something is still to land by it; else the next one's)
    const [month, next] = [unitOf("month", 0, today).to, lastPlanned(today)].map((day) => thenOf(store, today, day));
    if (month!.some((x) => x.items.length > 1)) out.push({ idea: "end" });
    else if (next!.length) out.push({ idea: "endNext" });
    if (main?.months.some((m) => m.lines > 0 && m.known !== false)) out.push({ idea: "kept" });
    if (home.worth.some((w) => w.today !== null)) out.push({ idea: "have" });
    out.push({ idea: "subscriptions" }, { idea: "save" }, { idea: "largest" }, { idea: "often" });
    return out.slice(0, 6);
  });
}

/** English words that are in most questions, and say little of any one of them. */
const LITTLE = /^(?:of|to|the|is|are|was|my|i|do|did|does|in|at|on|an?|for|and|or|it|be|what|how|which|when|where|who|should|can|could|would|will|have|has|had|am|any)$/;
/** What a question is made of, and how much each piece counts: in Chinese each character and each two together; in English each word by how it begins, and a little of its letters two by two, for a slip in spelling. */
function piecesIn(text: string): Map<string, number> {
  const said = fold(text).toLowerCase(), han = Array.from(said.replace(/[^\p{Script=Han}]/gu, "")), out = new Map(han.map((c) => [c, 1]));
  han.slice(1).forEach((c, i) => out.set(han[i]! + c, 1.2));
  for (const word of said.match(/[a-z0-9]+/g) ?? []) {
    const begins = word.slice(0, 5), light = LITTLE.test(word);
    out.set(begins, light ? 0.2 : 1);
    if (!light) Array.from(word).slice(1).forEach((c, i) => out.set(`~${word[i]}${c}`, 0.25));
  }
  return out;
}
/**
 * The three of some questions that are closest to one that was not understood. What few of them have counts for more
 * than what most of them have: 「转」 says more than 「多少」. Ties keep the order they are offered in. `least`: none that
 * is less like it than this.
 */
export function closest(question: string, suggestions: readonly string[], least = 0): string[] {
  const all = [...new Set(suggestions)].map((text) => ({ text, has: piecesIn(text) })), input = piecesIn(question), seen = new Map<string, number>();
  for (const { has } of all) for (const piece of has.keys()) seen.set(piece, (seen.get(piece) ?? 0) + 1);
  const weigh = (pieces: Map<string, number>, counts: (piece: string) => boolean): number =>
    [...pieces].reduce((sum, [piece, n]) => (counts(piece) ? sum + n * Math.log((all.length + 1) / (seen.get(piece)! + 0.5)) ** 1.7 : sum), 0);
  const asked = weigh(input, (piece) => seen.has(piece));
  return all.map(({ text, has }) => ({ text, score: (2 * weigh(has, (piece) => input.has(piece))) / (asked + weigh(has, () => true) || 1) }))
    .filter((hit) => hit.score >= least).sort((a, b) => b.score - a.score).slice(0, 3).map((hit) => hit.text);
}

/** How many letters one word is from another: one put in, left out, changed, or two that changed places. More than `most` is all the same. */
function lettersApart(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row.push(Math.min(row[j - 1]! + 1, last[j]! + 1, last[j - 1]! + (same ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? before[j - 2]! + 1 : most + 1));
    }
    [before, last] = [last, row];
  }
  return last[b.length]!;
}
const SPELLED = "groceries grocery restaurants restaurant dining subscriptions subscription transport transit insurance utilities mortgage salary paycheque income expenses spending spend spent savings saved coffee parking clothes pharmacy flights hotel travel entertainment shopping education tuition donations interest refund balance budget credit chequing average month months yesterday weekend largest biggest compare forecast electricity internet medical dentist Christmas Thanksgiving January February March April August September October November December".split(" ");
/** The question with a word that is nearly one it knows, by a letter or two, put right: "grocries", "Cosco". Offered, as above, and never taken for granted. */
export function respelled(question: string, book: Store, today: Day): { word: string; question: string } | null {
  const text = wordsOf(question), store = inOne(book), rest = text.length > 100 ? [] : read(text, store, today).parts.filter((p) => p.kind === "rest");
  const [one] = rest;
  if (rest.length !== 1 || !/^[a-z][a-z&' -]{3,}$/i.test(one!.text)) return null;
  const said = one!.text.toLowerCase(), most = said.length > 6 ? 2 : 1, index = queryIndex(store);
  // (a shop by its name in letters, and by the first word of it)
  const names = [...index.merchants.keys()].flatMap((name) => (name.match(/[a-z][a-z&' -]*[a-z]/g) ?? []).flatMap((half) => [half, half.split(" ")[0]!]).map((w) => w.replace(/(^|[ &-])([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase()))), known = [...SPELLED, ...[...index.categoryNames.keys()], ...names].filter((w) => /^[a-z]/i.test(w) && w.length > 3);
  const best = known.map((word) => ({ word, apart: lettersApart(said, word.toLowerCase(), most) })).filter((w) => w.apart > 0 && w.apart <= most).sort((a, b) => a.apart - b.apart)[0];
  if (!best) return null;
  const mended = text.slice(0, one!.at) + best.word + text.slice(one!.end), found = ask(mended, book, today);
  return found.status === "told" || (found.status === "answer" && found.results.length > 0) ? { word: best.word, question: mended } : null;
}
