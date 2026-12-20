import { describe, expect, it } from "vitest";
import { weighPreview } from "../src/engine/summary";
import type { OrderLine } from "../src/engine/types";

describe("T63 01 · preview the order while weighing", () => {
  const pear: OrderLine = { itemId: "snow", name: "Snow pear", unit: "lb", price: 1600, qty: 1500, actual: null };
  const order = { goods: 2400, fee: 0, off: 0, refunded: 0, final: null, lines: [pear] };

  it("compares to checkout even after the shop saved a different weight", () => {
    const saved = { ...order, final: 2800, lines: [{ ...pear, actual: 1750 }] };
    const preview = (actual: number | null) => weighPreview(saved, [{ itemId: pear.itemId, actual }]);
    expect(preview(1625)).toEqual({ checkout: 2400, due: 2600, delta: 200, estimate: false });
    expect(preview(1250)).toEqual({ checkout: 2400, due: 2000, delta: -400, estimate: false });
    expect(preview(null)).toEqual({ checkout: 2400, due: 2400, delta: 0, estimate: true });
    expect(saved.lines[0].actual).toBe(1750);
  });

  it("keeps counted lines, fees, deals and refunds in a partially weighed order", () => {
    const box: OrderLine = { ...pear, itemId: "box", name: "Gift box", price: 300, unit: "box", qty: 1000 };
    const mixed = { ...order, goods: 5100, fee: 500, off: 200, refunded: 100,
      lines: [pear, box, { ...pear, itemId: "pink", name: "Pink pear" }] };
    expect(weighPreview(mixed, [{ itemId: "snow", actual: 1625 }, { itemId: "pink", actual: null }]))
      .toEqual({ checkout: 5400, due: 5500, delta: 100, estimate: true });
  });
});
