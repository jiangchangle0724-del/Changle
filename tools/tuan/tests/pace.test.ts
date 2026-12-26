// 一般多久确认 (T188), the Worker with a local D1: what a shop's first word on each order and booking leaves with it, what its
// pages say of it, and its badge. Made-up shops and people. The rule itself: tests/answers.test.ts.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BookPage, type BookingPage, type Made, type MyHome, type OfferPage, type OrderPage, type ShopPage, TAIL_HEADER } from "../src/api";
import type { BookingPlan } from "../src/engine/booking";
import { dayAfter, vancouverDay, vancouverTime } from "../src/engine/time";
import { ensureSchema } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const MINUTE = 60_000;
const DAY = 86_400_000;
let nth = 0;
/** The day after tomorrow at noon: a shop's people are up, whenever this runs. */
const NOON = vancouverTime(dayAfter(vancouverDay(Date.now()), 2), 12);
let clock: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  clock = vi.spyOn(Date, "now").mockReturnValue(NOON);
  await ensureSchema(env.DB);
});
afterEach(() => void clock.mockRestore());
const at = (minutes: number) => void vi.mocked(Date.now).mockReturnValue(NOON + minutes * MINUTE);
async function call<T>(method: string, path: string, { session, body, tail }: { session?: string; body?: unknown; tail?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": `198.51.127.${1 + (++nth % 250)}`, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const mine = <T>(method: string, path: string, body?: unknown) => call<T>(method, path, { session: SESSION.leader, body });

async function shop() {
  const slug = `pace-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "示例小馆", kind: "kitchen", contact: "微信 test", pay: "现金", members: ["leader@example.com"] } })).status).toBe(200);
  const { data } = await mine<Made>("POST", `/my/shops/${slug}/offers`, offerDoc(Date.now() + 20 * DAY));
  const offer = (await call<OfferPage>("GET", `/offers/${data.id}`)).data;
  const rice = offer.items.find((one) => one.name.startsWith("五常"))!.id;
  /** An order, each somebody else's: its code, and what opens it. */
  const order = async () => {
    const tail = String(1000 + ++nth);
    const { status, data: page } = await call<OrderPage>("POST", `/offers/${data.id}/orders`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: `客人${tail}`, phone: `604555${tail}`, how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: rice, qty: 1000 }] } });
    expect(status).toBe(201);
    return { code: page.order.code, tail };
  };
  const move = async ({ code }: { code: string }, body: object) => expect((await mine("POST", `/my/orders/${code}`, body)).status).toBe(200);
  const page = async ({ code, tail }: { code: string; tail: string }) => (await call<OrderPage>("GET", `/orders/${code}`, { tail })).data;
  const kept = async () => (await env.DB.prepare("SELECT answers FROM shops WHERE slug = ?").bind(slug).first<{ answers: string }>())!.answers;
  const pace = async () => (await call<ShopPage>("GET", `/shops/${slug}`)).data.shop.pace;
  return { slug, id: data.id, order, move, page, kept, pace };
}

describe("how soon a shop answers", () => {
  it("is known from its latest five, said on its page, at checkout and to whoever waits", async () => {
    const its = await shop();
    const all = [];
    for (let n = 0; n < 5; n++) all.push(await its.order());
    for (const [n, one] of all.entries()) {
      expect(await its.pace()).toBeUndefined();
      at(5 + n * 5);
      await its.move(one, { do: "confirm" });
    }
    expect(await its.kept()).toBe("25,20,15,10,5,");
    // (two in three of them were answered within twenty minutes)
    expect(await its.pace()).toBe(30);
    expect((await call<OfferPage>("GET", `/offers/${its.id}`)).data.shop.pace).toBe(30);
    const waiting = await its.order();
    expect((await its.page(waiting)).shop.pace).toBe(30);
    expect((await its.page(all[4])).shop.pace).toBeUndefined();
  });

  it("counts its first word on each, whatever that was; a second one, or its buyer's own, isn't", async () => {
    const its = await shop();
    const [called, handed, paid, theirs] = [await its.order(), await its.order(), await its.order(), await its.order()];
    at(7);
    await its.move(called, { do: "cancel" });
    at(8);
    await its.move(handed, { do: "picked", on: true });
    await its.move(handed, { do: "picked", on: false });
    at(9);
    const { order } = await its.page(paid);
    const { rev } = (await env.DB.prepare("SELECT rev FROM orders WHERE code = ?").bind(paid.code).first<{ rev: number }>())!;
    await its.move(paid, { do: "paid", on: true, expectedRev: rev, expectedDue: order.goods });
    at(60);
    await its.move(paid, { do: "confirm" });
    expect((await call("POST", `/orders/${theirs.code}/cancel`, { tail: theirs.tail })).status).toBe(200);
    expect(await its.kept()).toBe("9,8,7,");
  });

  it("is the latest twenty's: a slow week is over once it's quick again, and many at once are one note", async () => {
    const its = await shop();
    for (let n = 0; n < 5; n++) {
      at(0);
      const one = await its.order();
      // (three days on: twelve hours of each)
      at(3 * 24 * 60);
      await its.move(one, { do: "confirm" });
    }
    expect(await its.kept()).toBe("2160,2160,2160,2160,2160,");
    expect(await its.pace()).toBeUndefined();
    const codes: string[] = [];
    for (let n = 0; n < 12; n++) codes.push((await its.order()).code);
    at(3 * 24 * 60 + 4);
    expect((await mine<{ done: number }>("POST", `/my/offers/${its.id}/orders`, { do: "confirm", codes })).data.done).toBe(12);
    expect(await its.kept()).toBe(`${"4,".repeat(12)}2160,2160,2160,2160,2160,`);
    expect(await its.pace()).toBe(10);
    // …and that's 回得快, all three levels of it
    const own = (await mine<MyHome>("GET", "/my")).data.shops.find((one) => one.slug === its.slug)!;
    expect(own.badges?.find((badge) => badge.id === "quick")).toEqual({ id: "quick", level: 3, top: 3, next: null });
    expect((await call<ShopPage>("GET", `/shops/${its.slug}`)).data.badges.find((badge) => badge.id === "quick")).toEqual({ id: "quick", level: 3, top: 3 });
  });

  it("is an example shop's as it was made up", async () => {
    const its = await shop();
    await env.DB.prepare("UPDATE shops SET demo = 1, answers = '8,8,8,8,8,' WHERE slug = ?").bind(its.slug).run();
    const one = await its.order();
    at(50);
    await its.move(one, { do: "confirm" });
    expect(await its.kept()).toBe("8,8,8,8,8,");
    expect(await its.pace()).toBe(10);
  });

  it("goes for bookings that wait for its word, too; one it wrote down itself doesn't", async () => {
    const its = await shop();
    const plan: BookingPlan = {
      on: true, unit: "table", shared: 0, week: Array.from({ length: 7 }, () => ({ from: 600, to: 1320 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: true, live: true, line: false, address: "", note: "",
      kinds: [{ id: "pool", name: "台球", note: "", count: 2, price: 1800, seats: 4, minutes: null }],
    };
    const saved = await mine("POST", `/my/shops/${its.slug}/booking`, plan);
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    const { status, data } = await call<BookingPage>("POST", `/shops/${its.slug}/bookings`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), kind: "pool", at: NOON + DAY, minutes: 60, people: 2, name: "王小美", phone: "604-555-0171", note: "" } });
    expect(status, JSON.stringify(data)).toBe(201);
    expect(data.booking.status).toBe("new");
    at(33);
    expect((await mine("POST", `/my/bookings/${data.booking.code}`, { do: "confirm" })).status).toBe(200);
    expect(await its.kept()).toBe("33,");
    await env.DB.prepare("UPDATE shops SET answers = '40,40,40,40,40,' WHERE slug = ?").bind(its.slug).run();
    expect((await call<BookPage>("GET", `/shops/${its.slug}/booking`)).data.shop.pace).toBe(60);
  });
});
