// 送礼物 (T158), kept: the gifts given by a link (migrations/0099_presents.sql; the rules are src/engine/present.ts). Nothing is
// ordered until whoever one is for takes it; then its order says who it's for (orders.present), and what was sent with it goes.
import { PRESENT_KEPT, PRESENT_MS, type PresentTimes, type Wrap } from "../engine/present";
import { refusedByTable } from "./store";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const when = (v: unknown): number | null => (typeof v === "number" ? v : null);

/** What its giver's phone sent: an order without when and where (src/engine/order.ts takeGoods). */
export type PresentOrder = Record<string, unknown> & { lines: { itemId: string; qty: number }[] };
export interface Present extends PresentTimes {
  token: string;
  /** the giver's phone's own */
  key: string;
  offerId: string;
  /** whose it is, and whether they're one of the shop's own people */
  account: string | null;
  own: boolean;
  /** (nothing left in it once it's an order) */
  input: PresentOrder;
  giver: string;
  toName: string;
  words: string;
  wrap: Wrap;
  /** it may be brought or posted too, the giver paying for that */
  door: boolean;
  orderCode: string | null;
}

const presentOf = (row: Row): Present => ({
  token: text(row.token), key: text(row.giver_key), offerId: text(row.offer_id), account: text(row.account) || null, own: row.own === 1,
  input: row.input ? (JSON.parse(text(row.input)) as PresentOrder) : { lines: [] },
  giver: text(row.giver), toName: text(row.to_name), words: text(row.words), wrap: text(row.wrap) as Wrap, door: row.door === 1, orderCode: text(row.order_code) || null,
  createdAt: when(row.created_at) ?? 0, openedAt: when(row.opened_at), takenAt: when(row.taken_at), backAt: when(row.back_at),
});

const one = async (db: D1Database, where: string, bind: string): Promise<Present | null> => {
  const row = await db.prepare(`SELECT * FROM presents WHERE ${where} = ?`).bind(bind).first<Row>();
  return row && presentOf(row);
};
export const presentAt = (db: D1Database, token: string): Promise<Present | null> => one(db, "token", token);
export const presentByKey = (db: D1Database, key: string): Promise<Present | null> => one(db, "giver_key", key);
/** What a phone number has given here that's still to be taken: how many, and how much of each good in them. */
export async function presentsWaiting(db: D1Database, offerId: string, phone: string, now: number): Promise<{ n: number; items: Map<string, number> }> {
  const { results } = await db
    .prepare("SELECT input FROM presents WHERE offer_id = ?1 AND order_code IS NULL AND back_at IS NULL AND created_at > ?2 AND json_extract(input, '$.phone') = ?3")
    .bind(offerId, now - PRESENT_MS, phone)
    .all<Row>();
  const items = new Map<string, number>();
  for (const { lines } of results.map((row) => JSON.parse(text(row.input)) as PresentOrder)) for (const { itemId, qty } of lines) items.set(itemId, (items.get(itemId) ?? 0) + qty);
  return { n: results.length, items };
}

/** False when the same one was sent twice at once: the first is there. */
export async function insertPresent(db: D1Database, given: Omit<Present, "orderCode" | keyof PresentTimes>, now: number): Promise<boolean> {
  try {
    await db
      .prepare("INSERT INTO presents (token, giver_key, offer_id, account, own, input, giver, to_name, words, wrap, door, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(given.token, given.key, given.offerId, given.account, given.own ? 1 : 0, JSON.stringify(given.input), given.giver, given.toName, given.words, given.wrap, given.door ? 1 : 0, now)
      .run();
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** Unwrapped, the first time. */
export const presentOpened = (db: D1Database, token: string, now: number): Promise<unknown> =>
  db.prepare("UPDATE presents SET opened_at = ?2 WHERE token = ?1 AND opened_at IS NULL").bind(token, now).run();

/** Taken back by its giver: only one nobody has taken. */
export async function presentBack(db: D1Database, token: string, now: number): Promise<boolean> {
  return (await db.prepare("UPDATE presents SET back_at = ?2, input = '' WHERE token = ?1 AND order_code IS NULL AND back_at IS NULL").bind(token, now).run()).meta.changes > 0;
}

/** It's an order now (`ref`: what the phones asked to hear of it are kept under, which hear of its order from here on). */
export const presentTaken = (db: D1Database, token: string, code: string, ref: string, now: number): Promise<unknown> =>
  db.batch([
    db.prepare("UPDATE presents SET order_code = ?2, taken_at = ?3, opened_at = COALESCE(opened_at, ?3), back_at = NULL, input = '' WHERE token = ?1").bind(token, code, now),
    db.prepare("INSERT OR IGNORE INTO push_subs (kind, ref, endpoint, p256dh, auth, lang, created_at) SELECT kind, ?2, endpoint, p256dh, auth, lang, ?3 FROM push_subs WHERE kind = 'order' AND ref = ?1").bind(ref, code, now),
    db.prepare("DELETE FROM push_subs WHERE kind = 'order' AND ref = ?1").bind(ref),
  ]);

/** Those nobody took, a month past their time; those whose order is gone (示例店's visits go after a week); and a visitor's at an example shop, with them. */
export async function clearPresents(db: D1Database, now: number): Promise<void> {
  await db
    .prepare(
      `DELETE FROM presents WHERE (order_code IS NULL AND created_at < ?1)
         OR (order_code IS NOT NULL AND NOT EXISTS (SELECT 1 FROM orders WHERE code = presents.order_code))
         OR (created_at < ?2 AND order_code IS NULL AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1))`,
    )
    .bind(now - PRESENT_MS - PRESENT_KEPT, now - 7 * 86_400_000)
    .run();
}
