// 税和小费 (T73): a shop's choices, each good's taxes, an order's GST and PST, and the tip. Made-up amounts only.
import { describe, expect, it } from "vitest";
import { GST_RATE, NO_TAX, PST_RATE, TAX_GST, TAX_PST, goodTaxes, ratesOf, readShopTax, readTip, taxesOf, tipOf } from "../src/engine/tax";
import { quoteOf } from "../src/engine/order";
import { dueOf, weighPreview } from "../src/engine/summary";
import { readPayWays } from "../src/engine/pay";

const ALL = { gst: true, gstNo: "", pst: true, pstNo: "", tips: true };

describe("a shop's taxes", () => {
  it("are none unless it says so, and its numbers are kept tidy", () => {
    expect(readShopTax(undefined)).toEqual(NO_TAX);
    expect(readShopTax({ gst: true, gstNo: " 123456789rt0001 ", pst: false, pstNo: "PST-1234-5678", tips: true })).toEqual({ gst: true, gstNo: "123456789RT0001", pst: false, pstNo: "", tips: true });
    for (const bad of [[], "yes", { gst: "yes" }, { gstNo: "<b>" }, { gst: true, gstNo: "x".repeat(25) }]) expect(readShopTax(bad)).toBe("bad");
    // (they come with the ways to pay; a shop that charges none keeps the shape it had)
    expect(readPayWays({ ways: ["cash"], email: "" })).toEqual({ ways: ["cash"], email: "", cardFee: 0 });
    expect(readPayWays({ ways: ["cash"], email: "", tax: { gst: true } })).toEqual({ ways: ["cash"], email: "", cardFee: 0, tax: { ...NO_TAX, gst: true } });
    expect(readPayWays({ ways: ["cash"], email: "", tax: { gst: 1 } })).toBe("bad");
    expect(ratesOf(ALL)).toEqual({ gst: GST_RATE, pst: PST_RATE });
    expect(ratesOf(undefined)).toEqual({ gst: 0, pst: 0 });
  });

  it("go on each good as ticked, or the shop's way: GST but not on a farm's produce, PST only off food", () => {
    expect(goodTaxes(null, undefined, "kitchen")).toBe(0);
    expect(goodTaxes(null, ALL, "kitchen")).toBe(TAX_GST);
    expect(goodTaxes(null, ALL, "farm")).toBe(0);
    expect(goodTaxes(null, ALL, "handmade")).toBe(TAX_GST | TAX_PST);
    expect(goodTaxes(null, { ...ALL, pst: false }, "handmade")).toBe(TAX_GST);
    // (ticked: as ticked, of the taxes the shop charges)
    expect(goodTaxes(TAX_GST | TAX_PST, { ...ALL, pst: false }, "kitchen")).toBe(TAX_GST);
    expect(goodTaxes(TAX_PST, ALL, "bakery")).toBe(TAX_PST);
    expect(goodTaxes(0, ALL, "handmade")).toBe(0);
  });
});

describe("an order's taxes", () => {
  it("are on its taxable goods after the discount, and on the delivery fee in the same share", () => {
    // $10 taxable, $20 not; $3 off; $6 delivery: GST on (27 + 6) × 1/3 = $11 → 55¢
    const lines = [{ amount: 1000, taxed: TAX_GST }, { amount: 2000, taxed: 0 }];
    expect(taxesOf(lines, 300, 600, { gst: GST_RATE, pst: 0 })).toEqual({ gst: 55, pst: 0 });
    // both taxes on a handmade good: 5% and 7% of $25
    expect(taxesOf([{ amount: 2500, taxed: TAX_GST | TAX_PST }], 0, 0, { gst: GST_RATE, pst: PST_RATE })).toEqual({ gst: 125, pst: 175 });
    // nothing taxable, nothing charged, nothing ordered
    expect(taxesOf([{ amount: 2500, taxed: 0 }], 0, 500, { gst: GST_RATE, pst: PST_RATE })).toEqual({ gst: 0, pst: 0 });
    expect(taxesOf([{ amount: 2500, taxed: TAX_GST }], 0, 0, { gst: 0, pst: 0 })).toEqual({ gst: 0, pst: 0 });
    expect(taxesOf([], 0, 0, { gst: GST_RATE, pst: 0 })).toEqual({ gst: 0, pst: 0 });
    // (rounded once, to the cent: 5% of $12.34 is 61.7¢)
    expect(taxesOf([{ amount: 1234, taxed: TAX_GST }], 0, 0, { gst: GST_RATE, pst: 0 }).gst).toBe(62);
  });

  it("a tip: whole cents, only where the shop takes them, never more than the goods", () => {
    expect(tipOf(3000, 15)).toBe(450);
    expect(tipOf(1999, 18)).toBe(360);
    expect(readTip(undefined, undefined, 3000)).toBe(0);
    expect(readTip(0, undefined, 3000)).toBe(0);
    expect(readTip(450, { ...ALL, tips: false }, 3000)).toBe("bad");
    expect(readTip(450, ALL, 3000)).toBe(450);
    for (const bad of [-1, 4.5, "450", 3001]) expect(readTip(bad, ALL, 3000)).toBe("bad");
  });

  it("quote: as before where there are no taxes or tip; with them, and in the total, where there are", () => {
    const base = { lines: [], deals: [], goods: 3000, fee: 0, point: null, rule: null, slot: null };
    expect(quoteOf(base)).toEqual({ version: 1, ...base, total: 3000 });
    expect(quoteOf({ ...base, gst: 150, pst: 0, tip: 450 })).toEqual({ version: 1, ...base, gst: 150, pst: 0, tip: 450, total: 3600 });
  });

  it("what's due counts them; weighing charges the taxes on what the scale said", () => {
    const order = { goods: 2000, fee: 0, final: null, off: 0, refunded: 0, gst: 100, pst: 0, tip: 300, rates: { gst: GST_RATE, pst: 0 },
      lines: [{ itemId: "a", name: "Lamb", unit: "lb" as const, price: 2000, qty: 1000, actual: null, taxed: TAX_GST }] };
    expect(dueOf(order)).toBe(2400);
    // 1.5 lb: $30 of goods, $1.50 of GST, the same tip
    expect(weighPreview(order, [{ itemId: "a", actual: 1500 }])).toMatchObject({ checkout: 2400, due: 3450, delta: 1050, estimate: false });
  });
});
