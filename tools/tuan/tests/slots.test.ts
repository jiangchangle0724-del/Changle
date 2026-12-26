import { describe, expect, it } from "vitest";
import { isStretch, nextSlot, oneADay, readSlotPlan, slotDays, slotFor, slotGroups, slotOf, type SlotPlan, slotPlanIn, slotText, spanOf, timeText } from "../src/engine/slots";
import { vancouverTime } from "../src/engine/time";

// Friday 4 December 2026, 9:20 in the morning in Vancouver
const NOW = vancouverTime("2026-12-04", 9, 20);
const PLAN: SlotPlan = { days: [5, 6], from: 11 * 60, to: 13 * 60, length: 30, cap: 2, lead: 120, ahead: 7 };
const at = (day: string, hour: number, minute = 0) => vancouverTime(day, hour, minute);

describe("预约时间", () => {
  it("reads a merchant's plan: days of the week, hours on the quarter, a length from the list, how many a time takes, how soon, how far ahead", () => {
    expect(readSlotPlan({ ...PLAN, days: [6, 5, 6] })).toEqual(PLAN);
    expect(readSlotPlan(null)).toBeNull();
    expect(readSlotPlan("")).toBeNull();
    for (const bad of [{ ...PLAN, days: [] }, { ...PLAN, days: [7] }, { ...PLAN, length: 45 }, { ...PLAN, from: 11 * 60 + 5 }, { ...PLAN, to: 11 * 60 + 15 }, { ...PLAN, cap: 100 }, { ...PLAN, lead: -1 }, { ...PLAN, ahead: 0 }, { ...PLAN, ahead: 15 }, "every day", [1]]) expect(readSlotPlan(bad)).toBe("bad");
    expect(slotPlanIn(JSON.stringify(PLAN))).toEqual(PLAN);
    expect(slotPlanIn("")).toBeNull();
    expect(slotPlanIn("{")).toBeNull();
  });

  it("may be one time a day, from its first hour to its last: the day is all there is to pick, and today's can be booked while there's time to come", () => {
    const whole: SlotPlan = { ...PLAN, from: 14 * 60, to: 18 * 60, length: 240, cap: 3 };
    expect(readSlotPlan(whole)).toEqual(whole);
    expect([oneADay(whole), oneADay(PLAN), readSlotPlan({ ...whole, length: 180 }), readSlotPlan({ ...whole, length: 0 })]).toEqual([true, false, "bad", "bad"]);
    const days = (now: number, taken = new Map<number, number>()) => slotDays(whole, now, taken);
    expect(days(NOW).map(({ day, slots }) => [day, slots.length])).toEqual([["2026-12-04", 1], ["2026-12-05", 1]]);
    expect(days(NOW)[0].slots[0]).toEqual({ at: at("2026-12-04", 14), end: at("2026-12-04", 18), full: false });
    expect([isStretch(days(NOW)[0].slots[0]), isStretch({ at: 0, end: 120 * 60_000 })]).toEqual([true, false]);
    // two hours' notice: at twenty past two they can come from half past four; past four there's too little of it left
    expect(days(at("2026-12-04", 14, 20))[0].slots[0]).toMatchObject({ at: at("2026-12-04", 14), from: at("2026-12-04", 16, 30) });
    expect(slotFor(whole, at("2026-12-04", 14), at("2026-12-04", 14, 20), new Map())).toEqual({ at: at("2026-12-04", 14), end: at("2026-12-04", 18) });
    expect(days(at("2026-12-04", 15, 59)).map(({ day }) => day)).toEqual(["2026-12-04", "2026-12-05"]);
    expect(days(at("2026-12-04", 16)).map(({ day }) => day)).toEqual(["2026-12-05"]);
    // so many orders a day
    expect(slotFor(whole, at("2026-12-05", 14), NOW, new Map([[at("2026-12-05", 14), 3]]))).toBe("slotfull");
    // (a plan with times in it is as it was: one that has begun is gone)
    expect(slotDays(PLAN, at("2026-12-04", 9, 31), new Map())[0].slots[0].at).toBe(at("2026-12-04", 12));
  });

  it("lists the times that can be booked now: its days for a week, two hours from now at the soonest, full ones said so", () => {
    const days = slotDays(PLAN, NOW, new Map([[at("2026-12-05", 11), 2]]));
    // (today, Friday: 11:00 is under two hours away; 11:30 on. Saturday: all four, the first full. A week is today and six more: not next Friday.)
    expect(days.map((day) => [day.day, day.slots.length])).toEqual([
      ["2026-12-04", 3],
      ["2026-12-05", 4],
    ]);
    expect(slotDays({ ...PLAN, ahead: 8 }, NOW, new Map()).map((day) => day.day)).toEqual(["2026-12-04", "2026-12-05", "2026-12-11"]);
    expect(days[0].slots[0]).toEqual({ at: at("2026-12-04", 11, 30), end: at("2026-12-04", 12), full: false });
    expect(days[1].slots.map((slot) => slot.full)).toEqual([true, false, false, false]);
    // (no limit: never full)
    expect(slotDays({ ...PLAN, cap: 0 }, NOW, new Map([[at("2026-12-05", 11), 50]]))[1].slots[0].full).toBe(false);
  });

  it("takes a time the plan has now and that isn't full; an order being changed keeps its own", () => {
    const taken = new Map([[at("2026-12-05", 11), 2]]);
    expect(slotFor(PLAN, at("2026-12-05", 11, 30), NOW, taken)).toEqual({ at: at("2026-12-05", 11, 30), end: at("2026-12-05", 12) });
    expect(slotFor(PLAN, at("2026-12-05", 11), NOW, taken)).toBe("slotfull");
    expect(slotFor(PLAN, at("2026-12-04", 11), NOW, taken)).toBe("slot");
    expect(slotFor(PLAN, at("2026-12-06", 11), NOW, taken)).toBe("slot");
    expect(slotFor(PLAN, "soon", NOW, taken)).toBe("slot");
    expect(slotFor(PLAN, at("2026-12-04", 11), NOW, taken, at("2026-12-04", 11))).toEqual({ at: at("2026-12-04", 11), end: at("2026-12-04", 11, 30) });
  });

  it("says a booked time the same way everywhere: its date, weekday and hours on Vancouver's clock", () => {
    const slot = { at: vancouverTime("2026-12-05", 11, 0), end: vancouverTime("2026-12-05", 11, 30) };
    expect(slotText(slot, "zh")).toBe("12月5日 周六 11:00–11:30");
    expect(slotText(slot, "en")).toBe("Sat Dec 5, 11–11:30 am");
    // (a time that ends at midnight ends at 00:00)
    const last = { at: vancouverTime("2026-12-31", 23, 0), end: vancouverTime("2027-01-01", 0, 0) };
    expect([slotText(last, "zh"), slotText(last, "en")]).toEqual(["12月31日 周四 23:00–00:00", "Thu Dec 31, 11 pm–12 am"]);
    expect(slotOf({ slotAt: slot.at, slotEnd: slot.end })).toEqual(slot);
    expect(slotOf({ slotAt: null, slotEnd: null })).toBeNull();
    expect(slotOf({})).toBeNull();
  });

  it("writes a time of day as each language does", () => {
    const en = (hour: number, minute = 0, whole = false) => timeText(hour, minute, "en", whole);
    expect([en(0), en(0, 5), en(9), en(11, 30), en(12), en(12, 15), en(20), en(23, 59)]).toEqual(["12 am", "12:05 am", "9 am", "11:30 am", "12 pm", "12:15 pm", "8 pm", "11:59 pm"]);
    // (a clock on a wall keeps its minutes)
    expect(en(20, 0, true)).toBe("8:00 pm");
    expect([timeText(0, 5, "zh"), timeText(20, 0, "zh"), timeText(20, 0, "zh", true)]).toEqual(["00:05", "20:00", "20:00"]);
    // from one to the other: the half of the day once, where it's the same one
    const span = (from: [number, number], to: [number, number], days = 0) => spanOf(vancouverTime("2026-12-05", ...from), vancouverTime(`2026-12-0${5 + days}`, ...to), "en");
    expect([span([14, 0], [16, 30]), span([11, 0], [13, 0]), span([11, 30], [12, 0]), span([9, 15], [9, 45])]).toEqual(["2–4:30 pm", "11 am–1 pm", "11:30 am–12 pm", "9:15–9:45 am"]);
    expect([span([22, 0], [2, 0], 1), span([10, 0], [10, 0], 1), span([12, 0], [23, 30])]).toEqual(["10 pm–2 am", "10 am–10 am", "12–11:30 pm"]);
  });

  it("puts the merchant's orders under their times, soonest first, those with none last; and finds the next time with orders to hand over", () => {
    const at = (hour: number) => vancouverTime("2026-12-05", hour, 0);
    const one = (seq: number, hour: number | null, more: { status?: string; pickedAt?: number | null } = {}) => ({ seq, slotAt: hour === null ? null : at(hour), slotEnd: hour === null ? null : at(hour) + 3_600_000, status: "new", pickedAt: null, ...more });
    const orders = [one(1, 12), one(2, null), one(3, 11), one(4, 12), one(5, 11, { status: "cancelled" }), one(6, 13, { pickedAt: 1 })];
    expect(slotGroups(orders).map((group) => [group.slot?.at ?? null, group.orders.map((order) => order.seq)])).toEqual([
      [at(11), [3, 5]],
      [at(12), [1, 4]],
      [at(13), [6]],
      [null, [2]],
    ]);
    expect(slotGroups([])).toEqual([]);
    // the next time: not over, with something to hand over (a cancelled or handed over one doesn't count)
    expect(nextSlot(orders, at(10))).toEqual({ slot: { at: at(11), end: at(12) }, waiting: 1 });
    expect(nextSlot(orders, at(11) + 60_000)).toEqual({ slot: { at: at(11), end: at(12) }, waiting: 1 });
    expect(nextSlot(orders, at(12))).toEqual({ slot: { at: at(12), end: at(13) }, waiting: 2 });
    expect(nextSlot(orders, at(13))).toBeNull();
  });
});
