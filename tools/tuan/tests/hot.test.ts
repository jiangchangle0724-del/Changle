import { describe, expect, it } from "vitest";
import { HOT_LEAST, HOT_MAX, hotRanks, repeatShare, REPEAT_BUYERS, roundedCount } from "../src/engine/hot";

const good = (id: string, name = id, variant = "") => ({ id, name, variant });

describe("a shop's best sellers", () => {
  it("ranks the goods in the most orders, a tie to the one first on the list, and leaves the rest out", () => {
    const goods = [good("a"), good("b"), good("c"), good("d")];
    const ranks = hotRanks(goods, new Map([["a", 3], ["b", 5], ["c", 3], ["d", 1]]));
    expect([...ranks]).toEqual([["b", 1], ["a", 2], ["c", 3]]);
  });

  it(`needs ${HOT_LEAST} orders, and keeps ${HOT_MAX} at most`, () => {
    const goods = ["a", "b", "c", "d", "e", "f"].map((id) => good(id));
    const orders = new Map([["a", 9], ["b", 8], ["c", 7], ["d", 6], ["e", 5], ["f", HOT_LEAST - 1]]);
    expect([...hotRanks(goods, orders).keys()]).toEqual(["a", "b", "c", "d"]);
    expect(hotRanks(goods, new Map([["f", HOT_LEAST - 1]])).size).toBe(0);
    expect(hotRanks([], new Map()).size).toBe(0);
  });

  it("counts a good's options as one good, every option in its place", () => {
    const goods = [good("soap"), good("n40", "珍珠项链", "40cm"), good("n45", "珍珠项链", "45cm"), good("box")];
    // (alone, neither option is ahead of the soap; together they are)
    const ranks = hotRanks(goods, new Map([["soap", 3], ["n40", 2], ["n45", 2], ["box", 2]]));
    expect([...ranks]).toEqual([["n40", 1], ["n45", 1], ["soap", 2], ["box", 3]]);
  });

  it("doesn't take goods of one name without options as one good", () => {
    const goods = [good("x1", "礼盒"), good("x2", "礼盒")];
    expect([...hotRanks(goods, new Map([["x1", 1], ["x2", 1]]))]).toEqual([]);
  });
});

describe("已售 and 回头客", () => {
  it("rounds a count as a shop window does", () => {
    expect([0, 9, 87, 99, 100, 199, 350, 999, 1000, 2400, 9999, 10_000, 34_500].map((n) => roundedCount(n, "zh"))).toEqual(["0", "9", "87", "99", "100+", "100+", "300+", "900+", "1000+", "2000+", "9000+", "1万+", "3万+"]);
    expect([87, 350, 2400, 34_500].map((n) => roundedCount(n, "en"))).toEqual(["87", "300+", "2000+", "34k+"]);
  });

  it("says how many buyers came back only once a shop has enough of them", () => {
    expect(repeatShare(REPEAT_BUYERS - 1, 5)).toBeNull();
    // (few enough came back that saying so would only hurt a new shop: not said)
    expect(repeatShare(REPEAT_BUYERS, 0)).toBeNull();
    expect(repeatShare(20, 1)).toBeNull();
    expect(repeatShare(20, 2)).toBe(10);
    expect(repeatShare(12, 5)).toBe(42);
    expect(repeatShare(3, 1)).toBeNull();
  });
});
