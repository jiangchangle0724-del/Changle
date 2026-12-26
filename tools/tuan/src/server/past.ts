// 单子再多也不慢 (T104): what a shop's whole past comes to, for its pages: how many customers it has and how many came
// back, and how many orders had each good (已售). It takes a look through every order the shop ever had, so it's worked out
// only once something in it has changed, and kept (shop_facts, migrations/0077_tallies.sql, where the triggers count the
// changes). What's a plain sum, how many orders a group buy has and what they come to, the triggers keep themselves
// (offer_tally, review_tally).
import { WRITTEN } from "../engine/types";

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const text = (v: unknown): string => (typeof v === "string" ? v : "");

/** What stands between a good and its option in an order's line. */
const OPTION = " · ";
/** A shop with this many orders or fewer always has its numbers to the order; what sells best is, with a third as many. */
const EXACT_TO = 300;
/** A larger one's are worked out again once they're this old for each order it has (6,000 orders: after 3 hours or so), and in half a day at the most. */
const MS_AN_ORDER = 2_000;
const OLDEST = 12 * 3_600_000;

export interface ShopPast {
  /** customers (phone numbers with an order that stands, a visit that's over, or something made to order and collected), and the ones with two or more of them */
  buyers: number;
  again: number;
  /** orders that stand with a line of this name, by what stands before its first dot; and by the whole of it, for those with one */
  sold: Record<string, number>;
  whole: Record<string, number>;
  /** …and by the good itself, for the shop's own goods (常开店) */
  goods: Record<string, number>;
}
const NOTHING: ShopPast = { buyers: 0, again: 0, sold: {}, whole: {}, goods: {} };

/** How many orders that stand had a good of this name, or an option of it. */
export function soldIn(past: ShopPast | undefined, name: string): number {
  if (!past) return 0;
  if (!name.includes(OPTION)) return Object.hasOwn(past.sold, name) ? past.sold[name] : 0;
  // (a good with a dot in its own name)
  return Object.entries(past.whole).reduce((sum, [line, n]) => (line === name || line.startsWith(name + OPTION) ? sum + n : sum), 0);
}

/** What was kept still holds: nothing it's made from has changed, or there's so much of it that a while old will do. */
const stillGood = (row: Row, now: number, exactTo = EXACT_TO): boolean => {
  const n = num(row.n);
  return row.kept === row.had || (n > exactTo && now - num(row.at) < Math.min(OLDEST, n * MS_AN_ORDER));
};
/** (as of the count of changes it was asked at: a change meanwhile has it worked out again) */
const keepFacts = (db: D1Database, id: string, had: number, now: number, n: number, facts: object) =>
  db.prepare("INSERT INTO shop_facts (shop_id, had, at, n, facts) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (shop_id) DO UPDATE SET had = excluded.had, at = excluded.at, n = excluded.n, facts = excluded.facts").bind(id, had, now, n, JSON.stringify(facts)).run();

const asKept = (facts: unknown): ShopPast | null => {
  try {
    const kept = JSON.parse(text(facts)) as Partial<ShopPast>;
    return { ...NOTHING, ...kept };
  } catch {
    return null;
  }
};

async function workOut(db: D1Database, shopId: string): Promise<{ past: ShopPast; n: number }> {
  const theirs = "FROM offers f JOIN orders o ON o.offer_id = f.id";
  // (these are told to buyers: what a shop wrote down itself, 记一单, isn't among them)
  const standing = `f.shop_id = ?1 AND o.status != 'cancelled' AND o.source IS NOT '${WRITTEN}'`;
  const lines = `${theirs} JOIN order_items l ON l.order_code = o.code WHERE ${standing}`;
  const [who, sold, whole, goods] = await db.batch<Row>([
    db.prepare(`SELECT COUNT(*) AS buyers, COALESCE(SUM(n >= 2), 0) AS again, COALESCE(SUM(n), 0) AS n FROM (SELECT COUNT(*) AS n FROM (
        SELECT o.phone_key ${theirs} WHERE ${standing} AND o.phone_key != ''
        UNION ALL SELECT phone_key FROM bookings WHERE shop_id = ?1 AND status = 'done' AND phone_key != ''
        UNION ALL SELECT phone_key FROM customs WHERE shop_id = ?1 AND status = 'done' AND phone_key != ''
      ) GROUP BY phone_key)`).bind(shopId),
    db.prepare(`SELECT CASE instr(l.name, '${OPTION}') WHEN 0 THEN l.name ELSE substr(l.name, 1, instr(l.name, '${OPTION}') - 1) END AS name, COUNT(DISTINCT o.code) AS n ${lines} GROUP BY 1`).bind(shopId),
    db.prepare(`SELECT l.name, COUNT(DISTINCT o.code) AS n ${lines} AND instr(l.name, '${OPTION}') > 0 GROUP BY 1`).bind(shopId),
    db.prepare(`SELECT l.item_id AS name, COUNT(*) AS n ${lines} AND f.kind = 'store' GROUP BY 1`).bind(shopId),
  ]);
  const by = (rows: { results: Row[] }) => Object.fromEntries(rows.results.map((row) => [text(row.name), num(row.n)]));
  const one = who.results[0] ?? {};
  return { past: { buyers: num(one.buyers), again: num(one.again), sold: by(sold), whole: by(whole), goods: by(goods) }, n: num(one.n) };
}

/** What each of these shops' past comes to: as it was kept while nothing has changed it, else worked out again (a large one's not each time). `offers`: the shops of these group buys, where which they are isn't known yet. */
export async function shopPasts(db: D1Database, of: readonly string[], now = Date.now(), offers = false): Promise<Map<string, ShopPast>> {
  const ids = [...new Set(of)];
  if (!ids.length) return new Map();
  const { results } = await db
    .prepare(`SELECT r.shop_id, r.had, f.had AS kept, f.at, f.n, f.facts FROM shop_revs r LEFT JOIN shop_facts f ON f.shop_id = r.shop_id
      WHERE r.shop_id IN (SELECT ${offers ? "shop_id FROM offers WHERE id IN (SELECT value FROM json_each(?))" : "value FROM json_each(?)"})`)
    .bind(JSON.stringify(ids))
    .all<Row>();
  const out = new Map<string, ShopPast>();
  await Promise.all(
    results.map(async (row) => {
      const id = text(row.shop_id);
      const kept = typeof row.facts === "string" ? asKept(row.facts) : null;
      if (kept && stillGood(row, now)) return void out.set(id, kept);
      const { past, n } = await workOut(db, id);
      out.set(id, past);
      await keepFacts(db, id, num(row.had), now, n, past);
    }),
  );
  return out;
}

export interface Best {
  name: string;
  orders: number;
}
/** What these shops sell best since `since` (by how many orders that stand had it, the most first, `limit` at most): kept the same way, a day's window at a time. */
export async function bestLately(db: D1Database, shopIds: readonly string[], since: number, limit: number, now = Date.now()): Promise<Map<string, Best[]>> {
  const ids = [...new Set(shopIds)];
  if (!ids.length) return new Map();
  const { results } = await db
    .prepare(`SELECT r.shop_id, r.had, f.had AS kept, f.at, f.n, f.facts FROM shop_revs r LEFT JOIN shop_facts f ON f.shop_id = r.shop_id || '${LATELY}' WHERE r.shop_id IN (SELECT value FROM json_each(?))`)
    .bind(JSON.stringify(ids))
    .all<Row>();
  const out = new Map<string, Best[]>();
  await Promise.all(
    results.map(async (row) => {
      const id = text(row.shop_id);
      const kept = bestKept(row.facts);
      if (kept?.since === since && stillGood(row, now, EXACT_TO / 3)) return void out.set(id, kept.best.slice(0, limit));
      const { results: goods } = await db
        .prepare(
          `SELECT l.name, COUNT(*) AS n, SUM(COUNT(*)) OVER () AS had FROM offers f JOIN orders o ON o.offer_id = f.id JOIN order_items l ON l.order_code = o.code
           WHERE f.shop_id = ? AND o.created_at >= ? AND o.status != 'cancelled' GROUP BY l.name ORDER BY n DESC, l.name LIMIT ?`,
        )
        .bind(id, since, limit)
        .all<Row>();
      const best = goods.map((good) => ({ name: text(good.name), orders: num(good.n) }));
      out.set(id, best);
      await keepFacts(db, id + LATELY, num(row.had), now, num(goods[0]?.had), { since, best });
    }),
  );
  return out;
}
/** (its row in shop_facts, beside the shop's own) */
const LATELY = ":lately";
const bestKept = (facts: unknown): { since: number; best: Best[] } | null => {
  try {
    const kept = JSON.parse(text(facts)) as { since?: unknown; best?: unknown };
    return typeof kept.since === "number" && Array.isArray(kept.best) ? { since: kept.since, best: kept.best as Best[] } : null;
  } catch {
    return null;
  }
};

// ---------- 没变就不重读 ----------

const REVS = "SELECT COUNT(*) AS n, COALESCE(SUM(rev), 0) AS rev FROM shop_revs";
const revIn = (row: Row | null): string => `${num(row?.n)}.${num(row?.rev)}`;
/** How many times anything a shop's pages show has changed: the same as last time, and nothing has. */
export const revOf = async (db: D1Database, shopId: string): Promise<string> => revIn(await db.prepare(`${REVS} WHERE shop_id = ?`).bind(shopId).first<Row>());
/** …and of all the shops an account runs, or (`all`: the site's owner) of every shop. A shop more or fewer counts too. */
export const revOfAccount = async (db: D1Database, email: string, all: boolean): Promise<string> =>
  revIn(await (all ? db.prepare(REVS) : db.prepare(`${REVS} WHERE shop_id IN (SELECT shop_id FROM shop_members WHERE email = ?)`).bind(email)).first<Row>());
