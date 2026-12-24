/**
 * Carrying what is still to be paid from one ledger to another (carry.ts), in both of them on this phone: the entry in the
 * new one first, then its ticks in the old one; and taking it back, both again. Each goes to the server as anything else
 * recorded here does, by itself: with no signal between the two they catch up later.
 */
import { carryChanges, ticksOf, type Carry } from "./carry";
import { heldOf, everyHeld, meOf } from "./store";
import { shown } from "./sync";
import type { Expense, Ledger, Transfer } from "./core";
import { record } from "./syncing";

/** The phone's other ledgers, each with who its owner is in it. */
export const otherLedgers = (id: string): { ledger: Ledger; me?: string }[] =>
  everyHeld()
    .filter((h) => h.made && h.server.id !== id)
    .map((h) => ({ ledger: shown(h), me: meOf(h.server.id) }));

/** Carry it over. The entry's id in the new ledger; null when that one doesn't take it (then nothing is ticked in the old one either). */
export function carryOver(c: Carry, into: Ledger, note: string, across?: (n: number) => number): string | null {
  const made = carryChanges(c, into, { at: Date.now(), note, across });
  if (!made || !record(into.id, made.expense)) return null;
  for (const tick of made.ticks) record(c.from.id, tick);
  return made.expense.expense.id;
}

export type Ends = { old: Ledger; into: Ledger; entry: string };

/** The two ledgers an entry carried over stands in; or why this phone can't change both: the other one isn't on it ("away"), or one is locked. */
export function endsOf(e: Expense | Transfer, here: Ledger): Ends | "away" | "locked" {
  const other = heldOf(e.kind === "expense" ? (e.carried?.from ?? "") : (e.moved?.to ?? ""));
  if (!other) return "away";
  const there = shown(other);
  if (there.locked !== undefined || here.locked !== undefined) return "locked";
  return e.kind === "expense" ? { old: there, into: here, entry: e.id } : { old: here, into: there, entry: e.moved!.as };
}

/** Its ticks out of the old ledger: unpaid there again. */
const untick = ({ old, entry }: Ends, at: number) => {
  for (const t of ticksOf(old, entry)) record(old.id, { do: "out", entry: t.id, at });
};

/** Send it back: the entry out of the new ledger, and its ticks out of the old. False when this phone can't change both. */
export function sendBack(e: Expense | Transfer, here: Ledger): boolean {
  const ends = endsOf(e, here);
  if (typeof ends === "string") return false;
  const at = Date.now();
  if (!record(ends.into.id, { do: "out", entry: ends.entry, at })) return false;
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

/** A ledger deleted for everyone: what had been carried into it is unpaid again where it came from. */
export function sendAllBack(gone: Ledger) {
  const at = Date.now();
  for (const { ends } of canGoBack(gone)) untick(ends, at);
}
