/**
 * What the import screen says once a statement is saved into the vault and sent (web/app/ui/Import.tsx, `keep`), from
 * what became of it: whether this device's copy took it, what the sync answered (null: it threw), how much is still to
 * send, whether the server said the vault is no longer open, and whether this device keeps anything at all (a window
 * that keeps nothing, such as a private one, holds the copy in the page's memory only: room.ts, `cache: "none"`).
 * One function, so that what the screen says is what is tested (tests/saving.test.ts; the reviews of the import page).
 */
import { classify } from "../core/classify";
import type { Store, Synced } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";

export type Sent = "savedSent" | "savedGone" | "savedLocked" | "savedQuota" | "savedFull" | "savedPending" | "savedUnsure" | "savedNowhere";

export function afterSaving(o: { kept: boolean; synced: Synced | null; pending: number; locked: boolean; keeps: boolean }): { sent: Sent; why?: string } {
  const { kept, synced, pending, locked, keeps } = o;
  if (synced !== null && !synced.ok && synced.why === "wrong-vault") return { sent: "savedGone" };
  // Everything is on the server: nothing is left to send, whatever the sync answered. It said so; or it threw only
  // after the server had taken it all (a copy that wrote before the push and refused after it: the review of the
  // fixes, finding 3); or the server was out of reach for a statement whose lines the vault held already, so that
  // nothing new was written (the review of the readers' worker, finding 2).
  if (pending === 0) return { sent: "savedSent" };
  // Not all of it on the server, and this device keeps nothing: it goes with the screen (finding 4).
  if (!keeps) return { sent: "savedNowhere" };
  // This device's copy refused it, or the sync threw before the server took it all: it may not be saved anywhere.
  if (synced === null || !kept) return { sent: "savedUnsure" };
  if (locked) return { sent: "savedLocked" };
  if (!synced.ok && synced.why === "quota-writes") return { sent: "savedQuota" };
  if (!synced.ok && synced.why === "quota-bytes") return { sent: "savedFull" };
  return { sent: "savedPending", why: synced.ok ? "pending" : synced.why };
}

/** What came in, by category, the largest first (signed: money out below zero). */
export type Came = { currency: string; category: string | null; amount: number; lines: number }[];

/**
 * What these imports brought in, as the vault has it with all of them in it. A card's payment stands on two statements,
 * and only the two together say that it is one move and nothing spent: by itself, the chequing account's line can be one
 * that nobody knows. (A move whose two sides are both in comes to nothing, and is no news.)
 */
export function cameIn(store: Store, imports: ReadonlySet<string>): Came {
  const book = bookOf(store), currencies = new Map(accounts(store).map((a) => [a.id, a.currency])), by = new Map<string, Came[number]>();
  for (const txn of txns(store)) {
    if (txn.importId === undefined || !imports.has(txn.importId)) continue;
    const { category } = classify(txn, book), currency = currencies.get(txn.account)!, key = `${currency} ${category ?? ""}`, was = by.get(key);
    by.set(key, { currency, category, amount: (was?.amount ?? 0) + txn.amount, lines: (was?.lines ?? 0) + 1 });
  }
  const move = (id: string | null) => id !== null && book.categories.find((c) => c.id === id)?.kind === "transfer";
  return [...by.values()].filter((p) => p.amount !== 0 || !move(p.category)).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount) || b.lines - a.lines);
}
