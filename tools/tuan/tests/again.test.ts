// 照上次的来一份 (T187, src/engine/again.ts): what of a last order can be had again, and when it's offered at all.
import { describe, expect, it } from "vitest";
import { againOf, type LastLine, type LastOrder, mayRepeat, OVER_AFTER } from "../src/engine/again";
import type { Unit } from "../src/engine/types";

const line = (name: string, qty: number, unit: Unit = "bag"): LastLine => ({ itemId: "old", name, unit, qty, price: 1000 });
const good = (id: string, name: string, more: Partial<{ variant: string; unit: Unit; step: number; least: number; most: number }> = {}) => ({ id, name, variant: "", unit: "bag" as Unit, step: 1000, least: 1000, most: 99_000, ...more });
const had = (last: LastLine[], goods: ReturnType<typeof good>[]) => {
  const again = againOf(last, goods, (one) => one.most);
  return again && { lines: again.lines.map(({ good, qty }) => `${good.id} ${qty}`), gone: again.gone };
};

describe("the last order here, as what's sold now has it", () => {
  it("finds each good by its whole name, its option with it, however the list is ordered now", () => {
    expect(had([line("手工水饺", 2000), line("巴斯克蛋糕 · 6寸", 1000, "each")], [
      good("c8", "巴斯克蛋糕", { variant: "8寸", unit: "each" }), good("c6", "巴斯克蛋糕", { variant: "6寸", unit: "each" }), good("d", "手工水饺"),
    ])).toEqual({ lines: ["d 2000", "c6 1000"], gone: [] });
  });
  it("takes no more than there is, whole steps of it, and names what can't be had", () => {
    const goods = [good("d", "手工水饺", { most: 1000 }), good("p", "葱油饼", { most: 0 }), good("b", "牛腱", { unit: "lb", step: 500, least: 1000, most: 1700 }), good("s", "鸡汤", { least: 3000, most: 2000 })];
    expect(had([line("手工水饺", 3000), line("葱油饼", 1000), line("牛腱", 2500, "lb"), line("鸡汤", 3000), line("糯米鸡", 1000)], goods)).toEqual({ lines: ["d 1000", "b 1500"], gone: ["葱油饼", "鸡汤", "糯米鸡"] });
    // (sold another way now, it's another thing)
    expect(had([line("牛腱", 1000)], goods)).toBeNull();
    expect(had([line("葱油饼", 1000)], goods)).toBeNull();
    expect(had([], goods)).toBeNull();
  });
});

describe("when it's offered", () => {
  const now = 1_800_000_000_000;
  const last = (more: Partial<LastOrder> = {}): LastOrder => ({ code: "ABC234", offerId: "week1111", at: now - 3_600_000, done: false, lines: [], ...more });
  it("isn't while the last one is still on its way, and is once it's handed over, or old enough to be", () => {
    expect(mayRepeat(last(), "week2222", false, now)).toBe(false);
    expect(mayRepeat(last({ done: true }), "week2222", false, now)).toBe(true);
    expect(mayRepeat(last({ at: now - OVER_AFTER - 1 }), "week2222", false, now)).toBe(true);
  });
  it("isn't in the very group buy it was placed in; a shop's own goods never close, so there it is", () => {
    expect(mayRepeat(last({ done: true }), "week1111", false, now)).toBe(false);
    expect(mayRepeat(last({ done: true }), "week1111", true, now)).toBe(true);
  });
});
