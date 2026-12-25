// 记一单 (T146): an order a shop got somewhere else, written down by its own people. The rules (src/engine/write.ts), then the
// Worker with a local D1. Made-up people only.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAIL_HEADER, type ApiError, type DeskPage, type Made, type MyOfferDoc, type MyOfferPage, type OfferPage, type OrderPage, type ReportPage, type ShopPage, type StepsPage, type WhoIsIn, type WritePage, type Wrote } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { buyerMayChange, takeOrder } from "../src/engine/order";
import type { OfferBook } from "../src/engine/types";
import { WRITE_AFTER, writeDays, writeOrder, type WriteInput } from "../src/engine/write";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc, sampleBook } from "./sample";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 28, 20, 0);
const input = (more: Partial<WriteInput> = {}): WriteInput => ({ lines: [{ itemId: "rice", qty: 1000 }], name: "楼下王太", phone: "", wechat: "", how: "pickup", pickupId: "west", address: "", slot: null, note: "", less: 0, paid: false, handed: false, ...more });
const written = (more: Partial<WriteInput> = {}, book: OfferBook = sampleBook(NOW), now = NOW) => {
  const read = writeOrder(input(more), book, now);
  if (!read.ok) throw new Error(read.error);
  return read;
};
const why = (more: Partial<WriteInput> | object, book: OfferBook = sampleBook(NOW)) => {
  const read = writeOrder({ ...input(), ...more }, book, NOW);
  return read.ok ? "ok" : read.error;
};

describe("an order the shop writes down", () => {
  it("is priced as a buyer's is, and asks for no number", () => {
    const { taken, paid, handed } = written({ lines: [{ itemId: "rice", qty: 2000 }, { itemId: "eggs", qty: 1000 }] });
    expect(taken).toMatchObject({ name: "楼下王太", phone: "", phoneKey: "", goods: 8950, fee: 0, final: 8950, off: 0, pickupId: "west", point: { id: "west" }, rule: null, slot: null, tip: 0 });
    expect([paid, handed]).toEqual([false, false]);
    expect(written({ phone: "+1 604-555-0188" }).taken).toMatchObject({ phone: "16045550188", phoneKey: "6045550188" });
    const buyers = takeOrder({ ...input({ phone: "604-555-0188" }) }, sampleBook(NOW), NOW);
    expect(buyers.ok && { ...buyers, phone: "", phoneKey: "" }).toEqual(written().taken);
  });

  it("goes in where a buyer's wouldn't: a list that has closed or is still to open, a shop that's away, more than a buyer may have, under the least for delivery, by post with half an address", () => {
    const book = sampleBook(NOW);
    const shut: OfferBook[] = [
      { ...book, offer: { ...book.offer, closesAt: NOW - DAY } },
      { ...book, offer: { ...book.offer, status: "closed" } },
      { ...book, offer: { ...book.offer, opensAt: NOW + DAY, closesAt: NOW + 3 * DAY } },
      { ...book, offer: { ...book.offer, kind: "store" }, shop: { ...book.shop, away: { from: "2026-12-20", until: "2027-01-05", say: "" } } },
    ];
    for (const one of shut) {
      expect(takeOrder(input({ phone: "6045550188" }), one, NOW)).toMatchObject({ ok: false, error: "closed" });
      expect(written({}, one).taken.goods).toBe(3800);
    }
    expect(written({ lines: [{ itemId: "millet", qty: 5000 }] }).taken.goods).toBe(4400);
    // (the area as it is, not as it was let through)
    expect(written({ how: "delivery", ruleId: "van", address: "列治文 No.3 Rd" }).taken).toMatchObject({ ruleId: "van", rule: { id: "van", min: 9800, kind: "area" }, fee: 0 });
    const post: OfferBook = { ...book, rules: [{ id: "mail", kind: "post", label: "加拿大邮政", min: 5000, fee: 1500, freeFrom: null, hours: "" }] };
    expect(written({ how: "delivery", ruleId: "mail", address: "多伦多，地址微信里" }, post).taken).toMatchObject({ rule: { kind: "post", min: 5000 }, fee: 1500, final: 5300 });
  });

  it("still can't be made of nothing, or of what isn't there", () => {
    expect(why({ lines: [] })).toBe("empty");
    expect(why({ name: " " })).toBe("name");
    expect(why({ phone: "555-01" })).toBe("phone");
    expect(why({ how: "delivery", ruleId: "van" })).toBe("address");
    expect(why({ pickupId: "nowhere" })).toBe("how");
    expect(why({ lines: [{ itemId: "gone", qty: 1000 }] })).toBe("item");
    expect(why({ lines: [{ itemId: "rice", qty: 1500 }] })).toBe("qty");
    const read = writeOrder(input({ lines: [{ itemId: "eggs", qty: 11_000 }] }), sampleBook(NOW), NOW);
    expect(read).toMatchObject({ ok: false, error: "soldout", items: [{ id: "eggs" }] });
    for (const bad of [{ less: -1 }, { less: 1.5 }, { less: "2" }, { paid: "yes" }, { handed: 1 }]) expect(why(bad), JSON.stringify(bad)).toBe("bad");
    expect([null, [], "x"].map((one) => writeOrder(one, sampleBook(NOW), NOW))).toMatchObject(Array(3).fill({ ok: false, error: "bad" }));
  });

  it("has the shop's deals, then what the shop takes off besides, then the taxes on what's left", () => {
    const book = sampleBook(NOW);
    const taxed: OfferBook = { ...book, deals: [{ kind: "spend", min: 5000, off: 500 }], shop: { ...book.shop, kind: "bakery", pays: { ways: [], tax: { gst: true, gstNo: "", pst: false, pstNo: "", tips: true } } as never } };
    const { taken } = written({ lines: [{ itemId: "rice", qty: 2000 }], less: 100, how: "delivery", ruleId: "rmd", address: "列治文" }, taxed);
    expect(taken).toMatchObject({ goods: 7600, off: 600, fee: 0, gst: 350, pst: 0, tip: 0 });
    expect(taken.deals.map((deal) => [deal.kind, deal.cents])).toEqual([["spend", 500], ["shop", 100]]);
    expect(why({ lines: [{ itemId: "rice", qty: 2000 }], less: 7100 }, taxed)).toBe("ok");
    expect(why({ lines: [{ itemId: "rice", qty: 2000 }], less: 7101 }, taxed)).toBe("less");
    // (at a price of the shop's own, it's the shop's to change)
    const order = { status: "confirmed" as const, paidAt: null, pickedAt: null };
    expect(buyerMayChange(taxed, { ...order, deals: [] }, NOW)).toBe(true);
    expect(buyerMayChange(taxed, { ...order, deals: taken.deals }, NOW)).toBe(false);
  });

  it("may be put at any time of the list's own from now on, full or not, or at none", () => {
    const book = sampleBook(NOW);
    const timed: OfferBook = { ...book, offer: { ...book.offer, slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 600, to: 1080, length: 60, cap: 1, lead: 2880, ahead: 3 } } };
    const days = writeDays(timed, NOW)!;
    // (1 pm in Vancouver, and the plan asks buyers for two days' notice)
    expect(days.map((one) => one.day)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30"]);
    const first = days[0].slots[0];
    expect(first.at).toBeGreaterThanOrEqual(NOW);
    expect(written({ slot: first.at }, timed).taken.slot).toEqual({ at: first.at, end: first.end });
    expect(written({}, timed).taken.slot).toBeNull();
    expect(why({ slot: first.at + 60_000 }, timed)).toBe("slot");
    expect(writeDays(book, NOW)).toBeNull();
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => void (network = `198.51.118.${++nth}`));
afterEach(() => void vi.restoreAllMocks());
interface Sent {
  session?: string;
  tail?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, tail }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set(TAIL_HEADER, tail);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const how = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER: Sent = { session: SESSION.leader };
const key = () => makeCode(() => Math.random(), 24);

/** A group buy of the leader's, open for a day: 10 boxes of eggs, 40 bags of rice. */
async function group(demo = false): Promise<{ slug: string; id: string; page: OfferPage }> {
  const slug = `write-${makeCode(() => Math.random(), 8, true)}`;
  expect(how(await call("POST", "/admin/shops", { slug, demo, name: `记单小厨 ${slug.slice(6)}`, kind: "leader", contact: "微信 write", members: ["leader@example.com"] }, { session: SESSION.owner }))).toBe("ok");
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, offerDoc(Date.now() + DAY), LEADER);
  expect(how(made)).toBe("ok");
  const { offer, items, points, rules, revision } = (await call<MyOfferDoc>("GET", `/my/offers/${made.data.id}/doc`, undefined, LEADER)).data;
  if (offer.status !== "open") expect(how(await call("POST", `/my/offers/${made.data.id}/doc`, { ...offer, items, points, rules, deals: [], revision, open: true }, LEADER))).toBe("ok");
  return { slug, id: made.data.id, page: (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data };
}
const eggs = (page: OfferPage, qty = 1000) => [{ itemId: page.items.find((one) => one.name.startsWith("土鸡蛋"))!.id, qty }];
const body = (page: OfferPage, more: Partial<WriteInput> & { key?: string } = {}) => ({ key: key(), ...input({ lines: eggs(page), pickupId: page.points[0].id }), ...more });
const write = (id: string, sent: unknown, who: Sent = LEADER) => call<Wrote>("POST", `/my/offers/${id}/write`, sent, who);
const buys = (id: string, page: OfferPage, phone = "604 555 0188", more: object = {}) =>
  call<OrderPage>("POST", `/offers/${id}/orders`, { key: key(), name: "王小美", phone, how: "pickup", pickupId: page.points[0].id, lines: eggs(page), note: "", ...more });

describe("written down through the Worker", () => {
  it("is on the shop's list at once, confirmed, with its steps; sent twice, it's there once", async () => {
    const { slug, id, page } = await group();
    const sent = body(page, { paid: true, handed: true, note: "放前台", less: 50 });
    const first = await write(id, sent);
    expect([first.status, how(first)]).toEqual([201, "ok"]);
    const { order } = first.data;
    expect(order).toMatchObject({ offerId: id, seq: 1, name: "楼下王太", tail: "", status: "confirmed", due: 1300, how: "pickup", place: "温哥华西区" });
    expect(order.paidAt !== null && order.pickedAt !== null).toBe(true);
    const again = await write(id, sent);
    expect([again.status, again.data.order.code, first.data.again, again.data.again]).toEqual([200, order.code, undefined, true]);

    const desk = (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, LEADER)).data;
    expect(desk.orders.map((one) => [one.code, one.name, one.due])).toEqual([[order.code, "楼下王太", 1300]]);
    const steps = (await call<StepsPage>("GET", `/my/orders/${order.code}/steps`, undefined, LEADER)).data.steps;
    expect(steps.map((step) => [step.kind, step.who, step.name])).toEqual([["placed", "shop", "团长"], ["paid", "shop", "团长"], ["picked", "shop", "团长"]]);
    // what it holds is off the shelf, and nobody is told of a new order
    const mine = (await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, LEADER)).data;
    expect(mine.items.find((one) => one.name.startsWith("土鸡蛋"))).toMatchObject({ stock: 10_000, sold: 1000 });
    expect(mine.orders[0]).toMatchObject({ note: "放前台", off: 50, deals: [{ kind: "shop", cents: 50 }], phone: "" });
    expect(await env.DB.prepare("SELECT noticed, own, source, sample FROM orders WHERE code = ?").bind(order.code).first()).toEqual({ noticed: 1, own: 1, source: "shop", sample: 0 });
  });

  it("takes no more than there is, and says how much that is", async () => {
    const { id, page } = await group();
    expect(how(await write(id, body(page, { lines: eggs(page, 9000) })))).toBe("ok");
    const over = await write(id, body(page, { lines: eggs(page, 2000) }));
    expect([how(over), (over.data as unknown as ApiError).items]).toEqual(["409 soldout", [{ id: eggs(page)[0].itemId, left: 1000 }]]);
    // two at once for the last of it: one goes in
    const both = await Promise.all([write(id, body(page)), write(id, body(page))]);
    expect(both.map(how).sort()).toEqual(["409 soldout", "ok"]);
  });

  it("with a number, whoever it's for opens it like any order; without one, nobody does", async () => {
    const { id, page } = await group();
    const theirs = (await write(id, body(page, { phone: "604-555-0177" }))).data.order.code;
    const seen = await call<OrderPage>("GET", `/orders/${theirs}`, undefined, { tail: "0177" });
    expect([how(seen), seen.data.order.status]).toEqual(["ok", "confirmed"]);
    const none = (await write(id, body(page))).data.order.code;
    for (const tail of ["", "0000", "0177"]) expect(how(await call("GET", `/orders/${none}`, undefined, { tail })), tail).toMatch(/^40[34] /);
    // as many as it likes, for one number or for none
    for (let n = 0; n < 6; n++) expect(how(await write(id, body(page, { phone: n % 2 ? "604-555-0177" : "" })))).toBe("ok");
  });

  it("goes into a list that has closed, not into a draft; the page offers those there are, the shop's own goods first", async () => {
    const { slug, id, page } = await group();
    await env.DB.prepare("UPDATE offers SET closes_at = ?2 WHERE id = ?1").bind(id, Date.now() - DAY).run();
    expect(how(await buys(id, page))).toBe("409 closed");
    expect(how(await write(id, body(page)))).toBe("ok");
    const lists = async () => (await call<WritePage>("GET", `/my/shops/${slug}/write`, undefined, LEADER)).data.books.map((book) => book.offer.id);
    expect(await lists()).toEqual([id]);
    await env.DB.prepare("UPDATE offers SET closes_at = ?2 WHERE id = ?1").bind(id, Date.now() - WRITE_AFTER - DAY).run();
    expect(await lists()).toEqual([]);
    const draft = await call<Made>("POST", `/my/shops/${slug}/offers`, offerDoc(Date.now() + DAY), LEADER);
    await env.DB.prepare("UPDATE offers SET status = 'draft' WHERE id = ?").bind(draft.data.id).run();
    expect(await lists()).toEqual([]);
    expect(how(await write(draft.data.id, body(page)))).toBe("403 forbidden");
  });

  it("is only for those who handle the shop's orders, and a buyer's phone can't say an order is one", async () => {
    const { id, slug, page } = await group();
    expect(how(await write(id, body(page), {}))).toBe("401 signin");
    expect(how(await write(id, body(page), { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(how(await call("GET", `/my/shops/${slug}/write`, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
    const bought = await buys(id, page, "604 555 0123", { source: "shop" });
    expect(await env.DB.prepare("SELECT source, own FROM orders WHERE code = ?").bind(bought.data.order.code).first()).toEqual({ source: null, own: 0 });
    // looked around at an example shop's: read, never sent
    const example = await group(true);
    const LOOK: Sent = { session: `tuan-look--${example.slug}` };
    expect((await call<WritePage>("GET", `/my/shops/${example.slug}/write`, undefined, LOOK)).data.books).toHaveLength(1);
    expect(how(await write(example.id, body(example.page), LOOK))).toBe("409 demo");
  });

  it("is among who's in on the group buy's page, and whose it is isn't said there: they weren't told their name is shown", async () => {
    const { id, page } = await group();
    expect(how(await write(id, body(page, { phone: "604-555-0177" })))).toBe("ok");
    expect(how(await buys(id, page))).toBe("ok");
    const seen = (await call<OfferPage>("GET", `/offers/${id}`)).data;
    expect([seen.offer.roster, seen.orders, seen.roster]).toEqual(["names", 2, [{ seq: 1, name: null, pieces: 1 }, { seq: 2, name: "王小美", pieces: 1 }]]);
    // (the shop has it)
    expect((await call<MyOfferPage>("GET", `/my/offers/${id}`, undefined, LEADER)).data.orders.map((one) => one.name).sort()).toEqual(["楼下王太", "王小美"]);
  });

  it("who's in a list already, for a roster pasted again (贴名单): by name and what's in it, for those who may see the shop's customers", async () => {
    const { slug, id, page } = await group();
    expect(how(await write(id, body(page)))).toBe("ok");
    const bought = await buys(id, page);
    expect(how(await buys(id, page, "604 555 0199", { name: "李雷" }))).toBe("ok");
    expect(how(await call("POST", `/my/orders/${bought.data.order.code}`, { do: "cancel" }, LEADER))).toBe("ok");
    const there = async (who: Sent) => (await call<WhoIsIn>("GET", `/my/offers/${id}/write`, undefined, who)).data.in;
    const egg = eggs(page)[0].itemId;
    expect(await there(LEADER)).toEqual([{ seq: 3, name: "李雷", lines: [[egg, 1000]] }, { seq: 1, name: "楼下王太", lines: [[egg, 1000]] }]);
    expect(how(await call("POST", `/my/shops/${slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle"] }, LEADER))).toBe("ok");
    expect(await there({ session: SESSION.helper })).toEqual([]);
    expect(how(await call("GET", `/my/offers/${id}/write`, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
    // (a shop's own goods are sold for ever: the last two weeks')
    await env.DB.prepare("UPDATE offers SET kind = 'store' WHERE id = ?").bind(id).run();
    await env.DB.prepare("UPDATE orders SET created_at = ?2 WHERE offer_id = ?1 AND seq = 1").bind(id, Date.now() - WRITE_AFTER - DAY).run();
    expect((await there(LEADER)).map((one) => one.name)).toEqual(["李雷"]);
  });

  it("may be written by a helper who handles orders, and shows them no more of it than any other", async () => {
    const { slug, id, page } = await group();
    expect(how(await call("POST", `/my/shops/${slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle"] }, LEADER))).toBe("ok");
    const HELPER: Sent = { session: SESSION.helper };
    const got = await write(id, body(page), HELPER);
    expect([how(got), got.data.order.name, got.data.order.tail]).toEqual(["ok", "", ""]);
    const desk = (await call<DeskPage>("GET", `/my/shops/${slug}/orders`, undefined, HELPER)).data;
    expect(desk.orders.map((one) => [one.name, one.tail, one.seq])).toEqual([["", "", 1]]);
    expect(how(await call("POST", `/my/shops/${slug}/helpers`, { do: "rights", email: "helper@example.com", rights: ["goods"] }, LEADER))).toBe("ok");
    expect(how(await write(id, body(page), HELPER))).toBe("403 forbidden");
  });

  it("is in the shop's books and in nothing buyers are told: 已售, 勋章, the first sale", async () => {
    const { id, slug, page } = await group();
    for (let n = 0; n < 3; n++) expect(how(await write(id, body(page, { paid: true, handed: true })))).toBe("ok");
    const shop = async () => (await call<ShopPage>("GET", `/shops/${slug}`)).data;
    const row = async () => env.DB.prepare("SELECT first_order_at FROM shops WHERE slug = ?").bind(slug).first<{ first_order_at: number | null }>();
    const sold = async () => (await call<OfferPage>("GET", `/offers/${id}`)).data.items.find((one) => one.name.startsWith("土鸡蛋"))?.ordered ?? 0;
    expect([await sold(), (await row())?.first_order_at]).toEqual([0, null]);
    const report = (await call<ReportPage>("GET", `/my/shops/${slug}/report?by=week`, undefined, LEADER)).data;
    expect([report.report.total.orders, report.report.total.sales, report.demo]).toEqual([3, 4050, undefined]);
    expect(report.sources).toEqual([{ source: "shop", handed: 3, orders: 3, sales: 4050 }]);
    const badge = async (which: string) => (await shop()).badges?.find((one) => one.id === which);
    expect(await badge("orders")).toBeUndefined();
    // a buyer's own order is the shop's first, however many it wrote down before
    const bought = await buys(id, page);
    expect(how(bought)).toBe("ok");
    expect((await row())?.first_order_at).toBeGreaterThan(0);
    expect(await sold()).toBe(1);
    expect(how(await call("POST", `/my/orders/${bought.data.order.code}`, { do: "picked", on: true }, LEADER))).toBe("ok");
    expect(await badge("orders")).toMatchObject({ level: 1 });
  });
});
