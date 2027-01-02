import { expect, it } from "vitest";
import { hintsOf } from "../src/engine/hints";

const at = (slug: string, ...names: string[]) => names.map((name) => ({ name, shop: { slug } }));

it("says the goods' names without what follows one: its size, how many, what's in brackets", () => {
  expect(hintsOf(at("a", "巴斯克芝士蛋糕 6 寸", "猪肉白菜水饺（50 个）", "本地蜂蜜 500 克", "Sourdough loaf (900 g)", "蛋黄酥 x6", "酱牛肉·切片"))).toEqual(["巴斯克芝士蛋糕", "猪肉白菜水饺", "本地蜂蜜", "Sourdough loaf", "蛋黄酥", "酱牛肉"]);
});

it("one a shop before any shop's second, each word once, six at most", () => {
  const goods = [...at("a", "水饺", "馄饨", "包子", "烧卖"), ...at("b", "水饺", "蛋糕"), ...at("c", "蜂蜜", "鸡蛋", "菠菜")];
  expect(hintsOf(goods)).toEqual(["水饺", "蜂蜜", "馄饨", "蛋糕", "鸡蛋", "包子"]);
  expect(hintsOf(goods, 2)).toEqual(["水饺", "蜂蜜"]);
});

it("none that doesn't fit the field, and none that's one character", () => {
  expect(hintsOf(at("a", "祖传秘制手工现包三鲜大馅水饺", "饺", "A box of assorted handmade soaps"))).toEqual([]);
});
