// Filing what nothing has filed, one line after another (src/app/sorting.ts): which lines are left, the categories in
// the order they are offered, and how many a rule files. Every statement here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "../src/app/importing";
import { accounts, BOOK, groupOf } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { filedBy, offeredFor, unsorted } from "../src/app/sorting";
import { choose, makeRule, offerRule, ruleWords, splitLine, takeBack } from "../src/app/transactions";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const HINTS = { kind: "chequing" as const, currency: "CAD", today: "2026-11-28" };
const STATEMENT = [
  "Date,Description,Amount,Balance",
  "2026-10-01,LANTERN NUTHATCH HOUSE #12,-18.40,981.60",
  "2026-10-03,TIM HORTONS #1234,-3.25,978.35",
  "2026-10-05,PAYROLL MAPLE CO,2450.00,3428.35",
  "2026-10-09,LANTERN NUTHATCH HOUSE #40,-22.10,3406.25",
  "2026-10-12,QUILLBRIGHT STATIONERS,-6.50,3399.75",
  "2026-10-14,LANTERN NUTHATCH HOUSE #12,-9.80,3389.95",
].join("\n");

async function filled(): Promise<{ store: Store; account: string }> {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf(STATEMENT), HINTS);
  if (read.is !== "read") throw new Error("not read");
  assert.ok(save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented chequing", kind: "chequing" } }).ok);
  return { store, account: accounts(store)[0]!.id };
}
const days = (store: Store): string[] => unsorted(store).map((r) => r.txn.posted);

test("the lines left are those nothing has filed, newest first; filing one by hand or by a rule takes it out, and taking the rule back puts its lines back", async () => {
  const { store } = await filled();
  // (the dictionary knows Tim Hortons, and pay is pay: the rest are left)
  const left = unsorted(store);
  assert.ok(left.every((r) => r.classified.category === null));
  assert.ok(!left.some((r) => /TIM HORTONS|PAYROLL/.test(r.txn.description)), "a line the dictionary files is left");
  assert.deepEqual(days(store), ["2026-10-14", "2026-10-12", "2026-10-09", "2026-10-01"]);
  // by hand: that one line
  const stationers = left.find((r) => r.txn.description.startsWith("QUILLBRIGHT"))!;
  assert.ok(choose(store, stationers.txn.id, "shopping").ok);
  assert.deepEqual(days(store), ["2026-10-14", "2026-10-09", "2026-10-01"]);
  // by a rule from the newest noodle line: the two others go with it, and the offer counts them
  const noodles = unsorted(store)[0]!;
  assert.ok(choose(store, noodles.txn.id, "dining").ok);
  const offer = offerRule(store, ruleWords(noodles.txn), "dining")!;
  assert.equal(filedBy(offer), 2);
  assert.ok(makeRule(store, offer.rule).ok);
  assert.deepEqual(unsorted(store), []);
  // taken back: the two the rule filed are left again; the one filed by hand stays filed
  assert.ok(takeBack(store, offer.rule.id).ok);
  assert.deepEqual(days(store), ["2026-10-09", "2026-10-01"]);
  // given back to the rules (null), a line chosen by hand is left again
  assert.ok(choose(store, noodles.txn.id, null).ok);
  assert.deepEqual(days(store), ["2026-10-14", "2026-10-09", "2026-10-01"]);
});

test("a split line, a move between the person's own accounts and a line on a closed account are not among those left", async () => {
  const { store, account } = await filled();
  const split = unsorted(store).find((r) => r.txn.amount <= -2000)!.txn;
  assert.ok(splitLine(store, split.id, [{ category: "dining", amount: -1000 }, { category: null, amount: split.amount + 1000 }]).ok);
  assert.ok(!unsorted(store).some((r) => r.txn.id === split.id), "a split line is left");
  // a pair: both its lines are filed as a move
  const other = newId();
  assert.ok(store.add("account", BOOK, { id: other, name: "Invented savings", kind: "savings", currency: "CAD" }).ok);
  const moved = unsorted(store)[0]!.txn;
  const back = newId();
  assert.ok(store.add("txn", groupOf(other), { id: back, account: other, posted: moved.posted, amount: -moved.amount, description: moved.description, pair: moved.id }).ok);
  assert.ok(store.change(moved.id, { pair: back }).ok);
  assert.ok(!unsorted(store).some((r) => r.txn.id === moved.id || r.txn.id === back), "a move between the person's own accounts is left");
  // closed: none of its lines
  assert.ok(store.change(account, { closed: true }).ok);
  assert.deepEqual(unsorted(store), []);
});

test("the categories offered: money out, spending first, then moves, then income; money in, income first; each in the book's order, hidden ones left out", async () => {
  const { store } = await filled();
  const out = offeredFor(store, -650);
  assert.deepEqual(out.map((g) => g.kind), ["expense", "transfer", "income"]);
  assert.equal(out[0]!.categories[0]!.id, "housing");
  assert.ok(out.every((g) => g.categories.every((c) => c.kind === g.kind)));
  const income = offeredFor(store, 245000);
  assert.deepEqual(income.map((g) => g.kind), ["income", "transfer", "expense"]);
  assert.equal(income[0]!.categories[0]!.id, "pay");
  // the whole book, once each, but for what is hidden
  const all = out.flatMap((g) => g.categories.map((c) => c.id));
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), [...income.flatMap((g) => g.categories.map((c) => c.id))].sort());
});
