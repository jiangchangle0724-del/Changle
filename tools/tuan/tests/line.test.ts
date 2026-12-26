// 排队等位 (T85): the rules (src/engine/line.ts), then the Worker with a local D1: a hall with every table
// taken, people taking numbers on their phones, and the desk calling them in.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type ApiError, type BoardMoved, type BoardPage, type BookingPage, type BookingSetup, type BookPage, type LineMoved, type LinePage, type Made, type MyHome, type PushState, type ShopPage } from "../src/api";
import { dayNow, freeNow, momentOf, openAt, sampleBookings, type BookingPlan, type Held } from "../src/engine/booking";
import { makeCode } from "../src/engine/ids";
import { aboutWait, aheadOf, exampleAhead, exampleCalls, lineDay, lineHolds, lineOpen, lineOver, moveWaiter, noWait, readLineMove, readWaiter, SAMPLE_NO, sampleLine, turnsNow, waitingFor, type Waiter } from "../src/engine/line";
import { lineMessage, shopLineMessage } from "../src/engine/push";
import { vancouverDay } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { sameAsCounted, talliesHold, triesAt } from "./holds";

const MIN = 60_000;
/** Two pool tables and a snooker table, open 11:00 to 02:00. */
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 2, price: 1800, seats: 4, minutes: null },
    { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null },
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
  line: true,
  address: "",
  note: "",
};
const SAT = "2026-12-26";
const at = (minutes: number, day = SAT) => momentOf(day, minutes);
const NOW = at(20 * 60);
const [pool, snooker] = HALL.kinds;
const taken = (place: number, until: number, kind = "pool", from = NOW - 60 * MIN): Held => ({ kind, place, at: from, end: until });
const waiter = (no: number, more: Partial<Waiter> = {}): Waiter => ({ code: `Q${no}`, shopId: "s", day: SAT, no, kind: "pool", what: "中式八球", people: 2, name: `客人${no}`, phone: `604555010${no}`, status: "waiting", calledAt: null, rev: 0, createdAt: NOW - (10 - no) * MIN, updatedAt: NOW, ...more });
const FULL = [taken(1, NOW + 20 * MIN), taken(2, NOW + 50 * MIN), taken(1, NOW + 30 * MIN, "snooker")];

describe("a line", () => {
  it("is each kind's own, first come first called; one line where every kind is done at the same chairs", () => {
    const line = [waiter(3), waiter(1), waiter(2, { kind: "snooker" }), waiter(4, { status: "called" }), waiter(5, { status: "left" })];
    expect(waitingFor(HALL, "pool", line).map((one) => one.no)).toEqual([1, 3]);
    expect(waitingFor(HALL, "snooker", line).map((one) => one.no)).toEqual([2]);
    expect(aheadOf(HALL, waiter(3), line)).toBe(1);
    expect(aheadOf(HALL, waiter(4, { status: "called" }), line)).toBe(0);
    expect(waitingFor({ shared: 2 }, "pool", line).map((one) => one.no)).toEqual([1, 2, 3]);
  });

  it("says about how long, from when each table comes free, whoever's called first, and a booking on it kept", () => {
    expect(aboutWait(HALL, pool, FULL, [], 0, NOW)).toBe(20);
    expect(aboutWait(HALL, pool, FULL, [], 1, NOW)).toBe(50);
    // the third gets the first table once the first has had it for as long as people stay (two hours)
    expect(aboutWait(HALL, pool, FULL, [], 2, NOW)).toBe(140);
    expect(aboutWait(HALL, pool, FULL, [waiter(1, { status: "called" })], 0, NOW)).toBe(50);
    // booked ten minutes after it comes free: no use to anyone who waits
    expect(aboutWait(HALL, pool, [...FULL, taken(1, NOW + 150 * MIN, "pool", NOW + 30 * MIN)], [], 0, NOW)).toBe(50);
    // too far off to say, or nobody here knows
    expect(aboutWait(HALL, snooker, FULL, [], 9, NOW)).toBeNull();
    expect(aboutWait({ ...HALL, live: false }, pool, FULL, [], 0, NOW)).toBeNull();
  });

  it("keeps its claim to the next tables, so nobody books past whoever stands at the door", () => {
    const line = [waiter(1), waiter(2), waiter(3)];
    expect(lineHolds(HALL, FULL, line, NOW)).toEqual([
      { kind: "pool", place: 1, at: NOW + 20 * MIN, end: NOW + 140 * MIN },
      { kind: "pool", place: 2, at: NOW + 50 * MIN, end: NOW + 170 * MIN },
      { kind: "pool", place: 1, at: NOW + 140 * MIN, end: NOW + 260 * MIN },
    ]);
    expect(lineHolds(HALL, FULL, [], NOW)).toEqual([]);
    expect(lineHolds({ ...HALL, live: false }, FULL, line, NOW)).toEqual([]);
  });

  it("knows whose turn it could be, and who needn't wait at all", () => {
    const line = [waiter(1), waiter(2), waiter(3, { kind: "snooker" })];
    expect([...turnsNow(HALL, FULL, line, NOW)]).toEqual([]);
    expect([...turnsNow(HALL, FULL.slice(1), line, NOW)]).toEqual(["Q1"]);
    // the free one is for whoever's been called already
    expect([...turnsNow(HALL, FULL.slice(1), [waiter(1, { status: "called" }), waiter(2)], NOW)]).toEqual([]);
    // a shop that doesn't put walk-ins on its board minds its own tables: the first of each line
    expect([...turnsNow({ ...HALL, live: false }, FULL, line, NOW)]).toEqual(["Q1", "Q3"]);
    expect(noWait(HALL, pool, FULL.slice(1), [], NOW)).toBe(true);
    expect(noWait(HALL, pool, FULL.slice(1), [waiter(1)], NOW)).toBe(false);
    expect(noWait(HALL, pool, FULL, [], NOW)).toBe(false);
    expect(noWait({ ...HALL, live: false }, pool, [], [], NOW)).toBe(false);
  });

  it("takes someone who may wait, and says why not", () => {
    const ask = (more: object = {}, line: Waiter[] = [], held = FULL, now = NOW, plan = HALL, desk = false) => readWaiter({ kind: "pool", people: 2, name: " 王小明 ", phone: "604-555-0177", ...more }, plan, held, line, now, desk);
    expect(ask()).toMatchObject({ kind: { id: "pool" }, day: SAT, people: 2, name: "王小明", phone: "6045550177" });
    expect(ask({ name: " " })).toBe("name");
    expect(ask({ phone: "12" })).toBe("phone");
    expect(ask({ people: 5 })).toBe("people");
    expect(ask({ people: 1.5 })).toBe("bad");
    expect(ask({ kind: "darts" })).toBe("kind");
    expect(ask({}, [waiter(1, { phone: "6045550177" })])).toBe("many");
    expect(ask({}, [waiter(1, { phone: "6045550177", status: "left" })])).toMatchObject({ name: "王小明" });
    expect(ask({}, [], FULL.slice(1))).toBe("free");
    expect(ask({}, [], FULL, at(9 * 60))).toBe("shut");
    expect(ask({}, [], FULL, at(25 * 60 + 40))).toBe("shut");
    expect(ask({}, [], FULL, NOW, { ...HALL, line: false })).toBe("off");
    // the desk writes down whoever it likes, with no number and a table free
    expect(ask({ phone: "" }, [], FULL.slice(1), NOW, HALL, true)).toMatchObject({ phone: "", phoneKey: "" });
    expect(ask({ phone: "" })).toBe("phone");
  });

  it("moves as the desk says, and only whoever waits gives up", () => {
    const go = (status: Waiter["status"], move: Parameters<typeof moveWaiter>[1], by: "shop" | "buyer" = "shop") => {
      const got = moveWaiter({ status }, move, by, NOW);
      return got === "state" ? got : got.status;
    };
    expect(moveWaiter({ status: "waiting" }, "call", "shop", NOW)).toEqual({ status: "called", calledAt: NOW });
    expect(go("called", "call")).toBe("called");
    expect(go("called", "seat")).toBe("seated");
    expect(go("gone", "seat")).toBe("seated");
    expect(go("seated", "seat")).toBe("state");
    expect(go("called", "gone")).toBe("gone");
    expect(go("gone", "gone")).toBe("state");
    expect(go("gone", "back")).toBe("waiting");
    expect(go("waiting", "back")).toBe("state");
    expect(go("waiting", "leave")).toBe("state");
    expect(go("waiting", "leave", "buyer")).toBe("left");
    expect(go("waiting", "seat", "buyer")).toBe("state");
    expect(readLineMove({ do: "call" })).toBe("call");
    expect(readLineMove({ do: "win" })).toBeNull();
    expect(readLineMove(null)).toBeNull();
  });

  it("lasts an evening: past midnight with the shop open, over once it shuts, and at a place that never does, till six", () => {
    expect(lineDay(HALL, at(25 * 60))).toBe(SAT);
    expect(lineOver(HALL, { day: SAT }, at(25 * 60))).toBe(false);
    expect(lineOver(HALL, { day: SAT }, at(26 * 60 + 1))).toBe(true);
    expect(lineOver(HALL, { day: SAT }, at(12 * 60, "2026-12-27"))).toBe(true);
    const always = { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })) };
    expect(lineOpen(always, at(23 * 60 + 50))).toBe("open");
    expect(lineDay(always, at(24 * 60 + 10))).toBe(SAT);
    expect(lineOver(always, { day: SAT }, at(24 * 60 + 10))).toBe(false);
    expect(lineDay(always, at(30 * 60))).toBe("2026-12-27");
    expect(lineOpen(HALL, at(25 * 60 + 29))).toBe("open");
    expect(lineOpen(HALL, at(25 * 60 + 31))).toBe("shut");
  });

  it("says it on a locked phone without a name", () => {
    expect(lineMessage("called", "zh", "八号台球", waiter(13, { code: "ABC234" }), 15)).toEqual({ t: "到你了：13 号", b: "八号台球 · 位置给你留 15 分钟", u: "/tuan/q/ABC234", g: "line-ABC234" });
    expect(lineMessage("next", "en", "Corner Hall", waiter(13, { code: "ABC234" }), 15)).toMatchObject({ t: "You're next", b: "Corner Hall · 中式八球" });
    expect(shopLineMessage("zh", "hall", waiter(13, { people: 3 }))).toEqual({ t: "有人取号排队：13 号", b: "中式八球 · 3 人", u: "/tuan/my/s/hall/bookings", g: "line-hall" });
    expect(JSON.stringify([lineMessage("called", "zh", "八号台球", waiter(1), 15), shopLineMessage("en", "hall", waiter(1))])).not.toMatch(/客人|6045550/);
  });

  it("at an example shop: the kind it has the fewest of is always taken, two wait for it, and a visitor is called in seconds", () => {
    for (const minutes of [11 * 60 + 5, 15 * 60, 20 * 60 + 17, 25 * 60 + 10]) {
      const now = at(minutes);
      const day = sampleBookings(HALL, "demo", SAT, now);
      expect(day).toEqual(sampleBookings(HALL, "demo", SAT, now));
      const sat = day.filter((one) => one.kind === "snooker" && one.status === "here");
      expect(sat).toHaveLength(1);
      expect(sat[0].at).toBeLessThanOrEqual(now);
      expect(sat[0].end).toBeGreaterThan(now);
      // (the clock on it runs from the same moment a while later)
      expect(sampleBookings(HALL, "demo", SAT, Math.min(now + MIN, sat[0].end - 1)).find((one) => one.code === sat[0].code)?.at).toBe(sat[0].at);
      for (const one of day) for (const other of day) if (one !== other && one.kind === other.kind && one.place === other.place) expect(one.at < other.end && one.end > other.at).toBe(false);
    }
    const line = sampleLine(HALL, "demo", NOW);
    expect(line.map((one) => [one.no, one.kind])).toEqual([[11, "snooker"], [SAMPLE_NO, "snooker"]]);
    expect(sampleLine(HALL, "demo", at(9 * 60))).toEqual([]);
    expect(sampleLine({ ...HALL, line: false }, "demo", NOW)).toEqual([]);
    const mine = waiter(13, { createdAt: NOW });
    expect([0, 8, 15, 60].map((s) => exampleAhead(mine, NOW + s * 1000))).toEqual([2, 1, 0, 0]);
    expect(exampleCalls(mine, NOW + 15_000)).toBe(false);
    expect(exampleCalls(mine, NOW + 18_000)).toBe(true);
    // a day with no line is the day it always was
    expect(dayNow(HALL, NOW)).toBe(SAT);
  });
});

// ---------- the Worker ----------

let nth = 0;
// (whatever the tests did, what is kept is what counting again gives: T104)
afterAll(talliesHold);

let network = "";
beforeEach(() => {
  network = `198.51.102.${++nth}`;
});
interface Sent {
  session?: string;
  tail?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, sent: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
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
const LEADER = { session: SESSION.leader };

/** A hall of its own, open around the clock so the tests don't mind the hour, every table taken unless `free`. */
async function hall({ free = false, demo = false, ...plan }: Partial<BookingPlan> & { free?: boolean; demo?: boolean } = {}) {
  const slug = `line-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "other", contact: "微信 hall", members: ["leader@example.com"] }, { session: SESSION.owner }))).toBe("ok");
  const whole: BookingPlan = { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })), ...plan };
  expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, whole, LEADER))).toBe("ok");
  if (!free && !demo) for (const kind of whole.kinds) for (let place = 1; place <= kind.count; place++) expect(said(await open(slug, kind.id, place))).toBe("ok");
  return slug;
}
const open = (slug: string, kind: string, place: number, more: object = {}) => call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind, place, walkin: true, minutes: 60, ...more }, LEADER);
const take = (slug: string, more: Record<string, unknown> = {}) => call<LinePage>("POST", `/shops/${slug}/line`, { key: key(), kind: "pool", people: 2, name: "王小明", phone: "604-555-0101", ...more });
const see = (code: string, tail: string) => call<LinePage>("GET", `/line/${code}`, undefined, { tail });
const move = (code: string, what: string, session: string = SESSION.leader) => call<LineMoved>("POST", `/my/line/${code}`, { do: what }, { session });
const board = async (slug: string, session: string = SESSION.leader) => (await call<BoardPage>("GET", `/my/shops/${slug}/bookings`, undefined, { session })).data;

describe("taking a number", () => {
  it("counts from one, says how many are before it, and opens with the last four digits", async () => {
    const slug = await hall();
    expect((await call<BookPage>("GET", `/shops/${slug}/booking`)).data.line).toEqual([
      { kind: "pool", n: 0, about: 60, free: false },
      { kind: "snooker", n: 0, about: 60, free: false },
    ]);
    const first = await take(slug);
    expect(first.status).toBe(201);
    expect(first.data).toMatchObject({ ticket: { no: 1, what: "中式八球", people: 2, name: "王小明", tail: "0101", status: "waiting" }, ahead: 0, about: 60, hold: 15, over: false, shop: { slug, name: "八号台球" } });
    expect(JSON.stringify(first.data)).not.toContain("6045550101");
    const second = (await take(slug, { name: "陈太", phone: "6045550102" })).data;
    expect(second).toMatchObject({ ticket: { no: 2 }, ahead: 1, about: 60 });
    // another kind: another line, and the shop's numbers go on
    expect((await take(slug, { kind: "snooker", phone: "6045550103" })).data).toMatchObject({ ticket: { no: 3, what: "斯诺克" }, ahead: 0 });
    expect(said(await see(second.ticket.code, "9999"))).toBe("404 notfound");
    expect(said(await call("GET", `/line/${second.ticket.code}`))).toBe("404 notfound");
    expect((await see(second.ticket.code, "0102")).data.ticket.no).toBe(2);
    expect(await triesAt(second.ticket.code)).toBe(2);
    // the shop's page says how many wait
    expect((await call<ShopPage>("GET", `/shops/${slug}`)).data.booking?.line?.[0]).toMatchObject({ kind: "pool", n: 2 });
  });

  it("gives everyone their own, however many ask at once; sent twice is one, and one number waits once", async () => {
    const slug = await hall();
    const rush = await Promise.all([1, 2, 3, 4].map((n) => take(slug, { phone: `604555011${n}` })));
    expect(rush.map((one) => one.data.ticket.no).sort()).toEqual([1, 2, 3, 4]);
    const once = { key: key(), kind: "pool", people: 0, name: "李阿姨", phone: "6045550120" };
    const a = await call<LinePage>("POST", `/shops/${slug}/line`, once);
    const b = await call<LinePage>("POST", `/shops/${slug}/line`, once);
    expect(b.data.ticket.code).toBe(a.data.ticket.code);
    expect(said(await call("POST", `/shops/${slug}/line`, { ...once, phone: "6045550121" }))).toBe("409 inuse");
    expect(said(await take(slug, { phone: "6045550120" }))).toBe("409 many");
  });

  it("isn't needed with one free, nor to be had where the shop has no line", async () => {
    const slug = await hall({ free: true });
    expect((await call<BookPage>("GET", `/shops/${slug}/booking`)).data.line?.every((one) => one.free)).toBe(true);
    expect(said(await take(slug))).toBe("409 free");
    const none = await hall({ line: false });
    expect((await call<BookPage>("GET", `/shops/${none}/booking`)).data.line).toBeUndefined();
    expect(said(await take(none))).toBe("503 off");
    expect(said(await take(await hall({ on: false }), {}))).toBe("503 off");
    expect(said(await take(slug, { name: "" }))).toBe("400 name");
    expect(said(await call("POST", "/shops/nobody-here/line", { key: key() }))).toBe("404 notfound");
  });

  it("given up, the next one moves up; it can't be given up twice", async () => {
    const slug = await hall();
    const first = (await take(slug)).data.ticket;
    const second = (await take(slug, { phone: "6045550102" })).data.ticket;
    expect(said(await call("POST", `/line/${first.code}`, { do: "leave" }, { tail: "0102" }))).toBe("404 notfound");
    expect((await call<LinePage>("POST", `/line/${first.code}`, { do: "leave" }, { tail: "0101" })).data.ticket.status).toBe("left");
    expect(said(await call("POST", `/line/${first.code}`, { do: "leave" }, { tail: "0101" }))).toBe("409 state");
    expect(said(await call("POST", `/line/${second.code}`, { do: "call" }, { tail: "0102" }))).toBe("400 bad");
    expect((await see(second.code, "0102")).data.ahead).toBe(0);
    // and may wait again, with a new one
    expect((await take(slug)).data.ticket.no).toBe(3);
  });

  it("isn't passed by somebody who books the next free table from home", async () => {
    const slug = await hall({ kinds: [{ ...HALL.kinds[0], count: 1 }] });
    const soon = async () => {
      const { plan, held, now } = (await call<BookPage>("GET", `/shops/${slug}/booking`)).data;
      return { plan, held, now };
    };
    const before = await soon();
    await take(slug);
    const after = await soon();
    expect(after.held).toHaveLength(before.held.length + 1);
    const step = 30 * MIN;
    const start = Math.ceil((Date.now() + 65 * MIN) / step) * step;
    const book = (when: number) => call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "pool", at: when, minutes: 60, people: 2, name: "陈太", phone: "6045550130" });
    // (the table comes free in an hour, and it's the line's then)
    if (openAt(before.plan, start + 60 * MIN).open) expect(said(await book(start))).toBe("409 full");
    expect(said(await book(momentOf(vancouverDay(Date.now() + 86_400_000), 19 * 60)))).toBe("ok");
  });
});

describe("the desk", () => {
  it("sees who waits, calls them in, and opens a table under their name", async () => {
    const slug = await hall({ kinds: [HALL.kinds[0]] });
    const { code } = (await take(slug, { people: 3 })).data.ticket;
    expect((await board(slug)).line).toMatchObject([{ no: 1, name: "王小明", phone: "6045550101", people: 3, status: "waiting" }]);
    expect((await call<MyHome>("GET", "/my", undefined, LEADER)).data.shops.find((one) => one.slug === slug)?.booking).toMatchObject({ waiting: 1 });
    expect((await move(code, "call")).data.waiter).toMatchObject({ status: "called" });
    const mine = (await see(code, "0101")).data;
    expect(mine.ticket).toMatchObject({ status: "called" });
    expect(mine.ticket.calledAt).toBeGreaterThan(0);
    // both tables are in use: nowhere to seat them yet
    const seat = (place: number) => open(slug, "pool", place, { line: code, minutes: null, name: "别人" });
    expect(said(await seat(1))).toBe("409 full");
    expect((await see(code, "0101")).data.ticket.status).toBe("called");
    const [busy] = (await board(slug)).bookings;
    await call("POST", `/my/bookings/${busy.code}`, { do: "done" }, LEADER);
    const sat = await seat(busy.place);
    expect(sat.data.booking).toMatchObject({ status: "here", source: "walkin", name: "王小明", phone: "6045550101", people: 3, place: busy.place });
    expect((await see(code, "0101")).data.ticket.status).toBe("seated");
    expect((await board(slug)).line).toMatchObject([{ status: "seated" }]);
    expect((await call<BookPage>("GET", `/shops/${slug}/booking`)).data.line?.[0]).toMatchObject({ n: 0, free: false });
  });

  it("passes over someone who isn't there, and puts them back where they were", async () => {
    const slug = await hall();
    const first = (await take(slug)).data.ticket;
    const second = (await take(slug, { phone: "6045550102" })).data.ticket;
    await move(first.code, "call");
    expect((await move(first.code, "gone")).data.waiter.status).toBe("gone");
    expect(said(await move(first.code, "gone"))).toBe("409 state");
    expect((await see(second.code, "0102")).data.ahead).toBe(0);
    expect((await move(first.code, "back")).data.waiter).toMatchObject({ status: "waiting", calledAt: null });
    expect((await see(second.code, "0102")).data.ahead).toBe(1);
  });

  it("writes down someone with no phone in their hand, and is the shop's alone", async () => {
    const slug = await hall({ free: true });
    const add = (more: object = {}, sent: Sent = LEADER) => call<LineMoved>("POST", `/my/shops/${slug}/line`, { key: key(), kind: "pool", people: 2, name: "赵先生", phone: "", ...more }, sent);
    const made = await add();
    expect(made.data.waiter).toMatchObject({ no: 1, name: "赵先生", phone: "", status: "waiting" });
    expect(said(await add({ name: "" }))).toBe("400 name");
    expect(said(await add({ people: 9 }))).toBe("400 people");
    expect(said(await add({}, {}))).toBe("401 signin");
    expect(said(await add({}, { session: SESSION.visitor }))).toBe("403 forbidden");
    expect(said(await move(made.data.waiter.code, "call", SESSION.visitor))).toBe("403 forbidden");
    expect(said(await move("ABC234", "call"))).toBe("404 notfound");
    expect(said(await move(made.data.waiter.code, "win"))).toBe("400 bad");
    // nobody opens it on a phone: it has no last four
    expect(said(await see(made.data.waiter.code, ""))).toBe("404 notfound");
  });

  it("tells a phone that asked", async () => {
    const slug = await hall();
    const { code } = (await take(slug)).data.ticket;
    const sub = { endpoint: "https://web.push.apple.com/line-test", keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } };
    expect((await call<PushState>("POST", `/line/${code}/push`, { do: "on", sub, lang: "zh" }, { tail: "0101" })).data.on).toBe(true);
    expect(said(await call("POST", `/line/${code}/push`, { do: "on", sub, lang: "zh" }, { tail: "0102" }))).toBe("404 notfound");
    expect((await call<PushState>("POST", `/line/${code}/push`, { do: "off", sub, lang: "zh" }, { tail: "0101" })).data.on).toBe(false);
  });

  it("at an example shop, plays along: a visitor's number comes after the two who wait", async () => {
    const slug = await hall({ demo: true });
    const { line, plan, held, now } = (await call<BookPage>("GET", `/shops/${slug}/booking`)).data;
    expect(line?.find((one) => one.kind === "snooker")).toEqual({ kind: "snooker", n: 2, about: 25, free: false });
    expect(freeNow(plan, held, now).find((one) => one.kind === "snooker")?.free).toBe(0);
    const got = (await take(slug, { kind: "snooker" })).data;
    expect(got).toMatchObject({ ticket: { no: 13, status: "waiting" }, ahead: 2, about: 25, shop: { demo: true } });
    // a visitor who looks at its board sees them, the visitor's own name covered
    const look = await board(slug, `tuan-look--${slug}`);
    expect(look.line.map((one) => [one.no, one.name])).toEqual([[11, "周老师"], [12, "Lucy"], [13, "王**"]]);
    expect(look.line[2].phone).toBe("••••••••••");
    expect(said(await move(got.ticket.code, "call", `tuan-look--${slug}`))).toBe("409 demo");
  });
});
