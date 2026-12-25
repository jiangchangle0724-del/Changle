// 哪几天有 (T155): a shop's own goods that are had on some days of the week only. The rules (src/engine/days.ts), then the
// Worker with a local D1: what's kept and shown, the days an order can be for, and what's found for a day asked for.
// Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, GoodsPage, HomePage, Made, MyOfferDoc, OfferPage, OrderPage, SearchPage, ShopGoods, ShopPage } from "../src/api";
import { apart, daysIn, daysText, daysTogether, hadAt, hadOn, maskOf, readDays, timesFor } from "../src/engine/days";
import { makeCode } from "../src/engine/ids";
import { weekdayOf } from "../src/engine/slots";
import { vancouverTime } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

describe("the days a good can be had", () => {
  it("are read in order, each once; none said, or all seven, is every day", () => {
    expect([readDays([4, 2, 4]), readDays([0, 6]), readDays([]), readDays(undefined), readDays(null), readDays([0, 1, 2, 3, 4, 5, 6])]).toEqual([[2, 4], [0, 6], undefined, undefined, undefined, undefined]);
    for (const bad of [7, "2", {}, [7], [-1], ["2"], [1.5], [null]]) expect(readDays(bad), JSON.stringify(bad)).toBe("bad");
    // (as the table keeps them: Tuesday 4 and Thursday 16)
    expect([maskOf([2, 4]), maskOf(undefined), maskOf([]), daysIn(20), daysIn(0), daysIn(127), daysIn(null)]).toEqual([20, 0, 0, [2, 4], undefined, undefined, undefined]);
  });

  it("are said from Monday, three or more in a row as a stretch", () => {
    expect([[2, 4], [0, 6], [1, 2, 3, 4, 5], [0, 5, 6], [0, 1, 2, 4], [3]].map((days) => daysText(days, "zh"))).toEqual(["周二、周四", "周六、周日", "周一至周五", "周五至周日", "周一、周二、周四、周日", "周三"]);
    expect([[2, 4], [1, 2, 3, 4, 5]].map((days) => daysText(days, "en"))).toEqual(["Tue, Thu", "Mon–Fri"]);
  });

  it("go by Vancouver's clock", () => {
    // Tuesday 29 December: from its midnight there, whatever day it is in UTC
    const midnight = vancouverTime("2026-12-29", 0);
    expect([hadAt({ days: [2] }, midnight - 1), hadAt({ days: [2] }, midnight), hadAt({}, midnight - 1), hadOn({ days: [2] }, 3), hadOn({ days: [] }, 3)]).toEqual([false, true, true, false, true]);
  });

  const SOUP = { id: "soup", days: [2, 4] };
  const RICE = { id: "rice", days: [0, 6] };
  const CAKE = { id: "cake", days: [4, 6] };
  const PORK: { id: string; days?: number[] } = { id: "pork" };
  // a week from Saturday 26 December
  const week = [26, 27, 28, 29, 30, 31].map((n) => ({ day: `2026-12-${n}` })).concat({ day: "2027-01-01" });

  it("leave the days everything in an order is had", () => {
    expect([daysTogether([SOUP, CAKE]), daysTogether([SOUP, RICE]), daysTogether([PORK, RICE]), daysTogether([PORK]).length]).toEqual([[4], [], [0, 6], 7]);
    expect(timesFor(week, [SOUP, CAKE, PORK]).map(({ day }) => day)).toEqual(["2026-12-31"]);
    expect(timesFor(week, [PORK])).toHaveLength(7);
  });

  it("part what's never had on the same day: the most that go together first, nothing that's all in another", () => {
    const parts = (goods: { id: string; days?: number[] }[], days = week) => apart(days, goods).map((part) => [part.days, part.goods.map((good) => good.id), part.rest.map((good) => good.id)]);
    expect(parts([SOUP, RICE, PORK])).toEqual([[[6, 0], ["rice", "pork"], ["soup"]], [[2, 4], ["soup", "pork"], ["rice"]]]);
    // (Thursday has soup and cake, Saturday cake and rice; Tuesday's soup alone is in Thursday's)
    expect(parts([SOUP, CAKE, RICE])).toEqual([[[6], ["cake", "rice"], ["soup"]], [[4], ["soup", "cake"], ["rice"]]]);
    // one day has them all, or none of the days has any
    expect([parts([SOUP, CAKE]), parts([SOUP], week.slice(0, 3))]).toEqual([[], []]);
    // the soup's days aren't open yet: the rest can go ahead
    expect(parts([SOUP, PORK], week.slice(0, 3))).toEqual([[[6, 0, 1], ["pork"], ["soup"]]]);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.121.${100 + ++nth}`;
});
interface Sent {
  session?: string;
  /** an order's: the end of its number */
  tail?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, tail }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set("x-tail", tail);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };
const EVERY_HOUR = { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 8 };
const GOODS = [
  { name: "冬瓜汤", price: 1200, unit: "each", days: [2, 4] },
  { name: "糯米鸡", price: 800, unit: "each", days: [6, 0] },
  { name: "扣肉", price: 1800, unit: "each" },
];

/** A home kitchen's own goods: a soup on Tuesdays and Thursdays, rice at the weekend, pork any day; `slots`: the times buyers book. */
async function kitchen(slots: unknown = EVERY_HOUR) {
  const slug = `days-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `每天做点 ${slug.slice(5)}`, kind: "kitchen", contact: "微信 cook", pay: "现金", listed: true, members: ["leader@example.com"] }, OWNER))).toBe("ok");
  const { id } = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, LEADER)).data;
  const doc = async () => (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, LEADER)).data;
  const save = async (items: unknown[]) => {
    const { offer, points, rules, revision } = await doc();
    return call<MyOfferDoc>("POST", `/my/offers/${id}/doc`, { ...offerDoc(Date.now()), ...(points.length ? { points, rules } : {}), title: offer.title, note: "", items, deals: [], slots, revision, open: true }, LEADER);
  };
  const made = await save(GOODS);
  expect(said(made), JSON.stringify(made.data)).toBe("ok");
  const [soup, rice, pork] = made.data.items;
  const page = async () => (await call<OfferPage>("GET", `/offers/${id}`)).data;
  /** a time on the last of its days that's that weekday */
  const time = async (weekday: number) => (await page()).slots!.filter(({ day }) => weekdayOf(day) === weekday).at(-1)!.slots.at(-1)!.at;
  const buy = async (ids: string[], slot?: number) =>
    call<OrderPage>("POST", `/offers/${id}/orders`, { name: "测试", phone: "604-555-0100", how: "pickup", pickupId: (await page()).points[0].id, lines: ids.map((itemId) => ({ itemId, qty: 1000 })), slot, key: makeCode(() => Math.random(), 24) });
  return { slug, id, soup: soup.id, rice: rice.id, pork: pork.id, doc, save, page, time, buy };
}

describe("goods had on some days", () => {
  it("are kept with their days and shown with them; a save from before there were any keeps them", async () => {
    const at = await kitchen();
    const days = (list: { name: string; days?: number[] }[]) => list.map((good) => good.days);
    const all = [[2, 4], [0, 6], undefined];
    expect(days((await at.doc()).items)).toEqual(all);
    expect(days((await at.page()).items)).toEqual(all);
    expect(days((await call<ShopPage>("GET", `/shops/${at.slug}`)).data.store!.goods)).toEqual(all);
    const now = (await at.doc()).items;
    // an editor open since before: it doesn't send them
    expect(said(await at.save(now.map(({ days: _, ...item }) => ({ ...item, price: item.price + 100 }))))).toBe("ok");
    expect(days((await at.doc()).items)).toEqual(all);
    // every day again; and all seven is every day
    expect(said(await at.save([{ ...now[0], days: [] }, { ...now[1], days: [0, 1, 2, 3, 4, 5, 6] }, { ...now[2], days: [5] }]))).toBe("ok");
    expect(days((await at.doc()).items)).toEqual([undefined, undefined, [5]]);
    expect(said(await at.save([{ ...now[0], days: [7] }, now[1], now[2]]))).toBe("400 item");
  });

  it("aren't a group buy's: that has a day of its own", async () => {
    const at = await kitchen();
    const made = await call<Made>("POST", `/my/shops/${at.slug}/offers`, { ...offerDoc(Date.now() + 86_400_000), items: GOODS }, LEADER);
    expect(said(made), JSON.stringify(made.data)).toBe("ok");
    expect((await call<OfferPage>("GET", `/offers/${made.data.id}`)).data.items.map((item) => item.days)).toEqual([undefined, undefined, undefined]);
  });

  it("are ordered for a day all of the order can be had", async () => {
    const at = await kitchen();
    const [tuesday, thursday, saturday] = [await at.time(2), await at.time(4), await at.time(6)];
    expect(said(await at.buy([at.soup, at.pork], tuesday))).toBe("ok");
    expect(said(await at.buy([at.soup], thursday))).toBe("ok");
    expect(said(await at.buy([at.soup], saturday))).toBe("400 slot");
    expect(said(await at.buy([at.pork], saturday))).toBe("ok");
    for (const day of [tuesday, saturday]) expect(said(await at.buy([at.soup, at.rice], day))).toBe("400 slot");
    // where no times are booked, the day is for the two of them to settle
    const loose = await kitchen(null);
    expect(said(await loose.buy([loose.soup, loose.rice]))).toBe("ok");
  });

  it("an order that keeps its time keeps what it has, and takes on only what's had then", async () => {
    const at = await kitchen();
    const saturday = await at.time(6);
    const { order } = (await at.buy([at.rice], saturday)).data;
    const change = async (ids: string[], slot: number) => said(await call("POST", `/orders/${order.code}`, { name: "测试", how: "pickup", pickupId: (await at.page()).points[0].id, lines: ids.map((itemId) => ({ itemId, qty: 1000 })), slot }, { tail: order.tail }));
    // the shop makes it on Fridays from now on: this one's still for Saturday
    const { items } = await at.doc();
    expect(said(await at.save(items.map((item) => (item.id === at.rice ? { ...item, days: [5] } : item))))).toBe("ok");
    expect(await change([at.rice, at.pork], saturday)).toBe("ok");
    expect(await change([at.rice, at.pork, at.soup], saturday)).toBe("400 slot");
    // …another time goes by the days as they are now
    expect(await change([at.pork], await at.time(2))).toBe("ok");
    expect(await change([at.pork, at.rice], saturday)).toBe("400 slot");
  });

  it("are found for a day that's theirs, everywhere a day can be asked for", async () => {
    const at = await kitchen();
    const { slots } = await at.page();
    const on = (weekday: number) => slots!.find(({ day }) => weekdayOf(day) === weekday)!.day;
    const names = (goods: { offerId?: string; name: string }[]) => goods.filter((good) => !good.offerId || good.offerId === at.id).map((good) => good.name).sort();
    for (const [weekday, had] of [[2, ["冬瓜汤", "扣肉"]], [6, ["扣肉", "糯米鸡"]], [1, ["扣肉"]]] as const) {
      const day = on(weekday);
      expect(names((await call<ShopPage>("GET", `/shops/${at.slug}?day=${day}`)).data.store!.goods), day).toEqual([...had].sort());
      expect(names((await call<ShopGoods>("GET", `/shops/${at.slug}/goods?day=${day}`)).data.goods), day).toEqual([...had].sort());
      expect(names((await call<HomePage>("GET", `/home?day=${day}`)).data.all!.goods), day).toEqual([...had].sort());
      expect(names((await call<GoodsPage>("GET", `/goods?kind=kitchen&day=${day}`)).data.goods), day).toEqual([...had].sort());
      expect(names((await call<SearchPage>("GET", `/search?q=${encodeURIComponent("糯米鸡")}&day=${day}`)).data.goods), day).toEqual(weekday === 6 ? ["糯米鸡"] : []);
    }
    expect(names((await call<HomePage>("GET", "/home")).data.all!.goods)).toEqual(["冬瓜汤", "扣肉", "糯米鸡"].sort());
    // nothing of it is had that day: the shop isn't there for that day either
    const { items } = await at.doc();
    expect(said(await at.save(items.map((item) => ({ ...item, days: [2] }))))).toBe("ok");
    const shops = async (weekday: number) => (await call<HomePage>("GET", `/home?day=${on(weekday)}`)).data.shops.map((shop) => shop.slug);
    expect([(await shops(2)).includes(at.slug), (await shops(3)).includes(at.slug)]).toEqual([true, false]);
  });
});
