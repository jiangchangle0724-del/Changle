/**
 * A payment to a credit card, told of by the account it left (src/app/cardpaid.ts; Steve, 1 January 2027): found on the
 * card, it does not count a second time; not there, the person is told and says what it was; and for somebody who
 * imports no card it is what was spent. Every statement here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cardPaid, unfoundPaid } from "../src/app/cardpaid";
import { preview, save } from "../src/app/incoming";
import { readFile } from "../src/app/importing";
import { accounts, bookOf, txns } from "../src/app/ledger";
import { pairSavedMoves } from "../src/app/moves";
import { overviewOf } from "../src/app/overview";
import { ledgerTotals, queryIndex, queryLines } from "../src/app/query";
import { ask } from "../src/app/ask";
import { researchMonths } from "../src/app/research";
import { choose, chooseAndLearn, sayPaid, setUnpaired, shownOf, takeBack } from "../src/app/transactions";
import { offeredFor, usualOf } from "../src/app/usual";
import { CARD_BILL, CARD_PAYMENT, CATEGORIES } from "../src/core/classify";
import type { AccountKind } from "../src/core/model";
import { SPENDING } from "../src/server/research-schema";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const TODAY = "2026-12-20";
const open = async (): Promise<Store> => Store.open(await testVault(), new MemoryCache());

/** A statement of `lines` ("day,words,amount") saved on `at` into the account of that name, made where there is none yet; then the moves looked for, as the import page does. */
function bring(store: Store, name: string, kind: AccountKind, lines: readonly string[], at = TODAY): void {
  const held = accounts(store).find((a) => a.name === name), hints = { kind, currency: "CAD", today: TODAY };
  const read = readFile(bytesOf(["Date,Description,Amount", ...lines].join("\n")), hints);
  assert.ok(read.is === "read", name);
  const statement = read.statements[0]!;
  const saved = save(store, preview(store, statement, held?.id ?? ""), { account: held?.id ?? { name, kind } } as never, new Date(`${at}T20:00:00Z`));
  assert.ok(saved.ok, `${name}: ${saved.ok ? "" : saved.why}`);
  pairSavedMoves(store);
}
const BANK = ["2026-09-20,MASTERCARD PAYMENT 7788,-400.00", "2026-10-01,PAYROLL MAPLE CO,3000.00", "2026-10-04,CAFE LUNA,-6.50", "2026-10-20,MASTERCARD PAYMENT 7788,-500.00", "2026-11-20,MASTERCARD PAYMENT 7788,-620.00", "2026-12-02,CAFE LUNA,-7.00"];
const CARD = ["2026-10-02,SAVE ON FOODS #987,-120.00", "2026-10-22,PAYMENT - THANK YOU,500.00", "2026-11-03,SAVE ON FOODS #987,-80.00", "2026-11-23,PAYMENT - THANK YOU,620.00", "2026-12-15,SAVE ON FOODS #987,-10.00"];

const line = (store: Store, day: string, words = "") => queryIndex(store).rows.find((r) => r.txn.posted === day && r.txn.description.includes(words))!;
const spent = (store: Store, month: string): number => overviewOf(store, { month, today: TODAY }).currencies[0]!.totals.spending;
const paid = (store: Store, day: string, words = "PAYMENT") => { const row = line(store, day, words); return [row.classified.category, cardPaid(store, row, TODAY)]; };

test("with no card here, a payment to one is what was spent: by the bank's words, and by the person's", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-12-05,BILL PAY HARBOUR FINANCIAL,-90.00"]);
  assert.deepEqual(paid(store, "2026-10-20"), [CARD_BILL, { is: "no-card" }]);
  assert.deepEqual([spent(store, "2026-10"), spent(store, "2026-11")], [50650, 62000]);
  // the person files one as a payment to a card: it goes on counting, and says why
  const { txn } = line(store, "2026-12-05");
  assert.ok(chooseAndLearn(store, txn.id, CARD_PAYMENT).ok);
  assert.deepEqual(paid(store, "2026-12-05", "HARBOUR"), [CARD_BILL, { is: "no-card" }]);
  assert.equal(spent(store, "2026-12"), 9700);
  // found by the one name it has, and by what was asked; it is nobody's shop
  assert.equal(queryLines(store, { search: "还信用卡", today: TODAY, copies: [], near: [] }).rows.length, 4);
  assert.ok(!overviewOf(store, { month: "2026-10", today: TODAY }).currencies[0]!.merchants.some((m) => /mastercard/i.test(m.merchant)));
});

test("the card's statement comes: what matches stops counting, what was before its first line goes on", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", BANK);
  bring(store, "Card 7788", "credit", CARD);
  assert.deepEqual(paid(store, "2026-10-20"), [CARD_PAYMENT, { is: "found", card: "Card 7788", day: "2026-10-22" }]);
  assert.deepEqual(paid(store, "2026-11-20"), [CARD_PAYMENT, { is: "found", card: "Card 7788", day: "2026-11-23" }]);
  // (what it paid for is in no statement here)
  assert.deepEqual(paid(store, "2026-09-20"), [CARD_BILL, { is: "before", from: "2026-10-02" }]);
  assert.deepEqual([spent(store, "2026-09"), spent(store, "2026-10"), spent(store, "2026-11")], [40000, 12650, 8000]);
  assert.deepEqual(unfoundPaid(store, TODAY), []);
});

test("one that the card may still tell of is waited for; an old one is not", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-12-14,MASTERCARD PAYMENT 7788,-77.00"]);
  bring(store, "Card 7788", "credit", CARD, "2026-12-15");
  assert.deepEqual(paid(store, "2026-12-14"), [CARD_PAYMENT, { is: "wait", card: "Card 7788", to: "2026-12-15" }]);
  assert.deepEqual(unfoundPaid(store, TODAY), []);
  assert.equal(cardPaid(store, line(store, "2026-12-14"), "2027-04-01")!.is, "none");
  // it comes, and the two are one payment
  bring(store, "Card 7788", "credit", ["2026-12-16,PAYMENT - THANK YOU,77.00"]);
  assert.equal((paid(store, "2026-12-14")[1] as { is: string }).is, "found");
});

test("no card here got it: asked about once for each way it is worded; said to be spent it counts, with those worded like it, until that card is here", async () => {
  const store = await open();
  const other = ["2026-10-09,VISA PAYMENT 1122,-250.00", "2026-11-09,VISA PAYMENT 1122,-260.00"];
  bring(store, "Chequing", "chequing", [...BANK, ...other]);
  bring(store, "Card 7788", "credit", CARD);
  assert.deepEqual(paid(store, "2026-11-09", "VISA"), [CARD_PAYMENT, { is: "none" }]);
  const [asked, ...more] = unfoundPaid(store, TODAY);
  assert.deepEqual([asked!.row.txn.posted, asked!.more, more.length], ["2026-11-09", 1, 0]);
  assert.equal(spent(store, "2026-11"), 8000);
  const said = sayPaid(store, asked!.row.txn.id, true);
  assert.ok(said.ok && said.learned);
  assert.deepEqual([said.learned.rule.account, said.learned.rule.direction, said.learned.rule.category], [asked!.row.account.id, "out", CARD_BILL]);
  assert.deepEqual([paid(store, "2026-11-09", "VISA"), paid(store, "2026-10-09", "VISA")], [[CARD_BILL, { is: "spent" }], [CARD_BILL, { is: "spent" }]]);
  assert.deepEqual([spent(store, "2026-10"), spent(store, "2026-11"), unfoundPaid(store, TODAY).length], [37650, 34000, 0]);
  // that card is imported after all: each is counted once, purchase by purchase
  bring(store, "Card 1122", "credit", ["2026-10-05,SAVE ON FOODS #411,-250.00", "2026-10-11,PAYMENT RECEIVED,250.00", "2026-11-04,SAVE ON FOODS #411,-260.00", "2026-11-10,PAYMENT RECEIVED,260.00"]);
  assert.deepEqual((paid(store, "2026-11-09", "VISA")[1] as { is: string; card: string }).card, "Card 1122");
  assert.deepEqual([spent(store, "2026-10"), spent(store, "2026-11")], [37650, 34000]);
});

test("a payment that has a card's number in its words goes by that card's first day, whatever another card tells of", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-10-09,VISA PAYMENT 1122,-250.00", "2026-11-09,VISA PAYMENT 1122,-260.00"]);
  bring(store, "Card 7788", "credit", CARD);
  bring(store, "Card 1122", "credit", ["2026-10-30,SAVE ON FOODS #411,-260.00", "2026-11-10,PAYMENT RECEIVED,260.00"]);
  assert.deepEqual(paid(store, "2026-10-09", "VISA"), [CARD_PAYMENT, { is: "none" }]);
  assert.ok(store.change(accounts(store).find((a) => a.name === "Card 1122")!.id, { last4: "1122" }).ok);
  assert.deepEqual([paid(store, "2026-10-09", "VISA"), (paid(store, "2026-11-09", "VISA")[1] as { is: string }).is], [[CARD_BILL, { is: "before", from: "2026-10-30" }], "found"]);
  assert.deepEqual(unfoundPaid(store, TODAY), []);
});

test("said to stay out of it, it does, and is not asked about again", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-10-09,VISA PAYMENT 1122,-250.00", "2026-11-09,VISA PAYMENT 1122,-260.00"]);
  bring(store, "Card 7788", "credit", CARD);
  assert.ok(sayPaid(store, unfoundPaid(store, TODAY)[0]!.row.txn.id, false).ok);
  assert.deepEqual([unfoundPaid(store, TODAY).length, spent(store, "2026-10"), spent(store, "2026-11")], [0, 12650, 8000]);
  // (changed their mind, in the line itself)
  assert.ok(sayPaid(store, line(store, "2026-11-09", "VISA").txn.id, true).ok);
  assert.equal(spent(store, "2026-11"), 34000);
});

test("a line the person files as a payment to a card is found there however it is worded, and taken back leaves no trace", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-11-25,BILL PAY HARBOUR FINANCIAL,-90.00", "2026-10-25,BILL PAY HARBOUR FINANCIAL,-55.00"]);
  bring(store, "Card 7788", "credit", [...CARD, "2026-12-01,HARBOUR ONLINE CREDIT,90.00", "2026-10-26,HARBOUR PURCHASE RETURN,55.00"]);
  const { txn } = line(store, "2026-11-25");
  assert.equal(spent(store, "2026-11"), 8000 + 9000);
  const chosen = chooseAndLearn(store, txn.id, CARD_PAYMENT);
  assert.ok(chosen.ok);
  assert.deepEqual(paid(store, "2026-11-25", "HARBOUR"), [CARD_PAYMENT, { is: "found", card: "Card 7788", day: "2026-12-01" }]);
  assert.equal(spent(store, "2026-11"), 8000);
  // (what a shop gave back is no payment, whatever it comes to)
  assert.equal(line(store, "2026-10-25").txn.pair, undefined);
  // (as the page takes it back: what was learned, then the choice)
  assert.ok(chosen.learned && takeBack(store, chosen.learned.rule.id).ok && choose(store, txn.id, null).ok);
  assert.deepEqual([shownOf(store, txn.id)!.txn.pair, line(store, "2026-12-01").txn.pair, shownOf(store, txn.id)!.txn.category], [undefined, undefined, undefined]);
});

test("two said not to be one payment are not put together again", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", BANK);
  bring(store, "Card 7788", "credit", CARD);
  const { txn } = line(store, "2026-10-20");
  assert.ok(setUnpaired(store, txn.id, txn.pair!, true).ok);
  assert.ok(choose(store, txn.id, CARD_PAYMENT).ok);
  assert.equal(line(store, "2026-10-20").txn.pair, undefined);
  assert.equal((paid(store, "2026-10-20")[1] as { is: string }).is, "none");
});

test("a card no longer used has nothing to say of them: its lines are in no sum, and the payment is what was spent", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", BANK);
  bring(store, "Card 7788", "credit", ["2026-08-02,SAVE ON FOODS #987,-120.00"]);
  assert.equal(line(store, "2026-10-20").classified.category, CARD_PAYMENT);
  assert.ok(store.change(accounts(store).find((a) => a.kind === "credit")!.id, { closed: true }).ok);
  assert.equal(line(store, "2026-10-20").classified.category, CARD_BILL);
});

test("a day's sum leaves out what only moved, and a list of nothing else is summed", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-10-20,CAFE LUNA,-6.00", "2026-10-20,SAVE ON FOODS #411,-4.00"]);
  bring(store, "Card 7788", "credit", CARD);
  const { rows, kinds } = queryIndex(store), moved = ({ txn, classified }: (typeof rows)[number]) => txn.pair !== undefined || kinds.get(classified.category ?? "") === "transfer";
  const day = rows.filter((r) => r.txn.posted === "2026-10-20"), sums = ledgerTotals(day, moved);
  assert.equal(day.length, 3);
  assert.deepEqual([[...sums.days.get("2026-10-20")!], [...sums.all]], [[["CAD", -1000]], [["CAD", -51000]]]);
  assert.deepEqual([...ledgerTotals(day.filter(moved), moved).days.get("2026-10-20")!], [["CAD", -50000]]);
});

test("it is never offered beside the payment, lends no other category its colour, and is other spending in the statistics", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", BANK);
  assert.ok(!offeredFor(store, -1).some((g) => g.categories.some((c) => c.id === CARD_BILL)));
  assert.ok(!usualOf(queryIndex(store).rows, bookOf(store).categories).out.includes(CARD_BILL));
  assert.equal(CATEGORIES.filter((c) => c.zh === "还信用卡").length, 2);
  const october = researchMonths(store, "2026-10-01", "2026-12").find((r) => r.month === "2026-10")!;
  assert.deepEqual(Object.keys(october.totals).sort(), [...SPENDING].sort());
  assert.equal(october.totals.other, 50000);
  assert.ok(txns(store).length > 0);
});

test("asked what was paid to the cards, what went to one that is not here is in it", async () => {
  const store = await open();
  bring(store, "Chequing", "chequing", [...BANK, "2026-11-09,VISA PAYMENT 1122,-260.00"]);
  bring(store, "Card 7788", "credit", CARD);
  const answer = () => { const a = ask("上个月还信用卡还了多少", store, TODAY); return a.status === "answer" ? a.results[0]!.value : null; };
  assert.equal(answer(), 62000);
  assert.ok(sayPaid(store, unfoundPaid(store, TODAY)[0]!.row.txn.id, true).ok);
  assert.equal(answer(), 62000 + 26000);
});
