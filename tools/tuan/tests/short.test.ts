// 有一样没货了 (T198, src/engine/short.ts): what an order comes to once some of it isn't there: never more than before.
import { describe, expect, it } from "vitest";
import type { Applied } from "../src/engine/deals";
import { calledOff, readShort, shorten, shortIn, standsIn, type Shelf, type ShortAsk } from "../src/engine/short";
import { dueOf, owesBack } from "../src/engine/summary";
import type { Order, OrderLine, Unit } from "../src/engine/types";

const line = (itemId: string, name: string, price: number, qty: number, unit: Unit = "bag", more: Partial<OrderLine> = {}): OrderLine => ({ itemId, name, unit, price, qty: qty * 1000, actual: null, ...more });
const order = (lines: OrderLine[], more: Partial<Order> = {}): Order => {
  const goods = lines.reduce((sum, one) => sum + Math.round((one.price * one.qty) / 1000), 0);
  const fee = more.fee ?? 0;
  return {
    code: "ABC234", offerId: "offer", seq: 1, name: "王小美", phone: "6045550188", wechat: "", how: "pickup", pickupId: "p", ruleId: null, address: "", note: "", status: "confirmed", paidAt: null, pickedAt: null,
    track: "", goods, fee, final: lines.some((one) => ["lb", "kg"].includes(one.unit) && one.actual === null) ? null : goods + fee, refunded: 0, off: 0, deals: [], dealCode: "", pieces: 0, rev: 3, createdAt: 1, updatedAt: 1, lines, ...more,
  };
};
const shelf = (...goods: Shelf[]) => new Map(goods.map((good) => [good.id, good]));
const good = (id: string, name: string, price: number, unit: Unit = "bag", taxed = 0): Shelf => ({ id, name, variant: "", unit, price, ...(taxed ? { taxed } : {}) });
const ask = (...lines: ShortAsk["lines"]): ShortAsk => ({ lines, words: "", out: true });
const none = shelf();
const ok = (got: ReturnType<typeof shorten>) => {
  if (!got.ok) throw new Error(got.why);
  return got;
};
const deal = (more: Partial<Applied>): Applied => ({ kind: "spend", code: "", name: "", min: 0, off: 0, percent: 0, cents: 0, ...more });

describe("some of an order isn't there", () => {
  const two = order([line("a", "韭菜鸡蛋水饺", 2200, 2), line("b", "猪肉白菜水饺", 2400, 1)]);

  it("taken off whole, or some of it: the rest, what it comes to, and what the shelf holds less", () => {
    const off = ok(shorten(two, { ...ask({ itemId: "a", qty: 0 }), words: "今天的韭菜卖完了" }, none, 9));
    expect(off.lines.map(({ itemId, qty }) => [itemId, qty])).toEqual([["b", 1000]]);
    expect(off.sums).toMatchObject({ goods: 2400, final: 2400, off: 0, pieces: 1 });
    expect(off.shelf).toEqual([{ id: "a", sold: -2000 }]);
    expect(off.short).toEqual({ at: 9, words: "今天的韭菜卖完了", lines: [{ itemId: "a", name: "韭菜鸡蛋水饺", unit: "bag", was: 2000, now: 0 }], was: 6800, now: 2400 });
    const fewer = ok(shorten(two, ask({ itemId: "a", qty: 1000 }), none, 9));
    expect(fewer.sums).toMatchObject({ goods: 4600, final: 4600, pieces: 2 });
    expect(fewer.short.lines).toEqual([{ itemId: "a", name: "韭菜鸡蛋水饺", unit: "bag", was: 2000, now: 1000 }]);
  });

  it("nothing changed, nothing left, more than there was, or not this order's: said why", () => {
    const why = (...lines: ShortAsk["lines"]) => { const got = shorten(two, ask(...lines), none, 9); return got.ok ? "ok" : got.why; };
    expect(why({ itemId: "a", qty: 2000 })).toBe("none");
    expect(why({ itemId: "a", qty: 0 }, { itemId: "b", qty: 0 })).toBe("all");
    expect(why({ itemId: "a", qty: 3000 })).toBe("bad");
    expect(why({ itemId: "a", qty: 1500 })).toBe("bad");
    expect(why({ itemId: "z", qty: 0 })).toBe("bad");
  });

  it("what came off it stays theirs: 满减 whole, a share as a share, 第二件半价 as many as there are; delivery costs no more", () => {
    // $68 of goods, $5 off for $60 or more, delivery free from $60
    const spend = order(two.lines, { off: 500, deals: [deal({ min: 6000, off: 500, cents: 500 })], fee: 0, how: "delivery" });
    expect(ok(shorten(spend, ask({ itemId: "a", qty: 1000 }), none, 9)).sums).toMatchObject({ goods: 4600, off: 500, fee: 0, final: 4600 });
    // 10% off with a code
    const code = order(two.lines, { off: 680, deals: [deal({ kind: "code", code: "TEN", percent: 10, cents: 680 })] });
    expect(ok(shorten(code, ask({ itemId: "a", qty: 0 }), none, 9)).sums).toMatchObject({ off: 240 });
    // the second one at half its price: with one of them left there's no second one
    const half = order(two.lines, { off: 1100, deals: [deal({ kind: "multi", name: "韭菜鸡蛋水饺", min: 2, percent: 50, cents: 1100 })] });
    expect(ok(shorten(half, ask({ itemId: "b", qty: 0 }), none, 9)).sums).toMatchObject({ off: 1100 });
    const one = ok(shorten(half, ask({ itemId: "a", qty: 1000 }), none, 9));
    expect(one.sums).toMatchObject({ off: 0, deals: [] });
    expect(one.short.now).toBeLessThan(one.short.was);
    // more off than what's left: it's free, not owed
    const big = order(two.lines, { off: 3000, deals: [deal({ kind: "code", code: "BIG", off: 3000, cents: 3000 })] });
    expect(ok(shorten(big, ask({ itemId: "a", qty: 0 }), none, 9)).sums).toMatchObject({ goods: 2400, off: 2400 });
  });

  it("what's weighed is there or it isn't; without it nothing waits for the scale any more", () => {
    const meat = order([line("m", "牛腩", 1200, 2, "lb"), line("b", "猪肉白菜水饺", 2400, 1)]);
    expect(meat.final).toBeNull();
    expect(shorten(meat, ask({ itemId: "m", qty: 1000 }), none, 9)).toEqual({ ok: false, why: "bad" });
    expect(ok(shorten(meat, ask({ itemId: "m", qty: 0 }), none, 9)).sums).toMatchObject({ goods: 2400, final: 2400, pieces: 1 });
    // (on the scale already: the others keep what it said)
    const scaled = order([line("m", "牛腩", 1200, 2, "lb", { actual: 2300 }), line("b", "猪肉白菜水饺", 2400, 1)]);
    expect(ok(shorten(scaled, ask({ itemId: "b", qty: 0 }), none, 9)).lines).toEqual([{ ...scaled.lines[0] }]);
  });

  it("something else in its place: at its own price, never dearer than what it stands in for", () => {
    const with_ = (put: Shelf, qty: number, itemId = "a", left = 0) => shorten(two, ask({ itemId, qty: left, put: { itemId: put.id, qty: qty * 1000 } }), shelf(put, good("b", "猪肉白菜水饺", 2400)), 9);
    const cheaper = ok(with_(good("c", "三鲜水饺", 2000), 2));
    expect(cheaper.lines.at(-1)).toMatchObject({ itemId: "c", name: "三鲜水饺", price: 2000, qty: 2000 });
    expect(cheaper.short).toMatchObject({ was: 6800, now: 6400, lines: [{ was: 2000, now: 0, put: { itemId: "c", name: "三鲜水饺", unit: "bag", qty: 2000 } }] });
    expect(cheaper.shelf).toEqual([{ id: "a", sold: -2000 }, { id: "c", sold: 2000 }]);
    const dearer = ok(with_(good("c", "虾仁水饺", 3000), 2));
    expect(dearer.lines.at(-1)).toMatchObject({ price: 2200 });
    expect(dearer.short.now).toBe(6800);
    // one of the two is there, and one of something else goes with it
    expect(ok(with_(good("c", "虾仁水饺", 3000), 1, "a", 1000)).sums.goods).toBe(6800);
    // more of what's in it already, where that costs no more
    expect(ok(with_(good("b", "猪肉白菜水饺", 2400), 1)).lines).toEqual([{ ...two.lines[1], qty: 2000 }]);
    expect(with_(good("b", "猪肉白菜水饺", 2400), 2)).toEqual({ ok: false, why: "put" });
    // not itself, not something that isn't on the list, not something that's to be weighed in place of what isn't
    expect(shorten(two, ask({ itemId: "a", qty: 0, put: { itemId: "a", qty: 1000 } }), shelf(good("a", "韭菜鸡蛋水饺", 2200)), 9)).toEqual({ ok: false, why: "put" });
    expect(shorten(two, ask({ itemId: "a", qty: 0, put: { itemId: "z", qty: 1000 } }), none, 9)).toEqual({ ok: false, why: "put" });
    expect(with_(good("m", "牛腩", 1200, "lb"), 2)).toEqual({ ok: false, why: "put" });
    expect(standsIn({ itemId: "m", unit: "lb" }, { id: "n", unit: "lb" })).toBe(true);
  });

  it("taxes and the tip follow; what's put in is taxed where it should be, and it all still comes to no more", () => {
    const rates = { gst: 500, pst: 0 };
    const plain = order([line("a", "五常大米", 3000, 1), line("b", "猪肉白菜水饺", 2000, 1, "bag", { taxed: 1 })], { rates, gst: 100, pst: 0, tip: 500 });
    const off = ok(shorten(plain, ask({ itemId: "a", qty: 0 }), none, 9));
    expect(off.sums).toMatchObject({ goods: 2000, gst: 100, tip: 200 });
    const put = ok(shorten(plain, ask({ itemId: "a", qty: 0, put: { itemId: "c", qty: 1000 } }), shelf(good("c", "烤鸭", 3000, "bag", 1)), 9));
    expect(put.sums.gst).toBeGreaterThan(200);
    expect(dueOf({ ...put.sums, lines: put.lines, refunded: 0 })).toBeLessThanOrEqual(dueOf(plain));
    expect(dueOf({ ...put.sums, lines: put.lines, refunded: 0 })).toBeGreaterThan(dueOf(plain) - 100);
  });

  it("paid for already: what's too much is to be given back, till it is; changed again, they add up", () => {
    const paid = order(two.lines, { paidAt: 5 });
    const once = ok(shorten(paid, ask({ itemId: "a", qty: 1000 }), none, 9));
    expect(once.short.back).toBe(2200);
    const after = { ...paid, ...once.sums, lines: once.lines, short: once.short };
    expect(owesBack(after)).toBe(2200);
    const twice = ok(shorten(after, ask({ itemId: "a", qty: 0 }), none, 10));
    expect(twice.short).toMatchObject({ was: 6800, now: 2400, back: 4400 });
    expect(twice.short.lines).toHaveLength(2);
    expect(owesBack({ ...after, short: { ...once.short, backAt: 11 } })).toBe(0);
    expect(ok(shorten({ ...after, short: { ...once.short, backAt: 11 } }, ask({ itemId: "a", qty: 0 }), none, 12)).short.back).toBe(2200);
    // called off after that: all of it, with what was still to be
    expect(calledOff(after, 13)).toMatchObject({ at: 13, lines: once.short.lines, was: 6800, now: 0, back: 6800 });
    expect(calledOff({ ...after, short: { ...once.short, backAt: 11 } }, 13)!.back).toBe(4600);
    expect(calledOff(paid, 13)).toEqual({ at: 13, words: "", lines: [], was: 6800, now: 0, back: 6800 });
    expect(calledOff(order(two.lines), 13)).toBeNull();
    expect(shortIn(JSON.stringify(calledOff(paid, 13)))!.back).toBe(6800);
    // (not paid for: there's nothing to give back)
    expect(ok(shorten(two, ask({ itemId: "a", qty: 0 }), none, 9)).short.back).toBeUndefined();
  });

  it("as sent: whole amounts, each good once, a line of words; and as kept", () => {
    expect(readShort({ lines: [{ itemId: "a", qty: 0 }], words: " 卖完了 \n", out: true })).toEqual({ lines: [{ itemId: "a", qty: 0 }], words: "卖完了", out: true });
    expect(readShort({ lines: [{ itemId: "a", qty: 0, put: { itemId: "c", qty: 1000 } }] })).toEqual({ lines: [{ itemId: "a", qty: 0, put: { itemId: "c", qty: 1000 } }], words: "", out: false });
    for (const lines of [undefined, [], [{ itemId: "a" }], [{ itemId: "a", qty: 1.5 }], [{ itemId: "a", qty: -1 }], [{ itemId: "a", qty: 0 }, { itemId: "a", qty: 0 }], [{ itemId: "a", qty: 0, put: { itemId: "c", qty: 0 } }], [{ itemId: "a", qty: 0, put: "c" }]]) expect(readShort({ lines })).toBeNull();
    expect(shortIn(null)).toBeNull();
    expect(shortIn("{")).toBeNull();
    const { short } = ok(shorten(two, ask({ itemId: "a", qty: 0 }), none, 9));
    expect(shortIn(JSON.stringify(short))).toEqual(short);
  });
});
