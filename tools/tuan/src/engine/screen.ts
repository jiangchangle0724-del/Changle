// 店里的大屏 (T87): the screen on a hall's wall, a TV or an old tablet at the desk. Whoever comes in sees
// which tables are free, which number is called, how many wait, and the code to scan. This file is what's
// on it: pure rules over the plan, what's taken (booking.ts) and the line (line.ts). It's for everyone in
// the room, so it says numbers and never a name.
import { fullKind, openAt, roomOf, sparePlaces, type BookingKind, type BookingPlan, type Held } from "./booking";
import { SAMPLE_NO, type Waiter } from "./line";

const MINUTE = 60_000;

/** A number the desk has called and nobody has sat down for yet. */
export interface ScreenCall {
  no: number;
  /** the kind's name as it was */
  what: string;
  at: number;
}

/** As many calls as the screen has room for; and how long one stays up when the desk forgets it. */
const CALLS_SHOWN = 4;
const UP = 20 * MINUTE;

/** The numbers called, the last one first. */
export const callsOf = (line: readonly Pick<Waiter, "no" | "what" | "status" | "calledAt">[], now: number): ScreenCall[] =>
  line
    .flatMap(({ no, what, status, calledAt }) => (status === "called" && calledAt !== null && now - calledAt < UP ? [{ no, what, at: calledAt }] : []))
    .sort((a, b) => b.at - a.at || b.no - a.no)
    .slice(0, CALLS_SHOWN);

/** The numbers that wait, in the order they were taken. */
export const waitingNos = (line: readonly Pick<Waiter, "no" | "status">[]): number[] => line.filter((one) => one.status === "waiting").map((one) => one.no).sort((a, b) => a - b);

/** What to say out loud: the calls that weren't up before, one called again among them, the first called first. */
export const newCalls = (before: readonly ScreenCall[], calls: readonly ScreenCall[]): ScreenCall[] => calls.filter((one) => !before.some((was) => was.no === one.no && was.at === one.at)).reverse();

/** Every table, true where it's free, by kind (one group where every kind is done at the same chairs): free as the shop's page counts it. */
export function tilesOf(plan: BookingPlan, held: readonly Held[], now: number): { kind: BookingKind | null; tables: boolean[] }[] {
  const groups = plan.shared ? [{ kind: null, room: { kind: null, count: plan.shared } }] : plan.kinds.map((kind) => ({ kind, room: roomOf(plan, kind) }));
  const open = openAt(plan, now).open;
  return groups.map(({ kind, room }) => {
    const free = new Set(open ? sparePlaces(room, held, now) : []);
    return { kind, tables: Array.from({ length: room.count }, (_, at) => free.has(at + 1)) };
  });
}

/** 示例店: the number before the two who wait there is called every minute, so whoever looks at the screen hears how it goes. */
export function sampleCalls(plan: BookingPlan, now: number): ScreenCall[] {
  const kind = fullKind(plan);
  return kind && openAt(plan, now).open ? [{ no: SAMPLE_NO - 2, what: kind.name, at: Math.floor(now / MINUTE) * MINUTE }] : [];
}
