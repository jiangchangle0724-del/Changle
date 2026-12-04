import { describe, expect, it } from "vitest";
import { readSlotPlan, slotDays, slotFor, slotOf, slotPlanIn, slotText, type SlotPlan } from "../src/engine/slots";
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
    expect(slotText(slot, "en")).toBe("Sat Dec 5, 11:00–11:30");
    // (a time that ends at midnight ends at 00:00)
    expect(slotText({ at: vancouverTime("2026-12-31", 23, 0), end: vancouverTime("2027-01-01", 0, 0) }, "en")).toBe("Thu Dec 31, 23:00–00:00");
    expect(slotOf({ slotAt: slot.at, slotEnd: slot.end })).toEqual(slot);
    expect(slotOf({ slotAt: null, slotEnd: null })).toBeNull();
    expect(slotOf({})).toBeNull();
  });
});
