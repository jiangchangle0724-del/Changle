/**
 * What friends pay back (ACC-10): somebody pays for the whole table, and the others send their part. What they send is no
 * income: it comes off what was paid, in the month it comes. A line that came in says which line it pays back (`back`),
 * and is filed where that one is, whatever that is or becomes (classify.ts); from there every sum follows, as it does
 * for a shop's refund (analytics.ts).
 *
 * Which line that is, only the person knows. The likeliest are offered: one that the money is an even part of ("$200.00
 * by four") before one that is merely near in time. Nothing is taken for paid back by itself.
 */
import { haystack } from "../core/classify";
import { daysBetween } from "../core/dates";
import { isETransfer } from "../core/how";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { bookOf } from "./ledger";
import { onceFor } from "./once";
import { queryIndex } from "./query";
import { counted, type Changed, type Shown } from "./transactions";

const rowsById = (store: Store): ReadonlyMap<string, Shown> => onceFor(store, "rows by id", () => new Map(queryIndex(store).rows.map((row) => [row.txn.id, row])));
const amountOf = (row: Shown): number => counted(row).amount;

/** The line this one pays back; nothing where it says none, or one that is no longer there or no longer paid for anybody. */
export const paidFor = (store: Store, row: Shown): Shown | undefined => row.classified.source === "back" ? rowsById(store).get(row.txn.back!) : undefined;
/** What came back for each line that was paid for others too, by its id, the first to come first. */
export const paidBack = (store: Store): ReadonlyMap<string, readonly Shown[]> => onceFor(store, "paid back", () => {
  const out = new Map<string, Shown[]>();
  for (const row of queryIndex(store).rows) if (row.classified.source === "back") out.set(row.txn.back!, [row, ...(out.get(row.txn.back!) ?? [])]);
  return out;
});
/** What came back for a line in all, and what of it was the person's own; in the currency the sums are told in. */
export function shareOf(store: Store, row: Shown): { back: number; own: number; lines: readonly Shown[] } | null {
  const lines = paidBack(store).get(row.txn.id);
  if (!lines) return null;
  const back = lines.reduce((sum, line) => sum + amountOf(line), 0);
  return { back, own: -amountOf(row) - back, lines };
}

/** So long after a payment somebody still sends their part; and so long before it, for what is ordered or booked together. */
const AFTER = 60, BEFORE = 7;
/** More than this many people is not guessed at. */
const MOST = 8;
/** What is most often paid for others: a table first, then a shop, a ride, a ticket, a trip, and what a home costs. */
const SHARED: Readonly<Record<string, number>> = { dining: 15, groceries: 10, entertainment: 9, travel: 9, gifts: 8, transport: 7, housing: 7, utilities: 7, shopping: 5 };

/** A line that can be paid back, and by how many it was shared, where the money is one even part of it (`ways`: 2 is half each). */
export type Owed = { row: Shown; left: number; ways?: number; score: number };
/** Is this money an even part of that much? To the cent, or to the dollar as people round it; by how many, and how sure that is (all of it is somebody's less often than a part is). */
function evenly(cost: number, money: number): { ways: number; sure: number } | null {
  for (let ways = 1; ways <= MOST; ways++) if (Math.abs(cost / ways - money) <= 1) return { ways, sure: ways === 1 ? 90 : 100 - 3 * ways };
  for (let ways = 2; ways <= 6 && money % 100 === 0; ways++) if (Math.abs(cost / ways - money) < 100) return { ways, sure: 74 - 4 * ways };
  return null;
}
function score(owed: Shown, came: Shown, others: readonly Shown[]): Omit<Owed, "row"> | null {
  const paid = counted(owed), money = counted(came), days = daysBetween(owed.txn.posted, came.txn.posted), cost = -paid.amount;
  if (paid.currency !== money.currency || days < -BEFORE || days > AFTER) return null;
  const left = cost - others.reduce((sum, line) => sum + amountOf(line), 0);
  // (a little over is a tip, or a round sum)
  if (money.amount > left + Math.max(100, left * 0.02)) return null;
  const even = evenly(cost, money.amount), like = others.some((line) => Math.abs(amountOf(line) - money.amount) <= 1);
  return { left, ...(even ? { ways: even.ways } : {}), score: Math.max(even?.sure ?? 0, like ? 92 : 0) + (SHARED[owed.classified.category ?? ""] ?? 0) - (days < 0 ? 8 : days) * 1.5 };
}

const plain = (row: Shown): boolean => row.txn.pair === undefined && !row.account.closed;
/** What was paid and can be what this money is for, the likeliest first. */
export function owedFor(store: Store, came: Shown): Owed[] {
  if (came.txn.amount <= 0) return [];
  const kinds = new Map(bookOf(store).categories.map((c) => [c.id, c.kind])), back = paidBack(store);
  return queryIndex(store).rows.flatMap((row): Owed[] => {
    if (row.txn.amount >= 0 || !plain(row) || (row.classified.category !== null && kinds.get(row.classified.category) !== "expense")) return [];
    const found = score(row, came, (back.get(row.txn.id) ?? []).filter((line) => line.txn.id !== came.txn.id));
    return found ? [{ row, ...found }] : [];
  }).sort((a, b) => b.score - a.score || (a.row.txn.posted < b.row.txn.posted ? 1 : -1));
}
/** Money that came and can be for this line, the likeliest first; what is for another line already is not among it. */
export function cameFor(store: Store, owed: Shown): Shown[] {
  if (owed.txn.amount >= 0) return [];
  const own = paidBack(store).get(owed.txn.id) ?? [], kinds = new Map(bookOf(store).categories.map((c) => [c.id, c.kind]));
  return queryIndex(store).rows.flatMap((row) => {
    if (row.txn.amount <= 0 || !plain(row) || row.txn.splits?.length || row.classified.source === "back" || !fromSomebody(row, kinds)) return [];
    const found = score(owed, row, own);
    return found ? [{ row, at: found.score }] : [];
  }).sort((a, b) => b.at - a.at).map(({ row }) => row);
}
/** Money that can be from a friend: no pay, no benefit, no interest, no move; an e-transfer, or something nothing files. */
function fromSomebody(row: Shown, kinds: ReadonlyMap<string, string>): boolean {
  const { category } = row.classified;
  return category === null || category === "other-income" || (isETransfer(haystack(row.txn)) && kinds.get(category) !== "transfer");
}

/** So likely that it is offered without being asked for: an even part of something not long ago, and sent by somebody. */
const LIKELY = 62;
export function offered(store: Store, came: Shown): Owed[] {
  return isETransfer(haystack(came.txn)) || /转账|轉賬|收款|红包|AA/.test(`${came.txn.description} ${came.txn.memo ?? ""}`) ? owedFor(store, came).filter((owed) => owed.score >= LIKELY).slice(0, 3) : [];
}

/** The person's word on what money that came was for; null: for none of it. What it was filed under by hand before gives way (`was` puts it back). */
export function payBack(store: Store, id: string, owed: string | null, was?: string): Changed {
  const came = rowsById(store).get(id), paid = owed === null ? undefined : rowsById(store).get(owed);
  if (!came || (owed !== null && !paid)) return { ok: false, why: "unknown" };
  if (came.txn.amount <= 0 || came.txn.pair !== undefined || came.txn.splits?.length || (paid && (paid.txn.amount >= 0 || paid.txn.pair !== undefined))) return { ok: false, why: "invalid" };
  const done = store.change(id, { back: owed ?? undefined, category: owed === null ? was : undefined });
  return done.ok ? { ok: true } : { ok: false, why: done.why === "full" ? "full" : "invalid" };
}
