// 送货路线 (T115, src/engine/run.ts), kept: a shop's rounds of deliveries, and the one an order is in. A round is one row
// with its stops in it, so a move writes one row whatever its length; two phones moving the same one at once can't write
// over each other (`rev`).
import { customRef, refCustom } from "../engine/custom";
import { RUN_MS, type Run, type Stop } from "../engine/run";
import type { Order } from "../engine/types";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);

/** A round as it's kept: whose account drives it, and how many times it has moved. */
export interface KeptRun extends Run {
  account: string;
  rev: number;
}
const COLS = "id, account, who, stops, rev, started_at, ended_at";
const runIn = (row: Row): KeptRun => ({ id: text(row.id), account: text(row.account), who: text(row.who), stops: JSON.parse(text(row.stops)) as Stop[], rev: num(row.rev), startedAt: num(row.started_at), endedAt: typeof row.ended_at === "number" ? row.ended_at : null });

/** 示例店: a few of its goods, for the deliveries made up there to have in them. */
export async function someGoods(db: D1Database, shopId: string): Promise<string[]> {
  const { results } = await db.prepare("SELECT DISTINCT i.name FROM offers f JOIN items i ON i.offer_id = f.id WHERE f.shop_id = ? AND f.kind = 'store' AND i.unit IN ('each', 'box', 'bag', 'pack', 'portion') ORDER BY i.pos LIMIT 5").bind(shopId).all<Row>();
  return results.map((row) => text(row.name));
}

/** The rounds a shop has on now, the first to set off first; and `also`, whatever became of it, for the page that has it open. */
export async function runsOn(db: D1Database, shopId: string, now: number, also = ""): Promise<KeptRun[]> {
  const { results } = await db
    .prepare(`SELECT ${COLS} FROM runs WHERE shop_id = ?1 AND ((started_at > ?2 AND ended_at IS NULL) OR id = ?3) ORDER BY started_at`)
    .bind(shopId, now - RUN_MS, also)
    .all<Row>();
  return results.map(runIn);
}

/** …of several shops at once, by their addresses. */
export async function roundsAt(db: D1Database, slugs: readonly string[], now: number): Promise<Map<string, KeptRun[]>> {
  const at = new Map<string, KeptRun[]>();
  if (!slugs.length) return at;
  const { results } = await db
    .prepare(`SELECT s.slug, ${COLS.replace(/\w+/g, "r.$&")} FROM json_each(?1) j JOIN shops s ON s.slug = j.value JOIN runs r ON r.shop_id = s.id WHERE r.started_at > ?2 AND r.ended_at IS NULL ORDER BY r.started_at`)
    .bind(JSON.stringify(slugs), now - RUN_MS)
    .all<Row>();
  for (const row of results) at.set(text(row.slug), [...(at.get(text(row.slug)) ?? []), runIn(row)]);
  return at;
}

/** One set off on: the round, and each of its orders in it (and of what was made to order, T118). */
export async function beginRun(db: D1Database, shopId: string, account: string, run: Run, by: string): Promise<void> {
  const codes = JSON.stringify(run.stops.flatMap(({ code }) => (refCustom(code) === null ? [code] : [])));
  const made = run.stops.flatMap(({ code }) => refCustom(code) ?? []);
  await db.batch([
    db.prepare("INSERT INTO runs (id, shop_id, account, who, stops, started_at) VALUES (?, ?, ?, ?, ?, ?)").bind(run.id, shopId, account, run.who, JSON.stringify(run.stops), run.startedAt),
    db.prepare("UPDATE orders SET run = ?1 WHERE code IN (SELECT value FROM json_each(?2))").bind(run.id, codes),
    // 订单动态: it's on its way
    db.prepare("INSERT INTO order_steps (order_code, at, kind, who, name) SELECT value, ?2, 'out', 'shop', ?3 FROM json_each(?1)").bind(codes, run.startedAt, by),
    ...(made.length ? [db.prepare("UPDATE customs SET run = ?1 WHERE code IN (SELECT value FROM json_each(?2))").bind(run.id, JSON.stringify(made))] : []),
  ]);
}

/** Moved: false when it moved meanwhile, by another phone. */
export async function saveRun(db: D1Database, run: Run, rev: number): Promise<boolean> {
  const done = await db.prepare("UPDATE runs SET stops = ?3, ended_at = ?4, rev = rev + 1 WHERE id = ?1 AND rev = ?2").bind(run.id, rev, JSON.stringify(run.stops), run.endedAt).run();
  return done.meta.changes > 0;
}

/** The round each of these orders is in now, where it's on. */
export async function runsWith(db: D1Database, codes: readonly string[], now: number): Promise<Map<string, KeptRun>> {
  if (!codes.length) return new Map();
  const { results } = await db
    .prepare(`SELECT o.code, ${COLS.replace(/\w+/g, "r.$&")} FROM json_each(?1) j JOIN orders o ON o.code = j.value JOIN runs r ON r.id = o.run WHERE r.ended_at IS NULL AND r.started_at > ?2`)
    .bind(JSON.stringify(codes), now - RUN_MS)
    .all<Row>();
  return new Map(results.map((row) => [text(row.code), runIn(row)]));
}
/** …and each of these made to order, by the name it has in a round. */
export async function runsWithMade(db: D1Database, codes: readonly string[], now: number): Promise<Map<string, KeptRun>> {
  if (!codes.length) return new Map();
  const { results } = await db
    .prepare(`SELECT c.code, ${COLS.replace(/\w+/g, "r.$&")} FROM json_each(?1) j JOIN customs c ON c.code = j.value JOIN runs r ON r.id = c.run WHERE r.ended_at IS NULL AND r.started_at > ?2`)
    .bind(JSON.stringify(codes), now - RUN_MS)
    .all<Row>();
  return new Map(results.map((row) => [customRef(text(row.code)), runIn(row)]));
}
/** Whether an order may be in one at all: brought to its door, agreed to, and not there yet. */
export const mayBeOut = (order: Pick<Order, "how" | "status" | "pickedAt">): boolean => order.how === "delivery" && order.status === "confirmed" && order.pickedAt === null;

/** Kept so long after it set off, and then gone: what was brought when stays with its order. */
const KEPT_MS = 60 * 86_400_000;
export async function expireRuns(db: D1Database, now: number): Promise<void> {
  await db.prepare("DELETE FROM runs WHERE started_at < ?").bind(now - KEPT_MS).run();
}
