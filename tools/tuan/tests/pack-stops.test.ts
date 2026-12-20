import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPacking, packingFor } from "../src/client/kept";
import { stopQuantities, summarize } from "../src/engine/summary";
import type { Order, OrderLine } from "../src/engine/types";
import { sampleBook } from "./sample";

describe("T67 · Saturday packing totals", () => {
  it("adds the units for each stop but keeps each option on its own line", () => {
    const book = sampleBook(Date.now());
    const orders = Array.from({ length: 80 }, (_, index): Order => {
      const seq = index + 1;
      const delivery = seq > 64;
      const qty = seq % 2 ? 1000 : 2000;
      const goods = 1200 * qty / 1000 + (seq % 3 ? 0 : 600);
      const fee = delivery ? 300 : 0;
      const lines: OrderLine[] = [{
        itemId: seq % 2 ? "rice" : "pearl", name: seq % 2 ? "饺子 · 白菜" : "饺子 · 香菇",
        price: 1200, unit: "box", qty, actual: null,
      }];
      if (seq % 3 === 0) lines.push({ itemId: "millet", name: "葱油饼", price: 600, unit: "bag", qty: 1000, actual: null });
      return {
        code: "BAG" + seq, offerId: book.offer.id, seq, name: "客人" + seq, phone: "", wechat: "", address: "", note: "",
        how: delivery ? "delivery" : "pickup", pickupId: delivery ? null : seq <= 32 ? "west" : "campus", ruleId: delivery ? "rmd" : null,
        status: "new", paidAt: null, pickedAt: null, track: "", goods, fee, final: goods + fee, refunded: 0, off: 0, deals: [],
        dealCode: "", pieces: qty / 1000 + lines.length - 1, rev: 1, createdAt: 0, updatedAt: 0, lines,
      };
    });
    const summary = summarize(book, [...orders, { ...orders[0], code: "VOID", status: "cancelled" }]);
    expect(summary.total).toBe(164400);
    expect(summary.places.map(p => [p.orders, p.fee, p.goods + p.fee, stopQuantities(p)])).toEqual([
      [32, 0, 63600, [["box", 48000], ["bag", 10000]]],
      [32, 0, 64200, [["box", 48000], ["bag", 11000]]],
      [16, 4800, 36600, [["box", 24000], ["bag", 5000]]],
    ]);
    expect(summary.places[2].items.map(i => [i.name, i.qty])).toEqual([["饺子 · 白菜", 8000], ["饺子 · 香菇", 16000], ["葱油饼", 5000]]);
  });
});

describe("T67 · packing tick lifetime", () => {
  const day = 86_400_000;
  const open = { id: "sample", kind: "group", status: "open", closesAt: 10 * day };
  const order = { code: "PACK23", rev: 2 };
  const saved = new Map<string, string>();
  beforeEach(() => {
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    });
    vi.stubGlobal("sessionStorage", { getItem: () => "account-a" });
  });
  afterEach(() => {
    clearPacking();
    vi.unstubAllGlobals();
  });

  it("expires seven days after the deadline, also when another group is opened", () => {
    packingFor("pine", open, 0, order);
    expect(packingFor("pine", open, 17 * day - 1).ticks).toEqual({ PACK23: 2 });
    const other = { ...open, id: "other", closesAt: 20 * day };
    expect(packingFor("pine", other, 17 * day).ticks).toEqual({});
    expect(saved.size).toBe(0);
  });

  it("uses the first observed early close without extending it on every refresh", () => {
    packingFor("pine", open, 0, order);
    const closed = { ...open, status: "closed" };
    expect(packingFor("pine", closed, day).ticks).toEqual({ PACK23: 2 });
    expect(packingFor("pine", closed, 7 * day).ticks).toEqual({ PACK23: 2 });
    expect(packingFor("pine", closed, 8 * day).ticks).toEqual({});
    expect(saved.size).toBe(0);
  });

  it("clears every group on account change", () => {
    packingFor("pine", open, 0, order);
    packingFor("pine", { ...open, id: "second" }, 0, order);
    vi.stubGlobal("sessionStorage", { getItem: () => "account-b" });
    expect(packingFor("pine", open, day).ticks).toEqual({});
    expect(saved.size).toBe(0);
  });
});

describe("a store's packing ticks", () => {
  const day = 86_400_000;
  const store = { id: "shelf", kind: "store", status: "open", closesAt: 4_102_444_800_000 };
  const saved = new Map<string, string>();
  beforeEach(() => {
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    });
    vi.stubGlobal("sessionStorage", { getItem: () => "account-a" });
  });
  afterEach(() => {
    clearPacking();
    vi.unstubAllGlobals();
  });

  it("last a week after the last tick instead of for good", () => {
    packingFor("pine", store, 0, { code: "SHELF1", rev: 1 });
    expect(packingFor("pine", store, 7 * day - 1).ticks).toEqual({ SHELF1: 1 });
    expect(packingFor("pine", store, 7 * day).ticks).toEqual({});
    expect(saved.size).toBe(0);
  });

  it("keep going while someone keeps packing", () => {
    packingFor("pine", store, 0, { code: "SHELF1", rev: 1 });
    packingFor("pine", store, 5 * day, { code: "SHELF2", rev: 3 });
    expect(packingFor("pine", store, 11 * day).ticks).toEqual({ SHELF1: 1, SHELF2: 3 });
    expect(packingFor("pine", store, 12 * day).ticks).toEqual({});
  });
});
