// 一样的只算一次 (2027-01-01): home reads hundreds of rows of the database to be put together, thousands once there are many shops,
// and is the same for everybody. So it's worked out once and kept (migrations/0111_standing.sql), and whoever opens it next
// is given that: one trip and a handful of rows. It's worked out again once anything at any shop has changed (past.ts counts
// that), and every two minutes at the most, for what the clock alone changes: a sale that ends, a table that's free again.
import { revOfAccount } from "./past";

/** Nothing's given that is older than this, whatever hasn't changed. */
export const STANDS_MS = 2 * 60_000;
/** Whoever works one out again has this long to; the others are given the last one meanwhile. */
const BUSY_MS = 5_000;

type Row = { rev: string; at: number; body: string };

/**
 * `name`'s answer: the one that stands, or a new one (`work`). `build`: this release's own id, as the next may put it together
 * another way; `most`: how old it may get. A database that doesn't take it in is no trouble to whoever asked: it's worked out
 * for them, as if nothing were ever kept.
 */
export async function stands<T extends object>(db: D1Database, name: string, now: number, build: string, work: () => Promise<T>, most = STANDS_MS): Promise<T> {
  const [count, row] = await Promise.all([
    revOfAccount(db, "", true),
    db.prepare("SELECT rev, at, body FROM standing WHERE name = ?").bind(name).first<Row>(),
  ]);
  const asOf = `${build} ${count}`;
  const had = row && bodyOf<T>(row.body);
  if (had && row.rev === asOf && now - row.at < most) return had;
  // (however many ask at the moment it grows old, one of them works it out. One from another release is nobody's)
  if (had && row.rev.startsWith(`${build} `) && !(await mine(db, name, row, now))) return had;
  const made = await work();
  await db
    .prepare("INSERT INTO standing (name, rev, at, body) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (name) DO UPDATE SET rev = excluded.rev, at = excluded.at, busy = 0, body = excluded.body")
    .bind(name, asOf, now, JSON.stringify(made))
    .run()
    .catch((e) => console.error(JSON.stringify({ standing: name, why: String(e) })));
  return made;
}

const mine = async (db: D1Database, name: string, { rev, at }: Row, now: number): Promise<boolean> =>
  (await db.prepare("UPDATE standing SET busy = ?2 WHERE name = ?1 AND rev = ?3 AND at = ?4 AND busy < ?5").bind(name, now, rev, at, now - BUSY_MS).run()).meta.changes > 0;

const bodyOf = <T extends object>(body: string): T | null => {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" ? (value as T) : null;
  } catch {
    return null;
  }
};

/** What it's made from has changed in a way the shops' own count doesn't say: whoever asks for it next has it worked out again. */
export const anew = async (db: D1Database, name: string): Promise<void> => void (await db.prepare("UPDATE standing SET at = 0 WHERE name = ?").bind(name).run());

/** …those nobody has asked for in a day (a page of the list that's no longer that long). */
export const expireStanding = (db: D1Database, now: number) => db.prepare("DELETE FROM standing WHERE at < ?").bind(now - 86_400_000).run();
