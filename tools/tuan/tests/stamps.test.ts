// 集点卡 (src/engine/stamps.ts): a card's terms as the merchant sends them and as they're kept, where
// a buyer stands on one, and an order that uses its coupon (src/engine/order.ts takeOrder).
import { describe, expect, it } from "vitest";
import { takeOrder } from "../src/engine/order";
import { readStampTerms, STAMP_CODE, stampState, stampTermsIn } from "../src/engine/stamps";
import { sampleBook } from "./sample";

const NOW = Date.UTC(2026, 11, 4, 20, 0);
const TERMS = { need: 5, off: 500, min: 3000 };

describe("集点卡", () => {
  it("takes a card's terms only as they hold: some orders to fill it, a coupon that takes something off, less than its minimum", () => {
    expect(readStampTerms(TERMS)).toEqual(TERMS);
    expect(readStampTerms({ need: 3, off: 500, min: 0 })).toEqual({ need: 3, off: 500, min: 0 });
    for (const off of [null, undefined, ""]) expect(readStampTerms(off)).toBeNull();
    for (const bad of [{ ...TERMS, need: 1 }, { ...TERMS, need: 21 }, { ...TERMS, need: 2.5 }, { ...TERMS, off: 0 }, { ...TERMS, min: 500 }, { ...TERMS, min: -1 }, { ...TERMS, off: "5" }, "on", [TERMS]]) expect(readStampTerms(bad)).toBe("bad");
    expect(stampTermsIn(JSON.stringify(TERMS))).toEqual(TERMS);
    // an order counting only from so much goods: kept where it's asked for, and none for any
    expect(readStampTerms({ ...TERMS, each: 2000 })).toEqual({ ...TERMS, each: 2000 });
    expect(readStampTerms({ ...TERMS, each: 0 })).toEqual(TERMS);
    for (const each of [-1, 2.5, "20"]) expect(readStampTerms({ ...TERMS, each })).toBe("bad");
    expect(stampTermsIn(JSON.stringify({ ...TERMS, each: 2000 }))).toEqual({ ...TERMS, each: 2000 });
    for (const kept of ["", "{", JSON.stringify({ ...TERMS, off: 0 }), null]) expect(stampTermsIn(kept)).toBeNull();
  });

  it("counts where a buyer stands: the orders toward the next coupon, and the coupons earned and not yet used", () => {
    expect(stampState(TERMS, 0, 0)).toEqual({ have: 0, rewards: 0 });
    expect(stampState(TERMS, 4, 0)).toEqual({ have: 4, rewards: 0 });
    expect(stampState(TERMS, 5, 0)).toEqual({ have: 0, rewards: 1 });
    expect(stampState(TERMS, 12, 1)).toEqual({ have: 2, rewards: 1 });
    // (a coupon used on an order that was later handed back the merchant's way still counts as used)
    expect(stampState(TERMS, 4, 1)).toEqual({ have: 4, rewards: 0 });
  });

  it("an order takes the card's coupon as its code only where the number has one to use, and from its minimum", () => {
    const book = sampleBook(NOW);
    const order = (code: string, had: Parameters<typeof takeOrder>[3] = { orders: 0, items: new Map() }, qty = 1000) => takeOrder({ name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: "west", lines: [{ itemId: "rice", qty }], code }, book, NOW, had);
    // none to use: it's a code this group buy doesn't have
    expect(order(STAMP_CODE)).toMatchObject({ ok: false, error: "code" });
    // one to use: taken off, as the code 集点卡
    const used = order(STAMP_CODE, { orders: 0, items: new Map(), stamp: { need: 5, off: 500, min: 0 } });
    expect(used).toMatchObject({ ok: true, off: 500, dealCode: STAMP_CODE });
    expect(used.ok && used.deals.find((deal) => deal.code === STAMP_CODE)).toMatchObject({ kind: "code", off: 500, cents: 500 });
    // under its minimum: said, with the minimum
    const high = { ...TERMS, min: 5000 };
    expect(order(STAMP_CODE, { orders: 0, items: new Map(), stamp: high })).toMatchObject({ ok: false, error: "codemin", min: 5000 });
    expect(order(STAMP_CODE, { orders: 0, items: new Map(), stamp: high }, 2000)).toMatchObject({ ok: true, off: 500 });
    // (typed in another width or case, it's the same code)
    expect(order("集点卡 ", { orders: 0, items: new Map(), stamp: TERMS }, 2000)).toMatchObject({ ok: true, dealCode: STAMP_CODE });
  });
});
