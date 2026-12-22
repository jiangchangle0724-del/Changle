/** Run with npx tsx tests/split-glance.test.ts */
import assert from "node:assert/strict";
import { balances, type Expense, type Ledger, type Transfer } from "../src/split/core";
import { lastChange, ledgerHue, overall, rowPart } from "../src/split/glance";
import { randomLedger, rng } from "./split/ledgers";

const ledger: Ledger = {
  id: "weekend", name: "Weekend", currency: "CAD",
  members: ["a", "b", "c"].map((id) => ({ id, name: id })), entries: [],
};
const meal: Expense = {
  kind: "expense", id: "meal", at: 1, note: "", amount: 1001, payer: "a", rot: 1,
  split: { how: "equal", among: ["a", "b"] },
};
const payment: Transfer = { kind: "transfer", id: "pay", at: 2, from: "b", to: "a", amount: 501 };
assert.deepEqual(rowPart(meal, ledger, "a"), { word: "rowLent", amount: 501 });
assert.deepEqual(rowPart(meal, ledger, "b"), { word: "rowBorrowed", amount: 501 });
assert.deepEqual(rowPart(meal, ledger, "c"), { word: "rowNone", amount: 0 });
assert.deepEqual(rowPart({ ...meal, split: { how: "equal", among: ["a"] } }, ledger, "a"), { word: "rowOwn", amount: 0 });
assert.deepEqual(rowPart({ ...meal, refund: true }, ledger, "a"), { word: "rowBorrowed", amount: 501 });
assert.deepEqual(rowPart({ ...meal, payers: { a: 701, b: 300 } }, ledger, "b"), { word: "rowBorrowed", amount: 201 });
assert.deepEqual(rowPart(payment, ledger, "b"), { word: "rowSent", amount: 501 });
assert.deepEqual(rowPart(payment, ledger, "a"), { word: "rowGot", amount: 501 });
assert.equal(rowPart(payment, ledger, "c"), null); // a payment between two others says nothing more
// all your ledgers together: what you are owed and what you owe kept apart, a currency at a time
{
  const of = (id: string, currency: string, payer: string, amount: number): Ledger => ({ ...ledger, id, currency, entries: [{ ...meal, amount, payer }] });
  const [trip, flat, yen, square] = [of("trip", "CAD", "a", 1000), of("flat", "CAD", "b", 600), of("yen", "JPY", "a", 900), { ...ledger, id: "new" }];
  const all = (ledgers: Ledger[], me?: string) => overall(ledgers.map((l) => ({ ledger: l, me: me ?? "a" })));
  assert.deepEqual(all([yen, trip, flat, square]), [{ currency: "CAD", get: 500, give: 300 }, { currency: "JPY", get: 450, give: 0 }]);
  assert.deepEqual(all([trip, trip]), [{ currency: "CAD", get: 1000, give: 0 }]);
  assert.deepEqual([all([trip]), all([trip, square]), all([]), all([trip, flat], "c"), overall([trip, flat].map((l) => ({ ledger: l, me: undefined }))), all([trip, flat], "visitor")], [[], [], [], [], [], []]);
}
for (const e of [meal, payment]) {
  assert.equal(rowPart(e, ledger, undefined), null);
  assert.equal(rowPart(e, ledger, "visitor"), null);
  assert.equal(rowPart({ ...e, gone: 0 }, ledger, "a"), null);
  assert.equal(rowPart({ ...e, amount: 0 }, ledger, "a"), null);
}
console.log("ok  row labels, odd cents, refunds, co-payers, transfers, viewers and ignored entries");

const now = new Date(2026, 11, 12, 14).getTime();
const last = (l: Ledger) => (["zh", "en"] as const).map((lang) => lastChange(l, now, lang));
const timed = (at: number): Ledger => ({ ...ledger, entries: [{ ...meal, at, date: "2026-01-01" }] });
assert.deepEqual(last(ledger), ["", ""]);
assert.deepEqual(last(timed(now - 59_999)), ["刚刚", "just now"]);
assert.deepEqual(last(timed(now - 300_000)), ["5 分钟前", "5 min ago"]);
assert.deepEqual(last(timed(now - 7_200_000)), ["2 小时前", "2 h ago"]);
assert.deepEqual(last(timed(new Date(2026, 11, 11, 23).getTime())), ["昨天", "yesterday"]);
assert.deepEqual(last(timed(new Date(2026, 11, 3).getTime())), ["12月3日", "Dec 3"]);
assert.deepEqual(last({ ...ledger, entries: [{ ...meal, gone: now }, payment] }), ["刚刚", "just now"]);
assert.deepEqual(last({ ...ledger, entries: [{ ...payment, at: now }, meal] }), ["刚刚", "just now"]);
assert.deepEqual(last({ ...ledger, locked: now }), ["刚刚", "just now"]);
const washes = Array.from({ length: 60 }, (_, i) => ledgerHue(String(i)));
assert.deepEqual(new Set(washes), new Set(["is-tangerine", "is-lime", "is-blue", "is-violet", "is-pink", "is-cyan"]));
assert.equal(ledgerHue("12"), washes[12]);
console.log("ok  relative activity in both languages and six stable ledger hues");

// Start with the shared generator's varied splits, currencies, large amounts and removals.
// Give every ledger a co-paid expense, a refund, a foreign receipt with claims and a transfer too.
let people = 0;
for (let seed = 1; seed <= 256; seed++) {
  const l = randomLedger(seed);
  const random = rng(seed * 7919);
  const pick = (n: number) => Math.floor(random() * n);
  const among = l.members.map((m) => m.id);
  const a = among[pick(among.length)];
  const others = among.filter((id) => id !== a);
  const b = others[pick(others.length)];
  const first = 1000 + pick(9000);
  const second = 1 + pick(999);
  const base: Expense = { ...meal, payer: a, amount: first + second, rot: pick(100), split: { how: "equal", among } };
  l.entries.push(
    { ...base, payers: { [a]: first, [b]: second } },
    { ...base, id: "refund", payer: b, amount: 1 + pick(5000), refund: true },
    {
      ...base, id: "abroad", paidIn: { currency: "USD", amount: 700, rate: l.currency === "JPY" ? "140" : "1.40" }, amount: 980,
      items: [
        { id: "tea", name: "Tea", amount: 501, by: { [a]: 1, [b]: 1 + pick(4) } },
        { id: "rice", name: "Rice", amount: 199 },
      ],
    },
    { ...payment, from: b, to: a, amount: 1 + pick(10_000) },
  );
  const expected = balances(l);
  for (const id of among) {
    let total = 0;
    for (const e of l.entries) {
      const part = rowPart(e, l, id);
      if (e.gone !== undefined) {
        assert.equal(part, null);
        continue;
      }
      // a payment between two others has no line of yours; it moves nothing of yours either
      if (e.kind === "transfer" && e.from !== id && e.to !== id) {
        assert.equal(part, null);
        continue;
      }
      assert.ok(part, `seed ${seed}: missing row ${e.id} for ${id}`);
      assert.ok(Number.isSafeInteger(part.amount) && part.amount >= 0);
      if (part.word === "rowLent" || part.word === "rowSent") total += part.amount;
      else if (part.word === "rowBorrowed" || part.word === "rowGot") total -= part.amount;
      else assert.equal(part.amount, 0);
    }
    assert.equal(total, expected[id], `seed ${seed}: ${id}'s rows must add up to their balance`);
    people++;
  }
}
console.log(`ok  256 seeded ledgers, ${people} balances exactly equal lent − borrowed + sent − got`);
