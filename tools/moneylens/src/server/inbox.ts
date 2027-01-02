/**
 * The inbox of one person's MoneyLens (Steve, 2026-12-20: 「都要」; assessment 1.33): statements sent by email to
 * `money+<secret>@changle.ca`, or from a phone's share sheet (an iPhone Shortcut posting to `/inbox` with the
 * secret), sealed on arrival (`src/core/inbox-seal.ts`) and kept here until a device with the vault open imports or
 * deletes them, or for `INBOX.keepDays`.
 *
 * What is kept: the public key a device made (its private half is a record in the vault), the SHA-256 of the secret,
 * and each sealed file with its size and when it came. Nothing kept here opens a file. The registry knows which
 * account a secret's hash belongs to (registry.ts, `inbox`); this database is what decides.
 *
 * Since January 2027 a phone can pass on its notices of payments too (`/inbox/note`; assessment 1.39): each sealed in the
 * same way, in a table of its own, until a device has written it down (src/app/heard.ts). One that is of no payment is
 * never kept: only when the last one came, and whether it was kept. What is written down is not looked at first, as a
 * statement is, so a notice needs a second secret, which is in no email address (`setEar`): without it none is taken.
 *
 * Plain functions on a `Db`, like chunks.ts. Sealing is async and is done before any of these are called; what is
 * checked before it is checked again after it (`canTake`, `canNote`).
 */
import type { Db } from "./chunks";
import { isInboxHash, isPublicKey } from "../core/inbox-seal";
import { isId } from "../core/ids";
import { PARTS, readNotice, type Notice } from "../core/notice";
import { sniff } from "../core/sniff";

export const INBOX = {
  /** The largest file taken (a bank's statement is a few hundred kilobytes; a scanned one a few megabytes). */
  fileBytes: 4 * 1024 * 1024,
  /** At most so many waiting at once. */
  waiting: 30,
  /** At most so many coming in any 24 hours, whatever is done with them. */
  perDay: 20,
  /** A file not imported or deleted goes after so many days. */
  keepDays: 30,
  /** A sealed file is kept in pieces of at most this many bytes (a Durable Object's row is at most 2 MB). */
  piece: 1024 * 1024,
} as const;

export const NOTES = {
  /** The largest notice taken, as JSON. */
  bytes: 4096,
  /** The most of each of its parts that is kept, in characters. */
  chars: 600,
  /** At most so many waiting at once, and kept in any 24 hours. */
  waiting: 300,
  perDay: 200,
  /** One that no device has written down goes after so many days, as a file does. */
  keepDays: INBOX.keepDays,
  /** So many are handed out at a time. */
  page: 50,
} as const;

const DAY = 86_400_000;

/** What a Shortcut sent, before anything in it is looked at but the two secrets in its `secret`. Null for what is no JSON of parts. */
export function sentNote(body: Uint8Array): { secret: string | undefined; second: string | undefined; parts: Record<string, unknown> } | null {
  let said: unknown;
  try {
    said = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(body));
  } catch {
    return null;
  }
  if (typeof said !== "object" || said === null || Array.isArray(said)) return null;
  const { secret: both, ...parts } = said as Record<string, unknown>;
  // (pasted by hand, so with a space or a line's end about it at times)
  const [, secret, second] = /^([a-z2-7]{32})\.([a-z2-7]{32})$/.exec(typeof both === "string" ? both.trim() : "") ?? [];
  return { secret, second, parts };
}

/**
 * Those parts as a notice: only what one can have, and only text. `paid`: it tells of a payment, or of something that may
 * be one, by the reader the device has too; anything else (a code, an offer, a balance, a friend's message; nothing at
 * all, from a Shortcut run by hand to see whether it works) is not to be kept.
 */
export function noticeOf(parts: Record<string, unknown>): { notice: Notice; paid: boolean } {
  const notice: Notice = {};
  for (const part of PARTS) {
    const text = parts[part];
    // (a Shortcut can send an amount as a number)
    if (typeof text === "string" || (part === "amount" && typeof text === "number" && Number.isFinite(text))) notice[part] = String(text).slice(0, NOTES.chars);
  }
  const { is } = readNotice(notice);
  return { notice, paid: is === "money" || is === "unclear" };
}

/**
 * Is it a file the app reads statements from (src/core/sniff.ts)? A PDF or an OFX file (QFX, QBO and ASO are OFX) says so
 * in its first bytes, whatever it is called. A table as text (CSV, TSV), a QIF file, a spreadsheet and a zip do not: mail
 * brings much else that is text or packed (a signature's note, a calendar's entry, a letter), so where the file has a
 * `name` that has to say it too. A web page is one only under an old Excel file's name, which some banks give a table of
 * theirs. Told from the first bytes and the name alone: nothing is unpacked or read here, a zip with a password least of
 * all. Pictures are not taken: they are chosen in the app, several at once, and never leave the device (IN-5).
 */
export function isStatement(bytes: Uint8Array, name?: string): boolean {
  const what = sniff(bytes), called = (end: RegExp): boolean => name === undefined || end.test(name);
  if (what.kind !== "unsupported") return what.kind !== "text" || called(/\.(?:csv|tsv|qif)$/i);
  if (what.why === "archive") return called(/\.(?:zip|xlsx)$/i);
  if (what.why === "spreadsheet") return called(/\.xls$/i);
  return what.why === "web-page" && name !== undefined && called(/\.xls$/i);
}

export function inboxTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_key (one INTEGER PRIMARY KEY CHECK (one = 1), public BLOB NOT NULL, hash TEXT NOT NULL, made INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, at INTEGER NOT NULL, size INTEGER NOT NULL, pieces INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_pieces (drop_id TEXT NOT NULL, n INTEGER NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY (drop_id, n))`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_came (at INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_ear (one INTEGER PRIMARY KEY CHECK (one = 1), hash TEXT NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_notes (id TEXT PRIMARY KEY, at INTEGER NOT NULL, sealed BLOB NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_noted (at INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS inbox_last (one INTEGER PRIMARY KEY CHECK (one = 1), at INTEGER NOT NULL, kept INTEGER NOT NULL)`);
}

/** The public key and the secret's hash, or null when the inbox is off. */
export function inboxKey(db: Db): { public: Uint8Array; hash: string } | null {
  inboxTables(db);
  const row = db.sql.exec(`SELECT public, hash FROM inbox_key WHERE one = 1`).toArray()[0];
  if (!row || !(row.public instanceof ArrayBuffer) || typeof row.hash !== "string") return null;
  return { public: new Uint8Array(row.public), hash: row.hash };
}

/**
 * Turns the inbox on, or gives it a new secret: the hash it had before, if another, so that the registry can forget it.
 * A new public key means the files sealed to the old one can no longer be opened by anyone: they go.
 */
export function startInbox(db: Db, publicKey: Uint8Array, hash: string, now: number): { ok: true; old: string | null } | { ok: false } {
  if (!isPublicKey(publicKey) || !isInboxHash(hash)) return { ok: false };
  const was = inboxKey(db);
  db.atomically(() => {
    if (was && !same(was.public, publicKey)) forgetDrops(db);
    db.sql.exec(`INSERT INTO inbox_key (one, public, hash, made) VALUES (1, ?, ?, ?) ON CONFLICT (one) DO UPDATE SET public = excluded.public, hash = excluded.hash, made = excluded.made`, copy(publicKey).buffer, hash, now);
  });
  return { ok: true, old: was && was.hash !== hash ? was.hash : null };
}

/**
 * Turns the inbox off: its key and everything waiting go. The hash it had, for the registry to forget. The day's arrivals
 * stay counted (times only), so that turning it off and on again does not start a new day (the review of #1794, finding 6).
 */
export function stopInbox(db: Db): string | null {
  const was = inboxKey(db);
  db.atomically(() => {
    forgetDrops(db);
    db.sql.exec(`DELETE FROM inbox_key`);
  });
  return was?.hash ?? null;
}

/** Why a file of `size` bytes, sent with the secret whose hash is `hash`, is not taken now; null when it is. */
export function canTake(db: Db, hash: string, size: number, now: number): "no-inbox" | "too-big" | "full" | "too-many" | null {
  const key = inboxKey(db);
  if (!key || key.hash !== hash) return "no-inbox";
  if (!Number.isSafeInteger(size) || size <= 0 || size > INBOX.fileBytes) return "too-big";
  expireDrops(db, now);
  if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM inbox`).toArray()[0]?.n ?? 0) >= INBOX.waiting) return "full";
  db.sql.exec(`DELETE FROM inbox_came WHERE at <= ?`, now - DAY);
  if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM inbox_came`).toArray()[0]?.n ?? 0) >= INBOX.perDay) return "too-many";
  return null;
}

/** Keeps a sealed file (as `sealDrop` made it) that `canTake` let in, under its id. */
export function putDrop(db: Db, id: string, sealed: Uint8Array, size: number, now: number): void {
  const pieces = Math.ceil(sealed.length / INBOX.piece);
  db.atomically(() => {
    db.sql.exec(`INSERT INTO inbox (id, at, size, pieces) VALUES (?, ?, ?, ?)`, id, now, size, pieces);
    for (let n = 0; n < pieces; n++) db.sql.exec(`INSERT INTO inbox_pieces (drop_id, n, bytes) VALUES (?, ?, ?)`, id, n, copy(sealed.subarray(n * INBOX.piece, (n + 1) * INBOX.piece)).buffer);
    db.sql.exec(`INSERT INTO inbox_came (at) VALUES (?)`, now);
  });
}

export type Drop = { id: string; at: number; size: number };

/** What is waiting, the oldest first. */
export function listDrops(db: Db, now: number): Drop[] {
  inboxTables(db);
  expireDrops(db, now);
  return db.sql.exec(`SELECT id, at, size FROM inbox ORDER BY at, id`).toArray()
    .filter((row) => typeof row.id === "string" && typeof row.at === "number" && typeof row.size === "number")
    .map((row) => ({ id: row.id as string, at: row.at as number, size: row.size as number }));
}

/** A waiting file, sealed, as it was kept; null when there is none (or it is past its days, the alarm late). */
export function getDrop(db: Db, id: unknown, now: number): Uint8Array | null {
  if (!isId(id)) return null;
  expireDrops(db, now);
  const row = db.sql.exec(`SELECT pieces FROM inbox WHERE id = ?`, id).toArray()[0];
  if (!row || typeof row.pieces !== "number") return null;
  const pieces = db.sql.exec(`SELECT bytes FROM inbox_pieces WHERE drop_id = ? ORDER BY n`, id).toArray().map((p) => p.bytes);
  if (pieces.length !== row.pieces || !pieces.every((p): p is ArrayBuffer => p instanceof ArrayBuffer)) return null;
  const out = new Uint8Array(pieces.reduce((n, p) => n + p.byteLength, 0));
  let at = 0;
  for (const piece of pieces) out.set(new Uint8Array(piece), (at += piece.byteLength) - piece.byteLength);
  return out;
}

/** Deletes waiting files by id; how many went. */
export function deleteDrops(db: Db, ids: readonly unknown[]): number {
  inboxTables(db);
  let gone = 0;
  db.atomically(() => {
    for (const id of ids) {
      if (!isId(id) || !db.sql.exec(`SELECT 1 AS there FROM inbox WHERE id = ?`, id).toArray().length) continue;
      db.sql.exec(`DELETE FROM inbox WHERE id = ?`, id);
      db.sql.exec(`DELETE FROM inbox_pieces WHERE drop_id = ?`, id);
      gone++;
    }
  });
  return gone;
}

/** Files and notices older than `INBOX.keepDays` go; and when the kept notices came, which the day's count goes by, after that day. */
export function expireDrops(db: Db, now: number): void {
  inboxTables(db);
  const old = db.sql.exec(`SELECT id FROM inbox WHERE at <= ?`, now - INBOX.keepDays * DAY).toArray().map((row) => row.id);
  if (old.length) deleteDrops(db, old);
  db.sql.exec(`DELETE FROM inbox_notes WHERE at <= ?`, now - INBOX.keepDays * DAY);
  db.sql.exec(`DELETE FROM inbox_noted WHERE at <= ?`, now - DAY);
}

/** When the oldest waiting file or notice is to go, or null when nothing waits. */
export function nextExpiry(db: Db): number | null {
  inboxTables(db);
  const at = [`SELECT MIN(at) AS at FROM inbox`, `SELECT MIN(at) AS at FROM inbox_notes`].map((oldest) => db.sql.exec(oldest).toArray()[0]?.at).filter((x): x is number => typeof x === "number");
  return at.length ? Math.min(...at) + INBOX.keepDays * DAY : null;
}

/** The hash of the second secret, the one a notice needs; null while no notices are taken. */
export function earOf(db: Db): string | null {
  inboxTables(db);
  const hash = db.sql.exec(`SELECT hash FROM inbox_ear WHERE one = 1`).toArray()[0]?.hash;
  return typeof hash === "string" ? hash : null;
}

/** Notices are taken from now on, with this secret and no other; or (null) none are, and those waiting go. Only of an inbox that is on. */
export function setEar(db: Db, hash: string | null): boolean {
  if (!inboxKey(db) || (hash !== null && !isInboxHash(hash))) return false;
  db.atomically(() => {
    if (hash === null) return forgetNotes(db);
    db.sql.exec(`INSERT INTO inbox_ear (one, hash) VALUES (1, ?) ON CONFLICT (one) DO UPDATE SET hash = excluded.hash`, hash);
  });
  return true;
}

/** Why a notice sent with the secrets whose hashes are `hash` and `ear` is not kept now; null when it is. */
export function canNote(db: Db, hash: string, ear: string, now: number): "no-inbox" | "full" | "too-many" | null {
  const key = inboxKey(db);
  if (!key || key.hash !== hash || earOf(db) !== ear) return "no-inbox";
  expireDrops(db, now);
  if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM inbox_notes`).toArray()[0]?.n ?? 0) >= NOTES.waiting) return "full";
  if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM inbox_noted`).toArray()[0]?.n ?? 0) >= NOTES.perDay) return "too-many";
  return null;
}

/** Keeps a sealed notice that `canNote` let in, under its id. */
export function putNote(db: Db, id: string, sealed: Uint8Array, now: number): void {
  db.atomically(() => {
    db.sql.exec(`INSERT INTO inbox_notes (id, at, sealed) VALUES (?, ?, ?)`, id, now, copy(sealed).buffer);
    db.sql.exec(`INSERT INTO inbox_noted (at) VALUES (?)`, now);
    noteLast(db, now, true);
  });
}

/** When the last notice came and whether it was kept: for the person who sets a Shortcut up, and sees whether it works. */
export function noteLast(db: Db, now: number, kept: boolean): void {
  inboxTables(db);
  db.sql.exec(`INSERT INTO inbox_last (one, at, kept) VALUES (1, ?, ?) ON CONFLICT (one) DO UPDATE SET at = excluded.at, kept = excluded.kept`, now, kept ? 1 : 0);
}

export type SealedNote = { id: string; at: number; sealed: Uint8Array };
/** The notices waiting, sealed, the oldest first, `NOTES.page` at a time; and when the last of any kind came. */
export function listNotes(db: Db, now: number): { notes: SealedNote[]; more: boolean; last: number | null; kept: boolean } {
  inboxTables(db);
  expireDrops(db, now);
  const rows = db.sql.exec(`SELECT id, at, sealed FROM inbox_notes ORDER BY at, id LIMIT ?`, NOTES.page + 1).toArray();
  const notes = rows.slice(0, NOTES.page).flatMap(({ id, at, sealed }): SealedNote[] => (typeof id === "string" && typeof at === "number" && sealed instanceof ArrayBuffer ? [{ id, at, sealed: new Uint8Array(sealed) }] : []));
  const last = db.sql.exec(`SELECT at, kept FROM inbox_last WHERE one = 1`).toArray()[0];
  return { notes, more: rows.length > NOTES.page, last: typeof last?.at === "number" ? last.at : null, kept: last?.kept === 1 };
}

/** Deletes notices by id; how many went. */
export function deleteNotes(db: Db, ids: readonly unknown[]): number {
  inboxTables(db);
  let gone = 0;
  db.atomically(() => {
    for (const id of ids) {
      if (!isId(id) || !db.sql.exec(`SELECT 1 AS there FROM inbox_notes WHERE id = ?`, id).toArray().length) continue;
      db.sql.exec(`DELETE FROM inbox_notes WHERE id = ?`, id);
      gone++;
    }
  });
  return gone;
}

/** Everything of the inbox goes (the vault erased). The hash it had, for the registry to forget. */
export const forgetInbox = (db: Db): string | null => stopInbox(db);

function forgetDrops(db: Db): void {
  db.sql.exec(`DELETE FROM inbox`);
  db.sql.exec(`DELETE FROM inbox_pieces`);
  forgetNotes(db);
}

/** The notices waiting, and the secret that let them in. The day's stay counted, as the files' do (`stopInbox`). */
function forgetNotes(db: Db): void {
  for (const table of ["inbox_notes", "inbox_last", "inbox_ear"]) db.sql.exec(`DELETE FROM ${table}`);
}

const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const copy = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes);
