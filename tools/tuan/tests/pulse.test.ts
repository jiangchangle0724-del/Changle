import { describe, expect, it } from "vitest";
import { lowOf, PULSE_BEST, PULSE_LOW, pulseOf, pulseSince, type PulseOrder, type StockedGood } from "../src/engine/pulse";
import { vancouverTime } from "../src/engine/time";

const NOW = vancouverTime("2026-11-30", 20, 31);
const order = (day: string, hour: number, more: Partial<PulseOrder> = {}): PulseOrder => ({ status: "new", goods: 1000, fee: 0, final: null, off: 0, refunded: 0, paidAt: null, pickedAt: null, createdAt: vancouverTime(day, hour), ...more });

describe("a shop's pulse", () => {
  it("puts each order in its Vancouver day, the last seven days with today last, as the orders stand now", () => {
    const pulse = pulseOf(
      [
        order("2026-11-30", 0, { goods: 3800, fee: 500 }),
        // (weighed: what it came to)
        order("2026-11-30", 23, { goods: 2549, final: 2752 }),
        order("2026-11-24", 0, { goods: 1350 }),
        // (before the seven days: in what's waiting, not in the bars)
        order("2026-11-23", 23, { goods: 9900 }),
        order("2026-11-29", 12, { status: "cancelled", goods: 5000 }),
      ],
      [],
      NOW,
    );
    expect(pulse.days.map((day) => day.day)).toEqual(["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"]);
    expect(pulse.days.map((day) => [day.sales, day.orders])).toEqual([[1350, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [4300 + 2752, 2]]);
    expect(pulse.week).toEqual({ sales: 1350 + 4300 + 2752, orders: 3 });
  });

  it("退款入账: what was given back for a problem comes off that order's day, never below nothing", () => {
    const pulse = pulseOf([order("2026-11-30", 9, { goods: 3800, refunded: 1350 }), order("2026-11-30", 10, { goods: 2000, off: 500, refunded: 9900 }), order("2026-11-29", 9, { goods: 1000 })], [], NOW);
    expect(pulse.days.slice(-2).map((day) => [day.sales, day.orders])).toEqual([[1000, 1], [2450, 2]]);
    expect(pulse.week).toEqual({ sales: 3450, orders: 3 });
  });

  it("counts what's waiting among the orders that stand: to confirm, to be paid, to hand over", () => {
    const pulse = pulseOf(
      [
        order("2026-11-30", 9),
        order("2026-11-30", 10, { status: "confirmed", paidAt: NOW }),
        order("2026-11-20", 10, { status: "confirmed", paidAt: NOW, pickedAt: NOW }),
        order("2026-11-30", 11, { status: "cancelled" }),
      ],
      [],
      NOW,
    );
    expect(pulse.todo).toEqual({ confirm: 1, pay: 1, hand: 2 });
  });

  it(`keeps the ${PULSE_BEST} goods in the most orders, none in none`, () => {
    const best = [{ name: "燕麦牛奶皂", orders: 5 }, { name: "玫瑰冷制皂", orders: 3 }, { name: "四季礼盒", orders: 2 }, { name: "手工唇膏", orders: 1 }];
    expect(pulseOf([], best, NOW).best.map((good) => good.name)).toEqual(["燕麦牛奶皂", "玫瑰冷制皂", "四季礼盒"]);
    expect(pulseOf([], [{ name: "x", orders: 0 }], NOW).best).toEqual([]);
  });

  it("reads from the start of the window's first day on Vancouver's clock", () => {
    expect(pulseSince(NOW)).toBe(vancouverTime("2026-11-01", 0));
    // (a month's turn and a year's)
    expect(pulseSince(vancouverTime("2027-01-05", 1))).toBe(vancouverTime("2026-12-07", 0));
  });

  it(`lists goods running low, sold out first (the most waited for before the others), then the fewest steps left, ${PULSE_LOW} at most`, () => {
    const good = (name: string, stock: number, sold: number, more: Partial<StockedGood> = {}): StockedGood => ({ id: name, offerId: "shelf", waiting: 0, name, variant: "", unit: "each", stock, sold, least: 1000, step: 1000, ...more });
    expect(
      lowOf([
        good("三块", 10_000, 7000),
        good("卖完", 5000, 5000),
        good("还多", 10_000, 6000),
        // (by weight, in half pounds: a pound and a half is three steps)
        good("羊肉", 5000, 3500, { unit: "lb", step: 500, least: 1000 }),
        // (less left than an order takes: sold out)
        good("半磅", 5000, 4500, { unit: "lb", step: 500, least: 1000 }),
        good("项链", 3000, 2000, { variant: "45cm" }),
      ]).map(({ id: _id, offerId: _offerId, ...one }) => one),
    ).toEqual([
      { name: "卖完", unit: "each", left: 0, out: true, waiting: 0 },
      { name: "半磅", unit: "lb", left: 500, out: true, waiting: 0 },
      { name: "项链 · 45cm", unit: "each", left: 1000, out: false, waiting: 0 },
      { name: "三块", unit: "each", left: 3000, out: false, waiting: 0 },
      { name: "羊肉", unit: "lb", left: 1500, out: false, waiting: 0 },
    ]);
    // (到货告诉我: one people wait for comes before the others that are out)
    expect(lowOf([good("快没了", 5000, 4000, { waiting: 9 }), good("卖完", 5000, 5000), good("一个人等", 5000, 5000, { waiting: 1 }), good("三个人等", 5000, 5000, { waiting: 3 })]).map((one) => `${one.offerId}/${one.id} ${one.waiting}`)).toEqual(["shelf/三个人等 3", "shelf/一个人等 1", "shelf/卖完 0", "shelf/快没了 9"]);
    expect(lowOf(Array.from({ length: 8 }, (_, n) => good(`g${n}`, 1000, 1000)))).toHaveLength(PULSE_LOW);
  });
});
