// Who's been before (T92): how often a number came and how often it booked and didn't come, on the shop's board; and a
// shop that asks to be asked about the second kind. The rules (src/engine/booking.ts), then the Worker with a local D1.
// Made-up people only.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { type ApiError, type BoardMoved, type BoardPage, type BookingPage, type BookingSetup, type HelpersPage, type Made } from "../src/api";
import { MISSED_MS, PAST_MS, readBookingPlan, samplePast, waitsFor, type BookingPlan } from "../src/engine/booking";
import { makeCode } from "../src/engine/ids";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

const MIN = 60_000;
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 6, minutes: null }],
  shared: 0,
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })),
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

describe("whose booking waits for the shop", () => {
  it("nobody's, theirs who didn't come before, or everyone's", () => {
    expect(waitsFor({ ask: false }, { missed: 3 })).toBe(false);
    expect(waitsFor({ ask: false, wary: true }, { missed: 1 })).toBe(true);
    expect(waitsFor({ ask: false, wary: true }, { missed: 0 })).toBe(false);
    expect(waitsFor({ ask: false, wary: true }, undefined)).toBe(false);
    expect(waitsFor({ ask: true }, undefined)).toBe(true);
  });
  it("is kept with the plan, and says nothing where every one is asked about", () => {
    expect(readBookingPlan({ ...HALL, wary: true })).toEqual({ ...HALL, wary: true });
    expect(readBookingPlan({ ...HALL, ask: true, wary: true })).toEqual({ ...HALL, ask: true });
    expect(readBookingPlan({ ...HALL, wary: "yes" })).toEqual(HALL);
  });
  it("at an example hall is made up, the same for a number every time", () => {
    const now = Date.parse("2026-12-26T20:00:00Z");
    const one = samplePast("s", "6045550112", now);
    expect(samplePast("s", "6045550112", now)).toEqual(one);
    const many = Array.from({ length: 100 }, (_, n) => samplePast("s", `60455501${String(n).padStart(2, "0")}`, now));
    expect(many.every((past) => past.came >= 0 && past.came < 9 && (past.last === null) === (past.came === 0))).toBe(true);
    expect(many.filter((past) => past.missed).length).toBeGreaterThan(3);
    expect(many.filter((past) => past.missed).length).toBeLessThan(25);
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
beforeEach(() => {
  network = `198.51.106.${++nth}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string, more: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network, ...more });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);

async function hall(more: Partial<BookingPlan> = {}, demo = false): Promise<string> {
  const slug = `past-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "play", contact: "微信 hall", members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
  expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...HALL, ...more }, SESSION.leader))).toBe("ok");
  return slug;
}
/** The next half hour, or so many of them later. */
const slot = (later = 0) => Math.ceil((Date.now() + 5 * MIN) / (30 * MIN)) * 30 * MIN + later * 30 * MIN;
const book = (slug: string, name: string, phone: string, at = slot()) => call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "pool", at, minutes: 60, people: 2, name, phone });
const act = (code: string, move: object) => call<BoardMoved>("POST", `/my/bookings/${code}`, move, SESSION.leader);
/** The board of the day a booking is on (late in the evening the next one is often tomorrow's), or today's. */
const board = async (slug: string, session: string = SESSION.leader, see = "") => (await call<BoardPage>("GET", `/my/shops/${slug}/bookings${see && `?see=${see}`}`, undefined, session)).data;
const longAgo = (code: string, ms: number) => env.DB.prepare("UPDATE bookings SET at = at - ?2, end_at = end_at - ?2, here_at = here_at - ?2, done_at = done_at - ?2 WHERE code = ?1").bind(code, ms).run();

describe("who has been before", () => {
  it("is on the board beside whoever is still to come: how often they came, when last, and how often they didn't", async () => {
    const slug = await hall();
    const { code: first, at: then } = (await book(slug, "王小明", "604-555-0101")).data.booking;
    expect((await board(slug)).past).toEqual({ [first]: { came: 0, last: null, missed: 0 } });
    // they come, and go
    expect(said(await act(first, { do: "here" }))).toBe("ok");
    expect((await board(slug)).past[first]).toEqual({ came: 0, last: null, missed: 0 });
    expect(said(await act(first, { do: "done" }))).toBe("ok");
    const second = (await book(slug, "小明", "(604) 555-0101", slot(4))).data.booking.code;
    expect((await board(slug, SESSION.leader, second)).past).toEqual({ [second]: { came: 1, last: then, missed: 0 } });
    // the next time they book and don't come; somebody else's number has none of it
    expect(said(await act(second, { do: "noshow" }))).toBe("ok");
    const third = (await book(slug, "王小明", "6045550101", slot(8))).data.booking.code;
    const other = (await book(slug, "李阿姨", "604-555-0102", slot(8))).data.booking.code;
    expect((await board(slug, SESSION.leader, third)).past).toMatchObject({ [third]: { came: 1, missed: 1 }, [other]: { came: 0, missed: 0 } });
    // (someone who may work the board and not see customers: how often, and nobody's name)
    const helped = await call<HelpersPage>("POST", `/my/shops/${slug}/helpers`, { do: "add", email: "helper@example.com", rights: ["handle"] }, SESSION.leader);
    expect(said(helped)).toBe("ok");
    const theirs = await board(slug, SESSION.helper, third);
    expect(theirs.past[third]).toMatchObject({ came: 1, missed: 1 });
    expect(JSON.stringify(theirs)).not.toMatch(/王小明|6045550101/);
  });

  it("goes back a year for coming, half a year for not coming, and no further", async () => {
    const slug = await hall({ wary: true });
    const came = (await book(slug, "王小明", "604-555-0101")).data.booking.code;
    await act(came, { do: "here" });
    await act(came, { do: "done" });
    const missed = (await book(slug, "王小明", "604-555-0101", slot(3))).data.booking.code;
    await act(missed, { do: "noshow" });
    await longAgo(missed, MISSED_MS - 86_400_000);
    await longAgo(came, PAST_MS - 86_400_000);
    const next = await book(slug, "王小明", "604-555-0101", slot(6));
    expect(next.data.booking.status).toBe("new");
    const on = next.data.booking.code;
    expect((await board(slug, SESSION.leader, on)).past[on]).toMatchObject({ came: 1, missed: 1 });
    await longAgo(missed, 2 * 86_400_000);
    await longAgo(came, 2 * 86_400_000);
    expect((await board(slug, SESSION.leader, on)).past[on]).toEqual({ came: 0, last: null, missed: 0 });
  });

  it("has the shop asked about whoever didn't come, where it wants to be; the rest are booked at once", async () => {
    const slug = await hall({ wary: true });
    const first = await book(slug, "王小明", "604-555-0101");
    expect(first.data.booking.status).toBe("confirmed");
    await act(first.data.booking.code, { do: "noshow" });
    const again = await book(slug, "王小明", "604-555-0101", slot(4));
    expect(again.data.booking.status).toBe("new");
    expect((await book(slug, "李阿姨", "604-555-0102", slot(4))).data.booking.status).toBe("confirmed");
    // the shop says yes; moved to another time, it's asked again
    expect((await act(again.data.booking.code, { do: "confirm" })).data.booking.status).toBe("confirmed");
    const moved = await call<BookingPage>("POST", `/bookings/${again.data.booking.code}`, { do: "move", kind: "pool", at: slot(6), minutes: 60, people: 2 }, undefined, { "x-tail": "0101" });
    expect(said(moved)).toBe("ok");
    expect(moved.data.booking.status).toBe("new");
    // where the shop doesn't ask, they're booked at once like anyone
    const easy = await hall();
    await act((await book(easy, "王小明", "604-555-0101")).data.booking.code, { do: "noshow" });
    expect((await book(easy, "王小明", "604-555-0101", slot(4))).data.booking.status).toBe("confirmed");
  });

  it("an example hall's are made up for its made-up people, and a visitor's own are its own", async () => {
    const slug = await hall({}, true);
    const { bookings, past } = await board(slug, `tuan-look--${slug}`);
    const known = bookings.filter((one) => one.phone && ["new", "confirmed", "here"].includes(one.status));
    expect(Object.keys(past).sort()).toEqual(known.map((one) => one.code).sort());
  });
});
