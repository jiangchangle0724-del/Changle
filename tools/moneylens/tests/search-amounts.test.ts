// A search for an amount finds the line of that amount (2026-12-12), as well as lines whose words hold its digits.
// Only invented accounts and lines (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { listed, matchesSearch } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const CAD = idOf(1), YEN = idOf(2);

async function vault() {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, currency] of [[CAD, "CAD"], [YEN, "JPY"]] as const) assert.ok(store.add("account", BOOK, { id, currency, kind: "chequing", name: `Invented ${currency}` }).ok);
  let serial = 50;
  const line = (account: string, amount: number, description: string): Txn => {
    const txn: Txn = { id: idOf(++serial), account, posted: "2026-11-10", amount, description };
    assert.ok(store.add("txn", groupOf(account), txn as unknown as Value).ok);
    return txn;
  };
  line(CAD, -4567, "INVENTED CAFE");
  line(CAD, 4567, "INVENTED CAFE REFUND");
  line(CAD, -123456, "INVENTED SOFA STORE");
  line(CAD, -999, "INVENTED KIOSK 45 67");
  line(YEN, -4567, "INVENTED NOODLES TOKYO");
  return store;
}

const found = (store: Store, search: string): string[] => listed(store, { search }).rows.map((r) => r.txn.description).sort();

test("an amount finds its lines either way, and the lines whose words hold its digits", async () => {
  const store = await vault();
  assert.deepEqual(found(store, "45.67"), ["INVENTED CAFE", "INVENTED CAFE REFUND", "INVENTED KIOSK 45 67"]);
  assert.deepEqual(found(store, "$45.67"), ["INVENTED CAFE", "INVENTED CAFE REFUND", "INVENTED KIOSK 45 67"]);
  // (a zero at the end is still the amount; the kiosk's words hold "45" and "67", not "670")
  assert.deepEqual(found(store, "-45.670"), ["INVENTED CAFE", "INVENTED CAFE REFUND"]);
  // thousands written with commas, and the whole number of a currency without cents
  assert.deepEqual(found(store, "1,234.56"), ["INVENTED SOFA STORE"]);
  assert.deepEqual(found(store, "4567"), ["INVENTED NOODLES TOKYO"]);
  // a currency without cents has no 45.67
  assert.ok(!found(store, "45.67").includes("INVENTED NOODLES TOKYO"));
});

test("words and an amount together, and nothing found", async () => {
  const store = await vault();
  assert.deepEqual(found(store, "cafe 45.67"), ["INVENTED CAFE", "INVENTED CAFE REFUND"]);
  assert.deepEqual(found(store, "refund 45.67"), ["INVENTED CAFE REFUND"]);
  assert.deepEqual(found(store, "45.68"), []);
  assert.deepEqual(found(store, "cafe 1,234.56"), []);
});

test("matchesSearch with the account's currency reads amounts as listed does; without it, words only", () => {
  const txn: Txn = { id: idOf(9), account: CAD, posted: "2026-11-10", amount: -4567, description: "INVENTED CAFE" };
  assert.equal(matchesSearch(txn, "45.67", "CAD"), true);
  assert.equal(matchesSearch(txn, "cafe 45.67", "CAD"), true);
  assert.equal(matchesSearch(txn, "tea 45.67", "CAD"), false);
  assert.equal(matchesSearch(txn, "45.67"), false);
});
