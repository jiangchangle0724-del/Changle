/**
 * Signing in, guarded (Dec 22, 2026). The hub's quick limits (`allow`, hub.ts) live in its memory, and
 * it forgets that within minutes of the last request: a script only had to wait it out. What keeps a
 * stranger from guessing a code is counted here, in the database, until its time is up:
 *
 *   - codes to one address: six an hour, fifteen a day; and as many again for the phones its account
 *     knows, counted apart, so nobody can use up hers by asking for codes to her address
 *   - codes typed wrong for one address, by phones it doesn't know: twenty a day. Then only the phones
 *     it knows get in till tomorrow, so guessing gets nowhere and doesn't shut her out
 *   - from one network, phones that aren't known: sixty codes and a hundred and fifty tries an hour
 *     (thirty guests signing up at one party, twice over)
 *   - codes to addresses with no account yet: sixty a day (Resend's free day is a hundred mails for the
 *     whole site; whoever has an account can always sign in with what's left)
 *
 * A phone an account has signed in on holds a cookie only this server reads (index.ts, PHONE_COOKIE);
 * its fingerprint is kept here with the account, and goes when the account does.
 *
 * Plain functions on the hub's SQL (tests/sign-gates.test.ts runs them on Node's SQLite).
 */
import type { Sql } from "./handoffCodes";

const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** a phone not signed in on for this long is a stranger again */
export const PHONE_KEPT = 400 * DAY;
/** how many phones an account is known on: the oldest goes for a new one */
const PHONES_MAX = 12;

export const GATES = {
  /** codes to one address: asked for by anyone, and by a phone its account knows */
  code: { max: 6, ms: HOUR },
  codeDay: { max: 15, ms: DAY },
  own: { max: 6, ms: HOUR },
  ownDay: { max: 15, ms: DAY },
  /** codes asked for, and codes typed, from one network */
  net: { max: 60, ms: HOUR },
  tries: { max: 150, ms: HOUR },
  /** wrong codes for one address, from phones it doesn't know */
  wrong: { max: 20, ms: DAY },
  /** codes to addresses with no account */
  strangers: { max: 60, ms: DAY },
} as const;
export type Gate = keyof typeof GATES;

export function gateTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS gates (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS gates_until ON gates (until)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS phones (user_id TEXT NOT NULL, hash TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, hash))`);
}

const row = (sql: Sql, k: string, now: number) => sql.exec(`SELECT n, until FROM gates WHERE k = ? AND until > ?`, k, now).toArray()[0];

/** Whether this gate is shut for `who`, without counting this one. */
export function shut(sql: Sql, gate: Gate, who: string, now = Date.now()): boolean {
  return Number(row(sql, `${gate}:${who}`, now)?.n ?? 0) >= GATES[gate].max;
}

/** When a gate opens again for `who` (now, if it's open). */
export function opensAt(sql: Sql, gate: Gate, who: string, now = Date.now()): number {
  return Number(row(sql, `${gate}:${who}`, now)?.until ?? now);
}

/** One more through a gate: false, and nothing counted, when it's shut. */
export function pass(sql: Sql, gate: Gate, who: string, now = Date.now()): boolean {
  const k = `${gate}:${who}`;
  const g = row(sql, k, now);
  if (g) {
    if (Number(g.n) >= GATES[gate].max) return false;
    sql.exec(`UPDATE gates SET n = n + 1 WHERE k = ?`, k);
    return true;
  }
  // (a new count starts as the old ones are swept, so an address is kept no longer than it's counted)
  sql.exec(`DELETE FROM gates WHERE until <= ?`, now);
  sql.exec(`INSERT INTO gates (k, n, until) VALUES (?, 1, ?)`, k, now + GATES[gate].ms);
  return true;
}

/** This account has signed in on the phone holding this cookie (`hash`: its fingerprint). */
export function knowPhone(sql: Sql, id: string, hash: string, now = Date.now()) {
  if (!hash) return;
  sql.exec(`INSERT INTO phones (user_id, hash, at) VALUES (?, ?, ?) ON CONFLICT(user_id, hash) DO UPDATE SET at = excluded.at`, id, hash, now);
  sql.exec(`DELETE FROM phones WHERE at < ?`, now - PHONE_KEPT);
  sql.exec(`DELETE FROM phones WHERE user_id = ? AND hash NOT IN (SELECT hash FROM phones WHERE user_id = ? ORDER BY at DESC LIMIT ${PHONES_MAX})`, id, id);
}

export function knowsPhone(sql: Sql, id: string, hash: string, now = Date.now()): boolean {
  return !!hash && sql.exec(`SELECT 1 AS x FROM phones WHERE user_id = ? AND hash = ? AND at > ?`, id, hash, now - PHONE_KEPT).toArray().length > 0;
}

/** Signed out everywhere, moved to another address, or deleted: no phone is known any more, but `keep`. */
export function forgetPhones(sql: Sql, id: string, keep = "") {
  sql.exec(`DELETE FROM phones WHERE user_id = ? AND hash != ?`, id, keep);
}
