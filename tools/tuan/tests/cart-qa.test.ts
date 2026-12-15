import { expect, it } from "vitest";
import { priceCart } from "../src/engine/order";
import { sampleBook } from "./sample";

it("B03 · apply multi before the best spend deal and flag a weight estimate", () => {
  const { items } = sampleBook(Date.now());
  items[0].multi = { n: 2, pct: 50 };
  const priced = priceCart(items, { rice: 2000, lamb: 1500 }, [
    { kind: "spend", min: 8000, off: 500 },
    { kind: "spend", min: 9000, off: 900 },
  ]);
  // $76 + $25.49, less $19, only reaches the $80 step.
  expect(priced).toMatchObject({ goods: 10149, left: 8249, total: 7749, pieces: 3, estimate: true });
  expect(priceCart(items, { rice: 1000 }, [])).toMatchObject({ total: 3800, estimate: false });
});
