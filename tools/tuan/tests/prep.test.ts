// 要备的货 (T152): what the orders still to be handed over need, a day at a time (src/engine/prep.ts). Made-up people only.
import { describe, expect, it } from "vitest";
import type { DeskOrder } from "../src/engine/desk";
import { prepBatches, prepOf, readiness } from "../src/engine/prep";
import { vancouverTime } from "../src/engine/time";

const NOW = vancouverTime("2026-12-25", 9);
const HOUR = 3_600_000;
let nth = 0;
const order = (more: Partial<DeskOrder> = {}): DeskOrder => ({ code: `A${++nth}`, offerId: "shelf", seq: nth, name: "王小美", tail: "0101", status: "confirmed", slotAt: null, slotEnd: null, pickedAt: null, paidAt: null, lines: [], ...more }) as DeskOrder;
const at = (day: string, hour = 11) => ({ slotAt: vancouverTime(day, hour), slotEnd: vancouverTime(day, hour) + HOUR / 2 });
const line = (name: string, qty: number, unit: DeskOrder["lines"][number]["unit"] = "bag", meal?: { name: string; qty: number }[]) => ({ name, unit, qty, ...(meal && { meal }) });

describe("what there is to get ready", () => {
  it("goes by the day it's booked for, then by list, and what nobody ticked off on its day comes last", () => {
    const orders = [
      order(at("2026-12-27")), order(at("2026-12-23")), order({ offerId: "sunday" }), order({ offerId: "sunday" }), order(), order(at("2026-12-25", 18)), order(at("2026-12-25", 8)),
      order({ ...at("2026-12-25"), status: "cancelled" }), order({ ...at("2026-12-25"), pickedAt: NOW }), order({ ...at("2026-12-26"), status: "new" }),
    ];
    // (a time today that has gone by is still today's)
    expect(prepBatches(orders, NOW).map(({ key, day, offerId, orders: its }) => [key, day ?? offerId ?? "", its.length])).toEqual([
      ["2026-12-25", "2026-12-25", 2], ["2026-12-26", "2026-12-26", 1], ["2026-12-27", "2026-12-27", 1], ["list:sunday", "sunday", 2], ["list:shelf", "shelf", 1], ["late", "", 1],
    ]);
    expect(prepBatches([], NOW)).toEqual([]);
  });

  it("adds every good up, with those in the 套餐, which are put together from them", () => {
    const pair = [{ name: "猪肉水饺", qty: 2 }, { name: "酸辣汤", qty: 1 }];
    const { things, meals, asked } = prepOf([
      order({ note: "少放点葱", lines: [line("猪肉水饺", 3000), line("两人套餐", 1000, "portion", pair)] }),
      order({ lines: [line("猪肉水饺", 1000), line("两人套餐", 2000, "portion", pair), line("牛腩", 1500, "lb")] }),
      order({ lines: [line("猪肉水饺", 1000, "box")] }),
    ]);
    expect(things.map(({ name, unit, qty, inMeals }) => [name, unit, qty, inMeals])).toEqual([["猪肉水饺", "bag", 10_000, 6000], ["酸辣汤", null, 3000, 3000], ["牛腩", "lb", 1500, 0], ["猪肉水饺", "box", 1000, 0]]);
    expect(meals).toEqual([{ name: "两人套餐", unit: "portion", qty: 3000, meal: pair }]);
    expect(asked.map((one) => one.note)).toEqual(["少放点葱"]);
    // (…sold by weight, a good can't be what a 套餐 counts)
    expect(prepOf([order({ lines: [line("牛腩", 1500, "lb"), line("火锅套餐", 1000, "portion", [{ name: "牛腩", qty: 1 }])] })]).things.map(({ unit, qty }) => [unit, qty])).toEqual([["lb", 1500], [null, 1000]]);
  });

  it("remembers how much of a thing was ready, so what's ordered after it shows", () => {
    const thing = { key: "猪肉水饺/bag", qty: 5000 };
    expect(readiness({}, thing)).toBeNull();
    expect(readiness({ [thing.key]: 5000 }, thing)).toEqual({ ready: true, more: 0 });
    expect(readiness({ [thing.key]: 3000 }, thing)).toEqual({ ready: false, more: 2000 });
    // (one called off since: still ready)
    expect(readiness({ [thing.key]: 6000 }, thing)).toEqual({ ready: true, more: 0 });
    expect(readiness({}, { key: "toString", qty: 1 })).toBeNull();
  });
});
