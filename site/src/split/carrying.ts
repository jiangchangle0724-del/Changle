/**
 * Carrying what is still to be paid from one ledger to another (carry.ts), in both of them on this phone: whoever comes along
 * and the entry in the new one first, then its ticks in the old one; one of its transfers paid by itself; and undoing it,
 * both again. Each goes to the server as anything else recorded here does, by itself: with no signal between the two they
 * catch up later.
 */
import { carryChanges, hubAfter, movesOf, movesThere, paidThere, partPaid, ticksOf, type Carry, type MoveNow } from "./carry";
import { heldOf, everyHeld, look, meOf } from "./store";
import { shown } from "./sync";
import { expensesOf, type Expense, type Ledger, type Transfer } from "./core";
import { paidId } from "./ops";
import { record } from "./syncing";

/** The phone's other ledgers, each with who its owner is in it. */
export const otherLedgers = (id: string): { ledger: Ledger; me?: string }[] =>
  everyHeld()
    .filter((h) => h.made && h.server.id !== id)
    .map((h) => ({ ledger: look(h), me: meOf(h.server.id) }));

/** What was carried over: its entry's id in the new ledger, and who everyone pays there from now on, as they did in the old one (carry.ts, hubAfter; null: as it was). */
export type Brought = { entry: string; hub: string | null };

/** Carry it over; null when the new ledger doesn't take it (then nothing is ticked in the old one either). */
export function carryOver(c: Carry, into: Ledger, note: string, across?: (n: number) => number): Brought | null {
  const made = carryChanges(c, into, { at: Date.now(), note, across });
  if (!made) return null;
  const hub = hubAfter(c, into, across);
  for (const member of made.members) if (!record(into.id, member)) return null;
  if (!record(into.id, made.expense)) return null;
  for (const tick of made.ticks) record(c.from.id, tick);
  return { entry: made.expense.expense.id, hub: hub !== null && record(into.id, { do: "hub", member: hub }) ? hub : null };
}

/** An entry from before it kept the transfers it stands for, with them, where this phone has the ledger they came from (carry.ts, movesThere); any other, as it is. */
export function withMoves(e: Expense, here: Ledger): Expense {
  const held = e.carried && !e.carried.moves ? heldOf(e.carried.from) : undefined;
  const old = held && shown(held);
  const moves = old && movesThere(old, here, e, mesOf({ old, into: here }));
  return moves ? { ...e, carried: { ...e.carried!, moves } } : e;
}

/** The entries told what they stand for on this visit: each once, whatever became of it. */
const told = new Set<string>();

/** Every such entry of a ledger's is told them, for good: it then says the same on the phones that have only this ledger. */
export function tellMoves(here: Ledger) {
  for (const e of expensesOf(here)) {
    const { carried } = withMoves(e, here);
    if (!carried?.moves || e.carried?.moves || told.has(`${here.id} ${e.id}`)) continue;
    told.add(`${here.id} ${e.id}`);
    record(here.id, { do: "moves", entry: e.id, moves: carried.moves });
  }
}

/** One of the transfers it stands for, paid by itself: the payment's id, or null when the ledger doesn't take it. */
export function payPart(l: Ledger, e: Expense, m: MoveNow, late: number): string | null {
  const change = partPaid(l, e, m, Date.now(), late);
  return record(l.id, change) ? change.transfer.id : null;
}

export type Ends = { old: Ledger; into: Ledger; entry: string };

/** The two ledgers an entry carried over stands in; or why this phone can't change both: the other one isn't on it ("away"), one is locked, or something was paid of it here that can't be told there ("paid"). */
export function endsOf(e: Expense | Transfer, here: Ledger): Ends | "away" | "locked" | "paid" {
  const other = heldOf(e.kind === "expense" ? (e.carried?.from ?? "") : (e.moved?.to ?? ""));
  if (!other) return "away";
  const there = shown(other);
  if (there.locked !== undefined || here.locked !== undefined) return "locked";
  const ends = e.kind === "expense" ? { old: there, into: here, entry: e.id } : { old: here, into: there, entry: e.moved!.as };
  return paidThere(ends.old, ends.into, ends.entry, mesOf(ends)) ? ends : "paid";
}

const mesOf = ({ old, into }: Pick<Ends, "old" | "into">) => ({ old: meOf(old.id), into: meOf(into.id) });

/**
 * Its ticks out of the old ledger: unpaid there again. What was paid by itself in the new one is paid there instead, on the
 * day it was. `settled`: the ones whose payer has squared up in the new ledger since stay as they are, settled there.
 */
function untick(ends: Ends, at: number, settled = false) {
  const { old, into, entry } = ends;
  const paid = paidThere(old, into, entry, mesOf(ends)) ?? [];
  const e = into.entries.find((x): x is Expense => x.id === entry && x.kind === "expense");
  const behind = new Set(settled && e ? movesOf(into, e).flatMap((m) => (m.squared && m.tick ? [m.tick] : [])) : []);
  for (const t of ticksOf(old, entry)) if (!behind.has(t.id)) record(old.id, { do: "out", entry: t.id, at });
  for (const { tick, by } of paid) {
    const now = heldOf(old.id);
    if (now) record(old.id, { do: "transfer", transfer: { id: paidId(shown(now), tick), at: by.at, from: tick.from, to: tick.to, amount: tick.amount, ...(tick.late ? { late: tick.late } : {}) } });
  }
}

/** Undo it: the entry out of the new ledger, and its ticks out of the old. False when this phone can't change both. */
export function sendBack(e: Expense | Transfer, here: Ledger): boolean {
  const ends = endsOf(e, here);
  if (typeof ends === "string") return false;
  const at = Date.now();
  if (!record(ends.into.id, { do: "out", entry: ends.entry, at })) return false;
  // (what was paid of it by itself is read off the two as they were just before)
  untick(ends, at);
  return true;
}

/** What a ledger holds of others' that this phone can send back there, by where it came from. */
export const canGoBack = (here: Ledger): { name: string; ends: Ends }[] =>
  here.entries.flatMap((e) => {
    if (e.kind !== "expense" || !e.carried || e.gone !== undefined) return [];
    const ends = endsOf(e, here);
    return typeof ends === "string" ? [] : [{ name: e.carried.name, ends }];
  });

/** A ledger deleted for everyone: what had been carried into it is unpaid again where it came from, but for what has been settled in it. */
export function sendAllBack(gone: Ledger) {
  const at = Date.now();
  for (const { ends } of canGoBack(gone)) untick(ends, at, true);
}
