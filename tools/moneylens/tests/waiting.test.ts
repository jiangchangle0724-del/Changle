/**
 * What is still to come back (paidback.ts; ACC-11): the person says how much of a payment others owe, and what comes
 * takes itself off it: what friends send, and what its own shop gives back. What is waited for is asked about first in
 * the quick sort, found on the home, and answered by Ask. Every name, shop and amount here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ask, ideasOf } from "../src/app/ask";
import { fillDemo } from "../src/app/demo";
import { homeOf } from "../src/app/home";
import { insightsOf, visibleInsights } from "../src/app/insights";
import { groupOf } from "../src/app/ledger";
import { cameFor, offered, othersOwe, payBack, PEOPLE, sharedBy, stillOut, waitFor, waiting } from "../src/app/paidback";
import { goBy } from "../src/app/onemoney";
import { queryIndex } from "../src/app/query";
import { openLedger } from "../src/app/relationships";
import { nearTwice, shownOf } from "../src/app/transactions";
import { newId } from "../src/core/ids";
import { RateTable } from "../src/core/rates";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const TODAY = "2026-12-31";
type Line = [posted: string, amount: number, description: string, more?: Record<string, string | number>];
async function book(...lines: Line[]): Promise<{ store: Store; id: (words: string) => string; row: (words: string) => NonNullable<ReturnType<typeof shownOf>>; put: (...lines: Line[]) => void }> {
  const store = await openLedger(await testVault(), new MemoryCache()), bank = newId(), ids = new Map<string, string>();
  assert.ok(store.add("account", "profile", { id: bank, kind: "chequing", name: "Maple daily", currency: "CAD" }).ok);
  const put = (...more: Line[]): void => {
    for (const [posted, amount, description, rest = {}] of more) {
      const id = newId();
      ids.set(description, id);
      assert.ok(store.add("txn", groupOf(bank), { id, account: bank, posted, amount, description, ...rest }).ok);
    }
  };
  put(...lines);
  const id = (words: string): string => [...ids].find(([d]) => d.includes(words))![1];
  return { store, id, row: (words) => shownOf(store, id(words))!, put };
}
const DINNER: Line = ["2026-12-03", -20000, "VELVETSPOON MEAL", { category: "dining" }];
const FROM = (who: string, day: string, amount: number): Line => [day, amount, `INTERAC E-TRANSFER FROM ${who}`];
const left = (store: Store): number[] => stillOut(store).map((w) => w.left);

test("shared by so many, to the cent, and read back from what is owed", () => {
  assert.deepEqual([2, 3, 4, 6].map((n) => othersOwe(20000, n)), [10000, 13334, 15000, 16665]);
  for (const cost of [1999, 7120, 19345, 20000, 123457]) for (let n = 2; n <= PEOPLE; n++)
    assert.equal(sharedBy({ txn: { id: "x", account: "a", posted: TODAY, amount: -cost, description: "", owed: othersOwe(cost, n) } as never }), n, `${cost} by ${n}`);
  for (const owed of [undefined, 20000, 8000]) assert.equal(sharedBy({ txn: { amount: -20000, owed } as never }), 0);
});

test("four at a table: what comes takes itself off what is waited for, until it is all there", async () => {
  const { store, id, row, put } = await book(DINNER);
  assert.ok(waitFor(store, id("VELVETSPOON"), othersOwe(20000, 4)).ok);
  assert.deepEqual(left(store), [15000]);
  put(FROM("MIRA FERNSBY", "2026-12-05", 5000), FROM("ODA BRINDLE", "2026-12-20", 4800), FROM("PIPPIN THISTLE", "2026-12-28", 5000));
  assert.deepEqual(left(store), [15000], "nothing is taken for paid back by itself");
  // each is asked about, with this first and by itself: even the one that rounded it down
  for (const [who, before] of [["MIRA", 15000], ["ODA", 10000], ["PIPPIN", 5200]] as const) {
    assert.deepEqual(offered(store, row(who)).map((o) => [o.row.txn.id, o.waited]), [[id("VELVETSPOON"), before]], who);
    assert.ok(payBack(store, id(who), id("VELVETSPOON")).ok);
  }
  // (two dollars short of it is all of it)
  const done = waiting(store).get(id("VELVETSPOON"))!;
  assert.deepEqual([done.owed, done.came, done.left, left(store)], [15000, 14800, 0, []]);
  // taken back, it is waited for again
  payBack(store, id("PIPPIN"), null);
  assert.deepEqual(left(store), [5200]);
  assert.ok(waitFor(store, id("VELVETSPOON"), null).ok);
  assert.deepEqual([left(store), row("VELVETSPOON").txn.owed], [[], undefined]);
});

test("a return: its own shop's money, to the cent, is known without being asked about; another sum, or another shop's, is not it", async () => {
  const { store, id, put } = await book(["2026-12-03", -6120, "DUSKLOOM OUTFITTERS", { category: "shopping" }], ["2026-12-01", -6120, "DUSKLOOM OUTFITTERS 0042", { category: "shopping" }]);
  for (const words of ["DUSKLOOM OUTFITTERS", "0042"]) assert.ok(waitFor(store, id(words), 6120).ok);
  put(["2026-12-10", 2000, "DUSKLOOM OUTFITTERS REFUND A", { category: "shopping" }], ["2026-12-11", 6120, "PEBBLEWICK HOME", { category: "shopping" }], ["2026-11-20", 6120, "DUSKLOOM OUTFITTERS EARLIER", { category: "shopping" }]);
  assert.deepEqual(left(store), [6120, 6120]);
  put(["2026-12-12", 6120, "DUSKLOOM OUTFITTERS", { category: "shopping" }]);
  // (one refund is for one of them: the one bought first)
  assert.deepEqual([...waiting(store).values()].map((w) => [w.row.txn.posted, w.left, w.shop?.txn.posted]), [["2026-12-01", 0, "2026-12-12"], ["2026-12-03", 6120, undefined]]);
});

test("what work pays for: a sum that fits is asked about whoever sent it, months later too; pay that does not fit is not", async () => {
  const { store, id, row, put } = await book(["2026-09-03", -42000, "MOONMOTH FARES", { category: "travel" }]);
  assert.ok(waitFor(store, id("MOONMOTH"), 38000).ok);
  assert.equal(sharedBy(row("MOONMOTH")), 0);
  put(["2026-12-15", 38000, "CLOUDPEBBLE EXPENSES"], ["2026-12-15", 245000, "CLOUDPEBBLE PAY", { category: "pay" }], ["2026-12-16", 12000, "SOMETHING ELSE"]);
  assert.deepEqual(offered(store, row("EXPENSES")).map((o) => [o.row.txn.id, o.waited]), [[id("MOONMOTH"), 38000]]);
  assert.deepEqual([offered(store, row("SOMETHING")), offered(store, row("CLOUDPEBBLE PAY"))], [[], []]);
  assert.deepEqual(cameFor(store, row("MOONMOTH")).map((r) => r.txn.id), [id("EXPENSES"), id("SOMETHING")], "what fits first, and pay not at all");
  assert.ok(payBack(store, id("EXPENSES"), id("MOONMOTH")).ok);
  assert.deepEqual(left(store), []);
});

test("only of a payment, and no more than it was; and what makes no sense is not waited for", async () => {
  const { store, id } = await book(DINNER, FROM("MIRA FERNSBY", "2026-12-05", 5000));
  for (const owed of [0, -1, 20001, 1.5, NaN]) assert.deepEqual(waitFor(store, id("VELVETSPOON"), owed), { ok: false, why: "invalid" }, String(owed));
  assert.deepEqual(waitFor(store, id("MIRA"), 5000), { ok: false, why: "invalid" });
  assert.deepEqual(waitFor(store, newId(), 5000), { ok: false, why: "unknown" });
  for (const owed of ["all", -5, 99999999]) {
    store.change(id("VELVETSPOON"), { owed });
    assert.deepEqual(left(store), owed === 99999999 ? [20000] : [], "another device's word, as far as it can be true");
  }
});

test("the home says it, before what is only good to know and whatever the month; put away, it stays away till the next", async () => {
  const { store, id, put } = await book(DINNER);
  const found = () => visibleInsights(store, insightsOf(store, TODAY)).visible;
  assert.deepEqual([found().length, homeOf(store, TODAY, 6).active], [0, false]);
  waitFor(store, id("VELVETSPOON"), 15000);
  const [one] = found();
  assert.ok(one?.kind === "waiting" && homeOf(store, TODAY, 6).active);
  assert.deepEqual([one.amount, one.n, one.day, one.currency], [15000, 1, "2026-12-03", "CAD"]);
  put(["2026-11-30", -9000, "MOONMIRROR CINEMA"]);
  waitFor(store, id("MOONMIRROR"), 4500);
  const [both] = found();
  assert.ok(both?.kind === "waiting");
  assert.deepEqual([both.amount, both.n, both.day, found().length], [19500, 2, "2026-11-30", 1], "one of them speaks for all");
  const full = await openLedger(await testVault(), new MemoryCache());
  fillDemo(full, TODAY);
  const some = [...full.list("txn")].find((t) => t.description === "绒勺小馆 VELVETSPOON MEAL" && (t.posted as string) >= "2026-12-01")!;
  waitFor(full, some.id as string, othersOwe(-(some.amount as number), 2));
  assert.equal(visibleInsights(full, insightsOf(full, TODAY)).visible[0]!.kind, "waiting");
});

test("Ask says who still owes, in the words people use, and never takes it for what the person owes", async () => {
  const { store, id } = await book(DINNER, ["2026-11-30", -9000, "MOONMIRROR CINEMA", { category: "entertainment" }]);
  const questions = ["谁还没还我钱", "还有多少钱没还我？", "朋友欠我多少", "谁欠我钱", "还有哪些钱没回来", "退款到了吗", "报销的钱到了吗", "who still owes me money?", "how much am I owed", "did my refund arrive?", "what am I still waiting for"];
  for (const q of questions) {
    const a = ask(q, store, TODAY);
    assert.deepEqual(a.status === "told" && a.told, { about: "waiting", totals: [] }, q);
  }
  assert.ok(!ideasOf(store, TODAY).some((i) => i.idea === "waiting"));
  waitFor(store, id("VELVETSPOON"), 15000);
  waitFor(store, id("MOONMIRROR"), 4500);
  for (const q of questions) {
    const a = ask(q, store, TODAY);
    assert.ok(a.status === "told" && a.told.about === "waiting", q);
    assert.deepEqual(a.told.totals.map((x) => [x.currency, x.left, x.lines.map((l) => [l.id, l.amount])]), [["CAD", 19500, [[id("MOONMIRROR"), -4500], [id("VELVETSPOON"), -15000]]]], q);
  }
  assert.equal(ideasOf(store, TODAY)[0]!.idea, "waiting");
  for (const q of ["我欠多少钱", "how much do I owe", "我还欠信用卡多少钱"]) {
    const a = ask(q, store, TODAY);
    assert.ok(a.status === "told" && a.told.about === "owe", q);
  }
});

test("paid in yuan and paid back in dollars: told in one currency as soon as its rates are there", async () => {
  const { store, id, row, put } = await book(), wallet = newId(), dinner = newId();
  assert.ok(store.add("account", "profile", { id: wallet, kind: "chequing", name: "Pebble wallet", currency: "CNY" }).ok);
  assert.ok(store.add("txn", groupOf(wallet), { id: dinner, account: wallet, posted: "2026-12-03", amount: -20000, description: "竹灯汤面", category: "dining" }).ok);
  put(FROM("MIRA FERNSBY", "2026-12-05", 2000));
  waitFor(store, dinner, othersOwe(20000, 2));
  try {
    assert.deepEqual([left(store), offered(store, row("MIRA"))], [[10000], []], "with no rates, each currency by itself");
    goBy(new RateTable([{ year: 2026, days: ["12-02"], rates: { CNY: [0.2] } }]));
    assert.deepEqual(left(store), [2000]);
    const mira = queryIndex(store).rows.find((r) => r.txn.id === id("MIRA"))!;
    assert.deepEqual(offered(store, mira).map((o) => [o.row.txn.id, o.waited]), [[dinner, 2000]]);
    assert.ok(payBack(store, id("MIRA"), dinner).ok);
    assert.deepEqual([left(store), waiting(store).get(dinner)?.came], [[], 2000]);
  } finally { goBy(null); }
});

test("of two copies, the one that is waited for stays", async () => {
  const { store } = await book(), account = store.list("account")[0]!.id as string;
  const ids = ["2026-12-10", "2026-12-20"].map((day, i) => {
    const importId = newId(), line = newId();
    assert.ok(store.add("import", "profile", { id: importId, account, parser: "csv-1", at: `${day}T12:00:00.000Z`, from: "2026-12-03", to: "2026-12-03", lines: 1, duplicates: 0 }).ok);
    assert.ok(store.add("txn", groupOf(account), { id: line, account, posted: "2026-12-03", amount: -20000, description: i ? "VELVETSPOON MEAL VANCOUVER BC" : "VELVETSPOON MEAL", importId }).ok);
    return line;
  });
  waitFor(store, ids[1]!, 15000);
  assert.deepEqual(nearTwice(store).map((c) => [c.txn.id, c.keeps.id]), [[ids[0], ids[1]]]);
});
