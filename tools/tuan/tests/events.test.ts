import { expect, it } from "vitest";
import { readEvents } from "../src/engine/events";

it("only accepts batches of 1–20 and keeps known actions and fields", () => {
  const view = { kind: "view", page: "shop", shop: "rice" };
  for (const bad of [view, null, [], Array(21).fill(view)]) expect(readEvents(bad)).toBeNull();
  expect(readEvents(Array(20).fill(view))).toHaveLength(20);
  expect(readEvents([null, { ...view, kind: "note" }, { ...view, page: "secret" },
    { ...view, phone: "123", q: "private", what: "link", offer: "invalid!", item: "!" },
    { kind: "order", page: "order", n: 2999, code: "ABC234" },
  ])).toEqual([view, { kind: "order", page: "order", n: 2000 }]);
});

it("redacts search words before limiting them to 40 characters", () => {
  const search = { kind: "search", page: "home", n: 0 };
  expect(readEvents([{ ...search, q: "  604-555-0101 米12345 a@b.ca " + "🍚".repeat(50) }]))
    .toEqual([{ ...search, q: "# 米# # " + "🍚".repeat(33) }]);
});
