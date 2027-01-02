/** Payments written down as they are made (src/app/heard.ts), and the statement that takes their place (src/app/settle.ts). Every shop, bank, person and amount is invented (SEC-12). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { netWorth } from "../src/app/balances";
import { enteredBefore } from "../src/app/entry";
import { accountFor, accountOf, callIt, noticeIn, sayWhat, sourceOf, writeDown, type Here, type Note } from "../src/app/heard";
import { homeOf } from "../src/app/home";
import { preview, save } from "../src/app/incoming";
import { accounts, BOOK, groupOf, imports, storedTxns, txns } from "../src/app/ledger";
import { paidBack } from "../src/app/paidback";
import { coverOf, reachOf } from "../src/app/reach";
import { joinAccounts, putImportBack, removeImport, removeLine } from "../src/app/transactions";
import { whose } from "../src/app/whose";
import { addDays } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { unconfirmed, type ParsedLine, type ParsedStatement } from "../src/core/model";
import type { Notice } from "../src/core/notice";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const CARD = idOf(1), BANK = idOf(2), OTHER = idOf(3);
const DAY = 86_400_000, NOON = Date.parse("2026-12-20T20:00:00Z"), TODAY = "2026-12-28";
/** In a place seven hours behind, with one rate for every day. */
const here: Here = { dayOf: (at) => new Date(at - 7 * 3_600_000).toISOString().slice(0, 10), rate: (amount, from, to) => (from === "EUR" && to === "CAD" ? Math.round(amount * 1.5) : null), deaf: new Set() };

async function book(...more: [string, object][]) {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, fields] of [[CARD, { kind: "credit", name: "Pebble Visa", last4: "4821" }], [BANK, { kind: "chequing", name: "Pebble Chequing", last4: "6789" }], ...more] as const) assert.ok(store.add("account", BOOK, { id, currency: "CAD", ...fields } as Value).ok);
  return store;
}
let n = 100;
const note = (at: number, notice: Notice): Note => ({ id: idOf(n++), at, notice });
const bank = (at: number, amount: string, shop: string, card = "4821"): Note => note(at, { title: "Purchase alert", body: `You made a purchase of ${amount} at ${shop} on your card ending in ${card}.`, app: "Pebble" });
const wallet = (at: number, amount: string, shop: string, card = "Pebble Cash Back Visa"): Note => note(at, { title: card, subtitle: shop, body: amount, app: "Wallet" });
const facts = (store: Store) => storedTxns(store).map((t) => [t.account === CARD ? "card" : t.account === BANK ? "bank" : "other", t.posted, t.amount, t.description] as const).sort((a, b) => `${a}`.localeCompare(`${b}`));
const line = (posted: string, amount: number, description: string, more: Partial<ParsedLine> = {}): ParsedLine => ({ posted, amount, description, ...more });
const statement = (lines: ParsedLine[], more: Partial<ParsedStatement> = {}): ParsedStatement => ({ parser: "pdf", account: { kind: "credit", currency: "CAD", last4: "4821" }, from: "2026-12-13", to: "2027-01-12", lines, unread: 0, warnings: [], ...more });
/** A statement saved into an account as the import screen saves it. */
function bring(store: Store, of: ParsedStatement, into = CARD, choice: object = {}) {
  const shown = preview(store, of, into), saved = save(store, shown, { account: into, ...choice }, new Date("2027-01-15T12:00:00Z"));
  assert.ok(saved.ok, JSON.stringify(saved));
  return { shown, saved };
}

test("a bank's notice becomes a line of the account with those digits, on the day it was where the person is", async () => {
  const store = await book();
  // (03:00 on the 21st in London is the evening of the 20th here)
  const wrote = writeDown(store, [bank(Date.parse("2026-12-21T03:00:00Z"), "$23.11", "PEARBELL GROCER")], here);
  assert.deepEqual([wrote.added.length, wrote.done.length, wrote.asks, wrote.unclear, wrote.waits], [1, 1, [], [], 0]);
  assert.deepEqual(facts(store), [["card", "2026-12-20", -2311, "PEARBELL GROCER"]]);
  const [kept] = storedTxns(store);
  assert.deepEqual([kept!.id, kept!.heard, unconfirmed(kept!)], [wrote.done[0], { at: Date.parse("2026-12-21T03:00:00Z"), by: "no 4821" }, true]);
});

test("the same notices read again, or by another device, write nothing twice", async () => {
  const store = await book(), notes = [bank(NOON, "$23.11", "PEARBELL GROCER"), bank(NOON + 60_000, "$4.50", "DUSKFOG COFFEE")];
  assert.equal(writeDown(store, notes, here).added.length, 2);
  const again = writeDown(store, notes, here);
  assert.deepEqual([again.added.length, again.done.length, storedTxns(store).length], [0, 2, 2]);
});

test("what is no payment is not written down, and the server need not keep it", async () => {
  const store = await book();
  const wrote = writeDown(store, [note(NOON, { title: "Payment reminder", body: "Your payment of $123.45 is due on January 5." }), note(NOON, { title: "Transaction declined", body: "Your purchase of $45.00 at PUFFINRY TOYS was declined." })], here);
  assert.deepEqual([wrote.added.length, wrote.done.length, wrote.asks.length, wrote.unclear.length], [0, 2, 0, 0]);
});

test("a card nobody has named yet is asked about once; the answer is kept for the next ones", async () => {
  const store = await book(), notes = [wallet(NOON, "$18.20", "Tidepool Market"), wallet(NOON + DAY, "$3.20", "Skylark Transit")];
  const first = writeDown(store, notes, here);
  assert.deepEqual([first.added.length, first.done.length, first.asks.length], [0, 0, 1]);
  const [ask] = first.asks;
  assert.deepEqual([ask!.source.says, ask!.n, ask!.last.who, ask!.among[0]], ["Pebble Cash Back Visa", 2, "Skylark Transit", CARD]);
  assert.ok(callIt(store, CARD, ask!.source));
  const then = writeDown(store, notes, here);
  assert.deepEqual([then.added.length, then.asks.length], [2, 0]);
  assert.deepEqual(writeDown(store, [wallet(NOON + 2 * DAY, "$7.00", "Duskfog Coffee")], here).added.map((l) => l.account), [CARD]);
  // said again of another account: that one now, and not the first
  assert.ok(callIt(store, BANK, ask!.source));
  assert.equal(accountOf(store, ask!.source)?.id, BANK);
  assert.deepEqual(accounts(store).find((a) => a.id === CARD)?.heard, []);
});

test("the wallet's notice and the bank's of one payment are one line, and say which card the wallet means", async () => {
  const store = await book();
  const wrote = writeDown(store, [wallet(NOON, "$18.20", "Tidepool Market"), bank(NOON + 40_000, "$18.20", "TIDEPOOL MKT #22"), wallet(NOON + DAY, "$3.20", "Skylark Transit")], here);
  assert.deepEqual([wrote.asks.length, wrote.done.length], [0, 3]);
  assert.deepEqual(facts(store), [["card", "2026-12-20", -1820, "Tidepool Market"], ["card", "2026-12-21", -320, "Skylark Transit"]]);
});

test("nor are they two when the app was opened between them", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$18.20", "TIDEPOOL MKT #22")], here);
  const late = writeDown(store, [wallet(NOON + 90_000, "$18.20", "Tidepool Market")], here);
  assert.deepEqual([late.added.length, late.done.length, late.asks.length, storedTxns(store).length], [0, 1, 0, 1]);
  // (and the wallet's name for the card is known from it)
  assert.equal(writeDown(store, [wallet(NOON + DAY, "$5.00", "Skylark Transit")], here).added[0]?.account, CARD);
});

test("two coffees at one price are two; one notice passed on twice is one", async () => {
  const store = await book();
  assert.equal(writeDown(store, [bank(NOON, "$4.50", "DUSKFOG COFFEE"), bank(NOON + 5 * 60_000, "$4.50", "DUSKFOG COFFEE")], here).added.length, 2);
  const other = await book();
  assert.equal(writeDown(other, [bank(NOON, "$4.50", "DUSKFOG COFFEE"), bank(NOON + 4_000, "$4.50", "DUSKFOG COFFEE")], here).added.length, 1);
  assert.equal(writeDown(other, [bank(NOON + 9_000, "$4.50", "DUSKFOG COFFEE")], here).added.length, 0);
});

test("a source the person does not want is let go", async () => {
  const store = await book(), deaf = { ...here, deaf: new Set(["card PEBBLE CASH BACK VISA"]) };
  const wrote = writeDown(store, [wallet(NOON, "$18.20", "Tidepool Market")], deaf);
  assert.deepEqual([wrote.added.length, wrote.done.length, wrote.asks.length], [0, 1, 0]);
});

test("money in another currency goes by the day's rate until a statement says, and keeps what it was", async () => {
  const store = await book();
  const wrote = writeDown(store, [bank(NOON, "€20.00", "MUSÉE LOUTRE"), bank(NOON, "US$12.00 (CA$16.72)", "CLOUDPEBBLE HOSTING"), bank(NOON, "¥880", "LANTERN RAMEN")], here);
  assert.deepEqual([wrote.added.length, wrote.waits], [2, 1]);
  const by = (words: string) => storedTxns(store).find((t) => t.description === words)!;
  assert.deepEqual([by("MUSÉE LOUTRE").amount, by("MUSÉE LOUTRE").foreign, by("MUSÉE LOUTRE").heard?.about], [-3000, { currency: "EUR", amount: 2000 }, true]);
  assert.deepEqual([by("CLOUDPEBBLE HOSTING").amount, by("CLOUDPEBBLE HOSTING").foreign, by("CLOUDPEBBLE HOSTING").heard?.about], [-1672, { currency: "USD", amount: 1200 }, undefined]);
});

test("one that is not clear is shown as it came, and written down as the person says", async () => {
  const store = await book();
  const wrote = writeDown(store, [note(NOON, { title: "Did you make this purchase?", body: "$800.00 at OTTERLY AIR with your card ending in 4821. Reply YES or NO." })], here);
  assert.deepEqual([wrote.added.length, wrote.done.length, wrote.unclear.length, wrote.unclear[0]?.account], [0, 0, 1, CARD]);
  const said = sayWhat(store, wrote.unclear[0]!, "out", CARD, "OTTERLY AIR", here);
  assert.deepEqual([said?.amount, said?.id === wrote.unclear[0]!.id], [-80000, true]);
});

test("a payment app's notices go to its own account, or ask for one", async () => {
  const store = await book(), paid = note(NOON, { title: "微信支付", body: "支付成功 18.80元 收款方：雾角咖啡" });
  const asked = writeDown(store, [paid], here);
  assert.deepEqual([asked.asks[0]?.source.wallet, asked.asks[0]?.among], ["wechat", []]);
  const made = accountFor(store, asked.asks[0]!.source, "微信", "chequing", "CNY");
  assert.ok(made);
  const wrote = writeDown(store, [paid], here);
  assert.deepEqual([wrote.added[0]?.account, wrote.added[0]?.amount], [made, -1880]);
});

test("an app that names no account: what was bought and what came into the bank are asked about apart", () => {
  const at = (notice: Notice, who: string) => sourceOf({ app: "Pebble", ...notice }, { who }).key;
  assert.deepEqual([at({}, "DUSKFOG COFFEE"), at({}, "DIRECT DEPOSIT CLOUDPEBBLE LTD"), sourceOf({}, { who: "X" }).key], ["app PEBBLE", "app PEBBLE bank", "app"]);
});

test("only text, and only the parts a notice has, come out of what was sealed", () => {
  const sealed = (x: unknown) => new TextEncoder().encode(JSON.stringify(x));
  assert.deepEqual(noticeIn(sealed({ title: "a", body: 3, extra: "b", app: "c" })), { title: "a", app: "c" });
  for (const wrong of [null, [], "x", 4]) assert.equal(noticeIn(sealed(wrong)), null);
  assert.equal(noticeIn(new Uint8Array([0xff, 0xfe])), null);
});

// ---- what it must not change until a statement says so

test("how far an account is known and what it holds go by its statements; the month it opens on by what was heard too", async () => {
  const store = await book();
  store.add("import", BOOK, { id: idOf(50), account: CARD, parser: "pdf", at: "2026-12-14T00:00:00Z", from: "2026-11-13", to: "2026-12-12", lines: 1, duplicates: 0, reconciliation: "reconciled", opening: -1000, closing: -5000 });
  store.add("txn", groupOf(CARD), { id: idOf(51), account: CARD, posted: "2026-12-01", amount: -4000, description: "PEARBELL GROCER", importId: idOf(50), parser: "pdf" });
  const before = { reach: reachOf(store, TODAY).get(CARD)!, worth: netWorth(store, TODAY).holdings.find((h) => h.account.id === CARD)!.today };
  assert.equal(writeDown(store, [bank(NOON, "$23.11", "PEARBELL GROCER"), bank(NOON - 7 * DAY, "$9.00", "DUSKFOG COFFEE")], here).added.length, 2);
  const after = reachOf(store, TODAY).get(CARD)!;
  assert.deepEqual([after.to, after.seen, after.since, after.heard], [before.reach.to, before.reach.seen, before.reach.since, "2026-12-20"]);
  assert.deepEqual(netWorth(store, TODAY).holdings.find((h) => h.account.id === CARD)!.today, before.worth);
  assert.deepEqual(coverOf(store, reachOf(store, TODAY), TODAY, "2026-12-01", "2026-12-31"), { to: "2026-12-12", heard: true });
  // January: nothing of it is in a statement, and the home shows it all the same once the phone has heard of it
  const january = "2027-01-03";
  assert.equal(homeOf(store, january, 6).months[0]!.first, "2026-12");
  assert.equal(writeDown(store, [bank(Date.parse("2027-01-02T20:00:00Z"), "$31.00", "HAYBALE OUTFITTERS")], here).added.length, 1);
  const home = homeOf(store, january, 6).months[0]!;
  assert.deepEqual([home.first, home.months.at(-1)!.spending, home.standing("2027-01")], ["2027-01", 3100, { to: "2026-12-12", heard: true }]);
  // (and they are not what is offered to be written down by hand again)
  assert.deepEqual(enteredBefore(store, 4), []);
});

test("an account with no statement at all is known by what was heard", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$23.11", "PEARBELL GROCER")], here);
  assert.deepEqual([reachOf(store, TODAY).get(CARD)?.to, reachOf(store, TODAY).get(CARD)?.seen, reachOf(store, TODAY).get(CARD)?.heard], ["2026-12-20", TODAY, undefined]);
});

// ---- the statement comes

test("the statement's line takes the place of what was written down, and what the person did with it stays", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$23.11", "PEARBELL GROCER"), bank(NOON, "$4.50", "DUSKFOG COFFEE"), bank(NOON + DAY, "$60.00", "LANTERN RAMEN")], here);
  const grocer = storedTxns(store).find((t) => t.amount === -2311)!;
  store.change(grocer.id, { category: "gifts", note: "for Mira" });
  const { shown, saved } = bring(store, statement([line("2026-12-21", -2311, "PEARBELL GROCER #4 VANCOUVER BC", { date: "2026-12-20", ref: "A1" }), line("2026-12-22", -450, "SQ *DUSKFOG COFFEE"), line("2026-12-23", -6000, "LANTERN RAMEN RICHMOND"), line("2026-12-24", -999, "STREAMBOX")]));
  assert.deepEqual([shown.counts, shown.heard?.by.size, shown.heard?.gone], [{ fresh: 4, exact: 0, likely: 0 }, 3, []]);
  assert.deepEqual([shown.rows[0]!.classified.category, shown.rows[0]!.classified.source], ["gifts", "user"]);
  assert.deepEqual([saved.ok && saved.added, storedTxns(store).length, storedTxns(store).some(unconfirmed)], [4, 4, false]);
  assert.deepEqual(store.get(grocer.id), { ...grocer, category: "gifts", note: "for Mira", posted: "2026-12-21", date: "2026-12-20", description: "PEARBELL GROCER #4 VANCOUVER BC", ref: "A1", importId: saved.ok && saved.importId, parser: "pdf",
    heard: { at: NOON, by: "no 4821", was: { posted: "2026-12-20", amount: -2311, description: "PEARBELL GROCER" } } });
});

test("a tip, a pump's hold and a rate come down to what they were; the parts of an amount that changed go", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$50.00", "LANTERN RAMEN"), bank(NOON, "$200.00", "MOSSBANK FUEL"), bank(NOON, "€20.00", "MUSÉE LOUTRE")], here);
  const ramen = storedTxns(store).find((t) => t.amount === -5000)!;
  store.change(ramen.id, { splits: [{ amount: -2500, category: "gifts" }, { amount: -2500, category: null }] });
  bring(store, statement([line("2026-12-21", -5900, "LANTERN RAMEN RICHMOND BC"), line("2026-12-22", -4512, "MOSSBANK FUEL 221"), line("2026-12-22", -3071, "MUSEE LOUTRE PARIS")]));
  assert.deepEqual(facts(store).map(([, , amount]) => amount).sort(), [-3071, -4512, -5900]);
  assert.deepEqual([storedTxns(store).length, store.get(ramen.id)?.splits, store.get(ramen.id)?.amount], [3, undefined, -5900]);
});

test("what the statement does not have goes, but for its last days; or stays when the person says so", async () => {
  const held = [bank(NOON, "$200.00", "MOSSBANK FUEL"), bank(Date.parse("2027-01-10T20:00:00Z"), "$12.00", "DUSKFOG COFFEE"), bank(Date.parse("2027-01-14T20:00:00Z"), "$13.00", "DUSKFOG COFFEE")];
  const its = statement([line("2026-12-15", -700, "STREAMBOX"), line("2027-01-04", -900, "NETTLES DELI")]);
  const store = await book();
  writeDown(store, held, here);
  const { shown } = bring(store, its);
  assert.deepEqual(shown.heard?.gone.map((l) => l.amount), [-20000]);
  assert.deepEqual(facts(store).map(([, , amount]) => amount).sort(), [-1200, -1300, -700, -900]);
  const kept = await book();
  writeDown(kept, held, here);
  bring(kept, its, CARD, { keepHeard: true });
  assert.equal(storedTxns(kept).length, 5);
});

test("an app's list off a screenshot says what it has, and nothing of what it does not", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$23.11", "PEARBELL GROCER"), bank(NOON + DAY, "$9.00", "NETTLES DELI")], here);
  bring(store, statement([line("2026-12-20", -2311, "PEARBELL GROCER"), line("2026-12-27", -450, "DUSKFOG COFFEE")], { parser: "scan", from: undefined, to: undefined }));
  assert.deepEqual([storedTxns(store).length, storedTxns(store).filter(unconfirmed).map((l) => l.amount)], [3, [-900]]);
});

test("a purchase made before the statement began, and put in it, is that one; two statements settle each their own days", async () => {
  const store = await book();
  writeDown(store, [bank(Date.parse("2026-12-11T20:00:00Z"), "$23.11", "PEARBELL GROCER"), bank(NOON, "$9.00", "NETTLES DELI")], here);
  bring(store, statement([line("2026-11-20", -500, "STREAMBOX"), line("2026-12-10", -800, "DUSKFOG COFFEE")], { from: "2026-11-13", to: "2026-12-12" }));
  assert.equal(storedTxns(store).filter(unconfirmed).length, 2, "one of the last days is waited for, and one of the next statement's");
  bring(store, statement([line("2026-12-14", -2311, "PEARBELL GROCER BURNABY"), line("2026-12-21", -900, "NETTLES DELI")]));
  assert.deepEqual([storedTxns(store).filter(unconfirmed).length, storedTxns(store).length], [0, 4]);
});

test("a notice read after the statement that has the payment adds nothing, and stands for that one only", async () => {
  const store = await book();
  bring(store, statement([line("2026-12-21", -450, "DUSKFOG COFFEE VANCOUVER"), line("2026-12-22", -900, "NETTLES DELI")], { to: "2026-12-24" }));
  const first = writeDown(store, [bank(NOON, "$4.50", "DUSKFOG COFFEE")], here);
  assert.deepEqual([first.added.length, first.done.length, storedTxns(store).length], [0, 1, 2]);
  // (the next day's, the same: not that one again, and the statement's last days may not have it yet)
  assert.equal(writeDown(store, [bank(NOON + DAY, "$4.50", "DUSKFOG COFFEE")], here).added.length, 1);
  // (and one of a day the statement has all of, and does not have, was no payment)
  assert.equal(writeDown(store, [bank(NOON - 2 * DAY, "$77.00", "MOSSBANK FUEL")], here).added.length, 0);
});

test("an import taken back leaves what was written down as it was; put back, it has its place again", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$23.11", "PEARBELL GROCER")], here);
  const kept = storedTxns(store)[0]!;
  store.change(kept.id, { category: "gifts" });
  const { saved } = bring(store, statement([line("2026-12-21", -2311, "PEARBELL GROCER #4"), line("2026-12-22", -900, "NETTLES DELI")]));
  const whole = structuredClone(store.everything()).sort((a, b) => a.value.id.localeCompare(b.value.id)), gone = removeImport(store, saved.ok ? saved.importId! : "");
  assert.ok(gone.ok);
  const again = storedTxns(store);
  assert.deepEqual(again.map(({ id: _, ...rest }) => rest), [{ account: CARD, posted: "2026-12-20", amount: -2311, description: "PEARBELL GROCER", category: "gifts", heard: { at: NOON, by: "no 4821" } }]);
  assert.ok(gone.ok && putImportBack(store, gone.removed, gone.record, gone.heard).ok);
  assert.deepEqual(structuredClone(store.everything()).sort((a, b) => a.value.id.localeCompare(b.value.id)), whole);
});

test("a dinner said to be shared as it was paid is shared by as many once the tip is on it, and what came for it stays with it", async () => {
  const store = await book();
  writeDown(store, [bank(NOON, "$200.00", "LANTERN RAMEN"), bank(NOON, "$80.00", "NETTLES DELI"), bank(NOON, "$61.20", "DUSKLOOM OUTFITTERS")], here);
  const [dinner, lunch, shirt] = [-20000, -8000, -6120].map((amount) => storedTxns(store).find((t) => t.amount === amount)!);
  for (const [line, owed] of [[dinner, 15000], [lunch, 2500], [shirt, 6120]] as const) assert.ok(store.change(line!.id, { owed }).ok);
  const mira = newId();
  assert.ok(store.add("txn", groupOf(CARD), { id: mira, account: CARD, posted: "2026-12-21", amount: 5000, description: "INTERAC E-TRANSFER FROM MIRA FERNSBY", back: dinner!.id }).ok);
  const { saved } = bring(store, statement([line("2026-12-21", -23600, "LANTERN RAMEN RICHMOND BC"), line("2026-12-21", -9200, "NETTLES DELI"), line("2026-12-22", -6120, "DUSKLOOM OUTFITTERS")]));
  // (by four still; the sum that was said, as it was; and all of it)
  assert.deepEqual([dinner, lunch, shirt].map((t) => store.get(t!.id)?.owed), [17700, 2500, 6120]);
  assert.equal(paidBack(store).get(dinner!.id)?.[0]?.txn.id, mira);
  // taken back, it is as it was said of what the phone heard
  assert.ok(removeImport(store, saved.ok ? saved.importId! : "").ok);
  assert.deepEqual(storedTxns(store).filter((t) => t.heard).map((t) => [t.amount, t.owed]).sort((x, y) => x[0]! - y[0]!), [[-20000, 15000], [-8000, 2500], [-6120, 6120]]);
});

test("a line written down by the phone can be taken out by hand", async () => {
  const store = await book(), wrote = writeDown(store, [bank(NOON, "$23.11", "PEARBELL GROCER")], here);
  assert.ok(removeLine(store, wrote.added[0]!.id).ok);
  assert.equal(storedTxns(store).length, 0);
});

test("the statement finds the account the phone has written down for, number or none, and no other", async () => {
  const store = await book([OTHER, { kind: "credit", name: "Quill Mastercard", last4: "1111" }]);
  const made = accountFor(store, { key: "card OTTER GOLD", says: "Otter Gold", card: true }, "Otter Gold", "credit", "CAD")!;
  const days = [13, 15, 17, 19, 21, 23].map((d) => `2026-12-${d}`), amounts = [1101, 2203, 3307, 4409, 5511, 6613];
  writeDown(store, days.map((day, i) => wallet(Date.parse(`${day}T20:00:00Z`), `$${(amounts[i]! / 100).toFixed(2)}`, `SHOP ${"ABCDEF"[i]} OTTER`, "Otter Gold")), here);
  const its = statement([...days.map((day, i) => line(addDays(day, 1), -amounts[i]!, `SHOP ${"ABCDEF"[i]} OTTER BC`)), line("2026-12-30", -100, "NETTLES DELI")], { account: { kind: "credit", currency: "CAD", last4: "9090" } });
  const found = whose(store, its);
  assert.deepEqual([found.to, found.to === "existing" && found.account.id, found.to === "existing" && found.because], ["existing", made, "lines"]);
  // (with too little to go by, it is asked)
  const few = whose(store, statement([line("2026-12-14", -1101, "SHOP A OTTER BC")], { account: { kind: "credit", currency: "CAD", last4: "9090" } }));
  assert.ok(few.to === "new" && few.maybe?.some((a) => a.id === made));
  // and once it is in, nothing is there twice
  bring(store, its, made);
  assert.deepEqual([txns(store, made).length, txns(store, made).filter(unconfirmed).length, imports(store)[0]?.number], [7, 0, "9090"]);
});

test("two accounts put together go by what both were called", async () => {
  const store = await book([OTHER, { kind: "credit", name: "Pebble Visa 2", heard: ["card OTTER GOLD"] }]);
  store.change(CARD, { heard: ["card PEBBLE VISA"] });
  assert.ok(joinAccounts(store, CARD, OTHER).ok);
  assert.deepEqual(accounts(store).find((a) => a.id === CARD)?.heard, ["card OTTER GOLD", "card PEBBLE VISA"]);
});
