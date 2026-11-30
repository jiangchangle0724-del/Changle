/**
 * 删号等 7 天 (MoneyLens's request 4, Steve 2026-11-28): an account that has used MoneyLens isn't
 * deleted at once. MoneyLens keeps a vault only its owner can open, and empties one only after
 * 7 days that every signed-in device can see and cancel (its VAULT-7); a deletion here would empty
 * it at once, on nothing more than a session someone might hold. So for such an account, deleting
 * waits 7 days:
 *
 * - every phone signed in to it sees when, on /me (they're told: event "me"), and can cancel it
 * - the account's address is mailed at once with a link that cancels it, no sign-in needed (the
 *   hub's `/delete/cancel`, open while paused or on a banned phone); only the link's hash is kept.
 *   So is any address the account had in the last 30 days (emailChange.ts's `recentOld`): whoever
 *   moved it to a mailbox of their own can't delete it unseen
 * - a phone signed out while it asks (a kick, 退出其他手机) asks nothing
 * - a 退出其他手机 that signs out the phone that asked cancels it, as does an admin's kick or ban
 * - asking again while it waits changes nothing (no new day, no new mail)
 * - on the day it's made (the hub's deleteUser), and the apps are told as ever (goneNotices.ts); one
 *   that fails waits an hour, the others go on; while the site is paused nothing is made, and once
 *   open again it waits at least a day more
 *
 * Any other account is deleted at once, as before. `tests/delete-wait.test.ts` holds it to this;
 * `tests/hub.test.ts` the hub's part.
 */
import { b64url, sha256, type Sql } from "./handoffCodes";

export const DELETE_WAIT = 7 * 24 * 3600_000;
const HOUR = 3600_000;
const one = (sql: Sql, q: string, ...args: (string | number)[]) => sql.exec(q, ...args).toArray()[0];

export function deleteTables(sql: Sql) {
  // `session`: the asking phone's (if it's signed out by 退出其他手机, the deletion goes with it)
  sql.exec(`CREATE TABLE IF NOT EXISTS delete_pending (user_id TEXT PRIMARY KEY, due_at INTEGER NOT NULL, cancel_hash TEXT NOT NULL, session TEXT NOT NULL, made_at INTEGER NOT NULL)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS delete_pending_link ON delete_pending (cancel_hash)`);
}

/**
 * Ask for the account to be deleted in 7 days, from the phone whose session hash is `session`.
 * Gives the day and the link's key for the mail (key null when a deletion already waits: nothing
 * changes, no new mail), or null when that phone was signed out meanwhile (asks nothing).
 */
export async function askDelete(sql: Sql, id: string, x: { session: string; now?: number }): Promise<{ due: number; token: string | null } | null> {
  const now = x.now ?? Date.now();
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await sha256(token);
  // (after the wait, checked again: the phone may have been signed out, or the account deleted, and
  // one asked meanwhile stands)
  if (!one(sql, `SELECT 1 AS x FROM sessions WHERE hash = ? AND user_id = ?`, x.session, id)) return null;
  const was = one(sql, `SELECT due_at FROM delete_pending WHERE user_id = ?`, id);
  if (was) return { due: Number(was.due_at), token: null };
  const due = now + DELETE_WAIT;
  sql.exec(`INSERT INTO delete_pending (user_id, due_at, cancel_hash, session, made_at) VALUES (?, ?, ?, ?, ?)`, id, due, hash, x.session, now);
  return { due, token };
}

/** when the account's waiting deletion is made, if one waits */
export function deletePendingOf(sql: Sql, id: string): { at: number } | null {
  const r = one(sql, `SELECT due_at FROM delete_pending WHERE user_id = ?`, id);
  return r ? { at: Number(r.due_at) } : null;
}

/** cancel the account's waiting deletion (one of its phones, an admin's kick); false when none waited */
export function cancelDelete(sql: Sql, id: string): boolean {
  const had = !!one(sql, `SELECT 1 AS x FROM delete_pending WHERE user_id = ?`, id);
  sql.exec(`DELETE FROM delete_pending WHERE user_id = ?`, id);
  return had;
}

/** cancel a waiting deletion by its link (from the account's address): the account, or null */
export async function cancelDeleteByLink(sql: Sql, token: unknown): Promise<string | null> {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const h = await sha256(token);
  const r = one(sql, `SELECT user_id FROM delete_pending WHERE cancel_hash = ?`, h);
  if (!r) return null;
  sql.exec(`DELETE FROM delete_pending WHERE cancel_hash = ?`, h);
  return String(r.user_id);
}

/** the account's waiting deletion, if the phone that asked is no longer signed in (退出其他手机): cancelled; true when it was */
export function cancelDeleteOfGoneSession(sql: Sql, id: string): boolean {
  const had = !!one(sql, `SELECT 1 AS x FROM delete_pending WHERE user_id = ?`, id);
  sql.exec(`DELETE FROM delete_pending WHERE user_id = ? AND session NOT IN (SELECT hash FROM sessions WHERE user_id = ?)`, id, id);
  return had && !one(sql, `SELECT 1 AS x FROM delete_pending WHERE user_id = ?`, id);
}

/** the accounts whose 7 days are up (the hub deletes each, which ends its row; one that fails is put off) */
export function dueDeletes(sql: Sql, now: number): string[] {
  return sql
    .exec(`SELECT user_id FROM delete_pending WHERE due_at <= ? ORDER BY due_at LIMIT 25`, now)
    .toArray()
    .map((r) => String(r.user_id));
}

/** a deletion that failed on its day: tried again in an hour */
export function putOffDelete(sql: Sql, id: string, now: number) {
  sql.exec(`UPDATE delete_pending SET due_at = ? WHERE user_id = ?`, now + HOUR, id);
}

/** when the next waiting deletion is due (null: none) */
export function nextDelete(sql: Sql): number | null {
  const at = one(sql, `SELECT MIN(due_at) AS at FROM delete_pending`)?.at;
  return at == null ? null : Number(at);
}

/** the site paused: nothing is deleted while it is (nobody can cancel then), so what's due waits another hour */
export function postponeDeletes(sql: Sql, now: number) {
  sql.exec(`UPDATE delete_pending SET due_at = ? WHERE due_at <= ?`, now + HOUR, now);
}

/** the site open again after a pause: a waiting deletion gets at least a day more, for cancelling it */
export function deletesAfterPause(sql: Sql, now: number) {
  sql.exec(`UPDATE delete_pending SET due_at = MAX(due_at, ?)`, now + 24 * HOUR);
}
