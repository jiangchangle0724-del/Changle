// 现在有多少, 到货告诉我, 每天自动补 (T126; the rules: src/engine/stock.ts, the tables: 0088_waits.sql). A merchant says what's
// there now, for one good or for the whole list, without the editor; whoever found a good sold out may ask to hear when
// it's back, and hears, the first to ask first; and a good may be there again every morning by itself.
import { readLang, stockedMessage, type PushLang, type PushMessage, type PushSub } from "../engine/push";
import { nowOf, totalOf, toTell, type StockChange, type StockGood } from "../engine/stock";
import { vancouverDay } from "../engine/time";
import type { Unit } from "../engine/types";
import { sendPushes, type KeptSub } from "./push";
import { HAD, lookGoods } from "./store";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);

/** An open editor of this list hears that what there is of its goods has moved (as a save would record it: src/engine/edit.ts changedFields). */
const STOCK_MOVED = "doc_rev = doc_rev + 1, doc_fields = json_patch(doc_fields, json_object('items.stock', doc_rev + 1, 'items.daily', doc_rev + 1))";

/** A list's goods, what's there of each now, and how many wait for it. */
export async function stockOf(db: D1Database, offerId: string): Promise<StockGood[]> {
  const { results } = await db
    .prepare(
      `SELECT i.id, i.name, i.variant, i.photo, COALESCE(i.weight_unit, i.unit) AS unit, i.step, i.least, i.stock, i.sold, i.daily, (SELECT COUNT(*) FROM waits w WHERE w.item_id = i.id) AS waiting
       FROM items i WHERE i.offer_id = ? ORDER BY i.pos`,
    )
    .bind(offerId)
    .all<Row>();
  return results.map((row) => ({
    id: text(row.id),
    name: text(row.name),
    variant: text(row.variant),
    photo: typeof row.photo === "string" ? row.photo : null,
    unit: row.unit as Unit,
    step: Math.max(1, num(row.step)),
    least: Math.max(1, num(row.least)),
    left: nowOf(numOrNull(row.stock), num(row.sold)),
    sold: num(row.sold),
    daily: numOrNull(row.daily),
    waiting: num(row.waiting),
  }));
}

/**
 * What's there now, as the merchant counted it. What was ordered since they counted comes off it (`sold` as they saw it),
 * and more ordered than that: there's none left, never less than the orders hold. A daily amount that's new starts
 * tomorrow; today has what was counted.
 */
export async function setStock(db: D1Database, offerId: string, changes: readonly StockChange[], now: number): Promise<void> {
  const rows = JSON.stringify(changes.map((one) => ({ id: one.id, stock: totalOf(one.sold, one.left), daily: one.daily })));
  await db.batch([
    db.prepare(`UPDATE offers SET ${STOCK_MOVED} WHERE id = ?`).bind(offerId),
    db
      .prepare(
        `UPDATE items SET stock = CASE WHEN json_extract(j.value, '$.stock') IS NULL THEN NULL ELSE MAX(items.sold, json_extract(j.value, '$.stock')) END,
           daily = json_extract(j.value, '$.daily'), daily_on = CASE WHEN items.daily IS json_extract(j.value, '$.daily') THEN items.daily_on ELSE ?3 END
         FROM json_each(?2) AS j WHERE items.offer_id = ?1 AND items.id = json_extract(j.value, '$.id')`,
      )
      .bind(offerId, rows, vancouverDay(now)),
  ]);
}

/** 每天自动补: each morning (the first run of the timer after midnight, Vancouver's clock), as much again of each good that asks for it, whatever was left. (One that isn't counted is so much for each day by itself: 每天最多做几份, T156.) */
export async function fillDaily(db: D1Database, now: number): Promise<void> {
  const due = "daily IS NOT NULL AND stock IS NOT NULL AND daily_on < ?1";
  const today = vancouverDay(now);
  await db.batch([
    db.prepare(`UPDATE offers SET ${STOCK_MOVED} WHERE id IN (SELECT offer_id FROM items WHERE ${due})`).bind(today),
    db.prepare(`UPDATE items SET stock = sold + daily, daily_on = ?1 WHERE ${due}`).bind(today),
  ]);
}

// ---------- 到货告诉我 ----------

/** A good as a phone that would wait for it finds it: none such (or not for the public), its list not taking orders, there to be had, out, or out at an example shop. */
export async function goodStands(db: D1Database, offerId: string, itemId: string, now: number): Promise<"none" | "shut" | "here" | "out" | "example"> {
  const row = await db
    .prepare(
      `SELECT s.demo, i.stock, i.sold, i.least, (f.status = 'open' AND (f.kind = 'store' OR f.closes_at > ?1) AND (f.opens_at IS NULL OR f.opens_at <= ?1)) AS open
       FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id WHERE i.id = ?3 AND i.offer_id = ?2 AND f.status != 'draft' AND s.status = 'live'`,
    )
    .bind(now, offerId, itemId)
    .first<Row>();
  if (!row) return "none";
  const left = nowOf(numOrNull(row.stock), num(row.sold));
  if (left === null || left >= num(row.least)) return "here";
  return !num(row.open) ? "shut" : num(row.demo) ? "example" : "out";
}

/** The most who may wait for one good; what's past it is thanked and not kept. */
const WAITS_MAX = 500;
/** Nobody waits longer than this: the row goes. */
export const WAIT_KEPT = 90 * 86_400_000;

/** A phone waits for a good (`sub`: it can be told; one that can't still counts). One phone once a good: asked again, its newest stands. */
export async function addWait(db: D1Database, itemId: string, token: string, sub: PushSub | null, lang: PushLang, now: number): Promise<void> {
  await db.batch([
    ...(sub ? [db.prepare("DELETE FROM waits WHERE item_id = ? AND endpoint = ?").bind(itemId, sub.endpoint)] : []),
    db
      .prepare(`INSERT INTO waits (token, item_id, endpoint, p256dh, auth, lang, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM waits WHERE item_id = ?2) < ${WAITS_MAX}`)
      .bind(token, itemId, sub?.endpoint ?? null, sub?.p256dh ?? null, sub?.auth ?? null, lang, now),
  ]);
}
/** …and where that phone can be told, once it has said it may be. False where it waits no more. */
export async function wireWait(db: D1Database, itemId: string, token: string, sub: PushSub, lang: PushLang): Promise<boolean> {
  const [, done] = await db.batch([
    db.prepare("DELETE FROM waits WHERE item_id = ? AND endpoint = ? AND token != ?").bind(itemId, sub.endpoint, token),
    db.prepare("UPDATE waits SET endpoint = ?, p256dh = ?, auth = ?, lang = ? WHERE token = ? AND item_id = ?").bind(sub.endpoint, sub.p256dh, sub.auth, lang, token, itemId),
  ]);
  return (done.meta.changes ?? 0) > 0;
}
export async function dropWait(db: D1Database, itemId: string, token: string): Promise<void> {
  await db.prepare("DELETE FROM waits WHERE token = ? AND item_id = ?").bind(token, itemId).run();
}
/** Still waiting (not told, not back meanwhile). */
export async function stillWaits(db: D1Database, itemId: string, token: string): Promise<boolean> {
  return (await db.prepare("SELECT 1 AS yes FROM waits WHERE token = ? AND item_id = ?").bind(token, itemId).first()) !== null;
}
/** Those who have waited too long, and a good that's gone's. */
export async function expireWaits(db: D1Database, now: number): Promise<void> {
  await db.prepare("DELETE FROM waits WHERE created_at < ? AND item_id NOT IN (SELECT i.id FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1)").bind(now - WAIT_KEPT).run();
}

/** Goods that are back: the ones who waited and can't be told wait no more. (They see it when they look, and 我的 says 到货了.) */
export async function letGo(db: D1Database, itemIds: readonly string[]): Promise<void> {
  if (itemIds.length) await db.prepare("DELETE FROM waits WHERE item_id IN (SELECT value FROM json_each(?)) AND endpoint IS NULL").bind(JSON.stringify(itemIds)).run();
}

/** Goods back at once that one run tells of. */
const BACK_GOODS_MAX = 20;

/**
 * The goods somebody waits for that can be had again (all of them, or one list's): the phones that asked are told, the
 * first to ask first, as many as there are orders to be had (toTell) and `most` in all; they wait no more, and neither do
 * the ones that can't be told. The rest wait for the next look. Returns how many were told.
 */
export async function tellBack(env: Env, now: number, most: number, offerId?: string): Promise<number> {
  const db = env.DB;
  if (most <= 0) return 0;
  const { results: back } = await db
    .prepare(
      `SELECT i.id, i.offer_id, i.stock, i.sold, i.least FROM (SELECT DISTINCT item_id FROM waits) w CROSS JOIN items i ON i.id = w.item_id CROSS JOIN offers f ON f.id = i.offer_id CROSS JOIN shops s ON s.id = f.shop_id
       WHERE ${offerId === undefined ? "" : "i.offer_id = ?2 AND "}(i.stock IS NULL OR i.stock - i.sold >= i.least) AND s.status = 'live' AND s.demo = 0
         AND f.status = 'open' AND (f.kind = 'store' OR f.closes_at > ?1) AND (f.opens_at IS NULL OR f.opens_at <= ?1) AND ${HAD(now)} LIMIT ${BACK_GOODS_MAX}`,
    )
    .bind(now, ...(offerId === undefined ? [] : [offerId]))
    .all<Row>();
  if (!back.length) return 0;
  const looked = await lookGoods(db, back.map((row) => ({ offerId: text(row.offer_id), itemId: text(row.id) })), now);
  const phones = await db.batch<Row>(back.map((row) => db.prepare("SELECT token, endpoint, p256dh, auth, lang FROM waits WHERE item_id = ? AND endpoint IS NOT NULL ORDER BY created_at LIMIT ?").bind(row.id, most)));
  const sends: { sub: KeptSub; message: PushMessage }[] = [];
  const marks: D1PreparedStatement[] = [];
  back.forEach((row, at) => {
    const ref = `${text(row.offer_id)}:${text(row.id)}`;
    const good = looked.get(ref);
    if (!good?.left) return;
    const waiting = phones[at].results;
    // (one word a phone a go: a second good's news for it waits for the next)
    const now_ = waiting.slice(0, toTell(nowOf(numOrNull(row.stock), num(row.sold)), num(row.least), waiting.length)).filter((phone) => !sends.some((send) => send.sub.endpoint === phone.endpoint)).slice(0, most - sends.length);
    for (const phone of now_) {
      const lang = readLang(phone.lang);
      sends.push({ sub: { ref, endpoint: text(phone.endpoint), p256dh: text(phone.p256dh), auth: text(phone.auth), lang }, message: stockedMessage(lang, good) });
      marks.push(db.prepare("DELETE FROM waits WHERE token = ?").bind(phone.token));
      // (the same phone may keep the good too, 收藏提醒: it isn't told twice that it's back)
      marks.push(db.prepare("UPDATE push_subs SET had = 1 WHERE kind = 'good' AND ref = ? AND endpoint = ?").bind(ref, phone.endpoint));
    }
  });
  // (marked first: a run cut short tells no one twice)
  await letGo(db, back.map((row) => text(row.id)));
  if (marks.length) await db.batch(marks);
  await sendPushes(env, sends, now);
  return sends.length;
}

/** How many of those who wait for these goods can be told by their phone. */
export async function phonesWaiting(db: D1Database, itemIds: readonly string[]): Promise<number> {
  if (!itemIds.length) return 0;
  return num((await db.prepare("SELECT COUNT(*) AS n FROM waits WHERE item_id IN (SELECT value FROM json_each(?)) AND endpoint IS NOT NULL").bind(JSON.stringify(itemIds)).first<Row>())?.n);
}
