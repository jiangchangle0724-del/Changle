// 推广战报 (T183), the Worker with a local D1 (src/server/top.ts promoNews): what 今天 says came of what a shop promoted. Made-up
// shops, people and numbers.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { Made, OfferPage, OrderPage, PromoNews } from "../src/api";
import { SPOTS } from "../src/engine/top";
import { dayAfter, vancouverDay, vancouverTime } from "../src/engine/time";
import { ensureSchema } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
const today = vancouverDay(Date.now());
const yesterday = dayAfter(today, -1);
let nth = 0;
let network = "";
beforeEach(async () => {
  network = `198.51.125.${1 + (++nth % 250)}`;
  await ensureSchema(env.DB);
  await env.DB.batch([env.DB.prepare("DELETE FROM near_promos"), env.DB.prepare("DELETE FROM promos")]);
});
async function call<T>(method: string, path: string, { session, body }: { session?: string; body?: unknown } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": network, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
/** A shop shown on the site with 水饺, 馄饨 and 包子, each with a picture (but where `bare`). */
async function shop({ bare = false, listed = true, demo = false } = {}) {
  const slug = `news-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "示例小馆", kind: "kitchen", contact: "微信 test", pay: "现金", members: ["leader@example.com"] } })).status).toBe(200);
  const items = ["水饺", "馄饨", "包子"].map((name) => ({ name, price: 1200, unit: "each" }));
  const { data } = await call<Made>("POST", `/my/shops/${slug}/offers`, { session: SESSION.leader, body: { ...offerDoc(Date.now() + 20 * DAY), items } });
  await env.DB.batch([
    env.DB.prepare("UPDATE items SET photo = ?1 WHERE offer_id = ?2").bind(bare ? null : "c".repeat(32), data.id),
    env.DB.prepare("UPDATE shops SET listed = ?1, demo = ?2 WHERE slug = ?3").bind(listed ? 1 : 0, demo ? 1 : 0, slug),
  ]);
  const offer = (await call<OfferPage>("GET", `/offers/${data.id}`)).data;
  const item = (name: string) => offer.items.find((one) => one.name === name)!.id;
  /** there on these days */
  const there = (table: "promos" | "near_promos", name: string, ...days: number[]) =>
    env.DB.batch(days.map((n) => env.DB.prepare(`INSERT INTO ${table} (day, shop_id, offer_id, name, kind, account, at) SELECT ?1, shop_id, id, ?3, 'free', 'x', 1 FROM offers WHERE id = ?2`).bind(dayAfter(today, n), data.id, name)));
  const saw = (kind: string, name: string, at: number, ...sessions: string[]) =>
    env.DB.batch(sessions.map((session) => env.DB.prepare("INSERT INTO events (at, device, session, kind, page, shop, offer, item, lang, source) VALUES (?1, 'd', ?2, ?3, 'home', ?4, ?5, ?6, 'zh', 'home')").bind(at, session, kind, slug, data.id, item(name))));
  const news = async (session: string = SESSION.leader) => call<PromoNews>("GET", `/my/shops/${slug}/promoted`, { session });
  return { slug, id: data.id, item, there, saw, news };
}
const noon = vancouverTime(yesterday, 12);

describe("今天's word on what a shop promotes", () => {
  it("yesterday whole, by each good and place, the most seen first; how long each stays", async () => {
    const at = await shop();
    await at.there("promos", "水饺", -1, 0, 1);
    await at.there("near_promos", "馄饨", -2, -1);
    await at.saw("topsee", "水饺", noon, "a", "b", "b", "c");
    await at.saw("topopen", "水饺", noon, "b", "c");
    await at.saw("nearsee", "馄饨", noon, "a", "d");
    // (this morning's, the day before's, and one of another good don't count for yesterday)
    await at.saw("topsee", "水饺", Date.now(), "e", "f");
    await at.saw("topsee", "水饺", noon - DAY, "g");
    await at.saw("topsee", "包子", noon, "h");
    // an order that came of it, and one that did and was called off
    const pickupId = (await call<OfferPage>("GET", `/offers/${at.id}`)).data.points[0].id;
    const placed = async (name: string, phone: string) => {
      const { status, data } = await call<OrderPage>("POST", `/offers/${at.id}/orders`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name, phone, how: "pickup", pickupId, lines: [{ itemId: at.item("水饺"), qty: 1000 }] } });
      expect(status).toBe(201);
      return data.order.code;
    };
    const [kept, off] = [await placed("王小美", "604-555-0171"), await placed("李小强", "604-555-0172")];
    await env.DB.batch([kept, off].map((code) => env.DB.prepare("INSERT INTO promo_sales (order_code, offer_id, name, at) VALUES (?1, ?2, '水饺', ?3)").bind(code, at.id, noon)));
    await env.DB.prepare("UPDATE orders SET status = 'cancelled' WHERE code = ?").bind(off).run();
    const { goods, left, sample } = (await at.news()).data;
    expect(goods).toEqual([
      { place: "home", offerId: at.id, itemId: at.item("水饺"), name: "水饺", photo: "c".repeat(32), whole: true, until: dayAfter(today, 1), seen: 3, opened: 2, sold: 1 },
      { place: "near", offerId: at.id, itemId: at.item("馄饨"), name: "馄饨", photo: "c".repeat(32), whole: true, until: yesterday, seen: 2, opened: 0, sold: 0 },
    ]);
    expect([left, sample]).toEqual([null, undefined]);
  });

  it("there since today: today's so far", async () => {
    const at = await shop();
    await at.there("near_promos", "包子", 0, 1, 2);
    await at.saw("nearsee", "包子", Date.now(), "a", "b");
    await at.saw("nearopen", "包子", Date.now(), "a");
    expect((await at.news()).data.goods).toMatchObject([{ place: "near", name: "包子", whole: false, until: dayAfter(today, 2), seen: 2, opened: 1, sold: 0 }]);
  });

  it("nothing there for two weeks: how many places home has left; not where there's nothing to put there, or it did lately", async () => {
    const at = await shop();
    expect((await at.news()).data).toMatchObject({ goods: [], left: SPOTS });
    await env.DB.prepare("INSERT INTO promos (day, shop_id, offer_id, name, kind, account, at) VALUES (?1, (SELECT id FROM shops WHERE slug = ?2), ?3, '别家的', 'free', 'x', 1)").bind(today, (await shop()).slug, (await shop()).id).run();
    expect((await at.news()).data.left).toBe(SPOTS - 1);
    expect((await (await shop({ bare: true })).news()).data.left).toBeNull();
    expect((await (await shop({ listed: false })).news()).data.left).toBeNull();
    await at.there("near_promos", "水饺", -5);
    expect((await at.news()).data).toMatchObject({ goods: [], left: null });
  });

  it("an example shop's is made up and says so; nobody else's is told", async () => {
    const at = await shop({ demo: true });
    // (anybody may look round its back office)
    const { status, data } = await at.news(`tuan-look--${at.slug}`.padEnd(20, "-"));
    expect(status).toBe(200);
    expect(data).toMatchObject({ sample: true, left: null, goods: [{ place: "home", name: "水饺", whole: true, until: dayAfter(today, 1) }, { place: "near", name: "馄饨", whole: true, until: yesterday }] });
    const real = await shop();
    expect((await real.news(SESSION.visitor)).status).toBe(403);
    expect((await call("GET", `/my/shops/${real.slug}/promoted`)).status).toBe(401);
  });
});
