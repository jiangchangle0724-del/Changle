/**
 * The one day a month for bringing the statements in (sitting.ts): the day by which they are all there, the day of it
 * that the calendar has, and how it goes into the calendar's file (ics.ts). Every account and day here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { daysFile } from "../src/app/ics";
import { openLedger } from "../src/app/relationships";
import { remind, remindedOf, sittingOf } from "../src/app/sitting";
import { statementsDue, type StatementDue } from "../src/app/statements";
import { addDays, addMonths } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import { testVault } from "./vaulthelp";

const TODAY = "2027-01-01";
/** An account whose next statement can be downloaded on this day; none: it keeps to no day. */
const due = (ready?: string): StatementDue => ({ account: newId(), last: "2026-12-20", missing: [], ...(ready ? { next: { end: addDays(ready, -3), ready } } : { behind: true as const }) });
const on = (...ready: (string | undefined)[]) => { const s = sittingOf(ready.map(due), TODAY); return s && [s.at, s.first]; };

test("the day by which a month's statements are all there", () => {
  // one account: its own day, and two for a weekend
  assert.deepEqual(on("2027-01-24"), [26, "2027-01-26"]);
  // several: after the last one before the longest stretch without any
  assert.deepEqual(on("2027-01-03", "2027-01-03", "2027-01-08", "2027-01-15"), [17, "2027-01-17"]);
  assert.deepEqual(on("2027-01-15", "2027-01-26", "2027-02-01"), [3, "2027-02-03"]);
  // past the 28th, which not every month has, it is the next month's first days
  assert.deepEqual(on("2027-01-28"), [1, "2027-02-01"]);
  assert.deepEqual(on("2027-01-30"), [1, "2027-02-01"]);
  assert.deepEqual(on("2027-01-31"), [2, "2027-02-02"]);
  // no account keeps to a day: when the month before is over
  assert.deepEqual(on(undefined, undefined), [3, "2027-01-03"]);
  assert.deepEqual(on(undefined, "2027-01-24"), [26, "2027-01-26"]);
  // and nobody who has imported nothing is told of a day
  assert.equal(sittingOf([], TODAY), null);
});

test("the first time is one on which there is something new to bring in", () => {
  // December's are all in: what ends in January comes in February
  assert.deepEqual(on("2027-02-03", "2027-02-04"), [6, "2027-02-06"]);
  assert.deepEqual(on("2027-02-03", "2027-01-22"), [5, "2027-02-05"]);
});

test("whatever the days, no statement comes soon after it that could have been waited for", () => {
  let seed = 7;
  const random = (n: number): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) % n);
  for (let n = 0; n < 400; n++) {
    const days = [...new Set(Array.from({ length: 1 + random(7) }, () => 1 + random(28)))], { at, first } = sittingOf(days.map((d) => due(`2027-01-${String(d).padStart(2, "0")}`)), TODAY)!;
    const toNext = (from: number): number => Math.min(...days.map((d) => ((d - from + 30) % 31) + 1));
    const best = Math.max(...days.map(toNext));
    assert.ok(at >= 1 && at <= 28 && Number(first.slice(8)) === at && first > TODAY, `${days}: ${at} ${first}`);
    assert.ok(toNext(at) >= best - 5, `${days}: on the ${at}, the next comes ${toNext(at)} days later; after another it is ${best}`);
    assert.equal(addMonths(first, 1).slice(8), first.slice(8), "every month has it");
  }
});

test("the day the calendar has is kept to while it is about as good, and put right when it is not", async () => {
  const store = await openLedger(await testVault(), new MemoryCache()), two = (a: string, b: string) => [due(a), due(b)];
  assert.equal(remindedOf(store), null);
  const id = remind(store, 18)!;
  assert.deepEqual(remindedOf(store), { id, at: 18 });
  // (the two stretches are about as long: a day moved off a weekend does not make it another day)
  for (const [a, b] of [["2027-01-01", "2027-01-16"], ["2027-01-02", "2027-01-16"], ["2027-01-03", "2027-01-15"]]) assert.deepEqual(sittingOf(two(a!, b!), "2026-12-31", 18), { at: 18, first: "2027-01-18", kept: true }, `${a} ${b}`);
  // another card, whose statement comes on the 20th: the eighteenth is too early now
  const now = sittingOf([...two("2027-01-05", "2027-01-16"), due("2027-01-20")], "2026-12-31", 18)!;
  assert.deepEqual(now, { at: 22, first: "2027-01-22", kept: false });
  // it is the same event in the calendar, on another day
  assert.equal(remind(store, now.at), id);
  assert.deepEqual(remindedOf(store), { id, at: 22 });
  assert.equal(store.list("notice").length, 1);
  // what is no day of every month is none
  for (const bad of [0, 29, 3.5, "18"]) { store.change(id, { remind: bad }); assert.equal(remindedOf(store), null, String(bad)); }
});

test("from the statements that are there to the calendar's file", async () => {
  const store = await openLedger(await testVault(), new MemoryCache());
  const put = (kind: string, value: Record<string, string | number | boolean>): void => assert.ok(store.add(kind, "profile", value as never).ok, kind);
  for (const [name, day] of [["Birch card", 12], ["Maple daily", 31]] as const) {
    const account = newId();
    put("account", { id: account, kind: day === 12 ? "credit" : "chequing", name, currency: "CAD" });
    for (const month of ["2026-10", "2026-11", "2026-12"]) {
      const to = day === 31 ? addDays(addMonths(`${month}-01`, 1), -1) : `${month}-${day}`;
      put("import", { id: newId(), account, parser: "pdf", at: `${to}T08:00:00.000Z`, from: addDays(addMonths(to, -1), 1), to, lines: 1, duplicates: 0, reconciliation: "reconciled" });
    }
  }
  // the card's comes on the 15th of January, the account's on the 3rd of February: between the two, on the 17th, both are there
  const { at, first, kept } = sittingOf(statementsDue(store, "2027-01-03"), "2027-01-03", remindedOf(store)?.at)!;
  assert.deepEqual([at, first, kept], [17, "2027-01-17", false]);
  const file = daysFile([{ id: remind(store, at)!, day: first, monthly: true, link: true, title: "该导入账单了", words: "Birch card、Maple daily" }], { before: 0, hour: 19, made: new Date("2027-01-03T20:00:00.000Z") }).split("\r\n");
  for (const line of ["DTSTART;VALUE=DATE:20270117", "DTEND;VALUE=DATE:20270118", "RRULE:FREQ=MONTHLY", "TRIGGER:PT19H", "URL:https://money.changle.ca/", `UID:${remindedOf(store)!.id}@money.changle.ca`]) assert.ok(file.includes(line), line);
  // from the home screen the app is opened there, and the file leads nowhere
  assert.ok(!daysFile([{ id: "x", day: first, monthly: true, link: false, title: "a", words: "b" }], { before: 0, hour: 19, made: new Date() }).includes("URL:"));
});
