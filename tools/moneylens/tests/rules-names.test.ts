// Rules and merchant names. Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesAndNames, changeRuleCategory, restoreRule } from "../src/app/rules-names";
import { BOOK, bookOf, groupOf } from "../src/app/ledger";
import { removeName, saveName } from "../src/app/merchants";
import { shownOf, takeBack } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2);

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  for (const [id, closed] of [[A, false], [B, true]] as const) assert.ok(store.add("account", BOOK, { id, currency: "CAD", closed, kind: "chequing", name: "Invented account" }).ok);
  const line = (description: string, fields: Partial<Txn> = {}): Txn => {
    const txn: Txn = { id: idOf(++serial), account: A, posted: "2026-11-02", amount: -450, description, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  return { store, line };
}

const broad = { id: idOf(5), text: "MAPLE", category: "shopping", made: "2026-11-01" };
const cafe = { id: idOf(6), text: "MAPLE CAFE", category: "dining", made: "2026-11-02", account: A, direction: "out", min: 100, max: 500 } as const;

async function sample() {
  const { store, line } = await fixture();
  for (const rule of [broad, cafe]) assert.ok(store.add("rule", BOOK, rule).ok);
  const lines = [line("MAPLE CAFE"), line("MAPLE CAFE", { amount: -501 }), line("MAPLE CAFE", { category: "shopping" }), line("MAPLE")];
  line("MAPLE CAFE", { account: B });
  const filing = () => lines.map(t => shownOf(store, t.id)!.classified);
  return { store, filing };
}

test("only winning rules count, and editing an older rule moves only its lines", async () => {
  const { store, filing } = await sample();
  assert.deepEqual(rulesAndNames(store).rules.map(r => [r.rule.id, r.lines]), [[cafe.id, 1], [broad.id, 2]]);
  assert.ok(!changeRuleCategory(store, broad.id, "unknown").ok);
  assert.ok(changeRuleCategory(store, broad.id, "dining").ok);
  assert.deepEqual(filing().map(c => [c.category, c.by]), [
    ["dining", cafe.id], ["dining", broad.id], ["shopping", undefined], ["dining", broad.id],
  ]);
});

test("removal falls through, undo restores exact conditions and priority", async () => {
  const { store, filing } = await sample();
  const before = filing();
  for (const rule of [cafe, broad]) {
    assert.ok(takeBack(store, rule.id).ok);
    if (rule === cafe) assert.equal(filing()[0]!.by, broad.id);
    assert.ok(restoreRule(store, rule).ok);
    assert.deepEqual(bookOf(store).rules, [cafe, broad]);
    assert.deepEqual(filing(), before);
  }
});

test("names count independently of filing, longest first for matching, alphabetical for display", async () => {
  const { store } = await sample();
  const short = { id: idOf(7), name: "Zed", phrase: "MAPLE" };
  const long = { id: idOf(8), name: "Ada", phrase: "MAPLE CAFE", category: "dining" };
  for (const alias of [short, long]) assert.ok(saveName(store, alias).ok);
  const names = rulesAndNames(store).names;
  assert.deepEqual(names, [{ alias: long, lines: 3 }, { alias: short, lines: 1 }]);
  assert.ok(removeName(store, long.id).ok);
  assert.deepEqual(rulesAndNames(store).names, [{ alias: short, lines: 4 }]);
  assert.ok(saveName(store, long).ok);
  assert.deepEqual(rulesAndNames(store).names, names);
});
