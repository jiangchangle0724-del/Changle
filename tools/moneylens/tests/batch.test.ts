// Several statements brought in together (src/app/batch.ts), read by the real readers. Everything here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { alike, askedOnce, finishedDrops, isOpen, isPlain, lookOf, NEW, nothingNew, ready, readyAgain, saveTogether, savedItem, spanOf, type FoundItem, type Item, type Target } from "../src/app/batch";
import { readFile, type Reading } from "../src/app/importing";
import { accounts, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { whose } from "../src/app/whose";
import type { CsvLayout, ParsedStatement } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bankV1, bytesOf, cardV2 } from "./samples";
import { testVault } from "./vaulthelp";
import { alipayText, wechatText, type Row } from "./walletsamples";

const today = "2026-12-21";
const empty = async (): Promise<Store> => Store.open(await testVault(), new MemoryCache());
const again = async (text: string, as: { kind: "chequing" | "savings" | "credit"; currency: string; layout?: CsvLayout }): Promise<Reading> => readFile(bytesOf(text), { ...as, today });
const suggest = (store: Store) => (statement: ParsedStatement, layout?: CsvLayout): Target => {
  const found = whose(store, statement, layout);
  return found.to === "existing" ? { held: found.account, because: found.because } : { fresh: found.account, because: found.because, ...(found.maybe ? { maybe: found.maybe } : {}) };
};
const here = (): boolean => true;

/** The files as the list holds them once read. */
async function listOf(store: Store, files: string[], drops: (string | undefined)[] = []): Promise<Item[]> {
  const items: Item[] = [];
  for (const [n, text] of files.entries()) {
    const reading = readFile(bytesOf(text), { currency: "CAD", today });
    assert.equal(reading.is, "read", `file ${n}`);
    if (reading.is !== "read") continue;
    for (const statement of reading.statements)
      items.push({ key: items.length, ...(drops[n] ? { drop: drops[n] } : {}), at: "found", ...(await ready(store, { from: reading.from, statement, ...(reading.layout ? { layout: reading.layout } : {}), ...(reading.text !== undefined ? { text: reading.text } : {}) }, suggest(store), again)) });
  }
  return items;
}
const found = (item: Item | undefined): FoundItem => (assert.equal(item?.at, "found"), item as FoundItem);
/** A month of an invented account's own CSV export: the day written so that its order is plain. */
const month = (m: string, words = "MAPLE", cents = "50"): string => `Date,Description,Debit,Credit\n2026-${m}-03,${words} CAFE,12.${cents},\n2026-${m}-14,${words} TRANSIT,3.${cents},\n2026-${m}-29,${words} PAYROLL,,1200.${cents}\n`;
/** The invented bank's own OFX file for a month: eleven lines that add up to 204.64, up to the balance they lead to. */
const ofx = (m: string, closing: string): string => bankV1().replaceAll("20261031", "20261030").replaceAll("202610", `2026${m}`).replaceAll("1234.56", closing);
/** The first file of a new account, looked at and saved by the person. */
const looked = async (store: Store, text: string, name: string): Promise<void> => {
  const { shown, layout } = found((await listOf(store, [text]))[0]);
  assert.ok(save(store, shown, { account: { name, kind: "chequing" }, layout: layout! }).ok);
};
const twoAccounts = bankV1().replace("</OFX>", `${cardV2().slice(cardV2().indexOf("<CREDITCARDMSGSRSV1>"), cardV2().indexOf("</OFX>"))}</OFX>`);

test("three months of one new account chosen together become one account, saved oldest first, with one press", async () => {
  const store = await empty();
  const items = await listOf(store, [ofx("10", "1234.56"), ofx("08", "825.28"), ofx("09", "1029.92")]);
  assert.ok(items.every(isPlain), "nothing in them to ask");
  assert.deepEqual(items.map((item) => "fresh" in found(item).target), [true, true, true]);
  const now = await saveTogether(store, items, suggest(store), again, here);
  assert.deepEqual(now.items.map((item) => item.at), ["saved", "saved", "saved"]);
  assert.equal(accounts(store).length, 1, "the first makes the account, and the others are found to be its");
  assert.equal(txns(store).length, 33);
  assert.deepEqual(now.saved.map((item) => spanOf(item.statement).from?.slice(0, 7)), ["2026-08", "2026-09", "2026-10"]);
  assert.deepEqual(now.items.map((item) => item.at === "saved" && [item.from?.slice(0, 7), item.added, item.skipped]), [["2026-10", 11, 0], ["2026-08", 11, 0], ["2026-09", 11, 0]]);
  // (oldest first, so each is checked against the balance the one before it ended on)
  assert.deepEqual(imports(store).map((r) => r.reconciliation).sort(), ["reconciled", "reconciled", "unchecked"]);
});

test("a month left out shows at once: the one after it does not add up from the balance before, and waits to be looked at", async () => {
  const store = await empty();
  const now = await saveTogether(store, await listOf(store, [ofx("08", "825.28"), ofx("10", "1234.56")]), suggest(store), again, here);
  assert.deepEqual(now.items.map((item) => item.at), ["saved", "found"]);
  assert.equal(lookOf(found(now.items[1])), "mismatch");
  // the month between them brought in, both go in
  const rest = await saveTogether(store, [...(await listOf(store, [ofx("09", "1029.92")])).map((item) => ({ ...item, key: 7 })), now.items[1]!], suggest(store), again, here);
  assert.deepEqual(rest.items.map((item) => item.at), ["saved", "found"], "the later one is made ready again once the earlier one is in");
  assert.ok(isPlain(rest.items[1]!));
  assert.equal((await saveTogether(store, rest.items, suggest(store), again, here)).saved.length, 1);
  assert.equal(txns(store).length, 33);
});

test("a new account's CSV files: the first is looked at, since such a file never says what kind of account it is, and the rest then go in together", async () => {
  const store = await empty();
  const files = [month("09"), month("10"), month("11")];
  assert.deepEqual((await listOf(store, files)).map((item) => lookOf(found(item))), ["guessed", "guessed", "guessed"]);
  await looked(store, files[1]!, "Maple");
  const rest = await listOf(store, [files[0]!, files[2]!]);
  assert.ok(rest.every(isPlain));
  assert.equal((await saveTogether(store, rest, suggest(store), again, here)).saved.length, 2);
  assert.equal(accounts(store).length, 1);
  assert.equal(txns(store).length, 9);
});

test("a file with two accounts in it is two statements, both saved; brought in again, there is nothing new in it", async () => {
  const store = await empty();
  const items = await listOf(store, [twoAccounts]);
  assert.equal(items.length, 2);
  const now = await saveTogether(store, items, suggest(store), again, here);
  assert.deepEqual(now.items.map((item) => item.at), ["saved", "saved"]);
  assert.deepEqual(accounts(store).map((a) => [a.kind, a.last4]).sort(), [["chequing", "4567"], ["credit", "9012"]]);
  assert.equal(txns(store).length, 16);
  const twice = await listOf(store, [twoAccounts]);
  assert.ok(twice.every((item) => nothingNew(found(item)) && !isPlain(item) && !isOpen(item)));
  assert.equal((await saveTogether(store, twice, suggest(store), again, here)).saved.length, 0);
  assert.equal(txns(store).length, 16);
});

test("the same file chosen twice is saved once: the second is made ready again before it would be saved, and has nothing new", async () => {
  const store = await empty();
  const now = await saveTogether(store, await listOf(store, [bankV1(), bankV1()]), suggest(store), again, here);
  assert.equal(now.saved.length, 1);
  assert.deepEqual(now.items.map((item) => item.at), ["saved", "found"]);
  assert.ok(nothingNew(found(now.items[1])));
  assert.equal(txns(store).length, 11);
});

test("two accounts whose exports look alike are not put into one: the second is a new one's, and waits to be looked at", async () => {
  const store = await empty();
  await looked(store, month("10"), "Maple");
  const [other, next] = await listOf(store, [month("10", "CEDAR", "75"), month("11")]);
  // (the first has other lines for those days, so nobody is asked whether it is that one)
  assert.deepEqual([lookOf(found(other)), "fresh" in found(other).target, "maybe" in found(other).target], ["guessed", true, false]);
  assert.ok(isOpen(other!));
  // the next month of the first account shares no day with it, and is taken for what it is
  assert.equal(lookOf(found(next)), null);
  const now = await saveTogether(store, [other!, next!], suggest(store), again, here);
  assert.deepEqual(now.items.map((item) => item.at), ["found", "saved"]);
  assert.equal(txns(store).length, 6);
  // once it is one, the months after it find their own of the two by their lines, and go in together
  await looked(store, month("10", "CEDAR", "75"), "Cedar");
  const later = await saveTogether(store, await listOf(store, [month("12", "CEDAR", "75"), month("12")]), suggest(store), again, here);
  assert.deepEqual(later.items.map((item) => item.at === "saved" && accounts(store).find((a) => a.id === item.account)?.name), ["Cedar", "Maple"]);
});

test("a question the file leaves open, a guess at the kind of account, lines that do not add up and lines that may repeat each wait for the person", async () => {
  const store = await empty();
  // (03/04 could be either way round; the amounts have no sign that says which way the money went)
  const [asks] = await listOf(store, ["Date,Description,Amount\n03/04/2026,CAFE MAPLE,4.50\n05/04/2026,NORTH SHORE GROCER,82.17\n06/04/2026,BOOKS,11.00\n"]);
  assert.equal(lookOf(found(asks)), "asks");
  const [plain] = await listOf(store, [bankV1()]);
  assert.equal(lookOf(found(plain)), null);
  const [guess] = await listOf(store, [month("10")]);
  assert.equal(lookOf(found(guess)), "guessed");
  // (a payment app's bill read off pictures with doubt: its lines are looked at beside them)
  const bill: ParsedStatement = { parser: "wechat-shot", account: { kind: "chequing", currency: "CNY", wallet: "wechat" }, lines: [{ posted: "2026-12-20", amount: -800, description: "INVENTED", ref: "@2026-12-20 10:00 800" }], unread: 0, warnings: ["read-with-doubt"] };
  assert.equal(lookOf(await ready(store, { from: "shots", statement: bill }, suggest(store), again)), "doubt");
  assert.equal(lookOf(await ready(store, { from: "shots", statement: { ...bill, warnings: [] } }, suggest(store), again)), null);
  // not one of them is saved with the others
  const now = await saveTogether(store, [asks!, plain!, guess!].map((item, key) => ({ ...item, key })), suggest(store), again, here);
  assert.deepEqual(now.items.map((item) => item.at), ["found", "saved", "found"]);
  // a line of the same day and amount as one the account holds, in other words: perhaps the same one, told another way
  const twin = bankV1({ lines: "<STMTTRN>\n<TRNTYPE>DEBIT\n<DTPOSTED>20261002\n<TRNAMT>-84.37\n<FITID>other-1\n<NAME>SAVE ON FOODS 987 VANCOUVER\n</STMTTRN>" });
  const [likely] = await listOf(store, [twin]);
  assert.equal(found(likely).shown.counts.likely, 1);
  assert.ok(isOpen(likely!));
});

test("two payment apps' own files, and two months of one, go in together with nothing to ask; one that is off its own totals waits", async () => {
  const store = await empty();
  const paid = (at: string, yuan: number, kind = "餐饮美食"): Row => ({ at: `${at} 12:05:00`, kind, who: "一碗半米粉", what: "午饭", way: "支出", yuan });
  const months = [[paid("2026-12-03", 18), paid("2026-12-14", 21)], [paid("2026-11-05", 19), paid("2026-11-20", 23)]].map((rows, i) => alipayText(rows, { from: `2026-${12 - i}-01`, to: `2026-${12 - i}-20` }));
  const items = await listOf(store, [...months, wechatText([paid("2026-12-09", 30, "商户消费")], { to: "2026-12-20" })]);
  assert.ok(items.every(isPlain), JSON.stringify(items.map((item) => lookOf(found(item)))));
  const now = await saveTogether(store, items, suggest(store), again, here);
  assert.deepEqual(accounts(store).map((a) => [a.wallet, a.currency]).sort(), [["alipay", "CNY"], ["wechat", "CNY"]]);
  assert.deepEqual([now.saved.length, txns(store).length], [3, 5]);
  // (other lines on days the account has lines for are still its: the app keeps one account)
  const [more, off] = await listOf(store, [alipayText([paid("2026-12-10", 44)]), alipayText([paid("2026-12-11", 45)], { top: [paid("2026-12-11", 45), paid("2026-12-12", 46)] })]);
  assert.equal(lookOf(found(more)), null);
  assert.equal(lookOf(found(off)), "mismatch");
});

test("a known account's file is read as that account's: its kind and the layout kept with it", async () => {
  const store = await empty();
  // a card's export that says money out as plus, answered once by the person: kept with the account
  const text = (m: string): string => `Date,Description,Amount\n2026-${m}-03,CEDAR CAFE,4.50\n2026-${m}-12,CEDAR GROCER,82.17\n2026-${m}-20,CEDAR BOOKS,11.00\n2026-${m}-28,CEDAR FUEL,40.00\n`;
  const first = readFile(bytesOf(text("09")), { kind: "credit", currency: "CAD", today });
  assert.ok(first.is === "read" && first.layout);
  if (first.is !== "read") return;
  const saved = save(store, preview(store, first.statements[0]!, ""), { account: { name: "Cedar card", kind: "credit" }, layout: first.layout });
  assert.ok(saved.ok);
  const [next] = await listOf(store, [text("10")]);
  const item = found(next);
  assert.ok("held" in item.target && item.target.held.name === "Cedar card");
  assert.deepEqual(item.statement.lines.map((line) => line.amount), [-450, -8217, -1100, -4000], "out, as the account's own files are read");
  assert.equal(lookOf(item), null);
});

test("nothing more is saved once the screen has gone", async () => {
  const store = await empty();
  let asked = 0;
  const now = await saveTogether(store, await listOf(store, [ofx("08", "825.28"), ofx("09", "1029.92"), ofx("10", "1234.56")]), suggest(store), again, () => ++asked < 4);
  assert.equal(now.saved.length, 1);
  assert.equal(txns(store).length, 11);
});

test("the inbox's file goes once all of its statements are in the vault, and not before", async () => {
  const store = await empty();
  await looked(store, month("09"), "Maple");
  // (with a number of its own the file's chequing account is not this one, and nothing is asked)
  store.change(accounts(store)[0]!.id, { last4: "1111" });
  const items = await listOf(store, [twoAccounts, month("10"), month("11")], ["drop-two", undefined, "drop-one"]);
  assert.deepEqual(finishedDrops(items), []);
  const half = items.map((item, n) => (n === 0 ? savedItem(item, "account", found(item).statement, { added: 11, skipped: 0, filled: 0 }) : item));
  assert.deepEqual(finishedDrops(half), [], "its other account is not in yet");
  const now = await saveTogether(store, items, suggest(store), again, here);
  assert.deepEqual(finishedDrops(now.items).sort(), ["drop-one", "drop-two"]);
  // brought in before, it has nothing new, and need not wait either; one that was not read stays
  assert.deepEqual(finishedDrops([...(await listOf(store, [month("11")], ["drop-old"])), { key: 9, drop: "drop-bad", at: "refused", why: "no-text" }]), ["drop-old"]);
});

test("the rest are made ready for the vault as it is after each save, and keep what they were read from", async () => {
  const store = await empty();
  const items = await listOf(store, [month("10"), month("10")]);
  const one = found(items[0]);
  const saved = save(store, one.shown, { account: { name: "Maple", kind: "chequing" }, layout: one.layout! });
  assert.ok(saved.ok);
  const rest = await readyAgain(store, [items[1]!], suggest(store), again);
  const other = found(rest[0]);
  assert.ok("held" in other.target && other.target.held.name === "Maple");
  assert.ok(nothingNew(other));
  assert.equal(other.read, found(items[1]).read);
});

test("a file with lines nobody could read is looked at before it goes in, unless its sums agree without them", async () => {
  const store = await empty();
  await looked(store, month("08"), "Maple");
  // (a name with a comma in it, not in quotes: a cell too many)
  const odd = month("09").replace("2026-09-14,MAPLE TRANSIT", "2026-09-10,MAPLE BOOKS, SOUTH GATE,8.40,\n2026-09-14,MAPLE TRANSIT");
  const [item, plain] = await listOf(store, [odd, month("10")]);
  assert.deepEqual([found(item).statement.unread, found(item).statement.unreadWords], [1, ["2026-09-10 MAPLE BOOKS SOUTH GATE 8.40"]]);
  assert.deepEqual([lookOf(found(item)), isOpen(item!), isPlain(item!), isPlain(plain!)], ["unread", true, false, true]);
  // with balances on its lines that follow one from another, the row left out was none of the account's
  const summed = "Date,Description,Debit,Credit,Balance\n2026-11-03,BIRCH CAFE,12.50,,987.50\nPage 2\n2026-11-14,BIRCH TRANSIT,3.15,,984.35\n2026-11-29,BIRCH PAYROLL,,1200.00,2184.35\n";
  await looked(store, summed.replaceAll("2026-11", "2026-10").replace("Page 2\n", ""), "Birch");
  const [agrees] = await listOf(store, [summed]);
  assert.deepEqual([found(agrees).statement.unread, found(agrees).shown.reconciliation.status, lookOf(found(agrees))], [1, "reconciled", null]);
});

/** A month's statement in PDF of an account it calls chequing, with the balances it opens and closes on. */
const paper = (month: number, opening: number, closing: number, last4?: string, kind: "chequing" | "savings" | "credit" = "chequing"): ParsedStatement => {
  const mm = String(month).padStart(2, "0");
  return { parser: "pdf", account: { kind, currency: "CAD", ...(last4 ? { last4 } : {}) }, from: `2026-${mm}-01`, to: `2026-${mm}-28`, opening, closing, unread: 0, warnings: [],
    lines: [{ posted: `2026-${mm}-05`, description: `MAPLE CAFE ${mm}`, amount: -500 }, { posted: `2026-${mm}-20`, description: `ACME WIDGETS ${mm}`, amount: closing - opening + 500 }] };
};
const papers = async (store: Store, ...of: ParsedStatement[]): Promise<Item[]> => {
  const items: Item[] = [];
  for (const statement of of) items.push({ key: items.length, at: "found", ...(await ready(store, { from: "pdf", statement }, suggest(store), again)) });
  return items;
};

test("months of an account that names no number go into one account with one press: each opens on what the last closed on", async () => {
  const store = await empty();
  // (periods that end on the 28th: the days between two are three, and four are allowed)
  const items = await papers(store, paper(9, 70_007, 81_111), paper(7, 50_000, 61_111), paper(8, 61_111, 70_007));
  assert.ok(items.every(isPlain), "its kind is said and there is no account it could be: nothing to ask");
  const now = await saveTogether(store, items, suggest(store), again, here);
  assert.deepEqual(now.items.map((item) => item.at), ["saved", "saved", "saved"]);
  assert.equal(accounts(store).length, 1);
  assert.deepEqual(imports(store).map((r) => r.reconciliation), ["reconciled", "reconciled", "reconciled"]);
  // the next month is the same account's at once
  const [next] = await papers(store, paper(10, 81_111, 90_000));
  assert.ok(isPlain(next!) && "held" in found(next).target && found(next).target.because === "balance");
  // with a month missing between, nothing says whose it is: it is asked, and no second account is made on the quiet
  const [late] = await papers(store, paper(12, 95_000, 99_000));
  assert.equal(lookOf(found(late)), "whose");
  const target = found(late).target;
  assert.deepEqual("fresh" in target && target.maybe?.map((account) => account.id), [accounts(store)[0]!.id]);
  assert.equal((await saveTogether(store, [late!], suggest(store), again, here)).saved.length, 0);
});

test("a card's new number with the old balance is asked of once, for all the statements that name it; the answer is kept for each", async () => {
  const start = async () => {
    const store = await empty();
    await saveTogether(store, await papers(store, paper(7, -10_000, -20_003, "1234", "credit")), suggest(store), again, here);
    return { store, id: accounts(store)[0]!.id, items: alike(await papers(store, paper(8, -20_003, -31_000, "9876", "credit"), paper(9, -31_000, -40_000, "9876", "credit"), paper(9, -5_000, -6_000, "5555", "credit"))) };
  };
  const answered = (store: Store, items: readonly Item[], into: string) => readyAgain(store, items.map((item) => (item.at === "found" && item.statement.account.last4 === "9876" ? { ...item, read: { ...item.read, into } } : item)), suggest(store), again);
  const { store, id, items } = await start();
  // (the second month carries on from the first, which is not in yet: it waits for the same answer)
  assert.deepEqual(items.map((item) => lookOf(found(item))), ["whose", "whose", null]);
  const asked = askedOnce(items.slice(0, 2));
  assert.ok(asked && "fresh" in asked && asked.because === "renewed");
  assert.deepEqual(asked && "fresh" in asked && asked.maybe?.map((account) => account.id), [id]);
  assert.equal(askedOnce(items.slice(2)), null);
  assert.equal(askedOnce(items), null, "of two numbers nothing can be asked at once");
  // left unanswered, the others go in and these stay; so does the question
  const unsaid = await saveTogether(store, items, suggest(store), again, here);
  assert.deepEqual(unsaid.items.map((item) => item.at), ["found", "found", "saved"]);
  assert.deepEqual(unsaid.items.slice(0, 2).map((item) => lookOf(found(item))), ["whose", "whose"]);
  // it is the same card: both go into it, and the next with that number needs no asking
  const same = await answered(store, unsaid.items, id);
  assert.ok(same.slice(0, 2).every(isPlain));
  assert.equal((await saveTogether(store, same, suggest(store), again, here)).saved.length, 2);
  assert.deepEqual(accounts(store).map((account) => account.last4).sort(), ["1234", "5555"]);
  const [next] = await papers(store, paper(11, -50_000, -60_000, "9876", "credit")), target = found(next).target;
  assert.ok(isPlain(next!) && "held" in target && target.held.id === id && target.because === "number");
  // it is a new one: both go into one new account
  const other = await start(), fresh = await answered(other.store, other.items, NEW);
  assert.ok(fresh.every(isPlain));
  assert.equal((await saveTogether(other.store, fresh, suggest(other.store), again, here)).saved.length, 3);
  assert.deepEqual(accounts(other.store).map((account) => account.last4).sort(), ["1234", "5555", "9876"]);
});

test("a chequing and a savings account with one member's number, shown as two new accounts, are saved as two with one press", async () => {
  const store = await empty();
  const items = await papers(store, paper(7, 50_001, 61_111, "4567"), paper(7, 900_001, 910_007, "4567", "savings"), paper(8, 61_111, 70_007, "4567"), paper(8, 910_007, 920_009, "4567", "savings"));
  const now = await saveTogether(store, items, suggest(store), again, here);
  assert.equal(now.saved.length, 4);
  assert.deepEqual(accounts(store).map((account) => [account.kind, account.last4]).sort(), [["chequing", "4567"], ["savings", "4567"]]);
  for (const account of accounts(store)) assert.equal(txns(store, account.id).length, 4, account.kind);
  // on another day, with the one kept and the other new, it is asked: which kind the first was made as may have been a guess
  const other = await empty();
  await saveTogether(other, await papers(other, paper(7, 50_001, 61_111, "4567")), suggest(other), again, here);
  assert.equal(lookOf(found((await papers(other, paper(8, 900_001, 910_007, "4567", "savings")))[0])), "whose");
});
