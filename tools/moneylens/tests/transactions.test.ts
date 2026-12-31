// The vault's transactions as the person reads and corrects them (src/app/transactions.ts): listed, searched, a
// category chosen for one (CLS-1), a note, and a rule shown first for what it would change, made, and taken back
// (CLS-2, UX-6). Every statement here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "../src/app/importing";
import { accounts, BOOK, bookOf, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { newId } from "../src/core/ids";
import { repeatsName } from "../src/core/tidyname";
import { choose, listed, makeRule, noteOn, NOTE_MAX, offerRule, ruleWords, shownOf, takeBack } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const HINTS = { kind: "chequing" as const, currency: "CAD", today: "2026-11-28" };
const STATEMENT = [
  "Date,Description,Amount,Balance",
  "2026-10-01,POS PURCHASE SAVE ON FOODS #987 VANCOUVER BC,-84.37,915.63",
  "2026-10-03,TIM HORTONS #1234,-3.25,912.38",
  "2026-10-05,PAYROLL MAPLE CO,2450.00,3362.38",
  "2026-10-09,POS PURCHASE SAVE ON FOODS #411 BURNABY BC,-42.10,3320.28",
  "2026-10-12,CAFE LUNA,-6.50,3313.78",
].join("\n");

/** A vault with one account and the statement above in it. */
async function filled(): Promise<{ store: Store; account: string }> {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf(STATEMENT), HINTS);
  assert.equal(read.is, "read");
  if (read.is !== "read") throw new Error("not read");
  const saved = save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented chequing", kind: "chequing" } });
  assert.ok(saved.ok);
  return { store, account: accounts(store)[0]!.id };
}

test("listed newest first, each with its account and its category and where it came from; searched by every word, case and accents aside; at most so many, and how many in all", async () => {
  const { store, account } = await filled();
  const all = listed(store);
  assert.equal(all.total, 5);
  assert.deepEqual(
    all.rows.map((r) => [r.txn.posted, r.account.id]),
    ["2026-10-12", "2026-10-09", "2026-10-05", "2026-10-03", "2026-10-01"].map((day) => [day, account]),
  );
  assert.ok(all.rows.every((r) => typeof r.classified.source === "string"));
  // every word, in any case and with accents aside; the note is searched too
  assert.deepEqual(listed(store, { search: "save foods" }).rows.map((r) => r.txn.posted), ["2026-10-09", "2026-10-01"]);
  assert.deepEqual(listed(store, { search: "café" }).rows.map((r) => r.txn.posted), ["2026-10-12"]);
  assert.equal(listed(store, { search: "nothing like it" }).total, 0);
  const luna = listed(store, { search: "luna" }).rows[0]!.txn.id;
  assert.ok(noteOn(store, luna, "Coffee with Sam").ok);
  assert.deepEqual(listed(store, { search: "sam" }).rows.map((r) => r.txn.id), [luna]);
  // at most so many, and the total
  const two = listed(store, { most: 2 });
  assert.deepEqual([two.rows.length, two.total], [2, 5]);
  // one account; an account that is closed is left out of "all", and shown when asked for by itself
  assert.equal(listed(store, { account }).total, 5);
  assert.ok(store.change(account, { closed: true }).ok);
  assert.equal(listed(store).total, 0);
  assert.equal(listed(store, { account }).total, 5);
});

test("only a repetition of the displayed name can wait until a line opens, and the bank's store number stays searchable", async () => {
  const { store } = await filled();
  const found = listed(store, { search: "#1234" });
  assert.equal(found.total, 1);
  const { txn, classified } = found.rows[0]!;
  assert.equal(txn.description, "TIM HORTONS #1234");
  assert.equal(classified.merchant, "Tim Hortons");
  assert.ok(repeatsName(txn.description, classified.merchant));
  assert.equal(repeatsName(txn.description, "提姆咖啡"), false);
  for (const tail of ["", " # 45", " Burnaby", " BC", " #123 NORTH VANCOUVER, BC", " TORONTOON", " EDMONTON", " ＃１２３４"]) {
    assert.ok(repeatsName("MOON-SHOP" + tail, "Moon Shop"), tail);
  }
  for (const wording of ["MOON SHOPPING", "MOON SHOP REFUND BC", "POS MOON SHOP", "MOON SHOP 1234", "MOON SHOP #1234A", "MOON SHOP #1234 DELIVERY VANCOUVER BC"]) {
    assert.equal(repeatsName(wording, "Moon Shop"), false, wording);
  }
});

test("a category chosen for one transaction wins over everything (CLS-1), only a category the book knows, and null gives it back to the rules", async () => {
  const { store } = await filled();
  const tim = listed(store, { search: "tim hortons" }).rows[0]!.txn.id;
  assert.deepEqual(choose(store, tim, "no-such-category"), { ok: false, why: "invalid" });
  assert.deepEqual(choose(store, "nope", "dining"), { ok: false, why: "unknown" });
  const category = bookOf(store).categories.find((c) => c.kind === "expense")!.id;
  assert.ok(choose(store, tim, category).ok);
  assert.deepEqual([shownOf(store, tim)!.classified.category, shownOf(store, tim)!.classified.source], [category, "user"]);
  // a rule that says otherwise does not move it
  const other = bookOf(store).categories.filter((c) => c.kind === "expense")[1]!.id;
  const offer = offerRule(store, "TIM HORTONS", other)!;
  assert.deepEqual(offer.changes.map((c) => c.txn.id), []);
  assert.ok(makeRule(store, offer.rule).ok);
  assert.equal(shownOf(store, tim)!.classified.category, category);
  // given back: the rule decides
  assert.ok(choose(store, tim, null).ok);
  assert.deepEqual([shownOf(store, tim)!.classified.category, shownOf(store, tim)!.classified.source], [other, "rule"]);
  assert.equal(txns(store).find((t) => t.id === tim)!.category, undefined);
});

test("a note is tidied, held to its most, and taken out when empty", async () => {
  const { store } = await filled();
  const id = listed(store).rows[0]!.txn.id;
  assert.ok(noteOn(store, id, "  split \n with   Jo  ").ok);
  assert.equal(shownOf(store, id)!.txn.note, "split with Jo");
  assert.ok(noteOn(store, id, "x".repeat(NOTE_MAX + 50)).ok);
  assert.equal(shownOf(store, id)!.txn.note!.length, NOTE_MAX);
  assert.ok(noteOn(store, id, "   ").ok);
  assert.equal("note" in shownOf(store, id)!.txn, false);
  assert.deepEqual(noteOn(store, "nope", "x"), { ok: false, why: "unknown" });
});

test("a rule from a transaction: its merchant's words offered; what it would change shown first, from and to; made, first among the rules; and taken back as it was", async () => {
  const { store } = await filled();
  const first = listed(store, { search: "burnaby" }).rows[0]!.txn;
  assert.equal(ruleWords(first), "SAVE ON FOODS");
  const groceries = bookOf(store).categories.find((c) => c.kind === "expense")!.id;
  const before = listed(store).rows.map((r) => [r.txn.id, r.classified.category, r.classified.source]);
  // shown first: both SAVE ON FOODS lines, newest first, and nothing else; nothing is written by looking
  const offer = offerRule(store, ruleWords(first), groceries)!;
  assert.deepEqual(offer.changes.map((c) => c.txn.posted), ["2026-10-09", "2026-10-01"]);
  assert.ok(offer.changes.every((c) => c.to.category === groceries && c.to.source === "rule" && c.from.category !== groceries));
  assert.equal(store.list("rule").length, 0);
  // words that match nothing, words that are no words, and a category the book does not know
  assert.deepEqual(offerRule(store, "NOT A MERCHANT HERE", groceries)!.changes, []);
  assert.equal(offerRule(store, "  #  ", groceries), null);
  assert.equal(offerRule(store, "SAVE ON FOODS", "no-such-category"), null);
  // made: the two lines are now the rule's
  assert.ok(makeRule(store, offer.rule).ok);
  assert.deepEqual(
    listed(store, { search: "save on foods" }).rows.map((r) => [r.classified.category, r.classified.source, r.classified.by]),
    [
      [groceries, "rule", offer.rule.id],
      [groceries, "rule", offer.rule.id],
    ],
  );
  // a newer rule comes before it (the newest first)
  const dining = bookOf(store).categories.filter((c) => c.kind === "expense")[2]!.id;
  const later = offerRule(store, "SAVE ON FOODS", dining)!;
  later.rule.made = new Date(Date.parse(offer.rule.made!) + 1000).toISOString();
  assert.equal(later.changes.length, 2);
  assert.ok(makeRule(store, later.rule).ok);
  assert.equal(bookOf(store).rules[0]!.id, later.rule.id);
  assert.equal(shownOf(store, first.id)!.classified.category, dining);
  // taken back, both: every line is as it was before, and the transactions themselves never held the rules' category
  assert.ok(takeBack(store, later.rule.id).ok);
  assert.ok(takeBack(store, offer.rule.id).ok);
  assert.deepEqual(listed(store).rows.map((r) => [r.txn.id, r.classified.category, r.classified.source]), before);
  assert.ok(txns(store).every((t) => t.category === undefined));
  assert.deepEqual(takeBack(store, offer.rule.id), { ok: false, why: "unknown" });
  // only a rule is taken back: a transaction's id, or an account's, takes nothing away
  assert.deepEqual(takeBack(store, first.id), { ok: false, why: "unknown" });
  assert.deepEqual(takeBack(store, accounts(store)[0]!.id), { ok: false, why: "unknown" });
  assert.equal(txns(store).length, 5);
  assert.equal(accounts(store).length, 1);
  // a rule made with no words is refused
  assert.deepEqual(makeRule(store, { ...offer.rule, text: "" }), { ok: false, why: "invalid" });
});

test("a new rule comes first, when it is offered and when it is made, whatever time another rule carries: what was shown is what changes (the review's finding 1)", async () => {
  const { store } = await filled();
  const [a, b, c] = bookOf(store).categories.filter((x) => x.kind === "expense").map((x) => x.id);
  // a rule made on a device whose clock is a day ahead, and one whose time is no time
  const day = 86_400_000;
  assert.ok(store.add("rule", BOOK, { id: newId(), category: a!, text: "SAVE ON FOODS", made: new Date(Date.now() + day).toISOString() }).ok);
  assert.ok(store.add("rule", BOOK, { id: newId(), category: c!, text: "CAFE LUNA", made: "not a time" }).ok);
  const offer = offerRule(store, "SAVE ON FOODS", b!)!;
  assert.deepEqual(offer.changes.map((x) => [x.from.category, x.to.category]), [[a, b], [a, b]]);
  // meanwhile another rule comes from that device, newer still and saying otherwise
  assert.ok(store.add("rule", BOOK, { id: newId(), category: c!, text: "SAVE ON FOODS", made: new Date(Date.now() + 2 * day).toISOString() }).ok);
  assert.ok(makeRule(store, offer.rule).ok);
  assert.equal(bookOf(store).rules[0]!.id, offer.rule.id);
  for (const x of offer.changes) assert.equal(shownOf(store, x.txn.id)!.classified.category, x.to.category);
  // the rule with no time comes last, and still files what nothing above it does
  assert.equal(bookOf(store).rules.at(-1)!.text, "CAFE LUNA");
  assert.deepEqual([listed(store, { search: "luna" }).rows[0]!.classified.category, listed(store, { search: "luna" }).rows[0]!.classified.source], [c, "rule"]);
});

