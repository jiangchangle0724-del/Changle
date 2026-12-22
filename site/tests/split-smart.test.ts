/** 记一笔's suggestions, live portions and quiet warnings. Run with npx tsx tests/split-smart.test.ts. */
import assert from "node:assert/strict";
import { fromMinor, portions, toMinor, type Entry, type Expense, type Ledger } from "../src/split/core";
import { blankDraft, draftOf, draftProblem, shareBy, spreadRest, typeFor, withRest, type Draft } from "../src/split/draft";
import { familiar, nameOnce, namesIn } from "../src/split/familiar";
import { money } from "../src/split/format";
import { guessed } from "../src/split/kinds";
import { localCurrency, looksOff, preview, settleTime, soloExpenses, suggestNames } from "../src/split/smart";
import { CURRENCY_PLACES, say } from "../src/split/words";
import { CURRENCIES, isCode } from "../src/tools/money";
import { randomLedger } from "./split/ledgers";
import { NOTES } from "./split/notes";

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

// Exercise every spelling, including the older ones a phone can still report.
const zones = new Set<string>();
for (const row of CURRENCY_PLACES) {
  assert.ok(row.place.en && row.place.zh && row.place.en !== row.place.zh);
  for (const zone of row.zones) {
    assert.ok(!zones.has(zone), zone);
    zones.add(zone);
    assert.deepEqual(localCurrency(zone), { currency: row.currency, place: row.place }, zone);
  }
}
const offered = CURRENCY_PLACES.map((row) => row.currency).filter(isCode);
assert.deepEqual(new Set(offered), new Set(CURRENCIES.map((c) => c.code)));
for (const [currency, places] of Object.entries({
  CAD: ["America/Vancouver", "America/Toronto", "America/St_Johns", "America/Whitehorse", "America/Regina", "America/Coral_Harbour"],
  USD: ["America/Los_Angeles", "America/New_York", "America/Indiana/Knox", "America/Anchorage", "Pacific/Honolulu"],
  MXN: ["America/Mexico_City", "America/Tijuana"],
  EUR: ["Europe/Paris", "Europe/Berlin", "Europe/Dublin", "Atlantic/Canary", "Asia/Nicosia"],
  CNY: ["Asia/Shanghai", "Asia/Urumqi"], HKD: ["Asia/Hong_Kong"], TWD: ["Asia/Taipei"],
  GBP: ["Europe/London"], KRW: ["Asia/Seoul"], SGD: ["Asia/Singapore"], AUD: ["Australia/Perth", "Australia/Sydney"],
})) {
  for (const zone of places) assert.equal(localCurrency(zone)?.currency, currency, zone);
}
for (const zone of ["", "UTC", "America/Sao_Paulo", "Europe/Zurich", "America/Unknown", "toString"]) assert.equal(localCurrency(zone), null);
const tokyo = localCurrency("Asia/Tokyo")!;
assert.deepEqual(tokyo, { currency: "JPY", place: { zh: "日本", en: "Japan" } });
assert.equal(say("en", "hereCurrency", { place: tokyo.place.en, currency: tokyo.currency }), "In Japan? Use JPY");
assert.equal(say("zh", "hereCurrency", { place: tokyo.place.zh, currency: "日元" }), "在日本？用日元");
console.log(`ok   local currency: ${zones.size} zones, all picker currencies, Mexico, unknown zones and both languages`);

const days = 48 * 60 * 60_000;
const meal = bill("meal", { date: "2025-01-01", split: { how: "equal", among: ["a", "b"] } });
const partial: Entry = { kind: "transfer", id: "p", from: "b", to: "a", amount: 10, at: now + 60_000 };
const due = now + days;
assert.deepEqual(settleTime(ledger(meal), due - 60_000), { wait: 60_000, expenses: 1 });
assert.deepEqual(settleTime(ledger(meal), due - 1), { wait: 1, expenses: 1 });
assert.deepEqual(settleTime(ledger(meal), due), { wait: 0, expenses: 1 });
assert.equal(settleTime(ledger(), due), null);
assert.equal(settleTime({ ...ledger(meal), locked: 0 }, due), null);
assert.equal(settleTime(ledger(meal, { ...partial, amount: 50 }), due + days), null);
assert.equal(settleTime(ledger(partial), due + days), null);
assert.equal(settleTime(ledger({ ...meal, gone: now }, partial), due + days), null);
assert.deepEqual(settleTime(ledger(partial, meal), due), { wait: 60_000, expenses: 1 });
assert.deepEqual(settleTime(ledger(partial, meal), due + 60_000), { wait: 0, expenses: 1 });
assert.equal(settleTime(ledger(meal, { ...partial, gone: due }), due)?.wait, days);
const again = ledger(bill("new", { at: due }), meal);
assert.deepEqual(settleTime(again, due), { wait: days, expenses: 2 });
assert.deepEqual(settleTime(again, due + days), { wait: 0, expenses: 2 });
assert.deepEqual(settleTime(ledger(meal, bill("late", { at: now - 1 })), due), { wait: 0, expenses: 2 });
console.log("ok   settle: 47:59 and 48:00, recorded time, square, locked, transfers, deletions and new expenses");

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

// Recorded alone, then the others came in: offered to be shared, until one expense is anybody else's.
const mine = (id: string, changes: Partial<Expense> = {}) => bill(id, { split: { how: "equal", among: ["a"] }, ...changes });
const solo = (l: Ledger, me: string | undefined = "a") => soloExpenses(l, me).map((e) => e.id);
assert.deepEqual(solo(ledger(mine("x"), mine("y"))), ["x", "y"]);
assert.deepEqual(solo({ ...ledger(mine("x")), members: [{ id: "a", name: "a" }] }), [], "still alone");
assert.deepEqual(solo(ledger()), [], "nothing recorded");
assert.deepEqual(solo(ledger(mine("x"), bill("y"))), [], "one already shared: they know how");
assert.deepEqual(solo(ledger(mine("x")), "b"), [], "not for the others to do");
assert.deepEqual(soloExpenses(ledger(mine("x")), undefined), [], "nobody in particular");
assert.deepEqual(solo({ ...ledger(mine("x")), locked: 1 }), []);
assert.deepEqual(solo(ledger(mine("x"), mine("y", { gone: 1 }))), ["x"], "one taken out doesn't count");
assert.deepEqual(solo(ledger(mine("x", { payers: { a: 60, b: 40 } }))), []);
console.log("ok   what was recorded alone is offered to everyone, once others are in");

// By amounts: whoever nobody typed a figure for shares what the typed ones leave, and it always comes to the whole.
{
  const four: Ledger = { id: "l", name: "x", currency: "CAD", members: ["a", "b", "c", "d"].map((id) => ({ id, name: id })), entries: [] };
  const whole = { ...blankDraft(four, "a", 0), text: "128.5" };
  const exact = shareBy(whole, "exact", four, 2);
  const cents = (d: Draft) => four.members.map((m) => toMinor(d.amounts[m.id] ?? "", 2) ?? 0);
  const sum = (d: Draft) => cents(d).reduce((a, n) => a + n, 0);
  assert.deepEqual(exact.rest, ["a", "b", "c", "d"]);
  assert.equal(sum(exact), 12850);
  const one = withRest(typeFor(exact, "a", "20"), four);
  assert.deepEqual(cents(one), [2000, 3617, 3617, 3616], "the others take up what is left");
  assert.equal(draftProblem(one, four), null);
  const two = withRest(typeFor(one, "b", "8.50"), four);
  assert.deepEqual(cents(two), [2000, 850, 5000, 5000]);
  // the total changed afterwards: only the ones nobody typed move
  assert.deepEqual(cents(withRest({ ...two, text: "100" }, four)), [2000, 850, 3575, 3575]);
  // emptied, a figure goes back to sharing the rest
  assert.deepEqual(cents(withRest(typeFor(two, "a", ""), four)), [4000, 850, 4000, 4000]);
  // typed past the whole: the rest is nothing, and it is said
  const past = withRest(typeFor(two, "a", "130"), four);
  assert.deepEqual(cents(past), [13000, 850, 0, 0]);
  assert.equal(draftProblem(past, four)?.what, "sum");
  // someone typed out of it with a 0 stays out
  assert.deepEqual(cents(withRest(typeFor(exact, "d", "0"), four)), [4284, 4283, 4283, 0]);
  // an expense opened to change, everyone's figure recorded: nothing moves until it is emptied
  const old = draftOf(bill("x", { amount: 12850, split: { how: "exact", amounts: { a: 2000, b: 10850 } } }), four);
  assert.equal(old.rest, undefined);
  assert.equal(draftProblem(withRest(typeFor(old, "a", "30"), four), four)?.what, "sum");

  // each typed what they ate, and the bill has tax and tip on it: spread in proportion, to the cent
  const ate = ["a", "b", "c", "d"].reduce((d, id, i) => typeFor(d, id, ["20", "30", "25", "25"][i]), exact);
  assert.equal(draftProblem(ate, four)?.what, "sum");
  const spread = spreadRest(ate, four)!;
  assert.deepEqual(cents(spread), [2571, 3855, 3212, 3212]);
  assert.equal(sum(spread), 12850);
  assert.equal(draftProblem(spread, four), null);
  assert.equal(spreadRest(spread, four), null, "nothing left to spread");
  assert.equal(spreadRest(one, four), null, "somebody left blank takes the rest instead");
  let r = 7;
  const next = (n: number) => (r = (r * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) {
    const total = 1 + next(9_999_999);
    const d: Draft = { ...exact, text: fromMinor(total, 2), rest: [], amounts: Object.fromEntries(four.members.map((m) => [m.id, next(3) ? fromMinor(next(total) >> 2, 2) : ""])) };
    const to = spreadRest(d, four);
    if (!to) continue;
    assert.equal(sum(to), total);
    cents(to).forEach((n, k) => assert.ok(n >= cents(d)[k] && (cents(d)[k] > 0 || n === 0), "nobody's goes down, and nobody who ate nothing pays"));
  }
}
console.log("ok   by amounts: the ones left blank share the rest, and tax and tip spread in proportion, to the cent");

// what kind an expense was, from its note alone (kinds.ts): notes as people write them, shops as receipts print them
{
  for (const [kind, notes] of Object.entries(NOTES)) {
    const missed = notes.filter((note) => (guessed({ note }) ?? "none") !== kind);
    assert.deepEqual(missed, [], kind);
  }
  // the last word is what it was; what comes before "at", 去 and 在 comes first
  assert.equal(guessed({ note: "酒店早餐" }), "food");
  assert.equal(guessed({ note: "打车去超市" }), "transport");
  assert.equal(guessed({ note: "lunch at the mall" }), "food");
  // the note goes before the shop: a coffee at a gas station is a coffee
  assert.equal(guessed({ note: "咖啡", merchant: "Chevron" }), "food");
  assert.equal(guessed({ note: "", merchant: "Chevron" }), "transport");
  assert.equal(guessed({ note: "Jason", merchant: "Chevron" }), "transport");
}
console.log("ok   kinds: nine hundred notes and shops, each the kind it is");

// who a new ledger offers: the people in the ledgers on this phone (familiar.ts), and several names typed at once
{
  const book = (id: string, names: string[], at: number): { ledger: Ledger; me: string } => ({
    ledger: { id, name: id, currency: "CAD", members: names.map((name, i) => ({ id: `${id}${i}`, name })), entries: at ? [bill(`${id}x`, { at, payer: `${id}0`, split: { how: "equal", among: [`${id}0`] } })] : [] } as Ledger,
    me: `${id}0`,
  });
  const trip = book("t", ["Steve", "Jason", "小美", "大伟"], 1000);
  const home = book("h", ["Steve J", "jason", "Mia"], 3000);
  const dinner = book("d", ["Steve", "小美", "Jason"], 2000);
  const known = familiar([trip, home, dinner], "Steve");
  assert.deepEqual(known.people, ["jason", "小美", "Mia", "大伟"], "whoever is in the most ledgers first, then whoever was in one last; one person however it's written");
  assert.deepEqual(known.last, ["jason", "Mia"], "everyone else in the ledger last written in");
  assert.ok(!known.people.some((n) => /steve/i.test(n)), "never you, by any of your names");
  assert.deepEqual(familiar([book("a", ["我"], 0)], "我"), { people: [], last: [] }, "on your own so far: nobody");
  assert.deepEqual(familiar([book("a", ["我", "阿甲"], 5)]).last, [], "one other is no table");
  assert.deepEqual(familiar([], "Steve"), { people: [], last: [] });
  // and what you are called, on a phone the site has no name for: as in the ledger you came by last where you said who you are
  const [lately, before] = [book("b", ["Amy", "我"], 9), book("a", ["阿甲", "阿乙"], 5)];
  assert.deepEqual([nameOnce([{ ledger: lately.ledger }, { ledger: before.ledger, me: before.ledger.members[1].id }]), nameOnce([{ ledger: lately.ledger }]), nameOnce([])], ["阿乙", "", ""]);
  assert.deepEqual(namesIn("小美、大伟, Mary Ann；Jason"), ["小美", "大伟", "Mary Ann", "Jason"]);
  assert.deepEqual(namesIn("小美 大伟  老王"), ["小美", "大伟", "老王"], "short Chinese names are apart at spaces");
  assert.deepEqual([namesIn("Mary Ann"), namesIn("小美 Ann"), namesIn(" ,， "), namesIn("")], [["Mary Ann"], ["小美 Ann"], [], []]);
}
console.log("ok   a new ledger offers who you know, and takes several names at once");
