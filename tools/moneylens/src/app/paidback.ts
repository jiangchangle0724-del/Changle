/**
 * What friends pay back (ACC-10): somebody pays for the whole table, and the others send their part. What they send is no
 * income: it comes off what was paid, in the month it comes. A line that came in says which line it pays back (`back`),
 * and is filed where that one is, whatever that is or becomes (classify.ts); from there every sum follows, as it does
 * for a shop's refund (analytics.ts).
 *
 * Which line that is, only the person knows. The likeliest are offered: one that the money is an even part of ("$200.00
 * by four") before one that is merely near in time. Nothing is taken for paid back by itself.
 *
 * And what is still to come back (ACC-11): of a payment the person says how much that is (`owed`: what the others owe, a
 * return, what work pays for). What comes takes itself off it, and the line says what is left until it is all there.
 */
import { haystack } from "../core/classify";
import { fold } from "../core/text";
import { daysBetween } from "../core/dates";
import { isETransfer } from "../core/how";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { bookOf } from "./ledger";
import { onceFor } from "./once";
import { tellingOf } from "./onemoney";
import { lineMerchant } from "./overview";
import { queryIndex } from "./query";
import { counted, type Changed, type Shown } from "./transactions";

/** (what is told in one currency goes by its rates as well as by the book: onemoney.ts) */
const kept = <T>(store: Store, what: string, make: () => T): T => onceFor(store, `${what} ${tellingOf(store)}`, make);
const rowsById = (store: Store): ReadonlyMap<string, Shown> => kept(store, "rows by id", () => new Map(queryIndex(store).rows.map((row) => [row.txn.id, row])));
const amountOf = (row: Shown): number => counted(row).amount;

/** The line this one pays back; nothing where it says none, or one that is no longer there or no longer paid for anybody. */
export const paidFor = (store: Store, row: Shown): Shown | undefined => row.classified.source === "back" ? rowsById(store).get(row.txn.back!) : undefined;
/** What came back for each line that was paid for others too, by its id, the first to come first. */
export const paidBack = (store: Store): ReadonlyMap<string, readonly Shown[]> => kept(store, "paid back", () => {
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

/** Shared by so many, the person among them, the same each to the cent: what the others owe of it. */
export const othersOwe = (cost: number, people: number): number => Math.round(cost / people) * (people - 1);
/** More than this many at one table is not counted out; a sum can be written down. */
export const PEOPLE = 12;
/** By how many a payment was shared, as far as what is owed of it tells; 0 where that is no even share of it. */
export function sharedBy({ txn }: Pick<Shown, "txn">): number {
  for (let people = 2; people <= PEOPLE; people++) if (txn.owed === othersOwe(-txn.amount, people)) return people;
  return 0;
}

/** What is to come back of a payment, in the currency the sums are told in: in all, what has come, and what has not. `shop`: what its own shop gave back, to the cent, found without being asked about. */
export type Waiting = { row: Shown; owed: number; came: number; left: number; shop?: Shown };
/** Every payment of which something was to come back, by its id, the oldest first; `left` is 0 once it has. */
export const waiting = (store: Store): ReadonlyMap<string, Waiting> => kept(store, "waiting", () => {
  const out = new Map<string, Waiting>(), back = paidBack(store), taken = new Set<string>(), rows = [...queryIndex(store).rows].reverse();
  for (const row of rows) {
    const { owed: said, amount } = row.txn;
    if (!Number.isSafeInteger(said) || said! <= 0 || amount >= 0 || !plain(row)) continue;
    const cost = -amountOf(row), owed = Math.min(cost, Math.round(said! * (cost / -amount))), came = (back.get(row.txn.id) ?? []).reduce((sum, line) => sum + amountOf(line), 0);
    const { currency } = counted(row), name = fold(lineMerchant(row.txn, row.classified));
    // (the shop's own money back is filed by itself, and nobody would think of saying what it was for: the same shop, the same sum)
    const shop = came < owed ? rows.find((r) => r.txn.amount > 0 && r.txn.posted >= row.txn.posted && plain(r) && r.classified.source !== "back" && !taken.has(r.txn.id)
      && counted(r).currency === currency && Math.abs(amountOf(r) - (owed - came)) <= 1 && fold(lineMerchant(r.txn, r.classified)) === name) : undefined;
    if (shop) taken.add(shop.txn.id);
    const all = came + (shop ? amountOf(shop) : 0), left = owed - all;
    // (a few cents short, or a dollar that somebody rounded off, is all of it)
    out.set(row.txn.id, { row, owed, came: all, left: left <= Math.min(owed / 10, Math.max(100, owed / 50)) ? 0 : left, ...(shop ? { shop } : {}) });
  }
  return out;
});
/** What has not come yet, the longest waited for first. */
export const stillOut = (store: Store): readonly Waiting[] => [...waiting(store).values()].filter((w) => w.left > 0);

/** How much of a payment is to come back, as the person says; null: none of it, or nobody waits for it any more. */
export function waitFor(store: Store, id: string, owed: number | null): Changed {
  const row = rowsById(store).get(id);
  if (!row) return { ok: false, why: "unknown" };
  if (row.txn.amount >= 0 || row.txn.pair !== undefined || (owed !== null && !(Number.isSafeInteger(owed) && owed > 0 && owed <= -row.txn.amount))) return { ok: false, why: "invalid" };
  const done = store.change(id, { owed: owed ?? undefined });
  return done.ok ? { ok: true } : { ok: false, why: done.why === "full" ? "full" : "invalid" };
}

/** So long after a payment somebody still sends their part, and what is waited for; and so long before it, for what is ordered or booked together. */
const AFTER = 60, WAITED = 400, BEFORE = 7;
/** More than this many people is not guessed at. */
const MOST = 8;
/** What is most often paid for others: a table first, then a shop, a ride, a ticket, a trip, and what a home costs. */
const SHARED: Readonly<Record<string, number>> = { dining: 15, groceries: 10, entertainment: 9, travel: 9, gifts: 8, transport: 7, housing: 7, utilities: 7, shopping: 5 };

/** A line that can be paid back, and by how many it was shared, where the money is one even part of it (`ways`: 2 is half each). `waited`: it is what the person waits for, and so much of it is still to come. */
export type Owed = { row: Shown; left: number; ways?: number; waited?: number; score: number };
/** Is this money an even part of that much? To the cent, or to the dollar as people round it; by how many, and how sure that is (all of it is somebody's less often than a part is). */
function evenly(cost: number, money: number): { ways: number; sure: number } | null {
  for (let ways = 1; ways <= MOST; ways++) if (Math.abs(cost / ways - money) <= 1) return { ways, sure: ways === 1 ? 90 : 100 - 3 * ways };
  for (let ways = 2; ways <= 6 && money % 100 === 0; ways++) if (Math.abs(cost / ways - money) < 100) return { ways, sure: 74 - 4 * ways };
  return null;
}
function score(owed: Shown, came: Shown, others: readonly Shown[], wait: Waiting | undefined): Omit<Owed, "row"> | null {
  const paid = counted(owed), money = counted(came), days = daysBetween(owed.txn.posted, came.txn.posted), cost = -paid.amount;
  if (paid.currency !== money.currency || days < -BEFORE || days > (wait?.left ? WAITED : AFTER)) return null;
  const left = cost - others.reduce((sum, line) => sum + amountOf(line), 0);
  // (a little over is a tip, or a round sum)
  if (money.amount > left + Math.max(100, left * 0.02)) return null;
  const even = evenly(cost, money.amount), like = others.some((line) => Math.abs(amountOf(line) - money.amount) <= 1);
  // (one of the parts that are waited for, or all that is left of them, or near it: that is what it is for, however long it took)
  const people = wait?.left ? sharedBy(owed) : 0, off = Math.min(...(wait?.left ? [wait.left, ...(people ? [cost / people] : [])] : []).map((due) => Math.abs(due - money.amount) / due));
  const waited = wait && off <= 0.1 ? wait.left : 0;
  return { left, ...(even ? { ways: even.ways } : {}), ...(waited ? { waited } : {}),
    score: (waited ? 150 - 300 * off : Math.max(even?.sure ?? 0, like ? 92 : 0)) + (wait?.left ? 20 : 0) + (SHARED[owed.classified.category ?? ""] ?? 0) - (days < 0 ? 8 : Math.min(days, wait?.left ? 30 : days)) * 1.5 };
}

const plain = (row: Shown): boolean => row.txn.pair === undefined && !row.account.closed;
/** What was paid and can be what this money is for, the likeliest first. */
export function owedFor(store: Store, came: Shown): Owed[] {
  if (came.txn.amount <= 0) return [];
  const kinds = new Map(bookOf(store).categories.map((c) => [c.id, c.kind])), back = paidBack(store), out = waiting(store);
  return queryIndex(store).rows.flatMap((row): Owed[] => {
    if (row.txn.amount >= 0 || !plain(row) || (row.classified.category !== null && kinds.get(row.classified.category) !== "expense")) return [];
    const found = score(row, came, (back.get(row.txn.id) ?? []).filter((line) => line.txn.id !== came.txn.id), out.get(row.txn.id));
    return found ? [{ row, ...found }] : [];
  }).sort((a, b) => b.score - a.score || (a.row.txn.posted < b.row.txn.posted ? 1 : -1));
}
/** Money that came and can be for this line, the likeliest first; what is for another line already is not among it. */
export function cameFor(store: Store, owed: Shown): Shown[] {
  if (owed.txn.amount >= 0) return [];
  const own = paidBack(store).get(owed.txn.id) ?? [], kinds = new Map(bookOf(store).categories.map((c) => [c.id, c.kind])), wait = waiting(store).get(owed.txn.id);
  return queryIndex(store).rows.flatMap((row) => {
    if (row.txn.amount <= 0 || !plain(row) || row.txn.splits?.length || row.classified.source === "back" || row === wait?.shop) return [];
    const found = score(owed, row, own, wait);
    // (from an employer, or a shop, only what is waited for)
    return found && (found.waited || fromSomebody(row, kinds)) ? [{ row, at: found.score }] : [];
  }).sort((a, b) => b.at - a.at).map(({ row }) => row);
}
/** Money that can be from a friend: no pay, no benefit, no interest, no move; an e-transfer, or something nothing files. */
function fromSomebody(row: Shown, kinds: ReadonlyMap<string, string>): boolean {
  const { category } = row.classified;
  return category === null || category === "other-income" || (isETransfer(haystack(row.txn)) && kinds.get(category) !== "transfer");
}

/** So likely that it is offered without being asked for: what is waited for; or an even part of something not long ago, and sent by somebody. */
const LIKELY = 62;
export function offered(store: Store, came: Shown): Owed[] {
  const sent = isETransfer(haystack(came.txn)) || /转账|轉賬|收款|红包|AA/.test(`${came.txn.description} ${came.txn.memo ?? ""}`);
  if (!sent && !stillOut(store).length) return [];
  const all = owedFor(store, came), waited = all.filter((owed) => owed.waited);
  return (waited.length || !sent ? waited : all.filter((owed) => owed.score >= LIKELY)).slice(0, 3);
}

/** The person's word on what money that came was for; null: for none of it. What it was filed under by hand before gives way (`was` puts it back). */
export function payBack(store: Store, id: string, owed: string | null, was?: string): Changed {
  const came = rowsById(store).get(id), paid = owed === null ? undefined : rowsById(store).get(owed);
  if (!came || (owed !== null && !paid)) return { ok: false, why: "unknown" };
  if (came.txn.amount <= 0 || came.txn.pair !== undefined || came.txn.splits?.length || (paid && (paid.txn.amount >= 0 || paid.txn.pair !== undefined))) return { ok: false, why: "invalid" };
  const done = store.change(id, { back: owed ?? undefined, category: owed === null ? was : undefined });
  return done.ok ? { ok: true } : { ok: false, why: done.why === "full" ? "full" : "invalid" };
}
