// 编造的账户、商家和交易 / Invented accounts, merchants and transactions only (SEC-12). C55.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { listed } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2), USD = idOf(3);
async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, currency] of [[A, "CAD"], [B, "CAD"], [USD, "USD"]] as const) {
    assert.ok(store.add("account", BOOK, { id, currency, closed: false, kind: "chequing", name: "Invented account" }).ok);
  }
  let serial = 100;
  const line = (posted: string, amount: number, description: string, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  return { store, line };
}

test("这个月花得最多的几家：退款扣掉、转账不算、别的币种不算、净额为零的不列 / top merchants: refunds off, moves and other currencies out, nothing at or under zero", async () => {
  const { store, line } = await fixture();
  line("2026-11-02", -5000, "INVENTED BAKERY");
  line("2026-11-09", -3000, "INVENTED BAKERY", { account: B });
  line("2026-11-12", 1000, "INVENTED BAKERY"); // money back lowers it: 70.00
  line("2026-11-03", -7000, "INVENTED GARAGE"); // 70.00 too: ties go by name
  line("2026-11-04", -9000, "INVENTED FLORIST");
  line("2026-11-05", -2000, "INVENTED KIOSK");
  line("2026-11-06", 2000, "INVENTED KIOSK"); // nets to zero: left out
  line("2026-11-07", -4000, "INVENTED TUTOR");
  line("2026-11-08", -1500, "INVENTED NEWSSTAND");
  line("2026-11-08", -900, "INVENTED NOODLES");
  line("2026-11-10", -99000, "INVENTED BAKERY", { account: USD }); // another currency
  // a move between the person's own accounts: both halves, each naming the other
  line("2026-11-11", -50000, "TRANSFER TO INVENTED", { id: idOf(901), pair: idOf(902) });
  line("2026-11-11", 50000, "TRANSFER FROM INVENTED", { id: idOf(902), account: B, pair: idOf(901) });
  line("2026-10-30", -80000, "INVENTED FLORIST"); // another month
  const view = overviewOf(store, { month: "2026-11", today: "2026-11-30" });
  const cad = view.currencies.find((c) => c.currency === "CAD")!;
  assert.deepEqual(cad.merchants.map((m) => [m.merchant, m.amount, m.lines]), [
    ["INVENTED FLORIST", 9000, 1],
    ["INVENTED BAKERY", 7000, 3],
    ["INVENTED GARAGE", 7000, 1],
    ["INVENTED TUTOR", 4000, 1],
    ["INVENTED NEWSSTAND", 1500, 1],
  ]);
  assert.ok(!cad.merchants.some((m) => m.merchant.toUpperCase().includes("KIOSK")), "a merchant netting to zero is not listed");
  assert.ok(!cad.merchants.some((m) => m.merchant.toUpperCase().includes("TRANSFER")), "a move is not a merchant");
  assert.equal(cad.merchants.length, 5, "at most five");
});

test("一家这个月的流水，合计等于那一行 / a merchant's month lists exactly what its top-merchant line counts", async () => {
  const { store, line } = await fixture();
  line("2026-11-02", -5000, "INVENTED BAKERY");
  line("2026-11-09", -3000, "INVENTED BAKERY", { account: B });
  line("2026-11-12", 1000, "INVENTED BAKERY");
  line("2026-10-02", -4000, "INVENTED BAKERY"); // October: only in the every-month view
  line("2026-11-10", -99000, "INVENTED BAKERY", { account: USD });
  const view = overviewOf(store, { month: "2026-11", today: "2026-11-30" });
  const bakery = view.currencies.find((c) => c.currency === "CAD")!.merchants[0]!;
  const month = listed(store, { share: { merchant: bakery.merchant, currency: "CAD", month: "2026-11" } });
  assert.equal(month.total, 3);
  assert.equal(month.spent, bakery.amount);
  assert.ok(month.rows.every((r) => r.txn.posted.startsWith("2026-11")));
  const every = listed(store, { share: { merchant: bakery.merchant, currency: "CAD" } });
  assert.equal(every.total, 4);
  assert.equal(every.spent, bakery.amount + 4000);
});
