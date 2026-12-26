// 商家后台 · 订单 (T81, src/engine/desk.ts): what each order needs next, in which order they're done,
// and how the list stands under its headings.
import { describe, expect, it } from "vitest";
import { deskCounts, deskFinds, deskGroups, deskOrder, partOf, stepOf, type DeskOrder } from "../src/engine/desk";
import type { BookedOrder } from "../src/engine/order";
import { vancouverTime } from "../src/engine/time";
import { sampleBook } from "./sample";

const now = vancouverTime("2026-12-21", 15);
const MIN = 60_000;
const HOUR = 60 * MIN;
let n = 0;
const order = (more: Partial<DeskOrder> = {}): DeskOrder => ({
  code: `A${++n}`, offerId: "offer1", seq: n, rev: 1, name: "王小美", tail: "0134", how: "pickup", post: false, place: "列治文", hours: "周五 16:00–18:00", slotAt: null, slotEnd: null,
  status: "confirmed", createdAt: now - HOUR, due: 4500, weigh: false, recheck: false, paidAt: null, pickedAt: null, hereAt: null, issue: false, lines: [{ name: "韭菜鸡蛋水饺", unit: "bag", qty: 2000 }], ...more,
});

describe("what an order needs next", () => {
  it("is confirmed, weighed, paid, then handed over", () => {
    expect(stepOf(order({ status: "new" }))).toBe("confirm");
    expect(stepOf(order({ status: "new", weigh: true, paidAt: now }))).toBe("confirm");
    expect(stepOf(order({ weigh: true }))).toBe("weigh");
    expect(stepOf(order())).toBe("paid");
    // (handed over first, paid for later: still to be paid)
    expect(stepOf(order({ pickedAt: now }))).toBe("paid");
    expect(stepOf(order({ paidAt: now }))).toBe("hand");
    expect(stepOf(order({ paidAt: now, pickedAt: now }))).toBeNull();
    expect(stepOf(order({ status: "cancelled" }))).toBeNull();
  });

  it("stands with the most pressing first: someone waiting, a problem, to confirm, to weigh, today's, unpaid, later", () => {
    const today = { slotAt: now + HOUR, slotEnd: now + 2 * HOUR };
    const list = [
      order({ code: "later", paidAt: now }),
      order({ code: "unpaid2", createdAt: now - HOUR }),
      order({ code: "unpaid1", createdAt: now - 9 * HOUR }),
      order({ code: "today2", ...today, slotAt: now + 3 * HOUR }),
      order({ code: "today1", ...today, paidAt: now }),
      order({ code: "yesterday", slotAt: now - 20 * HOUR, slotEnd: now - 18 * HOUR, paidAt: now }),
      order({ code: "tomorrow", slotAt: now + 20 * HOUR, slotEnd: now + 22 * HOUR, paidAt: now }),
      order({ code: "weigh", weigh: true, ...today }),
      order({ code: "new", status: "new", ...today }),
      order({ code: "issue", issue: true, paidAt: now, pickedAt: now }),
      order({ code: "here2", hereAt: now - 2 * MIN, status: "new" }),
      order({ code: "here1", hereAt: now - 9 * MIN }),
      order({ code: "done", paidAt: now, pickedAt: now }),
      order({ code: "gone", status: "cancelled" }),
    ];
    expect(deskGroups(list, "do", now).map((group) => [group.part, ...group.orders.map((one) => one.code)])).toEqual([
      ["here", "here1", "here2"],
      ["issue", "issue"],
      ["confirm", "new"],
      ["weigh", "weigh"],
      ["today", "yesterday", "today1", "today2"],
      ["paid", "unpaid1", "unpaid2"],
      ["later", "tomorrow", "later"],
    ]);
    // the numbers are the cards behind them, and count as 今天's tiles do
    expect(deskCounts(list, now)).toEqual({ do: 12, confirm: 2, pay: 7, hand: 11, all: 14 });
    expect(partOf(list[12], now)).toBeNull();
  });
});

describe("the list under its headings", () => {
  it("to hand over: a place and a time at a time, the soonest first; those with none in the shop's words", () => {
    const four = { slotAt: now + 25 * HOUR, slotEnd: now + 27 * HOUR };
    const groups = deskGroups([
      order({ code: "a" }),
      order({ code: "b", ...four }),
      order({ code: "c", place: "本拿比", ...four }),
      order({ code: "d", ...four, paidAt: now }),
      order({ code: "e", how: "delivery", place: "温西", hours: "晚上送" }),
      order({ code: "f", pickedAt: now }),
    ], "hand", now);
    expect(groups.map((group) => [group.place?.name, group.place?.slot?.at ?? group.place?.hours, ...group.orders.map((one) => one.code)])).toEqual([
      ["列治文", four.slotAt, "b", "d"],
      ["本拿比", four.slotAt, "c"],
      ["列治文", "周五 16:00–18:00", "a"],
      ["温西", "晚上送", "e"],
    ]);
    expect(new Set(groups.map((group) => group.key)).size).toBe(4);
  });

  it("all of them: a day at a time, the newest first, cancelled ones too", () => {
    const groups = deskGroups([order({ code: "a", createdAt: now - 30 * HOUR }), order({ code: "b" }), order({ code: "c", status: "cancelled", createdAt: now - MIN })], "all", now);
    expect(groups.map((group) => [group.day, ...group.orders.map((one) => one.code)])).toEqual([["2026-12-21", "c", "b"], ["2026-12-20", "a"]]);
    expect(deskGroups([], "pay", now)).toEqual([]);
  });

  it("finds a name, the end of a number, a code, a place in the list, a good", () => {
    const one = order({ code: "K7M2QX", seq: 12, name: "Emily Chen", tail: "0187", lines: [{ name: "鲜虾水饺", unit: "bag", qty: 1000 }] });
    for (const typed of ["", "  ", "emily", "CHEN", "0187", "604-555-0187", "k7m2", "#12", "12", "虾", "列治文"]) expect(deskFinds(one, typed), typed).toBe(true);
    for (const typed of ["#1", "王", "0188", "13", "604-555-0188"]) expect(deskFinds(one, typed), typed).toBe(false);
  });
});

describe("an order as the list has it", () => {
  it("keeps where it goes and what it comes to, and only the end of its number", () => {
    const book = sampleBook(now);
    const full: BookedOrder = {
      code: "K7M2QX", offerId: book.offer.id, seq: 3, name: "王阿姨", phone: "6045550134", wechat: "aunt-wang", how: "pickup", pickupId: "p1", ruleId: null, address: "", note: "门铃坏了", status: "new", paidAt: null, pickedAt: null, track: "",
      goods: 5000, fee: 0, final: 5000, refunded: 0, off: 500, deals: [], dealCode: "", pieces: 2, rev: 4, createdAt: now, updatedAt: now, lines: [{ itemId: "i1", name: "土鸡蛋", unit: "box", price: 2500, qty: 2000, actual: null }], slotAt: now + HOUR, slotEnd: now + 2 * HOUR,
    };
    const got = deskOrder(full, { name: "王阿姨", note: "门铃坏了" }, true, { name: "西区", hours: "周六" });
    expect(got).toEqual({ code: "K7M2QX", offerId: book.offer.id, seq: 3, rev: 4, name: "王阿姨", tail: "0134", how: "pickup", post: false, place: "西区", hours: "周六", slotAt: now + HOUR, slotEnd: now + 2 * HOUR, status: "new", createdAt: now, due: 4500, weigh: false, recheck: false, paidAt: null, pickedAt: null, hereAt: null, issue: true, note: "门铃坏了", lines: [{ name: "土鸡蛋", unit: "box", qty: 2000 }] });
    expect(JSON.stringify(got)).not.toMatch(/6045550134|aunt-wang/);
    // (the place kept with it wins over what its group buy says now)
    expect(deskOrder({ ...full, point: { id: "p1", name: "老地方", address: "1 Main St", hours: "周日" } }, { name: "", note: "" }, false, { name: "西区", hours: "周六" })).toMatchObject({ name: "", place: "老地方", hours: "周日" });
  });
});
