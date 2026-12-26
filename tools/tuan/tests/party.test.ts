// 一起点 (T169): the rules of an order several people fill, and what each one's share of it comes to (src/engine/party.ts).
import { describe, expect, it } from "vitest";
import { lineAmount, MILLI } from "../src/engine/money";
import { hadOf, partyIn, partyState, partyUntil, PARTY_MS, PARTY_NAME, readPart, sharesOf, spread, wholeOf, withPart, type Had, type Part } from "../src/engine/party";
import { dueOf } from "../src/engine/summary";
import { taxesOf } from "../src/engine/tax";
import type { OrderLine } from "../src/engine/types";

const one = MILLI;
const line = (itemId: string, price: number, qty: number, more: Partial<OrderLine> = {}): OrderLine => ({ itemId, name: itemId, unit: "each", price, qty: qty * one, actual: null, ...more });
const had = (id: string, wants: Record<string, number>): Had => ({ id, name: id, lines: Object.entries(wants).map(([itemId, qty]) => ({ itemId, qty: qty * one })) });
const orderOf = (lines: OrderLine[], more: Partial<Parameters<typeof sharesOf>[0]> = {}): Parameters<typeof sharesOf>[0] => {
  const goods = lines.reduce((sum, one) => sum + lineAmount(one.price, one.qty), 0);
  return { lines, goods, fee: 0, off: 0, deals: [], final: null, refunded: 0, ...more };
};

describe("one's part, as a phone sends it", () => {
  it("has a name and what they'd like, the same thing twice added up", () => {
    expect(readPart({ name: "  小王  ", lines: [{ itemId: "cold", qty: 1000 }, { itemId: "cold", qty: 2000 }, { itemId: "buns", qty: 500 }] })).toEqual({
      ok: true, name: "小王", lines: [{ itemId: "cold", qty: 3000 }, { itemId: "buns", qty: 500 }],
    });
    expect(readPart({ name: "A name longer than the page has room for", lines: [] })).toMatchObject({ ok: true, name: "A name longer th".slice(0, PARTY_NAME).trim(), lines: [] });
  });

  it("is turned back with no name, a link for one, or amounts no page sends", () => {
    expect(readPart({ name: " ", lines: [] })).toEqual({ ok: false, error: "name" });
    expect(readPart({ name: "www.shop.com", lines: [] })).toEqual({ ok: false, error: "name" });
    expect(readPart({ name: "小王" })).toEqual({ ok: false, error: "bad" });
    expect(readPart(null)).toEqual({ ok: false, error: "bad" });
    expect(readPart({ name: "小王", lines: [null] })).toEqual({ ok: false, error: "bad" });
    expect(readPart({ name: "小王", lines: [{ itemId: "../x", qty: 1000 }] })).toEqual({ ok: false, error: "bad" });
    for (const qty of [0, -1000, 1.5, "1000", 99_001]) expect(readPart({ name: "小王", lines: [{ itemId: "cold", qty }] })).toEqual({ ok: false, error: "qty" });
    expect(readPart({ name: "小王", lines: Array.from({ length: 61 }, (_, n) => ({ itemId: `item${n}`, qty: 1000 })) })).toEqual({ ok: false, error: "lines" });
  });
});

describe("the parts of one", () => {
  const start: Part[] = [{ who: "k1", ...had("a", { cold: 1 }) }];
  it("come in, change, and go when there's nothing in them; whoever started it stays", () => {
    const two = withPart(start, { who: "k2", ...had("b", { cold: 2, buns: 1 }) });
    expect(two.map(({ name }) => name)).toEqual(["a", "b"]);
    expect(wholeOf(two)).toEqual([{ itemId: "cold", qty: 3000 }, { itemId: "buns", qty: 1000 }]);
    const renamed = withPart(two, { who: "k2", id: "other", name: "小李", lines: [{ itemId: "buns", qty: 1000 }] });
    expect(renamed[1]).toEqual({ who: "k2", id: "b", name: "小李", lines: [{ itemId: "buns", qty: 1000 }] });
    expect(withPart(two, { who: "k2", id: "b", name: "b", lines: [] })).toEqual(start);
    expect(withPart(two, { who: "k1", id: "a", name: "a", lines: [] })[0]).toEqual({ who: "k1", id: "a", name: "a", lines: [] });
    expect(withPart(two, { who: "k3", id: "c", name: "c", lines: [] })).toEqual(two);
  });

  it("can be put in till the group buy closes, or for three days at a shop, unless it's called off or ordered", () => {
    expect(partyUntil(1000, 5000)).toBe(5000);
    expect(partyUntil(1000, null)).toBe(1000 + PARTY_MS);
    const none = { orderCode: null, overAt: null };
    expect(partyState(none, 5000, 4999)).toBe("open");
    expect(partyState(none, 5000, 5000)).toBe("over");
    expect(partyState({ ...none, overAt: 2000 }, 5000, 3000)).toBe("over");
    expect(partyState({ orderCode: "ABCDEF", overAt: null }, 5000, 9000)).toBe("ordered");
  });

  it("are read back from an order, or not at all", () => {
    const kept = { token: "t", parts: [had("a", { cold: 1 })] };
    expect(partyIn(JSON.stringify(kept))).toEqual(kept);
    for (const bad of [null, "", "{", "{}", '{"token":"t","parts":[]}']) expect(partyIn(bad)).toBeNull();
  });
});

describe("shared out", () => {
  it("to the cent", () => {
    expect(spread(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(spread(500, [1, 1, 0, 1])).toEqual([167, 167, 0, 166]);
    expect(spread(5, [2000, 1000])).toEqual([3, 2]);
    expect(spread(7, [0, 0])).toEqual([7, 0]);
    expect(spread(-7, [1, 1])).toEqual([-4, -3]);
    expect(spread(0, [1, 2])).toEqual([0, 0]);
  });

  it("everybody has what they asked for; more than that is its buyer's, and its buyer goes without first", () => {
    const parts = [had("me", { cold: 2 }), had("li", { cold: 1, buns: 2 }), had("amy", { cold: 1 })];
    const qtys = (lines: OrderLine[]) => hadOf(lines, parts).map((theirs) => Object.fromEntries(theirs.map(({ itemId, qty }) => [itemId, qty / one])));
    expect(qtys([line("cold", 900, 4), line("buns", 750, 2)])).toEqual([{ cold: 2 }, { cold: 1, buns: 2 }, { cold: 1 }]);
    expect(qtys([line("cold", 900, 5), line("buns", 750, 2), line("tea", 300, 1)])).toEqual([{ cold: 3, tea: 1 }, { cold: 1, buns: 2 }, { cold: 1 }]);
    expect(qtys([line("cold", 900, 2), line("buns", 750, 1)])).toEqual([{}, { cold: 1, buns: 1 }, { cold: 1 }]);
    expect(qtys([line("cold", 900, 1)])).toEqual([{}, { cold: 1 }, {}]);
  });

  it("delivery evenly, what came off and the tip by how much they had, the tax on what was taxed", () => {
    const parts = [had("me", { cold: 2 }), had("li", { buns: 2 }), had("amy", { cake: 1 })];
    // $18, $15 and $27 of goods: $6 off all of it, $5 of delivery, $1.35 of tax on the cake alone, a $6 tip
    const order = orderOf([line("cold", 900, 2), line("buns", 750, 2), line("cake", 2700, 1, { taxed: 1 })], {
      fee: 500, off: 600, deals: [{ kind: "spend", name: "", cents: 600 }], gst: 135, pst: 0, tip: 600,
    });
    const shares = sharesOf(order, parts);
    expect(shares.map(({ goods, off, fee, tax, tip, back, total }) => [goods, off, fee, tax, tip, back, total])).toEqual([
      [1800, 180, 167, 0, 180, 0, 1967],
      [1500, 150, 167, 0, 150, 0, 1667],
      [2700, 270, 166, 135, 270, 0, 3001],
    ]);
    expect(shares.reduce((sum, { total }) => sum + total, 0)).toBe(dueOf(order));
  });

  it("the second one at half price takes off for those who had one; somebody who took nothing pays nothing", () => {
    const parts = [had("me", {}), had("li", { buns: 1, cold: 1 }), had("amy", { buns: 1 })];
    const order = orderOf([line("buns", 1000, 2), line("cold", 900, 1)], { fee: 600, off: 500, deals: [{ kind: "multi", name: "buns", cents: 500 }] });
    expect(sharesOf(order, parts).map(({ off, fee, total }) => [off, fee, total])).toEqual([[0, 0, 0], [250, 300, 1950], [250, 300, 1050]]);
  });

  it("always adds up to what the order comes to, whatever is in it", () => {
    let seed = 20261225;
    const dice = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), Math.floor((seed / 2147483648) * n));
    for (let round = 0; round < 3000; round++) {
      const goods = Array.from({ length: 1 + dice(5) }, (_, n) => ({ id: `item${n}`, price: 50 + dice(4000), taxed: dice(4) }));
      const parts = Array.from({ length: 1 + dice(6) }, (_, n) => had(`p${n}`, Object.fromEntries(goods.filter(() => dice(2)).map(({ id }) => [id, 1 + dice(4)]))));
      const whole = new Map(wholeOf(parts).map(({ itemId, qty }) => [itemId, qty]));
      if (!whole.size) continue;
      // (sometimes changed since, sometimes weighed)
      const lines = goods.flatMap(({ id, price, taxed }) => {
        const qty = (whole.get(id) ?? 0) + (dice(8) ? 0 : (dice(3) - 1) * one);
        return qty > 0 ? [{ ...line(id, price, qty / one, { taxed }), actual: dice(6) ? null : Math.max(1, qty + dice(900) - 450) }] : [];
      });
      if (!lines.length) continue;
      const amounts = lines.map(({ price, actual, qty }) => lineAmount(price, actual ?? qty));
      const sum = amounts.reduce((all, one) => all + one, 0);
      const multi = dice(3) ? [] : [{ kind: "multi" as const, name: lines[0].name, cents: Math.floor(amounts[0] / 4) }];
      const spend = dice(2) ? [] : [{ kind: "spend" as const, name: "", cents: Math.floor(sum / 10) }];
      const deals = [...multi, ...spend];
      const off = deals.reduce((all, { cents }) => all + cents, 0);
      const fee = dice(2) * dice(900);
      const taxes = taxesOf(lines.map(({ taxed }, n) => ({ amount: amounts[n], taxed: taxed ?? 0 })), off, fee, { gst: 500, pst: 700 });
      const order = { ...orderOf(lines, { fee, off, deals, ...taxes, final: dice(2) ? null : sum + fee, tip: dice(2) * Math.floor(sum / 7), refunded: dice(5) ? 0 : Math.floor(sum / 5) }) };
      const shares = sharesOf(order, parts);
      expect(shares.reduce((all, { total }) => all + total, 0)).toBe(dueOf(order));
      // (nobody owes less than nothing, and each one's own lines say what they come to; whatever's left over is no more than its buyer's)
      const theirs = hadOf(lines, parts);
      shares.forEach((share, n) => {
        expect(share.goods).toBe(theirs[n].reduce((all, { amount }) => all + amount, 0));
        if (n) expect(share.total).toBe(share.goods - share.off - share.back + share.fee + share.tax + share.tip);
        if (n) expect(share.total).toBeGreaterThanOrEqual(0);
        if (n && !share.goods) expect(share.total).toBe(0);
      });
    }
  });
});
