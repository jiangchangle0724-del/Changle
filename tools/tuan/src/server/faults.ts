// 出错了我们自己知道 (T135, src/engine/faults.ts), kept: a row a fault a day, counted. What a phone tells comes in one at a time;
// what fails on the server and is gone round (a reminder not sent, an answer that never came) waits here till the answer's
// out or the ten minutes' work is done, and is written then.
import type { Fault, FaultSeen } from "../engine/faults";
import { vancouverDay } from "../engine/time";

const DAY = 86_400_000;
/** The different faults written down in a day: past it, only the ones already there are counted on (somebody making them up). */
const A_DAY = 200;
const KEPT_DAYS = 30;
const SHOWN_DAYS = 7;
const SHOWN = 40;

const kindOf = (error: unknown): string => (error instanceof Error ? error.constructor.name || "Error" : "Error");

const waiting: Fault[] = [];
/**
 * Something on the server failed and was gone round: said in Cloudflare's log as ever, and counted with the faults. Of the
 * error, only its kind is kept: its words can hold what somebody sent.
 */
export function missed(what: string, error: unknown = "", log: unknown = error): void {
  console.error("tuan", what, log);
  if (waiting.length < 20) waiting.push({ what: kindOf(error), place: what, page: "server" });
}
/** Any waiting to be written? */
export const anyMissed = (): boolean => waiting.length > 0;
export async function saveMissed(db: D1Database, now: number): Promise<void> {
  const faults = waiting.splice(0);
  if (faults.length) await saveFaults(db, faults, "", now);
}

export async function saveFaults(db: D1Database, faults: readonly Fault[], browser: string, now: number): Promise<void> {
  await db.batch(
    faults.map((one) =>
      db
        .prepare(
          `INSERT INTO faults (day, what, place, page, browser, n, first_at, last_at)
           SELECT ?1, ?2, ?3, ?4, ?5, 1, ?6, ?6
           WHERE (SELECT COUNT(*) FROM faults WHERE day = ?1) < ${A_DAY} OR EXISTS (SELECT 1 FROM faults WHERE day = ?1 AND what = ?2 AND place = ?3 AND page = ?4 AND browser = ?5)
           ON CONFLICT (day, what, place, page, browser) DO UPDATE SET n = n + 1, last_at = excluded.last_at`,
        )
        .bind(vancouverDay(now), one.what, one.place, one.page, browser, now),
    ),
  );
}

/** The last days' faults, one a kind, the latest first. */
export async function faultsOf(db: D1Database, now: number): Promise<FaultSeen[]> {
  const { results } = await db
    .prepare(`SELECT what, place, page, SUM(n) AS n, GROUP_CONCAT(DISTINCT browser) AS browsers, MIN(first_at) AS first_at, MAX(last_at) AS last_at FROM faults WHERE day >= ? GROUP BY what, place, page ORDER BY MAX(last_at) DESC LIMIT ${SHOWN}`)
    .bind(vancouverDay(now - (SHOWN_DAYS - 1) * DAY))
    .all<{ what: string; place: string; page: string; n: number; browsers: string | null; first_at: number; last_at: number }>();
  return results.map((row) => ({ what: row.what, place: row.place, page: row.page, n: row.n, browsers: (row.browsers ?? "").split(",").filter(Boolean), firstAt: row.first_at, lastAt: row.last_at }));
}

export const expireFaults = (db: D1Database, now: number): Promise<unknown> => db.prepare("DELETE FROM faults WHERE day < ?").bind(vancouverDay(now - KEPT_DAYS * DAY)).run();
