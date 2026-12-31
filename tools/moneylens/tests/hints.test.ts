// The words a line nothing files is guessed at by (src/app/hints.ts): a guess files nothing, and taken, it teaches the merchant.
// Every merchant here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, classify, guessFor, type Book, type Classifiable } from "../src/core/classify";
import type { ParsedStatement } from "../src/core/model";
import { fold } from "../src/core/text";
import { DICTIONARY } from "../src/app/dictionary";
import { HINTS } from "../src/app/hints";
import { WORDS } from "../src/app/placewords";
import { preview, save } from "../src/app/incoming";
import { queued, unsorted } from "../src/app/sorting";
import { chooseAndLearn, listed } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY, words: WORDS, hints: HINTS };
const txn = (description: string, amount = -1234, more: Partial<Classifiable> = {}): Classifiable => ({ account: "a", amount, description, ...more });

test("the hints are stored as they are compared, each once, in a category that is spending or income", () => {
  const seen = new Set<string>();
  for (const hint of HINTS) {
    assert.equal(hint.phrase, fold(hint.phrase), hint.phrase);
    assert.ok(hint.phrase.length >= 3, hint.phrase);
    assert.ok(!seen.has(hint.phrase), `twice: ${hint.phrase}`);
    seen.add(hint.phrase);
    const category = CATEGORIES.find((c) => c.id === hint.category);
    assert.ok(category && category.kind !== "transfer", hint.phrase);
    if (hint.flow) assert.equal(category.kind, hint.flow === "in" ? "income" : "expense", hint.phrase);
  }
  // words with more than one common meaning stay out
  for (const word of ["BAR", "MARKET", "KITCHEN", "INN", "PAY", "INTERNET", "MART", "WATER"]) assert.ok(!seen.has(word), word);
});

test("a line nothing files is guessed at by a word in it; the guess files nothing", () => {
  const guess = (description: string, amount = -1234) => guessFor(txn(description, amount), book);
  assert.deepEqual(guess("POS PURCHASE NUTHATCH RESTAURANT #12 VANCOUVER BC"), { category: "dining", by: "RESTAURANT" });
  assert.deepEqual(guess("Nuthatch Grill & Sushi"), { category: "dining", by: "SUSHI" }, "of two as long, the earlier in the list");
  assert.deepEqual(guess("NUTHATCH PARKADE LOT 7"), { category: "transport", by: "PARKADE" });
  assert.deepEqual(guess("NUTHATCH RENT A CAR"), { category: "travel", by: "RENT A CAR" }, "the longest found");
  assert.equal(guess("NUTHATCH RENT")?.category, "housing");
  // whole words only, and nothing where no word says anything
  assert.equal(guess("NUTHATCH RESTAURANTEUR SUPPLY"), null);
  assert.equal(guess("NUTHATCH TRADING"), null);
  // pay is money in; the same word on money out says nothing
  assert.deepEqual(guess("NUTHATCH CO WAGES", 250000), { category: "pay", by: "WAGES" });
  assert.equal(guess("NUTHATCH CO WAGES", -250000), null);
  assert.equal(guessFor(txn("NUTHATCH RESTAURANT"), { ...book, hints: undefined }), null);
  // classification itself never goes by a hint: the line stays unfiled until the person says
  assert.deepEqual(guess("NUTHATCH BAKERY"), { category: "dining", by: "BAKERY" });
  assert.deepEqual(classify(txn("NUTHATCH BAKERY"), book), { category: null, source: "none" });
});

test("a guess taken is a choice like any other: it files the line and teaches the merchant", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const statement: ParsedStatement = { parser: "csv", account: { currency: "CAD", kind: "chequing" }, unread: 0, warnings: [], lines: [
    { posted: "2026-10-01", description: "NUTHATCH BAKERY #12", amount: -500 }, { posted: "2026-10-08", description: "NUTHATCH BAKERY #12", amount: -650 },
    { posted: "2026-10-09", description: "QUILLWORT TRADING", amount: -4200 }, { posted: "2026-10-10", description: "TIM HORTONS #3", amount: -300 }] };
  assert.ok(save(store, preview(store, statement, ""), { account: { name: "Chequing", kind: "chequing" } }).ok);
  assert.equal(unsorted(store).length, 3, "a guess files nothing");
  // the queue: the bakery's two first (one choice files both), each with its guess; what no word says anything about has none
  assert.deepEqual(queued(store).map((w) => [w.row.txn.posted, w.alike, w.guess]), [
    ["2026-10-08", 1, { category: "dining", by: "BAKERY" }], ["2026-10-01", 1, { category: "dining", by: "BAKERY" }], ["2026-10-09", 0, null],
  ]);
  const first = queued(store)[0]!;
  const result = chooseAndLearn(store, first.row.txn.id, first.guess!.category);
  assert.ok(result.ok && result.learned);
  if (result.ok && result.learned) assert.deepEqual([result.learned.rule.text, result.learned.filed], ["NUTHATCH BAKERY", 1]);
  assert.deepEqual(listed(store).rows.map((r) => [r.classified.category, r.classified.source]), [["dining", "dictionary"], [null, "none"], ["dining", "user"], ["dining", "rule"]]);
  assert.deepEqual(queued(store).map((w) => w.row.txn.posted), ["2026-10-09"]);
});
