/**
 * Erase an open vault (VAULT-5, VAULT-7; assessment 1.26).
 * Forget its chunks, account way and opened sessions, preserving the account, sessions,
 * history and the last day's writes (LIM-1). The caller holds the transaction.
 * Legacy `erasing` tables are left untouched and never read.
 */
import { forgetChunks, type Db } from "./chunks";
import { forgetWays } from "./ways";

const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

function eraseTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS spent (one INTEGER PRIMARY KEY CHECK (one = 1), day TEXT NOT NULL, written INTEGER NOT NULL)`);
}

/** Erases the vault and preserves its last day's writes. */
export function eraseVault(db: Db): void {
  eraseTables(db);
  const last = forgetChunks(db);
  forgetWays(db);
  db.sql.exec(`DELETE FROM spent`);
  if (last && last.written > 0) db.sql.exec(`INSERT INTO spent (one, day, written) VALUES (1, ?, ?)`, last.day, last.written);
}

/** For a vault just started: it goes on from what the vault erased before it wrote on its last day (the day's count is chunks.ts's). */
export function carrySpent(db: Db): void {
  eraseTables(db);
  const row = db.sql.exec(`SELECT day, written FROM spent WHERE one = 1`).toArray()[0];
  if (row && typeof row.day === "string" && isTime(row.written)) db.sql.exec(`UPDATE vault SET day = ?, written = ? WHERE one = 1`, row.day, row.written);
  db.sql.exec(`DELETE FROM spent`);
}
