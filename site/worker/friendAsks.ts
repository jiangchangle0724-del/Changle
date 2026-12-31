/**
 * Asking somebody to be friends by their email address or phone number (Steve, 2026-12-25).
 *
 * Who has an account is nobody's to know, as when signing in, so asking tells nothing: the answer is the same whether there
 * is one or not, and a request sent this way shows nowhere on the asker's side (not in the friends they wait for, not on that
 * person's page: `ask` in the friends table, `relation` in hub.ts) until it is accepted. Theirs is a request like any other,
 * with which of the two they were found by. It waits thirty days, so somebody who signs up with that address meanwhile finds it there.
 *
 * What is kept of an address is a mark nobody can read back, and what the asker needs to know their own by (`s•••@example.com`).
 * An address asked for again within those thirty days rings nobody twice. Anybody can turn being found this way off (`findable`).
 *
 * Plain functions on the hub's SQL (tests/friend-asks.test.ts).
 */
import { reachOf, telKey, type Reach } from "../src/shared/reach";
import { sha256, type Sql } from "./handoffCodes";

const DAY = 86_400_000;
export const ASK_LASTS = 30 * DAY;
/** how many of them somebody may send in a day, and have waiting */
export const ASKS_A_DAY = 15;
const WAITING = 60;

export function friendAskTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS friend_asks (user_id TEXT NOT NULL, mark TEXT NOT NULL, said TEXT NOT NULL, at INTEGER NOT NULL, heard INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, mark))`);
  sql.exec(`CREATE INDEX IF NOT EXISTS friend_asks_mark ON friend_asks (mark)`);
  const has = (table: string, col: string) => sql.exec(`PRAGMA table_info(${table})`).toArray().some((r) => r.name === col);
  if (!has("friends", "ask")) sql.exec(`ALTER TABLE friends ADD COLUMN ask TEXT NOT NULL DEFAULT ''`);
  if (!has("users", "findable")) sql.exec(`ALTER TABLE users ADD COLUMN findable INTEGER NOT NULL DEFAULT 1`);
  // (their number in the one form two are compared in)
  if (!has("users", "tel")) {
    sql.exec(`ALTER TABLE users ADD COLUMN tel TEXT NOT NULL DEFAULT ''`);
    for (const u of sql.exec(`SELECT id, phone FROM users WHERE phone != ''`).toArray()) sql.exec(`UPDATE users SET tel = ? WHERE id = ?`, telKey(String(u.phone)), String(u.id));
  }
  sql.exec(`CREATE INDEX IF NOT EXISTS users_tel ON users (tel)`);
}

export const markOf = async (pepper: string, { by, key }: Pick<Reach, "by" | "key">) => `${by === "email" ? "e" : "p"}.${await sha256(`${pepper}|ask|${by}|${key}`)}`;
/** Which of the two a request came by, for whoever got it. */
export const cameBy = (ask: string): Reach["by"] | undefined => (ask.startsWith("e.") ? "email" : ask.startsWith("p.") ? "phone" : undefined);

/** What somebody still waits for, by what they typed. */
export const waitingFor = (sql: Sql, me: string, now: number) =>
  sql
    .exec(`SELECT mark, said, at FROM friend_asks WHERE user_id = ? AND at > ? ORDER BY at DESC`, me, now - ASK_LASTS)
    .toArray()
    .map((r) => ({ id: String(r.mark).slice(0, 24), said: String(r.said), at: Number(r.at) }));

/** Writes an asking down. "again": it waits already, and nobody is to hear of it twice. */
export function noteAsk(sql: Sql, me: string, mark: string, said: string, now: number): "new" | "again" | "full" {
  sql.exec(`DELETE FROM friend_asks WHERE at <= ?`, now - ASK_LASTS);
  if (sql.exec(`SELECT 1 FROM friend_asks WHERE user_id = ? AND mark = ?`, me, mark).toArray().length) return "again";
  const n = (since: number) => Number(sql.exec(`SELECT COUNT(*) AS n FROM friend_asks WHERE user_id = ? AND at > ?`, me, since).toArray()[0].n);
  if (n(now - DAY) >= ASKS_A_DAY || n(0) >= WAITING) return "full";
  sql.exec(`INSERT INTO friend_asks (user_id, mark, said, at) VALUES (?, ?, ?, ?)`, me, mark, said, now);
  return "new";
}

/** Taken back: whoever it had reached sees it no more. Who that was. */
export function dropAsk(sql: Sql, me: string, id: string): string[] {
  const reached: string[] = [];
  for (const { mark } of sql.exec(`SELECT mark FROM friend_asks WHERE user_id = ? AND substr(mark, 1, 24) = ?`, me, id).toArray()) {
    for (const r of sql.exec(`SELECT a, b FROM friends WHERE ask = ? AND by = ? AND status = 'pending'`, mark as string, me).toArray()) reached.push(String(r.a === me ? r.b : r.a));
    sql.exec(`DELETE FROM friends WHERE ask = ? AND by = ? AND status = 'pending'`, mark as string, me);
    sql.exec(`DELETE FROM friend_asks WHERE user_id = ? AND mark = ?`, me, mark as string);
  }
  return reached;
}

/** The one account an address or a number leads to, of those that can be found by it. (Two with one number: nobody. It isn't checked whose it is.) */
export function whoIsAt(sql: Sql, { by, key }: Pick<Reach, "by" | "key">): string | undefined {
  const them = sql.exec(`SELECT id FROM users WHERE ${by === "email" ? "email" : "tel"} = ? AND findable = 1 AND banned = 0 LIMIT 2`, key).toArray();
  return them.length === 1 ? String(them[0].id) : undefined;
}

/** Everything that waits for this mark reaches whoever is there now, each asking once (turned down, it stays so). Who asked. */
export function reaches(sql: Sql, uid: string, mark: string, now: number): string[] {
  const from: string[] = [];
  for (const { user_id } of sql.exec(`SELECT user_id FROM friend_asks WHERE mark = ? AND heard = 0 AND at > ? ORDER BY at`, mark, now - ASK_LASTS).toArray()) {
    const asker = String(user_id);
    if (asker === uid || sql.exec(`SELECT 1 FROM blocks WHERE (user_id = ? AND blocked = ?) OR (user_id = ? AND blocked = ?)`, uid, asker, asker, uid).toArray().length) continue;
    const [a, b] = asker < uid ? [asker, uid] : [uid, asker];
    sql.exec(`UPDATE friend_asks SET heard = 1 WHERE user_id = ? AND mark = ?`, asker, mark);
    if (sql.exec(`SELECT 1 FROM friends WHERE a = ? AND b = ?`, a, b).toArray().length) continue;
    sql.exec(`INSERT INTO friends (a, b, status, by, created_at, ask) VALUES (?, ?, 'pending', ?, ?, ?)`, a, b, asker, now, mark);
    from.push(asker);
  }
  return from;
}
export { reachOf, telKey };
