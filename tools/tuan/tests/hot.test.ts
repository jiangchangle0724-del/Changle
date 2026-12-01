import { describe, expect, it } from "vitest";
import { HOT_LEAST, HOT_MAX, hotRanks } from "../src/engine/hot";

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
