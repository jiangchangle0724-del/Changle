// 告诉温村好物 (T201, src/engine/reports.ts), kept: a row for each, read by the site's owner, gone half a year after it was sent.
import type { NewReport, ReportSeen, ReportWhy } from "../engine/reports";

const SHOWN = 60;
/** Of one shop, not more than so many wait at once: past it, there's enough to look into. */
const A_SHOP = 30;
const KEPT_MS = 183 * 86_400_000;

/** Whether it was kept (a shop with as many as that waiting has enough). */
export async function keepReport(db: D1Database, id: string, about: { shopId: string; good?: string; goodRef?: string; order?: string }, report: NewReport, now: number): Promise<boolean> {
  const done = await db
    .prepare(
      `INSERT INTO reports (id, shop_id, good, good_ref, order_code, why, words, reach, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9 WHERE (SELECT COUNT(*) FROM reports WHERE shop_id = ?2 AND closed_at IS NULL) < ${A_SHOP}`,
    )
    .bind(id, about.shopId, about.good ?? "", about.goodRef ?? "", about.order ?? "", report.why, report.words, report.reach, now)
    .run();
  return done.meta.changes > 0;
}

interface Row { id: string; slug: string; name: string; status: string; good: string; good_ref: string; order_code: string; why: string; words: string; reach: string; created_at: number; same: number }
/** Those still to be looked at, the latest first. */
export async function reportsOf(db: D1Database): Promise<ReportSeen[]> {
  const { results } = await db
    .prepare(
      `SELECT r.id, s.slug, s.name, s.status, r.good, r.good_ref, r.order_code, r.why, r.words, r.reach, r.created_at,
         (SELECT COUNT(*) FROM reports o WHERE o.shop_id = r.shop_id AND o.closed_at IS NULL) AS same
       FROM reports r JOIN shops s ON s.id = r.shop_id WHERE r.closed_at IS NULL ORDER BY r.created_at DESC LIMIT ${SHOWN}`,
    )
    .all<Row>();
  return results.map((row) => ({
    id: row.id, shop: { slug: row.slug, name: row.name, live: row.status === "live" }, good: row.good, goodRef: row.good_ref, order: row.order_code,
    why: row.why as ReportWhy, words: row.words, reach: row.reach, at: row.created_at, same: row.same,
  }));
}

/** Looked into, and done with. */
export const closeReport = (db: D1Database, id: string, now: number): Promise<unknown> => db.prepare("UPDATE reports SET closed_at = ?2 WHERE id = ?1 AND closed_at IS NULL").bind(id, now).run();
/** The shop it's about, taken off the site till it's put back: its page says it isn't taking orders, and none of its goods are shown. Only one that's open, or was stopped so. */
export async function stopShop(db: D1Database, id: string, stop: boolean): Promise<boolean> {
  const done = await db
    .prepare("UPDATE shops SET status = ?2 WHERE id = (SELECT shop_id FROM reports WHERE id = ?1) AND status = ?3 AND demo = 0")
    .bind(id, stop ? "paused" : "live", stop ? "live" : "paused")
    .run();
  return done.meta.changes > 0;
}
export const expireReports = (db: D1Database, now: number): Promise<unknown> => db.prepare("DELETE FROM reports WHERE created_at < ?").bind(now - KEPT_MS).run();
