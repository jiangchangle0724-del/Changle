// 套餐 (T69): reading its lines, what they come to alone, and the 备货单's 套餐拆开. Made-up goods only.
import { describe, expect, it } from "vitest";
import { ordersCsv } from "../src/engine/csv";
import { aloneCents, mealFits, mealOf, mealText, mealTotals, readMeal, MEAL_LINES_MAX } from "../src/engine/meal";
import { summarize } from "../src/engine/summary";
import type { Order, OrderLine } from "../src/engine/types";
import { sampleBook } from "./sample";

describe("a 套餐's lines", () => {
  it("are read as sent: names cleaned, whole amounts 1–99, at most eight; none is a plain good", () => {
    expect(readMeal(undefined)).toEqual([]);
    expect(readMeal(null)).toEqual([]);
    expect(readMeal([{ name: "  肉包 ", qty: 4 }, { name: "豆浆", qty: 1 }])).toEqual([{ name: "肉包", qty: 4 }, { name: "豆浆", qty: 1 }]);
    for (const bad of [[{ name: "", qty: 1 }], [{ name: "肉包", qty: 0 }], [{ name: "肉包", qty: 100 }], [{ name: "肉包", qty: 1.5 }], [{ name: "肉包" }], ["肉包"], "肉包", { name: "肉包", qty: 1 }]) {
      expect(readMeal(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(readMeal(Array.from({ length: MEAL_LINES_MAX + 1 }, (_, n) => ({ name: `菜 ${n}`, qty: 1 })))).toBeNull();
    expect(readMeal([{ name: "长".repeat(40), qty: 1 }])).toEqual([{ name: "长".repeat(30), qty: 1 }]);
  });

  it("come back from what's kept, and anything unreadable is none", () => {
    expect(mealOf(JSON.stringify([{ name: "肉包", qty: 4 }]))).toEqual([{ name: "肉包", qty: 4 }]);
    for (const kept of ["", "[", "{}", "[{\"name\":\"\",\"qty\":1}]", 7, null]) expect(mealOf(kept)).toEqual([]);
  });

  it("are for goods sold by whole things only, and read on one line", () => {
    expect(mealFits("box")).toBe(true);
    expect(mealFits("lb")).toBe(false);
    expect(mealFits("g")).toBe(false);
    expect(mealText([{ name: "肉包", qty: 4 }, { name: "豆浆", qty: 1 }])).toBe("肉包×4 · 豆浆×1");
  });

  it("come to a price bought alone only when every line is one of the offer's whole-thing goods", () => {
    const goods = [
      { name: "肉包", variant: "", price: 300, unit: "each" as const },
      { name: "豆浆", variant: "大杯", price: 450, unit: "each" as const },
      { name: "牛腩", variant: "", price: 1800, unit: "lb" as const },
    ];
    expect(aloneCents([{ name: "肉包", qty: 4 }, { name: "豆浆 · 大杯", qty: 1 }], goods)).toBe(1650);
    expect(aloneCents([{ name: "肉包", qty: 4 }, { name: "油条", qty: 1 }], goods)).toBeNull();
    expect(aloneCents([{ name: "牛腩", qty: 1 }], goods)).toBeNull();
    expect(aloneCents([], goods)).toBeNull();
  });
});

describe("套餐拆开", () => {
  const meal = [{ name: "肉包", qty: 4 }, { name: "豆浆", qty: 1 }];
  const line = (name: string, qty: number, more: Partial<OrderLine> = {}): OrderLine => ({ itemId: name, name, unit: "each", price: 1000, qty: qty * 1000, actual: null, ...more });

  it("adds each line up across the orders, with the same-named good bought alone (trimmed, NFKC)", () => {
    const totals = mealTotals([line("早餐套餐", 10, { meal }), line("肉包 ", 12), line("早餐套餐", 2, { meal: [{ name: "ｍｉｌｋ", qty: 2 }] }), line("milk", 1), line("牛腩", 1, { unit: "lb" })]);
    expect(totals).toEqual([
      { name: "肉包", inMeals: 40, alone: 12 },
      { name: "豆浆", inMeals: 10, alone: 0 },
      { name: "ｍｉｌｋ", inMeals: 4, alone: 1 },
    ]);
    expect(mealTotals([line("肉包", 3)])).toEqual([]);
  });

  it("is on the 备货单 from the orders' own lines, and each 套餐's total says what's in it", () => {
    const book = sampleBook(Date.now());
    const order = (code: string, lines: OrderLine[], status: string = "confirmed") => ({ code, status, lines });
    const base = { offerId: book.offer.id, seq: 1, name: "王阿姨", phone: "6045550134", wechat: "", how: "pickup", pickupId: book.points[0].id, ruleId: null, address: "", note: "", goods: 0, fee: 0, off: 0, refunded: 0, final: null, pieces: 1, paidAt: null, pickedAt: null, createdAt: 0, track: "" };
    const orders = [
      { ...base, ...order("A1", [line("早餐套餐", 3, { meal })]) },
      { ...base, ...order("A2", [line("早餐套餐", 1, { meal }), line("肉包", 5)]) },
      { ...base, ...order("A3", [line("早餐套餐", 9, { meal })], "cancelled") },
    ] as unknown as Order[];
    const sheet = summarize(book, orders);
    expect(sheet.meals).toEqual([{ name: "肉包", inMeals: 16, alone: 5 }, { name: "豆浆", inMeals: 4, alone: 0 }]);
    expect(sheet.items.find((item) => item.name === "早餐套餐")?.meal).toEqual(meal);
    expect(summarize(book, []).meals).toEqual([]);
  });

  it("is in the CSV beside the 套餐's name, as it was ordered", () => {
    const book = sampleBook(Date.now());
    const words = { headers: Array(21).fill("h"), status: new Proxy({}, { get: () => "已确认" }), how: { pickup: "自取", delivery: "送货", post: "邮寄" }, unit: new Proxy({}, { get: () => "份" }), yes: "是" } as unknown as Parameters<typeof ordersCsv>[2];
    const order = { code: "A1", offerId: book.offer.id, seq: 1, status: "confirmed", name: "王阿姨", phone: "6045550134", wechat: "", how: "pickup", pickupId: book.points[0].id, ruleId: null, address: "", note: "", goods: 3000, fee: 0, off: 0, refunded: 0, final: null, pieces: 1, paidAt: null, pickedAt: null, createdAt: 0, track: "", lines: [line("早餐套餐", 1, { meal })] } as unknown as Order;
    expect(ordersCsv(book, [order], words)).toContain("早餐套餐 (肉包×4 · 豆浆×1)");
  });
});
