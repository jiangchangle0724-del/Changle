/**
 * What comes round, and on which day: a bill or pay every so many days, or on a day of the month (or on two), which it
 * keeps to but for a weekend, a holiday or a short month. Bills (recurring.ts) and pay (left.ts) are told by the same.
 */
import { addDays, addMonths, dayNumber, daysBetween, fromDayNumber, monthOf, type Day } from "./dates";

/** `twice`: on two days of every month, as a mortgage paid on the 1st and the 15th. */
export type Rhythm = "weekly" | "fortnightly" | "twice" | "fourweekly" | "monthly" | "twomonthly" | "quarterly" | "fourmonthly" | "halfyearly" | "yearly";
/**
 * What each looks like: this many days from one to the next, at least so many times. `steady`: only taken for what is
 * always about the same amount: groceries every Saturday are a habit. It then keeps to a number of days (`every`), or to
 * the calendar (`months`).
 */
type Shape = { from: number; to: number; days: number; perYear: number; least: number; steady?: true; every?: number; months?: number };
export const SHAPES: Record<Rhythm, Shape> = {
  weekly: { from: 6, to: 8, days: 7, perYear: 52, least: 3, steady: true, every: 7 },
  fortnightly: { from: 13, to: 15, days: 14, perYear: 26, least: 3, steady: true, every: 14 },
  twice: { from: 10, to: 20, days: 16, perYear: 24, least: 4, steady: true },
  fourweekly: { from: 27, to: 29, days: 28, perYear: 13, least: 3, steady: true, every: 28 },
  monthly: { from: 26, to: 35, days: 31, perYear: 12, least: 3, months: 1 },
  // (power in British Columbia, water in Vancouver)
  twomonthly: { from: 55, to: 67, days: 62, perYear: 6, least: 3, months: 2 },
  quarterly: { from: 85, to: 97, days: 92, perYear: 4, least: 3, months: 3 },
  fourmonthly: { from: 115, to: 129, days: 123, perYear: 3, least: 3, months: 4 },
  halfyearly: { from: 176, to: 190, days: 184, perYear: 2, least: 3, months: 6 },
  yearly: { from: 355, to: 375, days: 366, perYear: 1, least: 2, months: 12 },
};
/** Those told by their gaps alone; twice a month and every four weeks look like every two weeks and every month, and the days tell. */
const BY_GAPS: readonly Rhythm[] = ["weekly", "fortnightly", "monthly", "twomonthly", "quarterly", "fourmonthly", "halfyearly", "yearly"];
/** This share of the gaps has to fit: the rest may be one left out, or one more. */
const MOST = 0.75;
/** A prepaid plan's month: thirty days, whatever the calendar says. */
const THIRTY = 30;

/** What a weekend does to a day of the month: nothing, or it comes on the Monday after (a bank takes a bill) or the Friday before (pay). */
export type Weekend = -1 | 0 | 1;
/** What comes on the calendar: the days of the month it keeps to (31: the last), one or two, and where a weekend puts it. */
export type Slots = { at: readonly number[]; weekend: Weekend };
/**
 * A rhythm, with the days of the month it keeps to (`slots`), or a day it was on (`on`) where it keeps to a number of
 * days (its rhythm's, or `every`); none of them: a day of its own each time.
 */
export type Kept = { rhythm: Rhythm; slots?: Slots; every?: number; on?: Day };

/** What comes on a day of the month comes this near to it. */
const NEAR = 3;
/** One in this many may come further from it: what is paid early before Christmas, one that was forgotten. */
const FEW = 5;
export const spared = (times: number): number => Math.floor(times / FEW);
/** The two days of a month are at least this far apart. */
const APART = 10;

/** Holidays that are on the same day every year, when no bank in Canada takes or pays anything (as month and day). */
const SHUT = new Set([101, 701, 930, 1111, 1225, 1226]);
/** A day by its number, moved off a weekend or a holiday. `first`: the first of its month (`month`: 1 to 12; 0: holidays are let be). */
function moved(n: number, weekend: Weekend, first: number, month: number): number {
  // (1 January 1970 was a Thursday)
  const shut = (at: number): boolean => (((at + 4) % 7) + 7) % 7 % 6 === 0 || SHUT.has(month * 100 + at - first + 1);
  while (weekend !== 0 && shut(n)) n += weekend;
  return n;
}
/** The day itself, or the one a weekend or a holiday moves it to. */
export const offWeekend = (day: Day, weekend: Weekend): Day => fromDayNumber(moved(dayNumber(day), weekend, dayNumber(`${monthOf(day)}-01`), Number(day.slice(5, 7))));
/** A day of the month as a day in one: 31 is its last, and so is any day past a short month's end. */
export function dayOfSlot(month: string, slot: number, weekend: Weekend = 0): Day {
  const first = `${month}-01`;
  return offWeekend(addDays(first, Math.min(slot, daysBetween(first, addMonths(first, 1))) - 1), weekend);
}
/** Days on a month's circle: the 31st (a month's end) and the 1st are a day apart. */
const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), 31 - Math.abs(a - b));

/** The ways a weekend moves things, by their place in the tables below. */
const WAYS: readonly Weekend[] = [0, 1, -1];
const wayOf = (weekend: Weekend): number => WAYS.indexOf(weekend);
/** Where each day of a month falls (as [way × 64 + slot]; 32 on: with the holidays let be), as day numbers: worked out once for a month. */
const places = new Map<string, Int32Array>();
function placesOf(first: Day): Int32Array {
  let at = places.get(first);
  if (!at) {
    const start = dayNumber(first), long = dayNumber(addMonths(first, 1)) - start, month = Number(first.slice(5, 7));
    places.set(first, (at = new Int32Array(192)));
    for (let way = 0; way < 3; way++) for (let slot = 1; slot < 32; slot++) for (const kept of [0, 32])
      at[way * 64 + kept + slot] = moved(start + Math.min(slot, long) - 1, WAYS[way]!, start, kept ? 0 : month);
  }
  return at;
}
/** How far a day is from the nearest day `slot` of a month (as [way × 32 + slot]). Not everybody keeps every holiday: on it will do as well. */
function misses(day: Day): Uint8Array {
  const n = dayNumber(day), first = `${monthOf(day)}-01`, near = [-1, 0, 1].map((k) => placesOf(addMonths(first, k))), out = new Uint8Array(96);
  for (let way = 0; way < 3; way++) for (let slot = 1; slot < 32; slot++) {
    let least = 99;
    for (const at of near) least = Math.min(least, Math.abs(n - at[way * 64 + slot]!), Math.abs(n - at[way * 64 + 32 + slot]!));
    out[way * 32 + slot] = least;
  }
  return out;
}
/** A month's days in the order they are tried in: of two that would do, its end first, then the earlier. */
const TRIED: readonly number[] = [31, ...Array.from({ length: 30 }, (_, i) => i + 1)];

/** The one or two days of the month that all but `spare` of `days` keep to, within `give` days, and by how many they miss them in all; null: they keep to none. */
function slotsOf(days: readonly Day[], count: 1 | 2, { spare, give, way }: { spare: number; give: number; way: Weekend }): (Slots & { cost: number }) | null {
  // (most subscriptions: the same day of every month)
  if (count === 1 && days.every((day) => day.slice(8) === days[0]!.slice(8))) return { at: [Number(days[0]!.slice(8))], weekend: 0, cost: 0 };
  const missed = days.map(misses);
  let best: (Slots & { cost: number }) | null = null;
  for (const weekend of [0, way, -way] as Weekend[]) {
    if (best?.cost === 0) break;
    const from = wayOf(weekend) * 32;
    for (const a of TRIED) for (const b of count === 1 ? [a] : TRIED) {
      if (count === 2 && (b < a || apart(a, b) < APART)) continue;
      let cost = 0, far = 0, second = 0;
      for (const m of missed) {
        const one = m[from + a]!, other = m[from + b]!, near = Math.min(one, other);
        cost += near;
        if (near > give) far++;
        else if (other < one) second++;
      }
      // each of two days has some of its own, at least twice
      if (far > spare || (count === 2 && Math.min(second, days.length - far - second) < 2)) continue;
      if (!best || cost < best.cost) best = { at: count === 1 ? [a] : [a, b], weekend, cost };
    }
  }
  return best;
}

/** The day of the month that all but a few of `days` keep to, and where a weekend puts it (`way`: where they don't say); null: none. */
export function slotOf(days: readonly Day[], way: Weekend): Slots | null {
  const found = slotsOf(days, 1, { spare: spared(days.length), give: NEAR, way });
  return found && { at: found.at, weekend: found.weekend };
}

/** Where each of `days` falls between days `step` apart, from the first: a holiday moves one, not those after it. */
function phases(days: readonly Day[], step: number): { each: number[]; middle: number } {
  const each = days.map((d) => ((((daysBetween(days[0]!, d) + step / 2) % step) + step) % step) - step / 2);
  return { each, middle: [...each].sort((a, b) => a - b)[Math.floor((each.length - 1) / 2)]! };
}
/** By how many days each misses being `step` days from the others. */
function drifts(days: readonly Day[], step: number): number[] {
  const { each, middle } = phases(days, step);
  return each.map((p) => Math.abs(p - middle));
}
const driftOf = (days: readonly Day[], step: number): number => drifts(days, step).reduce((sum, d) => sum + d, 0);
/** A day it keeps to, `step` days from the next: its last where the last two agree, else the last that most of them agree with. */
function onOf(days: readonly Day[], step: number): Day {
  const { each, middle } = phases(days, step), own = each.at(-1) === each.at(-2) ? each.at(-1) : middle;
  return days[each.lastIndexOf(own!)]!;
}
/** All but `spare` of them on the very day (`give`: or this near to it) that `step` days apart makes, and one in nearly every such stretch. */
function keepsStep(days: readonly Day[], step: number, spare: number, give = 0): boolean {
  const stretches = Math.round(daysBetween(days[0]!, days.at(-1)!) / step) + 1;
  return drifts(days, step).filter((d) => d > give).length <= spare && days.length >= stretches * MOST && days.length * MOST <= stretches;
}

/** Once in nearly every month from the first to the last: paid early before Christmas, it leaves a short gap and a long one. */
function onceAMonth(days: readonly Day[]): boolean {
  if (days.length < FEW) return false;
  const times = new Map<string, number>();
  for (const day of days) times.set(monthOf(day), (times.get(monthOf(day)) ?? 0) + 1);
  let months = 0;
  for (let m = `${monthOf(days[0]!)}-01`; m <= days.at(-1)!; m = addMonths(m, 1)) months++;
  return [...times.values()].filter((n) => n === 1).length >= months * MOST;
}

/**
 * The rhythm these days (oldest first, each once) keep, if any. `steady`: what comes on them is always about the same.
 * `spare`: so many may be anywhere, and the others within `give` days of their day. `loose`: about every month will do,
 * on whatever day (a bill paid by hand). `way`: where a weekend puts it, when the days don't say.
 */
export function rhythmOf(days: readonly Day[], { steady, loose = true, spare = spared(days.length), give = NEAR, way = 1 }: { steady: boolean; loose?: boolean; spare?: number; give?: number; way?: Weekend }): Kept | undefined {
  const gaps = days.slice(1).map((day, i) => daysBetween(days[i]!, day));
  // (never the latest evidence alone)
  const fits = (rhythm: Rhythm): boolean => {
    const { from, to, least, steady: only, every } = SHAPES[rhythm];
    return days.length >= least && (steady || !only) && (gaps.filter((g) => g >= from && g <= to).length >= Math.max(least - 1, Math.ceil(gaps.length * MOST))
      // (a holiday moves one of them, and makes two gaps that do not fit)
      || (every !== undefined && days.length > 4 && keepsStep(days, every, spare)));
  };
  const dated = (rhythm: Rhythm, slots: Slots | null): Kept => ({ rhythm, ...(slots && { slots: { at: slots.at, weekend: slots.weekend } }) });
  // on two days of the month rather than every two weeks, when the days keep to it better
  const two = fits("twice") ? slotsOf(days, 2, { spare, give, way }) : null;
  if (two && two.cost <= driftOf(days, 14)) return dated("twice", two);
  const rhythm = BY_GAPS.find(fits) ?? (onceAMonth(days) ? "monthly" : undefined);
  if (!rhythm) return undefined;
  const { every } = SHAPES[rhythm];
  if (every) return { rhythm, on: onOf(days, every) };
  const one = slotsOf(days, 1, { spare, give, way }), cost = one?.cost ?? Infinity;
  // every four weeks, or thirty days, rather than on a day of the month
  if (rhythm === "monthly") for (const step of [28, THIRTY]) if ((step === THIRTY || steady) && keepsStep(days, step, 0, 1) && driftOf(days, step) < cost) return { ...(step === THIRTY ? { rhythm, every: step } : { rhythm: "fourweekly" }), on: onOf(days, step) };
  return one || (loose && fits(rhythm)) ? dated(rhythm, one) : undefined;
}

/** What comes later than this part of the way to the next day is that day's, early; before it, the one before's, late. */
const EARLY_FROM = 0.6;

/** The day it comes round to after this one: by its days of the month where it keeps to them, or by a number of days. */
export function following(day: Day, { rhythm, slots, every = SHAPES[rhythm].every, on = day }: Kept): Day {
  if (every) return addDays(on, (Math.round(daysBetween(on, day) / every) + 1) * every);
  const months = SHAPES[rhythm].months ?? 0, first = `${monthOf(day)}-01`;
  if (!slots) return addMonths(day, months);
  // whose day this one is: a weekend or a holiday moves it, now and then into another month
  const n = dayNumber(day), from = wayOf(slots.weekend) * 64;
  const around = [-2, -1, 0, 1, 2].flatMap((k) => slots.at.map((slot) => ({ first: addMonths(first, k), slot }))).map((x) => ({ ...x, at: placesOf(x.first)[from + x.slot]! })).sort((a, b) => a.at - b.at);
  let i = around.filter((x) => x.at <= n).length - 1;
  if (n - around[i]!.at > EARLY_FROM * (around[i + 1]!.at - around[i]!.at)) i++;
  const own = around[i]!;
  return fromDayNumber(rhythm === "twice" ? around[i + 1]!.at : placesOf(addMonths(own.first, months))[from + own.slot]!);
}

/** The furthest any of these days came from where the one before it pointed, one left out in between or not: 0 for what keeps its days. */
export function slackOf(days: readonly Day[], kept: Kept): number {
  let most = 0;
  days.slice(1).forEach((day, i) => {
    let next = following(days[i]!, kept), off = Math.abs(daysBetween(next, day));
    for (let further = following(next, kept); Math.abs(daysBetween(further, day)) < off; further = following(further, kept)) off = Math.abs(daysBetween((next = further), day));
    most = Math.max(most, off);
  });
  return most;
}
