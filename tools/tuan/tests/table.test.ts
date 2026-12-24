// 桌码 (T91): the rules (src/engine/table.ts), then the Worker with a local D1: a hall says what its tables may ask
// for, somebody at one scans its code, and what's brought goes on their bill. Made-up people only.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type ApiError, type BoardMoved, type BoardPage, type BookingPage, type BookingSetup, type CodesSetup, type Made, type MyHome, type ReportPage, type TablePage, type WantMoved } from "../src/api";
import { billOf, extrasSum, moveBooking, readExtras, readMove, withExtras, type Booking, type BookingPlan, type Extra } from "../src/engine/booking";
import { makeCode } from "../src/engine/ids";
import { shopTableMessage } from "../src/engine/push";
import { byTable, codesIn, linesIn, moveWant, OPEN_ORDERS, readCodes, readWant, readWantMove, sampleBrought, sampleWants, spotIn, spotRef, stayAt, tablesOf, type MenuItem, type TableCodes, type TableWant } from "../src/engine/table";
import { vancouverDay, vancouverTime } from "../src/engine/time";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { sameAsCounted, talliesHold } from "./holds";

const MIN = 60_000;
const NOW = Date.parse("2026-12-26T20:00:00Z");
const HALL: BookingPlan = {
  on: true,
  unit: "table",
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null, labels: ["7", "8", "9"] },
    { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null },
  ],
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
const MENU: MenuItem[] = [
  { id: "coke", name: "可乐", price: 250 },
  { id: "nuts", name: "花生", price: 400 },
  { id: "beer", name: "啤酒", price: 700, out: true },
];
const CODES: TableCodes = { on: true, mark: "x7k2", menu: MENU };
const COKE: Extra = { name: "可乐", price: 250, n: 2 };
const booking = (more: Partial<Booking> = {}): Booking => ({
  code: "ABC234", shopId: "s", kind: "pool", what: "中式八球", price: 1800, whole: false, place: 1, at: NOW - 60 * MIN, end: NOW + 60 * MIN, loose: true, people: 2, name: "", phone: "", note: "",
  status: "here", source: "walkin", hereAt: NOW - 60 * MIN, doneAt: null, byShop: false, rev: 0, createdAt: NOW, updatedAt: NOW, ...more,
});

describe("what a table may ask for", () => {
  it("is kept as the shop wrote it, each thing with a name and a price", () => {
    expect(readCodes({ on: true, menu: MENU }, "x7k2")).toEqual(CODES);
    expect(readCodes({ on: false, menu: [] }, "x7k2")).toEqual({ on: false, mark: "x7k2", menu: [] });
    expect(readCodes({ on: true, menu: [{ id: "coke", name: "  可乐  冰的 ", price: 0, out: false }] }, "x7k2")).toMatchObject({ menu: [{ id: "coke", name: "可乐 冰的", price: 0 }] });
    expect(readCodes({ on: true, menu: [{ id: "coke", name: " ", price: 250 }] }, "x7k2")).toBe("itemname");
    expect(readCodes({ on: true, menu: [{ id: "coke", name: "可乐", price: null }] }, "x7k2")).toBe("itemprice");
    expect(readCodes({ on: true, menu: [MENU[0], MENU[0]] }, "x7k2")).toBe("bad");
    expect(readCodes({ on: true, menu: MENU }, "no")).toBe("bad");
    expect(readCodes({ menu: MENU }, "x7k2")).toBe("bad");
    expect(codesIn(JSON.stringify(CODES))).toEqual(CODES);
    expect(codesIn("")).toBeNull();
    expect(codesIn("{")).toBeNull();
    expect(codesIn('{"on":true,"menu":[]}')).toBeNull();
  });
});

describe("a table's address", () => {
  it("is for one table of one shop, and only its code says it", () => {
    expect(spotRef("x7k2", { kind: "pool", place: 3 })).toBe("x7k2-pool-3");
    expect(spotIn("x7k2-pool-3", HALL, "x7k2")).toMatchObject({ kind: "pool", place: 3, what: { name: "中式八球" } });
    expect(spotIn("x7k2-pool-4", HALL, "x7k2")).toBeNull();
    expect(spotIn("x7k2-all-1", HALL, "x7k2")).toBeNull();
    expect(spotIn("aaaa-pool-3", HALL, "x7k2")).toBeNull();
    expect(spotIn("x7k2-pool-03", HALL, "x7k2")).toBeNull();
    expect(spotIn("book", HALL, "x7k2")).toBeNull();
    // every kind at the same chairs: a chair is a chair
    expect(spotIn(spotRef("x7k2", { kind: null, place: 2 }), { ...HALL, shared: 2 }, "x7k2")).toEqual({ kind: null, place: 2, what: null });
    expect(spotIn("x7k2-pool-1", { ...HALL, shared: 2 }, "x7k2")).toBeNull();
    expect(tablesOf(HALL)).toEqual([{ kind: "pool", place: 1 }, { kind: "pool", place: 2 }, { kind: "pool", place: 3 }, { kind: "snooker", place: 1 }]);
    expect(tablesOf({ ...HALL, shared: 2 })).toEqual([{ kind: null, place: 1 }, { kind: null, place: 2 }]);
  });
  it("shows whoever has it now", () => {
    const here = booking({ place: 2 });
    expect(stayAt({ kind: "pool", place: 2 }, [booking({ status: "done", place: 2 }), booking({ kind: "snooker", place: 2 }), here])).toBe(here);
    expect(stayAt({ kind: "pool", place: 1 }, [here])).toBeNull();
    expect(stayAt({ kind: null, place: 2 }, [here])).toBe(here);
  });
});

describe("what it asks for", () => {
  const order = (lines: unknown) => ({ what: "order", lines });
  it("is off the list, at the list's prices, and only so much at once", () => {
    expect(readWant(order([{ id: "coke", n: 2 }, { id: "nuts", n: 1 }]), CODES, [])).toEqual({ what: "order", lines: [COKE, { name: "花生", price: 400, n: 1 }] });
    expect(readWant(order([{ id: "beer", n: 1 }]), CODES, [])).toBe("out");
    expect(readWant(order([{ id: "wine", n: 1 }]), CODES, [])).toBe("out");
    for (const lines of [[], undefined, [{ id: "coke", n: 0 }], [{ id: "coke", n: 1.5 }], [{ id: "coke", n: 21 }], [{ id: "coke", n: 1 }, { id: "coke", n: 1 }], ["coke"]]) expect(readWant(order(lines), CODES, [])).toBe("bad");
    const open = Array.from({ length: OPEN_ORDERS }, () => ({ what: "order" as const }));
    expect(readWant(order([{ id: "coke", n: 1 }]), CODES, open)).toBe("many");
    // someone to come, or the bill: asked once until it's seen to
    expect(readWant({ what: "help", lines: [{ id: "coke", n: 1 }] }, CODES, open)).toEqual({ what: "help", lines: [] });
    expect(readWant({ what: "bill" }, CODES, [{ what: "bill" }])).toBe("already");
    expect(readWant({ what: "bill" }, CODES, [{ what: "help" }])).toEqual({ what: "bill", lines: [] });
    expect(readWant({ what: "party" }, CODES, [])).toBe("bad");
    expect(linesIn(JSON.stringify([COKE]))).toEqual([COKE]);
    expect(linesIn("")).toEqual([]);
    expect(linesIn("[{}]")).toEqual([]);
  });
  it("is seen to once, or said not to be had; and the last of those is taken back", () => {
    expect(["done", "no", "back"].map((move) => moveWant({ status: "new" }, move as "done"))).toEqual(["done", "no", "state"]);
    expect(["done", "no", "back"].map((move) => moveWant({ status: "done" }, move as "done"))).toEqual(["state", "state", "new"]);
    expect(moveWant({ status: "no" }, "back")).toBe("new");
    expect(readWantMove({ do: "no" })).toBe("no");
    expect(readWantMove({ do: "eat" })).toBeNull();
  });
  it("is listed a table at a time, whichever has waited longest first", () => {
    const at = (kind: string | null, place: number, id: string) => ({ kind, place, id });
    expect(byTable([at("pool", 3, "a"), at("snooker", 1, "b"), at("pool", 3, "c"), at("pool", 1, "d"), at("snooker", 1, "e")]).map((one) => one.id)).toEqual(["a", "c", "b", "e", "d"]);
    expect(byTable([])).toEqual([]);
  });
  it("tells the shop's phones which table and what", () => {
    const want = { kind: "pool", place: 2, what: "order" as const, lines: [COKE, { name: "花生", price: 400, n: 1 }] };
    expect(shopTableMessage("zh", "hall", HALL, want)).toMatchObject({ t: "中式八球 8 号台", b: "可乐 ×2、花生 ×1", u: "/tuan/my/s/hall/bookings" });
    expect(shopTableMessage("en", "hall", { ...HALL, unit: "seat", shared: 3 }, { ...want, kind: null, what: "bill" })).toMatchObject({ t: "seat 2", b: "They'd like the bill" });
  });
});

describe("what's on a table's bill", () => {
  it("the same thing at the same price is one line, and comes off as it went on", () => {
    const one = withExtras([], [COKE]);
    expect(withExtras(one, [{ ...COKE, n: 1 }, { name: "可乐", price: 300, n: 1 }])).toEqual([{ ...COKE, n: 3 }, { name: "可乐", price: 300, n: 1 }]);
    expect(withExtras(one, [COKE], -1)).toEqual([]);
    expect(withExtras(one, [{ ...COKE, name: "花生" }], -1)).toEqual([COKE]);
    expect(extrasSum([COKE, { name: "花生", price: 400, n: 1 }])).toBe(900);
    expect(readExtras([COKE])).toEqual([COKE]);
    expect(readExtras([{ ...COKE, n: 0 }])).toBeNull();
    expect(readExtras("可乐")).toBeNull();
  });
  it("is added to its time, now and once it's closed", () => {
    const here = booking({ extras: [COKE] });
    expect(billOf(here, NOW, HALL)).toMatchObject({ minutes: 60, time: 1800, extras: 500, worked: 2300, amount: 2300 });
    const done = { ...here, ...(moveBooking(here, { do: "done" }, { kind: "pool", count: 3 }, [], NOW, HALL) as object) } as Booking;
    expect(done).toMatchObject({ status: "done", amount: 2300 });
    // one more thing they had, put on after it was closed
    const more = moveBooking(done, { do: "extras", extras: [{ ...COKE, n: 3 }] }, { kind: "pool", count: 3 }, [], NOW + MIN, HALL);
    expect(more).toEqual({ extras: [{ ...COKE, n: 3 }], amount: 2550 });
    expect(moveBooking(booking({ status: "confirmed" }), { do: "extras", extras: [] }, { kind: "pool", count: 3 }, [], NOW, HALL)).toBe("state");
    expect(readMove({ do: "extras", extras: [COKE] })).toEqual({ do: "extras", extras: [COKE] });
    expect(readMove({ do: "extras", extras: [{}] })).toBeNull();
    // with no price said for the time, what they had is what there is to pay
    expect(billOf(booking({ price: null, extras: [COKE] }), NOW, HALL)).toMatchObject({ time: null, worked: 500, amount: 500 });
    expect(billOf(booking({ price: null }), NOW, HALL)).toMatchObject({ time: null, amount: null });
  });
});

describe("an example hall's tables", () => {
  it("want something: whoever has been there longest a drink, the next someone to come", () => {
    const evening = [booking({ place: 1 }), booking({ place: 2, at: NOW - 90 * MIN }), booking({ place: 3, at: NOW - 5 * MIN })];
    expect(sampleWants(CODES, "s", HALL, evening, NOW)).toMatchObject([
      { kind: "pool", place: 2, what: "order", lines: [COKE, { name: "花生", price: 400, n: 1 }] },
      { kind: "pool", place: 1, what: "help" },
    ]);
    expect(sampleWants({ ...CODES, on: false }, "s", HALL, evening, NOW)).toEqual([]);
    expect(sampleWants({ ...CODES, menu: [] }, "s", HALL, evening, NOW)).toMatchObject([{ what: "help" }]);
    expect(sampleWants(CODES, "s", HALL, [], NOW)).toEqual([]);
  });
  it("have had some of what's on its list, for its report", () => {
    expect(sampleBrought(CODES, 100)).toEqual({ amount: 62 * 250 + 34 * 400 + 27 * 700, things: [{ name: "啤酒", n: 27, amount: 18900 }, { name: "可乐", n: 62, amount: 15500 }, { name: "花生", n: 34, amount: 13600 }] });
    expect(sampleBrought({ ...CODES, on: false }, 100)).toEqual({ amount: 0, things: [] });
    expect(sampleBrought(null, 100)).toEqual({ amount: 0, things: [] });
  });
});

// ---------- the Worker ----------

let nth = 0;
// (whatever the tests did, what is kept is what counting again gives: T104)
afterAll(talliesHold);

let network = "";
beforeEach(() => {
  network = `198.51.105.${++nth}`;
});
async function call<T>(method: "GET" | "POST", path: string, body?: unknown, session?: string, more: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const headers = new Headers({ "cf-connecting-ip": network, ...more });
  if (session) headers.set("authorization", `Bearer ${session}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const data = (await res.json()) as T;
  if (method === "GET") sameAsCounted(path, session, data);
  return { status: res.status, data };
}
const said = (res: { status: number; data: unknown }) => (res.status < 400 ? "ok" : `${res.status} ${(res.data as ApiError).error}`);
const key = () => makeCode(() => Math.random(), 24);

async function hall({ demo = false, codes = true, ...plan }: Partial<BookingPlan> & { demo?: boolean; codes?: boolean } = {}): Promise<{ slug: string; mark: string }> {
  const slug = `table-${makeCode(() => Math.random(), 8, true)}`;
  expect(said(await call<Made>("POST", "/admin/shops", { slug, demo, name: "八号台球", kind: "play", contact: "微信 hall", members: ["leader@example.com"] }, SESSION.owner))).toBe("ok");
  expect(said(await call<BookingSetup>("POST", `/my/shops/${slug}/booking`, { ...HALL, ...plan }, SESSION.leader))).toBe("ok");
  if (!codes) return { slug, mark: "" };
  const made = await call<CodesSetup>("POST", `/my/shops/${slug}/codes`, { on: true, menu: MENU }, SESSION.leader);
  expect(said(made)).toBe("ok");
  return { slug, mark: made.data.codes!.mark };
}
const open = async (slug: string, kind: string, place: number) => {
  const res = await call<BoardMoved>("POST", `/my/shops/${slug}/bookings`, { key: key(), kind, place, walkin: true }, SESSION.leader);
  expect(said(res)).toBe("ok");
  return res.data.booking.code;
};
const see = (slug: string, ref: string) => call<TablePage>("GET", `/shops/${slug}/table/${ref}`);
const ask = (slug: string, ref: string, what: object) => call<TablePage>("POST", `/shops/${slug}/table/${ref}`, { key: key(), ...what });
const board = async (slug: string, session: string = SESSION.leader) => (await call<BoardPage>("GET", `/my/shops/${slug}/bookings`, undefined, session)).data;
const act = (code: string, move: object) => call<BoardMoved>("POST", `/my/bookings/${code}`, move, SESSION.leader);
const seeTo = (want: TableWant, move: string, session: string = SESSION.leader) => call<WantMoved>("POST", `/my/wants/${want.id}`, { do: move }, session);

describe("a code on a table", () => {
  it("opens the table's page: how long they've been, what's theirs to ask for, and nobody's name", async () => {
    const { slug, mark } = await hall();
    expect(mark).toMatch(/^[2-9a-hjkmnp-z]{4}$/);
    const free = await see(slug, `${mark}-pool-2`);
    expect(free.data).toMatchObject({ what: "中式八球", label: "8", unit: "table", live: true, stay: null, over: null, menu: MENU, wants: [], next: null });
    const code = await open(slug, "pool", 2);
    await env.DB.prepare("UPDATE bookings SET here_at = here_at - 3600000, at = at - 3600000, name = '王小明', phone = '6045550101' WHERE code = ?").bind(code).run();
    const theirs = await see(slug, `${mark}-pool-2`);
    expect(theirs.data.stay).toMatchObject({ until: null, price: 1800, whole: false });
    expect(theirs.data.now - theirs.data.stay!.since).toBeGreaterThanOrEqual(3_600_000);
    expect(JSON.stringify(theirs.data)).not.toMatch(/王小明|555[ -]?0101|"0101"/);
    // closed: what it came to, for whoever still has the page open; nothing is left of it for the next ones
    expect(said(await act(code, { do: "done" }))).toBe("ok");
    expect((await see(slug, `${mark}-pool-2`)).data).toMatchObject({ stay: null, over: { minutes: 60, amount: 1800 } });
    await env.DB.prepare("UPDATE bookings SET done_at = done_at - 900000 WHERE code = ?").bind(code).run();
    expect((await see(slug, `${mark}-pool-2`)).data.over).toBeNull();
  });

  it("isn't there for another mark, a table that's gone, a shop with no codes, or while they're off", async () => {
    const { slug, mark } = await hall();
    expect(said(await see(slug, "aaaa-pool-1"))).toBe("404 notfound");
    expect(said(await see(slug, `${mark}-pool-9`))).toBe("404 notfound");
    expect(said(await see((await hall({ codes: false })).slug, "x7k2-pool-1"))).toBe("404 notfound");
    // turned off and on again, the codes on the tables are still good
    expect((await call<CodesSetup>("POST", `/my/shops/${slug}/codes`, { on: false, menu: MENU }, SESSION.leader)).data.codes).toEqual({ on: false, mark, menu: MENU });
    expect(said(await see(slug, `${mark}-pool-1`))).toBe("503 off");
    expect((await board(slug)).wants).toEqual([]);
    expect(said(await call("GET", `/my/shops/${slug}/codes`, undefined, SESSION.helper))).toBe("403 forbidden");
    // 换一套码: only when it's asked for, and then the old ones are no good
    const renewed = (await call<CodesSetup>("POST", `/my/shops/${slug}/codes`, { on: true, menu: MENU, renew: true }, SESSION.leader)).data.codes!;
    expect(renewed).toEqual({ on: true, mark: expect.stringMatching(/^[2-9a-hjkmnp-z]{4}$/), menu: MENU });
    expect(renewed.mark).not.toBe(mark);
    expect(said(await see(slug, `${mark}-pool-1`))).toBe("404 notfound");
    expect(said(await see(slug, `${renewed.mark}-pool-1`))).toBe("ok");
  });

  it("what's asked for is on the desk's board; brought, it's on their bill; taken back, it's off it", async () => {
    const { slug, mark } = await hall();
    const code = await open(slug, "pool", 1);
    const ref = `${mark}-pool-1`;
    const asked = await ask(slug, ref, { what: "order", lines: [{ id: "coke", n: 2 }] });
    expect(asked.status).toBe(201);
    expect(asked.data.wants).toMatchObject([{ what: "order", lines: [COKE], status: "new" }]);
    expect(said(await ask(slug, ref, { what: "order", lines: [{ id: "beer", n: 1 }] }))).toBe("409 out");
    // (sent again, its answer lost on the way: asked once)
    const again = { what: "order", key: key(), lines: [{ id: "nuts", n: 1 }] };
    await call("POST", `/shops/${slug}/table/${ref}`, again);
    expect((await call<TablePage>("POST", `/shops/${slug}/table/${ref}`, again)).data.wants).toHaveLength(2);
    await ask(slug, ref, { what: "help" });
    expect((await ask(slug, ref, { what: "help" })).data.wants).toHaveLength(3);

    const desk = await board(slug);
    expect(desk.codes!.menu).toEqual(MENU);
    expect(desk.wants.map((one) => [one.kind, one.place, one.what, one.status])).toEqual([["pool", 1, "order", "new"], ["pool", 1, "order", "new"], ["pool", 1, "help", "new"]]);
    expect((await call<MyHome>("GET", "/my", undefined, SESSION.leader)).data.shops.find((one) => one.slug === slug)!.booking!.wants).toBe(3);
    const [coke, nuts, help] = desk.wants;
    const brought = await seeTo(coke, "done");
    expect(brought.data).toMatchObject({ want: { status: "done" }, booking: { code, extras: [COKE] } });
    expect(said(await seeTo(coke, "done"))).toBe("409 state");
    expect((await seeTo(nuts, "no")).data).toMatchObject({ want: { status: "no" }, booking: null });
    expect((await seeTo(help, "done")).data).toMatchObject({ want: { status: "done" }, booking: null });
    expect((await see(slug, ref)).data).toMatchObject({ stay: { extras: [COKE] }, wants: [{ what: "help", status: "done" }, { what: "order", status: "no" }, { what: "order", status: "done" }] });
    expect((await seeTo({ ...coke, status: "done" }, "back")).data).toMatchObject({ want: { status: "new" }, booking: { extras: [] } });
    expect((await seeTo(coke, "done")).data.booking!.extras).toEqual([COKE]);

    // the bill has both, and so does the report
    const closed = await act(code, { do: "done" });
    expect(closed.data.booking).toMatchObject({ status: "done", amount: 500, extras: [COKE] });
    const { floor } = (await call<ReportPage>("GET", `/my/shops/${slug}/report?by=day`, undefined, SESSION.leader)).data;
    expect(floor).toMatchObject({ total: { n: 1, amount: 500 }, brought: { amount: 500, things: [{ name: "可乐", n: 2, amount: 500 }] } });
  });

  it("the desk puts on what's asked for out loud; a table closed wants nothing more; another table takes it along", async () => {
    const { slug, mark } = await hall();
    const code = await open(slug, "pool", 1);
    expect((await act(code, { do: "extras", extras: [COKE] })).data.booking.extras).toEqual([COKE]);
    await ask(slug, `${mark}-pool-1`, { what: "bill" });
    // they change tables, and still want to pay
    expect(said(await act(code, { do: "place", place: 3 }))).toBe("ok");
    expect((await board(slug)).wants).toMatchObject([{ kind: "pool", place: 3, what: "bill" }]);
    expect((await see(slug, `${mark}-pool-3`)).data).toMatchObject({ stay: { extras: [COKE] }, wants: [{ what: "bill", status: "new" }] });
    await ask(slug, `${mark}-pool-3`, { what: "order", lines: [{ id: "nuts", n: 1 }] });
    // more time is given: that's seen to, and the rest still waits
    await ask(slug, `${mark}-pool-3`, { what: "more" });
    expect(said(await act(code, { do: "until", end: Date.now() + 90 * MIN }))).toBe("ok");
    expect((await board(slug)).wants.map((one) => one.what)).toEqual(["bill", "order"]);
    expect((await see(slug, `${mark}-pool-3`)).data.wants).toMatchObject([{ what: "more", status: "done" }, { what: "order", status: "new" }, { what: "bill", status: "new" }]);
    await act(code, { do: "done" });
    expect((await board(slug)).wants).toEqual([]);
    // whoever sits down next starts with nothing asked for, and taking back what the last ones had isn't theirs to pay
    const next = await open(slug, "pool", 3);
    expect((await see(slug, `${mark}-pool-3`)).data).toMatchObject({ stay: { extras: [] }, wants: [] });
    expect((await act(next, { do: "extras", extras: [COKE] })).data.booking.extras).toEqual([COKE]);
  });

  it("without a clock (a place that doesn't put walk-ins on its board) a table still asks", async () => {
    const { slug, mark } = await hall({ live: false, unit: "desk" });
    const asked = await ask(slug, `${mark}-snooker-1`, { what: "order", lines: [{ id: "coke", n: 1 }] });
    expect(asked.data).toMatchObject({ live: false, stay: null, wants: [{ status: "new" }] });
    const [want] = (await board(slug)).wants;
    expect((await seeTo(want, "done")).data).toMatchObject({ want: { status: "done" }, booking: null });
  });

  it("is on the ticket of whoever booked, once they're there", async () => {
    const { slug, mark } = await hall();
    const at = Math.ceil((Date.now() + 40 * MIN) / (30 * MIN)) * 30 * MIN;
    const booked = await call<BookingPage>("POST", `/shops/${slug}/bookings`, { key: key(), kind: "snooker", at, minutes: 60, people: 2, name: "王小明", phone: "604-555-0101" });
    const mine = async () => (await call<BookingPage>("GET", `/bookings/${booked.data.booking.code}`, undefined, undefined, { "x-tail": "0101" })).data;
    expect((await mine()).table).toBeUndefined();
    expect(said(await act(booked.data.booking.code, { do: "here" }))).toBe("ok");
    expect((await mine()).table).toBe(`${mark}-snooker-1`);
  });

  /** An example hall with somebody at its tables now: who's there is made up from its id and the hour, and at some there's nobody just now. */
  async function busyHall() {
    for (let tries = 0; ; tries++) {
      const at = await hall({ demo: true });
      if (tries === 30 || (await board(at.slug, `tuan-look--${at.slug}`)).wants.length) return at;
    }
  }

  // (an example hall's made-up day starts at midnight: in its first minutes nobody has been there long enough to ask for anything)
  const early = Date.now() - vancouverTime(vancouverDay(Date.now()), 0) < 30 * 60_000;

  it.skipIf(early)("at an example hall is looked at and played with, and nothing is kept", async () => {
    const { slug, mark } = await busyHall();
    const desk = await board(slug, `tuan-look--${slug}`);
    expect(desk.wants.length).toBeGreaterThan(0);
    const asked = await ask(slug, `${mark}-pool-1`, { what: "order", lines: [{ id: "coke", n: 1 }] });
    expect(asked.data.wants).toMatchObject([{ what: "order", status: "new" }]);
    expect((await see(slug, `${mark}-pool-1`)).data.wants).toEqual([]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM wants WHERE shop_id = (SELECT id FROM shops WHERE slug = ?)").bind(slug).first<{ n: number }>())!.n).toBe(0);
    expect(said(await call("POST", `/my/shops/${slug}/codes`, { on: false, menu: [] }, `tuan-look--${slug}`))).toBe("409 demo");
  });

  it.skipIf(early)("is a tap away from the halls' page (T94) at an example hall, and nowhere else", async () => {
    const go = async (slug: string) => {
      const res = await worker.fetch(new Request(`https://changle.ca/tuan/s/${slug}/table`, { redirect: "manual" }), env);
      return [res.status, res.headers.get("location")];
    };
    const { slug, mark } = await busyHall();
    const [status, to] = await go(slug);
    expect(status).toBe(302);
    // (a table somebody plays at: its page has a clock to show)
    const ref = String(to).replace(`https://changle.ca/tuan/s/${slug}/`, "");
    expect(ref).toMatch(new RegExp(`^${mark}-(pool|snooker)-\\d$`));
    expect((await see(slug, ref)).data.stay).not.toBeNull();
    const none = await hall({ demo: true, codes: false });
    expect(await go(none.slug)).toEqual([302, `https://changle.ca/tuan/s/${none.slug}`]);
    expect(await go((await hall()).slug)).toEqual([404, null]);
    expect(await go("nobody-here")).toEqual([404, null]);
  });
});
