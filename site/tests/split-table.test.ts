/*
 * 两清 and 约时间's ticket (算账): what goes across between the two, what 两清 does with it, and what goes
 * back. The browser is made up: the tab's and the phone's storage, and both servers.
 * Run with `npx tsx tests/split-table.test.ts`
 *  1. A table handed over (src/split/table.ts): taken once, soon, and only if it is one.
 *  2. Everyone's name their own, however many are called 小王.
 *  3. A seat in a ledger that is there already.
 *  4. What the ticket reads of a ledger this phone holds.
 *  5. A ledger that starts with its first expense (src/split/syncing.ts): nothing anywhere before that.
 *  6. A ledger joined as someone: nobody is asked who they are.
 *  7. The ticket is told (src/split/tables.ts): once the server has everything, and as often as it takes.
 */
import { accept, type Sent } from "../src/split/changes";
import type { Expense, Ledger } from "../src/split/core";
import { startLedger } from "../src/split/ops";
import type { Held } from "../src/split/sync";
import type { Table } from "../src/split/table";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const canon = (x: unknown): string =>
  JSON.stringify(x, (_k, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const eq = (got: unknown, want: unknown, msg: string) => ok(canon(got) === canon(want), `${msg}${canon(got) === canon(want) ? "" : ` → ${canon(got)}, wanted ${canon(want)}`}`);

// ---------- a browser, made up ----------
class Storage {
  map = new Map<string, string>();
  /** a private window: nothing can be written */
  refuses = false;
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.refuses) throw new Error("QuotaExceededError");
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}
const [phone, tab] = [new Storage(), new Storage()];

/** 两清's server: ledgers by id, each with the key that opens it. And 约时间's: what a ticket was told. */
const ledgers = new Map<string, { key: string; ledger: Ledger; seq: number; seen: Map<string, boolean> }>();
const told: { path: string; key: string | null; body: Record<string, unknown> }[] = [];
let signal = true;
/** what 约时间's server answers */
let ticket = 200;
const asked: string[] = [];
const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
async function server(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Response> {
  const method = init.method ?? "GET";
  asked.push(`${method} ${url}`);
  if (!signal) throw new TypeError("Failed to fetch");
  const body = init.body ? (JSON.parse(init.body) as Record<string, never>) : {};
  if (url.startsWith("/when/api/")) {
    told.push({ path: url, key: init.headers?.["x-when-key"] ?? null, body });
    return say(ticket, ticket < 300 ? { ok: true } : { error: "x" });
  }
  const key = init.headers?.["x-split-key"] ?? "";
  const [, , , what, id, more] = url.split("/");
  if (what !== "ledgers") return say(404, { error: "gone" });
  if (!id) {
    const made = startLedger(body.id, body.name, body.currency, body.members);
    if (!ledgers.has(made.id)) ledgers.set(made.id, { key, ledger: made, seq: 0, seen: new Map() });
    return say(201, { seq: 0, ledger: made });
  }
  const k = ledgers.get(id);
  if (!k) return say(404, { error: "gone" });
  if (method === "DELETE") return ledgers.delete(id), say(200, { ok: true });
  if (k.key !== key) return say(403, { error: "key" });
  if (!more) return say(200, { seq: k.seq, ledger: k.ledger });
  const took = (body.changes as Sent[]).map((s) => {
    const got = accept(k.ledger, k.seen, s);
    k.ledger = got.ledger;
    if (got.took === "new") k.seq++;
    return got.took;
  });
  return say(200, { seq: k.seq, ledger: k.ledger, took });
}
Object.assign(globalThis, {
  window: Object.assign(globalThis, { addEventListener: () => undefined, removeEventListener: () => undefined }),
  document: { visibilityState: "visible", addEventListener: () => undefined, removeEventListener: () => undefined },
  location: { protocol: "https:", host: "changle.test" },
  localStorage: phone,
  sessionStorage: tab,
  WebSocket: class {
    constructor() {
      throw new Error("no sockets here");
    }
  },
  fetch: server,
});

const { apart, handSeat, handTable, HELD, heldHere, seatHere, seatTaken, tableHere, tableTaken } = await import("../src/split/table");
/** A page opens: it is drawn (twice, as React may before it is up), and then it is up. */
const takeTable = (now: number) => {
  tableHere(now);
  const table = tableHere(now);
  tableTaken();
  return table;
};
const takeSeat = (ledger: string, now: number) => {
  seatHere(ledger, now);
  const seat = seatHere(ledger, now);
  seatTaken();
  return seat;
};
const { heldOf, meOf, newId, everyHeld } = await import("../src/split/store");
const { joinLedger, readyLedger, record, sentAll, undoLedger } = await import("../src/split/syncing");
const { oweTable, tellTable, tellTables } = await import("../src/split/tables");

const NOW = 1_800_000_000_000;
const PEOPLE = [
  { id: "p1", name: "小美" },
  { id: "p2", name: "老王" },
  { id: "p3", name: "Kevin" },
];
const TABLE: Table = { code: "abcd2345", key: "w".repeat(43), name: "周五火锅", day: "2026-12-26", me: "p2", people: PEOPLE };

// ---------- 1. a table handed over ----------
{
  ok(handTable(TABLE, NOW), "a table is handed over");
  eq(takeTable(NOW + 900), { ...TABLE, people: [PEOPLE[1], PEOPLE[0], PEOPLE[2]] }, "and taken by the page that opens: you first, then the others as they were");
  eq(takeTable(NOW + 900), null, "once: a page opened after that finds none");
  handTable(TABLE, NOW);
  eq([takeTable(NOW + 5 * 60_000), takeTable(NOW)], [null, null], "left lying for five minutes it is nobody's any more");
  handTable({ ...TABLE, instead: true, lang: "en" }, NOW);
  const more = takeTable(NOW);
  eq([more?.instead, more?.lang], [true, "en"], "that it takes the place of a lost one goes along, and the language it was being read in");
  handTable({ ...TABLE, lang: "fr" as "en" }, NOW);
  eq(takeTable(NOW), { ...TABLE, people: [PEOPLE[1], PEOPLE[0], PEOPLE[2]] }, "a language 两清 doesn't have is left out");
  for (const [why, bad] of Object.entries({
    "no gathering": { ...TABLE, code: "../../x" },
    "no key": { ...TABLE, key: "short" },
    "no name": { ...TABLE, name: "  " },
    "no day": { ...TABLE, day: "Friday" },
    "nobody": { ...TABLE, people: [] },
    "you aren't there": { ...TABLE, me: "p9" },
    "not a list": { ...TABLE, people: "小美" },
  })) {
    handTable(bad as unknown as Table, NOW);
    eq(takeTable(NOW), null, `turned away: ${why}`);
  }
  tab.setItem("changle.split.table", "{not json");
  eq(takeTable(NOW), null, "and so is something that isn't one at all");
  handTable({ ...TABLE, people: [{ id: "bad id!", name: "x" }, ...PEOPLE, { id: "p4", name: " " }] }, NOW);
  eq(takeTable(NOW)?.people.length, 3, "someone with no name, or no id a ledger takes, is left out");
  tab.refuses = true;
  eq([handTable(TABLE, NOW), takeTable(NOW)], [false, null], "a browser that keeps nothing says so");
  tab.refuses = false;
}

// ---------- 2. everyone's name their own ----------
{
  eq(apart([{ id: "a", name: "小王" }, { id: "b", name: "小王" }, { id: "c", name: "小王 2" }, { id: "d", name: "Leo" }, { id: "e", name: "leo" }, { id: "a", name: "again" }]).map((p) => p.name), ["小王", "小王 2", "小王 2 2", "Leo", "leo 2"], "a second 小王 is 小王 2, whatever their case; the same person isn't there twice");
  const long = "一二三四五六七八九十一二三四五六七八九十一二三四五六";
  const two = apart([{ id: "a", name: long }, { id: "b", name: long }]).map((p) => p.name);
  ok(two[0] !== two[1] && two.every((name) => [...name].length <= 24), "two very long names that are the same stay two, and no longer than a ledger takes");
  handTable({ ...TABLE, me: "x39", people: Array.from({ length: 40 }, (_, i) => ({ id: `x${i}`, name: `客人${i}` })) }, NOW);
  const most = takeTable(NOW)!;
  eq([most.people.length, most.people[0].id], [30, "x39"], "forty at the table: thirty come, you among them");
}

// ---------- 3. a seat ----------
{
  handSeat({ ledger: "led-1", me: "p2", view: "settle", lang: "zh" }, NOW);
  eq(takeSeat("led-1", NOW), { ledger: "led-1", me: "p2", view: "settle", lang: "zh" }, "a seat in a ledger, which of its views first, and in what language");
  eq(takeSeat("led-1", NOW), null, "taken once");
  handSeat({ ledger: "led-1", me: "p2", view: "add", day: "2026-12-25" }, NOW);
  eq(takeSeat("led-1", NOW), { ledger: "led-1", me: "p2", view: "add", day: "2026-12-25" }, "for one more expense, of that day");
  handSeat({ ledger: "led-1", me: "p2", view: "delete", day: "yesterday" } as never, NOW);
  eq(takeSeat("led-1", NOW), { ledger: "led-1", me: "p2" }, "a view there isn't, a day that is none: the seat alone");
  handSeat({ ledger: "led-1", me: "p2" }, NOW);
  eq([takeSeat("led-2", NOW), takeSeat("led-1", NOW)], [null, null], "another ledger opened first: it isn't for that one, and is gone");
  handSeat({ ledger: "led-1", me: "<b>", view: "settle" }, NOW);
  eq(takeSeat("led-1", NOW), null, "nobody's id: no seat");
}

const spend = (id: string, amount = 21240): Expense => ({ kind: "expense", id, at: NOW, payer: "p2", amount, note: "", split: { how: "equal", among: ["p1", "p2", "p3"] }, rot: 0 }) as Expense;

// ---------- 5. a ledger that starts with its first expense ----------
const first = newId();
{
  asked.length = 0;
  readyLedger(startLedger(first, "周五火锅", "CAD", PEOPLE), "p2");
  eq([heldOf(first), phone.getItem(HELD), asked], [undefined, null, []], "ready, and nowhere yet: not on the phone, not on the server");
  undoLedger(first);
  ok(!record(first, { do: "expense", expense: spend("e0") }), "closed again: there is nothing to record in any more");
  eq([phone.getItem(HELD), asked], [null, []], "and it leaves nothing behind");

  readyLedger(startLedger(first, "周五火锅", "CAD", PEOPLE), "p2");
  ok(record(first, { do: "expense", expense: spend("e1") }), "the first expense starts it");
  eq([heldOf(first)?.server.id, meOf(first)], [first, "p2"], "it is held like any other from then on, and knows who you are");
  ok(await sentAll(first, 3000), "the server has it, and the expense");
  eq(ledgers.get(first)?.ledger.entries.map((e) => e.id), ["e1"], "as it was recorded");
  eq(ledgers.get(first)?.ledger.members.map((m) => m.id), ["p1", "p2", "p3"], "the gathering's ids are the ledger's");
  undoLedger(first);
  ok(heldOf(first) && ledgers.has(first), "the page closed after that takes nothing away");
}

// ---------- 4. what the ticket reads ----------
{
  const here = heldHere(first)!;
  eq([here.key === heldOf(first)?.key, here.ledger.entries.length], [true, 1], "the ticket reads the ledger off this phone: its key, and what is in it");
  eq(heldHere("another"), null, "not one that isn't here");
  const kept = phone.getItem(HELD)!;
  phone.setItem(HELD, JSON.stringify({ held: (JSON.parse(kept) as { held: Held[] }).held.map((h) => ({ ...h, made: false })), me: {} }));
  eq(heldHere(first), null, "nor one the server hasn't got yet");
  phone.setItem(HELD, "[]");
  eq(heldHere(first), null, "nor anything out of a record that is damaged");
  phone.setItem(HELD, kept);
}

// ---------- 6. joined as someone ----------
{
  const other = startLedger("led-other-1", "爬山", "CAD", PEOPLE);
  ledgers.set(other.id, { key: "o".repeat(43), ledger: other, seq: 0, seen: new Map() });
  eq([await joinLedger(other.id, "o".repeat(43), "p3"), meOf(other.id)], ["in", "p3"], "a ledger joined with a seat: nobody is asked who they are");
  const more = startLedger("led-other-2", "爬山", "CAD", PEOPLE);
  ledgers.set(more.id, { key: "o".repeat(43), ledger: more, seq: 0, seen: new Map() });
  eq([await joinLedger(more.id, "o".repeat(43), "p9"), meOf(more.id)], ["in", undefined], "someone the ledger doesn't have is asked, as ever");
}

// ---------- 7. the ticket is told ----------
{
  told.length = 0;
  eq(await tellTable(first, 1000), "no", "a ledger that came from no table: there is nobody to tell");
  oweTable(first, TABLE);
  eq(await tellTable(first, 3000), "told", "the ticket hears of it");
  eq(told, [{ path: "/when/api/e/abcd2345/ledger", key: TABLE.key, body: { id: first, key: heldOf(first)!.key, people: ["p1", "p2", "p3"] } }], "which ledger, what opens it, and who is in it; with this phone's own key for the gathering");
  eq([await tellTable(first, 1000), told.length], ["no", 1], "and is told no more");

  oweTable(first, { ...TABLE, instead: true });
  ticket = 409;
  eq([await tellTable(first, 1000), told[1].body.instead, phone.getItem("changle.split.tables")], ["other", true, null], "another ledger is on the ticket: said, and left at that");
  oweTable(first, TABLE);
  ticket = 404;
  eq([await tellTable(first, 1000), phone.getItem("changle.split.tables")], ["no", null], "a gathering that is gone: left at that too");

  // a basement: recorded with no signal
  const below = newId();
  ticket = 200;
  told.length = 0;
  signal = false;
  readyLedger(startLedger(below, "火锅", "CAD", PEOPLE), "p2");
  record(below, { do: "expense", expense: spend("e2") });
  oweTable(below, TABLE);
  eq([await tellTable(below, 200), told.length], ["away", 0], "with no signal the ticket is told later");
  ok(phone.getItem("changle.split.tables")?.includes(below), "which the phone keeps in mind");
  ticket = 503;
  signal = true;
  eq(await tellTable(below, 6000), "away", "nor does its server's bad day count as an answer");
  ticket = 200;
  await tellTables();
  eq([told[told.length - 1]?.body.id, phone.getItem("changle.split.tables")], [below, null], "两清 opened with a signal: told");
  oweTable("taken-off-this-phone", TABLE);
  await tellTables();
  eq(phone.getItem("changle.split.tables"), null, "a ledger taken off the phone meanwhile is forgotten");
  ok(everyHeld().length >= 3, "(and nothing else is touched)");
}

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
