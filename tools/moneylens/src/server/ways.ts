import { base64url, fromBase64url, isId, newId } from "../core/ids";
import type { Db } from "./chunks";

const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

export function wayTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS ways (id TEXT PRIMARY KEY, kind TEXT NOT NULL, wrapper TEXT NOT NULL, params TEXT NOT NULL, verifier TEXT NOT NULL, made INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS unlocked (session TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
}

function openedTable(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS opened (session TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
}
/**
 * The sessions that had opened the vault when one of its ways in was last replaced: their owner is told
 * which devices had the key before the change, until they open it again (the review of the devices' screen,
 * obligations). Newer than every database made before it, so made where it is needed, like `opened`.
 */
function beforeTable(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS opened_before (session TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
}
/** This session has opened the vault: noted once, the first time. */
function noteOpened(db: Db, session: string, now: number): void {
  openedTable(db);
  db.sql.exec(`INSERT INTO opened (session, at) VALUES (?, ?) ON CONFLICT (session) DO NOTHING`, session, now);
}

/** D1′ account ways hold only AES-GCM ciphertext, authenticated to both ids. */
export type AccountWay = { account: string; vault: string; id: string; wrapper: string };
export type AccountPrepared = AccountWay & { key?: string };

function accountBytes(key: unknown): Uint8Array<ArrayBuffer> | null {
  if (typeof key !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(key)) return null;
  const bytes = Uint8Array.from(atob(key), (c) => c.charCodeAt(0));
  return bytes.length === 32 && btoa(String.fromCharCode(...bytes)) === key ? bytes : null;
}
const accountData = (account: string, vault: string) => new TextEncoder().encode(JSON.stringify(["moneylens/account/v1", account, vault]));

/** Before authorization's synchronous stretch. The raw bytes are cleared even if encryption fails. */
export async function sealAccountWay(account: string, vault: string, key: unknown, server: CryptoKey): Promise<AccountWay | null> {
  const bytes = accountBytes(key);
  if (!bytes) return null;
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: accountData(account, vault) }, server, bytes);
    return { account, vault, id: newId(), wrapper: JSON.stringify({ iv: base64url(iv), sealed: base64url(new Uint8Array(sealed)) }) };
  } finally {
    bytes.fill(0);
  }
}

/** Snapshot checked again by act after decryption, so an erase or reset during the wait wins. */
export function accountWay(db: Db, account: string, vault: string): AccountWay | null {
  const row = db.sql.exec(`SELECT id, wrapper FROM ways WHERE kind = 'account'`).toArray()[0];
  return row ? { account, vault, id: String(row.id), wrapper: String(row.wrapper) } : null;
}

export async function openAccountWay(way: AccountWay, server: CryptoKey): Promise<AccountPrepared> {
  const kept = JSON.parse(way.wrapper) as { iv: string; sealed: string };
  const iv = fromBase64url(kept.iv), sealed = fromBase64url(kept.sealed);
  if (!iv || iv.length !== 12 || !sealed || sealed.length !== 48) throw new Error("account way unavailable");
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(iv), additionalData: accountData(way.account, way.vault) }, server, new Uint8Array(sealed)));
  try {
    if (raw.length !== 32) throw new Error("account way unavailable");
    return { ...way, key: btoa(String.fromCharCode(...raw)) };
  } finally {
    raw.fill(0);
  }
}

export function startAccountWay(db: Db, way: AccountWay, now: number): boolean {
  if (!isId(way.vault) || !isId(way.id) || !isTime(now) || listWays(db).length !== 0) return false;
  db.sql.exec(`INSERT INTO ways (id, kind, wrapper, params, verifier, made) VALUES (?, 'account', ?, '{}', '', ?)`, way.id, way.wrapper, now);
  return true;
}

export function listWays(db: Db): { id: string; kind: string; made: number }[] {
  return db.sql
    .exec(`SELECT id, kind, made FROM ways ORDER BY made, kind, id`)
    .toArray()
    .map((row) => ({ id: String(row.id), kind: String(row.kind), made: Number(row.made) }));
}

function unlockSession(db: Db, session: string, now: number): void {
  db.sql.exec(`INSERT INTO unlocked (session, at) VALUES (?, ?) ON CONFLICT (session) DO UPDATE SET at = excluded.at`, session, now);
  noteOpened(db, session, now);
}

export const isUnlocked = (db: Db, session: string): boolean => db.sql.exec(`SELECT 1 AS there FROM unlocked WHERE session = ?`, session).toArray().length === 1;

/** The sessions that have, for the list of devices their owner sees. A session in it that has since ended is not in that list (sessions.ts). */
export const unlockedSessions = (db: Db): Set<string> => new Set(db.sql.exec(`SELECT session FROM unlocked`).toArray().map((row) => String(row.session)));

/**
 * The sessions that have opened the vault since they signed in, whether or not they say they have locked since. One
 * that is unlocked has opened it, noted or not (a session that unlocked before this table was there).
 */
export function openedSessions(db: Db): Set<string> {
  openedTable(db);
  return new Set(db.sql.exec(`SELECT session FROM opened UNION SELECT session FROM unlocked`).toArray().map((row) => String(row.session)));
}

/**
 * The sessions that had opened the vault before one of its ways in was last replaced, and have not opened it since:
 * which devices had its key before the change.
 */
export function openedBeforeSessions(db: Db): Set<string> {
  openedTable(db);
  beforeTable(db);
  return new Set(
    db.sql
      .exec(`SELECT session FROM opened_before WHERE session NOT IN (SELECT session FROM opened UNION SELECT session FROM unlocked)`)
      .toArray()
      .map((row) => String(row.session)),
  );
}

/** A session that created or opened the vault now holds its key. */
export function unlockMaker(db: Db, session: string, now: number): void {
  if (!isId(session) || !isTime(now)) throw new Error("unlock");
  unlockSession(db, session, now);
}

/** The session has locked its vault, or has ended. That it opened the vault stays noted while it is a session. */
export function lock(db: Db, session: unknown): void {
  if (typeof session === "string") db.sql.exec(`DELETE FROM unlocked WHERE session = ?`, session);
}

export function forgetWays(db: Db): void {
  db.sql.exec(`DELETE FROM ways`);
  db.sql.exec(`DELETE FROM unlocked`);
  openedTable(db);
  db.sql.exec(`DELETE FROM opened`);
  beforeTable(db);
  db.sql.exec(`DELETE FROM opened_before`);
}

/** Forgets the unlocking, and the having opened, of sessions that are no longer there. */
export function tidyUnlocked(db: Db): void {
  db.sql.exec(`DELETE FROM unlocked WHERE session NOT IN (SELECT id FROM sessions)`);
  openedTable(db);
  db.sql.exec(`DELETE FROM opened WHERE session NOT IN (SELECT id FROM sessions)`);
  beforeTable(db);
  db.sql.exec(`DELETE FROM opened_before WHERE session NOT IN (SELECT id FROM sessions)`);
}
