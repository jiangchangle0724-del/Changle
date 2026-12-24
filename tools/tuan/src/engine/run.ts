// 送货路线 (T115): one round of deliveries, from the moment the merchant sets off to the last door. Its stops stand in the
// order they're gone to; whoever ordered sees how many are still before them. Pure rules, the same on the server
// (src/server/runs.ts), on the driver's phone (src/client/ui/Run.tsx: it goes on where there's no signal) and at an example
// shop, where it's only played.

import type { RunOrder } from "../api";
import { vancouverDay } from "./time";

/** Stops in one round, at the most: a car's afternoon, and what one request can tell of. */
export const RUN_MAX = 25;
/** A round nobody ended is over so long after it began. */
export const RUN_MS = 14 * 3_600_000;

/** To be gone to; brought to its door; or left for another day. */
export type StopState = "to" | "done" | "missed";
export interface Stop {
  code: string;
  state: StopState;
  at: number | null;
  /** its money was taken at the door, in the same move: taken back with it */
  paid?: true;
}
export interface Run {
  id: string;
  /** who drives it, as the shop's others see it */
  who: string;
  startedAt: number;
  endedAt: number | null;
  /** those gone to first, in the order they were; then those to go, in theirs */
  stops: Stop[];
}

export type RunMove =
  // brought to the door; `paid`: the cents taken there, where they were still due
  | { do: "done"; code: string; paid?: number }
  // …taken back: it's the next one again
  | { do: "undo"; code: string }
  // nobody in: the last of the round
  | { do: "later"; code: string }
  // not today: back on the shop's list
  | { do: "missed"; code: string }
  // those to go, in another order
  | { do: "order"; codes: string[] }
  | { do: "end" };

export const toGo = (run: Pick<Run, "stops">): Stop[] => run.stops.filter((stop) => stop.state === "to");
export const runOver = (run: Pick<Run, "startedAt" | "endedAt">, now: number): boolean => run.endedAt !== null || now - run.startedAt >= RUN_MS;

export const startRun = (id: string, who: string, codes: readonly string[], now: number): Run => ({ id, who, startedAt: now, endedAt: null, stops: codes.map((code) => ({ code, state: "to", at: null })) });

/** What a move makes of a round, or null for one it can't take. One that has been made already changes nothing. A round is over with its last stop (taken back, it's on again), or when its driver says so. */
export function moveRun(run: Run, move: RunMove, now: number): Run | null {
  if (move.do === "end") return run.endedAt === null ? { ...run, endedAt: now } : run;
  const [gone, left] = [run.stops.filter((stop) => stop.state !== "to"), toGo(run)];
  if (run.endedAt !== null && left.length) return null;
  const put = (stops: Stop[]): Run => ({ ...run, stops, endedAt: stops.some((stop) => stop.state === "to") ? null : (run.endedAt ?? now) });
  if (move.do === "order") {
    const at = new Map(left.map((stop) => [stop.code, stop]));
    if (move.codes.length !== left.length || new Set(move.codes).size !== left.length || !move.codes.every((code) => at.has(code))) return null;
    return { ...run, stops: [...gone, ...move.codes.map((code) => at.get(code)!)] };
  }
  const stop = run.stops.find((one) => one.code === move.code);
  if (!stop) return null;
  const others = left.filter((one) => one !== stop);
  if (move.do === "undo") return stop.state === "to" ? run : put([...gone.filter((one) => one !== stop), { code: stop.code, state: "to", at: null }, ...left]);
  if (move.do === "later") return stop.state !== "to" ? null : { ...run, stops: [...gone, ...others, stop] };
  if (stop.state !== "to") return stop.state === move.do ? run : null;
  return put([...gone, { code: stop.code, state: move.do, at: now, ...(move.do === "done" && move.paid !== undefined ? { paid: true as const } : {}) }, ...others]);
}

/** Its orders as they are now, wherever they were moved: one handed over on the shop's list has been brought; one called off is gone to no more. */
export function settledRun(run: Run, orders: ReadonlyMap<string, { pickedAt: number | null; gone: boolean }>, now: number): Run {
  if (run.endedAt !== null) return run;
  return toGo(run).reduce((was, { code }) => {
    const order = orders.get(code);
    return !order || order.gone ? (moveRun(was, { do: "missed", code }, now) ?? was) : order.pickedAt !== null ? (moveRun(was, { do: "done", code }, now) ?? was) : was;
  }, run);
}

/** Where a stop stands, for whoever waits there: how many the driver has been to and how many are still before it. null once it's no longer to come. */
export function standsAt(run: Run, code: string, now: number): { gone: number; ahead: number } | null {
  if (runOver(run, now) || run.stops.find((stop) => stop.code === code)?.state !== "to") return null;
  return { gone: run.stops.filter((stop) => stop.state !== "to").length, ahead: toGo(run).findIndex((stop) => stop.code === code) };
}

/** As it's sent: a move, or null for what isn't one. */
export function readRunMove(input: unknown): RunMove | null {
  if (!input || typeof input !== "object") return null;
  const { do: what, code, codes, paid } = input as Record<string, unknown>;
  if (what === "end") return { do: "end" };
  if (what === "order") return Array.isArray(codes) && codes.length <= RUN_MAX && codes.every((one): one is string => typeof one === "string") ? { do: "order", codes } : null;
  if (typeof code !== "string") return null;
  if (what === "done") return paid === undefined ? { do: "done", code } : typeof paid === "number" && Number.isSafeInteger(paid) && paid >= 0 ? { do: "done", code, paid } : null;
  return what === "undo" || what === "later" || what === "missed" ? { do: what, code } : null;
}

/**
 * 示例店: deliveries to try a round with, made up by the page that plays it (src/client/ui/Run.tsx); nothing of them is kept and
 * nobody's told. Their doors are public places in Burnaby, libraries and the city hall, so the map has something true to show.
 */
const SAMPLE_DOORS = [
  "6100 Willingdon Ave, Burnaby, BC V5H 4N5",
  "4595 Albert St, Burnaby, BC V5C 2G6",
  "7311 Kingsway, Burnaby, BC V5E 1G8",
  "8888 University Dr, Burnaby, BC V5A 1S6",
  "4949 Canada Way, Burnaby, BC V5G 1M2",
  "6501 Deer Lake Ave, Burnaby, BC V5G 3T6",
];
export const SAMPLE_STOPS = SAMPLE_DOORS.length;
export interface SampleWho {
  name: string;
  note?: string;
}
/** `kinds`: what it makes to order: the third of them is one (T118). */
export function sampleDrops(goods: readonly string[], who: readonly SampleWho[], now: number, kinds: readonly string[] = []): RunOrder[] {
  return SAMPLE_DOORS.map((address, n): RunOrder => ({
    code: `S-${n + 1}`, offerId: "", seq: n + 1, rev: 0, name: who[n]?.name ?? "", phone: `60455501${41 + n}`, address, note: who[n]?.note ?? "", area: "", slotAt: null, slotEnd: null,
    due: 2_400 + n * 750, weigh: false, paidAt: n % 3 === 1 ? null : now, pickedAt: null, gone: false, here: true,
    ...(n === 2 && kinds.length
      ? { made: { day: vancouverDay(now) }, lines: [{ name: kinds[0], unit: "each", qty: 1000 }] }
      : { lines: goods.length ? Array.from({ length: Math.min(goods.length, 1 + (n % 2)) }, (_, i) => ({ name: goods[(n + i) % goods.length], unit: "each" as const, qty: 1000 * (1 + ((n + i) % 2)) })) : [] }),
  }));
}
