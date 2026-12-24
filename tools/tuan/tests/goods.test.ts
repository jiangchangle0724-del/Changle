// 首页只有商品，店在「商家」 (T129; Steve, 2026-12-24): 全部商品, home's list that goes on (src/server/store.ts goodsInTurn,
// GET /tuan/api/goods), and the shops' own page. With a local D1; made-up shops only.
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ApiError, GoodsPage, HomePage, Made, MyOfferDoc } from "../src/api";
import { buyerPage, BUYER_PAGES, USUAL_PAGES } from "../src/engine/routes";
import { makeCode } from "../src/engine/ids";
import type { ShopKind } from "../src/engine/types";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.115.${++nth}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network || "198.51.115.250" });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);

interface Put {
  name: string;
  variant?: string;
  stock?: number;
}
const each = (one: Put | string) => ({ price: 1200, unit: "each", ...(typeof one === "string" ? { name: one } : one) });
let age = 0;
/** A shop shown on the site, the newer the later it's made; `own`: its own goods, `group`: what's in a group buy of its, open now. */
async function shop(kind: ShopKind, own: (Put | string)[], group: (Put | string)[] = [], also: Record<string, unknown> = {}): Promise<{ slug: string; own: string | null; group: string | null }> {
  const slug = `goods-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `小店 ${slug.slice(6)}`, kind, contact: "微信 shop", pay: "现金", listed: true, members: ["leader@example.com"], ...also }, SESSION.owner))).toBe("ok");
  await env.DB.prepare("UPDATE shops SET created_at = ? WHERE slug = ?").bind(1_700_000_000_000 + ++age, slug).run();
  let store: string | null = null;
  if (own.length) {
    store = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, SESSION.leader)).data.id;
    const { offer } = (await call<MyOfferDoc>("GET", `/my/offers/${store}/doc`, undefined, SESSION.leader)).data;
    expect(said(await call("POST", `/my/offers/${store}/doc`, { ...offerDoc(Date.now() + 86_400_000), title: offer.title, open: true, items: own.map(each) }, SESSION.leader))).toBe("ok");
  }
  let offer: string | null = null;
  if (group.length) {
    const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { ...offerDoc(Date.now() + 86_400_000), title: "周六的团", open: true, items: group.map(each) }, SESSION.leader);
    expect(said(made)).toBe("ok");
    offer = made.data.id;
  }
  return { slug, own: store, group: offer };
}
const sold = (offer: string, name: string, n: number) => env.DB.prepare("UPDATE items SET sold = ? WHERE offer_id = ? AND name = ?").bind(n, offer, name).run();
const picture = (offer: string, name: string) => env.DB.prepare("UPDATE items SET photo = ? WHERE offer_id = ? AND name = ?").bind("0123456789abcdef0123456789abcdef", offer, name).run();
const goods = async (query = "") => (await call<GoodsPage>("GET", `/goods${query && `?${query}`}`)).data;
/** A page's goods by name, a good's options said once. */
const names = (page: GoodsPage): string[] => page.goods.map((good) => good.name).filter((name, at, all) => all.indexOf(name) === at);

describe("全部商品", () => {
  let kitchen: Awaited<ReturnType<typeof shop>>, bakery: typeof kitchen, farm: typeof kitchen;
  beforeAll(async () => {
    // the oldest first: they come the newest first
    kitchen = await shop("kitchen", ["狮子头", "水饺", "排骨汤", { name: "卖完的扣肉", stock: 0 }], ["水饺", "团里才有的八宝鸭"]);
    bakery = await shop("bakery", [{ name: "吐司", variant: "原味" }, { name: "吐司", variant: "全麦" }, "可颂"]);
    farm = await shop("farm", ["鸡蛋"]);
    await sold(kitchen.own!, "水饺", 9);
    await sold(kitchen.own!, "排骨汤", 3);
    for (const [offer, name] of [[kitchen.own!, "狮子头"], [kitchen.own!, "水饺"], [kitchen.own!, "排骨汤"], [kitchen.group!, "水饺"], [kitchen.group!, "团里才有的八宝鸭"], [bakery.own!, "吐司"], [bakery.own!, "可颂"], [farm.own!, "鸡蛋"]]) await picture(offer, name);
  });

  it("one of each shop's in turn, a shop's most sold first; whole goods, each once, and only what can be had", async () => {
    const page = await goods();
    expect(names(page)).toEqual(["鸡蛋", "吐司", "水饺", "可颂", "排骨汤", "狮子头", "团里才有的八宝鸭"]);
    expect(page.total).toBe(7);
    expect(page.next).toBeUndefined();
    // (both ways the bread comes, together)
    expect(page.goods.filter((good) => good.name === "吐司").map((good) => good.variant)).toEqual(["原味", "全麦"]);
    // (dumplings, sold any day and in this week's group buy: there as the shop's own)
    const dumplings = page.goods.filter((good) => good.name === "水饺");
    expect(dumplings.map((good) => [good.offerId, good.store, good.shop])).toEqual([[kitchen.own, true, { slug: kitchen.slug, name: `小店 ${kitchen.slug.slice(6)}`, kind: "kitchen" }]]);
    expect(page.goods.find((good) => good.name === "团里才有的八宝鸭")).toMatchObject({ offerId: kitchen.group, store: false });
  });

  it("home brings the first page of it, the same; the week's summary doesn't", async () => {
    const page = await goods();
    const home = (await call<HomePage>("GET", "/home")).data;
    // (with the kinds there are to pick from: a hall with nothing to sell isn't one of them)
    const hall = await shop("play", []);
    expect(home.all).toEqual({ goods: page.goods, total: page.total, kinds: ["farm", "bakery", "kitchen"] });
    const now = (await call<HomePage>("GET", "/home")).data;
    expect(now.shops.map((one) => one.slug)).toContain(hall.slug);
    expect(now.all!.kinds).toEqual(["farm", "bakery", "kitchen"]);
    expect((await call<HomePage>("GET", "/home?weekly=1")).data.all).toBeUndefined();
  });

  it("one kind of shop's, or what can be had some day and somewhere", async () => {
    expect(names(await goods("kind=bakery"))).toEqual(["吐司", "可颂"]);
    expect(await goods("kind=play")).toEqual({ goods: [], total: 0 });
    const brought = await goods("method=delivery");
    expect(brought.goods.length).toBeGreaterThan(3);
    for (const good of brought.goods) expect(good.pickup).toBeTruthy();
    expect((await call<HomePage>("GET", "/home?method=delivery")).data.all).toEqual({ goods: brought.goods, total: brought.total, kinds: ["farm", "bakery", "kitchen"] });
    expect((await call<HomePage>("GET", "/home?area=richmond")).data.all).toEqual({ goods: [], total: 0, kinds: [] });
    // (nobody's pickup point says where it is)
    expect(await goods("area=richmond")).toEqual({ goods: [], total: 0 });
    for (const wrong of ["kind=nope", "from=-1", "from=1.5", "from=99999", "from=x", "day=soon", "area=moon"]) expect(said(await call("GET", `/goods?${wrong}`)), wrong).toBe("400 bad");
  });

  it("one with no picture after all that have one; 示例店's after every real shop's", async () => {
    const plain = await shop("handmade", ["没拍照的手串"]);
    const example = await shop("care", ["示例的手工皂"]);
    await picture(example.own!, "示例的手工皂");
    await env.DB.prepare("UPDATE shops SET demo = 1 WHERE slug = ?").bind(example.slug).run();
    expect(names(await goods()).slice(-2)).toEqual(["没拍照的手串", "示例的手工皂"]);
    // …and not at all where its shop isn't shown, or its group buy has closed
    await env.DB.prepare("UPDATE shops SET listed = 0 WHERE slug IN (?, ?)").bind(plain.slug, example.slug).run();
    await env.DB.prepare("UPDATE offers SET closes_at = ? WHERE id = ?").bind(Date.now() - 1000, kitchen.group).run();
    expect(names(await goods())).toEqual(["鸡蛋", "吐司", "水饺", "可颂", "排骨汤", "狮子头"]);
  });

  it("goes on a page at a time, everything there once", async () => {
    const many = Array.from({ length: 50 }, (_, n) => `曲奇 ${n + 1} 号`);
    await shop("bakery", many);
    const all: string[] = [];
    let from: number | undefined = 0;
    let pages = 0;
    while (from !== undefined) {
      const page: GoodsPage = await goods(from ? `from=${from}` : "");
      expect(page.total).toBe(56);
      expect(names(page).length).toBe(from + 24 < 56 ? 24 : 56 - from);
      all.push(...names(page));
      from = page.next;
      pages++;
    }
    expect(pages).toBe(3);
    expect(new Set(all).size).toBe(56);
    expect(all.filter((name) => name.startsWith("曲奇"))).toEqual(many);
    expect(await goods("from=72")).toEqual({ goods: [], total: 0 });
  });
});

describe("商家", () => {
  it("is a page of the app's own, one of those it opens all the time", () => {
    expect(buyerPage(["shops"])).toBe("shops");
    expect(buyerPage(["shops", "x"])).toBeNull();
    expect(BUYER_PAGES.shops).toBe("shops");
    expect(USUAL_PAGES).toContain("shops");
  });

  it("comes with home's answer in it, and search engines may list it", async () => {
    const open = async (path: string) => {
      const res = await worker.fetch(new Request(`https://changle.ca${path}`, { headers: { "cf-connecting-ip": network } }), env);
      return { status: res.status, html: await res.text(), headers: res.headers };
    };
    const { status, html, headers } = await open("/tuan/shops");
    expect(status).toBe(200);
    expect(headers.get("x-robots-tag")).toBeNull();
    expect(html).toContain('<link rel="canonical" href="https://changle.ca/tuan/shops" />');
    expect(html).toMatch(/<title>大温的小店 Small shops in Greater Vancouver · /);
    const sent = JSON.parse(/<script id="boot" type="application\/json">([^<]*)<\/script>/.exec(html)![1]) as { path: string; data: HomePage };
    const home = (await call<HomePage>("GET", "/home")).data;
    expect(sent.path).toBe("/home");
    expect(sent.data.shops.map((one) => one.slug)).toEqual(home.shops.map((one) => one.slug));
    expect((await open("/tuan/sitemap.xml")).html).toContain("<loc>https://changle.ca/tuan/shops</loc>");
  });
});
