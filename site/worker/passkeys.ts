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

/** A question for this phone, and what the browser needs to answer it. */
export function ask(sql: Sql, me: { id: string; email: string; name: string }, session: string, what: Asking, rpId: string, now = Date.now()): Row | Refused {
  sql.exec(`DELETE FROM passkey_asks WHERE expires < ?`, now);
  if (Number(sql.exec(`SELECT COUNT(*) AS n FROM passkey_asks WHERE user_id = ?`, me.id).toArray()[0]?.n ?? 0) >= 20) return { error: "slow-down" };
  const keys = keysOf(sql, me.id);
  if (what === "add" && keys.length >= KEYS_MAX) return { error: "full" };
  if (what === "use" && !keys.length) return { error: "no-key" };
  const challenge = b64(crypto.getRandomValues(new Uint8Array(32)));
  sql.exec(`INSERT INTO passkey_asks (challenge, user_id, session, what, expires) VALUES (?, ?, ?, ?, ?)`, challenge, me.id, session, what, now + ASK_TTL);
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

/** A new key (`name`: what the list calls it): kept if the phone answered our question. Its view, or null. */
export async function add(sql: Sql, uid: string, session: string, b: Body, name: string, local: boolean, now = Date.now()): Promise<KeyView | null> {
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
  if (!key || (alg === RS256 && (key.algorithm as unknown as { modulusLength: number }).modulusLength < 2048)) return null;
  const view: KeyView = { id: b64(id), name: name.slice(0, 40), at: now, used: now };
  if (sql.exec(`SELECT 1 AS x FROM passkeys WHERE id = ?`, view.id).toArray().length) return null;
  sql.exec(`INSERT INTO passkeys (id, user_id, spki, alg, count, name, at, used) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, view.id, uid, b64(spki), alg, by.count, view.name, now, now);
  return view;
}

/** A key used: true if it's one of theirs and the signature fits. */
export async function use(sql: Sql, uid: string, session: string, b: Body, local: boolean, now = Date.now()): Promise<boolean> {
  const [client, auth, signature, id] = [unb64(b.client), unb64(b.auth), unb64(b.signature), unb64(b.id, 1024)];
  if (!client || !auth || !signature || !id) return false;
  const origin = await answered(sql, uid, session, "use", client, local, now);
  const by = origin && (await held(auth, origin));
  if (!by) return false;
  const row = sql.exec(`SELECT spki, alg, count FROM passkeys WHERE id = ? AND user_id = ?`, b64(id), uid).toArray()[0];
  const spki = row && unb64(row.spki);
  if (!row || !spki) return false;
  const alg = Number(row.alg);
  const sig = alg === ES256 ? rawSignature(signature) : signature;
  if (!sig) return false;
  const signed = new Uint8Array([...auth, ...(await sha256(client))]);
  const fits = await crypto.subtle.verify(alg === ES256 ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5", await importKey(spki, alg), sig, signed);
  if (!fits) return false;
  // a phone that counts its uses never counts backwards: a copy of the key would
  if (by.count && Number(row.count) && by.count <= Number(row.count)) return false;
  sql.exec(`UPDATE passkeys SET count = ?, used = ? WHERE id = ?`, by.count, now, b64(id));
  return true;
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
    typeof b.on === "boolean" ? (b.on ? "on" : "off") : "",
    b.end === true ? "end" : b.life === true ? "life" : Number(b.months) > 0 ? `${Number(b.months)}m` : "",
    word(b.status, 12),
    what === "copy" ? `${word(b.orig)} → ${word(b.text)}` : "",
  ];
  return { what, who, detail: detail.filter(Boolean).join(" · ") };
}
