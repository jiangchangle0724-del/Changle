// 排队等位 (T85), kept: the numbers people took at each shop's door (migrations/0073_line.sql; the rules are
// src/engine/line.ts). A number is given in the statement that writes it, so two people at once get two; a change
// goes in only where nobody changed it since it was read.
import type { LineStatus, NewWaiter, Waiter } from "../engine/line";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);

const COLS = "code, shop_id, day, no, kind, what, people, name, phone, status, called_at, rev, created_at, updated_at";
const waiterOf = (r: Row): Waiter => ({
  code: text(r.code),
  shopId: text(r.shop_id),
  day: text(r.day),
  no: num(r.no),
  kind: text(r.kind),
  what: text(r.what),
  people: num(r.people),
  name: text(r.name),
  phone: text(r.phone),
  status: r.status as LineStatus,
  calledAt: numOrNull(r.called_at),
  rev: num(r.rev),
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
});

/** Who's in a shop's line on an evening, waiting or called; `since`: and whoever's left it since then (sat down, gave up, not there). */
export async function lineOf(db: D1Database, shopId: string, day: string, since = Number.MAX_SAFE_INTEGER): Promise<Waiter[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM line WHERE shop_id = ?1 AND day = ?2 AND (status IN ('waiting', 'called') OR updated_at > ?3) ORDER BY no LIMIT 300`).bind(shopId, day, since).all<Row>();
  return results.map(waiterOf);
}
export async function waiterByCode(db: D1Database, code: string): Promise<Waiter | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM line WHERE code = ?`).bind(code).first<Row>();
  return row ? waiterOf(row) : null;
}
export async function waiterByKey(db: D1Database, shopId: string, key: string): Promise<Waiter | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM line WHERE shop_id = ? AND client_key = ?`).bind(shopId, key).first<Row>();
  return row ? waiterOf(row) : null;
}

/** Someone takes the evening's next number (`after`: the first one comes after it); false where this phone sent it before (see waiterByKey), or another took that number at the same moment. */
export async function takeNumber(db: D1Database, shopId: string, code: string, key: string, one: NewWaiter, now: number, after = 0): Promise<boolean> {
  try {
    await db
      .prepare(
        `INSERT INTO line (code, shop_id, client_key, day, no, kind, what, people, name, phone, phone_key, created_at, updated_at)
         SELECT ?1, ?2, ?3, ?4, (SELECT COALESCE(MAX(no), ?12) + 1 FROM line WHERE shop_id = ?2 AND day = ?4), ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11`,
      )
      .bind(code, shopId, key, one.day, one.kind.id, one.kind.name, one.people, one.name, one.phone, one.phoneKey, now, after)
      .run();
    return true;
  } catch (e) {
    if (/UNIQUE/i.test(String(e))) return false;
    throw e;
  }
}

/** Called, seated, not there, put back, or given up; false where someone changed it since it was read. */
export async function changeWaiter(db: D1Database, one: Waiter, change: Pick<Waiter, "status" | "calledAt">, now: number): Promise<boolean> {
  const done = await db.prepare("UPDATE line SET status = ?3, called_at = ?4, rev = rev + 1, updated_at = ?5 WHERE code = ?1 AND rev = ?2").bind(one.code, one.rev, change.status, change.calledAt, now).run();
  return done.meta.changes > 0;
}

/** Whoever has just come to the front of a line, to be told so, once each. */
export async function toldNext(db: D1Database, code: string): Promise<boolean> {
  return (await db.prepare("UPDATE line SET told_next = 1 WHERE code = ? AND told_next = 0 AND status = 'waiting'").bind(code).run()).meta.changes > 0;
}

/** For the merchant's home: how many wait at each of these shops, on the evening each is in. */
export async function lineSums(db: D1Database, shops: readonly { shopId: string; day: string }[]): Promise<Map<string, number>> {
  if (!shops.length) return new Map();
  const { results } = await db
    .prepare(`SELECT shop_id, day, COUNT(*) AS n FROM line WHERE status = 'waiting' AND shop_id IN (${shops.map(() => "?").join(", ")}) GROUP BY shop_id, day LIMIT 500`)
    .bind(...shops.map((one) => one.shopId))
    .all<Row>();
  return new Map(shops.map(({ shopId, day }): [string, number] => [shopId, num(results.find((row) => row.shop_id === shopId && row.day === day)?.n)]));
}

/** 示例店: the numbers visitors took there more than so long ago go. */
export async function clearDemoLine(db: D1Database, before: number): Promise<void> {
  await db.prepare("DELETE FROM line WHERE created_at < ? AND shop_id IN (SELECT id FROM shops WHERE demo = 1)").bind(before).run();
}
