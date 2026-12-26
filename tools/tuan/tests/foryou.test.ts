import { describe, expect, it } from "vitest";
import { baseName, FOR_YOU_AFTER, forYouOrder, homeRow, NEW_FOR, onceAShop, whyOf, type Candidate, type Remembered } from "../src/engine/foryou";

const NOW = Date.UTC(2026, 11, 4, 20);
const DAY = 24 * 3_600_000;
const phone = (more: Partial<Remembered> = {}): Remembered => ({ bought: new Map(), kept: new Map(), keptGoods: new Set(), keptShops: new Set(), ...more });
const good = (shopId: string, offerId: string, id: string, name: string, more: Partial<Candidate> = {}): Candidate => ({ shopId, offerId, id, name, onSale: false, addedAt: NOW - 30 * DAY, sold: 0, ...more });

describe("为你推荐", () => {
  it("says why: bought before at its shop, kept (the good, or the same name there), on sale, new, or at a shop kept or bought from", () => {
    const me = phone({ bought: new Map([["rice", new Set(["五常大米 10kg"])]]), kept: new Map([["soap", new Set(["玫瑰皂"])]]), keptGoods: new Set(["old:rose"]), keptShops: new Set(["soap"]) });
    expect(baseName("五常大米 10kg · 两袋装")).toBe("五常大米 10kg");
    expect(whyOf(good("rice", "new1", "r1", "五常大米 10kg"), me, NOW)).toBe("again");
    expect(whyOf(good("soap", "store", "r2", "玫瑰皂"), me, NOW)).toBe("kept");
    expect(whyOf(good("soap", "old", "rose", "别的名字"), me, NOW)).toBe("kept");
    expect(whyOf(good("rice", "new1", "e1", "土鸡蛋", { onSale: true }), me, NOW)).toBe("sale");
    expect(whyOf(good("rice", "new1", "e2", "黄小米", { addedAt: NOW - NEW_FOR + 1000 }), me, NOW)).toBe("new");
    expect(whyOf(good("rice", "new1", "e3", "珍珠米"), me, NOW)).toBe("boughtShop");
    expect(whyOf(good("soap", "store", "s3", "燕麦皂"), me, NOW)).toBe("keptShop");
    // a shop it doesn't know: nothing
    expect(whyOf(good("bakery", "b1", "b1", "吐司", { onSale: true }), me, NOW)).toBeNull();
  });

  it("puts the likeliest first, then the most gone; four a shop; a name once a shop; a good's options with it; twelve tiles at most", () => {
    const me = phone({ bought: new Map([["rice", new Set(["五常大米"])]]), keptShops: new Set(["rice", "soap"]) });
    const goods = [
      good("rice", "g1", "a", "珍珠米", { sold: 9000 }),
      good("rice", "g1", "b", "土鸡蛋", { onSale: true, sold: 1000 }),
      good("rice", "g1", "c", "五常大米", { sold: 2000 }),
      good("rice", "g2", "c2", "五常大米", { sold: 5000 }),
      good("rice", "g1", "d", "黄小米", { sold: 8000 }),
      good("rice", "g1", "e", "羊肉片", { sold: 7000 }),
      good("soap", "s1", "f", "玫瑰皂", { sold: 100 }),
      good("soap", "s1", "f2", "玫瑰皂", { sold: 50 }),
    ];
    const said = forYouOrder(goods, me, NOW);
    // (the rice bought before, from the group buy most gone; the eggs on sale; then the most gone of the rest, four of the rice shop's)
    expect(said.map((one) => `${one.offerId}:${one.id}:${one.why}`)).toEqual(["g2:c2:again", "g1:b:sale", "g1:a:keptShop", "g1:d:keptShop", "s1:f:keptShop", "s1:f2:keptShop"]);
    expect(forYouOrder(goods, me, NOW, 2).map((one) => one.id)).toEqual(["c2", "b"]);
    // (among equals, one with a picture first)
    expect(forYouOrder([good("soap", "s1", "x", "燕麦皂", { sold: 900 }), good("soap", "s1", "y", "茶树皂", { sold: 10, pictured: true })], me, NOW).map((one) => one.id)).toEqual(["y", "x"]);
  });

  it("on home, for everybody: what the phone may like, then one good of each shop's in turn, the real shops before 示例店; a good once a shop; not what's in 限时特价", () => {
    const at = (slug: string, offerId: string, id: string, name: string) => ({ offerId, id, name, shop: { slug } });
    const [none, demo] = [new Set<string>(), new Set(["farm", "granny"])];
    const goods = [
      at("farm", "f", "1", "鸡蛋"), at("farm", "f", "2", "菠菜"),
      at("baozi", "b", "1", "肉包"), at("baozi", "b", "2", "菜包"), at("baozi", "b", "2b", "菜包"),
      at("granny", "g", "1", "扣肉"),
      at("soap", "s", "1", "玫瑰皂"),
    ];
    const ids = (row: { offerId: string; id: string }[]) => row.map((one) => one.offerId + one.id);
    // a phone that remembers nothing (a good's options, 菜包, side by side)
    expect(ids(homeRow([], [], goods, demo, none))).toEqual(["b1", "s1", "b2", "b2b", "f1", "g1", "f2"]);
    // what it may like first: the eggs, said once though they're in a group buy of the farm's too
    const picks = [{ ...at("farm", "group", "9", "鸡蛋"), why: "again" as const }];
    expect(ids(homeRow([], picks, goods, demo, none))).toEqual(["group9", "b1", "s1", "b2", "b2b", "g1", "f2"]);
    // on sale now: in 限时特价, not here; so many tiles at most, a good's options counted as one
    expect(ids(homeRow([], picks, goods, demo, new Set(["b:1", "group:9"])))).toEqual(["b2", "b2b", "s1", "f1", "g1", "f2"]);
    expect(ids(homeRow([], [], goods, demo, none, 3))).toEqual(["b1", "s1", "b2", "b2b"]);
    expect(homeRow([], [], [], demo, none)).toEqual([]);
  });

  it("searching: a good in its shop's own list and in a group buy of its is found once, as its own; the group buy's too where it costs less, comes in another size, or the shop's own is gone", () => {
    const at = (offerId: string, id: string, name: string, price: number, more: { left?: boolean; pack?: string; slug?: string } = {}) => ({ offerId, id, name, price, unit: "个", store: offerId === "own", left: more.left ?? true, ...(more.pack ? { pack: more.pack } : {}), shop: { slug: more.slug ?? "cloud" } });
    const ids = (goods: { offerId: string; id: string }[]) => onceAShop(goods as ReturnType<typeof at>[]).map((one) => one.offerId + one.id);
    expect(ids([at("fri", "1", "麻薯包", 400), at("own", "1", "麻薯包", 400)])).toEqual(["own1"]);
    expect(ids([at("fri", "1", "麻薯包", 350), at("own", "1", "麻薯包", 400)])).toEqual(["fri1", "own1"]);
    expect(ids([at("fri", "1", "麻薯包", 350, { left: false }), at("own", "1", "麻薯包", 400)])).toEqual(["own1"]);
    expect(ids([at("fri", "1", "麻薯包", 400), at("own", "1", "麻薯包", 400, { left: false })])).toEqual(["fri1", "own1"]);
    expect(ids([at("fri", "1", "麻薯包", 2000, { pack: "6 个装" }), at("own", "1", "麻薯包", 400)])).toEqual(["fri1", "own1"]);
    // (another shop's of the same name is another good; two group buys go by their own days)
    expect(ids([at("fri", "1", "麻薯包", 400, { slug: "granny" }), at("own", "1", "麻薯包", 400), at("sat", "1", "蛋挞", 300), at("fri", "2", "蛋挞", 300)])).toEqual(["fri1", "own1", "sat1", "fri2"]);
    // a good's options are one tile: one of them cheaper in the group buy, and they're all told there
    expect(ids([at("fri", "s", "吐司", 800), at("fri", "l", "吐司", 1500), at("own", "s", "吐司", 900), at("own", "l", "吐司", 1500)])).toEqual(["fris", "fril", "owns", "ownl"]);
  });

  it("at its front, in the order given, the best sellers and what merchants put there (推上首页): on sale or not, each once, and some of the phone's own after them however many they are", () => {
    const at = (slug: string, offerId: string, id: string, name: string) => ({ offerId, id, name, shop: { slug } });
    const [none, demo] = [new Set<string>(), new Set(["farm"])];
    const ids = (row: { offerId: string; id: string }[]) => row.map((one) => one.offerId + one.id);
    const goods = Array.from({ length: 9 }, (_, n) => at("soap", "s", `${n}`, `皂 ${n}`));
    const front = [at("soap", "s", "4", "皂 4"), at("farm", "f", "1", "鸡蛋"), at("farm", "f", "1b", "鸡蛋")];
    // (one of them is in 限时特价 as well: it stays where its merchant put it, and is said there too)
    expect(ids(homeRow(front, [{ ...at("soap", "s", "7", "皂 7"), why: "kept" as const }], goods, demo, new Set(["s:4", "s:0"]), 5))).toEqual(["s4", "f1", "f1b", "s7", "s1", "s2", "s3", "s5", "s6"]);
    // a full front (three and twelve): six more follow it
    const full = Array.from({ length: 15 }, (_, n) => at(`shop${n}`, `p${n}`, "1", `推 ${n}`));
    expect(homeRow(full, [], goods, demo, none)).toHaveLength(15 + FOR_YOU_AFTER);
    expect(ids(homeRow(full, [], goods, demo, none)).slice(0, 16)).toEqual([...full.map((one) => `${one.offerId}1`), "s0"]);
  });
});
