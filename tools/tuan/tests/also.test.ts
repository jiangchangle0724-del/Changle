import { expect, it } from "vitest";
import { extrasFor, goesWith, worthAdding } from "../src/engine/also";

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
  expect(names(goesWith([weekend], shelf, 8))).toEqual(["天天有的汤", "周末的汤"]);
});

it("what's had on only some of the cart's days comes after what's had on all of them", () => {
  const shelf = [{ ...good("周六的汤", "汤", 500, { ordered: 90 }), days: [6] }, good("凉菜", "小菜", 9900), { ...good("周末的饼", "小菜", 300), days: [0, 6] }];
  expect(names(goesWith([dumplings], shelf, 8))).toEqual(["凉菜", "周六的汤", "周末的饼"]);
  // (a cart that's for the weekend already loses nothing by what's had all weekend)
  expect(names(goesWith([{ ...dumplings, days: [0, 6] }], shelf, 8))).toEqual(["周末的饼", "凉菜", "周六的汤"]);
});

// 结算前再看看 (T249), and the cart's own row: the goods with what an order takes at least of them, and a picture
const kept = (name: string, section: string, price: number, more: { ordered?: number; photo?: string | null; least?: number; days?: number[] } = {}) => ({ ...good(name, section, price), least: 1000, step: 1000, photo: "a", ...more });

it("a little short of what comes off next, what fills it comes first; else what goes with the cart", () => {
  const shelf = [kept("拍黄瓜", "小菜", 600, { ordered: 50 }), kept("酸辣汤", "汤", 900), kept("佛跳墙", "汤", 8800)];
  expect(names(worthAdding([dumplings], shelf, null, 8))).toEqual(["拍黄瓜", "酸辣汤", "佛跳墙"]);
  expect(names(worthAdding([dumplings], shelf, 800, 8))[0]).toBe("酸辣汤");
  // (two pounds at least: what one tap puts in)
  const beef = kept("牛肉", "肉", 450, { least: 2000 });
  expect(names(worthAdding([dumplings], [...shelf, beef], 900, 1))).toEqual(["酸辣汤"]);
  expect(names(worthAdding([dumplings], [shelf[0], shelf[2], beef], 900, 1))).toEqual(["牛肉"]);
});

it("what fills it is had on a day all of the cart can, too", () => {
  const weekend = { ...dumplings, days: [5, 6] };
  expect(names(worthAdding([weekend], [kept("周一的汤", "汤", 900, { days: [0] }), kept("周末的汤", "汤", 2000, { days: [6] })], 800, 8))).toEqual(["周末的汤"]);
});

it("the page before checkout: goods with a picture, one of each, six at most", () => {
  const shelf = ["一", "二", "三", "四", "五", "六", "七"].map((name) => kept(name, "小菜", 500));
  expect(names(extrasFor([dumplings], shelf, null))).toEqual(["一", "二", "三", "四", "五", "六"]);
  const bare = kept("没有图", "小菜", 500, { photo: null, ordered: 99 });
  expect(names(extrasFor([dumplings], [bare, ...shelf.slice(0, 2)], null))).toEqual(["一", "二"]);
  // (of a good's options, the first with a picture, short of something or not; none of one that's in the cart)
  const options = [kept("豆浆", "饮料", 300, { photo: null }), kept("豆浆", "饮料", 400, { photo: "b" }), kept("豆浆", "饮料", 500, { photo: "c" }), kept("猪肉水饺", "水饺", 1200)];
  for (const need of [null, 450]) {
    const shown = extrasFor([dumplings], [...options, shelf[0]], need);
    expect(shown).toHaveLength(2);
    expect(shown).toContain(options[1]);
    expect(shown).toContain(shelf[0]);
  }
});

it("one thing isn't worth a page, nor is none", () => {
  expect(extrasFor([dumplings], [kept("一", "小菜", 500)], null)).toEqual([]);
  expect(extrasFor([dumplings], [kept("一", "小菜", 500), kept("二", "小菜", 500, { photo: null })], 400)).toEqual([]);
  expect(extrasFor([dumplings], [], null)).toEqual([]);
});
