// 收入流水的编造样例 / Invented income transactions only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { choose, listed, type SharePick } from "../src/app/transactions";
import { type Entry } from "../src/core/analytics";
import { receivedFrom, spentOn } from "../src/core/counted";
import { CATEGORIES } from "../src/core/classify";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2), US = idOf(3), SHUT = idOf(4), MONTH = "2026-11", TODAY = "2026-11-28";
const kindOf = (id: string) => CATEGORIES.find((c) => c.id === id)?.kind;
const pick = (category: string | null, currency = "CAD"): SharePick => ({ month: MONTH, currency, category, kind: "income" });

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, currency, closed] of [[A, "CAD", false], [B, "CAD", false], [US, "USD", false], [SHUT, "CAD", true]] as const) {
    assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
  }
  let serial = 100;
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: "INVENTED UNKNOWN", ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  const pay = line("2026-11-02", 200000, { category: "pay" });
  const payBack = line("2026-11-03", -5000, { category: "pay" });
  const otherAccount = line("2026-11-04", 100000, { account: B, category: "pay" });
  const split = line("2026-11-30", 12000, { splits: [{ category: "pay", amount: 10000 }, { category: "interest", amount: 1500 }, { category: null, amount: 1000 }, { category: "groceries", amount: -500 }] });
  const deposit = line("2026-11-05", 777);
  const withdrawal = line("2026-11-06", -888);
  const refund = line("2026-11-07", 9900, { category: "shopping" });
  const benefitBack = line("2026-11-08", -600, { category: "benefits" });
  const old = line("2026-10-31", 111, { category: "pay" });
  const foreign = line("2026-11-09", 222, { account: US, category: "pay" });
  const closed = line("2026-11-10", 333, { account: SHUT, category: "pay" });
  const out = line("2026-11-11", -50000);
  const into = line("2026-11-11", 50000, { account: B });
  assert.ok(store.change(out.id, { pair: into.id }).ok);
  assert.ok(store.change(into.id, { pair: out.id }).ok);
  const transfer = line("2026-11-12", 90000, { category: "transfer" });
  return { store, pay, payBack, otherAccount, split, deposit, withdrawal, refund, benefitBack, old, foreign, closed, out, into, transfer };
}

test("每种货币的收入分类与未分类合计一致 / every income share matches overview in each currency", async () => {
  const { store } = await fixture();
  const overview = overviewOf(store, { month: MONTH, today: TODAY });
  assert.equal(overview.currencies.length, 2);
  for (const currency of overview.currencies) {
    for (const share of currency.income) {
      const found = listed(store, { share: pick(share.category, currency.currency) });
      assert.equal(found.spent, share.amount);
      assert.equal(found.total, found.rows.length);
      assert.ok(found.total > 0);
    }
  }
  assert.equal(listed(store, { share: pick("pay") }).spent, 305000);
  assert.equal(listed(store, { share: pick("interest") }).spent, 1500);
  assert.equal(listed(store, { share: pick(null) }).spent, 1777);
  assert.equal(listed(store, { share: pick("benefits") }).spent, -600);
});

test("收入包括撤回与拆分，排除其他月份、币种和封存账户 / income includes reversals and splits within scope", async () => {
  const f = await fixture();
  const found = listed(f.store, { share: pick("pay") });
  assert.deepEqual(found.rows.map((r) => r.txn.id), [f.split.id, f.otherAccount.id, f.payBack.id, f.pay.id]);
  assert.deepEqual(listed(f.store, { share: pick(null) }).rows.map((r) => r.txn.id), [f.split.id, f.deposit.id]);
  assert.equal(listed(f.store, { account: B, share: pick("pay") }).spent, 100000);
  assert.equal(listed(f.store, { share: pick("pay"), most: 1 }).spent, 305000);
  assert.equal(listed(f.store, { share: pick("pay"), most: 1 }).total, 4);
  assert.equal(listed(f.store, { share: pick("shopping") }).total, 0);
  assert.equal(listed(f.store).spent, undefined);
});

test("退款与配对转账不算收入 / expense refunds and paired moves are not income", async () => {
  const f = await fixture();
  const incomeIds = new Set(["pay", "interest", "benefits", null].flatMap((c) => listed(f.store, { share: pick(c) }).rows.map((r) => r.txn.id)));
  for (const txn of [f.refund, f.withdrawal, f.out, f.into, f.transfer]) assert.ok(!incomeIds.has(txn.id));
  assert.equal(listed(f.store, { share: { month: MONTH, currency: "CAD", category: "shopping" } }).spent, -9900);
  const entry: Entry = { posted: TODAY, amount: 500, currency: "CAD", category: "pay", pair: "invented-partner", splits: [{ category: "pay", amount: 500 }] };
  assert.equal(receivedFrom(entry, "pay", kindOf), null);
  assert.equal(receivedFrom(entry, null, kindOf), null);
  assert.equal(spentOn(entry, "pay", kindOf), null);
  assert.equal(receivedFrom({ ...entry, pair: undefined, category: "shopping", splits: undefined }, "shopping", kindOf), null);
  assert.equal(receivedFrom({ ...entry, pair: undefined, category: null, splits: undefined }, null, kindOf), 500);
  assert.equal(receivedFrom({ ...entry, pair: undefined, category: "pay", splits: [{ category: "pay", amount: 300 }, { category: "pay", amount: -300 }] }, "pay", kindOf), 0);
});

test("改分类后保留的流水只留在原月份与币种 / kept recategorized lines stay within month and currency", async () => {
  const f = await fixture();
  const share = pick("pay");
  assert.ok(choose(f.store, f.pay.id, "other-income").ok);
  assert.ok(!listed(f.store, { share }).rows.some((r) => r.txn.id === f.pay.id));
  const kept = listed(f.store, { share, keep: new Set([f.pay.id, f.old.id, f.foreign.id, f.closed.id]) });
  assert.deepEqual(kept.rows.map((r) => r.txn.id), [f.split.id, f.otherAccount.id, f.payBack.id, f.pay.id]);
  assert.equal(kept.spent, 105000);
  assert.equal(kept.rows.at(-1)!.classified.category, "other-income");
  assert.ok(choose(f.store, f.pay.id, "pay").ok);
  assert.equal(listed(f.store, { share }).spent, 305000);
});
