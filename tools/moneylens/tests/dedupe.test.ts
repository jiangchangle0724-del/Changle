// ACC-3: duplicates across overlapping files of one account, found before saving. A new line is
// never thrown away on thin evidence, and the same line is never kept twice on a re-import.
import assert from "node:assert/strict";
import test from "node:test";
import { addDays } from "../src/core/dates";
import { findDuplicates, type Held, type Incoming } from "../src/core/dedupe";
import { readOfx } from "../src/core/ofx";
import { bankV1, bytesOf } from "./samples";
import { dice } from "./seeded";

let n = 0;
const held = (posted: string, amount: number, description: string, ref?: string): Held => ({ id: `h${++n}`, posted, amount, description, ...(ref ? { ref } : {}) });
const line = (posted: string, amount: number, description: string, ref?: string): Incoming => ({ posted, amount, description, ...(ref ? { ref } : {}) });

test("the same file twice: every line is a duplicate, nothing is new", () => {
  const result = readOfx(bytesOf(bankV1()));
  assert.ok(result.ok);
  const lines = result.statements[0]!.lines;
  const kept = lines.map((l, i) => ({ id: `t${i}`, ...l }));
  const again = findDuplicates(kept, lines);
  assert.deepEqual(again.fresh, []);
  assert.equal(again.exact.length, 11);
  assert.ok(again.exact.every((e) => e.by === "ref"));
  assert.deepEqual(again.likely, []);
  // each incoming line took a different held line: the two coffees on the 25th didn't share one
  assert.equal(new Set(again.exact.map((e) => e.held)).size, 11);
});

test("overlapping files: the overlap is dropped, the rest is new", () => {
  const first = [held("2026-10-01", -450, "COFFEE", "a1"), held("2026-10-02", -1200, "LUNCH", "a2")];
  const second = [line("2026-10-02", -1200, "LUNCH", "a2"), line("2026-10-03", -800, "BAKERY", "a3")];
  const d = findDuplicates(first, second);
  assert.deepEqual(d.exact, [{ index: 0, held: first[1]!.id, by: "ref" }]);
  assert.deepEqual(d.fresh, [1]);
});

test("a bank that numbers each file's lines from 1 again: an old number is not a reason to drop a new line", () => {
  const first = [held("2026-09-30", -450, "COFFEE", "1"), held("2026-09-30", -1200, "LUNCH", "2")];
  const second = [line("2026-10-01", -999, "BOOKS", "1"), line("2026-10-02", -1200, "LUNCH", "2")];
  const d = findDuplicates(first, second);
  assert.deepEqual(d.exact, []);
  assert.deepEqual(d.fresh, [0, 1]);
});

test("a bank that makes new identifiers each download: the day, amount and wording still match", () => {
  const first = [held("2026-10-01", -450, "Tim Hortons #1234", "old-1")];
  const d = findDuplicates(first, [line("2026-10-01", -450, "TIM HORTONS  #1234", "new-9")]);
  assert.deepEqual(d.exact, [{ index: 0, held: first[0]!.id, by: "content" }]);
  assert.deepEqual(d.fresh, []);
});

test("two alike on one day are two: one held and two arriving means one duplicate and one new", () => {
  const first = [held("2026-10-25", -450, "TIM HORTONS #1234")];
  const d = findDuplicates(first, [line("2026-10-25", -450, "TIM HORTONS #1234"), line("2026-10-25", -450, "TIM HORTONS #1234")]);
  assert.equal(d.exact.length, 1);
  assert.deepEqual(d.fresh, [1]);
  // and a file's own repeats are never dropped against each other
  const alone = findDuplicates([], [line("2026-10-25", -450, "TIM HORTONS", "same"), line("2026-10-25", -450, "TIM HORTONS", "same")]);
  assert.deepEqual(alone.fresh, [0, 1]);
  assert.deepEqual(alone.exact, []);
});

test("the same statement in another format: a likely duplicate for the user to decide", () => {
  const fromQfx = [held("2026-10-02", -8437, "SAVE ON FOODS #987", "q1"), held("2026-10-15", 245000, "PAYROLL DEPOSIT", "q2"), held("2026-10-20", -3000, "PARKING", "q3")];
  const fromCsv = [line("2026-10-01", -8437, "POS SAVE ON FOODS 987 VANCOUVER"), line("2026-10-15", 245000, "ACME FOODS PAYROLL"), line("2026-10-18", -6000, "DINNER")];
  const d = findDuplicates(fromQfx, fromCsv);
  assert.deepEqual(d.exact, []);
  assert.deepEqual(d.likely, [
    { index: 0, held: fromQfx[0]!.id, days: 1 },
    { index: 1, held: fromQfx[1]!.id, days: 0 },
  ]);
  assert.deepEqual(d.fresh, [2]);
});

test("likely only inside what was imported before, only close in days, and one for one", () => {
  const first = [held("2026-10-10", -2000, "ATM WITHDRAWAL"), held("2026-10-11", -500, "SNACK")];
  // after the last imported day: a plain new line, however similar
  assert.deepEqual(findDuplicates(first, [line("2026-10-12", -2000, "LUNCH SPOT")]).fresh, [0]);
  // too many days apart
  assert.deepEqual(findDuplicates(first, [line("2026-10-05", -2000, "LUNCH SPOT")]).fresh, [0]);
  assert.deepEqual(findDuplicates(first, [line("2026-10-05", -2000, "LUNCH SPOT")], { window: 5 }).likely.length, 1);
  // two arriving, one held: the nearer day takes it, the other is new
  const d = findDuplicates(first, [line("2026-10-08", -2000, "A"), line("2026-10-09", -2000, "B")]);
  assert.deepEqual(d.likely, [{ index: 1, held: first[0]!.id, days: 1 }]);
  assert.deepEqual(d.fresh, [0]);
});

test("nothing held, or nothing arriving", () => {
  assert.deepEqual(findDuplicates([], [line("2026-10-01", -1, "X")]), { fresh: [0], exact: [], likely: [] });
  assert.deepEqual(findDuplicates([held("2026-10-01", -1, "X")], []), { fresh: [], exact: [], likely: [] });
});

test("payments that say their minute: two of different minutes are two, however alike; one of the same minute is one, however it was read", () => {
  // (two rides at one price in a day: the first is held, and a later picture shows only the second)
  const first = [held("2026-12-22", -240, "地铁出行", "@2026-12-22 08:12 240")], ride = line("2026-12-22", -240, "地铁出行", "@2026-12-22 18:40 240");
  assert.deepEqual(findDuplicates(first, [ride]), { fresh: [0], exact: [], likely: [] });
  assert.deepEqual(findDuplicates(first, [ride, line("2026-12-22", -240, "地铁出仃", "@2026-12-22 08:12 240")]), { fresh: [0], exact: [{ index: 1, held: first[0]!.id, by: "ref" }], likely: [] });
  assert.deepEqual(findDuplicates(first, [line("2026-12-21", -240, "地铁出行", "@2026-12-21 08:12 240")]).fresh, [0]);
  // a line that says no minute (another kind of file, or one written down by hand) may be either, as before
  assert.equal(findDuplicates(first, [line("2026-12-22", -240, "地铁出行")]).exact.length, 1);
  assert.equal(findDuplicates(first, [line("2026-12-21", -240, "地铁")]).likely.length, 1);
});

// Two kinds of file of one account: one goes by the day a thing was bought and calls the shop by its name, the other by the
// day it was taken and adds the city. Everything here is invented (SEC-12).
test("the same days in another kind of file are there, however the lines are worded, and nobody is asked about each", () => {
  const bought = [["2026-10-01", -4_512, "PEARBELL GROCER"], ["2026-10-03", -575, "DUSKFOG COFFEE"], ["2026-10-05", -575, "DUSKFOG COFFEE"], ["2026-10-09", -6_200, "MOSSBANK FUEL"], ["2026-10-14", -1_699, "STREAMBOX"], ["2026-10-16", -3_018, "QUILLMOSS SUSHI"]] as const;
  const kept = bought.map(([day, amount, words]) => held(day, amount, words));
  // by the same days, with the city
  const same = findDuplicates(kept, bought.map(([day, amount, words]) => line(day, amount, `${words} #12 VANCOUVER BC`)));
  assert.deepEqual([same.exact.length, same.likely, same.fresh, same.exact[0]!.by], [6, [], [], "kind"]);
  // by the day it was taken, one over a long weekend, and with a purchase the first file does not have yet
  const taken = [line("2026-10-02", -4_512, "PEARBELL GROCER BURNABY BC"), line("2026-10-05", -575, "DUSKFOG COFFEE VANCOUVER BC"), line("2026-10-06", -575, "DUSKFOG COFFEE VANCOUVER BC"), line("2026-10-14", -6_200, "MOSSBANK FUEL VANCOUVER BC"),
    line("2026-10-15", -1_699, "STREAMBOX VANCOUVER BC"), line("2026-10-19", -3_018, "QUILLMOSS SUSHI VANCOUVER BC"), line("2026-10-21", -575, "DUSKFOG COFFEE VANCOUVER BC")];
  const later = findDuplicates(kept, taken);
  assert.deepEqual([later.fresh, later.likely, later.exact.map((e) => [e.index, e.held])], [[6], [], kept.map((h, i) => [i, h.id])], "each its own, the two coffees too; the one bought since is new");
});

test("only where nearly all of it is there: a line or two alike, or other shops at the same amounts, are for the user to say", () => {
  const kept = [held("2026-10-01", -4_512, "PEARBELL GROCER"), held("2026-10-03", -575, "DUSKFOG COFFEE"), held("2026-10-05", -6_200, "MOSSBANK FUEL"), held("2026-10-09", -1_699, "STREAMBOX"), held("2026-10-12", -3_018, "QUILLMOSS SUSHI")];
  const two = findDuplicates(kept, [line("2026-10-01", -4_512, "PEARBELL GROCER BURNABY BC"), line("2026-10-03", -575, "DUSKFOG COFFEE BURNABY BC")]);
  assert.deepEqual([two.exact.length, two.likely.length], [0, 2]);
  const others = findDuplicates(kept, kept.map((h) => line(h.posted, h.amount, "INVENTED PAYEE")));
  assert.deepEqual([others.exact.length, others.likely.length], [0, 5]);
  const half = findDuplicates(kept, [...kept.slice(0, 3).map((h) => line(h.posted, h.amount, `${h.description} BURNABY BC`)), line("2026-10-02", -811, "KITEFIELD BOOKS"), line("2026-10-04", -922, "NUTHATCH GYM"), line("2026-10-06", -1_033, "WILLOW PHARMACY")]);
  assert.deepEqual([half.exact.length, half.likely.length, half.fresh.length], [0, 3, 3]);
});

test("sixty invented accounts, their overlapping months in two kinds of file, either first: next to nothing is saved twice or left out", () => {
  const shops: readonly (readonly [string, readonly number[]])[] = [["DUSKFOG COFFEE", [475, 525, 575]], ["PAPERRAIL TRANSIT", [325]], ["PEARBELL GROCER", []], ["QUILLMOSS SUSHI", []], ["MOSSBANK FUEL", [4_000, 5_000]], ["STREAMBOX", [1_699]], ["MOONWARE", []]];
  let there = 0, wrong = 0, asked = 0;
  for (let k = 1; k <= 60; k++) {
    const { next, int, pick } = dice(k * 104_729), slow = k % 2 === 0, all: { id: number; bought: string; posted: string; words: string; amount: number }[] = [];
    for (let d = 0; d < 150; d++) for (let i = int(0, 2); i > 0; i--) {
      const bought = addDays("2026-05-01", d), [words, prices] = pick(shops);
      let posted = addDays(bought, slow ? int(1, 3) : int(0, 1));
      while ([0, 6].includes(new Date(`${posted}T00:00:00Z`).getUTCDay())) posted = addDays(posted, 1);
      if (slow && next() < 0.05) posted = addDays(posted, int(1, 3));
      all.push({ id: all.length, bought, posted, words, amount: -(prices.length ? pick(prices) : int(700, 14_000)) });
    }
    /** A file of the lines taken from the account by its last day, by either day. */
    const file = (by: "bought" | "posted", from: string, to: string) => all.filter((l) => l[by] >= from && l[by] <= to && l.posted <= to).map((l) => ({ is: l.id, posted: l[by], amount: l.amount, description: by === "posted" ? `${l.words} #${1 + (l.id % 9)} VANCOUVER BC` : l.words }));
    const [first, then] = k % 4 < 2 ? (["bought", "posted"] as const) : (["posted", "bought"] as const), kept = file(first, "2026-05-01", "2026-07-20"), arriving = file(then, "2026-06-10", "2026-09-10"), known = new Set(kept.map((l) => l.is));
    const found = findDuplicates(kept.map((l) => ({ id: String(l.is), posted: l.posted, amount: l.amount, description: l.description })), arriving), told = new Set([...found.exact, ...found.likely].map((d) => d.index));
    arriving.forEach((l, i) => { if (known.has(l.is)) there++; if (known.has(l.is) !== told.has(i)) wrong++; });
    asked += found.likely.length;
  }
  assert.ok(there > 2_000 && wrong < there * 0.01, `${wrong} of ${there} told wrongly`);
  assert.ok(asked < there * 0.05, `${asked} of ${there} asked about`);
});
