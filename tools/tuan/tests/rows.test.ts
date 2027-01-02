// 单子再多也不慢 (T104): a store with five months of orders and a hall with five months of bookings, and how many rows of
// the database each address reads. The free plan reads five million a day for all of changle.ca, so nothing that's opened
// or asked again all day may read what came before; what's opened now and then may read each order a few times, no more.
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { SINCE_HEADER, TAIL_HEADER, type BookingPage, type DeskPage, type Made, type MyHome, type MyOfferPage, type OfferPage, type OrderPage, type Same } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { ROSTER_SHOWN } from "../src/engine/view";
import { ensureSchema } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { talliesHold } from "./holds";
import { offerDoc } from "./sample";

/** Orders at the store, and bookings at the hall: one every three hours. */
const MANY = 1200;
const EVERY = 3 * 3_600_000;
/** What an address that's opened, or asks again, all day long may read: far less than one row for each of those. */
const FEW = 450;

// ---------- a database that says how many rows it read ----------

let read = 0;
let worst: { rows: number; sql: string } = { rows: 0, sql: "" };
const counted = <R extends D1Result>(result: R, sql: string): R => {
  const rows = result.meta.rows_read;
  read += rows;
  if (rows > worst.rows) worst = { rows, sql };
  return result;
};
const made = new WeakMap<D1PreparedStatement, { real: D1PreparedStatement; sql: string }>();
function statement(real: D1PreparedStatement, sql: string): D1PreparedStatement {
  const one = {
    bind: (...values: unknown[]) => statement(real.bind(...values), sql),
    all: async () => counted(await real.all(), sql),
    run: async () => counted(await real.run(), sql),
    first: async (column?: string) => {
      const row = counted(await real.all<Record<string, unknown>>(), sql).results[0] ?? null;
      return column && row ? row[column] : row;
    },
  } as unknown as D1PreparedStatement;
  made.set(one, { real, sql });
  return one;
}
const DB = {
  prepare: (sql: string) => statement(env.DB.prepare(sql), sql),
  batch: async (list: D1PreparedStatement[]) => {
    const real = list.map((one) => made.get(one)!);
    return (await env.DB.batch(real.map((one) => one.real))).map((result, at) => counted(result, real[at].sql));
  },
} as unknown as D1Database;

let nth = 0;
interface Sent {
  session?: string;
  tail?: string;
  since?: string;
  body?: unknown;
}
/** What an address answers, with the rows it read. */
async function ask<T>(path: string, { session, tail, since, body }: Sent = {}): Promise<{ status: number; data: T; rows: number; by: string }> {
  read = 0;
  worst = { rows: 0, sql: "" };
  const headers = new Headers({ "cf-connecting-ip": `198.51.108.${++nth % 250}` });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set(TAIL_HEADER, tail);
  if (since) headers.set(SINCE_HEADER, since);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan${path}`, { method: body === undefined ? "GET" : "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) }), { ...env, DB });
  const text = await res.text();
  return { status: res.status, data: (res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text) as T, rows: read, by: `${worst.rows} of them: ${worst.sql.replace(/\s+/g, " ").slice(0, 160)}` };
}
const LEADER = SESSION.leader;
const key = () => makeCode(() => Math.random(), 24);

const RICE = "rows-rice";
const HALL = "rows-hall";
let store = "";
let code = "";

beforeAll(async () => {
  await ensureSchema(env.DB);
  for (const [slug, name, kind] of [[RICE, "大米铺（测试）", "leader"], [HALL, "八号台球（测试）", "play"]]) {
    expect((await ask("/api/admin/shops", { session: SESSION.owner, body: { slug, name, kind, contact: "微信 rows-test", listed: true, members: ["leader@example.com"] } })).status).toBe(200);
  }
  store = (await ask<Made>(`/api/my/shops/${RICE}/offers`, { session: LEADER, body: offerDoc(Date.now() + 5 * 86_400_000) })).data.id;
  const plan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 6, minutes: null }], week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [],
    step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: true, address: "", note: "",
  };
  expect((await ask(`/api/my/shops/${HALL}/booking`, { session: LEADER, body: plan })).status).toBe(200);

  // five months of it: paid, handed over, weighed; come and gone (made-up people, 400 numbers)
  const now = Date.now();
  const item = (await env.DB.prepare("SELECT id, name, unit, price FROM items WHERE offer_id = ? AND stock IS NULL ORDER BY pos LIMIT 1").bind(store).first<{ id: string; name: string; unit: string; price: number }>())!;
  const point = (await env.DB.prepare("SELECT id FROM pickup_points WHERE offer_id = ? ORDER BY pos LIMIT 1").bind(store).first<{ id: string }>())!;
  const hall = (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(HALL).first<{ id: string }>())!;
  const each = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${MANY})`;
  await env.DB.batch([
    // (a group buy takes so many orders and no more; 常开店 goes on for as long as the shop does)
    env.DB.prepare("UPDATE offers SET kind = 'store', closes_at = ?2 WHERE id = ?1").bind(store, now + 400 * 86_400_000),
    env.DB.prepare(`${each} INSERT INTO orders (code, offer_id, seq, client_key, name, phone, phone_key, how, pickup_id, status, paid_at, picked_at, goods, final, pieces, noticed, review_told, created_at, updated_at)
      SELECT 'R' || printf('%05d', i), ?1, i, 'r' || i, '王小明', printf('604555%04d', i % 400), printf('604555%04d', i % 400), 'pickup', ?2, 'confirmed', ?3 - (${MANY} - i) * ${EVERY} - 3600000, ?3 - (${MANY} - i) * ${EVERY} - 3600000, ?4, ?4, 1, 1, 1, ?3 - (${MANY} - i) * ${EVERY} - 7200000, ?3 FROM n`).bind(store, point.id, now, item.price),
    env.DB.prepare(`${each} INSERT INTO order_items (order_code, item_id, pos, name, unit, price, qty) SELECT 'R' || printf('%05d', i), ?1, 0, ?2, ?3, ?4, 1000 FROM n`).bind(item.id, item.name, item.unit, item.price),
    env.DB.prepare(`${each} INSERT INTO reviews (order_code, shop_id, name, goods, stars, words, reply, created_at, noticed, ref) SELECT 'R' || printf('%05d', i), (SELECT shop_id FROM offers WHERE id = ?1), '王*明', ?2, 5, '很好', '谢谢', ?3 - i * 60000, 1, 'r' || printf('%09d', i) FROM n WHERE i % 2 = 0`).bind(store, item.name, now),
    env.DB.prepare(`${each} INSERT INTO bookings (code, shop_id, client_key, kind, what, price, place, at, end_at, name, phone, phone_key, status, source, here_at, done_at, asked_at, amount, created_at, updated_at)
      SELECT 'B' || printf('%05d', i), ?1, 'b' || i, 'pool', '中式八球', 1800, 1 + i % 6, ?2 - i * ${EVERY}, ?2 - i * ${EVERY} + 3600000, '林小姐', printf('778555%04d', i % 400), printf('778555%04d', i % 400), 'done', 'online', ?2 - i * ${EVERY}, ?2 - i * ${EVERY} + 3600000, 1, 1800, ?2 - i * ${EVERY}, ?2 FROM n`).bind(hall.id, now - 3_600_000),
  ]);
  // (the first look after so many changes works the shop's past out: once, not each time)
  await ask("/api/home");
  await ask("/api/my", { session: LEADER });

  const page = (await ask<OfferPage>(`/api/offers/${store}`)).data;
  const bought = page.items.find((one) => one.id === item.id)!;
  const placed = await ask<OrderPage>(`/api/offers/${store}/orders`, { body: { key: key(), name: "王小明", phone: "604 555 0101", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: bought.id, qty: bought.least }] } });
  expect(placed.status, JSON.stringify(placed.data)).toBe(201);
  code = placed.data.order.code;
  expect(placed.rows, `an order placed. ${placed.by}`).toBeLessThan(FEW);
}, 60_000);

const few = async <T,>(what: string, path: string, sent: Sent = {}): Promise<T> => {
  const got = await ask<T>(path, sent);
  expect(got.status, `${what}: ${JSON.stringify(got.data).slice(0, 200)}`).toBeLessThan(300);
  expect(got.rows, `${what} (${path}). ${got.by}`).toBeLessThan(FEW);
  return got.data;
};

describe("with five months of orders behind it", () => {
  it("what buyers open reads no order but theirs", async () => {
    await few("home", "/");
    await few("home, asked", "/api/home");
    await few("the shop's page", `/s/${RICE}`);
    await few("a search", `/api/search?q=${encodeURIComponent("大米")}`);
    const page = await few<OfferPage>("the group buy", `/api/offers/${store}`);
    // (the count is of all of them; the list has the latest)
    expect(page.orders).toBe(MANY + 1);
    expect(page.roster).toHaveLength(ROSTER_SHOWN);
    expect(page.roster.at(-1)?.seq).toBe(MANY + 1);
    await few("a good", `/api/offers/${store}/goods/${page.items[1].id}`);
    await few("its reviews", `/api/shops/${RICE}/reviews`);
    await few("an order", `/api/orders/${code}`, { tail: "0101" });
    await few("我的", "/api/orders/mine", { body: { orders: [{ code, tail: "0101" }] } });
  });

  it("home, 商家 and the first of all the goods, opened again: a row for each shop and a few more (src/server/standing.ts)", async () => {
    for (const path of ["/", "/shops", "/api/home", "/api/goods", "/sitemap.xml"]) {
      await ask(path);
      const got = await ask(path);
      expect(got.status, path).toBe(200);
      expect(got.rows, `${path}. ${got.by}`).toBeLessThan(12);
    }
  });

  it("the shop's people: home, orders, one order moved; and what's on the page to edit", async () => {
    const home = await few<MyHome>("the back office", "/api/my", { session: LEADER });
    expect(home.shops.find((shop) => shop.slug === RICE)?.offers[0]).toMatchObject({ orders: MANY + 1 });
    const { orders } = (await ask<DeskPage>(`/api/my/shops/${RICE}/orders`, { session: LEADER })).data;
    expect(orders[0]).toMatchObject({ code });
    for (const move of [{ do: "confirm" }, { do: "picked", on: true }]) await few(`an order: ${move.do}`, `/api/my/orders/${code}`, { session: LEADER, body: move });
    await few("the back office after it", "/api/my", { session: LEADER });
    await few("the group buy to edit", `/api/my/offers/${store}/doc`, { session: LEADER });
    await few("the site's to-do list", "/api/owner/tasks", { session: SESSION.owner });
    await few("the shop's reviews", `/api/my/shops/${RICE}/reviews`, { session: LEADER });
    await talliesHold();
  });

  it("a hall: its page, a booking made and moved, its board, the screen on its wall", async () => {
    await few("its page", `/s/${HALL}`);
    await few("the times it has", `/api/shops/${HALL}/booking`);
    await few("the screen on its wall", `/api/shops/${HALL}/screen`);
    const at = Math.ceil((Date.now() + EVERY) / 1_800_000) * 1_800_000;
    const { booking } = await few<BookingPage>("a booking", `/api/shops/${HALL}/bookings`, { body: { key: key(), kind: "pool", at, minutes: 60, people: 2, name: "林小姐", phone: "778 555 0101" } });
    await few("looked at", `/api/bookings/${booking.code}`, { tail: "0101" });
    await few("its board", `/api/my/shops/${HALL}/bookings`, { session: LEADER });
    for (const move of ["here", "done"]) await few(`the desk: ${move}`, `/api/my/bookings/${booking.code}`, { session: LEADER, body: { do: move } });
  });

  it("what's opened now and then reads each order a few times at the most", async () => {
    for (const [what, path] of [
      ["orders", `/api/my/shops/${RICE}/orders`],
      ["a store's own orders", `/api/my/offers/${store}`],
      ["customers", `/api/my/shops/${RICE}/customers`],
      ["a hall's customers", `/api/my/shops/${HALL}/customers`],
      ["payments", `/api/my/shops/${RICE}/payments`],
      ["the report", `/api/my/shops/${RICE}/report`],
      ["a hall's report", `/api/my/shops/${HALL}/report`],
      ["coupons", `/api/my/shops/${RICE}/gifts`],
    ]) {
      const got = await ask(path, { session: LEADER });
      expect(got.status, what).toBe(200);
      expect(got.rows, `${what} (${path}). ${got.by}`).toBeLessThan(MANY * 10);
    }
  });

  /** The cron's look so many minutes past the start of a day (UTC), whatever the time is: what it read. */
  const look = async (minute: number): Promise<number> => {
    read = 0;
    worst = { rows: 0, sql: "" };
    const day = 86_400_000;
    await worker.scheduled!({ scheduledTime: Math.floor(Date.now() / day) * day + minute * 60_000, cron: "*/10 * * * *", noRetry() {} } as ScheduledController, { ...env, DB } as Env, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
    return read;
  };
  it("the look every ten minutes for what's to be sent, and each hour for the best sellers", async () => {
    expect(await look(30), `${worst.rows} of them: ${worst.sql.replace(/\s+/g, " ").slice(0, 160)}`).toBeLessThan(FEW * 2);
    // (热门 15 counts a quiet month's orders when there's been one since the last count, each a few times over; not again before the next)
    expect(await look(60)).toBeLessThan(MANY * 5);
    expect(await look(120), `${worst.rows} of them: ${worst.sql.replace(/\s+/g, " ").slice(0, 160)}`).toBeLessThan(FEW * 2);
  });
});

describe("没变就不重读: a page that looks again", () => {
  const PAGES = ["/api/my", `/api/my/shops/${RICE}/orders`, `/api/my/shops/${HALL}/bookings`, `/api/my/shops/${HALL}/customs`, `/api/shops/${HALL}/screen`];

  it("is told nothing has changed, from a few rows, and all of it once something has", async () => {
    for (const path of [...PAGES, `/api/my/offers/${store}`]) {
      const session = path.startsWith("/api/my") ? LEADER : undefined;
      const { rev } = (await ask<{ rev?: string }>(path, { session })).data;
      expect(rev, path).toMatch(/^\d+\.\d+$/);
      const again = await ask<Same>(path, { session, since: rev });
      expect(again.data, path).toEqual({ same: true, rev, now: again.data.now });
      expect(again.rows, `${path}. ${again.by}`).toBeLessThan(20);
      expect((await ask<Same>(path, { session, since: "1.1" })).data, path).not.toHaveProperty("same");
    }
    // the store's orders after one is moved: as they are now
    const path = `/api/my/offers/${store}`;
    const before = (await ask<MyOfferPage & { rev: string }>(path, { session: LEADER })).data;
    await ask(`/api/my/orders/${code}`, { session: LEADER, body: { do: "picked", on: false } });
    const after = (await ask<MyOfferPage & { rev: string }>(path, { session: LEADER, since: before.rev })).data;
    expect(after.rev).not.toBe(before.rev);
    expect(after.orders.find((order) => order.code === code)).toMatchObject({ pickedAt: null });
  });

  it("only its own people are told so: the count is no way in", async () => {
    const { rev } = (await ask<{ rev: string }>(`/api/my/shops/${RICE}/orders`, { session: LEADER })).data;
    expect((await ask(`/api/my/shops/${RICE}/orders`, { session: SESSION.visitor, since: rev })).status).toBe(403);
    expect((await ask(`/api/my/shops/${RICE}/orders`, { since: rev })).status).toBe(401);
  });
});
