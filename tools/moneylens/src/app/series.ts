/**
 * What keeps coming round, in one place for every screen that says so (the calendar, the overview, the findings, Ask),
 * so that they agree. findRecurring (core/recurring.ts) finds it by its price; here the first charge at a new price
 * joins the series it carries on, and each series is judged as far as its own account is known: statements end on days
 * of their own, and a charge whose statement is not in yet has neither stopped nor failed to come.
 */
import { addMonths, daysBetween, type Day } from "../core/dates";
import { findRecurring, type Charge, type Recurring } from "../core/recurring";
import { following } from "../core/rhythm";
import { fold } from "../core/text";

/** How far back the lines are read: a year before this month, and a little. */
export const LOOKBACK_MONTHS = 14;
/** And how far for what is seldom charged: a yearly bill has to have come twice, and is told of before it comes a third time. */
export const SELDOM_MONTHS = 26;
/** A charge this near its day has come on it. */
const POSTING_DRIFT = 3;
/** Still going while the last one is no older than a period and a half. */
const ACTIVE_PERIODS = 1.5;

/** How far an account is known. */
export type Known = (account: string) => Day;
/** `through`: the day its account is known to. */
export type Series = Recurring & { through: Day };

/** Charges at a new price that a series can be short of: with a third, they are a price group of their own. */
const REPRICED = 2;

/** findRecurring splits fixed-price groups before it looks for variable bills. The first
 * higher (or lower) charge can therefore be outside the series. Match only an unclaimed
 * payment at the expected time, never another recognized subscription; and not where there
 * are many more of them since: that is a shop often gone to, whose visits will always fit. */
export function comingRound(charges: readonly Charge[], through: Day): Recurring[] {
  const found = findRecurring(charges, through);
  if (!found.length) return found;
  const claimed = new Set(found.flatMap((r) => r.ids));
  const spare = new Map<string, Charge[]>();
  for (const c of charges) if (!claimed.has(c.id)) {
    const key = fold(c.merchant);
    if (!spare.has(key)) spare.set(key, []);
    spare.get(key)!.push(c);
  }
  for (const r of found) {
    const rest = spare.get(fold(r.merchant))?.filter((c) => c.posted > r.last && !claimed.has(c.id));
    if (!rest || rest.length > REPRICED) continue;
    for (const c of rest.sort((a, b) => a.posted.localeCompare(b.posted) || a.id.localeCompare(b.id))) {
      if (claimed.has(c.id) || Math.abs(daysBetween(r.next, c.posted)) > POSTING_DRIFT) continue;
      claimed.add(c.id);
      r.ids.push(c.id);
      r.count++;
      r.last = c.posted;
      r.next = following(c.posted, r);
      r.active = daysBetween(r.last, through) <= ACTIVE_PERIODS * daysBetween(r.last, r.next);
    }
  }
  // After enough payments at the new price, both price groups can be recognizable.
  // Join only consecutive runs with a single plausible predecessor. Concurrent plans
  // from the same store must keep their own amounts and due dates.
  const runs = new Map<string, Set<Recurring>>();
  for (const r of found.sort((a, b) => a.first.localeCompare(b.first))) {
    const key = r.rhythm + "|" + fold(r.merchant);
    if (!runs.has(key)) runs.set(key, new Set());
    const group = runs.get(key)!;
    const prior = [...group].filter((p) => Math.abs(daysBetween(p.next, r.first)) <= POSTING_DRIFT);
    if (prior.length === 1) {
      const previous = prior[0]!;
      group.delete(previous);
      r.first = previous.first;
      r.ids = previous.ids.concat(r.ids);
      r.count = r.ids.length;
    }
    group.add(r);
  }
  const over = new Set(charges.flatMap((c) => (c.over ? [c.id] : [])));
  return [...runs.values()].flatMap((group) => [...group]).map((r) => (over.has(r.ids.at(-1)!) ? { ...r, active: false, over: true as const } : r));
}

/** What `find` finds among some lines, one name at a time: each as far as the account its last line is in is known, and that day. */
export function eachKnown<L extends Charge & { account: string }, T>(lines: readonly L[], known: Known, find: (lines: readonly L[], through: Day) => T[]): [T, Day][] {
  const last = new Map<string, L>(), by = new Map<Day, L[]>();
  for (const l of lines) if (l.posted >= (last.get(fold(l.merchant))?.posted ?? "")) last.set(fold(l.merchant), l);
  for (const l of lines) {
    const through = known(last.get(fold(l.merchant))!.account), list = by.get(through);
    if (list) list.push(l);
    else by.set(through, [l]);
  }
  return [...by].flatMap(([through, of]) => find(of, through).map((x): [T, Day] => [x, through]));
}

/**
 * What still comes round among some charges, the most expensive over a year first, each told at what it is expected to
 * take next (`costOf`), and a year of one that varies at what it took over the last one.
 */
export function seriesOf(charges: readonly (Charge & { account: string })[], known: Known): Series[] {
  const byId = new Map(charges.map((c) => [c.id, c]));
  return eachKnown(charges, known, comingRound).filter(([r]) => r.active).map(([r, through]): Series => {
    const lines = r.ids.map((id) => byId.get(id)!), next = costOf(r, lines)(r.next).amount;
    return { ...r, through, typical: next, yearly: yearOf(r, lines, next) };
  }).sort((a, b) => b.yearly - a.yearly || (a.merchant < b.merchant ? -1 : a.merchant > b.merchant ? 1 : 0) || (a.first < b.first ? -1 : 1));
}

/** A year of a series: at its next charge, or for one that varies what the last year of them came to, once there is a year of them. */
export function yearOf(r: Recurring, lines: readonly Charge[], next: number): number {
  const times = Math.round(r.yearly / r.typical);
  if (!r.varies) return times * next;
  return lines.length < times ? r.yearly : lines.slice(-times).reduce((sum, c) => sum - c.amount, 0);
}

/** A charge this many times the usual, or this small a part of it, is taken for a new price only once it has come twice. */
const ONE_OFF = 2;
const middle = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)]!;

/**
 * What a series is expected to take on a day to come, by its charges, oldest first. A fixed price: its newest, unless
 * that is so far from the usual that it may be a one-off. A bill that varies: its usual, its last or what it was a year
 * before (`like`: that charge's day), whichever would have been the nearest so far: heating is dear every winter, a phone
 * plan is about the same all year.
 */
export function costOf(r: Recurring, lines: readonly Charge[]): (on: Day) => { amount: number; like?: Day } {
  const sizes = lines.map((c) => -c.amount), newest = sizes.at(-1), before = sizes.at(-2);
  if (newest === undefined) return () => ({ amount: r.typical });
  if (!r.varies) {
    const far = newest > r.typical * ONE_OFF || newest * ONE_OFF < r.typical, twice = before !== undefined && Math.abs(newest - before) * 20 <= newest;
    return () => ({ amount: far && !twice ? r.typical : newest });
  }
  // (a year before, give or take half the time between two of them)
  const slack = daysBetween(r.last, r.next) / 2;
  const yearBefore = (on: Day, n: number): number => {
    const then = addMonths(on, -12), near = lines.slice(0, n).map((c, i) => [Math.abs(daysBetween(then, c.posted)), i] as const).sort((a, b) => a[0] - b[0])[0];
    return near && near[0] < slack ? near[1] : -1;
  };
  const ways = [(_: Day, n: number) => middle(sizes.slice(0, n)), (_: Day, n: number) => sizes[n - 1]!, (on: Day, n: number) => sizes[yearBefore(on, n)]];
  // (of two, a year apart: the last)
  let best = sizes.length > 2 ? 0 : 1, least = Infinity;
  ways.forEach((way, k) => {
    let missed = 0, tried = 0;
    for (let n = 2; n < sizes.length; n++) {
      const said = way(lines[n]!.posted, n);
      if (said !== undefined) { missed += Math.abs(said - sizes[n]!) / sizes[n]!; tried++; }
    }
    if (tried && missed / tried < least) [best, least] = [k, missed / tried];
  });
  return (on) => {
    const n = sizes.length, year = best === 2 ? yearBefore(on, n) : -1;
    return year >= 0 ? { amount: sizes[year]!, like: lines[year]!.posted } : { amount: ways[best === 2 ? 1 : best]!(on, n)! };
  };
}

/** The next day it is expected, seen from `today`. One that a statement not in yet may hold is not said to be due on a day gone by. */
export function nextOf(r: Series, today: Day): Day {
  let day = r.next;
  if (day > r.through) while (day < today) day = following(day, r);
  return day;
}
