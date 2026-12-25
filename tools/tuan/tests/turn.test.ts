import { expect, it } from "vitest";
import { turnOf } from "../src/client/turn";

const home = "/tuan/", shops = "/tuan/shops", cart = "/tuan/cart", me = "/tuan/me";
const shop = "/tuan/s/rice-shop", good = "/tuan/t/aaaa2222/rice";

it.each([
  ["ordinary link", home, shop, {}, "push"],
  ["a shop from 商家, and back", shop, shops + "?kind=bakery", { back: true }, "pop"],
  ["another item", good, good + "2", {}, "push"],
  ["back link", good, shop, { back: true }, "pop"],
  ["history traversal", shop, home, { back: true }, "pop"],
  ["same address", home, home, {}, "none"],
  ["query", home, home + "?q=rice", {}, "none"],
  ["fragment", shop + "#reviews", shop, { back: true }, "none"],
  ["hasUAVisualTransition", good, shop, { back: true, uaDidIt: true }, "none"],
  ["browser swipe between tabs", me, cart, { back: true, uaDidIt: true }, "none"],
  ["reduced push", shop, good, { reduced: true }, "fade"],
  ["reduced back", good, shop, { reduced: true, back: true }, "fade"],
  ["reduced tab", home, cart, { reduced: true }, "fade"],
  ["no second fade", good, shop, { reduced: true, back: true, uaDidIt: true }, "none"],
  ["no query fade", home + "?q=x", home, { reduced: true }, "none"],
] as const)("%s", (_, from, to, flags, turn) => {
  expect(turnOf(from, to, flags)).toBe(turn);
});

it.each([[home, shops], [shops, cart], [home, cart], [home, me], [cart, me]])("tabs %s and %s, both ways", (a, b) => {
  expect(turnOf(a + "?q=rice", b, {})).toBe("tab");
  expect(turnOf(b, a, { back: true })).toBe("tab");
});
