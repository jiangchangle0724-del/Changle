/**
 * The accounts that have ever signed in to MoneyLens: their ids and the day each first did, in
 * one small database of its own, and nothing else. No session, no vault, no record is here
 * (ISO-1 is about financial records; this holds none).
 *
 * It exists because nothing else can say which people have a database: Durable Objects cannot be
 * listed from inside a Worker. The weekly sweep (ARCH-10, sweep.ts) asks the accounts service which
 * of these ids still exist and empties the databases of the ones that do not (an account found
 * missing is noted, with when, and its database is emptied only once it is still missing a sweep
 * later), and a cap on the number of people (D4) will count them. An account is noted here before
 * its own database is touched, so a database can never exist that the sweep does not know of.
 *
 * When MoneyLens closes (ADM-5), the registry is also what erases everyone's data, and it keeps when it first saw
 * the closing day set, so that nobody is told less than sixty days before (`closingSeen`).
 *
 * It also keeps one value that is about no account: the stamp (flows.ts). Whoever comes to say
 * that an account is gone, or that its address changed, sets a new stamp before doing anything
 * else, and a sign-in reads the stamp before it trades its code and again once its session is
 * open. This database is one object that does one thing at a time, so those reads and writes
 * have an order, which is what a sign-in in one object and a notice in another need.
 *
 * Plain functions on a `Db`, like chunks.ts.
 */
import { isId } from "../core/ids";
import type { Db } from "./chunks";
import { isAccount } from "./request";
import { isInboxHash } from "../core/inbox-seal";

export function registryTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, first INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS fence (one INTEGER PRIMARY KEY CHECK (one = 1), stamp TEXT NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS server_key (one INTEGER PRIMARY KEY CHECK (one = 1), key BLOB NOT NULL)`);
  // (the accounts the sweep found missing, and when it first did: sweep.ts)
  db.sql.exec(`CREATE TABLE IF NOT EXISTS missing (id TEXT PRIMARY KEY, since INTEGER NOT NULL)`);
  // (MoneyLens closing: the day set, and when the server first saw it: ADM-5, gate.ts `closing`)
  db.sql.exec(`CREATE TABLE IF NOT EXISTS closing (one INTEGER PRIMARY KEY CHECK (one = 1), at INTEGER NOT NULL, seen INTEGER NOT NULL)`);
  // (the inbox: whose a secret is, by its hash, so that a statement sent with it finds its database; that database is
  // what decides whether it is taken: inbox.ts, assessment 1.33)
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox (hash TEXT PRIMARY KEY, account TEXT NOT NULL)`);
  // (a secret given up, by a new one, turning the inbox off or the account going, is never anyone's again: whoever knew
  // it cannot take its address over and so receive statements still sent to it; the review of #1794, finding 1)
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_retired (hash TEXT PRIMARY KEY)`);
}

/** The stamp as it stands. Empty until the first one is set. */
export const stampOf = (db: Db): string => {
  const stamp = db.sql.exec(`SELECT stamp FROM fence WHERE one = 1`).toArray()[0]?.stamp;
  return typeof stamp === "string" ? stamp : "";
};

/**
 * Sets a new stamp. `stamp` is made by the caller, new and random each time (`newId`), and not counted up: a
 * database put back from a copy would count the same numbers twice, and a sign-in could then read the same stamp
 * before and after a notice. What is not an id is refused, loudly: a notice whose stamp was not set must not go on.
 */
export function setStamp(db: Db, stamp: unknown): void {
  if (!isId(stamp)) throw new Error("stamp");
  db.sql.exec(`INSERT INTO fence (one, stamp) VALUES (1, ?) ON CONFLICT (one) DO UPDATE SET stamp = excluded.stamp`, stamp);
}

/**
 * Notes an account. True when it is noted, now or before; false for what is not an account's id. Writes only the first
 * time. A sign-in is noted only once the accounts service has traded its code, which it does for an account that is
 * there: so whatever the sweep noted of the account as missing goes, fresh proof of it beating an older absence.
 */
export function noteAccount(db: Db, id: unknown, now: number): boolean {
  if (!isAccount(id) || !Number.isSafeInteger(now) || now < 0) return false;
  if (!db.sql.exec(`SELECT 1 AS there FROM accounts WHERE id = ?`, id).toArray().length) db.sql.exec(`INSERT INTO accounts (id, first) VALUES (?, ?)`, id, now);
  db.sql.exec(`DELETE FROM missing WHERE id = ?`, id);
  return true;
}

/** Takes an account off, once its database has been emptied (and so off the list of the missing too). */
export function forgetAccount(db: Db, id: unknown): void {
  if (!isAccount(id)) return;
  db.sql.exec(`DELETE FROM accounts WHERE id = ?`, id);
  db.sql.exec(`DELETE FROM missing WHERE id = ?`, id);
  retire(db, id);
}

/** Up to `n` noted accounts after `after` ("" for the first), in the order of their ids: the sweep's pages. */
export function accountsAfter(db: Db, after: string, n: number): string[] {
  return db.sql
    .exec(`SELECT id FROM accounts WHERE id > ? ORDER BY id LIMIT ?`, after, n)
    .toArray()
    .map((row) => row.id)
    .filter((id): id is string => typeof id === "string");
}

/** When the sweep first found the account missing, or null when it did not (or it was found again since). */
export const missingSince = (db: Db, id: string): number | null => {
  const since = db.sql.exec(`SELECT since FROM missing WHERE id = ?`, id).toArray()[0]?.since;
  return typeof since === "number" ? since : null;
};
/** The sweep found the account missing, at `now`: noted the first time only. */
export function noteMissing(db: Db, id: string, now: number): void {
  db.sql.exec(`INSERT INTO missing (id, since) VALUES (?, ?) ON CONFLICT (id) DO NOTHING`, id, now);
}
/** The sweep found the account there after all: whatever it noted of it goes. */
export function foundAgain(db: Db, id: string): void {
  db.sql.exec(`DELETE FROM missing WHERE id = ?`, id);
}

/**
 * MoneyLens is closing at `at` (gate.ts, `closing`): when this server first saw that day set, noted now the first time
 * (or when the day set changed, or what was noted cannot be right). Everything is erased at the later of the day and
 * `NOTICE` after this, so that whatever day is set, everyone is told sixty days before (worker.ts, `Registry`).
 */
export function closingSeen(db: Db, at: number, now: number): number {
  const row = db.sql.exec(`SELECT at, seen FROM closing WHERE one = 1`).toArray()[0];
  const seen = row?.seen;
  if (row && row.at === at && typeof seen === "number" && Number.isSafeInteger(seen) && seen >= 0 && seen <= now) return seen;
  db.sql.exec(`INSERT INTO closing (one, at, seen) VALUES (1, ?, ?) ON CONFLICT (one) DO UPDATE SET at = excluded.at, seen = excluded.seen`, at, now);
  return now;
}

/** MoneyLens is not closing, or no more: a closing set again later is told for sixty days afresh. */
export function forgetClosing(db: Db): void {
  // (read first: every sign-in asks, and writes nothing when there is nothing to forget)
  if (db.sql.exec(`SELECT one FROM closing`).toArray().length > 0) db.sql.exec(`DELETE FROM closing`);
}

export const countAccounts = (db: Db): number => Number(db.sql.exec(`SELECT COUNT(*) AS n FROM accounts`).toArray()[0]?.n ?? 0);

/** D1′: only the vault objects ask for this, over RPC. Made and read in one synchronous transaction. */
export function serverKey(db: Db): Uint8Array<ArrayBuffer> {
  return db.atomically(() => {
    const kept = db.sql.exec(`SELECT key FROM server_key WHERE one = 1`).toArray()[0];
    if (kept) {
      if (!(kept.key instanceof ArrayBuffer) || kept.key.byteLength !== 32) throw new Error("server key unavailable");
      return new Uint8Array(kept.key);
    }
    const key = crypto.getRandomValues(new Uint8Array(32));
    db.sql.exec(`INSERT INTO server_key (one, key) VALUES (1, ?)`, key.buffer);
    return key;
  });
}

/**
 * The inbox secret of `account` is now the one hashed as `hash`: one for each account, so an older one goes, and is
 * retired. False, and nothing changed, for a hash that is another account's or was ever given up: a secret is made
 * from 160 random bits on a device, so a hash met again is one somebody copied (the review of #1794, finding 1).
 */
export function inboxSet(db: Db, hash: unknown, account: unknown): boolean {
  if (!isInboxHash(hash) || !isAccount(account)) return false;
  return db.atomically(() => {
    const holder = db.sql.exec(`SELECT account FROM inbox WHERE hash = ?`, hash).toArray()[0]?.account;
    if (holder !== undefined) return holder === account;
    if (db.sql.exec(`SELECT 1 AS there FROM inbox_retired WHERE hash = ?`, hash).toArray().length) return false;
    retire(db, account);
    db.sql.exec(`INSERT INTO inbox (hash, account) VALUES (?, ?)`, hash, account);
    return true;
  });
}

/** The account's secret, if it has one, is given up for good. */
function retire(db: Db, account: string): void {
  for (const row of db.sql.exec(`SELECT hash FROM inbox WHERE account = ?`, account).toArray())
    if (typeof row.hash === "string") db.sql.exec(`INSERT INTO inbox_retired (hash) VALUES (?) ON CONFLICT (hash) DO NOTHING`, row.hash);
  db.sql.exec(`DELETE FROM inbox WHERE account = ?`, account);
}

/** Whose inbox secret is hashed as `hash`, or null. */
export function inboxFind(db: Db, hash: unknown): string | null {
  if (!isInboxHash(hash)) return null;
  const account = db.sql.exec(`SELECT account FROM inbox WHERE hash = ?`, hash).toArray()[0]?.account;
  return typeof account === "string" ? account : null;
}

/** The account's inbox is off, or its data gone: its secret finds nothing any more. */
export function inboxForget(db: Db, account: unknown): void {
  if (isAccount(account)) db.atomically(() => retire(db, account));
}
