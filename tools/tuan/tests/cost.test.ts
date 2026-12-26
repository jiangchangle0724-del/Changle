// 成本和赚了多少 (T151). The rules (src/engine/cost.ts), then the Worker with a local D1. Made-up goods and people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, CostPage, Made, MyOfferDoc, MyOfferPage, OfferPage, OrderPage, ReportPage, ShopPage } from "../src/api";
import { costOrder, earnedOf, groupEarned, listEarned, marginOf, readCosts, type CostGood } from "../src/engine/cost";
import { makeCode } from "../src/engine/ids";
import m0095 from "../migrations/0095_costs.sql";
import { statements } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;

describe("what stays of what was sold", () => {
  const line = (itemId: string, price: number, qty: number, actual: number | null = null) => ({ itemId, price, qty, actual });
  it("counts the goods whose cost is known, less every deal and refund, and says what's left out", () => {
    const orders = [
      { status: "confirmed" as const, off: 300, refunded: 200, lines: [line("rice", 3800, 2000), line("meat", 1200, 1000, 1500)] },
      { status: "new" as const, off: 0, lines: [line("eggs", 900, 1000), line("eggs", 900, 2000)] },
      { status: "cancelled" as const, off: 900, refunded: 900, lines: [line("rice", 3800, 9000), line("soup", 1000, 1000)] },
    ];
    const earned = groupEarned(orders, { rice: 2500, meat: 1000 });
    // (weighed goods by what the scale said: 1.5 of them, sold for 18 and bought for 15)
    expect(earned).toEqual({ sold: 7600 + 1800, cost: 5000 + 1500, less: 500, lacks: 1, lackSold: 2700 });
    expect(earnedOf(earned)).toBe(2400);
    expect(marginOf(earned)).toBe(27);
    expect(groupEarned(orders, {})).toEqual({ sold: 0, cost: 0, less: 500, lacks: 3, lackSold: 7600 + 1800 + 2700 });
    // (weighed in odd amounts: the cost of all of it, once, as on the sheet)
    const odd = [505, 505, 505].map((actual) => ({ status: "confirmed" as const, off: 0, lines: [line("meat", 1200, 500, actual)] }));
    expect(groupEarned(odd, { meat: 101 })).toEqual(listEarned([{ cost: 101, qty: 1515, amount: 606 * 3 }], 0));
    // (a cost of nothing is a cost; and names that are every object's own aren't goods)
    expect(groupEarned([{ status: "new", off: 0, lines: [line("toString", 100, 1000), line("gift", 0, 1000)] }], { gift: 0 })).toMatchObject({ sold: 0, cost: 0, lacks: 1, lackSold: 100 });
    expect([marginOf({ sold: 0, less: 0, cost: 0 }), marginOf({ sold: 100, less: 100, cost: 0 }), marginOf({ sold: 100, less: 0, cost: 150 })]).toEqual([null, null, -50]);
  });

  it("adds a sheet up as it's typed, the ones with none first", () => {
    const good = (id: string, cost: number | null, qty: number, amount: number) => ({ id, cost, qty, amount }) as CostGood;
    const goods = [good("a", 700, 2000, 2400), good("b", null, 1000, 500), good("c", null, 0, 0)];
    expect(listEarned(goods, 100)).toEqual({ sold: 2400, cost: 1400, less: 100, lacks: 1, lackSold: 500 });
    expect(costOrder(goods).map((one) => one.id)).toEqual(["b", "c", "a"]);
  });

  it("takes only whole cents for goods of that list, each once", () => {
    const ids = new Set(["a", "b"]);
    expect(readCosts([{ id: "a", cost: 0 }, { id: "b", cost: null, more: 1 }], ids)).toEqual([{ id: "a", cost: 0 }, { id: "b", cost: null }]);
    for (const bad of [[], null, [{ id: "a" }], [{ id: "a", cost: -1 }], [{ id: "a", cost: 1.5 }], [{ id: "a", cost: "3" }], [{ id: "a", cost: 1e9 }], [{ id: "c", cost: 1 }], [{ id: "a", cost: 1 }, { id: "a", cost: 2 }], [null]]) expect(readCosts(bad, ids), JSON.stringify(bad)).toBeNull();
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => void (network = `198.51.119.${++nth}`));
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string): Promise<{ status: number; data: T; raw: string }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const raw = await res.text();
  return { status: res.status, data: JSON.parse(raw) as T, raw };
}
const how = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const { leader, owner, helper } = SESSION;

async function shop(demo = false): Promise<string> {
  const slug = `cost-${makeCode(() => Math.random(), 8, true)}`;
  expect(how(await call("POST", "/admin/shops", { slug, demo, name: `成本小店 ${slug.slice(5)}`, kind: "leader", contact: "微信 cost", members: ["leader@example.com"] }, owner))).toBe("ok");
  return slug;
}
async function group(slug: string): Promise<{ id: string; items: { id: string; name: string }[]; point: string }> {
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { ...offerDoc(Date.now() + DAY), deals: [] }, leader);
  expect(how(made), made.raw).toBe("ok");
  const page = (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data;
  return { id: made.data.id, items: page.items, point: page.points[0].id };
}
async function shelf(slug: string): Promise<{ id: string; items: { id: string; name: string }[]; point: string }> {
  const { id } = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, leader)).data;
  const { offer, revision } = (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, leader)).data;
  expect(how(await call("POST", `/my/offers/${id}/doc`, { ...offerDoc(Date.now()), title: offer.title, note: "", deals: [], slots: null, revision, open: true }, leader))).toBe("ok");
  const page = (await call<OfferPage>("GET", `/offers/${id}`)).data;
  return { id, items: page.items, point: page.points[0].id };
}
let people = 300;
async function placed(list: { id: string; point: string }, itemId: string, qty = 1000, at?: number): Promise<string> {
  const tail = String(++people).padStart(4, "0");
  const res = await call<OrderPage>("POST", `/offers/${list.id}/orders`, { key: makeCode(() => Math.random(), 24), name: "王小美", phone: `604555${tail}`, how: "pickup", pickupId: list.point, lines: [{ itemId, qty }] });
  expect(how(res), res.raw).toBe("ok");
  if (at) await env.DB.prepare("UPDATE orders SET created_at = ? WHERE code = ?").bind(at, res.data.order.code).run();
  return res.data.order.code;
}
const costs = (id: string, session?: string) => call<CostPage>("GET", `/my/offers/${id}/costs`, undefined, session ?? leader);
const say = (id: string, changes: unknown, past = false, session: string = leader) => call<CostPage>("POST", `/my/offers/${id}/costs`, { changes, past }, session);
const named = (list: { items: { id: string; name: string }[] }, name: string) => list.items.find((one) => one.name.startsWith(name))!.id;
const report = async (slug: string, by = "day") => (await call<ReportPage>("GET", `/my/shops/${slug}/report?by=${by}`, undefined, leader)).data;

describe("what goods cost a shop", () => {
  it("is said on one sheet, adds up on the group buy's page, and nobody else is told", async () => {
    const slug = await shop();
    const list = await group(slug);
    const [rice, eggs] = [named(list, "五常大米"), named(list, "土鸡蛋")];
    await placed(list, rice, 2000);
    await placed(list, eggs, 1000);
    const before = (await costs(list.id)).data;
    expect(before.offer).toMatchObject({ id: list.id, kind: "group" });
    expect(before.goods.map((good) => good.cost)).toEqual(before.goods.map(() => null));
    expect(before.goods.find((good) => good.id === rice)).toMatchObject({ qty: 2000, amount: before.goods.find((good) => good.id === rice)!.price * 2 });
    expect((await call<MyOfferPage>("GET", `/my/offers/${list.id}`, undefined, leader)).data.costs).toEqual({});

    expect(how(await say(list.id, [{ id: rice, cost: 2612 }]))).toBe("ok");
    const page = (await call<MyOfferPage>("GET", `/my/offers/${list.id}`, undefined, leader)).data;
    expect(page.costs).toEqual({ [rice]: 2612 });
    const price = before.goods.find((good) => good.id === rice)!.price;
    expect(groupEarned(page.orders, page.costs!)).toEqual({ sold: price * 2, cost: 5224, less: 0, lacks: 1, lackSold: before.goods.find((good) => good.id === eggs)!.amount });
    // …the ones still to be said first, then changed, and taken back
    expect((await costs(list.id)).data.goods.at(-1)!.id).toBe(rice);
    expect((await say(list.id, [{ id: rice, cost: 2500 }, { id: eggs, cost: 0 }])).data.goods.filter((good) => good.cost !== null).map((good) => [good.id, good.cost]).sort()).toEqual([[rice, 2500], [eggs, 0]].sort());
    expect((await say(list.id, [{ id: rice, cost: null }])).data.goods.find((good) => good.id === rice)!.cost).toBeNull();
    expect(how(await say(list.id, [{ id: rice, cost: 2777 }]))).toBe("ok");

    // buyers' pages carry no word of it, nor do those of somebody who works the orders alone
    for (const path of [`/offers/${list.id}`, `/shops/${slug}`, "/home"]) expect((await call("GET", path)).raw, path).not.toMatch(/2777|"costs?"/);
    expect(how(await call("POST", `/my/shops/${slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle", "goods"] }, leader))).toBe("ok");
    expect((await call("GET", `/my/offers/${list.id}`, undefined, helper)).raw).not.toMatch(/2777|"costs"/);
    expect((await call("GET", `/my/offers/${list.id}/doc`, undefined, helper)).raw).not.toMatch(/2777|"costs?"/);
    expect([how(await costs(list.id, helper)), how(await say(list.id, [{ id: rice, cost: 1 }], false, helper)), how(await costs(list.id, SESSION.visitor))]).toEqual(["403 forbidden", "403 forbidden", "403 forbidden"]);
    // …and it's for goods of that list
    expect(how(await say(list.id, [{ id: "nobody", cost: 100 }]))).toBe("400 bad");
  });

  it("goes along to the shop's next group buy, for goods of the same name and unit", async () => {
    const slug = await shop();
    const list = await group(slug);
    await say(list.id, [{ id: named(list, "五常大米"), cost: 2500 }, { id: named(list, "土鸡蛋"), cost: 700 }]);
    const next = await group(slug);
    expect((await call<MyOfferPage>("GET", `/my/offers/${next.id}`, undefined, leader)).data.costs).toEqual({ [named(next, "五常大米")]: 2500, [named(next, "土鸡蛋")]: 700 });
    // each group buy's is its own from there on; another shop's never
    await say(next.id, [{ id: named(next, "五常大米"), cost: 2600 }]);
    expect((await costs(list.id)).data.goods.find((good) => good.id === named(list, "五常大米"))!.cost).toBe(2500);
    const third = await group(slug);
    expect((await costs(third.id)).data.goods.find((good) => good.id === named(third, "五常大米"))!.cost).toBe(2600);
    const other = await group(await shop());
    expect((await call<MyOfferPage>("GET", `/my/offers/${other.id}`, undefined, leader)).data.costs).toEqual({});
  });

  it("on a shelf, a new one counts from that day, unless the old one was wrong; the report has what stayed", async () => {
    const slug = await shop();
    const list = await shelf(slug);
    const rice = named(list, "五常大米");
    const old = Date.now() - 3 * DAY;
    await placed(list, rice, 1000, old);
    await placed(list, rice, 1000);
    const fresh = await report(slug);
    expect(fresh.report.earned).toBeUndefined();
    expect(fresh.lackIn).toBe(list.id);
    const price = fresh.goods[0].amount / 2;
    // the first is for all of them
    await say(list.id, [{ id: rice, cost: 2000 }]);
    expect((await report(slug)).report.earned).toEqual({ sold: price * 2, cost: 4000, less: 0, lacks: 0, lackSold: 0 });
    // …mended the same day, still for all of them
    await say(list.id, [{ id: rice, cost: 2100 }]);
    expect((await report(slug)).report.earned).toMatchObject({ cost: 4200 });
    // days later, from then on
    await env.DB.prepare("UPDATE item_costs SET at = at - ? WHERE item_id = ?").bind(2 * DAY, rice).run();
    await say(list.id, [{ id: rice, cost: 2400 }]);
    const later = await report(slug);
    expect(later.report.earned).toMatchObject({ cost: 2100 + 2400 });
    expect(later.goods[0].known).toEqual({ sold: price * 2, cost: 4500 });
    expect(later).not.toHaveProperty("lackIn");
    expect(later.report.periods.filter((one) => one.earned !== undefined).map((one) => one.earned)).toEqual([price - 2100, price - 2400]);
    expect((await costs(list.id)).data.goods.find((good) => good.id === rice)).toMatchObject({ cost: 2400, qty: 0 });
    // (a shelf's isn't on its page of orders: that's never over)
    expect((await call<MyOfferPage>("GET", `/my/offers/${list.id}`, undefined, leader)).data).not.toHaveProperty("costs");
    // …or for the ones before too
    await say(list.id, [{ id: rice, cost: 1900 }], true);
    expect((await report(slug)).report.earned).toMatchObject({ cost: 3800 });
  });

  it("an example shop's goods come with made-up ones, and its back office changes nothing (0095_costs)", async () => {
    const slug = await shop(true);
    const list = await group(slug);
    for (const one of statements(m0095).filter((sql) => /^\s*INSERT/.test(sql) && !/NEW\./.test(sql))) await env.DB.prepare(one).run();
    const look = `tuan-look--${slug}`;
    const page = (await costs(list.id, look)).data;
    for (const good of page.goods) {
      if (good.price < 100) continue;
      expect(good.cost, good.name).toBeGreaterThan(0);
      expect(good.cost! % 25).toBe(0);
      expect(good.cost! / good.price).toBeGreaterThan(0.3);
      expect(good.cost! / good.price).toBeLessThan(0.75);
    }
    expect((await say(list.id, [{ id: page.goods[0].id, cost: 1 }], false, look)).status).toBeGreaterThanOrEqual(400);
    // (goods it adds later cost what the ones of that name do)
    expect(Object.keys((await call<MyOfferPage>("GET", `/my/offers/${(await group(slug)).id}`, undefined, leader)).data.costs!).length).toBeGreaterThan(0);
  });
});
