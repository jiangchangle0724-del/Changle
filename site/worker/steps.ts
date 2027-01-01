/**
 * 打碟 · 教她踩拍子 (Dec 31): where each song's beats fall, as the tables that played it tapped them (src/shared/dj/step.ts), kept for every table that
 * plays it after. A video, its tempo and a place in it, and how many tables agree; nothing about who, where or when it was played.
 */
import { agree, okStep, VIDEO, type Step } from "../src/shared/dj/step";

/** songs kept; the ones tapped longest ago go first */
const MOST = 20_000;

export function stepSchema(sql: SqlStorage) {
  sql.exec(`CREATE TABLE IF NOT EXISTS steps (video TEXT PRIMARY KEY, bpm REAL NOT NULL, first INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL)`);
}

export function readStep(sql: SqlStorage, video: string): (Step & { n: number }) | null {
  if (!VIDEO.test(video)) return null;
  const r = sql.exec(`SELECT bpm, first, n FROM steps WHERE video = ?`, video).toArray()[0];
  const step = r ? okStep(r.bpm, r.first) : null;
  return step ? { ...step, n: Number(r.n) } : null;
}

/** A table's taps, in with the others'. Whether they were a step at all. */
export function keepStep(sql: SqlStorage, b: Record<string, unknown>, now: number): boolean {
  const step = okStep(b.bpm, b.first);
  if (!step || typeof b.v !== "string" || !VIDEO.test(b.v)) return false;
  const all = agree(readStep(sql, b.v), step);
  sql.exec(`INSERT OR REPLACE INTO steps (video, bpm, first, n, at) VALUES (?, ?, ?, ?, ?)`, b.v, all.bpm, all.first, all.n, now);
  if (Number(sql.exec(`SELECT COUNT(*) AS n FROM steps`).one().n) > MOST) sql.exec(`DELETE FROM steps WHERE video IN (SELECT video FROM steps ORDER BY at LIMIT 200)`);
  return true;
}
