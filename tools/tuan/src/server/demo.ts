// 示例店不过期 (T71; Steve, 2026-12-20). Once a day, for the shops marked 示例店 (`demo = 1`) only: a group buy about
// to close, a 定时开团 about to open and a 限时特价 about to end move forward, so the demo shops always show them.
// Since T72 anyone may order there, so a good running out gets more (LOW_LEFT, FILL_TO, in its own least orders).
// Their sample orders keep up with the days too (T145), and what's said of them moves by whole weeks (freshenTalk).
// Nothing else about them changes, and nobody is told (push.ts leaves demo shops out of every reminder).
import { sampleTimes, type PastOrder, type Sample } from "../engine/samples";
import { keptSource, type OfferKind, type OrderStatus, type Unit } from "../engine/types";
import { COST_THEN } from "./costs";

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

/** Rows that go together, by what they have in common, in the order they came. */
function each<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) out.set(key(row), [...(out.get(key(row)) ?? []), row]);
  return out;
}

/** A list of rows to change, one of them each, as the statements below join it. */
const moves = (columns: readonly string[]) => `(SELECT ${columns.map((column) => `json_extract(value, '$.${column}') AS ${column}`).join(", ")} FROM json_each(?1)) AS t`;

/**
 * 示例店每天都像在开门 (T145): the demo shops' sample orders are placed, paid for, handed over and booked for again, as of
 * now (src/engine/samples.ts), and all that's written down about one goes along: its steps, and what its buyer and the shop
 * wrote. Only the ones whose times have changed: the newest two of each list every time, the rest once a day. Returns how many.
 */
export async function freshenSamples(db: D1Database, now: number): Promise<number> {
  const { results } = await db
    .prepare(
      `SELECT o.code, o.offer_id, o.status, o.paid_at, o.picked_at, o.slot_at, o.slot_end, o.created_at, f.kind FROM offers f JOIN orders o ON o.offer_id = f.id
       WHERE f.shop_id IN (${DEMO}) AND o.sample = 1 ORDER BY o.offer_id, o.seq DESC`,
    )
    .all<{ code: string; offer_id: string; status: OrderStatus; paid_at: number | null; picked_at: number | null; slot_at: number | null; slot_end: number | null; created_at: number; kind: OfferKind }>();
  const lists = each(results, (row) => row.offer_id);
  const was = new Map(results.map((row) => [row.code, row]));
  const moved = [...lists].flatMap(([offerId, rows]) =>
    sampleTimes(offerId, rows[0].kind, rows.map((row): Sample => ({ code: row.code, status: row.status, paid: row.paid_at !== null, handed: row.picked_at !== null, slotAt: row.slot_at, slotEnd: row.slot_end })), now)
      .map((one) => ({ ...one, by: one.at - was.get(one.code)!.created_at }))
      .filter((one) => {
        const row = was.get(one.code)!;
        return one.by !== 0 || one.slotAt !== row.slot_at || (row.paid_at !== null && one.paid !== row.paid_at) || (row.picked_at !== null && one.handed !== row.picked_at);
      }),
  );
  if (!moved.length) return 0;
  const list = JSON.stringify(moved);
  await db.batch([
    db
      .prepare(
        `UPDATE orders SET created_at = t.at, updated_at = t.updated, slot_at = t.slotAt, slot_end = t.slotEnd,
           paid_at = CASE WHEN orders.paid_at IS NULL THEN NULL ELSE t.paid END, picked_at = CASE WHEN orders.picked_at IS NULL THEN NULL ELSE t.handed END
         FROM ${moves(["code", "at", "updated", "slotAt", "slotEnd", "paid", "handed"])} WHERE orders.code = t.code`,
      )
      .bind(list),
    db
      .prepare(
        `UPDATE order_steps SET at = CASE order_steps.kind WHEN 'placed' THEN t.at WHEN 'confirmed' THEN t.confirmed WHEN 'paid' THEN t.paid WHEN 'picked' THEN t.handed WHEN 'cancelled' THEN t.cancelled ELSE order_steps.at + t.by END
         FROM ${moves(["code", "at", "confirmed", "paid", "handed", "cancelled", "by"])} WHERE order_steps.order_code = t.code`,
      )
      .bind(list),
    db.prepare(`UPDATE order_notes SET at = order_notes.at + t.by FROM ${moves(["code", "by"])} WHERE order_notes.code = t.code`).bind(list),
    db
      .prepare(
        `UPDATE order_talks SET at = order_talks.at + t.by, ${["buyer_at", "shop_at", "buyer_seen", "shop_seen", "said_paid_at"].map((column) => `${column} = CASE order_talks.${column} WHEN 0 THEN 0 ELSE order_talks.${column} + t.by END`).join(", ")}
         FROM ${moves(["code", "by"])} WHERE order_talks.code = t.code`,
      )
      .bind(list),
    // (whoever has the back office open sees them where they are now)
    db.prepare(`UPDATE shop_revs SET rev = rev + 1 WHERE shop_id IN (SELECT shop_id FROM offers WHERE id IN (SELECT offer_id FROM orders WHERE code IN (SELECT json_extract(value, '$.code') FROM json_each(?1))))`).bind(list),
  ]);
  return moved.length;
}

/** What's said of a demo shop, and asked of its goods, is never more than a week old: all of it moves by whole weeks, once the newest is. */
export async function freshenTalk(db: D1Database, now: number): Promise<void> {
  const [reviews, questions] = await db.batch<{ shop_id: string; at: number }>(["reviews", "questions"].map((table) => db.prepare(`SELECT shop_id, MAX(created_at) AS at FROM ${table} WHERE shop_id IN (${DEMO}) GROUP BY shop_id`)));
  const late = (rows: readonly { shop_id: string; at: number }[]) => rows.map(({ shop_id, at }) => ({ shop: shop_id, by: Math.floor((now - at) / WEEK) * WEEK })).filter(({ by }) => by > 0);
  const all = [
    ...late(reviews.results).map(({ shop, by }) => db.prepare("UPDATE reviews SET created_at = created_at + ?2, replied_at = replied_at + ?2 WHERE shop_id = ?1").bind(shop, by)),
    ...late(questions.results).flatMap(({ shop, by }) => [
      db.prepare("UPDATE answers SET created_at = created_at + ?2 WHERE question_id IN (SELECT id FROM questions WHERE shop_id = ?1)").bind(shop, by),
      db.prepare("UPDATE questions SET created_at = created_at + ?2 WHERE shop_id = ?1").bind(shop, by),
    ]),
  ];
  if (all.length) await db.batch(all);
}

/** A demo shop's samples that stand, as its report counts orders: what the months before this week are made of (src/engine/samples.ts soldBefore). */
export async function samplesSold(db: D1Database, shopId: string): Promise<PastOrder[]> {
  const { results } = await db
    .prepare(
      `SELECT o.code, o.how, o.source, o.fee, o.off, MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded) AS sales, l.name, l.unit, COALESCE(l.actual, l.qty) AS qty,
              CAST(ROUND(l.price * COALESCE(l.actual, l.qty) / 1000.0) AS INTEGER) AS amount,
              CAST(ROUND(${COST_THEN} * COALESCE(l.actual, l.qty) / 1000.0) AS INTEGER) AS cost
       FROM offers f JOIN orders o ON o.offer_id = f.id JOIN order_items l ON l.order_code = o.code
       WHERE f.shop_id = ? AND o.sample = 1 AND o.status != 'cancelled' ORDER BY o.code, l.pos`,
    )
    .bind(shopId)
    .all<{ code: string; how: string; source: string | null; fee: number; off: number; sales: number; name: string; unit: Unit; qty: number; amount: number; cost: number | null }>();
  return [...each(results, (row) => row.code).values()].map(([one, ...more]) => ({
    how: one.how === "delivery" ? "delivery" : "pickup",
    source: keptSource(one.source),
    sales: one.sales,
    fee: one.fee,
    off: one.off,
    lines: [one, ...more].map(({ name, unit, qty, amount, cost }) => ({ name, unit, qty, amount, ...(cost !== null && { cost }) })),
  }));
}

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
