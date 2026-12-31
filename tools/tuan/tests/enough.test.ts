// 有一样不够 (T200, src/engine/enough.ts): who gets it, who doesn't, and what's sent for each of those.
import { describe, expect, it } from "vitest";
import { asMuch, dayOf, waitFor, without } from "../src/engine/enough";
import type { Shelf } from "../src/engine/short";
import type { Order, OrderLine, Unit } from "../src/engine/types";

const line = (itemId: string, price: number, qty: number, unit: Unit = "bag", more: Partial<OrderLine> = {}): OrderLine => ({ itemId, name: itemId, unit, price, qty: qty * 1000, actual: null, ...more });
let seq = 0;
const order = (lines: OrderLine[], more: Partial<Order> = {}): Order => {
  const goods = lines.reduce((sum, one) => sum + Math.round((one.price * one.qty) / 1000), 0);
  return {
    code: `ORDER${++seq}`, offerId: "offer", seq, name: "王小美", phone: "6045550100", wechat: "", note: "", how: "pickup", pickupId: "p", ruleId: "", address: "", status: "new", createdAt: 1, updatedAt: 1, paidAt: null, pickedAt: null,
    goods, fee: 0, final: lines.some((one) => one.unit === "lb") ? null : goods, off: 0, deals: [], pieces: 1, track: "", refunded: 0, rev: 0, lines, ...more,
  } as unknown as Order;
};
const shelf = (...goods: (Partial<Shelf> & { id: string; price: number; left?: number | null })[]) => new Map(goods.map((good) => [good.id, { name: good.id, variant: "", unit: "bag" as Unit, left: null, ...good } as Shelf & { left: number | null }]));
const drop = { put: null, words: "", out: true };
const none = shelf();

describe("a good there's only so much of", () => {
  it("goes to whoever ordered first; one in the middle gets what's left, and those after them none", () => {
    const [a, b, c] = [order([line("rice", 2000, 2), line("egg", 500, 1)]), order([line("rice", 2000, 3), line("egg", 500, 1)]), order([line("rice", 2000, 1), line("egg", 500, 1)])];
    const got = without(waitFor([c, a, b], "rice"), "rice", 4000, drop, none, 9);
    expect(got.map(({ order, was, now, less, back }) => [order.code, was, now, less, back])).toEqual([[b.code, 3000, 2000, 2000, 0], [c.code, 1000, 0, 2000, 0]]);
    expect(got[0].ask).toEqual({ lines: [{ itemId: "rice", qty: 2000 }], words: "", out: true });
    expect(without(waitFor([a, b, c], "rice"), "rice", 6000, drop, none, 9)).toEqual([]);
    // told again of the same, those changed by it hold what they got: nothing's left to do
    const after = [a, { ...b, lines: [line("rice", 2000, 2), line("egg", 500, 1)] }, { ...c, lines: [line("egg", 500, 1)] }];
    expect(without(waitFor(after, "rice"), "rice", 4000, drop, none, 9)).toEqual([]);
  });

  it("nobody who has it, or has called it off, waits for it", () => {
    const waiting = order([line("rice", 2000, 1)]);
    const meat = order([line("beef", 900, 2, "lb")]);
    const all = [order([line("rice", 2000, 1)], { status: "cancelled" }), order([line("rice", 2000, 1)], { pickedAt: 5 }), waiting, order([line("egg", 500, 1)]), meat, order([line("beef", 900, 2, "lb", { actual: 2100 })])];
    expect(waitFor(all, "rice")).toEqual([waiting]);
    expect(waitFor(all, "beef")).toEqual([meat]);
    expect(dayOf({ slotAt: Date.UTC(2026, 11, 27, 5) })).toBe("2026-12-26");
    expect(dayOf({ slotAt: null })).toBe("");
  });

  it("with nothing else in it, an order's called off; paid for, all of it is to be given back", () => {
    const only = order([line("rice", 2000, 2)], { paidAt: 5 });
    expect(without([only], "rice", 0, drop, none, 9)).toMatchObject([{ ask: null, less: 4000, back: 4000 }]);
    expect(without([only], "rice", 1000, drop, none, 9)).toMatchObject([{ now: 1000, ask: { lines: [{ qty: 1000 }] }, less: 2000, back: 2000 }]);
  });

  it("something else in its place, till that's gone too; what each of them said they'd like then comes first", () => {
    const two = (more: Partial<Order> = {}) => order([line("rice", 2000, 1), line("egg", 500, 1)], more);
    const goods = shelf({ id: "millet", price: 1500, left: 2000 });
    const all = [two(), two({ ifOut: "drop" }), two({ ifOut: "cancel" }), two({ ifOut: "swap" }), two()];
    const got = without(all, "rice", 0, { ...drop, put: "millet" }, goods, 9);
    expect(got.map(({ ask, less }) => [ask?.lines[0].put?.qty ?? (ask ? "off" : "gone"), less])).toEqual([[1000, 500], ["off", 2000], ["gone", 2500], [1000, 500], ["off", 2000]]);
    // (some of it is there: they didn't ask for that to be called off)
    expect(without([order([line("rice", 2000, 2), line("egg", 500, 1)], { ifOut: "cancel" })], "rice", 1000, drop, none, 9)[0].ask).not.toBeNull();
  });

  it("weighed: it's there for them or it isn't, and a smaller one after may still have it", () => {
    const [big, small] = [order([line("beef", 900, 5, "lb"), line("egg", 500, 1)]), order([line("beef", 900, 2, "lb"), line("egg", 500, 1)])];
    const got = without([big, small], "beef", 3000, drop, none, 9);
    expect(got.map(({ order, now }) => [order.code, now])).toEqual([[big.code, 0]]);
    expect(asMuch(line("beef", 900, 5, "lb"), { unit: "bag" }, 0, null)).toBe(1000);
    expect(asMuch(line("beef", 900, 5, "lb"), { unit: "lb" }, 0, 4000)).toBe(4000);
    expect(asMuch(line("rice", 2000, 3), { unit: "box" }, 1000, null)).toBe(2000);
  });
});
