// 订单留言 (T144): what's written on orders, kept (order_notes), and where each order's writing stands (order_talks), which
// is all the lists read. The rules are src/engine/talk.ts's.
import { isReady, TALK_MOST, TALK_PICTURES, type Said, type TalkNote, type TalkSide, type TalkState } from "../engine/talk";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const marks = (n: number): string => Array.from({ length: n }, () => "?").join(", ");

const saidIn = (row: Row): Said => ({ byShop: num(row.by_shop) === 1, ready: isReady(row.ready) ? row.ready : null, words: text(row.words), at: num(row.at), ...(num(row.pics) && { pics: num(row.pics) }) });
const COLS = "code, n, by_shop, ready, words, at, buyer_at, shop_at, buyer_seen, shop_seen, said_paid_at, pics";
const stateIn = (row: Row, side: TalkSide): TalkState => ({
  n: num(row.n), last: saidIn(row), fresh: side === "buyer" ? num(row.shop_at) > num(row.buyer_seen) : num(row.buyer_at) > num(row.shop_seen),
  ...(num(row.said_paid_at) ? { saidPaid: num(row.said_paid_at) } : {}),
});

/** Where an order's writing stands for one of the two; null: nothing's been written. */
export async function talkOf(db: D1Database, code: string, side: TalkSide): Promise<TalkState | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM order_talks WHERE code = ?`).bind(code).first<Row>();
  return row && stateIn(row, side);
}
/** …of each of a group buy's orders (or a shop's own goods') that has any, for its shop. */
export async function talksOfOffer(db: D1Database, offerId: string): Promise<Record<string, TalkState>> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM order_talks WHERE offer_id = ? ORDER BY at DESC LIMIT 500`).bind(offerId).all<Row>();
  return Object.fromEntries(results.map((row) => [text(row.code), stateIn(row, "shop")]));
}
/** The orders of a shop (?1) whose buyer wrote something it hasn't looked at: asked for with the rest of its orders place (store.ts), and what came of it. */
export const FRESH_TALKS = `SELECT ${COLS} FROM order_talks WHERE shop_id = ?1 AND buyer_at > shop_seen LIMIT 100`;
export const freshIn = (rows: readonly Row[]): Map<string, Said> => new Map(rows.map((row) => [text(row.code), saidIn(row)]));
/** …and how many of them each of these shops has; `paid`: those of them that say they've paid, no more (T150). */
export async function freshCounts(db: D1Database, shopIds: readonly string[]): Promise<Map<string, { n: number; paid: number }>> {
  if (!shopIds.length) return new Map();
  const { results } = await db.prepare(`SELECT shop_id, COUNT(*) AS n, SUM(by_shop = 0 AND ready = 'paid') AS paid FROM order_talks WHERE shop_id IN (${marks(shopIds.length)}) AND buyer_at > shop_seen GROUP BY shop_id`).bind(...shopIds).all<Row>();
  return new Map(results.map((row) => [text(row.shop_id), { n: num(row.n), paid: num(row.paid) }]));
}
/** 我的: of these orders, the ones their shop wrote on since their buyer looked. */
export async function answeredOf(db: D1Database, codes: readonly string[]): Promise<Set<string>> {
  if (!codes.length) return new Set();
  const { results } = await db.prepare(`SELECT code FROM order_talks WHERE code IN (${marks(codes.length)}) AND shop_at > buyer_seen`).bind(...codes).all<Row>();
  return new Set(results.map((row) => text(row.code)));
}

/** All of an order's, the oldest first; and `seen`: the other of the two looked since this one last wrote. */
export async function talkPageOf(db: D1Database, code: string, side: TalkSide): Promise<{ notes: TalkNote[]; seen: boolean }> {
  const [notes, state, pictures] = await Promise.all([
    db.prepare("SELECT id, by_shop, ready, words, at FROM order_notes WHERE code = ? ORDER BY at, id LIMIT ?").bind(code, TALK_MOST).all<Row>(),
    db.prepare(`SELECT ${COLS} FROM order_talks WHERE code = ?`).bind(code).first<Row>(),
    db.prepare("SELECT id, note FROM order_pictures WHERE code = ? AND note != '' ORDER BY at, id LIMIT ?").bind(code, TALK_MOST * TALK_PICTURES).all<Row>(),
  ]);
  const mine = num(side === "buyer" ? state?.buyer_at : state?.shop_at);
  const shown = new Map<string, string[]>();
  for (const row of pictures.results) shown.set(text(row.note), [...(shown.get(text(row.note)) ?? []), text(row.id)]);
  return { notes: notes.results.map((row) => ({ id: text(row.id), ...saidIn(row), ...(shown.has(text(row.id)) && { photos: shown.get(text(row.id)) }) })), seen: mine > 0 && num(side === "buyer" ? state?.shop_seen : state?.buyer_seen) >= mine };
}

/** A picture sent for a message that's still to come, or one of an order's that went with one. */
export async function keepPicture(db: D1Database, code: string, id: string, side: TalkSide, now: number): Promise<void> {
  await db.prepare("INSERT INTO order_pictures (id, code, by_shop, note, at) VALUES (?, ?, ?, '', ?)").bind(id, code, side === "shop" ? 1 : 0, now).run();
}
/** Is this one of that order's pictures? (One not sent yet is its sender's alone.) */
export async function hasPicture(db: D1Database, code: string, id: string, side: TalkSide): Promise<boolean> {
  const row = await db.prepare("SELECT by_shop, note FROM order_pictures WHERE id = ? AND code = ?").bind(id, code).first<Row>();
  return !!row && (text(row.note) !== "" || num(row.by_shop) === (side === "shop" ? 1 : 0));
}
/** All of these are that side's own on that order, and haven't gone with a message yet. */
export async function unsentPictures(db: D1Database, code: string, side: TalkSide, ids: readonly string[]): Promise<boolean> {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM order_pictures WHERE code = ? AND by_shop = ? AND note = '' AND id IN (${marks(ids.length)})`).bind(code, side === "shop" ? 1 : 0, ...ids).first<Row>();
  return num(row?.n) === ids.length;
}

/** A message, put in; false once there are as many as an order may have. Whoever writes has looked. */
export async function addTalk(db: D1Database, order: { code: string; offerId: string }, shopId: string, side: TalkSide, note: Pick<Said, "ready" | "words"> & { photos?: readonly string[] }, now: number): Promise<boolean> {
  const id = crypto.randomUUID().replaceAll("-", "");
  const [by, ready, photos] = [side === "shop" ? 1 : 0, note.ready ?? "", note.photos ?? []];
  // (我付好了, T150: kept beside, as whatever's written after it would hide it; until the shop answers that it isn't in)
  const at = [...(side === "shop" ? ["shop_at", "shop_seen"] : ["buyer_at", "buyer_seen"]), ...(side === "buyer" && ready === "paid" ? ["said_paid_at"] : [])];
  const back = side === "shop" && ready === "nopay" ? ", said_paid_at = 0" : "";
  const [put] = await db.batch([
    db.prepare("INSERT INTO order_notes (id, code, by_shop, ready, words, at) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM order_notes WHERE code = ?2) < ?7").bind(id, order.code, by, ready, note.words, now, TALK_MOST),
    db
      .prepare(
        `INSERT INTO order_talks (code, shop_id, offer_id, n, by_shop, ready, words, at, pics, ${at.join(", ")}) SELECT ?1, ?2, ?3, 1, ?4, ?5, ?6, ?7, ?9, ${at.map(() => "?7").join(", ")} WHERE EXISTS (SELECT 1 FROM order_notes WHERE id = ?8)
         ON CONFLICT (code) DO UPDATE SET n = n + 1, by_shop = excluded.by_shop, ready = excluded.ready, words = excluded.words, at = excluded.at, pics = excluded.pics, ${at.map((column) => `${column} = excluded.at`).join(", ")}${back}`,
      )
      .bind(order.code, shopId, order.offerId, by, ready, note.words, now, id, photos.length),
    ...(photos.length ? [db.prepare(`UPDATE order_pictures SET note = ?1 WHERE code = ?2 AND by_shop = ?3 AND note = '' AND id IN (${marks(photos.length)}) AND EXISTS (SELECT 1 FROM order_notes WHERE id = ?1)`).bind(id, order.code, by, ...photos)] : []),
  ]);
  return put.meta.changes > 0;
}

/** One of the two looked: what the other wrote isn't new any more. (Written only where there's something new.) */
export async function sawTalk(db: D1Database, code: string, side: TalkSide, now: number): Promise<void> {
  await db.prepare(side === "shop" ? "UPDATE order_talks SET shop_seen = ?1 WHERE code = ?2 AND buyer_at > shop_seen" : "UPDATE order_talks SET buyer_seen = ?1 WHERE code = ?2 AND shop_at > buyer_seen").bind(now, code).run();
}

/** …and these orders, marked paid: that their buyers said so is answered by it, where that's the last they wrote. */
export async function sawPaid(db: D1Database, codes: readonly string[], now: number): Promise<void> {
  if (codes.length) await db.prepare("UPDATE order_talks SET shop_seen = ?1 WHERE code IN (SELECT value FROM json_each(?2)) AND ready = 'paid' AND by_shop = 0 AND buyer_at > shop_seen").bind(now, JSON.stringify(codes)).run();
}

/**
 * The shops with something a buyer wrote between then and then that nobody there has read, and whose people no phone tells
 * (so a mail is worth it), each with whose orders; not one that's been mailed of them on `day` (the gate `talkmail:<shop>`).
 */
export async function shopsUnread(db: D1Database, from: number, to: number, day: string): Promise<{ id: string; name: string; slug: string; orders: { seq: number; name: string }[] }[]> {
  const { results } = await db
    .prepare(
      `SELECT t.shop_id, s.name, s.slug, o.seq, o.name AS who FROM order_talks t INDEXED BY order_talks_fresh JOIN shops s ON s.id = t.shop_id JOIN orders o ON o.code = t.code
       WHERE t.buyer_at > t.shop_seen AND t.buyer_at BETWEEN ?1 AND ?2 AND s.demo = 0 AND s.status = 'live'
         AND NOT EXISTS (SELECT 1 FROM gates g WHERE g.key = 'talkmail:' || t.shop_id AND g.day = ?3)
         AND NOT EXISTS (SELECT 1 FROM shop_members m JOIN push_subs p ON p.kind = 'merchant' AND p.ref = m.email WHERE m.shop_id = t.shop_id)
       ORDER BY t.buyer_at LIMIT 100`,
    )
    .bind(from, to, day)
    .all<Row>();
  const shops = new Map<string, { id: string; name: string; slug: string; orders: { seq: number; name: string }[] }>();
  for (const row of results) {
    const id = text(row.shop_id);
    const shop = shops.get(id) ?? { id, name: text(row.name), slug: text(row.slug), orders: [] };
    shop.orders.push({ seq: num(row.seq), name: text(row.who) });
    shops.set(id, shop);
  }
  return [...shops.values()];
}

/** Once a day: what was last written on before then goes, all of an order's together; the names of its pictures, which are to go too. */
export async function clearTalks(db: D1Database, before: number): Promise<string[]> {
  const old = "code IN (SELECT code FROM order_talks WHERE at < ?)";
  const [pictures] = await db.batch<Row>([
    db.prepare(`DELETE FROM order_pictures WHERE ${old} RETURNING id`).bind(before),
    db.prepare(`DELETE FROM order_notes WHERE ${old}`).bind(before),
    db.prepare("DELETE FROM order_talks WHERE at < ?").bind(before),
  ]);
  return pictures.results.map((row) => text(row.id));
}
/** …and pictures whose message was never sent, a day on. */
export async function clearUnsent(db: D1Database, now: number): Promise<string[]> {
  const { results } = await db.prepare("DELETE FROM order_pictures WHERE note = '' AND at < ? RETURNING id").bind(now - 86_400_000).all<Row>();
  return results.map((row) => text(row.id));
}
