/**
 * One person's MoneyLens on the server: everything their Durable Object does, as plain functions
 * on its database (ISO-1). The object itself (worker.ts) adapts the storage and nothing more, so
 * what is decided here is tested on Node's SQLite as chunks.ts and sessions.ts are.
 *
 * The database holds five things: whose it is and whether the owner signed in to it (one row),
 * the sessions (sessions.ts), the vault's sealed chunks (chunks.ts), the ways into the vault
 * (ways.ts: the wrapped keys, and what a session has to show to be given one), and a log of
 * security events (SEC-17) with no contents: what happened, when, and in which session. And,
 * when one is asked for, an erasing of the vault and when it is due (erase.ts). A database nobody has
 * signed in to has no tables at all, and a request that reaches one writes none (`act` answers
 * that nobody is signed in): an address someone made up costs a read and leaves nothing behind.
 *
 * Two ways in.
 *
 * `signIn` is called once a handoff code has been traded for an account (ARCH-3; flows.ts is the
 * trading). It asks the gate (SEC-10), makes the tables the first time, and opens a session, all
 * in one transaction.
 *
 * `act` is every other request. It is one synchronous stretch: the session is checked and the
 * thing is done with nothing in between, so nothing done here was allowed by a session that had
 * ended by the time it was done (the review of #789, obligation 3). The caller hashes the
 * cookie's token first (`hashOf`), reads the body first, and hashes the proofs the body carries
 * (`proofsIn`); none of that is done in `act`, because all of it waits. The account
 * the request names is only compared with the one this database belongs to: it is an address,
 * and the token is what is checked (ISO-2).
 */
import { isId } from "../core/ids";
import { chunkTables, lastDay, pullChunks, pushChunks, startVault, vaultHeld, type Db } from "./chunks";
import { consentNeeded, consentsGiven, recordConsent } from "./consent";
import { askErase, cancelErase, carrySpent, eraseVault, holdErase, pendingErase, settleErase, type Erasing } from "./erase";
import { queueMail } from "./mail";
import { admits, type Config, type Gate } from "./gate";
import { isAccount } from "./request";
import { checkSession, crowded, endAllSessions, endSession, hashOf, listSessions, newToken, openSession, sessionTables, type Session } from "./sessions";
import { accountWay, openAccountWay, sealAccountWay, startAccountWay, type AccountPrepared, addWay, isUnlocked, listWays, lock, openedBeforeSessions, openedSessions, paramsOf, rememberDevice, removeWay, replaceWay, startWays, tidyUnlocked, tryUnlock, turnedAwayUntil, unlockedSessions, unlockMaker, wayTables, TRIES_PER_DAY } from "./ways";
import { packPulled, packPushed, unpackPush } from "./wire";

/** Sign-ins one account may make in an hour. Eight sessions are kept, so signing in over and over pushes other devices out. */
export const SIGN_INS_PER_HOUR = 12;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/**
 * Events are kept twelve months (SEC-17), and never more than this many of each kind. Each kind is counted apart, so
 * that no number of lines of one kind pushes a line of another out of what is kept: not sign-ins and sign-outs a wrong
 * proof (the review of the door, finding 2), and not a right proof shown over and over the erasing of a vault.
 * An opening of the vault is one line for each session, at its latest opening: a session that opens the vault again
 * replaces its line, so that no session, however often it shows the passphrase, pushes another's opening out of sight
 * (the second-model review of finding 4 of the erasing's). Openings are kept to a number of their own, eight sign-ins
 * a day for the twelve months, so that the owner's own use does not push another's out before the year is up (the
 * review of the erasing, finding 4).
 *
 * What is shown is the newest lines of all kinds together and, however many lines came after them, the newest of the
 * kinds a person must not miss: wrong proofs, as many as can be made in a day (ways.ts); the vault opened by any other
 * session than the one asking, as many sessions as eight sign-ins a day for thirty days (the review of the devices'
 * screen, finding 3; of the erasing, finding 4); the two files exported (SEC-17, card C30); the passphrase or the
 * recovery code replaced (VAULT-7; the review of the devices' screen, obligations); a passkey added or taken away
 * (SEC-17: "device and passkey changes"; assessment 1.21); consent given (SEC-17, CON-4; 1.22); and the vault made, asked
 * to be erased, kept from being erased, erased, and the account's
 * email address changed. Whoever holds the mailbox can sign in and out all afternoon, and the owner is still shown that
 * the passphrase was guessed at, that another device opened the vault, and that it was asked to be erased; and two
 * weeks of the owner's own sign-ins, opening the vault each time, leave another device's opening in sight.
 *
 * Each line keeps the label of the device it is about (request.ts, `labelOf`: a few fixed words, nothing about the
 * person), so that a device is named after it has signed out: the owner tells another kind of device from his own.
 */
const EVENTS_KEPT = 366 * DAY;
const EVENTS_MOST = 500;
const OPENINGS_MOST = 8 * 366;
const EVENTS_SHOWN = 50;
const WRONG_SHOWN = TRIES_PER_DAY;
const OPENED_SHOWN = 8 * 30;
const APART_SHOWN = 10;
/** How many lines of a kind are kept: openings their own number, every other kind five hundred. */
const mostOf = (kind: EventKind): number => (kind === "unlocked" ? OPENINGS_MOST : EVENTS_MOST);
/**
 * The kinds of which a session has one line, its latest (above): its openings, and its exports of each file, so that no
 * session, however often it tells the server it exported, pushes other lines out of sight (the second-model review of
 * C30).
 */
const ONE_EACH: readonly EventKind[] = ["unlocked", "exported-transactions", "exported-settings"];

export const EVENT_KINDS = ["sign-in", "sign-out", "session-ended", "sessions-ended", "vault-started", "email-changed", "unlocked", "unlock-failed", "erase-asked", "erase-cancelled", "vault-erased", "exported-transactions", "exported-settings", "passphrase-changed", "recovery-changed", "passkey-added", "passkey-removed", "consent-given"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
/** The kinds shown apart, besides wrong proofs and the vault opened by other sessions. */
const SHOWN_APART: readonly EventKind[] = ["vault-started", "erase-asked", "erase-cancelled", "vault-erased", "email-changed", "exported-transactions", "exported-settings", "passphrase-changed", "recovery-changed", "passkey-added", "passkey-removed", "consent-given"];
export type Event = { at: number; kind: EventKind; session: string | null; label: string | null };
/** The session a line is about, as the line keeps it: its id, and the label of its device. */
type Who = { id: string; label: string };

const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

/** Has anyone ever signed in to this database? Reads; never writes. */
export const isSetUp = (db: Db): boolean => db.sql.exec(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'account'`).toArray().length === 1;

function whose(db: Db): { id: string; owner: boolean } | null {
  const row = db.sql.exec(`SELECT id, owner FROM account WHERE one = 1`).toArray()[0];
  return row && typeof row.id === "string" ? { id: row.id, owner: row.owner === 1 } : null;
}

/** Whose database this is, for the letters about an erasing (mail.ts), or null when nobody has signed in to it. */
export const accountOf = (db: Db): string | null => (isSetUp(db) ? (whose(db)?.id ?? null) : null);

/**
 * Writes a line about `who` (null: about the account as a whole), and lets go of the lines that are too old and of
 * those past the most that are kept of the line's kind: a line of one kind pushes out only lines of its own (above).
 * Every line is written here, so every kind is held to its number. What each write reads is about as many index entries
 * as a kind keeps (rows read count toward the plan's daily number, LIM-1; the review of this slice, finding 5b): the
 * lines too old are found by their time, and the kind's oldest past its number by kind. A line of a kind this code does
 * not know is kept for its twelve months, like any other.
 */
function note(db: Db, kind: EventKind, who: Who | null, now: number): void {
  eventShape(db);
  // (a session's line of a kind it has one of replaces the one before, found through the index on the session; the
  // kind's number is then as it was, and nothing past it is looked for)
  const replaces = who !== null && ONE_EACH.includes(kind) && db.sql.exec(`SELECT n FROM events WHERE session = ? AND kind = ?`, who.id, kind).toArray().length > 0;
  if (replaces) db.sql.exec(`DELETE FROM events WHERE session = ? AND kind = ?`, who.id, kind);
  db.sql.exec(`INSERT INTO events (at, kind, session, label) VALUES (?, ?, ?, ?)`, now, kind, who?.id ?? null, who?.label ?? null);
  db.sql.exec(`DELETE FROM events WHERE at < ?`, now - EVENTS_KEPT);
  if (!replaces) db.sql.exec(`DELETE FROM events WHERE kind = ? AND n <= (SELECT n FROM events WHERE kind = ? ORDER BY n DESC LIMIT 1 OFFSET ?)`, kind, kind, mostOf(kind));
}

/**
 * The lines of each kind by number, so that a kind's newest lines are read without reading the others'; all lines by
 * their time, so that those too old are found without reading the rest; and a session's lines by their kind, so that
 * the one it replaces is found without reading the kind's (rows read count toward the plan's daily number, LIM-1). And
 * the label each line keeps. The table is older than the indexes and the label, so they are made where they are needed:
 * a line written before the label has none (null). Whether the table has the label is asked of SQLite by its name
 * (`pragma_table_info`, which reads as many rows as the table has columns).
 */
function eventShape(db: Db): void {
  db.sql.exec(`CREATE INDEX IF NOT EXISTS events_by_kind ON events (kind, n)`);
  db.sql.exec(`CREATE INDEX IF NOT EXISTS events_by_at ON events (at)`);
  db.sql.exec(`CREATE INDEX IF NOT EXISTS events_by_session ON events (session, kind)`);
  if (db.sql.exec(`SELECT name FROM pragma_table_info('events') WHERE name = 'label'`).toArray().length === 0) db.sql.exec(`ALTER TABLE events ADD COLUMN label TEXT`);
}

/**
 * The lines shown to `session`, newest first, each once: the newest of all, and the newest of each kind shown apart
 * however many lines came after them (above). One small query for each, put together here: Cloudflare's SQLite takes
 * few terms in one compound SELECT. Each reads about as many index entries as it gives lines, the openings by others
 * one more at most: the asking session's own, which is one line.
 */
function shownEvents(db: Db, session: string): { at: number; kind: string; session: unknown; label: unknown }[] {
  eventShape(db);
  const sets = [
    db.sql.exec(`SELECT n, at, kind, session, label FROM events ORDER BY n DESC LIMIT ?`, EVENTS_SHOWN),
    db.sql.exec(`SELECT n, at, kind, session, label FROM events WHERE kind = 'unlock-failed' ORDER BY n DESC LIMIT ?`, WRONG_SHOWN),
    db.sql.exec(`SELECT n, at, kind, session, label FROM events WHERE kind = 'unlocked' AND (session IS NULL OR session != ?) ORDER BY n DESC LIMIT ?`, session, OPENED_SHOWN),
    ...SHOWN_APART.map((kind) => db.sql.exec(`SELECT n, at, kind, session, label FROM events WHERE kind = ? ORDER BY n DESC LIMIT ?`, kind, APART_SHOWN)),
  ];
  const lines = new Map<number, { at: number; kind: string; session: unknown; label: unknown }>();
  for (const set of sets) for (const row of set.toArray()) lines.set(Number(row.n), { at: Number(row.at), kind: String(row.kind), session: row.session, label: row.label });
  return [...lines.entries()].sort(([a], [b]) => b - a).map(([, line]) => line);
}

/** An erasing as a session is shown it: when it was asked for and when it is due, and by which session (`here`: this one). Not which vault. */
const shownErase = (erasing: Erasing, session: string) => ({ asked: erasing.asked, due: erasing.due, session: erasing.session, here: erasing.session === session });

/**
 * Erases the vault when its erasing is due, with its line in the events log (in no session's name: the delay did it),
 * all in one transaction. Done before every request is answered, and by the object's alarm (worker.ts): the alarm is
 * what keeps the seven days whether or not anyone comes back, and the check before every request is what keeps them
 * if an alarm is lost. Returns when the erasing asked for is due, for the alarm, or null when none is.
 */
export function dueErase(db: Db, now: number): number | null {
  if (!isSetUp(db) || !isTime(now)) return null;
  return db.atomically(() => {
    const settled = settleDue(db, now);
    return settled === "erased" ? null : settled;
  });
}

/** `dueErase`'s work, inside a transaction already begun: "erased" when the vault went now. */
function settleDue(db: Db, now: number): number | null | "erased" {
  const asked = pendingErase(db);
  const settled = settleErase(db, now, () => vaultHeld(db));
  if ("due" in settled) return settled.due;
  if (settled.did === "erased") {
    note(db, "vault-erased", null, now);
    // (and the letter that it was, to the account's address: mail.ts. A letter is no reason to keep a vault: one that
    // cannot be queued is let go of, and the erasing stands; the review of the letters, finding 3)
    try {
      if (asked) queueMail(db, "erased", asked.asked, now, askedFrom(db, asked));
    } catch {
      console.error("moneylens: erase mail not queued");
    }
    return "erased";
  }
  return null;
}

/** The label of the device that asked for an erasing, from its line in the events log; "" once that line is gone. */
function askedFrom(db: Db, erasing: Erasing): string {
  eventShape(db);
  const row = db.sql.exec(`SELECT label FROM events WHERE kind = 'erase-asked' AND at = ? ORDER BY n DESC LIMIT 1`, erasing.asked).toArray()[0];
  return typeof row?.label === "string" ? row.label : "";
}

/**
 * The object's alarm (worker.ts): `dueErase`, unless the operator's gate keeps the account out. While it does, no
 * request reaches the vault and nobody can call an erasing off, so the gate is one more way of keeping the holder out
 * (the third look at erasing, finding 1): the erasing is put off as for the others. The gate is looked at every hour
 * while an erasing is pending, whether or not it is due (`nextWake`; the review of the fixes, finding 1: a gate shut
 * for most of the seven days and open again before the due time is seen too), so that an erasing falls due seven
 * days, less an hour at most, after the gate last kept the account out. A gate that cannot be read (`null`: the Worker
 * is not set up) keeps everyone out. Returns when to wake next, or null.
 */
export function wakeErase(db: Db, now: number, gate: Gate | null): number | null {
  if (!isSetUp(db) || !isTime(now)) return null;
  const held = whose(db);
  if (gate !== null && held !== null && admits(gate, held.id, held.owner)) {
    const due = dueErase(db, now);
    return due === null ? null : nextWake(due, now);
  }
  return db.atomically(() => {
    if (pendingErase(db) === null) return null;
    holdErase(db, now);
    return now + HOUR;
  });
}

/** When an object with an erasing due at `due` is to wake next: at the due time, or within the hour to look at the gate. */
export const nextWake = (due: number, now: number): number => Math.min(due, now + HOUR);

// ---------------------------------------------------------------------------------------------
// Signing in
// ---------------------------------------------------------------------------------------------

export type SignIn = {
  /** The account the handoff code was traded for. */
  account: string;
  /** Made by the caller for this sign-in: the session's id and the hash of its token (sessions.ts). */
  session: string;
  hash: string;
  label: string;
  /** The accounts service said this is the owner's account. */
  owner: boolean;
};

/** Thrown inside `signIn`'s one transaction to undo what it had written, and caught there. */
const REFUSED = Symbol("refused");

/**
 * Opens a session for an account whose handoff code was just traded.
 *
 * "not-admitted": the gate does not let this account in; nothing is written. "too-many": more sign-ins in the last
 * hour than one account makes. "refused": this database belongs to another account, or the session could not be
 * opened (what was handed over is not an id, a hash and a label).
 *
 * All of it or none of it: the tables the first time, the session (and the oldest one it pushes out when there are
 * eight), and the line in the events log are one transaction. A sign-in that fails at any step, whether it is refused
 * or the database fails under it, leaves every session that was there, and no session nobody was given the token of
 * (the review of #814, finding 2).
 */
/** Until when sign-ins are refused because the hour's count is full, or null when one may be made now. Reads; never writes. */
function signInsFullUntil(db: Db, now: number): number | null {
  const recent = db.sql
    // (by time, not by kind: the last hour's lines are few, the kind's are up to five hundred)
    .exec(`SELECT at FROM events WHERE +kind = 'sign-in' AND at > ? ORDER BY at DESC LIMIT ?`, now - HOUR, SIGN_INS_PER_HOUR)
    .toArray()
    .map((row) => Number(row.at));
  return recent.length >= SIGN_INS_PER_HOUR ? recent[SIGN_INS_PER_HOUR - 1]! + HOUR : null;
}

export function signIn(db: Db, made: SignIn, now: number, gate: Gate): "ok" | "not-admitted" | "too-many" | "refused" {
  if (!made || !isAccount(made.account) || typeof made.owner !== "boolean" || !isTime(now)) return "refused";
  if (!admits(gate, made.account, made.owner)) return "not-admitted";
  const first = !isSetUp(db);
  if (!first) {
    const held = whose(db);
    if (!held || held.id !== made.account) return "refused";
    if (signInsFullUntil(db, now) !== null) return "too-many";
  }
  try {
    db.atomically(() => {
      if (first) {
        db.sql.exec(`CREATE TABLE account (one INTEGER PRIMARY KEY CHECK (one = 1), id TEXT NOT NULL, owner INTEGER NOT NULL)`);
        db.sql.exec(`CREATE TABLE events (n INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, session TEXT, label TEXT)`);
        sessionTables(db);
        chunkTables(db);
        wayTables(db);
        db.sql.exec(`INSERT INTO account (one, id, owner) VALUES (1, ?, ?)`, made.account, made.owner ? 1 : 0);
      }
      // (a session pushed out to make room is someone kept out: an erasing asked for waits, erase.ts)
      if (!first && crowded(db, now)) holdErase(db, now);
      if (!openSession(db, { id: made.session, hash: made.hash, label: made.label }, now)) throw REFUSED;
      // (whether it is the owner's is what the accounts service says now, not what it said last time)
      db.sql.exec(`UPDATE account SET owner = ? WHERE one = 1`, made.owner ? 1 : 0);
      note(db, "sign-in", { id: made.session, label: made.label }, now);
      // (and so is everyone kept from signing in while the count is full: until it frees, nothing is added to it)
      const full = signInsFullUntil(db, now);
      if (full !== null) holdErase(db, full);
    });
  } catch (error) {
    if (error === REFUSED) return "refused";
    throw error;
  }
  return "ok";
}

/** The account's email address changed, or its database was restored: everyone signs in again (ARCH-9). Nothing to do where nobody ever signed in. */
export function signEveryoneOut(db: Db, now: number): void {
  if (!isSetUp(db)) return;
  db.atomically(() => {
    if (endAllSessions(db) > 0 && isTime(now)) {
      note(db, "email-changed", null, now);
      // every device signed out is a way of keeping the holder out, as one session signing out another is (1.11; the
      // third look at erasing, finding 2): an erasing asked for falls due no sooner than seven days from now
      holdErase(db, now);
    }
    tidyUnlocked(db);
  });
}

/**
 * The furthest ahead the main site is taken at its word that it keeps an account out: its longest hold is a day (no
 * more handoff codes until the next day), so a time further off than two days is a mistake, counted as two days from
 * now. An erasing is never put off past a year this way, nor left with a due time that cannot be read back.
 */
export const HELD_MOST = 2 * 24 * 3_600_000;

/**
 * From the main site, through `Internal` (accounts-requests.md, item 5): it kept this account out until `until`, a time
 * in milliseconds that may already be past. It would give no more sign-in codes or handoff codes for a while, turned a
 * code away after too many wrong tries, signed the account's phones out, or shut the account out. Each is a way of
 * keeping the holder of a way in out, as the ones here are (erase.ts; assessment 1.11): an erasing asked for falls due
 * no sooner than seven days after `until` (or after `HELD_MOST` from `now`, if that is sooner). Nothing else changes,
 * and an account that was never set up here is left as it is (no table is made for it). True: an erasing was put off.
 */
export function heldElsewhere(db: Db, until: number, now: number): boolean {
  if (!isTime(until) || !isTime(now) || !isTime(now + HELD_MOST)) throw new Error("hold");
  if (!isSetUp(db)) return false;
  return db.atomically(() => holdErase(db, Math.min(until, now + HELD_MOST)));
}

// ---------------------------------------------------------------------------------------------
// Every other request
// ---------------------------------------------------------------------------------------------

/**
 * What a request asks, once the Worker has let it through: whose database it thinks this is, the hash of its token,
 * the body as it came, and the hashes of the proofs in that body, in the body's order (`proofsIn`).
 */
export type Asked = { account: string; hash: string; action: string; body: Uint8Array; proofs?: readonly string[]; accountKey?: AccountPrepared | null };
/**
 * What is answered: a status with JSON, or with a frame (wire.ts). `signedOut`: the cookie is to be cleared. `wake`:
 * an erasing is asked for, and the object's alarm is to be set no later than this: the due time, or within the hour
 * (`nextWake`, worker.ts).
 */
export type Answer = { status: number; json?: Record<string, unknown>; bytes?: Uint8Array; signedOut?: boolean; wake?: number };

export const ACTIONS: readonly string[] = ["session/end", "sessions", "sessions/end", "vault", "vault/start", "vault/open", "vault/way", "vault/unlock", "vault/lock", "vault/erase", "vault/erase-later", "vault/erase-cancel", "vault/exported", "vault/replace", "vault/add", "vault/remove", "consent", "consents", "sync/pull", "sync/push", "events"];

const no = (status: number, why: string, signedOut = false): Answer => ({ status, json: { ok: false, why }, ...(signedOut ? { signedOut } : {}) });

/** A small body: one JSON object, or null. */
function said(body: Uint8Array): Record<string, unknown> | null {
  if (body.length === 0 || body.length > 4096) return null;
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(body));
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * The hashes of the proofs a request carries (vault/proof.ts), for the requests that carry any: one for `vault/unlock`
 * and `vault/remove`; one for each way in for `vault/start`; for `vault/replace` and `vault/add`, the one shown and the
 * new way's. Null when
 * a proof is missing or is not 43 characters of base64url. Done before `act`, because hashing waits; `act` goes by these
 * and never sees a proof. The known-device token's hash follows those proofs (empty for no token or an odd one).
 */
// Hashing waits; the authorization transaction must not. Prepare a fresh token here, attached only to this request's
// hashes by identity. The Worker passes that list unchanged. Only a right unlocking can keep its hash and return it;
// failed requests leave no database entry, and the WeakMap lets their unused candidates go with the request.
const freshKnown = new WeakMap<readonly string[], { token: string; hash: string }>();

export async function proofsIn(action: string, body: Uint8Array): Promise<readonly string[] | null> {
  if (action !== "vault/unlock" && action !== "vault/start" && action !== "vault/replace" && action !== "vault/add" && action !== "vault/remove") return [];
  const read = said(body);
  if (action === "vault/start" && accountStart(read)) return [];
  const shown: unknown[] =
    action === "vault/unlock" || action === "vault/remove"
      ? [read?.proof]
      : action === "vault/replace" || action === "vault/add"
        ? [read?.proof, (read?.way as { proof?: unknown } | null | undefined)?.proof]
        : Array.isArray(read?.ways) && read.ways.length <= 8
          ? read.ways.map((way: unknown) => (way as { proof?: unknown } | null)?.proof)
          : [undefined];
  const hashes = await Promise.all(shown.map((proof) => hashOf(proof)));
  if (!hashes.every((hash): hash is string => hash !== null)) return null;
  if (action !== "vault/start") hashes.push((await hashOf(read?.known)) ?? "");
  if (action === "vault/unlock") {
    const token = newToken();
    freshKnown.set(hashes, { token, hash: (await hashOf(token))! });
  }
  return hashes;
}

function accountStart(body: Record<string, unknown> | null): boolean {
  return Array.isArray(body?.ways) && body.ways.length === 1 && body.ways[0]?.kind === "account";
}

/** Crypto waits outside act. No state is written here; act rechecks the session, gate, vault and snapshot. */
export async function prepareAccountKey(db: Db, asked: Pick<Asked, "account" | "action" | "body">, server: () => Promise<CryptoKey>): Promise<AccountPrepared | null> {
  if (asked.action === "vault/start") {
    const body = said(asked.body);
    if (!accountStart(body) || !isId(body?.vault)) return null;
    return sealAccountWay(asked.account, body.vault, (body!.ways as { key?: unknown }[])[0]?.key, await server());
  }
  if (asked.action !== "vault/open" || !isSetUp(db)) return null;
  const vault = vaultHeld(db);
  const way = vault && accountWay(db, asked.account, vault);
  return way ? openAccountWay(way, await server()) : null;
}

/** The server's day (UTC), and never an earlier one than the last day this vault was written on: a clock set back does not hand out a second day's writes. */
function today(db: Db, now: number): string {
  const day = new Date(now).toISOString().slice(0, 10);
  const last = lastDay(db);
  return last > day ? last : day;
}

/**
 * The session a request comes with, if it is one of this database's and still on, and the gate still lets its account
 * in. Otherwise the answer to give. Used twice by the object for a request with a body: once before the body is read
 * (so that whoever has no session cannot make it hold megabytes), and again by `act`, which is the check that counts.
 */
export function sessionFor(db: Db, asked: Pick<Asked, "account" | "hash">, now: number, gate: Gate): Session | Answer {
  if (!isTime(now)) return no(500, "unavailable");
  if (gate.mode === "closed") return no(403, "closed");
  if (!isSetUp(db)) return no(401, "signed-out", true);
  const held = whose(db);
  if (!held || held.id !== asked.account) return no(401, "signed-out", true);
  if (!admits(gate, held.id, held.owner)) return no(403, "not-admitted", true);
  return checkSession(db, asked.hash, now) ?? no(401, "signed-out", true);
}

export function act(db: Db, asked: Asked, now: number, config: Config): Answer {
  const session = sessionFor(db, asked, now, config.gate);
  if ("status" in session) return session;
  // (an erasing that is due is done before anything is answered: after its seven days, nobody but a holder of a way in
  // is shown that vault again. A proof is the one thing looked at first, below: a right one calls the erasing off, even
  // one whose seven days ran out while nobody could reach the vault to do so, an alarm lost or the gate shut; 1.11.)
  if (asked.action !== "vault/unlock") dueErase(db, now);
  // (so many writes a day besides chunks, for actions only a holder of a way in can make succeed: `ACTS_A_DAY`. A vault
  // started again where one is held writes nothing and is not counted: anyone signed in can ask that, and would
  // otherwise spend the owner's count; the second look at the fixes, finding 1)
  const counted = COUNTED.has(asked.action) && (asked.action !== "vault/start" || vaultHeld(db) === null);
  // (while an erasing is pending, a right proof and calling it off are never turned away by the count: an erasing must
  // always be possible to call off; the second look, finding 2)
  const callsOff = (asked.action === "vault/unlock" || asked.action === "vault/erase-cancel") && pendingErase(db) !== null;
  if (counted && !callsOff && actsToday(db, now) >= config.actsPerDay) return { status: 429, json: { ok: false, why: "slow-down" } };
  const answer = acted(db, asked, now, config, session);
  if (counted && answer.status >= 200 && answer.status < 300) countAct(db, now);
  return answer;
}

/**
 * Writes a day besides chunks (the independent review before Phase 3, SEC-15, finding 2; assessment, section 3). The
 * chunks have their count (LIM-2); everything else a request writes was bounded only by the rate of requests, so one
 * account could spend the Free plan's 100,000 rows a day that all of changle.ca shares (LIM-1). Now the actions that
 * only someone holding a way in can make succeed (opening the vault with a right proof, and what an open vault may do:
 * erase, call an erasing off, record an export, change the ways in, start another vault after erasing) count one each
 * when they succeed, and past `ACTS_A_DAY` (gate.ts; the operator's `QUOTA_ACTS_PER_DAY`, LIM-2) in a UTC day they are
 * turned away ("slow-down") until the next. Counted on
 * success alone, so that nobody without a way in can spend an owner's count: a wrong proof is no success, and has its
 * own count (ways.ts). What a stranger can write is bounded already: wrong proofs, one erasing asked for at a time
 * (asking again writes nothing), each agreement once per language, signing out. Signing out and locking are never
 * counted: they always work.
 */
const COUNTED: ReadonlySet<string> = new Set(["vault/start", "vault/open", "vault/unlock", "vault/erase", "vault/erase-cancel", "vault/exported", "vault/replace", "vault/add", "vault/remove"]);
/** The day counted and its count: the server's UTC day, and never an earlier one than the day last counted (a clock set back hands out no second day's count, as `today` for chunks). */
function actsDay(db: Db, now: number): { day: string; n: number } {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS acts (one INTEGER PRIMARY KEY CHECK (one = 1), day TEXT NOT NULL, n INTEGER NOT NULL)`);
  const row = db.sql.exec(`SELECT day, n FROM acts WHERE one = 1`).toArray()[0];
  const day = new Date(now).toISOString().slice(0, 10);
  if (!row || typeof row.day !== "string" || typeof row.n !== "number") return { day, n: 0 };
  return row.day >= day ? { day: row.day, n: row.n } : { day, n: 0 };
}

const actsToday = (db: Db, now: number): number => actsDay(db, now).n;

function countAct(db: Db, now: number): void {
  const { day, n } = actsDay(db, now);
  db.sql.exec(`INSERT INTO acts (one, day, n) VALUES (1, ?, ?) ON CONFLICT (one) DO UPDATE SET day = excluded.day, n = excluded.n`, day, n + 1);
}

/** What a request that has a session asks, done (`act`). */
function acted(db: Db, asked: Asked, now: number, config: Config, session: Exclude<ReturnType<typeof sessionFor>, Answer>): Answer {
  switch (asked.action) {
    case "session/end":
      endSession(db, session.id);
      lock(db, session.id);
      note(db, "sign-out", session, now);
      return { status: 200, json: { ok: true }, signedOut: true };
    case "sessions": {
      // What their owner is shown of each besides (the review of the door, obligations; of the devices' screen,
      // finding 1). `unlocked`: it counts as holding the vault open, by its own word. `opened`: it has opened the
      // vault since it signed in, which the server knows whatever the session says since. `before`: it had opened
      // the vault before a way in was last replaced, and has not since (the review of the devices' screen, obligations).
      const [open, opened, before] = [unlockedSessions(db), openedSessions(db), openedBeforeSessions(db)];
      return { status: 200, json: { ok: true, sessions: listSessions(db, now).map((one) => ({ ...one, here: one.id === session.id, unlocked: open.has(one.id), opened: opened.has(one.id), before: before.has(one.id) })) } };
    }
    case "sessions/end": {
      const body = said(asked.body);
      // (a session signed out by another is someone kept out: an erasing asked for waits, erase.ts)
      if (body?.others === true) {
        const ended = db.atomically(() => {
          const ended = endAllSessions(db, session.id);
          if (ended) {
            note(db, "sessions-ended", session, now);
            holdErase(db, now);
          }
          tidyUnlocked(db);
          return ended;
        });
        return { status: 200, json: { ok: true, ended } };
      }
      if (!body) return no(404, "no-session");
      const ended = db.atomically(() => {
        if (!endSession(db, body.id)) return false;
        lock(db, body.id as string);
        note(db, "session-ended", session, now);
        if (body.id !== session.id) holdErase(db, now);
        return true;
      });
      if (!ended) return no(404, "no-session");
      return { status: 200, json: { ok: true, ended: 1 }, ...(body.id === session.id ? { signedOut: true } : {}) };
    }
    case "vault": {
      // (an erasing asked for is shown to every signed-in device, VAULT-7; and its alarm is set again, should it have been lost)
      const erasing = pendingErase(db);
      return {
        status: 200,
        json: { ok: true, vault: vaultHeld(db), unlocked: isUnlocked(db, session.id), ways: listWays(db), limits: { vaultBytes: config.limits.vaultBytes, writesPerDay: config.limits.writesPerDay }, erasing: erasing && shownErase(erasing, session.id), consent: config.consent ? consentNeeded(db) : [], closing: config.closing },
        ...(erasing ? { wake: nextWake(erasing.due, now) } : {}),
      };
    }
    case "vault/start": {
      const body = said(asked.body);
      if (!body || typeof body.vault !== "string" || !Array.isArray(body.ways)) return no(400, "bad-request");
      const vault = body.vault;
      const before = vaultHeld(db);
      // (MoneyLens is closing: nothing new is begun, ADM-5)
      if (before === null && config.closing !== null) return no(410, "closing");
      // (nobody starts using MoneyLens before agreeing to what it asks: CON-1, CON-5; assessment 1.22)
      if (before === null && config.consent && consentNeeded(db).length > 0) return no(428, "consent");
      // The same vault again is the same answer, and nothing more: its ways in stay as they are, and the session that
      // asks is not unlocked by asking. Another vault is a reset, which is not done here (VAULT-5, VAULT-7).
      if (before !== null) return before === vault ? { status: 200, json: { ok: true, vault } } : no(409, "another-vault");
      const ways = body.ways.map((way: unknown, i: number) => ({ wrapper: (way as { wrapper?: unknown } | null)?.wrapper, params: (way as { params?: unknown } | null)?.params, verifier: asked.proofs?.[i] }));
      const prepared = asked.accountKey;
      const byAccount = accountStart(body);
      if (byAccount && (!prepared || prepared.account !== asked.account || prepared.vault !== vault || prepared.key !== undefined)) return no(400, "bad-request");
      // the vault, its ways in, and the session that made it unlocked: all of it or none of it
      try {
        db.atomically(() => {
          if (!startVault(db, vault) || !(byAccount ? startAccountWay(db, prepared!, now) : startWays(db, vault, ways, now))) throw REFUSED;
          // (a vault made after one was erased goes on from the day's writes of the one before: erase.ts)
          carrySpent(db);
          unlockMaker(db, session.id, now);
          note(db, "vault-started", session, now);
        });
      } catch (error) {
        if (error === REFUSED) return no(400, "bad-request");
        throw error;
      }
      return { status: 200, json: { ok: true, vault } };
    }
    case "vault/open": {
      const vault = vaultHeld(db);
      if (!vault) return no(404, "no-vault");
      const body = said(asked.body);
      if (!body || !isId(body.vault)) return no(400, "bad-request");
      if (body.vault !== vault) return no(409, "another-vault");
      const way = accountWay(db, asked.account, vault);
      if (!way) return no(409, "old-vault");
      const prepared = asked.accountKey;
      if (!prepared || prepared.account !== asked.account || prepared.vault !== vault || prepared.id !== way.id || prepared.wrapper !== way.wrapper || typeof prepared.key !== "string") return no(409, "another-vault");
      db.atomically(() => {
        unlockMaker(db, session.id, now);
        note(db, "unlocked", session, now);
        tidyUnlocked(db);
      });
      // Account sign-in is no proof of a personally held secret: keep a pending erasing.
      return { status: 200, json: { ok: true, key: prepared.key } };
    }
    case "vault/way": {
      const body = said(asked.body);
      const way = body ? paramsOf(db, body) : null;
      return way ? { status: 200, json: { ok: true, ...way } } : no(404, "no-way");
    }
    case "vault/unlock": {
      const body = said(asked.body);
      if (!body) return no(400, "bad-request");
      // counted, noted and answered in one piece: a wrong proof that was counted is in the log, and one that is in the log was counted
      return db.atomically((): Answer => {
        const fresh = asked.proofs && freshKnown.get(asked.proofs);
        if (asked.proofs) freshKnown.delete(asked.proofs);
        const tried = tryUnlock(db, body.id, asked.proofs?.[0], session.id, now, asked.proofs?.[1]);
        if (tried.ok) {
          const known = fresh && rememberDevice(db, asked.proofs?.[1], fresh.hash, now) ? fresh.token : undefined;
          note(db, "unlocked", session, now);
          tidyUnlocked(db);
          // (whoever shows a way in calls off an erasing asked for: they could erase the vault at once, and could read it; erase.ts)
          const kept = cancelErase(db);
          if (kept) note(db, "erase-cancelled", session, now);
          return { status: 200, json: { ok: true, wrapper: tried.wrapper, ...(known ? { known } : {}), ...(kept ? { erasing: "called-off" } : {}) } };
        }
        // (not a right proof: an erasing that is due is done now, as before any other request, and the vault is gone)
        if (isTime(now) && settleDue(db, now) === "erased") return no(404, "no-way");
        if (tried.why === "too-many") return { status: 429, json: { ok: false, why: "too-many", again: tried.again } };
        if (tried.why === "no-way") return no(404, "no-way");
        note(db, "unlock-failed", session, now);
        // (a wrong proof that fills the count keeps everyone out until it frees: an erasing asked for waits, erase.ts)
        if (tried.held > 0) holdErase(db, now + tried.held);
        return { status: 422, json: { ok: false, why: "wrong-secret", left: tried.left } };
      });
    }
    case "vault/lock":
      lock(db, session.id);
      return { status: 200, json: { ok: true } };
    case "vault/erase": {
      // At once, by a session that has the vault open (VAULT-7), and only the vault it names: a device erases the vault
      // it has open, never one made since.
      const body = said(asked.body);
      if (!body || !isId(body.vault)) return no(400, "bad-request");
      // (a vault that is gone is said to be, before anything is asked of the session: every signed-in session can see
      // whether there is one; the review of this slice, finding 3)
      const held = vaultHeld(db);
      if (held === null) return no(404, "no-vault");
      if (held !== body.vault) return no(409, "another-vault");
      if (accountWay(db, asked.account, held) && !isUnlocked(db, session.id)) return no(423, "locked");
      db.atomically(() => {
        eraseVault(db);
        note(db, "vault-erased", session, now);
      });
      return { status: 200, json: { ok: true } };
    }
    case "vault/erase-later": {
      // By any signed-in session: in seven days, shown on every device meanwhile, and called off by one that has the vault open.
      const body = said(asked.body);
      if (!body || !isId(body.vault)) return no(400, "bad-request");
      const held = vaultHeld(db);
      if (held === null) return no(404, "no-vault");
      if (held !== body.vault) return no(409, "another-vault");
      const erasing = db.atomically((): Erasing => {
        const made = askErase(db, held, session.id, now);
        if (!made.made) return made.erasing;
        note(db, "erase-asked", session, now);
        // (and a letter to the account's address, so that an owner who does not open MoneyLens that week knows: mail.ts)
        queueMail(db, "asked", now, now, session.label);
        // (asked while proofs or sign-ins are being turned away: the seven days start once they are not, erase.ts)
        const out = Math.max(turnedAwayUntil(db, now) ?? 0, signInsFullUntil(db, now) ?? 0);
        if (out > now) holdErase(db, out);
        return pendingErase(db) ?? made.erasing;
      });
      return { status: 200, json: { ok: true, erasing: shownErase(erasing, session.id) }, wake: nextWake(erasing.due, now) };
    }
    case "vault/erase-cancel": {
      // (of the vault named, like the other two: a device calls off the erasing of the vault it has open)
      const body = said(asked.body);
      if (!body || !isId(body.vault)) return no(400, "bad-request");
      const held = vaultHeld(db);
      if (held === null) return no(404, "no-vault");
      if (held !== body.vault) return no(409, "another-vault");
      if (!isUnlocked(db, session.id)) return no(423, "locked");
      const cancelled = db.atomically(() => {
        if (!cancelErase(db)) return false;
        note(db, "erase-cancelled", session, now);
        return true;
      });
      return cancelled ? { status: 200, json: { ok: true } } : no(404, "no-erase");
    }
    case "vault/replace": {
      // A new passphrase or recovery code (VAULT-7), for a session that holds the vault open and shows a proof in the
      // same request (ways.ts, `replaceWay`), the vault named as erasing names it. Never through `vault/start`, which
      // keeps the ways a vault already has. The replacement is a line shown apart; a wrong proof is a wrong try, counted
      // and noted as an unlocking's is; a right one calls an erasing off, as an unlocking's does.
      const body = said(asked.body);
      if (!body || !isId(body.vault)) return no(400, "bad-request");
      const held = vaultHeld(db);
      if (held === null) return no(404, "no-vault");
      if (held !== body.vault) return no(409, "another-vault");
      if (!isUnlocked(db, session.id)) return no(423, "locked");
      const way = body.way as { wrapper?: unknown; params?: unknown } | null | undefined;
      return db.atomically((): Answer => {
        const done = replaceWay(db, held, body.id, asked.proofs?.[0], { wrapper: way?.wrapper, params: way?.params, verifier: asked.proofs?.[1] }, session.id, now, asked.proofs?.[2]);
        if (done.ok) {
          note(db, done.kind === "passphrase" ? "passphrase-changed" : "recovery-changed", session, now);
          const kept = cancelErase(db);
          if (kept) note(db, "erase-cancelled", session, now);
          return { status: 200, json: { ok: true, ...(kept ? { erasing: "called-off" } : {}) } };
        }
        if (done.why === "too-many") return { status: 429, json: { ok: false, why: "too-many", again: done.again } };
        if (done.why === "wrong-secret") {
          note(db, "unlock-failed", session, now);
          if (done.held > 0) holdErase(db, now + done.held);
          return { status: 422, json: { ok: false, why: "wrong-secret", left: done.left } };
        }
        return done.why === "no-way" ? no(404, "no-way") : no(400, done.why);
      });
    }
    case "vault/add":
    case "vault/remove": {
      // A passkey added or taken away (ARCH-7, VAULT-7; ways.ts, `addWay` and `removeWay`), for a session that holds the
      // vault open and shows, in the same request, the proof of the passphrase or of the recovery code, the vault named
      // as erasing names it. Each is a line shown apart; a wrong proof is a wrong try, counted and noted as an
      // unlocking's is; a right one calls an erasing off, as an unlocking's does.
      const body = said(asked.body);
      if (!body || !isId(body.vault)) return no(400, "bad-request");
      const held = vaultHeld(db);
      if (held === null) return no(404, "no-vault");
      if (held !== body.vault) return no(409, "another-vault");
      if (!isUnlocked(db, session.id)) return no(423, "locked");
      const way = body.way as { wrapper?: unknown; params?: unknown } | null | undefined;
      const adding = asked.action === "vault/add";
      return db.atomically((): Answer => {
        const done = adding ? addWay(db, held, body.id, asked.proofs?.[0], { wrapper: way?.wrapper, params: way?.params, verifier: asked.proofs?.[1] }, session.id, now, asked.proofs?.[2]) : removeWay(db, held, body.id, asked.proofs?.[0], body.remove, session.id, now, asked.proofs?.[1]);
        if (done.ok) {
          note(db, adding ? "passkey-added" : "passkey-removed", session, now);
          const kept = cancelErase(db);
          if (kept) note(db, "erase-cancelled", session, now);
          return { status: 200, json: { ok: true, ...(kept ? { erasing: "called-off" } : {}) } };
        }
        if (done.why === "too-many") return { status: 429, json: { ok: false, why: "too-many", again: done.again } };
        if (done.why === "wrong-secret") {
          note(db, "unlock-failed", session, now);
          if (done.held > 0) holdErase(db, now + done.held);
          return { status: 422, json: { ok: false, why: "wrong-secret", left: done.left } };
        }
        if (done.why === "no-way" || done.why === "no-passkey") return no(404, done.why);
        return done.why === "taken" || done.why === "full" ? no(409, done.why) : no(400, done.why);
      });
    }
    case "consent": {
      // What a person agreed to (CON-4; consent.ts): all of it or nothing, a line of the log when anything new was.
      const body = said(asked.body);
      if (!body) return no(400, "bad-request");
      return db.atomically((): Answer => {
        const written = recordConsent(db, asked.account, body.items, body.lang, body.app, now);
        if (written === null) return no(400, "bad-consent");
        if (written > 0) note(db, "consent-given", session, now);
        return { status: 200, json: { ok: true, consent: config.consent ? consentNeeded(db) : [] } };
      });
    }
    case "consents":
      return { status: 200, json: { ok: true, given: consentsGiven(db), consent: config.consent ? consentNeeded(db) : [] } };
    case "vault/exported": {
      // (an export made on a device with the vault open, as the page tells it: what was exported, and nothing else of it.
      // A kind of line of its own for each of the two files, so that each is held to its number and shown apart; SEC-17)
      if (!isUnlocked(db, session.id)) return no(423, "locked");
      const body = said(asked.body);
      if (!body || Object.keys(body).length !== 1 || (body.what !== "transactions" && body.what !== "settings")) return no(400, "bad-request");
      const kind = body.what === "transactions" ? "exported-transactions" : "exported-settings";
      db.atomically(() => note(db, kind, session, now));
      return { status: 200, json: { ok: true } };
    }
    case "sync/pull": {
      // (sync is for a session that has shown it can open the vault: no other reads anything, ciphertext included)
      if (!isUnlocked(db, session.id)) return no(423, "locked");
      const body = said(asked.body);
      if (!body) return no(400, "bad-request");
      return { status: 200, bytes: packPulled(pullChunks(db, body.vault as string, body.since as number, config.limits)) };
    }
    case "sync/push": {
      if (!isUnlocked(db, session.id)) return no(423, "locked");
      const push = unpackPush(asked.body);
      if (!push) return no(400, "bad-request");
      return { status: 200, bytes: packPushed(pushChunks(db, push.vault, push.writes, config.limits, today(db, now))) };
    }
    case "events":
      return {
        status: 200,
        json: {
          ok: true,
          // (the newest lines, and the newest of the kinds shown apart wherever they stand among them: one list, newest
          // first. `session` is the id of the session a line is about, for naming the device when it is still in the list;
          // `label`, its device as the line keeps it, for naming it after it has signed out.)
          events: shownEvents(db, session.id).map((row) => ({ at: row.at, kind: row.kind, here: row.session === session.id, session: typeof row.session === "string" ? row.session : null, label: typeof row.label === "string" ? row.label : null })),
          // (how many wrong proofs in the last day, of those that are kept)
          wrong: Number(db.sql.exec(`SELECT COUNT(*) AS n FROM events WHERE kind = 'unlock-failed' AND at > ?`, now - DAY).toArray()[0]?.n ?? 0),
        },
      };
    default:
      return no(404, "no-such-thing");
  }
}
