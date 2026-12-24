// 有位告诉我 (T128), kept: which phones wait for a time that's full (migrations/0089_seats.sql; the rules are
// src/engine/seats.ts). Told from the timer, and at once when somebody calls off (tellSeats in worker.ts).
import type { SeatWanted } from "../engine/seats";
import type { PushLang, PushSub } from "../engine/push";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);

/** The most who may wait at one shop; whoever comes after is thanked and not kept. */
const SEATS_MAX = 300;

export interface SeatRow extends SeatWanted {
  token: string;
  shopId: string;
  until: number;
  /** where it can be told; null where it can't */
  sub: PushSub | null;
  lang: PushLang;
  toldAt: number | null;
}
const COLS = "token, shop_id, kind, day, at, minutes, until, endpoint, p256dh, auth, lang, told_at";
const rowOf = (row: Row): SeatRow => ({
  token: text(row.token),
  shopId: text(row.shop_id),
  kind: text(row.kind),
  day: text(row.day),
  at: typeof row.at === "number" ? row.at : null,
  minutes: num(row.minutes),
  until: num(row.until),
  sub: row.endpoint ? { endpoint: text(row.endpoint), p256dh: text(row.p256dh), auth: text(row.auth) } : null,
  lang: row.lang === "en" ? "en" : "zh",
  toldAt: typeof row.told_at === "number" ? row.told_at : null,
});

/** A phone waits (`sub`: it can be told; one that can't still counts). One phone once a time: asked again, its newest stands. */
export async function addSeat(db: D1Database, shopId: string, token: string, wanted: SeatWanted, until: number, sub: PushSub | null, lang: PushLang, now: number): Promise<void> {
  const { kind, day, at, minutes } = wanted;
  await db.batch([
    ...(sub ? [db.prepare("DELETE FROM seat_waits WHERE shop_id = ? AND kind = ? AND day = ? AND at IS ? AND minutes = ? AND endpoint = ?").bind(shopId, kind, day, at, minutes, sub.endpoint)] : []),
    db
      .prepare(`INSERT INTO seat_waits (token, shop_id, kind, day, at, minutes, until, endpoint, p256dh, auth, lang, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12 WHERE (SELECT COUNT(*) FROM seat_waits WHERE shop_id = ?2) < ${SEATS_MAX}`)
      .bind(token, shopId, kind, day, at, minutes, until, sub?.endpoint ?? null, sub?.p256dh ?? null, sub?.auth ?? null, lang, now),
  ]);
}
/** …and where that phone can be told, once it has said it may be. False where it waits no more. */
export async function wireSeat(db: D1Database, token: string, sub: PushSub, lang: PushLang): Promise<boolean> {
  const [, done] = await db.batch([
    db.prepare("DELETE FROM seat_waits WHERE token != ?1 AND endpoint = ?2 AND EXISTS (SELECT 1 FROM seat_waits w WHERE w.token = ?1 AND w.shop_id = seat_waits.shop_id AND w.kind = seat_waits.kind AND w.day = seat_waits.day AND w.at IS seat_waits.at AND w.minutes = seat_waits.minutes)").bind(token, sub.endpoint),
    db.prepare("UPDATE seat_waits SET endpoint = ?, p256dh = ?, auth = ?, lang = ? WHERE token = ?").bind(sub.endpoint, sub.p256dh, sub.auth, lang, token),
  ]);
  return (done.meta.changes ?? 0) > 0;
}
export async function dropSeats(db: D1Database, tokens: readonly string[]): Promise<void> {
  if (tokens.length) await db.prepare("DELETE FROM seat_waits WHERE token IN (SELECT value FROM json_each(?))").bind(JSON.stringify(tokens)).run();
}
export async function seatsByToken(db: D1Database, tokens: readonly string[]): Promise<SeatRow[]> {
  if (!tokens.length) return [];
  const { results } = await db.prepare(`SELECT ${COLS} FROM seat_waits WHERE token IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(tokens)).all<Row>();
  return results.map(rowOf);
}

/** Who waits at a shop, the first to ask first. */
export async function seatsAt(db: D1Database, shopId: string, now: number): Promise<SeatRow[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM seat_waits INDEXED BY seat_waits_shop WHERE shop_id = ? AND until > ? ORDER BY created_at LIMIT ${SEATS_MAX}`).bind(shopId, now).all<Row>();
  return results.map(rowOf);
}
/** The shops where somebody waits, a few of them, never the same few every time. */
export async function shopsWaitedAt(db: D1Database, now: number, most: number): Promise<string[]> {
  const { results } = await db.prepare("SELECT DISTINCT shop_id FROM seat_waits WHERE until > ? ORDER BY random() LIMIT ?").bind(now, most).all<Row>();
  return results.map((row) => text(row.shop_id));
}
/** Told now; or full again, so they wait like the rest. */
export async function markSeats(db: D1Database, told: readonly string[], again: readonly string[], now: number): Promise<void> {
  const mark = (tokens: readonly string[], at: number | null) => (tokens.length ? [db.prepare("UPDATE seat_waits SET told_at = ? WHERE token IN (SELECT value FROM json_each(?))").bind(at, JSON.stringify(tokens))] : []);
  const marks = [...mark(told, now), ...mark(again, null)];
  if (marks.length) await db.batch(marks);
}
/** What's past goes. */
export async function expireSeats(db: D1Database, now: number): Promise<void> {
  await db.prepare("DELETE FROM seat_waits WHERE until <= ?").bind(now).run();
}
