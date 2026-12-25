// 哪几天有 (T155, 2026-12-25): one of a shop's own goods may be had on some days of the week only: the dish of each day at a home
// kitchen, croissants on Fridays and Saturdays. Its merchant ticks the days once, and it's put on and taken off the menu
// by itself. Where buyers book a time, theirs is on a day all that's in the cart can be had. Pure rules.
import { weekdayName, weekdayOf } from "./slots";
import { vancouverDay } from "./time";

const WEEK = [0, 1, 2, 3, 4, 5, 6];

/** Something that may be had on some days only: 0 Sunday to 6 Saturday, in order; absent, or none (as an editor has it while nothing is tapped): every day. */
export interface OnDays {
  days?: readonly number[];
}

/** As a merchant's page sends it: undefined for every day (none said, or all seven), "bad" when it doesn't hold. */
export function readDays(value: unknown): number[] | undefined | "bad" {
  if (value === null || value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((day) => WEEK.includes(day as number))) return "bad";
  const days = WEEK.filter((day) => value.includes(day));
  return days.length === 0 || days.length === 7 ? undefined : days;
}
/** …and as the table keeps it: a bit for each day, Sunday's the first; 0: every day. */
export const maskOf = (days: readonly number[] | undefined): number => (days ?? []).reduce((mask, day) => mask | (1 << day), 0);
export const daysIn = (mask: unknown): number[] | undefined => (typeof mask === "number" && mask > 0 && mask < 127 ? WEEK.filter((day) => (mask >> day) & 1) : undefined);

/** Whether it can be had on that day of the week. */
export const hadOn = (good: OnDays, weekday: number): boolean => !good.days?.length || good.days.includes(weekday);
/** …at that moment, on Vancouver's clock. */
export const hadAt = (good: OnDays, at: number): boolean => hadOn(good, weekdayOf(vancouverDay(at)));
/** The days all of these can be had: none, and they're for two orders. */
export const daysTogether = (goods: readonly OnDays[]): number[] => WEEK.filter((day) => goods.every((good) => hadOn(good, day)));
/** Of these days (a shop's times, src/engine/slots.ts), those all of these can be had on. */
export const timesFor = <T extends { day: string }>(days: readonly T[], goods: readonly OnDays[]): T[] => days.filter(({ day }) => goods.every((good) => hadOn(good, weekdayOf(day))));

/** Goods to order together, `days` the days of the week that's for, and those left for another order. */
export interface Part<G> {
  days: number[];
  goods: G[];
  rest: G[];
}
/**
 * Goods that are never had on the same day, of these days: what can go together, the most first (then the soonest). A part
 * that's all in another isn't one. Empty where one day has them all, or none of the days has any.
 */
export function apart<G extends OnDays>(days: readonly { day: string }[], goods: readonly G[]): Part<G>[] {
  const parts: Part<G>[] = [];
  for (const weekday of [...new Set(days.map(({ day }) => weekdayOf(day)))]) {
    const had = goods.filter((good) => hadOn(good, weekday));
    const same = parts.find((part) => part.goods.length === had.length && part.goods.every((good) => had.includes(good)));
    if (same) same.days.push(weekday);
    else if (had.length) parts.push({ days: [weekday], goods: had, rest: goods.filter((good) => !had.includes(good)) });
  }
  if (parts.some((part) => !part.rest.length)) return [];
  return parts.filter((part) => !parts.some((other) => other !== part && other.goods.length > part.goods.length && part.goods.every((good) => other.goods.includes(good)))).sort((a, b) => b.goods.length - a.goods.length);
}

/** The days in words, from Monday, three or more in a row as a stretch: "周二、周五", "周一至周五"; "Tue, Fri", "Mon–Fri". */
export function daysText(days: readonly number[], lang: "zh" | "en"): string {
  const from = [1, 2, 3, 4, 5, 6, 0].filter((day) => days.includes(day));
  const after = (day: number) => (day + 1) % 7;
  const runs: number[][] = [];
  for (const day of from) {
    const last = runs.at(-1);
    if (last && after(last.at(-1)!) === day) last.push(day);
    else runs.push([day]);
  }
  const name = (day: number) => weekdayName(day, lang);
  return runs.flatMap((run) => (run.length > 2 ? [`${name(run[0])}${lang === "zh" ? "至" : "–"}${name(run.at(-1)!)}`] : run.map(name))).join(lang === "zh" ? "、" : ", ");
}
