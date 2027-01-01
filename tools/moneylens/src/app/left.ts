/**
 * C77: how much is left to spend this month, with nothing to set up first. It is worked out from the person's own
 * lines: the pay and the bills that keep coming (found in what has already happened, series.ts),
 * the goals that have a day, and what has been spent. It describes; it never advises. It is in one currency
 * (onemoney.ts), or in each by itself.
 *
 * Statements come in late, so "so far" means as far as the lines go (`through`): pay or a bill after that day is
 * still to come, even when today is later. When the lines stop more than a few days before today, the figure says
 * the day it is worked out to, and gives no amount a day.
 */
import { summarize, type Entry } from "../core/analytics";
import type { CategoryKind } from "../core/classify";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { add, exponentOf, total } from "../core/money";
import type { Charge, Recurring } from "../core/recurring";
import { following, offWeekend, rhythmOf, SHAPES, spared, type Kept } from "../core/rhythm";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { goalsOf, progressOf } from "./goals";
import { accounts } from "./ledger";
import { onceFor } from "./once";
import { inOne } from "./onemoney";
import { overviewData } from "./overview";
import { FRESH_DAYS, inUse, reachOf, stoppedAt } from "./reach";
import { comingRound, costOf, eachKnown, LOOKBACK_MONTHS, SELDOM_MONTHS, type Known } from "./series";

/** A line of money in or out, with its account (overviewData). */
export type Line = Charge & { account: string };
export type Data = { entries: (Entry & { account: string })[]; charges: Line[]; incomes: Line[]; kindOf: (id: string) => CategoryKind | undefined };

/** Pay, or a benefit, that keeps coming from one payer. */
export type Pay = Kept & { payer: string; currency: string; account: string; typical: number; last: Day; ids: string[] };
/**
 * Something that lands on a day: pay (in) or a bill (out), as a positive amount; `landed`: already in the lines. Of one
 * still to come: `about`: it is never quite the same; `like`: it is told at what it was on that day, a year before;
 * `early`: it is the next month's, which begins on a weekend or a holiday; `category`: what such a bill is filed under.
 */
export type Due = { day: Day; name: string; amount: number; account: string; kind: "pay" | "bill"; landed: boolean; about?: true; like?: Day; early?: true; category?: string };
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
/** Not enough to go on: under two months of lines, no pay that keeps coming, or no line in the last two months (`through`: the last day known). */
export type NoLeft = { currency: string } & ({ missing: "history" | "pay" } | { missing: "recent"; through: Day });

/** About two months of lines before anything is worked out. */
const HISTORY_DAYS = 56;
/** Still expected this many days after its day (pay is seldom late; a bill's day drifts more). */
const LATE_PAY = 5, LATE_BILL = 10;
/** So many days before its day is early, and not a holiday's doing. */
const EARLY = 5;
/** What comes from the same payer at more than this many times the usual, or less than this small a part of it, is a bonus, or money back. */
const OTHER = 2;
const middle = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)]!;

/** What came on each day (pay put in as two parts is one), oldest first. */
function perDay(lines: readonly Line[]): { day: Day; amount: number }[] {
  const by = new Map<Day, number>();
  for (const l of lines) by.set(l.posted, (by.get(l.posted) ?? 0) + l.amount);
  return [...by].map(([day, amount]) => ({ day, amount })).sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** The pay that keeps coming, as of `through`: at least three times from one payer, in a rhythm, still going. */
export function paysOf(incomes: readonly Line[], through: Day): Pay[] {
  const groups = new Map<string, Line[]>();
  for (const line of incomes) {
    if (line.posted > through || line.amount <= 0 || fold(line.merchant) === "") continue;
    const key = `${line.currency}|${fold(line.merchant)}`, group = groups.get(key);
    if (group) group.push(line);
    else groups.set(key, [line]);
  }
  const found: Pay[] = [];
  for (const group of groups.values()) {
    if (group.length < 3) continue;
    const lines = group.sort((a, b) => (a.posted < b.posted ? -1 : a.posted > b.posted ? 1 : a.id < b.id ? -1 : 1)), usual = middle(perDay(lines).map((d) => d.amount));
    // a few cents of interest every month is not pay
    if (usual < 20 * 10 ** exponentOf(lines[0]!.currency)) continue;
    // what is near the usual, or all but one of it: a bonus can be about as much as the pay. (What is left out is taken
    // from what may come on any day: the more that doesn't fit, the less it is a rhythm.)
    const near = lines.filter((l) => l.amount <= usual * OTHER && l.amount * OTHER >= usual), spare = spared(lines.length) - (lines.length - near.length);
    for (const [regular, may] of [[near, spare] as const, ...(near.length > 4 ? near.map((l) => [near.filter((x) => x !== l), spare - 1] as const) : [])]) {
      const days = perDay(regular), kept = may >= 0 && days.length > 2 && rhythmOf(days.map((d) => d.day), { steady: true, loose: false, spare: may, way: -1 }), last = regular.at(-1);
      if (!kept || !last || (regular !== near && kept.rhythm === "twice" && days.length < 6)) continue;
      // still going: the last one no older than a period and a half
      if (daysBetween(last.posted, through) <= SHAPES[kept.rhythm].days * 1.5)
        found.push({ payer: last.merchant, currency: last.currency, account: last.account, ...kept, typical: middle(days.slice(-6).map((d) => d.amount)), last: last.posted, ids: regular.map((l) => l.id) });
      break;
    }
  }
  return found.sort((a, b) => b.typical - a.typical || a.payer.localeCompare(b.payer));
}

/** The pay a series brings from `from` to `to` (both included), each already in the lines or still to come after `through`. */
export function payDays(pay: Pay, lines: readonly Line[], from: Day, to: Day, through: Day): Due[] {
  const ids = new Set(pay.ids), out: Due[] = [];
  const first = pay.slots?.at.some((slot) => slot < 4) && !pay.slots.at.some((slot) => slot > 28);
  const put = (day: Day, landed: boolean, amount = pay.typical) => out.push({ day, name: pay.payer, amount, account: pay.account, kind: "pay", landed, ...(!landed && first && day.slice(8) > "25" && { early: true as const }) });
  // what has landed is what the lines say
  const mine = lines.filter((l) => ids.has(l.id));
  for (const l of mine) if (l.posted >= from && l.posted <= to) put(l.posted, true, l.amount);
  // (a benefit that came well before its day a year ago, as they do before Christmas, does again)
  const early = (day: Day): Day => {
    const then = addMonths(day, -12), by = pay.slots?.at.length === 1 ? mine.map((l) => daysBetween(then, l.posted)).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0 : 0;
    return by <= -EARLY && by > -15 ? offWeekend(addDays(day, by), -1) : day;
  };
  for (let next = following(pay.last, pay); next <= to; next = following(next, pay)) {
    const day = early(next);
    if (day <= through && daysBetween(day, through) > LATE_PAY) continue;
    if (day >= from) put(day, false);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** A recurring charge's days from `from` to `to`: those in the lines, and those still to come after `through`. */
export function billDays(r: Recurring, charges: readonly Line[], from: Day, to: Day, through: Day): Due[] {
  const byId = new Map(charges.map((c) => [c.id, c]));
  const mine = r.ids.map((id) => byId.get(id)!).filter(Boolean);
  const last = mine.at(-1);
  if (!last) return [];
  const cost = costOf(r, mine), filed = (c: Line) => (c.category ? { category: c.category } : {});
  const out: Due[] = [];
  for (const c of mine) if (c.posted >= from && c.posted <= to) out.push({ day: c.posted, name: r.merchant, amount: -c.amount, account: c.account, kind: "bill", landed: true, ...filed(c) });
  if (r.active) for (let day = r.next; day <= to; day = following(day, r)) {
    if (day <= through && daysBetween(day, through) > LATE_BILL) continue;
    if (day >= from) out.push({ day, name: r.merchant, ...cost(day), account: last.account, kind: "bill", landed: false, ...(r.varies && { about: true as const }), ...filed(last) });
  }
  return out;
}

/** The home's data, as `overviewData` gives it, for every account that counts (not closed, not left out). */
export function leftData(book: Store, today: Day): Data {
  const store = inOne(book);
  const first = `${monthOf(today)}-01`;
  return onceFor(store, `left ${today}`, () => overviewData(store, { from: addMonths(first, -LOOKBACK_MONTHS), to: today, asOf: today, back: addMonths(first, -SELDOM_MONTHS) }));
}

/**
 * How far the lines go in each currency: the earliest `reachOf` of the accounts in use. Chequing accounts and cards
 * decide, as money is spent from them (a savings statement that comes once a month doesn't hold the figure back);
 * savings accounts only when there is nothing else. No entry: no account in use.
 */
export function throughOf(book: Store, today: Day): Map<string, { through: Day; since: Day }> {
  const store = inOne(book);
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

/**
 * How far each account goes by itself: statements come on days of their own, and what a newer one has in it is not
 * "still to come" because another account's is older. An account no longer in use goes as far as those that are.
 */
export function knownOf(book: Store, today: Day): Known {
  const store = inOne(book);
  const reach = reachOf(store, today), through = throughOf(store, today);
  return (account) => {
    const own = reach.get(account);
    return own && inUse(own, today) ? own.to : (own && through.get(own.currency)?.through) ?? today;
  };
}

/** The pay and the bills that keep coming in one currency, found in what the lines say as far as each account is known. */
export function seriesOf(data: Data, currency: string, held: { has: (account: string) => boolean }, known: Known) {
  const mine = (l: Line): boolean => l.currency === currency && held.has(l.account) && l.posted <= known(l.account);
  const incomes = data.incomes.filter(mine), charges = data.charges.filter(mine);
  const pays = eachKnown(incomes, known, paysOf), bills = eachKnown(charges, known, comingRound);
  return {
    pays: pays.map(([p]) => p),
    payDays: (from: Day, to: Day): Due[] => pays.flatMap(([p, through]) => payDays(p, incomes, from, to, through)),
    billDays: (from: Day, to: Day): Due[] => bills.flatMap(([r, through]) => billDays(r, charges, from, to, through)),
  };
}

const heldOf = (store: Store): Set<string> => new Set(accounts(store).filter((a) => !a.closed && !a.excluded).map((a) => a.id));
const byDay = (a: Due, b: Due): number => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === b.kind ? b.amount - a.amount : a.kind === "pay" ? -1 : 1);

/**
 * What should land from today to `to` (both included), soonest first, in each currency: the pay and the bills that keep
 * coming and are not in the lines yet.
 */
export function aheadOf(book: Store, today: Day, to: Day, data: Data = leftData(book, today)): { currency: string; items: Due[] }[] {
  return eachSeries(book, today, data)
    .map(([currency, series]) => ({ currency, items: [...series.payDays(today, to), ...series.billDays(today, to)].filter((d) => !d.landed).sort(byDay) }))
    .filter((c) => c.items.length > 0);
}

const found = new WeakMap<Data, { today: Day; each: readonly (readonly [string, ReturnType<typeof seriesOf>])[] }>();
/** What keeps coming in each currency, each account as far as it goes by itself: found once in one reading of the lines. */
function eachSeries(book: Store, today: Day, data: Data) {
  const was = found.get(data);
  if (was?.today === today) return was.each;
  const store = inOne(book), held = heldOf(store), known = knownOf(store, today);
  const each = [...throughOf(store, today).keys()].sort().map((currency) => [currency, seriesOf(data, currency, held, known)] as const);
  found.set(data, { today, each });
  return each;
}

/**
 * What the month `today` is in has of bills that keep coming, by what they are filed under and their currency
 * (`billsKey`): what of them is in the lines, and what is still to come before the month is out. What a budget is judged
 * by (budgets.ts): rent is paid on the 1st, whatever the days say.
 */
export type Bills = ReadonlyMap<string, { came: number; coming: number }>;
export const billsKey = (category: string, currency: string): string => `${category}|${currency}`;
export function billsOf(book: Store, today: Day, data: Data = leftData(book, today)): Bills {
  const first = `${monthOf(today)}-01`, end = addDays(addMonths(first, 1), -1), out = new Map<string, { came: number; coming: number }>();
  for (const [currency, series] of eachSeries(book, today, data)) for (const d of series.billDays(first, end)) {
    if (d.category === undefined || (d.landed && d.day > today)) continue;
    const key = billsKey(d.category, currency), was = out.get(key) ?? { came: 0, coming: 0 };
    out.set(key, d.landed ? { ...was, came: add(was.came, d.amount) } : { ...was, coming: add(was.coming, d.amount) });
  }
  return out;
}

/** How much is left to spend this month, in each currency that has lines. */
export function leftToSpend(book: Store, today: Day, data: Data = leftData(book, today)): (Left | NoLeft)[] {
  const store = inOne(book);
  const month = monthOf(today), first = `${month}-01`, end = addDays(addMonths(first, 1), -1);
  const held = heldOf(store);
  const out: (Left | NoLeft)[] = [];
  for (const [currency, { through, since }] of [...throughOf(store, today)].sort(([a], [b]) => a.localeCompare(b))) {
    if (daysBetween(since, through) < HISTORY_DAYS) {
      out.push({ currency, missing: "history" });
      continue;
    }
    // (a sum of what came in and went out: every account only as far as all of them go)
    const series = seriesOf(data, currency, held, () => through);
    // (a credit that comes four times a year is not what somebody lives on)
    if (!series.pays.some((p) => SHAPES[p.rhythm].days <= 31)) {
      out.push({ currency, missing: "pay" });
      continue;
    }
    // (still to come after `through`, or a few days late: payDays decides; and what comes for the 1st is for next month)
    const expected = series.payDays(first, end).filter((d) => !d.landed && !d.early);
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
  const reach = reachOf(store, today), stopped = out.length ? null : stoppedAt(reach, today);
  if (stopped) out.push({ currency: [...reach.values()].find((r) => r.to === stopped)!.currency, missing: "recent", through: stopped });
  return out;
}

export const isLeft = (x: Left | NoLeft): x is Left => !("missing" in x);
