/**
 * What friends pay back (paidback.ts; ACC-10): money that came for somebody's part of what the person paid is filed where
 * that is and comes off it, follows it when it is filed again, and goes back to what it was when it is taken back or the
 * line is gone; which lines it can be for, the likeliest first; and when one is offered unasked. Every name, shop and
 * amount here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { transactionsCsv } from "../src/app/export";
import { groupOf, bookOf, txns } from "../src/app/ledger";
import { overviewData, overviewOf } from "../src/app/overview";
import { cameFor, offered, owedFor, paidBack, paidFor, payBack, shareOf } from "../src/app/paidback";
import { ask } from "../src/app/ask";
import { openLedger } from "../src/app/relationships";
import { queued } from "../src/app/sorting";
import { choose, listed, nearTwice, putBack, removeLine, removeNearTwice, removeTwice, shownOf, splitLine, twice } from "../src/app/transactions";
import { unsorted } from "../src/app/unsorted";
import { summarize } from "../src/core/analytics";
import { newId } from "../src/core/ids";
import { fold } from "../src/core/text";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

type Line = [posted: string, amount: number, description: string, more?: Record<string, string>];
async function book(...lines: Line[]): Promise<{ store: Store; id: (words: string) => string; row: (words: string) => NonNullable<ReturnType<typeof shownOf>> }> {
  const store = await openLedger(await testVault(), new MemoryCache()), bank = newId();
  assert.ok(store.add("account", "profile", { id: bank, kind: "chequing", name: "Maple daily", currency: "CAD" }).ok);
  const ids = new Map<string, string>();
  for (const [posted, amount, description, more = {}] of lines) {
    const id = newId();
    ids.set(description, id);
    assert.ok(store.add("txn", groupOf(bank), { id, account: bank, posted, amount, description, ...more }).ok);
  }
  const id = (words: string): string => [...ids].find(([d]) => d.includes(words))![1];
  return { store, id, row: (words) => shownOf(store, id(words))! };
}
const totals = (store: Store) => {
  const data = overviewData(store, { from: "2026-12-01", to: "2026-12-31", asOf: "2026-12-31" }), all = summarize(data.entries, data.kindOf).CAD!;
  return { income: all.income, spending: all.spending, dining: all.byCategory.dining ?? 0 };
};
const DINNER: Line = ["2026-12-03", -20000, "VELVETSPOON MEAL", { category: "dining" }];
const FROM = (who: string, day = "2026-12-05", amount = 5000): Line => [day, amount, `INTERAC E-TRANSFER FROM ${who}`];

test("what three friends send for a dinner comes off it, and is no income", async () => {
  const { store, id, row } = await book(DINNER, FROM("MIRA FERNSBY"), FROM("PIPPIN THISTLE", "2026-12-06"), FROM("ODA BRINDLE", "2026-12-09"));
  assert.deepEqual(totals(store), { income: 15000, spending: 20000, dining: 20000 });
  for (const who of ["MIRA", "PIPPIN", "ODA"]) assert.deepEqual(payBack(store, id(who), id("VELVETSPOON")), { ok: true });
  assert.deepEqual(totals(store), { income: 0, spending: 5000, dining: 5000 });
  assert.deepEqual([row("MIRA").classified.category, row("MIRA").classified.source, row("MIRA").classified.by], ["dining", "back", id("VELVETSPOON")]);
  const share = shareOf(store, row("VELVETSPOON"))!;
  assert.deepEqual([share.back, share.own, share.lines.map((l) => l.txn.posted)], [15000, 5000, ["2026-12-05", "2026-12-06", "2026-12-09"]]);
  assert.equal(paidFor(store, row("ODA"))?.txn.id, id("VELVETSPOON"));
  assert.deepEqual(unsorted(store), [], "nothing of it waits to be filed");
  // in the table of everything it says what it is
  assert.match(transactionsCsv(store, "zh"), /E-TRANSFER FROM MIRA FERNSBY.*50\.00.*外食.*朋友还的/);
});

test("the shop it was for counts it too: what was the person's own, one visit, and each line with its own name", async () => {
  const { store, id, row } = await book(DINNER, ["2026-12-10", -3000, "VELVETSPOON MEAL 0042", { category: "dining" }], FROM("MIRA FERNSBY"), FROM("PIPPIN THISTLE", "2026-12-06"), FROM("ODA BRINDLE", "2026-12-09"));
  for (const who of ["MIRA", "PIPPIN", "ODA"]) payBack(store, id(who), store.list("txn").find((t) => t.description === "VELVETSPOON MEAL")!.id as string);
  const [shop] = overviewOf(store, { month: "2026-12", today: "2026-12-31" }).currencies[0]!.merchants;
  assert.deepEqual([fold(shop!.merchant).includes("VELVETSPOON"), shop!.amount, shop!.lines], [true, 8000, 5]);
  const own = listed(store, { share: { merchant: shop!.merchant, currency: "CAD", month: "2026-12" } });
  assert.deepEqual([own.rows.length, own.spent], [5, 8000], "what a press on it opens adds up to it");
  const asked = (words: string) => { const a = ask(words, store, "2026-12-31"); assert.ok("results" in a, words); return a.results[0]!; };
  assert.equal(asked("这个月外食花了多少").value, 8000);
  assert.equal(asked("这个月外食几次").value, 2);
  assert.equal(asked("这个月外食平均多少").value, 4000);
  assert.ok(asked("这个月外食几次").lines!.some((l) => fold(l.merchant) === "MIRA FERNSBY" && l.amount === 5000), "the money that came is its sender's");
  assert.equal(row("MIRA").classified.merchant, undefined);
});

test("it is filed where the dinner is, whatever that becomes; divided, where most of it is", async () => {
  const { store, id, row } = await book(["2026-12-03", -20000, "QUIET HARBOUR EVENING"], FROM("MIRA FERNSBY"));
  payBack(store, id("MIRA"), id("QUIET"));
  assert.deepEqual([row("MIRA").classified.category, row("MIRA").classified.source], [null, "back"]);
  assert.deepEqual(unsorted(store).map((r) => r.txn.id), [id("QUIET")], "what it was for waits, and not the money that came for it");
  choose(store, id("QUIET"), "entertainment");
  assert.equal(row("MIRA").classified.category, "entertainment");
  assert.ok(splitLine(store, id("QUIET"), [{ category: "gifts", amount: -4000 }, { category: "travel", amount: -16000 }]).ok);
  assert.equal(row("MIRA").classified.category, "travel");
});

test("taken back, filed by hand, or with the dinner gone, it is what it was", async () => {
  const { store, id, row } = await book(DINNER, ["2026-12-05", 5000, "INTERAC E-TRANSFER FROM MIRA FERNSBY", { category: "other-income" }]);
  assert.ok(payBack(store, id("MIRA"), id("VELVETSPOON")).ok);
  assert.deepEqual([txns(store).find((t) => t.id === id("MIRA"))!.category, row("MIRA").classified.category], [undefined, "dining"]);
  assert.ok(payBack(store, id("MIRA"), null, "other-income").ok);
  assert.deepEqual([row("MIRA").txn.back, row("MIRA").classified.category, row("MIRA").classified.source], [undefined, "other-income", "user"]);
  // a category chosen by hand is the newer word
  payBack(store, id("MIRA"), id("VELVETSPOON"));
  choose(store, id("MIRA"), "gifts");
  assert.deepEqual([row("MIRA").txn.back, row("MIRA").classified.category, paidBack(store).size], [undefined, "gifts", 0]);
  // and the dinner taken out leaves the money as any other
  payBack(store, id("MIRA"), id("VELVETSPOON"));
  assert.ok(removeLine(store, id("VELVETSPOON")).ok);
  assert.deepEqual([row("MIRA").classified.category, row("MIRA").classified.source, paidFor(store, row("MIRA")), shareOf(store, row("MIRA"))], [null, "none", undefined, null]);
  assert.equal(unsorted(store).length, 1);
});

test("divided, it pays nothing back; and where two devices said two things of it, the category chosen by hand holds", async () => {
  const { store, id, row } = await book(DINNER, FROM("MIRA FERNSBY"));
  payBack(store, id("MIRA"), id("VELVETSPOON"));
  assert.ok(splitLine(store, id("MIRA"), [{ category: "dining", amount: 2000 }, { category: "transport", amount: 3000 }]).ok);
  assert.deepEqual([row("MIRA").txn.back, paidBack(store).size, totals(store)], [undefined, 0, { income: 0, spending: 15000, dining: 18000 }]);
  assert.deepEqual(payBack(store, id("MIRA"), id("VELVETSPOON")), { ok: false, why: "invalid" });
  assert.ok(splitLine(store, id("MIRA"), null).ok);
  store.change(id("MIRA"), { back: id("VELVETSPOON"), category: "gifts" });
  assert.deepEqual([row("MIRA").classified.category, paidFor(store, row("MIRA")), shareOf(store, row("VELVETSPOON"))], ["gifts", undefined, null]);
});

test("a dinner that two statements hold: the copy that goes leaves what was paid back with the one that stays", async () => {
  for (const words of ["VELVETSPOON MEAL", "VELVETSPOON MEAL VANCOUVER BC"]) {
    const { store, id } = await book(FROM("MIRA FERNSBY"), FROM("ODA BRINDLE")), account = shownOf(store, id("MIRA"))!.account.id;
    // (the second import is the one the money was said to be for)
    const [first, second] = ["2026-12-10", "2026-12-20"].map((day, i) => {
      const importId = newId(), line = newId();
      assert.ok(store.add("import", "profile", { id: importId, account, parser: "csv-1", at: `${day}T12:00:00.000Z`, from: "2026-12-03", to: "2026-12-03", lines: 1, duplicates: 0 }).ok);
      assert.ok(store.add("txn", groupOf(account), { id: line, account, posted: "2026-12-03", amount: -20000, description: i ? words : "VELVETSPOON MEAL", importId }).ok);
      return line;
    });
    for (const who of ["MIRA", "ODA"]) assert.ok(payBack(store, id(who), second!).ok);
    const exact = words === "VELVETSPOON MEAL", copies = exact ? twice(store) : nearTwice(store);
    // (word for word the same, the earlier import stays; in other words, the one the person had to do with)
    assert.deepEqual(copies.map((c) => c.txn.id), [exact ? second : first]);
    const gone = (exact ? removeTwice : removeNearTwice)(store, copies.map((c) => c.txn.id));
    assert.ok(gone.ok);
    const stays = shownOf(store, exact ? first! : second!)!;
    assert.deepEqual([shareOf(store, stays)?.back, shareOf(store, stays)?.own], [10000, 10000], words);
    // and with the copy put back, it is still said of one of them
    assert.ok(putBack(store, gone.removed, gone.records).ok);
    assert.equal([...paidBack(store).values()].flat().length, 2);
  }
});

test("only money that came pays back, and only what was paid is paid back", async () => {
  const { store, id } = await book(DINNER, FROM("MIRA FERNSBY"), ["2026-12-04", -3000, "DUSKFOG COFFEE"]);
  assert.deepEqual(payBack(store, id("DUSKFOG"), id("VELVETSPOON")), { ok: false, why: "invalid" });
  assert.deepEqual(payBack(store, id("MIRA"), id("MIRA")), { ok: false, why: "invalid" });
  assert.deepEqual(payBack(store, id("MIRA"), newId()), { ok: false, why: "unknown" });
  assert.deepEqual(payBack(store, newId(), id("VELVETSPOON")), { ok: false, why: "unknown" });
  // (a link another device wrote that leads to money that came, or to nothing, files nothing)
  store.change(id("MIRA"), { back: id("MIRA") });
  assert.deepEqual([shownOf(store, id("MIRA"))!.classified.category, paidFor(store, shownOf(store, id("MIRA"))!)], [null, undefined]);
  // (nor do two payments that name each other go round and round)
  store.change(id("DUSKFOG"), { back: id("VELVETSPOON") });
  store.change(id("VELVETSPOON"), { back: id("DUSKFOG"), category: undefined });
  assert.ok(["DUSKFOG", "VELVETSPOON"].every((words) => shownOf(store, id(words))!.classified.source !== "back"));
});

test("the line the money is an even part of comes first, and is offered unasked; money that is nobody's part is not", async () => {
  const { store, id, row } = await book(
    DINNER, ["2026-12-04", -6210, "SPROUTLAMP GROCER", { category: "groceries" }], ["2026-12-04", -5000, "MONTHLY TRANSIT", { category: "transport" }], ["2026-12-01", -175000, "MOONBURROW RENT", { category: "housing" }], ["2026-10-01", -20000, "OLD SUPPER", { category: "dining" }], ["2026-12-20", -20000, "LATER SUPPER", { category: "dining" }],
    FROM("MIRA FERNSBY"), FROM("ODA BRINDLE", "2026-12-02", 87500), FROM("PIPPIN THISTLE", "2026-12-06", 1234), ["2026-12-15", 245000, "CLOUDPEBBLE PAY", { category: "pay" }], ["2026-12-16", 5000, "VELVETSPOON REFUND"],
  );
  const first = owedFor(store, row("MIRA"));
  assert.deepEqual([first[0]!.row.txn.id, first[0]!.ways, first[0]!.left], [id("VELVETSPOON"), 4, 20000]);
  assert.ok(!first.some((o) => [id("LATER"), id("OLD")].includes(o.row.txn.id)), "weeks after it, or more than two months before, it is none");
  assert.deepEqual(offered(store, row("MIRA")).map((o) => o.row.txn.id).slice(0, 2), [id("VELVETSPOON"), id("MONTHLY")]);
  // (half of the rent, from whoever shares the home)
  assert.deepEqual(offered(store, row("ODA")).map((o) => [o.row.txn.id, o.ways]), [[id("MOONBURROW"), 2]]);
  // an odd sum is offered for nothing, and can still be said to be for something
  assert.deepEqual(offered(store, row("PIPPIN")), []);
  assert.ok(owedFor(store, row("PIPPIN")).length >= 4);
  // what no friend sent is not asked about: pay, and what a shop gave back
  for (const words of ["CLOUDPEBBLE", "REFUND"]) assert.deepEqual(offered(store, row(words)), [], words);
  assert.deepEqual(owedFor(store, row("VELVETSPOON")), []);
});

test("once one has paid, the next with the same sum is for the same; and no more comes off a line than was paid", async () => {
  const { store, id, row } = await book(["2026-12-03", -19345, "VELVETSPOON MEAL", { category: "dining" }], FROM("MIRA FERNSBY", "2026-12-04", 4900), FROM("ODA BRINDLE", "2026-12-07", 4900), FROM("PIPPIN THISTLE", "2026-12-08", 15000));
  payBack(store, id("MIRA"), id("VELVETSPOON"));
  const [next] = offered(store, row("ODA"));
  assert.deepEqual([next?.row.txn.id, next?.left], [id("VELVETSPOON"), 14445]);
  payBack(store, id("ODA"), id("VELVETSPOON"));
  assert.deepEqual(owedFor(store, row("PIPPIN")), [], "more than is left of it");
  assert.deepEqual(queued(store).map((w) => w.row.txn.id), [id("PIPPIN")]);
});

test("from the dinner: the money that can be for it, without what is for another line", async () => {
  const { store, id, row } = await book(DINNER, ["2026-12-03", -10000, "MOONMIRROR CINEMA", { category: "entertainment" }], FROM("MIRA FERNSBY"), FROM("ODA BRINDLE", "2026-12-06"), FROM("PIPPIN THISTLE", "2026-12-08", 2310), ["2026-12-15", 15000, "CLOUDPEBBLE PAY", { category: "pay" }], ["2026-12-09", 410, "INTEREST PAID"]);
  payBack(store, id("ODA"), id("MOONMIRROR"));
  assert.deepEqual(cameFor(store, row("VELVETSPOON")).map((r) => r.txn.id), [id("MIRA"), id("PIPPIN")]);
  assert.deepEqual(cameFor(store, row("MIRA")), []);
  assert.ok(bookOf(store).paidFor!(id("VELVETSPOON"))?.category === "dining" && bookOf(store).paidFor!(id("MIRA")) === undefined);
});
