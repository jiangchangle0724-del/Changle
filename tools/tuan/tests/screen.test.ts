// 店里的大屏 (T87): the rules (src/engine/screen.ts), then the Worker with a local D1: what the screen on a
// hall's wall is told, which anyone may ask for.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, BoardMoved, BookingSetup, LineMoved, LinePage, Made, ScreenPage } from "../src/api";
import { freeNow, momentOf, type BookingPlan, type Held } from "../src/engine/booking";
import { makeCode } from "../src/engine/ids";
import { callsOf, newCalls, sampleCalls, tilesOf, waitingNos } from "../src/engine/screen";
import type { Waiter } from "../src/engine/line";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

const MIN = 60_000;
/** Three pool tables and a snooker table, open 11:00 to 02:00. */
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 4, minutes: null },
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
const NOW = momentOf("2026-12-26", 20 * 60);
const waiter = (no: number, status: Waiter["status"], calledAt: number | null = null): Pick<Waiter, "no" | "what" | "status" | "calledAt"> => ({ no, what: "斯诺克", status, calledAt });
const taken = (place: number, from: number, until: number, kind = "pool"): Held => ({ kind, place, at: NOW + from * MIN, end: NOW + until * MIN });

describe("what's on the screen", () => {
  it("is the numbers called, the last one first, till they sit down or it's long past; and those that wait, in order", () => {
    const line = [waiter(9, "waiting"), waiter(4, "called", NOW - 2 * MIN), waiter(5, "called", NOW - 5_000), waiter(3, "called", NOW - 25 * MIN), waiter(2, "seated"), waiter(6, "gone"), waiter(8, "waiting"), waiter(7, "left")];
    expect(callsOf(line, NOW)).toEqual([{ no: 5, what: "斯诺克", at: NOW - 5_000 }, { no: 4, what: "斯诺克", at: NOW - 2 * MIN }]);
    expect(waitingNos(line)).toEqual([8, 9]);
    // as many as there's room for
    expect(callsOf([1, 2, 3, 4, 5, 6].map((no) => waiter(no, "called", NOW - no * 1000)), NOW).map((one) => one.no)).toEqual([1, 2, 3, 4]);
  });

  it("says each call once, and one called again again, in the order they were called", () => {
    const call = (no: number, at: number) => ({ no, what: "斯诺克", at });
    expect(newCalls([], [call(6, 30), call(5, 20)]).map((one) => one.no)).toEqual([5, 6]);
    expect(newCalls([call(5, 20)], [call(6, 30), call(5, 20)]).map((one) => one.no)).toEqual([6]);
    expect(newCalls([call(6, 30), call(5, 20)], [call(5, 40), call(6, 30)]).map((one) => one.no)).toEqual([5]);
    expect(newCalls([call(6, 30)], [])).toEqual([]);
  });

  it("is every table, free as the shop's own page counts it: for half an hour or more", () => {
    const held = [taken(1, -30, 30), taken(2, 20, 80), taken(3, 45, 105)];
    expect(tilesOf(HALL, held, NOW).map(({ kind, tables }) => [kind?.id, tables])).toEqual([["pool", [false, false, true]], ["snooker", [true]]]);
    for (const [at, one] of freeNow(HALL, held, NOW).entries()) expect(tilesOf(HALL, held, NOW)[at].tables.filter(Boolean)).toHaveLength(one.free);
    // chairs every kind shares are one group of them; and nothing's free where it's shut
    expect(tilesOf({ ...HALL, shared: 2 }, [taken(1, -30, 30)], NOW)).toEqual([{ kind: null, tables: [false, true] }]);
    expect(tilesOf(HALL, [], momentOf("2026-12-26", 5 * 60)).flatMap((one) => one.tables)).toEqual([false, false, false, false]);
  });

  it("at an example hall someone's called every minute, while it's open", () => {
    const [one] = sampleCalls(HALL, NOW + 12_345);
    expect(one).toEqual({ no: 10, what: "斯诺克", at: NOW });
    expect(newCalls([one], sampleCalls(HALL, NOW + 59_000))).toEqual([]);
    expect(newCalls([one], sampleCalls(HALL, NOW + 61_000))).toHaveLength(1);
    expect(sampleCalls(HALL, momentOf("2026-12-26", 5 * 60))).toEqual([]);
    expect(sampleCalls({ ...HALL, line: false }, NOW)).toEqual([]);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.104.${++nth}`;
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
  const slug = `screen-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "play", contact: "微信 hall", members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
  expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...HALL, week: HALL.week.map(() => ({ from: 0, to: 1440 })), ...plan }, SESSION.leader))).toBe("ok");
  return slug;
}
const see = (slug: string) => call<ScreenPage>("GET", `/shops/${slug}/screen`);

describe("the screen on the wall", () => {
  it("is for anyone in the room: the tables, the numbers called and those that wait, and nobody's name or phone", async () => {
    const slug = await hall({ kinds: HALL.kinds.slice(1) });
    expect((await see(slug)).data).toMatchObject({ shop: { slug, name: "八号台球" }, calls: [], waiting: [], held: [] });
    expect(said(await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind: "snooker", place: 1, walkin: true, minutes: 60 }, SESSION.leader))).toBe("ok");
    const codes: string[] = [];
    for (const n of [1, 2, 3]) {
      const got = await call<LinePage>("POST", `/shops/${slug}/line`, { key: key(), kind: "snooker", people: 2, name: `王小明${n}`, phone: `604555010${n}` });
      expect(said(got)).toBe("ok");
      codes.push(got.data.ticket.code);
    }
    const before = (await see(slug)).data;
    expect(before.waiting).toEqual([1, 2, 3]);
    expect(before.line).toMatchObject([{ kind: "snooker", n: 3, free: false }]);
    expect(said(await call<LineMoved>("POST", `/my/line/${codes[1]}`, { do: "call" }, SESSION.leader))).toBe("ok");
    const { data } = await see(slug);
    expect(data.calls).toMatchObject([{ no: 2, what: "斯诺克" }]);
    expect(data.waiting).toEqual([1, 3]);
    expect(newCalls(before.calls, data.calls)).toHaveLength(1);
    expect(JSON.stringify(data)).not.toMatch(/王小明|604555010/);
    for (const code of codes) expect(JSON.stringify(data)).not.toContain(code);
    // sat down, it's off the screen
    expect(said(await call<LineMoved>("POST", `/my/line/${codes[1]}`, { do: "seat" }, SESSION.leader))).toBe("ok");
    expect((await see(slug)).data.calls).toEqual([]);
  });

  it("has nothing to show where a shop takes no bookings; an example hall's calls by itself; and its short address leads there", async () => {
    expect(said(await see(await hall({ on: false })))).toBe("503 off");
    expect(said(await see("nobody-here"))).toBe("404 notfound");
    const demo = await see(await hall({ demo: true }));
    expect(demo.data.calls).toMatchObject([{ no: 10 }]);
    expect(demo.data.waiting).toEqual([11, 12]);
    const typed = await worker.fetch(new Request("https://changle.ca/tuan/s/some-hall/screen", { redirect: "manual" }), env);
    expect([typed.status, typed.headers.get("location")]).toEqual([302, "https://changle.ca/tuan/my/s/some-hall/screen"]);
  });
});
