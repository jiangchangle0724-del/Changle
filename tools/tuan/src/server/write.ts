// 记一单 (T146): an order a shop's own people wrote down (src/engine/write.ts), kept in one go: confirmed, as it's the shop
// that says so, with whether it has the money and whether it's gone, each a step of its timeline by whoever wrote it down.
// It's nobody's sign that a shop sells well: what buyers see of a shop (已售, 勋章, 热门 15) leaves these out (`own`, and
// `source`, WRITTEN). Its own books have them like any other.
import { WRITE_AFTER, type Written } from "../engine/write";
import { STEP_NOTE_MAX } from "../engine/timeline";
import { WRITTEN, type Offer, type OfferBook } from "../engine/types";
import { ORDERS_MAX } from "../engine/order";
import type { WhoIsIn } from "../api";
import { agreementOf, INSERT_LINES, linesJson, loadBook, moveStock, refusedByTable } from "./store";

/** The lists a shop may write an order into: its own goods first, then its group buys, the last to close first; the drafts aside, and what closed long ago. */
const LISTS_MOST = 8;
export async function listsToWrite(db: D1Database, shopId: string, now: number): Promise<OfferBook[]> {
  const { results } = await db
    .prepare("SELECT id FROM offers WHERE shop_id = ?1 AND status != 'draft' AND (kind = 'store' OR closes_at > ?2) ORDER BY kind = 'store' DESC, closes_at DESC LIMIT ?3")
    .bind(shopId, now - WRITE_AFTER, LISTS_MOST)
    .all<{ id: string }>();
  const books = await Promise.all(results.map(({ id }) => loadBook(db, id)));
  return books.filter((book): book is OfferBook => !!book && book.items.length > 0);
}

/** Kept, with what it holds off the shelf. False when it didn't go in: something ran out meanwhile, it's there already, or the list is full (`most`). `by`: who wrote it down. */
export async function keepWritten(db: D1Database, offerId: string, key: string, { taken, paid, handed }: Written, code: string, by: string, most: number | null, now: number, sample: boolean): Promise<boolean> {
  const last = "(SELECT COALESCE(MAX(seq), 0) FROM orders WHERE offer_id = ?2)";
  const steps = ["placed", ...(paid ? ["paid"] : []), ...(handed ? ["picked"] : [])];
  try {
    const [done] = await db.batch([
      db
        .prepare(
          `INSERT INTO orders (code, offer_id, seq, client_key, name, phone, phone_key, wechat, how, pickup_id, rule_id, address, note, status, goods, fee, final, pieces, rev, created_at, updated_at, off, deals, slot_at, slot_end, ref, source, agreement, sample, gst, pst, gst_rate, pst_rate, paid_at, picked_at, noticed, own)
           SELECT ?1, ?2, ${last} + 1, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'confirmed', ?13, ?14, ?15, ?16, 0, ?17, ?17, ?18, ?19, ?20, ?21, lower(hex(randomblob(6))), '${WRITTEN}', ?22, ?23, ?24, ?25, ?26, ?27, ?28, ?29, 1, 1
           WHERE (?30 IS NULL OR ${last} < ?30) AND EXISTS (SELECT 1 FROM offers WHERE id = ?2 AND status != 'draft')`,
        )
        .bind(
          code, offerId, key, taken.name, taken.phone, taken.phoneKey, taken.wechat, taken.how, taken.pickupId, taken.ruleId, taken.address, taken.note,
          taken.goods, taken.fee, taken.final, taken.pieces, now, taken.off, JSON.stringify(taken.deals), taken.slot?.at ?? null, taken.slot?.end ?? null,
          agreementOf(taken), sample ? 1 : 0, taken.gst, taken.pst, taken.rates.gst, taken.rates.pst, paid ? now : null, handed ? now : null, most,
        ),
      db.prepare(`${INSERT_LINES} WHERE EXISTS (SELECT 1 FROM orders WHERE code = ?1)`).bind(code, linesJson(taken)),
      db.prepare(moveStock("+")).bind(code),
      db.prepare("INSERT INTO order_steps (order_code, at, kind, who, name, note) SELECT ?1, ?2, value, 'shop', ?3, '' FROM json_each(?4) WHERE EXISTS (SELECT 1 FROM orders WHERE code = ?1) ORDER BY key").bind(code, now, Array.from(by).slice(0, STEP_NOTE_MAX).join(""), JSON.stringify(steps)),
    ]);
    return done.meta.changes > 0;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** 贴名单 (T147): who's in a list already, the newest first. A shop's own goods are sold for ever, so of theirs only the last two weeks'. */
export async function whoIsIn(db: D1Database, { id, kind }: Offer, now: number): Promise<WhoIsIn["in"]> {
  const { results } = await db
    .prepare(
      `SELECT o.seq, o.name, (SELECT json_group_array(json_array(l.item_id, l.qty)) FROM order_items l WHERE l.order_code = o.code) AS lines
       FROM orders o WHERE o.offer_id = ?1 AND o.status != 'cancelled' AND o.created_at > ?2 ORDER BY o.seq DESC LIMIT ?3`,
    )
    .bind(id, kind === "store" ? now - WRITE_AFTER : 0, ORDERS_MAX)
    .all<{ seq: number; name: string; lines: string }>();
  return results.map(({ seq, name, lines }) => ({ seq, name, lines: JSON.parse(lines) as [string, number][] }));
}

/** How many orders a list has ever had (a group buy takes so many and no more). */
export const everIn = async (db: D1Database, offerId: string): Promise<number> => (await db.prepare("SELECT COALESCE(MAX(seq), 0) AS n FROM orders WHERE offer_id = ?").bind(offerId).first<{ n: number }>())?.n ?? 0;
