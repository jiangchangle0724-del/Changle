/** The year told as a story (src/app/yearstory.ts): from the invented demo, and from lines made to have nothing to tell. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fillDemo } from "../src/app/demo";
import { BOOK, groupOf } from "../src/app/ledger";
import { storyYear } from "../src/app/storyyear";
import { storyOf } from "../src/app/yearstory";
import type { Value } from "../src/vault/records";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const empty = async (): Promise<Store> => Store.open(await testVault(), new MemoryCache());
type Line = { day: string; made?: string; amount: number; category?: string; text?: string };
/** A book of one account with these lines. */
async function book(lines: readonly Line[]): Promise<Store> {
  const store = await empty();
  const account = idOf(1);
  assert.ok(store.add("account", BOOK, { id: account, name: "Invented", kind: "chequing", currency: "CAD" } as Value).ok);
  lines.forEach((l, i) => assert.ok(store.add("txn", groupOf(account), { id: idOf(i + 2), account, posted: l.day, ...(l.made ? { date: l.made } : {}), amount: l.amount, description: l.text ?? `INVENTED ${i}`, ...(l.category ? { category: l.category } : {}) } as Value).ok));
  return store;
}
const months = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `2026-${String(from + i).padStart(2, "0")}`);

test("the demo's year: its months, the trip that made August the biggest, the grocer gone to most, and what it means", async () => {
  const store = await empty();
  fillDemo(store, "2026-12-25");
  const s = storyOf(store, "2026", "2026-12-25")!;
  assert.deepEqual([s.year, s.currency, s.months.length, s.lines], ["2026", "CAD", 6, 200]);
  assert.equal(s.whole.spending, s.months.reduce((sum, m) => sum + m.spending, 0), "the year is the sum of its months");
  assert.equal(s.whole.net, s.whole.income - s.whole.spending);
  assert.deepEqual([s.most!.month, s.most!.amount, s.most!.why!.category], ["2026-08", 370_173, "travel"]);
  assert.deepEqual([s.place!.category, s.place!.times], ["groceries", 23]);
  assert.match(s.place!.merchant, /Sproutlamp/);
  assert.equal(s.week!.top, 2);
  assert.equal(s.week!.days.length, 7);
  assert.deepEqual([s.day!.day, s.day!.amount], ["2026-08-05", 61_200]);
  assert.equal(s.meaning, "groceries", "after the rent and the bills, there was most of the groceries");
  assert.equal(storyOf(store, "2025", "2026-12-25"), null, "nothing of a year with no lines");
});

test("too few lines, or one month alone, is no story", async () => {
  assert.equal(storyOf(await empty(), "2026", "2026-12-25"), null);
  assert.equal(storyOf(await book(Array.from({ length: 40 }, () => ({ day: "2026-11-03", amount: -1_000, category: "dining" }))), "2026", "2026-12-25"), null, "one month");
  assert.equal(storyOf(await book(months(9, 12).map((m) => ({ day: `${m}-03`, amount: -1_000, category: "dining" }))), "2026", "2026-12-25"), null, "four lines");
});

test("months much alike have no biggest one, and days much alike no costliest; most of the pay kept is what the flower says", async () => {
  const lines = months(1, 12).flatMap((m) => [...Array.from({ length: 28 }, (_, i): Line => ({ day: `${m}-${String(i + 1).padStart(2, "0")}`, amount: -2_000, category: "dining", text: `CAFE ${i % 9}` })), { day: `${m}-01`, amount: 200_000, category: "pay" }]);
  const s = storyOf(await book(lines), "2026", "2026-12-31")!;
  assert.deepEqual([s.most, s.week, s.meaning], [null, null, "kept"]);
  assert.equal(s.months.length, 12);
});

test("the week goes by the day a thing was bought, not the day the bank wrote it down; rent and bills are no part of it", async () => {
  const lines: Line[] = [];
  for (let week = 0; week < 20; week++) {
    const monday = Date.UTC(2026, 5, 1 + week * 7), day = (n: number): string => new Date(monday + n * 86_400_000).toISOString().slice(0, 10);
    // (bought on Saturday, written down on Monday; the rent on a Tuesday)
    lines.push({ day: day(7), made: day(5), amount: -9_000, category: "shopping", text: "MARKET" }, { day: day(1), amount: -200_000, category: "housing" });
    for (let n = 0; n < 5; n++) lines.push({ day: day(n), amount: -1_500, category: "dining", text: "NOODLES" });
  }
  const s = storyOf(await book(lines), "2026", "2026-12-25")!;
  assert.equal(s.week!.top, 5);
  assert.equal(s.week!.days[1], 1_500);
  assert.deepEqual([s.place!.merchant.toUpperCase(), s.place!.times], ["NOODLES", 100]);
});

test("a name nothing has filed, the bus and the pharmacy are never the place gone to most", async () => {
  const lines = months(3, 12).flatMap((m): Line[] => [...["04", "11", "18"].map((d): Line => ({ day: `${m}-${d}`, amount: -400, category: "transport", text: "BUS" })), { day: `${m}-05`, amount: -5_000, text: "TRANSFER TO A FRIEND" }, { day: `${m}-06`, amount: -900, category: "health", text: "PHARMACY" }, { day: `${m}-20`, amount: -1_000, category: "dining", text: `PLACE ${m}` }]);
  assert.equal(storyOf(await book(lines), "2026", "2026-12-25")!.place, null);
});

test("told from 10 December to the end of January", () => {
  assert.deepEqual(["2026-12-09", "2026-12-10", "2026-12-31", "2027-01-01", "2027-01-31", "2027-02-01"].map(storyYear), [null, "2026", "2026", "2026", "2026", null]);
});
