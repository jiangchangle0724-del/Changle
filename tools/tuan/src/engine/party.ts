// 一起点 (T169, 2026-12-25; Steve: 学习 uber): one order that several people fill. Whoever starts it sends a link, everybody
// picks their own on their own phone, and the one who started it checks out and pays the shop. What each of the others owes
// them is worked out from the order as it stands: their own goods, an even part of the delivery fee, and the rest by how much
// they had. Pure rules; src/server/parties.ts keeps them, ui/Party.tsx is the page.
import type { Applied } from "./deals";
import { ITEM_RE } from "./ids";
import { lineAmount, QTY_MAX } from "./money";
import { LINES_MAX } from "./order";
import { linked } from "./present";
import { dueOf } from "./summary";
import { cleanLine } from "./text";
import type { Order, OrderLine, Unit } from "./types";

/** What somebody in one is called, as they typed it. */
export const PARTY_NAME = 16;
/** The most people in one. */
export const PARTY_PEOPLE = 20;
/** One of a shop's own goods takes parts for so long; a group buy's, until it closes. */
export const PARTY_MS = 3 * 86_400_000;
/** One that never became an order is gone so long after it was started. */
export const PARTY_KEPT = 30 * 86_400_000;
/** An order says who had what for so long: by then it's been handed over and shared out. */
export const PARTY_NAMES = 60 * 86_400_000;

export interface PartLine {
  itemId: string;
  qty: number;
}
/** One person's part of it. */
export interface Had {
  /** which of them, for the pages (never their phone's key) */
  id: string;
  name: string;
  lines: PartLine[];
}
/** …while it's being filled. The first is whoever started it. */
export interface Part extends Had {
  /** the key their phone made for it: what shows a part is theirs */
  who: string;
  /** they've given their share to whoever paid, who says so */
  paid?: true;
}
/** Who had what, as the order keeps it: the first is its buyer. */
export interface PartyOf {
  token: string;
  parts: Had[];
}

export type PartRefusal = "bad" | "name" | "lines" | "qty";
/** One's name and what they'd like, as their phone sent them. (Whether it can be had is the server's to see, with everybody's.) */
export function readPart(input: unknown): { ok: true; name: string; lines: PartLine[] } | { ok: false; error: PartRefusal } {
  const raw = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : null;
  if (!raw || !Array.isArray(raw.lines)) return { ok: false, error: "bad" };
  const name = cleanLine(raw.name, PARTY_NAME);
  // (everybody in it reads the name: it's no place for a link)
  if (!name || linked(name)) return { ok: false, error: "name" };
  if (raw.lines.length > LINES_MAX) return { ok: false, error: "lines" };
  const wanted = new Map<string, number>();
  for (const line of raw.lines as unknown[]) {
    const { itemId, qty } = (line ?? {}) as Record<string, unknown>;
    if (typeof itemId !== "string" || !ITEM_RE.test(itemId)) return { ok: false, error: "bad" };
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty <= 0) return { ok: false, error: "qty" };
    const sum = (wanted.get(itemId) ?? 0) + qty;
    if (sum > QTY_MAX) return { ok: false, error: "qty" };
    wanted.set(itemId, sum);
  }
  return { ok: true, name, lines: linesIn(wanted) };
}
const linesIn = (wanted: ReadonlyMap<string, number>): PartLine[] => [...wanted].map(([itemId, qty]) => ({ itemId, qty }));

/** Everybody's goods together, as the order asks for them. */
export function wholeOf(parts: readonly Pick<Had, "lines">[]): PartLine[] {
  const wanted = new Map<string, number>();
  for (const { lines } of parts) for (const { itemId, qty } of lines) wanted.set(itemId, (wanted.get(itemId) ?? 0) + qty);
  return linesIn(wanted);
}

/** One's part put in, in place of what they had there; with nothing in it, they're out (whoever started it stays). */
export function withPart(parts: readonly Part[], one: Pick<Part, "id" | "who" | "name" | "lines">): Part[] {
  const at = parts.findIndex((part) => part.who === one.who);
  if (at < 0) return one.lines.length ? [...parts, one] : [...parts];
  if (!one.lines.length && at > 0) return parts.filter((_, n) => n !== at);
  return parts.map((part, n) => (n === at ? { ...part, name: one.name, lines: one.lines } : part));
}

/** Until when parts can be put in (`closesAt`: its group buy's, or none for a shop's own goods). */
export const partyUntil = (createdAt: number, closesAt: number | null): number => closesAt ?? createdAt + PARTY_MS;
/** Where one stands: still being filled, an order, or neither any more. */
export type PartyState = "open" | "ordered" | "over";
export function partyState({ orderCode, overAt }: { orderCode: string | null; overAt: number | null }, until: number, now: number): PartyState {
  return orderCode !== null ? "ordered" : overAt !== null || now >= until ? "over" : "open";
}

/** Who had what, as the database keeps it with its order (JSON, null for none). */
export function partyIn(kept: unknown): PartyOf | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const raw = JSON.parse(kept) as Partial<PartyOf>;
    return typeof raw.token === "string" && Array.isArray(raw.parts) && raw.parts.length ? { token: raw.token, parts: raw.parts } : null;
  } catch {
    return null;
  }
}

/** `total` cents shared out by `weights`, to the cent: the leftover ones go where the most was cut off, the earlier first. By nothing at all, all of it is the first's. */
export function spread(total: number, weights: readonly number[]): number[] {
  const all = weights.reduce((sum, one) => sum + one, 0);
  if (all <= 0) return weights.map((_, n) => (n ? 0 : total));
  const exact = weights.map((one) => (total * one) / all);
  const out = exact.map(Math.trunc);
  const left = total - out.reduce((sum, one) => sum + one, 0);
  const next = exact.map((one, n) => ({ n, cut: Math.abs(one - out[n]) })).filter(({ n }) => weights[n] > 0).sort((a, b) => b.cut - a.cut || a.n - b.n);
  for (let n = 0; n < Math.abs(left); n++) out[next[n % next.length].n] += Math.sign(left);
  return out;
}

/** What one of them has of an order's line. */
export interface HadLine {
  itemId: string;
  name: string;
  unit: Unit;
  qty: number;
  amount: number;
}
/**
 * An order's goods among those who asked for them. It may have been changed since: what's more than they asked for is its
 * buyer's, and where there's less, its buyer goes without first.
 */
export function hadOf(lines: readonly OrderLine[], parts: readonly Had[]): HadLine[][] {
  const out: HadLine[][] = parts.map(() => []);
  for (const line of lines) {
    let left = line.qty;
    const takes = parts.map((part, n) => {
      const take = n ? Math.min(left, part.lines.reduce((sum, one) => sum + (one.itemId === line.itemId ? one.qty : 0), 0)) : 0;
      left -= take;
      return take;
    });
    takes[0] = left;
    const amounts = spread(lineAmount(line.price, line.actual ?? line.qty), takes);
    takes.forEach((qty, n) => qty > 0 && out[n].push({ itemId: line.itemId, name: line.name, unit: line.unit, qty, amount: amounts[n] }));
  }
  return out;
}

/** What goes in each one's bag, for whoever packs an order several people filled; none for any other. (`name`: "" for whoever may not see it.) */
export function bagsOf({ lines, party }: Pick<Order, "lines" | "party">): { name: string; lines: HadLine[] }[] {
  if (!party) return [];
  return hadOf(lines, party.parts).flatMap((theirs, n) => (theirs.length ? [{ name: party.parts[n].name, lines: theirs }] : []));
}

/** What one's part of an order comes to, in cents: they add up to `total`. */
export interface Share {
  goods: number;
  /** what came off (as a positive number), and what the shop gave back since */
  off: number;
  back: number;
  /** delivery, taxes and tip */
  fee: number;
  tax: number;
  tip: number;
  total: number;
}
type Shared = Pick<Order, "lines" | "goods" | "fee" | "final" | "off" | "refunded" | "gst" | "pst" | "tip"> & { deals: readonly Pick<Applied, "kind" | "name" | "cents">[] };
/**
 * Everybody's share of an order as it stands now (weighed, changed, given back for): their own goods; what came off one good,
 * by who had it, and what came off all of them, by how much they had; an even part of the delivery fee; the taxes on what was
 * taxed; the tip and what was given back by how much they had. To the cent, they add up to what the order comes to.
 */
export function sharesOf(order: Shared, parts: readonly Had[]): Share[] {
  const had = hadOf(order.lines, parts);
  const goods = had.map((lines) => lines.reduce((sum, line) => sum + line.amount, 0));
  const some = goods.map((cents) => (cents > 0 ? 1 : 0));
  const off = parts.map(() => 0);
  const add = (to: number[], more: readonly number[]) => more.forEach((cents, n) => (to[n] += cents));
  let rest = order.off;
  for (const { kind, name, cents } of order.deals) {
    if (kind !== "multi") continue;
    add(off, spread(cents, had.map((lines) => lines.reduce((sum, line) => sum + (line.name === name ? line.amount : 0), 0))));
    rest -= cents;
  }
  add(off, spread(rest, goods.map((cents, n) => Math.max(0, cents - off[n]))));
  const taxed = new Map(order.lines.map((line) => [line.itemId, line.taxed ?? 0]));
  const on = (bit: number) => had.map((lines) => lines.reduce((sum, line) => sum + ((taxed.get(line.itemId) ?? 0) & bit ? line.amount : 0), 0));
  const tax = parts.map(() => 0);
  add(tax, spread(order.gst ?? 0, on(1)));
  add(tax, spread(order.pst ?? 0, on(2)));
  const fee = spread(order.fee, some);
  const tip = spread(order.tip ?? 0, goods);
  const back = spread(order.refunded, goods);
  const shares = parts.map((_, n) => ({ goods: goods[n], off: off[n], back: back[n], fee: fee[n], tax: tax[n], tip: tip[n], total: goods[n] - off[n] - back[n] + fee[n] + tax[n] + tip[n] }));
  // (whatever an order can be that this doesn't foresee, its buyer has the difference: what's said always adds up to what's paid)
  shares[0].total += dueOf(order) - shares.reduce((sum, one) => sum + one.total, 0);
  return shares;
}
