// 有位告诉我 (T128): a time that's full, and the phones that want to hear when a place frees up. The rules
// (src/engine/seats.ts), then the Worker with a local D1. Made-up people only.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAIL_HEADER, type ApiError, type BoardPage, type BookingPage, type BookPage, type Made, type SeatsPage, type WaitState } from "../src/api";
import { momentOf, sampleBookings, startTimes, type BookingPlan, type Held } from "../src/engine/booking";
import { makeCode } from "../src/engine/ids";
import { seatMessage } from "../src/engine/push";
import { nearestFree, readSeatWanted, sampleSeats, seatCounts, seatHour, seatsFree, seatsToTell, seatUntil, SEAT_AHEAD } from "../src/engine/seats";
import { dayAfter, vancouverDay, vancouverTime } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

const MIN = 60_000;
const HOUR = 60 * MIN;
const week = Array.from({ length: 7 }, () => ({ from: 660, to: 1560 }));
/** A hall with one snooker table and two for pool, open 11:00 to 02:00 every day but its days off. */
const HALL: BookingPlan = {
  on: true, unit: "table", shared: 0, week, shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: false, address: "", note: "",
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 2, price: 1800, seats: 4, minutes: null },
    { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null },
  ],
};
// Saturday, 26 December 2026, at noon
const SAT = "2026-12-26";
const NOON = vancouverTime(SAT, 12, 0);
const at = (hour: number, day = SAT) => momentOf(day, hour * 60);
const wanted = { kind: "snooker", day: SAT, at: at(19), minutes: 120 };
const taken = (from: number, to: number, kind = "snooker", place = 1): Held => ({ kind, place, at: at(from), end: at(to) });

describe("a time somebody waits for", () => {
  it("is one the shop has: its kind, its day, how long, and when", () => {
    expect(readSeatWanted({ ...wanted, do: "on", name: "x" }, HALL, NOON)).toEqual(wanted);
    expect(readSeatWanted({ ...wanted, at: null }, HALL, NOON)).toEqual({ ...wanted, at: null });
    for (const bad of [{ kind: "darts" }, { day: "2026-12-25" }, { day: "2027-03-01" }, { day: 5 }, { minutes: 45 }, { minutes: 300 }, { at: at(19) + MIN }, { at: at(11) }, { at: at(3, dayAfter(SAT, 1)) }, { at: "19:00" }, { at: undefined }])
      expect(readSeatWanted({ ...wanted, ...bad }, HALL, NOON), JSON.stringify(bad)).toBeNull();
    expect(readSeatWanted(wanted, { ...HALL, shut: [SAT] }, NOON)).toBeNull();
    expect(readSeatWanted(wanted, { ...HALL, on: false }, NOON)).toBeNull();
  });

  it("is full or free as the day stands, and nothing to wait for once it's past", () => {
    expect(seatsFree(HALL, wanted, [taken(18, 20)], NOON)).toBe(0);
    expect(seatsFree(HALL, wanted, [taken(15, 19)], NOON)).toBe(1);
    expect(seatsFree(HALL, { ...wanted, kind: "pool" }, [taken(18, 20, "pool", 2)], NOON)).toBe(1);
    // any time that day: free once one of them is
    expect(seatsFree(HALL, { ...wanted, at: null }, [taken(11, 26)], NOON)).toBe(0);
    expect(seatsFree(HALL, { ...wanted, at: null }, [taken(11, 24)], NOON)).toBe(1);
    expect(seatsFree(HALL, wanted, [], at(19) + MIN)).toBeNull();
    expect(seatsFree(HALL, { ...wanted, kind: "darts" }, [], NOON)).toBeNull();
    // the last moment to book it: as late as the shop takes one, for any time the day's last
    expect(seatUntil(HALL, wanted, NOON)).toBe(at(19));
    expect(seatUntil({ ...HALL, lead: 90 }, wanted, NOON)).toBe(at(17.5));
    expect(seatUntil(HALL, { ...wanted, at: null }, NOON)).toBe(at(24));
  });

  it("is told of in the order they asked, no more at a time than there are places, the first with a head start", () => {
    const waiting = (...told: (number | null)[]) => told.map((toldAt, n) => ({ n, toldAt }));
    const now = NOON;
    expect(seatsToTell(waiting(null, null, null), 1, now).map((one) => one.n)).toEqual([0]);
    expect(seatsToTell(waiting(null, null, null), 2, now).map((one) => one.n)).toEqual([0, 1]);
    expect(seatsToTell(waiting(now - MIN, null, null), 1, now)).toEqual([]);
    expect(seatsToTell(waiting(now - MIN, null, null), 2, now).map((one) => one.n)).toEqual([1]);
    expect(seatsToTell(waiting(now - SEAT_AHEAD, null, null), 1, now).map((one) => one.n)).toEqual([1]);
    expect(seatsToTell(waiting(null), 0, now)).toEqual([]);
    // not in the night, unless it's now or never
    const night = vancouverTime(SAT, 2, 0);
    expect([seatHour(NOON, at(19)), seatHour(night, at(19)), seatHour(vancouverTime(SAT, 23, 30), at(25)), seatHour(vancouverTime(SAT, 8, 0), at(19))]).toEqual([true, false, true, true]);
  });

  it("has others beside it: the nearest free before and after", () => {
    const times = startTimes(HALL, HALL.kinds[1], SAT, 120, [taken(18, 20)], NOON);
    expect(nearestFree(times, at(19)).map((time) => time.at)).toEqual([at(16), at(20)]);
    expect(nearestFree(times, at(12)).map((time) => time.at)).toEqual([at(12.5)]);
    expect(nearestFree([], at(12))).toEqual([]);
  });

  it("is a line on the shop's board, by when; an example hall has a few made up", () => {
    const one = { kind: "snooker", at: at(19) };
    expect(seatCounts([{ ...one, at: null }, one, { ...one, at: at(18) }, one])).toEqual([{ ...one, at: at(18), n: 1 }, { ...one, n: 2 }, { ...one, at: null, n: 1 }]);
    const day = sampleBookings(HALL, "demo", SAT, NOON);
    const made = sampleSeats(HALL, SAT, day, NOON);
    expect(made.length).toBeLessThanOrEqual(5);
    for (const each of made) expect(startTimes(HALL, HALL.kinds.find((kind) => kind.id === each.kind)!, SAT, each.minutes, day, NOON).find((time) => time.at === each.at)?.free ?? 0, JSON.stringify(each)).toBe(0);
  });

  it("is said on a phone with the shop, what and when, and opens the page with it picked", () => {
    const shop = { slug: "eight", name: "八号台球" };
    expect(seatMessage("zh", shop, "斯诺克", wanted)).toEqual({ t: "有位了，先到先得", b: "八号台球 · 斯诺克 · 12月26日 周六 19:00–21:00", u: `/tuan/s/eight/book?kind=snooker&day=${SAT}&long=120&at=${at(19)}`, g: "seat-eight" });
    expect(seatMessage("en", shop, "Snooker", { ...wanted, at: null })).toMatchObject({ t: "A spot opened up", b: "八号台球 · Snooker · Sat Dec 26", u: `/tuan/s/eight/book?kind=snooker&day=${SAT}&long=120` });
  });
});

// ---------- the Worker ----------

let nth = 0;
let network = "";
let clock: ReturnType<typeof vi.spyOn>;
/** The day after tomorrow at noon: always day, always ahead. */
const START = vancouverTime(dayAfter(vancouverDay(Date.now()), 2), 12, 0);
const DAY = vancouverDay(START);
const tonight = (hour: number) => momentOf(DAY, hour * 60);
beforeEach(() => {
  network = `198.51.100.${200 + ++nth}`;
  clock = vi.spyOn(Date, "now").mockReturnValue(START);
});
afterEach(() => void clock.mockRestore());
const goTo = (now: number) => void vi.mocked(Date.now).mockReturnValue(now);

interface Sent {
  session?: string;
  tail?: string;
}
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, { session, tail }: Sent = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (tail) headers.set(TAIL_HEADER, tail);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);
const b64 = (data: Uint8Array) => btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hall(plan: Partial<BookingPlan> = {}, demo = false): Promise<string> {
  const slug = `seat-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "other", contact: "微信 hall", members: ["leader@example.com"] }, { session: SESSION.owner }))).toBe("ok");
  expect(said(await save(slug, plan))).toBe("ok");
  return slug;
}
const save = (slug: string, plan: Partial<BookingPlan> = {}) => call("POST", `/my/shops/${slug}/booking`, { ...HALL, ...plan }, { session: SESSION.leader });
let people = 100;
const book = async (slug: string, more: Record<string, unknown> = {}) => (await call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "snooker", at: tonight(19), minutes: 120, people: 2, name: "王小明", phone: `604555${String(++people).padStart(4, "0")}`, ...more })).data.booking;
const drop = (one: { code: string; tail: string }) => call("POST", `/bookings/${one.code}`, { do: "cancel" }, { tail: one.tail });
/** Every push so far (the stand-in gives each once). */
const sent: string[] = [];
/** A phone, and how often it was told. */
async function phone(name: string) {
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const endpoint = `https://push.test/seat-${name}-${makeCode(() => Math.random(), 8, true)}`;
  const sub = { endpoint, keys: { p256dh: b64(new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } };
  const told = async () => {
    sent.push(...((await (await env.ROOMS.fetch("https://rooms.test/test/pushes")).json()) as { endpoint: string }[]).map((one) => one.endpoint));
    return sent.filter((one) => one === endpoint).length;
  };
  return { sub, told };
}
const ask = (slug: string, more: Record<string, unknown> = {}) => call<WaitState>("POST", `/shops/${slug}/booking/wait`, { do: "on", kind: "snooker", day: DAY, at: tonight(19), minutes: 120, lang: "zh", ...more });
/** The timer, ten minutes on. */
const tick = async (now: number) => {
  goTo(now);
  await worker.scheduled({ scheduledTime: Math.floor(now / 86_400_000) * 86_400_000 + 3 * HOUR } as ScheduledController, env);
};

describe("a hall that's full tonight", () => {
  it("tells whoever asked first as soon as somebody calls off, the next one ten minutes later", async () => {
    const slug = await hall();
    const theirs = await book(slug);
    const [first, second, third] = [await phone("first"), await phone("second"), await phone("third")];
    // what's free needs no waiting
    expect((await ask(slug, { at: tonight(15) })).data).toEqual({ on: false, here: true });
    // noted at once, and wired when the phone says yes
    const noted = await ask(slug);
    expect(noted.status).toBe(201);
    expect((await call<WaitState>("POST", `/shops/${slug}/booking/wait`, { do: "on", token: noted.data.token, sub: first.sub, lang: "zh" })).data.on).toBe(true);
    goTo(START + MIN);
    for (const one of [second, third]) expect((await ask(slug, { sub: one.sub })).data.on).toBe(true);
    // (one that can't be told counts too)
    const quiet = (await ask(slug, { at: null, minutes: 240 })).data;
    expect(quiet.here).toBe(true);

    // the shop sees how many, not who
    const board = (await call<BoardPage>("GET", `/my/shops/${slug}/bookings?day=${DAY}`, undefined, { session: SESSION.leader })).data;
    expect(board.seats).toEqual([{ kind: "snooker", at: tonight(19), n: 3 }]);
    const look = async () => (await call<SeatsPage>("POST", "/seats", { tokens: [noted.data.token, "0".repeat(24)] })).data.seats;
    expect(await look()).toEqual(["full", null]);

    await tick(START + 2 * MIN);
    expect([await first.told(), await second.told(), await third.told()]).toEqual([0, 0, 0]);
    // called off: the first hears, nobody else yet
    goTo(START + 5 * MIN);
    expect(said(await drop(theirs))).toBe("ok");
    expect([await first.told(), await second.told(), await third.told()]).toEqual([1, 0, 0]);
    expect(await look()).toEqual(["free", null]);
    await tick(START + 6 * MIN);
    expect([await first.told(), await second.told(), await third.told()]).toEqual([1, 0, 0]);
    // nobody took it: the next in line hears too
    await tick(START + 16 * MIN);
    expect([await first.told(), await second.told(), await third.told()]).toEqual([1, 1, 0]);

    // taken: they all wait again, and hear again
    goTo(START + 17 * MIN);
    const again = await book(slug);
    await tick(START + 26 * MIN);
    expect([await first.told(), await second.told(), await third.told()]).toEqual([1, 1, 0]);
    goTo(START + 40 * MIN);
    expect(said(await drop(again))).toBe("ok");
    expect([await first.told(), await second.told(), await third.told()]).toEqual([2, 1, 0]);

    // waits no more
    expect((await call<WaitState>("POST", `/shops/${slug}/booking/wait`, { do: "off", tokens: [noted.data.token] })).data).toEqual({ on: false });
    expect(await look()).toEqual([null, null]);
    // past, and swept
    await worker.scheduled({ scheduledTime: Math.ceil(tonight(26) / 86_400_000) * 86_400_000 } as ScheduledController, env);
    goTo(tonight(26));
    await worker.scheduled({ scheduledTime: Math.ceil(tonight(26) / 86_400_000) * 86_400_000 } as ScheduledController, env);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM seat_waits w JOIN shops s ON s.id = w.shop_id WHERE s.slug = ?").bind(slug).first("n")).toBe(0);
  });

  it("tells of a table more, a shorter evening of somebody's, and one word for two of its times", async () => {
    const slug = await hall();
    await book(slug);
    const mine = await phone("mine");
    for (const hour of [18, 19]) expect((await ask(slug, { at: tonight(hour), sub: mine.sub })).data.on).toBe(true);
    expect(await mine.told()).toBe(0);
    expect(said(await save(slug, { kinds: [HALL.kinds[0], { ...HALL.kinds[1], count: 2 }] }))).toBe("ok");
    expect(await mine.told()).toBe(1);
    // asked twice for the same, a phone waits once
    expect((await ask(slug, { at: tonight(20.5), sub: mine.sub })).data.here).toBe(true);
  });

  it("lets the night be, unless it's for tonight", async () => {
    const slug = await hall({ week: week.map(() => ({ from: 0, to: 1440 })) });
    const later = await phone("later");
    const evening = await book(slug);
    expect((await ask(slug, { sub: later.sub })).data.on).toBe(true);
    // the night before, at two
    goTo(tonight(2));
    expect(said(await drop(evening))).toBe("ok");
    expect(await later.told()).toBe(0);
    await tick(tonight(7.5));
    expect(await later.told()).toBe(0);
    await tick(tonight(8.2));
    expect(await later.told()).toBe(1);
  });

  it("keeps nothing at an example hall, and nothing the shop has no such time for", async () => {
    const demo = await hall({ kinds: [HALL.kinds[1]] }, true);
    const { plan, held, now } = (await call<BookPage>("GET", `/shops/${demo}/booking`)).data;
    const days = [DAY, dayAfter(DAY, 1), dayAfter(DAY, 2)];
    const full = days.flatMap((day) => startTimes(plan, plan.kinds[0], day, 120, held, now).filter((time) => time.free === 0).map((time) => ({ day, at: time.at })))[0];
    const asked = await ask(demo, full);
    expect(asked.data).toMatchObject({ on: true, demo: true });
    expect((await call<SeatsPage>("POST", "/seats", { tokens: [asked.data.token] })).data.seats).toEqual([null]);
    const slug = await hall();
    expect(said(await ask(slug, { at: tonight(19) + MIN }))).toBe("409 time");
    expect(said(await ask(slug, { kind: "darts" }))).toBe("409 time");
    expect(said(await call("POST", `/shops/${slug}/booking/wait`, { do: "off", tokens: ["x"] }))).toBe("400 bad");
    expect(said(await call("POST", "/seats", { tokens: "all" }))).toBe("400 bad");
    expect(said(await ask("nobody-here"))).toBe("404 notfound");
  });
});
