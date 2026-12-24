/** A payment by a payment app out of a bank card is on two bills, and counts once (src/app/funds.ts). Invented records only (SEC-12). */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { fundsOf } from "../src/app/funds";
import { homeOf } from "../src/app/home";
import { BOOK, bookOf, goByFunds, groupOf, txns } from "../src/app/ledger";
import { goBy } from "../src/app/onemoney";
import { classify } from "../src/core/classify";
import type { Txn } from "../src/core/model";
import { RateTable } from "../src/core/rates";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const CARD = idOf(1), YUAN = idOf(2), ALIPAY = idOf(3), WECHAT = idOf(4), IMPORT = idOf(99), TODAY = "2026-11-28";
/** A yuan is twenty cents. */
const RATES = (): RateTable => new RateTable([{ year: 2026, days: ["01-02", "11-02"], rates: { CNY: [0.2, 0.2] } }]);
afterEach(() => goBy(null));
// (as the page does for a book with an app's bill in it: web/app/ui/room.ts)
goByFunds(fundsOf);

let next = 100;
async function book(...apps: string[]) {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const account of [
    { id: CARD, currency: "CAD", kind: "credit", name: "Invented card" }, { id: YUAN, currency: "CNY", kind: "chequing", name: "Invented yuan account" },
    { id: ALIPAY, currency: "CNY", kind: "chequing", name: "支付宝", wallet: "alipay" }, { id: WECHAT, currency: "CNY", kind: "chequing", name: "微信支付", wallet: "wechat" },
  ]) if (!account.wallet || apps.includes(account.wallet)) assert.ok(store.add("account", BOOK, account as unknown as Value).ok);
  const line = (account: string, posted: string, amount: number, description: string, fields: Partial<Txn> = {}): string => {
    const id = idOf(next++);
    assert.ok(store.add("txn", groupOf(account), { id, account, posted, amount, description, importId: IMPORT, ...fields } as unknown as Value).ok);
    return id;
  };
  const filed = (id: string): string => { const { category, source, by } = classify(txns(store).find((t) => t.id === id)!, bookOf(store)); return [category, source, by].join(" "); };
  const spent = (): number => homeOf(store, TODAY, 6).months.find((m) => m.currency === "CAD")!.months.at(-1)!.spending;
  return { store, line, filed, spent };
}

test("a meal paid by the app out of a card counts once: the app's line says what it was, the card's is money that went into the app", async () => {
  const { store, line, filed, spent } = await book("alipay");
  goBy(RATES());
  line(ALIPAY, "2026-11-20", -12800, "编造的火锅店", { trade: "餐饮美食" });
  // (128 yuan is $25.60; the card asked for a little more, and said it two days later)
  const card = line(CARD, "2026-11-22", -2637, "ALIPAY *INVENTEDHOTPOT SHANGHAI");
  assert.equal(filed(card), "transfer funds alipay");
  assert.equal(spent(), 2560);
  assert.deepEqual([...fundsOf(store)], [[card, "alipay"]]);
});

test("what the app's bill has nothing for stays what it was: another amount, another month, another app, words that name none", async () => {
  const { store, line, spent } = await book("alipay");
  goBy(RATES());
  line(ALIPAY, "2026-11-20", -12800, "编造的火锅店");
  line(CARD, "2026-11-20", -3100, "ALIPAY *INVENTED ONE");
  line(CARD, "2026-11-28", -2560, "ALIPAY *INVENTED TWO");
  line(CARD, "2026-11-20", -2560, "WECHAT PAY INVENTED");
  line(CARD, "2026-11-20", -2560, "INVENTED HOTPOT VANCOUVER BC");
  assert.equal(fundsOf(store).size, 0);
  assert.equal(spent(), 2560 + 3100 + 2560 * 3);
  // with no bill of the app's at all, nothing is asked
  const without = await book();
  goBy(RATES());
  without.line(CARD, "2026-11-20", -2560, "ALIPAY *INVENTED");
  assert.equal(fundsOf(without.store).size, 0);
});

test("each payment there answers for one line, the closest first; money back goes the same way; the smallest have two cents to be off by", async () => {
  const { store, line } = await book("alipay", "wechat");
  goBy(RATES());
  line(WECHAT, "2026-11-20", -240, "编造的地铁"); line(WECHAT, "2026-11-21", -240, "编造的地铁"); line(WECHAT, "2026-11-22", 5000, "编造的店-退款");
  const rides = [line(CARD, "2026-11-20", -50, "WEIXIN*INVENTED METRO"), line(CARD, "2026-11-21", -50, "WEIXIN*INVENTED METRO"), line(CARD, "2026-11-23", -50, "WEIXIN*INVENTED METRO")];
  const back = line(CARD, "2026-11-24", 1000, "TENPAY REFUND INVENTED");
  assert.deepEqual([...fundsOf(store).keys()].sort(), [rides[0], rides[1], back].sort());
});

test("out of an account in the app's own currency: to the cent, and also what is put in from it and taken out to it", async () => {
  const { store, line, filed } = await book("wechat");
  line(WECHAT, "2026-11-20", -12800, "编造的火锅店"); line(WECHAT, "2026-11-19", 20000, "零钱充值", { trade: "账户存取" }); line(WECHAT, "2026-11-18", -50000, "零钱提现", { trade: "账户存取" });
  const paid = line(YUAN, "2026-11-20", -12800, "财付通-编造的火锅店"), put = line(YUAN, "2026-11-19", -20000, "财付通-零钱充值"), took = line(YUAN, "2026-11-18", 50000, "微信零钱提现"), near = line(YUAN, "2026-11-20", -12801, "财付通-另一家");
  assert.deepEqual([paid, put, took].map(filed), ["transfer funds wechat", "transfer funds wechat", "transfer funds wechat"]);
  assert.notEqual(filed(near).split(" ")[1], "funds");
  // (between two currencies with no rates at hand nothing can be said, and nothing is added together either)
  const card = line(CARD, "2026-11-20", -2560, "WECHAT PAY INVENTED");
  assert.equal(fundsOf(store).has(card), false);
  goBy(RATES());
  assert.equal(fundsOf(store).has(card), false, "that payment has answered for the account's own line, to the cent");
});

test("the person's own word stands: a line they filed, and one a rule of theirs files", async () => {
  const { store, line, filed } = await book("alipay");
  goBy(RATES());
  line(ALIPAY, "2026-11-20", -12800, "编造的火锅店");
  const card = line(CARD, "2026-11-20", -2600, "ALIPAY *INVENTED");
  assert.equal(filed(card), "transfer funds alipay");
  assert.ok(store.change(card, { category: "dining" }).ok);
  assert.equal(filed(card).split(" ").slice(0, 2).join(" "), "dining user");
  assert.ok(store.change(card, { category: undefined }).ok);
  assert.ok(store.add("rule", BOOK, { id: idOf(90), text: "ALIPAY", category: "shopping", made: "2026-11-01T00:00:00Z" }).ok);
  assert.equal(filed(card).split(" ").slice(0, 2).join(" "), "shopping rule");
});

test("rates that come while a screen is up change what was worked out before them", async () => {
  const { line, spent, filed } = await book("alipay");
  line(ALIPAY, "2026-11-20", -12800, "编造的火锅店");
  const card = line(CARD, "2026-11-20", -2600, "ALIPAY *INVENTED");
  assert.equal(spent(), 2600);
  goBy(RATES());
  assert.equal(filed(card), "transfer funds alipay");
  assert.equal(spent(), 2560);
});
