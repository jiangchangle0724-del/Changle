import { expect, it } from "vitest";
import { readOffer } from "../src/engine/offer";
import { finalGoods, piecesOf } from "../src/engine/money";
import { quantity, weightOf } from "../src/engine/types";
import { offerDoc } from "./sample";

const now = Date.UTC(2026, 11, 13);
const read = (unit: string, step?: number, least?: number) =>
  readOffer({ ...offerDoc(now + 86_400_000), items: [{ name: "茶", price: 450, unit, step, least }] }, now);

for (const [unit, steps, value, qty] of [
  ["lb", [500, 250, 1000], 1.625, 1625],
  ["kg", [500, 100, 250, 1000], 1.5, 1500],
  ["g", [1000, 500, 2500, 5000], 250, 2500],
  ["oz", [1000, 500, 2000, 4000], 4, 4000],
] as const) {
  it(`accepts only the steps for ${unit} and defaults to the first`, () => {
    expect(read(unit)).toMatchObject({ ok: true, offer: { items: [{ unit, step: steps[0], least: steps[0] }] } });
    for (const step of [100, 250, 500, 750, 1000, 2000, 2500, 4000, 5000]) {
      expect(read(unit, step, 2 * step).ok).toBe(steps.some((allowed) => allowed === step));
      expect(read(unit, step, step + 1).ok).toBe(false);
    }
  });

  it(`counts one piece and waits for the scale in ${unit}`, () => {
    expect(quantity(unit, qty)).toBe(String(value));
    expect(weightOf(unit, value)).toBe(qty);
    const line = { itemId: "tea", name: "茶", unit, price: 450, qty, actual: null };
    expect(piecesOf([line])).toBe(1);
    expect(finalGoods([line])).toBeNull();
  });
}

it("keeps the half-pound step of an existing pound item", () => {
  expect(read("lb", undefined, 1000)).toMatchObject({ ok: true, offer: { items: [{ unit: "lb", step: 500, least: 1000 }] } });
});
