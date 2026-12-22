// 桌码 (T91; from Steve's friend's billiards hall, 2026-12-21): a code on every table. Whoever plays there scans it
// and sees how long they've had it and what that comes to so far, asks for something to drink, for someone to come,
// for more time or for the bill, and goes on playing. The desk sees which table wants what, and what it brings goes
// on that table's bill. Nobody signs in for it, and nobody's name is in it.
//
// A table's address has a few characters in it that only its code says (`mark`), so nobody orders to a table from
// home by counting them. Pure rules: the server keeps what may be asked for with its shop, and what was asked in a
// table of its own (migrations/0075_tables.sql, src/server/table.ts).
import { BOOKING_PRICE_MAX, EXTRA_MAX, MENU_NAME_MAX, readExtras, type Booking, type BookingKind, type BookingPlan, type Extra } from "./booking";
import type { FloorExtras } from "./floor";
import { SPOT_RE } from "./ids";
import { cleanLine } from "./text";

const MINUTE = 60_000;

/** Something a table may ask for, as the shop lists it. */
export interface MenuItem {
  id: string;
  name: string;
  /** cents */
  price: number;
  /** 没货了 */
  out?: true;
}
export interface TableCodes {
  /** its codes are read: a table's page opens */
  on: boolean;
  mark: string;
  menu: MenuItem[];
}

export const MENU_MAX = 60;
/** The mark is made the first time a shop says what may be asked for (src/engine/ids.ts makeCode), and stays until it asks for a new one. */
export const MARK_LENGTH = 4;
const MARK_RE = /^[2-9a-hjkmnp-z]{4}$/;
const MENU_ID_RE = /^[a-z0-9]{4,12}$/;

/** What's wrong with a list as it was sent. */
export type CodesError = "bad" | "itemname" | "itemprice";
/** What a shop's codes do, as its page sends it; `mark`: the one its codes have (or a new one, which ends the old codes: 换一套码). */
export function readCodes(input: unknown, mark: string): TableCodes | CodesError {
  if (!input || typeof input !== "object") return "bad";
  const raw = input as Record<string, unknown>;
  if (typeof raw.on !== "boolean" || !Array.isArray(raw.menu) || raw.menu.length > MENU_MAX || !MARK_RE.test(mark)) return "bad";
  const menu: MenuItem[] = [];
  for (const one of raw.menu as unknown[]) {
    const { id, name, price, out } = (one ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !MENU_ID_RE.test(id) || menu.some((other) => other.id === id)) return "bad";
    const said = cleanLine(name, MENU_NAME_MAX);
    if (!said) return "itemname";
    if (typeof price !== "number" || !Number.isInteger(price) || price < 0 || price > BOOKING_PRICE_MAX) return "itemprice";
    menu.push({ id, name: said, price, ...(out === true ? { out } : {}) });
  }
  return { on: raw.on, mark, menu };
}
/** …as the database keeps it (JSON, "" for none). */
export function codesIn(kept: unknown): TableCodes | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const raw = JSON.parse(kept) as { mark?: unknown };
    const codes = readCodes(raw, String(raw.mark));
    return typeof codes === "string" ? null : codes;
  } catch {
    return null;
  }
}

// ---------- which table ----------

/** Where a table is: its kind (null: every kind is done at the same places), and which one, from 1. */
export interface At {
  kind: string | null;
  place: number;
}
const ALL = "all";
/** A table in its address, /tuan/s/<shop>/<this>: "x7k2-pool-3". (A kind's own id is never as short as "all".) */
export const spotRef = (mark: string, { kind, place }: At): string => `${mark}-${kind ?? ALL}-${place}`;
/** The table an address is for, or null: another shop's code, an old one, or a table that's gone. */
export function spotIn(ref: string, plan: Pick<BookingPlan, "kinds" | "shared">, mark: string): (At & { what: BookingKind | null }) | null {
  const [, theirs, kind, n] = SPOT_RE.exec(ref) ?? [];
  if (theirs !== mark) return null;
  const place = Number(n);
  if (plan.shared) return kind === ALL && place <= plan.shared ? { kind: null, place, what: null } : null;
  const what = plan.kinds.find((one) => one.id === kind);
  return what && place <= what.count ? { kind: what.id, place, what } : null;
}
/** Every table of a shop's, in the order its board has them. */
export const tablesOf = (plan: Pick<BookingPlan, "kinds" | "shared">): At[] =>
  (plan.shared ? [{ id: null, count: plan.shared }] : plan.kinds).flatMap(({ id, count }) => Array.from({ length: count }, (_, n) => ({ kind: id, place: n + 1 })));

const sameTable = (at: At, one: { kind: string | null; place: number }): boolean => one.place === at.place && (at.kind === null || one.kind === at.kind);
/** Whoever has a table now. */
export const stayAt = <T extends Pick<Booking, "kind" | "place" | "status">>(at: At, bookings: readonly T[]): T | null => bookings.find((one) => one.status === "here" && sameTable(at, one)) ?? null;

// ---------- what it asks for ----------

/** order: something off the list; help: someone to come; more: more time; bill: they'd like to pay. */
export const WANTS = ["order", "help", "more", "bill"] as const;
export type WantWhat = (typeof WANTS)[number];
/** new: the desk hasn't seen to it; done: brought, or seen to; no: there's none left, or it can't be. */
export type WantStatus = "new" | "done" | "no";
export interface TableWant extends At {
  id: string;
  shopId: string;
  what: WantWhat;
  /** what's ordered, its names and prices as they were */
  lines: Extra[];
  status: WantStatus;
  createdAt: number;
  updatedAt: number;
}

/** Orders a table may have that nobody has brought yet. */
export const OPEN_ORDERS = 5;
/** The most of one thing in one order. */
export const ORDER_EACH = 20;
/** What was asked and never seen to is off the board after this long. */
export const WANT_MS = 6 * 60 * MINUTE;

export type WantError =
  | "bad"
  | "out" // there's none left, or it isn't on the list any more
  | "many" // enough is on its way already
  | "already"; // that's been asked, and nobody has seen to it yet
/** What a table asks, against the list and what it has asked already (`open`: the ones nobody has seen to). */
export function readWant(input: unknown, codes: Pick<TableCodes, "menu">, open: readonly Pick<TableWant, "what">[]): Pick<TableWant, "what" | "lines"> | WantError {
  if (!input || typeof input !== "object") return "bad";
  const raw = input as Record<string, unknown>;
  if (!(WANTS as readonly unknown[]).includes(raw.what)) return "bad";
  const what = raw.what as WantWhat;
  if (what !== "order") return open.some((one) => one.what === what) ? "already" : { what, lines: [] };
  if (!Array.isArray(raw.lines) || !raw.lines.length || raw.lines.length > MENU_MAX) return "bad";
  const lines: Extra[] = [];
  const seen = new Set<string>();
  for (const one of raw.lines as unknown[]) {
    const { id, n } = (one ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || seen.has(id) || typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > ORDER_EACH) return "bad";
    seen.add(id);
    const item = codes.menu.find((each) => each.id === id);
    if (!item || item.out) return "out";
    lines.push({ name: item.name, price: item.price, n: Math.min(EXTRA_MAX, n) });
  }
  return open.filter((one) => one.what === "order").length >= OPEN_ORDERS ? "many" : { what, lines };
}
/** An order's lines as they're kept (JSON, "" for none). */
export function linesIn(kept: unknown): Extra[] {
  if (typeof kept !== "string" || !kept) return [];
  try {
    return readExtras(JSON.parse(kept)) ?? [];
  } catch {
    return [];
  }
}

/** done: 送到了, 去了; no: 没有了; back: the last of those, taken back. */
export const WANT_MOVES = ["done", "no", "back"] as const;
export type WantMove = (typeof WANT_MOVES)[number];
export const readWantMove = (input: unknown): WantMove | null => {
  const move = input && typeof input === "object" ? (input as { do?: unknown }).do : null;
  return (WANT_MOVES as readonly unknown[]).includes(move) ? (move as WantMove) : null;
};
/** As a list has them: each table's together, whichever table has waited longest first (`wants`: the oldest first). */
export function byTable<T extends At>(wants: readonly T[]): T[] {
  const tables = new Map<string, T[]>();
  for (const one of wants) {
    const key = `${one.kind}/${one.place}`;
    const had = tables.get(key);
    if (had) had.push(one);
    else tables.set(key, [one]);
  }
  return [...tables.values()].flat();
}
/** What a move makes of one, or "state" where it can't be. */
export const moveWant = (one: Pick<TableWant, "status">, move: WantMove): WantStatus | "state" => (move === "back" ? (one.status === "new" ? "state" : "new") : one.status === "new" ? move : "state");

// ---------- 示例店 ----------

/** What an example hall brought to its tables over so many times one was opened, made up from its list. */
export function sampleBrought(codes: TableCodes | null, n: number): FloorExtras {
  const things = codes?.on ? codes.menu.slice(0, 5).map(({ name, price }, at) => ({ name, n: Math.round(n * [0.62, 0.34, 0.27, 0.18, 0.09][at]), price })).filter((one) => one.n > 0).map(({ name, n: many, price }) => ({ name, n: many, amount: many * price })) : [];
  return { amount: things.reduce((sum, one) => sum + one.amount, 0), things: things.sort((a, b) => b.amount - a.amount) };
}

/** What two of an example hall's tables ask for, made up, never kept: whoever has been there longest wants something to drink, the next would like someone to come. */
export function sampleWants(codes: TableCodes | null, shopId: string, plan: Pick<BookingPlan, "shared">, bookings: readonly Booking[], now: number): TableWant[] {
  if (!codes?.on) return [];
  const [longest, next] = bookings.filter((one) => one.status === "here" && now - one.at > 10 * MINUTE).sort((a, b) => a.at - b.at || a.place - b.place);
  const [first, second] = codes.menu.filter((one) => !one.out);
  const want = (id: string, one: Booking, what: WantWhat, lines: Extra[], minutes: number): TableWant => ({ id, shopId, kind: plan.shared ? null : one.kind, place: one.place, what, lines, status: "new", createdAt: now - minutes * MINUTE, updatedAt: now - minutes * MINUTE });
  return [
    ...(longest && first ? [want("E1", longest, "order", [{ name: first.name, price: first.price, n: 2 }, ...(second ? [{ name: second.name, price: second.price, n: 1 }] : [])], 2)] : []),
    ...(next ? [want("E2", next, "help", [], 1)] : []),
  ];
}
