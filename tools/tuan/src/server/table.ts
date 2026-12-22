// 桌码 (T91), kept: what a shop's tables may ask for, and what they asked (migrations/0075_tables.sql; the rules
// are src/engine/table.ts). Something asked twice by one phone is asked once, and it's seen to by whoever got there
// first. What's brought goes on the bill of whoever has the table, in src/server/bookings.ts.
import { codesIn, linesIn, WANT_MS, type At, type TableCodes, type TableWant, type WantStatus, type WantWhat } from "../engine/table";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");

const COLS = "id, shop_id, kind, place, what, lines, status, created_at, updated_at";
const wantOf = (r: Row): TableWant => ({
  id: text(r.id),
  shopId: text(r.shop_id),
  kind: text(r.kind) || null,
  place: num(r.place),
  what: r.what as WantWhat,
  lines: linesIn(r.lines),
  status: r.status as WantStatus,
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
});

/** What a shop's codes do; null where it never made any. */
export async function codesOf(db: D1Database, shopId: string): Promise<TableCodes | null> {
  return codesIn((await db.prepare("SELECT codes FROM shops WHERE id = ?").bind(shopId).first<Row>())?.codes);
}
export async function saveCodes(db: D1Database, shopId: string, codes: TableCodes): Promise<void> {
  await db.prepare("UPDATE shops SET codes = ? WHERE id = ?").bind(JSON.stringify(codes), shopId).run();
}

/** What a shop's tables want that nobody has seen to, the longest waiting first; what was asked long ago isn't wanted any more. */
export async function wantsOf(db: D1Database, shopId: string, now: number): Promise<TableWant[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM wants WHERE shop_id = ? AND created_at > ? AND status = 'new' ORDER BY created_at LIMIT 200`).bind(shopId, now - WANT_MS).all<Row>();
  return results.map(wantOf);
}
/** What one table has asked for since a moment, the newest first. */
export async function wantsAt(db: D1Database, shopId: string, at: At, since: number): Promise<TableWant[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM wants WHERE shop_id = ? AND created_at >= ? AND kind = ? AND place = ? ORDER BY created_at DESC LIMIT 40`).bind(shopId, since, at.kind ?? "", at.place).all<Row>();
  return results.map(wantOf);
}
export async function wantById(db: D1Database, id: string): Promise<TableWant | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM wants WHERE id = ?`).bind(id).first<Row>();
  return row ? wantOf(row) : null;
}

/** Something a table asks for; false where it was sent before: it's asked once. */
export async function addWant(db: D1Database, key: string, { id, shopId, kind, place, what, lines, createdAt }: TableWant): Promise<boolean> {
  const done = await db
    .prepare("INSERT INTO wants (id, shop_id, client_key, kind, place, what, lines, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8) ON CONFLICT (shop_id, client_key) DO NOTHING")
    .bind(id, shopId, key, kind ?? "", place, what, lines.length ? JSON.stringify(lines) : "", createdAt)
    .run();
  return done.meta.changes > 0;
}
/** Seen to, or not to be had, or put back; false where somebody else got there first. */
export async function settleWant(db: D1Database, one: TableWant, status: WantStatus, now: number): Promise<boolean> {
  return (await db.prepare("UPDATE wants SET status = ?3, updated_at = ?4 WHERE id = ?1 AND status = ?2").bind(one.id, one.status, status, now).run()).meta.changes > 0;
}
/** 结台: nobody's there to bring anything to, and whoever wanted to pay has. `only`: 加时, which gives just that. */
export async function clearWants(db: D1Database, shopId: string, at: At, now: number, only: WantWhat | null = null): Promise<void> {
  await db
    .prepare("UPDATE wants SET status = CASE what WHEN 'order' THEN 'no' ELSE 'done' END, updated_at = ?4 WHERE shop_id = ?1 AND kind = ?2 AND place = ?3 AND status = 'new' AND (?5 IS NULL OR what = ?5)")
    .bind(shopId, at.kind ?? "", at.place, now, only)
    .run();
}

/** 换台: what they wanted goes with them. */
export async function carryWants(db: D1Database, shopId: string, from: At, to: At, since: number): Promise<void> {
  await db.prepare("UPDATE wants SET kind = ?4, place = ?5 WHERE shop_id = ?1 AND kind = ?2 AND place = ?3 AND created_at >= ?6 AND status = 'new'").bind(shopId, from.kind ?? "", from.place, to.kind ?? "", to.place, since).run();
}

/** For the merchant's home: how many things are wanted at each of these shops. */
export async function wantSums(db: D1Database, shopIds: readonly string[], now: number): Promise<Map<string, number>> {
  if (!shopIds.length) return new Map();
  const { results } = await db.prepare(`SELECT shop_id, COUNT(*) AS n FROM wants WHERE status = 'new' AND created_at > ? AND shop_id IN (${shopIds.map(() => "?").join(", ")}) GROUP BY shop_id`).bind(now - WANT_MS, ...shopIds).all<Row>();
  return new Map(results.map((row): [string, number] => [text(row.shop_id), num(row.n)]));
}
