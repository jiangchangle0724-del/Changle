// C48: invented records only / 仅编造的记录。Budget meters floor negative net spending; the ledger retains refunds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { progressOf } from "../src/app/budgets";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewData } from "../src/app/overview";
import { listed } from "../src/app/transactions";
import { summarize } from "../src/core/analytics";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

test("预算与流水：退款超过花费时预算为零，整月流水保留净额 / budgets floor excess refunds, monthly lines retain the net", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const account = idOf(1);
  assert.ok(store.add("account", BOOK, { id: account, name: "编造账户 / Invented account", kind: "chequing", currency: "CAD" }).ok);
  const line = (n: number, posted: string, amount: number) => assert.ok(store.add("txn", groupOf(account), {
    id: idOf(n), account, posted, amount, category: "dining", description: "编造餐厅 / Invented restaurant",
  }).ok);
  line(2, "2026-11-03", -1000);
  line(3, "2026-11-04", 1600);
  line(4, "2026-10-02", -9000);
  const budget = { id: idOf(5), category: "dining", currency: "CAD", amount: 10000, made: "2026-11-01T00:00:00.000Z" };
  const today = "2026-11-15";
  const data = overviewData(store, { from: "2026-11-01", to: today, asOf: today });
  const totals = summarize(data.entries, data.kindOf);
  assert.equal(progressOf([budget], totals, today)[0]!.spent, 0);
  const share = { month: "2026-11", currency: "CAD", category: "dining" };
  assert.equal(listed(store, { share }).spent, -600);
  assert.equal(listed(store, { share }).total, 2);
  // Future-dated imported lines belong to the monthly ledger; today's budget has not counted them yet.
  line(6, "2026-11-30", -2000);
  assert.equal(listed(store, { share }).spent, 1400);
  assert.equal(progressOf([budget], totals, today)[0]!.spent, 0);
  const whole = overviewData(store, { from: "2026-11-01", to: "2026-11-30", asOf: "2026-11-30" });
  assert.equal(progressOf([budget], summarize(whole.entries, whole.kindOf), "2026-11-30")[0]!.spent, 1400);
});
