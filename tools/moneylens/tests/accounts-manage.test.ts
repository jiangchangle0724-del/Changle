// An account renamed, and one account put into another the person chose (a card with a new number). Everything here is
// invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ParsedStatement } from "../src/core/model";
import { goalsOf } from "../src/app/goals";
import { setGoal } from "../src/app/goalset";
import { accounts, BOOK, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { ACCOUNT_NAME_MAX, joinable, joinAccounts, mergeAccounts, renameAccount, sameAccounts } from "../src/app/transactions";
import { whose } from "../src/app/whose";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const empty = async () => Store.open(await testVault(), new MemoryCache());
const file = (lines: [string, string, number][], over: Partial<ParsedStatement["account"]> = {}): ParsedStatement => ({ parser: "csv",
  account: { currency: "CAD", kind: "credit", last4: "7394", ...over }, lines: lines.map(([posted, description, amount]) => ({ posted, description, amount })), unread: 0, warnings: [] });
/** A statement saved into a new account of its own. */
const card = (store: Store, name: string, statement: ParsedStatement): string => {
  const saved = save(store, preview(store, statement, ""), { account: { name, kind: statement.account.kind! } });
  assert.ok(saved.ok);
  return saved.ok ? saved.account : "";
};
const nameOf = (store: Store, id: string) => accounts(store).find((a) => a.id === id)?.name;

test("a name is tidied, 1 to 60 characters, and no other account's", async () => {
  const store = await empty();
  const maple = card(store, "Credit card ·7394", file([["2026-10-02", "MAPLE GROVE", -700]]));
  const cedar = card(store, "Credit card ·6940", file([["2026-10-03", "CEDAR CAFE", -300]], { last4: "6940" }));
  assert.deepEqual(renameAccount(store, maple, "  Maple  Visa\n"), { ok: true });
  assert.equal(nameOf(store, maple), "Maple Visa");
  assert.deepEqual(renameAccount(store, maple, "Maple Visa"), { ok: true }, "the same name again changes nothing");
  assert.deepEqual(renameAccount(store, cedar, "maple visa"), { ok: false, why: "taken" }, "compared without case");
  assert.deepEqual(renameAccount(store, cedar, " \t "), { ok: false, why: "invalid" });
  assert.deepEqual(renameAccount(store, cedar, "x".repeat(ACCOUNT_NAME_MAX + 1)), { ok: false, why: "invalid" });
  assert.deepEqual(renameAccount(store, cedar, "x".repeat(ACCOUNT_NAME_MAX)), { ok: true });
  assert.deepEqual(renameAccount(store, "nope", "Cedar"), { ok: false, why: "unknown" });
  // a closed account's name is still taken: reopened, two would read alike
  assert.ok(store.change(cedar, { closed: true, name: "Cedar card" }).ok);
  assert.deepEqual(renameAccount(store, maple, "Cedar Card"), { ok: false, why: "taken" });
});

test("an account goes into one of its kind and currency only, open, and not into itself", async () => {
  const store = await empty();
  const old = card(store, "Maple card ·7394", file([["2026-09-02", "MAPLE GROVE", -500]]));
  const renewed = card(store, "Maple card ·6940", file([["2026-11-02", "MAPLE GROVE", -700]], { last4: "6940" }));
  const chequing = card(store, "Chequing ·7394", file([["2026-09-05", "PAYROLL", 250000]], { kind: "chequing" }));
  const dollars = card(store, "US card ·1111", file([["2026-09-05", "CEDAR CAFE", -300]], { currency: "USD", last4: "1111" }));
  const closed = card(store, "Old card ·2222", file([["2026-08-05", "CEDAR CAFE", -300]], { last4: "2222" }));
  assert.ok(store.change(closed, { closed: true }).ok);
  assert.deepEqual(joinable(store, renewed).map((a) => a.id), [old]);
  assert.deepEqual(joinable(store, closed), []);
  for (const [keep, other] of [[chequing, renewed], [dollars, renewed], [closed, renewed], [renewed, closed], [renewed, renewed]]) {
    assert.deepEqual(joinAccounts(store, keep!, other!), { ok: false, why: "invalid" }, `${nameOf(store, keep!)} / ${nameOf(store, other!)}`);
  }
  assert.deepEqual(joinAccounts(store, old, "nope"), { ok: false, why: "unknown" });
  assert.equal(accounts(store).length, 5, "nothing was taken out");
});

test("joined: lines, imports, goals and rules move over, the other is taken out, and its number finds the account kept", async () => {
  const store = await empty();
  // (savings accounts: a goal is kept in one)
  const old = card(store, "Maple savings ·7394", file([["2026-09-02", "MAPLE GROVE", -500], ["2026-09-03", "CEDAR CAFE", -250]], { kind: "savings" }));
  const renewed = card(store, "Maple savings ·6940", file([["2026-11-02", "MAPLE GROVE", -700]], { kind: "savings", last4: "6940" }));
  assert.ok(setGoal(store, { name: "Trip", account: renewed, target: 100000 }).ok);
  assert.ok(store.add("rule", BOOK, { id: "ruleRuleRuleRuleRuleRA", category: "dining", text: "CEDAR", account: renewed }).ok);
  const lines = txns(store).length, before = imports(store).length;
  assert.deepEqual(joinAccounts(store, old, renewed), { ok: true });
  assert.deepEqual(accounts(store).map((a) => a.id), [old]);
  assert.equal(txns(store, old).length, lines);
  assert.equal(imports(store).length, before);
  assert.ok(imports(store).every((r) => r.account === old));
  assert.ok(goalsOf(store).every((g) => g.account === old));
  assert.equal(store.get("ruleRuleRuleRuleRuleRA")?.account, old);
  const kept = accounts(store)[0]!;
  assert.equal(kept.last4, "7394");
  assert.deepEqual(kept.also, ["6940"]);
  // the next statement of either number comes to the account kept
  for (const last4 of ["6940", "7394"]) {
    const found = whose(store, file([["2026-12-02", "MAPLE GROVE", -300]], { kind: "savings", last4 }));
    assert.equal(found.to === "existing" && found.account.id, old, last4);
  }
  const another = whose(store, file([["2026-12-02", "MAPLE GROVE", -300]], { kind: "savings", last4: "5555" }));
  assert.equal(another.to, "new");
});

test("the numbers carry on through a second join, and the same card merged by its own number adds none", async () => {
  const store = await empty();
  const a = card(store, "Card ·1111", file([["2026-09-02", "MAPLE GROVE", -500]], { last4: "1111" }));
  const b = card(store, "Card ·2222", file([["2026-10-02", "MAPLE GROVE", -500]], { last4: "2222" }));
  const c = card(store, "Card ·3333", file([["2026-11-02", "MAPLE GROVE", -500]], { last4: "3333" }));
  assert.ok(joinAccounts(store, b, a).ok);
  assert.ok(joinAccounts(store, c, b).ok);
  const kept = accounts(store);
  assert.equal(kept.length, 1);
  assert.deepEqual(kept[0]!.also, ["1111", "2222"]);
  // two statements of one card each kept apart (the old matching): merged, its own number is no other number
  const same = await empty();
  const first = card(same, "Credit card ·7394", file([["2026-09-02", "MAPLE GROVE", -500]]));
  const copy = card(same, "Credit card ·7394 1", file([["2026-10-02", "MAPLE GROVE", -700]]));
  assert.ok(mergeAccounts(same, first, sameAccounts(same)[0]!.slice(1).map((x) => x.id)).ok);
  assert.ok(!accounts(same).some((x) => x.id === copy));
  assert.equal(accounts(same)[0]!.also, undefined);
});
