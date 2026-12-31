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

describe("没变就不重读 (T104)", () => {
  const answers: { since: string | null }[] = [];
  let rev = "1.4";
  let orders = ["R1"];
  const answer = (since: string | null) => (since === rev ? { same: true, rev, now: 2000 + answers.length } : { orders, rev, now: 1000 + answers.length });
  beforeEach(() => {
    answers.length = 0;
    vi.stubGlobal("localStorage", { getItem: (key: string) => (key === "changle.session" ? "somebody" : null), setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      const since = new Headers(init.headers).get("x-since");
      answers.push({ since });
      return Response.json(answer(since));
    });
  });

  it("asks again with the count it has, and has the whole answer whichever comes back; one that's the same isn't written down again", async () => {
    const { merchant } = await vi.importActual<{ merchant: <T>(path: string, fresh?: boolean) => Promise<T> }>("../src/client/api");
    const look = () => merchant<{ orders: string[]; now: number }>("/my/shops/tea/orders");
    expect(await look()).toEqual({ orders: ["R1"], rev: "1.4", now: 1001 });
    const written = storage.get("tuan.kept./my/shops/tea/orders");
    expect(await look()).toEqual({ orders: ["R1"], rev: "1.4", now: 2002 });
    expect(storage.get("tuan.kept./my/shops/tea/orders")).toBe(written);
    [rev, orders] = ["1.5", ["R2", "R1"]];
    expect(await look()).toEqual({ orders: ["R2", "R1"], rev: "1.5", now: 1003 });
    expect(answers.map((one) => one.since)).toEqual([null, "1.4", "1.4"]);
    // (after a while it's read whole all the same: which tables are free goes by the clock)
    vi.useFakeTimers({ now: Date.now() + 3 * 60_000 });
    try {
      expect(await look()).toMatchObject({ orders: ["R2", "R1"], now: 1004 });
      expect(answers.at(-1)).toEqual({ since: null });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("示例店: what a phone did there", async () => {
  type Held = { code: string };
  const { myOrders, myBookings, myCustoms } = await vi.importActual<{ myOrders(): Held[]; myBookings(): Held[]; myCustoms(): Held[] }>("../src/client/api");
  const [ago, day] = [(days: number) => Date.now() - days * 86_400_000, (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)];
  const at = (slug: string) => ({ shop: { slug } });
  const codes = (all: Held[]) => all.map(({ code }) => code);

  it("is let go after a week, when it's gone there too; a real shop's stays", () => {
    const local = new Map<string, unknown>([
      ["tuan.orders", [{ code: "NEW", tail: "0101", at: ago(6), card: at("demo-granny") }, { code: "GONE", tail: "0101", at: ago(8), card: at("demo-granny") }, { code: "REAL", tail: "0101", at: ago(80), card: at("granny-demo") }, { code: "BARE", tail: "0101", at: ago(80) }]],
      ["tuan.bookings", [{ code: "NEW", tail: "0101", card: { ...at("demo-hall"), at: ago(5), end: ago(5) } }, { code: "GONE", tail: "0101", card: { ...at("demo-hall"), at: ago(9), end: ago(9) } }, { code: "REAL", tail: "0101", card: { ...at("hall"), at: ago(80), end: ago(80) } }]],
      ["tuan.customs", [{ code: "NEW", tail: "0101", card: { ...at("demo-cloud-bakery"), day: day(3) } }, { code: "GONE", tail: "0101", card: { ...at("demo-cloud-bakery"), day: day(9) } }, { code: "REAL", tail: "0101", card: { ...at("cakes"), day: day(80) } }]],
    ]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => (local.has(key) ? JSON.stringify(local.get(key)) : null) });
    expect(codes(myOrders())).toEqual(["NEW", "REAL", "BARE"]);
    expect(codes(myBookings())).toEqual(["NEW", "REAL"]);
    expect(codes(myCustoms())).toEqual(["NEW", "REAL"]);
  });
});
