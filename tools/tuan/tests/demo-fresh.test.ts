// 示例店不过期 (T71): the demo shops' group buys, 定时开团 and 限时特价 move forward once a day; other shops never do,
// and nobody hears of a demo shop. Made-up shops and goods only.
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { CLOSE_SOON, FILL_TO, OPEN_LATER, SALE_AGAIN, VISITS_KEPT, clearDemoVisits, freshenDemos } from "../src/server/demo";
import { ensureSchema } from "../src/server/schema";
import { lookGoods, opensDue, untoldGifts } from "../src/server/store";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const db = env.DB;
// (a Tuesday's 8:15 pm Vancouver, for weekdays and hours to keep)
const now = Date.UTC(2027, 0, 6, 4, 15);

interface OfferRow { id: string; closes_at: number; opens_at: number | null; doc_rev: number; doc_fields: string }
interface ItemRow { id: string; sale_price: number | null; sale_from: number | null; sale_until: number | null }
const offers = async (shop: string) => (await db.prepare("SELECT id, closes_at, opens_at, doc_rev, doc_fields FROM offers WHERE shop_id = ? ORDER BY id").bind(shop).all<OfferRow>()).results;
const items = async (shop: string) =>
  (await db.prepare("SELECT i.id, i.sale_price, i.sale_from, i.sale_until FROM items i JOIN offers f ON f.id = i.offer_id WHERE f.shop_id = ? ORDER BY i.id").bind(shop).all<ItemRow>()).results;
const offer = async (shop: string, id: string) => (await offers(shop)).find((row) => row.id === id)!;
const item = async (shop: string, id: string) => (await items(shop)).find((row) => row.id === id)!;

/** A shop with what goes stale: a group buy closing in 3 days, one closing tonight, one closed, one put up ahead, two far off; three sales. */
async function shop(id: string, demo: boolean) {
  const at = (offset: number) => now + offset;
  await db.batch([
    db.prepare("INSERT INTO shops (id, slug, name, status, created_at, demo) VALUES (?, ?, ?, 'live', ?, ?)").bind(id, `${id}-fresh`, `Made-up ${id}`, at(-90 * DAY), demo ? 1 : 0),
    ...[
      [`${id}-a-soon`, at(3 * DAY + 2 * 3_600_000), null],
      [`${id}-a-tonight`, at(3 * 3_600_000), null],
      [`${id}-b-closed`, at(-2 * DAY), null],
      [`${id}-c-ahead`, at(8 * DAY), at(DAY)],
      [`${id}-d-far`, at(30 * DAY), null],
      [`${id}-e-opened`, at(25 * DAY), at(-60_000)],
    ].map(([offerId, closes, opens]) =>
      db.prepare("INSERT INTO offers (id, shop_id, title, status, closes_at, opens_at, kind, created_at) VALUES (?, ?, 'Made-up group buy', 'open', ?, ?, 'group', ?)").bind(offerId, id, closes, opens, at(-30 * DAY)),
    ),
    db.prepare("INSERT INTO offers (id, shop_id, title, status, closes_at, kind, created_at) VALUES (?, ?, 'Shelf', 'open', ?, 'store', ?)").bind(`${id}-store`, id, at(3650 * DAY), at(-30 * DAY)),
    ...[
      [`${id}-1-ending`, 500, at(-20 * DAY), at(DAY)],
      [`${id}-2-ended`, 600, at(-40 * DAY), at(-5 * DAY)],
      [`${id}-3-fine`, 700, at(-DAY), at(20 * DAY)],
    ].map(([itemId, sale, from, until], pos) =>
      db.prepare("INSERT INTO items (id, offer_id, pos, name, price, sale_price, sale_from, sale_until) VALUES (?, ?, ?, 'Made-up good', 900, ?, ?, ?)").bind(itemId, `${id}-store`, pos, sale, from, until),
    ),
    db.prepare("INSERT INTO gifts (id, batch, shop_id, phone_key, off, min, until, created_at) VALUES (?, 'b', ?, 'k', 500, 0, ?, ?)").bind(`${id}-gift`, id, at(30 * DAY), at(-60_000)),
  ]);
}

beforeAll(async () => {
  await ensureSchema(db);
  await shop("demo", true);
  await shop("plain", false);
});

describe("示例店不过期", () => {
  it("moves the demo shop's dates by whole weeks, keeps everything else, and a second run the same day changes nothing", async () => {
    const plainBefore = [await offers("plain"), await items("plain")];
    const demoBefore = await offers("demo");
    await freshenDemos(db, now);

    // taking orders, closing in 3 days: as it was
    expect(await offer("demo", "demo-a-soon")).toEqual(demoBefore.find((row) => row.id === "demo-a-soon"));
    // closing before tomorrow's look: next week's now, same weekday and hour
    const soon = await offer("demo", "demo-a-tonight");
    const soonWas = demoBefore.find((row) => row.id === "demo-a-tonight")!;
    expect(soon.closes_at).toBe(soonWas.closes_at + WEEK);
    expect(soon.opens_at).toBeNull();
    // (an open editor hears of it)
    expect(soon.doc_rev).toBe(soonWas.doc_rev + 1);
    expect(JSON.parse(soon.doc_fields)).toMatchObject({ closesAt: soon.doc_rev });

    // closed by its time: taking orders again, this week
    expect((await offer("demo", "demo-b-closed")).closes_at).toBe(now + 5 * DAY);
    // weeks off, or opened a minute ago and closing in 25 days: this week's too, the same weekday and hour
    for (const [id, was] of [["demo-d-far", now + 30 * DAY], ["demo-e-opened", now + 25 * DAY]] as const) {
      const { closes_at } = await offer("demo", id);
      expect((was - closes_at) % WEEK).toBe(0);
      expect(closes_at).toBeGreaterThanOrEqual(now + CLOSE_SOON);
      expect(closes_at).toBeLessThan(now + CLOSE_SOON + WEEK);
    }

    // put up ahead, opening tomorrow: still ahead, its length kept
    const ahead = await offer("demo", "demo-c-ahead");
    expect((ahead.opens_at! - (now + DAY)) % WEEK).toBe(0);
    expect(ahead.opens_at).toBeGreaterThanOrEqual(now + OPEN_LATER);
    expect(ahead.opens_at).toBeLessThan(now + OPEN_LATER + WEEK);
    expect(ahead.closes_at - ahead.opens_at!).toBe(7 * DAY);
    expect(JSON.parse(ahead.doc_fields)).toMatchObject({ opensAt: ahead.doc_rev, closesAt: ahead.doc_rev });

    // sales ending soon or ended: the same price again, from now for four weeks; the one with weeks left, as it was
    expect(await item("demo", "demo-1-ending")).toEqual({ id: "demo-1-ending", sale_price: 500, sale_from: now, sale_until: now + SALE_AGAIN });
    expect(await item("demo", "demo-2-ended")).toEqual({ id: "demo-2-ended", sale_price: 600, sale_from: now, sale_until: now + SALE_AGAIN });
    expect(await item("demo", "demo-3-fine")).toEqual({ id: "demo-3-fine", sale_price: 700, sale_from: now - DAY, sale_until: now + 20 * DAY });
    expect(JSON.parse((await offer("demo", "demo-store")).doc_fields)).toHaveProperty("items.sale");

    // an ordinary shop: untouched
    expect([await offers("plain"), await items("plain")]).toEqual(plainBefore);

    // again the same day (or an hour on): nothing moves
    const once = [await offers("demo"), await items("demo")];
    await freshenDemos(db, now);
    await freshenDemos(db, now + 3_600_000);
    expect([await offers("demo"), await items("demo")]).toEqual(once);
  });

  it("T72: a demo shop's good running out gets more, by its least order; an ordinary shop's never does", async () => {
    const stockOf = async (id: string) => await db.prepare("SELECT stock, sold FROM items WHERE id = ?").bind(id).first<{ stock: number | null; sold: number }>();
    for (const shopId of ["demo", "plain"]) {
      await db.batch([
        ...[
          // [id, stock, sold, least]: 3 left of 1; 60 left; no count at all; 1 left of a half-unit step
          [`${shopId}-low`, 6000, 3000, 1000],
          [`${shopId}-plenty`, 61_000, 1000, 1000],
          [`${shopId}-uncounted`, null, 9000, 1000],
          [`${shopId}-halves`, 4000, 3500, 500],
        ].map(([id, stock, sold, least], pos) =>
          db.prepare("INSERT INTO items (id, offer_id, pos, name, price, stock, sold, least, step) VALUES (?, ?, ?, 'Made-up good', 900, ?, ?, ?, ?)").bind(id, `${shopId}-store`, 10 + pos, stock, sold, least, least),
        ),
      ]);
    }
    await freshenDemos(db, now);
    expect(await stockOf("demo-low")).toEqual({ stock: 3000 + FILL_TO * 1000, sold: 3000 });
    expect(await stockOf("demo-plenty")).toEqual({ stock: 61_000, sold: 1000 });
    expect(await stockOf("demo-uncounted")).toEqual({ stock: null, sold: 9000 });
    expect(await stockOf("demo-halves")).toEqual({ stock: 3500 + FILL_TO * 500, sold: 3500 });
    expect(JSON.parse((await offer("demo", "demo-store")).doc_fields)).toHaveProperty("items.stock");
    for (const id of ["plain-low", "plain-halves"]) expect((await stockOf(id))?.stock).toBe(id === "plain-low" ? 6000 : 4000);
    // the same day again: nothing more
    const rev = (await offer("demo", "demo-store")).doc_rev;
    await freshenDemos(db, now + 3_600_000);
    expect(await stockOf("demo-low")).toEqual({ stock: 3000 + FILL_TO * 1000, sold: 3000 });
    expect((await offer("demo", "demo-store")).doc_rev).toBe(rev);
  });

  it("T126: the good that's sold out for show, with its made-up few who wait, stays sold out; one that's back every morning is left to that", async () => {
    const stockOf = async (id: string) => await db.prepare("SELECT stock, sold FROM items WHERE id = ?").bind(id).first<{ stock: number | null; sold: number }>();
    await db.batch([
      db.prepare("INSERT INTO items (id, offer_id, pos, name, price, stock, sold, least, step) VALUES ('demo-shown', 'demo-store', 20, 'Made-up cake', 900, 7000, 7000, 1000, 1000), ('demo-daily', 'demo-store', 21, 'Made-up bun', 900, 7000, 6000, 1000, 1000)"),
      db.prepare("UPDATE items SET daily = 24000, daily_on = '2026-12-20' WHERE id = 'demo-daily'"),
      db.prepare("INSERT INTO waits (token, item_id, created_at) VALUES ('example1', 'demo-shown', 1), ('example2', 'demo-shown', 2)"),
    ]);
    await freshenDemos(db, now);
    expect([await stockOf("demo-shown"), await stockOf("demo-daily")]).toEqual([{ stock: 7000, sold: 7000 }, { stock: 7000, sold: 6000 }]);
    // (a visitor's order from a week ago gives back what it held: still none of it there)
    await db.prepare("UPDATE items SET sold = 5000 WHERE id = 'demo-shown'").run();
    await clearDemoVisits(db, now);
    expect(await stockOf("demo-shown")).toEqual({ stock: 5000, sold: 5000 });
  });

  it("T72: a visitor's order at a demo shop goes after a week, with its lines and steps, giving back what it held; samples and other shops' stay", async () => {
    let seq = 100;
    const put = async (code: string, shopId: string, age: number, more: { sample?: boolean; cancelled?: boolean; qty?: number } = {}) => {
      const item = `${shopId}-3-fine`;
      await db.batch([
        db.prepare(`INSERT INTO orders (code, offer_id, seq, client_key, name, phone, phone_key, how, goods, pieces, created_at, updated_at, status, sample)
          VALUES (?1, ?2, ?3, ?1, 'Made-up buyer', '6045550100', '6045550100', 'pickup', 700, 1, ?4, ?4, ?5, ?6)`).bind(code, `${shopId}-store`, ++seq, now - age, more.cancelled ? "cancelled" : "new", more.sample ? 1 : 0),
        db.prepare("INSERT INTO order_items (order_code, item_id, pos, name, unit, price, qty) VALUES (?, ?, 0, 'Made-up good', 'box', 700, ?)").bind(code, item, more.qty ?? 1000),
        db.prepare("INSERT INTO order_steps (order_code, at, kind, who, name, note) VALUES (?, ?, 'placed', 'buyer', '', '')").bind(code, now - age),
        ...(more.cancelled ? [] : [db.prepare("UPDATE items SET sold = sold + ? WHERE id = ?").bind(more.qty ?? 1000, item)]),
      ]);
    };
    await put("VISITOLD", "demo", VISITS_KEPT + DAY);
    await put("VISITGONE", "demo", VISITS_KEPT + 2 * DAY, { cancelled: true, qty: 2000 });
    await put("VISITNEW", "demo", DAY);
    await put("SAMPLEOLD", "demo", 30 * DAY, { sample: true });
    await put("PLAINOLD", "plain", 30 * DAY);
    const sold = async (shopId: string) => (await db.prepare("SELECT sold FROM items WHERE id = ?").bind(`${shopId}-3-fine`).first<{ sold: number }>())?.sold;
    const left = async () => (await db.prepare("SELECT code FROM orders WHERE code IN ('VISITOLD','VISITGONE','VISITNEW','SAMPLEOLD','PLAINOLD') ORDER BY code").all<{ code: string }>()).results.map((row) => row.code);
    const lines = async (code: string) => (await db.prepare("SELECT (SELECT COUNT(*) FROM order_items WHERE order_code = ?1) + (SELECT COUNT(*) FROM order_steps WHERE order_code = ?1) AS n").bind(code).first<{ n: number }>())?.n;
    expect(await sold("demo")).toBe(3000);
    expect(await clearDemoVisits(db, now)).toBe(2);
    expect(await left()).toEqual(["PLAINOLD", "SAMPLEOLD", "VISITNEW"]);
    expect([await lines("VISITOLD"), await lines("VISITGONE"), await lines("VISITNEW")]).toEqual([0, 0, 2]);
    // (the old visitor's 1000 back on the shelf; the cancelled one had given its 2000 back already)
    expect(await sold("demo")).toBe(2000);
    expect(await sold("plain")).toBe(1000);
    // the same day again: nothing more
    expect(await clearDemoVisits(db, now + 3_600_000)).toBe(0);
  });

  it("tells no one of a demo shop: no 开团提醒, no 发券, no news of its goods", async () => {
    const due = (await opensDue(db, now, 0, 50)).map((one) => one.id);
    expect(due).toContain("plain-e-opened");
    expect(due).not.toContain("demo-e-opened");
    const gifts = (await untoldGifts(db, now - DAY, 50)).map((one) => one.id);
    expect(gifts).toContain("plain-gift");
    expect(gifts).not.toContain("demo-gift");
    const goods = await lookGoods(db, [{ offerId: "demo-1", itemId: "demo-1-ending" }, { offerId: "plain-1", itemId: "plain-1-ending" }], now);
    expect([...goods.values()].map((one) => [one.itemId, one.shop.demo])).toEqual([["demo-1-ending", true], ["plain-1-ending", undefined]]);
  });
});
