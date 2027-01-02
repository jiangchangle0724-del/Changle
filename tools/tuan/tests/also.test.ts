import { expect, it } from "vitest";
import { goesWith } from "../src/engine/also";

const good = (name: string, section: string, price: number, more: { ordered?: number } = {}) => ({ name, section, price, ...more });
const names = (goods: readonly { name: string }[]) => goods.map((one) => one.name);
const dumplings = good("猪肉水饺", "水饺", 2200);

it("goes with a cart: another part's goods that cost no more than it holds come first, by how many had them", () => {
  const shelf = [good("韭菜水饺", "水饺", 2200, { ordered: 90 }), good("佛跳墙", "汤", 8800, { ordered: 80 }), good("拍黄瓜", "小菜", 600, { ordered: 5 }), good("酸辣汤", "汤", 900, { ordered: 30 })];
  expect(names(goesWith([dumplings], shelf, 8))).toEqual(["酸辣汤", "拍黄瓜", "佛跳墙", "韭菜水饺"]);
});

it("where nobody has had any, they come as the shop lists them, and no more than asked for", () => {
  const shelf = ["一", "二", "三", "四"].map((name) => good(name, "小菜", 500));
  expect(names(goesWith([dumplings], shelf, 3))).toEqual(["一", "二", "三"]);
});

it("a good with options comes once; one that's in the cart already, by another of its options, doesn't", () => {
  const shelf = [good("猪肉水饺", "水饺", 1200), good("豆浆", "饮料", 300), good("豆浆", "饮料", 400)];
  expect(goesWith([dumplings], shelf, 8)).toEqual([shelf[1]]);
});

it("none that can't be had on a day all of the cart can", () => {
  const weekend = { ...dumplings, days: [5, 6] };
  const shelf = [{ ...good("周一的汤", "汤", 500), days: [0] }, { ...good("周末的汤", "汤", 500), days: [6] }, good("天天有的汤", "汤", 500)];
  expect(names(goesWith([weekend], shelf, 8))).toEqual(["周末的汤", "天天有的汤"]);
});
