import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicItem } from "../src/api";
import { forget, keep, kept } from "../src/client/kept";

const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => {
  forget("");
  vi.unstubAllGlobals();
});

it("reads a tab answer, then uses memory first", () => {
  storage.set("tuan.kept./my", '{"shops":[]}');
  expect(kept("/my")).toEqual({ shops: [] });
  keep("/my", { shops: ["tea"] });
  expect(storage.get("tuan.kept./my")).toBe('{"shops":["tea"]}');
  storage.clear();
  expect(kept("/my")).toEqual({ shops: ["tea"] });
});

it("evicts the oldest answer from both stores", () => {
  for (let i = 0; i <= 30; i++) keep(String(i), i);
  expect(kept("0")).toBeNull();
  expect(storage.has("tuan.kept.0")).toBe(false);
  expect(kept("1")).toBe(1);
  expect(kept("30")).toBe(30);
});

describe("T40 · merging an order into a cart", async () => {
  // Load the browser module at runtime so the Workers test project stays DOM-free.
  type Cart = Record<string, number>;
  type Item = Pick<PublicItem, "id" | "step" | "least" | "perBuyer" | "left">;
  const jam = { id: "jam", step: 1000, least: 1000, perBuyer: null, left: null };
  const { mergeCart } = await vi.importActual<{ mergeCart(cart: Cart, added: Cart, items: Item[]): Cart }>("../src/client/api");
  const bread = { ...jam, id: "bread" };
  const cart = { bread: 1000, jam: 1000 };

  it("keeps other goods, adds matching quantities and drops missing or sold-out goods", () => {
    expect(mergeCart(cart, { jam: 2000, tea: 1000, milk: 1000 }, [bread, jam, { ...jam, id: "tea", left: 0 }]))
      .toEqual({ bread: 1000, jam: 3000 });
    expect(cart).toEqual({ bread: 1000, jam: 1000 });
  });

  it("caps the sum at both the buyer limit and the stock in whole steps", () => {
    expect(mergeCart(cart, { jam: 4000 }, [bread, { ...jam, perBuyer: 2000, left: 4000 }])).toEqual({ bread: 1000, jam: 2000 });
    expect(mergeCart({}, { jam: 4000 }, [{ ...jam, perBuyer: 3000, left: 1500 }])).toEqual({ jam: 1000 });
    expect(mergeCart({}, { jam: 4000 }, [{ ...jam, least: 2000, left: 1000 }])).toEqual({});
  });
});

describe("kept answers · clearing and fallback", () => {
  it("forgets all periods with the given prefix", () => {
    keep("/my/report?week", 1);
    keep("/my/report?day", 2);
    keep("/my", 3);
    forget("/my/report");
    expect(kept("/my/report?week")).toBeNull();
    expect(kept("/my/report?day")).toBeNull();
    expect(kept("/my")).toBe(3);
  });

  it("works in memory when storage throws", () => {
    vi.stubGlobal("sessionStorage", new Proxy({}, { get() { throw Error("blocked"); } }));
    expect(kept("missing")).toBeNull();
    keep("home", 1);
    expect(kept("home")).toBe(1);
    forget("home");
    expect(kept("home")).toBeNull();
  });
});
