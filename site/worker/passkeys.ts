/**
 * Passkeys: 面容、指纹钥匙 (Dec 22, 2026). A key the phone keeps behind its own lock, made for changle.ca
 * and no other address. It can't be typed, guessed or mailed, and a look-alike page gets nothing out
 * of it. The server keeps only the public half, which opens nothing.
 *
 * Its first use is the owner's back office (hub.ts, `unlocked`): once the owner has a key, a sign-in
 * alone no longer opens it, so neither a stolen session nor someone in his mailbox does. A key opens it
 * for a day, on that phone. Lost every key? PASSKEYS_OFF=1 in the rooms Worker's variables (which takes
 * the Cloudflare account) lets the sign-in open it again, to take the old key off and add a new one.
 *
 * WebAuthn, with no library: the browser hands over the new key ready to import (getPublicKey), and
 * what's checked is what the standard asks of a server: the question was ours and asked once, the
 * answer was given on our own page, for our own address, by a phone that checked who held it, and the
 * signature fits. Plain functions on the hub's SQL (tests/passkeys.test.ts signs as a phone would).
 *
 * Checking waits (crypto.subtle is asynchronous), and the hub answers others meanwhile: whatever a
 * change rests on is read again after the wait, in the same breath as the change.
 */
import type { Sql } from "./handoffCodes";

type Row = Record<string, unknown>;

/** the address keys are made for */
export const RP_ID = "changle.ca";
/** where an answer may be given: the site itself, or a page on this computer when the server runs here too */
export const PAGES = ["https://changle.ca"];
export const LOCAL_PAGES = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
/** a question waits this long for its answer */
const ASK_TTL = 5 * 60_000;
/** a key opens the back office for a day */
export const UNLOCKED_FOR = 24 * 3600_000;
/** adding the first key takes a sign-in this fresh: a code from the mailbox, just now */
export const FRESH = 10 * 60_000;
const KEYS_MAX = 6;
/** questions one phone may have open */
const ASKS_MAX = 10;

const ES256 = -7;
const RS256 = -257;

export const b64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function unb64(text: unknown, most = 4096): Uint8Array<ArrayBuffer> | null {
  if (typeof text !== "string" || !text || text.length > most * 1.4 || !/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}
const sha256 = async (bytes: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

export function passkeyTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, spki TEXT NOT NULL, alg INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS passkeys_user ON passkeys (user_id)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS passkey_asks (challenge TEXT PRIMARY KEY, user_id TEXT NOT NULL, session TEXT NOT NULL, what TEXT NOT NULL, expires INTEGER NOT NULL)`);
}

export type KeyView = { id: string; name: string; at: number; used: number };
export const keysOf = (sql: Sql, uid: string): KeyView[] =>
  sql.exec(`SELECT id, name, at, used FROM passkeys WHERE user_id = ? ORDER BY at`, uid).toArray().map((r) => ({ id: String(r.id), name: String(r.name), at: Number(r.at), used: Number(r.used) }));
export const hasKeys = (sql: Sql, uid: string): boolean => sql.exec(`SELECT 1 AS x FROM passkeys WHERE user_id = ? LIMIT 1`, uid).toArray().length > 0;

export type Asking = "add" | "use";
type Refused = { error: "slow-down" | "full" | "no-key" };

/** 32 bytes nobody can guess, good once, on that phone, for five minutes. */
function once(sql: Sql, uid: string, session: string, what: Asking | "ticket", now: number): string {
  const word = b64(crypto.getRandomValues(new Uint8Array(32)));
  sql.exec(`INSERT INTO passkey_asks (challenge, user_id, session, what, expires) VALUES (?, ?, ?, ?, ?)`, word, uid, session, what, now + ASK_TTL);
  return word;
}

/**
 * Leave to change the keys, once: given to whoever just used one, in the answer to that alone. So a
 * session taken off a phone that's open can't plant a key of its own, however soon it tries.
 */
export const ticket = (sql: Sql, uid: string, session: string, now = Date.now()): string => once(sql, uid, session, "ticket", now);
/** Whether it's good (`spend`: used up by this). */
export function holds(sql: Sql, uid: string, session: string, word: unknown, spend: boolean, now = Date.now()): boolean {
  const where = `FROM passkey_asks WHERE challenge = ? AND user_id = ? AND session = ? AND what = 'ticket' AND expires >= ?`;
  return sql.exec(spend ? `DELETE ${where} RETURNING challenge` : `SELECT challenge ${where}`, String(word ?? ""), uid, session, now).toArray().length > 0;
}

/** A question for this phone, and what the browser needs to answer it. */
export function ask(sql: Sql, me: { id: string; email: string; name: string }, session: string, what: Asking, rpId: string, now = Date.now()): Row | Refused {
  sql.exec(`DELETE FROM passkey_asks WHERE expires < ?`, now);
  // (counted by phone, so one that's been taken can't use up the questions of the owner's own)
  if (Number(sql.exec(`SELECT COUNT(*) AS n FROM passkey_asks WHERE session = ?`, session).toArray()[0]?.n ?? 0) >= ASKS_MAX) return { error: "slow-down" };
  const keys = keysOf(sql, me.id);
  if (what === "add" && keys.length >= KEYS_MAX) return { error: "full" };
  if (what === "use" && !keys.length) return { error: "no-key" };
  const challenge = once(sql, me.id, session, what, now);
  const list = keys.map((k) => ({ type: "public-key", id: k.id }));
  if (what === "use") return { challenge, rpId, allowCredentials: list, userVerification: "required", timeout: ASK_TTL };
  return {
    challenge,
    rp: { id: rpId, name: "changle 开席" },
    // (the id a phone files the key under: the account's, which says nothing about the person)
    user: { id: b64(new TextEncoder().encode(me.id)), name: me.email, displayName: me.name || me.email },
    pubKeyCredParams: [ES256, RS256].map((alg) => ({ type: "public-key", alg })),
    excludeCredentials: list,
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
    attestation: "none",
    timeout: ASK_TTL,
  };
}

/** What the browser says it answered: our question, asked once, on our own page. */
async function answered(sql: Sql, uid: string, session: string, what: Asking, raw: Uint8Array, local: boolean, now: number): Promise<string | null> {
  let said: { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown };
  try {
    said = JSON.parse(new TextDecoder().decode(raw)) as typeof said;
  } catch {
    return null;
  }
  if (said.type !== (what === "add" ? "webauthn.create" : "webauthn.get") || said.crossOrigin === true) return null;
  const origin = String(said.origin);
  if (!PAGES.includes(origin) && !(local && LOCAL_PAGES.test(origin))) return null;
  // (taken out as it's looked up: a question is answered once)
  const row = sql.exec(`DELETE FROM passkey_asks WHERE challenge = ? AND user_id = ? AND session = ? AND what = ? RETURNING expires`, String(said.challenge), uid, session, what).toArray()[0];
  if (!row || Number(row.expires) < now) return null;
  return origin;
}

/** The phone's own words: for our address, with someone there whom it recognized (face, finger or its code). */
async function held(auth: Uint8Array, origin: string): Promise<{ flags: number; count: number } | null> {
  if (auth.length < 37) return null;
  const rpId = origin.startsWith("https:") ? RP_ID : new URL(origin).hostname;
  if (!same(auth.slice(0, 32), await sha256(new TextEncoder().encode(rpId)))) return null;
  const flags = auth[32];
  if ((flags & 0x05) !== 0x05) return null;
  return { flags, count: new DataView(auth.buffer, auth.byteOffset).getUint32(33) };
}

const importKey = (spki: Uint8Array<ArrayBuffer>, alg: number) =>
  crypto.subtle.importKey("spki", spki, alg === ES256 ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);

/** An ECDSA signature as phones write it (DER) in the form crypto.subtle reads: r and s, 32 bytes each. */
export function rawSignature(der: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  const out = new Uint8Array(64);
  let at = 2;
  for (const half of [0, 32]) {
    const n = der[at + 1];
    if (der[at] !== 0x02 || !n || at + 2 + n > der.length) return null;
    let part = der.slice(at + 2, at + 2 + n);
    while (part.length > 32 && part[0] === 0) part = part.slice(1);
    if (part.length > 32) return null;
    out.set(part, half + 32 - part.length);
    at += 2 + n;
  }
  return at === der.length ? out : null;
}

type Body = Record<string, unknown>;

/** whether these bytes are somewhere in those */
function within(all: Uint8Array, part: Uint8Array): boolean {
  for (let i = 0; i + part.length <= all.length; i++) if (part.every((x, j) => all[i + j] === x)) return true;
  return false;
}

export type Checked = { id: string; spki: string; alg: number; count: number };
/** A new key, checked and not yet kept (`keep`): the phone answered our question, and the key is the one it says it made. */
export async function check(sql: Sql, uid: string, session: string, b: Body, local: boolean, now = Date.now()): Promise<Checked | null> {
  const [client, auth, spki, id] = [unb64(b.client), unb64(b.auth), unb64(b.spki), unb64(b.id, 1024)];
  const alg = Number(b.alg);
  if (!client || !auth || !spki || !id || ![ES256, RS256].includes(alg)) return null;
  const origin = await answered(sql, uid, session, "add", client, local, now);
  const by = origin && (await held(auth, origin));
  // (0x40: the new key is in the phone's words, under the id it was sent with)
  if (!by || !(by.flags & 0x40)) return null;
  const n = (auth[53] << 8) | auth[54];
  if (!same(auth.slice(55, 55 + n), id)) return null;
  const key = await importKey(spki, alg).catch(() => null);
  if (!key) return null;
  // (the browser hands the key over twice, ready to import and in the phone's own words: the same one.
  // ES256: its two halves are the last 64 bytes. RS256: its number, before the usual 65537)
  const size = ((key.algorithm as unknown as { modulusLength?: number }).modulusLength ?? 0) / 8;
  if (alg === RS256 && size < 256) return null;
  const own = alg === ES256 ? [spki.slice(-64, -32), spki.slice(-32)] : [spki.slice(-5 - size, -5)];
  if (!own.every((part) => within(auth.slice(55 + n), part))) return null;
  return { id: b64(id), spki: b64(spki), alg, count: by.count };
}

/** A checked key, kept under this name. False if it's there already, or there's no room. */
export function keep(sql: Sql, uid: string, key: Checked, name: string, now = Date.now()): boolean {
  if (keysOf(sql, uid).length >= KEYS_MAX || sql.exec(`SELECT 1 AS x FROM passkeys WHERE id = ?`, key.id).toArray().length) return false;
  sql.exec(`INSERT INTO passkeys (id, user_id, spki, alg, count, name, at, used) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, key.id, uid, key.spki, key.alg, key.count, name.slice(0, 40), now, now);
  return true;
}

/** A key used: true if it's one of theirs and the signature fits. */
export async function use(sql: Sql, uid: string, session: string, b: Body, local: boolean, now = Date.now()): Promise<boolean> {
  const [client, auth, signature, id] = [unb64(b.client), unb64(b.auth), unb64(b.signature), unb64(b.id, 1024)];
  if (!client || !auth || !signature || !id) return false;
  const origin = await answered(sql, uid, session, "use", client, local, now);
  const by = origin && (await held(auth, origin));
  if (!by) return false;
  const row = sql.exec(`SELECT spki, alg FROM passkeys WHERE id = ? AND user_id = ?`, b64(id), uid).toArray()[0];
  const spki = row && unb64(row.spki);
  if (!row || !spki) return false;
  const alg = Number(row.alg);
  const sig = alg === ES256 ? rawSignature(signature) : signature;
  if (!sig) return false;
  const signed = new Uint8Array([...auth, ...(await sha256(client))]);
  const fits = await crypto.subtle.verify(alg === ES256 ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5", await importKey(spki, alg), sig, signed);
  if (!fits) return false;
  // a phone that counts its uses never counts backwards: a copy of the key would (and most don't
  // count at all: 0 every time). Nothing's changed for a key taken off while this was checked.
  return sql.exec(`UPDATE passkeys SET count = ?1, used = ?2 WHERE id = ?3 AND user_id = ?4 AND (count < ?1 OR (count = 0 AND ?1 = 0)) RETURNING id`, by.count, now, b64(id), uid).toArray().length > 0;
}

export const remove = (sql: Sql, uid: string, id: unknown): boolean => typeof id === "string" && sql.exec(`DELETE FROM passkeys WHERE id = ? AND user_id = ? RETURNING id`, id, uid).toArray().length > 0;
/** the account is gone */
export function forgetKeys(sql: Sql, uid: string) {
  sql.exec(`DELETE FROM passkeys WHERE user_id = ?`, uid);
  sql.exec(`DELETE FROM passkey_asks WHERE user_id = ?`, uid);
}

/* ---------------- what the owner did ---------------- */

/** kept this long */
const LOG_KEPT = 400 * 24 * 3600_000;

export function logTable(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS owner_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, what TEXT NOT NULL, who TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '')`);
}
/** `what` was done (the back office's own words for it), to whose account (its id: nothing is left of someone once their account is gone), and from where. */
export type Did = { what: string; who?: string; detail?: string; place?: string };
export type LogLine = { at: number; what: string; who: string; detail: string; place: string };
export function note(sql: Sql, did: Did, now = Date.now()) {
  sql.exec(`INSERT INTO owner_log (at, what, who, detail, place) VALUES (?, ?, ?, ?, ?)`, now, did.what.slice(0, 40), (did.who ?? "").slice(0, 40), (did.detail ?? "").slice(0, 160), (did.place ?? "").slice(0, 80));
  sql.exec(`DELETE FROM owner_log WHERE at < ?`, now - LOG_KEPT);
}
export const lastNotes = (sql: Sql, n = 80): LogLine[] =>
  sql.exec(`SELECT at, what, who, detail, place FROM owner_log ORDER BY id DESC LIMIT ?`, n).toArray().map((r) => ({ at: Number(r.at), what: String(r.what), who: String(r.who), detail: String(r.detail), place: String(r.place) }));

/** What the log keeps of a change made in the back office: whose account, and the few words that say what. */
export function didOf(path: string, b: Body, idOf: (email: string) => string): Did {
  const word = (x: unknown, n = 40) => (typeof x === "string" ? x.trim().slice(0, n) : "");
  const what = path.replace(/^\/admin\//, "").replace(/\/\d+$/, "");
  const who = word(b.uid) || (word(b.email, 254) ? idOf(word(b.email, 254).toLowerCase()) : "");
  const detail = [
    /\/(\d+)$/.exec(path)?.[1] ? `#${/\/(\d+)$/.exec(path)![1]}` : "",
    word(b.code, 8),
    who ? "" : word(b.name),
    word(b.net, 45),
    typeof b.on === "boolean" ? (b.on ? "on" : "off") : "",
    b.end === true ? "end" : b.life === true ? "life" : Number(b.months) > 0 ? `${Number(b.months)}m` : "",
    word(b.status, 12),
    word(b.door, 12),
    what === "copy" ? `${word(b.orig)} → ${word(b.text)}` : "",
  ];
  return { what, who, detail: detail.filter(Boolean).join(" · ") };
}
