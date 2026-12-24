// 现在有多少 (T126): stock said as what's there now, for one good or a whole list, and a good that's there again every
// morning. The rules (src/engine/stock.ts), then the Worker with a local D1. (到货告诉我, who hears it's back: api.test.ts.)
// Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, Made, MyHome, MyOfferDoc, OfferPage, StockPage, WaitState } from "../src/api";
import { makeCode } from "../src/engine/ids";
import { isOut, nowOf, readChanges, stockOrder, totalOf, toTell } from "../src/engine/stock";
import { dayAfter, vancouverDay, vancouverTime } from "../src/engine/time";
import { expireWaits, fillDaily, WAIT_KEPT } from "../src/server/stock";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

describe("what there is of a good", () => {
  it("is what's there now, and the table's total is that and what's ordered", () => {
    expect([totalOf(118_000, 10_000), totalOf(0, 0), totalOf(5000, null)]).toEqual([128_000, 0, null]);
    expect([nowOf(128_000, 118_000), nowOf(128_000, 120_000), nowOf(5000, 6000), nowOf(null, 6000)]).toEqual([10_000, 8000, 0, null]);
    expect([isOut({ left: 0, least: 1000 }), isOut({ left: 500, least: 1000 }), isOut({ left: 1000, least: 1000 }), isOut({ left: null, least: 1000 })]).toEqual([true, true, false, false]);
  });

  it("is changed for goods of that list, each once, in whole steps, a morning's amount only with a count", () => {
    const steps = new Map([["eggs", 1000], ["lamb", 500]]);
    expect(readChanges([{ id: "eggs", sold: 118_000, left: 10_000 }, { id: "lamb", sold: 1250, left: 1500, daily: 5000 }], steps)).toEqual([
      { id: "eggs", sold: 118_000, left: 10_000, daily: null },
      { id: "lamb", sold: 1250, left: 1500, daily: 5000 },
    ]);
    expect(readChanges([{ id: "eggs", sold: 0, left: null }], steps)).toEqual([{ id: "eggs", sold: 0, left: null, daily: null }]);
    for (const bad of [null, [], {}, [{}], [{ id: "eggs", left: 1000 }], [{ id: "tea", sold: 0, left: 1000 }], [{ id: "eggs", sold: 0, left: 1500 }], [{ id: "eggs", sold: 0, left: -1000 }], [{ id: "eggs", sold: 0, left: "10" }],
      [{ id: "eggs", sold: 1000, left: 100_000_000 }], [{ id: "eggs", sold: 0, left: 1000 }, { id: "eggs", sold: 0, left: 2000 }], [{ id: "eggs", sold: 0, left: null, daily: 1000 }], [{ id: "eggs", sold: 0, left: 1000, daily: 0 }], [{ id: "eggs", sold: 0, left: 1000, daily: 1500 }]])
      expect(readChanges(bad, steps), JSON.stringify(bad)).toBeNull();
  });

  it("is listed with what's out and waited for first, the most waited for before the rest; else in its own order", () => {
    const good = (id: string, left: number | null, waiting = 0) => ({ id, left, waiting, least: 1000 });
    expect(stockOrder([good("a", 5000), good("b", 0), good("c", null, 2), good("d", 0, 1), good("e", 0, 7), good("f", 0)]).map((one) => one.id)).toEqual(["e", "d", "b", "f", "a", "c"]);
  });

  it("tells as many of those who wait as there are orders to be had", () => {
    expect([toTell(3000, 1000, 10), toTell(3000, 2000, 10), toTell(500, 1000, 10), toTell(9000, 1000, 2), toTell(null, 1000, 10)]).toEqual([3, 1, 0, 2, 10]);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.114.${100 + ++nth}`;
});
interface Sent {
  session?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };
const DAY = 86_400_000;

/** A shop whose own goods can be ordered any day: 牛角包 (12 of them) and 羊肉 (by the half pound). */
async function shelf(): Promise<{ slug: string; id: string; bun: string; lamb: string }> {
  const slug = `stock-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `早上烤的 ${slug.slice(6)}`, kind: "bakery", contact: "微信 bake", pay: "现金", listed: true, members: ["leader@example.com"] }, OWNER))).toBe("ok");
  const made = await call<Made>("POST", `/my/shops/${slug}/store`, {}, LEADER);
  expect(said(made)).toBe("ok");
  const { id } = made.data;
  const { offer, revision } = (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, LEADER)).data;
  const sample = offerDoc(Date.now());
  const items = [
    { name: "牛角包", price: 400, unit: "each", stock: 12_000, daily: 12_000 },
    { name: "羊肉", price: 1299, unit: "lb", step: 500, least: 1000, stock: 5000 },
    { name: "白开水", price: 0, unit: "each" },
  ];
  const kept = await call<MyOfferDoc>("POST", `/my/offers/${id}/doc`, { ...sample, title: offer.title, note: "", items, deals: [], slots: null, revision, open: true }, LEADER);
  expect(said(kept), JSON.stringify(kept.data)).toBe("ok");
  return { slug, id, bun: kept.data.items[0].id, lamb: kept.data.items[1].id };
}
const see = async (id: string) => (await call<StockPage>("GET", `/my/offers/${id}/stock`, undefined, LEADER)).data.goods;
const count = (id: string, changes: unknown[]) => call<StockPage>("POST", `/my/offers/${id}/stock`, { changes }, LEADER);
const buyer = async (id: string) => (await call<OfferPage>("GET", `/offers/${id}`)).data;
async function order(id: string, itemId: string, qty: number): Promise<string> {
  const page = await buyer(id);
  return said(await call("POST", `/offers/${id}/orders`, { name: "测试", phone: "604-555-0100", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId, qty }], key: makeCode(() => Math.random(), 24) }));
}

describe("a merchant's stock sheet", () => {
  it("counts what's there now, whatever's been sold; what's ordered since they counted comes off it", async () => {
    const at = await shelf();
    expect(await order(at.id, at.bun, 12_000)).toBe("ok");
    expect((await see(at.id)).map((good) => [good.name, good.left, good.sold, good.daily])).toEqual([["牛角包", 0, 12_000, 12_000], ["羊肉", 5000, 0, null], ["白开水", null, 0, null]]);
    expect((await buyer(at.id)).items[0]).toMatchObject({ left: 0, daily: 12_000 });
    // ten more on the counter
    const got = await count(at.id, [{ id: at.bun, sold: 12_000, left: 10_000, daily: 12_000 }]);
    expect(got.data.goods.find((good) => good.id === at.bun)).toMatchObject({ left: 10_000, sold: 12_000, daily: 12_000 });
    // two go while they count again: six there, by their count, is four
    expect(await order(at.id, at.bun, 2000)).toBe("ok");
    expect((await count(at.id, [{ id: at.bun, sold: 12_000, left: 6000, daily: 12_000 }])).data.goods.find((good) => good.id === at.bun)).toMatchObject({ left: 4000, sold: 14_000 });
    // …and one there, of which two went: none, never less than the orders hold
    expect((await count(at.id, [{ id: at.bun, sold: 12_000, left: 1000, daily: 12_000 }])).data.goods.find((good) => good.id === at.bun)).toMatchObject({ left: 0, sold: 14_000 });
    // no limit, and by weight
    expect((await count(at.id, [{ id: at.bun, sold: 14_000, left: null }, { id: at.lamb, sold: 0, left: 2500 }])).data.goods.map((good) => [good.name, good.left, good.daily])).toEqual([["牛角包", null, null], ["羊肉", 2500, null], ["白开水", null, null]]);
    expect(said(await count(at.id, [{ id: at.lamb, sold: 0, left: 2300 }]))).toBe("400 bad");
    expect(said(await count(at.id, []))).toBe("400 bad");
  });

  it("is for whoever may change what the shop sells", async () => {
    const at = await shelf();
    const change = { changes: [{ id: at.bun, sold: 0, left: 1000 }] };
    expect(said(await call("GET", `/my/offers/${at.id}/stock`))).toBe("401 signin");
    expect(said(await call("POST", `/my/offers/${at.id}/stock`, change))).toBe("401 signin");
    expect(said(await call("GET", `/my/offers/${at.id}/stock`, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await call("POST", `/my/offers/${at.id}/stock`, change, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await call("GET", "/my/offers/nosuchid/stock", undefined, LEADER))).toBe("404 notfound");
    expect((await see(at.id))[0].left).toBe(12_000);
  });

  it("moves the list on, so an editor open elsewhere hears before it saves over it", async () => {
    const at = await shelf();
    const doc = (await call<MyOfferDoc>("GET", `/my/offers/${at.id}/doc`, undefined, LEADER)).data;
    expect(said(await count(at.id, [{ id: at.bun, sold: 0, left: 3000, daily: null }]))).toBe("ok");
    const late = await call<ApiError & { changes?: string[] }>("POST", `/my/offers/${at.id}/doc`, { ...doc, ...doc.offer, items: doc.items, points: doc.points, rules: doc.rules }, LEADER);
    expect(said(late)).toBe("409 busy");
    expect(late.data.changes).toEqual(expect.arrayContaining(["items.stock"]));
  });

  it("says how many wait for what's sold out, on the day's page too; a count that brings it back lets them go", async () => {
    const at = await shelf();
    expect(await order(at.id, at.bun, 12_000)).toBe("ok");
    for (let n = 0; n < 3; n++) expect((await call<WaitState>("POST", `/offers/${at.id}/goods/${at.bun}/wait`, { do: "on" })).data.on).toBe(true);
    const low = async () => (await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((shop) => shop.slug === at.slug)!.pulse.low;
    expect(await low()).toEqual([{ id: at.bun, offerId: at.id, name: "牛角包", unit: "each", left: 0, out: true, waiting: 3 }]);
    expect((await see(at.id))[0]).toMatchObject({ id: at.bun, waiting: 3 });
    // (none of them can be told: nobody to say it of)
    const after = (await count(at.id, [{ id: at.bun, sold: 12_000, left: 5000, daily: null }])).data;
    expect(after.told).toBeUndefined();
    expect(after.goods.find((good) => good.id === at.bun)).toMatchObject({ left: 5000, waiting: 0 });
    expect(await low()).toEqual([]);
  });

  it("puts back every morning what's made every morning, once a day, whatever was left", async () => {
    const at = await shelf();
    expect(await order(at.id, at.bun, 5000)).toBe("ok");
    const bun = async () => (await see(at.id)).find((good) => good.id === at.bun)!;
    const today = vancouverDay(Date.now());
    const morning = vancouverTime(dayAfter(today, 1), 0, 5);
    // (new today: today keeps what it has)
    await fillDaily(env.DB, Date.now());
    expect(await bun()).toMatchObject({ left: 7000, sold: 5000 });
    await fillDaily(env.DB, morning);
    expect(await bun()).toMatchObject({ left: 12_000, sold: 5000, daily: 12_000 });
    expect(await order(at.id, at.bun, 1000)).toBe("ok");
    await fillDaily(env.DB, morning + 600_000);
    expect(await bun()).toMatchObject({ left: 11_000 });
    // an editor left open since yesterday hears of it
    const doc = (await call<MyOfferDoc>("GET", `/my/offers/${at.id}/doc`, undefined, LEADER)).data;
    await fillDaily(env.DB, morning + DAY);
    expect(await bun()).toMatchObject({ left: 12_000 });
    expect(said(await call("POST", `/my/offers/${at.id}/doc`, { ...doc, ...doc.offer, items: doc.items, points: doc.points, rules: doc.rules }, LEADER))).toBe("409 busy");
    // asked for no more: it stays as it is
    expect(said(await count(at.id, [{ id: at.bun, sold: 6000, left: 2000, daily: null }]))).toBe("ok");
    await fillDaily(env.DB, morning + 2 * DAY);
    expect(await bun()).toMatchObject({ left: 2000, daily: null });
  });

  it("keeps the ones who wait three months at most, and a good that goes takes them with it", async () => {
    const at = await shelf();
    expect(await order(at.id, at.bun, 12_000)).toBe("ok");
    const wait = async () => (await call<WaitState>("POST", `/offers/${at.id}/goods/${at.bun}/wait`, { do: "on" })).data.token!;
    const [old, late] = [await wait(), await wait()];
    await env.DB.prepare("UPDATE waits SET created_at = ? WHERE token = ?").bind(Date.now() - WAIT_KEPT - 1000, old).run();
    await expireWaits(env.DB, Date.now());
    const left = async () => (await env.DB.prepare("SELECT token FROM waits WHERE item_id = ?").bind(at.bun).all<{ token: string }>()).results.map((row) => row.token);
    expect(await left()).toEqual([late]);
    await env.DB.prepare("DELETE FROM order_items WHERE item_id = ?").bind(at.bun).run();
    await env.DB.prepare("DELETE FROM items WHERE id = ?").bind(at.bun).run();
    expect(await left()).toEqual([]);
  });
});
