// 在线预约 (T80): the rules (src/engine/booking.ts), then the Worker with a local D1: a hall's plan, its
// board, and people booking from their phones, two of them after the last table at once.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type BoardMoved, type BoardPage, type BookingPage, type BookingSetup, type BookPage, type HomePage, type Made, type MyBookingsPage, type MyHome, type PushState, type ShopPage } from "../src/api";
import { besides, billOf, bookingDays, bookingIcs, bookingPlanIn, bookingPrice, bookingRef, BOOKINGS_PER_PHONE, charged, dayNow, fitLabels, freeNow, freePlaces, heldBy, hoursOn, labelOf, lastEnd, lengthsOf, markOf, mindedOf, momentOf, moveBooking, openAt, piecesOf, priceAt, readBooking, readBookingPlan, readLabels, readMove, readOwnBooking, roomOf, sampleBookings, soonest, spareNow, startTimes, stretchOf, usualLength, type Booking, type BookingPlan, type Held } from "../src/engine/booking";
import { bookingNotice } from "../src/engine/notice";
import { bookingMessage, shopBookingMessage } from "../src/engine/push";
import { makeCode } from "../src/engine/ids";
import { clockOf } from "../src/engine/slots";
import { vancouverDay } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { sameAsCounted, talliesHold, triesAt } from "./holds";

const MIN = 60_000;
const HOUR = 60 * MIN;
/** A billiards hall: six pool tables and two snooker tables, open 11:00 to 02:00, Mondays closed. */
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 4, minutes: null },
    { id: "snooker", name: "斯诺克", note: "要穿软底鞋", count: 2, price: 2500, seats: 4, minutes: null },
  ],
  shared: 0,
  week: [{ from: 660, to: 1560 }, null, { from: 660, to: 1560 }, { from: 660, to: 1560 }, { from: 660, to: 1560 }, { from: 660, to: 1560 }, { from: 660, to: 1560 }],
  shut: [],
  step: 30,
  least: 60,
  most: 240,
  lead: 0,
  ahead: 14,
  hold: 15,
  gap: 0,
  ask: false,
  live: true,
  line: false,
  address: "8888 Example Rd, Richmond",
  note: "",
};
// Saturday, 26 December 2026
const SAT = "2026-12-26";
const at = (minutes: number, day = SAT) => momentOf(day, minutes);
const pool = HALL.kinds[0];
const snooker = HALL.kinds[1];
const two = roomOf(HALL, snooker);
const booking = (more: Partial<Booking> = {}): Booking => ({ code: "ABC234", shopId: "s", kind: "snooker", what: "斯诺克", price: 2500, whole: false, place: 1, at: at(19 * 60), end: at(21 * 60), loose: false, people: 2, name: "王小明", phone: "6045550101", note: "", status: "confirmed", source: "online", hereAt: null, doneAt: null, byShop: false, rev: 0, createdAt: 0, updatedAt: 0, ...more });

describe("the shop's own numbers for its tables (编号, T88)", () => {
  it("are read as somebody types them", () => {
    expect(readLabels("7 8 9")).toEqual(["7", "8", "9"]);
    expect(readLabels("7-10")).toEqual(["7", "8", "9", "10"]);
    expect(readLabels("７～９")).toEqual(["7", "8", "9"]);
    expect(readLabels("1 到 3")).toEqual(["1", "2", "3"]);
    expect(readLabels("A1-A3, B1-2")).toEqual(["A1", "A2", "A3", "B1", "B2"]);
    expect(readLabels("301、302，305；301")).toEqual(["301", "302", "305"]);
    expect(readLabels("01-03")).toEqual(["01", "02", "03"]);
    expect(readLabels("VIP1 B-1 大包")).toEqual(["VIP1", "B-1", "大包"]);
    expect(readLabels("  ")).toEqual([]);
    expect(readLabels("1-500")).toHaveLength(60);
  });

  it("go on by themselves when there are more, and are let go when there are fewer", () => {
    expect(fitLabels(["7", "8"], 4)).toEqual(["7", "8", "9", "10"]);
    expect(fitLabels(["A8", "A9"], 4)).toEqual(["A8", "A9", "A10", "A11"]);
    expect(fitLabels(["10", "9"], 3)).toEqual(["10", "9", "11"]);
    expect(fitLabels(["大", "小"], 3)).toEqual(["大", "小", "3"]);
    expect(fitLabels(["7", "8", "9"], 2)).toEqual(["7", "8"]);
    expect(fitLabels([], 3)).toEqual([]);
  });

  it("are kept with their kind, only where they aren't what they'd be anyway, and each is one table", () => {
    const kinds = (labels: unknown, count = 3) => {
      const read = readBookingPlan({ ...HALL, kinds: [{ ...HALL.kinds[0], count, labels }] });
      return typeof read === "string" ? read : read.kinds[0].labels;
    };
    expect(kinds(["7", "8", "9"])).toEqual(["7", "8", "9"]);
    expect(kinds(["7"])).toEqual(["7", "8", "9"]);
    expect(kinds(["1", "2", "3"])).toBeUndefined();
    expect(kinds([])).toBeUndefined();
    expect(kinds(undefined)).toBeUndefined();
    expect(kinds(["7", "7", "9"])).toBe("bad");
    expect(kinds(["7", "", "9"])).toBe("bad");
    expect(kinds("7 8 9")).toBe("bad");
    const plan = readBookingPlan({ ...HALL, kinds: [{ ...HALL.kinds[0], count: 3, labels: ["7", "8", "9"] }, { ...HALL.kinds[1] }] }) as BookingPlan;
    expect([1, 3, 4].map((place) => labelOf(plan, HALL.kinds[0].id, place))).toEqual(["7", "9", "4"]);
    expect(labelOf(plan, HALL.kinds[1].id, 2)).toBe("2");
    // (chairs every kind shares are counted)
    expect(labelOf({ ...plan, shared: 2 }, HALL.kinds[0].id, 1)).toBe("1");
  });
});

describe("a plan", () => {
  it("is kept as it was sent, and one that doesn't hold says why", () => {
    expect(readBookingPlan(HALL)).toEqual(HALL);
    expect(bookingPlanIn(JSON.stringify(HALL))).toEqual(HALL);
    expect(bookingPlanIn("")).toBeNull();
    expect(bookingPlanIn("{")).toBeNull();
    const but = (more: object) => readBookingPlan({ ...HALL, ...more });
    expect(but({ kinds: [] })).toBe("kinds");
    expect(but({ kinds: [{ ...pool, name: " " }] })).toBe("kindname");
    expect(but({ kinds: [{ ...pool, count: 0 }] })).toBe("count");
    expect(but({ kinds: [pool, pool] })).toBe("bad");
    expect(but({ kinds: [{ ...pool, minutes: 47 }] })).toBe("length");
    expect(but({ week: HALL.week.map(() => null) })).toBe("hours");
    expect(but({ week: [{ from: 660, to: 600 }, ...HALL.week.slice(1)] })).toBe("hours");
    // open past midnight into a morning that has already opened: one table would be two
    expect(but({ week: HALL.week.map(() => ({ from: 60, to: 1560 })) })).toBe("hours");
    expect(but({ least: 45 })).toBe("length");
    expect(but({ least: 240, most: 60 })).toBe("length");
    expect(but({ step: 20 })).toBe("bad");
    expect(but({ on: "yes" })).toBe("bad");
    expect(readBookingPlan(null)).toBe("bad");
  });
});

describe("days and hours", () => {
  it("counts the small hours to the evening before", () => {
    expect(hoursOn(HALL, SAT)).toEqual({ from: 660, to: 1560 });
    expect(hoursOn(HALL, "2026-12-28")).toBeNull();
    // 00:30 on Sunday is still Saturday night there, until 02:00
    expect(dayNow(HALL, at(24 * 60 + 30))).toBe(SAT);
    expect(dayNow(HALL, at(26 * 60))).toBe("2026-12-27");
    expect(openAt(HALL, at(24 * 60 + 30))).toEqual({ open: true, until: at(26 * 60) });
    expect(openAt(HALL, at(9 * 60))).toEqual({ open: false, next: at(11 * 60) });
    // Monday it's closed: the next is Tuesday at eleven
    expect(openAt(HALL, momentOf("2026-12-28", 12 * 60))).toEqual({ open: false, next: momentOf("2026-12-29", 660) });
    expect(openAt({ week: HALL.week.map(() => null), shut: [] }, at(0))).toEqual({ open: false, next: null });
    expect(stretchOf(HALL, SAT)).toEqual({ from: at(120), until: at(1560) });
  });

  it("lists the days that can be booked, a day it's shut marked", () => {
    const days = bookingDays({ ...HALL, shut: ["2026-12-27"] }, at(12 * 60));
    expect(days).toHaveLength(14);
    expect(days.slice(0, 4)).toEqual([{ day: SAT, open: true }, { day: "2026-12-27", open: false }, { day: "2026-12-28", open: false }, { day: "2026-12-29", open: true }]);
  });
});

describe("open round the clock", () => {
  const ALL = HALL.week.map(() => ({ from: 0, to: 1440 }));
  const NET: BookingPlan = { ...HALL, week: ALL };
  const now = at(12 * 60);
  it("takes a booking over midnight, and says it doesn't close", () => {
    const starts = (plan: BookingPlan) => startTimes(plan, pool, SAT, 120, [], now).map((one) => clockOf(one.at, "zh"));
    expect(starts(NET).slice(-3)).toEqual(["22:30", "23:00", "23:30"]);
    expect(lastEnd(NET, SAT)).toBe(2880);
    expect(openAt(NET, now)).toEqual({ open: true, until: momentOf("2027-01-02", 1440) });
    // the next day is a holiday, or begins at eleven: all out by midnight
    for (const plan of [{ ...NET, shut: ["2026-12-27"] }, { ...NET, week: ALL.map((day, n) => (n === 0 ? { from: 660, to: 1440 } : day)) }]) {
      expect(starts(plan).slice(-1)).toEqual(["22:00"]);
      expect(openAt(plan, now)).toEqual({ open: true, until: at(1440) });
    }
    // one that runs into the day is in the way of that day's first
    const over: Held = { kind: "snooker", place: 1, at: at(23 * 60), end: at(25 * 60) };
    const early = startTimes(NET, { ...snooker, count: 1 }, "2026-12-27", 60, [over], now);
    expect(early.slice(0, 3).map((one) => one.free)).toEqual([0, 0, 1]);
  });
  it("charges each side of midnight by its own day", () => {
    const kind = { ...pool, rates: [{ days: [0, 6], from: 0, to: 1440, price: 2200 }] };
    // Sunday 23:00 to Monday 01:00: the weekend's price, then the week's
    expect(piecesOf(kind, momentOf("2026-12-27", 23 * 60), 120, NET)).toEqual([
      { at: momentOf("2026-12-27", 23 * 60), minutes: 60, price: 2200 },
      { at: momentOf("2026-12-28", 0), minutes: 60, price: 1800 },
    ]);
    expect(piecesOf(kind, momentOf(SAT, 23 * 60), 120, NET)).toEqual([{ at: momentOf(SAT, 23 * 60), minutes: 120, price: 2200 }]);
  });
});

describe("what's free", () => {
  const now = at(12 * 60);
  it("is full only once every table of the kind is taken for some of the time", () => {
    const one: Held = { kind: "snooker", place: 1, at: at(19 * 60), end: at(21 * 60) };
    const next: Held = { kind: "snooker", place: 2, at: at(20 * 60), end: at(22 * 60) };
    expect(freePlaces(two, at(19 * 60), at(20 * 60), [one, next])).toEqual([2]);
    expect(freePlaces(two, at(19 * 60), at(21 * 60), [one, next])).toEqual([]);
    expect(freePlaces(two, at(21 * 60), at(22 * 60), [one, next])).toEqual([1]);
    // the one just before, so the other table keeps its longer stretch
    expect(freePlaces(two, at(22 * 60), at(23 * 60), [one, next])).toEqual([2, 1]);
    // a quarter of an hour to clear up between two
    expect(freePlaces(two, at(21 * 60), at(22 * 60), [one], 15)).toEqual([2]);
    const times = startTimes(HALL, snooker, SAT, 120, [one, next], now);
    const free = (minutes: number) => times.find((time) => time.at === at(minutes))?.free;
    expect(free(17 * 60)).toBe(2);
    expect(free(18 * 60)).toBe(1);
    expect(free(19 * 60)).toBe(0);
    expect(free(22 * 60)).toBe(2);
    // the last start leaves two hours before it closes at two
    expect(times[times.length - 1].at).toBe(at(24 * 60));
    expect(times[0].at).toBe(now);
  });

  it("says what's free now, a table in use past its time still in use", () => {
    const over = heldBy(booking({ status: "here", at: at(8 * 60), end: at(11 * 60), hereAt: at(11 * 60) }), now);
    expect(over).toEqual({ kind: "snooker", place: 1, at: at(8 * 60), end: now + 30 * MIN });
    expect(freeNow(HALL, [over!], now)).toEqual([{ kind: "pool", free: 6, count: 6 }, { kind: "snooker", free: 1, count: 2 }]);
    expect(freeNow(HALL, [], at(5 * 60))).toEqual([{ kind: "pool", free: 0, count: 6 }, { kind: "snooker", free: 0, count: 2 }]);
    for (const status of ["done", "noshow", "cancelled"] as const) expect(heldBy(booking({ status }), now)).toBeNull();
  });

  it("offers the next few times, and the lengths a kind may be", () => {
    expect(soonest(HALL, [], now, 2)).toEqual([{ at: now, kind: "pool", minutes: 120 }, { at: now + 30 * MIN, kind: "pool", minutes: 120 }]);
    expect(lengthsOf(HALL, pool)).toEqual([60, 90, 120, 150, 180, 210, 240]);
    expect(lengthsOf(HALL, { minutes: 90 })).toEqual([90]);
    expect(usualLength(HALL, pool)).toBe(120);
    expect(usualLength({ least: 30, most: 60, step: 30 }, pool)).toBe(60);
  });

  it("prices an hour by its length, and a set time as it is", () => {
    expect(bookingPrice(pool, now, 90, HALL)).toBe(2700);
    expect(bookingPrice({ price: 6800, minutes: 90 }, now, 90, HALL)).toBe(6800);
    expect(bookingPrice({ price: null }, now, 90, HALL)).toBeNull();
    expect(billOf(booking({ hereAt: at(19 * 60), status: "here" }), at(20 * 60 + 24), HALL)).toMatchObject({ minutes: 84, billed: 84, worked: 3500, amount: 3500 });
  });
});

describe("how time is charged for (计费规则, T89)", () => {
  const rule = { billStep: 30, billLeast: 60 };
  it("a step begun is a whole one, and there's a least", () => {
    expect([0, 1, 60, 61, 84, 90, 91].map((minutes) => charged(minutes, rule))).toEqual([0, 60, 60, 90, 90, 90, 120]);
    expect([0, 1, 84].map((minutes) => charged(minutes, {}))).toEqual([0, 1, 84]);
    expect([10, 40].map((minutes) => charged(minutes, { billLeast: 30 }))).toEqual([30, 40]);
    expect(bookingPrice(pool, at(19 * 60), 84, rule)).toBe(2700);
    // (a price for the whole of it is what it is)
    expect(bookingPrice({ price: 6800, minutes: 90 }, at(19 * 60), 20, rule)).toBe(6800);
    expect(billOf(booking({ status: "here", hereAt: at(19 * 60), whole: true, price: 6800 }), at(19 * 60 + 20), rule)).toMatchObject({ minutes: 20, billed: 20, pieces: [], amount: 6800 });
  });
  it("is settled when a table is closed: a rule changed later changes only what's still open", () => {
    const here = booking({ status: "here", hereAt: at(19 * 60) });
    const end = at(20 * 60 + 24);
    expect(billOf(here, end, rule)).toMatchObject({ minutes: 84, billed: 90, amount: 3750 });
    const change = moveBooking(here, { do: "done" }, { kind: "snooker", count: 2 }, [], end, rule);
    expect(change).toEqual({ status: "done", doneAt: end, billed: 90, amount: 3750 });
    const done = { ...here, ...(change as object) } as Booking;
    expect(billOf(done, end + HOUR, {})).toMatchObject({ minutes: 84, billed: 90, amount: 3750 });
    // one closed before there were rules went by the minute, whatever the rule is now
    expect(billOf({ ...done, billed: null, amount: null }, end, rule)).toMatchObject({ minutes: 84, billed: 84, amount: 3500 });
    // (one with no price comes to no sum; one for the whole of it to what it is)
    expect(moveBooking({ ...here, price: null }, { do: "done" }, { kind: "snooker", count: 2 }, [], end, rule)).toMatchObject({ billed: 90, amount: null });
    expect(moveBooking({ ...here, whole: true }, { do: "done" }, { kind: "snooker", count: 2 }, [], end, rule)).toMatchObject({ billed: 84, amount: 2500 });
  });
  it("what was really taken may be written in its place, once it's closed; opened again, it's forgotten", () => {
    const done = booking({ status: "done", hereAt: at(19 * 60), doneAt: at(20 * 60), billed: 60, amount: 2500 });
    const change = moveBooking(done, { do: "charge", amount: 2000 }, { kind: "snooker", count: 2 }, [], at(21 * 60), {});
    expect(change).toEqual({ amount: 2000 });
    expect(billOf({ ...done, amount: 2000 }, at(21 * 60), {})).toMatchObject({ worked: 2500, amount: 2000 });
    expect(moveBooking({ ...done, amount: 2000 }, { do: "back" }, { kind: "snooker", count: 2 }, [], at(21 * 60), {})).toMatchObject({ status: "here", amount: null });
    expect(moveBooking(booking({ status: "here", hereAt: at(19 * 60) }), { do: "charge", amount: 2000 }, { kind: "snooker", count: 2 }, [], at(21 * 60), {})).toBe("state");
    expect(readMove({ do: "charge", amount: 2000 })).toEqual({ do: "charge", amount: 2000 });
    expect(readMove({ do: "charge", amount: -1 })).toBeNull();
    expect(readMove({ do: "charge", amount: 20.5 })).toBeNull();
  });
  it("is in the plan only where it isn't by the minute", () => {
    const read = (more: object) => readBookingPlan({ ...HALL, ...more });
    expect(read({ billStep: 1, billLeast: 0 })).toEqual(HALL);
    expect(read(rule)).toEqual({ ...HALL, ...rule });
    expect(read({ billStep: 7 })).toBe("bad");
    expect(read({ billLeast: -30 })).toBe("bad");
    expect(read({ billStep: "30" })).toBe("bad");
  });
});

describe("what it costs at some times (分时段价格, T90)", () => {
  // weekdays till six $12, weekends $22, else $18
  const kind = { ...pool, rates: [{ days: [1, 2, 3, 4, 5], from: 0, to: 18 * 60, price: 1200 }, { days: [0, 6], from: 0, to: 36 * 60, price: 2200 }] };
  const on = (day: string, minutes: number) => momentOf(day, minutes);
  const [WED, SAT, SUN] = ["2026-12-23", "2026-12-26", "2026-12-27"];
  it("goes by the clock and the day of the week, an evening's hours after midnight still the evening's", () => {
    expect(priceAt(kind, on(WED, 14 * 60), HALL)).toBe(1200);
    expect(priceAt(kind, on(WED, 18 * 60), HALL)).toBe(1800);
    expect(priceAt(kind, on(SAT, 14 * 60), HALL)).toBe(2200);
    // one in the morning on Monday is Sunday's evening: the hall's open till two
    expect(priceAt(kind, on(SUN, 25 * 60), HALL)).toBe(2200);
    expect(priceAt({ price: null, rates: kind.rates }, on(WED, 14 * 60), HALL)).toBeNull();
    // (the first that fits counts)
    expect(priceAt({ ...kind, rates: [{ days: [6], from: 0, to: 15 * 60, price: 900 }, ...kind.rates] }, on(SAT, 14 * 60), HALL)).toBe(900);
  });
  it("a stay over two of them is charged each for its own, rounded up at the price it ends in", () => {
    expect(piecesOf(kind, on(WED, 17 * 60), 150, HALL)).toEqual([
      { at: on(WED, 17 * 60), minutes: 60, price: 1200 },
      { at: on(WED, 18 * 60), minutes: 90, price: 1800 },
    ]);
    expect(bookingPrice(kind, on(WED, 17 * 60), 150, HALL)).toBe(1200 + 2700);
    // from 17:20, 84 minutes, by the half hour: 40 at $12, 50 at $18
    const here = booking({ kind: "pool", price: 1800, rates: kind.rates, status: "here", hereAt: on(WED, 17 * 60 + 20) });
    const bill = billOf(here, on(WED, 17 * 60 + 20 + 84), { ...HALL, billStep: 30 });
    expect(bill).toMatchObject({ minutes: 84, billed: 90, amount: 800 + 1500 });
    expect(bill.pieces.map((one) => one.minutes)).toEqual([40, 50]);
    // (one that begins before midnight and goes on past closing stays with its evening)
    expect(piecesOf(kind, on(SUN, 23 * 60), 240, HALL)).toHaveLength(1);
  });
  it("one with a set price has the price of when it begins", () => {
    const party = { price: 20000, minutes: 180, rates: [{ days: [0, 6], from: 0, to: 36 * 60, price: 28000 }] };
    expect(bookingPrice(party, on(SAT, 17 * 60), 180, HALL)).toBe(28000);
    expect(bookingPrice(party, on(WED, 17 * 60), 180, HALL)).toBe(20000);
    expect(billOf(booking({ whole: true, price: 20000, rates: party.rates, at: on(SAT, 17 * 60), hereAt: on(SAT, 17 * 60 + 5), status: "here" }), on(SAT, 18 * 60), HALL)).toMatchObject({ minutes: 55, amount: 28000 });
  });
  it("is kept with its kind where it holds", () => {
    const read = (rates: unknown, more: object = {}) => {
      const plan = readBookingPlan({ ...HALL, kinds: [{ ...pool, rates, ...more }] });
      return typeof plan === "string" ? plan : plan.kinds[0].rates;
    };
    expect(read(kind.rates)).toEqual(kind.rates);
    expect(read([{ days: [5, 1, 1], from: 0, to: 60, price: 0 }])).toEqual([{ days: [1, 5], from: 0, to: 60, price: 0 }]);
    expect(read([])).toBeUndefined();
    expect(read(undefined)).toBeUndefined();
    // (nothing to be different from)
    expect(read(kind.rates, { price: null })).toBeUndefined();
    for (const wrong of [{ days: [] }, { days: [7] }, { from: 100 }, { from: 600, to: 600 }, { to: 37 * 60 }, { price: -1 }, { price: "12" }]) expect(read([{ days: [1], from: 0, to: 60, price: 1200, ...wrong }])).toBe("bad");
    expect(read("cheap")).toBe("bad");
    expect(read(Array.from({ length: 7 }, () => kind.rates[0]))).toBe("bad");
  });
});

describe("a booking as it's sent", () => {
  const now = at(12 * 60);
  const sent = (more: object = {}) => ({ kind: "snooker", at: at(19 * 60), minutes: 120, people: 2, name: " 王小明 ", phone: "604-555-0101", ...more });
  it("holds against the plan and what's taken", () => {
    const read = readBooking(sent(), HALL, [], now);
    expect(read).toMatchObject({ places: [1, 2], at: at(19 * 60), end: at(21 * 60), name: "王小明", phone: "6045550101", people: 2 });
    const err = (more: object, plan = HALL, held: Held[] = []) => readBooking(sent(more), plan, held, now);
    expect(err({}, { ...HALL, on: false })).toBe("off");
    expect(err({ kind: "darts" })).toBe("kind");
    expect(err({ at: at(19 * 60 + 10) })).toBe("time");
    expect(err({ at: at(11 * 60) })).toBe("time");
    expect(err({ minutes: 45 })).toBe("time");
    expect(err({ at: momentOf("2026-12-28", 19 * 60) })).toBe("time");
    expect(err({ at: momentOf("2027-02-26", 19 * 60) })).toBe("time");
    expect(err({ people: 9 })).toBe("people");
    expect(err({ name: "" })).toBe("name");
    expect(err({ phone: "12" })).toBe("phone");
    expect(err({}, HALL, [1, 2].map((place) => ({ kind: "snooker", place, at: at(20 * 60), end: at(20 * 60 + 30) })))).toBe("full");
    // after midnight, on Saturday night
    expect(err({ at: at(24 * 60 + 30), minutes: 60 })).toMatchObject({ at: at(24 * 60 + 30) });
    expect(err({ at: at(25 * 60 + 30), minutes: 60 })).toBe("time");
  });

  it("the shop puts on its own board whoever walks in, whatever is booked later", () => {
    const later: Held = { kind: "snooker", place: 1, at: now + HOUR, end: now + 3 * HOUR };
    expect(readOwnBooking({ kind: "snooker", walkin: true, place: 1 }, HALL, [later], now)).toMatchObject({ places: [1], loose: true, walkin: true, at: now, end: now + 2 * HOUR });
    expect(readOwnBooking({ kind: "snooker", walkin: true, place: 1, minutes: 60 }, HALL, [{ ...later, at: now - HOUR }], now)).toBe("full");
    expect(readOwnBooking({ kind: "snooker", at: at(20 * 60), minutes: 60 }, HALL, [], now)).toBe("name");
    expect(readOwnBooking({ kind: "snooker", at: at(20 * 60), minutes: 60, name: "陈太" }, HALL, [], now)).toMatchObject({ phone: "", walkin: false, places: [1, 2] });
    expect(readOwnBooking({ kind: "snooker", place: 7, walkin: true }, HALL, [], now)).toBe("kind");
  });
});

describe("kinds done at the same chairs", () => {
  const now = at(12 * 60);
  // one person does nails, either kind of them
  const NAILS: BookingPlan = { ...HALL, unit: "seat", shared: 1, kinds: [{ ...pool, id: "plain", count: 1, minutes: 90, price: 5500 }, { ...snooker, id: "arts", count: 1, minutes: 150, price: 8800 }] };
  it("are full together", () => {
    expect(readBookingPlan(NAILS)).toEqual(NAILS);
    const one: Held = { kind: "arts", place: 1, at: at(14 * 60), end: at(16 * 60 + 30) };
    const free = (minutes: number) => startTimes(NAILS, NAILS.kinds[0], SAT, 90, [one], now).find((time) => time.at === at(minutes))?.free;
    expect([free(12 * 60 + 30), free(13 * 60), free(16 * 60 + 30)]).toEqual([1, 0, 1]);
    expect(spareNow(NAILS, [], now)).toEqual({ free: 1, count: 1 });
    expect(spareNow(HALL, [], now)).toEqual({ free: 8, count: 8 });
    expect(readBooking({ kind: "plain", at: at(15 * 60), minutes: 90, name: "Amy", phone: "6045550101" }, NAILS, [one], now)).toBe("full");
    for (const day of ["2026-12-26", "2026-12-27", "2026-12-29"]) {
      const made = sampleBookings(NAILS, "s", day, now);
      for (const [n, each] of made.entries()) expect(made.slice(n + 1).some((other) => other.at < each.end && other.end > each.at)).toBe(false);
    }
  });
});

describe("what a shop does with one", () => {
  const now = at(19 * 60 + 5);
  it("goes from booked to here to gone, and back", () => {
    const one = booking();
    expect(moveBooking(one, { do: "here" }, two, [], now, HALL)).toEqual({ status: "here", hereAt: now });
    const here = booking({ status: "here", hereAt: now });
    expect(moveBooking(here, { do: "done" }, two, [], now + HOUR, HALL)).toEqual({ status: "done", doneAt: now + HOUR, billed: 60, amount: 2500 });
    expect(moveBooking(here, { do: "noshow" }, two, [], now, HALL)).toBe("state");
    expect(moveBooking(booking({ status: "done", hereAt: now, doneAt: now + HOUR }), { do: "back" }, two, [], now + HOUR, HALL)).toEqual({ status: "here", doneAt: null, billed: null, amount: null, byShop: false });
    expect(moveBooking(booking({ status: "noshow" }), { do: "back" }, two, [{ kind: "snooker", place: 1, at: now, end: now + HOUR }], now, HALL)).toBe("full");
    expect(moveBooking(booking({ status: "cancelled" }), { do: "back" }, two, [], now, HALL)).toBe("state");
    expect(moveBooking(here, { do: "back" }, two, [], now, HALL)).toEqual({ status: "confirmed", hereAt: null });
    expect(moveBooking(booking({ status: "here", source: "walkin" }), { do: "back" }, two, [], now, HALL)).toBe("state");
  });
  it("a table opened by a slip of the finger is shut again, and opened again", () => {
    const slip = booking({ status: "here", source: "walkin", hereAt: now });
    expect(moveBooking(slip, { do: "cancel" }, two, [], now, HALL)).toEqual({ status: "cancelled", byShop: true });
    expect(moveBooking({ ...slip, status: "cancelled", byShop: true }, { do: "back" }, two, [], now, HALL)).toEqual({ status: "here", doneAt: null, billed: null, amount: null, byShop: false });
    // someone who booked and came isn't called off
    expect(moveBooking(booking({ status: "here", hereAt: now }), { do: "cancel" }, two, [], now, HALL)).toBe("state");
  });
  it("changes tables only onto a free one, and adds time", () => {
    const other: Held = { kind: "snooker", place: 2, at: at(18 * 60), end: at(20 * 60) };
    expect(moveBooking(booking(), { do: "place", place: 2 }, two, [other], now, HALL)).toBe("full");
    expect(moveBooking(booking(), { do: "place", place: 2 }, two, [], now, HALL)).toEqual({ place: 2 });
    expect(moveBooking(booking(), { do: "place", place: 3 }, two, [], now, HALL)).toBe("bad");
    expect(moveBooking(booking({ status: "here" }), { do: "until", end: at(22 * 60) }, two, [], now, HALL)).toEqual({ end: at(22 * 60), loose: false });
    expect(moveBooking(booking(), { do: "until", end: at(18 * 60) }, two, [], now, HALL)).toBe("time");
    // (still to come: not over whoever is after it; in use: as long as the shop lets it)
    const next: Held = { kind: "snooker", place: 1, at: at(21 * 60), end: at(23 * 60) };
    expect(moveBooking(booking(), { do: "until", end: at(22 * 60) }, two, [next], now, HALL)).toBe("full");
    expect(moveBooking(booking({ status: "here" }), { do: "until", end: at(22 * 60) }, two, [next], now, HALL)).toEqual({ end: at(22 * 60), loose: false });
  });
  it("says who's late, and who's past being held for", () => {
    expect(markOf(booking(), HALL, at(18 * 60))).toBeNull();
    expect(markOf(booking(), HALL, at(18 * 60 + 40))).toBe("soon");
    expect(markOf(booking(), HALL, at(19 * 60 + 5))).toBe("late");
    expect(markOf(booking(), HALL, at(19 * 60 + 16))).toBe("gone");
    expect(markOf(booking({ status: "here" }), HALL, at(21 * 60 + 1))).toBe("over");
    expect(markOf(booking({ status: "here", loose: true }), HALL, at(23 * 60))).toBeNull();
  });
  it("minds whoever is due or late by the clock, on both sides of midnight", () => {
    const from = (minutes: number, more: Partial<Booking> = {}) => booking({ code: String(minutes), at: at(minutes), end: at(minutes + 60), ...more });
    // due at 23:50, at 00:08 and at 02:00; and one that's come, one that's to be answered
    const all = [from(1430), from(1448), from(1560), from(1431, { status: "here" }), from(1449, { status: "new" })];
    const minded = (minutes: number) => mindedOf(all, HALL, at(minutes)).map((one) => one.code);
    expect(minded(1438)).toEqual(["1430", "1448"]);
    expect(minded(1445)).toEqual(["1430", "1448"]);
    expect(minded(1300)).toEqual([]);
    // (its time is over: there's nobody to wait for)
    expect(minded(1495)).toEqual(["1448"]);
  });
});

describe("words and made-up days", () => {
  it("tells a phone when and what, never whose", () => {
    expect(shopBookingMessage("ask", "zh", "hall", booking(), SAT)).toEqual({ t: "新预约，等你确认", b: "12月26日 周六 19:00–21:00 · 斯诺克", u: "/tuan/my/s/hall/bookings?day=2026-12-26", g: "booking-ABC234", w: 1 });
    // (one that needs no word isn't one more on the shop's icon)
    expect(shopBookingMessage("new", "zh", "hall", booking(), SAT).w).toBeUndefined();
    expect(bookingMessage("soon", "en", "Corner Hall", booking())).toEqual({ t: "Your booking is coming up", b: "Corner Hall · 7–9 pm · 斯诺克", u: "/tuan/b/ABC234", g: "booking-ABC234" });
    const mail = bookingNotice("八号台球", booking(), false);
    expect(mail.text).toContain("12月26日 周六 19:00–21:00，斯诺克，2 人");
    expect(JSON.stringify(mail)).not.toMatch(/王小明|6045550101/);
    expect(bookingMessage("moved", "zh", "八号台球", booking()).t).toBe("商家改了你的预约时间");
    const ics = bookingIcs({ slug: "hall", shop: "八号台球", what: "斯诺克", at: at(19 * 60), end: at(21 * 60), address: HALL.address, url: "https://changle.ca/tuan/me" }, "zh", 0);
    expect(ics).toContain("DTSTART:20261227T020000Z");
    expect(ics).toContain("UID:booking-hall-");
    expect(ics).toContain("LOCATION:8888 Example Rd\\, Richmond");
  });
  it("an example hall's evening is the same for everyone, never two on one table", () => {
    const now = at(20 * 60);
    const day = sampleBookings(HALL, "demo", SAT, now);
    expect(day).toEqual(sampleBookings(HALL, "demo", SAT, now));
    expect(day.length).toBeGreaterThan(8);
    expect(day.some((one) => one.status === "here")).toBe(true);
    expect(day.some((one) => one.status === "confirmed")).toBe(true);
    for (const one of day) for (const other of day) if (one !== other && one.kind === other.kind && one.place === other.place) expect(one.at < other.end && one.end > other.at).toBe(false);
    const real = booking({ kind: day[0].kind, place: day[0].place, at: day[0].at, end: day[0].end });
    expect(besides(day, [real])).toHaveLength(day.length - 1);
  });
});

// ---------- the Worker ----------

let nth = 0;
// (whatever the tests did, what is kept is what counting again gives: T104)
afterAll(talliesHold);

let network = "";
beforeEach(() => {
  network = `198.51.100.${++nth}`;
});
interface Sent {
  session?: string;
  tail?: string;
  from?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, sent: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": sent.from ?? network });
  if (sent.session) headers.set("authorization", `Bearer ${sent.session}`);
  if (sent.tail) headers.set(TAIL_HEADER, sent.tail);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const data = (await res.json()) as T;
  if (method === "GET") sameAsCounted(path, sent.session, data);
  return { status: res.status, data };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);

/** A hall of its own, open around the clock so the tests don't mind the hour. */
const ROUND: BookingPlan = { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })) };
async function hall(plan: Partial<BookingPlan> = {}, demo = false) {
  const slug = `hall-${makeCode(() => Math.random(), 8, true)}`;
  const made = await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "other", contact: "微信 hall", members: ["leader@example.com"] }, { session: SESSION.owner });
  expect(said(made)).toBe("ok");
  const saved = await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...ROUND, ...plan }, { session: SESSION.leader });
  expect(said(saved)).toBe("ok");
  return slug;
}
/** Tomorrow at an hour, on Vancouver's clock. */
const tomorrow = (hour: number) => momentOf(vancouverDay(Date.now() + 86_400_000), hour * 60);
const sent = (more: Record<string, unknown> = {}) => ({ key: key(), kind: "snooker", at: tomorrow(19), minutes: 120, people: 2, name: "王小明", phone: "604-555-0101", ...more });
const book = (slug: string, more: Record<string, unknown> = {}, from?: Sent) => call<BookingPage>("POST", `/shops/${slug}/bookings`, sent(more), from);
const board = async (slug: string, at = tomorrow(12), session: string = SESSION.leader) => (await call<BoardPage>("GET", `/my/shops/${slug}/bookings?day=${vancouverDay(at)}`, undefined, { session })).data;

describe("booking from a phone", () => {
  it("takes the last table once, however many ask for it at the same time", async () => {
    const slug = await hall();
    const open = await call<BookPage>("GET", `/shops/${slug}/booking`);
    expect(open.data.plan.kinds.map((kind) => kind.count)).toEqual([6, 2]);
    expect(open.data.held).toEqual([]);
    const first = await book(slug);
    expect(first.status).toBe(201);
    expect(first.data).toMatchObject({ booking: { what: "斯诺克", people: 2, name: "王小明", tail: "0101", status: "confirmed", price: 5000 }, shop: { slug, name: "八号台球" }, hold: 15, mayChange: true });
    expect(JSON.stringify(first.data)).not.toContain("6045550101");
    // one table left, five after it
    const rush = await Promise.all([2, 3, 4, 5, 6].map((n) => book(slug, { phone: `604555010${n}` })));
    expect(rush.map(said).sort()).toEqual(["409 full", "409 full", "409 full", "409 full", "ok"]);
    const { held } = (await call<BookPage>("GET", `/shops/${slug}/booking`)).data;
    expect(held.map((one) => one.place).sort()).toEqual([1, 2]);
    expect(JSON.stringify(held)).not.toMatch(/王小明|555[ -]?0101|"0101"/);
    // the shop's page says the same, and home that it takes bookings
    const shop = (await call<ShopPage>("GET", `/shops/${slug}`)).data;
    expect(shop.booking?.held).toHaveLength(2);
    // (how many are free this minute, on its card: tomorrow's bookings take nothing now, a walk-in does)
    const onHome = async () => (await call<HomePage>("GET", "/home")).data.shops.find((one) => one.slug === slug)?.books;
    expect(await onHome()).toEqual({ unit: "table", free: 8 });
    await call("POST", `/my/shops/${slug}/bookings`, { key: key(), kind: "pool", walkin: true }, { session: SESSION.leader });
    expect(await onHome()).toEqual({ unit: "table", free: 7 });
  });

  it("sent twice is one booking; a number has only so many to come", async () => {
    const slug = await hall();
    const once = sent();
    const a = await call<BookingPage>("POST", `/shops/${slug}/bookings`, once);
    const b = await call<BookingPage>("POST", `/shops/${slug}/bookings`, once);
    expect(b.data.booking.code).toBe(a.data.booking.code);
    expect(said(await call("POST", `/shops/${slug}/bookings`, { ...once, phone: "6045550199" }))).toBe("409 inuse");
    for (let n = 1; n < BOOKINGS_PER_PHONE; n++) expect(said(await book(slug, { at: tomorrow(8 + 3 * n) }))).toBe("ok");
    expect(said(await book(slug, { at: tomorrow(22) }))).toBe("409 many");
    expect(said(await book(slug, { at: tomorrow(22), phone: "6045550102" }))).toBe("ok");
  });

  it("opens with the last four digits; moved, then called off, its table is free again", async () => {
    const slug = await hall({ kinds: [{ ...snooker, count: 1 }] });
    const { code } = (await book(slug)).data.booking;
    expect(said(await call("GET", `/bookings/${code}`, undefined, { tail: "9999" }))).toBe("404 notfound");
    expect(said(await call("GET", `/bookings/${code}`))).toBe("404 notfound");
    expect((await call<BookingPage>("GET", `/bookings/${code.toLowerCase()}`, undefined, { tail: "0101" })).data.booking.code).toBe(code);
    expect(await triesAt(code)).toBe(2);
    // half an hour later, its own time not in its way
    const moved = await call<BookingPage>("POST", `/bookings/${code}`, { do: "move", kind: "snooker", at: tomorrow(19.5), minutes: 60, people: 3 }, { tail: "0101" });
    expect(moved.data.booking).toMatchObject({ at: tomorrow(19.5), end: tomorrow(20.5), people: 3, price: 2500 });
    expect(said(await book(slug, { phone: "6045550102", at: tomorrow(20), minutes: 60 }))).toBe("409 full");
    expect((await call<BookingPage>("POST", `/bookings/${code}`, { do: "cancel" }, { tail: "0101" })).data.booking).toMatchObject({ status: "cancelled", byShop: false });
    expect(said(await call("POST", `/bookings/${code}`, { do: "cancel" }, { tail: "0101" }))).toBe("409 cancelled");
    expect(said(await book(slug, { phone: "6045550102", at: tomorrow(20), minutes: 60 }))).toBe("ok");
    // 我的: only with the right four
    const mine = await call<MyBookingsPage>("POST", "/bookings/mine", { bookings: [{ code, tail: "0101" }, { code, tail: "0102" }] });
    expect(mine.data.bookings).toEqual([]);
    const held = await call<MyBookingsPage>("POST", "/bookings/mine", { bookings: [{ code, tail: "0101" }] });
    expect(held.data.bookings).toMatchObject([{ code, what: "斯诺克", status: "cancelled", shop: { slug, name: "八号台球" } }]);
  });

  it("isn't there while it's off, and wrong times are refused", async () => {
    const slug = await hall({ on: false });
    expect(said(await call("GET", `/shops/${slug}/booking`))).toBe("503 off");
    expect(said(await book(slug))).toBe("503 off");
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.booking).toBeUndefined();
    const other = await hall();
    expect(said(await book(other, { at: tomorrow(19) + 7 * MIN }))).toBe("409 time");
    expect(said(await book(other, { at: Date.now() - HOUR }))).toBe("409 time");
    expect(said(await call("GET", "/shops/nobody-here/booking"))).toBe("404 notfound");
  });

  it("is a file for a phone's calendar, with nobody's name in it", async () => {
    const slug = await hall();
    const res = await worker.fetch(new Request(`https://changle.ca/tuan/api/shops/${slug}/booking.ics?at=${tomorrow(19)}&end=${tomorrow(21)}&kind=snooker&lang=zh`), env);
    expect(res.headers.get("content-type")).toContain("text/calendar");
    expect(await res.text()).toContain("SUMMARY:八号台球 · 斯诺克");
    expect((await worker.fetch(new Request(`https://changle.ca/tuan/api/shops/${slug}/booking.ics?at=1&end=2`), env)).status).toBe(404);
  });
});

describe("the shop's board", () => {
  const act = (code: string, body: unknown, session: string = SESSION.leader) => call<BoardMoved>("POST", `/my/bookings/${code}`, body, { session });
  const own = (slug: string, body: Record<string, unknown>) => call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), ...body }, { session: SESSION.leader });

  it("opens tables for whoever walks in, so what's free is free, and closes them with the time they had", async () => {
    const slug = await hall({ kinds: [{ ...snooker, count: 2 }] });
    const opened = await own(slug, { kind: "snooker", walkin: true, place: 2 });
    expect(opened.data.booking).toMatchObject({ place: 2, status: "here", source: "walkin", loose: true, name: "" });
    expect(said(await own(slug, { kind: "snooker", walkin: true, place: 2 }))).toBe("409 full");
    const { plan, held, now } = (await call<BookPage>("GET", `/shops/${slug}/booking`)).data;
    expect(freeNow(plan, held, now)).toEqual([{ kind: "snooker", free: 1, count: 2 }]);
    const closed = await act(opened.data.booking.code, { do: "done" });
    expect(closed.data.booking.status).toBe("done");
    expect(billOf(closed.data.booking, Date.now(), plan).minutes).toBe(0);
    expect((await call<BookPage>("GET", `/shops/${slug}/booking`)).data.held).toEqual([]);
    // taken back, the table is theirs again
    expect((await act(opened.data.booking.code, { do: "back" })).data.booking.status).toBe("here");
  });

  it("shows a day with everyone on it, and moves them", async () => {
    const slug = await hall({ ask: true });
    const { code } = (await book(slug)).data.booking;
    expect((await own(slug, { kind: "snooker", at: tomorrow(19), minutes: 60, name: "陈太" })).data.booking).toMatchObject({ place: 2, source: "shop", status: "confirmed" });
    const day = await board(slug);
    expect(day.bookings.map((one) => [one.name, one.status, one.place])).toEqual([["王小明", "new", 1], ["陈太", "confirmed", 2]]);
    expect(day.bookings[0].phone).toBe("6045550101");
    expect(day.days.find((one) => one.day === day.day)?.n).toBe(2);
    expect((await act(code, { do: "confirm" })).data.booking.status).toBe("confirmed");
    expect(said(await act(code, { do: "place", place: 2 }))).toBe("409 full");
    expect((await act(code, { do: "here" })).data.booking.status).toBe("here");
    expect(said(await act(code, { do: "noshow" }))).toBe("409 state");
    // the merchant's home counts what's still to come today, and what waits for their word
    await book(slug, { phone: "6045550103", at: tomorrow(10) });
    const home = (await call<MyHome>("GET", "/my", undefined, { session: SESSION.leader })).data;
    expect(home.shops.find((one) => one.slug === slug)?.booking).toMatchObject({ on: true, fresh: 1 });
  });

  it("at a place open round the clock, one that began the day before is on the next day's board too", async () => {
    const slug = await hall();
    const late = (await own(slug, { kind: "snooker", at: tomorrow(23), minutes: 180, name: "夜猫子", phone: "6045550166" })).data.booking;
    expect(late.end - late.at).toBe(180 * MIN);
    const after = vancouverDay(late.at + 6 * HOUR);
    const next = (await call<BoardPage>("GET", `/my/shops/${slug}/bookings?day=${after}`, undefined, { session: SESSION.leader })).data;
    expect(next).toMatchObject({ day: after });
    expect(next.bookings.map((one) => one.code)).toEqual([late.code]);
    // (counted once, on the day it begins)
    expect(next.days.filter((one) => one.n > 0).map((one) => one.day)).toEqual([vancouverDay(late.at)]);
    expect(said(await own(slug, { kind: "snooker", at: late.at + 2 * HOUR, minutes: 60, place: late.place, name: "陈太" }))).toBe("409 full");
  });

  it("finds a booking by its code whatever its day, says which is the newest, and shuts a table opened by mistake", async () => {
    const slug = await hall();
    const get = (query: string) => call<BoardPage>("GET", `/my/shops/${slug}/bookings${query}`, undefined, { session: SESSION.leader });
    expect((await get("")).data.newest).toBeNull();
    const { code } = (await book(slug)).data.booking;
    const seen = (await get(`?see=${code}`)).data;
    expect(seen.day).toBe(vancouverDay(tomorrow(12)));
    expect(seen.bookings.map((one) => one.code)).toEqual([code]);
    expect(seen.newest).toMatchObject({ code, day: seen.day, what: "斯诺克", name: "王小明" });
    // a code of another shop's isn't looked for here
    expect((await call<BoardPage>("GET", `/my/shops/${await hall()}/bookings?see=${code}`, undefined, { session: SESSION.leader })).data.bookings).toEqual([]);
    const slip = (await own(slug, { kind: "pool", walkin: true, place: 1 })).data.booking;
    expect((await act(slip.code, { do: "cancel" })).data.booking.status).toBe("cancelled");
    expect((await act(slip.code, { do: "back" })).data.booking.status).toBe("here");
  });

  it("kinds sharing one chair are never booked over each other, however they're asked for", async () => {
    const slug = await hall({ shared: 1 });
    const rush = await Promise.all([book(slug, { kind: "pool" }), book(slug, { kind: "snooker", phone: "6045550102" })]);
    expect(rush.map(said).sort()).toEqual(["409 full", "ok"]);
    expect(said(await own(slug, { kind: "pool", at: tomorrow(20), minutes: 60, name: "陈太" }))).toBe("409 full");
  });

  it("is for the shop's own people", async () => {
    const slug = await hall();
    const { code } = (await book(slug)).data.booking;
    expect(said(await call("GET", `/my/shops/${slug}/bookings`))).toBe("401 signin");
    expect(said(await call("GET", `/my/shops/${slug}/bookings`, undefined, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await act(code, { do: "cancel" }, SESSION.visitor))).toBe("403 forbidden");
    expect(said(await call("POST", `/my/shops/${slug}/booking`, ROUND, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await call("POST", `/my/shops/${slug}/booking`, { ...ROUND, kinds: [] }, { session: SESSION.leader }))).toBe("400 kinds");
    const setup = (await call<BookingSetup>("GET", `/my/shops/${slug}/booking`, undefined, { session: SESSION.leader })).data;
    expect(setup).toMatchObject({ name: "八号台球", coming: 1, plan: { unit: "table" } });
  });

  it("an example hall is alive for a visitor, who changes nothing", async () => {
    const slug = await hall({}, true);
    const look = { session: `tuan-look--${slug}` };
    const day = (await call<BoardPage>("GET", `/my/shops/${slug}/bookings`, undefined, look)).data;
    expect(day.bookings.length).toBeGreaterThan(4);
    const at = tomorrow(19);
    const { data } = await call<BookPage>("GET", `/shops/${slug}/booking`);
    const free = startTimes(data.plan, data.plan.kinds[0], vancouverDay(at), 60, data.held, data.now).find((time) => time.free > 0)!;
    const mine = await book(slug, { kind: "pool", at: free.at, minutes: 60 });
    expect(mine.status).toBe(201);
    expect(mine.data.shop.demo).toBe(true);
    // a visitor sees their own there, the name's first letter only
    const theirs = (await call<BoardPage>("GET", `/my/shops/${slug}/bookings?day=${vancouverDay(at)}`, undefined, look)).data.bookings.find((one) => one.code === mine.data.booking.code)!;
    expect(theirs).toMatchObject({ name: "王**", phone: "••••••••••" });
    expect(said(await call("POST", `/my/bookings/${mine.data.booking.code}`, { do: "cancel" }, look))).toBe("409 demo");
    expect(clockOf(free.at, "zh")).toMatch(/^\d\d:\d\d$/);
  });
});

describe("a phone told of its booking", () => {
  it("is kept apart from orders, and only with the right four", async () => {
    const slug = await hall();
    const { code } = (await book(slug)).data.booking;
    const sub = { endpoint: "https://push.test/one", keys: { p256dh: `B${"A".repeat(86)}`, auth: "A".repeat(22) } };
    expect(said(await call("POST", `/bookings/${code}/push`, { do: "on", sub, lang: "zh" }, { tail: "0000" }))).toBe("404 notfound");
    expect((await call<PushState>("POST", `/bookings/${code}/push`, { do: "on", sub, lang: "zh" }, { tail: "0101" })).data).toEqual({ on: true });
    const kept = await env.DB.prepare("SELECT ref FROM push_subs WHERE kind = 'order' AND endpoint = ?").bind(sub.endpoint).all<{ ref: string }>();
    expect(kept.results.map((row) => row.ref)).toContain(bookingRef(code));
  });
});
