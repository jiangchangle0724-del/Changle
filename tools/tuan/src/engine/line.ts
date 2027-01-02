// 排队等位 (T85; Steve, 2026-12-21: 朋友的台球厅，人来了没位置). In 在线预约 a table is booked ahead; this is for whoever
// is at the door while every one of them is taken. They take a number on their own phone and may wait anywhere: the
// page says how many are before them, about how long, and that it's their turn the moment the desk calls them. The
// desk sees who waits, calls the next, and opens the table for them.
//
// There's a line for each kind of table (one for all of them where every kind is done at the same chairs), first
// come, first called. A line is an evening's, and is over when the shop closes. While people wait, the next tables
// to come free are theirs: nobody books past them from home. Pure rules: the server keeps the numbers in their own
// table (migrations/0073_line.sql, src/server/line.ts).
import { dayNow, freePlaces, fullKind, momentOf, openAt, PEOPLE_MAX, roomOf, usualLength, type BookingKind, type BookingPlan, type Held, type Room } from "./booking";
import { phoneDigits, phoneKey } from "./phone";
import { cleanLine } from "./text";

const MINUTE = 60_000;

/** waiting; called: it's their turn, and the shop keeps it for them a while; seated: they have it; left: they gave up; gone: called, and not there. */
export const LINE_STATES = ["waiting", "called", "seated", "left", "gone"] as const;
export type LineStatus = (typeof LINE_STATES)[number];
export interface Waiter {
  code: string;
  shopId: string;
  /** the day whose evening it is ("2026-12-26") */
  day: string;
  /** 3 号: from 1 each evening, whatever they wait for */
  no: number;
  kind: string;
  /** the kind's name as it was */
  what: string;
  /** how many people; 0: not said */
  people: number;
  name: string;
  /** "": the desk wrote them down without one */
  phone: string;
  status: LineStatus;
  calledAt: number | null;
  rev: number;
  createdAt: number;
  updatedAt: number;
}

/** The most that wait at a shop at once. */
export const LINE_MAX = 80;
/** A line takes nobody new this close to closing. */
const LAST_CALL = 30 * MINUTE;
/** A table free for less than this before somebody's booking is no use to whoever waits. */
const STAY = 30 * MINUTE;
/** Nobody's told of a wait longer than this, in minutes: past it, it's a guess about guesses. */
const ABOUT_MAX = 4 * 60;

/** Do two kinds wait for the same tables? */
const sameLine = (plan: Pick<BookingPlan, "shared">, a: string, b: string): boolean => plan.shared > 0 || a === b;
/** Who waits for a kind, the first to be called first. */
export const waitingFor = <T extends Pick<Waiter, "kind" | "status" | "no">>(plan: Pick<BookingPlan, "shared">, kind: string, line: readonly T[]): T[] => line.filter((one) => one.status === "waiting" && sameLine(plan, one.kind, kind)).sort((a, b) => a.no - b.no);
/** …and who has been called, and hasn't sat down yet. */
const calledFor = (plan: Pick<BookingPlan, "shared">, kind: string, line: readonly Pick<Waiter, "kind" | "status">[]): number => line.filter((one) => one.status === "called" && sameLine(plan, one.kind, kind)).length;
/** How many are before one in its line. */
export const aheadOf = (plan: Pick<BookingPlan, "shared">, one: Pick<Waiter, "kind" | "status" | "no">, line: readonly Waiter[]): number => (one.status === "waiting" ? waitingFor(plan, one.kind, line).filter((other) => other.no < one.no).length : 0);

/** When a place is next free for half an hour together: now, or once whoever has it (and whoever has booked it straight after) is done. */
function freeFrom(room: Room, place: number, held: readonly Held[], now: number): number {
  let at = now;
  for (const one of held.filter((each) => (room.kind === null || each.kind === room.kind) && each.place === place && each.end > now).sort((a, b) => a.at - b.at)) if (one.at < at + STAY) at = Math.max(at, one.end);
  return at;
}
/** The place of a kind that's free first, and when. */
function firstFree(plan: BookingPlan, kind: BookingKind, held: readonly Held[], now: number): { place: number; at: number } {
  const room = roomOf(plan, kind);
  return Array.from({ length: room.count }, (_, n) => ({ place: n + 1, at: freeFrom(room, n + 1, held, now) })).reduce((first, one) => (one.at < first.at ? one : first));
}
/** What so many in a kind's line will take, one after another: the first place to come free each time, for as long as people usually stay. */
function takes(plan: BookingPlan, kind: BookingKind, held: readonly Held[], many: number, now: number): Held[] {
  const all = [...held];
  for (let n = 0; n < many; n++) {
    const { place, at } = firstFree(plan, kind, all, now);
    all.push({ kind: kind.id, place, at, end: at + usualLength(plan, kind) * MINUTE });
  }
  return all.slice(held.length);
}
/**
 * The places a line has a claim to, for whoever books on the site: people who stand at the door aren't passed by
 * somebody who books the next free table from home. (A shop that doesn't put walk-ins on its board: none, nobody
 * here knows which tables are taken.)
 */
export function lineHolds(plan: BookingPlan, held: readonly Held[], line: readonly Pick<Waiter, "kind" | "status" | "no">[], now: number): Held[] {
  if (!plan.live) return [];
  return (plan.shared ? plan.kinds.slice(0, 1) : plan.kinds).flatMap((kind) => takes(plan, kind, held, calledFor(plan, kind.id, line) + waitingFor(plan, kind.id, line).length, now));
}
/** About how many minutes until there's a table for whoever has `ahead` before them, to the next five: from when each one's free (a guess, for those opened with no set end). null: nothing to go by. */
export function aboutWait(plan: BookingPlan, kind: BookingKind, held: readonly Held[], line: readonly Pick<Waiter, "kind" | "status">[], ahead: number, now: number): number | null {
  if (!plan.live) return null;
  // (whoever's been called, and hasn't sat down yet, is before them too)
  const { at } = firstFree(plan, kind, [...held, ...takes(plan, kind, held, ahead + calledFor(plan, kind.id, line), now)], now);
  const minutes = Math.ceil((at - now) / MINUTE / 5) * 5;
  return minutes <= ABOUT_MAX ? minutes : null;
}

/** The evening a line is on: the day whose hours it is (booking.ts dayNow). At a place open right through midnight the night goes on till six, so nobody's number runs out at twelve. */
export function lineDay(plan: Pick<BookingPlan, "week" | "shut">, now: number): string {
  const day = dayNow(plan, now);
  const midnight = momentOf(day, 0);
  if (now < midnight || now >= momentOf(day, 6 * 60) || !openAt(plan, midnight - MINUTE).open || !openAt(plan, midnight).open) return day;
  return dayNow(plan, midnight - MINUTE);
}
/** Whether a number may be taken now, and why not: the shop has no line (off), it's shut or about to be (shut). */
export function lineOpen(plan: BookingPlan, now: number): "open" | "off" | "shut" {
  if (!plan.on || !plan.line) return "off";
  const open = openAt(plan, now);
  // (one day's hours running into the next one's: it isn't closing)
  return open.open && (open.until - now > LAST_CALL || openAt(plan, open.until).open) ? "open" : "shut";
}
/** One evening's number once that's over: its day gone by, or the shop shut. */
export const lineOver = (plan: BookingPlan, one: Pick<Waiter, "day">, now: number): boolean => lineDay(plan, now) !== one.day || !openAt(plan, now).open;
/** A kind there's no need to wait for: one is free, and nobody is before you. (Never said where the shop doesn't put walk-ins on its board.) */
export const noWait = (plan: BookingPlan, kind: BookingKind, held: readonly Held[], line: readonly Waiter[], now: number): boolean =>
  plan.live && !waitingFor(plan, kind.id, line).length && freePlaces(roomOf(plan, kind), now, now + STAY, held).length > calledFor(plan, kind.id, line);

/** Whose turn it could be right now: at each kind of table the first ones waiting, as many as there are tables free beyond the ones called for. (A shop that doesn't put walk-ins on its board: the first in each line.) */
export function turnsNow(plan: BookingPlan, held: readonly Held[], line: readonly Waiter[], now: number): Set<string> {
  const kinds = plan.shared ? plan.kinds.slice(0, 1) : plan.kinds;
  return new Set(
    kinds.flatMap((kind) => {
      const free = plan.live ? freePlaces(roomOf(plan, kind), now, now + STAY, held).length - calledFor(plan, kind.id, line) : 1;
      return waitingFor(plan, kind.id, line).slice(0, Math.max(0, free)).map((one) => one.code);
    }),
  );
}

export type LineError =
  | "bad"
  | "off" // no line at this shop
  | "shut" // it's closed, or about to
  | "kind"
  | "free" // no need to wait: there's one free
  | "people"
  | "name"
  | "phone"
  | "many"; // this number waits already, or as many as may
export interface NewWaiter {
  kind: BookingKind;
  day: string;
  people: number;
  name: string;
  phone: string;
  phoneKey: string;
}
/** Someone who takes a number (`desk`: the shop writes them down, with no phone number if they gave none, and whether or not one is free). */
export function readWaiter(input: unknown, plan: BookingPlan, held: readonly Held[], line: readonly Waiter[], now: number, desk = false): NewWaiter | LineError {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const open = lineOpen(plan, now);
  if (open === "off" || (open === "shut" && !desk)) return open;
  const kind = plan.kinds.find((one) => one.id === raw.kind);
  if (!kind) return "kind";
  const people = raw.people === undefined || raw.people === null ? 0 : raw.people;
  if (typeof people !== "number" || !Number.isInteger(people) || people < 0 || people > PEOPLE_MAX) return "bad";
  if (kind.seats && people > kind.seats) return "people";
  const name = cleanLine(raw.name, 40);
  if (!name) return "name";
  const phone = desk && (raw.phone === undefined || raw.phone === "") ? "" : phoneDigits(raw.phone);
  if (phone === null) return "phone";
  const waiting = line.filter((one) => one.status === "waiting" || one.status === "called");
  if (waiting.length >= LINE_MAX || (phone && waiting.some((one) => phoneKey(one.phone) === phoneKey(phone)))) return "many";
  if (!desk && noWait(plan, kind, held, line, now)) return "free";
  return { kind, day: lineDay(plan, now), people, name, phone, phoneKey: phone && phoneKey(phone) };
}

/** 叫号, 入座, 过号, put back in line; or, by whoever waits, 不等了. */
export const LINE_MOVES = ["call", "seat", "gone", "back", "leave"] as const;
export type LineMove = (typeof LINE_MOVES)[number];
export const readLineMove = (input: unknown): LineMove | null => {
  const move = input && typeof input === "object" ? (input as { do?: unknown }).do : null;
  return (LINE_MOVES as readonly unknown[]).includes(move) ? (move as LineMove) : null;
};
/** What a move makes of one, or "state" where it can't be. */
export function moveWaiter(one: Pick<Waiter, "status">, move: LineMove, by: "shop" | "buyer", now: number): Pick<Waiter, "status" | "calledAt"> | "state" {
  const there = one.status === "waiting" || one.status === "called";
  if (by === "buyer") return move === "leave" && there ? { status: "left", calledAt: null } : "state";
  switch (move) {
    case "call":
      // (called again: the minutes it's kept start over)
      return there ? { status: "called", calledAt: now } : "state";
    case "seat":
      // (one passed over who turns up after all is seated too)
      return one.status !== "seated" ? { status: "seated", calledAt: null } : "state";
    case "gone":
      return there ? { status: "gone", calledAt: null } : "state";
    case "back":
      return one.status === "called" || one.status === "gone" || one.status === "seated" ? { status: "waiting", calledAt: null } : "state";
    default:
      return "state";
  }
}

/** The phones told of a number are kept with an order's (push_subs), under a name no order's code can be. */
export const lineRef = (code: string): string => `q:${code}`;

// ---------- 示例店 ----------

/** Who stands in an example shop's line, for the kind whose tables are always taken there (booking.ts sampleBookings): made up, never kept. Nobody while it's shut. */
const SAMPLES = [
  { name: "周老师", people: 3, minutes: 26 },
  { name: "Lucy", people: 2, minutes: 11 },
];
/** The last number they hold: a visitor's own comes after it. */
export const SAMPLE_NO = 12;
export function sampleLine(plan: BookingPlan, shopId: string, now: number): Waiter[] {
  const kind = fullKind(plan);
  if (!kind || lineOpen(plan, now) !== "open") return [];
  return SAMPLES.map(({ name, people, minutes }, at) => {
    const createdAt = now - minutes * MINUTE;
    return { code: `N${at + 1}`, shopId, day: lineDay(plan, now), no: SAMPLE_NO + 1 - SAMPLES.length + at, kind: kind.id, what: kind.name, people: Math.min(kind.seats || people, people), name, phone: `604555022${at}`, status: "waiting", calledAt: null, rev: 0, createdAt, updatedAt: createdAt };
  });
}

/** An example shop calls a visitor by itself: the two before them go in, then it's their turn, a few seconds each. */
const TURN = 7_000;
export const exampleAhead = (one: Pick<Waiter, "createdAt">, now: number): number => Math.max(0, SAMPLES.length - Math.floor((now - one.createdAt) / TURN));
export const exampleCalls = (one: Pick<Waiter, "status" | "createdAt">, now: number): boolean => one.status === "waiting" && now - one.createdAt >= SAMPLES.length * TURN + 3_000;
/** …and says it's about so long. */
export const exampleWait = (ahead: number): number => ahead * 10 + 5;
