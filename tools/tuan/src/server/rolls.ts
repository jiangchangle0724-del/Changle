// 每周都开 (T154; the rules: src/engine/rolls.ts, the columns: 0096_weekly.sql): the timer puts up the next of the group buys
// that come round every week, and an old one's page finds the one that's on now. A new group buy is read and kept here for
// its merchant too (POST /tuan/api/my/shops/<slug>/offers), so the two can't differ.
import { isArea } from "../engine/areas";
import { awayIn } from "../engine/away";
import { makeCode, OFFER_LENGTH } from "../engine/ids";
import { readOffer, type NewOffer, type OfferError } from "../engine/offer";
import { nextUpMessage } from "../engine/push";
import { heldWhy, nextInput, nextTimes, QUIET_MAX, ROLL_WITHIN, weeklyIn, type HeldWhy, type KeptWeekly } from "../engine/rolls";
import { missed } from "./faults";
import { sendPushes, subsOf } from "./push";
import { insertOffer, loadBook, membersOf, offerByKey, pointDoors, readDailies, readMeals, readOnDays, readPacks, readTaxed } from "./store";
import { wordsDue } from "./words";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** The offer reader validates points in input order. Keep only a known area on each. */
export function readAreas(input: Record<string, unknown> | null, points: { area?: string }[]): boolean {
  const raw = input?.points;
  if (!Array.isArray(raw)) return !points.length;
  return points.every((point, i) => {
    const area = raw[i]?.area;
    if (area !== undefined && area !== "" && !isArea(area)) return false;
    point.area = area || undefined;
    return true;
  });
}

/** A new group buy's document, read whole. */
export function readNew(input: Record<string, unknown> | null, now: number): { ok: true; offer: NewOffer } | { ok: false; error: OfferError; at?: number } {
  const read = readOffer(input, now);
  if (!read.ok) return read;
  if (!readAreas(input, read.offer.points)) return { ok: false, error: "place" };
  if (!readPacks(input, read.offer.items) || !readMeals(input, read.offer.items) || !readTaxed(input, read.offer.items) || !readDailies(input, read.offer.items, [], false) || !readOnDays(input, read.offer.items, [], false)) return { ok: false, error: "item" };
  return read;
}

/** …and kept, under an id of its own: that id, or the one it was kept under when it was sent before (`key`). null: it couldn't be. */
export async function keepNew(db: D1Database, shopId: string, offer: NewOffer, now: number, key: string | null): Promise<string | null> {
  for (let tries = 0; tries < 3; tries++) {
    const id = makeCode(rand, OFFER_LENGTH, true);
    if (await insertOffer(db, shopId, offer, id, () => makeCode(rand, 10, true), now, key)) return id;
    const winner = key && (await offerByKey(db, shopId, key));
    if (winner) return winner;
  }
  return null;
}

/** 再开一团: the ones that come one after another are a series, under the first one's id. The one this starts from joins it (a shop's own; "" for any other). */
export async function seriesFrom(db: D1Database, shopId: string, from: string): Promise<string> {
  const row = await db.prepare("SELECT series FROM offers WHERE id = ? AND shop_id = ? AND kind = 'group'").bind(from, shopId).first<Row>();
  if (!row) return "";
  if (row.series) return text(row.series);
  await db.prepare("UPDATE offers SET series = id WHERE id = ? AND series = ''").bind(from).run();
  return from;
}

export interface After {
  id: string;
  title: string;
  closesAt: number;
  opensAt: number | null;
}
const afterOf = (row: Row | null): After | null => (row ? { id: text(row.id), title: text(row.title), closesAt: num(row.closes_at), opensAt: numOrNull(row.opens_at) } : null);
/** The one of its series that's on now, or is up and still to open: the first to close. For an old one's page. */
export async function onNow(db: D1Database, series: string, but: string, now: number): Promise<After | null> {
  return series ? afterOf(await db.prepare("SELECT id, title, closes_at, opens_at FROM offers WHERE series = ? AND id != ? AND status = 'open' AND closes_at > ? ORDER BY closes_at LIMIT 1").bind(series, but, now).first<Row>()) : null;
}
/** The one that came right after it, whatever has become of it, for its merchant. */
export async function cameAfter(db: D1Database, series: string, id: string): Promise<After | null> {
  return series ? afterOf(await db.prepare("SELECT id, title, closes_at, opens_at FROM offers WHERE series = ?1 AND created_at > (SELECT created_at FROM offers WHERE id = ?2) AND status != 'draft' ORDER BY created_at LIMIT 1").bind(series, id).first<Row>()) : null;
}

/** Its merchant's word on whether it comes every week, and how. */
export async function setWeekly(db: D1Database, offerId: string, weekly: KeptWeekly | null): Promise<void> {
  const kept = weekly ? JSON.stringify(weekly) : "";
  // (a change that a page with it open for changing must hear of, as one saved there would be)
  await db.prepare("UPDATE offers SET weekly = ?2, series = CASE WHEN ?2 != '' AND series = '' THEN id ELSE series END, doc_rev = doc_rev + 1, doc_fields = json_patch(doc_fields, json_object('weekly', doc_rev + 1)) WHERE id = ?1 AND kind = 'group' AND weekly != ?2").bind(offerId, kept).run();
}

// (its orders that stand, and those of them that somebody has done something about)
const STANDING = "(SELECT COUNT(*) FROM orders o WHERE o.offer_id = f.id AND o.status != 'cancelled')";
const ANSWERED = "(SELECT COUNT(*) FROM orders o WHERE o.offer_id = f.id AND (o.status = 'confirmed' OR (o.status = 'new' AND (o.paid_at IS NOT NULL OR o.picked_at IS NOT NULL))))";

/** Why a closed one's next isn't up yet: it waits, or no more come (src/engine/rolls.ts heldWhy); null when it's just about to be. */
export async function whyHeld(db: D1Database, offerId: string, weekly: KeptWeekly): Promise<HeldWhy | null> {
  const row = await db.prepare(`SELECT ${STANDING} AS standing, ${ANSWERED} AS answered FROM offers f WHERE f.id = ?`).bind(offerId).first<Row>();
  return heldWhy({ standing: num(row?.standing), answered: num(row?.answered), quiet: weekly.quiet });
}

/**
 * Each run of the timer: the group buys that come every week and have closed, whose next isn't up, `most` of them a run. The
 * next is kept as if its merchant had sent it, under a key of the one before it, so a run cut short puts up no second one.
 * The phones that asked on the old one's page to be told are told of the new one (开团提醒), and its merchant's phones hear that it's
 * up, to send on. An example shop's is left alone. How many were put up.
 */
export async function rollOffers(env: Env, now: number, most = 2): Promise<number> {
  const db = env.DB;
  const { results } = await db
    .prepare(
      `SELECT * FROM (
         SELECT f.id, f.shop_id, f.series, f.weekly, f.closes_at, s.slug, s.name, s.away_from, s.away_until, ${STANDING} AS standing, ${ANSWERED} AS answered
         FROM offers f JOIN shops s ON s.id = f.shop_id
         WHERE f.weekly != '' AND f.closes_at <= ?1 AND f.closes_at > ?1 - ${ROLL_WITHIN} AND f.kind = 'group' AND f.status IN ('open', 'closed') AND s.status = 'live' AND s.demo = 0
           AND NOT EXISTS (SELECT 1 FROM offers n WHERE n.series = f.series AND n.created_at > f.created_at AND n.status != 'draft')
       ) WHERE answered > 0 OR (standing = 0 AND COALESCE(json_extract(weekly, '$.quiet'), 0) + 1 < ${QUIET_MAX}) ORDER BY closes_at LIMIT ?2`,
    )
    .bind(now, most)
    .all<Row>();
  let up = 0;
  for (const row of results) {
    const id = text(row.id);
    const weekly = weeklyIn(row.weekly);
    if (!weekly) continue;
    try {
      const next = await rollOne(db, id, text(row.shop_id), text(row.series) || id, weekly, num(row.standing) === 0, awayIn(row.away_from, row.away_until, ""), now);
      if (!next) continue;
      up += 1;
      const subs = await subsOf(db, "merchant", await membersOf(db, text(row.shop_id), 3));
      await sendPushes(env, subs.map((sub) => ({ sub, message: nextUpMessage(sub.lang, { ...next, shop: text(row.name) }) })), now);
    } catch (e) {
      missed("weekly", e);
    }
  }
  return up;
}

async function rollOne(db: D1Database, id: string, shopId: string, series: string, weekly: KeptWeekly, quiet: boolean, away: ReturnType<typeof awayIn>, now: number): Promise<After | null> {
  const [book, doors] = await Promise.all([loadBook(db, id), pointDoors(db, id)]);
  if (!book) return null;
  const times = nextTimes(book.offer.closesAt, weekly, now, away);
  const read = readNew(nextInput(book, doors, times), now);
  if (!read.ok) {
    // (it was a group buy a week ago: only a rule that's since been tightened turns it down)
    missed("weekly", `${read.error} ${read.at ?? ""}`, "refused");
    return null;
  }
  const offer: NewOffer = { ...read.offer, series, weekly: { opens: weekly.opens, ...(quiet ? { quiet: (weekly.quiet ?? 0) + 1 } : {}) } };
  const next = await keepNew(db, shopId, offer, now, `weekly:${id}`);
  if (!next) return null;
  // (its new dates are new words, to be put into the other language like any a merchant writes: src/server/words.ts)
  await wordsDue(db, shopId, now);
  // (开团提醒: one open at once has its opening as now, so that the phones that asked are told: remindOpens)
  await db.batch([
    db.prepare("UPDATE OR REPLACE push_subs SET ref = ?2 WHERE kind = 'offer' AND ref = ?1").bind(id, next),
    db.prepare("UPDATE offers SET opens_at = ?2, opens_told = 0 WHERE id = ?1 AND opens_at IS NULL AND EXISTS (SELECT 1 FROM push_subs WHERE kind = 'offer' AND ref = ?1)").bind(next, now),
  ]);
  return { id: next, title: offer.title, closesAt: offer.closesAt, opensAt: offer.opensAt };
}

