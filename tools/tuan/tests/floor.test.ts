// 台面 (T86): the rules (src/engine/floor.ts), then the Worker with a local D1: how a hall's tables stand
// on its home, and what they came to in its sales report.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError, BoardMoved, BookingPage, BookingSetup, Made, MyHome, ReportPage } from "../src/api";
import { momentOf, type Booking, type BookingPlan } from "../src/engine/booking";
import { due, floorCsv, floorNow, floorOf, rowsOf, sampleFloor, spotsOf, stateOf, type FloorRow } from "../src/engine/floor";
import { makeCode } from "../src/engine/ids";
import { stretchesOf } from "../src/engine/report";
import { vancouverDay } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

const MIN = 60_000;
/** Two pool tables, a snooker table and a private room for a flat price, open 11:00 to 02:00. */
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 2, price: 1800, seats: 4, minutes: null },
    { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null },
    { id: "party", name: "包场", note: "", count: 1, price: 20000, seats: 20, minutes: 180 },
  ],
  shared: 0,
  week: Array.from({ length: 7 }, () => ({ from: 660, to: 1560 })),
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
  address: "",
  note: "",
};
const SAT = "2026-12-26";
const at = (minutes: number, day = SAT) => momentOf(day, minutes);
const NOW = at(20 * 60);
let made = 0;
const booking = (kind: string, place: number, from: number, minutes: number, more: Partial<Booking> = {}): Booking => {
  const its = HALL.kinds.find((one) => one.id === kind)!;
  return { code: `B${++made}`, shopId: "s", kind, what: its.name, price: its.price, whole: its.minutes !== null, place, at: from, end: from + minutes * MIN, loose: false, people: 2, name: "王小明", phone: "6045550101", note: "", status: "confirmed", source: "online", hereAt: null, doneAt: null, byShop: false, rev: 0, createdAt: from - MIN, updatedAt: from - MIN, ...more };
};
const done = (kind: string, from: number, minutes: number, more: Partial<Booking> = {}) => booking(kind, 1, from, minutes, { status: "done", hereAt: from, doneAt: from + minutes * MIN, ...more });

describe("a hall's tables as they stand", () => {
  it("each is free, waits for someone due, or is in use, and they add up to all of them", () => {
    const evening = [
      booking("pool", 1, NOW - 30 * MIN, 60, { status: "here", hereAt: NOW - 30 * MIN }),
      booking("pool", 2, NOW + 20 * MIN, 60),
      // in use past its end, and nobody next
      booking("snooker", 1, NOW - 90 * MIN, 60, { status: "here", hereAt: NOW - 90 * MIN }),
      // three hours off: free till then
      booking("party", 1, NOW + 180 * MIN, 180),
      // called off, and not come: nobody's
      booking("party", 1, NOW, 180, { status: "cancelled" }),
      booking("pool", 2, NOW - 60 * MIN, 120, { status: "noshow" }),
    ];
    expect(spotsOf(HALL, evening, NOW).flatMap(({ spots }) => spots.map((spot) => stateOf(spot, HALL, NOW)))).toEqual(["busy", "soon", "over", "free"]);
    expect(floorNow(HALL, evening, NOW)).toEqual({ free: 1, soon: 1, busy: 2 });
    // due five minutes ago and not here: still waited for
    expect(floorNow(HALL, [booking("pool", 1, NOW - 5 * MIN, 60)], NOW)).toEqual({ free: 3, soon: 1, busy: 0 });
    expect(floorNow(HALL, [], NOW)).toEqual({ free: 4, soon: 0, busy: 0 });
    // every kind at the same three chairs: three places, not eight
    expect(floorNow({ ...HALL, shared: 3 }, evening.slice(0, 1), NOW)).toEqual({ free: 2, soon: 0, busy: 1 });
    expect(due(booking("pool", 1, NOW - 90 * MIN, 60), NOW)).toBe(false);
    expect(due(booking("pool", 1, NOW - 30 * MIN, 60, { status: "new" }), NOW)).toBe(true);
  });
});

describe("what its tables came to", () => {
  it("goes by the clock on each and its price then: an hour's or a whole one's, up to now for one in use, nothing for one that never came", () => {
    expect(
      rowsOf(HALL, [
        done("pool", at(15 * 60), 90),
        booking("pool", 2, NOW - 40 * MIN, 60, { status: "here", hereAt: NOW - 40 * MIN }),
        done("party", at(12 * 60), 170),
        done("snooker", at(13 * 60), 30, { price: null }),
        booking("pool", 1, at(16 * 60), 60, { status: "noshow" }),
        booking("pool", 1, at(17 * 60), 60, { status: "cancelled" }),
        booking("pool", 1, NOW + 60 * MIN, 60),
      ], NOW),
    ).toEqual([
      { day: SAT, what: "中式八球", n: 2, minutes: 130, amount: 2700 + 1200 },
      { day: SAT, what: "包场", n: 1, minutes: 170, amount: 20000 },
      { day: SAT, what: "斯诺克", n: 1, minutes: 30, amount: 0 },
    ]);
    // one in the morning is still that evening's
    expect(rowsOf(HALL, [done("pool", at(25 * 60), 30)], at(26 * 60))).toMatchObject([{ day: SAT, n: 1 }]);
    // by the hall's rule for time (T89), as settled when it was closed
    expect(rowsOf({ ...HALL, billStep: 60 }, [done("pool", at(15 * 60), 70, { billed: 120, amount: 3600 }), booking("pool", 2, NOW - 40 * MIN, 60, { status: "here", hereAt: NOW - 40 * MIN })], NOW)).toEqual([{ day: SAT, what: "中式八球", n: 2, minutes: 110, amount: 3600 + 1800 }]);
  });

  it("adds up by day, week and month, next to the same stretch before", () => {
    const row = (day: string, what: string, n: number, amount: number): FloorRow => ({ day, what, n, minutes: n * 60, amount });
    const { starts, first, since } = stretchesOf("week", NOW);
    const rows = [row(SAT, "中式八球", 3, 5400), row("2026-12-21", "斯诺克", 1, 2500), row("2026-12-20", "中式八球", 2, 3600), row(first, "包场", 1, 20000), row(since, "中式八球", 4, 7200), row("2026-12-27", "中式八球", 9, 9900), row("2025-01-01", "中式八球", 9, 9900)];
    const week = floorOf(rows, "week", NOW);
    expect(week.periods.map((one) => one.day)).toEqual(starts);
    expect(week.periods.at(-1)).toEqual({ day: "2026-12-21", n: 4, minutes: 240, amount: 7900 });
    expect(week.periods.at(-2)).toMatchObject({ day: "2026-12-14", n: 2, amount: 3600 });
    expect(week.total).toEqual({ n: 7, minutes: 420, amount: 31500 });
    expect(week.before).toEqual({ n: 4, minutes: 240, amount: 7200 });
    // the most money first
    expect(week.kinds.map((one) => [one.what, one.n, one.amount])).toEqual([["包场", 1, 20000], ["中式八球", 5, 9000], ["斯诺克", 1, 2500]]);
    expect(floorOf(rows, "day", NOW).periods.at(-1)).toMatchObject({ day: SAT, n: 3 });
    expect(floorOf(rows, "month", NOW).periods.at(-1)).toMatchObject({ day: "2026-12-01", n: 6 });
    // with no prices, the most time
    expect(floorOf([row(SAT, "甲", 1, 0), row(SAT, "乙", 2, 0)], "day", NOW).kinds.map((one) => one.what)).toEqual(["乙", "甲"]);
    expect(floorCsv(week, "week", ["时间", "台次", "小时", "销售额"]).split("\r\n").slice(-3)).toEqual(["2026-12-14,2,2,36.00", "2026-12-21,4,4,79.00", ""]);
  });

  it("at an example shop is the same however often it's looked at, ends today, and has been growing", () => {
    const { since, first } = stretchesOf("week", NOW);
    const rows = sampleFloor(HALL, "demo", since, NOW);
    expect(rows).toEqual(sampleFloor(HALL, "demo", since, NOW));
    expect(rows.every((row) => row.day >= since && row.day <= SAT && row.n > 0 && row.amount % 1 === 0)).toBe(true);
    expect(new Set(rows.map((row) => row.day)).size).toBe(Math.round((Date.parse(SAT) - Date.parse(since)) / 86_400_000) + 1);
    const report = floorOf(rows, "week", NOW);
    expect(report.total.amount).toBeGreaterThan(report.before.amount);
    expect(rows.filter((row) => row.day < first).length).toBeGreaterThan(0);
    // a day already gone reads the same tomorrow, but for its share of the growth
    const yesterday = (now: number) => sampleFloor(HALL, "demo", "2026-12-25", now).filter((row) => row.day === "2026-12-25").length;
    expect(yesterday(NOW)).toBe(yesterday(NOW + 60 * MIN));
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.103.${++nth}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);

/** A hall of its own, open around the clock so the tests don't mind the hour. */
async function hall({ demo = false, ...plan }: Partial<BookingPlan> & { demo?: boolean } = {}) {
  const slug = `floor-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "play", contact: "微信 hall", members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
  expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })), ...plan }, SESSION.leader))).toBe("ok");
  return slug;
}
const open = async (slug: string, kind: string, place: number, more: object = {}) => {
  const res = await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind, place, walkin: true, minutes: 60, ...more }, SESSION.leader);
  expect(said(res)).toBe("ok");
  return res.data.booking.code;
};
const home = async (slug: string, session: string = SESSION.leader) => (await call<MyHome>("GET", "/my", undefined, session)).data.shops.find((one) => one.slug === slug)!;
const report = async (slug: string, session: string = SESSION.leader, by = "day") => call<ReportPage>("GET", `/my/shops/${slug}/report?by=${by}`, undefined, session);
/** …as if it had been opened that long ago, and closed after as long as it was. */
const lasted = (code: string, ago: number, minutes: number | null) => env.DB.prepare("UPDATE bookings SET at = ?2, here_at = ?2, end_at = ?2 + 3600000, done_at = ?3, status = ?4 WHERE code = ?1").bind(code, Date.now() - ago * MIN, minutes === null ? null : Date.now() - (ago - minutes) * MIN, minutes === null ? "here" : "done").run();

describe("a hall's home", () => {
  it("says how its tables stand, who comes next, and what today came to", async () => {
    const slug = await hall();
    expect((await home(slug)).booking).toMatchObject({ on: true, today: 0, fresh: 0, waiting: 0, first: false, unit: "table", open: true, spare: 4, now: { free: 4, soon: 0, busy: 0 }, coming: [] });
    await lasted(await open(slug, "pool", 1), 30, null);
    await lasted(await open(slug, "snooker", 1), 90, 60);
    const soon = Math.ceil((Date.now() + 40 * MIN) / (30 * MIN)) * 30 * MIN;
    const booked = await call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "pool", at: soon, minutes: 60, people: 3, name: "王小明", phone: "604-555-0101" });
    expect(said(booked)).toBe("ok");
    const { booking } = await home(slug);
    expect(booking).toMatchObject({ first: true, spare: 3, now: { free: 3, soon: 0, busy: 1 } });
    // (a booking after midnight is tomorrow's, on a day that ends at midnight)
    if (booking!.coming.length) expect(booking!.coming).toEqual([{ code: booked.data.booking.code, at: soon, what: "中式八球", people: 3, name: "王小明", status: "confirmed" }]);
    expect(booking!.days).toHaveLength(7);
    const all = booking!.days!.reduce((sum, day) => ({ n: sum.n + day.n, amount: sum.amount + day.amount }), { n: 0, amount: 0 });
    // half an hour at $18, and an hour at $25
    expect(all.n).toBe(2);
    expect(all.amount).toBeGreaterThanOrEqual(900 + 2500);
    expect(all.amount).toBeLessThan(1000 + 2500);
  });

  it("names whoever comes next whatever their day, three at most, the soonest first (T106)", async () => {
    const slug = await hall();
    const noon = (days: number) => momentOf(vancouverDay(Date.now() + days * 86_400_000), 12 * 60);
    const codes: string[] = [];
    for (const days of [4, 1, 3, 2]) {
      const booked = await call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "pool", at: noon(days), minutes: 60, people: 2, name: `第${days}天`, phone: `604-555-011${days}` });
      expect(said(booked)).toBe("ok");
      codes[days] = booked.data.booking.code;
    }
    const { today, coming } = (await home(slug)).booking!;
    expect(today).toBe(0);
    expect(coming.map((one) => [one.code, one.at])).toEqual([1, 2, 3].map((days) => [codes[days], noon(days)]));
    // one called off isn't coming, and the next takes its place
    expect(said(await call("POST", `/my/bookings/${codes[1]}`, { do: "cancel" }, SESSION.leader))).toBe("ok");
    expect((await home(slug)).booking!.coming.map((one) => one.code)).toEqual([codes[2], codes[3], codes[4]]);
  });

  it("counts a number taken as the first one; and someone who may not see the sales sees none", async () => {
    const slug = await hall({ line: true, kinds: HALL.kinds.slice(1, 2) });
    await open(slug, "snooker", 1);
    expect((await home(slug)).booking).toMatchObject({ first: false, waiting: 0, now: { free: 0, busy: 1 } });
    expect(said(await call("POST", `/shops/${slug}/line`, { key: key(), kind: "snooker", people: 2, name: "陈太", phone: "604-555-0102" }))).toBe("ok");
    expect((await home(slug)).booking).toMatchObject({ first: true, waiting: 1 });
    expect(said(await call("POST", `/my/shops/${slug}/helpers`, { do: "add", email: "helper@example.com" }, SESSION.leader))).toBe("ok");
    const theirs = (await home(slug, SESSION.helper)).booking!;
    expect(theirs.now).toEqual({ free: 0, soon: 0, busy: 1 });
    expect(theirs.days).toBeNull();
    expect(said(await report(slug, SESSION.helper))).toBe("403 forbidden");
  });
});

describe("a hall's report", () => {
  it("has its tables in place of goods: by the clock and the price, by kind, and the hours people come", async () => {
    const slug = await hall();
    expect((await report(slug)).data.floor).toMatchObject({ unit: "table", priced: true, total: { n: 0, minutes: 0, amount: 0 }, kinds: [] });
    await lasted(await open(slug, "pool", 1), 200, 90);
    await lasted(await open(slug, "pool", 2), 200, 60);
    await lasted(await open(slug, "party", 1), 200, 150);
    const { data } = await report(slug, SESSION.leader, "week");
    expect(data.floor!.total).toEqual({ n: 3, minutes: 300, amount: 2700 + 1800 + 20000 });
    expect(data.floor!.kinds).toEqual([
      { what: "包场", n: 1, minutes: 150, amount: 20000 },
      { what: "中式八球", n: 2, minutes: 150, amount: 4500 },
    ]);
    expect(data.floor!.hours).toHaveLength(24);
    expect(data.floor!.hours.reduce((sum, n) => sum + n, 0)).toBe(3);
    expect(data.report.total.orders).toBe(0);
    // (with no prices set any more, what they came to then still counts; a hall that never had any counts times only)
    const free = await hall({ kinds: HALL.kinds.map((kind) => ({ ...kind, price: null })) });
    await lasted(await open(free, "pool", 1), 200, 90);
    expect((await report(free)).data.floor).toMatchObject({ priced: false, total: { n: 1, minutes: 90, amount: 0 } });
    expect((await home(free)).booking!.priced).toBe(false);
    // the home's seven days say the same
    expect((await home(slug)).booking!.days!.reduce((sum, day) => sum + day.amount, 0)).toBe(24500);
  });

  it("past midnight still ends with the evening that's on, and so does its home's 今天", async () => {
    // (one open till two in the morning, and one right through)
    for (const week of [HALL.week, HALL.week.map(() => ({ from: 0, to: 1440 }))]) {
      const slug = await hall({ week });
      const tonight = vancouverDay(Date.now());
      vi.useFakeTimers({ toFake: ["Date"], now: momentOf(tonight, 1440 + 32) });
      try {
        const code = await open(slug, "party", 1);
        expect(said(await call("POST", `/my/bookings/${code}`, { do: "done" }, SESSION.leader))).toBe("ok");
        expect((await home(slug)).booking!.days!.at(-1)).toEqual({ day: tonight, n: 1, amount: 20000 });
        expect((await report(slug)).data.floor!.periods.at(-1)).toMatchObject({ day: tonight, n: 1, amount: 20000 });
        // the night goes on till six, whoever counts the till after closing: then the next day is on
        vi.setSystemTime(momentOf(tonight, 1440 + 5 * 60));
        expect((await home(slug)).booking!.days!.at(-1)).toMatchObject({ day: tonight, n: 1 });
        vi.setSystemTime(momentOf(tonight, 1440 + 6 * 60 + 1));
        expect((await home(slug)).booking!.days!.slice(-2)).toMatchObject([{ day: tonight, n: 1 }, { n: 0 }]);
        expect((await report(slug)).data.floor!.periods.slice(-2)).toMatchObject([{ day: tonight, n: 1 }, { n: 0 }]);
      } finally {
        vi.useRealTimers();
      }
    }
  });

  it("charges for time by the hall's rule (计费规则, T89): what a table came to is settled when it's closed", async () => {
    const plan = { kinds: HALL.kinds.slice(0, 1), billStep: 30, billLeast: 60 };
    const slug = await hall(plan);
    // open for 70 minutes: an hour and a half of $18
    const code = await open(slug, "pool", 1);
    await lasted(code, 70, null);
    const inUse = (await report(slug)).data.floor!.total;
    expect(inUse).toMatchObject({ n: 1, amount: 2700 });
    const closed = (await call<BoardMoved>("POST", `/my/bookings/${code}`, { do: "done" }, SESSION.leader)).data.booking;
    expect(closed).toMatchObject({ status: "done", billed: 90, amount: 2700 });
    // ten minutes: the hour there's a least of
    await lasted(await open(slug, "pool", 2), 10, null);
    expect((await report(slug)).data.floor!.total).toMatchObject({ n: 2, amount: 2700 + 1800 });
    // by the minute from now on: the one closed stays as it was settled, the one in use doesn't
    expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })), kinds: plan.kinds }, SESSION.leader))).toBe("ok");
    expect((await report(slug)).data.floor!.total).toMatchObject({ n: 2, amount: 2700 + 300 });
    // what was really taken, written in its place
    expect((await call<BoardMoved>("POST", `/my/bookings/${code}`, { do: "charge", amount: 2500 }, SESSION.leader)).data.booking).toMatchObject({ status: "done", billed: 90, amount: 2500 });
    expect((await report(slug)).data.floor!.total).toMatchObject({ n: 2, amount: 2500 + 300 });
    // taken back, it runs again, by the rule there is now
    expect((await call<BoardMoved>("POST", `/my/bookings/${code}`, { do: "back" }, SESSION.leader)).data.booking).toMatchObject({ status: "here", billed: null, amount: null });
    expect((await report(slug)).data.floor!.total.amount).toBe(2100 + 300);
  });

  it("charges what it costs at that time of day (分时段价格, T90), by the prices it was opened with", async () => {
    // (the whole day, whatever the hour these tests run at: half price every day)
    const rates = [{ days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 2160, price: 900 }];
    const slug = await hall({ kinds: [{ ...HALL.kinds[0], rates }] });
    const code = await open(slug, "pool", 1);
    await lasted(code, 120, null);
    expect((await report(slug)).data.floor!.total.amount).toBe(1800);
    // no such prices from now on: this one was opened with them
    expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })), kinds: HALL.kinds.slice(0, 1) }, SESSION.leader))).toBe("ok");
    expect((await call<BoardMoved>("POST", `/my/bookings/${code}`, { do: "done" }, SESSION.leader)).data.booking).toMatchObject({ amount: 1800, rates });
    await lasted(await open(slug, "pool", 2), 60, null);
    expect((await report(slug)).data.floor!.total.amount).toBe(1800 + 1800);
  });

  it("isn't there for a shop that never took bookings; an example hall's is made up, and only looked at", async () => {
    const slug = `floor-${makeCode(() => Math.random(), 8, true)}`;
    expect(said(await call<Made>("POST", "/admin/shops", { slug, name: "面包店", kind: "other", contact: "微信", members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
    expect((await home(slug)).booking).toBeUndefined();
    expect((await report(slug)).data.floor).toBeUndefined();
    const demo = await hall({ demo: true });
    const look = `tuan-look--${demo}`;
    const theirs = (await home(demo, look)).booking!;
    expect(theirs.days!.slice(0, 6).every((day) => day.n > 0)).toBe(true);
    expect(theirs.coming.length).toBeLessThanOrEqual(3);
    const { data } = await report(demo, look, "month");
    expect(data.floor!.total.amount).toBeGreaterThan(data.floor!.before.amount);
    expect(Math.max(...data.floor!.hours)).toBeGreaterThan(0);
  });
});
