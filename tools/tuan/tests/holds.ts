// 单子再多也不慢 (T104): what is kept instead of being added up (migrations/0077_tallies.sql) holds, whatever a test did.
import { env } from "cloudflare:workers";
import { expect } from "vitest";
import { dueOf } from "../src/engine/summary";

/** What a merchant's page looks at again every few seconds: each answer says how many changes it's as of (`rev`). */
const LOOKED = /^\/my(?:$|\/offers\/[^/]+$|\/shops\/[^/]+\/(?:orders|bookings|customs)(?:\?|$))/;
const had = new Map<string, { rev: string; answer: string }>();
const bare = (data: object) => JSON.stringify({ ...data, now: 0, rev: 0 });
/** 没变就不重读: two answers as of the same count say the same. (A change that isn't counted would leave a page as it was.) */
export function sameAsCounted(path: string, session: string | undefined, data: unknown): void {
  if (!LOOKED.test(path) || !data || typeof data !== "object" || typeof (data as { rev?: unknown }).rev !== "string") return;
  const { rev } = data as { rev: string };
  const before = had.get(`${session} ${path}`);
  if (before?.rev === rev) expect(bare(data), `${path}: as of ${rev} both times`).toBe(before.answer);
  had.set(`${session} ${path}`, { rev, answer: bare(data) });
}

/** How many wrong tries at a code are counted (src/server/gate.ts, `tried`). */
export const triesAt = async (code: string): Promise<number> => (await env.DB.prepare("SELECT SUM(used) AS n FROM gates WHERE key = ?").bind(`tail:${code}`).first<number>("n")) ?? 0;

interface Tallied {
  id: string;
  orders: number;
  due: number;
  handed: number;
  sales: number;
}
/** Every group buy's counts, and every shop's of its reviews, visits and custom orders, are what adding them up again gives. */
export async function talliesHold(): Promise<void> {
  const db = env.DB;
  const orders = (await db.prepare("SELECT offer_id, status, goods, fee, final, off, gst, pst, tip, refunded, picked_at FROM orders").all<Record<string, number | null> & { offer_id: string; status: "new" | "confirmed" | "cancelled" }>()).results;
  const counted = new Map<string, Tallied>();
  for (const { id } of (await db.prepare("SELECT id FROM offers").all<{ id: string }>()).results) counted.set(id, { id, orders: 0, due: 0, handed: 0, sales: 0 });
  for (const row of orders) {
    const at = counted.get(row.offer_id);
    if (!at || row.status === "cancelled") continue;
    const n = (key: string) => row[key] ?? 0;
    at.orders += 1;
    if (row.final !== null) at.due += dueOf({ goods: n("goods"), fee: n("fee"), final: row.final, off: n("off"), refunded: n("refunded"), gst: n("gst"), pst: n("pst"), tip: n("tip") });
    if (row.picked_at === null) continue;
    at.handed += 1;
    at.sales += Math.max(0, (row.final ?? n("goods") + n("fee")) - n("off") - n("refunded"));
  }
  const kept = (await db.prepare("SELECT offer_id AS id, orders, due, handed, sales FROM offer_tally ORDER BY offer_id").all<Tallied>()).results;
  expect(kept).toEqual([...counted.values()].sort((a, b) => (a.id < b.id ? -1 : 1)));
  const said = (table: string) => `SELECT s.id, ${table} FROM shops s`;
  const reviews = await db.prepare(`${said("COUNT(r.ref) AS n, COALESCE(SUM(r.stars), 0) AS total, COALESCE(SUM(r.reply = ''), 0) AS waiting, COALESCE(SUM(r.photos != '[]'), 0) AS shots")} LEFT JOIN reviews r ON r.shop_id = s.id AND r.hidden = 0 GROUP BY s.id ORDER BY s.id`).all();
  expect((await db.prepare("SELECT shop_id AS id, n, total, waiting, shots FROM review_tally ORDER BY shop_id").all()).results).toEqual(reviews.results);
  // 预约和定制 (T105): the visits that are over, what was made and collected, and what they came to
  const over = (table: "bookings" | "customs", cents: "amount" | "price") => `(SELECT COUNT(*) FROM ${table} v WHERE v.shop_id = s.id AND v.status = 'done') AS ${table}, (SELECT COALESCE(SUM(v.${cents}), 0) FROM ${table} v WHERE v.shop_id = s.id AND v.status = 'done') AS ${cents}`;
  const been = await db.prepare(`${said(`${over("bookings", "amount")}, ${over("customs", "price")}`)} ORDER BY s.id`).all();
  expect((await db.prepare("SELECT shop_id AS id, visits AS bookings, took AS amount, made AS customs, made_for AS price FROM came_tally ORDER BY shop_id").all()).results).toEqual(been.results);
}
