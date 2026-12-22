/**
 * Signing in with Google (Dec 22, 2026). Google sends people back to one address of ours, 随便's
 * (/eat/auth/callback: the one registered with Google, and 随便 holds the key), so 随便's Worker asks
 * Google who it is and hands that over here, Worker to Worker (`SignIn`, signIn.ts). What the browser
 * carries back to changle.ca is a code: good once, for two minutes, and only to the page that set out
 * (its nonce), so a link with someone else's code signs nobody in.
 *
 * Whose account it is: the one this Google account was tied to before; else the one with its email,
 * when the address is Google's own (gmail.com), which never passes to someone else. Google also lets
 * people sign up with an address from elsewhere, checked once, maybe years ago, and a company hands
 * its addresses on: for those, a code to the mailbox first, as for anyone, the first time.
 *
 * An account has one Google account at most, and a Google account opens one account: neither is moved
 * to another quietly.
 *
 * Plain functions on the hub's SQL (tests/google-in.test.ts).
 */
import { sha256, b64url, type Sql } from "./handoffCodes";

/** what 随便 heard from Google (its id token, checked there) */
export type Claims = { sub: string; email: string; verified: boolean; name?: string };
/** `sure`: the address is Google's own, and Google says it's theirs */
export type Google = { sub: string; email: string; sure: boolean; name: string };

const TTL = 2 * 60_000;
/** a tie waiting for the mailbox's own code lives as long as those codes do */
const TIE_TTL = 15 * 60_000;
export const NONCE = /^[A-Za-z0-9_-]{20,64}$/;
const CODE = /^[A-Za-z0-9_-]{43}$/;
const SUB = /^[0-9]{5,40}$/;
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[^\s@<>".]{2,24}$/;

export function googleTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS google_ids (sub TEXT PRIMARY KEY, user_id TEXT NOT NULL, at INTEGER NOT NULL)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS google_ids_user ON google_ids (user_id)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS google_codes (hash TEXT PRIMARY KEY, nonce TEXT NOT NULL, sub TEXT NOT NULL, email TEXT NOT NULL, sure INTEGER NOT NULL, name TEXT NOT NULL, expires INTEGER NOT NULL)`);
}

/** Google's word about an address counts when the mailbox is Google's own. */
export function read(c: unknown): Google | null {
  const x = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
  const email = typeof x.email === "string" ? x.email.trim().toLowerCase() : "";
  if (typeof x.sub !== "string" || !SUB.test(x.sub) || !EMAIL.test(email)) return null;
  const sure = x.verified === true && email.endsWith("@gmail.com");
  return { sub: x.sub, email, sure, name: (typeof x.name === "string" ? x.name : "").replace(/[\p{C}<>]/gu, "").trim().slice(0, 20) };
}

async function put(sql: Sql, g: Google, nonce: string, ttl: number, now: number): Promise<string> {
  const code = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await sha256(code);
  sql.exec(`DELETE FROM google_codes WHERE expires < ?`, now);
  sql.exec(`INSERT INTO google_codes (hash, nonce, sub, email, sure, name, expires) VALUES (?, ?, ?, ?, ?, ?, ?)`, hash, nonce, g.sub, g.email, g.sure ? 1 : 0, g.name, now + ttl);
  return code;
}

/** 随便's Worker: a code for who Google says it is, for the page that set out with this nonce. */
export async function giveCode(sql: Sql, claims: unknown, nonce: unknown, now = Date.now()): Promise<string | null> {
  const g = read(claims);
  if (!g || typeof nonce !== "string" || !NONCE.test(nonce)) return null;
  return put(sql, g, nonce, TTL, now);
}

/** A code's fingerprint, worked out ahead so that taking it (`take`) waits for nothing. "": not a code. */
export const printOf = async (code: unknown): Promise<string> => (typeof code === "string" && CODE.test(code) ? sha256(code) : "");
/** A code brought back: who it is, or null. Whatever the answer, it's spent. */
export function take(sql: Sql, hash: string, nonce: unknown, now = Date.now()): Google | null {
  if (!hash || typeof nonce !== "string") return null;
  const r = sql.exec(`DELETE FROM google_codes WHERE hash = ? RETURNING nonce, sub, email, sure, name, expires`, hash).toArray()[0];
  if (!r || Number(r.expires) < now || String(r.nonce) !== nonce) return null;
  return { sub: String(r.sub), email: String(r.email), sure: Number(r.sure) === 1, name: String(r.name) };
}

/** Kept while the mailbox is checked: tied to the account once its code is typed back. */
export const TIE = "tie";
export const waitForMail = (sql: Sql, g: Google, now = Date.now()): Promise<string> => put(sql, g, TIE, TIE_TTL, now);

/** the account this Google account is tied to */
export const tiedTo = (sql: Sql, sub: string): string | null => {
  const r = sql.exec(`SELECT user_id FROM google_ids WHERE sub = ?`, sub).toArray()[0];
  return r ? String(r.user_id) : null;
};
/** the Google account tied to this account */
export const tieOf = (sql: Sql, uid: string): string | null => {
  const r = sql.exec(`SELECT sub FROM google_ids WHERE user_id = ?`, uid).toArray()[0];
  return r ? String(r.sub) : null;
};
/**
 * Tied from now on: this Google account opens that account, whatever address it carries later, and the
 * one tied before it no longer does. One that opens another account stays with that one (false).
 */
export function tie(sql: Sql, sub: string, uid: string, now = Date.now()): boolean {
  const to = tiedTo(sql, sub);
  if (to && to !== uid) return false;
  if (to) return true;
  untie(sql, uid);
  sql.exec(`INSERT INTO google_ids (sub, user_id, at) VALUES (?, ?, ?)`, sub, uid, now);
  return true;
}
/** The account moved to another address, signed its other phones out, or is gone: no Google account opens it by an old tie. */
export const untie = (sql: Sql, uid: string) => void sql.exec(`DELETE FROM google_ids WHERE user_id = ?`, uid);
