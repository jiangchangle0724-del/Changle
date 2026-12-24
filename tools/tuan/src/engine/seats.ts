// 有位告诉我 (T128): a time that's full isn't the end of it. A phone says which one it wants, or any time that day, and hears
// of it when a place frees up: somebody called off or left early, or the shop put in more. First come, first served, nothing
// is held for anybody; but the ones who wait are told in the order they asked, no more at a time than there are places, so
// whoever hears of one has a fair chance at it. Pure rules: who waits is kept by src/server/seats.ts.
import { bookingDays, heldBy, lengthsOf, startTimes, usualLength, type Booking, type BookingKind, type BookingPlan, type Held, type StartTime } from "./booking";
import { vancouverHour } from "./time";

/** What a phone waits for: a kind of place, for so long, from a time, or (`at` null) any time that day. */
export interface SeatWanted {
  kind: string;
  day: string;
  at: number | null;
  minutes: number;
}

const kindOf = (plan: BookingPlan, id: unknown): BookingKind | undefined => plan.kinds.find((one) => one.id === id);
/** The times that would do, each with how many places are free. None where there's nothing to wait for any more: past, or the shop's shut that day. */
function timesFor(plan: BookingPlan, kind: BookingKind, wanted: SeatWanted, held: readonly Held[], now: number): StartTime[] {
  if (!plan.on || !bookingDays(plan, now).some((one) => one.open && one.day === wanted.day)) return [];
  return startTimes(plan, kind, wanted.day, wanted.minutes, held, now).filter((time) => wanted.at === null || time.at === wanted.at);
}

/** What was sent, read; null for what this shop has no such time for. */
export function readSeatWanted(input: Record<string, unknown>, plan: BookingPlan, now: number): SeatWanted | null {
  const { day, at, minutes } = input;
  const kind = kindOf(plan, input.kind);
  if (!kind || typeof day !== "string" || typeof minutes !== "number" || !lengthsOf(plan, kind).includes(minutes) || (at !== null && typeof at !== "number")) return null;
  const wanted = { kind: kind.id, day, at, minutes };
  return timesFor(plan, kind, wanted, [], now).length ? wanted : null;
}

/** How many places are free for it now (for any time that day: at the time with the most); null where there's nothing to wait for any more. */
export function seatsFree(plan: BookingPlan, wanted: SeatWanted, held: readonly Held[], now: number): number | null {
  const kind = kindOf(plan, wanted.kind);
  const times = kind ? timesFor(plan, kind, wanted, held, now) : [];
  return times.length ? Math.max(...times.map((time) => time.free)) : null;
}

/** The last moment it could still be booked: after it there's nothing to wait for. */
export function seatUntil(plan: BookingPlan, wanted: SeatWanted, now: number): number {
  const kind = kindOf(plan, wanted.kind);
  const times = kind ? timesFor(plan, kind, wanted, [], now) : [];
  return times.length ? times[times.length - 1].at - plan.lead * 60_000 : now;
}

/** Whoever is told of a place is this long ahead of the next in line, who hears of it too if it's still free. */
export const SEAT_AHEAD = 9 * 60_000;
/** Who of those who wait for the same thing is told now: in the order they asked, as many as there are places free, less the ones told a moment ago, who may be at it. `toldAt`: since it was last full, null where not yet. */
export function seatsToTell<T extends { toldAt: number | null }>(waiting: readonly T[], free: number, now: number): T[] {
  const ahead = waiting.filter((one) => one.toldAt !== null && now - one.toldAt < SEAT_AHEAD).length;
  return waiting.filter((one) => one.toldAt === null).slice(0, Math.max(0, free - ahead));
}

/** Not in the night (from eleven to eight), unless it's for the next three hours: then it's now or never. */
export const seatHour = (now: number, until: number): boolean => (vancouverHour(now) >= 8 && vancouverHour(now) < 23) || until - now < 3 * 3_600_000;

/** What else there is when a time is full: the nearest free ones of that day, the earlier first (at most two). */
export function nearestFree(times: readonly StartTime[], at: number): StartTime[] {
  const free = times.filter((time) => time.free > 0);
  const [before, after] = [free.filter((time) => time.at < at).pop(), free.find((time) => time.at > at)];
  return [before, after].filter((one): one is StartTime => one !== undefined);
}

/** For the shop's board: how many wait for each time, the soonest first, whoever takes any time last. */
export function seatCounts(waiting: readonly Pick<SeatWanted, "kind" | "at">[]): { kind: string; at: number | null; n: number }[] {
  const counts = new Map<string, { kind: string; at: number | null; n: number }>();
  for (const { kind, at } of waiting) {
    const one = counts.get(`${kind} ${at}`) ?? { kind, at, n: 0 };
    one.n += 1;
    counts.set(`${kind} ${at}`, one);
  }
  return [...counts.values()].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || b.n - a.n);
}

/** 示例店: a few made-up ones who wait for the evening times an example shop's day has no place left at. */
export function sampleSeats(plan: BookingPlan, day: string, all: readonly Booking[], now: number): SeatWanted[] {
  const held = all.map((one) => heldBy(one, now)).filter((one): one is Held => one !== null);
  return plan.kinds
    .flatMap((kind) => startTimes(plan, kind, day, usualLength(plan, kind), held, now).filter((time) => time.free === 0 && vancouverHour(time.at) >= 18).slice(0, 2).map((time, nth) => ({ kind: kind.id, day, at: time.at, minutes: usualLength(plan, kind), n: 2 - nth })))
    .flatMap(({ n, ...one }) => Array.from({ length: n }, () => one))
    .slice(0, 5);
}
