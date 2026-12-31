// Chinese names for the dictionary's merchants (C29). Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { DICTIONARY } from "../src/app/dictionary";
import { ZH_NAMES } from "../src/app/dictionary-zh";
import { BOOK, groupOf } from "../src/app/ledger";
import { offerName, saveName } from "../src/app/merchants";
import { nameParts, ownNames, shownName } from "../src/app/names";
import { lineTitle } from "../src/app/overview";
import { listed } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

test("every Chinese name is for a merchant the dictionary has, or a bank's words for a move, short, and in Chinese", () => {
  const moves = ["TFR-TO 1234567", "Transfer In", "Transfer Out", "TRANSFER TO SAVINGS", "TRANSFER FROM SAVINGS", "TRANSFER TO CHEQUING", "TRANSFER FROM CHEQUING", "ACCOUNT TRANSFER", "FUNDS TRANSFER TO 7321",
    "INTERNET TRANSFER 000000123456", "WITHDRAWAL ONLINE TRANSFER", "ONLINE BANKING TRANSFER - 0042", "SCHEDULED TRANSFER"].map((description) => lineTitle({ description }));
  const names = new Set([...DICTIONARY.map((e) => e.name), ...moves]);
  for (const [en, zh] of Object.entries(ZH_NAMES)) {
    assert.ok(names.has(en), en);
    assert.ok(zh.length > 0 && [...zh].length <= 12, `${en}: ${zh}`);
    assert.match(zh, /\p{Script=Han}/u, `${en}: ${zh}`);
    assert.equal(zh, zh.trim());
  }
  assert.equal(ZH_NAMES["T&T Supermarket"], "大统华");
  // names people here say in English stay in English
  for (const en of ["Tim Hortons", "Save-On-Foods", "Adobe", "eBay"]) assert.equal(ZH_NAMES[en], undefined, en);
});

test("a dictionary name in the page's language, a Chinese one keeping its English; the person's own names as written", () => {
  assert.equal(shownName("T&T Supermarket", "zh"), "大统华 T&T Supermarket");
  assert.equal(shownName("Telus", "zh"), "研科 Telus");
  assert.deepEqual(nameParts("Telus", "zh"), { name: "研科", english: "Telus" });
  assert.deepEqual(nameParts("Telus", "en"), { name: "Telus" });
  assert.deepEqual(nameParts("Tim Hortons", "zh"), { name: "Tim Hortons" });
  assert.equal(shownName("T&T Supermarket", "en"), "T&T Supermarket");
  assert.equal(shownName("Tim Hortons", "zh"), "Tim Hortons");
  assert.equal(shownName("CAFE MAPLE", "zh"), "Cafe Maple", "a bank's capitals are shown as a name is written");
  assert.equal(shownName("CAFE MAPLE", "en", new Set(["CAFE MAPLE"])), "CAFE MAPLE", "the person's own capitals stay");
  assert.equal(shownName("IHOP", "en"), "IHOP", "and the dictionary's");
  // a statement that names it in both languages: the two apart on a Chinese page, as it has them on an English one
  assert.deepEqual(nameParts("枫叶小馆 MAPLE DINER", "zh"), { name: "枫叶小馆", english: "Maple Diner" });
  assert.deepEqual(nameParts("枫叶小馆 MAPLE DINER", "en"), { name: "枫叶小馆 Maple Diner" });
  assert.deepEqual(nameParts("枫叶小馆 · Maple Diner", "zh"), { name: "枫叶小馆", english: "Maple Diner" }, "with a mark between the two");
  assert.deepEqual(nameParts("枫叶·小馆 MAPLE DINER", "zh"), { name: "枫叶·小馆", english: "Maple Diner" }, "not one inside the Chinese");
  assert.equal(shownName("MIRA'S PIZZA", "zh"), "Mira's Pizza");
  assert.equal(shownName("Costco", "zh", new Set(["Costco"])), "Costco", "a name the person gave stays as they wrote it");
});

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  assert.ok(store.add("account", BOOK, { id: idOf(1), currency: "CAD", closed: false, kind: "chequing", name: "Invented account" }).ok);
  let serial = 100;
  const line = (description: string): Txn => {
    const txn: Txn = { id: idOf(++serial), account: idOf(1), posted: "2026-11-02", amount: -450, description };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  return { store, line };
}

test("a search finds a dictionary merchant's lines by its Chinese or English name, not others", async () => {
  const { store, line } = await fixture();
  const tt = line("T&T SUPERMARKETS #12 VANCOUVER"), costco = line("COSTCO WHOLESALE #55"); line("CAFE MAPLE");
  assert.deepEqual(listed(store, { search: "大统华" }).rows.map((r) => r.txn.id), [tt.id]);
  assert.deepEqual(listed(store, { search: "大统" }).rows.map((r) => r.txn.id), [tt.id]);
  assert.deepEqual(listed(store, { search: "好市多" }).rows.map((r) => r.txn.id), [costco.id]);
  assert.equal(listed(store, { search: "宜家" }).total, 0);
  assert.equal(listed(store, { search: "大统华 好市多" }).total, 0, "every word, as any search");
  assert.equal(listed(store, { search: "costco" }).total, 1, "the line's own words, as before");
});

test("the person's own names are kept apart: shown as written, even on Chinese pages", async () => {
  const { store, line } = await fixture();
  line("COSTCO WHOLESALE #55");
  assert.ok(saveName(store, offerName(store, { phrase: "COSTCO", name: "Costco" })!.alias).ok);
  const own = ownNames(store);
  assert.ok(own.has("Costco"));
  assert.equal(shownName("Costco", "zh", own), "Costco");
});
