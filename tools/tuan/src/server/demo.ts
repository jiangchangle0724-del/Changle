// 示例店不过期 (T71; Steve, 2026-12-20). Once a day, for the shops marked 示例店 (`demo = 1`) only: a group buy about
// to close, a 定时开团 about to open and a 限时特价 about to end move forward, so the demo shops always show them.
// Since T72 anyone may order there, so a good running out gets more (LOW_LEFT, FILL_TO, in its own least orders).
// Nothing else about them changes, and nobody is told (push.ts leaves demo shops out of every reminder).

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** A group buy taking orders closes within the coming week, as one that runs every week does: closing before CLOSE_SOON (or closed), or more than a week after that, it moves by whole weeks. (More than a day: the next look is tomorrow's.) */
export const CLOSE_SOON = 26 * 3_600_000;
/** A 定时开团 that opens within OPEN_SOON moves, by whole weeks, to open at least OPEN_LATER ahead: it never opens. */
export const OPEN_SOON = 2 * DAY;
export const OPEN_LATER = 7 * DAY;
/** A 限时特价 that ends within SALE_SOON (or has ended) runs again, at its price, from now for SALE_AGAIN. */
export const SALE_SOON = 7 * DAY;
export const SALE_AGAIN = 28 * DAY;
/** A good with fewer than LOW_LEFT of its least orders left gets enough for FILL_TO of them (T72: visitors order there). */
export const LOW_LEFT = 5;
export const FILL_TO = 20;

const DEMO = "SELECT id FROM shops WHERE demo = 1";
/** Whole weeks, rounded up, that take `at` to `target` (a positive difference; D1 binds numbers as reals, so it's cast). */
const weeksTo = (at: string, target: string) => `CAST((${target} - ${at} + ${WEEK - 1}) / ${WEEK} AS INTEGER)`;
/** A change the merchant's open editor must hear of (as a save would record it: src/engine/edit.ts changedFields). */
const revised = (...fields: string[]) => `doc_rev = doc_rev + 1, doc_fields = json_patch(doc_fields, json_object(${fields.map((field) => `'${field}', doc_rev + 1`).join(", ")}))`;

/** …and the same for one that's too far off: so many weeks back. */
const weeksBack = (at: string, from: string) => `CAST((${at} - ${from}) / ${WEEK} AS INTEGER)`;

/** The day's move for every demo shop: a few statements for all of them, and a second run the same day finds nothing to move. */
export async function freshenDemos(db: D1Database, now: number): Promise<void> {
  const soon = `?1 + ${CLOSE_SOON}`;
  const close = `(CASE WHEN closes_at < ${soon} THEN ${weeksTo("closes_at", soon)} ELSE -${weeksBack("closes_at", soon)} END)`;
  const open = weeksTo("opens_at", `?1 + ${OPEN_LATER}`);
  await db.batch([
    // taking orders, or closed by its time: its closing moves; its opening, already past, stays (or it would be 即将开团 again)
    db
      .prepare(
        `UPDATE offers SET closes_at = closes_at + ${close} * ${WEEK}, ${revised("closesAt")}
         WHERE kind = 'group' AND status = 'open' AND arrived_at IS NULL AND (opens_at IS NULL OR opens_at <= ?1) AND (closes_at < ${soon} OR closes_at >= ${soon} + ${WEEK})
           AND shop_id IN (${DEMO})`,
      )
      .bind(now),
    // put up ahead: its opening and closing move together, so it keeps its length, weekdays and hours
    db
      .prepare(
        `UPDATE offers SET opens_at = opens_at + ${open} * ${WEEK}, closes_at = closes_at + ${open} * ${WEEK}, ${revised("opensAt", "closesAt")}
         WHERE kind = 'group' AND status = 'open' AND opens_at > ?1 AND opens_at < ?1 + ${OPEN_SOON}
           AND shop_id IN (${DEMO})`,
      )
      .bind(now),
    // (the group buys whose sales run again, told first: the next statement changes what finds them)
    db
      .prepare(
        `UPDATE offers SET ${revised("items.sale")}
         WHERE shop_id IN (${DEMO}) AND id IN (SELECT offer_id FROM items WHERE sale_price IS NOT NULL AND sale_until < ?1 + ${SALE_SOON})`,
      )
      .bind(now),
    db
      .prepare(
        `UPDATE items SET sale_from = ?1, sale_until = ?1 + ${SALE_AGAIN}
         WHERE sale_price IS NOT NULL AND sale_until < ?1 + ${SALE_SOON} AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (${DEMO}))`,
      )
      .bind(now),
    // (and the goods running out, told first as well)
    db.prepare(`UPDATE offers SET ${revised("items.stock")} WHERE shop_id IN (${DEMO}) AND id IN (SELECT offer_id FROM items WHERE ${low})`),
    db.prepare(`UPDATE items SET stock = sold + ${FILL_TO} * least WHERE ${low} AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (${DEMO}))`),
  ]);
}

/** A good with a count that has little of it left. (Not the one that's sold out to show what 到货告诉我 is, with its made-up few who wait, nor one that's back every morning by itself: 0088_waits.sql.) */
const low = `stock IS NOT NULL AND stock - sold < ${LOW_LEFT} * least AND daily IS NULL AND id NOT IN (SELECT item_id FROM waits)`;

/** A visitor's order at a demo shop is kept this long (Steve, 2026-12-20: 每天删掉 7 天前访客下的示例订单，样例单保留). */
export const VISITS_KEPT = 7 * DAY;

/**
 * 示例店 (T72): the orders visitors placed at a demo shop more than VISITS_KEPT ago go, with their lines and steps; what
 * they held goes back on the shelf (a cancelled one gave its back already). The shop's samples stay. Returns how many went.
 */
export async function clearDemoVisits(db: D1Database, now: number): Promise<number> {
  const old = `SELECT o.code FROM orders o JOIN offers f ON f.id = o.offer_id WHERE f.shop_id IN (${DEMO}) AND o.sample = 0 AND o.created_at < ?1`;
  const done = await db.batch([
    db
      .prepare(
        `UPDATE items SET sold = MAX(0, sold - (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.code = oi.order_code
           WHERE oi.item_id = items.id AND o.status != 'cancelled' AND o.code IN (${old})))
         WHERE offer_id IN (SELECT id FROM offers WHERE shop_id IN (${DEMO}))`,
      )
      .bind(now - VISITS_KEPT),
    db.prepare(`DELETE FROM order_steps WHERE order_code IN (${old})`).bind(now - VISITS_KEPT),
    db.prepare(`DELETE FROM order_items WHERE order_code IN (${old})`).bind(now - VISITS_KEPT),
    // (anything else that hangs on it goes with it: ON DELETE CASCADE)
    // (how many by what comes back: `changes` counts what the triggers wrote too, 0077_tallies.sql)
    db.prepare(`DELETE FROM orders WHERE code IN (${old}) RETURNING code`).bind(now - VISITS_KEPT),
    // (the one that's sold out for show stays so, whatever came back to it: T126)
    db.prepare(`UPDATE items SET stock = sold WHERE stock != sold AND id IN (SELECT item_id FROM waits) AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (${DEMO}))`),
  ]);
  return done[3].results.length;
}

/** Of these goods, the ones a demo shop sells (a phone that kept one hears nothing of it). */
export async function demoGoods(db: D1Database, ids: readonly string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { results } = await db
    .prepare(`SELECT i.id FROM items i JOIN offers f ON f.id = i.offer_id WHERE f.shop_id IN (${DEMO}) AND i.id IN (${ids.map(() => "?").join(", ")})`)
    .bind(...ids)
    .all<{ id: string }>();
  return new Set(results.map((row) => row.id));
}
