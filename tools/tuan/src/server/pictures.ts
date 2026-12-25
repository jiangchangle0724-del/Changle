// 一次加好照片 (T132; the rules: src/engine/pictures.ts): which of a shop's goods have no picture, and theirs put in, all at
// once, without the editor.
import type { BareGood, Pictured } from "../engine/pictures";
import type { Unit } from "../engine/types";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);

/** The lists that count (`f`; `?1`: now): what takes orders, will, or is being written. One that's over sells nothing more. */
const GOING = "f.status IN ('open', 'draft') AND f.closes_at > ?1";
/** An open editor of a list hears that its pictures have moved (as a save would record it: src/engine/edit.ts changedFields). */
const MOVED = "doc_rev = doc_rev + 1, doc_fields = json_patch(doc_fields, json_object('items.photo', doc_rev + 1))";

/** The goods without a picture in any of a shop's lists, its own list's first, as its merchant put them. */
export async function bareGoods(db: D1Database, shopId: string, now: number): Promise<BareGood[]> {
  const { results } = await db
    .prepare(
      `SELECT i.name, MIN(i.price) AS price, COALESCE(i.weight_unit, i.unit) AS unit, MAX(f.kind = 'store') AS own, MIN(i.pos) AS pos
       FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id = ?2 AND ${GOING}
       GROUP BY i.name HAVING MAX(i.photo IS NOT NULL) = 0 ORDER BY own DESC, pos, i.name LIMIT 200`,
    )
    .bind(now, shopId)
    .all<Row>();
  return results.map((row) => ({ name: text(row.name), price: num(row.price), unit: row.unit as Unit }));
}

/** …how many each of these shops has, for their merchants' home. */
export async function bareCounts(db: D1Database, shopIds: readonly string[], now: number): Promise<Map<string, number>> {
  const { results } = await db
    .prepare(
      `SELECT shop_id, COUNT(*) AS n FROM (
         SELECT f.shop_id FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id IN (SELECT value FROM json_each(?2)) AND ${GOING}
         GROUP BY f.shop_id, i.name HAVING MAX(i.photo IS NOT NULL) = 0
       ) GROUP BY shop_id`,
    )
    .bind(now, JSON.stringify(shopIds))
    .all<Row>();
  return new Map(results.map((row) => [text(row.shop_id), num(row.n)]));
}

/** Theirs put in: to the first of each good's options, in every list that has none for it. One that got a picture meanwhile keeps it. */
export async function putPictures(db: D1Database, shopId: string, pictured: readonly Pictured[], now: number): Promise<void> {
  const theirs = `SELECT f.id FROM offers f WHERE f.shop_id = ?2 AND ${GOING}`;
  // (which rows: the first of the name in a list where no option of it has one)
  const first = `SELECT i.id FROM json_each(?3) j JOIN items i ON i.name = json_extract(j.value, '$.name') WHERE i.offer_id IN (${theirs})
    AND NOT EXISTS (SELECT 1 FROM items o WHERE o.offer_id = i.offer_id AND o.name = i.name AND (o.photo IS NOT NULL OR o.pos < i.pos))`;
  const args = [now, shopId, JSON.stringify(pictured)];
  await db.batch([
    db.prepare(`UPDATE offers SET ${MOVED} WHERE id IN (SELECT offer_id FROM items WHERE id IN (${first}))`).bind(...args),
    db.prepare(`UPDATE items SET photo = (SELECT json_extract(j.value, '$.photo') FROM json_each(?3) j WHERE json_extract(j.value, '$.name') = items.name) WHERE id IN (${first})`).bind(...args),
  ]);
}
