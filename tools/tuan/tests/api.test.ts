// The Worker itself, inside the Workers runtime with a local D1 (the tables are made by the Worker,
// from migrations/). The rooms server it asks about sign-ins is a stand-in (tests/rooms/worker.ts).
// Every test starts its own shop and group buy, and comes from a network of its own.
import { STAMP_CODE } from "../src/engine/stamps";
import { ordersCsv } from "../src/engine/csv";
import { sheetOrder, CLERK, HELPERS_MAX, MANAGER, given } from "../src/engine/helpers";
import { orderMessage } from "../src/engine/push";
import { sampleBook } from "./sample";
import { dueOf } from "../src/engine/summary";
import { changeHelper, insertOrder, replaceOrder, loadBook, orderByCode, membersOf } from "../src/server/store";
import { GIFT_CODE } from "../src/engine/gifts";
import { INVITE_GIFTS_MAX } from "../src/engine/invite";
import type { CustomerNote } from "../src/engine/customers";
import type { Issue } from "../src/engine/issue";
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TAIL_HEADER, type ApiError, type Application, type CodeCheck, type CouponsPage, type ForYouPage, type GoodTalk, type HomePage, type LookPage, type NewsPage, type SearchPage, type Made, type MineCard, type MinePage, type GiftsPage, type Moved, type MyHome, type MyOfferDoc, type DeskPage, type MyOfferPage, type MyReview, type MyShopPage, type OfferPage, type OrderPage, type PushActed, type PushKey, type PushState, type WaitState, type ReviewsPage, type ShopGoods, type ShopPage, type HelpfulState, type InviteCard, type CustomersPage, type PublicQuestion, type QuestionsPage, type BulkMoved, type StepsPage, type HelpersPage, type PaymentsPage, type ReportPage } from "../src/api";
import testShopAddress from "../migrations/0003_test_shop_address.sql";
import agreementFile from "../migrations/0060_order_agreement.sql";
import listedFile from "../migrations/0006_listed.sql";
import { DECLARATION } from "../src/engine/apply";
import { JPEG_BASE64 } from "./photo";
import { makeCode, SLUG_RE } from "../src/engine/ids";
import { STORE_CLOSES } from "../src/engine/offer";
import { orderLimits, takeOrder, ORDERS_PER_PHONE } from "../src/engine/order";
import { vancouverDay, vancouverTime } from "../src/engine/time";
import { networkOf, sha256 } from "../src/server/gate";
import { sendSummaries } from "../src/server/notify";
import { actPass, announceArrival, askReviews, askVisits, tellArrived, pushKeys, remindOpens, remindSlots, tellGifts, tellKeepers, tellShopKeepers } from "../src/server/push";
import { tellBack } from "../src/server/stock";
import { slotText, clockOf, momentText } from "../src/engine/slots";
import { statements } from "../src/server/schema";
import type { Notice } from "../src/server/mail";
import { whoKey } from "../src/server/who";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { sameAsCounted, talliesHold } from "./holds";
import { offerDoc } from "./sample";

let nth = 0;
// (whatever the tests did, what is kept is what counting again gives: T104)
afterAll(talliesHold);

let network = "";
beforeEach(() => {
  network = `203.0.113.${++nth}`;
});

interface Sent {
  session?: string;
  body?: unknown;
  /** the last four digits of the phone number, for a buyer's own order */
  tail?: string;
  from?: string;
  origin?: string;
  type?: string;
}

async function call<T>(method: "GET" | "POST" | "PUT", path: string, sent: Sent = {}): Promise<{ status: number; data: T; headers: Headers }> {
  const headers = new Headers({ "cf-connecting-ip": sent.from ?? network });
  if (sent.session) headers.set("authorization", `Bearer ${sent.session}`);
  if (sent.tail) headers.set(TAIL_HEADER, sent.tail);
  if (sent.origin) headers.set("origin", sent.origin);
  if (sent.body !== undefined) headers.set("content-type", sent.type ?? "application/json");
  const body = sent.body === undefined ? undefined : typeof sent.body === "string" ? sent.body : JSON.stringify(sent.body);
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body }), env);
  const data = (await res.json()) as T;
  if (method === "GET") sameAsCounted(path, sent.session, data);
  return { status: res.status, data, headers: res.headers };
}
const get = <T>(path: string, sent?: Sent) => call<T>("GET", path, sent);
const post = <T>(path: string, body: unknown, sent: Sent = {}) => call<T>("POST", path, { ...sent, body });
/** The error an answer carries (with its status), or "ok". */
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);

const rand = () => Math.random();
const key = () => makeCode(rand, 24);
const DAY = 86_400_000;

/** A shop of its own and a group buy in it, open for a day. `item`, `point`, `rule`: their ids, by the start of their names. */
async function start(more: Record<string, unknown> = {}, demo?: boolean, merchant?: string) {
  const slug = `rice-${makeCode(rand, 8, true)}`;
  const shop = await post<Made>("/admin/shops", { slug, demo, name: "大米团（测试）", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com\n备注订单号", members: [merchant ?? "leader@example.com"] }, { session: SESSION.owner });
  expect(said(shop)).toBe("ok");
  const made = await post<Made>(`/my/shops/${slug}/offers`, { ...offerDoc(Date.now() + DAY), ...more }, { session: merchant ? SESSION.owner : SESSION.leader });
  expect(made.status).toBe(201);
  const id = made.data.id;
  const mine = (await get<MyOfferPage>(`/my/offers/${id}`, { session: merchant ? SESSION.owner : SESSION.leader })).data;
  const by = <T extends { id: string }>(list: T[], name: (one: T) => string) => (starts: string) => {
    const one = list.find((x) => name(x).startsWith(starts));
    if (!one) throw new Error(`nothing called ${starts}`);
    return one.id;
  };
  return { slug, id, item: by(mine.items, (i) => i.name), point: by(mine.points, (p) => p.name), rule: by(mine.rules, (r) => r.label) };
}
type Started = Awaited<ReturnType<typeof start>>;

/** An order as a phone sends it: picked up in west Vancouver unless said otherwise. `lines`: [item's name, amount]. */
function order(at: Started, lines: [string, number][], more: Record<string, unknown> = {}) {
  return { key: key(), name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: at.point("温哥华西区"), lines: lines.map(([name, qty]) => ({ itemId: at.item(name), qty })), ...more };
}
const place = (at: Started, lines: [string, number][], more: Record<string, unknown> = {}, sent: Sent = {}) => post<OrderPage>(`/offers/${at.id}/orders`, order(at, lines, more), sent);
const page = async (at: Started) => (await get<OfferPage>(`/offers/${at.id}`)).data;
const sheets = async (at: Started) => (await get<MyOfferPage>(`/my/offers/${at.id}`, { session: SESSION.leader })).data;
const leftOf = async (at: Started, name: string) => (await page(at)).items.find((i) => i.id === at.item(name))!.left;
const snapshot = async (code: string) => {
  const order = (await orderByCode(env.DB, code))!;
  return { code, expectedRev: order.rev, expectedDue: dueOf(order) };
};
const move = async (code: string, body: unknown, session: string = SESSION.leader) => {
  if (typeof body === "object" && body && "do" in body && body.do === "paid" && "on" in body) body = { ...await snapshot(code), ...body };
  return post<Moved>(`/my/orders/${code}`, body, { session });
};

/** What's on the shelf according to the stock column, and according to the orders themselves: the two must agree. */
async function stockAgrees(at: Started): Promise<void> {
  const rows = (
    await env.DB.prepare(
      `SELECT i.name, i.sold, COALESCE((SELECT SUM(oi.qty) FROM order_items oi JOIN orders o ON o.code = oi.order_code WHERE oi.item_id = i.id AND o.status != 'cancelled'), 0) AS held
       FROM items i WHERE i.offer_id = ?`,
    )
      .bind(at.id)
      .all<{ name: string; sold: number; held: number }>()
  ).results;
  for (const row of rows) expect(`${row.name} ${row.sold}`).toBe(`${row.name} ${row.held}`);
}

describe("T46 · owner tasks", () => {
  const tasks = (query = "") => get<import("../src/api").OwnerTasks>("/owner/tasks" + query, { session: SESSION.owner });

  it("refuses a merchant and rejects a broken cursor", async () => {
    expect(said(await get("/owner/tasks", { session: SESSION.leader }))).toBe("403 forbidden");
    expect(said(await tasks("?cursor=oops"))).toBe("400 bad");
  });

  it("the owner on a phone his key hasn't opened is nobody special, and told so", async () => {
    expect(said(await get("/owner/tasks", { session: SESSION.ownerLocked }))).toBe("403 forbidden");
    expect(said(await post("/admin/shops", { slug: "locked-out" }, { session: SESSION.ownerLocked }))).toBe("403 forbidden");
    const home = (await get<import("../src/api").MyHome>("/my", { session: SESSION.ownerLocked })).data;
    expect(home.me).toMatchObject({ owner: false, locked: true });
    expect((await get<import("../src/api").MyHome>("/my", { session: SESSION.owner })).data.me).not.toHaveProperty("locked");
  });

  it("finds old work beyond 50 shops and 30 offers, without buyer details or gaps at ties", async () => {
    await get("/my", { session: SESSION.owner });
    const now = Date.now();
    const db = env.DB;
    const sql = (query: string) => db.prepare(query);
    await db.batch([
      sql(`INSERT INTO shops (id, slug, name, status, created_at) VALUES
        ('old46','old46','米铺','live',0), ('ask46','ask46','花店','pending',?1)`).bind(now - DAY),
      sql("INSERT INTO applications (shop_id,email,declared,sent_at) VALUES ('ask46','t46@example.com','yes',?)").bind(now - DAY),
      sql(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<51)
        INSERT INTO shops (id,slug,name,status,created_at) SELECT 'empty46-'||i,'empty46-'||i,'空店','live',? FROM n`).bind(now - 8 * DAY),
      sql(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<31)
        INSERT INTO offers (id,shop_id,title,status,closes_at,created_at) SELECT 'offer46'||i,'old46','米团','open',?1,i FROM n`).bind(now + DAY),
      sql(`INSERT INTO orders (code,offer_id,seq,client_key,name,phone,phone_key,how,goods,pieces,created_at,updated_at,status)
        VALUES ('ABC234','offer461',1,'a','买家甲','6045550146','6045550146','pickup',100,1,?1,?1,'confirmed'),
               ('BCD345','offer462',1,'b','买家乙','6045550147','6045550147','pickup',100,1,?2,?2,'new')`).bind(now - 12 * DAY, now - 2 * DAY),
      sql("INSERT INTO issues (order_code,shop_id,offer_id,kind,words,created_at) VALUES ('ABC234','old46','offer461','other','买家甲',?)").bind(now - 10 * DAY),
      sql(`INSERT INTO questions (id,shop_id,good,words,asker,created_at,hidden) VALUES
        ('q46','old46','米','买家乙','phone',?1,0), ('hidden46','old46','米','?','phone',?1,1),
        ('new46','old46','米','?','phone',?2,0)`).bind(now - 3 * DAY, now - DAY),
    ]);
    const first = await tasks();
    expect(first.status).toBe(200);
    expect(first.data.counts).toEqual({ application: 1, issue: 1, question: 1, empty: 51, confirmation: 1 });
    expect(first.data.items).toHaveLength(50);
    expect(first.data.items[0]).toMatchObject({ kind: "issue", href: "/tuan/my/t/offer461?issue=ABC234" });
    const second = await tasks("?cursor=" + encodeURIComponent(first.data.next!));
    expect(second.data.next).toBeNull();
    const all = [...first.data.items, ...second.data.items];
    expect(new Set(all.map((item) => item.href)).size).toBe(55);
    expect(all.map((item) => item.since)).toEqual(all.map((item) => item.since).sort((a, b) => a - b));
    expect(first.data.oldest.map((item) => item.kind)).toEqual(["issue", "empty", "empty", "empty", "question", "confirmation", "application"]);
    expect(all[0].ageMs).toBeGreaterThanOrEqual(10 * DAY);
    expect(all.slice(-3).map((item) => item.kind)).toEqual(["question", "confirmation", "application"]);
    expect(JSON.stringify([first.data, second.data])).not.toMatch(/买家|604555|phone|t46@/);
    await db.batch([
      sql("UPDATE issues SET replied_at = 1 WHERE order_code = 'ABC234'"),
      sql("INSERT INTO answers (id,question_id,by_shop,words,created_at) VALUES ('a46','q46',1,'好',1)"),
      sql("UPDATE orders SET created_at = ? WHERE code = 'ABC234'").bind(now),
    ]);
    expect((await tasks()).data.counts).toMatchObject({ issue: 0, question: 0, confirmation: 0 });
    // (the tests share one database: take away what this one made, so later ones see no 51 empty shops)
    await db.batch([
      sql("DELETE FROM answers WHERE id = 'a46'"),
      sql("DELETE FROM questions WHERE id IN ('q46', 'hidden46', 'new46')"),
      sql("DELETE FROM issues WHERE order_code = 'ABC234'"),
      sql("DELETE FROM orders WHERE code IN ('ABC234', 'BCD345')"),
      sql("DELETE FROM offers WHERE id LIKE 'offer46%'"),
      sql("DELETE FROM applications WHERE shop_id = 'ask46'"),
      sql("DELETE FROM shops WHERE id IN ('old46', 'ask46') OR id LIKE 'empty46-%'"),
    ]);
  });
});

describe("a group buy from start to pickup", () => {
  it("takes three friends' orders, and the list, the shelf and the sheets match a hand count", async () => {
    const at = await start();

    const wang = await place(at, [["五常大米", 2000], ["土鸡蛋", 1000]], { wechat: "wang_ayi" });
    expect(wang.status).toBe(201);
    expect(wang.data.order).toMatchObject({ seq: 1, name: "王阿姨", tail: "0134", how: "pickup", status: "new", paid: false, goods: 8950, fee: 0, final: 8950 });
    expect(wang.data.order.code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(wang.data.point).toMatchObject({ name: "温哥华西区", hours: "周五 4–7pm" });
    expect(wang.data.shop.pay).toBe("e-Transfer: pay@example.com\n备注订单号");
    expect(wang.data.mayChange).toBe(true);

    const leo = await place(at, [["五常大米", 1000], ["东北珍珠米", 1000], ["黄小米", 2000]], { name: "Leo", phone: "778 555 0199", how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd, Richmond" });
    expect(leo.data.order).toMatchObject({ seq: 2, how: "delivery", address: "8888 No. 3 Rd, Richmond", goods: 7810, fee: 0 });
    expect(leo.data.rule).toMatchObject({ label: "列治文", fee: 500, freeFrom: 6800 });
    expect(leo.data.point).toBeNull();

    const chen = await place(at, [["手切羊肉片", 1500], ["土鸡蛋", 2000]], { name: "陈太", phone: "+1 (236) 555-0111", pickupId: at.point("大学区") });
    expect(chen.data.order).toMatchObject({ seq: 3, goods: 5249, final: null });

    // anyone with the link sees who's in, and what's left
    const open = await page(at);
    expect(open.offer.state).toBe("open");
    expect(open.roster).toEqual([
      { seq: 1, name: "王阿姨", pieces: 3 },
      { seq: 2, name: "Leo", pieces: 4 },
      { seq: 3, name: "陈太", pieces: 3 },
    ]);
    expect(open.orders).toBe(3);
    expect(open.items.map((i) => [i.name, i.left])).toEqual([["五常大米 10kg", 37_000], ["东北珍珠米 15lb", null], ["黄小米 2lb", null], ["土鸡蛋 30 枚", 7000], ["手切羊肉片", null]]);
    expect(JSON.stringify(open)).not.toMatch(/6045550134|7785550199|2365550111|No\. 3 Rd|wang_ayi/);

    // the merchant's sheets, against a hand count:
    //   rice 2 + 1 = 3 bags $114.00 · pearl rice 1 bag $22.50 · millet 2 packs $17.60 · eggs 1 + 2 = 3 boxes $40.50 · lamb 1.5 lb $25.49
    //   $89.50 + $78.10 + $52.49 = $220.09
    const mine = await sheets(at);
    expect(mine.orders.map((o) => [o.seq, o.name, o.phone, o.goods])).toEqual([[1, "王阿姨", "6045550134", 8950], [2, "Leo", "7785550199", 7810], [3, "陈太", "12365550111", 5249]]);
    expect(mine.summary.items.map((i) => [i.name, i.qty, i.orders, i.amount])).toEqual([
      ["五常大米 10kg", 3000, 2, 11400],
      ["东北珍珠米 15lb", 1000, 1, 2250],
      ["黄小米 2lb", 2000, 1, 1760],
      ["土鸡蛋 30 枚", 3000, 2, 4050],
      ["手切羊肉片", 1500, 1, 2549],
    ]);
    expect(mine.summary).toMatchObject({ orders: 3, cancelled: 0, pieces: 10, goods: 22009, fee: 0, total: 22009, paid: 0, picked: 0, unweighed: 1 });
    expect(mine.summary.places.map((p) => [p.how, p.name, p.orders, p.goods])).toEqual([["pickup", "温哥华西区", 1, 8950], ["pickup", "大学区", 1, 5249], ["delivery", "列治文", 1, 7810]]);
    expect(mine.summary.places[1].items.map((i) => [i.name, i.qty])).toEqual([["土鸡蛋 30 枚", 2000], ["手切羊肉片", 1500]]);
    await stockAgrees(at);

    // the lamb is weighed (1.62 lb, $27.52), money comes in, goods go out
    const weighed = await move(chen.data.order.code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 1620 }] });
    expect(weighed.data.order).toMatchObject({ goods: 5249, final: 2752 + 2700 });
    expect((await move(wang.data.order.code, { do: "confirm" })).data.order.status).toBe("confirmed");
    expect((await move(wang.data.order.code, { do: "paid", on: true })).data.order.paidAt).toBeTypeOf("number");
    expect((await move(chen.data.order.code, { do: "paid", on: true })).data.order.paidAt).toBeTypeOf("number");
    expect((await move(wang.data.order.code, { do: "picked", on: true })).data.order.pickedAt).toBeTypeOf("number");
    const after = (await sheets(at)).summary;
    expect(after).toMatchObject({ orders: 3, goods: 22009, paid: 2, paidTotal: 8950 + 5452, picked: 1, unweighed: 0 });
    expect(after.items.find((i) => i.name === "手切羊肉片")).toMatchObject({ qty: 1500, actual: 1620 });

    // the buyer sees the same on their own page, each line as weighed (27.52 of lamb and 27.00 of eggs)
    const seen = await get<OrderPage>(`/orders/${chen.data.order.code}`, { tail: "0111" });
    expect(seen.data.order).toMatchObject({ paid: true, picked: false, final: 5452 });
    expect(seen.data.order.lines.find((l) => l.unit === "lb")).toMatchObject({ qty: 1500, actual: 1620, amount: 2752 });
    expect(seen.data.mayChange).toBe(false);
  });

  it("makes one order of the same order sent twice", async () => {
    const at = await start();
    const sent = order(at, [["土鸡蛋", 2000]]);
    const first = await post<OrderPage>(`/offers/${at.id}/orders`, sent);
    const again = await post<OrderPage>(`/offers/${at.id}/orders`, sent);
    expect([first.status, again.status]).toEqual([201, 200]);
    expect(again.data.order.code).toBe(first.data.order.code);
    // even when both arrive at the same moment
    const twin = order(at, [["土鸡蛋", 1000]], { phone: "604-555-0177" });
    const both = await Promise.all([post<OrderPage>(`/offers/${at.id}/orders`, twin), post<OrderPage>(`/offers/${at.id}/orders`, twin)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(both[0].data.order.code).toBe(both[1].data.order.code);
    expect((await page(at)).orders).toBe(2);
    expect(await leftOf(at, "土鸡蛋")).toBe(7000);
    await stockAgrees(at);
  });
});

describe("what an order may hold", () => {
  it("never sells more than there is", async () => {
    const at = await start();
    expect(said(await place(at, [["土鸡蛋", 9000]]))).toBe("ok");
    const over = await place(at, [["土鸡蛋", 2000], ["五常大米", 1000]], { phone: "604-555-0177" });
    expect(over.status).toBe(409);
    expect(over.data).toEqual({ error: "soldout", items: [{ id: at.item("土鸡蛋"), left: 1000 }] });
    expect(await leftOf(at, "五常大米")).toBe(40_000); // nothing of a refused order is kept
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0177" }))).toBe("ok");
    expect(await leftOf(at, "土鸡蛋")).toBe(0);
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0188" }))).toBe("409 soldout");
    await stockAgrees(at);
  });

  it("gives the last one to one of two buyers who reach for it together", async () => {
    const at = await start();
    await place(at, [["土鸡蛋", 9000]]);
    const two = await Promise.all([place(at, [["土鸡蛋", 1000]], { phone: "604-555-0177" }), place(at, [["土鸡蛋", 1000]], { phone: "604-555-0188" })]);
    expect(two.map(said).sort()).toEqual(["409 soldout", "ok"]);
    expect(await leftOf(at, "土鸡蛋")).toBe(0);
    await stockAgrees(at);
  });

  it("holds one phone number to the limit across its orders, however the number is typed", async () => {
    const at = await start();
    expect(said(await place(at, [["黄小米", 1000]], { phone: "(604) 555-0134" }))).toBe("ok");
    const more = await place(at, [["黄小米", 2000]], { phone: "+1 604 555 0134" });
    expect(more.data).toEqual({ error: "perbuyer", items: [{ id: at.item("黄小米"), left: 1000 }] });
    expect(said(await place(at, [["黄小米", 1000]], { phone: "16045550134" }))).toBe("ok");
    expect(said(await place(at, [["黄小米", 1000]], { phone: "6045550134" }))).toBe("409 perbuyer");
    // another number has its own two
    expect(said(await place(at, [["黄小米", 2000]], { phone: "604-555-0177" }))).toBe("ok");
  });

  it("stops one phone number at five orders in a group buy", async () => {
    const at = await start();
    for (let n = 0; n < ORDERS_PER_PHONE; n++) expect(said(await place(at, [["东北珍珠米", 1000]]))).toBe("ok");
    expect(said(await place(at, [["东北珍珠米", 1000]]))).toBe("409 many");
    expect(said(await place(at, [["东北珍珠米", 1000]], { phone: "604-555-0177" }))).toBe("ok");
  });

  it("delivers only from the area's minimum up", async () => {
    const at = await start();
    const lines: [string, number][] = [["五常大米", 2000], ["土鸡蛋", 1000]]; // $89.50
    const vancouver = await place(at, lines, { how: "delivery", ruleId: at.rule("温哥华"), address: "2100 W 4th Ave" });
    expect(vancouver.status).toBe(400);
    expect(vancouver.data).toEqual({ error: "min", min: 9800 });
    // Richmond has no minimum: $5 under $68 of goods, free from there
    const richmond = await place(at, lines, { how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" });
    expect(richmond.data.order).toMatchObject({ goods: 8950, fee: 0, final: 8950 });
    const small = await place(at, [["五常大米", 1000]], { phone: "604-555-0177", how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" });
    expect(small.data.order).toMatchObject({ goods: 3800, fee: 500, final: 4300 });
    // a change is charged anew: two more bags take it past the mark
    const more = await post<OrderPage>(`/orders/${small.data.order.code}`, order(at, [["五常大米", 3000]], { how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" }), { tail: "0177" });
    expect(more.data.order).toMatchObject({ goods: 11400, fee: 0, final: 11400 });
    expect((await sheets(at)).summary).toMatchObject({ goods: 8950 + 11400, fee: 0 });
    expect(said(await place(at, lines, { how: "delivery", ruleId: at.rule("列治文") }))).toBe("400 address");
    expect(said(await place(at, lines, { how: "delivery", ruleId: at.point("本拿比"), address: "x" }))).toBe("400 how");
  });

  it("refuses what isn't an order", async () => {
    const at = await start();
    expect(said(await place(at, [["五常大米", 1000]], { key: "short" }))).toBe("400 bad");
    expect(said(await place(at, [["五常大米", 1000]], { name: "" }))).toBe("400 name");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "555-0134" }))).toBe("400 phone");
    expect(said(await place(at, []))).toBe("400 empty");
    expect(said(await place(at, [["五常大米", 1500]]))).toBe("400 qty");
    expect(said(await place(at, [["手切羊肉片", 500]]))).toBe("400 qty"); // no less than a pound
    expect(said(await post(`/offers/${at.id}/orders`, { ...order(at, [["五常大米", 1000]]), lines: [{ itemId: "nothing", qty: 1000 }] }))).toBe("400 item");
    expect(said(await post(`/offers/${at.id}/orders`, "not json"))).toBe("400 bad");
    expect(said(await post(`/offers/${at.id}/orders`, JSON.stringify(order(at, [["五常大米", 1000]])), { type: "text/plain" }))).toBe("400 bad");
    expect(said(await post(`/offers/${at.id}/orders`, { ...order(at, [["五常大米", 1000]]), note: "x".repeat(20_000) }))).toBe("400 bad");
    expect(said(await post("/offers/zzzz9999/orders", order(at, [["五常大米", 1000]])))).toBe("404 notfound");
    expect((await page(at)).orders).toBe(0);
  });
});

describe("a buyer's own order", () => {
  it("opens with its code and the end of the phone number, and with nothing less", async () => {
    const at = await start();
    const placed = await place(at, [["五常大米", 1000]]);
    const code = placed.data.order.code;
    const mine = await get<OrderPage>(`/orders/${code}`, { tail: "0134" });
    expect(mine.status).toBe(200);
    expect(mine.data.order).toEqual(placed.data.order);
    expect(mine.data.offer).toMatchObject({ id: at.id, title: "本周大米团 · 周五到货", state: "open" });
    // as typed from a text message: lower case, a space in the middle
    expect(said(await get(`/orders/${code.slice(0, 3).toLowerCase()}%20${code.slice(3).toLowerCase()}`, { tail: "0134" }))).toBe("ok");
    // a wrong number and a code that was never given out get the same answer
    const wrong = await get<ApiError>(`/orders/${code}`, { tail: "9999" });
    const never = await get<ApiError>("/orders/ZZZZZZ", { tail: "0134" });
    expect([wrong.status, wrong.data]).toEqual([404, { error: "notfound" }]);
    expect([never.status, never.data]).toEqual([404, { error: "notfound" }]);
    expect(said(await get(`/orders/${code}`))).toBe("404 notfound");
    expect(said(await get(`/orders/${code}`, { tail: "134" }))).toBe("404 notfound");
    // a merchant's sign-in doesn't open it either: the merchant has their own view
    expect(said(await get(`/orders/${code}`, { session: SESSION.leader }))).toBe("404 notfound");
  });

  it("stops answering a network that keeps guessing", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    const guesser = "198.51.100.7";
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, 29)")
      .bind(`find:${await networkOf(new Request("https://changle.ca/", { headers: { "cf-connecting-ip": guesser } }))}`, vancouverDay(Date.now()))
      .run();
    expect(said(await get(`/orders/${code}`, { tail: "0134", from: guesser }))).toBe("ok"); // 29 wrong tries so far
    expect(said(await get(`/orders/${code}`, { tail: "0000", from: guesser }))).toBe("404 notfound"); // the 30th
    expect(said(await get(`/orders/${code}`, { tail: "0134", from: guesser }))).toBe("429 limit");
    expect(said(await get(`/orders/${code}`, { tail: "0134" }))).toBe("ok"); // the buyer, at home
  });

  it("locks an order for the day after thirty wrong tries from anywhere", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    for (let n = 0; n < 30; n++) expect(said(await get(`/orders/${code}`, { tail: String(1000 + n), from: `198.51.100.${100 + n}` }))).toBe("404 notfound");
    expect(said(await get(`/orders/${code}`, { tail: "0134" }))).toBe("429 locked");
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0134" }))).toBe("429 locked");
    // the merchant still sees it
    expect((await sheets(at)).orders.map((o) => o.code)).toEqual([code]);
  });

  it("can be changed while the group buy is open, and the shelf follows", async () => {
    const at = await start();
    const placed = await place(at, [["土鸡蛋", 2000], ["五常大米", 1000]], { note: "下午来拿" });
    const code = placed.data.order.code;
    await move(code, { do: "confirm" });

    const changed = await post<OrderPage>(`/orders/${code}`, order(at, [["土鸡蛋", 3000], ["手切羊肉片", 1000]], { name: "王阿姨（改）", phone: "604-555-9999", pickupId: at.point("本拿比") }), { tail: "0134" });
    expect(changed.status).toBe(200);
    expect(changed.data.order).toMatchObject({ code, seq: 1, name: "王阿姨（改）", tail: "0134", note: "", status: "new", goods: 4050 + 1699, final: null });
    expect(changed.data.order.lines.map((l) => [l.name, l.qty])).toEqual([["土鸡蛋 30 枚", 3000], ["手切羊肉片", 1000]]);
    expect(changed.data.point).toMatchObject({ name: "本拿比" });
    expect(changed.data.order.updatedAt).toBeGreaterThanOrEqual(placed.data.order.updatedAt);
    expect(await leftOf(at, "土鸡蛋")).toBe(7000);
    expect(await leftOf(at, "五常大米")).toBe(40_000);
    expect((await page(at)).roster).toEqual([{ seq: 1, name: "王阿姨（改）", pieces: 4 }]);
    // the phone number it was placed with still opens it; the one typed into the change doesn't
    expect(said(await get(`/orders/${code}`, { tail: "9999" }))).toBe("404 notfound");
    await stockAgrees(at);
  });

  it("is changed against the shelf without itself, and within the limits", async () => {
    const at = await start();
    const code = (await place(at, [["土鸡蛋", 4000], ["黄小米", 2000]])).data.order.code;
    await place(at, [["土鸡蛋", 6000]], { phone: "604-555-0177" }); // the rest of the eggs
    // keeping its own four is fine; a fifth isn't there
    expect(said(await post(`/orders/${code}`, order(at, [["土鸡蛋", 4000], ["黄小米", 1000]]), { tail: "0134" }))).toBe("ok");
    const fifth = await post<ApiError>(`/orders/${code}`, order(at, [["土鸡蛋", 5000]]), { tail: "0134" });
    expect(fifth.data).toEqual({ error: "soldout", items: [{ id: at.item("土鸡蛋"), left: 4000 }] });
    // its own millet doesn't count against it twice
    expect(said(await post(`/orders/${code}`, order(at, [["黄小米", 2000]]), { tail: "0134" }))).toBe("ok");
    expect(said(await post(`/orders/${code}`, order(at, [["黄小米", 3000]]), { tail: "0134" }))).toBe("409 perbuyer");
    expect(said(await post(`/orders/${code}`, order(at, []), { tail: "0134" }))).toBe("400 empty");
    expect(await leftOf(at, "土鸡蛋")).toBe(4000);
    await stockAgrees(at);
  });

  it("can be cancelled, which puts everything back", async () => {
    const at = await start();
    const first = (await place(at, [["土鸡蛋", 2000]])).data.order.code;
    await place(at, [["土鸡蛋", 1000]], { name: "Leo", phone: "778-555-0199" });
    const gone = await post<OrderPage>(`/orders/${first}/cancel`, {}, { tail: "0134" });
    expect(gone.data.order.status).toBe("cancelled");
    expect(gone.data.mayChange).toBe(false);
    expect(await leftOf(at, "土鸡蛋")).toBe(9000);
    expect((await page(at)).roster).toEqual([{ seq: 2, name: "Leo", pieces: 1 }]);
    // cancelling twice changes nothing; a cancelled order isn't changed any more
    expect((await post<OrderPage>(`/orders/${first}/cancel`, {}, { tail: "0134" })).data.order.status).toBe("cancelled");
    expect(said(await post(`/orders/${first}`, order(at, [["土鸡蛋", 1000]]), { tail: "0134" }))).toBe("409 cancelled");
    expect(await leftOf(at, "土鸡蛋")).toBe(9000);
    // its place in the list isn't handed to the next order
    expect((await place(at, [["五常大米", 1000]], { name: "陈太", phone: "236-555-0111" })).data.order.seq).toBe(3);
    expect((await sheets(at)).summary).toMatchObject({ orders: 2, cancelled: 1 });
    await stockAgrees(at);
  });

  it("is the merchant's to change once it's paid for or handed over", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    await move(code, { do: "paid", on: true });
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 2000]]), { tail: "0134" }))).toBe("409 paid");
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0134" }))).toBe("409 paid");
    await move(code, { do: "paid", on: false });
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 2000]]), { tail: "0134" }))).toBe("ok");
    await move(code, { do: "picked", on: true });
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0134" }))).toBe("409 paid");
  });
});

describe("opening and closing", () => {
  it("takes no orders and no changes once the merchant closes it, until it's opened again", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    const closed = await post<MyOfferPage>(`/my/offers/${at.id}`, { do: "close" }, { session: SESSION.leader });
    expect(closed.data.offer.status).toBe("closed");
    expect((await page(at)).offer.state).toBe("closed");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0177" }))).toBe("409 closed");
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 2000]]), { tail: "0134" }))).toBe("409 closed");
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0134" }))).toBe("409 closed");
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data.mayChange).toBe(false);
    // the merchant can still cancel it for the buyer
    expect((await move(code, { do: "cancel" })).data.order.status).toBe("cancelled");
    await post(`/my/offers/${at.id}`, { do: "open" }, { session: SESSION.leader });
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0177" }))).toBe("ok");
    expect(said(await post(`/my/offers/${at.id}`, { do: "delete" }, { session: SESSION.leader }))).toBe("400 bad");
  });

  it("closes by the clock", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() - 1000, at.id).run();
    expect((await page(at)).offer.state).toBe("closed");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0177" }))).toBe("409 closed");
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0134" }))).toBe("409 closed");
    expect((await sheets(at)).summary.orders).toBe(1);
  });

  it("keeps a draft to its merchant until it's opened", async () => {
    const at = await start({ open: false });
    expect(said(await get(`/offers/${at.id}`))).toBe("404 notfound");
    expect(said(await place(at, [["五常大米", 1000]]))).toBe("404 notfound");
    expect((await sheets(at)).offer.status).toBe("draft");
    await post(`/my/offers/${at.id}`, { do: "open" }, { session: SESSION.leader });
    expect((await page(at)).offer.state).toBe("open");
    expect(said(await place(at, [["五常大米", 1000]]))).toBe("ok");
  });

  it("shows a shop that isn't taking orders as paused", async () => {
    const at = await start();
    await post("/admin/shops", { action: "update", slug: at.slug, name: "大米团（测试）", status: "paused", members: ["leader@example.com"] }, { session: SESSION.owner });
    expect((await page(at)).offer.state).toBe("paused");
    expect(said(await place(at, [["五常大米", 1000]]))).toBe("409 closed");
  });

  it("stops at five hundred orders", async () => {
    const at = await start();
    await place(at, [["东北珍珠米", 1000]]);
    await env.DB.prepare("UPDATE orders SET seq = 500 WHERE offer_id = ?").bind(at.id).run();
    expect(said(await place(at, [["东北珍珠米", 1000]], { phone: "604-555-0177" }))).toBe("409 full");
  });

  it("refuses a group buy that can't be one", async () => {
    const at = await start();
    const send = (more: Record<string, unknown>) => post<ApiError>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), ...more }, { session: SESSION.leader });
    expect(said(await send({ title: "" }))).toBe("400 title");
    expect(said(await send({ closesAt: Date.now() - 1 }))).toBe("400 closes");
    expect((await send({ items: [{ name: "米", price: 100 }, { name: "肉", price: 1.5 }] })).data).toEqual({ error: "item", at: 1 });
    expect(said(await send({ points: [], rules: [] }))).toBe("400 places");
    expect(said(await post("/my/shops/no-such-shop/offers", offerDoc(Date.now() + DAY), { session: SESSION.leader }))).toBe("404 notfound");
  });
});

describe("the goods are in", () => {
  it("is the merchant's word, with a line on when and where, on the group buy's page and the buyer's order; taken back, it's gone", async () => {
    const at = await start();
    const { code } = (await place(at, [["五常大米", 1000]])).data.order;
    const word = async () => (await page(at)).offer.arrived;
    const say = (body: unknown, session: string = SESSION.leader) => post<MyOfferPage>(`/my/offers/${at.id}`, body, { session });
    expect(await word()).toBeNull();
    await say({ do: "close" });
    const told = await say({ do: "arrived", note: "  周六下午 2 点以后\n到各自的自提点取  " });
    expect(said(told)).toBe("ok");
    expect(told.data.offer.arrived).toEqual({ at: expect.any(Number), note: "周六下午 2 点以后\n到各自的自提点取" });
    expect(told.data.offer.status).toBe("closed");
    expect(await word()).toEqual(told.data.offer.arrived);
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data.offer.arrived).toEqual(told.data.offer.arrived);
    // a new line replaces the old; a long one is cut short; none is none
    expect((await say({ do: "arrived", note: "取".repeat(300) })).data.offer.arrived?.note).toBe("取".repeat(200));
    expect((await say({ do: "arrived" })).data.offer.arrived?.note).toBe("");
    // only its own people say it, and only in words
    expect(said(await say({ do: "arrived", note: "x" }, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await say({ do: "arrived", note: 3 }))).toBe("400 bad");
    expect(said(await say({ do: "landed" }))).toBe("400 bad");
    // taken back
    expect((await say({ do: "unarrived" })).data.offer.arrived).toBeNull();
    expect(await word()).toBeNull();
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data.offer.arrived).toBeNull();
  });
});

describe("a shop's own page", () => {
  it("shows who the shop is and its group buys, the one that closes last first; no drafts", async () => {
    const at = await start();
    await post(`/my/offers/${at.id}`, { do: "close" }, { session: SESSION.leader });
    const later = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 3 * DAY), title: "下周的团" }, { session: SESSION.leader });
    const draft = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 5 * DAY), title: "还在写的团", open: false }, { session: SESSION.leader });
    expect(said(draft)).toBe("ok");
    const shop = await get<ShopPage>(`/shops/${at.slug}`);
    expect(said(shop)).toBe("ok");
    expect(shop.data.shop).toEqual({ slug: at.slug, name: "大米团（测试）", kind: "leader", demo: false, about: "", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com\n备注订单号", permit: "", tagline: "", look: { theme: "clean", color: "amber", font: "sans", cover: null, logo: null, parts: ["goods", "buys", "about", "gallery", "hours", "contact"], gallery: [], hours: "", wechat: "", instagram: "", phone: "", email: "" }, pays: { ways: [], email: "", cardFee: 0 }, permits: { kinds: [], at: 0 }, stamps: null, invite: null, notice: null });
    expect(shop.data.offers.map((one) => [one.id, one.title, one.state])).toEqual([[later.data.id, "下周的团", "open"], [at.id, "本周大米团 · 周五到货", "closed"]]);
    // nothing about orders or buyers
    expect(Object.keys(shop.data.offers[0]).sort()).toEqual(["closesAt", "goods", "id", "opensAt", "photo", "state", "title"]);
    expect(said(await get(`/shops/no-such-shop`))).toBe("404 notfound");
    expect(said(await get(`/shops/Not%20A%20Shop`))).toBe("404 notfound");
  });

  it("of the test shop isn't at the address written in this repository (migrations/0003)", async () => {
    // the Worker applied the file to an empty table; here it meets a shop at that address
    const at = await start();
    await env.DB.prepare("UPDATE shops SET slug = 'damituan-test' WHERE slug = ?").bind(at.slug).run();
    expect(said(await get(`/shops/damituan-test`))).toBe("ok");
    for (const sql of statements(testShopAddress)) await env.DB.prepare(sql).run();
    expect(said(await get(`/shops/damituan-test`))).toBe("404 notfound");
    const slug = (await get<OfferPage>(`/offers/${at.id}`)).data.shop.slug;
    expect(slug).toMatch(/^damituan-test-[0-9a-f]{8}$/);
    expect(SLUG_RE.test(slug)).toBe(true);
    // the same shop: its group buy, at the same link, and its people
    expect((await get<ShopPage>(`/shops/${slug}`)).data.offers.map((one) => one.id)).toEqual([at.id]);
    expect(said(await get(`/my/shops/${slug}`, { session: SESSION.leader }))).toBe("ok");
  });

  it("isn't there while the shop waits to be let in, and says so while it's paused", async () => {
    const at = await start();
    await env.DB.prepare("UPDATE shops SET status = 'pending' WHERE slug = ?").bind(at.slug).run();
    expect(said(await get(`/shops/${at.slug}`))).toBe("404 notfound");
    await env.DB.prepare("UPDATE shops SET status = 'paused' WHERE slug = ?").bind(at.slug).run();
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.offers.map((one) => one.state)).toEqual(["paused"]);
  });

  it("shares the shop's payment methods, reach and permits with buyers and requires a fresh statement for changes", async () => {
    const at = await start();
    const look = { email: "rice@example.com", phone: "6045550199", wechat: "rice_shop", instagram: "rice.shop" };
    const pays = { ways: ["cash", "etransfer", "card"], email: "payment@example.com", cardFee: 350 };
    const save = (more: Record<string, unknown>) =>
      post<MyShopPage>(`/my/shops/${at.slug}`, { name: "大米团", kind: "farm", look, pays, ...more }, { session: SESSION.leader });
    expect(said(await save({ pays: { ...pays, email: "" } }))).toBe("400 payemail");
    const kinds = ["health", "foodsafe"];
    expect(said(await save({ permits: kinds }))).toBe("400 vouch");
    const fields = { permits: kinds, permit: "VCH 12345" };
    const saved = await save({ ...fields, vouch: true });
    const when = saved.data.shop.permits?.at;
    expect(when).toBeGreaterThan(0);
    const facts = { look, pays, permit: fields.permit, permits: { kinds, at: when } };
    expect((await save(fields)).data.shop).toMatchObject(facts);
    expect(said(await save({ ...fields, permit: "VCH 54321" }))).toBe("400 vouch");
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.shop).toMatchObject(facts);
    expect((await place(at, [["五常大米", 1000]])).data.shop).toMatchObject(facts);
    expect((await save({ permits: [], permit: "" })).data.shop.permits).toEqual({ kinds: [], at: 0 });
  });

  it("is the shop's own people's to change, and the site's owner's: not its address, who runs it, or whether it's live", async () => {
    const at = await start();
    const mine = await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader });
    expect(mine.data).toEqual({ shop: { slug: at.slug, name: "大米团（测试）", kind: "leader", demo: false, about: "", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com\n备注订单号", permit: "", tagline: "", look: { theme: "clean", color: "amber", font: "sans", cover: null, logo: null, parts: ["goods", "buys", "about", "gallery", "hours", "contact"], gallery: [], hours: "", wechat: "", instagram: "", phone: "", email: "" }, pays: { ways: [], email: "", cardFee: 0 }, permits: { kinds: [], at: 0 }, stamps: null, invite: null, notice: null }, status: "live", listed: true, summary: false, stamps: null, invite: null, notice: null, helpers: [] });
    const words = { name: "  大米团  ", kind: "farm", about: "每周一团。\n周五到货。", contact: "微信 rice-2", pay: "现金或 e-Transfer", permit: "Fraser Health 许可 FH-0001", vouch: true, slug: "taken-over", members: ["visitor@example.com"], status: "paused" };
    const saved = await post<MyShopPage>(`/my/shops/${at.slug}`, words, { session: SESSION.leader });
    expect(saved.data).toEqual({ shop: { slug: at.slug, name: "大米团", kind: "farm", demo: false, about: "每周一团。\n周五到货。", contact: "微信 rice-2", pay: "现金或 e-Transfer", permit: "Fraser Health 许可 FH-0001", tagline: "", look: { theme: "clean", color: "amber", font: "sans", cover: null, logo: null, parts: ["goods", "buys", "about", "gallery", "hours", "contact"], gallery: [], hours: "", wechat: "", instagram: "", phone: "", email: "" }, pays: { ways: [], email: "", cardFee: 0 }, permits: { kinds: [], at: expect.any(Number) }, stamps: null, invite: null, notice: null }, status: "live", listed: true, summary: false, stamps: null, invite: null, notice: null, helpers: [] });
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.shop.permit).toBe("Fraser Health 许可 FH-0001");
    // still run by the same people
    expect(said(await get(`/my/shops/${at.slug}`, { session: SESSION.leader }))).toBe("ok");
    expect(said(await get(`/my/shops/${at.slug}`, { session: SESSION.visitor }))).toBe("403 forbidden");
    // the group buy shows the shop as it now says
    expect((await page(at)).shop).toMatchObject({ name: "大米团", kind: "farm", permit: "Fraser Health 许可 FH-0001" });
    expect(said(await post(`/my/shops/${at.slug}`, { ...words, name: " " }, { session: SESSION.leader }))).toBe("400 name");
    expect(said(await post(`/my/shops/${at.slug}`, { ...words, kind: "factory" }, { session: SESSION.leader }))).toBe("400 bad");
    expect(said(await post(`/my/shops/${at.slug}`, "not a shop", { session: SESSION.leader }))).toBe("400 bad");
    expect(said(await post(`/my/shops/${at.slug}`, words, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await post(`/my/shops/${at.slug}`, words))).toBe("401 signin");
    expect(said(await post(`/my/shops/no-such-shop`, words, { session: SESSION.leader }))).toBe("404 notfound");
    expect(said(await post(`/my/shops/${at.slug}`, words, { session: SESSION.leader, origin: "https://elsewhere.example" }))).toBe("403 forbidden");
    expect(said(await post(`/my/shops/${at.slug}`, { ...words, name: "站长改的" }, { session: SESSION.owner }))).toBe("ok");
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.shop.name).toBe("站长改的");
  });
});

describe("the tool's home", () => {
  /** Only these shops on home: the other tests' shops are kept off it. */
  const only = (...slugs: string[]) => env.DB.prepare(`UPDATE shops SET listed = 0 WHERE slug NOT IN (${slugs.map(() => "?").join(", ")})`).bind(...slugs).run();
  const home = async () => (await get<HomePage>("/home")).data;

  it("示例店: only the owner marks a shop, home puts it last even when it closes first; anyone may order there and nobody is told; no questions are kept", async () => {
    const real = await start();
    const demo = await start({ closesAt: Date.now() + 3_600_000 }, true);
    await only(real.slug, demo.slug);
    const edit = (at: Started, demo: boolean) => post<MyShopPage>(`/my/shops/${at.slug}`, { name: "米铺", demo }, { session: SESSION.leader });
    expect((await edit(real, true)).data.shop.demo).toBe(false);
    expect((await edit(demo, false)).data.shop.demo).toBe(true);
    expect((await get<ShopPage>(`/shops/${demo.slug}`)).data.shop).toMatchObject({ name: "米铺", demo: true });
    expect((await page(demo)).shop.demo).toBe(true);
    const shown = await home();
    expect(shown.shops.map((shop) => [shop.slug, shop.demo])).toEqual([[real.slug, false], [demo.slug, true]]);
    expect(shown.offers.map((offer) => [offer.id, offer.demo])).toEqual([[real.id, false], [demo.id, true]]);

    // (T72) a visitor's order goes in, as any order would, and no mail goes out for it; the shop's own people place samples
    // (the test door hands over what it sent since last asked)
    const mailCount = async () => ((await (await env.ROOMS.fetch("https://rooms.test/test/mails")).json()) as unknown[]).length;
    await mailCount();
    const visitor = await place(demo, [["五常大米", 1000]]);
    expect(said(visitor)).toBe("ok");
    const sample = await place(demo, [["五常大米", 1000]], {}, { session: SESSION.leader });
    expect(sample.status).toBe(201);
    const sampleOf = async (code: string) => (await env.DB.prepare("SELECT sample FROM orders WHERE code = ?").bind(code).first<{ sample: number }>())?.sample;
    expect([await sampleOf(visitor.data.order.code), await sampleOf(sample.data.order.code)]).toEqual([0, 1]);
    expect(said(await post(`/offers/${demo.id}/orders`, {}))).toBe("400 bad");
    expect((await sheets(demo)).orders).toHaveLength(2);
    expect(await leftOf(demo, "五常大米")).toBe(38_000);
    await new Promise((done) => setTimeout(done, 50));
    expect(await mailCount()).toBe(0);
    // (nothing tells its buyer of it either: no pushes, no 售后)
    const code = visitor.data.order.code;
    expect(said(await post(`/orders/${code}/push`, { do: "on", sub: { endpoint: "https://push.example.com/x", keys: { p256dh: "x", auth: "y" } } }, { tail: "0134" }))).toBe("409 demo");
    expect(said(await post(`/offers/${demo.id}/goods/${demo.item("五常大米")}/questions`, { words: "怎么煮？", asker: "askerbbbbbbbbbbbbb" }))).toBe("409 demo");
    expect((await get<QuestionsPage>(`/my/shops/${demo.slug}/questions`, { session: SESSION.leader })).data.questions).toHaveLength(0);
  });

  it("示例店的商家后台 (T72): a visitor reads an example shop's back office, that shop only, its visitors' orders in part; and changes nothing", async () => {
    const real = await start();
    const demo = await start({}, true);
    const look = (slug: string) => ({ session: `tuan-look--${slug}`.padEnd(24, "-") });
    const visitor = (await place(demo, [["五常大米", 1000]], { name: "李小龙", phone: "604-555-0142", note: "放门口就好" })).data.order;
    const sample = (await place(demo, [["五常大米", 2000]], { name: "王小明", phone: "604-555-0177", note: "少放点葱" }, { session: SESSION.leader })).data.order;

    const home = await get<MyHome>("/my", look(demo.slug));
    expect(home.status).toBe(200);
    expect(home.data.shops.map((shop) => [shop.slug, shop.role])).toEqual([[demo.slug, "helper"]]);
    expect(home.data.me).toMatchObject({ email: "", owner: false });
    expect(home.data.ai).toBe(false);

    const orders = (await get<MyOfferPage>(`/my/offers/${demo.id}`, look(demo.slug))).data.orders;
    const seen = (code: string) => orders.find((one) => one.code === code)!;
    expect(seen(visitor.code)).toMatchObject({ name: "李**", phone: "••••••••••", wechat: "", note: "" });
    expect(seen(sample.code)).toMatchObject({ name: "王小明", phone: "6045550177", note: "少放点葱" });
    // not a digit of a visitor's number, on any page of it, nor a word they wrote
    expect(said(await post(`/orders/${visitor.code}/here`, { note: "门口红色的车" }, { tail: "0142" }))).toBe("ok");
    const pages = [`/my`, `/my/offers/${demo.id}`, `/my/shops/${demo.slug}/orders`, `/my/shops/${demo.slug}/payments`, `/my/shops/${demo.slug}/run`, `/my/orders/${visitor.code}/steps`, `/my/orders/${visitor.code}/talk`];
    for (const path of pages) {
      const page = await get<unknown>(path, look(demo.slug));
      expect(`${path} ${said(page)}`).toBe(`${path} ok`);
      const strings: string[] = [];
      JSON.stringify(page.data, (_, value) => (typeof value === "string" ? strings.push(value) && value : value));
      expect(strings.filter((one) => /0142|李小龙|放门口|红色的车/.test(one)), path).toEqual([]);
    }
    const desk = (await get<DeskPage>(`/my/shops/${demo.slug}/orders`, look(demo.slug))).data.orders;
    expect(desk.find((one) => one.code === visitor.code)).toMatchObject({ name: "李**", tail: "••••" });
    expect(desk.find((one) => one.code === sample.code)).toMatchObject({ name: "王小明", tail: "0177" });
    // (who in the shop did what isn't said)
    const steps = (await get<StepsPage>(`/my/orders/${sample.code}/steps`, look(demo.slug))).data.steps;
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.every((step) => step.name === "")).toBe(true);

    // its customers and its people stay with the shop; another shop isn't there at all
    expect(said(await get(`/my/shops/${demo.slug}/customers`, look(demo.slug)))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/${demo.slug}/helpers`, look(demo.slug)))).toBe("403 forbidden");
    expect(said(await get(`/my/offers/${real.id}`, look(demo.slug)))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/${real.slug}`, look(demo.slug)))).toBe("403 forbidden");
    // nothing changes: not the shop, not an order, nothing elsewhere
    expect(said(await post(`/my/shops/${demo.slug}`, { name: "改名" }, look(demo.slug)))).toBe("409 demo");
    expect(said(await post(`/my/orders/${visitor.code}`, { do: "confirm" }, look(demo.slug)))).toBe("409 demo");
    expect(said(await get("/owner/tasks", look(demo.slug)))).toBe("409 demo");
    expect(said(await get(`/shops/${demo.slug}`, look(demo.slug)))).toBe("ok");
    // a shop that isn't an example has no back office to look at
    expect(said(await get("/my", look(real.slug)))).toBe("401 signin");
    expect(said(await get("/my", look("no-such-shop")))).toBe("401 signin");
  });

  it("示例店: the owner can switch it on and off, including for a store and orders already handed over", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    const leader = { session: SESSION.leader };
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, leader)).data.id;
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, leader)).data.offer.title;
    expect(said(await post(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), title, open: true }, leader))).toBe("ok");
    const mark = (demo: boolean) => post<MyShopPage>(`/my/shops/${at.slug}`, { name: "米铺", demo }, { session: SESSION.owner });
    expect((await mark(true)).data.shop.demo).toBe(true);
    expect(said(await post(`/offers/${store}/orders`, {}))).toBe("400 bad");
    expect(said(await post(`/orders/${code}/review`, { stars: 5 }, { tail: "0134" }))).toBe("409 demo");
    expect((await mark(false)).data.shop.demo).toBe(false);
    expect(said(await place(at, [["五常大米", 1000]]))).toBe("ok");
  });

  it("shows the group buys open now at the shops shown there, soonest to close first, with what their cards say and nothing about buyers", async () => {
    const at = await start();
    const soon = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 2 * 3_600_000), title: "今晚截单的团" }, { session: SESSION.leader });
    const draft = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 3 * DAY), open: false }, { session: SESSION.leader });
    const closed = await post<Made>(`/my/shops/${at.slug}/offers`, offerDoc(Date.now() + 4 * DAY), { session: SESSION.leader });
    await post(`/my/offers/${closed.data.id}`, { do: "close" }, { session: SESSION.leader });
    expect([soon, draft, closed].map(said)).toEqual(["ok", "ok", "ok"]);
    await place(at, [["五常大米", 1000]]);
    await only(at.slug);
    const shown = await home();
    expect(shown.offers.map((one) => one.id)).toEqual([soon.data.id, at.id]);
    expect(shown.offers[1]).toEqual({
      id: at.id,
      demo: false,
      title: "本周大米团 · 周五到货",
      closesAt: (await page(at)).offer.closesAt,
      opensAt: null,
      shop: { slug: at.slug, name: "大米团（测试）", kind: "leader" },
      orders: 1,
      photo: null,
      goods: ["五常大米 10kg", "东北珍珠米 15lb", "黄小米 2lb", "土鸡蛋 30 枚", "手切羊肉片"],
      items: 5,
      weighed: true,
      pickups: 3,
      areas: ["温哥华（Downtown 除外）", "本拿比", "列治文"],
      freeFrom: 6800,
      spend: null,
    });
    expect(shown.offers[0].orders).toBe(0);
    expect(shown.shops).toEqual([{ slug: at.slug, demo: false, since: expect.any(Number), name: "大米团（测试）", kind: "leader", about: "", tagline: "", cover: null, logo: null, color: "amber", open: 2, stars: null, reviews: 0, ways: null, shots: [] }]);
    expect(shown.now).toBeTypeOf("number");
  });

  it("says when the shop was created", async () => {
    const before = Date.now();
    const { slug } = await start();
    const after = Date.now();
    await only(slug);
    const [shop] = (await home()).shops;
    expect(shop.since).toBeGreaterThanOrEqual(before);
    expect(shop.since).toBeLessThanOrEqual(after);
  });

  it("限时特价: the goods on sale this moment at the shops there that can be had, the soonest to end first; a group buy's sale ends for its buyers when it closes", async () => {
    const now = Date.now();
    const HOUR = 3_600_000;
    const sale = (price: number, until: number, from = now - 60_000) => ({ price, from, until });
    // a group buy closing in two hours, its rice on sale for a day (so: two hours); its pearl rice's sale is to come, its millet's no lower than its price
    const a = await start({
      closesAt: now + 2 * HOUR,
      items: offerDoc(now + DAY).items.map((item, n) => (n === 0 ? { ...item, sale: sale(2980, now + DAY) } : n === 1 ? { ...item, sale: sale(2000, now + 3 * HOUR, now + HOUR) } : n === 2 ? { ...item, sale: sale(880, now + HOUR) } : item)),
    });
    // another, open a day: its millet's sale ends in an hour, its eggs' in five; its mutton's in half an hour, but there's none left
    const b = await start({
      items: offerDoc(now + DAY).items.map((item, n) => (n === 2 ? { ...item, sale: sale(700, now + HOUR) } : n === 3 ? { ...item, sale: sale(1100, now + 5 * HOUR) } : n === 4 ? { ...item, stock: 0, sale: sale(1500, now + HOUR / 2) } : item)),
    });
    await only(a.slug, b.slug);
    const { sales } = await home();
    const closes = (await page(a)).offer.closesAt;
    expect(sales.map((good) => [good.name, good.offerId, good.store, good.price, good.compareAt, good.sale?.until])).toEqual([
      ["黄小米 2lb", b.id, false, 700, 880, now + HOUR],
      ["五常大米 10kg", a.id, false, 2980, 3800, closes],
      ["土鸡蛋 30 枚", b.id, false, 1100, 1350, now + 5 * HOUR],
    ]);
    expect(sales[1].shop).toEqual({ slug: a.slug, name: "大米团（测试）" });
    // a shop kept off home: its sales too
    await only(b.slug);
    expect((await home()).sales.map((good) => good.name)).toEqual(["黄小米 2lb", "土鸡蛋 30 枚"]);
  });

  it("shows a group buy's first picture, wherever among its goods it is", async () => {
    const at = await start();
    // (a picture of its own: the photo tests count on sending theirs first)
    const jpeg = Uint8Array.from([...Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0)), 5, 5]);
    const form = new FormData();
    form.append("large", new File([jpeg], "large", { type: "image/jpeg" }));
    form.append("small", new File([jpeg], "small", { type: "image/jpeg" }));
    const sent = await worker.fetch(new Request(`https://changle.ca/tuan/api/my/shops/${at.slug}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, authorization: `Bearer ${SESSION.leader}` }, body: form }), env);
    const { id: photo } = (await sent.json()) as Made;
    const doc = offerDoc(Date.now() + DAY);
    const made = await post<Made>(`/my/shops/${at.slug}/offers`, { ...doc, items: doc.items.map((item, n) => (n === 2 ? { ...item, photo } : item)) }, { session: SESSION.leader });
    await only(at.slug);
    expect((await home()).offers.map((one) => [one.id, one.photo])).toEqual([[at.id, null], [made.data.id, photo]]);
  });

  it("a shop with no cover of its own: its card wears its goods' pictures as its page does (its own goods, those still to be had first, then each group buy's first), three at most; one with a cover, none", async () => {
    const at = await start();
    // (pictures of its own: the photo tests count on sending theirs first)
    const picture = async (n: number) => {
      const jpeg = Uint8Array.from([...Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0)), 9, n]);
      const form = new FormData();
      form.append("large", new File([jpeg], "large", { type: "image/jpeg" }));
      form.append("small", new File([jpeg], "small", { type: "image/jpeg" }));
      const sent = await worker.fetch(new Request(`https://changle.ca/tuan/api/my/shops/${at.slug}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, authorization: `Bearer ${SESSION.leader}` }, body: form }), env);
      return ((await sent.json()) as Made).id;
    };
    const [a, b, c, d] = [await picture(1), await picture(2), await picture(3), await picture(4)];
    await only(at.slug);
    const shots = async () => (await home()).shops.find((shop) => shop.slug === at.slug)?.shots;
    expect(await shots()).toEqual([]);
    // a group buy's goods: its first picture
    const doc = offerDoc(Date.now() + DAY);
    expect(said(await post(`/my/shops/${at.slug}/offers`, { ...doc, items: doc.items.map((item, n) => (n === 1 ? { ...item, photo: a } : n === 3 ? { ...item, photo: b } : item)) }, { session: SESSION.leader }))).toBe("ok");
    expect(await shots()).toEqual([a]);
    // its own goods before it, those still to be had first (a picture two goods share, once)
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, { session: SESSION.leader })).data.offer.title;
    const goods = doc.items.map((item, n) => (n === 0 ? { ...item, photo: c, stock: 0 } : n === 1 || n === 2 ? { ...item, photo: d } : item));
    expect(said(await post(`/my/offers/${store}/doc`, { ...doc, title, open: true, items: goods }, { session: SESSION.leader }))).toBe("ok");
    expect(await shots()).toEqual([d, c, a]);
    // a cover of its own: that, and none of these
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    expect(said(await post(`/my/shops/${at.slug}`, { ...mine.shop, look: { ...mine.shop.look, cover: b } }, { session: SESSION.leader }))).toBe("ok");
    expect((await home()).shops.find((shop) => shop.slug === at.slug)).toMatchObject({ cover: b, shots: [] });
  });

  it("leaves out a shop that keeps off it or isn't live, whose links work all the same; and a group buy with its list of orders off shows no count", async () => {
    const at = await start({ roster: "off" });
    await place(at, [["五常大米", 1000]]);
    await only(at.slug);
    expect((await home()).offers.map((one) => [one.id, one.orders])).toEqual([[at.id, null]]);

    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    expect(mine.listed).toBe(true);
    expect((await post<MyShopPage>(`/my/shops/${at.slug}`, { ...mine.shop, listed: false }, { session: SESSION.leader })).data.listed).toBe(false);
    expect(await home()).toMatchObject({ offers: [], shops: [] });
    expect(said(await get(`/offers/${at.id}`))).toBe("ok");
    expect(said(await get(`/shops/${at.slug}`))).toBe("ok");
    // the shop's words saved alone leave it as it was
    expect((await post<MyShopPage>(`/my/shops/${at.slug}`, mine.shop, { session: SESSION.leader })).data.listed).toBe(false);
    expect((await post<MyShopPage>(`/my/shops/${at.slug}`, { ...mine.shop, listed: true }, { session: SESSION.leader })).data.listed).toBe(true);
    expect((await home()).shops.map((shop) => shop.slug)).toEqual([at.slug]);
    // only its own people choose
    expect(said(await post(`/my/shops/${at.slug}`, { ...mine.shop, listed: false }, { session: SESSION.visitor }))).toBe("403 forbidden");

    for (const status of ["paused", "pending"]) {
      await env.DB.prepare("UPDATE shops SET status = ? WHERE slug = ?").bind(status, at.slug).run();
      expect(await home()).toMatchObject({ offers: [], shops: [] });
    }
  });

  it("keeps the test shop off it (migrations/0006), whose group buy is for those given its link", async () => {
    // the Worker applied the file to an empty table: here it meets the test shop at its made-up address
    const at = await start();
    await env.DB.prepare("UPDATE shops SET slug = 'damituan-test-0a1b2c3d' WHERE slug = ?").bind(at.slug).run();
    await only("damituan-test-0a1b2c3d");
    expect((await home()).offers.map((one) => one.id)).toEqual([at.id]);
    for (const sql of statements(listedFile).filter((sql) => sql.startsWith("UPDATE"))) await env.DB.prepare(sql).run();
    expect(await home()).toMatchObject({ offers: [], shops: [] });
    expect(said(await get(`/offers/${at.id}`))).toBe("ok");
  });
});

describe("T52 merchant orders", () => {
  const leader = { session: SESSION.leader };

  it("O01 returns payment checks for both newly and previously confirmed orders", async () => {
    const at = await start();
    const codes = [];
    for (const phone of ["6045550111", "6045550112"]) codes.push((await place(at, [["东北珍珠米", 1000]], { phone })).data.order.code);
    await move(codes[1], { do: "confirm" });
    const rows = await Promise.all(codes.map(snapshot));
    const answer = await post(`/my/offers/${at.id}/orders`, { do: "confirm", codes, rows }, leader);
    expect(answer.data).toEqual({ done: 1, passed: 1, confirmed: await Promise.all(codes.map(snapshot)) });
  });

  it("O02 keeps ordered names and variants per item and pickup point", async () => {
    const at = await start({ items: [{ name: "饭团", variant: "海苔", price: 800, unit: "each" }] });
    const itemId = at.item("饭团");
    const buy = async (point: string, phone: string) => {
      const sent = await place(at, [["饭团", 1000]], { pickupId: at.point(point), phone });
      expect(sent.status).toBe(201);
    };
    const edit = async (name: string, variant: string) => {
      const path = `/my/offers/${at.id}/doc`;
      const { offer, items, points, rules } = (await get<MyOfferDoc>(path, leader)).data;
      expect(said(await post(path, { ...offer, items: [{ ...items[0], name, variant }], points, rules }, leader))).toBe("ok");
    };
    await buy("温哥华西区", "6045550111");
    await edit("饭团", "香菇");
    await buy("温哥华西区", "6045550112");
    await buy("大学区", "6045550113");
    await edit("米饼", "香菇");
    await buy("大学区", "6045550114");
    const { summary } = await sheets(at);
    expect(summary.items).toMatchObject([
      { itemId, name: "饭团 · 海苔", qty: 1000, orders: 1, amount: 800 },
      { itemId, name: "饭团 · 香菇", qty: 2000, orders: 2, amount: 1600 },
      { itemId, name: "米饼 · 香菇", qty: 1000, orders: 1, amount: 800 },
    ]);
    expect(summary.places[0].items).toMatchObject([{ name: "饭团 · 海苔", qty: 1000 }, { name: "饭团 · 香菇", qty: 1000 }]);
    expect(summary.total).toBe(3200);
  });

  it("O05 checks partial estimates at the same amount as the lines and invalidates a stale paid mark", async () => {
    const at = await start({ items: [{ name: "柠檬", unit: "g", price: 300 }, { name: "西瓜", unit: "kg", price: 1000 }] });
    const { code } = (await place(at, [["柠檬", 1000], ["西瓜", 1000]])).data.order;
    const weigh = (name: string, actual: number) => move(code, { do: "weigh", lines: [{ itemId: at.item(name), actual }] });
    expect(said(await weigh("柠檬", 2000))).toBe("ok");
    expect((await sheets(at)).summary).toMatchObject({ goods: 1300, total: 1600, unweighed: 1 });
    expect((await move(code, { do: "paid", on: true, expectedDue: 1300 })).data.changed).toMatchObject({ due: 1600 });
    expect((await move(code, { do: "paid", on: true, expectedDue: 1600 })).data.order.paidAt).not.toBeNull();
    expect((await weigh("柠檬", 2500)).data.order).toMatchObject({ final: null, paidAt: null, amountChanged: true });
    expect((await weigh("西瓜", 3000)).data.order.final).toBe(3750);
  });
});

describe("changing a group buy", () => {
  const docOf = async (at: Started, session: string = SESSION.leader) => get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session });
  const save = (at: Started, doc: unknown, session: string = SESSION.leader) => post<MyOfferDoc & ApiError>(`/my/offers/${at.id}/doc`, doc, { session });
  /** The document as the editor sends it back: what it read, the group buy's own fields on top. */
  const asSent = ({ offer, items, points, rules }: MyOfferDoc) => ({ title: offer.title, note: offer.note, closesAt: offer.closesAt, roster: offer.roster, items, points, rules });

  it("keeps what a case holds, shows buyers how far the orders fill it, and the merchant too; a change can alter it", async () => {
    const plain = offerDoc(Date.now() + DAY);
    const at = await start({ items: plain.items.map((item) => (item.unit === "lb" ? { ...item, case: 30_000 } : item)) });
    const shown = async (name: string) => (await page(at)).items.find((item) => item.id === at.item(name))!;
    expect(await shown("手切羊肉片")).toMatchObject({ case: 30_000, held: 0 });
    expect(await shown("五常大米")).toMatchObject({ case: null, held: null });
    await place(at, [["手切羊肉片", 24_000]]);
    expect(await shown("手切羊肉片")).toMatchObject({ held: 24_000 });
    expect((await sheets(at)).summary.items.find((item) => item.itemId === at.item("手切羊肉片"))!.case).toEqual({ size: 30_000, full: 0, part: 24_000, short: 6_000 });
    const doc = (await docOf(at)).data;
    expect(doc.items.map((item) => item.case)).toEqual([null, null, null, null, 30_000]);
    const sent = asSent(doc);
    sent.items = doc.items.map((item) => (item.unit === "lb" ? { ...item, case: 20_000 } : item));
    expect(said(await save(at, sent))).toBe("ok");
    expect(await shown("手切羊肉片")).toMatchObject({ case: 20_000, held: 24_000 });
    sent.items = doc.items.map((item) => (item.unit === "lb" ? { ...item, case: 500 } : item));
    expect((await save(at, sent)).data).toEqual({ error: "item", at: 4 });
  });

  it("gives the merchant its document, each part under its id, and says which parts orders name", async () => {
    const at = await start();
    await place(at, [["五常大米", 2000]]);
    await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0177", how: "delivery", pickupId: undefined, ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" });
    const doc = (await docOf(at)).data;
    // (its kind too, and what it charges where it charges anything: 税, T73)
    expect(doc.shop).toEqual({ slug: at.slug, name: "大米团（测试）", kind: "leader", status: "live" });
    expect(doc.offer).toMatchObject({ id: at.id, status: "open", title: "本周大米团 · 周五到货", roster: "names" });
    expect(doc.items.map((i) => [i.name, i.used, i.sold])).toEqual([["五常大米 10kg", true, 2000], ["东北珍珠米 15lb", false, 0], ["黄小米 2lb", false, 0], ["土鸡蛋 30 枚", true, 1000], ["手切羊肉片", false, 0]]);
    expect(doc.items[0]).toMatchObject({ id: at.item("五常大米"), section: "米面", detail: "当季新米", price: 3800, unit: "bag", step: 1000, least: 1000, stock: 40_000, perBuyer: null });
    // (no photo was given: its place is kept empty, so a change can add one)
    expect(doc.items[0].photo).toBeNull();
    expect(doc.points.map((p) => [p.name, p.used])).toEqual([["温哥华西区", true], ["大学区", false], ["本拿比", false]]);
    expect(doc.rules.map((r) => [r.label, r.used])).toEqual([["温哥华（Downtown 除外）", false], ["本拿比", false], ["列治文", true]]);
    // reading it tells the merchant nothing about orders, so the mail still goes
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE offer_id = ? AND noticed = 0").bind(at.id).first<{ n: number }>())?.n).toBeGreaterThan(0);
  });

  it("changes a group buy that has orders where it stands: prices, limits, words, a new item, a new place", async () => {
    const at = await start();
    const first = (await place(at, [["五常大米", 2000], ["手切羊肉片", 1500]])).data.order;
    const doc = (await docOf(at)).data;
    const sent = asSent(doc);
    sent.title = "本周大米团 · 改到周六到货";
    sent.note = "周四晚上截单。";
    sent.closesAt = doc.offer.closesAt + DAY;
    sent.roster = "anon";
    sent.items = [
      { ...doc.items[4], price: 1799, detail: "按磅称重，肥瘦相间" }, // the lamb goes first, and costs more
      { ...doc.items[0], stock: 3000, perBuyer: 3000 }, // the rice: three bags left to sell in all
      doc.items[3],
      { section: "蛋肉", name: "走地鸡 一只", price: 2600, unit: "each", stock: 5000 } as never, // new
    ]; // …and the two nobody ordered are gone
    sent.points = [{ ...doc.points[0], hours: "周六 4–7pm" }, { name: "列治文", address: "时代坊附近", hours: "周六 2–4pm" } as never];
    sent.rules = [{ ...doc.rules[2], fee: 600, freeFrom: 8800 }];
    const saved = await save(at, sent);
    expect(said(saved)).toBe("ok");

    const now = await page(at);
    expect(now.offer).toMatchObject({ title: "本周大米团 · 改到周六到货", note: "周四晚上截单。", closesAt: doc.offer.closesAt + DAY, roster: "anon", state: "open" });
    expect(now.items.map((i) => [i.name, i.price, i.left])).toEqual([["手切羊肉片", 1799, null], ["五常大米 10kg", 3800, 1000], ["土鸡蛋 30 枚", 1350, 10_000], ["走地鸡 一只", 2600, 5000]]);
    // the parts that stayed are the same parts: the order still names them
    expect(now.items[0].id).toBe(at.item("手切羊肉片"));
    expect(now.items[1].id).toBe(at.item("五常大米"));
    expect(now.points.map((p) => [p.id === at.point("温哥华西区"), p.name, p.hours])).toEqual([[true, "温哥华西区", "周六 4–7pm"], [false, "列治文", "周六 2–4pm"]]);
    expect(now.rules).toEqual([{ id: at.rule("列治文"), kind: "area", label: "列治文", min: 0, fee: 600, freeFrom: 8800, hours: "每天 6–9pm" }]);
    expect(now.roster).toEqual([{ seq: 1, name: null, pieces: 3 }]);
    // the order keeps what it was placed at; the new price is for what comes next
    const mine = (await get<OrderPage>(`/orders/${first.code}`, { tail: "0134" })).data;
    expect(mine.order.lines.map((l) => [l.name, l.price, l.qty])).toEqual([["五常大米 10kg", 3800, 2000], ["手切羊肉片", 1699, 1500]]);
    expect(mine.point?.hours).toBe("周五 4–7pm");
    const next = await post<OrderPage>(`/offers/${at.id}/orders`, { key: key(), name: "Leo", phone: "604-555-0177", how: "pickup", pickupId: now.points[1].id, lines: [{ itemId: now.items[0].id, qty: 1000 }, { itemId: now.items[3].id, qty: 1000 }] });
    expect(next.data.order.goods).toBe(1799 + 2600);
    // the answer is the document as it now stands
    expect(saved.data.items.map((i) => [i.name, i.used])).toEqual([["手切羊肉片", true], ["五常大米 10kg", true], ["土鸡蛋 30 枚", false], ["走地鸡 一只", false]]);
    // and the sheets still add up
    const all = await sheets(at);
    expect(all.summary.items.map((i) => [i.name, i.qty])).toEqual([["手切羊肉片", 2500], ["五常大米 10kg", 2000], ["走地鸡 一只", 1000]]);
  });

  it("keeps what an order names: it can't go, its unit can't change, its limit can't drop below what's ordered", async () => {
    const at = await start();
    await place(at, [["五常大米", 2000]]);
    const doc = (await docOf(at)).data;
    const sent = () => asSent(doc);
    const without = (name: string) => doc.items.filter((i) => !i.name.startsWith(name));
    expect(said(await save(at, { ...sent(), items: without("五常大米") }))).toBe("409 inuse");
    expect(said(await save(at, { ...sent(), points: doc.points.slice(1) }))).toBe("409 inuse");
    expect((await save(at, { ...sent(), items: doc.items.map((i) => (i.used ? { ...i, unit: "box" } : i)) })).data).toEqual({ error: "item", at: 0 });
    expect((await save(at, { ...sent(), items: doc.items.map((i) => (i.used ? { ...i, stock: 1000 } : i)) })).data).toEqual({ error: "sold", at: 0 });
    // down to exactly what's ordered is fine: it's sold out from here on
    expect(said(await save(at, { ...sent(), items: doc.items.map((i) => (i.used ? { ...i, stock: 2000 } : i)) }))).toBe("ok");
    expect((await page(at)).items[0].left).toBe(0);
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0177" }))).toBe("409 soldout");
    // what nobody ordered can go, and a cancelled order still holds on to what it held
    expect(said(await save(at, { ...sent(), items: without("东北珍珠米") }))).toBe("ok");
    const order = (await sheets(at)).orders[0];
    await post(`/my/orders/${order.code}`, { do: "cancel" }, { session: SESSION.leader });
    expect(said(await save(at, { ...sent(), items: without("东北珍珠米").filter((i) => !i.used) }))).toBe("409 inuse");
    // nothing of a refused change is kept
    expect((await page(at)).items.map((i) => i.name)).toEqual(["五常大米 10kg", "黄小米 2lb", "土鸡蛋 30 枚", "手切羊肉片"]);
  });

  it("refuses a document that is behind the group buy, or isn't one", async () => {
    const at = await start();
    const doc = (await docOf(at)).data;
    const sent = asSent(doc);
    // the same part twice, a part of another group buy, a part that has gone since it was read
    expect(said(await save(at, { ...sent, items: [...doc.items, doc.items[0]] }))).toBe("409 busy");
    const other = await start();
    const theirs = (await docOf(other)).data;
    expect(said(await save(at, { ...sent, items: [...doc.items, theirs.items[0]] }))).toBe("409 busy");
    expect((await page(other)).items).toHaveLength(5);
    expect(said(await save(at, { ...sent, items: doc.items.slice(1) }))).toBe("ok");
    expect(said(await save(at, sent))).toBe("409 busy");
    // the same checks as for a new one
    const now = asSent((await docOf(at)).data);
    expect(said(await save(at, { ...now, title: " " }))).toBe("400 title");
    expect(said(await save(at, { ...now, closesAt: Date.now() - 1 }))).toBe("400 closes");
    expect((await save(at, { ...now, items: [now.items[0], { name: "肉", price: -1 }] })).data).toEqual({ error: "item", at: 1 });
    expect(said(await save(at, { ...now, items: [] }))).toBe("400 items");
    expect(said(await save(at, { ...now, points: [], rules: [] }))).toBe("400 places");
    expect(said(await save(at, "not a document"))).toBe("400 bad");
    expect(said(await post(`/my/offers/zzzz9999/doc`, now, { session: SESSION.leader }))).toBe("404 notfound");
  });

  it("opens a draft with the change that says so, and not otherwise; a closing time left alone may have passed", async () => {
    const at = await start({ open: false });
    const doc = (await docOf(at)).data;
    expect(doc.offer.status).toBe("draft");
    // a draft is its merchant's to rewrite from top to bottom
    const sent = { ...asSent(doc), title: "草稿改了名", items: [{ section: "", name: "只卖这一样", price: 500, unit: "each" }], points: [{ name: "只在这里取" }], rules: [] };
    expect((await save(at, sent)).data.offer).toMatchObject({ status: "draft", title: "草稿改了名" });
    expect(said(await get(`/offers/${at.id}`))).toBe("404 notfound");
    const again = asSent((await docOf(at)).data);
    expect((await save(at, { ...again, open: false })).data.offer.status).toBe("draft");
    expect((await save(at, { ...again, open: true })).data.offer.status).toBe("open");
    expect((await page(at)).items.map((i) => i.name)).toEqual(["只卖这一样"]);
    // open stays open, and closed stays closed, whatever the document says
    expect((await save(at, { ...again, open: false })).data.offer.status).toBe("open");
    await post(`/my/offers/${at.id}`, { do: "close" }, { session: SESSION.leader });
    expect((await save(at, { ...again, open: true })).data.offer.status).toBe("closed");
    // past its time: the words can still be put right, and a new time has to be ahead
    await post(`/my/offers/${at.id}`, { do: "open" }, { session: SESSION.leader });
    const past = Date.now() - DAY;
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(past, at.id).run();
    expect((await save(at, { ...again, closesAt: past, note: "下周再开。" })).data.offer).toMatchObject({ closesAt: past, note: "下周再开。" });
    expect((await page(at)).offer.state).toBe("closed");
    expect(said(await save(at, { ...again, closesAt: past + 1 }))).toBe("400 closes");
    expect(said(await save(at, { ...again, closesAt: Date.now() + DAY }))).toBe("ok");
    expect((await page(at)).offer.state).toBe("open");
  });

  it("is for those who run the shop, and the site's owner", async () => {
    const at = await start();
    const doc = (await docOf(at)).data;
    expect(said(await get(`/my/offers/${at.id}/doc`))).toBe("401 signin");
    expect(said(await docOf(at, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await save(at, asSent(doc), SESSION.visitor))).toBe("403 forbidden");
    expect(said(await docOf(at, SESSION.owner))).toBe("ok");
    expect(said(await save(at, { ...asSent(doc), title: "站长改的" }, SESSION.owner))).toBe("ok");
    expect((await page(at)).offer.title).toBe("站长改的");
    // from another site's page, never
    expect(said(await post(`/my/offers/${at.id}/doc`, asSent(doc), { session: SESSION.leader, origin: "https://elsewhere.example" }))).toBe("403 forbidden");
  });

  it("gives way to an order that arrives while the change is on its way", async () => {
    const at = await start();
    const doc = (await docOf(at)).data;
    // read, then someone orders the eggs, then the change that drops the eggs arrives: as the tables see it
    const { saveEdit } = await import("../src/server/store");
    await place(at, [["土鸡蛋", 1000]]);
    const plan = { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, opensAt: null, roster: doc.offer.roster, publish: false, items: [], points: [], rules: [], deals: [], slots: null, weekly: null, gone: { items: [at.item("土鸡蛋")], points: [], rules: [] } };
    expect(await saveEdit(env.DB, at.id, plan, () => makeCode(rand, 10, true), Date.now())).toBe(false);
    expect((await page(at)).items).toHaveLength(5);
    // …and a limit set below what has just been ordered
    const eggs = doc.items.find((i) => i.name.startsWith("土鸡蛋"))!;
    const low = { ...plan, gone: { items: [], points: [], rules: [] }, items: [{ ...eggs, photo: null, stock: 0 }] };
    expect(await saveEdit(env.DB, at.id, low, () => makeCode(rand, 10, true), Date.now())).toBe(false);
    expect((await page(at)).items.find((i) => i.name.startsWith("土鸡蛋"))?.left).toBe(9000);
  });
});

describe("a good's options", () => {
  it("are kept with the goods, shown to buyers, ordered and counted by their whole name", async () => {
    const at = await start();
    const doc = offerDoc(Date.now() + DAY);
    const items = [{ name: "淡水珍珠项链", variant: "40cm", price: 5800, unit: "each" }, { name: "淡水珍珠项链", variant: "45cm", price: 6200, unit: "each" }, ...doc.items];
    const made = await post<Made>(`/my/shops/${at.slug}/offers`, { ...doc, items }, { session: SESSION.leader });
    expect(said(made)).toBe("ok");
    const id = made.data.id;
    // the merchant's document has them, to change
    expect((await get<MyOfferDoc>(`/my/offers/${id}/doc`, { session: SESSION.leader })).data.items.slice(0, 3).map((item) => [item.name, item.variant])).toEqual([["淡水珍珠项链", "40cm"], ["淡水珍珠项链", "45cm"], ["五常大米 10kg", ""]]);
    // buyers see each with its option
    const shown = (await get<OfferPage>(`/offers/${id}`)).data;
    expect(shown.items.slice(0, 2).map((item) => [item.variant, item.price])).toEqual([["40cm", 5800], ["45cm", 6200]]);
    // ordered by its whole name, and so on the merchant's sheets
    const placed = await post<OrderPage>(`/offers/${id}/orders`, { key: key(), name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: shown.points[0].id, lines: [{ itemId: shown.items[1].id, qty: 2000 }] });
    expect(said(placed)).toBe("ok");
    expect(placed.data.order.lines.map((line) => [line.name, line.qty])).toEqual([["淡水珍珠项链 · 45cm", 2000]]);
    expect((await get<MyOfferPage>(`/my/offers/${id}`, { session: SESSION.leader })).data.summary.items.map((item) => [item.name, item.qty])).toEqual([["淡水珍珠项链 · 45cm", 2000]]);
    // a link to it lists the good once
    const card = await (await worker.fetch(new Request(`https://changle.ca/tuan/t/${id}`, { headers: { "cf-connecting-ip": network } }), env)).text();
    expect(/<meta property="og:description" content="([^"]*)"/.exec(card)?.[1]).toMatch(/^淡水珍珠项链、五常大米 10kg、/);
  });
});

describe("a good's own page", () => {
  it("says what buyers who had it said, every option of it in any of the shop's group buys, and how many orders had it", async () => {
    const at = await start();
    const doc = offerDoc(Date.now() + DAY);
    const items = [{ name: "淡水珍珠项链", variant: "40cm", price: 5800, unit: "each" }, { name: "淡水珍珠项链", variant: "45cm", price: 6200, unit: "each" }, ...doc.items];
    const made = await post<Made>(`/my/shops/${at.slug}/offers`, { ...doc, items }, { session: SESSION.leader });
    const id = made.data.id;
    const shown = (await get<OfferPage>(`/offers/${id}`)).data;
    const [short, long] = shown.items;
    const eggs = shown.items.find((item) => item.name.startsWith("土鸡蛋"))!;
    const talk = (item: string, offer = id) => get<GoodTalk>(`/offers/${offer}/goods/${item}`);
    expect((await talk(long.id)).data).toEqual({ stars: null, count: 0, reviews: [], shots: [], shotCount: 0, questions: [], questionCount: 0 });
    const buy = async (lines: { itemId: string; qty: number }[], name: string, phone: string, offer = id) => {
      const points = offer === id ? shown.points : (await get<OfferPage>(`/offers/${offer}`)).data.points;
      const placed = await post<OrderPage>(`/offers/${offer}/orders`, { key: key(), name, phone, how: "pickup", pickupId: points[0].id, lines });
      expect(said(placed)).toBe("ok");
      return placed.data.order.code;
    };
    // the short one with eggs, the long one alone, eggs alone, and one taken back
    const both = await buy([{ itemId: short.id, qty: 1000 }, { itemId: eggs.id, qty: 1000 }], "王小美", "604-555-0121");
    const alone = await buy([{ itemId: long.id, qty: 1000 }], "李先生", "604-555-0122");
    const other = await buy([{ itemId: eggs.id, qty: 1000 }], "Amy Lee", "604-555-0123");
    const back = await buy([{ itemId: long.id, qty: 1000 }], "陈太", "604-555-0124");
    expect((await move(back, { do: "cancel" })).data.order.status).toBe("cancelled");
    // and one in the shop's other group buy
    const elsewhere = await buy([{ itemId: at.item("五常大米"), qty: 1000 }, { itemId: at.item("土鸡蛋"), qty: 1000 }], "赵姐", "604-555-0125", at.id);
    for (const code of [both, alone, other, elsewhere]) await move(code, { do: "picked", on: true });
    const tails: Record<string, string> = { [both]: "0121", [alone]: "0122", [other]: "0123", [elsewhere]: "0125" };
    for (const [code, stars, words] of [[both, 5, "项链很亮"], [alone, 4, "长度刚好"], [other, 3, "蛋不错"], [elsewhere, 2, ""]] as const) {
      expect(said(await post(`/orders/${code}/review`, { stars, words }, { tail: tails[code] }))).toBe("ok");
    }
    // the necklace: both its options' orders, newest first, and only theirs; the shop's stars from all four
    const necklace = (await talk(short.id)).data;
    expect(necklace.reviews.map((review) => [review.name, review.stars, review.words])).toEqual([["李*生", 4, "长度刚好"], ["王*美", 5, "项链很亮"]]);
    expect(necklace).toMatchObject({ stars: 3.5, count: 4 });
    expect((await talk(long.id)).data).toEqual(necklace);
    // eggs: in both group buys
    const egg = (await talk(eggs.id)).data;
    expect(egg.reviews.map((review) => review.name)).toEqual(["赵*", "A*e", "王*美"]);
    // 已售 beside its price: every option's orders together, in any of the shop's group buys, the one taken back aside
    expect((await get<OfferPage>(`/offers/${id}`)).data.items.filter((item) => [short.id, long.id, eggs.id].includes(item.id)).map((item) => item.ordered)).toEqual([2, 2, 3]);
    // a review taken down isn't said
    expect(said(await post(`/my/reviews/${other}`, { hidden: true }, { session: SESSION.owner }))).toBe("ok");
    expect((await talk(eggs.id)).data.reviews.map((review) => review.name)).toEqual(["赵*", "王*美"]);
    // a good that isn't in that group buy, one that isn't there, a group buy that isn't public
    const draft = await start({ open: false });
    for (const path of [`/offers/${at.id}/goods/${long.id}`, `/offers/${id}/goods/zzzzzzzzzz`, `/offers/${draft.id}/goods/${draft.item("五常大米")}`]) expect([path, said(await get(path))]).toEqual([path, "404 notfound"]);
  });
});

describe("T37 · one order per tap", () => {
  for (const concurrent of [false, true]) {
    it(`takes stock and the last coupon once when sent ${concurrent ? "concurrently" : "again"}`, async () => {
      const at = await start({ deals: [{ kind: "code", code: "T37", off: 100, uses: 1 }] });
      const sent = order(at, [["土鸡蛋", 1000]], { code: "T37" });
      const submit = () => post<OrderPage>(`/offers/${at.id}/orders`, sent);
      const answers = concurrent ? await Promise.all([submit(), submit()]) : [await submit(), await submit()];
      expect(answers.map((r) => r.status).sort()).toEqual([200, 201]);
      expect(answers[1].data.order.code).toBe(answers[0].data.order.code);
      expect(answers[0].data.order.off).toBe(100);
      expect((await sheets(at)).orders).toHaveLength(1);
      expect(await leftOf(at, "土鸡蛋")).toBe(9000);
      expect(said(await post(`/offers/${at.id}/code`, { code: "T37" }))).toBe("409 codeused");
    });
  }

  it("keeps one winner when different contents race for one key", async () => {
    const at = await start();
    const sent = order(at, [["土鸡蛋", 1000]]);
    const answers = await Promise.all(["甲", "乙"].map((note) => post(`/offers/${at.id}/orders`, { ...sent, note })));
    expect(answers.map(said).sort()).toEqual(["409 inuse", "ok"]);
    expect((await sheets(at)).orders).toHaveLength(1);
    expect(await leftOf(at, "土鸡蛋")).toBe(9000);
  });

  it("refuses changed contents without disclosing the original order", async () => {
    const at = await start();
    const path = `/offers/${at.id}/orders`;
    const sent = order(at, [["土鸡蛋", 1000]]);
    expect((await post(path, sent)).status).toBe(201);
    const changed = await post(path, { ...sent, note: "测试备注" });
    expect(changed.status).toBe(409);
    expect(changed.data).toEqual({ error: "inuse" });
    expect((await sheets(at)).orders).toHaveLength(1);
  });
});

describe("满减 and codes", () => {
  /** What the mail door sent since last asked. */
  const mails = async () => (await (await env.ROOMS.fetch("https://rooms.test/test/mails")).json()) as Notice[];

  it("takes 满减 and a code off an order, keeps a code to its uses and to once a phone, and the merchant's sums, mail and editor follow", async () => {
    const deals = [
      { kind: "spend", min: 10000, off: 1200 },
      { kind: "spend", min: 5000, off: 500 },
      { kind: "code", code: "new10", percent: 10 },
      { kind: "code", code: "TWO", off: 300, uses: 2 },
      { kind: "code", code: "ONCE", off: 200, once: true, min: 4000 },
    ];
    const at = await start({ deals });
    // its page: the 满减 from the least goods up, that it has codes, and nothing of what they are
    const shown = await page(at);
    expect(shown.deals).toEqual([{ kind: "spend", min: 5000, off: 500 }, { kind: "spend", min: 10000, off: 1200 }]);
    expect(shown.codes).toBe(true);
    expect(JSON.stringify(shown)).not.toMatch(/NEW10|TWO|ONCE/);
    expect((await get<OfferPage>(`/offers/${(await start()).id}`)).data).toMatchObject({ deals: [], codes: false });
    // home's card: its first 满减
    expect((await get<HomePage>("/home")).data.offers.find((offer) => offer.id === at.id)?.spend).toEqual({ kind: "spend", min: 5000, off: 500 });

    // checkout's check: what a code takes off, however typed
    const check = (code: string, phone?: string) => post<CodeCheck>(`/offers/${at.id}/code`, { code, ...(phone ? { phone } : {}) });
    expect((await check(" new 10 ")).data).toEqual({ code: "NEW10", off: 0, percent: 10, min: 0 });
    expect(said(await check("NOPE"))).toBe("400 code");
    expect(said(await check(" "))).toBe("400 bad");

    // the 满减 the goods reach and the code, together; the merchant's mail says what's to collect
    await mails();
    const one = await place(at, [["五常大米", 3000]], { phone: "604-555-0131", code: "new10" });
    expect(said(one)).toBe("ok");
    expect(one.data.order).toMatchObject({ goods: 11400, off: 2340, final: 11400 });
    expect(one.data.order.deals.map((deal) => [deal.kind, deal.code, deal.cents])).toEqual([["spend", "", 1200], ["code", "NEW10", 1140]]);
    expect((await mails()).map((mail) => mail.text).join("\n")).toContain("$90.60");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0130", code: "nope" }))).toBe("400 code");

    // two uses: the third turned down, until one of them is cancelled
    const twice = [await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0132", code: "two" }), await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0133", code: "TWO" })];
    expect(twice.map((placed) => [said(placed), placed.data.order.off])).toEqual([["ok", 300], ["ok", 300]]);
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0134", code: "TWO" }))).toBe("409 codeused");
    expect(said(await check("TWO"))).toBe("409 codeused");
    expect(said(await post(`/my/orders/${twice[0].data.order.code}`, { do: "cancel" }, { session: SESSION.leader }))).toBe("ok");
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0134", code: "TWO" }))).toBe("ok");

    // once a phone number, from $40.00 of goods
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0135", code: "ONCE" }))).toBe("400 codemin");
    expect((await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0135", code: "ONCE" })).data).toMatchObject({ error: "codemin", min: 4000 });
    expect((await place(at, [["五常大米", 2000]], { phone: "604-555-0135", code: "ONCE" })).data.order.off).toBe(700);
    expect(said(await place(at, [["五常大米", 2000]], { phone: "604-555-0135", code: "ONCE" }))).toBe("409 codeonce");
    expect(said(await check("ONCE", "604-555-0135"))).toBe("409 codeonce");
    expect(said(await check("ONCE", "604-555-0136"))).toBe("ok");

    // changed by its buyer: the code goes with what it holds now; taken out, only the 满减 is left
    const code = one.data.order.code;
    const less = await post<OrderPage>(`/orders/${code}`, order(at, [["五常大米", 1000]], { code: "NEW10" }), { tail: "0131" });
    expect(less.data.order).toMatchObject({ goods: 3800, off: 380 });
    const none = await post<OrderPage>(`/orders/${code}`, order(at, [["五常大米", 2000]], { code: "" }), { tail: "0131" });
    expect(none.data.order).toMatchObject({ goods: 7600, off: 500, deals: [{ kind: "spend", cents: 500 }] });

    // the merchant: each code's uses, and what came off in the sums
    const doc = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data;
    expect(doc.deals.map((deal) => (deal.kind === "code" ? deal.code : deal.min))).toEqual([10000, 5000, "NEW10", "TWO", "ONCE"]);
    expect(doc.uses).toEqual({ TWO: 2, ONCE: 1 });
    const sums = (await sheets(at)).summary;
    expect(sums).toMatchObject({ off: 500 + 300 + 300 + 700, total: sums.goods + sums.fee - 1800 });

    // a deal that's wrong is turned down, saying which
    const bad = await post(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), deals: [{ kind: "spend", min: 5000, off: 500 }, { kind: "spend", min: 3000, off: 3000 }] }, { session: SESSION.leader });
    expect([said(bad), (bad.data as ApiError).at]).toEqual(["400 deal", 1]);

    // wrong codes from one network: thirty a day, at checkout's check and as orders
    await env.DB.prepare("DELETE FROM gates WHERE key LIKE 'code:%'").run();
    for (let n = 0; n < 29; n++) expect(said(await check(`WRONG${n}`))).toBe("400 code");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0137", code: "WRONG" }))).toBe("400 code");
    expect(said(await check("NEW10"))).toBe("429 limit");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0137", code: "NEW10" }))).toBe("429 limit");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0137" }))).toBe("ok");
    await env.DB.prepare("DELETE FROM gates WHERE key LIKE 'code:%'").run();
    // (the right ones take none of them, nor one asked of a group buy that isn't there)
    for (let n = 0; n < 31; n++) expect(said(await check("NEW10"))).toBe("ok");
    expect(said(await post("/offers/zzzzzzzz/code", { code: "NEW10" }))).toBe("404 notfound");
    expect((await env.DB.prepare("SELECT SUM(used) AS n FROM gates WHERE key LIKE 'code:%'").first<number>("n")) ?? 0).toBe(0);
    await env.DB.prepare("DELETE FROM gates WHERE key LIKE 'code:%'").run();
  });

  it("shows coupons (codes shown to claim) on the group buy's and the shop's pages, each saying when it's used up; a hidden code stays hidden", async () => {
    const at = await start({ deals: [{ kind: "code", code: "FIVE", off: 500, min: 3000, shown: true }, { kind: "code", code: "ONE", percent: 10, uses: 1, shown: true }, { kind: "code", code: "SECRET", off: 100 }] });
    const shown = await page(at);
    expect(shown.coupons).toEqual([{ code: "FIVE", off: 500, percent: 0, min: 3000, gone: false }, { code: "ONE", off: 0, percent: 10, min: 0, gone: false }]);
    expect(JSON.stringify(shown)).not.toContain("SECRET");
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0141", code: "one" }))).toBe("ok");
    expect((await page(at)).coupons.map((coupon) => [coupon.code, coupon.gone])).toEqual([["FIVE", false], ["ONE", true]]);
    // a shop's own goods: their coupons on the shop's page
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, { session: SESSION.leader })).data.offer.title;
    expect(said(await post(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), title, open: true, deals: [{ kind: "code", code: "SHOP5", off: 500, shown: true }, { kind: "code", code: "HUSH", off: 300 }] }, { session: SESSION.leader }))).toBe("ok");
    const shop = (await get<ShopPage>(`/shops/${at.slug}`)).data;
    expect(shop.store?.coupons).toEqual([{ code: "SHOP5", off: 500, percent: 0, min: 0, gone: false }]);
    expect(shop.store?.deals).toEqual([]);
    expect(JSON.stringify(shop)).not.toContain("HUSH");
  });

  it("我的券: the coupons a phone claimed, as they stand, by group buy (a hidden code, one taken away, a group buy closed, one not public, are said as such or left out)", async () => {
    const at = await start({ deals: [{ kind: "code", code: "FIVE", off: 500, min: 3000, shown: true }, { kind: "code", code: "ONE", percent: 10, uses: 1, shown: true }, { kind: "code", code: "SECRET", off: 100 }] });
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, { session: SESSION.leader })).data.offer.title;
    expect(said(await post(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), title, open: true, deals: [{ kind: "code", code: "SHOP5", off: 500, shown: true }] }, { session: SESSION.leader }))).toBe("ok");
    const draft = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), open: false, deals: [{ kind: "code", code: "SOON", off: 100, shown: true }] }, { session: SESSION.leader });
    // (the one-order coupon used by someone)
    expect(said(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0142", code: "one" }))).toBe("ok");
    const look = (offers: unknown) => post<CouponsPage>("/coupons/look", { offers });
    const got = await look([
      { offerId: at.id, codes: ["FIVE", "ONE", "SECRET", "GONE"] },
      { offerId: store, codes: ["SHOP5"] },
      { offerId: draft.data.id, codes: ["SOON"] },
    ]);
    expect(said(got)).toBe("ok");
    const closes = (await page(at)).offer.closesAt;
    expect(got.data.offers).toEqual([
      { offerId: at.id, title: "本周大米团 · 周五到货", store: false, shop: { slug: at.slug, name: "大米团（测试）" }, open: true, closesAt: closes, coupons: [{ code: "FIVE", off: 500, percent: 0, min: 3000, gone: false }, { code: "ONE", off: 0, percent: 10, min: 0, gone: true }] },
      { offerId: store, title: "", store: true, shop: { slug: at.slug, name: "大米团（测试）" }, open: true, closesAt: expect.any(Number), coupons: [{ code: "SHOP5", off: 500, percent: 0, min: 0, gone: false }] },
    ]);
    // the group buy closed: its coupons can't be used
    await post(`/my/offers/${at.id}`, { do: "close" }, { session: SESSION.leader });
    expect((await look([{ offerId: at.id, codes: ["FIVE"] }])).data.offers.map((offer) => offer.open)).toEqual([false]);
    // what isn't asked right
    for (const bad of [null, [{ offerId: "nope", codes: [] }], [{ offerId: at.id, codes: ["five"] }], [{ offerId: at.id, codes: Array(11).fill("FIVE") }], Array(41).fill({ offerId: at.id, codes: [] })]) expect(said(await look(bad))).toBe("400 bad");
  });
});

describe("T39 · every good is findable", () => {
  async function catalog(count: number) {
    await get("/home"); // initialize the local schema
    const slug = makeCode(rand, 8, true);
    const db = env.DB;
    await db.batch([
      db.prepare("INSERT INTO shops (id, slug, name, category, status, created_at) VALUES (?, ?, '云朵铺', 'bakery', 'live', ?)").bind(slug, slug, Date.now()),
      db.prepare("INSERT INTO offers (id, shop_id, title, status, kind, closes_at, created_at) VALUES (?, ?, '云朵', 'open', 'store', ?, ?)").bind(slug, slug, STORE_CLOSES, Date.now()),
      ...Array.from({ length: count }, (_, i) => db.prepare("INSERT INTO items (id, offer_id, pos, name, price) VALUES (?, ?, ?, ?, ?)").bind(slug + i, slug, i, `云饼${i + 1}`, 100 + i)),
    ]);
    return slug;
  }

  it.each([49, 200])("pages through %i goods once in merchant order", async (count) => {
    const slug = await catalog(count);
    const first = (await get<ShopPage>(`/shops/${slug}`)).data;
    expect(new TextEncoder().encode(JSON.stringify(first)).length).toBeLessThanOrEqual(10948); // before pagination
    let page: ShopGoods = first.store!;
    const ids: string[] = [];
    for (let offset = 0; offset < count; offset += 48) {
      if (offset) page = (await get<ShopGoods>(`/shops/${slug}/goods?after=${page.next}`)).data;
      expect(page.goods).toHaveLength(Math.min(48, count - offset));
      ids.push(...page.goods.map(good => good.id));
      expect(Boolean(page.next)).toBe(ids.length < count);
    }
    expect(ids).toEqual(Array.from({ length: count }, (_, i) => slug + i));
  });

  it("searches the last page and prices selected IDs across pages", async () => {
    const slug = await catalog(200);
    const goods = async (params: string) => (await get<ShopGoods>(`/shops/${slug}/goods?${params}`)).data.goods;
    expect(await goods("q=云饼200")).toMatchObject([{ id: slug + "199" }]);
    expect(await goods(`ids=${slug}0,${slug}199`)).toMatchObject([{ id: slug + "0", price: 100 }, { id: slug + "199", price: 299 }]);
  });

  it("returns the kind even beyond the newest sixty shops", async () => {
    const slug = await catalog(1);
    await env.DB.batch(Array.from({ length: 60 }, (_, i) => env.DB.prepare("INSERT INTO shops (id, slug, name, status, created_at) VALUES (?, ?, '月亮铺', 'live', ?)").bind(slug + i, slug + i, Date.now() + i + 1)));
    expect((await get<HomePage>("/home")).data.shops.some(shop => shop.slug === slug)).toBe(false);
    expect((await get<SearchPage>("/search?q=云饼1")).data.goods.find(g => g.shop.slug === slug)?.shop.kind).toBe("bakery");
  });
});

describe("T42 · this week’s pickups", () => {
  it("filters home and search by place, way and bookable day, including old points under Other", async () => {
    const name = "云朵饼测试42";
    const items = [{ name, price: 1200, unit: "box" }];
    const slots = { days: [0, 1, 2, 3, 4, 5, 6], from: 660, to: 690, length: 30, cap: 1, lead: 0, ahead: 2 };
    const point = offerDoc(Date.now() + DAY).points[0];
    const at = await start({ items, slots, points: [{ ...point, area: "burnaby" }], rules: [] });
    const old = await start({ items, slots, points: [point] });
    const day = vancouverDay(Date.now() + DAY);
    const check = async (filter: string, expected: Started[]) => {
      const home = (await get<HomePage>(`/home?${filter}`)).data;
      const search = (await get<SearchPage>(`/search?q=${name}&${filter}`)).data;
      const ids = expected.map(one => one.id).sort();
      expect(home.offers.filter(o => o.goods.includes(name)).map(o => o.id).sort(), filter).toEqual(ids);
      expect(search.goods.map(g => g.offerId).sort(), filter).toEqual(ids);
      for (const one of [at, old]) expect(home.shops.some(shop => shop.slug === one.slug), filter).toBe(expected.includes(one));
    };
    await check("area=burnaby", [at]);
    await check("area=other", [old]);
    await check("method=delivery", [old]);
    await check("method=pickup", [at, old]);
    await check(`day=${vancouverDay(Date.now() + 3 * DAY)}`, []);
    await check(`day=${day}&area=burnaby&method=pickup`, [at]);
    const slot = (await page(at)).slots!.find(d => d.day === day)!.slots[0];
    expect(said(await place(at, [[name, 1000]], { slot: slot.at }))).toBe("ok");
    await check(`day=${day}`, [old]);
  });

  it("applies availability before the search limit and uses an edited area on the shop page", async () => {
    const name = "桔灯糕测试42";
    const items = Array.from({ length: 42 }, (_, i) => ({ name: name + i, price: 200, unit: "each", stock: i === 41 ? 0 : 1000 }));
    const at = await start({ items, points: [offerDoc(Date.now() + DAY).points[0]] });
    const path = `/my/offers/${at.id}/doc`;
    const session = SESSION.leader;
    const doc = (await get<MyOfferDoc>(path, { session })).data;
    const points = [{ ...doc.points[0], area: "richmond" }];
    const edit = { ...doc.offer, items: doc.items, points, rules: doc.rules, deals: doc.deals };
    expect(said(await post(path, edit, { session }))).toBe("ok");
    const shop = async (area: string) => (await get<ShopPage>(`/shops/${at.slug}?area=${area}`)).data;
    expect((await shop("other")).offers).toEqual([]);
    expect((await shop("richmond")).offers[0].id).toBe(at.id);
    const result = (await get<SearchPage>(`/search?q=${name}&area=richmond`)).data;
    expect(result.goods).toHaveLength(40);
    expect(result.more).toBe(true);
    expect(result.goods.every(g => g.left)).toBe(true);
  });
});

describe("searching home for goods", () => {
  it("finds goods taking orders at the shops shown on home, by any of their words, the best first", async () => {
    // (a word no other test's goods have)
    const mark = `zq${makeCode(rand, 6, true)}`;
    const at = await start({ items: [{ section: "米面", name: `${mark} 五常大米`, price: 3800, unit: "bag" }, { section: "蛋肉", name: "土鸡蛋", detail: `散养 ${mark}`, price: 1350, unit: "box" }] });
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, { session: SESSION.leader })).data.offer.title;
    const items = [
      { section: "首饰", name: `淡水珍珠项链 ${mark}`, variant: "40cm", price: 5800, unit: "each" },
      { section: "首饰", name: `淡水珍珠项链 ${mark}`, variant: "45cm", price: 6200, unit: "each", stock: 0 },
      { section: mark, name: "手工皂", price: 1200, unit: "each" },
    ];
    expect(said(await post(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), items, title, open: true }, { session: SESSION.leader }))).toBe("ok");
    const find = async (q: string) => (await get<SearchPage>(`/search?q=${encodeURIComponent(q)}`)).data;
    const names = (page: SearchPage) => page.goods.map((good) => [good.name, good.variant, good.store, good.left]);
    // its name starting with it, then holding it (what can be had first), then its part of the list or its words
    const all = await find(mark);
    expect(names(all)).toEqual([
      [`${mark} 五常大米`, "", false, true],
      [`淡水珍珠项链 ${mark}`, "40cm", true, true],
      [`淡水珍珠项链 ${mark}`, "45cm", true, false],
      ["土鸡蛋", "", false, true],
      ["手工皂", "", true, true],
    ]);
    expect(all.more).toBe(false);
    expect(all.goods[0]).toMatchObject({ offerId: at.id, shop: { slug: at.slug, name: "大米团（测试）" }, price: 3800, unit: "bag" });
    // every word somewhere: the good's, or its shop's name
    expect(names(await find(`${mark} 项链`)).map(([name, variant]) => `${name} ${variant}`)).toEqual([`淡水珍珠项链 ${mark} 40cm`, `淡水珍珠项链 ${mark} 45cm`]);
    expect((await find(`大米团 ${mark}`)).goods).toHaveLength(5);
    expect((await find(`${mark} 没有这个`)).goods).toEqual([]);
    // as a buyer types: capitals, full width
    const wide = [...mark.toUpperCase()].map((char) => String.fromCharCode(char.charCodeAt(0) + 0xfee0)).join("");
    expect(names(await find(`  ${wide}  `))).toEqual(names(all));
    // a shop kept off home isn't searched
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    expect(said(await post(`/my/shops/${at.slug}`, { ...mine.shop, listed: false }, { session: SESSION.leader }))).toBe("ok");
    expect((await find(mark)).goods).toEqual([]);
    // nothing typed
    expect(said(await get("/search?q=%20%20"))).toBe("400 bad");
    expect(said(await get("/search"))).toBe("400 bad");
  });
});

describe("the goods a phone kept", () => {
  it("says how each stands now, in the order asked: its price, whether it can be had, gone ones as nothing", async () => {
    const at = await start();
    const shown = await page(at);
    const [rice, , millet] = shown.items;
    const draft = await start({ open: false });
    const look = (goods: { offerId: string; itemId: string }[]) => post<LookPage>("/goods/look", { goods });
    const got = await look([{ offerId: at.id, itemId: millet.id }, { offerId: at.id, itemId: "zzzzzzzzzz" }, { offerId: at.id, itemId: rice.id }, { offerId: draft.id, itemId: draft.item("五常大米") }, { offerId: "abcdefgh", itemId: rice.id }]);
    expect(said(got)).toBe("ok");
    expect(got.data.goods.map((good) => good && [good.name, good.price, good.left])).toEqual([["黄小米 2lb", 880, true], null, ["五常大米 10kg", 3800, true], null, null]);
    expect(got.data.goods[2]).toMatchObject({ offerId: at.id, itemId: rice.id, unit: "bag", compareAt: null, photo: null, shop: { slug: at.slug, name: "大米团（测试）" } });
    // can't be had: sold out, or its group buy closed
    await env.DB.prepare("UPDATE items SET stock = sold WHERE id = ?").bind(millet.id).run();
    expect((await look([{ offerId: at.id, itemId: millet.id }])).data.goods[0]?.left).toBe(false);
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() - 1000, at.id).run();
    expect((await look([{ offerId: at.id, itemId: rice.id }])).data.goods[0]?.left).toBe(false);
    // what isn't a list of goods
    expect(said(await look(Array.from({ length: 61 }, () => ({ offerId: at.id, itemId: rice.id }))))).toBe("400 bad");
    expect(said(await post("/goods/look", { goods: [{ offerId: at.id, itemId: "<b>" }] }))).toBe("400 bad");
    expect(said(await post("/goods/look", {}))).toBe("400 bad");
  });
});

describe("this phone's orders on its 我的 page", () => {
  it("say where each stands, each opened with its last four; a wrong one is left out", async () => {
    const at = await start();
    const first = (await place(at, [["五常大米", 1000]], { phone: "604-555-0101" })).data.order.code;
    const second = (await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0102" })).data.order.code;
    const third = (await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0103" })).data.order.code;
    expect(said(await move(second, { do: "picked", on: true }))).toBe("ok");
    const mine = async () => (await post<{ orders: MineCard[] }>("/orders/mine", { orders: [{ code: first, tail: "0101" }, { code: second.toLowerCase(), tail: "0102" }, { code: third, tail: "1234" }, { code: "ZZZZZZ", tail: "0000" }] })).data.orders;
    const got = await mine();
    // the newest first; the one with the wrong last four isn't there
    expect(got.map((one) => [one.code, one.picked, one.mayReview, one.stars])).toEqual([[second, true, true, null], [first, false, false, null]]);
    expect(got[1]).toEqual({ code: first, offerId: at.id, title: "本周大米团 · 周五到货", store: false, shop: { slug: at.slug, name: "大米团（测试）", color: "amber", logo: null }, status: "new", picked: false, how: "pickup", place: expect.any(String), arrived: false, due: 3800, pieces: 1, createdAt: expect.any(Number), stars: null, mayReview: false, open: true, slot: null });
    expect(said(await post(`/orders/${second}/review`, { stars: 5 }, { tail: "0102" }))).toBe("ok");
    expect((await mine())[0]).toMatchObject({ code: second, stars: 5, mayReview: false });
    expect(said(await post("/orders/mine", { orders: "everything" }))).toBe("400 bad");
    expect(said(await post("/orders/mine", { orders: Array.from({ length: 31 }, () => ({ code: first, tail: "0101" })) }))).toBe("400 bad");
  });
});

describe("what buyers say", () => {
  it("is written from an order's page once the order is in its buyer's hands, once; the shop's page adds up the stars from three; its people answer; the site's owner takes one down", async () => {
    const at = await start();
    const buy = async (name: string, phone: string) => (await place(at, [["五常大米", 1000]], { name, phone })).data.order.code;
    const [first, second, third] = [await buy("王阿姨", "604-555-0101"), await buy("李先生", "604-555-0102"), await buy("Amy Lee", "604-555-0103")];
    const review = (code: string, tail: string, sent: unknown) => post<OrderPage>(`/orders/${code}/review`, sent, { tail });
    // not yet in their hands
    expect(said(await review(first, "0101", { stars: 5 }))).toBe("409 notyet");
    expect((await get<OrderPage>(`/orders/${first}`, { tail: "0101" })).data).toMatchObject({ review: null, mayReview: false });
    for (const code of [first, second, third]) expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    expect((await get<OrderPage>(`/orders/${first}`, { tail: "0101" })).data).toMatchObject({ review: null, mayReview: true });
    expect(said(await review(first, "9999", { stars: 5 }))).toBe("404 notfound");
    expect(said(await review(first, "0101", { stars: 6 }))).toBe("400 bad");
    const written = await review(first, "0101", { stars: 5, words: "  米很香  " });
    expect(written.status).toBe(201);
    expect(written.data).toMatchObject({ review: { stars: 5, words: "米很香", reply: "" }, mayReview: false });
    expect(said(await review(first, "0101", { stars: 1 }))).toBe("409 reviewed");
    // two say too little to add up
    expect(said(await review(second, "0102", { stars: 4 }))).toBe("ok");
    const shop = async () => (await get<ShopPage>(`/shops/${at.slug}`)).data.reviews;
    expect(await shop()).toMatchObject({ stars: null, count: 2 });
    expect(said(await review(third, "0103", { stars: 3, words: "还行" }))).toBe("ok");
    const three = await shop();
    expect([three.stars, three.count]).toEqual([4, 3]);
    expect(three.latest.map((one) => one.name).sort()).toEqual(["A*e", "李*生", "王*姨"]);
    expect(three.latest.find((one) => one.name === "王*姨")).toMatchObject({ stars: 5, words: "米很香", goods: "五常大米 10kg", reply: "" });
    // nothing that finds an order or its buyer
    expect(Object.keys(three.latest[0]).sort()).toEqual(["at", "goods", "helpful", "name", "photos", "ref", "reply", "stars", "words"]);
    // (有用's name for it is its own: not its order's code)
    for (const one of three.latest) expect([first, second, third]).not.toContain(one.ref);
    expect((await get<HomePage>("/home")).data.shops.find((one) => one.slug === at.slug)).toMatchObject({ stars: 4, reviews: 3 });
    // older ones, a page at a time
    expect((await get<ReviewsPage>(`/shops/${at.slug}/reviews?before=${Date.now() + 1000}`)).data).toMatchObject({ more: false });
    expect((await get<ReviewsPage>(`/shops/${at.slug}/reviews?before=${Date.now() + 1000}`)).data.reviews).toHaveLength(3);
    // its people answer; others can't
    const mine = await get<{ reviews: MyReview[] }>(`/my/shops/${at.slug}/reviews`, { session: SESSION.leader });
    expect(mine.data.reviews.map((one) => one.code).sort()).toEqual([first, second, third].sort());
    expect(said(await get(`/my/shops/${at.slug}/reviews`, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await post(`/my/reviews/${first}`, { reply: "谢谢！" }, { session: SESSION.visitor }))).toBe("404 notfound");
    const answered = await post<MyReview>(`/my/reviews/${first}`, { reply: "  谢谢！下周还有  " }, { session: SESSION.leader });
    expect(answered.data).toMatchObject({ code: first, reply: "谢谢！下周还有", hidden: false });
    expect((await get<OrderPage>(`/orders/${first}`, { tail: "0101" })).data.review?.reply).toBe("谢谢！下周还有");
    expect((await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === at.slug)?.reviews).toEqual({ stars: 4, count: 3, waiting: 2 });
    // only the site's owner takes one down; down, it's in no one's sums but its people's list
    expect(said(await post(`/my/reviews/${third}`, { hidden: true }, { session: SESSION.leader }))).toBe("403 forbidden");
    expect((await post<MyReview>(`/my/reviews/${third}`, { hidden: true }, { session: SESSION.owner })).data.hidden).toBe(true);
    expect(await shop()).toMatchObject({ stars: null, count: 2 });
    expect((await get<{ reviews: MyReview[] }>(`/my/shops/${at.slug}/reviews`, { session: SESSION.leader })).data.reviews.find((one) => one.code === third)?.hidden).toBe(true);
  });
});

describe("T36 · agreed price and appointment", () => {
  const items = [{ name: "Maple test bag", price: 3800, unit: "bag", stock: 40000 }];
  it("accepts an old checkout with no quote and still validates its line price", async () => {
    const at = await start({ items });
    const path = `/offers/${at.id}/orders`;
    const body = order(at, [["Maple test bag", 1000]], { name: "Test Birch", phone: "6045550146" });
    const lines = [{ ...body.lines[0], price: 3800, multi: "" }];
    const old = await call<OrderPage>("POST", path, { body: { ...body, lines } });
    expect(old.status).toBe(201);
    expect(old.data.order.goods).toBe(3800);
    const edit = await call<OrderPage>("POST", `/orders/${old.data.order.code}`, { tail: "0146", body: { ...body, lines, note: "Test edit" } });
    expect(edit.data.order.note).toBe("Test edit");
    const stale = await call<ApiError>("POST", path, { body: { ...body, key: key(), lines: [{ ...lines[0], price: 100 }] } });
    expect(said(stale)).toBe("409 price");
    expect((await sheets(at)).orders).toHaveLength(1);
  });

  it("requires confirmation when the spend discount goes away and writes once", async () => {
    const at = await start({ items, deals: [{ kind: "spend", min: 3000, off: 500 }] });
    const path = `/offers/${at.id}/orders`;
    const body = order(at, [["Maple test bag", 1000]], { name: "Test Maple", phone: "6045550136" });
    const first = await call<ApiError>("POST", path, { body: { ...body, quote: null } });
    expect(first.status).toBe(409);
    const quote = first.data.newQuote!;
    expect(quote.total).toBe(3300);
    await env.DB.prepare("UPDATE offers SET deals = '[]' WHERE id = ?").bind(at.id).run();
    const moved = await call<ApiError>("POST", path, { body: { ...body, quote } });
    expect(moved.status).toBe(409);
    expect(moved.data).toMatchObject({ error: "quote", oldQuote: quote, newQuote: { deals: [], total: 3800 } });
    expect((await sheets(at)).orders).toHaveLength(0);
    const confirmed = { ...body, quote: moved.data.newQuote };
    const both = await Promise.all([1, 2].map(() => call<OrderPage>("POST", path, { body: confirmed })));
    expect(both.map(r => r.data.order.goods)).toEqual([3800, 3800]);
    expect((await sheets(at)).orders).toHaveLength(1);
  });

  it("reprices a delivery edit without changing its area or writing an unapproved fee", async () => {
    const at = await start({ items });
    const ruleId = at.rule("列治文");
    const details = { name: "Test Fir", phone: "6045550138", how: "delivery", ruleId, address: "36 Example Lane" };
    const one = await place(at, [["Maple test bag", 1000]], details);
    const path = `/orders/${one.data.order.code}`;
    const body = order(at, [["Maple test bag", 1000]], { ...details, note: "Test update" });
    const tail = "0138";
    const quote = (await call<ApiError>("POST", path, { body: { ...body, quote: {} }, tail })).data.newQuote!;
    expect(quote.fee).toBe(500);
    await env.DB.prepare("UPDATE delivery_rules SET fee = 600, label = 'Test North' WHERE id = ?").bind(ruleId).run();
    const moved = await call<ApiError>("POST", path, { body: { ...body, quote }, tail });
    expect(moved.status).toBe(409);
    expect(moved.data).toMatchObject({ oldQuote: quote, newQuote: { fee: 600, total: 4400, rule: { label: one.data.rule!.label } } });
    expect(await orderByCode(env.DB, one.data.order.code)).toMatchObject({ fee: 500, note: "", rev: 0 });
    const updated = await call<OrderPage>("POST", path, { body: { ...body, quote: moved.data.newQuote }, tail });
    expect(updated.data.order).toMatchObject({ fee: 600, note: "Test update" });
  });

  it("checks again inside both write batches when the shop changes after pricing", async () => {
    const at = await start({ items, deals: [{ kind: "spend", min: 1000, off: 50 }] });
    const body = order(at, [["Maple test bag", 1000]], { name: "Test Pine", phone: "6045550137" });
    const book = (await loadBook(env.DB, at.id))!;
    const now = Date.now();
    const limits = orderLimits(book.offer.kind, now);
    const priced = takeOrder(body, book, now);
    if (!priced.ok) throw Error(priced.error);
    const code = makeCode(rand, 6);
    const commit = () => insertOrder(env.DB, at.id, body.key, priced, code, limits, now, null, 0, null, null, null, null, book);
    await env.DB.prepare("UPDATE offers SET deals = '[]' WHERE id = ?").bind(at.id).run();
    expect((await commit()).inserted).toBe(false);
    expect((await sheets(at)).orders).toHaveLength(0);
    await env.DB.prepare("UPDATE offers SET deals = ? WHERE id = ?").bind(JSON.stringify(book.deals), at.id).run();
    expect((await commit()).inserted).toBe(true);
    const previous = (await orderByCode(env.DB, code))!;
    const next = takeOrder({ ...body, lines: [{ ...body.lines[0], qty: 2000 }] }, book, now, { orders: 0, items: new Map(), previous });
    if (!next.ok) throw Error(next.error);
    await env.DB.prepare("UPDATE items SET price = 4200 WHERE id = ?").bind(body.lines[0].itemId).run();
    expect(await replaceOrder(env.DB, previous, next, limits, now, 0, null, book)).toBe(false);
    expect(await orderByCode(env.DB, code)).toEqual(previous);
    expect((await loadBook(env.DB, at.id))!.items.find(i => i.id === body.lines[0].itemId)!.sold).toBe(1000);
  });

  it("keeps the original place, interval and reminder until a different booking", async () => {
    const plan = { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 30, cap: 1, lead: 0, ahead: 3 };
    const at = await start({ items, slots: plan });
    const slot = (await page(at)).slots!.at(-1)!.slots[2];
    const one = await place(at, [["Maple test bag", 1000]], { slot: slot.at, name: "Test Oak", phone: "6045550136" });
    const { code } = one.data.order;
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET slot_told = 123 WHERE code = ?").bind(code),
      env.DB.prepare("UPDATE offers SET slots = ? WHERE id = ?").bind(JSON.stringify({ ...plan, length: 60 }), at.id),
      env.DB.prepare("UPDATE pickup_points SET name = 'Test East' WHERE id = ?").bind(one.data.point!.id),
    ]);
    const edit = (time: number) => post<OrderPage>(`/orders/${code}`, order(at, [["Maple test bag", 1000]], { slot: time, note: "Test note", name: "Test Oak", phone: "6045550136" }), { tail: "0136" });
    const told = () => env.DB.prepare("SELECT slot_told FROM orders WHERE code = ?").bind(code).first("slot_told");
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0136" })).data.point).toEqual(one.data.point);
    const kept = await edit(slot.at);
    expect(kept.data.order.slot).toEqual(one.data.order.slot);
    expect(kept.data.order.slot?.words).toEqual({ zh: slotText(slot, "zh"), en: slotText(slot, "en") });
    expect(kept.data.point).toEqual(one.data.point);
    expect(await told()).toBe(123);
    const merchant = await sheets(at);
    expect(merchant.orders[0]).toMatchObject({ point: one.data.point, slotAt: slot.at, slotEnd: slot.end });
    expect(merchant.summary.places[0].name).toBe(one.data.point!.name);
    await env.DB.prepare("UPDATE offers SET slots = '' WHERE id = ?").bind(at.id).run();
    expect((await edit(slot.at)).data.order.slot).toEqual(one.data.order.slot);
    expect(await told()).toBe(123);
    await env.DB.prepare("UPDATE offers SET slots = ? WHERE id = ?").bind(JSON.stringify({ ...plan, length: 60 }), at.id).run();
    const next = slot.at + 3600000;
    expect((await edit(next)).data.order.slot).toMatchObject({ at: next, end: next + 3600000 });
    expect(await told()).toBeNull();
  });

  it.each([["2026-01-04T07:30Z", "Sat Jan 3"], ["2026-12-06T06:30Z", "Sat Dec 5"]])("uses Vancouver midnight for %s even on a Tokyo phone", async (iso, day) => {
    const at = Date.parse(iso);
    expect(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", weekday: "short" }).format(at)).toBe("Sun");
    const slot = { at, end: at + 1800000 };
    expect(slotText(slot, "en")).toBe(`${day}, 11:30 pm–12 am`);
    const shop = await start({ items });
    const placed = await place(shop, [["Maple test bag", 1000]], { name: "Test Cedar", phone: "6045550139" });
    const { code } = placed.data.order;
    // Exercise the actual backfill on just this legacy row, leaving other fixtures untouched.
    const backfill = statements(agreementFile).find(sql => sql.startsWith("WITH instants"))!;
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET agreement = NULL, slot_at = ?, slot_end = ? WHERE code = ?").bind(at, slot.end, code),
      env.DB.prepare(backfill + " WHERE code = ?").bind(code),
    ]);
    expect(await orderByCode(env.DB, code)).toMatchObject({
      point: placed.data.point, slotAt: at, slotEnd: slot.end,
      slotWords: { en: `${day}, 23:30–00:00`, zh: slotText(slot, "zh") },
    });
  });
});

describe("预约时间", () => {
  const PLAN = { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 24 * 60, length: 60, cap: 1, lead: 0, ahead: 2 };

  it("a group buy's plan: its page lists the times, an order books one (no more than a time takes), changes or frees it; what's mailed books none", async () => {
    const rules = [...offerDoc(Date.now() + DAY).rules, { kind: "post", label: "邮寄", fee: 1500 }];
    const at = await start({ slots: PLAN, rules });
    const times = (await page(at)).slots?.flatMap((day) => day.slots) ?? [];
    expect(times.length).toBeGreaterThan(2);
    const [first, second] = times;
    expect(first).toEqual({ at: first.at, end: first.at + 3_600_000, full: false });
    // none picked, or one the plan hasn't
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0141" }))).toBe("400 slot");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0141", slot: first.at + 60_000 }))).toBe("400 slot");
    const one = await place(at, [["五常大米", 1000]], { phone: "604-555-0141", slot: first.at });
    expect(one.status).toBe(201);
    expect(one.data.order.slot).toMatchObject({ at: first.at, end: first.end });
    // a time takes one order here: the next is turned down, and the page says it's full
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0142", slot: first.at }))).toBe("409 slotfull");
    expect((await page(at)).slots?.flatMap((day) => day.slots).find((slot) => slot.at === first.at)?.full).toBe(true);
    // changed to another time: the first frees up; kept as it is: still its own
    const code = one.data.order.code;
    const moved = await post<OrderPage>(`/orders/${code}`, order(at, [["五常大米", 1000]], { phone: "604-555-0141", slot: second.at }), { tail: "0141" });
    expect(moved.data.order.slot).toMatchObject({ at: second.at, end: second.end });
    expect((await page(at)).slots?.flatMap((day) => day.slots).find((slot) => slot.at === first.at)?.full).toBe(false);
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 2000]], { phone: "604-555-0141", slot: second.at }), { tail: "0141" }))).toBe("ok");
    // another order can't take the time it has
    expect(said(await post(`/orders/${(await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0143", slot: first.at })).data.order.code}`, order(at, [["土鸡蛋", 1000]], { phone: "604-555-0143", slot: second.at }), { tail: "0143" }))).toBe("409 slotfull");
    // cancelled: its time frees up
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0141" }))).toBe("ok");
    expect((await page(at)).slots?.flatMap((day) => day.slots).find((slot) => slot.at === second.at)?.full).toBe(false);
    // mailed: no time
    const mailed = await place(at, [["五常大米", 1000]], { phone: "604-555-0144", how: "delivery", ruleId: at.rule("邮寄"), address: "123 Main St, Victoria BC V8W 1A1" });
    expect(mailed.status).toBe(201);
    expect(mailed.data.order.slot).toBeNull();
    // the merchant's page has each order's time; the editor its plan
    expect((await sheets(at)).orders.find((one) => one.code === code)).toMatchObject({ slotAt: second.at, slotEnd: second.end });
    expect((await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data.offer.slots).toEqual(PLAN);
  });

  it("a plan that doesn't hold is turned down; one taken away leaves the orders their times", async () => {
    const at = await start({ slots: PLAN });
    const first = (await page(at)).slots?.[0].slots[0];
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0151", slot: first?.at })).data.order.code;
    const doc = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data;
    const save = (slots: unknown) => post(`/my/offers/${at.id}/doc`, { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items: doc.items.map(({ used: _u, ...item }) => item), points: doc.points.map(({ used: _u, ...point }) => point), rules: doc.rules.map(({ used: _u, ...rule }) => rule), deals: doc.deals, slots }, { session: SESSION.leader });
    expect(said(await save({ ...PLAN, length: 45 }))).toBe("400 slots");
    expect(said(await save(null))).toBe("ok");
    expect((await page(at)).slots).toBeNull();
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0151" })).data.order.slot).toMatchObject({ at: first?.at, end: first?.end });
    // no plan: an order books no time, whatever it sends
    expect((await place(at, [["五常大米", 1000]], { phone: "604-555-0152", slot: first?.at })).data.order.slot).toBeNull();
  });
});

describe("已售 and 回头客", () => {
  it("counts the orders at a shop that had a good (its options too, from any group buy, none cancelled) on its rows; and the share of its buyers that came back", async () => {
    const at = await start();
    // twelve buyers; three of them order again, with eggs; one order cancelled
    for (let n = 0; n < 12; n++) expect((await place(at, [["五常大米", 1000]], { phone: `604-555-02${String(n).padStart(2, "0")}` })).status).toBe(201);
    for (let n = 0; n < 3; n++) expect((await place(at, [["五常大米", 1000], ["土鸡蛋", 1000]], { phone: `604-555-02${String(n).padStart(2, "0")}` })).status).toBe(201);
    const gone = (await place(at, [["五常大米", 1000]], { phone: "604-555-0299" })).data.order.code;
    expect(said(await post(`/orders/${gone}/cancel`, {}, { tail: "0299" }))).toBe("ok");
    const sold = (items: OfferPage["items"]) => Object.fromEntries(items.map((item) => [`${item.name}${item.variant ? ` · ${item.variant}` : ""}`, item.ordered]));
    expect(sold((await page(at)).items)).toMatchObject({ "五常大米 10kg": 15, "土鸡蛋 30 枚": 3, "黄小米 2lb": 0 });
    // the shop's next group buy: a good of the same name counts what came before; a good's options count together
    const next = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), items: [{ section: "", name: "五常大米 10kg", price: 3800, unit: "bag" }, { section: "", name: "手工唇膏", variant: "玫瑰", price: 800, unit: "each" }, { section: "", name: "手工唇膏", variant: "薄荷", price: 800, unit: "each" }] }, { session: SESSION.leader });
    expect(next.status).toBe(201);
    const later = (await get<OfferPage>(`/offers/${next.data.id}`)).data;
    const balm = (variant: string) => later.items.find((item) => item.variant === variant)!.id;
    for (const variant of ["玫瑰", "薄荷"]) expect((await post<OrderPage>(`/offers/${next.data.id}/orders`, { key: key(), name: "Leo", phone: "778-555-0199", how: "pickup", pickupId: later.points[0].id, lines: [{ itemId: balm(variant), qty: 1000 }] })).status).toBe(201);
    expect(sold((await get<OfferPage>(`/offers/${next.data.id}`)).data.items)).toEqual({ "五常大米 10kg": 15, "手工唇膏 · 玫瑰": 2, "手工唇膏 · 薄荷": 2 });
    // 回头客: 13 buyers with an order standing (the one whose only order was cancelled isn't one); 4 came back (Leo's two count)
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.again).toBe(31);
    // a shop with too few buyers yet doesn't say
    expect((await get<ShopPage>(`/shops/${(await start()).slug}`)).data.again).toBeNull();
  }, 20_000);
});

describe("有用", () => {
  it("a phone says a review helped it, once (and takes it back); the reviews sort by the most helpful; a review taken down takes no word", async () => {
    const at = await start();
    const written: string[] = [];
    for (const [n, stars] of [[1, 5], [2, 4], [3, 3]] as const) {
      const code = (await place(at, [["五常大米", 1000]], { phone: `604-555-019${n}` })).data.order.code;
      expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
      expect(said(await post(`/orders/${code}/review`, { stars, words: `第 ${n} 条` }, { tail: `019${n}` }))).toBe("ok");
      written.push(code);
    }
    const reviews = (await get<ShopPage>(`/shops/${at.slug}`)).data.reviews.latest;
    const ref = (words: string) => reviews.find((one) => one.words === words)!.ref;
    expect(reviews.map((one) => one.helpful)).toEqual([0, 0, 0]);
    const vote = (which: string, voter: string, on = true) => post<HelpfulState>(`/reviews/${ref(which)}/helpful`, { voter, on });
    // two phones say the oldest helped them; one phone the second; the same phone twice is once
    expect((await vote("第 1 条", "phoneaaaaaaaaaaaaa")).data).toEqual({ on: true, helpful: 1 });
    expect((await vote("第 1 条", "phonebbbbbbbbbbbbb")).data).toEqual({ on: true, helpful: 2 });
    expect((await vote("第 1 条", "phonebbbbbbbbbbbbb")).data).toEqual({ on: true, helpful: 2 });
    expect((await vote("第 2 条", "phoneaaaaaaaaaaaaa")).data).toEqual({ on: true, helpful: 1 });
    // taken back
    expect((await vote("第 2 条", "phoneaaaaaaaaaaaaa", false)).data).toEqual({ on: false, helpful: 0 });
    expect((await vote("第 2 条", "phonecccccccccccccc")).data).toEqual({ on: true, helpful: 1 });
    // the newest first, or the most helpful (a page after `skip` of them)
    const page = async (query: string) => (await get<ReviewsPage>(`/shops/${at.slug}/reviews?${query}`)).data.reviews.map((one) => `${one.words}:${one.helpful}`);
    expect(await page(`before=${Date.now() + 1000}`)).toEqual(["第 3 条:0", "第 2 条:1", "第 1 条:2"]);
    expect(await page("sort=helpful")).toEqual(["第 1 条:2", "第 2 条:1", "第 3 条:0"]);
    expect(await page("sort=helpful&skip=2")).toEqual(["第 3 条:0"]);
    // a word that isn't one, a review there isn't, one taken down
    expect(said(await post(`/reviews/${ref("第 3 条")}/helpful`, { voter: "short", on: true }))).toBe("400 bad");
    expect(said(await post(`/reviews/${ref("第 3 条")}/helpful`, { voter: "phoneaaaaaaaaaaaaa", on: "yes" }))).toBe("400 bad");
    expect(said(await post("/reviews/000000000000/helpful", { voter: "phoneaaaaaaaaaaaaa", on: true }))).toBe("404 notfound");
    expect(said(await post(`/my/reviews/${written[2]}`, { hidden: true }, { session: SESSION.owner }))).toBe("ok");
    expect(said(await vote("第 3 条", "phoneaaaaaaaaaaaaa"))).toBe("404 notfound");
    // its buyer's own page says how many found it helpful
    expect((await get<OrderPage>(`/orders/${written[0]}`, { tail: "0191" })).data.review).toMatchObject({ ref: ref("第 1 条"), helpful: 2 });
  });
});

describe("拼单", () => {
  it("an order's link brings friends: whose it is, kept short; their orders say so, and its page counts them; its own number, a cancelled order or another group buy's link doesn't", async () => {
    const at = await start();
    const mine = (await place(at, [["五常大米", 1000]], { name: "王小美", phone: "604-555-0171" })).data;
    const ref = mine.order.ref!;
    expect(ref).toMatch(/^[0-9a-f]{12}$/);
    expect(ref).not.toBe(mine.order.code.toLowerCase());
    expect(mine.invited).toEqual({ count: 0, names: [], rewarded: 0 });
    expect(mine.joined).toBeNull();
    // the link's card: whose (kept short), how many came
    expect((await get<InviteCard>(`/offers/${at.id}/invites/${ref}`)).data).toEqual({ name: "王*美", friends: 0 });
    // a friend orders from it: their page says whose; the card and the order's own page count them
    const friend = (await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0172", from: ref })).data;
    expect(friend.joined).toBe("王*美");
    expect((await get<InviteCard>(`/offers/${at.id}/invites/${ref}`)).data).toEqual({ name: "王*美", friends: 1 });
    const own = async () => (await get<OrderPage>(`/orders/${mine.order.code}`, { tail: "0171" })).data;
    expect((await own()).invited).toEqual({ count: 1, names: ["李*"], rewarded: 0 });
    // the same number from its own link (another phone of theirs) isn't a friend; a link that isn't there, a wrong one, nobody's
    expect((await place(at, [["五常大米", 1000]], { name: "王小美", phone: "(604) 555-0171", from: ref })).data.joined).toBeNull();
    expect((await place(at, [["五常大米", 1000]], { name: "韩梅梅", phone: "604-555-0173", from: "0123456789ab" })).data.joined).toBeNull();
    expect(said(await place(at, [["五常大米", 1000]], { name: "韩梅梅", phone: "604-555-0174", from: "<not a ref>" }))).toBe("ok");
    expect((await own()).invited).toEqual({ count: 1, names: ["李*"], rewarded: 0 });
    // another group buy's order: its link doesn't bring friends here
    const other = await start();
    const there = (await place(other, [["五常大米", 1000]], { name: "张三丰", phone: "604-555-0175" })).data.order.ref!;
    expect(said(await get(`/offers/${at.id}/invites/${there}`))).toBe("404 notfound");
    expect((await place(at, [["五常大米", 1000]], { name: "赵六", phone: "604-555-0176", from: there })).data.joined).toBeNull();
    // the merchant sees whose link each came from
    const listed = (await sheets(at)).orders;
    expect(listed.find((one) => one.code === friend.order.code)?.invitedBy).toBe(mine.order.code);
    expect(listed.filter((one) => one.invitedBy).length).toBe(1);
    // the public page carries no order's link
    expect(JSON.stringify((await page(at))).includes(ref)).toBe(false);
    // a friend's order cancelled isn't counted; the order cancelled, its link brings no one
    expect(said(await post(`/orders/${friend.order.code}/cancel`, {}, { tail: "0172" }))).toBe("ok");
    expect((await own()).invited).toEqual({ count: 0, names: [], rewarded: 0 });
    expect(said(await post(`/orders/${mine.order.code}/cancel`, {}, { tail: "0171" }))).toBe("ok");
    expect(said(await get(`/offers/${at.id}/invites/${ref}`))).toBe("404 notfound");
    expect((await place(at, [["五常大米", 1000]], { name: "孙七", phone: "604-555-0177", from: ref })).data.joined).toBeNull();
    // (a link that isn't a link's shape isn't looked for)
    expect(said(await get(`/offers/${at.id}/invites/NOT-A-REF`))).toBe("404 notfound");
  });
});

describe("邀请有礼", () => {
  const TERMS = { off: 500, min: 3000, days: 14 };
  const reward = async (at: Started, invite: unknown) => {
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    const { slug: _slug, look, stamps: _stamps, invite: _was, ...words } = mine.shop;
    return post<MyShopPage>(`/my/shops/${at.slug}`, { ...words, look, listed: mine.listed, summary: mine.summary, invite }, { session: SESSION.leader });
  };
  const gifts = async (held: { code: string; tail: string }[]) => (await post<MinePage>("/orders/mine", { orders: held })).data.gifts;
  const handOver = async (code: string, on = true) => expect(said(await move(code, { do: "picked", on }))).toBe("ok");
  const sheet = async (at: Started) => (await get<GiftsPage>(`/my/shops/${at.slug}/gifts`, { session: SESSION.leader })).data;

  it("a shop thanks the number whose link brought a new customer once that friend's first order is in their hands: a coupon on its 我的券, once; not for a friend who'd ordered there, its own number, or while the shop has none", async () => {
    const at = await start();
    const mine = (await place(at, [["五常大米", 1000]], { name: "王小美", phone: "604-555-0181" })).data.order;
    const held = [{ code: mine.code, tail: "0181" }];
    // none set: a friend handed over brings nothing
    await handOver((await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0182", from: mine.ref })).data.order.code);
    expect(await gifts(held)).toEqual([]);
    // terms that don't hold change nothing; then it's set, on its pages and its orders'
    expect(said(await reward(at, { off: 500, min: 400, days: 14 }))).toBe("400 invite");
    expect(said(await reward(at, { off: 500, min: 0, days: 10 }))).toBe("400 invite");
    expect((await reward(at, TERMS)).data.invite).toEqual(TERMS);
    expect((await page(at)).shop.invite).toEqual(TERMS);
    const own = async () => (await get<OrderPage>(`/orders/${mine.code}`, { tail: "0181" })).data;
    expect((await own()).shop.invite).toEqual(TERMS);
    // a new friend: nothing until their order is in their hands, then a coupon, once
    const friend = (await place(at, [["五常大米", 1000]], { name: "韩梅梅", phone: "604-555-0183", from: mine.ref })).data.order.code;
    expect(await gifts(held)).toEqual([]);
    await handOver(friend);
    const [given] = await gifts(held);
    expect(given).toMatchObject({ off: 500, min: 3000, note: "", invite: true, shop: { slug: at.slug } });
    expect(given.until - Date.now()).toBeGreaterThan(13 * DAY);
    expect((await own()).invited).toEqual({ count: 2, names: ["韩*梅", "李*"], rewarded: 1 });
    await handOver(friend, false);
    await handOver(friend);
    expect(await gifts(held)).toHaveLength(1);
    // a friend who'd ordered here before isn't new; the same number's own link (another phone) isn't a friend
    await place(at, [["五常大米", 1000]], { name: "老张", phone: "604-555-0184" });
    await handOver((await place(at, [["五常大米", 1000]], { name: "老张", phone: "604-555-0184", from: mine.ref })).data.order.code);
    await handOver((await place(at, [["五常大米", 1000]], { name: "王小美", phone: "(604) 555-0181", from: mine.ref })).data.order.code);
    expect(await gifts(held)).toHaveLength(1);
    // the shop's coupon sheet counts them apart from its own sendings
    expect((await sheet(at)).invites).toEqual({ sent: 1, used: 0 });
    expect((await sheet(at)).batches).toEqual([]);
    expect((await sheet(at)).left).toBe(3);
    // used like any 店铺券, by a phone holding an order of its number
    const used = await place(at, [["五常大米", 1000]], { phone: "604-555-0181", code: GIFT_CODE, gift: given.id, proof: mine.code });
    expect(said(used)).toBe("ok");
    expect(used.data.order.off).toBe(500);
    expect((await sheet(at)).invites).toEqual({ sent: 1, used: 1 });
    // taken away: a new friend handed over brings nothing more
    expect((await reward(at, null)).data.invite).toBeNull();
    await handOver((await place(at, [["五常大米", 1000]], { name: "小赵", phone: "604-555-0185", from: mine.ref })).data.order.code);
    expect((await own()).invited?.rewarded).toBe(1);
  });

  it(`no more than ${INVITE_GIFTS_MAX} for one number at one shop in 30 days`, async () => {
    const at = await start();
    await reward(at, TERMS);
    const mine = (await place(at, [["五常大米", 1000]], { name: "王小美", phone: "604-555-0191" })).data.order;
    const given = () => env.DB.prepare("SELECT COUNT(*) AS n FROM gifts WHERE phone_key = '6045550191' AND substr(batch, 1, 7) = 'invite:' AND shop_id = (SELECT shop_id FROM offers WHERE id = ?)").bind(at.id).first<{ n: number }>();
    for (let n = 0; n < INVITE_GIFTS_MAX; n++)
      await env.DB.prepare("INSERT INTO gifts (id, batch, shop_id, phone_key, off, min, until, note, created_at) SELECT ?1, ?2, shop_id, '6045550191', 500, 0, ?3, '', ?4 FROM offers WHERE id = ?5").bind(`${n}`.padStart(16, "f"), `invite:EARLIER${n}`, Date.now() + DAY, Date.now() - DAY, at.id).run();
    await handOver((await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0192", from: mine.ref })).data.order.code);
    expect((await given())?.n).toBe(INVITE_GIFTS_MAX);
    // those of more than 30 days ago don't count
    await env.DB.prepare("UPDATE gifts SET created_at = ? WHERE batch LIKE 'invite:EARLIER%'").bind(Date.now() - 31 * DAY).run();
    await handOver((await place(at, [["五常大米", 1000]], { name: "韩梅梅", phone: "604-555-0193", from: mine.ref })).data.order.code);
    expect((await given())?.n).toBe(INVITE_GIFTS_MAX + 1);
  });

  it("a friend's order handed over in a batch (订单批量操作) thanks the number as from its card", async () => {
    const at = await start();
    await reward(at, TERMS);
    const mine = (await place(at, [["五常大米", 1000]], { name: "王小美", phone: "604-555-0196" })).data.order;
    const friend = (await place(at, [["五常大米", 1000]], { name: "韩梅梅", phone: "604-555-0197", from: mine.ref })).data.order.code;
    const batch = await post<BulkMoved>(`/my/offers/${at.id}/orders`, { do: "picked", codes: [mine.code, friend] }, { session: SESSION.leader });
    expect(batch.data).toEqual({ done: 2, passed: 0 });
    expect(await gifts([{ code: mine.code, tail: "0196" }])).toMatchObject([{ off: 500, invite: true }]);
  });
});

describe("收款对账 (the bank's notices matched to orders on the phone)", () => {
  it("gives a shop's people, helpers too, its recent orders with what each comes to and where it stands; nobody else", async () => {
    const at = await start();
    const paid = (await place(at, [["五常大米", 1000]])).data.order;
    const open = (await place(at, [["五常大米", 2000]], { name: "Leo", phone: "778 555 0199" })).data.order;
    const gone = (await place(at, [["五常大米", 1000]])).data.order;
    expect((await move(paid.code, { do: "paid", on: true })).status).toBe(200);
    expect((await move(gone.code, { do: "cancel" })).status).toBe(200);
    expect(said(await get(`/my/shops/${at.slug}/payments`))).toBe("401 signin");
    expect(said(await get(`/my/shops/${at.slug}/payments`, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/nobody-here/payments`, { session: SESSION.leader }))).toBe("404 notfound");
    const got = await get<PaymentsPage>(`/my/shops/${at.slug}/payments`, { session: SESSION.leader });
    expect(got.status).toBe(200);
    expect(got.data.name).toBe("大米团（测试）");
    const byCode = new Map(got.data.orders.map((one) => [one.code, one]));
    expect(byCode.get(paid.code)).toMatchObject({ offerId: at.id, title: "本周大米团 · 周五到货", seq: paid.seq, name: paid.name, due: 3800, state: "paid" });
    expect(byCode.get(open.code)).toMatchObject({ name: "Leo", due: 7600, state: "unpaid" });
    expect(byCode.get(gone.code)).toMatchObject({ state: "cancelled" });
    // (the newest first)
    expect(got.data.orders.map((one) => one.code).slice(0, 3)).toEqual([gone.code, open.code, paid.code]);
    // a helper marks orders paid too: they may read it
    expect((await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: "helper@example.com" }, { session: SESSION.leader })).status).toBe(200);
    expect((await get<PaymentsPage>(`/my/shops/${at.slug}/payments`, { session: SESSION.helper })).status).toBe(200);
  });
});

describe("销售报表 (a shop's sales a day, week or month at a time)", () => {
  it("adds up a shop's orders by Vancouver day in the database: the stretches, the one before, pickup against delivery, the goods; for those who run it", async () => {
    const at = await start();
    const DAY_MS = 86_400_000;
    const a = (await place(at, [["五常大米", 1000]])).data.order;
    const b = (await place(at, [["五常大米", 2000]], { name: "Leo", phone: "778 555 0199", how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd, Richmond" })).data.order;
    const gone = (await place(at, [["五常大米", 1000]])).data.order;
    const lastWeek = (await place(at, [["五常大米", 1000]])).data.order;
    const longAgo = (await place(at, [["五常大米", 3000]])).data.order;
    expect((await move(gone.code, { do: "cancel" })).status).toBe(200);
    expect((await move(a.code, { do: "paid", on: true })).status).toBe(200);
    const now = Date.now();
    await env.DB.prepare("UPDATE orders SET created_at = ? WHERE code = ?").bind(now - 7 * DAY_MS, lastWeek.code).run();
    await env.DB.prepare("UPDATE orders SET created_at = ? WHERE code = ?").bind(now - 100 * DAY_MS, longAgo.code).run();

    expect(said(await get(`/my/shops/${at.slug}/report`))).toBe("401 signin");
    expect(said(await get(`/my/shops/${at.slug}/report`, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/${at.slug}/report?by=year`, { session: SESSION.leader }))).toBe("400 bad");
    const got = await get<ReportPage>(`/my/shops/${at.slug}/report?by=week`, { session: SESSION.leader });
    expect(got.status).toBe(200);
    const { report, goods } = got.data;
    expect(report.by).toBe("week");
    expect(report.periods).toHaveLength(12);
    const due = (code: string) => (code === b.code ? b : code === a.code ? a : lastWeek).goods + (code === b.code ? b.fee : 0);
    expect(report.periods[11]).toMatchObject({ orders: 2, sales: due(a.code) + due(b.code) });
    expect(report.periods[10]).toMatchObject({ orders: 1, sales: lastWeek.goods });
    expect(report.total).toMatchObject({ orders: 3, sales: due(a.code) + due(b.code) + lastWeek.goods, paid: a.goods, cancelled: 1, fee: b.fee });
    expect(report.before).toEqual({ orders: 1, sales: longAgo.goods });
    expect(report.how.delivery).toEqual({ orders: 1, sales: due(b.code) });
    expect(report.how.pickup).toEqual({ orders: 2, sales: a.goods + lastWeek.goods });
    // the goods of the report's twelve weeks: the one from 100 days ago and the cancelled one aren't in it
    expect(goods).toEqual([{ name: b.lines[0].name, unit: b.lines[0].unit, qty: 4000, orders: 3, amount: a.goods + b.goods + lastWeek.goods }]);
    // by day: today's two, the stretch before (30 to 60 days back) empty
    const days = (await get<ReportPage>(`/my/shops/${at.slug}/report?by=day`, { session: SESSION.leader })).data.report;
    expect(days.periods).toHaveLength(30);
    expect(days.periods[29].orders).toBe(2);
    expect(days.before).toEqual({ orders: 0, sales: 0 });
    // its numbers aren't a helper's
    expect((await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: "helper@example.com" }, { session: SESSION.leader })).status).toBe(200);
    expect(said(await get(`/my/shops/${at.slug}/report`, { session: SESSION.helper }))).toBe("403 forbidden");
  });

  it("订单从哪来: a new order keeps the way its buyer came in (one of the ways there are, or none), and the report adds the stretch's orders that stand up by it, the most first", async () => {
    const at = await start();
    const poster = (await place(at, [["五常大米", 1000]], { source: "poster" })).data.order;
    const poster2 = (await place(at, [["五常大米", 2000]], { name: "Leo", phone: "778 555 0199", source: "poster" })).data.order;
    const wechat = (await place(at, [["五常大米", 1000]], { name: "王阿姨", phone: "604-555-0151", source: "wechat" })).data.order;
    // none, and a way there isn't: kept as none
    const none = (await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0152" })).data.order;
    const odd = (await place(at, [["五常大米", 1000]], { name: "赵六", phone: "604-555-0153", source: "billboard" })).data.order;
    // a cancelled one isn't counted
    const gone = (await place(at, [["五常大米", 1000]], { name: "钱七", phone: "604-555-0154", source: "home" })).data.order;
    expect((await move(gone.code, { do: "cancel" })).status).toBe(200);
    const kept = async (code: string) => (await env.DB.prepare("SELECT source FROM orders WHERE code = ?").bind(code).first<{ source: string | null }>())?.source;
    expect(await kept(poster.code)).toBe("poster");
    expect(await kept(none.code)).toBeNull();
    expect(await kept(odd.code)).toBeNull();
    // changing an order leaves its way in as it was
    expect(said(await post(`/orders/${wechat.code}`, order(at, [["五常大米", 2000]], { name: "王阿姨", phone: "604-555-0151", source: "home" }), { tail: "0151" }))).toBe("ok");
    expect(await kept(wechat.code)).toBe("wechat");

    const { sources } = (await get<ReportPage>(`/my/shops/${at.slug}/report?by=week`, { session: SESSION.leader })).data;
    const changed = (await get<OrderPage>(`/orders/${wechat.code}`, { tail: "0151" })).data.order;
    expect(sources).toEqual([
      { source: "poster", orders: 2, sales: poster.goods + poster2.goods, handed: 0 },
      { source: null, orders: 2, sales: none.goods + odd.goods, handed: 0 },
      { source: "wechat", orders: 1, sales: changed.goods, handed: 0 },
    ]);
  });
});

describe("T47 · owner growth privacy", () => {
  it("returns only aggregate counts for mature buyers", async () => {
    const at = await start();
    const { order } = (await place(at, [["五常大米", 1000]], { name: "例子", phone: "604-555-0197" })).data;
    await env.DB.prepare("UPDATE orders SET created_at=?1, picked_at=?1 WHERE code=?2").bind(Date.now() - 32 * DAY, order.code).run();
    const { data } = await get<import("../src/api").GrowthPage>("/owner/growth", { session: SESSION.owner });
    expect(JSON.stringify(data)).not.toMatch(/phone|604555|"(key|device|session)":/i);
    expect(data.growth.follow.repeat.eligible).toBeGreaterThan(0);
    // (the tests share one database: its 五常大米 with a sale would push the 限时特价 test's own out of the search's first page)
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE id = (SELECT shop_id FROM offers WHERE id = ?)").bind(at.id).run();
  });
});

describe("顾客名单", () => {
  it("a shop's customers, each number once: the latest name, how many orders that stand and what they came to, the first and the latest, friends brought, coupons held; the latest first; for its people only; and a coupon to the ones picked", async () => {
    const at = await start();
    const a1 = (await place(at, [["五常大米", 1000]], { name: "王阿姨", phone: "604-555-0151", wechat: "wang-ayi" })).data.order;
    const b1 = (await place(at, [["土鸡蛋", 1000]], { name: "李雷", phone: "604-555-0152", from: a1.ref })).data.order;
    const a2 = (await place(at, [["五常大米", 2000]], { name: "王小美", phone: "(604) 555-0151" })).data.order;
    // a number whose only order was cancelled isn't a customer
    const c1 = (await place(at, [["五常大米", 1000]], { name: "赵六", phone: "604-555-0153" })).data.order;
    expect(said(await post(`/orders/${c1.code}/cancel`, {}, { tail: "0153" }))).toBe("ok");
    const list = (session: string = SESSION.leader) => get<CustomersPage>(`/my/shops/${at.slug}/customers`, { session });
    expect(said(await list(SESSION.visitor))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/${at.slug}/customers`))).toBe("401 signin");
    const came = (order: { goods: number; fee: number; final: number | null; off: number }) => (order.final ?? order.goods + order.fee) - order.off;
    const first = (await list()).data;
    expect({ total: first.total, again: first.again }).toEqual({ total: 2, again: 1 });
    expect(first.customers).toEqual([
      { key: "6045550151", name: "王小美", phone: "6045550151", wechat: "wang-ayi", orders: 2, visits: 0, made: 0, coming: false, spent: came(a1) + came(a2), first: a1.createdAt, last: a2.createdAt, brought: 1, coupons: 0, note: "", tags: [] },
      { key: "6045550152", name: "李雷", phone: "6045550152", wechat: "", orders: 1, visits: 0, made: 0, coming: false, spent: came(b1), first: b1.createdAt, last: b1.createdAt, brought: 0, coupons: 0, note: "", tags: [] },
    ]);
    // a coupon to the ones picked: only the shop's own customers get one
    const send = (phones: unknown) => post<GiftsPage>(`/my/shops/${at.slug}/gifts`, { who: "picked", phones, off: 500, min: 0, days: 7, note: "" }, { session: SESSION.leader });
    expect(said(await send([]))).toBe("400 gift");
    expect(said(await send(["604555015"]))).toBe("400 gift");
    expect(said(await send(["6045550199"]))).toBe("400 giftnone");
    const sent = await send(["6045550152", "6045550199"]);
    expect(said(sent)).toBe("ok");
    expect(sent.data.batches[0]).toMatchObject({ sent: 1, used: 0 });
    expect((await list()).data.customers.map((one) => one.coupons)).toEqual([0, 1]);
    // (and it's on that number's 我的券)
    expect((await post<MinePage>("/orders/mine", { orders: [{ code: b1.code, tail: "0152" }] })).data.gifts).toHaveLength(1);
  });
});

describe("顾客备注和标签", () => {
  it("a shop's people keep a note and tags for a customer: on its customer list (its tags counted) and on that number's order cards; a number with no order there, or another shop's people, may not", async () => {
    const at = await start();
    const mine = (await place(at, [["五常大米", 1000]], { name: "王阿姨", phone: "604-555-0161" })).data.order;
    await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0162" });
    const note = (key: string, body: unknown, session: string = SESSION.leader) => post<CustomerNote>(`/my/shops/${at.slug}/customers/${key}`, body, { session });
    expect(said(await note("6045550161", { note: "不要香菜", tags: ["VIP"] }, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await note("6045550199", { note: "", tags: ["VIP"] }))).toBe("404 notfound");
    expect(said(await note("6045550161", { tags: ["好".repeat(13)] }))).toBe("400 bad");
    expect(said(await post(`/my/shops/${at.slug}/customers/604555016`, { tags: [] }, { session: SESSION.leader }))).toBe("404 notfound");
    expect((await note("6045550161", { note: " 不要香菜，送到楼下 ", tags: ["VIP", "熟客", "vip"] })).data).toEqual({ note: "不要香菜，送到楼下", tags: ["VIP", "熟客"] });
    expect((await note("6045550162", { tags: ["熟客"] })).data).toEqual({ note: "", tags: ["熟客"] });
    // on the customer list: each one's own, and the shop's tags, the most used first
    const list = (await get<CustomersPage>(`/my/shops/${at.slug}/customers`, { session: SESSION.leader })).data;
    expect(list.customers.map((one) => [one.name, one.note, one.tags])).toEqual([
      ["李雷", "", ["熟客"]],
      ["王阿姨", "不要香菜，送到楼下", ["VIP", "熟客"]],
    ]);
    expect(list.tags).toEqual([
      { tag: "熟客", n: 2 },
      { tag: "VIP", n: 1 },
    ]);
    // on the group buy's orders, by number (another order of that number has it too)
    const again = (await place(at, [["土鸡蛋", 1000]], { name: "王阿姨", phone: "(604) 555-0161" })).data.order;
    expect(again.code).not.toBe(mine.code);
    expect((await sheets(at)).notes).toEqual({ "6045550161": { note: "不要香菜，送到楼下", tags: ["VIP", "熟客"] }, "6045550162": { note: "", tags: ["熟客"] } });
    // taken away: nothing kept
    expect((await note("6045550162", { note: "", tags: [] })).data).toEqual({ note: "", tags: [] });
    expect(Object.keys((await sheets(at)).notes)).toEqual(["6045550161"]);
    // (the buyer sees none of it)
    expect(JSON.stringify((await get<OrderPage>(`/orders/${mine.code}`, { tail: "0161" })).data)).not.toContain("香菜");
  });
});

describe("商品问答", () => {
  const ASKER = "askeraaaaaaaaaaaaa";
  it("anyone asks about a good; it shows once answered (its asker sees it before); the shop answers from its desk, and a buyer who got the good from their order's page, once; the shop hides a question or an answer", async () => {
    const at = await start();
    const shown = await page(at);
    const rice = shown.items.find((item) => item.name.startsWith("五常大米"))!;
    const eggs = shown.items.find((item) => item.name.startsWith("土鸡蛋"))!;
    const ask = (item: string, words: unknown, asker: unknown = ASKER) => post<PublicQuestion>(`/offers/${at.id}/goods/${item}/questions`, { words, asker });
    expect(said(await ask(rice.id, "   "))).toBe("400 bad");
    expect(said(await ask(rice.id, "有点硬吗", "short"))).toBe("400 bad");
    expect(said(await ask("zzzzzzzzzz", "有点硬吗"))).toBe("404 notfound");
    const q1 = await ask(rice.id, "  这个米煮粥好吃吗？  ");
    expect(q1.status).toBe(201);
    expect(q1.data).toMatchObject({ words: "这个米煮粥好吃吗？", answers: [], count: 0, mine: true });
    const talk = async (item: string, asker = "") => (await get<GoodTalk>(`/offers/${at.id}/goods/${item}${asker ? `?asker=${asker}` : ""}`)).data;
    // not answered yet: only the phone that asked sees it, waiting
    expect(await talk(rice.id)).toMatchObject({ questions: [], questionCount: 0 });
    expect((await talk(rice.id, ASKER)).questions).toEqual([{ id: q1.data.id, words: "这个米煮粥好吃吗？", at: q1.data.at, answers: [], count: 0, mine: true }]);
    // the shop's desk: every question; it answers
    const desk = async () => (await get<QuestionsPage>(`/my/shops/${at.slug}/questions`, { session: SESSION.leader })).data.questions;
    expect(said(await get(`/my/shops/${at.slug}/questions`, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(await desk()).toEqual([{ id: q1.data.id, good: rice.name, words: "这个米煮粥好吃吗？", at: q1.data.at, hidden: false, answers: [] }]);
    const deskMove = (kind: "questions" | "answers", id: string, body: unknown, session: string = SESSION.leader) => post<QuestionsPage>(`/my/${kind}/${id}`, body, { session });
    expect(said(await deskMove("questions", q1.data.id, { answer: "好吃" }, SESSION.visitor))).toBe("404 notfound");
    expect(said(await deskMove("questions", q1.data.id, { answer: 5 }))).toBe("400 bad");
    expect((await deskMove("questions", q1.data.id, { answer: " 煮粥很香，米油多 " })).data.questions[0].answers).toMatchObject([{ shop: true, words: "煮粥很香，米油多", hidden: false }]);
    // answered: everyone sees it; the merchant's home counts it, answered
    expect(await talk(rice.id)).toMatchObject({ questionCount: 1, questions: [{ words: "这个米煮粥好吃吗？", count: 1, answers: [{ shop: true, name: "", words: "煮粥很香，米油多" }] }] });
    const home = async () => (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === at.slug)!.questions;
    expect(await home()).toEqual({ count: 1, waiting: 0 });
    // a buyer who got it answers from their order's page once it's in their hands; once; not a question about another good
    const order = (await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0171" })).data.order;
    const own = async () => (await get<OrderPage>(`/orders/${order.code}`, { tail: "0171" })).data;
    const answer = (question: string, words: string) => post<OrderPage>(`/orders/${order.code}/answers`, { question, words }, { tail: "0171" });
    expect((await own()).asked).toEqual([]);
    expect(said(await answer(q1.data.id, "好吃"))).toBe("409 notyet");
    expect(said(await move(order.code, { do: "picked", on: true }))).toBe("ok");
    const q2 = (await ask(eggs.id, "鸡蛋新鲜吗")).data;
    expect(await home()).toEqual({ count: 2, waiting: 1 });
    expect((await own()).asked).toEqual([{ id: q1.data.id, good: rice.name, words: "这个米煮粥好吃吗？", at: q1.data.at, count: 1 }]);
    expect(said(await answer(q2.id, "很新鲜"))).toBe("404 notfound");
    expect(said(await answer(q1.data.id, "  "))).toBe("400 bad");
    expect(said(await post(`/orders/${order.code}/answers`, { question: q1.data.id, words: "好吃" }, { tail: "0000" }))).toBe("404 notfound");
    const answered = await answer(q1.data.id, "  我煮过，很香  ");
    expect(said(answered)).toBe("ok");
    expect(answered.data.asked).toEqual([]);
    expect(said(await answer(q1.data.id, "再说一次"))).toBe("404 notfound");
    expect((await talk(rice.id)).questions[0]).toMatchObject({ count: 2, answers: [{ shop: true }, { shop: false, name: "李*", words: "我煮过，很香" }] });
    // the shop hides the buyer's answer; then the question
    const theirs = (await desk()).find((one) => one.id === q1.data.id)!.answers.find((one) => !one.shop)!;
    expect(said(await deskMove("answers", theirs.id, { hidden: true }))).toBe("ok");
    expect((await talk(rice.id)).questions[0]).toMatchObject({ count: 1 });
    expect(said(await deskMove("questions", q1.data.id, { hidden: true }))).toBe("ok");
    expect(await talk(rice.id)).toMatchObject({ questions: [], questionCount: 0 });
    expect((await desk()).find((one) => one.id === q1.data.id)).toMatchObject({ hidden: true });
    // its answer taken away, the question shown again waits for one
    expect(said(await deskMove("questions", q1.data.id, { hidden: false, answer: "" }))).toBe("ok");
    expect(await home()).toEqual({ count: 2, waiting: 2 });
  });

  it("a few questions a day from one network", async () => {
    const at = await start();
    const rice = (await page(at)).items.find((item) => item.name.startsWith("五常大米"))!;
    for (let n = 0; n < 10; n++) expect((await post(`/offers/${at.id}/goods/${rice.id}/questions`, { words: `问题 ${n}`, asker: ASKER })).status).toBe(201);
    expect(said(await post(`/offers/${at.id}/goods/${rice.id}/questions`, { words: "再问一个", asker: ASKER }))).toBe("429 limit");
  });
});

describe("订单有问题", () => {
  it("a buyer says what went wrong once the order is in their hands, once; its shop sees it, answers, writes down what it gave back, and settles it", async () => {
    const at = await start();
    const placed = (await place(at, [["五常大米", 2000], ["土鸡蛋", 1000]], { phone: "604-555-0141" })).data.order;
    const code = placed.code;
    const rice = at.item("五常大米");
    const raise = (body: unknown, tail = "0141") => post<OrderPage>(`/orders/${code}/issue`, body, { tail });
    // not in its buyer's hands yet: nothing to raise, and its page doesn't offer it
    expect(said(await raise({ kind: "missing" }))).toBe("409 notyet");
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0141" })).data).toMatchObject({ issue: null, mayIssue: false });
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0141" })).data).toMatchObject({ issue: null, mayIssue: true });
    // the wrong four digits; not a problem this takes; goods that aren't the order's
    expect(said(await raise({ kind: "missing" }, "9999"))).toBe("404 notfound");
    expect(said(await raise({ kind: "broken" }))).toBe("400 bad");
    expect(said(await raise({ kind: "other" }))).toBe("400 bad");
    expect(said(await raise({ kind: "missing", items: ["nothere"] }))).toBe("400 bad");
    expect(said(await raise({ kind: "missing", photos: ["0".repeat(32)] }))).toBe("400 photo");
    const raised = await raise({ kind: "missing", items: [rice], words: "少了一袋大米" });
    expect(raised.status).toBe(201);
    expect(raised.data.issue).toMatchObject({ kind: "missing", items: [rice], words: "少了一袋大米", photos: [], reply: "", refund: null, repliedAt: null, closed: false });
    expect(raised.data.mayIssue).toBe(false);
    // once an order
    expect(said(await raise({ kind: "damaged" }))).toBe("409 issued");
    // its shop: on the group buy's page by the order's code, and counted on its home
    expect((await sheets(at)).issues).toEqual({ [code]: raised.data.issue });
    const home = async () => (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((shop) => shop.slug === at.slug)!.offers.find((offer) => offer.id === at.id)!.issues;
    expect(await home()).toBe(1);
    const answer = (body: unknown, session: string = SESSION.leader, of = code) => post<Issue>(`/my/orders/${of}/issue`, body, { session });
    // someone who doesn't run the shop, an order with no problem, an answer that says nothing, more given back than the order came to
    expect(said(await answer({ reply: "好" }, SESSION.visitor))).toBe("404 notfound");
    const other = (await place(at, [["五常大米", 1000]], { phone: "604-555-0142" })).data.order.code;
    expect(said(await answer({ reply: "好" }, SESSION.leader, other))).toBe("404 notfound");
    expect(said(await answer({}))).toBe("400 bad");
    expect(said(await answer({ reply: "好", refund: placed.goods + placed.fee + 1 }))).toBe("400 bad");
    const answered = await answer({ reply: "不好意思，这袋的钱退给你", refund: 1900 });
    expect(answered.data).toMatchObject({ reply: "不好意思，这袋的钱退给你", refund: 1900, closed: false });
    expect(answered.data.repliedAt).toBeGreaterThan(0);
    // the buyer's page has the answer; still open, so still counted
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0141" })).data.issue).toMatchObject({ reply: "不好意思，这袋的钱退给你", refund: 1900, closed: false });
    expect(await home()).toBe(1);
    // settled: no longer counted; changed again (the amount taken off, opened again)
    expect((await answer({ reply: "不好意思，这袋的钱退给你", refund: 1900, closed: true })).data.closed).toBe(true);
    expect(await home()).toBe(0);
    expect((await answer({ reply: "再看一下" })).data).toMatchObject({ reply: "再看一下", refund: null, closed: false });
    expect(await home()).toBe(1);
  });

  it("退款入账: what the shop gave back comes off what the order comes to, wherever orders are added up", async () => {
    const at = await start();
    const placed = (await place(at, [["五常大米", 2000], ["土鸡蛋", 1000]], { phone: "604-555-0147" })).data.order;
    const code = placed.code;
    const gross = 2 * 3800 + 1350;
    const other = (await place(at, [["五常大米", 1000]], { phone: "604-555-0148" })).data.order.code;
    for (const one of [code, other]) expect(said(await move(one, { do: "paid", on: true }))).toBe("ok");
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    expect(said(await post(`/orders/${code}/issue`, { kind: "missing" }, { tail: "0147" }))).toBe("ok");
    const answer = (body: unknown) => post<Issue>(`/my/orders/${code}/issue`, body, { session: SESSION.leader });
    const seen = async () => {
      const mine = await sheets(at);
      const home = (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((shop) => shop.slug === at.slug)!;
      const customer = (await get<CustomersPage>(`/my/shops/${at.slug}/customers`, { session: SESSION.leader })).data.customers.find((one) => one.phone.endsWith("0147"))!;
      const buyer = (await get<OrderPage>(`/orders/${code}`, { tail: "0147" })).data.order;
      const list = (await post<{ orders: MineCard[] }>("/orders/mine", { orders: [{ code, tail: "0147" }] })).data.orders[0];
      return {
        order: mine.orders.find((order) => order.code === code)!.refunded,
        summary: [mine.summary.refunded, mine.summary.total, mine.summary.paidTotal],
        home: home.offers.find((offer) => offer.id === at.id)!.total,
        week: home.pulse.week.sales,
        spent: customer.spent,
        buyer: buyer.refunded,
        list: list.due,
      };
    };
    // nothing given back yet: every sum as the orders came to
    expect(await seen()).toEqual({ order: 0, summary: [0, gross + 3800, gross + 3800], home: gross + 3800, week: gross + 3800, spent: gross, buyer: 0, list: gross });
    // $13.50 given back: off this order, the group buy's sums, the shop's week, what this customer has spent, and the buyer's own page and list
    expect((await answer({ reply: "这盒的钱退给你", refund: 1350 })).data.refund).toBe(1350);
    expect(await seen()).toEqual({ order: 1350, summary: [1350, gross + 3800 - 1350, gross + 3800 - 1350], home: gross + 3800 - 1350, week: gross + 3800 - 1350, spent: gross - 1350, buyer: 1350, list: gross - 1350 });
    // never more than the order came to, whatever has been given back already
    expect(said(await answer({ reply: "全退", refund: gross + 1 }))).toBe("400 bad");
    expect((await answer({ reply: "全退", refund: gross })).data.refund).toBe(gross);
    expect((await seen()).list).toBe(0);
    // taken off again: the sums are as they were
    expect((await answer({ reply: "弄错了，不用退" })).data.refund).toBeNull();
    expect(await seen()).toEqual({ order: 0, summary: [0, gross + 3800, gross + 3800], home: gross + 3800, week: gross + 3800, spent: gross, buyer: 0, list: gross });
  });

  it("not about a cancelled order, nor one in its buyer's hands longer than two weeks; pictures of what went wrong are sent first, as a review's", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0143" })).data.order.code;
    const jpeg = Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0));
    const send = async (n: number, of = code, tail = "0143") => {
      const form = new FormData();
      form.append("large", new File([Uint8Array.from([...jpeg, 4, n])], "large", { type: "image/jpeg" }));
      form.append("small", new File([jpeg], "small", { type: "image/jpeg" }));
      const res = await worker.fetch(new Request(`https://changle.ca/tuan/api/orders/${of}/issue/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, [TAIL_HEADER]: tail }, body: form }), env);
      return { status: res.status, data: (await res.json()) as Made & ApiError };
    };
    expect((await send(1)).data.error).toBe("notyet");
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    expect((await send(1, code, "9999")).data.error).toBe("notfound");
    const one = await send(1);
    expect(one.status).toBe(201);
    // a picture sent for another order isn't this one's
    const other = (await place(at, [["五常大米", 1000]], { phone: "604-555-0144" })).data.order.code;
    expect(said(await move(other, { do: "picked", on: true }))).toBe("ok");
    expect(said(await post(`/orders/${other}/issue`, { kind: "damaged", photos: [one.data.id] }, { tail: "0144" }))).toBe("400 photo");
    // longer than two weeks ago: too late for the other one
    await env.DB.prepare("UPDATE orders SET picked_at = ? WHERE code = ?").bind(Date.now() - 15 * DAY, other).run();
    expect(said(await post(`/orders/${other}/issue`, { kind: "damaged" }, { tail: "0144" }))).toBe("409 late");
    expect((await send(2, other, "0144")).data.error).toBe("late");
    expect((await get<OrderPage>(`/orders/${other}`, { tail: "0144" })).data.mayIssue).toBe(false);
    const raised = await post<OrderPage>(`/orders/${code}/issue`, { kind: "damaged", photos: [one.data.id] }, { tail: "0143" });
    expect(raised.data.issue).toMatchObject({ kind: "damaged", photos: [one.data.id] });
    // raised: no more pictures for it
    expect((await send(3)).data.error).toBe("issued");
    // cancelled by its shop: nothing new about it (what was raised stays)
    const third = (await place(at, [["五常大米", 1000]], { phone: "604-555-0145" })).data.order.code;
    expect(said(await move(third, { do: "picked", on: true }))).toBe("ok");
    expect(said(await move(third, { do: "cancel" }))).toBe("ok");
    expect(said(await post(`/orders/${third}/issue`, { kind: "missing" }, { tail: "0145" }))).toBe("409 cancelled");
  });
});

describe("店铺公告", () => {
  it("a shop hangs a notice at the top of its page and its group buys', through its last day; its people take it down or hang it again", async () => {
    const at = await start();
    const mine = async () => (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    const words = { name: "大米团（测试）", kind: "leader", about: "", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com" };
    const save = (more: Record<string, unknown>, session: string = SESSION.leader) => post<MyShopPage>(`/my/shops/${at.slug}`, { ...words, ...more }, { session });
    const shown = async () => [(await get<ShopPage>(`/shops/${at.slug}`)).data.shop.notice, (await page(at)).shop.notice];
    expect((await mine()).notice).toBeNull();
    expect(await shown()).toEqual([null, null]);
    const today = vancouverDay(Date.now());
    // one that doesn't hold: nothing said, a last day behind us, a day that isn't one
    for (const bad of [{ text: " " }, { text: "休息", until: vancouverDay(Date.now() - 2 * DAY) }, { text: "休息", until: "2026-02-30" }, "休息"]) expect(said(await save({ notice: bad })), JSON.stringify(bad)).toBe("400 notice");
    expect((await mine()).notice).toBeNull();
    // hung through today: on the shop's page and the group buy's
    const notice = { text: "本周六休息\n周日照常接单", until: today };
    expect((await save({ notice })).data.notice).toEqual(notice);
    expect(await shown()).toEqual([notice, notice]);
    // saved again without a word about it: it stays
    expect((await save({ about: "每周一团。" })).data.notice).toEqual(notice);
    // its last day behind us: nobody sees it, its people still have it to hang again
    await env.DB.prepare("UPDATE shops SET notice = ? WHERE slug = ?").bind(JSON.stringify({ text: "本周六休息", until: "2026-01-03" }), at.slug).run();
    expect(await shown()).toEqual([null, null]);
    expect((await mine()).notice).toEqual({ text: "本周六休息", until: "2026-01-03" });
    expect((await mine()).shop.notice).toBeNull();
    // with no last day: until it's taken down
    expect((await save({ notice: { text: "车厘子到了" } })).data.notice).toEqual({ text: "车厘子到了", until: null });
    expect(await shown()).toEqual([{ text: "车厘子到了", until: null }, { text: "车厘子到了", until: null }]);
    expect(said(await save({ notice: { text: "不是我的店" } }, SESSION.visitor))).toBe("403 forbidden");
    expect((await save({ notice: null })).data.notice).toBeNull();
    expect(await shown()).toEqual([null, null]);
  });
});

describe("订单动态", () => {
  it("what happens to an order is kept, with when and who did it, for its shop's people to read back", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0151" })).data.order.code;
    const read = (session?: string, of = code) => get<StepsPage>(`/my/orders/${of}/steps`, session ? { session } : {});
    const told = async (of = code) => (await read(SESSION.leader, of)).data.steps.map((step) => [step.kind, step.who === "buyer" ? "buyer" : step.name, step.note].filter(Boolean).join(" "));
    expect(await told()).toEqual(["placed buyer"]);
    // nobody signed in, someone who doesn't run the shop, a code that's nothing
    expect(said(await read())).toBe("401 signin");
    expect(said(await read(SESSION.visitor))).toBe("404 notfound");
    expect(said(await read(SESSION.leader, "ZZZZZZ"))).toBe("404 notfound");
    // its buyer changes it; its shop confirms (again changes nothing, and says nothing), takes the money, takes that back, takes it again, hands it over
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 2000]], { phone: "604-555-0151" }), { tail: "0151" }))).toBe("ok");
    for (const body of [{ do: "confirm" }, { do: "confirm" }, { do: "paid", on: true }, { do: "paid", on: false }, { do: "paid", on: true }]) expect(said(await move(code, body))).toBe("ok");
    expect(said(await post(`/my/offers/${at.id}/orders`, { do: "picked", codes: [code] }, { session: SESSION.leader }))).toBe("ok");
    expect(await told()).toEqual(["placed buyer", "changed buyer", "confirmed 团长", "paid 团长", "unpaid 团长", "paid 团长", "picked 团长"]);
    // in its buyer's hands: a review, a problem, the shop's answer, settled (the same answer again says nothing new)
    expect(said(await post(`/orders/${code}/review`, { stars: 4 }, { tail: "0151" }))).toBe("ok");
    expect(said(await post(`/orders/${code}/issue`, { kind: "missing" }, { tail: "0151" }))).toBe("ok");
    expect(said(await post(`/my/orders/${code}/issue`, { reply: "补给你", refund: 500 }, { session: SESSION.leader }))).toBe("ok");
    expect(said(await post(`/my/orders/${code}/issue`, { reply: "补给你", refund: 500, closed: true }, { session: SESSION.leader }))).toBe("ok");
    expect(said(await post(`/my/orders/${code}/issue`, { reply: "补给你", refund: 500, closed: true }, { session: SESSION.leader }))).toBe("ok");
    expect((await told()).slice(7)).toEqual(["reviewed buyer 4", "issue buyer missing", "answered 团长 500", "settled 团长"]);
    const steps = (await read(SESSION.leader)).data.steps;
    expect(steps.every((step, at) => at === 0 || step.at >= steps[at - 1].at)).toBe(true);
    // cancelled by its buyer, or by its shop; a delivery's tracking number, and what the scale said
    const gone = (await place(at, [["五常大米", 1000]], { phone: "604-555-0152" })).data.order.code;
    expect(said(await post(`/orders/${gone}/cancel`, {}, { tail: "0152" }))).toBe("ok");
    expect(await told(gone)).toEqual(["placed buyer", "cancelled buyer"]);
    const sent = (await place(at, [["五常大米", 3000], ["手切羊肉片", 1500]], { phone: "604-555-0153", how: "delivery", pickupId: undefined, ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" })).data.order;
    expect(said(await move(sent.code, { do: "track", track: "CP 1234" }))).toBe("ok");
    expect(said(await move(sent.code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 1400 }] }))).toBe("ok");
    expect(said(await move(sent.code, { do: "cancel" }))).toBe("ok");
    expect(await told(sent.code)).toEqual(["placed buyer", "track 团长 CP 1234", "weighed 团长", "cancelled 团长"]);
  });

  it("an order from before steps were kept still says when it was placed, paid for and handed over", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0154" })).data.order.code;
    expect(said(await move(code, { do: "paid", on: true }))).toBe("ok");
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    await env.DB.prepare("DELETE FROM order_steps WHERE order_code = ?").bind(code).run();
    const steps = (await get<StepsPage>(`/my/orders/${code}/steps`, { session: SESSION.leader })).data.steps;
    expect(steps.map((step) => `${step.kind} ${step.who} ${step.name}`.trim())).toEqual(["placed buyer", "paid shop", "picked shop"]);
  });
});

describe("T34 收款金额", () => {
  const session = SESSION.owner;
  const freshShop = () => start({}, false, `t34-${key()}@example.com`);
  const read = async (at: Started) => (await get<MyOfferPage>(`/my/offers/${at.id}`, { session })).data;
  const change = (code: string, body: unknown) => move(code, body, session);
  const checked = (o: Moved["order"]) => ({ code: o.code, expectedRev: o.rev, expectedDue: dueOf(o) });
  const pay = (o: Moved["order"]) => post<Moved>(`/my/orders/${o.code}`, { do: "paid", on: true, ...checked(o) }, { session });

  it("refuses a refund between checking and marking, even if the old amount returns", async () => {
    const at = await freshShop();
    const { code } = (await place(at, [["五常大米", 1000]])).data.order;
    const seen = (await change(code, { do: "picked", on: true })).data.order;
    expect(said(await post(`/orders/${code}/issue`, { kind: "missing" }, { tail: "0134" }))).toBe("ok");
    const refund = (refund: number | null) => post(`/my/orders/${code}/issue`, { reply: "测试退款", refund }, { session });
    expect(said(await refund(300))).toBe("ok");
    expect((await pay(seen)).data).toMatchObject({ changed: { code, expectedDue: 3800, due: 3500 }, order: { paidAt: null } });
    expect(said(await refund(null))).toBe("ok");
    expect((await pay(seen)).data).toMatchObject({ changed: { code, expectedDue: 3800, due: 3800 }, order: { paidAt: null } });
  });

  it("does not remind or reconcile an estimate, and refuses the old mark after weighing", async () => {
    const at = await freshShop();
    await place(at, [["手切羊肉片", 1000]]);
    const [seen] = (await read(at)).orders;
    const { code } = seen;
    for (const lang of ["zh", "en"] as const) expect(orderMessage("confirmed", lang, sampleBook(Date.now()), sheetOrder(seen)).b).not.toMatch(/付款|payment/i);
    const bulk = await post<BulkMoved>(`/my/offers/${at.id}/orders`, { do: "paid", codes: [code], rows: [checked(seen)], reconcile: true }, { session });
    expect(bulk.data.done).toBe(0);
    await change(code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 2000 }] });
    expect((await pay(seen)).data).toMatchObject({ changed: { code, expectedDue: 1699, due: 3398 }, order: { paidAt: null } });
  });

  it("only one of two concurrent marks wins, and a same-price weighing preserves it", async () => {
    const at = await freshShop();
    await place(at, [["手切羊肉片", 1000]]);
    const [seen] = (await read(at)).orders;
    const { code } = seen;
    const path = `/my/orders/${code}`;
    expect(said(await post(path, { do: "paid", on: true }, { session }))).toBe("400 bad");
    const wrong = await post<Moved>(path, { do: "paid", on: true, ...checked(seen), expectedDue: 1 }, { session });
    expect(wrong.data).toMatchObject({ changed: { expectedDue: 1, due: 1699 }, order: { paidAt: null } });
    const results = await Promise.all([pay(seen), pay(seen)]);
    expect(results.filter(r => r.data.changed)).toHaveLength(1);
    const same = await change(code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 1000 }] });
    expect(same.data.order.paidAt).toBeTypeOf("number");
    const steps = (await get<StepsPage>(`${path}/steps`, { session })).data.steps;
    expect(steps.filter(step => step.kind === "paid")).toHaveLength(1);
  });

  it("keeps a previously paid order locked for the buyer while its new amount awaits review", async () => {
    const at = await freshShop();
    await place(at, [["手切羊肉片", 1000]]);
    const [seen] = (await read(at)).orders;
    await pay(seen);
    const { code } = seen;
    await change(code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 900 }] });
    const buyer = { tail: "0134" };
    expect((await get<OrderPage>(`/orders/${code}`, buyer)).data).toMatchObject({ mayChange: false, order: { paid: false } });
    expect(said(await post(`/orders/${code}/cancel`, {}, buyer))).toBe("409 paid");
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 1000]]), buyer))).toBe("409 paid");
  });

  it("sends no payment prompt after a paid estimate changes, even on the scheduled reminder tick", async () => {
    const at = await freshShop();
    await place(at, [["手切羊肉片", 1000]]);
    const [seen] = (await read(at)).orders;
    const { code } = seen;
    expect((await pay(seen)).data.order.paidAt).toBeTypeOf("number");
    const buyer = await phone("t34-review");
    expect((await post<PushState>(`/orders/${code}/push`, { do: "on", sub: buyer.sub, lang: "zh" }, { tail: "0134" })).data.on).toBe(true);
    await pushed();
    const weighed = await change(code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 1200 }] });
    expect(weighed.data.order).toMatchObject({ amountChanged: true, paidAt: null, final: 2039 });
    expect(said(await change(code, { do: "confirm" }))).toBe("ok");
    const confirmed = await Promise.all(to(await pushed(), buyer.endpoint).map(buyer.read));
    expect(confirmed.map(m => m.t)).toEqual(["商家确认了你的订单"]);
    expect(confirmed[0].b).not.toMatch(/付款|转账|payment/i);

    // Give the timer a real pickup reminder to deliver, so silence cannot pass the test.
    const now = Date.now();
    await env.DB.prepare("UPDATE orders SET created_at = ?, slot_at = ?, slot_end = ? WHERE code = ?")
      .bind(now - 3 * 3_600_000, now + 30 * 60_000, now + 90 * 60_000, code).run();
    await worker.scheduled({ scheduledTime: now } as ScheduledController, env);
    const messages = await Promise.all(to(await pushed(), buyer.endpoint).map(buyer.read));
    expect(messages.map(m => m.t)).toEqual(["快到你约的取货时间了"]);
    expect(messages[0].b).not.toMatch(/付款|转账|payment/i);
  });

  it("keeps one transfer atomic and never retries a changed bulk row", async () => {
    const at = await freshShop();
    await place(at, [["手切羊肉片", 1000]]);
    await place(at, [["五常大米", 1000]], { phone: "604-555-0179" });
    const [a, b] = (await read(at)).orders;
    const weigh = (actual: number) => change(a.code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual }] });
    const seen = (await weigh(1000)).data.order;
    await weigh(2000);
    const bulk = (reconcile: boolean) => post<BulkMoved>(`/my/offers/${at.id}/orders`, {
      do: "paid", codes: [a.code, b.code], reconcile, rows: [seen, b].map(o => ({ ...checked(o), group: reconcile ? 1 : undefined })),
    }, { session });
    expect((await bulk(true)).data.done).toBe(0);
    expect((await read(at)).orders.map(o => o.paidAt)).toEqual([null, null]);
    expect((await bulk(false)).data).toMatchObject({ done: 1, passed: 1, changed: [{ code: a.code, expectedDue: 1699, due: 3398 }] });
    expect((await read(at)).orders.map(o => o.paidAt)).toEqual([null, expect.any(Number)]);
  });
});

describe("T41 merchant order privacy", () => {
  it("filters lists, moves, sheets, payments and CSV by current rights and delivery rule", async () => {
    const at = await start({ rules: [...offerDoc(Date.now() + DAY).rules, { kind: "post", label: "邮寄", fee: 1500 }] });
    const shop = `/my/shops/${at.slug}`;
    const lead = { session: SESSION.leader };
    const help = { session: SESSION.helper };
    const member = (action: string, rights?: string[]) => post(`${shop}/helpers`, { do: action, email: "helper@example.com", rights }, lead);
    for (const [i, label] of ["", "列治文", "邮寄"].entries()) {
      const route = label ? { how: "delivery", ruleId: at.rule(label), address: i === 1 ? "8 Test Lane" : "9 Fiction St, Victoria BC V8W 1A1" } : {};
      expect((await place(at, [["五常大米", 1000]], { ...route, name: `Plum${i}`, phone: `604555010${i}`, wechat: `wx_fake${i}`, note: "blue bag" })).status).toBe(201);
    }
    expect(said(await member("add", ["handle"]))).toBe("ok");
    try {
      for (const [session, all] of [[help, false], [lead, true], [help, true]] as const) {
        const sheet = (await get<MyOfferPage>(`/my/offers/${at.id}`, session)).data;
        expect(sheet.rights.includes("customers")).toBe(all);
        expect(sheet.orders).toHaveLength(3);
        expect(sheet.summary.orders).toBe(3);
        expect(sheet.summary.places).toHaveLength(3);
        for (const row of sheet.orders) {
          const i = row.seq - 1;
          const moved = (await move(row.code, { do: "paid", on: !row.paidAt }, session.session)).data.order;
          const stale = await post<Moved>(`/my/orders/${row.code}`, {
            do: "paid", on: !row.paidAt, expectedDue: dueOf(row), expectedRev: row.rev,
          }, session);
          expect(stale.data.changed?.code).toBe(row.code);
          for (const answer of [row, moved, stale.data.order]) {
            expect(answer).toMatchObject({ seq: row.seq, note: "blue bag", lines: [{ qty: 1000 }] });
            if (all) expect(answer).toMatchObject({ name: `Plum${i}`, wechat: `wx_fake${i}`, phone: `604555010${i}` });
            else {
              expect(answer).not.toHaveProperty("name");
              expect(answer).not.toHaveProperty("wechat");
              if (i !== 1) {
                expect(answer).toMatchObject({ tail: `010${i}` });
                expect(answer).not.toHaveProperty("phone");
                expect(answer).not.toHaveProperty("address");
              }
            }
            if (i === 1) expect(answer).toMatchObject({ address: "8 Test Lane", phone: "6045550101" });
            if (all && i === 2) expect(answer).toMatchObject({ address: expect.stringContaining("9 Fiction") });
          }
        }
        const payments = (await get<PaymentsPage>(`${shop}/payments`, session)).data;
        expect(payments.orders).toHaveLength(3);
        const csv = ordersCsv(sheet, sheet.orders.map(sheetOrder), {
          headers: [], status: { new: "new", confirmed: "ok", cancelled: "gone" },
          how: { pickup: "pickup", delivery: "delivery", post: "post" }, unit: { each: "each", box: "box", bag: "bag", pack: "pack", portion: "portion", lb: "lb", kg: "kg", g: "g", oz: "oz" }, yes: "yes",
        });
        expect(csv).toContain("604-555-0101");
        expect(csv).toContain("8 Test Lane");
        if (all) {
          expect(csv).toContain("9 Fiction");
          expect(csv).toContain("wx_fake0");
          expect(csv).toContain("Plum2");
          expect(JSON.stringify(payments)).toContain("Plum");
        } else {
          expect(JSON.stringify([sheet, payments, csv])).not.toMatch(/Plum|wx_fake|9 Fiction|604-?555-?010[02]/);
          expect(csv).toContain("0100");
          expect(said(await member("rights", ["handle", "customers"]))).toBe("ok");
        }
      }
    } finally {
      expect(said(await member("remove"))).toBe("ok");
    }
  });
});

describe("订单批量操作", () => {
  it("one move on many of a group buy's orders: each as from its card (its buyer told, 邀请有礼 thanked); those already so, cancelled, or another group buy's passed by; its people only", async () => {
    const at = await start();
    const codes: string[] = [];
    for (const n of ["61", "62", "63"]) codes.push((await place(at, [["五常大米", 1000]], { name: `买家${n}`, phone: `604-555-01${n}` })).data.order.code);
    const gone = (await place(at, [["五常大米", 1000]], { phone: "604-555-0164" })).data.order.code;
    expect(said(await post(`/orders/${gone}/cancel`, {}, { tail: "0164" }))).toBe("ok");
    const other = await start();
    const elsewhere = (await place(other, [["五常大米", 1000]], { phone: "604-555-0165" })).data.order.code;
    const bulk = (body: unknown, session: string = SESSION.leader) => post<BulkMoved>(`/my/offers/${at.id}/orders`, body, { session });
    expect(said(await bulk({ do: "confirm", codes }, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await bulk({ do: "cancel", codes }))).toBe("400 bad");
    expect(said(await bulk({ do: "confirm", codes: [] }))).toBe("400 bad");
    expect(said(await bulk({ do: "confirm", codes: [codes[0], codes[0]] }))).toBe("400 bad");
    // one confirmed by hand first: passed by, as are the cancelled one and another group buy's
    expect(said(await move(codes[0], { do: "confirm" }))).toBe("ok");
    expect((await bulk({ do: "confirm", codes: [...codes, gone, elsewhere] })).data).toEqual({ done: 2, passed: 3 });
    const status = async () => Object.fromEntries((await sheets(at)).orders.map((one) => [one.code, [one.status, one.paidAt !== null, one.pickedAt !== null]]));
    expect(await status()).toEqual({ [codes[0]]: ["confirmed", false, false], [codes[1]]: ["confirmed", false, false], [codes[2]]: ["confirmed", false, false], [gone]: ["cancelled", false, false] });
    expect((await bulk({ do: "paid", codes: codes.slice(1), rows: await Promise.all(codes.slice(1).map(snapshot)) })).data).toEqual({ done: 2, passed: 0 });
    expect((await bulk({ do: "picked", codes })).data).toEqual({ done: 3, passed: 0 });
    expect((await bulk({ do: "picked", codes })).data).toEqual({ done: 0, passed: 3 });
    expect(await status()).toMatchObject({ [codes[0]]: ["confirmed", false, true], [codes[1]]: ["confirmed", true, true], [codes[2]]: ["confirmed", true, true] });
    // (another group buy's order wasn't touched)
    expect((await sheets(other)).orders[0]).toMatchObject({ status: "new", pickedAt: null });
  });
});

describe("商家发券", () => {
  const gifts = (at: Started, session: string = SESSION.leader) => get<GiftsPage>(`/my/shops/${at.slug}/gifts`, { session });
  const send = (at: Started, terms: Record<string, unknown>) => post<GiftsPage>(`/my/shops/${at.slug}/gifts`, terms, { session: SESSION.leader });
  const mine = async (held: { code: string; tail: string }[]) => (await post<MinePage>("/orders/mine", { orders: held })).data.gifts;
  const TERMS = { who: "again", off: 500, min: 0, days: 7, note: "谢谢支持！" };

  it("a shop's people send a coupon to the buyers they choose; it's on those numbers' 我的券, used once at checkout by a phone that holds one of the number's orders", async () => {
    const at = await start();
    // three buyers: one twice, one once, one long ago
    const a1 = (await place(at, [["五常大米", 1000]], { phone: "604-555-0171" })).data.order.code;
    const a2 = (await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0171" })).data.order.code;
    const b1 = (await place(at, [["五常大米", 1000]], { phone: "604-555-0172" })).data.order.code;
    const c1 = (await place(at, [["五常大米", 1000]], { phone: "604-555-0173" })).data.order.code;
    await env.DB.prepare("UPDATE orders SET created_at = ? WHERE code = ?").bind(Date.now() - 40 * DAY, c1).run();
    expect((await gifts(at)).data).toEqual({ buyers: { all: 3, again: 1, recent: 2 }, batches: [], left: 3, invites: { sent: 0, used: 0 } });
    expect(said(await gifts(at, SESSION.visitor))).toBe("403 forbidden");
    // terms that don't hold, and no one to send to
    expect(said(await send(at, { ...TERMS, off: 0 }))).toBe("400 gift");
    expect(said(await send(at, { ...TERMS, min: 300 }))).toBe("400 gift");
    // to the one who came back
    const sent = await send(at, TERMS);
    expect(sent.data.batches).toEqual([{ at: expect.any(Number), off: 500, min: 0, until: expect.any(Number), note: "谢谢支持！", sent: 1, used: 0 }]);
    expect(sent.data.left).toBe(2);
    const [gift] = await mine([{ code: a1, tail: "0171" }]);
    expect(gift).toEqual({ id: expect.stringMatching(/^[0-9a-f]{16}$/), off: 500, min: 0, until: sent.data.batches[0].until, note: "谢谢支持！", invite: false, shop: { slug: at.slug, name: "大米团（测试）" }, tail: "0171", proof: a1 });
    expect(await mine([{ code: b1, tail: "0172" }])).toEqual([]);
    // used: not without the phone's order, nor by another number, nor with another's coupon
    const using = (more: Record<string, unknown>) => place(at, [["五常大米", 1000]], { phone: "604-555-0171", code: GIFT_CODE, gift: gift.id, ...more });
    expect(said(await using({}))).toBe("400 code");
    expect(said(await using({ proof: b1 }))).toBe("400 code");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0172", code: GIFT_CODE, gift: gift.id, proof: b1 }))).toBe("400 code");
    const used = await using({ proof: a2 });
    expect(used.status).toBe(201);
    expect(used.data.order).toMatchObject({ goods: 3800, off: 500, deals: [{ kind: "code", code: GIFT_CODE, off: 500, cents: 500 }] });
    // once; then it's off 我的券, and the sending says it was used
    expect(said(await using({ proof: a2 }))).toBe("400 code");
    expect(await mine([{ code: a1, tail: "0171" }])).toEqual([]);
    expect((await gifts(at)).data.batches[0]).toMatchObject({ sent: 1, used: 1 });
    // changed, the order keeps it; cancelled, it's back
    const code = used.data.order.code;
    expect(said(await post(`/orders/${code}`, order(at, [["五常大米", 2000]], { phone: "604-555-0171", code: GIFT_CODE }), { tail: "0171" }))).toBe("ok");
    expect((await sheets(at)).orders.find((one) => one.code === code)).toMatchObject({ dealCode: GIFT_CODE, giftId: gift.id, off: 500 });
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0171" }))).toBe("ok");
    expect(await mine([{ code: a1, tail: "0171" }])).toMatchObject([{ id: gift.id }]);
    // run out: gone from 我的券, and no use
    await env.DB.prepare("UPDATE gifts SET until = ? WHERE id = ?").bind(Date.now() - 1, gift.id).run();
    expect(await mine([{ code: a1, tail: "0171" }])).toEqual([]);
    expect(said(await using({ proof: a2 }))).toBe("400 code");
    // everyone, then a third sending: then no more today
    expect((await send(at, { ...TERMS, who: "all" })).data.batches[0]).toMatchObject({ sent: 3 });
    expect((await send(at, { ...TERMS, who: "recent" })).data).toMatchObject({ left: 0, batches: [{ sent: 2 }, { sent: 3 }, { sent: 1 }] });
    expect(said(await send(at, TERMS))).toBe("429 giftlimit");
  });

  it("says when no buyer is one of those chosen, and keeps a coupon to one order when two want it at once", async () => {
    const at = await start();
    const one = (await place(at, [["五常大米", 1000]], { phone: "604-555-0174" })).data.order.code;
    expect(said(await send(at, TERMS))).toBe("400 giftnone");
    expect(said(await send(at, { ...TERMS, who: "all" }))).toBe("ok");
    const [gift] = await mine([{ code: one, tail: "0174" }]);
    const using = () => place(at, [["五常大米", 1000]], { phone: "604-555-0174", code: GIFT_CODE, gift: gift.id, proof: one });
    const both = await Promise.all([using(), using()]);
    expect(both.map(said).sort()).toEqual(["400 code", "ok"]);
  });
});

describe("集点卡", () => {
  const TERMS = { need: 2, off: 500, min: 0 };
  const card = async (at: Started, stamps: unknown) => {
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    const { slug: _slug, look, stamps: _was, ...words } = mine.shop;
    return post<MyShopPage>(`/my/shops/${at.slug}`, { ...words, look, listed: mine.listed, summary: mine.summary, stamps }, { session: SESSION.leader });
  };
  /** 我的 for these orders (each with its last four): the cards. */
  const cards = async (held: { code: string; tail: string }[]) => (await post<MinePage>("/orders/mine", { orders: held })).data.stamps;
  const handOver = async (code: string) => expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");


  it("a card may ask so much of an order: one under it isn't counted, one at it is (its goods, less its deals, delivery aside)", async () => {
    const at = await start();
    const each = { ...TERMS, each: 2000 };
    expect((await card(at, each)).data.stamps).toEqual(each);
    expect(said(await card(at, { ...TERMS, each: -1 }))).toBe("400 stamps");
    // $8.80 of millet: in her hands, and not counted; $38.00 of rice: counted
    const small = (await place(at, [["黄小米", 1000]], { phone: "604-555-0171" })).data.order.code;
    const big = (await place(at, [["五常大米", 1000]], { phone: "604-555-0171" })).data.order.code;
    const held = [{ code: small, tail: "0171" }, { code: big, tail: "0171" }];
    await handOver(small);
    expect(await cards(held)).toMatchObject([{ have: 0, rewards: 0, each: 2000 }]);
    await handOver(big);
    expect(await cards(held)).toMatchObject([{ have: 1, rewards: 0 }]);
    // with none asked of an order, both count
    await card(at, TERMS);
    expect(await cards(held)).toMatchObject([{ have: 0, rewards: 1 }]);
  });
  it("a shop's card: set by its people (terms that hold), on its pages; a number's handed-over orders since it started earn a coupon, used once at checkout by a phone that holds one of its orders", async () => {
    const at = await start();
    // an order handed over before the card started counts for nothing
    const early = (await place(at, [["五常大米", 1000]], { phone: "604-555-0161" })).data.order.code;
    await handOver(early);
    // terms that don't hold change nothing
    expect(said(await card(at, { need: 2, off: 500, min: 400 }))).toBe("400 stamps");
    expect(said(await card(at, { need: 1, off: 500, min: 0 }))).toBe("400 stamps");
    expect((await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data.stamps).toBeNull();
    const saved = await card(at, TERMS);
    expect(saved.data.stamps).toEqual(TERMS);
    expect(saved.data.shop.stamps).toEqual(TERMS);
    expect((await page(at)).shop.stamps).toEqual(TERMS);
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.shop.stamps).toEqual(TERMS);
    // two orders, the card's first: nothing until they're in her hands
    const one = (await place(at, [["五常大米", 1000]], { phone: "604-555-0161" })).data.order.code;
    const two = (await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0161" })).data.order.code;
    const held = [{ code: early, tail: "0161" }, { code: one, tail: "0161" }, { code: two, tail: "0161" }];
    expect(await cards(held)).toEqual([{ shop: { slug: at.slug, name: "大米团（测试）" }, ...TERMS, have: 0, rewards: 0, tail: "0161", proof: expect.stringMatching(/^[2-9A-HJKMNP-Z]{6}$/) }]);
    await handOver(one);
    expect(await cards(held)).toMatchObject([{ have: 1, rewards: 0 }]);
    await handOver(two);
    const [full] = await cards(held);
    expect(full).toMatchObject({ have: 0, rewards: 1 });
    // its coupon: not for a phone that only knows the number, nor with someone else's order
    const other = (await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0162" })).data.order.code;
    const using = (more: Record<string, unknown>) => place(at, [["五常大米", 1000]], { phone: "604-555-0161", code: STAMP_CODE, ...more });
    expect(said(await using({}))).toBe("400 code");
    expect(said(await using({ stampProof: other }))).toBe("400 code");
    const used = await using({ stampProof: full.proof });
    expect(used.status).toBe(201);
    expect(used.data.order).toMatchObject({ goods: 3800, off: 500, deals: [{ kind: "code", code: STAMP_CODE, off: 500, cents: 500 }] });
    // once: then it's used; the card says so
    expect(said(await using({ stampProof: full.proof }))).toBe("400 code");
    const after = [...held, { code: used.data.order.code, tail: "0161" }];
    expect(await cards(after)).toMatchObject([{ have: 0, rewards: 0 }]);
    // changed, the order keeps it (it's its own); cancelled, the coupon's back
    expect(said(await post(`/orders/${used.data.order.code}`, order(at, [["五常大米", 2000]], { phone: "604-555-0161", code: STAMP_CODE }), { tail: "0161" }))).toBe("ok");
    expect(said(await post(`/orders/${used.data.order.code}/cancel`, {}, { tail: "0161" }))).toBe("ok");
    expect(await cards(after)).toMatchObject([{ rewards: 1 }]);
    // another number's card is its own
    expect(await cards([{ code: other, tail: "0162" }])).toMatchObject([{ have: 0, rewards: 0, tail: "0162" }]);
    // the card taken away: no card, no coupon
    expect((await card(at, null)).data.stamps).toBeNull();
    expect(await cards(after)).toEqual([]);
    expect(said(await using({ stampProof: full.proof }))).toBe("400 code");
    expect((await page(at)).shop.stamps).toBeNull();
  });

  it("keeps a card's coupons to what was earned when two orders want the last at once", async () => {
    const at = await start();
    expect(said(await card(at, TERMS))).toBe("ok");
    const codes: string[] = [];
    for (const item of ["五常大米", "土鸡蛋"] as const) codes.push((await place(at, [[item, 1000]], { phone: "604-555-0163" })).data.order.code);
    for (const code of codes) await handOver(code);
    const using = () => place(at, [["五常大米", 1000]], { phone: "604-555-0163", code: STAMP_CODE, stampProof: codes[0] });
    const both = await Promise.all([using(), using()]);
    expect(both.map(said).sort()).toEqual(["400 code", "ok"]);
  });
});

describe("为你推荐", () => {
  it("from what the phone remembers (its orders with their last four, kept shops and goods): goods taking orders now at those shops, the likeliest first, four a shop, each with why", async () => {
    const a = await start();
    const code = (await place(a, [["五常大米", 1000]], { phone: "604-555-0121" })).data.order.code;
    const now = Date.now();
    const b = await start({ items: offerDoc(now + DAY).items.map((item, n) => (n === 2 ? { ...item, sale: { price: 700, from: now - 60_000, until: now + DAY } } : item)) });
    const ask = (input: unknown) => post<ForYouPage>("/foryou", input);
    const got = (await ask({ orders: [{ code, tail: "0121" }], shops: [b.slug], goods: [] })).data.goods;
    // the rice bought before; the millet on sale at the shop kept; then the newest (all of them here are)
    expect(got.map((good) => good.why)).toEqual(["again", "sale", "new", "new", "new", "new", "new", "new"]);
    expect(got[0]).toMatchObject({ offerId: a.id, name: "五常大米 10kg", store: false, shop: { slug: a.slug, name: "大米团（测试）" } });
    expect(got[1]).toMatchObject({ offerId: b.id, name: "黄小米 2lb", price: 700 });
    expect(got.filter((good) => good.offerId === a.id)).toHaveLength(4);
    // a good kept: said as kept, at its shop
    const pearl = (await page(b)).items.find((item) => item.name.startsWith("东北珍珠米"));
    const kept = (await ask({ goods: [{ offerId: b.id, itemId: pearl?.id }] })).data.goods;
    expect(kept[0]).toMatchObject({ id: pearl?.id, why: "kept" });
    // the wrong four digits: left out (and counted), so nothing from that shop
    expect((await ask({ orders: [{ code, tail: "9999" }] })).data.goods).toEqual([]);
    // nothing remembered: nothing; what isn't asked right
    expect((await ask({})).data.goods).toEqual([]);
    for (const bad of [{ shops: ["Not A Shop!"] }, { goods: [{ offerId: "nope", itemId: "x" }] }, { orders: Array(31).fill({ code, tail: "0121" }) }]) expect(said(await ask(bad))).toBe("400 bad");
  });
});

describe("评价带照片", () => {
  it("up to three pictures, sent from the order's page before its review goes in, kept as its shop's, shown with it", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0107" })).data.order.code;
    const jpeg = Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0));
    const copies = (n: number) => {
      const form = new FormData();
      form.append("large", new File([Uint8Array.from([...jpeg, 9, n])], "large", { type: "image/jpeg" }));
      form.append("small", new File([jpeg], "small", { type: "image/jpeg" }));
      return form;
    };
    const send = async (form: FormData | string, tail = "0107") => {
      const res = await worker.fetch(new Request(`https://changle.ca/tuan/api/orders/${code}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, [TAIL_HEADER]: tail }, body: form }), env);
      return { status: res.status, data: (await res.json()) as Made & ApiError };
    };
    // not in its buyer's hands yet
    expect((await send(copies(1))).data.error).toBe("notyet");
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    // the wrong four digits; not a picture
    expect((await send(copies(1), "9999")).data.error).toBe("notfound");
    expect((await send("not a picture")).data.error).toBe("photo");
    const ids: string[] = [];
    for (const n of [1, 2, 3, 4]) {
      const sent = await send(copies(n));
      expect(sent.status).toBe(201);
      ids.push(sent.data.id);
    }
    // four are one too many for a review; a picture not sent for this order isn't its, even one kept here
    expect(said(await post(`/orders/${code}/review`, { stars: 5, photos: ids }, { tail: "0107" }))).toBe("400 bad");
    expect((await post(`/orders/${code}/review`, { stars: 5, photos: ["0".repeat(32)] }, { tail: "0107" })).data).toMatchObject({ error: "photo" });
    const other = (await place(at, [["五常大米", 1000]], { phone: "604-555-0108" })).data.order.code;
    expect(said(await move(other, { do: "picked", on: true }))).toBe("ok");
    expect((await post(`/orders/${other}/review`, { stars: 5, photos: [ids[0]] }, { tail: "0108" })).data).toMatchObject({ error: "photo" });
    // in the order sent, each once
    const written = await post<OrderPage>(`/orders/${code}/review`, { stars: 5, words: "很新鲜", photos: [ids[2], ids[0], ids[2]] }, { tail: "0107" });
    expect(written.status).toBe(201);
    expect(written.data.review).toMatchObject({ stars: 5, words: "很新鲜", photos: [ids[2], ids[0]] });
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.reviews.latest[0].photos).toEqual([ids[2], ids[0]]);
    expect((await get<ReviewsPage>(`/shops/${at.slug}/reviews?before=${Date.now() + 1000}`)).data.reviews[0].photos).toEqual([ids[2], ids[0]]);
    // reviewed: no more pictures for it; the ones it has are there to see
    expect((await send(copies(5))).data.error).toBe("reviewed");
    expect((await worker.fetch(new Request(`https://changle.ca/tuan/img/${ids[0]}/s`), env)).status).toBe(200);
  });

  it("大家晒的图: a good's page has the reviews with pictures of orders that had it; the shop counts them, and lists those only when asked", async () => {
    const at = await start();
    const jpeg = Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0));
    const reviewed = async (phone: string, words: string, picture: boolean) => {
      const code = (await place(at, [["五常大米", 1000]], { phone })).data.order.code;
      expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
      const tail = phone.slice(-4);
      const photos: string[] = [];
      if (picture) {
        const form = new FormData();
        form.append("large", new File([Uint8Array.from([...jpeg, 7, Number(tail)])], "large", { type: "image/jpeg" }));
        form.append("small", new File([jpeg], "small", { type: "image/jpeg" }));
        const res = await worker.fetch(new Request(`https://changle.ca/tuan/api/orders/${code}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, [TAIL_HEADER]: tail }, body: form }), env);
        photos.push(((await res.json()) as Made).id);
      }
      expect(said(await post(`/orders/${code}/review`, { stars: 5, words, photos }, { tail }))).toBe("ok");
    };
    await reviewed("604-555-0111", "有图的", true);
    await reviewed("604-555-0112", "没图的", false);
    const rice = (await page(at)).items.find((item) => item.name === "五常大米 10kg");
    const talk = (await get<GoodTalk>(`/offers/${at.id}/goods/${rice?.id}`)).data;
    expect(talk.reviews.map((review) => review.words)).toEqual(["没图的", "有图的"]);
    expect(talk.shots.map((review) => [review.words, review.photos.length])).toEqual([["有图的", 1]]);
    expect(talk.shotCount).toBe(1);
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.reviews).toMatchObject({ count: 2, shots: 1 });
    const later = Date.now() + 1000;
    expect((await get<ReviewsPage>(`/shops/${at.slug}/reviews?before=${later}&photos=1`)).data.reviews.map((review) => review.words)).toEqual(["有图的"]);
    expect((await get<ReviewsPage>(`/shops/${at.slug}/reviews?before=${later}`)).data.reviews.map((review) => review.words)).toEqual(["没图的", "有图的"]);
  });
});

describe("a good's price before (划线价)", () => {
  it("is kept only above its price, and shows on the goods' page and the shop's", async () => {
    const at = await start();
    const made = await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader });
    const empty = (await get<MyOfferDoc>(`/my/offers/${made.data.id}/doc`, { session: SESSION.leader })).data;
    const doc = offerDoc(Date.now() + DAY);
    // (the rice at $38 was $45; the second at $22.50 "was" $10, which is no price before)
    const items = doc.items.map((item, n) => (n === 0 ? { ...item, compareAt: 4500 } : n === 1 ? { ...item, compareAt: 1000 } : item));
    const saved = await post<MyOfferDoc>(`/my/offers/${made.data.id}/doc`, { ...doc, items, title: empty.offer.title, open: true }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    expect(saved.data.items.map((item) => item.compareAt)).toEqual([4500, null, null, null, null]);
    expect((await get<OfferPage>(`/offers/${made.data.id}`)).data.items.map((item) => item.compareAt)).toEqual([4500, null, null, null, null]);
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.store!.goods.map((good) => good.compareAt)).toEqual([4500, null, null, null, null]);
    expect(said(await post(`/my/offers/${made.data.id}/doc`, { ...doc, items: [{ ...doc.items[0], compareAt: "45" }], title: empty.offer.title, open: true }, { session: SESSION.leader }))).toBe("400 item");
  });
});

describe("限时特价 (a sale for a while)", () => {
  it("is kept with its good, priced as it is now wherever buyers see it and in an order; a price that moved since is refused", async () => {
    const now = Date.now();
    const on = { price: 2980, from: now - DAY, until: now + DAY };
    const soon = { price: 2000, from: now + DAY, until: now + 2 * DAY };
    // (the rice on sale now, the pearl rice from tomorrow, the millet's "sale" no lower than its price: none)
    const items = offerDoc(now + DAY).items.map((item, n) => (n === 0 ? { ...item, sale: on } : n === 1 ? { ...item, sale: soon } : n === 2 ? { ...item, sale: { ...on, price: item.price } } : item));
    const at = await start({ items });
    const rice = at.item("五常大米");
    expect((await sheets(at)).items.map((item) => item.sale)).toEqual([on, soon, null, null, null]);
    const shown = await page(at);
    expect(shown.items.slice(0, 3).map(({ price, compareAt, sale }) => ({ price, compareAt, sale }))).toEqual([
      { price: 2980, compareAt: 3800, sale: on },
      { price: 2250, compareAt: null, sale: soon },
      { price: 880, compareAt: null, sale: null },
    ]);
    const found = (await get<SearchPage>(`/search?q=${encodeURIComponent("五常大米")}`)).data.goods.find((good) => good.id === rice);
    expect(found).toMatchObject({ price: 2980, compareAt: 3800, sale: on });
    expect((await post<LookPage>("/goods/look", { goods: [{ offerId: at.id, itemId: rice }] })).data.goods[0]).toMatchObject({ price: 2980, compareAt: 3800, sale: on });
    // an order at the price the phone showed, the sale's
    const placed = await place(at, [["五常大米", 2000]], { lines: [{ itemId: rice, qty: 2000, price: 2980 }] });
    expect(said(placed)).toBe("ok");
    expect(placed.data.order.lines[0]).toMatchObject({ price: 2980, amount: 5960 });
    // a phone still showing the price before the sale: refused, with what it is now
    const behind = await place(at, [["五常大米", 1000]], { phone: "604-555-0177", lines: [{ itemId: rice, qty: 1000, price: 3800 }] });
    expect(said(behind)).toBe("409 price");
    expect((behind.data as unknown as ApiError).prices).toEqual([{ id: rice, price: 2980 }]);
    // an end before its start isn't a sale
    const doc = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data;
    const strip = <T extends { used?: boolean; sold?: number }>({ used, sold, ...rest }: T) => rest;
    const body = { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items: doc.items.map(strip), points: doc.points.map(strip), rules: doc.rules.map(strip), deals: doc.deals };
    expect(said(await post(`/my/offers/${at.id}/doc`, { ...body, items: body.items.map((item, n) => (n === 0 ? { ...item, sale: { ...on, until: on.from } } : item)) }, { session: SESSION.leader }))).toBe("400 item");
    expect(said(await post<MyOfferDoc>(`/my/offers/${at.id}/doc`, { ...body, items: body.items.map((item, n) => (n === 0 ? { ...item, sale: null } : item)) }, { session: SESSION.leader }))).toBe("ok");
    expect((await page(at)).items[0]).toMatchObject({ price: 3800, compareAt: null, sale: null });
  });
});

describe("多件优惠 (every so-many-th one cheaper)", () => {
  it("is kept with its good, shown wherever buyers see it, taken off an order before 满减, and kept with the order; one changed since is refused", async () => {
    const now = Date.now();
    // (the eggs: 第二件半价; the lamb by the pound: none, whatever was sent)
    const items = offerDoc(now + DAY).items.map((item) => (item.name.startsWith("土鸡蛋") ? { ...item, multi: { n: 2, pct: 50 } } : item.unit === "lb" ? { ...item, multi: { n: 2, pct: 50 } } : item));
    const at = await start({ items, deals: [{ kind: "spend", min: 3000, off: 300 }] });
    const eggs = at.item("土鸡蛋");
    expect((await sheets(at)).items.map((item) => item.multi)).toEqual([null, null, null, { n: 2, pct: 50 }, null]);
    expect((await page(at)).items.find((item) => item.id === eggs)?.multi).toEqual({ n: 2, pct: 50 });
    expect((await get<SearchPage>(`/search?q=${encodeURIComponent("土鸡蛋")}`)).data.goods.find((good) => good.id === eggs)?.multi).toEqual({ n: 2, pct: 50 });
    // three boxes: one at half price; then the 满减 on what's left (4,050 − 675 = 3,375 reaches 满 $30)
    const placed = await place(at, [["土鸡蛋", 3000]], { lines: [{ itemId: eggs, qty: 3000, price: 1350, multi: "2:50" }] });
    expect(said(placed)).toBe("ok");
    expect(placed.data.order).toMatchObject({ goods: 4050, off: 975 });
    expect(placed.data.order.deals.map(({ kind, name, cents }) => [kind, name, cents])).toEqual([
      ["multi", "土鸡蛋 30 枚", 675],
      ["spend", "", 300],
    ]);
    // a phone showing no deal on it, where it has one now: refused as a moved price
    const behind = await place(at, [["土鸡蛋", 2000]], { phone: "604-555-0177", lines: [{ itemId: eggs, qty: 2000, price: 1350, multi: "" }] });
    expect(said(behind)).toBe("409 price");
    // taken off it: gone from the page; the order keeps what it got
    const doc = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data;
    const strip = <T extends { used?: boolean; sold?: number }>({ used, sold, ...rest }: T) => rest;
    const body = { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, open: true, items: doc.items.map(strip), points: doc.points.map(strip), rules: doc.rules.map(strip), deals: doc.deals };
    expect(said(await post(`/my/offers/${at.id}/doc`, { ...body, items: body.items.map((item) => (item.id === eggs ? { ...item, multi: { n: 1, pct: 50 } } : item)) }, { session: SESSION.leader }))).toBe("400 item");
    expect(said(await post<MyOfferDoc>(`/my/offers/${at.id}/doc`, { ...body, items: body.items.map((item) => (item.id === eggs ? { ...item, multi: null } : item)) }, { session: SESSION.leader }))).toBe("ok");
    expect((await page(at)).items.find((item) => item.id === eggs)?.multi).toBeNull();
    expect((await sheets(at)).orders.find((order) => order.code === placed.data.order.code)?.deals[0]).toMatchObject({ kind: "multi", name: "土鸡蛋 30 枚", cents: 675 });
  });
});

describe("补货和上新 (what's new at shops a phone kept)", () => {
  it("is a kept shop's goods put up and group buys opened in the last week; older ones, other shops' and closed ones aren't", async () => {
    const at = await start();
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const doc = offerDoc(Date.now() + DAY);
    expect(said(await post(`/my/offers/${store}/doc`, { ...doc, title: "店里的商品", open: true }, { session: SESSION.leader }))).toBe("ok");
    // (the rice was put up a fortnight ago: not new)
    await env.DB.prepare("UPDATE items SET created_at = ? WHERE offer_id = ? AND name LIKE '五常大米%'").bind(Date.now() - 14 * DAY, store).run();
    const other = await start();
    const news = (await post<NewsPage>("/shops/news", { slugs: [at.slug, "no-such-shop", other.slug] })).data;
    expect(news.shops.map((shop) => shop.slug)).toEqual([at.slug, other.slug]);
    const mine = news.shops[0];
    expect(mine).toMatchObject({ name: "大米团（测试）", store, color: "amber", logo: null });
    expect(mine.goods.map((good) => good.name).sort()).toEqual(doc.items.map((item) => item.name).filter((name) => !name.startsWith("五常大米")).sort());
    expect(mine.offers).toEqual([{ id: at.id, title: doc.title, closesAt: expect.any(Number), opensAt: null }]);
    // (the other shop has a group buy and no goods of its own)
    expect(news.shops[1]).toMatchObject({ store: null, goods: [], offers: [{ id: other.id }] });
    // a group buy that has closed isn't news
    expect(said(await post(`/my/offers/${other.id}`, { do: "close" }, { session: SESSION.leader }))).toBe("ok");
    expect((await post<NewsPage>("/shops/news", { slugs: [other.slug] })).data.shops).toEqual([]);
    // asked wrongly
    expect(said(await post("/shops/news", { slugs: "nope" }))).toBe("400 bad");
    expect(said(await post("/shops/news", { slugs: ["BAD SLUG"] }))).toBe("400 bad");
  });
});

describe("a good's pictures", () => {
  it("keep their order after its first, and its page gives them all", async () => {
    const at = await start();
    const doc = offerDoc(Date.now() + DAY);
    const p = (n: number) => String(n).repeat(32).slice(0, 32);
    const items = doc.items.map((item, n) => (n === 0 ? { ...item, photo: p(1), photos: [p(2), p(3)] } : item));
    const saved = await post<MyOfferDoc>(`/my/offers/${at.id}/doc`, { ...doc, items, open: true }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    expect([saved.data.items[0].photo, saved.data.items[0].photos]).toEqual([p(1), [p(2), p(3)]]);
    expect(saved.data.items[1].photos).toEqual([]);
    const shown = (await page(at)).items[0];
    expect([shown.photo, shown.photos]).toEqual([p(1), [p(2), p(3)]]);
  });
});

describe("a buyer coming back", () => {
  it("is marked on the merchant's orders: their earlier orders at the same shop, by phone however it was typed, still standing", async () => {
    const at = await start();
    const first = await place(at, [["五常大米", 1000]], { phone: "604-555-0111" });
    const later = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 3 * DAY), title: "下周的团" }, { session: SESSION.leader });
    const shown = (await get<OfferPage>(`/offers/${later.data.id}`)).data;
    const next = { ...at, id: later.data.id, item: (name: string) => shown.items.find((item) => item.name.startsWith(name))?.id ?? "", point: (name: string) => shown.points.find((point) => point.name.startsWith(name))?.id ?? "" };
    const back = await place(next, [["土鸡蛋", 1000]], { phone: "(604) 555 0111" });
    const fresh = await place(next, [["土鸡蛋", 1000]], { phone: "604-555-0122" });
    expect([first, back, fresh].map(said)).toEqual(["ok", "ok", "ok"]);
    const mine = async () => (await get<MyOfferPage>(`/my/offers/${later.data.id}`, { session: SESSION.leader })).data.repeats;
    expect(await mine()).toEqual({ [back.data.order.code]: 1 });
    // (the first group buy's own orders: nobody had come before)
    expect((await sheets(at)).repeats).toEqual({});
    // an earlier order cancelled doesn't count
    expect(said(await post(`/orders/${first.data.order.code}/cancel`, {}, { tail: "0111" }))).toBe("ok");
    expect(await mine()).toEqual({});
  });
});

describe("T45 parcels and pickup receipts", () => {
  const items = [{ name: "星云测试包", section: "测试", price: 4500, unit: "bag" }];
  async function parcel() {
    const at = await start({ items, rules: [{ kind: "post", label: "邮寄", fee: 1500 }] });
    return (await place(at, [["星云测试包", 1000]], {
      how: "delivery", ruleId: at.rule("邮寄"), address: "45 Fiction St, Victoria BC V8W 1A1",
    })).data.order.code;
  }
  const mine = async (code: string) => (await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data;
  const send = (code: string) => move(code, { do: "track", track: "TEST-45" });

  it("cannot leave tracking behind when the handover fails, and saves a retry only once", async () => {
    const code = await parcel();
    await env.DB.prepare("CREATE TRIGGER fail_sent BEFORE UPDATE OF picked_at ON orders WHEN NEW.picked_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'test handover'); END").run();
    try {
      expect((await send(code)).status).toBeGreaterThanOrEqual(500);
      expect((await mine(code)).order).toMatchObject({ picked: false, track: "" });
    } finally {
      await env.DB.prepare("DROP TRIGGER fail_sent").run();
    }
    const sent = (await send(code)).data.order;
    expect(sent.pickedAt).toEqual(expect.any(Number));
    expect((await send(code)).data.order.rev).toBe(sent.rev);
    expect((await mine(code)).order).toMatchObject({ picked: true, track: "TEST-45" });
  });

  it.each(["shop", "buyer", "fallback"])("times issues and review asks from %s", async (who) => {
    const { reviewsDue } = await import("../src/server/store");
    const { REVIEW_ASK_AFTER_MS } = await import("../src/engine/review");
    const code = await parcel();
    const sent = (await send(code)).data.order.pickedAt!;
    expect(await mine(code)).toMatchObject({ mayIssue: false, mayReview: false });
    const due = async (time: number) => (await reviewsDue(env.DB, time, 100)).some((o) => o.code === code);
    expect(await due(sent + REVIEW_ASK_AFTER_MS)).toBe(false);
    if (who === "shop") expect(said(await move(code, { do: "received" }))).toBe("ok");
    if (who === "buyer") expect(said(await post(`/orders/${code}/received`, {}, { tail: "0134" }))).toBe("ok");
    const got = await mine(code);
    const start = who === "fallback" ? sent + 14 * DAY : got.order.receivedAt!;
    if (who === "fallback") {
      await env.DB.prepare("UPDATE orders SET picked_at = ? WHERE code = ?").bind(sent - 14 * DAY, code).run();
      expect((await mine(code)).mayIssue).toBe(true);
      await env.DB.prepare("UPDATE orders SET picked_at = ? WHERE code = ?").bind(sent, code).run();
    } else expect(got).toMatchObject({ mayIssue: true, mayReview: true });
    expect(await due(start + REVIEW_ASK_AFTER_MS - 1)).toBe(false);
    expect(await due(start + REVIEW_ASK_AFTER_MS)).toBe(true);
  });

  it("only acknowledges a pickup when opened, without push", async () => {
    const at = await start({ items });
    const { code } = (await place(at, [["星云测试包", 1000]])).data.order;
    const here = async (note: string) => (await post<OrderPage>(`/orders/${code}/here`, { note }, { tail: "0134" })).data.order;
    const first = await here("blue");
    await sheets(at);
    expect((await mine(code)).order.hereSeen).toBe(false);
    await move(code, { do: "seen", here: first.here });
    expect((await mine(code)).order.hereSeen).toBe(true);
    expect((await here("green")).hereSeen).toBe(false);
    await move(code, { do: "picked", on: true });
    expect((await mine(code)).order.picked).toBe(true);
  });
});

describe("T50 · Chinese noun endings in home search", () => {
  it("ranks full words before shorter names, and shortens no query in two scripts", async () => {
    const names = ["手工猪肉白菜水饺", "韭菜饺子", "鲜肉包", "豆花", "Dumplings", "Dumpling", "A梨"];
    const at = await start({ items: names.map(name => ({ name, price: 680, unit: "box" })) });
    const find = async (q: string) => {
      const result = await get<SearchPage>(`/search?q=${encodeURIComponent(q)}`);
      return result.data.goods.filter(g => g.offerId === at.id).map(g => g.name);
    };
    expect.soft(await find("  饺子  ")).toEqual(["韭菜饺子", "手工猪肉白菜水饺"]);
    expect.soft(await find("包子")).toEqual(["鲜肉包"]);
    expect.soft(await find("豆花儿")).toEqual(["豆花"]);
    expect.soft(await find("子")).toEqual(["韭菜饺子"]);
    // (one of them is found by more, after them: T230)
    expect.soft(await find("dumplings")).toEqual(["Dumplings", "Dumpling"]);
    expect.soft(await find("A梨子")).toEqual([]);
    // A shop name alone can also match the shorter form.
    const saved = await post(`/my/shops/${at.slug}`, { name: "月湾肉粽", pay: "现金" }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    expect(await find("肉粽子")).toEqual(names);
  });

  it("puts the goods named for what's typed before the rest of a shop named for it", async () => {
    const at = await start({ items: ["葱油饼", "卤牛腱", "韭菜水饺", "Honey garlic ribs", "Ribs, garlic"].map(name => ({ name, price: 680, unit: "box" })) });
    expect(said(await post(`/my/shops/${at.slug}`, { name: "星湾饺子 garlic", pay: "现金" }, { session: SESSION.leader }))).toBe("ok");
    const find = async (q: string) => (await get<SearchPage>(`/search?q=${encodeURIComponent(q)}`)).data.goods.filter(g => g.offerId === at.id).map(g => g.name);
    expect(await find("饺子")).toEqual(["韭菜水饺", "葱油饼", "卤牛腱", "Honey garlic ribs", "Ribs, garlic"]);
    // (two words: a name with both before one with neither)
    expect(await find("garlic ribs")).toEqual(["Honey garlic ribs", "Ribs, garlic"]);
    expect((await find("garlic")).slice(0, 2)).toEqual(["Honey garlic ribs", "Ribs, garlic"]);
  });
});

describe("a shop's own goods (to order any day)", () => {
  it("are one a shop, never close, list no one, show on its page and home, and take orders like a group buy", async () => {
    // (its group buy closes before the other tests' do: home lists the 40 that close soonest)
    const at = await start({ closesAt: Date.now() + 3_600_000 });
    expect(said(await post(`/my/shops/${at.slug}/store`, {}, { session: SESSION.visitor }))).toBe("403 forbidden");
    const made = await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader });
    expect(said(made)).toBe("ok");
    // one a shop: asked again, the same
    expect((await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id).toBe(made.data.id);
    const id = made.data.id;
    const empty = (await get<MyOfferDoc>(`/my/offers/${id}/doc`, { session: SESSION.leader })).data;
    expect(empty.offer).toMatchObject({ kind: "store", status: "draft", closesAt: STORE_CLOSES, roster: "off" });
    // filled in and opened: whatever closing time or list it's sent with, it keeps its own
    const doc = offerDoc(Date.now() + DAY);
    const saved = await post<MyOfferDoc>(`/my/offers/${id}/doc`, { ...doc, title: empty.offer.title, closesAt: Date.now() + DAY, roster: "names", open: true }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    expect(saved.data.offer).toMatchObject({ kind: "store", status: "open", closesAt: STORE_CLOSES, roster: "off" });
    // its page and home show its goods, and not among the group buys
    const shop = (await get<ShopPage>(`/shops/${at.slug}`)).data;
    expect(shop.store?.id).toBe(id);
    expect(shop.store?.goods.map((good) => good.name)).toEqual(doc.items.map((item) => item.name));
    // each with what a tap adds, the least an order takes and the most one buyer can take now
    expect(shop.store?.goods.find((good) => good.name.startsWith("五常大米"))).toMatchObject({ step: 1000, least: 1000, most: 40_000 });
    expect(shop.store?.goods.find((good) => good.name.startsWith("黄小米"))).toMatchObject({ step: 1000, least: 1000, most: 2000 });
    expect(shop.offers.map((offer) => offer.id)).toEqual([at.id]);
    const home = (await get<HomePage>("/home")).data;
    // (the other tests' shops are on home too)
    expect(home.offers.filter((offer) => offer.shop.slug === at.slug).map((offer) => offer.id)).toEqual([at.id]);
    // (home shows goods with a picture only: these have none)
    expect(home.goods.filter((good) => good.shop.slug === at.slug)).toEqual([]);
    // its card says how its goods get to the buyer
    expect(home.shops.find((one) => one.slug === at.slug)?.ways).toEqual({ pickups: 3, areas: ["温哥华（Downtown 除外）", "本拿比", "列治文"], post: false });
    // an order, as on any group buy
    const store = { ...at, id, item: (name: string) => saved.data.items.find((item) => item.name.startsWith(name))?.id ?? "", point: (name: string) => saved.data.points.find((point) => point.name.startsWith(name))?.id ?? "" };
    const placed = await place(store, [["五常大米", 1000]]);
    expect(said(placed)).toBe("ok");
    expect((await get<OfferPage>(`/offers/${id}`)).data.offer).toMatchObject({ kind: "store", state: "open", roster: "off" });
    // its page says how they get to the buyer, each good's part of the list, and its best sellers (two orders at least: src/engine/hot.ts)
    const shelf = (await get<ShopPage>(`/shops/${at.slug}`)).data.store!;
    expect(shelf.points.map((point) => [point.name, point.hours])).toEqual(saved.data.points.map((point) => [point.name, point.hours]));
    expect(shelf.rules.map((rule) => [rule.kind, rule.label, rule.fee, rule.freeFrom])).toEqual(saved.data.rules.map((rule) => [rule.kind, rule.label, rule.fee, rule.freeFrom]));
    expect(shelf.goods.map((good) => good.section)).toEqual(doc.items.map((item) => item.section));
    expect(shelf.goods.filter((good) => good.hot)).toEqual([]);
    expect(said(await place(store, [["五常大米", 2000], ["土鸡蛋", 1000]], { phone: "604-555-0177" }))).toBe("ok");
    const cancelled = await place(store, [["土鸡蛋", 1000]], { phone: "604-555-0188" });
    expect(said(await post(`/orders/${cancelled.data.order.code}/cancel`, {}, { tail: "0188" }))).toBe("ok");
    // (a cancelled order doesn't count)
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.store!.goods.filter((good) => good.hot).map((good) => [good.name, good.hot])).toEqual([["五常大米 10kg", 1]]);
    // paused, it leaves the shop's page
    expect(said(await post(`/my/offers/${id}`, { do: "close" }, { session: SESSION.leader }))).toBe("ok");
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.store).toBe(null);
  });
});

describe("who may do what", () => {
  it("shows a group buy's orders only to those who run its shop, and to the site's owner", async () => {
    const at = await start();
    await place(at, [["五常大米", 1000]]);
    expect(said(await get(`/my/offers/${at.id}`))).toBe("401 signin");
    expect(said(await get(`/my/offers/${at.id}`, { session: "not a session" }))).toBe("401 signin");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.nobody }))).toBe("401 signin");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.down }))).toBe("503 down");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.leader }))).toBe("ok");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.owner }))).toBe("ok");
    expect(said(await get("/my/offers/zzzz9999", { session: SESSION.leader }))).toBe("404 notfound");
  });

  it("lets only them start a group buy, open or close it, and mark its orders", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    expect(said(await post(`/my/shops/${at.slug}/offers`, offerDoc(Date.now() + DAY), { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await post(`/my/offers/${at.id}`, { do: "close" }, { session: SESSION.visitor }))).toBe("403 forbidden");
    // (an order that isn't theirs and one that doesn't exist look the same)
    expect(said(await move(code, { do: "paid", on: true }, SESSION.visitor))).toBe("404 notfound");
    expect(said(await post(`/my/orders/${code}`, { do: "paid", on: true }))).toBe("401 signin");
    expect(said(await move(code, { do: "paid", on: true }, SESSION.owner))).toBe("ok");
    expect((await sheets(at)).offer.status).toBe("open");
  });

  it("lets only the site's owner set shops up, and a change of hands takes the old hands off", async () => {
    const at = await start();
    const shop = { action: "update", slug: at.slug, name: "大米团（换人）", members: ["visitor@example.com"] };
    expect(said(await post("/admin/shops", shop))).toBe("401 signin");
    expect(said(await post("/admin/shops", shop, { session: SESSION.leader }))).toBe("403 forbidden");
    expect(said(await post("/admin/shops", { ...shop, slug: "Not A Slug" }, { session: SESSION.owner }))).toBe("400 slug");
    expect(said(await post("/admin/shops", { ...shop, members: [] }, { session: SESSION.owner }))).toBe("400 members");
    expect(said(await post("/admin/shops", shop, { session: SESSION.owner }))).toBe("ok");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.leader }))).toBe("403 forbidden");
    expect((await get<MyOfferPage>(`/my/offers/${at.id}`, { session: SESSION.visitor })).data.shop.name).toBe("大米团（换人）");
    expect(said(await get("/admin/shops", { session: SESSION.owner }))).toBe("404 notfound");
  });

  it("shows a merchant their shops and group buys, with what's come in", async () => {
    const before = Date.now();
    const at = await start();
    const after = Date.now();
    await place(at, [["五常大米", 2000]]);
    const code = (await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0177" })).data.order.code;
    await place(at, [["土鸡蛋", 1000]], { phone: "604-555-0188" });
    await move(code, { do: "confirm" });
    await post(`/orders/${code}/cancel`, {}, { tail: "0177" });

    const home = (await get<MyHome>("/my", { session: SESSION.leader })).data;
    expect(home.me).toEqual({ name: "团长", email: "leader@example.com", owner: false });
    const shop = home.shops.find((s) => s.slug === at.slug)!;
    expect(shop).toMatchObject({ name: "大米团（测试）", kind: "leader", status: "live", listed: true, look: { color: "amber", logo: null, cover: null } });
    expect(shop.since).toBeGreaterThanOrEqual(before);
    expect(shop.since).toBeLessThanOrEqual(after);
    expect(shop.offers).toEqual([{ id: at.id, kind: "group", title: "本周大米团 · 周五到货", status: "open", closesAt: expect.any(Number), opensAt: null, orders: 2, fresh: 2, issues: 0, total: 7600 + 1350, unweighed: 0, orderable: true, photo: null, goods: expect.any(Number) }]);
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    expect(said(await post(`/my/shops/${at.slug}`, { ...mine.shop, listed: false }, { session: SESSION.leader }))).toBe("ok");
    expect((await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((s) => s.slug === at.slug)?.listed).toBe(false);

    // someone with an account and no shop here sees none of it
    expect((await get<MyHome>("/my", { session: SESSION.visitor })).data.shops.some((s) => s.slug === at.slug)).toBe(false);
    const owner = (await get<MyHome>("/my", { session: SESSION.owner })).data;
    expect(owner.me.owner).toBe(true);
    expect(owner.shops.some((s) => s.slug === at.slug)).toBe(true);
    expect(said(await get("/my"))).toBe("401 signin");
  });

  it("asks the rooms server once, and remembers the answer for five minutes under the session's fingerprint", async () => {
    await get("/my", { session: SESSION.leader });
    const kept = await caches.default.match(whoKey(await sha256(SESSION.leader)));
    expect(kept?.headers.get("cache-control")).toBe("max-age=300");
    expect(await kept?.json()).toEqual({ id: "uleader1", email: "leader@example.com", name: "团长", owner: false });
    // a session that is nobody's is never remembered
    await get("/my", { session: SESSION.nobody });
    expect(await caches.default.match(whoKey(await sha256(SESSION.nobody)))).toBeUndefined();
  });

  it("stops asking about sign-ins from a network that keeps sending made-up ones", async () => {
    const at = await start();
    const prober = "198.51.100.9";
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.leader, from: prober }))).toBe("ok");
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, 59)")
      .bind(`signin:${await networkOf(new Request("https://changle.ca/", { headers: { "cf-connecting-ip": prober } }))}`, vancouverDay(Date.now()))
      .run();
    expect(said(await get("/my", { session: "made-up-session-0000000001", from: prober }))).toBe("401 signin"); // the 60th
    expect(said(await get("/my", { session: "made-up-session-0000000002", from: prober }))).toBe("429 limit");
    // someone already signed in on that network carries on
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.leader, from: prober }))).toBe("ok");
  });
});

describe("a merchant's marks", () => {
  it("writes a delivery's tracking number, one line no longer than allowed, which its buyer sees; and takes it off", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 2000]], { how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd, Richmond" })).data.order.code;
    const written = await move(code, { do: "track", track: "  加拿大邮政\n7012 3456 7890 1234 " });
    expect(said(written)).toBe("ok");
    expect(written.data.order.track).toBe("加拿大邮政 7012 3456 7890 1234");
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data.order.track).toBe("加拿大邮政 7012 3456 7890 1234");
    expect((await move(code, { do: "track", track: "x".repeat(80) })).data.order.track).toBe("x".repeat(60));
    expect((await move(code, { do: "track", track: "" })).data.order.track).toBe("");
    // a pickup has no tracking number; someone else's order isn't there
    const pickup = (await place(at, [["五常大米", 1000]], { phone: "604-555-0188" })).data.order.code;
    expect(said(await move(pickup, { do: "track", track: "7012" }))).toBe("400 bad");
    expect(said(await move(code, { do: "track", track: "7012" }, SESSION.visitor))).toBe("404 notfound");
  });

  it("confirms, marks paid and handed over, and takes each back", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    const confirmed = await move(code, { do: "confirm" });
    expect(confirmed.data.order).toMatchObject({ status: "confirmed", rev: 1 });
    expect((await move(code, { do: "confirm" })).data.order.rev).toBe(1); // already so: nothing changes
    const paid = (await move(code, { do: "paid", on: true })).data.order;
    expect(paid.paidAt).toBeTypeOf("number");
    expect((await move(code, { do: "paid", on: true })).data.order.paidAt).toBe(paid.paidAt);
    expect((await move(code, { do: "paid", on: false })).data.order.paidAt).toBeNull();
    expect((await move(code, { do: "picked", on: true })).data.order.pickedAt).toBeTypeOf("number");
    expect((await move(code, { do: "picked", on: false })).data.order).toMatchObject({ pickedAt: null, status: "confirmed" });
    expect(said(await move(code, { do: "paid" }))).toBe("400 bad");
    expect(said(await move(code, { do: "refund" }))).toBe("400 bad");
    expect(said(await move("ZZZZZZ", { do: "confirm" }))).toBe("404 notfound");
    expect(said(await move("nope", { do: "confirm" }))).toBe("404 notfound");
  });

  it("cancels an order for the buyer, and nothing more is done to it", async () => {
    const at = await start();
    const code = (await place(at, [["土鸡蛋", 3000]])).data.order.code;
    expect((await move(code, { do: "cancel" })).data.order.status).toBe("cancelled");
    expect((await move(code, { do: "cancel" })).data.order.status).toBe("cancelled");
    expect(await leftOf(at, "土鸡蛋")).toBe(10_000);
    expect(said(await move(code, { do: "confirm" }))).toBe("409 cancelled");
    expect(said(await move(code, { do: "paid", on: true }))).toBe("409 cancelled");
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data.order.status).toBe("cancelled");
    await stockAgrees(at);
  });

  it("writes down what the scale said, and what the order comes to", async () => {
    const at = await start({ rules: [{ label: "列治文", min: 0, fee: 500 }] });
    const lamb = at.item("手切羊肉片");
    const code = (await place(at, [["手切羊肉片", 2000], ["五常大米", 1000]], { how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" })).data.order.code;
    const before = (await sheets(at)).orders[0];
    expect(before).toMatchObject({ goods: 3398 + 3800, fee: 500, final: null });

    const weighed = (await move(code, { do: "weigh", lines: [{ itemId: lamb, actual: 2130 }] })).data.order;
    // 2.13 lb × $16.99 = $36.1887, the rice, and delivery
    expect(weighed).toMatchObject({ goods: 3398 + 3800, final: 3619 + 3800 + 500 });
    expect(weighed.lines.map((l) => [l.name, l.qty, l.actual])).toEqual([["五常大米 10kg", 1000, null], ["手切羊肉片", 2000, 2130]]);
    // not weighed after all
    expect((await move(code, { do: "weigh", lines: [{ itemId: lamb, actual: null }] })).data.order.final).toBeNull();
    // only the weighed things in the order, each once, in whole thousandths
    expect(said(await move(code, { do: "weigh", lines: [{ itemId: at.item("五常大米"), actual: 1000 }] }))).toBe("400 bad");
    expect(said(await move(code, { do: "weigh", lines: [{ itemId: lamb, actual: 2000 }, { itemId: lamb, actual: 2100 }] }))).toBe("400 bad");
    expect(said(await move(code, { do: "weigh", lines: [{ itemId: lamb, actual: 2.13 }] }))).toBe("400 bad");
    expect(said(await move(code, { do: "weigh", lines: [{ itemId: lamb, actual: -1 }] }))).toBe("400 bad");
    expect(said(await move(code, { do: "weigh", lines: [] }))).toBe("400 bad");
    expect((await sheets(at)).summary.unweighed).toBe(1);
  });
});

describe("the shelf under a crowd", () => {
  it("still agrees with the orders after a run of orders, changes and cancellations", async () => {
    const at = await start();
    const phones = ["604-555-0101", "604-555-0102", "604-555-0103", "604-555-0104", "604-555-0105", "604-555-0106"];
    const placed = await Promise.all(phones.map((phone, n) => place(at, [["土鸡蛋", 1000 + (n % 2) * 1000], ["五常大米", 1000], ["手切羊肉片", 1000 + 500 * n]], { phone, name: `买家${n + 1}` })));
    expect(placed.map(said)).toEqual(phones.map(() => "ok"));
    const codes = placed.map((p) => p.data.order.code);
    expect(placed.map((p) => p.data.order.seq).sort()).toEqual([1, 2, 3, 4, 5, 6]);

    // a buyer changing an order while the merchant marks it, another cancelling while theirs is confirmed, two cancels of the same order
    const mixed = await Promise.all([
      post(`/orders/${codes[0]}`, order(at, [["土鸡蛋", 3000]]), { tail: "0101" }),
      move(codes[0], { do: "confirm" }),
      post(`/orders/${codes[1]}/cancel`, {}, { tail: "0102" }),
      move(codes[1], { do: "confirm" }),
      post(`/orders/${codes[2]}/cancel`, {}, { tail: "0103" }),
      move(codes[2], { do: "cancel" }),
      post(`/orders/${codes[3]}`, order(at, [["五常大米", 5000], ["黄小米", 2000]]), { tail: "0104" }),
      post(`/orders/${codes[3]}`, order(at, [["五常大米", 2000]]), { tail: "0104" }),
      place(at, [["土鸡蛋", 2000]], { phone: "604-555-0107" }),
    ]);
    for (const res of mixed) expect(["ok", "409 busy", "409 cancelled", "409 soldout"]).toContain(said(res));
    await stockAgrees(at);

    const mine = await sheets(at);
    const standing = mine.orders.filter((o) => o.status !== "cancelled");
    expect(mine.summary.orders).toBe(standing.length);
    expect(mine.summary.goods).toBe(standing.reduce((sum, o) => sum + o.goods, 0));
    expect(mine.summary.items.reduce((sum, i) => sum + i.amount, 0)).toBe(mine.summary.goods);
    // every order still says what its own lines add up to
    for (const o of mine.orders) expect(o.goods).toBe(o.lines.reduce((sum, l) => sum + Math.round((l.price * l.qty) / 1000), 0));
    const eggs = mine.items.find((i) => i.name.startsWith("土鸡蛋"))!;
    expect(eggs.sold).toBeLessThanOrEqual(eggs.stock!);
    expect((await page(at)).roster.map((r) => r.seq)).toEqual(standing.map((o) => o.seq));
  });
});

describe("T44 · one quote and one document revision", () => {
  async function fixture() {
    const slug = `mint-${makeCode(rand, 8, true)}`;
    const auth = { session: `test-session-t44-${key()}` };
    const who = { id: key(), email: `${slug}@example.com`, name: "薄荷", owner: true };
    await caches.default.put(whoKey(await sha256(auth.session)), Response.json(who, { headers: { "cache-control": "max-age=300" } }));
    expect(said(await post("/admin/shops", { slug, name: "薄荷样品店", contact: "薄荷", pay: "现付", members: [who.email] }, auth))).toBe("ok");
    const id = (await post<Made>(`/my/shops/${slug}/store`, {}, auth)).data.id;
    const path = `/my/offers/${id}/doc`;
    const empty = (await get<MyOfferDoc>(path, auth)).data;
    const sale = { price: 300, from: Date.now() - DAY, until: Date.now() + DAY };
    const items = [{ name: "薄荷叶", unit: "g", price: 400, sale, stock: 10000 }];
    const saved = await post<MyOfferDoc>(path, { ...offerDoc(Date.now() + DAY), title: empty.offer.title, revision: empty.revision, items, open: true }, auth);
    expect(said(saved)).toBe("ok");
    return { path, auth, id, doc: saved.data };
  }

  it("quotes the shelf price on the card and in the structured offer", async () => {
    const { id, doc } = await fixture();
    expect((await get<OfferPage>(`/offers/${id}`)).data.items[0]).toMatchObject({ price: 300, unit: "g" });
    const html = await (await worker.fetch(new Request(`https://changle.ca/tuan/t/${id}/${doc.items[0].id}`), env)).text();
    expect(html).toContain('property="og:description" content="$3.00 / 100 g');
    const product = JSON.parse(/<script type="application\/ld\+json">([^<]*)/.exec(html)![1]);
    expect(product.offers).toMatchObject({ price: "3.00", priceSpecification: { price: "3.00", referenceQuantity: { value: 100, unitCode: "GRM" } } });
    expect(html).not.toContain("LBR");
  });

  it("keeps an intervening order and its sale price through a draft save", async () => {
    const { path, auth, doc, id } = await fixture();
    const placed = await post<OrderPage>(`/offers/${id}/orders`, {
      key: key(), name: "小薄荷", phone: "6045550144", how: "pickup", pickupId: doc.points[0].id,
      lines: [{ itemId: doc.items[0].id, qty: 5000, price: 300 }],
    });
    expect(said(placed)).toBe("ok");
    const body = { ...doc.offer, revision: doc.revision, points: doc.points, rules: doc.rules };
    const saved = await post<MyOfferDoc>(path, { ...body, items: [{ ...doc.items[0], sale: null }] }, auth);
    expect(saved.data.items[0]).toMatchObject({ sold: 5000, stock: 10000, price: 400 });
    const order = await get<OrderPage>(`/orders/${placed.data.order.code}`, { tail: "0144" });
    expect(order.data.order.lines[0]).toMatchObject({ price: 300, amount: 1500 });
  });

  it("commits exactly one complete document when writers race", async () => {
    const { path, auth, doc } = await fixture();
    const attempts = await Promise.all([500, 600].map((price) => post(path, {
      ...doc.offer, revision: doc.revision, title: `薄荷 ${price}`, items: [{ ...doc.items[0], price }], points: doc.points, rules: doc.rules,
    }, auth)));
    expect(attempts.map((res) => res.status).sort()).toEqual([200, 409]);
    const kept = (await get<MyOfferDoc>(path, auth)).data;
    expect(kept.revision).toBe(doc.revision + 1);
    expect(kept.offer.title).toBe(`薄荷 ${kept.items[0].price}`);
  });

  it("rejects the second writer with the changed price and fresh document", async () => {
    const { path, auth, doc } = await fixture();
    const sent = { ...doc.offer, revision: doc.revision, items: doc.items, points: doc.points, rules: doc.rules };
    const saved = await post<MyOfferDoc>(path, { ...sent, items: [{ ...doc.items[0], price: 600 }] }, auth);
    expect(said(saved)).toBe("ok");
    const stale = await post(path, { ...sent, title: "新标题" }, auth);
    expect(stale.status).toBe(409);
    expect(stale.data).toMatchObject({ error: "busy", changes: expect.arrayContaining(["items.price"]), current: { revision: doc.revision + 1, items: [{ price: 600 }] } });
  });
});

describe("the pages", () => {
  /** A page as a phone asks for it: its status, its text, its headers. */
  async function open(path: string, method = "GET", cookie = "") {
    const res = await worker.fetch(new Request(`https://changle.ca${path}`, { method, headers: { "cf-connecting-ip": network, ...(cookie && { cookie }) } }), env);
    return { status: res.status, html: await res.text(), headers: res.headers };
  }
  const titleOf = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1];
  const cardOf = (html: string) => /<meta property="og:title" content="([^"]*)"/.exec(html)?.[1];

  it("brings the opened page's own script and styles, and no other page's (T93)", async () => {
    const at = await start();
    const opened = { "/tuan/": "home", "/tuan/shops": "shops", [`/tuan/t/${at.id}`]: "offer", [`/tuan/t/${at.id}?go=checkout`]: "checkout", [`/tuan/t/${at.id}?go=again`]: "checkout", [`/tuan/t/${at.id}?change=K7M2PQ`]: "checkout", [`/tuan/t/${at.id}?item=nothing`]: "offer", "/tuan/o/k7m2pq": "order", [`/tuan/s/${at.slug}`]: "shop", "/tuan/me": "me", "/tuan/cart": "me", "/tuan/b/K7M2PQ": "book", "/tuan/q/K7M2PQ": "line", "/tuan/c/K7M2PQ": "custom", "/tuan/sell": "sell", "/tuan/privacy": "privacy", "/tuan/nothing/here": "" };
    for (const [path, name] of Object.entries(opened)) {
      const { html } = await open(path);
      const marked = [...html.matchAll(/<(link|script)[^>]* data-for="([^"]*)"[^>]*>/g)];
      expect([path, [...new Set(marked.map((one) => one[2]))]]).toEqual([path, [name]]);
      // (a script of its own, before the app's: it's there by the time the app draws)
      const scripts = [...html.matchAll(/<script type="module"([^>]*) src="([^"]+)"/g)].map((one) => /data-for="(\w+)"/.exec(one[1])?.[1] ?? "app");
      expect([path, scripts]).toEqual([path, name ? [name, "app"] : ["app"]]);
      // where the larger sheets are, for the pages after it
      expect(html).toMatch(/<meta name="usual-styles" content="\/tuan\/assets\/usual-[A-Z0-9]+\.css" \/>/);
      expect(html).toMatch(/<meta name="other-styles" content="\/tuan\/assets\/other-[A-Z0-9]+\.css" \/>/);
    }
    // a merchant's the same (T107), with what every one of them says; all of them wear one stylesheet
    for (const [path, name] of Object.entries({ "/tuan/my": "home", "/tuan/my/orders": "list", "/tuan/my/apply": "apply", [`/tuan/my/t/${at.id}`]: "orders", [`/tuan/my/s/${at.slug}/bookings`]: "bookings" })) {
      const { html } = await open(path);
      expect([path, [...new Set([...html.matchAll(/ data-for="([^"]*)"/g)].map((one) => one[1]))]]).toEqual([path, [name]]);
      expect([path, [...html.matchAll(/<script type="module"([^>]*) src="([^"]+)"/g)].map((one) => /data-for="(\w+)"/.exec(one[1])?.[1] ?? "")]).toEqual([path, ["", name, ""]]);
      expect(html).not.toContain("usual-styles");
    }
  });

  it("says in the page itself that one turns into the next (before its stylesheet has come), the one style its headers let in", async () => {
    for (const path of ["/tuan/", "/tuan/my", "/tuan/sell"]) {
      const { html, headers } = await open(path);
      const styles = [...html.matchAll(/<style>([^<]*)<\/style>/g)].map((one) => one[1]);
      expect(styles).toEqual(["@view-transition{navigation:auto}"]);
      const hash = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(styles[0])))));
      expect(/style-src ([^;]+)/.exec(headers.get("content-security-policy") ?? "")?.[1]).toBe(`'self' 'sha256-${hash}'`);
    }
  });

  it("holds the first frame of a page the phone says it has, and of no other (翻页不闪白, T107)", async () => {
    const at = await start();
    const held = (html: string) => [...html.matchAll(/<script type="module"[^>]*>/g)].map((one) => one[0].includes('blocking="render"'));
    const build = async (path: string) => /<meta name="build" content="([bm][A-Z0-9]{8})"/.exec((await open(path)).html)![1];
    const [b, m] = [await build("/tuan/"), await build("/tuan/my")];
    const shop = `/tuan/s/${at.slug}`;
    // a phone that says nothing, says it of an older version, or of another page: its opening screen is better
    for (const cookie of ["", "tuan-has=bAAAAAAAA.home.shop", `tuan-has=${b}.home`, `tuan-has=${m}.shop`, `tuan-has=${b}.shop<script>`, `x-tuan-has=${b}.shop`]) {
      const { html } = await open(shop, "GET", cookie);
      expect([cookie, held(html)]).toEqual([cookie, [false, false]]);
      expect(html).toMatch(/<link rel="stylesheet" data-for="shop" href="\/tuan\/assets\/shop-/);
    }
    const said = `seen=1; tuan-has=${b}.home.shop.book~${m}.home.bookings; other=2`;
    const mine = await open(shop, "GET", said);
    expect(held(mine.html)).toEqual([true, true]);
    // (in the head, or the browser wouldn't wait; and in the styles the usual pages share, which are there too)
    expect(mine.html.indexOf('blocking="render"')).toBeLessThan(mine.html.indexOf("</head>"));
    expect(mine.html).toMatch(/<link rel="stylesheet" data-for="" href="\/tuan\/assets\/usual-[A-Z0-9]+\.css" \/>/);
    expect((await open("/tuan/b/K7M2PQ", "GET", said)).html).toMatch(/<link rel="stylesheet" data-for="book" href="\/tuan\/assets\/book-/);
    expect(held((await open("/tuan/my", "GET", said)).html)).toEqual([true, true, true]);
    expect(held((await open(`/tuan/my/s/${at.slug}/bookings`, "GET", said)).html)).toEqual([true, true, true]);
    expect(held((await open("/tuan/my/orders", "GET", said)).html)).toEqual([false, false, false]);
    // an answer that isn't a page is left alone
    expect((await open("/tuan/api/home", "GET", said)).html).not.toContain("blocking");
  });

  it("lets a browser keep a page whole to go back to, on a phone that says it can take one, and never read it from its disk (T124)", async () => {
    const at = await start();
    for (const path of ["/tuan/", `/tuan/s/${at.slug}`, "/tuan/sell", "/tuan/my"]) {
      for (const cookie of ["tuan-has=k", "seen=1; tuan-has=bAAAAAAAA.home~k~mAAAAAAAA.home"]) {
        const { headers } = await open(path, "GET", cookie);
        expect([path, headers.get("cache-control"), headers.get("vary")]).toEqual([path, "private, no-cache", "*"]);
      }
      for (const cookie of ["", "k", "tuan-has=bAAAAAAAA.home.k", "tuan-has=kk"]) {
        const { headers } = await open(path, "GET", cookie);
        expect([path, headers.get("cache-control"), headers.get("vary")]).toEqual([path, "no-store", null]);
      }
    }
    // (what's asked for by a page is as it was, and so is a page that isn't there)
    expect((await open("/tuan/api/home", "GET", "tuan-has=k")).headers.get("vary")).toBeNull();
    expect((await open("/tuan/nothing/here", "GET", "tuan-has=k")).headers.get("cache-control")).toBe("no-store");
  });

  it("is one file for home, a group buy, an order and a shop: never kept, nothing foreign runs on it, no search engine lists any but home and a shop that's shown", async () => {
    const at = await start();
    for (const path of ["/tuan/", `/tuan/t/${at.id}`, "/tuan/o/K7M2PQ", "/tuan/o/k7m2pq", `/tuan/s/${at.slug}`, "/tuan/my", "/tuan/my/", "/tuan/my/owner/weekly", `/tuan/my/t/${at.id}`, `/tuan/my/s/${at.slug}`]) {
      const res = await open(path);
      expect([path, res.status]).toEqual([path, 200]);
      expect(res.headers.get("content-type")).toMatch(/^text\/html/);
      expect(res.html).toContain('<main id="app"></main>');
      expect(res.html).toMatch(/<script type="module" src="\/tuan\/assets\/app-[A-Z0-9]+\.js"><\/script>/);
      expect(res.html).toMatch(/<link rel="modulepreload" href="\/tuan\/assets\/chunk-[A-Z0-9]+\.js" \/>/);
      // (a merchant's pages have all the styles; a buyer's, one sheet: this page's own)
      expect(res.html.match(/<link rel="stylesheet"/g)).toHaveLength(1);
      expect(res.html).toMatch(path.startsWith("/tuan/my") ? /<link rel="stylesheet" href="\/tuan\/assets\/app-[A-Z0-9]+\.css" \/>/ : /<link rel="stylesheet" data-for="(home|offer|order|shop)" href="\/tuan\/assets\/\1-[A-Z0-9]+\.css" \/>/);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect([path, res.headers.get("x-robots-tag")]).toEqual([path, path === "/tuan/" || path === `/tuan/s/${at.slug}` ? null : "noindex, nofollow"]);
      expect(res.headers.get("referrer-policy")).toBe("same-origin");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      const csp = res.headers.get("content-security-policy") ?? "";
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
      // (a merchant signs in at the site's own sign-in, the rooms server)
      expect(csp).toContain("connect-src 'self' https://cloudflareinsights.com https://rooms.changle.ca;");
      expect(csp).not.toContain("unsafe");
    }
    // 装修店铺 on a computer has the shop's own page beside it (T97): that one may be framed, by our own site alone
    const framedBy = async (path: string) => /frame-ancestors ([^;]+)/.exec((await open(path)).headers.get("content-security-policy") ?? "")?.[1];
    expect(await Promise.all([`/tuan/s/${at.slug}?mirror`, "/tuan/?mirror", `/tuan/t/${at.id}?mirror`, `/tuan/my/s/${at.slug}?mirror`].map(framedBy))).toEqual(["'self'", "'none'", "'none'", "'none'"]);
    // home is at /tuan/: /tuan, and the preview it was before it went on the site's Tools tab, lead there
    for (const path of ["/tuan", "/tuan/preview", "/tuan/preview/"]) {
      const res = await open(path);
      expect([path, res.status, res.headers.get("location")]).toEqual([path, 301, "https://changle.ca/tuan/"]);
    }
    // a page is only ever read
    expect((await open("/tuan/", "POST")).status).toBe(405);
    expect((await open(`/tuan/t/${at.id}`, "DELETE")).status).toBe(405);
  });

  it("lets search engines find a shop that's shown: its line, its one address and what it is; not one that isn't", async () => {
    const at = await start();
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    const words = { ...mine.shop, kind: "bakery", tagline: "每周现做 <b>&</b>", look: { ...mine.shop.look, phone: "604-555-0199", instagram: "rice.shop" } };
    expect(said(await post(`/my/shops/${at.slug}`, words, { session: SESSION.leader }))).toBe("ok");
    const shop = await open(`/tuan/s/${at.slug}`);
    expect(shop.headers.get("x-robots-tag")).toBeNull();
    expect(/<meta name="description" content="([^"]*)"/.exec(shop.html)?.[1]).toBe("每周现做 &lt;b&gt;&amp;&lt;/b&gt;");
    expect(/<link rel="canonical" href="([^"]*)"/.exec(shop.html)?.[1]).toBe(`https://changle.ca/tuan/s/${at.slug}`);
    // what it is, as data: written so that no "<" can end the script it's in
    const data = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(shop.html)?.[1] ?? "";
    expect(JSON.parse(data)).toEqual({ "@context": "https://schema.org", "@type": "Bakery", name: "大米团（测试）", description: "每周现做 <b>&</b>", url: `https://changle.ca/tuan/s/${at.slug}`, telephone: "+16045550199", sameAs: ["https://instagram.com/rice.shop"], areaServed: "Greater Vancouver" });
    // and on the list search engines read
    const map = async () => (await worker.fetch(new Request("https://changle.ca/tuan/sitemap.xml"), env)).text();
    expect(await map()).toContain(`<loc>https://changle.ca/tuan/s/${at.slug}</loc>`);
    // taken off home, it's taken out of search too
    expect(said(await post(`/my/shops/${at.slug}`, { ...words, listed: false }, { session: SESSION.leader }))).toBe("ok");
    const hidden = await open(`/tuan/s/${at.slug}`);
    expect(hidden.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(hidden.html).not.toContain('rel="canonical"');
    expect(hidden.html).not.toContain("application/ld+json");
    expect(await map()).not.toContain(at.slug);
  });

  it("示例店 aren't for search engines, made up as they are, and a link to one says what it is", async () => {
    const at = await start({}, true);
    const { data: kept } = await post<{ id: string }>(`/my/shops/${at.slug}/store`, undefined, { session: SESSION.leader });
    const saved = await post<MyOfferDoc>(`/my/offers/${kept.id}/doc`, { ...offerDoc(Date.now() + DAY), title: "米铺", open: true }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    const pages = [`/tuan/s/${at.slug}`, `/tuan/t/${kept.id}/${saved.data.items[0].id}`, `/tuan/t/${at.id}`];
    for (const page of pages) {
      const { headers, html } = await open(page);
      expect([page, headers.get("x-robots-tag")]).toEqual([page, "noindex, nofollow"]);
      expect(html).not.toContain("application/ld+json");
      expect(titleOf(html)).toContain("（示例店 Example shop） · 温村好物 Van Finds");
    }
    const map = await (await worker.fetch(new Request("https://changle.ca/tuan/sitemap.xml"), env)).text();
    expect(map).not.toContain(at.slug);
    expect(map).not.toContain(kept.id);
  });

  it("开店: a page search engines may list, with its title, its line and a picture for a link sent on; on their list too", async () => {
    const sell = await open("/tuan/sell");
    expect(sell.status).toBe(200);
    expect(sell.headers.get("x-robots-tag")).toBeNull();
    expect(/<title>([^<]*)<\/title>/.exec(sell.html)?.[1]).toBe("开一家自己的小店 Open a shop of your own · 温村好物 Van Finds");
    expect(cardOf(sell.html)).toBe("开一家自己的小店 Open a shop of your own · 温村好物 Van Finds");
    expect(/<meta property="og:image" content="([^"]*)"/.exec(sell.html)?.[1]).toBe("https://changle.ca/tuan/share/sell.jpg");
    expect(/<meta name="description" content="([^"]*)"/.exec(sell.html)?.[1]).toMatch(/^私厨、烘焙、手作、团购：.*不抽成，现在开店免费。Home kitchens/);
    expect(/<link rel="canonical" href="([^"]*)"/.exec(sell.html)?.[1]).toBe("https://changle.ca/tuan/sell");
    const data = JSON.parse(/<script type="application\/ld\+json">([^<]*)<\/script>/.exec(sell.html)?.[1] ?? "{}");
    expect(data).toMatchObject({ "@type": "WebPage", url: "https://changle.ca/tuan/sell" });
    // its picture is a plain file, there to show
    const picture = await env.ASSETS.fetch(new Request("https://changle.ca/tuan/share/sell.jpg"));
    expect([picture.status, picture.headers.get("content-type")]).toEqual([200, "image/jpeg"]);
    const map = await (await worker.fetch(new Request("https://changle.ca/tuan/sitemap.xml"), env)).text();
    expect(map).toContain("<loc>https://changle.ca/tuan/sell</loc>");
    // (only /tuan/sell: nothing under it)
    expect((await open("/tuan/sell/more")).status).toBe(404);
  });

  it("台球厅的页 (T94): listed the same way, with its own title, line and picture", async () => {
    const hall = await open("/tuan/hall");
    expect([hall.status, hall.headers.get("x-robots-tag")]).toEqual([200, null]);
    expect(cardOf(hall.html)).toBe("台球厅、KTV、美甲的预约和开台 Bookings for halls, karaoke and salons · 温村好物 Van Finds");
    expect(/<meta property="og:image" content="([^"]*)"/.exec(hall.html)?.[1]).toBe("https://changle.ca/tuan/share/hall.jpg");
    expect(/<meta name="description" content="([^"]*)"/.exec(hall.html)?.[1]).toMatch(/^客人在手机上看空位.*不抽成。People see what/);
    expect(/<link rel="canonical" href="([^"]*)"/.exec(hall.html)?.[1]).toBe("https://changle.ca/tuan/hall");
    const picture = await env.ASSETS.fetch(new Request("https://changle.ca/tuan/share/hall.jpg"));
    expect([picture.status, picture.headers.get("content-type")]).toEqual([200, "image/jpeg"]);
    expect(await (await worker.fetch(new Request("https://changle.ca/tuan/sitemap.xml"), env)).text()).toContain("<loc>https://changle.ca/tuan/hall</loc>");
    expect((await open("/tuan/hall/more")).status).toBe(404);
  });

  it("names a group buy's page for the group buy and its shop, as text", async () => {
    const at = await start();
    const res = await open(`/tuan/t/${at.id}`);
    expect(titleOf(res.html)).toBe("本周大米团 · 周五到货 · 大米团（测试） · 温村好物 Van Finds");
    expect(cardOf(res.html)).toBe("本周大米团 · 周五到货 · 大米团（测试） · 温村好物 Van Finds");
    // home keeps its own name
    expect(titleOf((await open("/tuan/")).html)).toBe("温村好物 · 大温小店的好东西 · Van Finds");

    // whatever a merchant types is text on the page, never markup
    const odd = await start({ title: `<script>alert(1)</script> "米" & 面` });
    const page = await open(`/tuan/t/${odd.id}`);
    expect(page.html).not.toContain("<script>alert(1)</script>");
    expect(titleOf(page.html)).toBe("&lt;script&gt;alert(1)&lt;/script&gt; \"米\" &amp; 面 · 大米团（测试） · 温村好物 Van Finds");
    expect(cardOf(page.html)).toBe("&lt;script&gt;alert(1)&lt;/script&gt; &quot;米&quot; &amp; 面 · 大米团（测试） · 温村好物 Van Finds");
  });

  it("carries what home, a group buy, a good's and a shop's page show, as the API gives it, so they're drawn at once; an order's and a merchant's carry nothing", async () => {
    const at = await start();
    const bootOf = (html: string): { path: string; data: Record<string, unknown> } | null => {
      const sent = /<script id="boot" type="application\/json">([^<]*)<\/script>/.exec(html)?.[1];
      return sent ? JSON.parse(sent) : null;
    };
    const same = (sent: { path: string; data: Record<string, unknown> } | null, path: string, api: Record<string, unknown>) => {
      expect(sent?.path).toBe(path);
      expect({ ...sent?.data, now: 0 }).toEqual({ ...api, now: 0 });
    };
    same(bootOf((await open(`/tuan/t/${at.id}`)).html), `/offers/${at.id}`, (await get<OfferPage>(`/offers/${at.id}`)).data as unknown as Record<string, unknown>);
    same(bootOf((await open(`/tuan/t/${at.id}/${at.item("五常大米")}`)).html), `/offers/${at.id}`, (await get<OfferPage>(`/offers/${at.id}`)).data as unknown as Record<string, unknown>);
    same(bootOf((await open(`/tuan/s/${at.slug}`)).html), `/shops/${at.slug}`, (await get<ShopPage>(`/shops/${at.slug}`)).data as unknown as Record<string, unknown>);
    same(bootOf((await open("/tuan/")).html), "/home", (await get<HomePage>("/home")).data as unknown as Record<string, unknown>);
    for (const path of ["/tuan/o/K7M2PQ", "/tuan/my", `/tuan/my/t/${at.id}`, "/tuan/me", "/tuan/cart"]) expect([path, bootOf((await open(path)).html)]).toEqual([path, null]);
  });

  it("gives each good a page of its own: named for it and its shop, its price and words on its card; search engines find a shown shop's own goods, not a group buy's", async () => {
    const line = (html: string) => /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1];
    const at = await start();
    const rice = at.item("五常大米");
    const page = await open(`/tuan/t/${at.id}/${rice}`);
    expect(page.status).toBe(200);
    expect(page.html).toContain('<main id="app"></main>');
    expect(titleOf(page.html)).toBe("五常大米 10kg · 大米团（测试） · 温村好物 Van Finds");
    expect(cardOf(page.html)).toBe("五常大米 10kg · 大米团（测试） · 温村好物 Van Finds");
    expect(line(page.html)).toBe("$38.00 · 当季新米");
    expect(line((await open(`/tuan/t/${at.id}/${at.item("手切羊肉片")}`)).html)).toBe("$16.99 / lb · 按磅称重");
    // a group buy's goods are for the people it's sent to
    expect(page.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(page.html).not.toContain("application/ld+json");
    // one that isn't there; one in another group buy
    const other = await start();
    for (const path of [`/tuan/t/${at.id}/zzzzzzzzzz`, `/tuan/t/${other.id}/${rice}`, `/tuan/t/${at.id}/${rice}/more`]) expect([path, (await open(path)).status]).toEqual([path, 404]);

    // a shown shop's own goods: found, with what they are as data, and on the list search engines read
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, { session: SESSION.leader })).data.offer.title;
    const doc = offerDoc(Date.now() + DAY);
    const items = [{ section: "首饰", name: "淡水珍珠项链", variant: "40cm", detail: "手工串珠", price: 5800, compareAt: 6800, unit: "each" }, { section: "首饰", name: "淡水珍珠项链", variant: "45cm", price: 6200, unit: "each", stock: 0 }, ...doc.items];
    const saved = await post<MyOfferDoc>(`/my/offers/${store}/doc`, { ...doc, items, title, open: true }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    const [first, second] = saved.data.items;
    const good = await open(`/tuan/t/${store}/${second.id}`);
    expect(good.headers.get("x-robots-tag")).toBeNull();
    // (a good with options is one good: its first option's page is its one address)
    expect(/<link rel="canonical" href="([^"]*)"/.exec(good.html)?.[1]).toBe(`https://changle.ca/tuan/t/${store}/${first.id}`);
    const data = JSON.parse(/<script type="application\/ld\+json">([^<]*)<\/script>/.exec(good.html)?.[1] ?? "{}");
    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "淡水珍珠项链 · 45cm",
      url: `https://changle.ca/tuan/t/${store}/${first.id}`,
      brand: { "@type": "Brand", name: "大米团（测试）" },
      offers: { "@type": "Offer", url: `https://changle.ca/tuan/t/${store}/${first.id}`, price: "62.00", priceCurrency: "CAD", availability: "https://schema.org/OutOfStock", seller: { "@type": "Organization", name: "大米团（测试）" } },
    });
    const lamb = JSON.parse(/<script type="application\/ld\+json">([^<]*)<\/script>/.exec((await open(`/tuan/t/${store}/${saved.data.items.find((item) => item.name === "手切羊肉片")!.id}`)).html)?.[1] ?? "{}");
    expect(lamb.offers).toMatchObject({ price: "16.99", availability: "https://schema.org/InStock", priceSpecification: { "@type": "UnitPriceSpecification", price: "16.99", priceCurrency: "CAD", unitCode: "LBR" } });
    const map = await (await worker.fetch(new Request("https://changle.ca/tuan/sitemap.xml"), env)).text();
    expect(map).toContain(`<loc>https://changle.ca/tuan/t/${store}/${first.id}</loc>`);
    expect(map).not.toContain(second.id);
    expect(map).not.toContain(`/tuan/t/${at.id}/`);
  });

  it("gives a group buy's card its first goods, and its first picture where it has one", async () => {
    const said = (html: string) => /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1];
    const pictureOf = (html: string) => /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1];
    const at = await start();
    const plain = await open(`/tuan/t/${at.id}`);
    expect(said(plain.html)).toBe("五常大米 10kg、东北珍珠米 15lb、黄小米 2lb、土鸡蛋 30 枚、手切羊肉片");
    expect(pictureOf(plain.html)).toBeUndefined();
    // home keeps its own words
    expect(said((await open("/tuan/")).html)).toMatch(/^大温哥华的小店都在这里/);

    // more than six goods: six and "…"; the first picture, wherever it is; a name as text
    const form = new FormData();
    // (a picture of its own: the same bytes as the photo tests' would be kept once, and they count on sending it first)
    const jpeg = Uint8Array.from([...Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0)), 7, 7]);
    form.append("large", new File([jpeg], "large", { type: "image/jpeg" }));
    form.append("small", new File([jpeg], "small", { type: "image/jpeg" }));
    const shop = await start();
    const sent = await worker.fetch(new Request(`https://changle.ca/tuan/api/my/shops/${shop.slug}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, authorization: `Bearer ${SESSION.leader}` }, body: form }), env);
    const { id: photo } = (await sent.json()) as Made;
    const plainDoc = offerDoc(Date.now() + DAY);
    const items = [...plainDoc.items, ...plainDoc.items.map((item) => ({ ...item, name: `${item.name} <b>&</b>` }))].map((item, at) => (at === 3 ? { ...item, photo } : item));
    const made = await post<Made>(`/my/shops/${shop.slug}/offers`, { ...plainDoc, items }, { session: SESSION.leader });
    const full = await open(`/tuan/t/${made.data.id}`);
    expect(said(full.html)).toBe("五常大米 10kg、东北珍珠米 15lb、黄小米 2lb、土鸡蛋 30 枚、手切羊肉片、五常大米 10kg &lt;b&gt;&amp;&lt;/b&gt;…");
    expect(pictureOf(full.html)).toBe(`https://changle.ca/tuan/img/${photo}`);
  });

  it("says 404, with the page that says so, for a group buy that isn't there or isn't public yet", async () => {
    const draft = await start({ open: false });
    for (const path of ["/tuan/t/zzzz9999", `/tuan/t/${draft.id}`, "/tuan/t/short", "/tuan/nothing", "/tuan/o/bad", "/tuan/t", "/tuan/my/t", "/tuan/my/t/short", "/tuan/my/shops", `/tuan/my/t/${draft.id}/more`]) {
      const res = await open(path);
      expect([path, res.status]).toEqual([path, 404]);
      expect(res.html).toContain('<main id="app"></main>');
      expect(titleOf(res.html)).toBe("温村好物 · 大温小店的好东西 · Van Finds");
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    // once it's open, it has its page
    await post(`/my/offers/${draft.id}`, { do: "open" }, { session: SESSION.leader });
    expect((await open(`/tuan/t/${draft.id}`)).status).toBe(200);
  });

  it("opens an order's page the same way whether or not there is such an order", async () => {
    const at = await start();
    const mine = (await place(at, [["五常大米", 1000]])).data.order;
    const real = await open(`/tuan/o/${mine.code}`);
    const none = await open("/tuan/o/ZZZZZZ");
    expect([real.status, none.status]).toEqual([200, 200]);
    expect(real.html).toBe(none.html);
    expect(real.html).not.toContain(mine.code);
  });

  it("gives a merchant's pages to anyone, saying nothing: what they show comes from the API, signed in", async () => {
    const at = await start();
    const mine = (await place(at, [["五常大米", 1000]])).data.order;
    const real = await open(`/tuan/my/t/${at.id}`);
    const none = await open("/tuan/my/t/zzzz9999");
    expect([real.status, none.status]).toEqual([200, 200]);
    expect(real.html).toBe(none.html);
    expect(real.html).not.toContain("本周大米团");
    expect(real.html).not.toContain(mine.code);
    expect(titleOf(real.html)).toBe("温村好物 · 大温小店的好东西 · Van Finds");
    // a shop's page: its name in the title; none for a shop that isn't there
    const shopPage = await open(`/tuan/s/${at.slug}`);
    expect(shopPage.status).toBe(200);
    expect(titleOf(shopPage.html)).toBe("大米团（测试） · 温村好物 Van Finds");
    expect((await open("/tuan/s/no-such-shop")).status).toBe(404);
    expect((await open("/tuan/s/Not%20A%20Shop")).status).toBe(404);
    // changing a group buy, starting one, what a shop says about itself and its customers are the same page again, each
    // with its own script (T107)
    const bare = (html: string) => html.replace(/<(?:link|script)[^>]* data-for="[^"]*"[^>]*>(?:<\/script>)?/g, "").split("\n").filter((line) => line.trim()).join("\n");
    for (const path of [`/tuan/my/t/${at.id}/edit`, "/tuan/my/t/zzzz9999/edit", `/tuan/my/new/${at.slug}`, "/tuan/my/new/no-such-shop", `/tuan/my/s/${at.slug}`, "/tuan/my/s/no-such-shop", `/tuan/my/s/${at.slug}/customers`]) {
      const res = await open(path);
      expect([path, res.status, bare(res.html) === bare(real.html)]).toEqual([path, 200, true]);
    }
    for (const path of [`/tuan/my/t/${at.id}/orders`, "/tuan/my/new", "/tuan/my/new/Not%20A%20Shop", `/tuan/my/new/${at.slug}/more`, `/tuan/my/s/${at.slug}/more`]) expect([path, (await open(path)).status]).toEqual([path, 404]);
    // …and the API still wants the sign-in
    expect(said(await get(`/my/offers/${at.id}`))).toBe("401 signin");
    expect(said(await get(`/my/offers/${at.id}`, { session: SESSION.visitor }))).toBe("403 forbidden");
  });

  it("has no page where a script, a style or a font is missing", async () => {
    const res = await open("/tuan/assets/app-NOTHING.js");
    expect([res.status, res.html]).toEqual([404, "not found"]);
    expect(res.headers.get("content-type")).toMatch(/^text\/plain/);
  });
});

describe("the way in", () => {
  it("answers its own pages and nobody else's", async () => {
    const at = await start();
    const sent = order(at, [["五常大米", 1000]]);
    expect(said(await post(`/offers/${at.id}/orders`, sent, { origin: "https://evil.example" }))).toBe("403 forbidden");
    expect(said(await post(`/offers/${at.id}/orders`, sent, { origin: "null" }))).toBe("403 forbidden");
    expect(said(await post(`/offers/${at.id}/orders`, sent, { origin: "https://changle.ca" }))).toBe("ok");
    expect((await page(at)).orders).toBe(1);
  });

  it("never lets an answer be kept or listed by a search engine", async () => {
    const at = await start();
    for (const res of [await get(`/offers/${at.id}`), await get("/offers/zzzz9999"), await get("/my")]) {
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
    }
  });

  it("answers nothing else", async () => {
    expect(said(await get("/"))).toBe("404 notfound");
    expect(said(await get("/offers"))).toBe("404 notfound");
    expect(said(await get("/offers/NOT-AN-ID"))).toBe("404 notfound");
    expect(said(await call("PUT", "/offers/aaaa2222", { body: {} }))).toBe("404 notfound");
    expect(said(await get("/my/nothing", { session: SESSION.leader }))).toBe("404 notfound");
    for (const path of ["/tuanx/api/my", "/tuanx", "/"]) {
      const res = await worker.fetch(new Request(`https://changle.ca${path}`), env);
      expect([path, res.status, await res.text()]).toEqual([path, 404, "not found"]);
      expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
  });

  it("says so, as JSON, when something breaks", async () => {
    const at = await start();
    const broken = { ...env, DB: { prepare: () => { throw new Error("the database is away"); }, batch: () => { throw new Error("the database is away"); } } } as unknown as Env;
    const res = await worker.fetch(new Request(`https://changle.ca/tuan/api/offers/${at.id}`), broken);
    expect([res.status, await res.json()]).toEqual([500, { error: "failed" }]);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("limits how many orders one network sends in a day", async () => {
    const at = await start();
    const crowd = "198.51.100.11";
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, 299)")
      .bind(`order:${await networkOf(new Request("https://changle.ca/", { headers: { "cf-connecting-ip": crowd } }))}`, vancouverDay(Date.now()))
      .run();
    expect(said(await place(at, [["五常大米", 1000]], {}, { from: crowd }))).toBe("ok"); // the 300th
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0177" }, { from: crowd }))).toBe("429 limit");
    expect(said(await place(at, [["五常大米", 1000]], { phone: "604-555-0177" }))).toBe("ok");
  });
});

describe("telling the merchant by mail", () => {
  const rooms = async <T>(path: string): Promise<T> => (await env.ROOMS.fetch(`https://rooms.test${path}`)).json();
  /** What the mail door sent since last asked. */
  const mails = () => rooms<Notice[]>("/test/mails");
  const door = (is: "open" | "full" | "down") => rooms(`/test/door?is=${is}`);
  /** As if the last mail for this group buy went out this long ago. */
  const ago = (at: Started, ms: number) => env.DB.prepare("UPDATE offers SET mailed_at = ? WHERE id = ?").bind(Date.now() - ms, at.id).run();
  const timer = () => worker.scheduled({} as ScheduledController, env);
  const HALF_HOUR = 30 * 60_000;

  it("mails the first order at once, in both languages, with no phone number in it", async () => {
    const at = await start();
    await mails();
    const placed = await place(at, [["五常大米", 2000], ["土鸡蛋", 1000]], { wechat: "wang_ayi", note: "下午来拿" });
    expect(placed.status).toBe(201);
    const sent = await mails();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ app: "tuan", to: "leader@example.com", lang: "zh", link: `https://changle.ca/tuan/my/t/${at.id}` });
    expect(sent[0].subject).toBe("温村好物 新订单 1 张 · 1 new order · 本周大米团 · 周五到货");
    expect(sent[0].text).toContain("「本周大米团 · 周五到货」新来了 1 张订单，现在一共 1 张。");
    expect(sent[0].text).toContain("第 1 位 王阿姨：五常大米 10kg ×2、土鸡蛋 30 枚 ×1，$89.50，自提 温哥华西区");
    expect(sent[0].text).toContain('1 new order for "本周大米团 · 周五到货", 1 in all.');
    expect(sent[0].text).toContain("No. 1 王阿姨: 五常大米 10kg ×2, 土鸡蛋 30 枚 ×1, $89.50, pickup at 温哥华西区");
    expect(sent[0].text).not.toMatch(/6045550134|0134|wang_ayi|下午来拿/);
    expect(sent[0].subject.length).toBeLessThanOrEqual(120);
    expect(sent[0].text.length).toBeLessThanOrEqual(2000);
  });

  it("tells of reviews: the day's first at once, one mail a shop a day, later ones the next day by the timer; opening them counts as told", async () => {
    const at = await start();
    const shopId = (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(at.slug).first<{ id: string }>())!.id;
    const first = (await place(at, [["五常大米", 1000]], { phone: "604-555-0101" })).data.order.code;
    const second = (await place(at, [["土鸡蛋", 1000]], { name: "李先生", phone: "604-555-0102" })).data.order.code;
    const third = (await place(at, [["土鸡蛋", 1000]], { name: "Amy", phone: "604-555-0103" })).data.order.code;
    for (const code of [first, second, third]) await move(code, { do: "picked", on: true });
    // (the other tests' shops have been told of theirs)
    await env.DB.prepare("UPDATE reviews SET noticed = 1 WHERE shop_id != ?").bind(shopId).run();
    await mails();
    expect(said(await post(`/orders/${first}/review`, { stars: 5, words: "米很香" }, { tail: "0101" }))).toBe("ok");
    const sent = await mails();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ app: "tuan", to: "leader@example.com", lang: "zh", link: `https://changle.ca/tuan/my/shop?shop=${at.slug}&open=reviews` });
    expect(sent[0].subject).toBe("温村好物 新评价 1 条 · 1 new review · 大米团（测试）");
    expect(sent[0].text).toContain("「大米团（测试）」有 1 条新评价。");
    expect(sent[0].text).toContain("★★★★★ 王*姨：米很香（买了：五常大米 10kg）");
    expect(sent[0].text).toContain("★★★★★ 王*姨: 米很香 (bought: 五常大米 10kg)");
    expect(sent[0].text).not.toMatch(/0101|6045550101/);
    // a second the same day waits, timer or not
    expect(said(await post(`/orders/${second}/review`, { stars: 3 }, { tail: "0102" }))).toBe("ok");
    await timer();
    expect(await mails()).toEqual([]);
    // the next day, the timer tells of it
    const nextDay = () => env.DB.prepare("DELETE FROM gates WHERE key = ?").bind(`reviewmail:${shopId}`).run();
    await nextDay();
    await timer();
    const next = await mails();
    expect(next.map((mail) => mail.subject)).toEqual(["温村好物 新评价 1 条 · 1 new review · 大米团（测试）"]);
    expect(next[0].text).toContain("★★★☆☆ 李*生：（没写字）（买了：土鸡蛋 30 枚）");
    await timer();
    expect(await mails()).toEqual([]);
    // one more that day waits; the site's owner looking at it isn't the shop being told, its people looking is
    const waiting = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM reviews WHERE shop_id = ? AND noticed = 0").bind(shopId).first<{ n: number }>())!.n;
    expect(said(await post(`/orders/${third}/review`, { stars: 4 }, { tail: "0103" }))).toBe("ok");
    expect(await mails()).toEqual([]);
    expect(said(await get(`/my/shops/${at.slug}/reviews`, { session: SESSION.owner }))).toBe("ok");
    expect(await waiting()).toBe(1);
    expect(said(await get(`/my/shops/${at.slug}/reviews`, { session: SESSION.leader }))).toBe("ok");
    expect(await waiting()).toBe(0);
    await nextDay();
    await timer();
    expect(await mails()).toEqual([]);
  });

  it("sends a shop that asked for it yesterday's business each morning from 8, once a day; nothing unasked, nothing on a quiet day", async () => {
    const at = await start();
    await place(at, [["五常大米", 2000]]);
    await mails();
    // tomorrow on Vancouver's clock, today's order is yesterday's
    const tomorrow = new Date(Date.parse(`${vancouverDay(Date.now())}T12:00:00Z`) + DAY).toISOString().slice(0, 10);
    const early = vancouverTime(tomorrow, 7, 59);
    const morning = vancouverTime(tomorrow, 9);
    await sendSummaries(env, morning);
    expect(await mails(), "not asked for").toEqual([]);
    // asked for, in the shop's settings (off until then)
    const mine = (await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data;
    expect(mine.summary).toBe(false);
    expect((await post<MyShopPage>(`/my/shops/${at.slug}`, { ...mine.shop, summary: true }, { session: SESSION.leader })).data).toMatchObject({ summary: true, listed: true });
    expect(await sendSummaries(env, early)).toBe("wait");
    expect(await mails()).toEqual([]);
    expect(await sendSummaries(env, morning)).toBe("sent");
    const sent = await mails();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ app: "tuan", to: "leader@example.com", lang: "zh", link: "https://changle.ca/tuan/my" });
    expect(sent[0].subject).toContain("每日小结");
    expect(sent[0].text).toContain("1 单，收入 $76.00。");
    expect(sent[0].text).toContain("要处理：待确认 1 单、未收款 1 单、未交货 1 单。");
    expect(sent[0].text).not.toContain("604");
    // once a day
    await sendSummaries(env, morning + 3_600_000);
    expect(await mails()).toEqual([]);
    // a quiet day (nothing ordered, nothing waiting, nothing low) sends nothing, and is done
    const quiet = await start();
    const theirs = (await get<MyShopPage>(`/my/shops/${quiet.slug}`, { session: SESSION.leader })).data;
    await post(`/my/shops/${quiet.slug}`, { ...theirs.shop, summary: true }, { session: SESSION.leader });
    await env.DB.prepare("UPDATE shops SET summary_day = ? WHERE slug = ?").bind(tomorrow, at.slug).run();
    await sendSummaries(env, morning + 7_200_000);
    expect(await mails()).toEqual([]);
    expect((await env.DB.prepare("SELECT summary_day FROM shops WHERE slug = ?").bind(quiet.slug).first<{ summary_day: string }>())?.summary_day).toBe(tomorrow);
  });

  it("keeps most of the day's mails for orders: reviews stop at 20 mails a day", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0104" })).data.order.code;
    await move(code, { do: "picked", on: true });
    await env.DB.prepare("UPDATE reviews SET noticed = 1").run();
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES ('reviewmails', ?, 20) ON CONFLICT (key, day) DO UPDATE SET used = 20").bind(vancouverDay(Date.now())).run();
    await mails();
    expect(said(await post(`/orders/${code}/review`, { stars: 4 }, { tail: "0104" }))).toBe("ok");
    await timer();
    expect(await mails()).toEqual([]);
    await env.DB.prepare("DELETE FROM gates WHERE key = 'reviewmails'").run();
    await timer();
    expect((await mails()).map((mail) => mail.subject)).toEqual(["温村好物 新评价 1 条 · 1 new review · 大米团（测试）"]);
  });

  it("then waits half an hour, and mails everything since in one", async () => {
    const at = await start();
    await place(at, [["五常大米", 1000]]);
    await mails();
    await place(at, [["手切羊肉片", 1500], ["土鸡蛋", 2000]], { name: "陈太", phone: "236-555-0111", pickupId: at.point("大学区") });
    await place(at, [["五常大米", 1000]], { name: "Leo", phone: "778-555-0199", how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd" });
    expect(await mails()).toEqual([]);

    await ago(at, HALF_HOUR + 1000);
    await place(at, [["土鸡蛋", 1000]], { name: "小林", phone: "604-555-0177" });
    const sent = await mails();
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain("新订单 3 张 · 3 new orders");
    expect(sent[0].text).toContain("新来了 3 张订单，现在一共 4 张。");
    expect(sent[0].text).toContain("第 2 位 陈太：土鸡蛋 30 枚 ×2、手切羊肉片 1.5 lb，预估 $52.49，自提 大学区");
    expect(sent[0].text).toContain("第 3 位 Leo：五常大米 10kg ×1，$43.00，送货 列治文"); // $38 and $5 delivery
    expect(sent[0].text).toContain("No. 3 Leo: 五常大米 10kg ×1, $43.00, delivery to 列治文");
    expect(sent[0].text).toContain("第 4 位 小林");
    expect(sent[0].text).not.toContain("第 1 位");
    expect(sent[0].text).not.toMatch(/No\. 3 Rd|2365550111/);
  });

  it("sends what's waiting when the timer comes round, once", async () => {
    const at = await start();
    await place(at, [["五常大米", 1000]]);
    await place(at, [["五常大米", 1000]], { name: "Leo", phone: "778-555-0199" });
    await mails();
    await timer();
    expect(await mails()).toEqual([]); // the half hour isn't up
    await ago(at, HALF_HOUR);
    await timer();
    const sent = await mails();
    expect(sent.map((m) => m.to)).toEqual(["leader@example.com"]);
    expect(sent[0].text).toContain("新来了 1 张订单，现在一共 2 张。");
    await ago(at, HALF_HOUR);
    await timer();
    expect(await mails()).toEqual([]); // nothing new
  });

  it("doesn't mail orders the merchant has seen on their page, or ones cancelled since", async () => {
    const at = await start();
    await place(at, [["五常大米", 1000]]);
    await place(at, [["五常大米", 1000]], { name: "Leo", phone: "778-555-0199" });
    await sheets(at); // the merchant looks
    const gone = (await place(at, [["五常大米", 1000]], { name: "陈太", phone: "236-555-0111" })).data.order.code;
    await post(`/orders/${gone}/cancel`, {}, { tail: "0111" });
    await mails();
    await ago(at, HALF_HOUR);
    await timer();
    expect(await mails()).toEqual([]);
  });

  it("mails the first two accounts that run the shop", async () => {
    const at = await start();
    await post("/admin/shops", { action: "update", slug: at.slug, name: "大米团（测试）", members: ["visitor@example.com", "leader@example.com", "owner@example.com"] }, { session: SESSION.owner });
    await mails();
    await place(at, [["五常大米", 1000]]);
    expect((await mails()).map((m) => m.to)).toEqual(["visitor@example.com", "leader@example.com"]);
  });

  it("takes the order all the same when the mail can't go out, and tries again later", async () => {
    const at = await start();
    await mails();
    await door("down");
    try {
      expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
      expect(await mails()).toEqual([]);
    } finally {
      await door("open");
    }
    // the half hour wasn't spent on a mail that didn't go
    await timer();
    const sent = await mails();
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain("第 1 位 王阿姨");
  });

  it("stops asking for the day once the allowance is used up", async () => {
    const at = await start();
    const other = await start();
    await mails();
    await door("full");
    try {
      expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
      await door("open");
      // the door would take it now, but it said it was full for today
      expect((await place(other, [["五常大米", 1000]])).status).toBe(201);
      await timer();
      expect(await mails()).toEqual([]);
      // tomorrow (the door's day) they go out
      await env.DB.prepare("DELETE FROM gates WHERE key LIKE 'mailfull:%'").run();
      await timer();
      expect((await mails()).map((m) => m.link).sort()).toEqual([at.id, other.id].map((id) => `https://changle.ca/tuan/my/t/${id}`).sort());
    } finally {
      await door("open");
      await env.DB.prepare("DELETE FROM gates WHERE key LIKE 'mailfull:%'").run();
    }
  });

  it("doesn't keep trying a shop whose accounts the door doesn't mail", async () => {
    const at = await start();
    await post("/admin/shops", { action: "update", slug: at.slug, name: "大米团（测试）", members: ["someone-else@example.com"] }, { session: SESSION.owner });
    await mails();
    await place(at, [["五常大米", 1000]]);
    expect(await mails()).toEqual([]);
    const waiting = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE offer_id = ? AND noticed = 0").bind(at.id).first<{ n: number }>();
    expect(waiting?.n).toBe(0);
  });
});

describe("asking to open a shop", () => {
  const rooms = async <T>(path: string): Promise<T> => (await env.ROOMS.fetch(`https://rooms.test${path}`)).json();
  /** What the mail door sent since last asked. */
  const mails = () => rooms<Notice[]>("/test/mails");
  const asking = (slug: string, more: Record<string, unknown> = {}) => ({
    slug,
    name: "小厨房",
    kind: "kitchen",
    about: "每周三开团，周五取。",
    contact: "微信 kitchen-1",
    pay: "e-Transfer: kitchen@example.com",
    permit: "VCH FP-1234",
    vouch: true,
    note: "在三个群里接龙，大概 80 人",
    declared: DECLARATION,
    ...more,
  });
  const newSlug = () => `ask-${makeCode(rand, 8, true)}`;
  const apply = (session: string, slug: string, more: Record<string, unknown> = {}) => post<Made>("/my/apply", asking(slug, more), { session });
  const home = async (session: string) => (await get<MyHome>("/my", { session })).data;
  const answer = (slug: string, decision: Record<string, unknown>, session: string = SESSION.owner) => post<Made>(`/admin/applications/${slug}`, decision, { session });
  const listed = async (slug: string): Promise<Application | undefined> => (await home(SESSION.owner)).applications?.find((one) => one.shop.slug === slug);
  /** The page itself, as a phone asks for it. */
  const pageOf = async (path: string) => (await worker.fetch(new Request(`https://changle.ca${path}`, { headers: { "cf-connecting-ip": network } }), env)).status;

  it("takes what a shop says about itself, an address of its own, and the declaration ticked", async () => {
    const slug = newSlug();
    expect(said(await post("/my/apply", asking(slug)))).toBe("401 signin");
    expect(said(await apply(SESSION.asker1, slug, { name: " " }))).toBe("400 name");
    expect(said(await apply(SESSION.asker1, slug, { kind: "bank" }))).toBe("400 bad");
    expect(said(await apply(SESSION.asker1, "Not Like This"))).toBe("400 slug");
    expect(said(await apply(SESSION.asker1, slug, { declared: false }))).toBe("400 declare");
    // a wording of the declaration that isn't the one there is now
    expect(said(await apply(SESSION.asker1, slug, { declared: "2020-01-01" }))).toBe("400 declare");
    // an address another shop has
    const at = await start();
    expect(said(await apply(SESSION.asker1, at.slug))).toBe("409 taken");
    // none of it was kept
    expect((await home(SESSION.asker1)).shops).toEqual([]);
    // a page on another site doesn't get to ask
    expect(said(await post("/my/apply", asking(slug), { session: SESSION.asker1, origin: "https://elsewhere.example" }))).toBe("403 forbidden");
  });

  it("makes the shop at once, waiting for the owner: no page, no group buy a buyer can open, and the owner hears of it", async () => {
    await home(SESSION.owner); // the owner was here: where the mail goes
    await mails();
    const slug = newSlug();
    const reach = { wechat: "kitchen-1", phone: "6045550198", email: "shop@example.com" };
    const pays = { ways: ["etransfer"], email: "kitchen@example.com", cardFee: 0 };
    const sent = await apply(SESSION.asker2, slug, { reach, pays, permits: ["health"] });
    expect([sent.status, sent.data.id]).toEqual([201, slug]);

    const mine = await home(SESSION.asker2);
    expect(mine.applications).toBeUndefined();
    expect(mine.shops.map((shop) => [shop.slug, shop.name, shop.status])).toEqual([[slug, "小厨房", "pending"]]);
    expect(mine.shops[0].application).toMatchObject({
      shop: { slug, name: "小厨房", kind: "kitchen", about: "每周三开团，周五取。", contact: "微信 kitchen-1", pay: "e-Transfer: kitchen@example.com", permit: "VCH FP-1234" },
      email: "asker2@example.com",
      note: "在三个群里接龙，大概 80 人",
      state: "waiting",
      reply: "",
    });
    const pending = await get<MyShopPage>(`/my/shops/${slug}`, { session: SESSION.asker2 });
    expect(pending.data.shop).toMatchObject({ look: reach, pays, permits: { kinds: ["health"] } });
    expect(pending.data.shop.permits?.at).toBeGreaterThan(0);
    // no page; a group buy got ready meanwhile, even one set to take orders, is there for nobody
    expect(said(await get(`/shops/${slug}`))).toBe("404 notfound");
    expect(await pageOf(`/tuan/s/${slug}`)).toBe(404);
    const made = await post<Made>(`/my/shops/${slug}/offers`, offerDoc(Date.now() + DAY), { session: SESSION.asker2 });
    expect(made.status).toBe(201);
    expect(said(await get(`/offers/${made.data.id}`))).toBe("404 notfound");
    expect(await pageOf(`/tuan/t/${made.data.id}`)).toBe(404);
    // the merchant sees it as their own
    expect(said(await get(`/my/offers/${made.data.id}`, { session: SESSION.asker2 }))).toBe("ok");
    // (T108: its shelf can be filled meanwhile too, once; the editor knows that the shop's still waiting)
    const shelf = await post<Made>(`/my/shops/${slug}/store`, {}, { session: SESSION.asker2 });
    expect(shelf.status).toBe(200);
    expect((await post<Made>(`/my/shops/${slug}/store`, {}, { session: SESSION.asker2 })).data.id).toBe(shelf.data.id);
    expect((await get<MyOfferDoc>(`/my/offers/${shelf.data.id}/doc`, { session: SESSION.asker2 })).data).toMatchObject({ shop: { status: "pending" }, offer: { kind: "store", status: "draft" } });
    expect(said(await get(`/offers/${shelf.data.id}`))).toBe("404 notfound");
    // (T109: what it said of being paid and reached counts among its first steps)
    expect(mine.shops[0].tells).toEqual({ pay: true, reach: true });

    // the owner: a mail with the shop's name and who asked (what it says stays behind the sign-in), and the asking at the top of their home
    const told = await mails();
    expect(told.map((mail) => [mail.to, mail.subject, mail.link])).toEqual([["owner@example.com", "温村好物 开店申请 · Shop application · 小厨房", "https://changle.ca/tuan/my/owner"]]);
    expect(told[0].text).toContain("新的开店申请：「小厨房」（私厨），申请人 asker2@example.com。");
    expect(told[0].text).toContain('A new shop application: "小厨房" (home kitchen), from asker2@example.com.');
    expect(told[0].text).not.toContain("VCH FP-1234");
    expect(told[0].text).not.toContain("80 人");
    expect(await listed(slug)).toMatchObject({ email: "asker2@example.com", state: "waiting", note: "在三个群里接龙，大概 80 人" });
    // nobody but the owner sees the list
    expect((await home(SESSION.leader)).applications).toBeUndefined();
  });

  it("changes while it waits: its address too, if no other shop has it; the owner isn't told twice", async () => {
    const slug = newSlug();
    const later = newSlug();
    await apply(SESSION.asker3, slug);
    await mails();
    const changed = await apply(SESSION.asker3, later, { name: "小厨房 · 周三团", note: "又多了一个群" });
    expect([changed.status, changed.data.id]).toEqual([200, later]);
    expect((await home(SESSION.asker3)).shops.map((shop) => [shop.slug, shop.name, shop.application?.note])).toEqual([[later, "小厨房 · 周三团", "又多了一个群"]]);
    expect(said(await get(`/my/shops/${slug}`, { session: SESSION.asker3 }))).toBe("404 notfound");
    expect(await mails()).toEqual([]);
    // an address another shop has
    const at = await start();
    expect(said(await apply(SESSION.asker3, at.slug))).toBe("409 taken");
    expect((await home(SESSION.asker3)).shops.map((shop) => shop.slug)).toEqual([later]);
    // and it's still the one shop
    expect(said(await apply(SESSION.asker3, later, { declared: false }))).toBe("400 declare");
  });

  it("is the owner's to answer: sent back with a word on what to change, sent again, let in", async () => {
    await home(SESSION.owner);
    const slug = newSlug();
    await apply(SESSION.asker4, slug);
    const made = await post<Made>(`/my/shops/${slug}/offers`, offerDoc(Date.now() + DAY), { session: SESSION.asker4 });
    await mails();

    // nobody else answers it; sending it back says what to change
    expect(said(await answer(slug, { do: "accept" }, SESSION.asker4))).toBe("403 forbidden");
    expect(said(await answer(slug, { do: "accept" }, SESSION.leader))).toBe("403 forbidden");
    expect(said(await answer(slug, { do: "return", reply: "  " }))).toBe("400 reply");
    expect(said(await answer(slug, { do: "maybe" }))).toBe("400 bad");
    expect(said(await answer("no-such-shop", { do: "accept" }))).toBe("404 notfound");
    // a shop the owner set up by hand didn't ask
    expect(said(await answer((await start()).slug, { do: "accept" }))).toBe("404 notfound");

    expect(said(await answer(slug, { do: "return", reply: "请写上许可号和发证的卫生局。" }))).toBe("ok");
    let told = await mails();
    expect(told.map((mail) => [mail.to, mail.subject])).toEqual([["asker4@example.com", "温村好物 开店申请请改一下 · Please update your application"]]);
    expect(told[0].text).toContain("请写上许可号和发证的卫生局。");
    let asked = (await home(SESSION.asker4)).shops[0].application;
    expect([asked?.state, asked?.reply]).toEqual(["returned", "请写上许可号和发证的卫生局。"]);
    expect((await listed(slug))?.state).toBe("returned");

    // sent again, changed: waiting once more, and the owner hears of it
    expect(said(await apply(SESSION.asker4, slug, { permit: "Vancouver Coastal Health FP-1234" }))).toBe("ok");
    told = await mails();
    expect(told.map((mail) => mail.to)).toEqual(["owner@example.com"]);
    expect(told[0].text).toContain("改过以后又交来的开店申请");
    asked = (await home(SESSION.asker4)).shops[0].application;
    expect([asked?.state, asked?.shop.permit]).toEqual(["waiting", "Vancouver Coastal Health FP-1234"]);

    // let in: the shop opens, with its page, and the group buy it got ready takes orders
    const reviewed = await listed(slug) as Application & { revision: string };
    expect(said(await answer(slug, { do: "accept", revision: reviewed.revision }))).toBe("ok");
    told = await mails();
    expect(told.map((mail) => [mail.to, mail.subject])).toEqual([["asker4@example.com", "温村好物 「小厨房」开通了 · Your shop is open"]]);
    const mine = (await home(SESSION.asker4)).shops[0];
    expect([mine.status, mine.application]).toEqual(["live", undefined]);
    expect(await listed(slug)).toBeUndefined();
    expect((await get<ShopPage>(`/shops/${slug}`)).data.shop.permit).toBe("Vancouver Coastal Health FP-1234");
    expect(await pageOf(`/tuan/s/${slug}`)).toBe(200);
    expect((await get<OfferPage>(`/offers/${made.data.id}`)).data.offer.state).toBe("open");
    // answered: once
    expect(said(await answer(slug, { do: "decline" }))).toBe("409 decided");
    // and the account runs its shop: a second one goes through the owner
    expect(said(await apply(SESSION.asker4, newSlug()))).toBe("409 applied");
    expect(said(await apply(SESSION.leader, newSlug()))).toBe("409 applied");
  });

  it("may be turned down, with or without a word why: the shop stays shut, and that account doesn't ask again", async () => {
    const slug = newSlug();
    await apply(SESSION.asker5, slug);
    await mails();
    expect(said(await answer(slug, { do: "decline", reply: "家里厨房做的熟食，暂时不收。" }))).toBe("ok");
    const told = await mails();
    expect(told.map((mail) => [mail.to, mail.subject])).toEqual([["asker5@example.com", "温村好物 开店申请没有通过 · Application not approved"]]);
    expect(told[0].text).toContain("家里厨房做的熟食，暂时不收。");
    const asked = (await home(SESSION.asker5)).shops[0];
    expect([asked.status, asked.application?.state, asked.application?.reply]).toEqual(["pending", "declined", "家里厨房做的熟食，暂时不收。"]);
    expect(said(await get(`/shops/${slug}`))).toBe("404 notfound");
    expect(said(await apply(SESSION.asker5, newSlug()))).toBe("409 applied");
    expect(said(await answer(slug, { do: "accept" }))).toBe("409 decided");
  });

  it("is counted: so many sends from one network a day, so many new shops in all", async () => {
    const day = vancouverDay(Date.now());
    const crowd = "198.51.100.21";
    const from = `apply:${await networkOf(new Request("https://changle.ca/", { headers: { "cf-connecting-ip": crowd } }))}`;
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, 10) ON CONFLICT (key, day) DO UPDATE SET used = 10").bind(from, day).run();
    expect(said(await post("/my/apply", asking(newSlug()), { session: SESSION.asker6, from: crowd }))).toBe("429 limit");
    // the whole tool's new shops for the day
    const all = await env.DB.prepare("SELECT used FROM gates WHERE key = 'apply:all' AND day = ?").bind(day).first<{ used: number }>();
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES ('apply:all', ?, 30) ON CONFLICT (key, day) DO UPDATE SET used = 30").bind(day).run();
    expect(said(await apply(SESSION.asker6, newSlug()))).toBe("429 limit");
    await env.DB.prepare("UPDATE gates SET used = ? WHERE key = 'apply:all' AND day = ?").bind(all?.used ?? 0, day).run();
    const slug = newSlug();
    expect(said(await apply(SESSION.asker6, slug))).toBe("ok");
    expect((await home(SESSION.asker6)).shops.map((shop) => shop.slug)).toEqual([slug]);
  });
});

describe("pictures of the goods", () => {
  const jpeg = Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0));
  /** A form the way a phone sends one: the large copy and the small one. */
  const copies = (large: Uint8Array, small: Uint8Array = jpeg) => {
    const form = new FormData();
    form.append("large", new File([large], "large", { type: "image/jpeg" }));
    form.append("small", new File([small], "small", { type: "image/jpeg" }));
    return form;
  };
  const send = async (slug: string, body: FormData | string, session: string | null = SESSION.leader) => {
    const res = await worker.fetch(
      new Request(`https://changle.ca/tuan/api/my/shops/${slug}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, ...(session ? { authorization: `Bearer ${session}` } : {}) }, body }),
      env,
    );
    return { status: res.status, data: (await res.json()) as Made & ApiError };
  };
  const img = async (path: string, method = "GET") => worker.fetch(new Request(`https://changle.ca/tuan/img/${path}`, { method }), env);

  it("dress a shop's page: the look is kept as sent, its pictures ones sent here, and what can't be is refused", async () => {
    const at = await start();
    // (a picture of its own: the next test counts on the plain one being new)
    const cover = (await send(at.slug, copies(new Uint8Array([...jpeg, 0])))).data.id;
    const words = { name: "大米团", kind: "bakery", about: "", contact: "", pay: "", permit: "", tagline: "每周现做" };
    const look = { theme: "warm", color: "jade", font: "serif", cover, logo: null, parts: ["about", "buys"], gallery: [cover], hours: "周五 11–6", wechat: "rice_shop", instagram: "@rice.shop", phone: "604-555-0199", email: " Rice@Example.com " };
    const dressed = async () => (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((shop) => shop.slug === at.slug)?.dressed;
    expect(await dressed()).toBe(false);
    const saved = await post<MyShopPage>(`/my/shops/${at.slug}`, { ...words, look }, { session: SESSION.leader });
    expect(saved.data.shop).toMatchObject({ kind: "bakery", tagline: "每周现做" });
    // its first step done: its page has a cover
    expect(await dressed()).toBe(true);
    expect(saved.data.shop.look).toEqual({ ...look, instagram: "rice.shop", phone: "6045550199", email: "rice@example.com" });
    // buyers see it, and the home's card has its cover, logo and color
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.shop.look.theme).toBe("warm");
    // (its card wherever it comes: a shop with more badges comes first, T75)
    expect((await get<HomePage>("/home")).data.shops.find((one) => one.slug === at.slug)).toMatchObject({ kind: "bakery", tagline: "每周现做", cover, logo: null, color: "jade" });
    // and its page's link card, where it's sent on, says its line and shows its cover
    const card = async () => (await worker.fetch(new Request(`https://changle.ca/tuan/s/${at.slug}`, { headers: { "cf-connecting-ip": network } }), env)).text();
    const lineOf = (html: string) => /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1];
    expect(lineOf(await card())).toBe("每周现做");
    expect(/<meta property="og:image" content="([^"]*)"/.exec(await card())?.[1]).toBe(`https://changle.ca/tuan/img/${cover}`);
    // what can't be is refused, and nothing changes
    for (const bad of [{ theme: "neon" }, { color: "#ff0000" }, { parts: ["about", "about"] }, { gallery: Array.from({ length: 10 }, () => cover) }, { wechat: "有 空格" }, { phone: "123" }, { email: "missing-domain" }, { cover: "not-a-photo" }]) {
      expect(said(await post(`/my/shops/${at.slug}`, { ...words, look: { ...look, ...bad } }, { session: SESSION.leader }))).toBe("400 bad");
    }
    // a picture that was never sent
    expect(said(await post(`/my/shops/${at.slug}`, { ...words, look: { ...look, logo: "0".repeat(32) } }, { session: SESSION.leader }))).toBe("400 photo");
    expect((await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data.shop.look.logo).toBe(null);
    // the words alone leave the look as it was
    expect(said(await post(`/my/shops/${at.slug}`, words, { session: SESSION.leader }))).toBe("ok");
    expect((await get<MyShopPage>(`/my/shops/${at.slug}`, { session: SESSION.leader })).data.shop.look).toMatchObject({ theme: "warm", color: "jade" });
    // with no line of its own, its card says the first thing it says about itself
    expect(said(await post(`/my/shops/${at.slug}`, { ...words, tagline: "", about: "\n周五到货。\n每周一团" }, { session: SESSION.leader }))).toBe("ok");
    expect(lineOf(await card())).toBe("周五到货。");
  });

  it("are taken from the shop's own people, two copies of a JPEG or WebP no bigger than allowed, and kept once", async () => {
    const at = await start();
    expect((await send(at.slug, copies(jpeg), null)).status).toBe(401);
    expect((await send(at.slug, copies(jpeg), SESSION.visitor)).status).toBe(403);
    expect((await send("no-such-shop", copies(jpeg))).status).toBe(404);
    // not a form; one copy; not a picture; too big
    expect((await send(at.slug, "{}")).data.error).toBe("photo");
    const one = new FormData();
    one.append("large", new File([jpeg], "large"));
    expect((await send(at.slug, one)).data.error).toBe("photo");
    expect((await send(at.slug, copies(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>")))).data.error).toBe("photo");
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...jpeg]);
    expect((await send(at.slug, copies(png))).data.error).toBe("photo");
    const huge = new Uint8Array(460_000);
    huge.set(jpeg);
    expect((await send(at.slug, copies(huge))).data.error).toBe("photo");
    expect((await send(at.slug, copies(jpeg, huge.subarray(0, 61_000)))).data.error).toBe("photo");

    const sent = await send(at.slug, copies(jpeg));
    expect(sent.status).toBe(201);
    expect(sent.data.id).toMatch(/^[0-9a-f]{32}$/);
    // the same picture again: the same name, nothing new kept
    const again = await send(at.slug, copies(jpeg));
    expect([again.status, again.data.id]).toEqual([200, sent.data.id]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE id = ?").bind(sent.data.id).first<{ n: number }>())?.n).toBe(1);

    // served as it was sent, for good: the large one and the small one
    for (const path of [sent.data.id, `${sent.data.id}/s`]) {
      const res = await img(path);
      expect([path, res.status, res.headers.get("content-type"), res.headers.get("cache-control"), res.headers.get("x-content-type-options")]).toEqual([path, 200, "image/jpeg", "public, max-age=31536000, immutable", "nosniff"]);
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(jpeg);
    }
    // (its medium copy, `/m`, stands in with the large one: see "pictures' medium copy")
    for (const path of ["0123456789abcdef0123456789abcdef", "not-a-name", `${sent.data.id}/x`, `${sent.data.id}/s/x`]) expect([path, (await img(path)).status]).toEqual([path, 404]);
    expect((await img(sent.data.id, "POST")).status).toBe(404);
  });

  it("go with an item by name: buyers get it, the merchant's page keeps it, and a change can take it off", async () => {
    const at = await start();
    // (another picture: the same with a few bytes after its end, which no reader looks at)
    const { id: photo } = (await send(at.slug, copies(Uint8Array.from([...jpeg, 1, 2, 3])))).data;
    expect(photo).toMatch(/^[0-9a-f]{32}$/);
    const plain = offerDoc(Date.now() + DAY);
    const doc = { ...plain, items: plain.items.map((item, at) => (at === 0 ? { ...item, photo } : item)) };
    const made = await post<Made>(`/my/shops/${at.slug}/offers`, doc, { session: SESSION.leader });
    expect(made.status).toBe(201);
    const items = (await get<OfferPage>(`/offers/${made.data.id}`)).data.items;
    expect(items.map((item) => item.photo)).toEqual([photo, null, null, null, null]);
    const mine = (await get<MyOfferDoc>(`/my/offers/${made.data.id}/doc`, { session: SESSION.leader })).data;
    expect(mine.items[0].photo).toBe(photo);
    // a name that isn't one
    const wrong = await post<ApiError>(`/my/shops/${at.slug}/offers`, { ...doc, items: [{ ...doc.items[0], photo: "/etc/passwd" }] }, { session: SESSION.leader });
    expect([wrong.status, wrong.data.error, wrong.data.at]).toEqual([400, "item", 0]);
    // changed: off again
    const { items: sent, offer, points, rules } = mine;
    const changed = await post<Made>(`/my/offers/${made.data.id}/doc`, { title: offer.title, note: offer.note, closesAt: offer.closesAt, roster: offer.roster, items: sent.map(({ used: _used, sold: _sold, ...item }) => ({ ...item, photo: null })), points: points.map(({ used: _used, ...point }) => point), rules: rules.map(({ used: _used, ...rule }) => rule) }, { session: SESSION.leader });
    expect(changed.status).toBe(200);
    expect((await get<OfferPage>(`/offers/${made.data.id}`)).data.items[0].photo).toBeNull();
  });

  it("are counted: so many new ones a day for a shop, so many for the whole tool", async () => {
    const at = await start();
    const day = vancouverDay(Date.now());
    const shop = await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(at.slug).first<{ id: string }>();
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES (?, ?, 150)").bind(`photo:${shop?.id}`, day).run();
    expect((await send(at.slug, copies(jpeg.slice(0, -3)))).data.error).toBe("limit");
    const other = await start();
    const all = await env.DB.prepare("SELECT used FROM gates WHERE key = 'photo:all' AND day = ?").bind(day).first<{ used: number }>();
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES ('photo:all', ?, 300) ON CONFLICT (key, day) DO UPDATE SET used = 300").bind(day).run();
    expect((await send(other.slug, copies(jpeg.slice(0, -4)))).data.error).toBe("limit");
    await env.DB.prepare("UPDATE gates SET used = ? WHERE key = 'photo:all' AND day = ?").bind(all?.used ?? 0, day).run();
    // one already kept costs nothing
    expect((await send(other.slug, copies(jpeg))).status).toBe(200);
  });
});

describe("T32 search beacon", () => {
  it("saves both counts without words in visits", async ({ onTestFinished }) => {
    const device = "d_mintmintmintmint";
    onTestFinished(async () => {
      await env.DB.batch(["events", "search_words"].map(table =>
        env.DB.prepare(`DELETE FROM ${table} WHERE device=?`).bind(device)));
    });
    const events = ["云朵面", "mist@example.invalid"].map(q => ({ kind: "search", page: "home", q, n: 1, helped: 4 }));
    const req = new Request("https://changle.ca/tuan/api/e", {
      method: "POST", headers: { "content-type": "application/json", "user-agent": "Safari", "cf-connecting-ip": network },
      body: JSON.stringify({ device, session: "s_mintmintmintmint", source: "home", lang: "zh", events }),
    });
    expect((await worker.fetch(req, env)).status).toBe(204);
    const visits = (await env.DB.prepare("SELECT * FROM events WHERE device=?").bind(device).all()).results;
    expect(visits).toHaveLength(2);
    for (const row of visits) expect(row).toMatchObject({ q: null, n: 1, helped: 4 });
    expect((await env.DB.prepare("SELECT q, n, helped FROM search_words WHERE device=?").bind(device).all()).results)
      .toEqual([{ q: "云朵面", n: 1, helped: 4 }]);
  });
});

describe("the daily counts", () => {
  it("forget days nobody needs any more", async () => {
    const now = Date.now();
    await env.DB.prepare("INSERT INTO gates (key, day, used) VALUES ('order:old', ?, 7), ('order:yesterday', ?, 7)").bind(vancouverDay(now - 3 * DAY), vancouverDay(now - DAY)).run();
    const at = await start();
    await place(at, [["五常大米", 1000]]); // this network's first order today sweeps
    const left = (await env.DB.prepare("SELECT key FROM gates WHERE key IN ('order:old', 'order:yesterday')").all<{ key: string }>()).results.map((r) => r.key);
    expect(left).toEqual(["order:yesterday"]);
  });
});

interface Pushed {
  endpoint: string;
  headers: Record<string, string>;
  body: string;
}
const pushed = async () => (await (await env.ROOMS.fetch("https://rooms.test/test/pushes")).json()) as Pushed[];
const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const b64u = (data: Uint8Array) => btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const hkdf = async (salt: Uint8Array, ikm: Uint8Array, info: string | Uint8Array, length: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: typeof info === "string" ? new TextEncoder().encode(info) : info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), length * 8));

/** A phone that subscribed: its subscription as its browser would send it, and what it makes of a push to it (RFC 8291, the phone's side). */
async function phone(name: string) {
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const point = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const endpoint = `https://push.test/${name}-${makeCode(rand, 8)}`;
  const sub = { endpoint, keys: { p256dh: b64u(point), auth: b64u(auth) } };
  async function read(push: Pushed): Promise<{ t: string; b: string; u: string; g: string; a?: { action: string; title: string }[]; k?: string }> {
    const body = bytes(push.body);
    const salt = body.slice(0, 16);
    const theirs = body.slice(21, 21 + body[20]);
    const them = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: them } as unknown as SubtleCryptoDeriveKeyAlgorithm, pair.privateKey, 256));
    const info = new Uint8Array([...new TextEncoder().encode("WebPush: info\0"), ...point, ...theirs]);
    const ikm = await hkdf(auth, shared, info, 32);
    const key = await crypto.subtle.importKey("raw", await hkdf(salt, ikm, "Content-Encoding: aes128gcm\0", 16), "AES-GCM", false, ["decrypt"]);
    const padded = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await hkdf(salt, ikm, "Content-Encoding: nonce\0", 12) }, key, body.slice(21 + body[20])));
    return JSON.parse(new TextDecoder().decode(padded.slice(0, padded.lastIndexOf(2))));
  }
  return { endpoint, sub, read };
}
const to = (all: Pushed[], endpoint: string) => all.filter((one) => one.endpoint === endpoint);

describe("T38 private photos and shop offers", () => {
  // These accounts exist only for this suite, including the shop and helper they leave behind.
  async function fixture() {
    const slug = `t38-${makeCode(rand, 8, true)}`;
    const send = async (path: string, role: "owner" | "merchant" | "helper", data?: unknown) => {
      const user = { id: slug + role, email: `${slug}${role}@example.com`, master: role === "owner" };
      return worker.fetch(new Request("https://changle.ca/tuan/api" + path, {
        method: data ? "POST" : "GET", body: JSON.stringify(data),
        headers: { authorization: `Bearer test-session-${user.id}-000000`, "content-type": "application/json", "cf-connecting-ip": network },
      }), { ...env, ROOMS: { fetch: async () => Response.json({ user }) } as unknown as Env["ROOMS"] });
    };
    expect((await send("/admin/shops", "owner", { slug, name: "测试米铺", contact: "测试", pay: "现金", members: [slug + "merchant@example.com"] })).ok).toBe(true);
    const prefix = `/my/shops/${slug}`;
    const made = await send(prefix + "/offers", "merchant", offerDoc(Date.now() + DAY));
    const { id } = await made.json<Made>();
    const offer = (await get<OfferPage>(`/offers/${id}`)).data;
    const buy = async (tail: string) => (await post<OrderPage>(`/offers/${id}/orders`, {
      key: key(), name: "测试", phone: "604555" + tail, how: "pickup", pickupId: offer.points[0].id,
      lines: [{ itemId: offer.items[0].id, qty: 1000 }],
    })).data.order.code;
    return { send, prefix, buy, slug };
  }

  it("checks both copies against the submitted problem and current handle right", async () => {
    const { send, prefix, buy, slug } = await fixture();
    const code = await buy("0138");
    const other = await buy("0139");
    expect((await send(`/my/orders/${code}`, "merchant", { do: "picked", on: true })).ok).toBe(true);
    const jpeg = Uint8Array.from(atob(JPEG_BASE64), c => c.charCodeAt(0));
    const form = new FormData();
    for (const size of ["large", "small"]) form.append(size, new File([jpeg], size));
    const base = `/orders/${code}/issue`;
    const root = "https://changle.ca/tuan";
    const uploaded = await worker.fetch(new Request(root + "/api" + base + "/photos", { method: "POST", headers: { origin: "https://changle.ca", [TAIL_HEADER]: "0138", "cf-connecting-ip": network }, body: form }), env);
    const { id } = await uploaded.json<Made>();
    expect(uploaded.status).toBe(201);
    const read = (path: string, tail = "") => worker.fetch(new Request(root + "/api" + path, { headers: { [TAIL_HEADER]: tail, "cf-connecting-ip": network } }), env);
    const path = base + "/photos/" + id;
    expect((await read(path, "0138")).ok).toBe(false);
    expect(said(await post(base, { kind: "damaged", photos: [id] }, { tail: "0138" }))).toBe("ok");
    const email = slug + "helper@example.com";
    expect((await send(prefix + "/helpers", "merchant", { do: "add", email })).ok).toBe(true);
    expect((await send(path, "helper")).status).toBe(200);
    expect((await send(prefix + "/helpers", "merchant", { do: "rights", email, rights: [] })).ok).toBe(true);
    for (const suffix of ["", "/s"]) {
      const url = path + suffix;
      expect((await worker.fetch(new Request(root + "/img/" + id + suffix), env)).status).toBe(404);
      expect((await read(url)).ok).toBe(false);
      expect((await read(url, "0139")).ok).toBe(false);
      expect((await read(url.replace(code, other), "0139")).ok).toBe(false);
      expect((await send(url, "helper")).status).toBe(403);
      for (const res of [await read(url, "0138"), await send(url, "merchant")]) {
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("private, no-store");
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(jpeg);
      }
    }
    const old = "b".repeat(32);
    await env.PHOTOS.put("p/" + old, jpeg);
    await env.DB.prepare("UPDATE issues SET photos = ? WHERE order_code = ?").bind(JSON.stringify([old]), code).run();
    expect((await read(path, "0138")).ok).toBe(false);
    const legacy = await read(base + "/photos/" + old, "0138");
    expect(legacy.status).toBe(200);
    expect(new Uint8Array(await legacy.arrayBuffer())).toEqual(jpeg);
    expect((await worker.fetch(new Request(root + "/img/" + old), env)).status).toBe(200);
  });

  it("never borrows order consent and stops after withdrawal", async () => {
    const { send, prefix, buy } = await fixture();
    const code = await buy("0138");
    const device = await phone("t38");
    const toggle = (action: string) => post(`/orders/${code}/promo`, { do: action, sub: device.sub, lang: "zh" }, { tail: "0138" });
    expect(said(await post(`/orders/${code}/push`, { do: "on", sub: device.sub, lang: "zh" }, { tail: "0138" }))).toBe("ok");
    const deliver = async () => {
      expect((await send(prefix + "/gifts", "merchant", { who: "all", off: 500, min: 3000, days: 7, note: "测试" })).ok).toBe(true);
      await tellGifts(env, Date.now());
      return to(await pushed(), device.endpoint);
    };
    expect(await deliver()).toHaveLength(0);
    expect(said(await toggle("on"))).toBe("ok");
    const another = await fixture();
    const elsewhere = await another.buy("0138");
    const status = await post<PushState>(`/orders/${elsewhere}/promo`, { do: "check", sub: device.sub }, { tail: "0138" });
    expect(status.data.on).toBe(false);
    expect(await deliver()).toHaveLength(1);
    expect(said(await toggle("off"))).toBe("ok");
    expect(await deliver()).toHaveLength(0);
    expect(await env.DB.prepare("SELECT granted_at, withdrawn_at FROM promo_consent WHERE endpoint = ?").bind(device.endpoint).first()).toEqual({ granted_at: expect.any(Number), withdrawn_at: expect.any(Number) });
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE kind='order' AND endpoint=?").bind(device.endpoint).first("n")).toBe(1);
  });
});

describe("手机推送", () => {
  it("gives the public half of the Worker's key, the same each time", async () => {
    const one = await get<PushKey>("/push");
    expect(one.status).toBe(200);
    expect(one.data.key).toMatch(/^B[A-Za-z0-9_-]{86}$/);
    expect((await get<PushKey>("/push")).data.key).toBe(one.data.key);
  });

  it("a merchant's phone that asked hears of each new order at once, signed and encrypted for it alone, and stops when it asks", async () => {
    const at = await start();
    await pushed();
    const mine = await phone("leader");
    expect(said(await post<PushState>("/my/push", { do: "on", sub: mine.sub, lang: "zh" }))).toBe("401 signin");
    expect((await post<PushState>("/my/push", { do: "on", sub: mine.sub, lang: "zh" }, { session: SESSION.leader })).data).toEqual({ on: true });
    // (an account that runs no shop of these hears nothing of it)
    const elsewhere = await phone("other");
    expect((await post<PushState>("/my/push", { do: "on", sub: elsewhere.sub, lang: "en" }, { session: SESSION.visitor })).status).toBe(200);
    const placed = await place(at, [["五常大米", 1000]]);
    expect(placed.status).toBe(201);
    const all = await pushed();
    expect(to(all, elsewhere.endpoint)).toHaveLength(0);
    const [push] = to(all, mine.endpoint);
    expect(push.headers).toMatchObject({ "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "high" });
    const { key } = (await get<PushKey>("/push")).data;
    expect(push.headers.authorization).toMatch(new RegExp(`^vapid t=[\\w-]+\\.[\\w-]+\\.[\\w-]+, k=${key}$`));
    // (卖出第一单: the shop's very first says so, and opens the merchant's home, where it's cheered)
    expect(await mine.read(push)).toEqual({ t: "卖出第一单啦", b: `#${placed.data.order.seq}`, u: "/tuan/my", g: `order-${placed.data.order.code}`, w: 1, a: [{ action: "confirm", title: "确认订单" }], k: expect.stringMatching(/^[\w-]+\.[\w-]+$/) });
    const next = await place(at, [["五常大米", 1000]]);
    const [again] = to(await pushed(), mine.endpoint);
    expect(await mine.read(again)).toEqual({ t: "新订单", b: `#${next.data.order.seq}`, u: `/tuan/my/t/${at.id}?order=${next.data.order.code}`, g: `order-${next.data.order.code}`, w: 1, a: [{ action: "confirm", title: "确认订单" }], k: expect.stringMatching(/^[\w-]+\.[\w-]+$/) });
    // off: nothing more
    expect((await post<PushState>("/my/push", { do: "off", sub: mine.sub }, { session: SESSION.leader })).data).toEqual({ on: false });
    await place(at, [["五常大米", 1000]]);
    expect(to(await pushed(), mine.endpoint)).toHaveLength(0);
  });

  it("我到了: a pickup's buyer at the pickup point rings its shop's phones, its helpers' too, at once; not again within two minutes unless the line changes; its card and timeline say so", async () => {
    const at = await start();
    expect((await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: "helper@example.com" }, { session: SESSION.leader })).status).toBe(200);
    const lead = await phone("leader");
    const help = await phone("helper");
    expect((await post<PushState>("/my/push", { do: "on", sub: lead.sub, lang: "zh" }, { session: SESSION.leader })).status).toBe(200);
    expect((await post<PushState>("/my/push", { do: "on", sub: help.sub, lang: "en" }, { session: SESSION.helper })).status).toBe(200);
    const placed = await place(at, [["五常大米", 1000]]);
    const { code, seq } = placed.data.order;
    expect(placed.data.order.here).toBeNull();
    const incoming = await help.read(to(await pushed(), help.endpoint)[0]);
    expect(incoming.a).toEqual([{ action: "confirm", title: "Confirm" }]);
    expect(incoming.k).toEqual(expect.any(String));
    // (its phone's last four, as for anything else done to it)
    expect(said(await post(`/orders/${code}/here`, { note: "" }, { tail: "9999" }))).toBe("404 notfound");
    expect(said(await post(`/orders/${code}/here`, "not json", { tail: "0134" }))).toBe("400 bad");
    const here = await post<OrderPage>(`/orders/${code}/here`, { note: "  白色车，\n停在门口  " }, { tail: "0134" });
    expect(here.status).toBe(200);
    expect(here.data.order.here).toEqual(expect.any(Number));
    const all = await pushed();
    const [rung] = to(all, lead.endpoint);
    expect(rung.headers.urgency).toBe("high");
    expect(await lead.read(rung)).toEqual({ t: "顾客到了", b: `#${seq}`, u: `/tuan/my/t/${at.id}?pick=${code}`, g: `here-${code}` });
    expect((await help.read(to(all, help.endpoint)[0])).t).toBe("A buyer is here");
    // pressed again at once with the same line: kept, not rung again; with another line, rung
    expect((await post<OrderPage>(`/orders/${code}/here`, { note: "白色车， 停在门口" }, { tail: "0134" })).status).toBe(200);
    expect(to(await pushed(), lead.endpoint)).toHaveLength(0);
    expect((await post<OrderPage>(`/orders/${code}/here`, { note: "在门口" }, { tail: "0134" })).status).toBe(200);
    expect(to(await pushed(), lead.endpoint)).toHaveLength(1);
    // its card on the shop's page, and its timeline
    const card = (await sheets(at)).orders.find((one) => one.code === code)!;
    expect(card).toMatchObject({ hereAt: expect.any(Number), hereNote: "在门口" });
    const steps = (await get<StepsPage>(`/my/orders/${code}/steps`, { session: SESSION.leader })).data.steps;
    expect(steps.filter((step) => step.kind === "here").map((step) => step.note)).toEqual(["白色车， 停在门口", "在门口"]);
    // handed over: nothing more to say
    expect((await move(code, { do: "picked", on: true })).status).toBe(200);
    expect(said(await post(`/orders/${code}/here`, { note: "" }, { tail: "0134" }))).toBe("409 paid");
    // a delivery has no pickup point to come to
    const sent = await place(at, [["五常大米", 1000]], { name: "Leo", phone: "778 555 0199", how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd, Richmond" });
    expect(said(await post(`/orders/${sent.data.order.code}/here`, { note: "" }, { tail: "0199" }))).toBe("400 bad");
  });

  it("确认订单 on a merchant's notification confirms the order with the pass it carried (its buyer's phone told), says so, and says why not when it can't", async () => {
    const at = await start();
    const mine = await phone("leader");
    expect((await post<PushState>("/my/push", { do: "on", sub: mine.sub, lang: "zh" }, { session: SESSION.leader })).status).toBe(200);
    const buyer = await phone("buyer");
    await pushed();
    const placed = await place(at, [["五常大米", 1000]]);
    const code = placed.data.order.code;
    expect((await post<PushState>(`/orders/${code}/push`, { do: "on", sub: buyer.sub, lang: "zh" }, { tail: "0134" })).status).toBe(200);
    const told = await mine.read(to(await pushed(), mine.endpoint)[0]);
    // (no session: the pass is all it has)
    const pressed = await post<PushActed>("/push/act", { do: "confirm", pass: told.k });
    expect(pressed.status).toBe(200);
    expect(pressed.data).toEqual({ t: "已确认", b: `#${placed.data.order.seq}` });
    expect((await get<OrderPage>(`/orders/${code}`, { tail: "0134" })).data.order.status).toBe("confirmed");
    expect((await Promise.all(to(await pushed(), buyer.endpoint).map(buyer.read))).map((one) => one.t)).toEqual(["商家确认了你的订单"]);
    // (订单动态: confirmed from the notification is kept as that phone's account's doing)
    expect((await get<StepsPage>(`/my/orders/${code}/steps`, { session: SESSION.leader })).data.steps.map((step) => `${step.kind} ${step.name}`.trim())).toEqual(["placed", "confirmed leader@example.com"]);
    // again: already; cancelled: says so
    expect((await post<PushActed>("/push/act", { do: "confirm", pass: told.k })).data.t).toBe("这一单已经确认过了");
    expect(said(await move(code, { do: "cancel" }))).toBe("ok");
    expect((await post<PushActed>("/push/act", { do: "confirm", pass: told.k })).data.t).toBe("这一单已经取消了");
    // a pass changed, or none, or for an account that doesn't run the shop: no
    expect(said(await post("/push/act", { do: "confirm", pass: `${told.k}x` }))).toBe("400 bad");
    expect(said(await post("/push/act", { do: "confirm" }))).toBe("400 bad");
    const stranger = await actPass(await pushKeys(env.DB, Date.now()), { code, email: "stranger@example.com", lang: "zh" }, Date.now());
    expect(said(await post("/push/act", { do: "confirm", pass: stranger }))).toBe("404 notfound");
  });

  it("all of a phone's orders at once (我的): each with its four digits, the wrong ones left out; and off again", async () => {
    const at = await start();
    const one = (await place(at, [["五常大米", 1000]])).data.order.code;
    const two = (await place(at, [["五常大米", 1000]])).data.order.code;
    const mine = await phone("mine");
    const orders = [
      { code: one, tail: "0134" },
      { code: two, tail: "9999" },
    ];
    expect((await post<PushState>("/orders/push", { do: "on", sub: mine.sub, lang: "en", orders })).data).toEqual({ on: true, orders: 1 });
    await pushed();
    expect(said(await move(one, { do: "confirm" }))).toBe("ok");
    expect(said(await move(two, { do: "confirm" }))).toBe("ok");
    expect((await Promise.all(to(await pushed(), mine.endpoint).map(mine.read))).map((push) => `${push.t} ${push.u}`)).toEqual([`Your order is confirmed /tuan/o/${one}`]);
    expect((await post<PushState>("/orders/push", { do: "off", sub: mine.sub, lang: "en", orders })).data).toEqual({ on: false, orders: 1 });
    expect(said(await move(one, { do: "paid", on: true }))).toBe("ok");
    expect(to(await pushed(), mine.endpoint)).toHaveLength(0);
    expect(said(await post("/orders/push", { do: "on", sub: mine.sub, orders: Array.from({ length: 31 }, () => orders[0]) }))).toBe("400 bad");
  });

  it("a batch move (订单批量操作) tells each buyer as its card would", async () => {
    const at = await start();
    const one = (await place(at, [["五常大米", 1000]])).data.order.code;
    const two = (await place(at, [["五常大米", 1000]], { phone: "604-555-0138" })).data.order.code;
    const first = await phone("first");
    const second = await phone("second");
    expect(said(await post("/orders/push", { do: "on", sub: first.sub, lang: "en", orders: [{ code: one, tail: "0134" }] }))).toBe("ok");
    expect(said(await post("/orders/push", { do: "on", sub: second.sub, lang: "en", orders: [{ code: two, tail: "0138" }] }))).toBe("ok");
    await pushed();
    expect((await post<BulkMoved>(`/my/offers/${at.id}/orders`, { do: "confirm", codes: [one, two] }, { session: SESSION.leader })).data).toEqual({ done: 2, passed: 0 });
    const all = await pushed();
    expect((await Promise.all(to(all, first.endpoint).map(first.read))).map((push) => `${push.t} ${push.u}`)).toEqual([`Your order is confirmed /tuan/o/${one}`]);
    expect((await Promise.all(to(all, second.endpoint).map(second.read))).map((push) => `${push.t} ${push.u}`)).toEqual([`Your order is confirmed /tuan/o/${two}`]);
  });

  it("收藏提醒: a phone told of the goods it kept, by the timer: costing less (a sale's price too), back after it couldn't be had; once each, and not after it asks no more", async () => {
    const at = await start();
    const rice = at.item("五常大米");
    const keeper = await phone("keeper");
    const ask = (on: boolean) => post<PushState>("/goods/push", { do: on ? "on" : "off", sub: keeper.sub, lang: "zh", goods: [{ offerId: at.id, itemId: rice }] });
    expect((await ask(true)).data).toEqual({ on: true, goods: 1 });
    expect(said(await post("/goods/push", { do: "on", sub: keeper.sub, goods: [{ offerId: "nope", itemId: rice }] }))).toBe("400 bad");
    await pushed();
    const look = async () => {
      await tellKeepers(env, Date.now());
      return Promise.all(to(await pushed(), keeper.endpoint).map(keeper.read));
    };
    const set = (sql: string, ...values: unknown[]) => env.DB.prepare(sql).bind(...values).run();
    // nothing new: nothing said
    expect(await look()).toEqual([]);
    // cheaper: said once
    await set("UPDATE items SET price = 3200 WHERE id = ?", rice);
    expect(await look()).toEqual([{ t: "你收藏的商品降价了", b: "五常大米 10kg · $32.00（原来 $38.00）· 大米团（测试）", u: `/tuan/t/${at.id}/${rice}`, g: `good-${rice}` }]);
    expect(await look()).toEqual([]);
    // back up, then a sale lower than it was ever told of: said, with the time left
    await set("UPDATE items SET price = 3800, sale_price = 2980, sale_from = ?, sale_until = ? WHERE id = ?", Date.now() - 1000, Date.now() + 24 * 3600 * 1000, rice);
    expect((await look()).map((one) => `${one.t} | ${one.b}`)).toEqual(["你收藏的商品在限时特价 | 五常大米 10kg · $29.80（原价 $38.00）· 还剩 24 小时 · 大米团（测试）"]);
    // sold out: nothing said; back: said
    await set("UPDATE items SET sale_price = NULL, sale_from = NULL, sale_until = NULL, stock = sold WHERE id = ?", rice);
    expect(await look()).toEqual([]);
    await set("UPDATE items SET stock = sold + 20000 WHERE id = ?", rice);
    expect((await look()).map((one) => `${one.t} | ${one.b}`)).toEqual(["你收藏的商品补货了 | 五常大米 10kg · $38.00 · 大米团（测试）"]);
    // asked no more: nothing
    expect((await ask(false)).data).toEqual({ on: false, goods: 1 });
    await set("UPDATE items SET price = 1000 WHERE id = ?", rice);
    expect(await look()).toEqual([]);
    // a good gone from sight lets its phones go
    expect((await ask(true)).data).toEqual({ on: true, goods: 1 });
    await set("UPDATE offers SET status = 'draft' WHERE id = ?", at.id);
    await tellKeepers(env, Date.now());
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE kind = 'good' AND endpoint = ?").bind(keeper.endpoint).first<{ n: number }>())?.n).toBe(0);
  });

  it("到货告诉我 (T126): phones that asked of a sold-out good hear it's back, the first to ask first, as many as there are to have; once, and not twice where the phone keeps it too", async () => {
    const at = await start();
    const rice = at.item("五常大米");
    const phones = await Promise.all(["wait-1", "wait-2", "wait-3"].map(phone));
    const ask = (sub?: unknown) => post<WaitState>(`/offers/${at.id}/goods/${rice}/wait`, { do: "on", lang: "zh", ...(sub ? { sub } : {}) });
    const set = (sql: string, ...values: unknown[]) => env.DB.prepare(sql).bind(...values).run();
    const waiting = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM waits WHERE item_id = ?").bind(rice).first<{ n: number }>())?.n;
    // it can be had: nothing to wait for
    expect((await ask(phones[0].sub)).data).toEqual({ on: false, here: true });
    await set("UPDATE items SET stock = sold WHERE id = ?", rice);
    // the second keeps it too (收藏提醒), and saw it sold out
    expect(said(await post("/goods/push", { do: "on", sub: phones[1].sub, lang: "zh", goods: [{ offerId: at.id, itemId: rice }] }))).toBe("ok");
    const tokens = [];
    for (const [n, one] of phones.entries()) {
      // (the first is noted before its phone has said that it may be told, as the page does; then it's told where)
      const got = (await ask(n ? one.sub : undefined)).data;
      expect(got).toEqual({ on: true, token: expect.stringMatching(/^[0-9a-z]{24}$/) });
      if (!n) expect((await post<WaitState>(`/offers/${at.id}/goods/${rice}/wait`, { do: "on", token: got.token, sub: one.sub, lang: "zh" })).data).toEqual({ on: true, token: got.token });
      tokens.push(got.token!);
      await set("UPDATE waits SET created_at = ? WHERE token = ?", Date.now() - (10 - n) * 60_000, got.token);
    }
    // (asked again: the same phone, once; and one that can't be told counts)
    tokens[2] = (await ask(phones[2].sub)).data.token!;
    expect((await ask()).data.on).toBe(true);
    expect(await waiting()).toBe(4);
    expect(said(await ask({ endpoint: "https://elsewhere.example/x", keys: { p256dh: "a", auth: "b" } }))).toBe("400 bad");
    await pushed();
    const look = async (most = 10) => {
      const told = await tellBack(env, Date.now(), most, undefined);
      const all = await pushed();
      const read = await Promise.all(phones.map((one) => Promise.all(to(all, one.endpoint).map(one.read))));
      expect(read.flat()).toHaveLength(told);
      return read.map((messages) => messages.map((one) => `${one.t} | ${one.b} | ${one.u}`));
    };
    expect(await look()).toEqual([[], [], []]);
    // two of it are back: the first two hear, and the one that can't be told waits no more
    const word = `你等的商品到货了 | 五常大米 10kg · $38.00 · 大米团（测试） | /tuan/t/${at.id}/${rice}`;
    await set("UPDATE items SET stock = sold + 2000 WHERE id = ?", rice);
    expect(await look()).toEqual([[word], [word], []]);
    expect(await waiting()).toBe(1);
    const check = async (token: string) => (await post<WaitState>(`/offers/${at.id}/goods/${rice}/wait`, { do: "check", token })).data;
    expect([await check(tokens[0]), await check(tokens[2])]).toEqual([{ on: false }, { on: true }]);
    // (the second isn't told again by 收藏提醒 that it's back)
    await tellKeepers(env, Date.now());
    expect(to(await pushed(), phones[1].endpoint)).toHaveLength(0);
    // still some: the third hears at the next look, and nobody after
    expect(await look()).toEqual([[], [], [word]]);
    expect(await look()).toEqual([[], [], []]);
    expect(await waiting()).toBe(0);
    // taken back: not told
    await set("UPDATE items SET stock = sold WHERE id = ?", rice);
    const { token } = (await ask(phones[0].sub)).data;
    expect((await post<WaitState>(`/offers/${at.id}/goods/${rice}/wait`, { do: "off", token })).data).toEqual({ on: false });
    await set("UPDATE items SET stock = NULL WHERE id = ?", rice);
    expect(await look()).toEqual([[], [], []]);
    // a list that takes no orders has nothing to wait for, nor a good there isn't
    await set("UPDATE items SET stock = sold WHERE id = ?", rice);
    await set("UPDATE offers SET status = 'closed' WHERE id = ?", at.id);
    expect(said(await ask(phones[0].sub))).toBe("409 closed");
    expect(said(await post(`/offers/${at.id}/goods/nosuchgood/wait`, { do: "on" }))).toBe("404 notfound");
    expect(said(await post(`/offers/${at.id}/goods/${rice}/wait`, { do: "check", token: "x" }))).toBe("400 bad");
    // (where to be told, for one that waits no more)
    expect((await post<WaitState>(`/offers/${at.id}/goods/${rice}/wait`, { do: "on", token: tokens[0], sub: phones[0].sub })).data.on).toBe(false);
  });

  it("预约提醒: within the hour before the time booked, the phones that asked of an order are told once; not one booked late, cancelled or handed over", async () => {
    const at = await start({ slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 24 * 60, length: 60, cap: 0, lead: 0, ahead: 2 } });
    const slot = (await page(at)).slots!.flatMap((day) => day.slots)[3];
    const book = async (digits: string) => (await place(at, [["五常大米", 1000]], { phone: `604-555-${digits}`, slot: slot.at })).data.order.code;
    const [told, late, gone, handed] = [await book("0151"), await book("0152"), await book("0153"), await book("0154")];
    const asked = await phone("soon");
    const orders = [
      { code: told, tail: "0151" },
      { code: late, tail: "0152" },
      { code: gone, tail: "0153" },
      { code: handed, tail: "0154" },
    ];
    expect((await post<PushState>("/orders/push", { do: "on", sub: asked.sub, lang: "zh", orders })).data).toEqual({ on: true, orders: 4 });
    const set = (sql: string, ...values: unknown[]) => env.DB.prepare(sql).bind(...values).run();
    // three booked three hours before their time, one only 45 minutes before; one cancelled, one handed over
    await set("UPDATE orders SET created_at = ? WHERE code IN (?, ?, ?)", slot.at - 3 * 3_600_000, told, gone, handed);
    await set("UPDATE orders SET created_at = ? WHERE code = ?", slot.at - 45 * 60_000, late);
    expect(said(await post(`/orders/${gone}/cancel`, {}, { tail: "0153" }))).toBe("ok");
    expect(said(await move(handed, { do: "picked", on: true }))).toBe("ok");
    await pushed();
    const look = async (now: number) => {
      await remindSlots(env, now);
      return Promise.all(to(await pushed(), asked.endpoint).map(asked.read));
    };
    // more than an hour before: nothing yet
    expect(await look(slot.at - 2 * 3_600_000)).toEqual([]);
    // within the hour: said once, with the hours and where
    expect(await look(slot.at - 50 * 60_000)).toEqual([{ t: "快到你约的取货时间了", b: `温哥华西区 · ${clockOf(slot.at, "zh")}–${clockOf(slot.end, "zh")}`, u: `/tuan/o/${told}`, g: `order-${told}` }]);
    expect(await look(slot.at - 40 * 60_000)).toEqual([]);
    const tells = await env.DB.prepare("SELECT code, slot_told FROM orders WHERE offer_id = ? ORDER BY seq").bind(at.id).all<{ code: string; slot_told: number | null }>();
    expect(tells.results.map((row) => [row.code, row.slot_told])).toEqual([
      [told, slot.at - 50 * 60_000],
      [late, null],
      [gone, null],
      [handed, null],
    ]);
    // an order no phone asked of is marked too, and its time once begun says nothing
    const quiet = await book("0155");
    await set("UPDATE orders SET created_at = ? WHERE code = ?", slot.at - 3 * 3_600_000, quiet);
    expect(await look(slot.at - 30 * 60_000)).toEqual([]);
    expect((await env.DB.prepare("SELECT slot_told FROM orders WHERE code = ?").bind(quiet).first<{ slot_told: number | null }>())?.slot_told).toBe(slot.at - 30 * 60_000);
    expect(await look(slot.at + 60_000)).toEqual([]);
  });

  it("商家发券: the timer tells the phones that asked for offers at the shop of the coupon it was sent, once; not a number with none", async () => {
    const at = await start();
    const one = (await place(at, [["五常大米", 1000]], { phone: "604-555-0181" })).data.order.code;
    await place(at, [["五常大米", 1000]], { phone: "604-555-0182" });
    const asked = await phone("gift");
    expect((await post<PushState>("/orders/push", { do: "on", sub: asked.sub, lang: "zh", orders: [{ code: one, tail: "0181" }] })).data).toEqual({ on: true, orders: 1 });
    expect(said(await post(`/orders/${one}/promo`, { do: "on", sub: asked.sub, lang: "zh" }, { tail: "0181" }))).toBe("ok");
    expect(said(await post(`/my/shops/${at.slug}/gifts`, { who: "all", off: 500, min: 3000, days: 7, note: "谢谢支持！" }, { session: SESSION.leader }))).toBe("ok");
    await pushed();
    const look = async () => {
      await tellGifts(env, Date.now());
      return Promise.all(to(await pushed(), asked.endpoint).map(asked.read));
    };
    const [told] = await look();
    expect(told).toEqual({ t: "收到一张优惠券", b: "", u: "/tuan/me", g: expect.stringMatching(/^gift-[0-9a-f]{16}$/) });
    expect(await look()).toEqual([]);
    // both coupons are marked, the one with no phone too
    const { results } = await env.DB.prepare("SELECT told FROM gifts g JOIN shops s ON s.id = g.shop_id WHERE s.slug = ?").bind(at.slug).all<{ told: number | null }>();
    expect(results.map((row) => row.told !== null)).toEqual([true, true]);
  });

  it("商品问答: a question tells the phones of the shop's people that asked to be told, at once", async () => {
    const at = await start();
    const mine = await phone("asked");
    expect((await post<PushState>("/my/push", { do: "on", sub: mine.sub, lang: "zh" }, { session: SESSION.leader })).data).toEqual({ on: true });
    await pushed();
    const rice = (await page(at)).items.find((item) => item.name.startsWith("五常大米"))!;
    const q = (await post<PublicQuestion>(`/offers/${at.id}/goods/${rice.id}/questions`, { words: "煮粥好吃吗？", asker: "askerbbbbbbbbbbbbb" })).data;
    const told = await Promise.all(to(await pushed(), mine.endpoint).map(mine.read));
    expect(told).toEqual([{ t: "有人提问了", b: "", u: `/tuan/my/shop?shop=${at.slug}&open=questions`, g: `question-${q.id}` }]);
  });

  it("订单有问题: a problem tells the shop's people's phones; the shop's answer tells the buyer's", async () => {
    const at = await start();
    const order = (await place(at, [["五常大米", 1000]], { phone: "604-555-0146" })).data.order;
    expect(said(await move(order.code, { do: "picked", on: true }))).toBe("ok");
    const shop = await phone("shop");
    const buyer = await phone("buyer");
    expect((await post<PushState>("/my/push", { do: "on", sub: shop.sub, lang: "zh" }, { session: SESSION.leader })).data).toEqual({ on: true });
    expect(said(await post("/orders/push", { do: "on", sub: buyer.sub, lang: "zh", orders: [{ code: order.code, tail: "0146" }] }))).toBe("ok");
    await pushed();
    expect((await post<OrderPage>(`/orders/${order.code}/issue`, { kind: "missing", words: "少了一袋" }, { tail: "0146" })).status).toBe(201);
    const raised = await pushed();
    expect(await Promise.all(to(raised, shop.endpoint).map(shop.read))).toEqual([{ t: "订单有问题", b: `#${order.seq}`, u: `/tuan/my/t/${at.id}?issue=${order.code}`, g: `issue-${order.code}` }]);
    expect(to(raised, buyer.endpoint)).toHaveLength(0);
    expect(said(await post(`/my/orders/${order.code}/issue`, { reply: "不好意思，补给你", refund: 500 }, { session: SESSION.leader }))).toBe("ok");
    const answered = await pushed();
    expect(await Promise.all(to(answered, buyer.endpoint).map(buyer.read))).toEqual([{ t: "商家回复了你反馈的问题", b: `#${order.seq}`, u: `/tuan/o/${order.code}`, g: `order-${order.code}` }]);
    expect(to(answered, shop.endpoint)).toHaveLength(0);
  });

  it("商家的话 (T103): a buyer who reads English is told of their order with the shop's and the group buy's names in English", async () => {
    const at = await start();
    const { offer, shop } = (await get<OfferPage>(`/offers/${at.id}`)).data;
    const { id: shopId } = (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(at.slug).first<{ id: string }>())!;
    for (const [src, said] of [[shop.name, "Rice Club"], [offer.title, "This week's rice"]]) await env.DB.prepare("INSERT INTO words (shop_id, src, said, kind, at) VALUES (?, ?, ?, 'title', 1)").bind(shopId, src, said).run();
    const [english, chinese] = [await phone("english"), await phone("chinese")];
    const first = (await place(at, [["五常大米", 1000]], { phone: "604-555-0147" })).data.order;
    for (const [who, lang] of [[english, "en"], [chinese, "zh"]] as const) expect(said(await post(`/orders/${first.code}/push`, { do: "on", sub: who.sub, lang }, { tail: "0147" }))).toBe("ok");
    await pushed();
    expect(said(await move(first.code, { do: "paid", on: true }))).toBe("ok");
    const paid = await pushed();
    expect((await english.read(to(paid, english.endpoint)[0])).b).toBe("Rice Club · This week's rice");
    expect((await chinese.read(to(paid, chinese.endpoint)[0])).b).toBe(`${shop.name} · ${offer.title}`);
    // (the other shops here have the same name: theirs is said as it's written again)
    await env.DB.prepare("DELETE FROM words WHERE shop_id = ?").bind(shopId).run();
  });

  it("评价提醒: an order in its buyer's hands three hours with no review is asked about once, on the phones that follow it; not sooner, not long after, not one reviewed or cancelled", async () => {
    const at = await start();
    const asked = await phone("review");
    const held = async (n: string, hours: number) => {
      const code = (await place(at, [["五常大米", 1000]], { phone: `604-555-01${n}` })).data.order.code;
      expect((await post<PushState>("/orders/push", { do: "on", sub: asked.sub, lang: "zh", orders: [{ code, tail: `01${n}` }] })).data.on).toBe(true);
      expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
      await env.DB.prepare("UPDATE orders SET picked_at = ? WHERE code = ?").bind(Date.now() - hours * 3_600_000, code).run();
      return code;
    };
    const due = await held("61", 4);
    const soon = await held("62", 1);
    const long = await held("63", 24 * 5);
    const reviewed = await held("64", 5);
    expect(said(await post(`/orders/${reviewed}/review`, { stars: 5 }, { tail: "0164" }))).toBe("ok");
    const cancelled = await held("65", 6);
    await env.DB.prepare("UPDATE orders SET status = 'cancelled' WHERE code = ?").bind(cancelled).run();
    await pushed();
    const look = async () => {
      await askReviews(env, Date.now());
      return Promise.all(to(await pushed(), asked.endpoint).map(asked.read));
    };
    expect(await look()).toEqual([{ t: "这一单怎么样？", b: expect.stringMatching(/^大米团（测试） · .+ · 点一下写评价$/), u: `/tuan/o/${due}?review=1`, g: `review-${due}` }]);
    expect(await look()).toEqual([]);
    // the one handed over an hour ago, three hours on
    await env.DB.prepare("UPDATE orders SET picked_at = ? WHERE code = ?").bind(Date.now() - 3 * 3_600_000 - 60_000, soon).run();
    expect((await look()).map((one) => one.u)).toEqual([`/tuan/o/${soon}?review=1`]);
    const marks = await env.DB.prepare(`SELECT code, review_told FROM orders WHERE code IN (?, ?, ?, ?)`).bind(due, soon, long, reviewed).all<{ code: string; review_told: number | null }>();
    expect(Object.fromEntries(marks.results.map((row) => [row.code, row.review_told !== null]))).toEqual({ [due]: true, [soon]: true, [long]: false, [reviewed]: false });
  });

  it("评价提醒 of a visit (T100): the phones that follow a booking that's over are asked once, as many as a run has left", async () => {
    const at = await start();
    const asked = await phone("visited");
    const { id } = (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(at.slug).first<{ id: string }>())!;
    const over = async (code: string) => {
      const then = Date.now() - 4 * 3_600_000;
      await env.DB.prepare("INSERT INTO bookings (code, shop_id, client_key, kind, what, place, at, end_at, name, phone, phone_key, status, source, here_at, done_at, created_at, updated_at) VALUES (?1, ?2, ?1, 'pool', '中式八球', 1, ?3, ?3, '王小明', '6045550166', '6045550166', 'done', 'online', ?3, ?3, ?3, ?3)").bind(code, id, then).run();
      expect((await post<PushState>(`/bookings/${code}/push`, { do: "on", sub: asked.sub, lang: "zh" }, { tail: "0166" })).data).toEqual({ on: true });
      return code;
    };
    const [first, second] = [await over("VSTAAA"), await over("VSTBBB")];
    await pushed();
    const look = async (most: number) => {
      await askVisits(env, Date.now(), most);
      return Promise.all(to(await pushed(), asked.endpoint).map(asked.read));
    };
    expect(await look(0)).toEqual([]);
    expect(await look(1)).toEqual([{ t: "这次来得怎么样？", b: "大米团（测试） · 中式八球 · 点一下写评价", u: expect.stringMatching(/^\/tuan\/b\/VST(AAA|BBB)\?review=1$/), g: expect.stringMatching(/^review-b:VST/) }]);
    expect(await look(5)).toHaveLength(1);
    expect(await look(5)).toEqual([]);
    await env.DB.prepare("DELETE FROM bookings WHERE code IN (?, ?)").bind(first, second).run();
  });

  it("拼单: a friend's order from an order's link tells the phones that asked of that order, at once; its own number's doesn't", async () => {
    const at = await start();
    const mine = (await place(at, [["五常大米", 1000]], { name: "王小美", phone: "604-555-0191" })).data.order;
    const asked = await phone("invite");
    expect((await post<PushState>("/orders/push", { do: "on", sub: asked.sub, lang: "zh", orders: [{ code: mine.code, tail: "0191" }] })).data).toEqual({ on: true, orders: 1 });
    await pushed();
    await place(at, [["五常大米", 1000]], { name: "李雷", phone: "604-555-0192", from: mine.ref });
    const told = await Promise.all(to(await pushed(), asked.endpoint).map(asked.read));
    expect(told).toEqual([{ t: "李* 跟你一起拼了", b: expect.stringMatching(/^大米团（测试） · /), u: `/tuan/o/${mine.code}`, g: `join-${mine.code}` }]);
    await place(at, [["五常大米", 1000]], { name: "王小美", phone: "604-555-0191", from: mine.ref });
    expect(to(await pushed(), asked.endpoint)).toEqual([]);
  });

  it("上新提醒: a phone told of what's new at the shops it kept, by the timer: a group buy opened, goods of the shop's own added; once each, and not after it asks no more", async () => {
    const at = await start();
    const keeper = await phone("shopper");
    const ask = (on: boolean, shops = [at.slug], lang = "zh") => post<PushState>("/shops/push", { do: on ? "on" : "off", sub: keeper.sub, lang, shops });
    // (a shop not there isn't counted)
    expect((await ask(true, [at.slug, "no-such-shop"])).data).toEqual({ on: true, shops: 1 });
    expect(said(await post("/shops/push", { do: "on", sub: keeper.sub, shops: ["Not A Shop!"] }))).toBe("400 bad");
    expect(said(await post("/shops/push", { do: "on", sub: keeper.sub, shops: Array.from({ length: 31 }, (_, n) => `shop-${n}`) }))).toBe("400 bad");
    await pushed();
    const look = async () => {
      await tellShopKeepers(env, Date.now());
      return (await Promise.all(to(await pushed(), keeper.endpoint).map(keeper.read))).map((one) => `${one.t} | ${one.b} | ${one.u}`);
    };
    // what it had before it asked: nothing said
    expect(await look()).toEqual([]);
    // a new group buy: said once
    const lead = { session: SESSION.leader };
    const seafood = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), title: "下周海鲜团", open: true }, lead)).data.id;
    expect(await look()).toEqual([`你收藏的店开新团了 | 大米团（测试） · 下周海鲜团 | /tuan/t/${seafood}`]);
    expect(await look()).toEqual([]);
    // the shop's own goods: the first two and how many, once
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, lead)).data.id;
    const doc = async () => (await get<MyOfferDoc>(`/my/offers/${store}/doc`, lead)).data;
    const title = (await doc()).offer.title;
    expect(said(await post(`/my/offers/${store}/doc`, { ...offerDoc(Date.now() + DAY), title, open: true }, lead))).toBe("ok");
    expect(await look()).toEqual([`你收藏的店上新了 | 大米团（测试） · 五常大米 10kg、东北珍珠米 15lb 等 5 样 | /tuan/s/${at.slug}`]);
    expect(await look()).toEqual([]);
    // both at once, in English: the group buy, the good after it
    expect((await ask(true, [at.slug], "en")).data).toEqual({ on: true, shops: 1 });
    const bbq = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), title: "周末烧烤团", open: true }, lead)).data.id;
    const had = await doc();
    const strip = <T extends { used?: boolean; sold?: number }>({ used, sold, ...rest }: T) => rest;
    const more = { ...strip(had.items[0]), id: undefined, name: "新疆羊肉串", photo: null, photos: [] };
    expect(said(await post(`/my/offers/${store}/doc`, { title, note: had.offer.note, closesAt: had.offer.closesAt, roster: had.offer.roster, open: true, items: [...had.items.map(strip), more], points: had.points.map(strip), rules: had.rules.map(strip), deals: had.deals }, lead))).toBe("ok");
    expect(await look()).toEqual([`A shop you kept started a group buy | 大米团（测试） · 周末烧烤团 · also new: 新疆羊肉串 | /tuan/t/${bbq}`]);
    // asked no more: nothing
    expect((await ask(false)).data).toEqual({ on: false, shops: 1 });
    await post(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), title: "又一个团", open: true }, lead);
    expect(await look()).toEqual([]);
    // a shop gone lets its phones go
    expect((await ask(true)).data).toEqual({ on: true, shops: 1 });
    await env.DB.prepare("UPDATE shops SET slug = ? WHERE slug = ?").bind(`${at.slug}-gone`, at.slug).run();
    await tellShopKeepers(env, Date.now());
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE kind = 'shop' AND endpoint = ?").bind(keeper.endpoint).first<{ n: number }>())?.n).toBe(0);
  });

  it("a buyer's phone that asked, with the order's four digits, hears it confirmed, paid and the goods in (once), in its language; a phone its service says is gone is let go", async () => {
    const at = await start();
    const placed = await place(at, [["五常大米", 1000]]);
    const code = placed.data.order.code;
    const mine = await phone("buyer");
    const gone = await phone("gone/buyer");
    expect(said(await post<PushState>(`/orders/${code}/push`, { do: "on", sub: mine.sub, lang: "en" }, { tail: "0000" }))).toBe("404 notfound");
    expect(said(await post<PushState>(`/orders/${code}/push`, { do: "on", sub: { ...mine.sub, endpoint: "https://example.com/push" }, lang: "en" }, { tail: "0134" }))).toBe("400 bad");
    expect((await post<PushState>(`/orders/${code}/push`, { do: "on", sub: mine.sub, lang: "en" }, { tail: "0134" })).data).toEqual({ on: true });
    expect((await post<PushState>(`/orders/${code}/push`, { do: "on", sub: gone.sub, lang: "zh" }, { tail: "0134" })).data).toEqual({ on: true });
    await pushed();

    expect(said(await move(code, { do: "confirm" }))).toBe("ok");
    let all = await pushed();
    expect(await Promise.all(to(all, mine.endpoint).map(mine.read))).toEqual([{ t: "Your order is confirmed", b: `大米团（测试） · 本周大米团 · 周五到货 · Put ${code} in the payment note`, u: `/tuan/o/${code}`, g: `order-${code}` }]);
    expect(to(all, mine.endpoint)[0].headers.urgency).toBe("normal");
    // the gone one was tried once, and let go
    const left = await env.DB.prepare("SELECT endpoint FROM push_subs WHERE kind = 'order' AND ref = ?").bind(code).all<{ endpoint: string }>();
    expect(left.results.map((row) => row.endpoint)).toEqual([mine.endpoint]);

    expect(said(await move(code, { do: "paid", on: true }))).toBe("ok");
    expect((await Promise.all(to(await pushed(), mine.endpoint).map(mine.read))).map((one) => one.t)).toEqual(["The merchant got your payment"]);
    expect(said(await post(`/my/offers/${at.id}`, { do: "arrived", note: "Sat 10–12" }, { session: SESSION.leader }))).toBe("ok");
    all = await pushed();
    expect((await Promise.all(to(all, mine.endpoint).map(mine.read))).map((one) => `${one.t} | ${one.b}`)).toEqual(["In: ready to pick up | 温哥华西区 · Sat 10–12"]);
    // a line changed after says nothing more; handing it over isn't news to the buyer, who's there
    expect(said(await post(`/my/offers/${at.id}`, { do: "arrived", note: "Sat 11–1" }, { session: SESSION.leader }))).toBe("ok");
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    expect(await pushed()).toEqual([]);
  });

  // ---------- 定时开团和开团提醒 (src/engine/opens.ts) ----------
  const HOUR = 3_600_000;
  /** A whole minute so long from now (a calendar file says times to the second). */
  const minuteIn = (ms: number) => Math.ceil((Date.now() + ms) / 60_000) * 60_000;
  /** The phones still waiting to be told these group buys opened. */
  const openSubs = async (...ats: { id: string }[]) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM push_subs WHERE kind = 'offer' AND ref IN (${ats.map(() => "?").join(", ")})`).bind(...ats.map((at) => at.id)).first<{ n: number }>())?.n;
  const toldOf = async (at: Started) => (await env.DB.prepare("SELECT opens_told FROM offers WHERE id = ?").bind(at.id).first<{ opens_told: number }>())?.opens_told;

  it("定时开团: a group buy put up ahead shows as about to open everywhere, its goods and prices to look at, and takes no order until its time", async () => {
    const opensAt = minuteIn(2 * HOUR);
    // (its millet on sale from now, for the day)
    const at = await start({ opensAt, items: offerDoc(Date.now() + DAY).items.map((item, n) => (n === 2 ? { ...item, sale: { price: 700, from: Date.now() - 60_000, until: Date.now() + DAY } } : item)) });
    const shown = await page(at);
    expect(shown.offer).toMatchObject({ state: "soon", opensAt });
    expect(shown.items.map((item) => item.price)).toEqual([3800, 2250, 700, 1350, 1699]);
    expect(said(await place(at, [["五常大米", 1000]]))).toBe("409 closed");
    // its shop's page: a card of its own with its goods, saying when it opens
    const shop = (await get<ShopPage>(`/shops/${at.slug}`)).data;
    expect(shop.offers).toMatchObject([{ id: at.id, state: "soon", opensAt, goods: expect.arrayContaining(["五常大米 10kg"]) }]);
    // home: listed with when it opens, and not counted among its shop's group buys open now
    // (the other tests' shops aside: home shows only so many)
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE slug != ?").bind(at.slug).run();
    const home = (await get<HomePage>("/home")).data;
    expect(home.offers.find((one) => one.id === at.id)).toMatchObject({ opensAt, orders: 0 });
    expect(home.shops.find((one) => one.slug === at.slug)).toMatchObject({ open: 0 });
    // its goods aren't among what can be ordered now: the search, home's 限时特价, 为你推荐 at a shop kept, a good kept
    const found = async () => (await get<SearchPage>(`/search?q=${encodeURIComponent("五常大米")}`)).data.goods.filter((good) => good.offerId === at.id).length;
    const onSale = async () => (await get<HomePage>("/home")).data.sales.filter((good) => good.offerId === at.id).length;
    const forYou = async () => (await post<ForYouPage>("/foryou", { shops: [at.slug] })).data.goods.filter((good) => good.offerId === at.id).length;
    const keptOpen = async () => (await post<LookPage>("/goods/look", { goods: [{ offerId: at.id, itemId: at.item("五常大米") }] })).data.goods.map((good) => good?.left);
    expect([await found(), await onSale(), await forYou(), await keptOpen()]).toEqual([0, 0, 0, [false]]);
    // its merchant sees when it opens, and that no phone asked yet
    expect(await sheets(at)).toMatchObject({ offer: { opensAt }, reminders: 0 });
    expect((await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === at.slug)!.offers).toMatchObject([{ id: at.id, opensAt }]);
    // its time comes: open, with nothing run
    await env.DB.prepare("UPDATE offers SET opens_at = ? WHERE id = ?").bind(Date.now() - 1000, at.id).run();
    expect((await page(at)).offer).toMatchObject({ state: "open", opensAt: null });
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.offers).toMatchObject([{ id: at.id, state: "open", opensAt: null }]);
    expect((await get<HomePage>("/home")).data.shops.find((one) => one.slug === at.slug)).toMatchObject({ open: 1 });
    expect([await found(), await onSale(), await keptOpen()]).toEqual([1, 1, [true]]);
    expect(await forYou()).toBeGreaterThan(0);
    expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
  });

  it("定时开团 on home: the ones put up ahead have a place of their own, the soonest to open first, however many are open", async () => {
    const lead = { session: SESSION.leader };
    const at = await start();
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE slug != ?").bind(at.slug).run();
    // (forty more open ones: home shows forty of the forty-one)
    for (let n = 0; n < 40; n++) expect((await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY + n * 1000), title: `团 ${n}` }, lead)).status).toBe(201);
    const [first, second] = [minuteIn(HOUR), minuteIn(2 * HOUR)];
    const later = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 2 * DAY), title: "更晚的预告团", opensAt: second }, lead)).data.id;
    const sooner = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 3 * DAY), title: "预告团", opensAt: first }, lead)).data.id;
    const { offers } = (await get<HomePage>("/home")).data;
    expect(offers).toHaveLength(42);
    expect(offers.slice(0, 40).every((one) => one.opensAt === null)).toBe(true);
    expect(offers.slice(40).map((one) => [one.id, one.opensAt])).toEqual([[sooner, first], [later, second]]);
  });

  it("定时开团: an opening time has to be before the closing time; one already past just opens at once", async () => {
    const lead = { session: SESSION.leader };
    const at = await start();
    const closesAt = Date.now() + DAY;
    const send = (opensAt: unknown) => post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(closesAt), opensAt }, lead);
    expect(said(await send(closesAt))).toBe("400 opens");
    expect(said(await send(closesAt + DAY))).toBe("400 opens");
    expect(said(await send(closesAt - 1))).toBe("ok");
    expect(said(await send("tomorrow"))).toBe("400 opens");
    const past = await send(Date.now() - HOUR);
    expect(past.status).toBe(201);
    expect((await get<OfferPage>(`/offers/${past.data.id}`)).data.offer).toMatchObject({ state: "open", opensAt: null });
    expect((await get<MyOfferPage>(`/my/offers/${past.data.id}`, lead)).data.offer.opensAt).toBeNull();
  });

  it("开团提醒: the phones that asked are told when it opens, once, each in its language; the run just before its time says when", async () => {
    const opensAt = minuteIn(2 * HOUR);
    const at = await start({ opensAt, title: "周六草莓团" });
    const zh = await phone("zh");
    const en = await phone("en");
    const ask = (who: { sub: unknown }, on: boolean, lang = "zh") => post<PushState>(`/offers/${at.id}/push`, { do: on ? "on" : "off", sub: who.sub, lang });
    expect((await ask(zh, true)).data).toEqual({ on: true });
    expect((await ask(en, true, "en")).data).toEqual({ on: true });
    // (asked twice: kept once)
    expect((await ask(zh, true)).data).toEqual({ on: true });
    expect(said(await post(`/offers/${at.id}/push`, { do: "on" }))).toBe("400 bad");
    expect(said(await post("/offers/zzzz9999/push", { do: "on", sub: zh.sub }))).toBe("404 notfound");
    // one that asks no more isn't told
    const gone = await phone("gone");
    expect((await ask(gone, true)).data).toEqual({ on: true });
    expect((await ask(gone, false)).data).toEqual({ on: false });
    expect((await sheets(at)).reminders).toBe(2);
    await pushed();
    // well before its time: nothing
    expect(await remindOpens(env, Date.now())).toBe(0);
    expect(await remindOpens(env, opensAt - 6 * 60_000)).toBe(0);
    expect(await pushed()).toEqual([]);
    // the run nearest its time, a few minutes before: told, with the time
    expect(await remindOpens(env, opensAt - 4 * 60_000)).toBe(2);
    const all = await pushed();
    expect(to(all, gone.endpoint)).toEqual([]);
    const [first] = to(all, zh.endpoint);
    expect(first.headers).toMatchObject({ urgency: "high" });
    expect(await zh.read(first)).toEqual({ t: `${clockOf(opensAt, "zh")} 开团：周六草莓团`, b: `大米团（测试） · 截单 ${momentText((await page(at)).offer.closesAt, "zh")}`, u: `/tuan/t/${at.id}`, g: `opens-${at.id}` });
    expect((await en.read(to(all, en.endpoint)[0])).t).toBe(`Opens at ${clockOf(opensAt, "en")}: 周六草莓团`);
    // once: the phones are let go and the group buy marked told
    expect(await remindOpens(env, opensAt + 60_000)).toBe(0);
    expect(await pushed()).toEqual([]);
    expect([await openSubs(at), await toldOf(at)]).toEqual([0, 1]);
  });

  it("开团提醒: the timer tells at the opening, a second group buy's word for the same phone waits for the next run, and one that has opened takes no more asks", async () => {
    const at = await start({ opensAt: minuteIn(HOUR), title: "周六草莓团" });
    const other = await start({ opensAt: minuteIn(2 * HOUR), title: "周日海鲜团" });
    const mine = await phone("opens");
    const ask = (id: string) => post<PushState>(`/offers/${id}/push`, { do: "on", sub: mine.sub, lang: "zh" });
    expect([(await ask(at.id)).data, (await ask(other.id)).data]).toEqual([{ on: true }, { on: true }]);
    await pushed();
    const heard = async () => (await Promise.all(to(await pushed(), mine.endpoint).map(mine.read))).map((one) => one.t);
    const timer = () => worker.scheduled({} as ScheduledController, env);
    await timer();
    expect(await heard()).toEqual([]);
    // (both come to their time)
    await env.DB.prepare("UPDATE offers SET opens_at = ? WHERE id = ?").bind(Date.now() - 2000, at.id).run();
    await env.DB.prepare("UPDATE offers SET opens_at = ? WHERE id = ?").bind(Date.now() - 1000, other.id).run();
    await timer();
    expect(await heard()).toEqual(["开团了：周六草莓团"]);
    expect([await toldOf(at), await toldOf(other), await openSubs(at, other)]).toEqual([1, 0, 1]);
    await timer();
    expect(await heard()).toEqual(["开团了：周日海鲜团"]);
    expect([await toldOf(other), await openSubs(at, other)]).toEqual([1, 0]);
    await timer();
    expect(await heard()).toEqual([]);
    // open now: an ask keeps nothing, and says so
    expect((await ask(at.id)).data).toEqual({ on: false });
    expect(await openSubs(at, other)).toBe(0);
  });

  it("开团提醒: one closed by hand, or at a shop that isn't taking orders, tells nobody; asks left by one that closed go with it", async () => {
    const lead = { session: SESSION.leader };
    const at = await start({ opensAt: minuteIn(HOUR), title: "周六草莓团" });
    const mine = await phone("shut");
    expect((await post<PushState>(`/offers/${at.id}/push`, { do: "on", sub: mine.sub, lang: "zh" })).data).toEqual({ on: true });
    expect(said(await post(`/my/offers/${at.id}`, { do: "close" }, lead))).toBe("ok");
    expect((await page(at)).offer.state).toBe("closed");
    await env.DB.prepare("UPDATE offers SET opens_at = ? WHERE id = ?").bind(Date.now() - 1000, at.id).run();
    await pushed();
    expect(await remindOpens(env, Date.now())).toBe(0);
    expect(await pushed()).toEqual([]);
    expect(await openSubs(at)).toBe(1);
    // opened again after its time: its phones hear then
    expect(said(await post(`/my/offers/${at.id}`, { do: "open" }, lead))).toBe("ok");
    expect(await remindOpens(env, Date.now())).toBe(1);
    expect((await Promise.all(to(await pushed(), mine.endpoint).map(mine.read))).map((one) => one.t)).toEqual(["开团了：周六草莓团"]);
    // an ask left behind by a group buy that closed goes when the next opening is told
    const old = await start({ opensAt: minuteIn(HOUR) });
    expect((await post<PushState>(`/offers/${old.id}/push`, { do: "on", sub: mine.sub, lang: "zh" })).data).toEqual({ on: true });
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() - 1000, old.id).run();
    const next = await start({ opensAt: minuteIn(HOUR) });
    await env.DB.prepare("UPDATE offers SET opens_at = ? WHERE id = ?").bind(Date.now() - 1000, next.id).run();
    expect(await openSubs(old)).toBe(1);
    expect(await remindOpens(env, Date.now())).toBe(0);
    expect([await openSubs(old), await toldOf(next), await toldOf(old)]).toEqual([0, 1, 0]);
  });

  it("现在就开团: its merchant opens one put up ahead without waiting, and the phones that asked hear at once", async () => {
    const lead = { session: SESSION.leader };
    const at = await start({ opensAt: minuteIn(12 * HOUR), title: "周六草莓团" });
    const mine = await phone("early");
    expect((await post<PushState>(`/offers/${at.id}/push`, { do: "on", sub: mine.sub, lang: "zh" })).data).toEqual({ on: true });
    await pushed();
    expect(said(await post(`/my/offers/${at.id}`, { do: "opennow" }))).toBe("401 signin");
    expect(said(await post(`/my/offers/${at.id}`, { do: "opennow" }, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect((await page(at)).offer.state).toBe("soon");
    const before = Date.now();
    const opened = await post<MyOfferPage>(`/my/offers/${at.id}`, { do: "opennow" }, lead);
    expect(opened.status).toBe(200);
    expect(opened.data.offer.opensAt).toBeGreaterThanOrEqual(before);
    expect(opened.data.offer.opensAt).toBeLessThanOrEqual(Date.now());
    expect(opened.data.reminders).toBe(0);
    expect((await page(at)).offer).toMatchObject({ state: "open", opensAt: null });
    expect((await Promise.all(to(await pushed(), mine.endpoint).map(mine.read))).map((one) => one.t)).toEqual(["开团了：周六草莓团"]);
    expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
    // again: it wasn't waiting, so nothing more happens
    const again = await post<MyOfferPage>(`/my/offers/${at.id}`, { do: "opennow" }, lead);
    expect(again.data.offer.opensAt).toBe(opened.data.offer.opensAt);
    expect(to(await pushed(), mine.endpoint)).toEqual([]);
  });

  it("定时开团: its time can be moved or taken off until it comes (a moved time is told anew), and stays once it has opened", async () => {
    const lead = { session: SESSION.leader };
    const opensAt = minuteIn(3 * 60_000);
    const at = await start({ opensAt, title: "周六草莓团" });
    const doc = async () => (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, lead)).data;
    const strip = <T extends { used?: boolean; sold?: number }>({ used: _used, sold: _sold, ...rest }: T) => rest;
    const send = async (more: Record<string, unknown>) => {
      const had = await doc();
      return post(`/my/offers/${at.id}/doc`, { title: had.offer.title, note: had.offer.note, closesAt: had.offer.closesAt, opensAt: had.offer.opensAt, roster: had.offer.roster, open: true, items: had.items.map(strip), points: had.points.map(strip), rules: had.rules.map(strip), deals: had.deals, ...more }, lead);
    };
    expect((await doc()).offer.opensAt).toBe(opensAt);
    const mine = await phone("moved");
    const ask = () => post<PushState>(`/offers/${at.id}/push`, { do: "on", sub: mine.sub, lang: "zh" });
    const heard = async () => (await Promise.all(to(await pushed(), mine.endpoint).map(mine.read))).map((one) => one.t);
    expect((await ask()).data).toEqual({ on: true });
    await pushed();
    // (three minutes off: the run now tells, with the time)
    expect(await remindOpens(env, Date.now())).toBe(1);
    expect(await heard()).toEqual([`${clockOf(opensAt, "zh")} 开团：周六草莓团`]);
    expect(await toldOf(at)).toBe(1);
    // saved as it is: still told
    expect(said(await send({}))).toBe("ok");
    expect(await toldOf(at)).toBe(1);
    // moved two hours on: not told of that yet, and a phone that asks again hears at the new time
    const later = minuteIn(2 * HOUR);
    expect(said(await send({ opensAt: later }))).toBe("ok");
    expect((await page(at)).offer).toMatchObject({ state: "soon", opensAt: later });
    expect(await toldOf(at)).toBe(0);
    expect((await ask()).data).toEqual({ on: true });
    expect(await remindOpens(env, Date.now())).toBe(0);
    expect(await remindOpens(env, later)).toBe(1);
    expect(await heard()).toEqual(["开团了：周六草莓团"]);
    // not at or past its closing time
    expect(said(await send({ opensAt: (await doc()).offer.closesAt }))).toBe("400 opens");
    // taken off: it opens now
    expect(said(await send({ opensAt: null }))).toBe("ok");
    expect((await page(at)).offer).toMatchObject({ state: "open", opensAt: null });
    // once open it stays open, whatever time is sent
    expect(said(await send({ opensAt: minuteIn(HOUR) }))).toBe("ok");
    expect((await page(at)).offer).toMatchObject({ state: "open", opensAt: null });
    expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
  });

  it("定时开团: a draft keeps its opening time, and put up before it shows as about to open", async () => {
    const lead = { session: SESSION.leader };
    const opensAt = minuteIn(2 * HOUR);
    const at = await start({ opensAt, open: false });
    expect(said(await get(`/offers/${at.id}`))).toBe("404 notfound");
    expect((await sheets(at)).offer).toMatchObject({ status: "draft", opensAt });
    expect(said(await post(`/offers/${at.id}/push`, { do: "on", sub: (await phone("draft")).sub, lang: "zh" }))).toBe("404 notfound");
    expect(said(await post(`/my/offers/${at.id}`, { do: "open" }, lead))).toBe("ok");
    expect((await page(at)).offer).toMatchObject({ state: "soon", opensAt });
  });

  it("加到日历: the opening as a calendar file, while it's still to open", async () => {
    const opensAt = minuteIn(2 * HOUR);
    const at = await start({ opensAt, title: "周六草莓团" });
    const read = (id: string, lang = "") => worker.fetch(new Request(`https://changle.ca/tuan/api/offers/${id}/opens.ics${lang}`, { headers: { "cf-connecting-ip": network } }), env);
    const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const res = await read(at.id, "?lang=en");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe(`inline; filename="opens-${at.id}.ics"`);
    const lines = (await res.text()).replace(/\r\n /g, "").split("\r\n");
    expect(lines).toEqual(expect.arrayContaining([`UID:opens-${at.id}@changle.ca`, `DTSTART:${stamp(opensAt)}`, `DTEND:${stamp(opensAt + 30 * 60_000)}`, "SUMMARY:Opens: 周六草莓团 (大米团（测试）)", `URL:https://changle.ca/tuan/t/${at.id}`, "TRIGGER:-PT5M"]));
    expect((await (await read(at.id)).text()).replace(/\r\n /g, "")).toContain("SUMMARY:开团：周六草莓团（大米团（测试））");
    // one taking orders already has none; nor one that isn't there
    await env.DB.prepare("UPDATE offers SET opens_at = ? WHERE id = ?").bind(Date.now() - 1000, at.id).run();
    expect((await read(at.id)).status).toBe(404);
    expect((await read((await start()).id)).status).toBe(404);
    expect((await read("zzzz9999")).status).toBe(404);
  });

  it("加到日历 (T110): when something's to be picked up at a shop, with the address of that shop's own place", async () => {
    const at = await start({ points: [{ name: "本拿比", address: "123 Example St, Burnaby", hours: "" }] });
    const other = await start();
    const { points } = await page(at);
    const read = async (query: string, slug = at.slug) => worker.fetch(new Request(`https://changle.ca/tuan/api/shops/${slug}/pickup.ics?${query}`, { headers: { "cf-connecting-ip": network } }), env);
    const from = Math.ceil(Date.now() / HOUR) * HOUR + DAY;
    const file = await read(`at=${from}&end=${from + HOUR}&how=pickup&point=${points[0].id}`);
    expect([file.status, file.headers.get("content-type")]).toEqual([200, "text/calendar; charset=utf-8"]);
    expect((await file.text()).replace(/\r\n /g, "")).toContain("LOCATION:123 Example St\\, Burnaby");
    // (another shop's place isn't this one's; a day; and nothing that isn't a time)
    expect(await (await read(`at=${from}&end=${from + HOUR}&point=${points[0].id}`, other.slug)).text()).not.toContain("LOCATION");
    expect(await (await read(`day=${new Date(from).toISOString().slice(0, 10)}&lang=en`)).text()).toContain("SUMMARY:Pick up · ");
    for (const query of ["", "at=1&end=2", `at=${from}&end=${from}`, "day=2020-01-01", "day=soon"]) expect((await read(query)).status, query).toBe(404);
  });

  it("上新提醒: a kept shop's group buy put up ahead is said as coming, with when it opens; its news says so too", async () => {
    const lead = { session: SESSION.leader };
    const at = await start();
    const keeper = await phone("ahead");
    expect((await post<PushState>("/shops/push", { do: "on", sub: keeper.sub, lang: "zh", shops: [at.slug] })).data).toEqual({ on: true, shops: 1 });
    await pushed();
    const opensAt = minuteIn(DAY);
    const made = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 3 * DAY), title: "周六草莓团", open: true, opensAt }, lead)).data.id;
    await tellShopKeepers(env, Date.now());
    const told = (await Promise.all(to(await pushed(), keeper.endpoint).map(keeper.read))).map((one) => `${one.t} | ${one.b} | ${one.u}`);
    expect(told).toEqual([`你收藏的店有新团预告 | 大米团（测试） · 周六草莓团 · ${momentText(opensAt, "zh")} 开团 | /tuan/t/${made}`]);
    const news = (await post<NewsPage>("/shops/news", { slugs: [at.slug] })).data.shops[0];
    expect(news.offers.find((one) => one.id === made)).toMatchObject({ title: "周六草莓团", opensAt });
    expect(news.offers.find((one) => one.id === at.id)).toMatchObject({ opensAt: null });
  });
});

describe("店员账号 (a shop's helpers)", () => {
  const lead = { session: SESSION.leader };
  const help = { session: SESSION.helper };
  const HELPER = "helper@example.com";
  const helpers = (at: Started, what: "add" | "remove", email: unknown, sent: Sent = lead) => post<HelpersPage>(`/my/shops/${at.slug}/helpers`, { do: what, email }, sent);
  const setRights = (at: Started, email: string, rights: unknown, sent: Sent = lead) => post<HelpersPage>(`/my/shops/${at.slug}/helpers`, { do: "rights", email, rights }, sent);
  const shopId = async (at: Started) => (await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(at.slug).first<{ id: string }>())!.id;
  const mails = async () => (await (await env.ROOMS.fetch("https://rooms.test/test/mails")).json()) as Notice[];

  it("are added by the email of their account and taken out again, by those who run the shop; kept apart from them", async () => {
    const at = await start();
    expect((await get<MyShopPage>(`/my/shops/${at.slug}`, lead)).data.helpers).toEqual([]);
    const added = await helpers(at, "add", "  Helper@Example.com ");
    expect(added.status).toBe(200);
    expect(added.data.helpers).toEqual([{ email: HELPER, addedAt: expect.any(Number), rights: ["handle"] }]);
    // (again: as it was)
    expect((await helpers(at, "add", HELPER)).data.helpers).toEqual(added.data.helpers);
    expect((await get<MyShopPage>(`/my/shops/${at.slug}`, lead)).data.helpers).toEqual(added.data.helpers);
    // what isn't an email; one that runs the shop already; not signed in, not theirs, or only a helper
    expect(said(await helpers(at, "add", "not an email"))).toBe("400 email");
    expect(said(await helpers(at, "add", "leader@example.com"))).toBe("409 helper");
    expect(said(await post(`/my/shops/${at.slug}/helpers`, { do: "hire", email: HELPER }, lead))).toBe("400 bad");
    expect(said(await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: HELPER }))).toBe("401 signin");
    expect(said(await helpers(at, "add", "visitor@example.com", { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await helpers(at, "add", "visitor@example.com", help))).toBe("403 forbidden");
    expect(said(await helpers(at, "remove", HELPER, help))).toBe("403 forbidden");
    expect(said(await post("/my/shops/no-such-shop/helpers", { do: "add", email: HELPER }, lead))).toBe("404 notfound");
    // as many as a shop may have, and no more
    for (let n = 1; n < HELPERS_MAX; n++) expect(said(await helpers(at, "add", `h${n}@example.com`))).toBe("ok");
    expect(said(await helpers(at, "add", "one-more@example.com"))).toBe("409 helpers");
    // taken out: gone; taking out one that runs the shop does nothing
    const left = await helpers(at, "remove", "h3@example.com");
    expect(left.data.helpers.map((one) => one.email)).toEqual([HELPER, ...Array.from({ length: HELPERS_MAX - 1 }, (_, n) => `h${n + 1}@example.com`).filter((email) => email !== "h3@example.com")]);
    expect(said(await helpers(at, "remove", "leader@example.com"))).toBe("404 notfound");
    expect((await get<MyOfferPage>(`/my/offers/${at.id}`, lead)).status).toBe(200);
    // the site's owner saving the shop again leaves its helpers; one of them listed there runs it from then on
    const again = { action: "update", slug: at.slug, name: "大米团（测试）", contact: "微信 rice-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com", "h1@example.com"] };
    expect(said(await post("/admin/shops", again, { session: SESSION.owner }))).toBe("ok");
    const after = (await get<MyShopPage>(`/my/shops/${at.slug}`, lead)).data.helpers?.map((one) => one.email);
    expect(after).toContain(HELPER);
    expect(after).not.toContain("h1@example.com");
    expect(await membersOf(env.DB, await shopId(at), 10)).toEqual(expect.arrayContaining(["leader@example.com", "h1@example.com"]));
  });

  it("use their current rights on every request, including a change to orders only", async () => {
    const at = await start();
    const shop = `/my/shops/${at.slug}`;
    const home = async () => (await get<MyHome>("/my", help)).data.shops.find((mine) => mine.slug === at.slug);
    const rename = () => post<MyShopPage>(shop, { changed: ["name"], name: "大米新店" }, help);
    const startBuy = () => post<Made>(`${shop}/offers`, offerDoc(Date.now() + DAY), help);
    const { code } = (await place(at, [["五常大米", 1000]])).data.order;

    expect(said(await helpers(at, "add", HELPER))).toBe("ok");
    expect(await home()).toMatchObject({ role: "helper", rights: CLERK });
    expect(said(await setRights(at, HELPER, MANAGER))).toBe("ok");
    expect(await home()).toMatchObject({ role: "helper", rights: MANAGER });
    expect((await rename()).data.shop.name).toBe("大米新店");
    expect((await startBuy()).status).toBe(201);

    expect(said(await setRights(at, HELPER, CLERK))).toBe("ok");
    expect(said(await rename())).toBe("403 forbidden");
    expect(said(await startBuy())).toBe("403 forbidden");
    expect((await move(code, { do: "confirm" }, SESSION.helper)).data.order.status).toBe("confirmed");

    expect(said(await setRights(at, HELPER, []))).toBe("ok");
    expect((await home())?.rights).toEqual([]);
    const sheet = await get<MyOfferPage>(`/my/offers/${at.id}`, help);
    expect(sheet.data).toMatchObject({ rights: [], orders: [{ code, tail: "0134" }] });
    expect(said(await get(`${shop}/payments`, help))).toBe("403 forbidden");
    expect(said(await move(code, { do: "paid", on: true }, SESSION.helper))).toBe("403 forbidden");
    expect(said(await post(`/my/offers/${at.id}/orders`, { do: "paid", codes: [code] }, help))).toBe("403 forbidden");
    expect(said(await move(code, { do: "cancel" }, SESSION.helper))).toBe("403 forbidden");

    expect(said(await setRights(at, HELPER, ["cancel"]))).toBe("ok");
    expect((await move(code, { do: "cancel" }, SESSION.helper)).data.order.status).toBe("cancelled");
  });

  it("manage other helpers with people alone, and cannot change accounts that run the shop", async () => {
    const at = await start();
    const shop = `/my/shops/${at.slug}`;
    const panel = `${shop}/helpers`;
    const other = "helper2@example.com";
    expect(said(await post(panel, { do: "add", email: HELPER, rights: ["people"] }, lead))).toBe("ok");
    expect(said(await get(shop, help))).toBe("403 forbidden");
    expect(said(await get(panel, help))).toBe("ok");
    expect(said(await helpers(at, "add", other, help))).toBe("ok");
    expect(said(await setRights(at, "leader@example.com", [], help))).toBe("404 notfound");
    expect(said(await setRights(at, "absent@example.com", [], help))).toBe("404 notfound");
    expect(said(await setRights(at, other, [false], help))).toBe("400 bad");
    const changed = await setRights(at, other, ["talk", "page", "talk"]);
    expect(changed.data.helpers.find((one) => one.email === other)?.rights).toEqual(["page", "talk"]);

    const second = { session: SESSION.helper2 };
    const settings = await get<MyShopPage>(shop, second);
    expect(settings.data.shop.slug).toBe(at.slug);
    expect(settings.data.helpers).toBeUndefined();
    expect(settings.data.me).toBeUndefined();
    expect(said(await get(panel, second))).toBe("403 forbidden");
    expect(said(await setRights(at, HELPER, MANAGER, second))).toBe("403 forbidden");
    expect(said(await get(`${shop}/reviews`, second))).toBe("ok");
    expect(said(await get(`${shop}/questions`, second))).toBe("ok");
    expect(said(await get(`${shop}/report`, second))).toBe("403 forbidden");
    expect(said(await get(`${shop}/customers`, second))).toBe("403 forbidden");
    expect(said(await setRights(at, other, ["customers", "numbers"]))).toBe("ok");
    expect(said(await get(`${shop}/report`, second))).toBe("ok");
    expect(said(await get(`${shop}/customers`, second))).toBe("ok");
    expect(said(await get(`${shop}/gifts`, second))).toBe("ok");
    expect(said(await get(`${shop}/reviews`, second))).toBe("403 forbidden");
    // (one who manages them takes them out too)
    expect((await helpers(at, "remove", other, help)).data.helpers.map((one) => one.email)).toEqual([HELPER]);
    expect(said(await get(`${shop}/report`, second))).toBe("403 forbidden");
  });

  it("只能给自己有的 (T173): one who manages the others gives and takes only what they have themselves, and never changes their own", async () => {
    const at = await start();
    const panel = `/my/shops/${at.slug}/helpers`;
    const other = "helper2@example.com";
    const second = { session: SESSION.helper2 };
    const rightsOf = (page: HelpersPage, email: string) => page.helpers.find((one) => one.email === email)?.rights;
    const add = (email: string, rights: unknown, sent: Sent) => post<HelpersPage>(panel, { do: "add", email, rights }, sent);

    // whoever runs the shop gives any, and isn't told of a limit
    const first = await add(HELPER, ["handle", "people"], lead);
    expect(first.data.me).toBeUndefined();
    expect(rightsOf(first.data, HELPER)).toEqual(["handle", "people"]);
    expect((await get<MyShopPage>(`/my/shops/${at.slug}`, lead)).data.me).toBeUndefined();
    // …a helper is: which one they are, and what they have to give
    expect((await get<HelpersPage>(panel, help)).data.me).toEqual({ email: HELPER, rights: ["handle", "people"] });

    // not to themselves, not one at a time, not by way of a second account
    expect(said(await setRights(at, HELPER, MANAGER, help))).toBe("403 forbidden");
    expect(said(await setRights(at, HELPER, ["handle", "people", "customers"], help))).toBe("403 forbidden");
    expect(rightsOf((await add(other, MANAGER, help)).data, other)).toEqual(["handle", "people"]);
    expect(rightsOf((await setRights(at, other, MANAGER, help)).data, other)).toEqual(["handle", "people"]);
    expect(rightsOf((await setRights(at, HELPER, MANAGER, second)).data, HELPER)).toEqual(["handle", "people"]);
    expect(said(await get(`/my/shops/${at.slug}/customers`, help))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/${at.slug}/customers`, second))).toBe("403 forbidden");
    // (asking again to add one that's there changes nothing, as ever)
    expect(rightsOf((await add(other, [], help)).data, other)).toEqual(["handle", "people"]);

    // what the owner gave beyond that stays: it isn't theirs to take, while what is theirs goes both ways
    expect(said(await setRights(at, other, ["handle", "customers", "people"]))).toBe("ok");
    expect(rightsOf((await setRights(at, other, [], help)).data, other)).toEqual(["customers"]);
    expect(rightsOf((await setRights(at, other, ["handle", "numbers"], help)).data, other)).toEqual(["handle", "customers"]);
    // one without 处理订单 can't give that one either
    expect(said(await setRights(at, HELPER, ["people"]))).toBe("ok");
    expect(rightsOf((await helpers(at, "add", "third@example.com", help)).data, "third@example.com")).toEqual([]);

    // with every right, they give every right (经理), and still not to themselves
    expect(said(await setRights(at, HELPER, MANAGER))).toBe("ok");
    const settings = await get<MyShopPage>(`/my/shops/${at.slug}`, help);
    expect(settings.data).toMatchObject({ helps: true, me: { email: HELPER, rights: MANAGER } });
    expect(rightsOf((await setRights(at, other, MANAGER, help)).data, other)).toEqual(MANAGER);
    expect(said(await setRights(at, HELPER, CLERK, help))).toBe("403 forbidden");
  });

  it("of two who change the same helper at once, neither undoes the other", async () => {
    const at = await start();
    const other = "helper2@example.com";
    expect(said(await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: other, rights: ["customers"] }, lead))).toBe("ok");
    // a helper gives 处理订单; between what was read and what's written, the owner takes 顾客资料 away
    const id = await shopId(at);
    let cut = false;
    const slow = {
      prepare: (sql: string) => {
        const made = env.DB.prepare(sql);
        if (cut || !sql.startsWith("UPDATE")) return made;
        cut = true;
        return { bind: (...args: unknown[]) => ({ run: async () => (await changeHelper(env.DB, id, other, () => []), made.bind(...args).run()) }) };
      },
    } as unknown as D1Database;
    expect(await changeHelper(slow, id, other, (was) => given(["handle", "people"], ["handle"], was))).toBe(true);
    expect(cut).toBe(true);
    expect((await get<HelpersPage>(`/my/shops/${at.slug}/helpers`, lead)).data.helpers).toMatchObject([{ email: other, rights: ["handle"] }]);
    expect(await changeHelper(env.DB, id, "absent@example.com", () => MANAGER)).toBe(false);
  });

  it("see the shop's orders and what waits to be done, and confirm, mark paid and handed over, weigh and give tracking numbers; with their name on what they did", async () => {
    const at = await start();
    expect(said(await get(`/my/offers/${at.id}`, help))).toBe("403 forbidden");
    expect(said(await helpers(at, "add", HELPER))).toBe("ok");
    const one = (await place(at, [["五常大米", 1000], ["手切羊肉片", 1500]], { name: "王小美", phone: "604-555-0311" })).data.order;
    const two = (await place(at, [["五常大米", 1000]], { name: "Leo", phone: "778-555-0312", how: "delivery", ruleId: at.rule("列治文"), address: "8888 No. 3 Rd, Richmond" })).data.order;
    const three = (await place(at, [["土鸡蛋", 1000]], { name: "李雷", phone: "604-555-0313" })).data.order;
    // home: the shop as a helper's, its group buy, what waits; nothing of how it's doing
    const home = (await get<MyHome>("/my", help)).data;
    const shop = home.shops.find((mine) => mine.slug === at.slug)!;
    expect(shop).toMatchObject({ role: "helper", pulse: { days: [], week: { sales: 0, orders: 0 }, todo: { confirm: 3, pay: 3, hand: 3 }, best: [], low: [] }, reviews: { stars: null, count: 0, waiting: 0 }, questions: { count: 0, waiting: 0 } });
    expect(shop.offers).toMatchObject([{ id: at.id, orders: 3, fresh: 3 }]);
    expect((await get<MyHome>("/my", lead)).data.shops.find((mine) => mine.slug === at.slug)).toMatchObject({ role: "full", rights: MANAGER, pulse: { week: { orders: 3 } } });
    // the group buy’s orders, identified by number
    const sheet = await get<MyOfferPage>(`/my/offers/${at.id}`, help);
    expect(sheet.status).toBe(200);
    expect(sheet.data.role).toBe("helper");
    expect(sheet.data.rights).toEqual(CLERK);
    expect(sheet.data.orders.map((order) => order.seq).sort()).toEqual([1, 2, 3]);
    expect((await get<MyOfferPage>(`/my/offers/${at.id}`, lead)).data.role).toBe("full");
    // a helper's moves, one by one and together
    expect(said(await move(one.code, { do: "confirm" }, SESSION.helper))).toBe("ok");
    expect(said(await move(one.code, { do: "paid", on: true }, SESSION.helper))).toBe("ok");
    expect(said(await move(one.code, { do: "weigh", lines: [{ itemId: at.item("手切羊肉片"), actual: 1400 }] }, SESSION.helper))).toBe("ok");
    expect(said(await move(one.code, { do: "picked", on: true }, SESSION.helper))).toBe("ok");
    expect(said(await move(two.code, { do: "track", track: "CP 1234" }, SESSION.helper))).toBe("ok");
    const batch = await post<BulkMoved>(`/my/offers/${at.id}/orders`, { do: "confirm", codes: [two.code, three.code] }, help);
    expect(batch.data).toMatchObject({ done: 2 });
    // …and the order says who did it
    const steps = (await get<StepsPage>(`/my/orders/${one.code}/steps`, help)).data.steps;
    expect(steps.filter((step) => step.who === "shop").map((step) => `${step.kind} ${step.name}`)).toEqual(["confirmed 小陈", "paid 小陈", "unpaid 小陈", "weighed 小陈", "picked 小陈"]);
    // not theirs: cancelling an order, answering a problem (with what's given back)
    expect(said(await move(three.code, { do: "cancel" }, SESSION.helper))).toBe("403 forbidden");
    expect(said(await move(three.code, { do: "refund" }, SESSION.helper))).toBe("403 forbidden");
    expect(said(await post(`/orders/${one.code}/issue`, { kind: "missing", words: "少了一袋" }, { tail: "0311" }))).toBe("ok");
    expect(said(await post(`/my/orders/${one.code}/issue`, { reply: "补给你", refund: 500, closed: true }, help))).not.toBe("ok");
    expect((await get<MyOfferPage>(`/my/offers/${at.id}`, help)).data.issues[one.code]).toMatchObject({ kind: "missing", closed: false, reply: "" });
    expect((await get<MyOfferPage>(`/my/offers/${at.id}`, help)).data.orders.find((order) => order.code === three.code)?.status).toBe("confirmed");
    // a group buy still being written isn't theirs to see, nor a code handed out by hand (the ones on the group buy's page are)
    const coded = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), title: "带码的团", deals: [{ kind: "spend", min: 5000, off: 500 }, { kind: "code", code: "VIP10", off: 0, percent: 10, min: 0, uses: null, once: false, shown: false }, { kind: "code", code: "HELLO5", off: 500, percent: 0, min: 0, uses: null, once: false, shown: true }] }, lead)).data.id;
    const draft = (await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), title: "还没写完的团", open: false }, lead)).data.id;
    expect((await get<MyOfferPage>(`/my/offers/${coded}`, lead)).data.deals.map((deal) => (deal.kind === "code" ? deal.code : "满减"))).toEqual(["满减", "VIP10", "HELLO5"]);
    expect((await get<MyOfferPage>(`/my/offers/${coded}`, help)).data.deals.map((deal) => (deal.kind === "code" ? deal.code : "满减"))).toEqual(["满减", "HELLO5"]);
    expect(said(await get(`/my/offers/${draft}`, help))).toBe("403 forbidden");
    expect((await get<MyOfferPage>(`/my/offers/${draft}`, lead)).status).toBe(200);
    expect((await get<MyHome>("/my", help)).data.shops.find((mine) => mine.slug === at.slug)!.offers.map((offer) => offer.id).sort()).toEqual([at.id, coded].sort());
    expect((await get<MyHome>("/my", lead)).data.shops.find((mine) => mine.slug === at.slug)!.offers.map((offer) => offer.id)).toContain(draft);
    // taken out: none of it any more
    expect(said(await helpers(at, "remove", HELPER))).toBe("ok");
    expect(said(await get(`/my/offers/${at.id}`, help))).toBe("403 forbidden");
    expect(said(await move(three.code, { do: "paid", on: true }, SESSION.helper))).toBe("404 notfound");
    expect((await get<MyHome>("/my", help)).data.shops.some((mine) => mine.slug === at.slug)).toBe(false);
  });

  it("have no part in the rest: the group buy's goods and times, the shop's page, its customers, coupons, reviews and questions, its helpers", async () => {
    const at = await start();
    expect(said(await helpers(at, "add", HELPER))).toBe("ok");
    const code = (await place(at, [["五常大米", 1000]], { phone: "604-555-0321" })).data.order.code;
    const doc = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, lead)).data;
    const not = async (res: Promise<{ status: number; data: unknown }>) => expect(said(await res)).toMatch(/^(403 forbidden|404 notfound)$/);
    await not(get(`/my/offers/${at.id}/doc`, help));
    await not(post(`/my/offers/${at.id}/doc`, { ...offerDoc(doc.offer.closesAt), title: "改个名" }, help));
    for (const what of ["close", "open", "opennow", "arrived", "unarrived"]) await not(post(`/my/offers/${at.id}`, { do: what, note: "" }, help));
    await not(post(`/my/shops/${at.slug}/offers`, offerDoc(Date.now() + DAY), help));
    await not(post(`/my/shops/${at.slug}/store`, {}, help));
    await not(get(`/my/shops/${at.slug}`, help));
    await not(post(`/my/shops/${at.slug}`, { name: "换个名字", kind: "leader", about: "", contact: "", pay: "", permit: "", tagline: "" }, help));
    await not(get(`/my/shops/${at.slug}/customers`, help));
    await not(post(`/my/shops/${at.slug}/customers/6045550321`, { note: "老顾客", tags: [] }, help));
    await not(get(`/my/shops/${at.slug}/gifts`, help));
    await not(post(`/my/shops/${at.slug}/gifts`, { off: 500, min: 0, days: 7, note: "", to: "all" }, help));
    await not(get(`/my/shops/${at.slug}/reviews`, help));
    await not(get(`/my/shops/${at.slug}/questions`, help));
    // (nothing changed)
    expect((await page(at)).offer).toMatchObject({ title: "本周大米团 · 周五到货", state: "open", arrived: null });
    expect((await get<MyOfferPage>(`/my/offers/${at.id}`, lead)).data.orders.find((order) => order.code === code)?.status).toBe("new");
  });

  it("hear of a new order on their phones after those who run the shop; the mail, and the word of a question or a problem, go to those who run it alone", async () => {
    const at = await start();
    expect(said(await helpers(at, "add", HELPER))).toBe("ok");
    const id = await shopId(at);
    expect(await membersOf(env.DB, id, 5)).toEqual(["leader@example.com"]);
    expect(await membersOf(env.DB, id, 5, true)).toEqual(["leader@example.com", HELPER]);
    expect(await membersOf(env.DB, id, 1, true)).toEqual(["leader@example.com"]);
    await mails();
    expect((await place(at, [["五常大米", 1000]], { phone: "604-555-0331" })).status).toBe(201);
    expect((await mails()).map((mail) => mail.to)).toEqual(["leader@example.com"]);
  });

  it("may still ask for a shop of their own: helping at one isn't running one", async () => {
    const at = await start();
    expect(said(await helpers(at, "add", "helper2@example.com"))).toBe("ok");
    const slug = `ask-${makeCode(rand, 8, true)}`;
    const asked = await post<Made>("/my/apply", { slug, name: "小周的小厨房", kind: "kitchen", about: "每周三开团。", contact: "微信 zhou-1", pay: "e-Transfer: zhou@example.com", permit: "", note: "", declared: DECLARATION }, { session: SESSION.helper2 });
    expect(asked.status).toBe(201);
    const shops = (await get<MyHome>("/my", { session: SESSION.helper2 })).data.shops;
    expect(shops.find((mine) => mine.slug === at.slug)?.role).toBe("helper");
    expect(shops.find((mine) => mine.slug === slug)).toMatchObject({ role: "full", status: "pending" });
  });
});

describe("卖出第一单 (a shop's first sale)", () => {
  it("keeps one first sale and sends exactly one first-sale push for simultaneous orders", async () => {
    const at = await start();
    await pushed();
    const mine = await phone("first");
    const session = SESSION.leader;
    expect((await post<PushState>("/my/push", { do: "on", sub: mine.sub, lang: "zh" }, { session })).status).toBe(200);
    const orders = await Promise.all([place(at, [["五常大米", 1000]]), place(at, [["五常大米", 2000]])]);
    expect(orders.map((one) => one.status)).toEqual([201, 201]);
    const shop = (await get<MyHome>("/my", { session })).data.shops.find((one) => one.slug === at.slug);
    expect(shop?.firstAt).toBeTypeOf("number");
    const messages = await Promise.all(to(await pushed(), mine.endpoint).map(mine.read));
    expect(messages).toHaveLength(2);
    expect(messages.filter((one) => one.t.startsWith("卖出第一单啦"))).toHaveLength(1);
  });

  it("keeps when a shop's first order came in, for its home to cheer: none before, the first's time after, the same after the next; its helpers' homes and a shop that sold before it was kept say nothing", async () => {
    const at = await start();
    const first = async (session: string) => (await get<MyHome>("/my", { session })).data.shops.find((one) => one.slug === at.slug)?.firstAt;
    expect(await first(SESSION.leader)).toBeNull();
    const before = Date.now();
    expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
    expect(await first(SESSION.leader)).not.toBeNull();
    const when = (await first(SESSION.leader))!;
    expect(when).toBeGreaterThanOrEqual(before);
    expect(when).toBeLessThanOrEqual(Date.now());
    expect((await place(at, [["五常大米", 1000]])).status).toBe(201);
    expect(await first(SESSION.leader)).toBe(when);
    expect((await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: "helper@example.com" }, { session: SESSION.leader })).status).toBe(200);
    expect(await first(SESSION.helper)).toBeNull();
    // a shop that sold before this was kept: its next order is no first
    const old = await start();
    expect((await place(old, [["五常大米", 1000]])).status).toBe(201);
    await expect.poll(() => (async () => (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === old.slug)?.firstAt)()).not.toBeNull();
    await env.DB.prepare("UPDATE shops SET first_order_at = NULL WHERE slug = ?").bind(old.slug).run();
    expect((await place(old, [["五常大米", 1000]])).status).toBe(201);
    await new Promise((done) => setTimeout(done, 200));
    expect((await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === old.slug)?.firstAt).toBeNull();
  });
});

describe("站长 · 增长", () => {
  type GrowthPage = import("../src/api").GrowthPage;
  const path = "/owner/growth";
  const owner = { session: SESSION.owner };
  it("keeps anonymous events, limits each device and returns only period counts", async () => {
    const device = "d_abcdefghijklmnop";
    const send = async (events: unknown, agent = "Safari", ip = network) => {
      const req = new Request("https://changle.ca/tuan/api/e", {
        method: "POST", cf: { city: "Richmond" },
        headers: { "content-type": "application/json", "user-agent": agent, "cf-connecting-ip": ip },
        body: JSON.stringify({ device, session: "s_qrstuvwxyzabcdef", source: "xhs", lang: "zh", events }),
      });
      expect((await worker.fetch(req, env)).status).toBe(204);
    };
    const view = { kind: "view", page: "buy", shop: "tea", offer: "abcdefgh" };
    await send([view], "Playwright");
    await send([view], "HeadlessChrome");
    await send([view], "Safari", "160.79.111.255");
    await send([view], "Safari", "153.61.223.255");
    await send(null);
    await send([view, view, { ...view, page: "shop" }, { ...view, kind: "add" },
      { ...view, kind: "checkout" }, { ...view, kind: "order", page: "order", code: "SECRET" },
      { kind: "search", page: "home", q: "茶", n: 0 }]);
    const rows = (await env.DB.prepare("SELECT * FROM events WHERE device=?").bind(device).all()).results;
    expect(rows).toHaveLength(7);
    expect(rows[0].city).toBe("Richmond");
    expect(JSON.stringify(rows)).not.toContain(network);
    expect(JSON.stringify(rows)).not.toContain("SECRET");
    const data = (await get<GrowthPage>(path, owner)).data;
    expect(JSON.stringify(data)).not.toContain(device);
    expect(data.events.at(-1)).toEqual({
      funnel: [1, 1, 1, 1], directAdds: 0, extra: { seen: 0, added: 0 },
      sources: [{ source: "xhs", devices: 1, orders: 1 }],
      searches: { helped: [], missing: [] },
      shops: [],
    });
    expect(data.events.at(-2)?.funnel).toEqual([0, 0, 0, 0]);
    for (let i = 0; i < 14; i++) await send(Array(20).fill(view));
    await send(Array(13).fill(view));
    await send([view]);
    const count = () => env.DB.prepare("SELECT count(*) AS n FROM events WHERE device=?").bind(device).first("n");
    expect(await count()).toBe(300);
    await env.DB.prepare("UPDATE events SET at=? WHERE device=? AND kind='order'").bind(Date.now() - 181 * DAY, device).run();
    await worker.scheduled({} as ScheduledController, env);
    expect(await count()).toBe(299);
  });


  it("requires the owner and a week or month", async () => {
    expect(said(await get(path))).toBe("401 signin");
    expect(said(await get(path, { session: SESSION.leader }))).toBe("403 forbidden");
    expect(said(await get(path + "?by=year", owner))).toBe("400 bad");
  });

  it("counts standing orders across admitted shops without identifying anyone", async () => {
    // Other tests in this file have shops in the same database.
    const before = (await get<GrowthPage>(path, owner)).data;
    const { total, now } = before.growth;
    const a = await start();
    const b = await start();
    const pending = await start();
    const rice: [string, number][] = [["五常大米", 1000]];
    const first = (await place(a, rice, { source: "poster", phone: "672-555-0141" })).data.order;
    await place(b, rice, { source: "poster", phone: "672-555-0141" });
    await place(b, rice, { source: "home", phone: "672-555-0142" });
    const gone = (await place(a, rice, { source: "wechat", phone: "604-555-0152" })).data.order;
    expect((await move(gone.code, { do: "cancel" })).status).toBe(200);
    expect((await place(pending, rice, { source: "friend", phone: "604-555-0153" })).status).toBe(201);
    await env.DB.prepare("UPDATE shops SET status = 'pending' WHERE slug = ?").bind(pending.slug).run();
    await env.DB.prepare("UPDATE shops SET status = 'paused' WHERE slug = ?").bind(b.slug).run();
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE slug = ?").bind(a.slug).run();

    const got = await get<GrowthPage>(path, owner);
    expect(got.status).toBe(200);
    expect(JSON.stringify(got.data)).not.toMatch(/@|email|phone|name|6725550141|王阿姨/);
    const { growth, sources } = got.data;
    expect(growth.by).toBe("week");
    expect(growth.total).toEqual({
      orders: total.orders + 3, sales: total.sales + first.goods * 3, shops: total.shops + 2,
      applied: total.applied, opened: total.opened + 2, sold: total.sold + 2,
      buyers: total.buyers + 2, newBuyers: total.newBuyers + 2, again: total.again,
    });
    expect(growth.now).toEqual({ live: now.live + 1, listed: now.listed, sold: now.sold + 2, waiting: now.waiting });
    for (const [source, count] of [["poster", 2], ["home", 1]] as const) {
      const prior = before.sources.find(row => row.source === source);
      expect(sources).toContainEqual({
        source, handed: prior?.handed ?? 0, orders: (prior?.orders ?? 0) + count, sales: (prior?.sales ?? 0) + first.goods * count,
      });
    }
    expect(sources.reduce((sum, row) => sum + row.orders, 0)).toBe(growth.total.orders);
    expect((await get<GrowthPage>(path + "?by=month", owner)).data.growth.by).toBe("month");
  });

  it("counts a shop once when it asks, opens and makes its first sale", async () => {
    async function thisWeek() {
      const { data } = await get<GrowthPage>(path, owner);
      expect(JSON.stringify(data)).not.toMatch(/@|email|小厨房/);
      return { ...data.growth.periods.at(-1)!, waiting: data.growth.now.waiting };
    }
    const { applied, opened, sold, waiting } = await thisWeek();
    const slug = `ask-${makeCode(rand, 8, true)}`;
    const merchant = { session: SESSION.asker1, from: "198.51.100.71" };
    const asking = {
      slug, name: "小厨房", kind: "kitchen", about: "每周三开团。", contact: "微信 kitchen-1",
      pay: "e-Transfer: kitchen@example.com", permit: "", note: "", declared: DECLARATION,
    };
    expect((await post("/my/apply", asking, merchant)).status).toBe(201);
    expect(said(await post("/my/apply", asking, merchant))).toBe("ok");
    expect(await thisWeek()).toMatchObject({ applied: applied + 1, waiting: waiting + 1, opened, sold });

    const reviewed = (await get<MyHome>("/my", owner)).data.applications?.find(a => a.shop.slug === slug) as Application & { revision: string };
    expect(said(await post(`/admin/applications/${slug}`, { do: "accept", revision: reviewed.revision }, owner))).toBe("ok");
    expect(await thisWeek()).toMatchObject({ applied: applied + 1, waiting, opened: opened + 1, sold });

    const made = await post<Made>(`/my/shops/${slug}/offers`, offerDoc(Date.now() + DAY), merchant);
    const offer = (await get<OfferPage>(`/offers/${made.data.id}`)).data;
    const purchase = await post(`/offers/${made.data.id}/orders`, {
      key: key(), name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: offer.points[0].id,
      lines: [{ itemId: offer.items[0].id, qty: 1000 }],
    });
    expect(purchase.status).toBe(201);
    expect(await thisWeek()).toMatchObject({ applied: applied + 1, waiting, opened: opened + 1, sold: sold + 1 });
  });
});

describe("long names, past what D1 lets a LIKE pattern be (50 bytes)", () => {
  it("a good with a long name still has its page's counts, and a long phrase still finds it", async () => {
    // 30 Chinese characters: 90 bytes
    const long = "东北五常稻花香大米新米上市真空包装十公斤装每袋都是今年新米";
    const at = await start({ items: [{ section: "米面", name: long, variant: "10kg", price: 9800, unit: "bag" }, { section: "米面", name: long, variant: "5kg", price: 5200, unit: "bag" }] });
    const shown = (await get<OfferPage>(`/offers/${at.id}`)).data;
    const [big] = shown.items;
    const placed = await post<OrderPage>(`/offers/${at.id}/orders`, { key: key(), name: "王小美", phone: "604-555-0131", how: "pickup", pickupId: shown.points[0].id, lines: [{ itemId: big.id, qty: 1000 }] });
    expect(said(placed)).toBe("ok");
    const talk = await get<GoodTalk>(`/offers/${at.id}/goods/${big.id}`);
    expect(said(talk)).toBe("ok");
    expect((await get<OfferPage>(`/offers/${at.id}`)).data.items.map((item) => item.ordered)).toEqual([1, 1]);
    // the whole long name typed, and a long part of it, find both of its options; so do Latin letters in any case
    const find = async (q: string) => (await get<SearchPage>(`/search?q=${encodeURIComponent(q)}`)).data;
    expect((await find(long)).goods.filter((good) => good.name === long).map((good) => good.variant)).toEqual(["10kg", "5kg"]);
    expect((await find(long.slice(4, 24))).goods.filter((good) => good.name === long)).toHaveLength(2);
    expect((await find(`${long.slice(0, 20)} 10KG`)).goods.filter((good) => good.name === long).map((good) => good.variant)).toEqual(["10kg"]);
  });
});

describe("T33 到货提醒续送", () => {
  const tick = () => worker.scheduled({} as ScheduledController, env);

  it.each([91, 201])("sends once for each of %i waiting orders, even across repeated runs", async (n) => {
    const at = await start();
    const buyer = await phone("batch");
    const gone = await phone("gone/batch");
    const first = (await place(at, [["五常大米", 1000]])).data.order.code;
    await env.DB.prepare(`WITH RECURSIVE nums(i) AS (VALUES(2) UNION ALL SELECT i+1 FROM nums WHERE i < ?)
      INSERT INTO orders(code, offer_id, seq, client_key, name, phone, phone_key, how, pickup_id, goods, pieces, created_at, updated_at)
      SELECT code||'-'||i, offer_id, i, 'key'||i, name, phone, phone_key, how, pickup_id, goods, pieces, created_at, updated_at
      FROM orders, nums WHERE code = ?`).bind(n, first).run();
    await env.DB.prepare(`INSERT INTO push_subs(kind, ref, endpoint, p256dh, auth, created_at)
      SELECT 'order', code, ? || seq, ?, ?, created_at FROM orders WHERE offer_id = ?`)
      .bind(buyer.endpoint, buyer.sub.keys.p256dh, buyer.sub.keys.auth, at.id).run();
    await env.DB.prepare("INSERT INTO push_subs(kind, ref, endpoint, p256dh, auth, created_at) VALUES ('order', ?, ?, ?, ?, ?)")
      .bind(first, gone.endpoint, gone.sub.keys.p256dh, gone.sub.keys.auth, Date.now()).run();
    const arrive = () => post(`/my/offers/${at.id}`, { do: "arrived" }, { session: SESSION.leader });
    await pushed();
    expect(said(await arrive())).toBe("ok");
    const sent = await pushed();
    expect(sent.length).toBeLessThanOrEqual(40);
    for (let i = 0; i < Math.ceil(n / 40); i++) {
      await tick();
      const batch = await pushed();
      expect(batch.length).toBeLessThanOrEqual(40);
      sent.push(...batch);
    }
    expect(sent.map((one) => one.endpoint).sort()).toEqual(Array.from({ length: n }, (_, i) => buyer.endpoint + (i + 1)).sort());
    expect(await env.DB.prepare("SELECT 1 FROM push_subs WHERE endpoint = ?").bind(gone.endpoint).first()).toBeNull();
    await arrive();
    await tick();
    expect(await pushed()).toEqual([]);
  });

  it("retries a temporary failure once, including two orders on the same phone, and resets on a new arrival", async () => {
    const at = await start();
    const buyer = await phone("shared");
    const codes = [];
    for (const item of ["五常大米", "黄小米"]) {
      const { code } = (await place(at, [[item, 1000]])).data.order;
      codes.push(code);
      expect(said(await post(`/orders/${code}/push`, { do: "on", sub: buyer.sub }, { tail: "0134" }))).toBe("ok");
    }
    const now = Date.now();
    await pushed();
    await announceArrival(env.DB, at.id, "", now);
    let attempts = 0;
    const flaky = { ...env, PUSH_SINK: { fetch: async () => new Response(null, { status: ++attempts === 1 ? 503 : 201 }) } };
    await Promise.all([tellArrived(flaky, now, at.id), tellArrived(flaky, now, at.id)]);
    expect(attempts).toBe(2);
    expect(await tellArrived(env, now, at.id)).toBe(0);
    const later = now + 10 * 60_000;
    expect(await tellArrived(env, later, at.id)).toBe(1);
    expect(await tellArrived(env, later, at.id)).toBe(0);
    expect(to(await pushed(), buyer.endpoint)).toHaveLength(1);
    await announceArrival(env.DB, at.id, null, later);
    await announceArrival(env.DB, at.id, "again", later);
    await tellArrived(env, later, at.id);
    const messages = await Promise.all(to(await pushed(), buyer.endpoint).map(buyer.read));
    expect(messages.map((one) => one.u).sort()).toEqual(codes.map((code) => `/tuan/o/${code}`).sort());
  });
});

describe("T35 shared order lock", () => {
  it("excludes a locked order everywhere while both good orders still work", async () => {
    const a = await start();
    const b = await start();
    const buy = async (at: Started) => ({ code: (await place(at, [["五常大米", 1000]])).data.order.code, tail: "0134" });
    const locked = await buy(a);
    const good = [await buy(b), await buy(b)];
    const orders = [locked, ...good];
    for (let n = 0; n < 30; n++) {
      await get(`/orders/${locked.code}`, { tail: "9999", from: `192.0.2.${n + 1}` });
    }
    expect(said(await get(`/orders/${locked.code}`, locked))).toBe("429 locked");
    const mine = await post<{ orders: MineCard[] }>("/orders/mine", { orders });
    expect(mine.data.orders.map((o) => o.code).sort()).toEqual(good.map((o) => o.code).sort());
    const picks = await post<ForYouPage>("/foryou", { orders });
    expect([...new Set(picks.data.goods.map((g) => g.offerId))]).toEqual([b.id]);
    const { sub } = await phone("shared-lock");
    expect((await post<PushState>("/orders/push", { do: "on", sub, orders })).data).toEqual({ on: true, orders: 2 });
    const saved = await env.DB.prepare("SELECT ref FROM push_subs WHERE kind = 'order' AND endpoint = ?").bind(sub.endpoint).all<{ ref: string }>();
    expect(saved.results.map((row) => row.ref).sort()).toEqual(good.map((o) => o.code).sort());
  });

  it("counts batch failures equally for issued and unknown codes", async () => {
    const at = await start();
    const code = (await place(at, [["五常大米", 1000]])).data.order.code;
    const orders = [code, "K7M2PQ"].map((code) => ({ code, tail: "9999" }));
    const { sub } = await phone("batch-lock");
    for (let n = 0; n < 30; n++) {
      const path = ["/orders/mine", "/foryou", "/orders/push"][n % 3];
      expect(said(await post(path, { orders, sub, do: "on" }, { from: `192.0.2.${n + 51}` }))).toBe("ok");
    }
    for (const one of orders) expect(said(await get(`/orders/${one.code}`, one))).toBe("429 locked");
  });
});

describe("T35 private customer notes", () => {
  it("accepts the number in the body and still accepts cached clients", async () => {
    const at = await start();
    const phone = "6045550178";
    await place(at, [["五常大米", 1000]], { phone });
    const path = `/my/shops/${at.slug}/customers`;
    const note = { note: "测试备注", tags: [] };
    const session = SESSION.leader;
    expect((await post(path, { ...note, phone }, { session })).data).toEqual(note);
    expect((await post(`${path}/${phone}`, note, { session })).data).toEqual(note);
    expect(said(await post(path, { ...note, phone: "invalid" }, { session }))).toBe("400 bad");
  });

  it("logs only the route shape and error kind when saving fails", async () => {
    const at = await start();
    const phone = "6045550179";
    await place(at, [["五常大米", 1000]], { phone });
    await env.DB.prepare(`CREATE TRIGGER fail_note BEFORE INSERT ON customer_notes BEGIN SELECT RAISE(ABORT, 'private ${phone}'); END`).run();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      for (const suffix of [`/${phone}`, ""]) {
        log.mockClear();
        const result = await post(`/my/shops/${at.slug}/customers${suffix}`, { phone, note: "private", tags: [] }, { session: SESSION.leader });
        expect(said(result)).toBe("500 failed");
        expect(log.mock.calls).toEqual([["tuan", "POST /api/my/shops/:slug/customers", "Error"]]);
      }
      // (T135: the owner's 出错的地方 is told the same, and no more)
      const { results } = await env.DB.prepare("SELECT what, place, page, browser, n FROM faults WHERE place LIKE '%customers'").all();
      expect(results).toEqual([{ what: "Error", place: "POST /api/my/shops/:slug/customers", page: "server", browser: "", n: 2 }]);
      expect(JSON.stringify((await env.DB.prepare("SELECT * FROM faults").all()).results)).not.toMatch(new RegExp(`${phone}|private`));
    } finally {
      log.mockRestore();
      await env.DB.prepare("DROP TRIGGER fail_note").run();
    }
  });
});

describe("T29 B8 home store ways", () => {
  it.each([101, 150])("returns each card's own ways among %i listed stores", async (count) => {
    await get("/home"); // let the Worker create the tables
    const ids = JSON.stringify(Array.from({ length: count }, (_, i) => `b${count}${String(i).padStart(4, "0")}`));
    await env.DB.batch([
      env.DB.prepare("UPDATE shops SET listed = 0"),
      env.DB.prepare("INSERT INTO shops (id, slug, name, status, listed, created_at) SELECT value, value, value, 'live', 1, key FROM json_each(?)").bind(ids),
      env.DB.prepare("INSERT INTO offers (id, shop_id, title, kind, status, closes_at, created_at) SELECT value, value, value, 'store', 'open', ?, key FROM json_each(?)").bind(STORE_CLOSES, ids),
      env.DB.prepare("INSERT INTO pickup_points (id, offer_id, pos, name) SELECT value, value, 0, value FROM json_each(?)").bind(ids),
      env.DB.prepare("INSERT INTO delivery_rules (id, offer_id, pos, label) SELECT value, value, 0, value FROM json_each(?)").bind(ids),
    ]);
    const home = await get<HomePage>("/home");
    expect(home.status).toBe(200);
    expect(home.data.shops).toHaveLength(60);
    for (const shop of home.data.shops) expect(shop.ways).toEqual({ pickups: 1, areas: [shop.slug], post: false });
  });
});

describe("T28 · stores keep taking orders", () => {
  async function store(): Promise<Started> {
    const { slug } = await start();
    const leader = { session: SESSION.leader };
    const id = (await post<Made>(`/my/shops/${slug}/store`, {}, leader)).data.id;
    const path = `/my/offers/${id}/doc`;
    const { title } = (await get<MyOfferDoc>(path, leader)).data.offer;
    const doc = offerDoc(Date.now() + DAY);
    doc.items[3].stock = 1000;
    const deals = [{ kind: "code", code: "ONCE", off: 200, once: true, shown: true }];
    expect(said(await post(path, { ...doc, title, open: true, deals }, leader))).toBe("ok");
    const mine = (await get<MyOfferPage>(`/my/offers/${id}`, leader)).data;
    return { slug, id, item: (name) => mine.items.find((i) => i.name.startsWith(name))!.id,
      point: (name) => mine.points.find((p) => p.name.startsWith(name))!.id, rule: () => mine.rules[0].id };
  }

  const rice = (at: Started, more = {}) => place(at, [["五常大米", 1000]], more);
  const millet = (at: Started) => place(at, [["黄小米", 1000]]);
  const handOver = async (code: string) => expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");

  it.each(["store", "group"])("%s: five handovers and a sixth order", async (kind) => {
    const at = kind === "store" ? await store() : await start();
    for (let i = 0; i < 5; i++) await handOver((await rice(at)).data.order.code);
    expect(said(await rice(at))).toBe(kind === "store" ? "ok" : "409 many");
    await stockAgrees(at);
  });

  it.each(["store", "group"])("%s: a cancelled #500 is never reused", async (kind) => {
    const at = kind === "store" ? await store() : await start();
    const { code } = (await rice(at)).data.order;
    await env.DB.prepare("UPDATE orders SET seq = 500 WHERE code = ?").bind(code).run();
    expect(said(await post(`/orders/${code}/cancel`, {}, { tail: "0134" }))).toBe("ok");
    const next = await rice(at);
    if (kind === "store") expect(next.data.order.seq).toBe(501);
    else expect(said(next)).toBe("409 full");
    await stockAgrees(at);
  });

  it("counts new and confirmed orders, even in a race for fifth place, and replays the winner", async () => {
    const at = await store();
    expect(said(await move((await rice(at)).data.order.code, { do: "confirm" }))).toBe("ok");
    for (let i = 0; i < 3; i++) expect(said(await rice(at))).toBe("ok");
    const keys = [key(), key(), key()];
    const results = await Promise.all(keys.map((key) => rice(at, { key })));
    expect(results.map(said).sort()).toEqual(["409 many", "409 many", "ok"]);
    const won = results.findIndex((r) => said(r) === "ok");
    expect((await rice(at, { key: keys[won] })).data.order.code).toBe(results[won].data.order.code);
    expect(said(await rice(at))).toBe("409 many");
    expect(await leftOf(at, "五常大米")).toBe(35000);
    expect((await sheets(at)).orders).toHaveLength(5);
    await stockAgrees(at);
  });

  it("resets only store quantities at Vancouver midnight, including handed-over goods but excluding cancellations", async () => {
    const { vi } = await import("vitest");
    const midnight = vancouverTime("2027-02-02", 0);
    const clock = vi.spyOn(Date, "now").mockReturnValue(midnight - 1);
    try {
      const at = await store();
      const group = await start();
      expect(said(await place(group, [["黄小米", 2000]]))).toBe("ok");
      const cancelled = (await millet(at)).data.order.code;
      expect(said(await post(`/orders/${cancelled}/cancel`, {}, { tail: "0134" }))).toBe("ok");
      await handOver((await millet(at)).data.order.code);
      const second = (await millet(at)).data.order.code;
      expect(said(await millet(at))).toBe("409 perbuyer");
      await handOver((await rice(at, { code: "ONCE" })).data.order.code);
      clock.mockReturnValue(midnight);
      expect(said(await place(at, [["黄小米", 2000]]))).toBe("ok");
      expect(said(await millet(group))).toBe("409 perbuyer");
      expect(said(await rice(at, { code: "ONCE" }))).toBe("409 codeonce");
      expect(await leftOf(at, "五常大米")).toBe(39000);
      const edit = (qty: number) => post(`/orders/${second}`, order(at, [["黄小米", qty]]), { tail: "0134" });
      expect(said(await edit(1000))).toBe("ok");
      expect(said(await edit(2000))).toBe("409 perbuyer");
      await stockAgrees(at);
    } finally {
      clock.mockRestore();
    }
  });

  it("an edit and a new order cannot both take the last daily unit", async () => {
    const at = await store();
    const { code } = (await millet(at)).data.order;
    const edit = post(`/orders/${code}`, order(at, [["黄小米", 2000]]), { tail: "0134" });
    expect((await Promise.all([edit, millet(at)])).map(said).sort()).toEqual(["409 perbuyer", "ok"]);
    expect((await sheets(at)).summary.goods).toBe(1760);
    await stockAgrees(at);
  });

  it("allows only one of two phones to take the last box", async () => {
    const at = await store();
    const both = await Promise.all(["6045550101", "6045550102"].map((phone) => place(at, [["土鸡蛋", 1000]], { phone })));
    expect(both.map(said).sort()).toEqual(["409 soldout", "ok"]);
    expect(await leftOf(at, "土鸡蛋")).toBe(0);
    expect((await sheets(at)).orders).toHaveLength(1);
    await stockAgrees(at);
  });

  it("allows one use of a coupon and one last daily unit under concurrent submissions", async () => {
    const at = await store();
    const coupon = () => rice(at, { code: "ONCE" });
    const both = await Promise.all([coupon(), coupon()]);
    expect(both.map(said).sort()).toEqual(["409 codeonce", "ok"]);
    expect(both.find((r) => said(r) === "ok")!.data.order.off).toBe(200);
    expect(said(await millet(at))).toBe("ok");
    expect((await Promise.all([millet(at), millet(at)])).map(said).sort()).toEqual(["409 perbuyer", "ok"]);
    expect((await sheets(at)).orders).toHaveLength(3);
    await stockAgrees(at);
  });
});

describe("T31 – owner shop changes", () => {
  const save = (body: unknown) => post("/admin/shops", body, { session: SESSION.owner });
  async function paused() {
    const slug = "guard-" + makeCode(rand, 8, true);
    const members = ["fixture-a@example.com", "fixture-b@example.com"];
    expect(said(await save({ slug, name: "样例店", status: "paused", demo: true, kind: "farm", contact: "样例", members }))).toBe("ok");
    return slug;
  }

  it("renames a paused demo shop without changing access or other fields", async () => {
    const slug = await paused();
    expect(said(await save({ action: "update", slug, name: "新样例店" }))).toBe("ok");
    const shop = await env.DB.prepare("SELECT id, name, status, demo, category, contact FROM shops WHERE slug = ?").bind(slug).first<{ id: string }>();
    expect(shop).toMatchObject({ name: "新样例店", status: "paused", demo: 1, category: "farm", contact: "样例" });
    expect((await membersOf(env.DB, shop!.id, 10)).sort()).toEqual(["fixture-a@example.com", "fixture-b@example.com"]);
  });

  it("refuses to create over an existing slug", async () => {
    const slug = await paused();
    expect((await save({ slug, name: "冲突", members: ["fixture-c@example.com"] })).status).toBe(409);
  });

  it("only changes access on explicit instructions and never creates on update", async () => {
    const slug = await paused();
    const action = "update";
    expect((await save({ action, slug: "absent-" + makeCode(rand, 8, true), name: "样例" })).status).toBe(404);
    expect((await save({ action, slug, status: null })).status).toBe(400);
    expect((await save({ action, slug, demo: "false" })).status).toBe(400);
    expect((await save({ action, slug, members: [] })).status).toBe(400);
    expect((await save({ action, slug, status: "live", demo: false })).status).toBe(200);
    expect((await save({ action, slug, members: ["fixture-c@example.com"] })).status).toBe(200);
    const shop = await env.DB.prepare("SELECT id, status, demo FROM shops WHERE slug = ?").bind(slug).first<{ id: string }>();
    expect(shop).toMatchObject({ status: "live", demo: 0 });
    expect(await membersOf(env.DB, shop!.id, 10)).toEqual(["fixture-c@example.com"]);
  });
});

describe("T30 notification rights", () => {
  const email = "helper@example.com";
  const change = async (at: Started, action: string) => {
    expect(said(await post(`/my/shops/${at.slug}/helpers`, { do: action, email, rights: action === "rights" ? [] : CLERK }, { session: SESSION.leader }))).toBe("ok");
  };
  it("sends neither button nor pass to a read-only helper", async () => {
    const at = await start();
    await change(at, "add");
    await change(at, "rights");
    const helper = await phone("readonly");
    await post("/my/push", { do: "on", sub: helper.sub }, { session: SESSION.helper });
    await place(at, [["五常大米", 1000]]);
    const message = await helper.read(to(await pushed(), helper.endpoint)[0]);
    expect(message.a).toBeUndefined();
    expect(message.k).toBeUndefined();
  });

  it.each(["rights", "remove", "elsewhere", "cancel"])("rechecks at tap without changing order or timeline: %s", async scenario => {
    const at = await start();
    await change(scenario === "elsewhere" ? await start() : at, "add");
    const { code } = (await place(at, [["五常大米", 1000]])).data.order;
    const pass = await actPass(await pushKeys(env.DB, Date.now()), { code, email, lang: "en" }, Date.now());
    if (scenario === "cancel") expect(said(await move(code, { do: "cancel" }))).toBe("ok");
    else if (scenario !== "elsewhere") await change(at, scenario);
    const snapshot = async () => [
      await env.DB.prepare("SELECT * FROM orders WHERE code=?").bind(code).first(),
      (await get<StepsPage>(`/my/orders/${code}/steps`, { session: SESSION.leader })).data.steps,
    ];
    const before = await snapshot();
    const result = await post<PushActed>("/push/act", { do: "confirm", pass });
    expect.soft(await snapshot()).toEqual(before);
    if (scenario === "cancel") expect(result.data.t).toBe("This order was cancelled");
    else expect(result.status).toBe(scenario === "rights" ? 403 : 404);
  });
});

describe("T30 lock screens", () => {
  it.each(["zh", "en"] as const)("shows only events and sequence numbers in %s", async lang => {
    const { loadBook, orderByCode } = await import("../src/server/store");
    const { hereMessage, issueMessage, issueAnswerMessage, questionMessage, giftMessage } = await import("../src/engine/push");
    const at = await start();
    const { code } = (await place(at, [["五常大米", 1000]])).data.order;
    const book = (await loadBook(env.DB, at.id))!;
    const words = "虚构门牌 8888";
    const order = { ...(await orderByCode(env.DB, code))!, seq: 12, name: "虚构买家", hereNote: words };
    const messages = [
      hereMessage(lang, book, order),
      issueMessage(lang, book, order, { kind: "missing", words }),
      issueAnswerMessage(lang, book, order, { reply: words, closed: false, refund: 500 }),
      questionMessage(lang, "test", "test-shop", words, words),
      giftMessage(lang, { id: "test", name: words, note: words, off: 500, min: 0, until: Date.now() }),
    ];
    for (const { t, b } of messages) expect.soft(t + b).not.toMatch(/虚构|8888/);
    expect(messages.map(m => m.b)).toEqual(["#12", "#12", "#12", "", ""]);
  });
});

describe("T30 growth searches", () => {
  it("requires five distinct devices and keeps private searches without words", async () => {
    const searches = async () => (await get<import("../src/api").GrowthPage>("/owner/growth", { session: SESSION.owner })).data.events.at(-1)!.searches!.missing;
    for (const suffix of "aabcde") {
      const device = "d_abcdefghijklmno" + suffix;
      const events = ["BUTTER", "V6B 1A1"].map(q => ({ kind: "search", page: "home", q, n: 0 }));
      const req = new Request("https://changle.ca/tuan/api/e", {
        method: "POST", headers: { "content-type": "application/json", "user-agent": "Safari", "cf-connecting-ip": network },
        body: JSON.stringify({ device, session: "s_qrstuvwxyzabcdef", source: "xhs", lang: "zh", events }),
      });
      expect((await worker.fetch(req, env)).status).toBe(204);
      if (suffix === "d") expect.soft(await searches()).toEqual([]);
    }
    expect.soft(await searches()).toEqual([{ q: "butter", devices: 5 }]);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM events WHERE kind='search' AND device GLOB 'd_abcdefghijklmno[a-e]' AND q IS NULL").first("n")).toBe(12);
  });
});

describe("T53 · merchant retries and concurrent edits", () => {
  const leader = { session: SESSION.leader };

  it("M01 · concurrent retries send one coupon and replay the first answer even at the daily limit", async () => {
    const at = await start();
    const placed = await place(at, [["五常大米", 1000]], { phone: "604-555-0153" });
    expect(placed.status).toBe(201);
    const path = `/my/shops/${at.slug}/gifts`;
    const terms = { key: key(), who: "picked", phones: ["6045550153"], off: 500, min: 0, days: 14, note: "松塔券" };
    const send = (body = terms) => post<GiftsPage>(path, body, leader);
    const [first, retry] = await Promise.all([send(), send()]);
    expect(first.status).toBe(200);
    expect(retry.data).toEqual(first.data);
    expect((await get<GiftsPage>(path, leader)).data).toMatchObject({ left: 2, batches: [{ sent: 1 }] });
    const mine = await post<MinePage>("/orders/mine", { orders: [{ code: placed.data.order.code, tail: "0153" }] });
    expect(mine.data.gifts).toHaveLength(1);
    for (const left of [1, 0]) expect((await send({ ...terms, key: key() })).data.left).toBe(left);
    expect((await send()).data).toEqual(first.data);
    expect(said(await send({ ...terms, key: key() }))).toBe("429 giftlimit");
    expect(said(await post(path, terms, { session: SESSION.visitor }))).toBe("403 forbidden");
  });

  for (const role of ["leader", "owner"] as const) {
    it(`M05 · ${role} gets the same group buy on concurrent and later retries, within this shop only`, async () => {
      const at = await start();
      const form = { ...offerDoc(Date.now() + DAY), title: "松塔周三团", key: key() };
      const send = (slug = at.slug, body = form) => post<Made>(`/my/shops/${slug}/offers`, body, { session: SESSION[role] });
      const [first, retry] = await Promise.all([send(), send()]);
      expect(first.status).toBe(201);
      expect(retry.data).toEqual(first.data);
      expect((await send()).data).toEqual(first.data);
      const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM offers WHERE shop_id = (SELECT shop_id FROM offers WHERE id = ?) AND title = ?").bind(at.id, form.title).first();
      expect(count).toEqual({ n: 1 });
      expect((await send(at.slug, { ...form, key: key() })).data.id).not.toBe(first.data.id);
      expect((await send((await start()).slug)).data.id).not.toBe(first.data.id);
    });
  }

  it("M06 · a stale page changing only its tagline leaves another page's notice and words alone", async () => {
    const path = `/my/shops/${(await start()).slug}`;
    const old = (await get<MyShopPage>(path, leader)).data.shop;
    const notice = { text: "松塔店周三休息", until: null };
    const posted = await post<MyShopPage>(path, { ...old, about: "每周六出炉", notice, listed: false }, leader);
    expect(posted.data.notice).toEqual(notice);
    const saved = await post<MyShopPage>(path, { ...old, notice: null, listed: true, tagline: "新鲜松塔", changed: ["tagline"] }, leader);
    expect(saved.status).toBe(200);
    expect((await get<MyShopPage>(path, leader)).data).toMatchObject({
      shop: { tagline: "新鲜松塔", about: "每周六出炉" }, listed: false, notice,
    });
    expect((await post<MyShopPage>(path, { ...old, changed: ["notice"], notice: null }, leader)).data.notice).toBeNull();
  });

  it("T109 · 怎么收款、怎么找你: only those two are saved from their own sheet, and 今天 knows once they're there", async () => {
    const { slug } = await start();
    const path = `/my/shops/${slug}`;
    const mine = async () => (await get<MyHome>("/my", leader)).data.shops.find((one) => one.slug === slug)!.tells;
    await post(path, { changed: ["contact", "pay", "pays", "about", "look.instagram"], contact: "", pay: "", pays: { ways: [], email: "", cardFee: 0, tax: { gst: true, gstNo: "123456789RT0001", pst: false, pstNo: "", tips: true } }, about: "每周六出炉", look: { instagram: "" } }, leader);
    expect(await mine()).toEqual({ pay: false, reach: false });
    // (as src/client/ui/TellSheet.tsx sends it: the taxes said before go along, the rest isn't in it)
    const { pays } = (await get<MyShopPage>(path, leader)).data.shop;
    const saved = await post<MyShopPage>(path, { changed: ["pays", "look.wechat", "look.phone"], pays: { ...pays, ways: ["etransfer", "cash"], email: "bakery@example.com" }, look: { wechat: "bakery-test", phone: "" } }, leader);
    expect(saved.data.shop).toMatchObject({ about: "每周六出炉", pays: { ways: ["cash", "etransfer"], email: "bakery@example.com", tax: { gst: true, tips: true } }, look: { wechat: "bakery-test" } });
    expect(await mine()).toEqual({ pay: true, reach: true });
  });

  it("M06 · two simultaneous edits to separate parts of the shop layout both stick", async () => {
    const path = `/my/shops/${(await start()).slug}`;
    const old = (await get<MyShopPage>(path, leader)).data.shop;
    const edit = (field: string, value: string) => post(path, {
      ...old, look: { ...old.look, [field]: value }, changed: [`look.${field}`],
    }, leader);
    const results = await Promise.all([edit("hours", "周末"), edit("instagram", "pine_test")]);
    expect(results.map(said)).toEqual(["ok", "ok"]);
    expect((await get<MyShopPage>(path, leader)).data.shop.look).toMatchObject({ hours: "周末", instagram: "pine_test" });
  });
});

describe("T30 new order lock screen", () => {
  it.each(["en", "zh"] as const)("leaves order details behind the tap in %s", async lang => {
    const at = await start();
    const merchant = await phone("private-order");
    await post("/my/push", { do: "on", sub: merchant.sub, lang }, { session: SESSION.leader });
    const { seq } = (await place(at, [["五常大米", 1000]])).data.order;
    const notice = await merchant.read(to(await pushed(), merchant.endpoint)[0]);
    const result = await post<PushActed>("/push/act", { do: "confirm", pass: notice.k });
    expect.soft(result.data).toEqual({ t: lang === "zh" ? "已确认" : "Confirmed", b: `#${seq}` });
    expect(notice).toMatchObject({ t: lang === "zh" ? "卖出第一单啦" : "Your first sale", b: `#${seq}`, k: expect.any(String) });
    const next = (await place(at, [["五常大米", 1000]])).data.order;
    const again = await merchant.read(to(await pushed(), merchant.endpoint)[0]);
    expect(again).toMatchObject({ t: lang === "zh" ? "新订单" : "New order", b: `#${next.seq}` });
  });
});

describe("T55 B01 · order line limit", () => {
  it("distinguishes too many lines from a malformed order and accepts exactly 60", async () => {
    const items = Array.from({ length: 61 }, (_, i) => ({ name: `Roll ${i}`, unit: "bag", price: 100 }));
    const at = await start({ items });
    const lines = items.map(({ name }): [string, number] => [name, 1000]);
    expect(said(await place(at, lines))).toBe("400 lines");
    expect(said(await place(at, [], { lines: "invalid" }))).toBe("400 bad");
    expect((await place(at, lines.slice(0, 60))).status).toBe(201);
  });
});

describe("T63 01 merchant home dues", () => {
  const session = SESSION.leader;
  const home = async (at: Started) => (await get<MyHome>("/my", { session })).data.shops.find(shop => shop.slug === at.slug)!;

  it("tracks the same order at checkout, on the scale and after a refund", async () => {
    const at = await start({ items: [{ name: "云朵梨", unit: "lb", price: 1600 }] });
    const { code } = (await place(at, [["云朵梨", 1500]])).data.order;
    async function check(total: number, unweighed: number) {
      const shop = await home(at);
      expect(shop.pulse.days.at(-1)).toMatchObject({ sales: total, orders: 1 });
      expect(shop.offers[0]).toMatchObject({ orders: 1, total, unweighed });
      expect((await sheets(at)).summary).toMatchObject({ total, unweighed });
    }
    await check(2400, 1);
    expect(said(await move(code, { do: "weigh", lines: [{ itemId: at.item("云朵梨"), actual: 1625 }] }))).toBe("ok");
    await check(2600, 0);
    expect(said(await move(code, { do: "paid", on: true }))).toBe("ok");
    expect(said(await move(code, { do: "picked", on: true }))).toBe("ok");
    expect(said(await post(`/orders/${code}/issue`, { kind: "missing" }, { tail: "0134" }))).toBe("ok");
    expect(said(await post(`/my/orders/${code}/issue`, { reply: "补差", refund: 200 }, { session }))).toBe("ok");
    await check(2400, 0);
  });

  it("rounds partial weights per line, separates days and offers, ignores cancellations and floors each due", async () => {
    const at = await start({ items: ["蓝梨", "粉梨"].map(name => ({ name, unit: "lb", price: 501 })) });
    const { code } = (await place(at, [["蓝梨", 1000], ["粉梨", 1500]])).data.order;
    expect(said(await move(code, { do: "weigh", lines: [{ itemId: at.item("蓝梨"), actual: 1500 }] }))).toBe("ok");
    await env.DB.prepare("UPDATE orders SET fee=200, off=100, created_at=? WHERE code=?").bind(Date.now() - 2 * DAY, code).run();
    const cancelled = (await place(at, [["粉梨", 1000]], { phone: "604-555-0155" })).data.order;
    expect(said(await move(cancelled.code, { do: "cancel" }))).toBe("ok");
    const second = await post<Made>(`/my/shops/${at.slug}/offers`, offerDoc(Date.now() + DAY), { session });
    const id = second.data.id;
    const other = await sheets({ ...at, id });
    const buy = async (phone: string) => (await place({ ...at, id }, [], { phone, pickupId: other.points[0].id, lines: [{ itemId: other.items[0].id, qty: 1000 }] })).data.order;
    const zero = await buy("604-555-0156");
    await env.DB.prepare("UPDATE orders SET refunded=3900 WHERE code=?").bind(zero.code).run();
    await buy("604-555-0157");
    const shop = await home(at);
    expect(shop.pulse.days.at(-3)).toMatchObject({ sales: 1604, orders: 1 });
    expect(shop.pulse.days.at(-1)).toMatchObject({ sales: 3800, orders: 2 });
    expect(shop.pulse.week.sales).toBe(5404);
    expect(shop.offers.find(o => o.id === at.id)).toMatchObject({ total: 1604, orders: 1, unweighed: 1 });
    expect(shop.offers.find(o => o.id === id)).toMatchObject({ total: 3800, orders: 2, unweighed: 0 });
  });
});

describe("T63 02 sharing from the merchant home", () => {
  it("includes availability without one request per offer", async () => {
    const at = await start({ items: [{ name: "白梨", unit: "lb", price: 1600, stock: 1000 }] });
    const ready = async () => (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find(s => s.slug === at.slug)!.offers[0];
    expect(await ready()).toMatchObject({ orderable: true });
    expect((await place(at, [["白梨", 1000]])).status).toBe(201);
    expect(await ready()).toMatchObject({ orderable: false });
  });

  it("requires both a price and a fulfillment option before promoting a listing", async () => {
    const at = await start({ rules: [] });
    const listing = async () => (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find(s => s.slug === at.slug)!.offers[0];
    expect(await listing()).toMatchObject({ orderable: true });
    await env.DB.prepare("UPDATE items SET price=0 WHERE offer_id=?").bind(at.id).run();
    expect(await listing()).toMatchObject({ orderable: false });
    await env.DB.prepare("UPDATE items SET price=100 WHERE offer_id=?").bind(at.id).run();
    await env.DB.prepare("DELETE FROM pickup_points WHERE offer_id=?").bind(at.id).run();
    expect(await listing()).toMatchObject({ orderable: false });
  });
});

// T61: a third copy of each picture for cards and tiles, the large one standing in until it's there, and the owner's 补上.
describe("pictures' medium copy", () => {
  const jpegOf = (...tail: number[]) => Uint8Array.from([...Uint8Array.from(atob(JPEG_BASE64), (char) => char.charCodeAt(0)), ...tail]);
  const upload = async (slug: string, copies: Record<string, Uint8Array>) => {
    const form = new FormData();
    for (const [name, bytes] of Object.entries(copies)) form.append(name, new File([bytes], name, { type: "image/jpeg" }));
    return worker.fetch(new Request(`https://changle.ca/tuan/api/my/shops/${slug}/photos`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, authorization: `Bearer ${SESSION.leader}` }, body: form }), env);
  };
  const picture = (path: string) => worker.fetch(new Request(`https://changle.ca/tuan/img/${path}`), env);
  const only = (...slugs: string[]) => env.DB.prepare(`UPDATE shops SET listed = 0 WHERE slug NOT IN (${slugs.map(() => "?").join(", ")})`).bind(...slugs).run();

  it("keeps three copies from a page that sends them, still takes two from an older one, and serves each", async () => {
    const at = await start();
    const large = jpegOf(61, 1, 1, 1, 1, 1);
    const medium = jpegOf(61, 2);
    const sent = await upload(at.slug, { large, small: jpegOf(61, 3), medium });
    expect(sent.status).toBe(201);
    const { id } = (await sent.json()) as Made;
    const got = await picture(`${id}/m`);
    expect(got.status).toBe(200);
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(medium);
    expect(got.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(await env.DB.prepare("SELECT medium FROM photos WHERE id = ?").bind(id).first("medium")).toBe(1);

    // an older page: two copies, kept; its medium copy is the large one for now, not kept anywhere for long
    const old = await upload(at.slug, { large: jpegOf(61, 4, 4, 4), small: jpegOf(61, 5) });
    expect(old.status).toBe(201);
    const { id: older } = (await old.json()) as Made;
    expect(await env.DB.prepare("SELECT medium FROM photos WHERE id = ?").bind(older).first("medium")).toBe(0);
    const stand = await picture(`${older}/m`);
    expect(stand.status).toBe(200);
    expect(new Uint8Array(await stand.arrayBuffer())).toEqual(jpegOf(61, 4, 4, 4));
    expect(stand.headers.get("cache-control")).toBe("public, max-age=300");
    expect(await caches.default.match(new Request(`https://changle.ca/tuan/img/${older}/m`))).toBeUndefined();
    // sent again from a newer page: the medium copy comes now
    const again = await upload(at.slug, { large: jpegOf(61, 4, 4, 4), small: jpegOf(61, 5), medium: jpegOf(61, 6) });
    expect(again.status).toBe(200);
    expect(new Uint8Array(await (await picture(`${older}/m`)).arrayBuffer())).toEqual(jpegOf(61, 6));

    // what isn't a picture, or a medium copy too big: refused
    expect((await upload(at.slug, { large: jpegOf(61, 7), small: jpegOf(61, 8), medium: new TextEncoder().encode("not a picture") })).status).toBe(400);
    const big = new Uint8Array(140_001);
    big.set(jpegOf(61, 11));
    expect((await upload(at.slug, { large: jpegOf(61, 9), small: jpegOf(61, 10), medium: big })).status).toBe(400);
    expect((await picture(`${id}/x`)).status).toBe(404);
  });

  it("lets the owner fill in the pictures from before it, and no one else", async () => {
    const at = await start();
    const large = jpegOf(62, 1, 1, 1, 1, 1, 1, 1, 1);
    const sent = await upload(at.slug, { large, small: jpegOf(62, 2) });
    const { id } = (await sent.json()) as Made;
    const owner = { session: SESSION.owner };
    const list = await get<{ ids: string[]; left: number }>("/owner/photos/medium", owner);
    expect(list.data.ids).toContain(id);
    expect(list.data.left).toBeGreaterThanOrEqual(1);
    expect(said(await get("/owner/photos/medium", { session: SESSION.leader }))).toBe("403 forbidden");
    const send = (bytes: Uint8Array, session: string = SESSION.owner, to = id) =>
      worker.fetch(new Request(`https://changle.ca/tuan/api/owner/photos/${to}/medium`, { method: "POST", headers: { origin: "https://changle.ca", "cf-connecting-ip": network, authorization: `Bearer ${session}`, "content-type": "image/jpeg" }, body: bytes }), env);
    expect((await send(jpegOf(62, 3), SESSION.leader)).status).toBe(403);
    // not a picture, not smaller than the large copy, or no such picture: refused
    expect((await send(new TextEncoder().encode("nope"))).status).toBe(400);
    expect((await send(jpegOf(62, 1, 1, 1, 1, 1, 1, 1, 1, 9))).status).toBe(400);
    expect((await send(jpegOf(62, 3), SESSION.owner, "0".repeat(32))).status).toBe(404);
    expect((await send(jpegOf(62, 3))).status).toBe(201);
    expect(new Uint8Array(await (await picture(`${id}/m`)).arrayBuffer())).toEqual(jpegOf(62, 3));
    expect((await get<{ ids: string[] }>("/owner/photos/medium", owner)).data.ids).not.toContain(id);
    // (sent twice: kept once)
    expect((await send(jpegOf(62, 4))).status).toBe(200);
    expect(new Uint8Array(await (await picture(`${id}/m`)).arrayBuffer())).toEqual(jpegOf(62, 3));
  });

  it("has home's page ask for its first picture as it arrives: the first on sale now, else the first good, small", async () => {
    const at = await start();
    await only(at.slug);
    const jpeg = jpegOf(63, 1);
    const { id } = (await (await upload(at.slug, { large: jpeg, small: jpegOf(63, 2), medium: jpegOf(63, 3) })).json()) as Made;
    const store = (await post<Made>(`/my/shops/${at.slug}/store`, {}, { session: SESSION.leader })).data.id;
    const doc = offerDoc(Date.now() + DAY);
    const title = (await get<MyOfferDoc>(`/my/offers/${store}/doc`, { session: SESSION.leader })).data.offer.title;
    expect(said(await post(`/my/offers/${store}/doc`, { ...doc, title, open: true, items: doc.items.map((item, n) => (n === 1 ? { ...item, photo: id } : item)) }, { session: SESSION.leader }))).toBe("ok");
    const html = await (await worker.fetch(new Request("https://changle.ca/tuan/"), env)).text();
    expect(html).toContain(`<link rel="preload" as="image" href="/tuan/img/${id}/s" fetchpriority="high" />`);
  });
});

describe("税和小费 (T73)", () => {
  /** A shop that charges GST and PST and takes tips; a kitchen, so its food charges GST only unless a good is ticked otherwise. */
  async function taxed(tax: Record<string, unknown> = { gst: true, gstNo: "123456789rt0001", pst: true, tips: true }) {
    const at = await start();
    const saved = await post<MyShopPage>(`/my/shops/${at.slug}`, { name: "小厨房", kind: "kitchen", pays: { ways: ["cash"], email: "", cardFee: 0, tax } }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    return at;
  }

  it("an order is charged GST on its taxable goods and the tip it was given; the shop and its buyer see both, and what's due counts them", async () => {
    const at = await taxed();
    const page = await get<OfferPage>(`/offers/${at.id}`);
    expect(page.data.shop.pays?.tax).toEqual({ gst: true, gstNo: "123456789RT0001", pst: true, pstNo: "", tips: true });
    expect(page.data.items.find((item) => item.id === at.item("五常大米"))?.taxed).toBe(1);
    // $38 of rice: $1.90 of GST (food: no PST), and a $3 tip
    const placed = await place(at, [["五常大米", 1000]], { tip: 300 });
    expect(said(placed)).toBe("ok");
    expect(placed.data.order).toMatchObject({ goods: 3800, gst: 190, pst: 0, tip: 300, rates: { gst: 500, pst: 700 } });
    const code = placed.data.order.code;
    const mine = (await get<MyOfferPage>(`/my/offers/${at.id}`, { session: SESSION.leader })).data.orders.find((one) => one.code === code)!;
    expect(mine).toMatchObject({ gst: 190, pst: 0, tip: 300 });
    // the merchant's home says the same total as the group buy's own page (T79: it left the taxes and the tip out)
    const home = (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((shop) => shop.slug === at.slug)!;
    expect(home.offers.find((offer) => offer.id === at.id)?.total).toBe(3800 + 190 + 300);
    expect(mine.lines[0].taxed).toBe(1);
    const pay = (await get<PaymentsPage>(`/my/shops/${at.slug}/payments`, { session: SESSION.leader })).data.orders.find((one) => one.code === code);
    expect(pay?.due).toBe(4290);
    // its card among its buyer's orders says the same
    const held = (await post<MinePage>("/orders/mine", { orders: [{ code, tail: placed.data.order.tail }] })).data.orders;
    expect(held.find((one) => one.code === code)?.due).toBe(4290);
    // marked paid at what's due, taxes and tip in it
    const paid = await post<Moved>(`/my/orders/${code}`, { do: "paid", on: true, code, expectedRev: mine.rev, expectedDue: 4290 }, { session: SESSION.leader });
    expect(said(paid)).toBe("ok");
  });

  it("a quote without the taxes is asked to look again; a tip where the shop takes none, or more than the goods, isn't taken", async () => {
    const at = await taxed();
    const asked = await place(at, [["五常大米", 1000]], { quote: { version: 1, lines: [], deals: [], goods: 3800, fee: 0, point: null, rule: null, slot: null, total: 3800 } });
    expect(asked.status).toBe(409);
    expect((asked.data as unknown as { newQuote: { gst: number; total: number } }).newQuote).toMatchObject({ gst: 190, pst: 0, total: 3990 });
    expect(said(await place(at, [["五常大米", 1000]], { tip: 3801 }))).toBe("400 bad");
    const plain = await taxed({ gst: true });
    expect(said(await place(plain, [["五常大米", 1000]], { tip: 100 }))).toBe("400 bad");
    const none = await place(plain, [["五常大米", 1000]]);
    expect(none.data.order).toMatchObject({ gst: 190, pst: 0, tip: 0 });
  });

  it("a good ticked for PST at a kitchen is charged both; one ticked for none, neither; and a shop that charges nothing quotes as before", async () => {
    const at = await taxed();
    const doc = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data;
    const items = doc.items.map((item) => (item.id === at.item("五常大米") ? { ...item, taxed: 3 } : { ...item, taxed: 0 }));
    expect(said(await post(`/my/offers/${at.id}/doc`, { ...doc.offer, points: doc.points, rules: doc.rules, deals: doc.deals, items, revision: doc.revision }, { session: SESSION.leader }))).toBe("ok");
    const read = (await get<MyOfferDoc>(`/my/offers/${at.id}/doc`, { session: SESSION.leader })).data.items;
    expect(read.map((item) => item.taxed)).toEqual(items.map((item) => item.taxed));
    const both = await place(at, [["五常大米", 1000]]);
    // 5% and 7% of $38
    expect(both.data.order).toMatchObject({ gst: 190, pst: 266 });
    // (T195: in the sales report, beside the sales, which are what the goods came to; one called off isn't in it)
    const gone = (await place(at, [["五常大米", 1000]], { tip: 500 })).data.order;
    expect((await move(gone.code, { do: "cancel" })).status).toBe(200);
    const { report } = (await get<ReportPage>(`/my/shops/${at.slug}/report?by=month`, { session: SESSION.leader })).data;
    expect(report.taxes).toEqual({ gst: 190, pst: 266, tip: 0 });
    expect(report.periods[11]).toMatchObject({ sales: 3800, taxes: { gst: 190, pst: 266, tip: 0 } });
    // (T214: one given back whole took its taxes and its tip along; of one given back in part, nobody can say how much was tax)
    const taxesNow = async () => (await get<ReportPage>(`/my/shops/${at.slug}/report?by=month`, { session: SESSION.leader })).data.report.taxes;
    const back = async (phone: string, refund: number) => {
      const { code } = (await place(at, [["五常大米", 1000]], { tip: 500, phone })).data.order;
      expect((await move(code, { do: "picked", on: true })).status).toBe(200);
      expect(said(await post(`/orders/${code}/issue`, { kind: "missing" }, { tail: phone.slice(-4) }))).toBe("ok");
      expect(said(await post(`/my/orders/${code}/issue`, { reply: "退给你", refund }, { session: SESSION.leader }))).toBe("ok");
    };
    // $38.00, its two taxes and a $5.00 tip
    await back("604-555-0161", 3800 + 190 + 266 + 500);
    expect(await taxesNow()).toEqual({ gst: 190, pst: 266, tip: 0 });
    await back("604-555-0162", 1000);
    expect(await taxesNow()).toEqual({ gst: 380, pst: 532, tip: 500 });
    const plain = await start();
    const order = (await place(plain, [["五常大米", 1000]])).data.order;
    expect(order.gst).toBeUndefined();
    expect(order.rates).toBeUndefined();
  });
});

describe("勋章 (T75)", () => {
  /** The merchant registers a health permit with its number, and vouches for it. */
  async function registered(at: Started, permit = "VCH 12345") {
    const saved = await post<MyShopPage>(`/my/shops/${at.slug}`, { name: "大米团", kind: "farm", permits: ["health", "foodsafe"], permit, vouch: true }, { session: SESSION.leader });
    expect(said(saved)).toBe("ok");
    return saved.data.shop.permits!.at;
  }
  const healthOn = async (slug: string) => (await get<ShopPage>(`/shops/${slug}`)).data.badges.find((badge) => badge.id === "health")?.level ?? 0;
  type Checks = { shops: import("../src/api").PermitCheck[] };

  it("卫生许可: registered by the merchant (a number, vouched for), checked by the site's owner as it stands, unchecked by a change", async () => {
    const at = await start();
    expect(await healthOn(at.slug)).toBe(0);
    // (ticked with no number: nothing registered)
    expect(said(await post(`/my/shops/${at.slug}`, { name: "大米团", kind: "farm", permits: ["health"], permit: "", vouch: true }, { session: SESSION.leader }))).toBe("ok");
    expect(await healthOn(at.slug)).toBe(0);
    const stated = await registered(at);
    expect(await healthOn(at.slug)).toBe(1);
    const page = (await get<ShopPage>(`/shops/${at.slug}`)).data;
    expect(page.badges.find((badge) => badge.id === "health")).toEqual({ id: "health", level: 1, top: 2 });
    // the owner's list has it, unchecked; nobody else reads it or checks it
    const owner = { session: SESSION.owner };
    const listed = (await get<Checks>("/owner/permits", owner)).data.shops.find((one) => one.slug === at.slug);
    expect(listed).toEqual({ slug: at.slug, name: "大米团", kinds: ["health", "foodsafe"], permit: "VCH 12345", at: stated, checked: false });
    expect(said(await get("/owner/permits", { session: SESSION.leader }))).toBe("403 forbidden");
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: true, at: stated }, { session: SESSION.leader }))).toBe("403 forbidden");
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: "yes" }, owner))).toBe("400 bad");
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: true }, owner))).toBe("400 bad");
    expect(said(await post(`/owner/permits/x${at.slug}`, { checked: true, at: stated }, owner))).toBe("404 notfound");
    // (a statement the owner didn't read isn't the one checked)
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: true, at: stated - 1 }, owner))).toBe("409 busy");
    expect(await healthOn(at.slug)).toBe(1);
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: true, at: stated }, owner))).toBe("ok");
    expect(await healthOn(at.slug)).toBe(2);
    expect((await get<HomePage>("/home")).data.shops.find((one) => one.slug === at.slug)?.health).toBe(2);
    const own = (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === at.slug);
    expect(own?.badges?.find((badge) => badge.id === "health")).toEqual({ id: "health", level: 2, top: 2, next: null });
    // every page that shows its permits says they were checked: its group buy's too
    expect((await get<OfferPage>(`/offers/${at.id}`)).data.shop.permitChecked).toBe(true);
    expect((await get<ShopPage>(`/shops/${at.slug}`)).data.shop.permitChecked).toBe(true);
    expect((await get<Checks>("/owner/permits", owner)).data.shops.find((one) => one.slug === at.slug)?.checked).toBe(true);
    // the same details saved again: still the statement checked
    expect(said(await post(`/my/shops/${at.slug}`, { name: "大米团", kind: "farm", permits: ["health", "foodsafe"], permit: "VCH 12345" }, { session: SESSION.leader }))).toBe("ok");
    expect(await healthOn(at.slug)).toBe(2);
    // a new number is a new statement: registered, to be checked again
    await new Promise((done) => setTimeout(done, 5));
    await registered(at, "VCH 54321");
    expect(await healthOn(at.slug)).toBe(1);
    // and the owner can take a check back
    const again = (await get<Checks>("/owner/permits", owner)).data.shops.find((one) => one.slug === at.slug)!;
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: true, at: again.at }, owner))).toBe("ok");
    expect(said(await post(`/owner/permits/${at.slug}`, { checked: false }, owner))).toBe("ok");
    expect(await healthOn(at.slug)).toBe(1);
  });

  it("a shop's page shows the badges it earned and nothing of the numbers; its own people see the way to each", async () => {
    const at = await start();
    await registered(at);
    const placed = await place(at, [["五常大米", 1000]]);
    expect(said(placed)).toBe("ok");
    expect(said(await move(placed.data.order.code, { do: "picked", on: true }))).toBe("ok");
    const badges = (await get<ShopPage>(`/shops/${at.slug}`)).data.badges;
    expect(badges).toEqual([
      { id: "health", level: 1, top: 2 },
      { id: "orders", level: 1, top: 4 },
    ]);
    const mine = (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((one) => one.slug === at.slug)!;
    expect(mine.badges?.find((badge) => badge.id === "orders")).toEqual({ id: "orders", level: 1, top: 4, next: { need: 50, have: 1 } });
    expect(mine.badges?.find((badge) => badge.id === "sales")).toEqual({ id: "sales", level: 0, top: 4, next: { need: 100_000, have: 3800 } });
    expect(mine.badges?.map((badge) => badge.id)).toEqual(["health", "sales", "orders", "goods", "photos", "stars", "quick", "regulars", "years"]);
  });

  it("home puts the shops with more badges first (examples still last)", async () => {
    const plain = await start();
    const earned = await start();
    await registered(earned);
    const placed = await place(earned, [["五常大米", 1000]]);
    expect(said(await move(placed.data.order.code, { do: "picked", on: true }))).toBe("ok");
    const shops = (await get<HomePage>("/home")).data.shops;
    const where = (slug: string) => shops.findIndex((one) => one.slug === slug);
    expect(where(earned.slug)).toBeGreaterThanOrEqual(0);
    expect(where(earned.slug)).toBeLessThan(where(plain.slug));
    expect(shops.find((one) => one.slug === earned.slug)).toMatchObject({ health: 1, badges: 2 });
    expect(shops.find((one) => one.slug === plain.slug)?.badges).toBeUndefined();
    expect(shops.find((one) => one.slug === plain.slug)?.health).toBeUndefined();
    const firstExample = shops.findIndex((one) => one.demo);
    if (firstExample >= 0) expect(shops.slice(firstExample).every((one) => one.demo)).toBe(true);
  });

  it("我的勋章: what this phone's numbers did at real shops, each badge with the way to its next; an example shop's orders don't count", async () => {
    const at = await start();
    const demo = await start({}, true);
    // (a number no other test orders with)
    const phone = `250-555-${String(1000 + Math.floor(Math.random() * 8999)).slice(-4)}`;
    const real = await place(at, [["五常大米", 1000]], { phone });
    const play = await place(demo, [["五常大米", 1000]], { phone });
    expect(said(real)).toBe("ok");
    expect(said(play)).toBe("ok");
    const tail = phone.slice(-4);
    const mine = (await post<MinePage>("/orders/mine", { orders: [{ code: real.data.order.code, tail }, { code: play.data.order.code, tail }] })).data;
    expect(mine.badges.map((badge) => badge.id)).toEqual(["orders", "shops", "reviews", "pictures", "invites", "early"]);
    expect(mine.badges.find((badge) => badge.id === "orders")).toEqual({ id: "orders", level: 1, top: 4, next: { need: 5, have: 1 } });
    expect(mine.badges.find((badge) => badge.id === "shops")).toEqual({ id: "shops", level: 0, top: 3, next: { need: 3, have: 1 } });
    // (a shop in its first 30 days: 尝鲜)
    expect(mine.badges.find((badge) => badge.id === "early")?.level).toBe(1);
  });
});

describe("商家后台 · 订单 (T81)", () => {
  it("has every order of a shop's group buys on one list, with what each needs, for its people alone", async () => {
    const at = await start();
    const second = await post<Made>(`/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + DAY), title: "下周大米团" }, { session: SESSION.leader });
    expect(second.status).toBe(201);
    const other = (await get<MyOfferPage>(`/my/offers/${second.data.id}`, { session: SESSION.leader })).data;
    const one = await place(at, [["五常大米", 1000]], { name: "王阿姨" });
    const two = await post<OrderPage>(`/offers/${second.data.id}/orders`, { key: key(), name: "陈先生", phone: "604-555-0177", how: "pickup", pickupId: other.points[0].id, lines: [{ itemId: other.items[0].id, qty: 1000 }] });
    expect([said(one), said(two)]).toEqual(["ok", "ok"]);
    const list = async (session: string) => get<DeskPage>(`/my/shops/${at.slug}/orders`, { session });
    const { data } = await list(SESSION.leader);
    expect(data.offers).toMatchObject({ [at.id]: expect.any(String), [second.data.id]: "下周大米团" });
    expect(data.orders.map((order) => order.name).sort()).toEqual(["王阿姨", "陈先生"].sort());
    expect(data).toMatchObject({ more: false, name: "大米团（测试）" });
    // (催付款, T148: how it's paid, and which lists keep their names to themselves: neither of these)
    expect([data.quiet, data.paid.pay]).toEqual([[], "e-Transfer: pay@example.com\n备注订单号"]);
    await env.DB.prepare("UPDATE offers SET roster = 'anon' WHERE id = ?").bind(second.data.id).run();
    expect((await list(SESSION.leader)).data.quiet).toEqual([second.data.id]);
    const mine = data.orders.find((order) => order.code === one.data.order.code)!;
    expect(mine).toMatchObject({ offerId: at.id, tail: "0134", place: "温哥华西区", status: "new", paidAt: null, pickedAt: null, due: dueOf((await orderByCode(env.DB, one.data.order.code))!), weigh: false, issue: false, lines: [{ name: "五常大米 10kg", qty: 1000 }] });
    expect(JSON.stringify(data)).not.toMatch(/6045550134|604-555-0134/);
    // moved on from here, as from its group buy's page: the list's own rev and amount are the check
    expect(said(await post<Moved>(`/my/orders/${mine.code}`, { do: "confirm" }, { session: SESSION.leader }))).toBe("ok");
    const confirmed = (await list(SESSION.leader)).data.orders.find((order) => order.code === mine.code)!;
    expect(said(await post<Moved>(`/my/orders/${mine.code}`, { do: "paid", on: true, expectedRev: confirmed.rev, expectedDue: confirmed.due }, { session: SESSION.leader }))).toBe("ok");
    expect((await list(SESSION.leader)).data.orders.find((order) => order.code === mine.code)?.paidAt).toEqual(expect.any(Number));
    // its counts are 今天's
    const home = (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((shop) => shop.slug === at.slug)!;
    expect(home.pulse.todo).toEqual({ confirm: 1, pay: 1, hand: 2 });
    expect(home.pulse.next).toEqual([]);
    // nobody else's to read; a helper without the customers sees no names
    expect(said(await list(SESSION.visitor))).toBe("403 forbidden");
    expect(said(await get(`/my/shops/${at.slug}/orders`))).toBe("401 signin");
    expect(said(await post(`/my/shops/${at.slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle"] }, { session: SESSION.leader }))).toBe("ok");
    const seen = (await list(SESSION.helper)).data;
    expect(seen.orders.map((order) => order.name)).toEqual(["", ""]);
    expect(seen.orders.map((order) => order.tail).sort()).toEqual(["0134", "0177"]);
  });

  it("says when the next orders with a booked time are handed over", async () => {
    const at = await start({ slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 24 * 60, length: 60, cap: 0, lead: 0, ahead: 2 } });
    const slot = (await page(at)).slots!.flatMap((day) => day.slots)[3];
    expect(said(await place(at, [["五常大米", 1000]], { slot: slot.at }))).toBe("ok");
    const home = (await get<MyHome>("/my", { session: SESSION.leader })).data.shops.find((shop) => shop.slug === at.slug)!;
    expect(home.pulse.next).toEqual([{ at: slot.at, end: slot.end, how: "pickup", place: "温哥华西区", orders: 1 }]);
  });
});
