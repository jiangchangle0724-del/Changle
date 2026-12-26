// 有一样没货了 (T198), the Worker with a local D1: a shop takes something off an order, or puts something else in; what it
// comes to, the shelf, who may, what its buyer's page and phone say, and what's to be given back. Made-up shops and people.
// The rules themselves: tests/short.test.ts.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type DeskPage, type Made, type MinePage, type Moved, type MyOfferPage, type OfferPage, type OrderPage, type StepsPage, TAIL_HEADER } from "../src/api";
import { orderMessage } from "../src/engine/push";
import { ensureSchema } from "../src/server/schema";
import { loadBook, orderByCode } from "../src/server/store";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { talliesHold } from "./holds";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
let nth = 0;
beforeEach(async () => void (await ensureSchema(env.DB)));
afterAll(talliesHold);
async function call<T>(method: string, path: string, { session, body, tail }: { session?: string; body?: unknown; tail?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": `198.51.128.${1 + (++nth % 250)}`, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}), "content-type": "application/json" };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const mine = <T>(method: string, path: string, body?: unknown) => call<T>(method, path, { session: SESSION.leader, body });
const why = ({ status, data }: { status: number; data: unknown }) => (status < 400 ? "ok" : `${status} ${(data as { error: string }).error}`);

async function shop(more: Record<string, unknown> = {}) {
  const slug = `short-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "示例小馆", kind: "kitchen", contact: "微信 test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } })).status).toBe(200);
  const { data } = await mine<Made>("POST", `/my/shops/${slug}/offers`, { ...offerDoc(Date.now() + DAY), ...more });
  const offer = async () => (await call<OfferPage>("GET", `/offers/${data.id}`)).data;
  const { items, points } = await offer();
  const id = (name: string) => items.find((one) => one.name.startsWith(name))!.id;
  const left = async (name: string) => (await offer()).items.find((one) => one.id === id(name))!.left;
  const order = async (lines: [string, number][], also: Record<string, unknown> = {}) => {
    const tail = String(1000 + ++nth);
    const got = await call<OrderPage>("POST", `/offers/${data.id}/orders`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: "王小美", phone: `604 555 ${tail}`, how: "pickup", pickupId: points[0].id, lines: lines.map(([name, qty]) => ({ itemId: id(name), qty })), ...also } });
    expect(why(got)).toBe("ok");
    return { code: got.data.order.code, tail };
  };
  const move = ({ code }: { code: string }, body: object, session: string = SESSION.leader) => call<Moved>("POST", `/my/orders/${code}`, { session, body });
  const page = async ({ code, tail }: { code: string; tail: string }) => (await call<OrderPage>("GET", `/orders/${code}`, { tail })).data;
  const pay = async (one: { code: string }) => {
    const { orders } = (await mine<MyOfferPage>("GET", `/my/offers/${data.id}`)).data;
    const at = orders.find(({ code }) => code === one.code)!;
    return move(one, { do: "paid", on: true, code: one.code, expectedRev: at.rev, expectedDue: at.goods + at.fee - at.off });
  };
  return { slug, id: data.id, item: id, left, order, move, page, pay };
}

describe("an order some of which isn't there", () => {
  it("taken off: the order, its page, its timeline and the shelf; nobody else can order it", async () => {
    const its = await shop();
    const one = await its.order([["五常大米", 2000], ["土鸡蛋", 1000]]);
    expect(await its.left("土鸡蛋")).toBe(9000);
    const got = await its.move(one, { do: "short", lines: [{ itemId: its.item("土鸡蛋"), qty: 0 }], words: "今天的蛋卖完了，抱歉！", out: true });
    expect(got.data.order).toMatchObject({ goods: 7600, final: 7600, rev: 1, short: { was: 8950, now: 7600, words: "今天的蛋卖完了，抱歉！", lines: [{ name: "土鸡蛋 30 枚", was: 1000, now: 0 }] } });
    expect(got.data.order.lines.map(({ name, qty }) => [name, qty])).toEqual([["五常大米 10kg", 2000]]);
    // sold out for everybody, and what's there of the other is as it was
    expect(await its.left("土鸡蛋")).toBe(0);
    expect(await its.left("五常大米")).toBe(38_000);
    const page = await its.page(one);
    expect(page.order).toMatchObject({ short: { was: 8950, now: 7600 }, goods: 7600 });
    expect(page).toMatchObject({ mayChange: true, mayCancel: true });
    // …and it says so among their orders
    const { orders } = (await call<MinePage>("POST", "/orders/mine", { body: { orders: [one] } })).data;
    expect(orders).toMatchObject([{ code: one.code, short: true, due: 7600 }]);
    const { steps } = (await mine<StepsPage>("GET", `/my/orders/${one.code}/steps`)).data;
    expect(steps.at(-1)).toMatchObject({ kind: "short", who: "shop", note: "土鸡蛋 30 枚 1 → 0" });
    // …and the rest of it goes ahead: it was waiting for the shop's word, and this is one
    expect(got.data.order.status).toBe("confirmed");
    expect(steps.map(({ kind }) => kind)).toEqual(["placed", "confirmed", "short"]);
    // what its phone hears
    const order = (await orderByCode(env.DB, one.code))!;
    const book = (await loadBook(env.DB, its.id))!;
    expect(orderMessage("short", "zh", book, order)).toMatchObject({ t: "店家改了你的订单", b: "示例小馆 · 土鸡蛋 30 枚 没货了 · 现在一共 $76.00" });
    expect(orderMessage("short", "en", book, order).b).toBe("示例小馆 · Out of 土鸡蛋 30 枚 · Now $76.00");
  });

  it("back on the shelf where it only isn't wanted; a good without a limit is sold out too, where that's said", async () => {
    const its = await shop();
    const one = await its.order([["五常大米", 2000], ["土鸡蛋", 2000], ["东北珍珠米", 1000]]);
    expect(why(await its.move(one, { do: "short", lines: [{ itemId: its.item("土鸡蛋"), qty: 1000 }], words: "", out: false }))).toBe("ok");
    expect(await its.left("土鸡蛋")).toBe(9000);
    expect(await its.left("东北珍珠米")).toBeNull();
    expect(why(await its.move(one, { do: "short", lines: [{ itemId: its.item("东北珍珠米"), qty: 0 }], words: "", out: true }))).toBe("ok");
    expect(await its.left("东北珍珠米")).toBe(0);
    // (confirmed once, by the first of them)
    expect((await mine<StepsPage>("GET", `/my/orders/${one.code}/steps`)).data.steps.map(({ kind }) => kind)).toEqual(["placed", "confirmed", "short", "short"]);
    // called off after that, what it still held is back, and what ran out stays so
    expect(why(await its.move(one, { do: "cancel" }))).toBe("ok");
    expect([await its.left("五常大米"), await its.left("土鸡蛋"), await its.left("东北珍珠米")]).toEqual([40_000, 10_000, 0]);
  });

  it("something else in its place, at no more than it cost; not more of it than there is", async () => {
    const its = await shop();
    const one = await its.order([["东北珍珠米", 1000], ["黄小米", 1000]]);
    const swap = (name: string, qty: number) => its.move(one, { do: "short", lines: [{ itemId: its.item("东北珍珠米"), qty: 0, put: { itemId: its.item(name), qty } }], words: "", out: true });
    expect(why(await swap("土鸡蛋", 11_000))).toBe("409 soldout");
    expect(why(await swap("手切羊肉片", 1000))).toBe("400 item");
    const got = await swap("五常大米", 1000);
    expect(got.data.order.lines.map(({ name, price, qty }) => [name, price, qty])).toEqual([["黄小米 2lb", 880, 1000], ["五常大米 10kg", 2250, 1000]]);
    expect(got.data.order.goods).toBe(3130);
    expect(await its.left("五常大米")).toBe(39_000);
    expect((await its.page(one)).order.short!.lines).toEqual([{ itemId: its.item("东北珍珠米"), name: "东北珍珠米 15lb", unit: "bag", was: 1000, now: 0, put: { itemId: its.item("五常大米"), name: "五常大米 10kg", unit: "bag", qty: 1000 } }]);
  });

  it("not all of it, not what isn't in it, not once it's handed over, and only by whoever may call an order off", async () => {
    const its = await shop();
    const one = await its.order([["五常大米", 1000], ["土鸡蛋", 1000]]);
    const off = (lines: object[], session?: string) => its.move(one, { do: "short", lines, words: "", out: true }, session);
    expect(why(await off([{ itemId: its.item("五常大米"), qty: 0 }, { itemId: its.item("土鸡蛋"), qty: 0 }]))).toBe("400 empty");
    expect(why(await off([{ itemId: its.item("黄小米"), qty: 0 }]))).toBe("400 bad");
    expect(why(await off([]))).toBe("400 bad");
    expect(why(await call("POST", `/my/shops/${its.slug}/helpers`, { session: SESSION.leader, body: { do: "add", email: "helper@example.com", rights: ["handle"] } }))).toBe("ok");
    expect(why(await off([{ itemId: its.item("土鸡蛋"), qty: 0 }], SESSION.helper))).toBe("403 forbidden");
    expect(why(await off([{ itemId: its.item("土鸡蛋"), qty: 0 }], SESSION.visitor))).toBe("404 notfound");
    expect(why(await its.move(one, { do: "picked", on: true }))).toBe("ok");
    expect(why(await off([{ itemId: its.item("土鸡蛋"), qty: 0 }]))).toBe("400 bad");
  });

  it("paid for: it stays paid, what's too much is to be given back, and then it has been", async () => {
    const its = await shop();
    const one = await its.order([["五常大米", 1000], ["土鸡蛋", 2000]]);
    expect(why(await its.pay(one))).toBe("ok");
    const { order } = (await its.move(one, { do: "short", lines: [{ itemId: its.item("土鸡蛋"), qty: 1000 }], words: "", out: true })).data;
    expect(order).toMatchObject({ paidAt: expect.any(Number), short: { back: 1350 }, goods: 5150 });
    expect(await its.page(one)).toMatchObject({ mayChange: false, order: { paid: true, short: { back: 1350 } } });
    expect((await its.page(one)).mayCancel).toBeUndefined();
    const given = (await its.move(one, { do: "gaveback" })).data.order;
    expect(given.short!.backAt).toEqual(expect.any(Number));
    expect((await its.move(one, { do: "gaveback" })).data.order.rev).toBe(given.rev);
    expect((await mine<StepsPage>("GET", `/my/orders/${one.code}/steps`)).data.steps.at(-1)).toMatchObject({ kind: "back", note: "1350" });
    const book = (await loadBook(env.DB, its.id))!;
    expect(orderMessage("back", "zh", book, (await orderByCode(env.DB, one.code))!).t).toBe("店家说退给你 $13.50 了");
  });

  it("called off after it was paid for: all of it is to be given back, and its buyer's told so; one that wasn't paid leaves nothing", async () => {
    const its = await shop();
    const [one, not] = [await its.order([["五常大米", 1000], ["土鸡蛋", 2000]]), await its.order([["五常大米", 1000]])];
    expect(why(await its.pay(one))).toBe("ok");
    expect(why(await its.move(one, { do: "short", lines: [{ itemId: its.item("土鸡蛋"), qty: 1000 }], words: "", out: true }))).toBe("ok");
    const gone = (await its.move(one, { do: "cancel" })).data.order;
    expect(gone).toMatchObject({ status: "cancelled", short: { back: 6500 } });
    const book = (await loadBook(env.DB, its.id))!;
    expect(orderMessage("cancelled", "zh", book, (await orderByCode(env.DB, one.code))!).b).toMatch(/ · 店家会退给你 \$65\.00$/);
    expect((await its.page(one)).order).toMatchObject({ status: "cancelled", short: { back: 6500 } });
    const { orders } = (await mine<DeskPage>("GET", `/my/shops/${its.slug}/orders`)).data;
    expect(orders.find(({ code }) => code === one.code)).toMatchObject({ status: "cancelled", owes: 6500 });
    // (nothing else is done to one that's called off, but this)
    expect(why(await its.move(one, { do: "confirm" }))).toBe("409 cancelled");
    expect((await its.move(one, { do: "gaveback" })).data.order.short!.backAt).toEqual(expect.any(Number));
    expect((await mine<DeskPage>("GET", `/my/shops/${its.slug}/orders`)).data.orders.find(({ code }) => code === one.code)!.owes).toBeUndefined();
    expect((await its.move(not, { do: "cancel" })).data.order.short).toBeUndefined();
    expect(orderMessage("cancelled", "zh", book, (await orderByCode(env.DB, not.code))!).b).not.toContain("退");
  });

  it("the paid mark taken off after that: nothing was paid, so nothing's to be given back, nor once it's marked again", async () => {
    const its = await shop();
    const one = await its.order([["五常大米", 1000], ["土鸡蛋", 2000]]);
    expect(why(await its.pay(one))).toBe("ok");
    const short = (await its.move(one, { do: "short", lines: [{ itemId: its.item("土鸡蛋"), qty: 0 }], words: "", out: true })).data.order;
    expect(short.short!.back).toBe(2700);
    const off = await its.move(one, { do: "paid", on: false, code: one.code, expectedRev: short.rev, expectedDue: 3800 });
    expect(off.data.order).toMatchObject({ paidAt: null, short: { was: 6500, now: 3800 } });
    expect(off.data.order.short!.back).toBeUndefined();
    expect(why(await its.pay(one))).toBe("ok");
    expect((await its.page(one)).order).toMatchObject({ paid: true, short: { now: 3800 } });
    expect((await its.page(one)).order.short!.back).toBeUndefined();
  });

  it("its buyer may call it off after its list has closed, or change it, and it's theirs again", async () => {
    const its = await shop();
    const [one, two] = [await its.order([["五常大米", 1000], ["土鸡蛋", 1000]]), await its.order([["五常大米", 1000], ["土鸡蛋", 1000]])];
    const off = { do: "short", lines: [{ itemId: its.item("土鸡蛋"), qty: 0 }], words: "", out: true };
    expect(why(await its.move(two, off))).toBe("ok");
    const { data: page } = await call<OfferPage>("GET", `/offers/${its.id}`);
    const changed = await call<OrderPage>("POST", `/orders/${two.code}`, { tail: two.tail, body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: "王小美", phone: "", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: its.item("五常大米"), qty: 2000 }] } });
    expect(why(changed)).toBe("ok");
    expect(changed.data.order.short).toBeUndefined();
    expect(why(await mine("POST", `/my/offers/${its.id}`, { do: "close" }))).toBe("ok");
    expect(why(await call("POST", `/orders/${one.code}/cancel`, { tail: one.tail, body: {} }))).toBe("409 closed");
    expect(why(await its.move(one, off))).toBe("ok");
    expect(await its.page(one)).toMatchObject({ mayChange: false, mayCancel: true });
    expect(why(await call("POST", `/orders/${one.code}/cancel`, { tail: one.tail, body: {} }))).toBe("ok");
  });

  it("万一没货 (T199): what they'd like then is kept with it, and shown to the shop; nothing said is to be asked", async () => {
    const its = await shop();
    const [said, not] = [await its.order([["五常大米", 1000]], { ifOut: "swap" }), await its.order([["五常大米", 1000]], { ifOut: "whatever" })];
    const { orders } = (await mine<MyOfferPage>("GET", `/my/offers/${its.id}`)).data;
    expect(orders.map(({ code, ifOut }) => [code, ifOut])).toEqual([[said.code, "swap"], [not.code, undefined]]);
    expect((await its.page(said)).order.ifOut).toBe("swap");
  });
});
