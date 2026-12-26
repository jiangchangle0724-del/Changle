// 一般多久确认 (T188): how soon a shop answers an order or a booking that waits for its word, so whoever is about to order
// knows how long that takes, and whoever waits knows until when. Counted in the hours a shop's people are up (9 in the
// morning to 9 at night, Vancouver: the hours a phone is told things in, src/engine/push.ts), so an order placed at
// midnight and answered at breakfast was answered at once.
import { dayAfter, vancouverDay, vancouverTime } from "./time";

const UP = 9;
const DOWN = 21;
/** The latest answers a shop is known by; how many it takes to say anything of it, and to earn its badge. */
export const ANSWERS_KEPT = 20;
export const ANSWERS_LEAST = 5;
export const ANSWERS_BADGE = 10;
/** The longest a wait is written down as, in minutes: past two weeks it's no different. */
const WAIT_MOST = 9999;

/** The waking minutes from one moment to another. */
export function wakingMinutes(from: number, to: number): number {
  let ms = 0;
  for (let day = vancouverDay(from), n = 0; n < 15 && vancouverTime(day, UP) < to; day = dayAfter(day, 1), n++) ms += Math.max(0, Math.min(to, vancouverTime(day, DOWN)) - Math.max(from, vancouverTime(day, UP)));
  return Math.min(WAIT_MOST, Math.round(ms / 60_000));
}

/** The moment so many waking minutes after this one: half past nine tomorrow, for half an hour from midnight. */
export function wakingAfter(from: number, minutes: number): number {
  let left = minutes * 60_000;
  for (let day = vancouverDay(from); ; day = dayAfter(day, 1)) {
    const start = Math.max(from, vancouverTime(day, UP));
    const room = Math.max(0, vancouverTime(day, DOWN) - start);
    if (left <= room && room > 0) return start + left;
    left -= room;
  }
}

/** How a shop's row keeps them: "12,5,40,", the latest first, each with its comma (cut short in the database, a last one without its comma was cut). */
export const keptAs = (waits: readonly number[]): string => waits.map((minutes) => `${minutes},`).join("");
export const ANSWERS_CHARS = 100;
const waitsIn = (kept: string): number[] => kept.split(",").slice(0, -1).map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, ANSWERS_KEPT);

/** What two in three of the latest were answered within, in minutes, and how many there are to go by. */
export function usualOf(kept: string): { usual: number | null; answered: number } {
  const waits = waitsIn(kept).sort((a, b) => a - b);
  return { usual: waits.length ? waits[Math.ceil((waits.length * 2) / 3) - 1] : null, answered: waits.length };
}

/** Said in round amounts: ten minutes, half an hour, an hour, three, a day (twelve waking hours). */
export const PACES = [10, 30, 60, 180, 720] as const;
export type Pace = (typeof PACES)[number];
/** What a shop's pages say of it, or null: too few to go by yet, or slower than a day. */
export function paceOf(kept: string | undefined): Pace | null {
  const { usual, answered } = usualOf(kept ?? "");
  return usual === null || answered < ANSWERS_LEAST ? null : (PACES.find((pace) => usual <= pace) ?? null);
}

/** What waited for the shop's first word: placed, or changed by its buyer since; not one it has already taken the money for or handed over. */
export const waitedFor = (order: { status: string; paidAt: number | null; pickedAt: number | null; createdAt: number; updatedAt?: number }, now: number): number | null =>
  order.status === "new" && order.paidAt === null && order.pickedAt === null ? wakingMinutes(Math.max(order.createdAt, order.updatedAt ?? 0), now) : null;
