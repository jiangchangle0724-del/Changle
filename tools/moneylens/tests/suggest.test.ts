// C70. All names, amounts and dates are invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, bookOf, groupOf } from "../src/app/ledger";
import { guesser, suggest, train } from "../src/app/suggest";
import { choose } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const account = idOf(1);
const line = (description: string, fields: Partial<Txn> = {}): Txn =>
  ({ id: idOf(2), account, description, posted: "2026-11-12", amount: -2390, ...fields });

async function example() {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.ok(store.add("account", BOOK, { id: account, name: "Invented", kind: "chequing", currency: "CAD" }).ok);
  let id = 10;
  const add = (description: string, category: string, fields: Partial<Txn> = {}) => {
    const txn = line(description, { category, id: idOf(id++), ...fields });
    assert.ok(store.add("txn", groupOf(account), txn).ok);
    return txn;
  };
  return { store, add };
}

test("a hint alone, then personal evidence, a correction and undo all affect the next guess, only in this vault", async () => {
  const { store, add } = await example();
  const next = line("MOONARC SUSHI");
  const hint = [{ by: "SUSHI", category: "dining", reason: { kind: "hint" }, confidence: "maybe" }];
  assert.deepEqual(suggest(next, store), hint);
  const before = guesser(store);
  assert.equal(guesser(store), before);
  add("SUＮWING Sushi #123 Vancouver BC", "dining");
  assert.notEqual(guesser(store), before);
  assert.equal(suggest(next, store)[0]?.confidence, "maybe");
  add("Clovershell sushi", "dining");
  assert.equal(suggest(next, store)[0]?.confidence, "likely");
  add("Birchloft ＳＵＳＨＩ", "dining");
  assert.deepEqual(suggest(next, store), [{
    by: "SUSHI", category: "dining", reason: { kind: "word", places: 3, lines: 3 }, confidence: "sure",
  }]);
  assert.deepEqual(suggest(next, (await example()).store), hint);
  const changed = add("DEWFINCH PAPER", "family");
  const other = line("DEWFINCH THREAD");
  assert.equal(suggest(other, store)[0]?.category, "family");
  assert.ok(choose(store, changed.id, "shopping").ok);
  assert.equal(suggest(other, store)[0]?.category, "shopping");
  assert.ok(choose(store, changed.id, null).ok);
  assert.deepEqual(suggest(other, store), []);
  assert.equal(store.list("rule").length, 0);
});

test("the bank's own words say what money in is, and what cash from a machine goes on, where no other word does", async () => {
  const { store } = await example();
  const guess = (description: string, amount: number, memo?: string) => suggest(line(description, { amount, ...(memo ? { memo } : {}) }), store).map((g) => [g.category, g.by, g.confidence]);
  // (where it ends with it, the line is pay: tests/purpose.test.ts)
  for (const description of ["PAY CLOUDPEBBLE LTD", "PAIE CLOUDPEBBLE LTEE"]) assert.deepEqual(guess(description, 245000), [["pay", "PAY", "maybe"]], description);
  // the code of an automatic payment where a bank sets it alone, and one that leaves it open: a flat, more often than a car
  for (const [description, category, by] of [["COASTBIRD INS", "insurance", "INS"], ["MOONBURROW TRUST MTG", "housing", "MTG"], ["PINEHOLLOW CITY TAX", "taxes", "TAX"], ["MOONBURROW HOMES RLS/LOY", "housing", "RLS LOY"]] as const) assert.deepEqual(guess(description, -6000), [[category, by, "maybe"]], description);
  for (const description of ["INS CORNER STORE", "MTG", "GLASSINS"]) assert.deepEqual(guess(description, -6000), [], description);
  // money out that way is a bill or a parking lot, and a wallet of that name is how something was paid back
  for (const description of ["PAY CLOUDPEBBLE LTD", "CLOUDPEBBLE LTD PAY"]) assert.deepEqual(guess(description, -245000), [], description);
  for (const description of ["INTERNET BILL PAY 000000123457 CLOUDPEBBLE LTD", "CLOUDPEBBLE APPLE PAY", "CLOUDPEBBLE LTD", "PAYLESS CLOUDPEBBLE"]) assert.deepEqual(guess(description, 2450), [], description);
  for (const [description, by] of [["ATM WITHDRAWAL", "ATM WITHDRAWAL"], ["ATM withdrawal - 4821", "ATM withdrawal"], ["ATM W/D 004821", "ATM W/D"], ["RETRAIT AU GUICHET 004821", "RETRAIT AU GUICHET"]] as const) assert.deepEqual(guess(description, -6000), [["other", by, "maybe"]], description);
  for (const description of ["ATM DEPOSIT", "WITHDRAWAL SLIP CLOUDPEBBLE"]) assert.deepEqual(guess(description, -6000), [], description);
  // a category the person has hidden is not offered
  const book = bookOf(store), hiding = (id: string) => train([], { ...book, categories: book.categories.map((c) => (c.id === id ? { ...c, hidden: true } : c)) }, new Map([[account, "CAD"]]));
  assert.deepEqual([hiding("other")(line("ATM WITHDRAWAL")), hiding("pay")(line("PAY CLOUDPEBBLE LTD", { amount: 245000 }))], [[], []]);
  assert.equal(hiding("pay")(line("ATM WITHDRAWAL")).length, 1);
});

test("no learning from store codes, dates, amounts, location tails or repeated words within one line", async () => {
  const { store, add } = await example();
  add("POS Snowlace STORE 12 North Vancouver BC CAD 18.40 2026-09-12", "travel");
  add("Birchdot #A123 TORONTOON", "other");
  add("Tealpage MONTRÉAL QC", "education");
  assert.deepEqual(suggest(line("POS Dewquill STORE 12 North Vancouver BC CAD 18.40 2026-09-12"), store), []);
  assert.deepEqual(suggest(line("Frostpine #A123 TORONTOON"), store), []);
  assert.deepEqual(suggest(line("Frostpine Montréal QC"), store), []);
  for (const town of ["LangleyBC", "White RockBC", "San Francisco CA"]) {
    for (const name of ["FROSTFIN", "GREENBUD", "SKYARC"]) add(name + " " + town, "dining");
    assert.deepEqual(suggest(line("SILVERHATCH " + town), store), []);
  }
  add("FABLEWING FABLEWING", "shopping", { memo: "FABLEWING FABLEWING" });
  const one = suggest(line("Frostpine", { memo: "Fablewing" }), store)[0]!;
  assert.equal(one.confidence, "maybe");
  assert.deepEqual(one.reason, { kind: "word", places: 1, lines: 1 });
});

test("a changed descriptor matches the price and due date of an established bill, never another currency or an isolated price", async () => {
  const { store, add } = await example();
  for (const m of ["08", "09", "10"]) add("PAPERLOON #99", "subscriptions", { posted: "2026-" + m + "-12" });
  const next = line("FROSTWING DIGITAL");
  assert.deepEqual(suggest(next, store), [{
    category: "subscriptions", by: "PAPERLOON", reason: { kind: "recurring", rhythm: "monthly" }, confidence: "likely",
  }]);
  assert.deepEqual(suggest({ ...next, amount: -2391 }, store), []);
  assert.deepEqual(suggest({ ...next, posted: "2026-11-23" }, store), []);
  const usd = idOf(3);
  assert.ok(store.add("account", BOOK, { id: usd, name: "Invented", currency: "USD", kind: "credit" }).ok);
  assert.deepEqual(suggest({ ...next, account: usd }, store), []);
});

test("hidden categories, transfers, opposite directions, unconfirmed suggestions and splits stay out", async () => {
  const { store, add } = await example();
  const hidden = idOf(4);
  assert.ok(store.add("category", BOOK, { id: hidden, kind: "expense", hidden: true, en: "Hidden", zh: "隐藏" }).ok);
  add("GLIMMERHILL", hidden);
  add("GLIMMERHILL", "transfer");
  add("GLIMMERHILL", "other-income", { amount: 30000 });
  add("GLIMMERHILL", "shopping", { splits: [{ category: "family", amount: -2390 }] });
  add("GLIMMERHILL", "unknown", { suggested: { category: "other", confidence: 1 } });
  assert.deepEqual(suggest(line("GLIMMERHILL PAY"), store), []);
  assert.deepEqual(suggest(line("GLIMMERHILL RESTAURANT", { amount: 30000 }), store).map((g) => g.category), ["other-income"]);
  assert.deepEqual(suggest(line("RESTAURANT", { amount: 0 }), store), []);
});

test("recent evidence beats older choices, ties are stable, competing categories prevent sure, at most three", async () => {
  const { store, add } = await example();
  const history = ["shopping", "shopping", "shopping", "education", "education", "education", "family", "travel"]
    .map((category) => add("MOSSCREST", category, { posted: category === "shopping" ? "2023-04-01" : "2026-09-16" }));
  const next = line("MOSSCREST WRAP");
  const result = suggest(next, store);
  assert.equal(result.length, 3);
  assert.equal(result[0]?.category, "education");
  assert.ok(result.every((g) => g.confidence !== "sure"));
  assert.deepEqual(train(history.reverse(), bookOf(store), new Map([[account, "CAD"]]))(next), result);
  assert.deepEqual(suggest(next, store), result);
});

test("building a fresh model on 20,000 filed lines and ranking the first line takes under 200 ms", async (t) => {
  const { store } = await example();
  const book = bookOf(store), currencies = new Map([[account, "CAD"]]);
  const names = ["Frostquill Tea", "Birchwell Craft", "Cedarshoe Stage", "Breezelark Tram"];
  const categories = ["dining", "shopping", "entertainment", "transport"];
  const history = Array.from({ length: 20_000 }, (_, i) => line(names[i % 4] + " #" + i + " Vancouver BC", {
    id: idOf(100 + i), category: categories[i % 4], amount: -1000 - i % 250, posted: "2026-09-" + String(i % 28 + 1).padStart(2, "0"),
  }));
  const next = line("FROSTQUILL HARBOUR");
  const start = performance.now();
  const result = train(history, book, currencies)(next);
  const elapsed = performance.now() - start;
  t.diagnostic("20,000 lines, build and first prediction " + elapsed.toFixed(1) + " ms");
  assert.deepEqual(result[0]?.reason, { kind: "word", places: 1, lines: 5000 });
  assert.ok(elapsed < 200, `Model took ${elapsed} ms`);
});
