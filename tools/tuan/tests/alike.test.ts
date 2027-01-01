// 一样的字，不一样的写法 (T127, src/engine/alike.ts): what's typed in a search finds a thing however either is written, in
// traditional characters or simplified ones, and by its other names. The rules, then the Worker's two searches with a
// local D1. Made-up shops only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, Made, MyOfferDoc, SearchPage, ShopGoods } from "../src/api";
import { otherNames, plainOf, seeker, simplified, writings } from "../src/engine/alike";
import { deskFinds, type DeskOrder } from "../src/engine/desk";
import { makeCode } from "../src/engine/ids";
import { orderFound } from "../src/engine/order";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { offerDoc } from "./sample";

describe("the same word, however it's written", () => {
  it("compares in simplified characters, one for one", () => {
    expect(simplified("手工豬肉白菜餃子")).toBe("手工猪肉白菜饺子");
    expect(simplified("乾麵、熱乾麵、麵包、裡脊、雞蛋、滷肉飯、臺灣香腸")).toBe("干面、热干面、面包、里脊、鸡蛋、卤肉饭、台湾香肠");
    // (a word that's right in both is left alone, and so is all that isn't Chinese)
    for (const same of ["坏", "面包", "皇后", "Cake 蛋糕 6 寸", "たこ焼き"]) expect(simplified(same)).toBe(same);
    expect(simplified("壞")).toBe("坏");
    const names = "陳國強、劉麗華、張曉雲、黃穎";
    expect(Array.from(simplified(names))).toHaveLength(Array.from(names).length);
    expect(plainOf("ＣＡＫＥ　蛋撻")).toBe("cake 蛋挞");
  });

  it("never sends a character round in a circle: one that's compared as another isn't itself one that's compared", () => {
    const pairs = writings([...new Set("饺面干里后发台钟余谷卤松曲咸姜签呆鸡凤么晒滚只坏说录产绿颜")]);
    expect(pairs.length).toBeGreaterThan(30);
    for (const [other, char] of pairs) {
      expect(simplified(other)).toBe(char);
      expect(simplified(char)).toBe(char);
      // (they stand in the SQL as they are: single Chinese characters, nothing else)
      expect(`${other}${char}`).toMatch(/^\p{Script=Han}{2}$/u);
    }
  });

  it("knows a thing by its other names, the longest name in what's typed counting", () => {
    expect(otherNames("土豆丝")).toEqual(["马铃薯丝", "薯仔丝", "洋芋丝"]);
    expect(otherNames("薯仔")).toContain("土豆");
    expect(otherNames("牛油果")).toEqual(["鳄梨", "酪梨"]);
    expect(otherNames("牛油曲奇")).toEqual(["黄油曲奇"]);
    expect(otherNames("椰菜花")).not.toContain("卷心菜花");
    expect(otherNames("五常大米")).toEqual([]);
    expect(otherNames("cake")).toEqual([]);
  });

  it("finds every word typed, in any order and either way of writing", () => {
    expect(seeker("餃子")("猪肉白菜水饺")).toBe(true);
    expect(seeker("水饺")("韭菜餃子")).toBe(true);
    expect(seeker("curry CHICKEN")("Chicken curry with rice")).toBe(true);
    expect(seeker("芝士 蛋糕")("巴斯克起司蛋糕 6 寸")).toBe(true);
    expect(seeker("芝士 面包")("巴斯克起司蛋糕 6 寸")).toBe(false);
    expect(seeker("")("anything")).toBe(true);
  });

  it("finds a word whether its marks were typed or not, and an iPhone's own apostrophe as the plain one (T228)", () => {
    for (const [typed, name] of [["creme brulee", "Crème brûlée"], ["crème", "Creme caramel"], ["CAFÉ", "Cafe latte"], ["banh mi", "Bánh mì thịt nướng"], ["pho", "Phở bò"], ["jalapeno", "Jalapeño poppers"], ["eclair", "Éclairs (6)"], ["grandma's", "Grandma’s dumplings"], ["Grandma’s", "Grandma's dumplings"], ["bo kho", "Bò kho – beef stew"], ["da lat", "Đà Lạt coffee"]] as const)
      expect(seeker(typed)(name), `${typed} in ${name}`).toBe(true);
    expect(seeker("creme")("Cream puff")).toBe(false);
  });

  it("finds a merchant's customer however the name is written", () => {
    const order = { name: "陳小姐", code: "K7M2QX", phone: "604-555-0131", seq: 3, tail: "0131", place: "列治文", lines: [{ name: "韭菜水餃" }] };
    expect(orderFound("陈", order, plainOf)).toBe(true);
    expect(orderFound("陈", order)).toBe(false);
    expect(orderFound("王", order, plainOf)).toBe(false);
    for (const typed of ["陈小姐", "陳", "水饺", "k7m2"]) expect(deskFinds(order as unknown as DeskOrder, typed, plainOf), typed).toBe(true);
    expect(deskFinds(order as unknown as DeskOrder, "张", plainOf)).toBe(false);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.114.${200 + ++nth}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);

/** A shop whose own goods, named so, can be ordered any day. */
async function shelf(names: string[]): Promise<{ slug: string; id: string }> {
  const slug = `alike-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, name: `小鋪 ${slug.slice(6)}`, kind: "kitchen", contact: "微信 shop", pay: "现金", listed: true, members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
  const { id } = (await call<Made>("POST", `/my/shops/${slug}/store`, {}, SESSION.leader)).data;
  const { offer } = (await call<MyOfferDoc>("GET", `/my/offers/${id}/doc`, undefined, SESSION.leader)).data;
  const doc = { ...offerDoc(Date.now() + 86_400_000), title: offer.title, open: true, items: names.map((name) => ({ name, price: 1200, unit: "each" })) };
  expect(said(await call("POST", `/my/offers/${id}/doc`, doc, SESSION.leader))).toBe("ok");
  return { slug, id };
}

describe("the two searches", () => {
  it("home's finds a good written either way, and by its other names after its own", async () => {
    const { id } = await shelf(["薯仔餅", "韭菜水餃", "手工豬肉餃子", "酸辣土豆絲", "熱乾麵", "巴斯克芝士蛋糕"]);
    const find = async (q: string, more = "") => (await call<SearchPage>("GET", `/search?q=${encodeURIComponent(q)}${more}`)).data.goods.filter((good) => good.offerId === id).map((good) => good.name);
    for (const typed of ["饺子", "餃子"]) expect(await find(typed), typed).toEqual(["手工豬肉餃子", "韭菜水餃"]);
    for (const typed of ["热干面", "熱乾麵", "乾麵", "干面"]) expect(await find(typed), typed).toEqual(["熱乾麵"]);
    expect(await find("土豆")).toEqual(["酸辣土豆絲", "薯仔餅"]);
    expect(await find("薯仔")).toEqual(["薯仔餅", "酸辣土豆絲"]);
    expect(await find("起司 蛋糕")).toEqual(["巴斯克芝士蛋糕"]);
    expect(await find("起司 餃子")).toEqual([]);
    // (with a day, a place or a way picked too, and by the shop's own name)
    expect(await find("餃子", "&area=richmond")).toEqual(await find("饺子", "&area=richmond"));
    expect((await find("小铺")).sort()).toEqual((await find("小鋪")).sort());
    expect(await find("小铺")).toHaveLength(6);
  });

  it("home's finds a good by its letters with or without their marks, either way round", async () => {
    const { id } = await shelf(["Crème brûlée", "Éclairs", "Creme caramel", "Bánh mì", "Phở bò", "Grandma’s dumplings", "Jalapeño poppers", "Bún chả giò", "Gỏi cuốn"]);
    const find = async (q: string) => (await call<SearchPage>("GET", `/search?q=${encodeURIComponent(q)}`)).data.goods.filter((good) => good.offerId === id).map((good) => good.name);
    for (const typed of ["creme", "crème", "Crème"]) expect((await find(typed)).sort(), typed).toEqual(["Creme caramel", "Crème brûlée"]);
    expect(await find("creme brulee")).toEqual(["Crème brûlée"]);
    expect(await find("eclair")).toEqual(["Éclairs"]);
    expect(await find("banh mi")).toEqual(["Bánh mì"]);
    expect(await find("pho bo")).toEqual(["Phở bò"]);
    for (const typed of ["grandma's", "Grandma’s"]) expect(await find(typed), typed).toEqual(["Grandma’s dumplings"]);
    expect(await find("jalapeno")).toEqual(["Jalapeño poppers"]);
    expect(await find("cha gio")).toEqual(["Bún chả giò"]);
    expect(await find("goi cuon")).toEqual(["Gỏi cuốn"]);
  });

  it("what's typed in one run is found in pieces, after the names that hold it whole (T230)", async () => {
    const { slug, id } = await shelf(["手工豬肉白菜水餃", "純豬肉水餃", "牛肉水餃", "冬瓜薏米排骨湯", "散养土鸡蛋", "西红柿鸡蛋手擀面"]);
    const find = async (q: string, more = "") => (await call<SearchPage>("GET", `/search?q=${encodeURIComponent(q)}${more}`)).data.goods.filter((good) => good.offerId === id).map((good) => good.name);
    for (const typed of ["猪肉水饺", "豬肉水餃", "猪肉饺子"]) expect(await find(typed), typed).toEqual(["純豬肉水餃", "手工豬肉白菜水餃"]);
    expect(await find("白菜猪肉饺子")).toEqual(["手工豬肉白菜水餃"]);
    expect(await find("冬瓜排骨汤")).toEqual(["冬瓜薏米排骨湯"]);
    expect(await find("散养鸡蛋")).toEqual(["散养土鸡蛋"]);
    expect(await find("番茄鸡蛋面")).toEqual(["西红柿鸡蛋手擀面"]);
    expect(await find("水煮牛肉")).toEqual([]);
    expect(await find("散养鸡蛋", "&area=richmond")).toEqual(await find("散养土鸡蛋", "&area=richmond"));
    // (each good once, however many ways it's found)
    const all = (await call<SearchPage>("GET", `/search?q=${encodeURIComponent("猪肉水饺")}`)).data.goods.map((good) => `${good.offerId}:${good.id}`);
    expect(new Set(all).size).toBe(all.length);
    const own = async (q: string) => (await call<ShopGoods>("GET", `/shops/${slug}/goods?q=${encodeURIComponent(q)}`)).data.goods.map((good) => good.name);
    expect(await own("猪肉饺子")).toEqual(["手工豬肉白菜水餃", "純豬肉水餃"]);
    expect(await own("散养鸡蛋")).toEqual(["散养土鸡蛋"]);
    expect(await own("水煮牛肉")).toEqual([]);
  });

  it("more than one in English finds one of them, after the names with them all", async () => {
    const { id } = await shelf(["Cookie box", "Butter cookies", "Blueberry jam", "Egg tart"]);
    const find = async (q: string) => (await call<SearchPage>("GET", `/search?q=${encodeURIComponent(q)}`)).data.goods.filter((good) => good.offerId === id).map((good) => good.name);
    expect(await find("cookies")).toEqual(["Butter cookies", "Cookie box"]);
    expect(await find("berries")).toEqual(["Blueberry jam"]);
    expect(await find("egg tarts")).toEqual(["Egg tart"]);
  });

  it("takes the longest and most many-sided thing that can be typed", async () => {
    const { id } = await shelf(["乾麵"]);
    // forty characters, four words, each with more than one traditional character for it
    const most = ["乾麵臺裡後發鍾餘穀滷", "鬆麯鹹薑籤獃雞麼晒滾", "隻壞說錄產綠顏麵乾臺", "裏髮鐘發後鵝蝦湯圓飯"].join(" ");
    const res = await call<SearchPage>("GET", `/search?q=${encodeURIComponent(most)}`);
    expect(said(res)).toBe("ok");
    expect(res.data.goods).toEqual([]);
    expect((await call<SearchPage>("GET", `/search?q=${encodeURIComponent("干面")}`)).data.goods.some((good) => good.offerId === id)).toBe(true);
    for (const typed of ["aeiouc nd' aeiou'cnd edcba'nuo iaeouncd'", "乾麵臺裡後發鍾餘 aeiouc'nd 鬆麯鹹薑籤獃雞麼 duncoaie'"]) expect(said(await call("GET", `/search?q=${encodeURIComponent(typed)}`)), typed).toBe("ok");
  });

  it("a shop's own finds what a good is called in the other language, either way of writing, and by its other names", async () => {
    const { slug } = await shelf(["巴斯克芝士蛋糕", "韭菜水餃", "酸辣土豆絲"]);
    const shopId = await env.DB.prepare("SELECT id FROM shops WHERE slug = ?").bind(slug).first<string>("id");
    await env.DB.batch([["巴斯克芝士蛋糕", "Basque cheesecake"], ["韭菜水餃", "Chive dumplings"]].map(([src, one]) => env.DB.prepare("INSERT OR REPLACE INTO words (shop_id, src, said, kind, at) VALUES (?, ?, ?, 'good', 1)").bind(shopId, src, one)));
    const find = async (q: string) => (await call<ShopGoods>("GET", `/shops/${slug}/goods?q=${encodeURIComponent(q)}`)).data.goods.map((good) => good.name);
    expect(await find("cake")).toEqual(["巴斯克芝士蛋糕"]);
    expect(await find("Chive")).toEqual(["韭菜水餃"]);
    expect(await find("饺子")).toEqual(["韭菜水餃"]);
    expect(await find("薯仔")).toEqual(["酸辣土豆絲"]);
    expect(await find("起司蛋糕")).toEqual(["巴斯克芝士蛋糕"]);
    expect(await find("披萨")).toEqual([]);
    expect(await find("")).toHaveLength(3);
  });
});
