// 连着打的中文 (T230, src/engine/pieces.ts): what people type for a dish, its words run together and some of them left out, and what's
// on the menus it should find. The two searches with it, through the Worker: alike.test.ts.
import { describe, expect, it } from "vitest";
import { seeker } from "../src/engine/alike";
import { inPieces, singles, withoutEnd } from "../src/engine/pieces";

const MENU = ["手工猪肉白菜水饺", "韭菜鸡蛋水饺", "韭菜猪肉水饺（50个）", "冬瓜薏米排骨汤 · 1 升", "散养土鸡蛋", "北海道牛奶吐司", "红烧牛肉拉面", "海鲜砂锅粥", "草莓奶油夹心蛋糕", "定制生日蛋糕", "巴斯克芝士蛋糕 6 寸", "手抓葱油饼", "月光石手串", "薰衣草手工皂 · 100 克", "五常大米 10kg", "老鸭粉丝汤", "红豆面包", "小笼汤包", "西红柿鸡蛋手擀面", "酸菜鱼", "水煮牛肉", "口水鸡", "奶油蘑菇汤", "红糖糍粑", "糖醋里脊", "蛋黄鲜肉粽"];

describe("what's typed in one run, found in pieces", () => {
  it.each([
    ["猪肉水饺", ["手工猪肉白菜水饺", "韭菜猪肉水饺（50个）"]],
    ["猪肉饺子", ["手工猪肉白菜水饺", "韭菜猪肉水饺（50个）"]],
    ["猪肉韭菜饺子", ["韭菜猪肉水饺（50个）"]],
    ["韭菜饺子", ["韭菜鸡蛋水饺", "韭菜猪肉水饺（50个）"]],
    ["冬瓜汤", ["冬瓜薏米排骨汤 · 1 升"]],
    ["冬瓜排骨汤", ["冬瓜薏米排骨汤 · 1 升"]],
    ["散养鸡蛋", ["散养土鸡蛋"]],
    ["北海道吐司", ["北海道牛奶吐司"]],
    ["牛肉面", ["红烧牛肉拉面"]],
    ["海鲜粥", ["海鲜砂锅粥"]],
    ["草莓蛋糕", ["草莓奶油夹心蛋糕"]],
    ["薰衣草皂", ["薰衣草手工皂 · 100 克"]],
    ["五常米", ["五常大米 10kg"]],
    ["老鸭汤", ["老鸭粉丝汤"]],
    ["小笼包", ["小笼汤包"]],
    ["番茄鸡蛋面", ["西红柿鸡蛋手擀面"]],
    ["鲜肉粽子", ["蛋黄鲜肉粽"]],
    // (traditional characters are the same here: T127)
    ["豬肉餃子", ["手工猪肉白菜水饺", "韭菜猪肉水饺（50个）"]],
  ])("%s", (typed, found) => expect(MENU.filter(seeker(typed))).toEqual(found));

  it("and nothing that only shares some of it", () => {
    for (const typed of ["水煮鱼", "口水鸭", "红糖年糕", "糖醋排骨", "月光石手链", "牛肉饭", "鸡蛋饼", "牛奶糖", "鲜肉包", "手工面"]) expect(MENU.filter(seeker(typed)), typed).toEqual([]);
  });

  it("is for Chinese of three characters to ten: two are a word, and more is a sentence", () => {
    for (const typed of ["水饺", "pork dumplings", "猪肉 水饺", "6寸蛋糕", "一二三四五六七八九十一"]) expect(inPieces(typed), typed).toBeNull();
    expect(inPieces("一二三四五六七八九十")).not.toBeNull();
    expect([withoutEnd("猪肉饺子"), withoutEnd("饺子"), withoutEnd("子"), withoutEnd("狮子头")]).toEqual(["猪肉饺", "饺子", "子", "狮子头"]);
  });

  it("its pieces stand near each other, and what it's made into after the rest", () => {
    const has = inPieces("牛肉面")!;
    expect(has("牛肉拉面")).toBe(true);
    expect(has("面包夹牛肉")).toBe(false);
    expect(has("牛肉是早上从菜市场买回来的，下午再去做面")).toBe(false);
  });

  it("looks as far as it has to and no further, whatever it's given", () => {
    const has = inPieces("哈哈哈哈哈哈哈哈哈呵")!;
    const began = performance.now();
    expect(has("哈".repeat(400))).toBe(false);
    expect(performance.now() - began).toBeLessThan(200);
  });
});

describe("more than one, in English", () => {
  it.each([
    ["cookies", "Cookie box"], ["eggs", "Egg tarts (6)"], ["berries", "Blueberry jam"], ["cherries", "Cherry pie"], ["pies", "Apple pie"], ["tomatoes", "Tomato soup"], ["sandwiches", "Club sandwich"], ["boxes", "Gift box"], ["buns", "Steamed bun"],
    ["egg tarts", "Egg tarts (6)"], ["beef pies", "Beef pie, family size"], ["hummus", "Hummus with pita"],
  ])("%s finds %s", (typed, name) => expect(seeker(typed)(name)).toBe(true));

  it("…and a word that only ends so is left as it is", () => {
    for (const word of ["swiss", "bass", "us", "is", "s", "moss"]) expect(singles(word), word).toEqual([]);
    expect(seeker("cookies")("Cooking class")).toBe(false);
  });
});
