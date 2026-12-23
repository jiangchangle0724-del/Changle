/**
 * Handoff codes (MoneyLens ARCH-3, docs/moneylens/accounts-requests.md): how a signed-in account
 * here reaches an app on its own domain (money.changle.ca) without its session token ever going
 * there. The main site asks for a code (`POST /api/handoff`, this account's session), sends the
 * browser on with it after a `#`, and the app trades it, server to server, through the `Handoff`
 * door (handoff.ts) for the account's id.
 *
 * A code is 256 random bits, good for 60 seconds and once, for one audience. Only its SHA-256 is
 * kept, with the account, the audience and the app's nonce (the app's own cookie, checked when it
 * trades the code, so nobody can slip their own code into someone else's browser). Five codes a
 * minute and 100 a day per account, for each app on its own. A banned account has no session, so it
 * gets none; one banned while its code waits can't trade it, and signing out, being kicked or deleted
 * drops any waiting.
 * Which apps an account has used (a code traded) is noted, so a deleted account's are told even
 * before their binding is in place (goneNotices.ts); an app that keeps nothing of an account isn't.
 *
 * Passes: a tool on its own address that only wants Claude for a member (tool.ts) doesn't need to
 * know who that is. Its code can only be traded for a pass, which says whose it is to nobody but us:
 * 256 random bits, good for a day and only at the `Tool` door, kept in the tool's own cookie. Here,
 * as with a code, only its SHA-256 is. Signing out drops an account's passes along with its codes.
 *
 * Plain functions on the hub's SQL, so tests/handoff.test.ts can run them on Node's SQLite.
 */

/** the tools that get a pass for a code: they ask Claude for a member, and keep nothing of the account */
export const PASSED = ["jian"] as const;
/** the apps a code can be for */
export const AUDIENCES = ["moneylens", ...PASSED] as const;
/** the name in the "account gone" notices (goneNotices.ts, hub.ts tellGone) of each app that keeps something of an account */
const NOTICE_APP: Readonly<Record<string, string | undefined>> = { moneylens: "money" };
export const CODE_TTL = 60_000;
export const PASS_TTL = 86_400_000;
export const PER_MINUTE = 5;
export const PER_DAY = 100;
/** what the app's nonce may look like */
export const NONCE = /^[A-Za-z0-9_-]{20,64}$/;
/** a code, or a pass: 32 bytes, base64url without padding */
const CODE = /^[A-Za-z0-9_-]{43}$/;
/** an account id (hub.ts randomId: "u" and lower-case letters and digits) */
export const ACCOUNT = /^u[a-z0-9]{6,24}$/;

type Value = string | number | null;
/** the part of a Durable Object's SQL these use (Node's SQLite is wrapped to match in the test) */
export type Sql = { exec(query: string, ...args: Value[]): { toArray(): Record<string, unknown>[] } };

export function handoffTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS handoffs (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, aud TEXT NOT NULL, nonce TEXT NOT NULL, expires INTEGER NOT NULL)`);
  // when each code was given and for which app, for the limits (kept a day; a code traded is gone from handoffs, not from here)
  sql.exec(`CREATE TABLE IF NOT EXISTS handoffs_given (user_id TEXT NOT NULL, at INTEGER NOT NULL)`);
  // (MoneyLens was the only one until 2026-12-23)
  if (!sql.exec(`PRAGMA table_info(handoffs_given)`).toArray().some((r) => r.name === "aud")) sql.exec(`ALTER TABLE handoffs_given ADD COLUMN aud TEXT NOT NULL DEFAULT 'moneylens'`);
  sql.exec(`CREATE INDEX IF NOT EXISTS handoffs_given_by ON handoffs_given (user_id, at)`);
  // the apps an account has used (a code traded), so they hear when it's deleted
  sql.exec(`CREATE TABLE IF NOT EXISTS handoff_apps (user_id TEXT NOT NULL, aud TEXT NOT NULL, PRIMARY KEY (user_id, aud))`);
  sql.exec(`CREATE TABLE IF NOT EXISTS passes (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL)`);
}

/**
 * An account signed out, kicked or deleted: its waiting codes and its passes go (and, deleted, the
 * rest it left here). Gives the apps it had used, by their notice names, for the "gone" notices.
 */
export function forgetHandoffs(sql: Sql, id: string, deleted: boolean): string[] {
  sql.exec(`DELETE FROM handoffs WHERE user_id = ?`, id);
  sql.exec(`DELETE FROM passes WHERE user_id = ?`, id);
  if (!deleted) return [];
  const used = appsUsed(sql, id);
  sql.exec(`DELETE FROM handoff_apps WHERE user_id = ?`, id);
  sql.exec(`DELETE FROM handoffs_given WHERE user_id = ?`, id);
  return used;
}

/** the apps this account has used (a code traded), by their notice names */
export function appsUsed(sql: Sql, id: string): string[] {
  const rows = sql.exec(`SELECT aud FROM handoff_apps WHERE user_id = ?`, id).toArray();
  return rows.flatMap((r) => NOTICE_APP[String(r.aud)] ?? []);
}

export function b64url(b: Uint8Array) {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256(s: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}

/** 256 random bits to hand out, and what is kept of them */
async function newSecret() {
  const secret = b64url(crypto.getRandomValues(new Uint8Array(32)));
  return { secret, hash: await sha256(secret) };
}

/**
 * `POST /handoff`, body `{ aud, nonce }`: a code for the signed-in account `me` (null: 401). The
 * reply is what the hub sends back: `{ code }`, or `{ error }` with 400 (aud, nonce) or 429. With a
 * 429 from an app that keeps something of the account, `until`: when it may ask again (the hub tells
 * MoneyLens it's kept out till then). `still`: is that phone signed in even now?
 */
export async function giveHandoff(sql: Sql, me: { id: string } | null, body: unknown, now = Date.now(), still = () => true): Promise<{ status: number; json: unknown; until?: number }> {
  if (!me) return { status: 401, json: { error: "signin" } };
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof b.aud !== "string" || !(AUDIENCES as readonly string[]).includes(b.aud)) return { status: 400, json: { error: "aud" } };
  if (typeof b.nonce !== "string" || !NONCE.test(b.nonce)) return { status: 400, json: { error: "nonce" } };
  const { aud, nonce } = b;
  const { secret: code, hash } = await newSecret();
  // from here on nothing waits, so two requests can't both slip under the limit, and nobody signs out with a code on its way
  if (!still()) return { status: 401, json: { error: "signin" } };
  sql.exec(`DELETE FROM handoffs WHERE expires < ?`, now);
  sql.exec(`DELETE FROM handoffs_given WHERE at < ?`, now - 86_400_000);
  const count = (since: number) => Number(sql.exec(`SELECT COUNT(*) AS n FROM handoffs_given WHERE user_id = ? AND aud = ? AND at > ?`, me.id, aud, since).toArray()[0]?.n ?? 0);
  // (over a limit, it may ask again once the code that keeps it there, the nth newest, leaves the window)
  const again = (window: number, n: number) => {
    const at = sql.exec(`SELECT at FROM handoffs_given WHERE user_id = ? AND aud = ? AND at > ? ORDER BY at DESC LIMIT 1 OFFSET ?`, me.id, aud, now - window, n - 1).toArray()[0]?.at;
    return at == null ? now : Number(at) + window;
  };
  const minute = count(now - 60_000) >= PER_MINUTE;
  const day = count(now - 86_400_000) >= PER_DAY;
  if (minute || day) {
    const until = Math.max(minute ? again(60_000, PER_MINUTE) : now, day ? again(86_400_000, PER_DAY) : now);
    return { status: 429, json: { error: "slow-down" }, ...(NOTICE_APP[aud] ? { until } : {}) };
  }
  sql.exec(`INSERT INTO handoffs (hash, user_id, aud, nonce, expires) VALUES (?, ?, ?, ?, ?)`, hash, me.id, aud, nonce, now + CODE_TTL);
  sql.exec(`INSERT INTO handoffs_given (user_id, at, aud) VALUES (?, ?, ?)`, me.id, now, aud);
  return { status: 200, json: { code } };
}

type Account = (id: string) => { banned: boolean; master: boolean } | null;
type Traded = { id: string; master: boolean; nonce: string };

/**
 * A code traded by the app it was for: the account, or null (no such code, used, expired, for
 * another app, or the account gone or banned). A tool that gets passes is never told an account.
 */
export async function redeemHandoff(sql: Sql, code: unknown, aud: unknown, account: Account, now = Date.now()): Promise<Traded | null> {
  const got = await spend(sql, code, aud, account, now);
  return (PASSED as readonly unknown[]).includes(aud) ? null : got;
}

/** Whatever the answer, the code is spent: looked up and deleted with nothing waiting in between, so a second try is always null. */
async function spend(sql: Sql, code: unknown, aud: unknown, account: Account, now: number): Promise<Traded | null> {
  if (typeof code !== "string" || !CODE.test(code) || typeof aud !== "string") return null;
  const hash = await sha256(code);
  const row = sql.exec(`SELECT user_id, aud, nonce, expires FROM handoffs WHERE hash = ?`, hash).toArray()[0];
  if (!row) return null;
  sql.exec(`DELETE FROM handoffs WHERE hash = ?`, hash);
  if (Number(row.expires) < now || row.aud !== aud) return null;
  const id = String(row.user_id);
  const u = account(id);
  if (!u || u.banned) return null;
  if (NOTICE_APP[aud]) sql.exec(`INSERT OR IGNORE INTO handoff_apps (user_id, aud) VALUES (?, ?)`, id, aud);
  return { id, master: u.master, nonce: String(row.nonce) };
}

/**
 * A code traded for a pass, for a tool on the list. "signin": the code is no good (as with
 * redeemHandoff, or the nonce isn't the one it was asked with). "limit": `may` says no to that account.
 */
export async function passFor(
  sql: Sql,
  g: { code: string; nonce: string; tool: string },
  account: Account,
  may: (who: { id: string; master: boolean }) => boolean,
  now = Date.now(),
): Promise<{ pass: string; until: number } | { off: "signin" | "limit" }> {
  if (!(PASSED as readonly string[]).includes(g.tool)) return { off: "signin" };
  // (made before the code is traded: after that nothing waits, so nobody signs out in between and leaves a pass behind)
  const { secret: pass, hash } = await newSecret();
  const who = await spend(sql, g.code, g.tool, account, now);
  if (!who || who.nonce !== g.nonce) return { off: "signin" };
  if (!may(who)) return { off: "limit" };
  const until = now + PASS_TTL;
  sql.exec(`DELETE FROM passes WHERE expires < ?`, now);
  sql.exec(`INSERT INTO passes (hash, user_id, expires) VALUES (?, ?, ?)`, hash, who.id, until);
  return { pass, until };
}

/** The account whose pass this is, or null. */
export async function passHolder(sql: Sql, pass: string, now = Date.now()): Promise<string | null> {
  if (!CODE.test(pass)) return null;
  const hash = await sha256(pass);
  const row = sql.exec(`SELECT user_id FROM passes WHERE hash = ? AND expires > ?`, hash, now).toArray()[0];
  return row ? String(row.user_id) : null;
}

/**
 * Which of these accounts are still here (the app's weekly sweep). Anything wrong with the
 * question throws, an id that isn't one included: an answer of "none" would have the app delete
 * everyone's data.
 */
export function accountsThere(sql: Sql, ids: unknown): string[] {
  if (!Array.isArray(ids) || ids.length > 100 || ids.some((x) => typeof x !== "string" || !ACCOUNT.test(x))) throw new Error("exists: up to 100 account ids (u and 6 to 24 lower-case letters or digits)");
  const asked = [...new Set(ids as string[])];
  if (!asked.length) return [];
  const rows = sql.exec(`SELECT id FROM users WHERE id IN (${asked.map(() => "?").join(", ")})`, ...asked).toArray();
  return rows.map((r) => String(r.id));
}
