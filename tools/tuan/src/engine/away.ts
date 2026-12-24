// 休息几天 (T112, 2026-12-22): a shop says once which days it's away, and all it does by the day keeps to them: its own goods
// (src/engine/order.ts, slots.ts), 在线预约 and 排队 (booking.ts), 定制 (custom.ts). A group buy goes by its own times, as its
// merchant set them, and what's been ordered or booked already stands. Both days are Vancouver's and both are off; the day
// after the last it's open again by itself. Pure rules; the server keeps them with the shop (src/server/store.ts).
import { cleanLine } from "./text";
import { dayAfter, realDay, vancouverDay } from "./time";

export interface Away {
  /** the first day off, and the last: "2026-12-24", "2027-01-03" */
  from: string;
  until: string;
  /** what its people say about it, or "" */
  say: string;
}

export const AWAY_SAY_MAX = 60;
/** The longest one may be, and how far ahead its first day: in days. */
export const AWAY_LONGEST = 120;
export const AWAY_AHEAD_MAX = 180;
/** Its pages say so from so many days before: about as far ahead as anything there is booked. */
export const AWAY_SAID_AHEAD = 14;

/** Days from one to another ("2026-12-24" to "2026-12-26": 2). */
const daysBetween = (from: string, until: string): number => Math.round((Date.parse(until) - Date.parse(from)) / 86_400_000);
/** How many days it is, both ends counted. */
export const awayDays = ({ from, until }: Pick<Away, "from" | "until">): number => daysBetween(from, until) + 1;

/**
 * As the merchant's page sends it: "bad" for one that doesn't hold. It starts today at the earliest (one that's begun keeps
 * its first day: `was`), and ends no sooner than it starts, nor than today.
 */
export function readAway(input: unknown, now: number, was: Away | null = null): Away | "bad" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const { from, until, say } = input as Record<string, unknown>;
  const today = vancouverDay(now);
  if (!realDay(from) || !realDay(until)) return "bad";
  if (from < today && from !== was?.from) return "bad";
  if (until < from || until < today || awayDays({ from, until }) > AWAY_LONGEST || daysBetween(today, from) > AWAY_AHEAD_MAX) return "bad";
  return { from, until, say: cleanLine(say, AWAY_SAY_MAX) ?? "" };
}

/** …as the database keeps it, or null: none. */
export const awayIn = (from: unknown, until: unknown, say: unknown): Away | null => (realDay(from) && realDay(until) && from <= until ? { from, until, say: typeof say === "string" ? say : "" } : null);

/** One that isn't over yet, whether it's begun or not. */
export const awayLeft = (away: Away | null | undefined, now: number): Away | null => (away && vancouverDay(now) <= away.until ? away : null);
/** What everybody's told: one that's on, or begins within two weeks. */
export const awaySaid = (away: Away | null | undefined, now: number): Away | null => {
  const left = awayLeft(away, now);
  return left && daysBetween(vancouverDay(now), left.from) <= AWAY_SAID_AHEAD ? left : null;
};
/** Whether the shop is away on a day; today, unless another's said. */
export const isAway = (away: Away | null | undefined, now: number, day = vancouverDay(now)): boolean => !!away && away.from <= day && day <= away.until;
/** Its own people hear the day before it's open again, where it was away for at least so many days (src/server/push.ts). */
export const AWAY_TOLD_FROM = 3;
/** The day it's open again. */
export const backOn = (away: Pick<Away, "until">): string => dayAfter(away.until, 1);

/**
 * The days off of a plan that has its own (在线预约, 定制), with the shop's from today on among them. `more`: so many days
 * after it's back that nothing can be had yet, since nobody was there to begin on it (定制's days ahead).
 */
export function shutWith(shut: readonly string[], away: Away | null | undefined, now: number, more = 0): string[] {
  const left = awayLeft(away, now);
  if (!left) return [...shut];
  const today = vancouverDay(now);
  const first = left.from > today ? left.from : today;
  const theirs = Array.from({ length: daysBetween(first, left.until) + 1 + more }, (_, at) => dayAfter(first, at));
  return [...new Set([...shut, ...theirs])].sort();
}

/** 春节, the first day of the year, by the year it falls in. */
const LUNAR: Record<number, string> = { 2027: "2027-02-06", 2028: "2028-01-26", 2029: "2029-02-13", 2030: "2030-02-03", 2031: "2031-01-23", 2032: "2032-02-11", 2033: "2033-01-31", 2034: "2034-02-19", 2035: "2035-02-08" };
export type Holiday = "christmas" | "newyear" | "lunar";
/** The holidays most small shops here close for that begin within so many days, each with the days they usually take. */
export function holidaysNear(now: number, within: number): { name: Holiday; from: string; until: string }[] {
  const today = vancouverDay(now);
  const year = Number(today.slice(0, 4));
  return [year, year + 1]
    .flatMap((y) => {
      const lunar = LUNAR[y];
      return [
        ...(lunar ? [{ name: "lunar" as const, from: dayAfter(lunar, -1), until: dayAfter(lunar, 2) }] : []),
        { name: "christmas" as const, from: `${y}-12-24`, until: `${y}-12-26` },
        { name: "newyear" as const, from: `${y}-12-31`, until: `${y + 1}-01-01` },
      ];
    })
    .filter(({ from }) => from >= today && daysBetween(today, from) <= within)
    .sort((a, b) => (a.from < b.from ? -1 : 1));
}
