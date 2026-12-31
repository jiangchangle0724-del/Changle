// A category chosen once is learned for its merchant (chooseAndLearn), and the unfiled lines are queued so that one
// choice files the most (queued). Everything here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ParsedStatement } from "../src/core/model";
import { bookOf, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { queued, unsorted } from "../src/app/sorting";
import { choose, chooseAndLearn, learnable, listed, makeRule, offerRule, ruleWords, takeBack } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const empty = async () => Store.open(await testVault(), new MemoryCache());
const file = (lines: [string, string, number][]): ParsedStatement => ({ parser: "csv", account: { currency: "CAD", kind: "chequing", last4: "1234" },
  lines: lines.map(([posted, description, amount]) => ({ posted, description, amount })), unread: 0, warnings: [] });
/** Saves a statement into the one account (made by the first), and gives its new lines' ids by their words. */
const bring = (store: Store, lines: [string, string, number][]): void => {
  const shown = preview(store, file(lines));
  assert.ok(save(store, shown, { account: shown.account ? shown.account.id : { name: "Chequing ·1234", kind: "chequing" } }).ok);
};
const idOf = (store: Store, posted: string, words: string): string => txns(store).find((t) => t.posted === posted && t.description === words)!.id;
const filed = (store: Store): (string | null)[] => listed(store).rows.map((r) => `${r.txn.posted} ${r.classified.category} ${r.classified.source}`);

test("a category chosen once is learned for its merchant: its other lines follow, and a later statement's too", async () => {
  const store = await empty();
  bring(store, [["2026-09-02", "POS PURCHASE HOLLYHOCK ORCHARD #12 VANCOUVER BC", -700], ["2026-09-09", "POS PURCHASE HOLLYHOCK ORCHARD #12 VANCOUVER BC", -650],
    ["2026-09-16", "HOLLYHOCK ORCHARD #7 BURNABY BC", -900], ["2026-09-20", "QUILLWORT SUNDRIES", -4200]]);
  assert.equal(unsorted(store).length, 4);
  const result = chooseAndLearn(store, idOf(store, "2026-09-09", "POS PURCHASE HOLLYHOCK ORCHARD #12 VANCOUVER BC"), "dining");
  assert.ok(result.ok && result.learned);
  if (!result.ok || !result.learned) return;
  assert.deepEqual([result.learned.rule.text, result.learned.rule.category, result.learned.filed, result.offer], ["HOLLYHOCK ORCHARD", "dining", 2, null]);
  assert.deepEqual(filed(store), ["2026-09-20 null none", "2026-09-16 dining rule", "2026-09-09 dining user", "2026-09-02 dining rule"]);
  // the next month's statement: the merchant's lines arrive filed
  const next = preview(store, file([["2026-10-03", "HOLLYHOCK ORCHARD #12 VANCOUVER BC", -710], ["2026-10-04", "QUILLWORT SUNDRIES", -100]]));
  assert.deepEqual(next.rows.map((row) => [row.classified.category, row.classified.source]), [["dining", "rule"], [null, "none"]]);
  // taken back whole: the rule, then the choice
  assert.ok(takeBack(store, result.learned.rule.id).ok && choose(store, idOf(store, "2026-09-09", "POS PURCHASE HOLLYHOCK ORCHARD #12 VANCOUVER BC"), null).ok);
  assert.equal(unsorted(store).length, 4);
  assert.equal(bookOf(store).rules.length, 0);
});

test("nothing is moved without asking: a rule that would re-file lines is offered, not made (CLS-2)", async () => {
  const store = await empty();
  // (the dictionary files both of these under eating out)
  bring(store, [["2026-09-02", "TIM HORTONS #1234 VANCOUVER BC", -350], ["2026-09-09", "TIM HORTONS #5678 BURNABY BC", -420], ["2026-09-10", "STARBUCKS 0456", -610]]);
  const one = chooseAndLearn(store, idOf(store, "2026-09-09", "TIM HORTONS #5678 BURNABY BC"), "shopping");
  assert.ok(one.ok && one.learned === null && one.offer);
  if (one.ok && one.offer) assert.deepEqual(one.offer.changes.map((c) => [c.txn.posted, c.from.category, c.to.category]), [["2026-09-02", "dining", "shopping"]]);
  assert.equal(bookOf(store).rules.length, 0);
  // the only line of its merchant: nothing else moves, so it is learned, and later ones follow the person, not the dictionary
  const only = chooseAndLearn(store, idOf(store, "2026-09-10", "STARBUCKS 0456"), "gifts");
  assert.ok(only.ok && only.learned && only.learned.filed === 0);
  assert.deepEqual(preview(store, file([["2026-10-01", "STARBUCKS 0456", -500]])).rows.map((row) => [row.classified.category, row.classified.source]), [["gifts", "rule"]]);
});

test("the person's own rule stands: a choice against it is an exception, offered and not learned", async () => {
  const store = await empty();
  bring(store, [["2026-09-02", "HOLLYHOCK ORCHARD", -700], ["2026-09-09", "HOLLYHOCK ORCHARD", -650]]);
  const offered = offerRule(store, "HOLLYHOCK ORCHARD", "dining")!;
  assert.ok(makeRule(store, offered.rule).ok);
  const same = chooseAndLearn(store, idOf(store, "2026-09-02", "HOLLYHOCK ORCHARD"), "dining");
  assert.deepEqual(same, { ok: true, learned: null, offer: null });
  const other = chooseAndLearn(store, idOf(store, "2026-09-09", "HOLLYHOCK ORCHARD"), "gifts");
  assert.ok(other.ok && other.learned === null && other.offer !== null);
  assert.equal(bookOf(store).rules.length, 1);
  // given back to the rules: nothing to learn
  assert.deepEqual(chooseAndLearn(store, idOf(store, "2026-09-09", "HOLLYHOCK ORCHARD"), null), { ok: true, learned: null, offer: null });
  assert.deepEqual(chooseAndLearn(store, "nope", "dining"), { ok: false, why: "unknown" });
});

test("words about how money moved name nobody: such a line is filed alone", async () => {
  for (const [words, names] of [["E TRANSFER TO", false], ["BILL PAYMENT", false], ["ATM WITHDRAWAL", false], ["INTERAC E-TRANSFER", false], ["TFR 12", false], ["AB", false],
    ["HOLLYHOCK ORCHARD", true], ["E TRANSFER QUILLWORT", true], ["小满茶", true], ["BILL PAYMENT HOLLYHOCK", true]] as const) {
    assert.equal(learnable(words), names, words);
  }
  const store = await empty();
  bring(store, [["2026-09-02", "INTERAC E-TRANSFER TO", -5000], ["2026-09-09", "INTERAC E-TRANSFER TO", -7500]]);
  assert.equal(learnable(ruleWords(txns(store)[0]!)), false);
  const one = chooseAndLearn(store, idOf(store, "2026-09-02", "INTERAC E-TRANSFER TO"), "family");
  assert.ok(one.ok && one.learned === null && one.offer !== null, "the rule is there to be made, by the person");
  assert.equal(unsorted(store).length, 1);
});

test("the unfiled lines queue by merchant: the one with the most first, then the newest", async () => {
  const store = await empty();
  bring(store, [["2026-09-01", "QUILLWORT SUNDRIES", -4200], ["2026-09-02", "HOLLYHOCK ORCHARD #12", -700], ["2026-09-03", "INTERAC E-TRANSFER TO", -5000],
    ["2026-09-04", "HOLLYHOCK ORCHARD #7", -650], ["2026-09-05", "INTERAC E-TRANSFER TO", -100], ["2026-09-06", "HOLLYHOCK ORCHARD #12", -900], ["2026-09-07", "TIM HORTONS #1", -300]]);
  assert.deepEqual(queued(store).map(({ row, alike }) => [row.txn.posted, alike]), [
    ["2026-09-06", 2], ["2026-09-04", 2], ["2026-09-02", 2], // the bakery's three, the newest standing first
    ["2026-09-05", 0], ["2026-09-03", 0], ["2026-09-01", 0], // (transfers name nobody: each by itself; the dictionary filed the coffee)
  ]);
  const first = queued(store)[0]!;
  const result = chooseAndLearn(store, first.row.txn.id, "dining");
  assert.ok(result.ok && result.learned?.filed === 2);
  assert.deepEqual(queued(store).map(({ row }) => row.txn.posted), ["2026-09-05", "2026-09-03", "2026-09-01"]);
});
