// 帮人开店 (T122), kept: the shops the site's owner got ready for somebody (migrations/0086_gives.sql; the rules are
// src/engine/give.ts). A shop is taken once: who gets it is settled by the statement that says so, and everything that
// follows (its address and words, that it's open, who runs it, the declaration they ticked) goes in with it or not at all.
import type { NewApplication } from "../engine/apply";
import type { Give, NewGive } from "../engine/give";
import { legacyKind } from "../engine/types";
import { factsOf, refusedByTable, storedLook } from "./store";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const giveOf = (row: Row): Give => ({ key: text(row.key), until: num(row.until), seenAt: typeof row.seen_at === "number" ? row.seen_at : null });

/** How many shops wait to be taken. */
export async function givesWaiting(db: D1Database): Promise<number> {
  return num(await db.prepare("SELECT COUNT(*) AS n FROM gives WHERE taken_at IS NULL").first<number>("n"));
}

/** A shop got ready for somebody: waiting, run by nobody yet. False when its address is another shop's. */
export async function insertGive(db: D1Database, slug: string, { name, kind }: NewGive, shopId: string, key: string, until: number, now: number): Promise<boolean> {
  try {
    await db.batch([
      db.prepare("INSERT INTO shops (id, slug, name, kind, category, about, contact, pay, permit, tagline, status, created_at, look) VALUES (?, ?, ?, ?, ?, '', '', '', '', '', 'pending', ?, '')").bind(shopId, slug, name, legacyKind(kind), kind, now),
      db.prepare("INSERT INTO gives (shop_id, key, made_at, until) VALUES (?, ?, ?, ?)").bind(shopId, key, now, until),
    ]);
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** Its link anew: the last one stops working. Null when it was taken already, or was never one of these. */
export async function renewGive(db: D1Database, shopId: string, key: string, until: number, now: number): Promise<Give | null> {
  const row = await db.prepare("UPDATE gives SET key = ?2, until = ?3, made_at = ?4, seen_at = NULL WHERE shop_id = ?1 AND taken_at IS NULL RETURNING key, until, seen_at").bind(shopId, key, until, now).first<Row>();
  return row ? giveOf(row) : null;
}

/** The shops waiting to be taken, by address. */
export async function givesOf(db: D1Database): Promise<Map<string, Give>> {
  const { results } = await db.prepare("SELECT s.slug, g.key, g.until, g.seen_at FROM gives g JOIN shops s ON s.id = g.shop_id WHERE g.taken_at IS NULL").all<Row>();
  return new Map(results.map((row) => [text(row.slug), giveOf(row)]));
}

/** What a link leads to: its shop, and whether it can still be taken. Null for a key nobody was sent. */
export async function giveAt(db: D1Database, key: string): Promise<{ shopId: string; slug: string; until: number; takenBy: string | null } | null> {
  const row = await db.prepare("SELECT g.shop_id, g.until, g.taken_at, g.email, s.slug FROM gives g JOIN shops s ON s.id = g.shop_id WHERE g.key = ?").bind(key).first<Row>();
  return row ? { shopId: text(row.shop_id), slug: text(row.slug), until: num(row.until), takenBy: row.taken_at === null ? null : text(row.email) } : null;
}

/** A phone opened it (kept at most once in ten minutes). */
export async function sawGive(db: D1Database, key: string, now: number): Promise<void> {
  await db.prepare("UPDATE gives SET seen_at = ?2 WHERE key = ?1 AND taken_at IS NULL AND COALESCE(seen_at, 0) < ?3").bind(key, now, now - 600_000).run();
}

/**
 * The shop is theirs: its address and words as they left them, open, and run by their account, with the declaration they
 * ticked kept as any other shop's (applications). "gone": somebody was a moment quicker, or its link ran out.
 */
export async function takeGive(db: D1Database, shopId: string, key: string, app: NewApplication, { id: uid, email }: { id: string; email: string }, now: number): Promise<"ok" | "taken" | "gone"> {
  const { slug, words, declared } = app;
  // (only where the first statement gave it to this account, just now)
  const theirs = "EXISTS (SELECT 1 FROM gives WHERE shop_id = ?1 AND taken_at = ?2 AND email = ?3)";
  try {
    const [taken] = await db.batch([
      db.prepare("UPDATE gives SET taken_at = ?2, email = ?3 WHERE shop_id = ?1 AND key = ?4 AND taken_at IS NULL AND until > ?2").bind(shopId, now, email, key),
      db
        .prepare(`UPDATE shops SET status = 'live', slug = ?4, name = ?5, kind = ?6, category = ?7, about = ?8, contact = ?9, pay = ?10, permit = ?11, tagline = ?12, pays = ?13, permits = ?14, look = COALESCE(?15, look)
          WHERE id = ?1 AND status = 'pending' AND ${theirs}`)
        .bind(shopId, now, email, slug, words.name, legacyKind(words.kind), words.kind, words.about, words.contact, words.pay, words.permit, words.tagline, ...factsOf(words), app.look ? storedLook(app.look) : null),
      db.prepare(`INSERT INTO shop_members (shop_id, email, uid, added_at) SELECT ?1, ?3, ?4, ?2 WHERE ${theirs} ON CONFLICT (shop_id, email) DO UPDATE SET role = 'full'`).bind(shopId, now, email, uid),
      db.prepare(`INSERT INTO applications (shop_id, email, uid, note, declared, state, sent_at, decided_at) SELECT ?1, ?3, ?5, '', ?4, 'accepted', ?2, ?2 WHERE ${theirs}`).bind(shopId, now, email, declared, uid),
    ]);
    return taken.meta.changes ? "ok" : "gone";
  } catch (e) {
    refusedByTable(e);
    return "taken";
  }
}
