/**
 * Where an account is used from (Steve, Jan 2, 2027: 「我点一下members 应该能看到所有member的信息，并且我也可以拉黑，查看他们的ip，具体的
 * profile，登录信息地点等」). One line for every kind of phone and network an account is signed in on: the phone and the browser, the
 * network address, the city Cloudflare makes of it, when it was first and last used there, and how it signed in. The owner reads it
 * in the back office (/admin/user); everybody reads their own under 账号与安全 (/me/seen). Nobody who isn't signed in is in here.
 *
 * Kept for 90 days after it was last used, as the privacy page says (src/account/LegalPage.tsx), the forty latest an account, and
 * gone with the account. Of an IPv6 address only the network is kept (`networkOf`, guard.ts): the rest is the phone's own.
 *
 * Plain functions on the hub's SQL (tests/seen-from.test.ts runs them on Node's SQLite).
 */
import type { Sql } from "./handoffCodes";

/** a line is kept this long after it was last used */
export const SEEN_KEPT = 90 * 24 * 3600_000;
/** and this many an account: a phone on mobile data gets a new address every few days */
const SEEN_MOST = 40;
/** the same phone in the same place is written down again after this long */
export const SEEN_EVERY = 15 * 60_000;

/** How somebody signed in there: with a code from their mailbox, with Google, or by signing up. */
export type How = "code" | "google" | "signup";
export type From = { phone: string; city: string; region: string; country: string };
export type Seen = From & { net: string; first: number; last: number; how: How | ""; signed: number };

/** What kind of phone or computer, and which browser, in their own words ("iPhone", "Safari"). An iPad says it's a Mac. */
export function handsetOf(ua: string): { on: string; by: string } {
  const on = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "";
  const by = /MicroMessenger/.test(ua) ? "WeChat" : /Edg(e|A|iOS)?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
  return { on, by };
}

/**
 * Where a request comes from, as far as Cloudflare and the browser say. Null when it isn't a browser that asks: 两清, 随便 and the
 * other apps' servers ask who somebody is for them (/api/me, with their session and nothing else), and where a server stands is
 * not where they are.
 */
export function fromOf(req: Request): From | null {
  const ua = req.headers.get("User-Agent") ?? "";
  if (!ua || req.headers.has("CF-Worker")) return null;
  const cf = (req as { cf?: Record<string, unknown> }).cf ?? {};
  const word = (x: unknown, most: number) => (typeof x === "string" ? x.slice(0, most) : "");
  const { on, by } = handsetOf(ua);
  // (XX: Cloudflare doesn't know)
  const country = word(cf.country, 2);
  // ("Burnaby, BC": a province or a state goes by its letters, anywhere else by its name)
  const region = (/^(CA|US)$/.test(country) && word(cf.regionCode, 3)) || word(cf.region, 60);
  return { phone: [on, by].filter(Boolean).join(" · "), city: word(cf.city, 60), region, country: country === "XX" ? "" : country };
}

export function seenTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS seen_from (user_id TEXT NOT NULL, net TEXT NOT NULL, phone TEXT NOT NULL, city TEXT NOT NULL, region TEXT NOT NULL, country TEXT NOT NULL,
    first_at INTEGER NOT NULL, last_at INTEGER NOT NULL, how TEXT NOT NULL DEFAULT '', signed_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, net, phone))`);
  sql.exec(`CREATE INDEX IF NOT EXISTS seen_from_last ON seen_from (last_at)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS seen_from_net ON seen_from (net)`);
}

/** This account is used from here now (`how`: it has just signed in). */
export function noteSeen(sql: Sql, uid: string, net: string, from: From, how: How | "" = "", now = Date.now()) {
  if (!net) return;
  sql.exec(
    `INSERT INTO seen_from (user_id, net, phone, city, region, country, first_at, last_at, how, signed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, net, phone) DO UPDATE SET last_at = excluded.last_at,
       city = CASE WHEN excluded.country = '' THEN city ELSE excluded.city END, region = CASE WHEN excluded.country = '' THEN region ELSE excluded.region END,
       country = CASE WHEN excluded.country = '' THEN country ELSE excluded.country END,
       how = CASE WHEN excluded.how = '' THEN how ELSE excluded.how END, signed_at = MAX(signed_at, excluded.signed_at)`,
    uid,
    net,
    from.phone,
    from.city,
    from.region,
    from.country,
    now,
    now,
    how,
    how ? now : 0,
  );
  sweepSeen(sql, now);
  sql.exec(`DELETE FROM seen_from WHERE user_id = ? AND (net, phone) NOT IN (SELECT net, phone FROM seen_from WHERE user_id = ? ORDER BY last_at DESC LIMIT ${SEEN_MOST})`, uid, uid);
}

/** What is past its 90 days goes. */
export const sweepSeen = (sql: Sql, now = Date.now()) => void sql.exec(`DELETE FROM seen_from WHERE last_at < ?`, now - SEEN_KEPT);

const asSeen = (r: Record<string, unknown>): Seen => ({
  net: String(r.net),
  phone: String(r.phone),
  city: String(r.city),
  region: String(r.region),
  country: String(r.country),
  first: Number(r.first_at),
  last: Number(r.last_at),
  how: String(r.how) as Seen["how"],
  signed: Number(r.signed_at),
});

/** Where an account was used in the last 90 days, the latest first. */
export const seenOf = (sql: Sql, uid: string, now = Date.now()): Seen[] => sql.exec(`SELECT * FROM seen_from WHERE user_id = ? AND last_at >= ? ORDER BY last_at DESC`, uid, now - SEEN_KEPT).toArray().map(asSeen);

/** How many other accounts were used from the same network (the owner's only: a home's Wi-Fi, or one person with two accounts). */
export const othersOn = (sql: Sql, uid: string, net: string, now = Date.now()): number =>
  Number(sql.exec(`SELECT COUNT(DISTINCT user_id) AS n FROM seen_from WHERE net = ? AND user_id != ? AND last_at >= ?`, net, uid, now - SEEN_KEPT).toArray()[0]?.n ?? 0);

/** The city and country it was last used from, for a line in a list; "" when nobody knows. */
export function lastPlace(sql: Sql, uid: string, now = Date.now()): { city: string; country: string } | null {
  const r = sql.exec(`SELECT city, region, country FROM seen_from WHERE user_id = ? AND last_at >= ? AND country != '' ORDER BY last_at DESC LIMIT 1`, uid, now - SEEN_KEPT).toArray()[0];
  return r ? { city: String(r.city || r.region), country: String(r.country) } : null;
}

/** What somebody typed in the back office's search box, when it's a network address or the start of one: as it's kept here. */
export const netTyped = (q: string): string => (/^\d{1,3}\.[\d.]{0,11}$/.test(q) || (/^[0-9a-f:]{3,39}(\/64)?$/i.test(q) && q.includes(":")) ? q.toLowerCase().replace(/::?(\/64)?$/, "") : "");
