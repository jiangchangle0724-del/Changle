// 类似商品 · 为你推荐 (Steve, 2026-12-25), the Worker with a local D1 (src/server/near.ts, src/server/top.ts): what stands under a
// good, what a shop promotes there, and what comes of it. The rules by themselves: near.test.ts. Made-up shops and people.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, HomePage, Made, MyOfferDoc, NearPage, OfferPage, OrderPage, PromosPage, TopPage, TopPut } from "../src/api";
import { AHEAD, EACH_DAY } from "../src/engine/top";
import { dayAfter, vancouverDay } from "../src/engine/time";
import { nearGoods } from "../src/server/near";
import { ensureSchema } from "../src/server/schema";
import { forgetAccount } from "../src/server/store";
import { expireTop } from "../src/server/top";
import worker from "../src/server/worker";
import { ACCOUNTS, SESSION } from "./accounts";
import { offerDoc } from "./sample";

const DAY = 86_400_000;
const today = vancouverDay(Date.now());
const day = (n: number) => dayAfter(today, n);
let nth = 0;
let network = "";
beforeEach(async () => {
  network = `198.51.124.${1 + (++nth % 250)}`;
  await ensureSchema(env.DB);
  // (each test has the site to itself)
  await env.DB.batch([env.DB.prepare("DELETE FROM near_promos"), env.DB.prepare("DELETE FROM promos"), env.DB.prepare("UPDATE shops SET listed = 0")]);
});
async function call<T>(method: string, path: string, { session, body }: { session?: string; body?: unknown } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": network, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const PICTURE = "b".repeat(32);
/** A shop shown on the site, with these goods (each with a picture) in a group buy open for days. */
async function shop(name: string, goods: string[], { demo = false, bare = [] as string[], kind = "kitchen" } = {}) {
  const slug = `near-${crypto.randomUUID().slice(0, 6)}`;
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name, kind, contact: "微信 test", pay: "现金", members: ["leader@example.com"] } })).status).toBe(200);
  const items = goods.map((one, at) => ({ name: one, price: 1000 + at * 100, unit: "each" }));
  const made = await call<Made>("POST", `/my/shops/${slug}/offers`, { session: SESSION.leader, body: { ...offerDoc(Date.now() + 20 * DAY), items } });
  expect(made.status).toBe(201);
  await env.DB.batch([
    env.DB.prepare(`UPDATE items SET photo = ?1 WHERE offer_id = ?2 AND name NOT IN (SELECT value FROM json_each(?3))`).bind(PICTURE, made.data.id, JSON.stringify(bare)),
    env.DB.prepare("UPDATE shops SET demo = ?1 WHERE slug = ?2").bind(demo ? 1 : 0, slug),
  ]);
  const offer = (await call<OfferPage>("GET", `/offers/${made.data.id}`)).data;
  const item = (start: string) => offer.items.find((one) => one.name.startsWith(start))!.id;
  const put = (start: string, days = [today]) => call<TopPut>("POST", `/my/shops/${slug}/top?at=near`, { session: SESSION.leader, body: { offerId: made.data.id, itemId: item(start), days } });
  return { slug, id: made.data.id, offer, item, put, top: `/my/shops/${slug}/top?at=near` };
}
type Shop = Awaited<ReturnType<typeof shop>>;
const under = async (at: Shop, start: string) => (await call<NearPage>("GET", `/offers/${at.id}/goods/${at.item(start)}/near`)).data;
const names = (goods: NearPage["ads"]) => goods.map((good) => good.name);

describe("under a good", () => {
  it("four that are promoted, those really like it first and marked by where they are; then two nobody promotes, the likest", async () => {
    const mine = await shop("小安的厨房", ["手工猪肉白菜水饺", "三鲜水饺"]);
    const [a, b, c] = [await shop("老张面点", ["韭菜鸡蛋水饺", "鲜肉包子", "葱油饼"]), await shop("阿梅馄饨", ["鲜虾云吞", "牛肉水饺"]), await shop("菲沙小农场", ["土鸡蛋", "菠菜"], { kind: "farm" })];
    for (const [at, name] of [[a, "韭菜"], [b, "鲜虾"], [c, "土鸡蛋"], [c, "菠菜"]] as const) expect((await at.put(name)).data.got).toEqual([today]);
    const page = await under(mine, "手工猪肉");
    expect(names(page.ads).slice(0, 2)).toEqual(["韭菜鸡蛋水饺", "鲜虾云吞"]);
    expect(names(page.ads).slice(2).sort()).toEqual(["土鸡蛋", "菠菜"].sort());
    expect(names(page.rest)).toEqual(["牛肉水饺", "鲜肉包子"]);
    expect([page.alike, page.example]).toEqual([true, undefined]);
    // (each as home's tiles say one: whose it is, and nothing but what a tile shows)
    expect(page.ads[0]).toMatchObject({ offerId: a.id, photo: PICTURE, left: true, store: false, shop: { slug: a.slug, name: "老张面点", kind: "kitchen" }, ordered: 0 });
    expect(page.ads[0]).not.toHaveProperty("detail");
    // its own shop's goods aren't among them
    expect([...names(page.ads), ...names(page.rest)]).not.toContain("三鲜水饺");
  });

  it("only what can be had, at shops that are shown; a good of no group buy has none", async () => {
    const mine = await shop("小安的厨房", ["手工猪肉白菜水饺"]);
    const [gone, hidden, shut, bare] = [await shop("卖完了", ["韭菜水饺"]), await shop("没公开", ["牛肉水饺"]), await shop("关了", ["羊肉水饺"]), await shop("没照片", ["香菇水饺"], { bare: ["香菇水饺"] })];
    for (const at of [gone, hidden, shut]) expect((await at.put(at.offer.items[0].name)).status).toBe(200);
    expect(((await bare.put("香菇")).data as unknown as ApiError).error).toBe("item");
    await env.DB.batch([
      env.DB.prepare("UPDATE items SET stock = 0 WHERE offer_id = ?").bind(gone.id), env.DB.prepare("UPDATE shops SET listed = 0 WHERE slug = ?").bind(hidden.slug), env.DB.prepare("UPDATE offers SET status = 'closed' WHERE id = ?").bind(shut.id),
      // (its picture taken off since it was put there: it's not promoted without one)
      env.DB.prepare("INSERT INTO near_promos (day, shop_id, offer_id, name, account, at) SELECT ?1, shop_id, id, '香菇水饺', 'x', 1 FROM offers WHERE id = ?2").bind(today, bare.id),
    ]);
    const page = await under(mine, "手工猪肉");
    expect([names(page.ads), names(page.rest)]).toEqual([[], ["香菇水饺"]]);
    expect((await call("GET", `/offers/${mine.id}/goods/zzzzzzzzzz/near`)).status).toBe(404);
    expect((await call("GET", `/offers/${mine.id}/goods/nope/near`)).status).toBe(404);
  });

  it("one shop has two of the four at the most while others have some, and those as like it as each other take turns", async () => {
    const mine = await shop("小安的厨房", ["手工猪肉白菜水饺"]);
    const [many, other, more] = [await shop("水饺大王", ["韭菜水饺", "牛肉水饺", "羊肉水饺"]), await shop("老张面点", ["香菇水饺"]), await shop("阿梅饺子", ["芹菜水饺"])];
    for (const [at, name] of [[many, "韭菜"], [many, "牛肉"], [many, "羊肉"], [other, "香菇"], [more, "芹菜"]] as const) expect((await at.put(name)).status).toBe(200);
    const page = await under(mine, "手工猪肉");
    expect(page.ads).toHaveLength(4);
    expect(page.ads.filter((good) => good.shop.slug === many.slug)).toHaveLength(2);
    // (the one with no place there isn't shown as one nobody promotes)
    expect(page.rest).toEqual([]);
    const first = new Set<string>();
    for (let n = 0; n < 40; n++) first.add((await nearGoods(env.DB, mine.id, mine.item("手工猪肉"), Date.now()))!.ads[0].name);
    expect(first.size).toBeGreaterThan(2);
  });

  it("a good that's in the shop's own list and in its group buy is there once, its options together", async () => {
    const mine = await shop("小安的厨房", ["手工猪肉白菜水饺"]);
    const at = await shop("老张面点", ["韭菜水饺"]);
    const own = (await call<Made>("POST", `/my/shops/${at.slug}/store`, { session: SESSION.leader, body: {} })).data.id;
    const { offer } = (await call<MyOfferDoc>("GET", `/my/offers/${own}/doc`, { session: SESSION.leader })).data;
    const items = ["小份", "大份"].map((variant, n) => ({ name: "韭菜水饺", variant, price: 1000 + n, unit: "each" }));
    expect((await call("POST", `/my/offers/${own}/doc`, { session: SESSION.leader, body: { ...offerDoc(Date.now() + DAY), title: offer.title, items, open: true } })).status).toBe(200);
    const { rest } = await under(mine, "手工猪肉");
    expect(rest.map((good) => [good.name, good.variant, good.store])).toEqual([["韭菜水饺", "小份", true], ["韭菜水饺", "大份", true]]);
  });

  it("an example shop's good has the other examples' under it, four of them as if promoted, and says so; a real one's never has", async () => {
    const real = await shop("小安的厨房", ["手工猪肉白菜水饺"]);
    const demo = await shop("示例小厨", ["韭菜水饺"], { demo: true });
    const bakery = await shop("示例烘焙", ["吐司", "可颂", "曲奇", "蛋糕"], { demo: true, kind: "bakery" });
    const farm = await shop("示例农场", ["牛肉水饺", "菠菜", "鸡蛋"], { demo: true, kind: "farm" });
    const page = await under(demo, "韭菜");
    expect([page.example, page.ads.length, page.rest.length, page.alike]).toEqual([true, 4, 2, true]);
    expect(page.ads[0].name).toBe("牛肉水饺");
    expect(new Set([...page.ads, ...page.rest].map((good) => good.shop.slug))).toEqual(new Set([bakery.slug, farm.slug]));
    expect(await under(real, "手工猪肉")).toMatchObject({ ads: [], rest: [], alike: false });
    expect((await call<ApiError>("POST", demo.top, { session: SESSION.leader, body: { offerId: demo.id, itemId: demo.item("韭菜"), days: [today] } })).data.error).toBe("demo");
  });
});

describe("放到类似商品下面", () => {
  it("three goods of a shop a day, however many shops there are; apart from what it has at the top of home", async () => {
    const at = await shop("水饺大王", ["韭菜水饺", "牛肉水饺", "羊肉水饺", "香菇水饺"]);
    const page = (await call<TopPage>("GET", at.top, { session: SESSION.leader })).data;
    expect([page.place, page.days.length, page.days.every((one) => one.spot === "free")]).toEqual(["near", AHEAD, true]);
    for (const name of ["韭菜", "牛肉", "羊肉"]) expect((await at.put(name, [today, day(1)])).data.got).toEqual([today, day(1)]);
    // (again, it's there already; a fourth has no place that day)
    expect((await at.put("韭菜")).data.got).toEqual([today]);
    expect(await at.put("香菇")).toMatchObject({ status: 409, data: { error: "full" } });
    expect((await at.put("香菇", [today, day(2)])).data).toMatchObject({ got: [day(2)], full: [today] });
    const after = (await call<TopPage>("GET", at.top, { session: SESSION.leader })).data;
    expect([after.days[0].spot, after.days[0].mine, after.up.length]).toEqual([null, EACH_DAY.near, 4]);
    // home has none of it, nor its page there
    expect((await call<HomePage>("GET", "/home")).data.top!.picks).toEqual([]);
    expect((await call<TopPage>("GET", `/my/shops/${at.slug}/top`, { session: SESSION.leader })).data).toMatchObject({ place: "home", up: [] });
    const off = await call<TopPage>("POST", `/my/shops/${at.slug}/top/off?at=near`, { session: SESSION.leader, body: { offerId: at.id, name: "韭菜水饺", days: [today, day(1)] } });
    expect(off.data.up.map((one) => one.name).sort()).toEqual(["牛肉水饺", "羊肉水饺", "香菇水饺"].sort());
    expect((await at.put("香菇")).data.got).toEqual([today]);
  });

  it("is for whoever may change what the shop sells", async () => {
    const at = await shop("水饺大王", ["韭菜水饺"]);
    expect((await call("GET", at.top)).status).toBe(401);
    expect((await call("GET", at.top, { session: SESSION.visitor })).status).toBe(403);
  });

  it("the numbers: seen and opened under others' goods, and the orders that came of it, not home's", async () => {
    const at = await shop("水饺大王", ["韭菜水饺", "牛肉水饺"]);
    await at.put("韭菜");
    const seen = (kind: string, session: string) => env.DB.prepare("INSERT INTO events (at, kind, page, shop, offer, item, device, session, lang, source) VALUES (?, ?, 'good', ?, ?, ?, 'd', ?, 'zh', 'home')").bind(Date.now(), kind, at.slug, at.id, at.item("韭菜"), session);
    await env.DB.batch([seen("nearsee", "a"), seen("nearsee", "b"), seen("nearsee", "b"), seen("nearopen", "b"), seen("topsee", "c")]);
    const order = (phone: string, more: object) =>
      call<OrderPage>("POST", `/offers/${at.id}/orders`, { body: { key: crypto.randomUUID().replaceAll("-", "").slice(0, 24), name: "小林", phone, how: "pickup", pickupId: at.offer.points[0].id, lines: [{ itemId: at.item("韭菜"), qty: 1000 }, { itemId: at.item("牛肉"), qty: 1000 }], ...more } });
    expect((await order("604-555-0173", { near: [at.item("韭菜"), at.item("牛肉"), "nonsense"] })).status).toBe(201);
    expect((await order("604-555-0174", { top: [at.item("韭菜")] })).status).toBe(201);
    const [one] = (await call<TopPage>("GET", at.top, { session: SESSION.leader })).data.up;
    expect([one.name, one.seen, one.opened, one.sold]).toEqual(["韭菜水饺", 2, 1, 1]);
    // (what isn't promoted there isn't noted)
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM near_sales WHERE offer_id = ?").bind(at.id).first())!.n).toBe(1);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM promo_sales WHERE offer_id = ?").bind(at.id).first())!.n).toBe(0);
  });

  it("the site's owner reads what every shop has in either place, and takes one down (T179)", async () => {
    const [one, two] = [await shop("水饺大王", ["韭菜水饺", "牛肉水饺"]), await shop("老张面点", ["鲜肉包子"], { kind: "bakery" })];
    const owner = { session: SESSION.owner };
    expect((await call<PromosPage>("GET", "/owner/promos", owner)).data).toMatchObject({ today, goods: [] });
    expect((await one.put("韭菜", [today, day(1), day(4)])).status).toBe(200);
    expect((await two.put("鲜肉", [day(2)])).status).toBe(200);
    expect((await call<TopPut>("POST", `/my/shops/${one.slug}/top`, { session: SESSION.leader, body: { offerId: one.id, itemId: one.item("韭菜"), days: [day(1)] } })).status).toBe(200);
    // …seen and opened under others' goods
    await env.DB.batch(["nearsee", "nearsee", "nearopen", "topsee"].map((kind, n) => env.DB.prepare("INSERT INTO events (at, device, session, kind, page, shop, offer, item, lang, source) VALUES (?1, 'd', ?2, ?3, 'good', ?4, ?5, ?6, 'zh', 'home')").bind(Date.now(), `s${n}`, kind, one.slug, one.id, one.item("韭菜"))));
    const page = (await call<PromosPage>("GET", "/owner/promos", owner)).data;
    expect(page.goods.map((good) => [good.place, good.shop.slug, good.name, good.days, good.seen, good.opened])).toEqual([
      ["home", one.slug, "韭菜水饺", [day(1)], 1, 0],
      ["near", one.slug, "韭菜水饺", [today, day(1), day(4)], 2, 1],
      ["near", two.slug, "鲜肉包子", [day(2)], 0, 0],
    ]);
    expect(page.goods[1]).toMatchObject({ offerId: one.id, itemId: one.item("韭菜"), photo: PICTURE, sold: 0, shop: { name: "水饺大王" } });
    // one of them taken down: in that place alone, from today on
    const after = await call<PromosPage>("POST", "/owner/promos", { ...owner, body: { place: "near", offerId: one.id, name: "韭菜水饺" } });
    expect(after.data.goods.map((good) => [good.place, good.name])).toEqual([["home", "韭菜水饺"], ["near", "鲜肉包子"]]);
    expect((await call<TopPage>("GET", one.top, { session: SESSION.leader })).data.up).toEqual([]);
    for (const body of [{}, { place: "x", offerId: one.id, name: "韭菜水饺" }, { place: "near", offerId: "<b>", name: "韭菜水饺" }, { place: "near", offerId: one.id }]) expect((await call("POST", "/owner/promos", { ...owner, body })).status).toBe(400);
    // (nobody else's to read or to touch)
    expect((await call("GET", "/owner/promos", { session: SESSION.leader })).status).toBe(403);
    expect((await call("POST", "/owner/promos", { session: SESSION.leader, body: { place: "near", offerId: two.id, name: "鲜肉包子" } })).status).toBe(403);
    expect((await call("GET", "/owner/promos")).status).toBe(401);
  });

  it("goes when no page shows it any more, and a deleted account leaves its name on nothing", async () => {
    const at = await shop("水饺大王", ["韭菜水饺"]);
    await at.put("韭菜");
    const who = async () => (await env.DB.prepare("SELECT account FROM near_promos WHERE offer_id = ?").bind(at.id).all<{ account: string }>()).results.map((row) => row.account);
    expect((await who())[0]).not.toBe("");
    await forgetAccount(env.DB, (ACCOUNTS[SESSION.leader] as { id: string }).id);
    expect(await who()).toEqual([""]);
    await expireTop(env.DB, Date.now());
    expect(await who()).toHaveLength(1);
    await expireTop(env.DB, Date.now() + 62 * DAY);
    expect(await who()).toEqual([]);
  });
});
