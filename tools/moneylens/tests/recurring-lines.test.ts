// 编造的账户、商户和交易 / Invented accounts, merchants and transactions only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewData } from "../src/app/overview";
import { reportOf } from "../src/app/report";
import { choose, listed, type MerchantPick } from "../src/app/transactions";
import { findRecurring } from "../src/core/recurring";
import { fold } from "../src/core/text";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2), USD = idOf(3), CLOSED = idOf(4);
async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, currency, closed] of [[A, "CAD", false], [B, "CAD", false], [USD, "USD", false], [CLOSED, "CAD", true]] as const) {
    assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
  }
  let serial = 100;
  const line = (posted: string, amount: number, description: string, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description, ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  return { store, line };
}

test("商户名与扣款来源一致 / personal, dictionary and guessed merchant lines include money back, with unchanged recurring charges", async () => {
  const { store, line } = await fixture();
  assert.ok(store.add("alias", BOOK, { id: idOf(9), phrase: "INVENTED CLOUD", name: "我的云端", made: 1 }).ok);
  for (const month of ["09", "10", "11"]) {
    for (const merchant of ["INVENTED CLOUD", "NETFLIX", "INVENTED MOON SERVICE"]) line(`2026-${month}-02`, -1200, merchant);
  }
  // Another price group, a different account, and much older history still belong to the merchant.
  line("2024-01-02", -700, "NETFLIX", { account: B });
  const refunds = [
    line("2026-11-03", 500, "NETFLIX"),
    line("2026-11-03", 600, "INVENTED CLOUD"),
    line("2026-11-03", 700, "INVENTED MOON SERVICE"),
  ];
  const excluded = [
    line("2026-11-03", -1200, "NETFLIX", { account: USD }),
    line("2026-11-03", -1200, "NETFLIX", { account: CLOSED }),
    line("2026-11-03", -1200, "NETFLIX", { category: "transfer" }),
    line("2026-11-03", -1200, "UNRELATED INVENTED SHOP"),
  ];
  const move = line("2026-11-04", -1200, "NETFLIX");
  const into = line("2026-11-04", 1200, "INVENTED MOVE", { account: B, pair: move.id });
  assert.ok(store.change(move.id, { pair: into.id }).ok);
  excluded.push(move, into);
  const charges = overviewData(store, { from: "0001-01-01", to: "9999-12-31", asOf: "9999-12-31" }).charges;
  const recurring = findRecurring(charges, "2026-11-14").filter((r) => r.active && r.currency === "CAD");
  assert.equal(recurring.length, 3);
  assert.ok(recurring.some((r) => r.merchant === "我的云端"));
  for (const r of recurring) {
    const share: MerchantPick = { merchant: r.merchant.toLowerCase(), currency: r.currency };
    const refund = refunds[({ Netflix: 0, "我的云端": 1, "INVENTED MOON SERVICE": 2 } as Record<string, number>)[r.merchant]!]!;
    assert.ok(!charges.some((c) => c.id === refund.id), "findRecurring still receives only charges");
    const expected = [...charges.filter((c) => c.currency === r.currency && fold(c.merchant) === fold(r.merchant)), refund]
      .sort((a, b) => b.posted.localeCompare(a.posted) || a.id.localeCompare(b.id));
    const found = listed(store, { share });
    assert.deepEqual(found.rows.map((row) => row.txn.id), expected.map((c) => c.id));
    assert.equal(found.spent, expected.reduce((n, c) => n - c.amount, 0));
    assert.equal(found.total, expected.length);
    assert.equal(listed(store, { share, most: 1 }).spent, found.spent);
    for (const t of excluded) assert.ok(!found.rows.some((row) => row.txn.id === t.id));
  }
  assert.equal(listed(store, { share: { merchant: "Netflix", currency: "CAD" } }).spent, 3800);
});

test("非周期商户的退款和零额 / a nonrecurring merchant includes income, split and zero lines, with a negative net", async () => {
  const { store, line } = await fixture();
  const older = line("2020-01-02", -200, "INVENTED ONEOFF");
  const split = line("2026-11-01", -100, "INVENTED ONEOFF", { splits: [{ category: "dining", amount: -50 }, { category: "shopping", amount: -50 }] });
  const income = line("2026-11-02", 500, "INVENTED ONEOFF", { category: "other-income" });
  const zero = line("2026-11-03", 0, "INVENTED ONEOFF");
  line("2026-11-04", 999, "INVENTED ONEOFF", { category: "card-payment" });
  const found = listed(store, { share: { merchant: "invented oneoff", currency: "CAD" } });
  assert.deepEqual(found.rows.map((r) => r.txn.id), [zero.id, income.id, split.id, older.id]);
  assert.equal(found.spent, -200);
  assert.equal(found.total, 4);
});

test("改名和改分类后暂留 / renamed and refiled charges stay while only current matches count", async () => {
  const { store, line } = await fixture();
  const a = line("2026-10-01", -1200, "NETFLIX");
  const b = line("2026-11-01", -1200, "NETFLIX");
  const foreign = line("2026-11-01", -1200, "NETFLIX", { account: USD });
  const share: MerchantPick = { merchant: "Netflix", currency: "CAD" };
  assert.ok(store.add("alias", BOOK, { id: idOf(9), phrase: "NETFLIX", name: "编造的新名字", made: 1 }).ok);
  assert.equal(listed(store, { share }).total, 0);
  const keep = new Set([a.id, b.id, foreign.id]);
  assert.deepEqual(listed(store, { share, keep }).rows.map((r) => r.txn.id), [b.id, a.id]);
  assert.equal(listed(store, { share, keep }).spent, 0);
  assert.ok(store.remove(idOf(9)).ok);
  assert.ok(choose(store, b.id, "transfer").ok);
  assert.equal(listed(store, { share, keep }).total, 2);
  assert.equal(listed(store, { share, keep }).spent, 1200);
  assert.equal(listed(store, { account: A, search: "netflix", share }).total, 1);
});

test("年度格子的流水相加一致 / report cells match spending, income and both unsorted rows", async () => {
  const { store, line } = await fixture();
  for (const m of ["01", "11"]) {
    line(`2026-${m}-01`, -1300, "INVENTED DINNER", { category: "dining" });
    line(`2026-${m}-02`, 400, "INVENTED REFUND", { category: "dining" });
    line(`2026-${m}-03`, 2300, "INVENTED PAY", { category: "pay" });
    line(`2026-${m}-04`, -500, "INVENTED PAY REVERSAL", { category: "pay" });
    line(`2026-${m}-05`, -600, "INVENTED UNKNOWN" );
    line(`2026-${m}-06`, 700, "INVENTED UNKNOWN" );
    line(`2026-${m}-07`, -1000, "INVENTED SPLIT", { splits: [{ category: "dining", amount: -400 }, { category: null, amount: -600 }] });
    line(`2026-${m}-08`, -900, "INVENTED BENEFIT REVERSAL", { category: "benefits" });
    line(`2026-${m}-09`, -9900, "INVENTED CLOSED", { account: CLOSED, category: "dining" });
  }
  line("2025-11-01", -999, "INVENTED DINNER", { category: "dining" });
  line("2026-11-01", -999, "INVENTED FOREIGN", { account: USD, category: "dining" });
  const report = reportOf(store, "2026");
  for (const c of report.currencies) {
    for (const [rows, kind] of [[c.spendingRows, undefined], [c.incomeRows, "income"]] as const) {
      const unsorted = kind === "income" ? c.unsortedIn : c.unsortedOut;
      for (const row of [...rows, { ...unsorted, category: null }]) for (let i = 0; i < 12; i++) {
        const month = `2026-${String(i + 1).padStart(2, "0")}`;
        const found = listed(store, { share: { month, currency: c.currency, category: row.category, ...(kind ? { kind } : {}) } });
        assert.equal(found.spent, row.months[i], `${c.currency}/${month}/${row.category}/${kind}`);
      }
    }
  }
});
