// 多件优惠 (src/engine/multi.ts): every so-many-th one of a good cheaper, before 满减 and codes.
import { describe, expect, it } from "vitest";
import type { CodeDeal, Deal } from "../src/engine/deals";
import { centsOf, multiCents, multiFor, multiFrom, multiKey, multiNeed, readMulti, type Multi } from "../src/engine/multi";
import { readOffer } from "../src/engine/offer";
import { takeOrder } from "../src/engine/order";
import { offerDoc, sampleBook } from "./sample";

const NOW = Date.UTC(2026, 11, 3, 20);
const HALF: Multi = { n: 2, pct: 50 };
const THIRD_FREE: Multi = { n: 3, pct: 100 };

describe("a good's 多件优惠 as its merchant sends it", () => {
  it("is every 2nd to 10th one, 5% to all of it off, in fives; or none", () => {
    expect(readMulti(HALF)).toEqual(HALF);
    expect(readMulti({ n: 10, pct: 5 })).toEqual({ n: 10, pct: 5 });
    expect(readMulti(null)).toBeNull();
    expect(readMulti(undefined)).toBeNull();
    for (const wrong of [{ n: 1, pct: 50 }, { n: 11, pct: 50 }, { n: 2, pct: 0 }, { n: 2, pct: 101 }, { n: 2, pct: 33 }, { n: 2.5, pct: 50 }, { n: 2 }, "2:50", [2, 50]]) expect(readMulti(wrong)).toBeUndefined();
  });

  it("is kept in its two columns, both or none, and named for a phone to say which it saw", () => {
    expect(multiFrom(2, 50)).toEqual(HALF);
    expect(multiFrom(null, null)).toBeNull();
    expect(multiFrom(2, null)).toBeNull();
    expect(multiFrom(1, 50)).toBeNull();
    expect(multiKey(HALF)).toBe("2:50");
    expect(multiKey(null)).toBe("");
  });

  it("goes with a good sold whole; a weighed one leaves it out; a wrong one isn't kept", () => {
    const doc = offerDoc(NOW + 86_400_000) as { items: Record<string, unknown>[] };
    const sent = (multi: unknown) => readOffer({ ...doc, items: doc.items.map((item) => ({ ...item, multi })) }, NOW);
    const got = sent(HALF);
    if (!got.ok) throw new Error(got.error);
    expect(got.offer.items[0].multi).toEqual(HALF);
    // (the sample's lamb is by the pound)
    expect(got.offer.items[4]).toMatchObject({ unit: "lb", multi: null });
    expect(sent({ n: 1, pct: 50 })).toMatchObject({ ok: false, error: "item" });
  });
});

describe("what it takes off", () => {
  it("is each so-many-th one, at so much off its price at the moment", () => {
    expect(multiCents(HALF, 1350, 1000)).toBe(0);
    expect(multiCents(HALF, 1350, 2000)).toBe(675);
    expect(multiCents(HALF, 1350, 3000)).toBe(675);
    expect(multiCents(HALF, 1350, 4000)).toBe(1350);
    expect(multiCents(THIRD_FREE, 880, 2000)).toBe(0);
    expect(multiCents(THIRD_FREE, 880, 6000)).toBe(1760);
    // (to the nearest cent)
    expect(multiCents({ n: 2, pct: 15 }, 999, 2000)).toBe(150);
  });

  it("says how many more make the next one cheaper", () => {
    expect(multiNeed(HALF, 1000)).toBe(1);
    expect(multiNeed(HALF, 2000)).toBe(2);
    expect(multiNeed(THIRD_FREE, 1000)).toBe(2);
    expect(multiNeed(THIRD_FREE, 5000)).toBe(1);
  });

  it("lists a line a good that reaches its deal, with the good's name", () => {
    const goods = [
      { id: "eggs", name: "土鸡蛋 30 枚", price: 1350, multi: HALF },
      { id: "millet", name: "黄小米 2lb", price: 880, multi: THIRD_FREE },
      { id: "rice", name: "五常大米 10kg", price: 3800, multi: null },
    ];
    const qty: Record<string, number> = { eggs: 2000, millet: 2000, rice: 5000 };
    const applied = multiFor(goods, (id) => qty[id] ?? 0);
    expect(applied).toEqual([{ kind: "multi", code: "", name: "土鸡蛋 30 枚", min: 2, off: 0, percent: 50, cents: 675 }]);
    expect(centsOf(applied)).toBe(675);
  });
});

describe("taking an order with a 多件优惠", () => {
  const book = (deals: Deal[] = []) => {
    const b = { ...sampleBook(NOW), deals };
    b.items = b.items.map((item) => (item.id === "eggs" ? { ...item, multi: HALF } : item));
    return b;
  };
  const input = (more: Record<string, unknown> = {}) => ({ name: "王阿姨", phone: "604-555-0188", how: "pickup", pickupId: "west", lines: [{ itemId: "eggs", qty: 2000 }], ...more });
  const code = (more: Partial<CodeDeal> = {}): CodeDeal => ({ kind: "code", code: "TEN", off: 200, percent: 0, min: 0, uses: null, once: false, shown: false, ...more });

  it("takes it off first, then the 满减 and a code on what's left, all listed", () => {
    expect(takeOrder(input(), book(), NOW)).toMatchObject({ ok: true, goods: 2700, off: 675, deals: [{ kind: "multi", name: "土鸡蛋 30 枚", min: 2, percent: 50, cents: 675 }] });
    // (4 boxes and a bag of rice: 9,200 in goods, 1,350 off the eggs, then 满 $70 减 $7 on the 7,850 left, and a code)
    const taken = takeOrder(input({ lines: [{ itemId: "eggs", qty: 4000 }, { itemId: "rice", qty: 1000 }], code: "TEN" }), book([{ kind: "spend", min: 7000, off: 700 }, code()]), NOW);
    expect(taken).toMatchObject({ ok: true, goods: 9200, off: 1350 + 700 + 200 });
    expect(taken.ok && taken.deals.map((deal) => [deal.kind, deal.cents])).toEqual([
      ["multi", 1350],
      ["spend", 700],
      ["code", 200],
    ]);
    // (the 满减 goes by what's left: 9,200 of goods reach 满 $90, what's left doesn't)
    expect(takeOrder(input({ lines: [{ itemId: "eggs", qty: 4000 }, { itemId: "rice", qty: 1000 }] }), book([{ kind: "spend", min: 9000, off: 900 }]), NOW)).toMatchObject({ ok: true, off: 1350, deals: [{ kind: "multi" }] });
  });

  it("asks a code's minimum of what's left", () => {
    const got = takeOrder(input({ code: "TEN" }), book([code({ min: 2500 })]), NOW);
    expect(got).toMatchObject({ ok: false, error: "codemin", min: 2500 });
  });

  it("says a deal the merchant changed since the phone showed it, as it says a moved price", () => {
    expect(takeOrder(input({ lines: [{ itemId: "eggs", qty: 2000, price: 1350, multi: "2:50" }] }), book(), NOW)).toMatchObject({ ok: true });
    expect(takeOrder(input({ lines: [{ itemId: "eggs", qty: 2000, price: 1350, multi: "" }] }), book(), NOW)).toMatchObject({ ok: false, error: "price", prices: [{ id: "eggs", price: 1350 }] });
    expect(takeOrder(input({ lines: [{ itemId: "rice", qty: 1000, price: 3800, multi: "3:100" }] }), book(), NOW)).toMatchObject({ ok: false, error: "price" });
    // (a phone that says nothing of it isn't asked)
    expect(takeOrder(input({ lines: [{ itemId: "eggs", qty: 2000, price: 1350 }] }), book(), NOW)).toMatchObject({ ok: true, off: 675 });
  });
});
