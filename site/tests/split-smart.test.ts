/** 记一笔's suggestions, live portions and quiet warnings. Run with npx tsx tests/split-smart.test.ts. */
import assert from "node:assert/strict";
import { fromMinor, portions, type Entry, type Expense, type Ledger } from "../src/split/core";
import { blankDraft, draftOf } from "../src/split/draft";
import { money } from "../src/split/format";
import { looksOff, preview, suggestNames } from "../src/split/smart";
import { randomLedger } from "./split/ledgers";

const time = (hour: number, minute = 0) => new Date(2026, 5, 1, hour, minute).getTime();
const now = time(12);
const ids = ["a", "b", "c"];
const ledger = (...entries: Entry[]): Ledger => ({
  id: "l", name: "Trip", currency: "CAD", entries, members: ids.map((id) => ({ id, name: id })),
});
const bill = (id: string, changes: Partial<Expense> = {}): Expense => ({
  kind: "expense", id, at: now, amount: 100, payer: "a", note: "", split: { how: "equal", among: ids }, rot: 0, ...changes,
});
const ignored: Entry[] = [
  { kind: "transfer", id: "t", at: now, amount: 100, from: "a", to: "b" },
  bill("r", { refund: true, note: "Deposit" }),
  bill("g", { gone: 0, note: "Deleted" }),
];

// Entry order need not be time order. The newest spelling and category win, but frequency comes first.
const tea = bill("1", { note: "  Green   Tea ", merchant: "Cafe", at: now - 40, category: "groceries" });
const moreTea = bill("2", { merchant: "green TEA", at: now - 50 });
const ferry = bill("3", { merchant: "Ferry", at: now - 10 });
assert.deepEqual(suggestNames(ledger(tea, ferry, bill("4", { note: "Hotel", at: now - 30 }), moreTea,
  bill("5", { note: "Pizza", at: now - 20 }), bill("6", { note: "Taxi", at: now - 60 }), bill("7"), ...ignored), now, "en"), [
  { name: "Green Tea", category: "groceries" },
  { name: "Ferry", category: "transport" },
  { name: "Pizza", category: "food" },
  { name: "Hotel", category: "lodging" },
]);
assert.deepEqual(suggestNames(ledger(tea, moreTea, ...ignored), now, "en").map((s) => s.name), ["Lunch", "Green Tea"]);
assert.deepEqual(suggestNames(ledger(tea, ferry), now, "zh").map((s) => s.name), ["Ferry", "Green Tea"]);
assert.equal(suggestNames(ledger(bill("l", { note: "lunch" })), now, "en").length, 1);
for (const [at, zh, en] of [
  [time(6, 59), "", ""], [time(7), "早餐", "Breakfast"], [time(10, 59), "早餐", "Breakfast"],
  [time(11), "午饭", "Lunch"], [time(14, 59), "午饭", "Lunch"], [time(15), "", ""],
  [time(16, 59), "", ""], [time(17), "晚饭", "Dinner"], [time(20, 59), "晚饭", "Dinner"],
  [time(21), "夜宵", "Late-night snack"], [time(1, 59), "夜宵", "Late-night snack"], [time(2), "", ""],
] as const) {
  for (const [lang, name] of [["zh", zh], ["en", en]] as const) {
    assert.deepEqual(suggestNames(ledger(), at, lang), name ? [{ name, category: "food" }] : [], new Date(at).toString());
  }
}
console.log("ok   names: order, folding, kinds, four-chip limit and local meal boundaries in both languages");

// Reopen a seeded split at its own turn for odd units. Check every member, including people left out.
for (let seed = 1; seed <= 500; seed++) {
  const l = randomLedger(seed);
  const e = l.entries.find((x): x is Expense => x.kind === "expense")!;
  const roster = l.members.map((m) => m.id);
  const parts = portions(e.amount, e.split, e.rot, roster);
  const first = roster.find((id) => parts[id] !== undefined)!;
  for (const currency of ["CAD", "JPY"]) {
    const book = { ...l, currency };
    const d = draftOf({ ...e, paidIn: undefined }, book);
    for (const id of roster) {
      const even = e.split.how === "equal";
      const amount = parts[id] ?? (even ? parts[first] : undefined);
      const want = amount === undefined ? null : { word: even ? "eachOf" : "yourPart", amount };
      assert.deepEqual(preview(d, book, id, e.rot), want, `seed ${seed}, ${currency}, ${id}`);
    }
  }
}
const book = ledger();
const blank = blankDraft(book, "a", now);
assert.equal(preview({ ...blank, text: "0" }, book, "a", 0), null);
const abroad = { ...blank, text: "1.01", currency: "USD" };
assert.equal(preview(abroad, book, "a", 0), null);
// 101 US cents at 1.50 becomes 152 Canadian cents before the split. The two odd cents go to b and c.
assert.deepEqual(preview({ ...abroad, rate: "1.50" }, book, "a", 1), { word: "eachOf", amount: 50 });
const yen = { ...book, currency: "JPY" };
const part = preview({ ...blank, text: "10", rate: "100", currency: "USD" }, yen, "b", 1);
assert.equal(money(part!.amount, yen.currency, "en"), "JP¥334");
const items = draftOf(bill("meal", { items: [{ id: "i", name: "Tea", amount: 100, by: { b: 1 } }] }), book);
assert.deepEqual(preview(items, book, "b", 0), { word: "yourPart", amount: 100 });
assert.equal(preview(items, book, "a", 0), null);
console.log("ok   preview: 500 seeded splits in both CAD and JPY, odd units, conversion and receipt claims");

const typed = (amount: number, note = "") => ({ ...blank, text: fromMinor(amount, 2), note });
const history = (...amounts: number[]) => ledger(...amounts.map((amount, i) => bill(String(i), { amount })), ...ignored);
const four = history(150, 90, 50, 110);
assert.equal(looksOff(typed(799), four, now), null);
assert.equal(looksOff(typed(800), four, now)?.what, "extraDigit");
assert.equal(looksOff(typed(800), history(50, 90, 110), now), null);
assert.equal(looksOff(typed(800), four, now, "0"), null);
assert.equal(looksOff(typed(800), history(50, 100, 100, 400), now), null);
assert.equal(looksOff(typed(801), history(50, 100, 100, 400), now)?.what, "extraDigit");
// A median between cents must not round to either cent.
assert.equal(looksOff(typed(803), history(50, 100, 101, 150), now), null);
assert.equal(looksOff(typed(804), history(50, 100, 101, 150), now)?.what, "extraDigit");
console.log("ok   extra digit: four expenses, 7.99× and 8× median, twice the largest and an edit");

const recent = ledger(bill("once"));
const same = typed(100);
for (const [ms, minutes] of [[0, 0], [59_999, 0], [60_000, 1], [599_000, 9], [599_999, 9]]) {
  assert.deepEqual(looksOff(same, recent, now + ms), { what: "sameAgo", minutes, at: now });
}
assert.equal(looksOff(same, recent, now + 600_000), null);
assert.equal(looksOff(same, recent, now - 1), null);
assert.equal(looksOff(same, recent, now, "once"), null);
assert.equal(looksOff(typed(101), recent, now), null);
assert.equal(looksOff({ ...same, payer: "b" }, recent, now), null);
assert.equal(looksOff(typed(100, "Tea"), recent, now), null);
assert.equal(looksOff(same, ledger(bill("r", { refund: true }), bill("g", { gone: 0 })), now), null);
const twice = ledger(tea, bill("old", { merchant: "Green tea", at: now - 120_000 }));
assert.deepEqual(looksOff(typed(100, "green TEA"), twice, now), { what: "sameAgo", minutes: 0, at: tea.at });
assert.deepEqual(looksOff(typed(100, "green TEA"), twice, now, tea.id), { what: "sameAgo", minutes: 2, at: now - 120_000 });
console.log("ok   duplicates: just now, 9:59 and 10:00, amount, payer, name and never the edit itself");
