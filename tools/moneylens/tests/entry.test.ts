/** A line written down by hand (src/app/entry.ts): cash and its accounts, and what each is filed under. Invented records only (SEC-12). */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { netWorth } from "../src/app/balances";
import { cashIn, enter, enteredBefore, guessedFor, takeOut } from "../src/app/entry";
import { goalAccounts } from "../src/app/goals";
import { homeOf } from "../src/app/home";
import { accounts, BOOK, bookOf, groupOf, txns } from "../src/app/ledger";
import { goBy } from "../src/app/onemoney";
import { reachOf } from "../src/app/reach";
import { statementsDue } from "../src/app/statements";
import { joinable } from "../src/app/transactions";
import { whose } from "../src/app/whose";
import { classify } from "../src/core/classify";
import type { ParsedStatement } from "../src/core/model";
import { RateTable } from "../src/core/rates";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const BANK = idOf(1), TODAY = "2026-11-20";
afterEach(() => goBy(null));
async function book(bank = true) {
  const store = await Store.open(await testVault(), new MemoryCache());
  if (bank) assert.ok(store.add("account", BOOK, { id: BANK, currency: "CAD", kind: "chequing", name: "Invented chequing" }).ok);
  return store;
}
const line = (fields: object) => ({ posted: TODAY, amount: -2500, description: "INVENTED STALL", ...fields });

test("the first thing paid in cash makes the account for it, in its currency; the next one goes into the same", async () => {
  const store = await book();
  const first = enter(store, line({ by: { cash: "CAD" } }) as never, "现金", TODAY);
  assert.ok(first.ok && first.made === first.account);
  assert.deepEqual(accounts(store).filter((a) => a.wallet).map(({ name, currency, kind, wallet }) => ({ name, currency, kind, wallet })), [{ name: "现金", currency: "CAD", kind: "chequing", wallet: "cash" }]);
  const second = enter(store, line({ by: { cash: "CAD" }, amount: -300 }) as never, "现金", TODAY);
  assert.ok(second.ok && second.account === first.account && second.made === undefined);
  const yuan = enter(store, line({ by: { cash: "CNY" }, amount: -12800 }) as never, "人民币现金", TODAY);
  assert.ok(yuan.ok && yuan.made && yuan.account !== first.account);
  assert.equal(cashIn(store, "CNY")?.name, "人民币现金");
  assert.equal(txns(store).length, 3);
});

test("a name that is taken gets a number, and nothing is left behind when the line cannot be kept", async () => {
  const store = await book();
  assert.ok(store.change(BANK, { name: "现金" }).ok);
  const refused = enter(store, line({ by: { cash: "CAD" }, amount: 0 }) as never, "现金", TODAY);
  assert.deepEqual(refused, { ok: false, why: "invalid" });
  assert.equal(accounts(store).length, 1, "no empty account");
  for (const cash of ["cad", "", "CADX"]) assert.equal(enter(store, line({ by: { cash } }) as never, "现金", TODAY).ok, false);
  assert.ok(enter(store, line({ by: { cash: "CAD" } }) as never, "现金", TODAY).ok);
  assert.equal(cashIn(store, "CAD")?.name, "现金 2");
  assert.equal(enter(store, line({ by: { cash: "CAD" }, posted: "2026-11-21" }) as never, "现金", TODAY).ok, false, "not tomorrow's");
  assert.equal(enter(store, line({ by: { account: idOf(9) } }) as never, "现金", TODAY).ok, false, "no such account");
});

test("taking a line back takes the account made for it too, unless something else is in it by then", async () => {
  const store = await book();
  const only = enter(store, line({ by: { cash: "CAD" } }) as never, "Cash", TODAY);
  assert.ok(only.ok && takeOut(store, only));
  assert.equal(accounts(store).length, 1);
  const first = enter(store, line({ by: { cash: "CAD" } }) as never, "Cash", TODAY);
  assert.ok(first.ok && enter(store, line({ by: { cash: "CAD" } }) as never, "Cash", TODAY).ok);
  assert.ok(takeOut(store, first));
  assert.equal(accounts(store).length, 2);
  assert.equal(txns(store).length, 1);
});

test("what was written down before is offered again, each once and the latest first, with how it was paid", async () => {
  const store = await book();
  const put = (fields: object) => assert.ok(enter(store, line(fields) as never, "Cash", TODAY).ok);
  put({ by: { cash: "CAD" }, posted: "2026-11-01", description: "Haircut", amount: -3000 });
  put({ by: { cash: "CNY" }, posted: "2026-11-10", description: "菜场", amount: -4000, category: "groceries" });
  put({ by: { cash: "CAD" }, posted: "2026-11-12", description: "haircut", amount: -3500 });
  put({ by: { account: BANK }, posted: "2026-11-13", description: "Haircut", amount: 500 });
  // (a line of a statement was not written down by hand)
  assert.ok(store.add("txn", groupOf(BANK), { id: idOf(70), account: BANK, posted: "2026-11-14", amount: -100, description: "INVENTED SHOP", importId: idOf(71) } as unknown as Value).ok);
  assert.deepEqual(enteredBefore(store, 4), [
    { description: "Haircut", amount: 500, currency: "CAD", by: { account: BANK }, category: null },
    { description: "haircut", amount: -3500, currency: "CAD", by: { cash: "CAD" }, category: null },
    { description: "菜场", amount: -4000, currency: "CNY", by: { cash: "CNY" }, category: "groceries" },
  ]);
  assert.equal(enteredBefore(store, 1).length, 1);
});

test("words say what it is filed under: at once when any line with them is, or as the quick sort would offer it", async () => {
  const store = await book();
  assert.deepEqual(guessedFor(store, "Tim Hortons", -1, TODAY), { category: "dining", sure: true });
  assert.deepEqual(guessedFor(store, "海底捞火锅", -1, TODAY), { category: "dining", sure: true });
  assert.deepEqual(guessedFor(store, "invented sushi", -1, TODAY), { category: "dining", sure: true });
  assert.deepEqual(guessedFor(store, "invented bakery", -1, TODAY), { category: "dining", sure: false });
  assert.equal(guessedFor(store, "理发", -1, TODAY), null);
  assert.equal(guessedFor(store, "  ", -1, TODAY), null);
  // (told once, offered the next time)
  assert.ok(enter(store, line({ by: { cash: "CAD" }, description: "理发", category: "health" }) as never, "现金", TODAY).ok);
  assert.deepEqual(guessedFor(store, "理发", -1, TODAY), { category: "health", sure: false });
});

test("cash is spent like any money, holds nothing back, and is no part of what the person has until they say how much there is", async () => {
  const store = await book();
  const put = (id: number, posted: string, amount: number, description: string) => assert.ok(store.add("txn", groupOf(BANK), { id: idOf(id), account: BANK, posted, amount, description, importId: idOf(99) } as unknown as Value).ok);
  put(50, "2026-11-19", -1000, "INVENTED SHOP");
  assert.ok(store.change(BANK, { balance: { amount: 50000, on: TODAY } }).ok);
  assert.ok(enter(store, line({ by: { cash: "CAD" }, posted: "2026-11-02", description: "菜场" }) as never, "Cash", TODAY).ok);
  const cash = cashIn(store, "CAD")!, home = homeOf(store, TODAY, 6);
  assert.equal(home.months[0]!.months.at(-1)!.spending, 3500);
  assert.equal(home.accounts.find((a) => a.id === cash.id)?.wallet, "cash");
  assert.deepEqual([home.accounts.find((a) => a.id === cash.id)?.balance, home.accounts.find((a) => a.id === cash.id)?.spent], [null, 2500]);
  assert.equal(netWorth(store, TODAY).totals[0]!.today, 50000, "the rest is a whole without it");
  const reach = reachOf(store, TODAY).get(cash.id)!;
  assert.deepEqual([reach.to, reach.seen, reach.spending], [TODAY, TODAY, false]);
  assert.deepEqual(statementsDue(store, "2027-02-20").map((s) => s.account).includes(cash.id), false, "nobody sends a statement of it");
  assert.deepEqual(goalAccounts(store).map((a) => a.id), [BANK]);
  assert.deepEqual(joinable(store, cash.id), [], "never put into a bank account");
  assert.ok(store.change(cash.id, { balance: { amount: 8000, on: TODAY } }).ok);
  assert.equal(netWorth(store, TODAY).totals[0]!.today, 58000);
});

test("once cash is kept track of, money from a machine goes to it and is not spent twice", async () => {
  const store = await book();
  for (const [i, description] of ["ATM WITHDRAWAL 1234 INVENTED ST", "ABM Cash Withdrawal", "RETRAIT GUICHET INVENTE", "CASH WITHDRAWAL"].entries()) {
    assert.ok(store.add("txn", groupOf(BANK), { id: idOf(60 + i), account: BANK, posted: TODAY, amount: -10000, description, importId: idOf(99) } as unknown as Value).ok);
  }
  const filed = (): (string | null)[] => txns(store).filter((l) => l.account === BANK).map((l) => classify(l, bookOf(store)).category);
  assert.deepEqual(filed(), [null, null, null, null], "as before: the person says what it went on");
  assert.ok(enter(store, line({ by: { cash: "CAD" } }) as never, "Cash", TODAY).ok);
  assert.deepEqual(filed(), ["transfer", "transfer", "transfer", "transfer"]);
  assert.equal(bookOf(store).cash, true);
});

test("a bank's file is never taken for cash's or a payment app's, and an app's own goes to its account", async () => {
  const store = await book(false);
  assert.ok(enter(store, line({ by: { cash: "CAD" } }) as never, "Cash", TODAY).ok);
  const statement = (account: object): ParsedStatement => ({ parser: "csv", account: { currency: "CAD", ...account }, lines: [], warnings: [], skipped: 0 }) as unknown as ParsedStatement;
  assert.equal(whose(store, statement({ kind: "chequing" })).to, "new");
  const first = whose(store, statement({ kind: "chequing", currency: "CNY", wallet: "alipay" }));
  assert.ok(first.to === "new" && first.account.wallet === "alipay" && first.account.name === "Alipay");
  assert.ok(store.add("account", BOOK, { id: idOf(30), currency: "CNY", kind: "chequing", name: "支付宝", wallet: "alipay" }).ok);
  const next = whose(store, statement({ kind: "chequing", currency: "CNY", wallet: "alipay" }));
  assert.ok(next.to === "existing" && next.account.id === idOf(30));
  assert.equal(whose(store, statement({ kind: "chequing", currency: "CNY", wallet: "wechat" })).to, "new");
});

test("a cash line in another currency is part of what the month came to", async () => {
  const store = await book();
  goBy(new RateTable([{ year: 2026, days: ["01-02", "11-02"], rates: { CNY: [0.25, 0.2] } }]));
  assert.ok(enter(store, line({ by: { cash: "CNY" }, amount: -12800, description: "火锅" }) as never, "人民币现金", TODAY).ok);
  const home = homeOf(store, TODAY, 6);
  assert.deepEqual(home.months.map((m) => [m.currency, m.months.at(-1)!.spending]), [["CAD", 2560]]);
  assert.equal(home.mixed, true);
});
