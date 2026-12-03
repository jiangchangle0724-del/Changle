/**
 * Mail about an erasing (VAULT-7; docs/moneylens/accounts-requests.md, item 6). MoneyLens knows nobody's address, so
 * the accounts service writes the letters (`mailErase` on its `Handoff` entrypoint): to the account's address, and to
 * one it changed from in the last 30 days. Two letters. "asked": someone asked, from a device, for the vault to be
 * erased on a day, and opening the vault calls it off (an owner who does not open MoneyLens that week would otherwise
 * not know). "erased": it was erased, when.
 *
 * Each is queued here in the transaction that asks for or does the erasing, and sent afterwards: at once when the
 * request that asked for it is answered, then by the object's alarm, every hour, until the service takes it (worker.ts).
 * The service says once per account, letter and time asked, so a letter sent twice is mailed once; and at most
 * `ASKED_A_DAY` letters that an erasing was asked for are queued a day (asking, calling off with a way in, and asking
 * again would otherwise mail the account's addresses up to the service's ten a day; the review, finding 4). A letter about an
 * erasing asked for goes with the due time as it stands when it is sent (holds put it off: erase.ts), and goes no more
 * once that erasing is called off or done; a letter that something was erased is let go of, unsent, after `KEPT`, so
 * that a service that never takes it does not wake the object every hour for ever.
 *
 * Never the address, and nothing from the vault: only the times and the device's label (a few fixed words, request.ts,
 * `labelOf`). Plain synchronous functions on a `Db`, like erase.ts; the caller holds the transaction.
 */
import type { Db } from "./chunks";
import { pendingErase } from "./erase";

export type What = "asked" | "erased";
/** As the accounts service takes them: when the erasing was asked for, when it is (or was) due, and from which device. */
export type Facts = { asked: number; due: number; device: string };
export type Letter = { what: What; facts: Facts };

/** How long a letter that something was erased is tried for: thirty days. */
export const KEPT = 30 * 24 * 3_600_000;
/** The most letters that an erasing was asked for, queued in any twenty-four hours. */
export const ASKED_A_DAY = 3;
const DAY = 24 * 3_600_000;

const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

/** Whether the table is there: reading never makes it, so that a database emptied (an account deleted) stays empty. */
const hasMail = (db: Db): boolean => db.sql.exec(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'mail'`).toArray().length === 1;

function mailTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS mail (what TEXT NOT NULL CHECK (what IN ('asked', 'erased')), asked INTEGER NOT NULL, at INTEGER NOT NULL, device TEXT NOT NULL, PRIMARY KEY (what, asked))`);
  // (when the letters that an erasing was asked for were queued, for `ASKED_A_DAY`; kept apart, so that sending one does not forget it)
  db.sql.exec(`CREATE TABLE IF NOT EXISTS mail_asked (at INTEGER NOT NULL)`);
}

/**
 * Queues a letter: "asked" when an erasing is asked for, "erased" when one was done (`at`: then). One for each letter
 * and time asked: queued again, it stays as it was. False: an "asked" letter past `ASKED_A_DAY`, not queued.
 */
export function queueMail(db: Db, what: What, asked: number, at: number, device: string): boolean {
  if (!isTime(asked) || !isTime(at)) throw new Error("mail");
  mailTables(db);
  if (what === "asked") {
    db.sql.exec(`DELETE FROM mail_asked WHERE at <= ?`, at - DAY);
    if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM mail_asked`).toArray()[0]?.n ?? 0) >= ASKED_A_DAY) return false;
    db.sql.exec(`INSERT INTO mail_asked (at) VALUES (?)`, at);
  }
  db.sql.exec(`INSERT INTO mail (what, asked, at, device) VALUES (?, ?, ?, ?) ON CONFLICT (what, asked) DO NOTHING`, what, asked, at, device);
  return true;
}

/**
 * The letters to send now. A letter about an erasing asked for that is no longer the one pending (called off, or done)
 * is let go of here, and so is one that something was erased, past `KEPT`. A row that is not one is let go of too: a
 * letter is no reason for every alarm to fail.
 */
export function mailToSend(db: Db, now: number): Letter[] {
  if (!hasMail(db)) return [];
  const rows = db.sql.exec(`SELECT rowid AS row, what, asked, at, device FROM mail ORDER BY asked, what`).toArray();
  if (rows.length === 0) return [];
  const pending = pendingErase(db);
  const out: Letter[] = [];
  for (const { row, what, asked, at, device } of rows) {
    const keep =
      isTime(asked) && isTime(at) && typeof device === "string" &&
      (what === "asked" ? pending !== null && pending.asked === asked : what === "erased" && now - at < KEPT);
    if (!keep) {
      db.sql.exec(`DELETE FROM mail WHERE rowid = ?`, Number(row));
      continue;
    }
    out.push(what === "asked" ? { what, facts: { asked, due: pending!.due, device } } : { what: "erased", facts: { asked, due: at, device } });
  }
  return out;
}

/** The service took the letter (or said there is no such account): it is sent no more. */
export function mailSent(db: Db, what: What, asked: number): void {
  if (!hasMail(db)) return;
  db.sql.exec(`DELETE FROM mail WHERE what = ? AND asked = ?`, what, asked);
}

/** How many letters wait to be sent. */
export function mailWaiting(db: Db): number {
  if (!hasMail(db)) return 0;
  return Number(db.sql.exec(`SELECT COUNT(*) AS n FROM mail`).toArray()[0]?.n ?? 0);
}
