// 台面 (T86): the floor of a hall, a KTV, a salon, as its own people look at it. Every place, who's on
// it and who's due there next (the board, src/client/ui/Board.tsx, and how it stands on the merchant's
// home); and what its tables came to, an evening, a week or a month at a time, for the sales report: a
// hall lists no goods, so its tables are its sales. Pure rules over the bookings (booking.ts); the
// server adds the closed ones up (src/server/bookings.ts floorRowsOf).
import { billOf, dayOf, markOf, roomOf, sampleBookings, type Booking, type BookingKind, type BookingPlan, type Room } from "./booking";
import { csv, moneyCell, stretchesOf, type ReportBy } from "./report";

// ---------- as it stands ----------

/** One table: who's on it now, and who's next. */
export interface Spot {
  kind: BookingKind | null;
  room: Room;
  place: number;
  here: Booking | null;
  next: Booking | null;
}
/** free; busy: in use; over: in use past its end; soon: someone due within half an hour; late: due and not here. */
export type SpotState = "free" | "busy" | "over" | "soon" | "late";

/** Still expected: booked, and its time not gone by. */
export const due = (one: Pick<Booking, "status" | "end">, now: number): boolean => (one.status === "new" || one.status === "confirmed") && one.end > now;

/** Every place, by kind (one group of them where every kind shares the same). */
export function spotsOf(plan: BookingPlan, bookings: readonly Booking[], now: number): { kind: BookingKind | null; spots: Spot[] }[] {
  const groups = plan.shared ? [{ kind: null, room: { kind: null, count: plan.shared } }] : plan.kinds.map((kind) => ({ kind, room: roomOf(plan, kind) }));
  return groups.map(({ kind, room }) => ({
    kind,
    spots: Array.from({ length: room.count }, (_, at) => {
      const on = bookings.filter((one) => one.place === at + 1 && (room.kind === null || one.kind === room.kind));
      return { kind, room, place: at + 1, here: on.find((one) => one.status === "here") ?? null, next: on.filter((one) => due(one, now)).sort((a, b) => a.at - b.at)[0] ?? null };
    }),
  }));
}
export function stateOf(spot: Spot, plan: BookingPlan, now: number): SpotState {
  if (spot.here) return markOf(spot.here, plan, now) === "over" ? "over" : "busy";
  const mark = spot.next && markOf(spot.next, plan, now);
  return mark === "late" || mark === "gone" ? "late" : mark === "soon" ? "soon" : "free";
}
/** How many are free, wait for someone due, and are in use. */
export interface FloorNow {
  free: number;
  soon: number;
  busy: number;
}
export function floorNow(plan: BookingPlan, bookings: readonly Booking[], now: number): FloorNow {
  const sum: FloorNow = { free: 0, soon: 0, busy: 0 };
  for (const { spots } of spotsOf(plan, bookings, now)) {
    for (const spot of spots) {
      const state = stateOf(spot, plan, now);
      sum[state === "free" ? "free" : state === "soon" || state === "late" ? "soon" : "busy"] += 1;
    }
  }
  return sum;
}

// ---------- what it came to ----------

export interface FloorSum {
  /** how many times a table was opened */
  n: number;
  /** how long they were in use, in minutes */
  minutes: number;
  /** cents, by the time charged for (计费规则, T89) and the price it had then; nothing for a kind with no price */
  amount: number;
}
/** What one kind's tables came to on one evening. */
export interface FloorRow extends FloorSum {
  /** the evening's day ("2026-12-26"): what's opened after midnight is the evening before's */
  day: string;
  what: string;
}
export interface FloorReport {
  /** oldest first, as the orders' report has them (report.ts): one with nothing is there with zeros */
  periods: (FloorSum & { day: string })[];
  total: FloorSum;
  /** as many periods just before them */
  before: FloorSum;
  /** by what was opened, the most money first (then the most time) */
  kinds: (FloorSum & { what: string })[];
}

const NONE: FloorSum = { n: 0, minutes: 0, amount: 0 };
const add = (sum: FloorSum, one: FloorSum): void => {
  sum.n += one.n;
  sum.minutes += one.minutes;
  sum.amount += one.amount;
};

export function floorOf(rows: readonly FloorRow[], by: ReportBy, now: number): FloorReport {
  const { since, first, today, starts, startOf } = stretchesOf(by, now);
  const periods = starts.map((day) => ({ day, ...NONE }));
  const byStart = new Map(periods.map((one) => [one.day, one]));
  const [total, before] = [{ ...NONE }, { ...NONE }];
  const kinds = new Map<string, FloorSum & { what: string }>();
  for (const row of rows) {
    if (row.day < since || row.day > today) continue;
    if (row.day < first) {
      add(before, row);
      continue;
    }
    add(byStart.get(startOf(row.day))!, row);
    add(total, row);
    if (!kinds.has(row.what)) kinds.set(row.what, { what: row.what, ...NONE });
    add(kinds.get(row.what)!, row);
  }
  return { periods, total, before, kinds: [...kinds.values()].sort((a, b) => b.amount - a.amount || b.minutes - a.minutes || a.what.localeCompare(b.what)) };
}

/** What was brought to a shop's tables (桌码, T91): what it came to, and the things that made the most. */
export interface FloorExtras {
  amount: number;
  things: { name: string; n: number; amount: number }[];
}

/** The periods as a spreadsheet's text: `headers` the period, how many times, the hours, the sales. */
export const floorCsv = (floor: FloorReport, by: ReportBy, headers: readonly string[]): string =>
  csv(headers, floor.periods.map(({ day, n, minutes, amount }) => [by === "month" ? day.slice(0, 7) : day, String(n), String(Math.round(minutes / 6) / 10), moneyCell(amount)]));

/** What a day's bookings came to, by kind: those closed, and those in use up to now. `eveningOf`: the day a moment counts to, by the plan's hours unless it's said. */
export function rowsOf(plan: Pick<BookingPlan, "week" | "shut" | "billStep" | "billLeast">, bookings: readonly Booking[], now: number, eveningOf: (at: number) => string = (at) => dayOf(plan, at)): FloorRow[] {
  const out = new Map<string, FloorRow>();
  for (const one of bookings) {
    if (one.status !== "done" && one.status !== "here") continue;
    const day = eveningOf(one.at);
    const key = `${day}\n${one.what}`;
    const { minutes, amount } = billOf(one, now, plan);
    if (!out.has(key)) out.set(key, { day, what: one.what, ...NONE });
    add(out.get(key)!, { n: 1, minutes, amount: amount ?? 0 });
  }
  return [...out.values()];
}

/** 示例店: what an example shop's tables came to since a day, made up: today as its board has it, and each day before it as busy as one of last week's, a little more or less. */
export function sampleFloor(plan: BookingPlan, shopId: string, since: string, now: number): FloorRow[] {
  const today = dayOf(plan, now);
  const back = (day: string, days: number): string => new Date(Date.parse(`${day}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const week = Array.from({ length: 7 }, (_, n) => rowsOf(plan, sampleBookings(plan, shopId, back(today, n + 1), now), now));
  const out = rowsOf(plan, sampleBookings(plan, shopId, today, now), now);
  for (let n = 1; back(today, n) >= since; n++) {
    const day = back(today, n);
    // (from 82 to 118 percent, the same for the same day; and it's been growing: half as many two years ago)
    const share = (0.82 + (0.36 * ((Number(day.slice(8)) * 7 + Number(day.slice(5, 7)) * 5) % 11)) / 10) / (1 + n / 700);
    for (const row of week[(n - 1) % 7]) out.push({ day, what: row.what, n: Math.max(1, Math.round(row.n * share)), minutes: Math.round(row.minutes * share), amount: Math.round((row.amount * share) / 100) * 100 });
  }
  return out;
}
