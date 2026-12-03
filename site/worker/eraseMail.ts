/**
 * 心里有数's request 6 (VAULT-7, docs/moneylens/accounts-requests.md): someone who can't open a
 * MoneyLens vault (passphrase and recovery code lost) may ask for it to be emptied in 7 days; every
 * device signed in to MoneyLens shows it, and opening the vault cancels it. MoneyLens knows nobody's
 * address, on purpose, so the hub mails the account's for it (Handoff's `mailErase`, hub.ts):
 *
 * - "asked": when someone asked, from what device, and when it empties; how the owner cancels it
 *   (opening the vault). No cancel link: cancelling takes the passphrase, recovery code or passkey,
 *   or whoever holds the mailbox could stop the real owner's reset
 * - "erased": when it was emptied (MoneyLens passes that as `due`), and when it was asked
 * - in both languages in one mail, in Vancouver time, to the account's address and to any it moved
 *   off in the last 30 days (emailChange.ts's `recentOld`), as the 7-day deletion's mail is
 * - once per account, kind and `asked`: MoneyLens calls again until it hears back. At most 10 a day
 *   for one account; more is a bug there, so the call throws and MoneyLens tries again later
 *
 * `erase_mails` keeps what was sent (90 days, then forgotten); the mail itself goes out through
 * mail_out like the rest. `tests/erase-mail.test.ts` holds this to it, `tests/hub.test.ts` the
 * hub's part.
 */
import { ACCOUNT, type Sql } from "./handoffCodes";

export type EraseWhat = "asked" | "erased";
export type EraseFacts = { asked: number; due: number; device: string };

export const ERASE_PER_DAY = 10;
const KEEP = 90 * 86_400_000;
/** the device names MoneyLens makes ("Chrome on Windows", "iPhone", "Browser": core/label.ts) */
const DEVICE = /^[A-Za-z0-9 .()/-]{1,60}$/;

export function eraseTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS erase_mails (user_id TEXT NOT NULL, what TEXT NOT NULL, asked INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, what, asked))`);
}

/**
 * What MoneyLens sent, checked: an account id, a kind and two times, or it throws (a bug there, not
 * a person). A device name that isn't one of MoneyLens's own is left out of the mail, not refused:
 * it's only a hint.
 */
export function eraseArgs(account: unknown, what: unknown, facts: unknown): { id: string; what: EraseWhat; facts: EraseFacts } {
  if (typeof account !== "string" || !ACCOUNT.test(account)) throw new Error("mailErase: account is an account id");
  if (what !== "asked" && what !== "erased") throw new Error('mailErase: what is "asked" or "erased"');
  const f = facts && typeof facts === "object" ? (facts as Record<string, unknown>) : null;
  const time = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
  if (!f || !time(f.asked) || !time(f.due)) throw new Error("mailErase: facts.asked and facts.due are times in ms");
  const device = typeof f.device === "string" && DEVICE.test(f.device.trim()) ? f.device.trim() : "";
  return { id: account, what, facts: { asked: f.asked, due: f.due, device } };
}

/** whether this mail went already (MoneyLens calling again) */
export function eraseSent(sql: Sql, id: string, what: EraseWhat, asked: number): boolean {
  return sql.exec(`SELECT 1 AS x FROM erase_mails WHERE user_id = ? AND what = ? AND asked = ?`, id, what, asked).toArray().length > 0;
}

/** whether the account has had its day's mails already */
export function eraseFull(sql: Sql, id: string, now: number): boolean {
  return Number(sql.exec(`SELECT COUNT(*) AS n FROM erase_mails WHERE user_id = ? AND at > ?`, id, now - 86_400_000).toArray()[0]?.n ?? 0) >= ERASE_PER_DAY;
}

/** the mail went (into mail_out); what's past keeping goes */
export function noteErase(sql: Sql, id: string, what: EraseWhat, asked: number, now: number) {
  sql.exec(`INSERT OR IGNORE INTO erase_mails (user_id, what, asked, at) VALUES (?, ?, ?, ?)`, id, what, asked, now);
  sql.exec(`DELETE FROM erase_mails WHERE at < ?`, now - KEEP);
}

/** a deleted account: nothing of it kept */
export function forgetErase(sql: Sql, id: string) {
  sql.exec(`DELETE FROM erase_mails WHERE user_id = ?`, id);
}
