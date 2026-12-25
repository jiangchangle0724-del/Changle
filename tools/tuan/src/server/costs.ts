// 成本 (T151; the rules: src/engine/cost.ts, the table: 0095_costs.sql). Read and written here alone, and only for those who may
// see a shop's numbers.
import type { CostChange, CostGood } from "../engine/cost";
import { vancouverDay, vancouverTime } from "../engine/time";
import type { Unit } from "../engine/types";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);

/** What an order's line (`l`, of the order `o`) cost for a price unit when it was placed; null where nobody said. */
export const COST_THEN = "(SELECT c.cost FROM item_costs c WHERE c.item_id = l.item_id AND c.since <= o.created_at ORDER BY c.since DESC LIMIT 1)";

/** What a price unit of each of a list's goods costs now, by their ids: the ones it's been said of. */
export async function costsIn(db: D1Database, offerId: string): Promise<Record<string, number>> {
  // (a later one after the one before it, so it's the one that stands)
  const { results } = await db.prepare("SELECT c.item_id, c.cost FROM items i JOIN item_costs c ON c.item_id = i.id WHERE i.offer_id = ? ORDER BY c.since").bind(offerId).all<Row>();
  return Object.fromEntries(results.map((row) => [text(row.item_id), num(row.cost)]));
}

/** A list's goods for the sheet; a group buy's with what its orders hold of each, and what came off those (`shelf`: a shop's own goods are sold for ever, so there nothing's added up). */
export async function costGoods(db: D1Database, offerId: string, shelf: boolean): Promise<{ goods: CostGood[]; less: number }> {
  const [items, sold, less] = await db.batch<Row>([
    db
      .prepare(
        `SELECT i.id, i.name, i.variant, i.photo, COALESCE(i.weight_unit, i.unit) AS unit, i.price, (SELECT c.cost FROM item_costs c WHERE c.item_id = i.id ORDER BY c.since DESC LIMIT 1) AS cost
         FROM items i WHERE i.offer_id = ? ORDER BY i.pos`,
      )
      .bind(offerId),
    ...(shelf
      ? []
      : [
          db
            .prepare(
              `SELECT l.item_id, SUM(COALESCE(l.actual, l.qty)) AS qty, SUM(CAST(ROUND(l.price * COALESCE(l.actual, l.qty) / 1000.0) AS INTEGER)) AS amount
               FROM orders o JOIN order_items l ON l.order_code = o.code WHERE o.offer_id = ? AND o.status != 'cancelled' GROUP BY l.item_id`,
            )
            .bind(offerId),
          db.prepare("SELECT SUM(off + refunded) AS n FROM orders WHERE offer_id = ? AND status != 'cancelled'").bind(offerId),
        ]),
  ]);
  const by = new Map((sold?.results ?? []).map((row) => [text(row.item_id), row]));
  return {
    goods: items.results.map((row) => ({
      id: text(row.id), name: text(row.name), variant: text(row.variant), photo: typeof row.photo === "string" ? row.photo : null, unit: row.unit as Unit, price: num(row.price),
      cost: typeof row.cost === "number" ? row.cost : null, qty: num(by.get(text(row.id))?.qty), amount: num(by.get(text(row.id))?.amount),
    })),
    less: num(less?.results[0]?.n),
  };
}

/**
 * What a list's goods cost, as the merchant says. A group buy's holds for all of its orders. On a shop's own shelf the first
 * one does too, and one said on a later day counts for the orders from that day on; `past`: the old one was wrong, and the
 * new one counts for all of them.
 */
export async function setCosts(db: D1Database, list: { id: string; shopId: string; shelf: boolean }, changes: readonly CostChange[], past: boolean, now: number): Promise<void> {
  const rows = JSON.stringify(changes);
  const today = vancouverTime(vancouverDay(now), 0);
  const whole = past || !list.shelf;
  await db.batch([
    db
      .prepare(`DELETE FROM item_costs WHERE item_id IN (SELECT i.id FROM json_each(?2) AS j JOIN items i ON i.id = json_extract(j.value, '$.id') WHERE i.offer_id = ?1 AND (?3 = 1 OR json_extract(j.value, '$.cost') IS NULL))`)
      .bind(list.id, rows, whole ? 1 : 0),
    db
      .prepare(
        `INSERT INTO item_costs (item_id, since, cost, shop_id, name, variant, unit, at)
         SELECT i.id, CASE WHEN EXISTS (SELECT 1 FROM item_costs c WHERE c.item_id = i.id AND c.at < ?4) THEN ?4 ELSE 0 END, json_extract(j.value, '$.cost'), ?3, i.name, i.variant, COALESCE(i.weight_unit, i.unit), ?5
         FROM json_each(?2) AS j JOIN items i ON i.id = json_extract(j.value, '$.id') WHERE i.offer_id = ?1 AND json_extract(j.value, '$.cost') IS NOT NULL
         ON CONFLICT (item_id, since) DO UPDATE SET cost = excluded.cost, name = excluded.name, variant = excluded.variant, unit = excluded.unit, at = excluded.at`,
      )
      .bind(list.id, rows, list.shopId, today, now),
  ]);
}
