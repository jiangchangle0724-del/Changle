import { describe, expect, it } from "vitest";
import { baseName, forYouOrder, NEW_FOR, whyOf, type Candidate, type Remembered } from "../src/engine/foryou";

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
});
