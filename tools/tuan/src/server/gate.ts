// Daily allowances: so many orders from one network, so many wrong tries at one order. A network is
// told apart by its address, kept only as a fingerprint. Counts live in the `gates` table, one row a
// key a day (the day in Vancouver), and are dropped two days later.
import { networkOf as addressOf } from "../../../../site/worker/guard";
import { ORDER_RE } from "../engine/ids";
import { vancouverDay } from "../engine/time";
import { along } from "./together";

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The network a request came from, as a fingerprint (an IPv6 home by its first half: the rest of the address is all its own). */
export const networkOf = async (req: Request): Promise<string> => (await sha256(`tuan:${addressOf(req.headers.get("cf-connecting-ip")) || "local"}`)).slice(0, 32);

/** How many times `key` was used today. */
export async function used(db: D1Database, key: string, now: number): Promise<number> {
  const row = await db.prepare("SELECT used FROM gates WHERE key = ? AND day = ?").bind(key, vancouverDay(now)).first<{ used: number }>();
  return row?.used ?? 0;
}

/** One more use of `key` today; answers how many that makes. */
export async function bump(db: D1Database, key: string, now: number): Promise<number> {
  const day = vancouverDay(now);
  const row = await db.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, 1) ON CONFLICT (key, day) DO UPDATE SET used = used + 1 RETURNING used").bind(key, day).first<{ used: number }>();
  const count = row?.used ?? 1;
  // a key's first use of the day sweeps out the days nobody needs any more
  if (count === 1) await sweep(db, now);
  return count;
}
const sweep = (db: D1Database, now: number) => db.prepare("DELETE FROM gates WHERE day < ?").bind(vancouverDay(now - 2 * 86_400_000)).run();
/** One more use of `key` today where there's one left of `most`, in one step: false, and nothing is counted, where there's none. */
export async function take(db: D1Database, key: string, most: number, now: number): Promise<boolean> {
  const row = await db.prepare("INSERT INTO gates (key, day, used) VALUES (?1, ?2, 1) ON CONFLICT (key, day) DO UPDATE SET used = used + 1 WHERE used < ?3 RETURNING used").bind(key, vancouverDay(now), most).first<{ used: number }>();
  if (row?.used === 1) await sweep(db, now);
  return row !== null;
}
/** One of those given back: it was counted before it was looked at, and it turned out to be none. */
export async function giveBack(db: D1Database, key: string, now: number): Promise<void> {
  await db.prepare("UPDATE gates SET used = MAX(0, used - 1) WHERE key = ? AND day = ?").bind(key, vancouverDay(now)).run();
}

/** What opens with its code and the last four digits of its number, and where each keeps that number. (`presents`: whoever took a gift has its order by their own.) */
const HELD = { orders: ["orders", "phone"], bookings: ["bookings", "phone"], line: ["line", "phone"], customs: ["customs", "phone"], presents: ["orders", "json_extract(present, '$.phone')"] } as const;

/** The key a code's wrong tries are counted under. */
export const tailKey = (code: string): string => `tail:${code}`;

/**
 * Somebody opens one of these, or several (我的): each by its code and the last four digits of its number. The wrong ones
 * are counted, for the network they come from and for the code they're aimed at (one that was never given out as well),
 * in the same step as they're looked up, so that however many come at the same moment, each is counted before the next
 * is looked at. Answers how many wrong ones there had been today before these, by key; a network that's had its day's
 * worth (`most`) isn't counted any further. Whether they're right is for the caller to say, by what it read.
 *
 * The same one again today isn't another guess, and isn't counted again: a phone that remembers an order that's gone, or
 * one under a number that was changed since, asks for it each time home or 我的 opens, and would shut its whole home out.
 */
export async function tried(db: D1Database, held: keyof typeof HELD, network: string, tries: Iterable<readonly [code: string, tail: string]>, most: number, now: number): Promise<ReadonlyMap<string, number>> {
  const [table, phone] = HELD[held];
  const day = vancouverDay(now);
  // (each under a name of its own, which says neither its code nor its digits)
  const all = await Promise.all([...tries].map(async ([code, tail]) => [ORDER_RE.test(code) ? code : "", tail, `guess:${(await sha256(`${network} ${held} ${code} ${tail}`)).slice(0, 32)}`]));
  const [asked, code, tail, name] = [JSON.stringify(all), "json_extract(t.value, '$[0]')", "json_extract(t.value, '$[1]')", "json_extract(t.value, '$[2]')"];
  const wrong = `FROM json_each(?1) AS t WHERE NOT EXISTS (SELECT 1 FROM ${table} WHERE code = ${code} AND length(${phone}) >= 4 AND substr(${phone}, -4) = ${tail})
    AND NOT EXISTS (SELECT 1 FROM gates WHERE key = ${name} AND day = ?2)`;
  const left = "(SELECT COALESCE(MAX(used), 0) FROM gates WHERE key = ?3 AND day = ?2) < ?4";
  const [before, , counted] = await along(db, [
    db.prepare("SELECT key, used FROM gates WHERE key IN (SELECT value FROM json_each(?1)) AND day = ?2").bind(JSON.stringify([network, ...all.map(([code]) => tailKey(code))]), day),
    db.prepare(`INSERT INTO gates (key, day, used) SELECT 'tail:' || ${code}, ?2, 1 ${wrong} AND ${code} != '' AND ${left} ON CONFLICT (key, day) DO UPDATE SET used = used + 1`).bind(asked, day, network, most),
    db
      .prepare(`INSERT INTO gates (key, day, used) SELECT ?3, ?2, n FROM (SELECT COUNT(*) AS n ${wrong}) WHERE n > 0 ON CONFLICT (key, day) DO UPDATE SET used = used + excluded.used WHERE used < ?4`)
      .bind(asked, day, network, most),
    db.prepare(`INSERT INTO gates (key, day, used) SELECT ${name}, ?2, 1 ${wrong} AND ${left} ON CONFLICT (key, day) DO NOTHING`).bind(asked, day, network, most),
  ]);
  const had = new Map((before.results as { key: string; used: number }[]).map((row) => [row.key, row.used]));
  // (as `bump`: the first of the day sweeps)
  if (!had.has(network) && counted.meta.changes) await sweep(db, now);
  return had;
}
