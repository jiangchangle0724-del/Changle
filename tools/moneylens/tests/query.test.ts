// C71. Every account, line and search here is invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { isUnsorted, queryIndex, queryLines } from "../src/app/query";
import { unsorted } from "../src/app/sorting";
import { listed, nearTwice, twice, type LinePick } from "../src/app/transactions";
import { newId } from "../src/core/ids";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  const day = newId(), card = newId();
  assert.ok(store.add("account", BOOK, { id: day, kind: "chequing", currency: "CAD", name: "River Day", last4: "0808", also: ["1738"] }).ok);
  assert.ok(store.add("account", BOOK, { id: card, kind: "credit", currency: "CAD", name: "山谷卡", last4: "2101" }).ok);
  function line(description: string, posted: string, amount: number, fields: Partial<Txn> = {}) {
    const txn = { id: newId(), account: day, posted, amount, description, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn).ok);
    return txn.id;
  }
  const search = (text: string, today = "2026-12-16", share?: LinePick) =>
    queryLines(store, { search: text, today, share, copies: twice(store), near: nearTwice(store) });
  const names = (text: string, today?: string) => search(text, today).rows.map((r) => r.txn.description);
  return { store, line, search, names, day, card };
}

test("whole calendar periods in either language, Monday week, a named month across New Year", async () => {
  const { line, names } = await fixture();
  for (const date of ["2025-12-31", "2026-10-31", "2026-11-01", "2026-11-30", "2026-12-13", "2026-12-14", "2026-12-15"]) line(date, date, -300);
  for (const q of ["上个月", "last month", "11月", "November"]) assert.deepEqual(names(q), ["2026-11-30", "2026-11-01"], q);
  for (const q of ["这周", "this week"]) assert.deepEqual(names(q), ["2026-12-15", "2026-12-14"], q);
  for (const q of ["今年", "this year"]) assert.equal(names(q).length, 6, q);
  for (const q of ["2026年10月", "October 2026"]) assert.deepEqual(names(q), ["2026-10-31"], q);
  for (const q of ["昨天", "yesterday"]) assert.deepEqual(names(q), ["2026-12-15"], q);
  for (const q of ["上个月", "December"]) assert.deepEqual(names(q, "2026-01-01"), ["2025-12-31"], q);
});

test("money in or out, strict inequalities, inclusive bounds, exact currency units, bare digits still match words", async () => {
  const { store, line, names, card } = await fixture();
  line("Drift", "2026-12-07", -1299);
  line("Pond", "2026-12-06", 2000);
  line("Salt", "2026-12-05", -5000);
  line("Lime", "2026-12-04", 10000);
  line("Haze", "2026-12-03", -20000);
  line("Juniper", "2026-12-02", 20001, { note: "12.99" });
  for (const q of ["超过 100", "over 100"]) assert.deepEqual(names(q), ["Haze", "Juniper"], q);
  for (const q of ["50 到 200", "50 to 200", "between $50 and $200"]) assert.deepEqual(names(q), ["Salt", "Lime", "Haze"], q);
  for (const q of ["小于 20", "under 20", "less than 20"]) assert.deepEqual(names(q), ["Drift"], q);
  assert.deepEqual(names("$12.99"), ["Drift"]);
  assert.deepEqual(names("12.99"), ["Drift", "Juniper"]);
  assert.ok(store.change(card, { currency: "JPY" }).ok);
  line("Cove", "2026-12-01", 1299, { account: card });
  assert.deepEqual(names("$1,299"), ["Cove"]);
  assert.deepEqual(names("$12.99"), ["Drift"]);
});

test("combined filters, removing one occurrence only, unknown words in notes, account names and last four", async () => {
  const { line, card, day, names, search } = await fixture();
  line("Moon Bowl", "2026-11-15", -5001, { category: "dining", note: "extra chili" });
  line("Cloud Bowl", "2026-11-14", -5000, { account: card, category: "dining" });
  line("Tofu Grove", "2026-11-13", -9400, { category: "groceries" });
  line("Sea Bowl", "2026-12-02", -7000, { category: "dining" });
  for (const q of ["上个月 外食 超过 50", "Last Month eating OUT over 50", "上月 dining 超过50", "last month 餐饮 over $50", "上个月外食超过50"]) {
    assert.deepEqual(names(q), ["Moon Bowl"], q);
    assert.deepEqual(search(q).chips.map((c) => c.kind), ["time", "category", "amount"]);
  }
  const chips = search("上个月 外食 超过 50").chips;
  assert.deepEqual(chips.map((c) => c.without), ["外食 超过 50", "上个月 超过 50", "上个月 外食"]);
  assert.deepEqual(names(chips[1]!.without), ["Moon Bowl", "Tofu Grove"]);
  assert.deepEqual(names("外食 éxtra chili"), ["Moon Bowl"]);
  assert.deepEqual(search("never seen this").chips, []);
  assert.deepEqual(search("外食 chili 外食").chips.map((c) => c.without), ["chili 外食", "外食 chili"]);
  for (const q of ["River day", "0808", "1738"]) assert.equal(search(q).account, day, q);
  for (const q of ["山谷卡", "2101"]) assert.deepEqual(names(q), ["Cloud Bowl"], q);
});

test("long merchant names protect the words in them, including a renamed merchant and a dictionary translation", async () => {
  const { store, line, names, search } = await fixture();
  for (const name of ["November Books", "Transfers Studio", "Crossover Bakery", "Income Tree", "外食花店", "昨天书屋", "Over 100 Club"]) {
    line(name, "2025-02-16", -120, { category: "shopping" });
    assert.deepEqual(names(name), [name], name);
    assert.deepEqual(search(name).chips.map((c) => c.kind), ["merchant"], name);
  }
  assert.ok(store.add("alias", BOOK, { id: newId(), phrase: "TIDEHALL", name: "Eating Out Records" }).ok);
  line("TIDEHALL #403", "2026-12-14", -500, { category: "shopping" });
  line("MONTHLY FEE", "2026-12-14", -350);
  assert.deepEqual(names("eating out records this week"), ["TIDEHALL #403"]);
  assert.deepEqual(names("月费"), ["MONTHLY FEE"]);
  assert.deepEqual(names("over 100"), []);
  assert.deepEqual(names("Income"), []);
});

test("renaming a merchant keeps the statement, dictionary names and notes searchable. Undo forgets the alias", async () => {
  const { store, line, names } = await fixture();
  line("TIM HORTONS #314", "2026-10-09", -450, { note: "window seat" });
  line("MONTHLY FEE", "2026-10-09", -400);
  const id = newId();
  assert.ok(store.add("alias", BOOK, { id, phrase: "TIM HORTONS", name: "提姆小店" }).ok);
  assert.ok(store.add("alias", BOOK, { id: newId(), phrase: "MONTHLY FEE", name: "River tariff" }).ok);
  for (const q of ["tim hortons", "提姆", "提姆小店", "window seat", "tim hortons seat"]) assert.deepEqual(names(q), ["TIM HORTONS #314"], q);
  for (const q of ["月费", "费", "monthly fee", "tariff"]) assert.deepEqual(names(q), ["MONTHLY FEE"], q);
  assert.ok(store.remove(id).ok);
  assert.deepEqual(names("提姆"), []);
  assert.deepEqual(names("tim hortons"), ["TIM HORTONS #314"]);
});

test("kind follows accounting for refunds, reversals, transfers, splits, unfiled lines and custom categories", async () => {
  const { store, line, names } = await fixture();
  const custom = newId();
  assert.ok(store.add("category", BOOK, { id: custom, kind: "expense", en: "Art supplies", zh: "画材" }).ok);
  line("Moon paints", "2026-12-14", -1234, { category: custom });
  line("Haze return", "2026-12-13", 900, { category: "shopping" });
  line("Mist reversal", "2026-12-12", -820, { category: "pay" });
  line("Aster", "2026-12-11", 5050);
  line("Garden", "2026-12-10", -900, { category: "transfer" });
  line("Mesa", "2026-12-09", -4200, { splits: [{ amount: -4000, category: "dining" }, { amount: -200, category: custom }] });
  for (const q of ["收入", "income"]) assert.deepEqual(names(q), ["Mist reversal", "Aster"], q);
  for (const q of ["支出", "spending"]) assert.deepEqual(names(q), ["Moon paints", "Haze return", "Mesa"], q);
  for (const q of ["转账", "transfers"]) assert.deepEqual(names(q), ["Garden"], q);
  for (const q of ["没分类", "unsorted"]) assert.deepEqual(names(q), ["Aster"], q);
  assert.deepEqual(queryIndex(store).rows.filter(isUnsorted), unsorted(store));
  for (const q of ["画材", "art supplies"]) assert.deepEqual(names(q), ["Moon paints", "Mesa"], q);
  assert.deepEqual(names("外食"), ["Mesa"]);
});

test("subscriptions detect the rhythm before the date filter, copies use the actual exact and near-copy candidates", async () => {
  const { line, names, search } = await fixture();
  for (const month of ["09", "10", "11"]) line("Wind Bell", `2026-${month}-19`, -800);
  line("Night Seed", "2026-11-21", -450, { category: "subscriptions" });
  line("Leaf", "2026-11-24", -890);
  for (const q of ["订阅", "subscriptions"]) assert.deepEqual(names(`November ${q}`), ["Night Seed", "Wind Bell"], q);
  for (const town of ["", " BC"]) {
    const importId = newId();
    line("Fog Hall", "2026-08-21", -1500, { importId });
    line("Lake Bar VANCOUVER" + town, "2026-07-20", -700, { importId });
  }
  for (const q of ["重复", "copies"]) {
    const result = search(q);
    assert.equal(result.rows.length, 2);
    assert.ok(result.rows.every(result.matches));
  }
});

test("cached results keep listed ordering, classification and a drill-through's split total as search narrows it", async () => {
  const { store, line, search } = await fixture();
  line("MONTHLY FEE", "2026-12-09", -800);
  line("Mesa", "2026-12-09", -4200, { splits: [{ amount: -4000, category: "dining" }, { amount: -200, category: "fees" }] });
  line("Blue Basin", "2026-12-04", -4800, { category: "dining" });
  const index = queryIndex(store);
  assert.deepEqual(index.rows, listed(store).rows);
  const share = { month: "2026-12", currency: "CAD", category: "dining" };
  assert.equal(search("", undefined, share).spent, listed(store, { share }).spent);
  assert.equal(queryLines(store, { search: "mesa", today: "2026-12-31", share, index, copies: [], near: [] }).spent, 4000);
});
