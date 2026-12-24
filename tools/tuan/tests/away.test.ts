// 休息几天 (T112): a shop says once which days it's away, and its own goods, 在线预约, 排队 and 定制 keep to them. The rules
// (src/engine/away.ts), then the Worker with a local D1. Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type AwayPage, type BookingPage, type BookingSetup, type BookPage, type CustomOffer, type CustomPage, type CustomSetup, type HomePage, type Made, type MyOfferDoc, type MyShopPage, type OfferPage, type OrderPage, type ShopPage } from "../src/api";
import { AWAY_LONGEST, awayDays, awayIn, awayLeft, awaySaid, backOn, isAway, readAway, shutWith } from "../src/engine/away";
import type { BookingPlan } from "../src/engine/booking";
import type { CustomPlan } from "../src/engine/custom";
import { makeCode } from "../src/engine/ids";
import { slotDays } from "../src/engine/slots";
import { dayAfter, vancouverDay, vancouverTime } from "../src/engine/time";
import { backMessage } from "../src/engine/push";
import { markMornings } from "../src/server/morning";
import { backTomorrow } from "../src/server/store";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
const NOON = vancouverTime("2026-12-22", 12);
const CHRISTMAS = { from: "2026-12-24", until: "2026-12-26", say: "" };

describe("the days a shop is away", () => {
  it("are two days there are, the last no sooner than the first nor than today, not too many and not too far off", () => {
    expect(readAway({ from: "2026-12-24", until: "2027-01-03", say: "  回来给大家带\n好吃的 " }, NOON)).toEqual({ from: "2026-12-24", until: "2027-01-03", say: "回来给大家带 好吃的" });
    expect(readAway({ from: "2026-12-22", until: "2026-12-22" }, NOON)).toEqual({ from: "2026-12-22", until: "2026-12-22", say: "" });
    for (const bad of [null, "2026-12-24", [], {}, { from: "2026-12-24" }, { from: "2026-12-24", until: "2026-12-23" }, { from: "2026-12-21", until: "2026-12-25" }, { from: "2026-02-30", until: "2026-12-25" }, { from: "2026-12-24", until: dayAfter("2026-12-24", AWAY_LONGEST) }, { from: "2027-09-01", until: "2027-09-02" }])
      expect(readAway(bad, NOON), JSON.stringify(bad)).toBe("bad");
    // (one that's begun keeps its first day, and may end today)
    const on = { from: "2026-12-20", until: "2026-12-25", say: "" };
    expect(readAway({ from: "2026-12-20", until: "2026-12-22" }, NOON, on)).toMatchObject({ until: "2026-12-22" });
    expect(readAway({ from: "2026-12-19", until: "2026-12-25" }, NOON, on)).toBe("bad");
    expect([awayDays(CHRISTMAS), backOn(CHRISTMAS), backOn({ until: "2026-12-31" })]).toEqual([3, "2026-12-27", "2027-01-01"]);
  });

  it("are on from the first day to the last on Vancouver's clock, and said from two weeks before", () => {
    const at = (day: string, hour = 12) => vancouverTime(day, hour);
    expect(["2026-12-23", "2026-12-24", "2026-12-26", "2026-12-27"].map((day) => isAway(CHRISTMAS, at(day)))).toEqual([false, true, true, false]);
    expect([isAway(CHRISTMAS, at("2026-12-26", 23)), isAway(CHRISTMAS, at("2026-12-27", 0)), isAway(null, NOON), isAway(CHRISTMAS, NOON, "2026-12-25")]).toEqual([true, false, false, true]);
    expect([awaySaid(CHRISTMAS, at("2026-12-09")), awaySaid(CHRISTMAS, at("2026-12-10")), awaySaid(CHRISTMAS, at("2026-12-26")), awaySaid(CHRISTMAS, at("2026-12-27"))]).toEqual([null, CHRISTMAS, CHRISTMAS, null]);
    expect([awayLeft(CHRISTMAS, at("2026-12-01")), awayLeft(CHRISTMAS, at("2026-12-27")), awayIn("", "", ""), awayIn("2026-12-24", "2026-12-26", "回家过节")]).toEqual([CHRISTMAS, null, null, { ...CHRISTMAS, say: "回家过节" }]);
  });

  it("join a plan's own days off, from today on, and so many after it's back as something takes to make", () => {
    expect(shutWith(["2027-02-01", "2026-12-25"], CHRISTMAS, NOON)).toEqual(["2026-12-24", "2026-12-25", "2026-12-26", "2027-02-01"]);
    expect(shutWith([], CHRISTMAS, NOON, 2)).toEqual(["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"]);
    expect(shutWith([], { ...CHRISTMAS, from: "2026-12-01" }, NOON)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]);
    expect([shutWith(["2026-12-25"], null, NOON), shutWith(["2026-12-25"], { ...CHRISTMAS, until: "2026-12-20", from: "2026-12-18" }, NOON)]).toEqual([["2026-12-25"], ["2026-12-25"]]);
  });

  it("have no pickup times", () => {
    const plan = { days: [0, 1, 2, 3, 4, 5, 6], from: 600, to: 720, length: 60, cap: 0, lead: 0, ahead: 7 };
    expect(slotDays(plan, NOON, new Map(), false, CHRISTMAS).map(({ day }) => day)).toEqual(["2026-12-23", "2026-12-27", "2026-12-28"]);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.111.${++nth}`;
});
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
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);
const LEADER: Sent = { session: SESSION.leader };
const OWNER: Sent = { session: SESSION.owner };
const today = () => vancouverDay(Date.now());
const day = (n: number) => dayAfter(today(), n);

async function shop(): Promise<string> {
  const slug = `away-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `放假的店 ${slug.slice(5)}`, kind: "kitchen", contact: "微信 away", pay: "现金", listed: true, members: ["leader@example.com"] }, OWNER))).toBe("ok");
  return slug;
}
const go = (slug: string, from: number, until: number, say = "") => call<AwayPage>("POST", `/my/shops/${slug}/away`, { from: day(from), until: day(until), say }, LEADER);
const back = (slug: string) => call<AwayPage>("POST", `/my/shops/${slug}/away`, { off: true }, LEADER);
/** Its own goods, open to order any day; with `slots`, at a time buyers book. */
async function store(slug: string, slots: object | null = null): Promise<OfferPage> {
  const { id } = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, LEADER)).data;
  const { offer } = (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, LEADER)).data;
  expect(said(await call("POST", `/my/offers/${id}/doc`, { ...offerDoc(Date.now() + DAY), title: offer.title, open: true, slots }, LEADER))).toBe("ok");
  return (await call<OfferPage>("GET", `/offers/${id}`)).data;
}
const buy = (page: OfferPage, more: object = {}) =>
  call<OrderPage>("POST", `/offers/${page.offer.id}/orders`, { key: key(), name: "王小美", phone: "604-555-0181", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items.find((item) => item.name.startsWith("东北"))!.id, qty: 1000 }], ...more });

describe("a shop's own goods", () => {
  it("can't be ordered while it's away, and can the day it says it's back; an order from before stands, and may be called off", async () => {
    const slug = await shop();
    const page = await store(slug);
    expect(page.offer.state).toBe("open");
    const before = (await buy(page)).data.order;
    expect((await go(slug, 0, 3, "回家过节")).data).toMatchObject({ away: { from: day(0), until: day(3), say: "回家过节" } });
    const shut = (await call<OfferPage>("GET", `/offers/${page.offer.id}`)).data;
    expect([shut.offer.state, shut.shop.away]).toEqual(["closed", { from: day(0), until: day(3), say: "回家过节" }]);
    expect(said(await buy(page))).toBe("409 closed");
    const mine = (await call<OrderPage>("GET", `/orders/${before.code}`, undefined, { tail: "0181" })).data;
    expect([mine.order.status, mine.mayChange]).toEqual(["new", true]);
    expect(said(await call("POST", `/orders/${before.code}/cancel`, {}, { tail: "0181" }))).toBe("ok");
    expect((await back(slug)).data.away).toBeNull();
    expect((await call<OfferPage>("GET", `/offers/${page.offer.id}`)).data.offer.state).toBe("open");
    expect(said(await buy(page))).toBe("ok");
  });

  it("with times to book: none on the days it's away, the ones after can be booked meanwhile", async () => {
    const slug = await shop();
    const page = await store(slug, { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 120, cap: 0, lead: 0, ahead: 7 });
    const inside = page.slots!.find((one) => one.day === day(2))!.slots[0].at;
    await go(slug, 0, 2);
    const now = (await call<OfferPage>("GET", `/offers/${page.offer.id}`)).data;
    expect([now.offer.state, now.slots!.map((one) => one.day)]).toEqual(["open", [day(3), day(4), day(5), day(6)]]);
    expect(said(await buy(page, { slot: inside }))).toBe("400 slot");
    expect(said(await buy(page, { slot: now.slots![0].slots[0].at }))).toBe("ok");
    // (away for longer than anybody can book ahead: nothing to be had)
    await go(slug, 0, 20);
    expect((await call<OfferPage>("GET", `/offers/${page.offer.id}`)).data.offer.state).toBe("closed");
  });

  it("a ticket with no time of its own says which days nobody's there, until it's in their hands; one with a time keeps to it", async () => {
    const slug = await shop();
    const page = await store(slug);
    const { code } = (await buy(page)).data.order;
    const ticket = async (at = code) => (await call<OrderPage>("GET", `/orders/${at}`, undefined, { tail: "0181" })).data.shop.away;
    expect(await ticket()).toBeUndefined();
    await go(slug, 1, 3, "回家过节");
    expect(await ticket()).toEqual({ from: day(1), until: day(3), say: "回家过节" });
    // (and the shop's told, before it sets them, how many may come on such a day)
    expect((await call<AwayPage>("GET", `/my/shops/${slug}/away`, undefined, LEADER)).data.during).toEqual({ orders: 0, bookings: 0, customs: 0, loose: 1 });
    for (const move of [{ do: "confirm" }, { do: "picked", on: true }]) expect(said(await call("POST", `/my/orders/${code}`, move, LEADER))).toBe("ok");
    expect(await ticket()).toBeUndefined();
    expect((await call<AwayPage>("GET", `/my/shops/${slug}/away`, undefined, LEADER)).data.during).toMatchObject({ loose: 0 });

    const timed = await shop();
    const list = await store(timed, { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 120, cap: 0, lead: 0, ahead: 7 });
    const booked = (await buy(list, { slot: list.slots!.find((one) => one.day === day(2))!.slots[0].at })).data.order;
    await go(timed, 1, 3);
    expect(await ticket(booked.code)).toBeUndefined();
    expect((await call<AwayPage>("GET", `/my/shops/${timed}/away`, undefined, LEADER)).data.during).toMatchObject({ orders: 1, loose: 0 });
  });

  it("aren't among home's while it's away, and its card says until when, after the shops that are open", async () => {
    const slug = await shop();
    const page = await store(slug);
    const home = async () => (await call<HomePage>("GET", "/home")).data;
    expect((await home()).windows?.[page.offer.id]).toBeDefined();
    await go(slug, 0, 3);
    const now = await home();
    expect(now.windows?.[page.offer.id]).toBeUndefined();
    const card = now.shops.find((one) => one.slug === slug)!;
    expect(card).toMatchObject({ away: day(3), ways: null });
    const real = now.shops.filter((one) => !one.demo);
    expect(real.slice(real.indexOf(card)).every((one) => one.away)).toBe(true);
    // (to come: it's open till then)
    await go(slug, 2, 3);
    expect((await home()).shops.find((one) => one.slug === slug)).not.toHaveProperty("away");
  });

  it("a group buy of its goes by its own times", async () => {
    const slug = await shop();
    const { id } = (await call<Made>("POST", `/my/shops/${slug}/offers`, { ...offerDoc(Date.now() + DAY), open: true }, LEADER)).data;
    await go(slug, 0, 3);
    const page = (await call<OfferPage>("GET", `/offers/${id}`)).data;
    expect(page.offer.state).toBe("open");
    expect(said(await buy(page))).toBe("ok");
  });
});

const NAILS: BookingPlan = {
  on: true, unit: "seat", kinds: [{ id: "nails", name: "美甲", note: "", count: 1, price: 6000, seats: 1, minutes: 60 }], shared: 0,
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: ["2027-07-01"], step: 30, least: 60, most: 60, lead: 0, ahead: 10, hold: 15, gap: 0, ask: false, live: true, line: true, address: "", note: "",
};
const CAKES: CustomPlan = {
  on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }], week: Array.from({ length: 7 }, () => true), shut: [],
  lead: 2, ahead: 60, most: 0, deposit: 0, pickup: true, delivery: false, address: "", note: "",
};

describe("bookings, the line and what's made to order", () => {
  it("have none of those days; the shop's own settings stay as it wrote them", async () => {
    const slug = await shop();
    expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, NAILS, LEADER))).toBe("ok");
    expect(said(await call<CustomSetup>("POST", `/my/shops/${slug}/custom`, CAKES, LEADER))).toBe("ok");
    const book = (at: number) => call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "nails", at, minutes: 60, people: 1, name: "王小美", phone: "604-555-0182" });
    const noon = (n: number) => vancouverTime(day(n), 12);
    expect(said(await book(noon(2)))).toBe("ok");
    const set = await go(slug, 1, 3, "过年回家");
    // (what stands for those days is said, and stays)
    expect(set.data.during).toEqual({ orders: 0, bookings: 1, customs: 0, loose: 0 });
    const page = (await call<BookPage>("GET", `/shops/${slug}/booking`)).data;
    expect([page.plan.shut, page.shop.away]).toEqual([[day(1), day(2), day(3), "2027-07-01"], { from: day(1), until: day(3), say: "过年回家" }]);
    expect(said(await book(noon(3)))).not.toBe("ok");
    expect(said(await book(noon(4)))).toBe("ok");
    // 定制: nothing for those days, nor for the two it takes once it's back
    const makes = (await call<CustomOffer>("GET", `/shops/${slug}/custom`)).data;
    expect(makes.days.filter((one) => one.state === "open").slice(0, 2).map((one) => one.day)).toEqual([day(6), day(7)]);
    const ask = (n: number) => call<CustomPage>("POST", `/shops/${slug}/customs`, { key: key(), kind: "cake", answers: {}, words: "一只小兔子", day: day(n), how: "pickup", name: "王小美", phone: "604-555-0182" });
    expect([said(await ask(3)), said(await ask(5)), said(await ask(6))]).toEqual(["409 day", "409 day", "ok"]);
    // its settings read as it set them, and saving them again takes in none of it
    const mine = (await call<BookingSetup>("GET", `/my/shops/${slug}/booking`, undefined, LEADER)).data.plan!;
    expect(mine.shut).toEqual(["2027-07-01"]);
    expect((await call<CustomSetup>("GET", `/my/shops/${slug}/custom`, undefined, LEADER)).data.plan!.shut).toEqual([]);
    await back(slug);
    expect((await call<BookPage>("GET", `/shops/${slug}/booking`)).data.plan.shut).toEqual(["2027-07-01"]);
  });

  it("nobody takes a number at a shop that's away", async () => {
    const slug = await shop();
    await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, NAILS, LEADER);
    await go(slug, 0, 1);
    expect(said(await call("POST", `/shops/${slug}/line`, { key: key(), kind: "nails", people: 1, name: "小美", phone: "604-555-0183" }))).not.toBe("ok");
  });
});

describe("the shop's side", () => {
  it("only its people who may change its page set it; days that don't hold change nothing", async () => {
    const slug = await shop();
    expect(said(await call("POST", `/my/shops/${slug}/away`, { from: day(0), until: day(1) }, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await call("GET", `/my/shops/${slug}/away`, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await call("POST", `/my/shops/${slug}/away`, { from: day(3), until: day(1) }, LEADER))).toBe("400 away");
    await go(slug, 1, 2);
    expect(said(await call("POST", `/my/shops/${slug}/away`, { from: "soon" }, LEADER))).toBe("400 away");
    expect((await call<AwayPage>("GET", `/my/shops/${slug}/away`, undefined, LEADER)).data.away).toEqual({ from: day(1), until: day(2), say: "" });
    // (its page and the shop's settings say so; what's asked about other days is only said)
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.shop.away).toMatchObject({ until: day(2) });
    expect((await call<MyShopPage>("GET", `/my/shops/${slug}`, undefined, LEADER)).data.shop.away).toMatchObject({ until: day(2) });
    expect((await call<AwayPage>("GET", `/my/shops/${slug}/away?from=${day(4)}&until=${day(5)}`, undefined, LEADER)).data).toMatchObject({ away: { until: day(2) }, during: { orders: 0, bookings: 0, customs: 0, loose: 0 } });
    expect((await call<AwayPage>("GET", `/my/shops/${slug}/away?from=${day(5)}&until=${day(4)}`, undefined, LEADER)).data.during).toBeNull();
  });

  it("the phones of whoever runs it hear once, on the last afternoon, that it's open again tomorrow, where it was away some days", async () => {
    const [slug, short] = [await shop(), await shop()];
    const keys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
    const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    const sub = { endpoint: `https://push.test/${slug}`, keys: { p256dh: b64(new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } };
    expect(said(await call("POST", "/my/push", { do: "on", sub, lang: "zh" }, LEADER))).toBe("ok");
    await go(slug, 0, 9);
    await go(short, 8, 9);
    const last = (hour: number, minute = 0) => vancouverTime(day(9), hour) + minute * 60_000;
    expect((await backTomorrow(env.DB, last(16), 50)).map((one) => one.slug)).toEqual([slug]);
    // (the morning's word for the same phone, which any run between eight and ten sends, isn't what's counted here)
    await markMornings(env.DB, ["leader@example.com"], vancouverDay(Date.now()));
    let heard = 0;
    const told = { ...env, PUSH_SINK: { fetch: async (url: string) => (heard += Number(url === sub.endpoint), new Response(null, { status: 201 })) } } as unknown as typeof env;
    for (const [hour, minute] of [[12], [15, 50], [16], [16, 10], [20]]) await worker.scheduled({ scheduledTime: last(hour, minute) } as ScheduledController, told);
    expect(heard).toBe(1);
    await worker.scheduled({ scheduledTime: vancouverTime(day(8), 16) } as ScheduledController, told);
    expect(heard).toBe(1);
    expect([backMessage("zh", { slug, name: "放假的店" }), backMessage("en", { slug, name: "放假的店" })]).toEqual([
      { t: "明天恢复营业", b: "放假的店 · 想多休几天，点开改", u: `/tuan/my?shop=${slug}`, g: `away-${slug}` },
      { t: "You're open again tomorrow", b: "放假的店 · Tap to take more days off", u: `/tuan/my?shop=${slug}`, g: `away-${slug}` },
    ]);
  });
});
