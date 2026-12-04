/**
 * The ways into a vault, as the server keeps them (VAULT-1: "wrapped keys"; VAULT-7; threat 1).
 *
 * A way in is a wrapper (the vault key under a passphrase, under the recovery code, or under a
 * passkey: vault/crypto.ts) with what guards it: the public parameters of a proof (vault/proof.ts)
 * and the hash of the proof itself. A vault starts with the first two, one of each, and may have
 * up to ten passkeys besides, added and taken away by a session that shows one of the two
 * (assessment 1.21). The server understands none of it, but for a passkey's credential id and
 * label, which it reads to tell passkeys apart and list them. It keeps the wrapper as the text
 * it was given, and gives it back to a session that shows the proof, and to no other: whoever
 * can sign in to the account (which takes the mailbox and nothing else) gets the parameters, and
 * has to put every guess at the passphrase to this code.
 *
 * Guesses are counted for strangers together and for each known device apart: ten wrong in an
 * hour, thirty in a day, then every proof in that count is turned away unlooked at, the right
 * one too, until time has passed. A device becomes known only after a right proof: the server
 * keeps only the hash of its random token, at most sixteen per account. Someone with only the
 * mailbox cannot fill that device's count. Each
 * wrong proof is a line in the events log (SEC-17), and the newest of them are shown to the
 * owner whatever lines came after (account.ts, "events").
 *
 * A session that has shown a proof is "unlocked", until it ends or says it has locked. Sync is
 * for unlocked sessions only (account.ts): a session that has not unlocked reads nothing, not
 * even ciphertext.
 *
 * "Unlocked" is what a session says of itself now, and it is a browser's word: any page of the
 * browser can say it has locked while another still holds the key, and one that means harm can
 * say so and keep it. What the server knows is that a session has opened the vault since it
 * signed in ("opened"), and that is what its owner is shown of each device (the review of the
 * devices' screen, finding 1). It is kept when the session locks, and goes when it ends. Nothing
 * a session may do goes by it.
 *
 * Plain synchronous functions on a `Db`, like chunks.ts. The proof arrives here already hashed
 * (`hashOf`, sessions.ts): hashing waits, and nothing here does.
 */
import { base64url, fromBase64url, isId, newId } from "../core/ids";
import type { Db } from "./chunks";

/** Wrong proofs each count may show in an hour, and in a day. */
export const TRIES_PER_HOUR = 10;
export const TRIES_PER_DAY = 30;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A wrapper, and a proof's parameters, as text. A passkey's wrapper carries its credential's id, which may be long. */
export const WRAPPER_MOST = 1024;
export const PASSKEY_WRAPPER_MOST = 2048;
export const PARAMS_MOST = 256;
/** The kinds of way in a vault is started with: one of each, no more and no fewer. */
export const KINDS = ["passphrase", "recovery"] as const;
export type Kind = (typeof KINDS)[number];
/** Passkeys a vault may have besides (ARCH-7): added and removed one at a time, each by a session that shows one of the two above. */
export const PASSKEYS_MOST = 10;
/** A credential's id is at most 1,023 bytes (WebAuthn), 1,364 characters of base64url; a label, a few words: as a device checks them (crypto.ts, `isWrapper`). */
const CREDENTIAL_MOST = 1400;
const LABEL_MOST = 60;

const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const isHash = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{43}$/.test(x);
const isKind = (x: unknown): x is Kind => typeof x === "string" && (KINDS as readonly string[]).includes(x);
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const isCredential = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= CREDENTIAL_MOST && /^[A-Za-z0-9_-]+$/.test(x) && fromBase64url(x) !== null;
const isLabel = (x: unknown): x is string => typeof x === "string" && x.length <= LABEL_MOST * 2 && [...x].length <= LABEL_MOST;

export function wayTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS ways (id TEXT PRIMARY KEY, kind TEXT NOT NULL, wrapper TEXT NOT NULL, params TEXT NOT NULL, verifier TEXT NOT NULL, made INTEGER NOT NULL)`);
  countTables(db);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS unlocked (session TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
}

/** Also reached by old accounts, whose tables were made at their first sign-in. Old tries belong to strangers. */
function countTables(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS known (hash TEXT PRIMARY KEY, made INTEGER NOT NULL, seen INTEGER NOT NULL)`);
  db.sql.exec(`CREATE TABLE IF NOT EXISTS tries (n INTEGER PRIMARY KEY, at INTEGER NOT NULL, known TEXT NOT NULL DEFAULT '')`);
  if (db.sql.exec(`SELECT name FROM pragma_table_info('tries') WHERE name = 'known'`).toArray().length === 0) db.sql.exec(`ALTER TABLE tries ADD COLUMN known TEXT NOT NULL DEFAULT ''`);
}

/** A recognized token names its own count; any other token shares the strangers' count. Only hashes arrive here. Reads only: a device is seen when it proves (`prove`). */
function countOf(db: Db, hash: unknown): string {
  return isHash(hash) && db.sql.exec(`SELECT hash FROM known WHERE hash = ?`, hash).toArray().length > 0 ? hash : "";
}

/** After a right unlocking, remember a prepared token's hash unless the request already showed a known device. */
export function rememberDevice(db: Db, shown: unknown, hash: string, now: number): boolean {
  countTables(db);
  if (isHash(shown) && db.sql.exec(`SELECT hash FROM known WHERE hash = ?`, shown).toArray().length > 0) return false;
  if (!isHash(hash) || !isTime(now)) throw new Error("known device");
  // Make room first so a newly issued token survives even when several devices have the same time.
  db.sql.exec(`DELETE FROM known WHERE hash IN (SELECT hash FROM known ORDER BY seen DESC, made DESC, rowid DESC LIMIT -1 OFFSET 15)`);
  db.sql.exec(`INSERT INTO known (hash, made, seen) VALUES (?, ?, ?)`, hash, now, now);
  return true;
}

/**
 * Which sessions have opened the vault since they signed in, and when first. This table is newer than the databases
 * that were made before it (the others are made at an account's first sign-in, above), so it is made in one way for
 * every database, old or new: whatever reads or writes it makes sure of it first. That is an unlocking, the list of
 * devices and a tidying, none of which is often.
 */
function openedTable(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS opened (session TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
}
/**
 * The sessions that had opened the vault when one of its ways in was last replaced (`replaceWay`): their owner is told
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

/** Two hashes, compared without stopping at the first difference. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let differ = 0;
  for (let i = 0; i < a.length; i++) differ |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return differ === 0;
}

/** A way in as a device hands it over: the wrapper and the proof's parameters as it made them, and the hash of the proof. */
export type NewWay = { wrapper: unknown; params: unknown; verifier: unknown };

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

/**
 * What the server checks of a way in, which is only what it goes by: whose it is, of which kind, and that it is not long.
 * A passkey's (only where one is asked for) has its credential's id too, which the server reads to tell one passkey from
 * another (`listWays`, `addWay`), and may have a label; nothing else of it is looked at.
 */
function fits(vault: string, way: NewWay, as: "start" | "passkey" = "start"): { id: string; kind: Kind | "passkey"; wrapper: string; params: string; verifier: string; credential?: string } | null {
  if (!way || !isRecord(way.wrapper) || !isRecord(way.params) || !isHash(way.verifier)) return null;
  const { id, kind } = way.wrapper;
  if (!isId(id) || way.wrapper.vault !== vault || way.params.kind !== kind) return null;
  if (as === "start" ? !isKind(kind) : kind !== "passkey") return null;
  const { credential, label } = way.wrapper;
  if (as === "passkey" && (!isCredential(credential) || (label !== undefined && !isLabel(label)))) return null;
  const [wrapper, params] = [JSON.stringify(way.wrapper), JSON.stringify(way.params)];
  if (wrapper.length > (as === "passkey" ? PASSKEY_WRAPPER_MOST : WRAPPER_MOST) || params.length > PARAMS_MOST) return null;
  return { id, kind: kind as Kind | "passkey", wrapper, params, verifier: way.verifier, ...(as === "passkey" ? { credential: credential as string } : {}) };
}

/** A passkey way in as anyone signed in may see it: its credential's id (for the browser to ask that passkey) and its label. */
export type Passkey = { id: string; made: number; credential: string; label: string | null };

/** The passkeys the vault has, from what was kept of each (`fits` checked it then). */
function passkeysOf(db: Db): Passkey[] {
  return db.sql
    .exec(`SELECT id, wrapper, made FROM ways WHERE kind = 'passkey' ORDER BY made, id`)
    .toArray()
    .flatMap((row) => {
      const kept = JSON.parse(String(row.wrapper)) as { credential?: unknown; label?: unknown };
      return isCredential(kept.credential) ? [{ id: String(row.id), made: Number(row.made), credential: kept.credential, label: typeof kept.label === "string" ? kept.label : null }] : [];
    });
}

/**
 * Keeps the ways in a new vault comes with: one by passphrase and one by recovery code, each for this vault. False,
 * and nothing kept, for anything else. For the caller that has just started the vault, in the same transaction: a
 * vault that already has ways in keeps them, whoever asks.
 */
export function startWays(db: Db, vault: string, ways: unknown, now: number): boolean {
  if (!isId(vault) || !Array.isArray(ways) || !isTime(now)) return false;
  if (Number(db.sql.exec(`SELECT COUNT(*) AS n FROM ways`).toArray()[0]?.n ?? 0) !== 0) return false;
  const fit = ways.map((way) => fits(vault, way as NewWay));
  if (fit.some((way) => way === null)) return false;
  const all = fit as NonNullable<(typeof fit)[number]>[];
  if (KINDS.some((kind) => all.filter((way) => way.kind === kind).length !== 1) || new Set(all.map((way) => way.id)).size !== all.length) return false;
  for (const way of all) db.sql.exec(`INSERT INTO ways (id, kind, wrapper, params, verifier, made) VALUES (?, ?, ?, ?, ?, ?)`, way.id, way.kind, way.wrapper, way.params, way.verifier, now);
  return true;
}

/**
 * The ways in there are, as any signed-in session may see them: which, of what kind, since when, and for a passkey its
 * credential's id and label. Nothing to open anything with.
 */
export function listWays(db: Db): ({ id: string; kind: string; made: number } | (Passkey & { kind: "passkey" }))[] {
  const passkeys = new Map(passkeysOf(db).map((one) => [one.id, one]));
  return db.sql
    .exec(`SELECT id, kind, made FROM ways ORDER BY made, kind, id`)
    .toArray()
    .map((row) => {
      const passkey = passkeys.get(String(row.id));
      return passkey ? { ...passkey, kind: "passkey" as const } : { id: String(row.id), kind: String(row.kind), made: Number(row.made) };
    });
}

/** The parameters of one way in's proof, by its id or, for the two kinds a vault has one of, by its kind. Null when there is none. */
export function paramsOf(db: Db, ask: { id?: unknown; kind?: unknown }): { id: string; kind: string; params: unknown } | null {
  const row = isId(ask?.id)
    ? db.sql.exec(`SELECT id, kind, params FROM ways WHERE id = ?`, ask.id).toArray()[0]
    : isKind(ask?.kind)
      ? db.sql.exec(`SELECT id, kind, params FROM ways WHERE kind = ? ORDER BY made, id LIMIT 1`, ask.kind).toArray()[0]
      : undefined;
  if (!row || typeof row.params !== "string") return null;
  return { id: String(row.id), kind: String(row.kind), params: JSON.parse(row.params) as unknown };
}

export type Unlock =
  | { ok: true; wrapper: unknown }
  | { ok: false; why: "no-way" }
  | { ok: false; why: "wrong-secret"; left: number; held: number }
  | { ok: false; why: "too-many"; again: number };

/**
 * How long from `now` every proof is turned away unlooked at, given the times of the wrong tries of the last day: 0
 * when one may be shown now. Past the count, nothing is looked at, so nothing is added to it, and the wait cannot
 * grow while it runs.
 */
function waitOf(tries: number[], now: number): number {
  const newest = [...tries].sort((a, b) => b - a);
  const hour = newest.filter((at) => at > now - HOUR);
  const waits = [hour.length >= TRIES_PER_HOUR ? hour[TRIES_PER_HOUR - 1]! + HOUR - now : 0, newest.length >= TRIES_PER_DAY ? newest[TRIES_PER_DAY - 1]! + DAY - now : 0];
  return Math.max(0, ...waits);
}

/** The latest wait across all counts, even an evicted device's: anyone kept out still holds an erasing. */
export function turnedAwayUntil(db: Db, now: number): number | null {
  if (!isTime(now)) throw new Error("turned away");
  countTables(db);
  const counts = new Map<string, number[]>();
  for (const row of db.sql.exec(`SELECT at, known FROM tries WHERE at > ?`, now - DAY).toArray()) {
    const count = String(row.known);
    const tries = counts.get(count) ?? [];
    tries.push(Number(row.at));
    counts.set(count, tries);
  }
  const wait = Math.max(0, ...[...counts.values()].map((tries) => waitOf(tries, now)));
  return wait > 0 ? now + wait : null;
}

type Proved = { ok: true } | Extract<Unlock, { why: "wrong-secret" | "too-many" }>;

/**
 * Checks a proof shown for a way in whose verifier is `kept`, against this device's count. Right: nothing is counted.
 * Wrong: counted, with how many more may be wrong this hour and today (`left`), and how long from now every proof is
 * turned away because of it (`held`, 0 when the count is not full: an erasing asked for waits for that, erase.ts).
 * Past the count: turned away unlooked at, with how long until one more may be shown (`again`, milliseconds).
 */
function prove(db: Db, kept: string, verifier: unknown, now: number, known: unknown): Proved {
  countTables(db);
  const count = countOf(db, known);
  // (a try made under a clock that has since gone back counts for as long as it reads as later than now, and a day more)
  db.sql.exec(`DELETE FROM tries WHERE at <= ?`, now - DAY);
  const tries = db.sql
    .exec(`SELECT at FROM tries WHERE known = ? ORDER BY at DESC, n DESC`, count)
    .toArray()
    .map((row) => Number(row.at));
  const hour = tries.filter((at) => at > now - HOUR);
  const wait = waitOf(tries, now);
  if (wait > 0) return { ok: false, why: "too-many", again: Math.max(1, wait) };
  if (!isHash(verifier) || !same(kept, verifier)) {
    db.sql.exec(`INSERT INTO tries (at, known) VALUES (?, ?)`, now, count);
    return { ok: false, why: "wrong-secret", left: Math.min(TRIES_PER_HOUR - hour.length, TRIES_PER_DAY - tries.length) - 1, held: waitOf([now, ...tries], now) };
  }
  // (a known device is seen when its proof is right, which is counted among the day's writes (account.ts, `act`):
  // turned away past its count, it writes nothing, as a stranger does not, and a wrong proof writes only its try)
  if (count !== "") db.sql.exec(`UPDATE known SET seen = ? WHERE hash = ?`, now, count);
  return { ok: true };
}

/** The session holds the vault open, and has opened it. */
function unlockSession(db: Db, session: string, now: number): void {
  db.sql.exec(`INSERT INTO unlocked (session, at) VALUES (?, ?) ON CONFLICT (session) DO UPDATE SET at = excluded.at`, session, now);
  noteOpened(db, session, now);
}

/**
 * A session shows a proof for one way in. `verifier` is the hash of what it showed.
 *
 * Right: the session is unlocked, and the wrapper is the answer. Wrong, or past the count: as `prove` says. A way in
 * that is not there is not a guess, and is not counted.
 */
export function tryUnlock(db: Db, id: unknown, verifier: unknown, session: string, now: number, known: unknown = ""): Unlock {
  if (!isTime(now) || !isId(session)) throw new Error("unlock");
  const way = isId(id) ? db.sql.exec(`SELECT wrapper, verifier FROM ways WHERE id = ?`, id).toArray()[0] : undefined;
  if (!way || typeof way.wrapper !== "string" || !isHash(way.verifier)) return { ok: false, why: "no-way" };
  const proved = prove(db, way.verifier, verifier, now, known);
  if (!proved.ok) return proved;
  unlockSession(db, session, now);
  return { ok: true, wrapper: JSON.parse(way.wrapper) as unknown };
}

export type Replaced = { ok: true; kind: Kind } | { ok: false; why: "no-way" | "bad-way" } | Extract<Unlock, { why: "wrong-secret" | "too-many" }>;

/**
 * Replaces the vault's way in of one kind with a new one (VAULT-7: "show the proof again, then replace the way in"),
 * for a session that holds the vault open (the caller checks) and shows, in the same request, the proof of one of
 * the vault's ways in, either of them. The passphrase or the recovery code, each proves the person holds the vault: a
 * forgotten passphrase is replaced with the code, and a lost code (or one someone may have seen) with the passphrase,
 * as other end-to-end encrypted services do. A code replaced only with its own proof would leave whoever lost it, or
 * had it taken, unable ever to replace it; and whoever holds the passphrase and a signed-in session can erase the vault
 * at once in any case (VAULT-7), so holding the code back from them protects nothing (assessment 1.20).
 *
 * The new way is checked as a new vault's are (`fits`): for this vault, of that kind, not long, with an id no way in
 * has. It is checked before the proof is, so a way that would be refused costs no try. The proof is counted as an
 * unlocking's is (`prove`): a right one is not counted, a wrong one is a try, and past the count nothing is looked at.
 * The wrapper, its parameters and its verifier are replaced together. With it, every other session's unlocking ends,
 * and the sessions that had opened the vault are noted as having done so before the change (`opened_before`); the
 * session that asks holds the vault open, as after any right proof. All of it in the caller's transaction.
 */
export function replaceWay(db: Db, vault: string, shownId: unknown, verifier: unknown, way: NewWay, session: string, now: number, known: unknown = ""): Replaced {
  if (!isTime(now) || !isId(session) || !isId(vault)) throw new Error("replace");
  const shown = shownFor(db, shownId);
  if (!shown) return { ok: false, why: "no-way" };
  const next = fits(vault, way);
  if (!next || !isKind(next.kind) || db.sql.exec(`SELECT id FROM ways WHERE id = ?`, next.id).toArray().length > 0) return { ok: false, why: "bad-way" };
  const proved = prove(db, shown.verifier, verifier, now, known);
  if (!proved.ok) return proved;
  db.sql.exec(`DELETE FROM ways WHERE kind = ?`, next.kind);
  db.sql.exec(`INSERT INTO ways (id, kind, wrapper, params, verifier, made) VALUES (?, ?, ?, ?, ?, ?)`, next.id, next.kind, next.wrapper, next.params, next.verifier, now);
  relockOthers(db, session, now);
  return { ok: true, kind: next.kind };
}

/**
 * After a way in was replaced or taken away: every session but `session` has to show a proof again, and those that had
 * opened the vault are noted as having done so before the change (`opened_before`); `session` holds the vault open, as
 * after any right proof.
 */
function relockOthers(db: Db, session: string, now: number): void {
  openedTable(db);
  beforeTable(db);
  // (a session unlocked before `opened` was there has opened the vault too: `openedSessions`)
  db.sql.exec(`INSERT INTO opened_before (session, at) SELECT session, at FROM opened WHERE session != ? ON CONFLICT (session) DO NOTHING`, session);
  db.sql.exec(`INSERT INTO opened_before (session, at) SELECT session, at FROM unlocked WHERE session != ? ON CONFLICT (session) DO NOTHING`, session);
  db.sql.exec(`DELETE FROM opened WHERE session != ?`, session);
  db.sql.exec(`DELETE FROM unlocked WHERE session != ?`, session);
  unlockSession(db, session, now);
}

/** The way in a change to the ways in is proved with: the passphrase or the recovery code, never a passkey (assessment 1.21). */
function shownFor(db: Db, shownId: unknown): { verifier: string } | null {
  const shown = isId(shownId) ? db.sql.exec(`SELECT kind, verifier FROM ways WHERE id = ?`, shownId).toArray()[0] : undefined;
  return shown && isKind(shown.kind) && isHash(shown.verifier) ? { verifier: shown.verifier } : null;
}

export type Added = { ok: true } | { ok: false; why: "no-way" | "bad-way" | "taken" | "full" } | Extract<Unlock, { why: "wrong-secret" | "too-many" }>;

/**
 * Adds a passkey (ARCH-7, VAULT-7), for a session that holds the vault open (the caller checks) and shows, in the same
 * request, the proof of the passphrase or of the recovery code: someone at a device left open, who knows neither, cannot
 * add a passkey of their own and come back with it. A passkey does not stand for this, or for any other change.
 *
 * The new way is checked before the proof is, so a way that would be refused costs no try: for this vault, a passkey,
 * not long, with an id no way in has, and a credential no passkey of the vault has ("taken": that passkey is there
 * already); and not past the number a vault may have ("full"). The proof is counted as an unlocking's is. Nothing else
 * changes: the other sessions keep what they hold, since nothing they proved with has changed. All of it in the
 * caller's transaction.
 */
export function addWay(db: Db, vault: string, shownId: unknown, verifier: unknown, way: NewWay, session: string, now: number, known: unknown = ""): Added {
  if (!isTime(now) || !isId(session) || !isId(vault)) throw new Error("add");
  const shown = shownFor(db, shownId);
  if (!shown) return { ok: false, why: "no-way" };
  const next = fits(vault, way, "passkey");
  if (!next || db.sql.exec(`SELECT id FROM ways WHERE id = ?`, next.id).toArray().length > 0) return { ok: false, why: "bad-way" };
  const passkeys = passkeysOf(db);
  if (passkeys.some((one) => one.credential === next.credential)) return { ok: false, why: "taken" };
  if (passkeys.length >= PASSKEYS_MOST) return { ok: false, why: "full" };
  const proved = prove(db, shown.verifier, verifier, now, known);
  if (!proved.ok) return proved;
  db.sql.exec(`INSERT INTO ways (id, kind, wrapper, params, verifier, made) VALUES (?, ?, ?, ?, ?, ?)`, next.id, "passkey", next.wrapper, next.params, next.verifier, now);
  unlockSession(db, session, now);
  return { ok: true };
}

export type Removed = { ok: true } | { ok: false; why: "no-way" | "no-passkey" } | Extract<Unlock, { why: "wrong-secret" | "too-many" }>;

/**
 * Takes a passkey away (VAULT-7: "removing a lost device or passkey"), for a session that holds the vault open (the caller
 * checks) and shows, in the same request, the proof of the passphrase or of the recovery code, as adding one asks. Only
 * a passkey is taken away: the two a vault is started with are replaced, never removed. With it, as when a way in is
 * replaced, every other session's unlocking ends, the one on a lost phone included, and the sessions that had opened
 * the vault are noted as having done so before the change. All of it in the caller's transaction.
 */
export function removeWay(db: Db, vault: string, shownId: unknown, verifier: unknown, removeId: unknown, session: string, now: number, known: unknown = ""): Removed {
  if (!isTime(now) || !isId(session) || !isId(vault)) throw new Error("remove");
  const shown = shownFor(db, shownId);
  if (!shown) return { ok: false, why: "no-way" };
  const gone = isId(removeId) ? db.sql.exec(`SELECT id FROM ways WHERE id = ? AND kind = 'passkey'`, removeId).toArray()[0] : undefined;
  if (!gone) return { ok: false, why: "no-passkey" };
  const proved = prove(db, shown.verifier, verifier, now, known);
  if (!proved.ok) return proved;
  db.sql.exec(`DELETE FROM ways WHERE id = ?`, String(gone.id));
  relockOthers(db, session, now);
  return { ok: true };
}

/** Has this session shown a proof, and not locked since? */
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

/** The session that made the vault holds its key: it is unlocked without showing a proof. For `vault/start` alone. */
export function unlockMaker(db: Db, session: string, now: number): void {
  if (!isId(session) || !isTime(now)) throw new Error("unlock");
  unlockSession(db, session, now);
}

/** The session has locked its vault, or has ended. That it opened the vault stays noted while it is a session. */
export function lock(db: Db, session: unknown): void {
  if (typeof session === "string") db.sql.exec(`DELETE FROM unlocked WHERE session = ?`, session);
}

/**
 * Lets go of the ways in and of everything that went with them: the wrong tries counted against them, and which
 * sessions hold the vault open and which have opened it. The vault is erased (erase.ts).
 */
export function forgetWays(db: Db): void {
  countTables(db);
  db.sql.exec(`DELETE FROM known`);
  db.sql.exec(`DELETE FROM ways`);
  db.sql.exec(`DELETE FROM tries`);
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
