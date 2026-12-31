// One account kept as several (the same four digits, kind and currency), found and merged. Everything here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ParsedStatement } from "../src/core/model";
import { goalsOf } from "../src/app/goals";
import { setGoal } from "../src/app/goalset";
import { accounts, BOOK, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { mergeAccounts, sameAccounts, twice } from "../src/app/transactions";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const empty = async () => Store.open(await testVault(), new MemoryCache());
const file = (lines: [string, string, number][], over: Partial<ParsedStatement["account"]> = {}): ParsedStatement => ({ parser: "csv",
  account: { currency: "CAD", kind: "credit", last4: "7394", ...over }, lines: lines.map(([posted, description, amount]) => ({ posted, description, amount })), unread: 0, warnings: [] });
/** A statement saved into an account of its own, as the old matching did. */
const card = (store: Store, name: string, statement: ParsedStatement, at: string): string => {
  const saved = save(store, preview(store, statement, ""), { account: { name, kind: statement.account.kind! } }, new Date(at));
  assert.ok(saved.ok);
  return saved.ok ? saved.account : "";
};

test("the same card kept three times is one group, the one without a number after its name first; other cards and other banks are left alone", async () => {
  const store = await empty();
  const second = card(store, "Credit card ·7394 1", file([["2026-10-02", "MAPLE GROVE", -700]]), "2026-11-02T10:00:00Z");
  const first = card(store, "Credit card ·7394", file([["2026-09-02", "MAPLE GROVE", -500]]), "2026-11-01T10:00:00Z");
  const third = card(store, "Credit card ·7394 2", file([["2026-11-02", "MAPLE GROVE", -900]]), "2026-11-03T10:00:00Z");
  card(store, "Credit card ·6940", file([["2026-09-05", "CEDAR CAFE", -300]], { last4: "6940" }), "2026-11-01T11:00:00Z");
  card(store, "Chequing ·7394", file([["2026-09-05", "PAYROLL", 250000]], { kind: "chequing" }), "2026-11-01T12:00:00Z");
  card(store, "US card ·7394", file([["2026-09-05", "CEDAR CAFE", -300]], { currency: "USD" }), "2026-11-01T13:00:00Z");
  assert.deepEqual(sameAccounts(store).map((group) => group.map((a) => a.id)), [[first, second, third]]);
  // (the name decides before the clock does: a device's clock may have been wrong when one of them was imported)
  assert.ok(store.change(first, { name: "Credit card ·7394 9" }).ok);
  assert.deepEqual(sameAccounts(store).map((group) => group.map((a) => a.id)), [[first, second, third]], "as long: the first imported into");
  assert.ok(store.change(first, { name: "Credit card ·7394 10" }).ok);
  assert.deepEqual(sameAccounts(store).map((group) => group.map((a) => a.id)), [[second, third, first]]);
  assert.ok(store.change(first, { name: "Credit card ·7394" }).ok);
  // two banks named under the same four digits: two cards, never offered as one
  assert.ok(store.change(first, { institution: "Maple Bank" }).ok);
  assert.equal(sameAccounts(store).length, 1, "one names its bank and the others none: still one card");
  assert.ok(store.change(second, { institution: "Cedar Bank" }).ok);
  assert.deepEqual(sameAccounts(store), []);
  // a closed account is in no group
  assert.ok(store.change(second, { institution: undefined, closed: true }).ok);
  assert.deepEqual(sameAccounts(store).map((group) => group.map((a) => a.id)), [[first, third]]);
});

test("merging moves the lines, the imports, the goals and the rules, takes the others out, and the copies show", async () => {
  const store = await empty();
  const keep = card(store, "Chequing ·1234", file([["2026-09-02", "MAPLE GROVE", -500], ["2026-09-03", "CEDAR CAFE", -300]], { kind: "chequing", last4: "1234" }), "2026-11-01T10:00:00Z");
  // (the second statement overlaps the first by a day, as two months' statements often do)
  const other = card(store, "Chequing ·1234 1", file([["2026-09-03", "CEDAR CAFE", -300], ["2026-10-02", "MAPLE GROVE", -700]], { kind: "chequing", last4: "1234" }), "2026-11-02T10:00:00Z");
  const third = card(store, "Chequing ·1234 2", file([["2026-11-02", "MAPLE GROVE", -900]], { kind: "chequing", last4: "1234" }), "2026-11-03T10:00:00Z");
  const apart = card(store, "Credit card ·6940", file([["2026-09-05", "CEDAR CAFE", -300]], { last4: "6940" }), "2026-11-01T11:00:00Z");
  assert.ok(setGoal(store, { name: "Trip", target: 200000, account: other }).ok);
  assert.ok(store.add("rule", BOOK, { id: idOf(77), category: "groceries", text: "MAPLE GROVE", account: third }).ok);
  assert.ok(store.change(other, { layout: { delimiter: ",", width: 3, header: true } }).ok);
  const before = txns(store).map((t) => t.id).sort();
  assert.equal(twice(store).length, 0, "in accounts apart, the day both statements hold is not seen as a copy");

  // only what is one group, with the one kept left out of the others
  for (const wrong of [[], [keep], [other, other], [apart], [other, idOf(999)]]) assert.deepEqual(mergeAccounts(store, keep, wrong), { ok: false, why: "invalid" });
  assert.deepEqual(mergeAccounts(store, apart, [other]), { ok: false, why: "invalid" });
  assert.equal(accounts(store).length, 4);

  assert.deepEqual(mergeAccounts(store, keep, [other, third]), { ok: true });
  assert.deepEqual(accounts(store).map((a) => a.id).sort(), [keep, apart].sort());
  assert.deepEqual(txns(store).map((t) => t.id).sort(), before, "every line is kept, under its own id");
  assert.deepEqual(txns(store, keep).length, 5);
  assert.equal(txns(store, apart).length, 1);
  assert.ok(imports(store).filter((r) => r.account !== apart).every((r) => r.account === keep));
  assert.equal(imports(store).length, 4);
  assert.deepEqual(goalsOf(store).map((g) => g.account), [keep]);
  assert.equal(store.get(idOf(77))?.account, keep);
  assert.deepEqual(store.get(keep)?.layout, { delimiter: ",", width: 3, header: true });
  assert.equal(store.get(keep)?.name, "Chequing ·1234");
  // the day both statements held is a copy now, and the ledger offers to take it out
  assert.deepEqual(twice(store).map((r) => [r.txn.posted, r.txn.description]), [["2026-09-03", "CEDAR CAFE"]]);
  assert.deepEqual(sameAccounts(store), []);
});

test("a card's payments are not income: told in the preview, in the ledger and in the month's totals", async () => {
  const { overviewOf } = await import("../src/app/overview");
  const { listed } = await import("../src/app/transactions");
  const store = await empty();
  const statement = file([["2026-10-02", "MAPLE GROVE", -7000], ["2026-10-05", "PAYMENT - THANK YOU / PAIEMENT - MERCI", 50000], ["2026-10-09", "MAPLE GROVE REFUND", 1000]]);
  const shown = preview(store, statement, "");
  assert.deepEqual(shown.rows.map((row) => [row.classified.category, row.classified.source]), [[null, "none"], ["card-payment", "card"], [null, "none"]]);
  assert.ok(save(store, shown, { account: { name: "Credit card ·7394", kind: "credit" } }).ok);
  assert.deepEqual(listed(store).rows.map((r) => r.classified.category), [null, "card-payment", null]);
  const month = overviewOf(store, { month: "2026-10", today: "2026-11-15" }).currencies[0]!;
  // (the refund is money in with no category yet: that much is still counted as coming in, the payment is not)
  assert.deepEqual([month.totals.income, month.totals.spending, month.totals.movedIn, month.totals.movedOut], [1000, 7000, 50000, 0]);
});
