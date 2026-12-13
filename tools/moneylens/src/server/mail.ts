/**
 * Erasure confirmations (accounts-requests.md, item 6; assessment 1.27).
 * Queue at most three per account in any 24 hours in the erasure transaction.
 * Deliver afterwards and retry hourly for thirty days.
 * No address or vault contents. Legacy "asked" letters are discarded without reading `erasing`.
 */
import type { Db } from "./chunks";

export type What = "erased";
/** Existing service wire fields: erasure time in both `asked` and `due`, and the device label. */
export type Facts = { asked: number; due: number; device: string };
export type Letter = { what: What; facts: Facts };

/** How long a letter that something was erased is tried for: thirty days. */
export const KEPT = 30 * 24 * 3_600_000;
/** The most erasure confirmations queued per account in any rolling twenty-four hours. */
export const ERASED_A_DAY = 3;
const DAY = 24 * 3_600_000;
const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

/** Whether the table is there: reading never makes it, so that a database emptied (an account deleted) stays empty. */
const hasMail = (db: Db): boolean => db.sql.exec(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'mail'`).toArray().length === 1;

function mailTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS mail (what TEXT NOT NULL CHECK (what = 'erased'), asked INTEGER NOT NULL, at INTEGER NOT NULL, device TEXT NOT NULL, PRIMARY KEY (what, asked))`);
  // Separate from pending mail: sending a letter must not hand its slot back. Never read legacy mail_asked.
  db.sql.exec(`CREATE TABLE IF NOT EXISTS mail_erased (asked INTEGER PRIMARY KEY, at INTEGER NOT NULL)`);
}

/** Queue once per erasure time; false means the rolling daily cap was reached, without blocking erasure. */
export function queueMail(db: Db, what: What, asked: number, at: number, device: string): boolean {
  if (what !== "erased" || !isTime(asked) || !isTime(at)) throw new Error("mail");
  return db.atomically(() => {
    mailTables(db);
    db.sql.exec(`DELETE FROM mail_erased WHERE at <= ?`, at - DAY);
    if (db.sql.exec(`SELECT asked FROM mail_erased WHERE asked = ?`, asked).toArray().length > 0) return true;
    if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM mail_erased`).toArray()[0]?.n ?? 0) >= ERASED_A_DAY) return false;
    db.sql.exec(`INSERT INTO mail (what, asked, at, device) VALUES (?, ?, ?, ?) ON CONFLICT (what, asked) DO NOTHING`, what, asked, at, device);
    db.sql.exec(`INSERT INTO mail_erased (asked, at) VALUES (?, ?)`, asked, at);
    return true;
  });
}

/** Discard obsolete, malformed or expired letters; return only erasure confirmations. */
export function mailToSend(db: Db, now: number): Letter[] {
  if (!hasMail(db)) return [];
  const rows = db.sql.exec(`SELECT rowid AS row, what, asked, at, device FROM mail ORDER BY asked, what`).toArray();
  if (rows.length === 0) return [];
  const out: Letter[] = [];
  for (const { row, what, asked, at, device } of rows) {
    const keep =
      isTime(asked) && isTime(at) && typeof device === "string" &&
      what === "erased" && now - at < KEPT;
    if (!keep) {
      db.sql.exec(`DELETE FROM mail WHERE rowid = ?`, Number(row));
      continue;
    }
    out.push({ what: "erased", facts: { asked, due: at, device } });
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
