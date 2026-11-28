/**
 * What the import screen says once a statement is saved into the vault and sent (web/app/ui/Import.tsx, `keep`), from
 * what became of it: whether this device's copy took it, what the sync answered (null: it threw), how much is still to
 * send, whether the server said the vault is no longer open, and whether this device keeps anything at all (a window
 * that keeps nothing, such as a private one, holds the copy in the page's memory only: room.ts, `cache: "none"`).
 * One function, so that what the screen says is what is tested (tests/saving.test.ts; the reviews of the import page).
 */
import type { Synced } from "../vault/sync";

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
