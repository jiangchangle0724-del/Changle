// 早上一条 (T119), read: which phones haven't heard today, and what's due at the shops their people run
// (src/engine/morning.ts; src/server/push.ts sends it). A few accounts a run, all of theirs in one go: the free plan's
// database takes so many questions a run and no more.
import { can } from "../engine/helpers";
import { NOTHING_DUE, together, type Morning } from "../engine/morning";
import { dayAfter, vancouverDay, vancouverTime } from "../engine/time";
import { membership } from "./store";

type Row = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);

/** Accounts with a phone that hears of new orders and hasn't been told of today. */
export async function morningsDue(db: D1Database, today: string, limit: number): Promise<string[]> {
  const { results } = await db.prepare("SELECT DISTINCT ref FROM push_subs INDEXED BY push_subs_mornings WHERE kind = 'merchant' AND morning = 1 AND told_day < ? ORDER BY ref LIMIT ?").bind(today, limit).all<Row>();
  return results.map((row) => text(row.ref));
}
/** Told, or with nothing to be told. */
export async function markMornings(db: D1Database, emails: readonly string[], today: string): Promise<void> {
  if (emails.length) await db.prepare("UPDATE push_subs SET told_day = ?1 WHERE kind = 'merchant' AND ref IN (SELECT value FROM json_each(?2))").bind(today, JSON.stringify(emails)).run();
}

/** What's due today for each of these accounts, at all the shops where they may handle orders. */
export async function morningsOf(db: D1Database, emails: readonly string[], now: number): Promise<Map<string, Morning>> {
  const out = new Map<string, Morning>();
  const { results: members } = await db
    .prepare("SELECT m.email, m.role, m.rights, m.shop_id FROM json_each(?1) j JOIN shop_members m ON m.email = j.value JOIN shops s ON s.id = m.shop_id WHERE s.status = 'live' AND s.demo = 0")
    .bind(JSON.stringify(emails))
    .all<Row>();
  const runs = members.filter((row) => can(membership(row).rights, "handle"));
  if (!runs.length) return out;
  const today = vancouverDay(now);
  const [from, to] = [vancouverTime(today, 0), vancouverTime(dayAfter(today, 1), 0)];
  const shops = JSON.stringify([...new Set(runs.map((row) => text(row.shop_id)))]);
  const at = "FROM json_each(?1) j CROSS JOIN offers f ON f.shop_id = j.value";
  const [slots, ready, made, booked, closing, waiting, wanted] = await db.batch<Row>([
    db.prepare(`SELECT f.shop_id, o.how, COUNT(*) AS n, MIN(o.slot_at) AS first ${at} CROSS JOIN orders o INDEXED BY orders_slot ON o.offer_id = f.id AND o.slot_at >= ?2 AND o.slot_at < ?3 WHERE o.status != 'cancelled' AND o.picked_at IS NULL GROUP BY f.shop_id, o.how`).bind(shops, from, to),
    // (to be brought, for no day in particular: once the goods are in)
    db.prepare(`SELECT f.shop_id, COUNT(*) AS n ${at} CROSS JOIN orders o INDEXED BY orders_to_bring ON o.offer_id = f.id AND o.how = 'delivery' AND o.status = 'confirmed' AND o.picked_at IS NULL LEFT JOIN delivery_rules d ON d.id = o.rule_id
      WHERE o.slot_at IS NULL AND (f.kind = 'store' OR f.arrived_at IS NOT NULL) AND COALESCE(json_extract(o.agreement, '$.rule.kind'), d.kind, 'area') != 'post' GROUP BY f.shop_id`).bind(shops),
    db.prepare("SELECT c.shop_id, COUNT(*) AS n FROM json_each(?1) j CROSS JOIN customs c INDEXED BY customs_by_shop ON c.shop_id = j.value WHERE c.status IN ('agreed', 'making', 'ready') AND c.day <= ?2 GROUP BY c.shop_id").bind(shops, today),
    db.prepare("SELECT b.shop_id, COUNT(*) AS n, MIN(b.at) AS first FROM json_each(?1) j CROSS JOIN bookings b INDEXED BY bookings_by_shop ON b.shop_id = j.value AND b.at >= ?2 AND b.at < ?3 WHERE b.status IN ('new', 'confirmed') GROUP BY b.shop_id").bind(shops, now, to),
    db.prepare(`SELECT f.shop_id, f.title, f.closes_at ${at} WHERE f.kind = 'group' AND f.status = 'open' AND f.closes_at > ?2 AND f.closes_at < ?3 AND (f.opens_at IS NULL OR f.opens_at <= ?2) ORDER BY f.closes_at LIMIT 100`).bind(shops, now, to),
    db.prepare(`SELECT shop_id, SUM(n) AS n FROM (
        SELECT f.shop_id, COUNT(*) AS n ${at} CROSS JOIN orders o INDEXED BY orders_new ON o.offer_id = f.id AND o.status = 'new' GROUP BY f.shop_id
        UNION ALL SELECT b.shop_id, COUNT(*) AS n FROM json_each(?1) j CROSS JOIN bookings b INDEXED BY bookings_by_shop ON b.shop_id = j.value AND b.at >= ?2 WHERE b.status = 'new' GROUP BY b.shop_id
        UNION ALL SELECT c.shop_id, COUNT(*) AS n FROM json_each(?1) j CROSS JOIN customs c INDEXED BY customs_by_shop ON c.shop_id = j.value WHERE c.status = 'new' GROUP BY c.shop_id
      ) GROUP BY shop_id`).bind(shops, now),
    // (到货告诉我, T126: who waits for what's sold out; from those who wait, who are few, not from all there is to sell)
    db.prepare(`SELECT f.shop_id, COUNT(*) AS n FROM waits w CROSS JOIN items i ON i.id = w.item_id CROSS JOIN offers f ON f.id = i.offer_id
      WHERE f.shop_id IN (SELECT value FROM json_each(?1)) AND f.status = 'open' AND f.closes_at > ?2 AND i.stock - i.sold < i.least GROUP BY f.shop_id`).bind(shops, now),
  ]);
  const days = new Map<string, Morning>();
  const put = (row: Row, more: (day: Morning) => Partial<Morning>) => {
    const was = days.get(text(row.shop_id)) ?? NOTHING_DUE;
    days.set(text(row.shop_id), { ...was, ...more(was) });
  };
  for (const row of slots.results) put(row, (day) => (row.how === "delivery" ? { bring: day.bring + num(row.n) } : { pick: num(row.n), pickAt: numOrNull(row.first) }));
  for (const row of ready.results) put(row, (day) => ({ bring: day.bring + num(row.n) }));
  for (const row of made.results) put(row, () => ({ made: num(row.n) }));
  for (const row of booked.results) put(row, () => ({ booked: num(row.n), bookedAt: numOrNull(row.first) }));
  for (const row of closing.results) put(row, (day) => ({ closing: day.closing + 1, closes: day.closes ?? { title: text(row.title), at: num(row.closes_at) } }));
  for (const row of waiting.results) put(row, () => ({ waiting: num(row.n) }));
  for (const row of wanted.results) put(row, () => ({ wanted: num(row.n) }));
  for (const row of runs) {
    const day = days.get(text(row.shop_id));
    if (day) out.set(text(row.email), together(out.get(text(row.email)) ?? NOTHING_DUE, day));
  }
  return out;
}
