// Files chosen together that name no account and look alike (kin.ts): which are one account's. One of each account's is
// looked at, the others go where it goes, and none goes into another's. Everything here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isOpen, lookOf, NEW, ready, readyAgain, saveTogether, type FoundItem, type Item, type Target } from "../src/app/batch";
import { readFile, reread, type Reading } from "../src/app/importing";
import { preview, save } from "../src/app/incoming";
import { kinOf, type Kin } from "../src/app/kin";
import { accounts } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { whose } from "../src/app/whose";
import type { Day } from "../src/core/dates";
import type { AccountKind, CsvLayout, ParsedStatement } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { dice } from "./seeded";
import { testVault } from "./vaulthelp";

type Line = readonly [day: Day, words: string, amount: number];
const TODAY = "2026-12-31", open = async (): Promise<Store> => openLedger(await testVault(), new MemoryCache());
const money = (cents: number): string => (cents / 100).toFixed(2);
const csv = (lines: readonly Line[], opening?: number): string => {
  let balance = opening ?? 0;
  return `Date,Description,Amount${opening === undefined ? "" : ",Balance"}\n${lines.map(([day, words, amount]) => `${day},${words},${money(amount)}${opening === undefined ? "" : `,${money((balance += amount))}`}`).join("\n")}\n`;
};
const month = (m: number, day: number): Day => `2026-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const daily = (m: number): Line[] => [[month(m, 2), "PEARBELL GROCER", -4_120 - m], [month(m, 6), "DUSKFOG COFFEE", -575], [month(m, 12), "BILL PAYMENT PINWHEEL MOBILE", -5_500], [month(m, 15), "BRIGHT FOUNDRY PAYROLL", 212_345], [month(m, 26), "PEARBELL GROCER", -6_310 - m]];
const savingsOf = (interest: number, each = 20_000) => (m: number): Line[] => [[month(m, 18), "TRANSFER FROM CHEQUING", each], [month(m, 28), "INTEREST PAID", interest + m]];

const suggest = (store: Store) => (statement: ParsedStatement, layout?: CsvLayout, crowd?: boolean): Target => {
  const found = whose(store, statement, layout, crowd);
  return found.to === "existing" ? { held: found.account, because: found.because } : { fresh: found.account, because: found.because, ...(found.maybe ? { maybe: found.maybe } : {}) };
};
const again = async (text: string, as: { kind: AccountKind; currency: string; layout?: CsvLayout }): Promise<Reading> => (as.layout ? reread(text, as.layout, { ...as, today: TODAY }) : readFile(bytesOf(text), { ...as, today: TODAY }));
/** The files as the list holds them once all are read. */
async function listOf(store: Store, texts: readonly string[]): Promise<Item[]> {
  const items: Item[] = [];
  for (const [key, text] of texts.entries()) {
    const reading = readFile(bytesOf(text), { currency: "CAD", today: TODAY });
    assert.ok(reading.is === "read" && reading.layout, `file ${key}`);
    items.push({ key, at: "found", ...(await ready(store, { from: "csv", statement: reading.statements[0]!, layout: reading.layout, text }, suggest(store), again)) });
  }
  return readyAgain(store, items, suggest(store), again);
}
const found = (item: Item | undefined): FoundItem => (assert.equal(item?.at, "found"), item as FoundItem);
const nameOf = (item: Item): string => { const { target } = found(item); return "held" in target ? target.held.name : target.fresh.name; };
/** The person looks at one of the list, says whose it is, and saves it; then the rest is made ready again. */
async function look(store: Store, items: readonly Item[], key: number, name: string): Promise<Item[]> {
  const item = found(items.find((one) => one.key === key)), known = accounts(store).find((account) => account.name === name);
  const now = await ready(store, { ...item.read, into: known?.id ?? NEW }, suggest(store), again), kind = "fresh" in item.target ? item.target.fresh.kind : item.target.held.kind;
  const saved = save(store, preview(store, now.statement, known?.id ?? ""), { account: known?.id ?? { name, kind }, layout: item.read.layout! });
  assert.ok(saved.ok, `${name}: ${saved.ok ? "" : saved.why}`);
  return readyAgain(store, items.map((one): Item => (one.key === key ? { key, at: "saved", account: saved.account, added: saved.added, skipped: 0, filled: 0 } : one)), suggest(store), again);
}

test("half a year of a chequing and a savings account, twelve files in any order: one of each is looked at, and the rest go in with one press", async () => {
  for (const balances of [false, true]) {
    const store = await open(), of = (lines: (m: number) => Line[], opening: number) => [7, 8, 9, 10, 11, 12].map((m) => csv(lines(m), balances ? opening + [7, 8, 9, 10, 11, 12].filter((n) => n < m).reduce((sum, n) => sum + lines(n).reduce((n2, l) => n2 + l[2], 0), 0) : undefined));
    const a = of(daily, 123_456), b = of(savingsOf(310), 900_001), texts = [b[3]!, a[0]!, a[5]!, b[0]!, b[1]!, a[2]!, a[1]!, b[5]!, a[4]!, b[2]!, b[4]!, a[3]!];
    let items = await listOf(store, texts);
    const names = (): string[] => items.map(nameOf);
    assert.deepEqual(names(), texts.map((text) => (a.includes(text) ? "Chequing 1" : "Savings 1")), "two accounts, each called what it is");
    assert.ok(items.every((item) => lookOf(found(item)) === "guessed"), "each looked at once, and nothing else asked (no file says which way its money went, but the others do)");
    items = await look(store, items, 1, "Daily");
    assert.deepEqual(items.flatMap((item) => (item.at === "found" && "held" in item.target ? [[item.key, item.target.held.name, lookOf(item)]] : [])), texts.flatMap((text, key) => (a.includes(text) && key !== 1 ? [[key, "Daily", null]] : [])));
    items = await look(store, items, 0, "Put by");
    const { items: done, saved } = await saveTogether(store, items, suggest(store), again, () => true);
    assert.equal(saved.length, 10);
    const id = (name: string): string => accounts(store).find((account) => account.name === name)!.id;
    assert.deepEqual(done.map((item) => item.at === "saved" && item.account), texts.map((text) => id(a.includes(text) ? "Daily" : "Put by")));
  }
});

test("the next month's two files find the two accounts by themselves", async () => {
  const store = await open();
  let items = await listOf(store, [csv(daily(7)), csv(savingsOf(310)(7))]);
  items = await look(store, await look(store, items, 0, "Daily"), 1, "Put by");
  const next = await listOf(store, [csv(savingsOf(310)(8)), csv(daily(8))]);
  assert.deepEqual(next.map((item) => [nameOf(item), lookOf(found(item))]), [["Put by", null], ["Daily", null]]);
});

test("two savings accounts are told apart by what they are paid, and asked about where that is the same", async () => {
  const store = await open(), group = async (...texts: string[]): Promise<number> => {
    const files = texts.map((text, key) => { const reading = readFile(bytesOf(text), { currency: "CAD", today: TODAY }); assert.ok(reading.is === "read" && reading.layout); return { key, statement: reading.statements[0]!, layout: reading.layout }; });
    const kin: Map<number, Kin> = kinOf(store, files);
    assert.ok([...kin.values()].every((one) => one.crowd));
    return new Set([...kin.values()].map((one) => one.group)).size;
  };
  const one = savingsOf(310), other = savingsOf(4_100, 35_000), twin = savingsOf(330, 20_000);
  assert.equal(await group(csv(one(7)), csv(other(7)), csv(other(8)), csv(one(8)), csv(one(9)), csv(other(9))), 2);
  assert.equal(await group(csv(one(7)), csv(twin(7)), csv(twin(8)), csv(one(8))), 4, "nothing says whose each is, so each is asked about");
});

test("one account's months are one account's, and nobody speaks of a crowd", async () => {
  const store = await open(), items = await listOf(store, [csv(daily(9)), csv(daily(7)), csv(daily(8))]);
  assert.deepEqual(items.map(nameOf), ["Chequing 1", "Chequing 1", "Chequing 1"]);
  // the same file chosen twice is one account's too
  assert.deepEqual((await listOf(store, [csv(daily(7)), csv(daily(7))])).map(nameOf), ["Chequing 1", "Chequing 1"]);
});

const SHOPS = ["PEARBELL GROCER", "DUSKFOG COFFEE", "MOSSBANK FUEL", "QUILLMOSS SUSHI", "KITEFIELD BOOKS", "THORNBERRY MARKET", "WILLOW PHARMACY", "E-TRANSFER SENT MIRA FERNSBY", "E-TRANSFER SENT OTTO QUILL", "ATM WITHDRAWAL", "TFR-TO C/C", "MOONWARE", "STREAMBOX", "NUTHATCH GYM", "PAPERRAIL TRANSIT", "FERNGATE BAKERY"];

test("forty invented households, all their files chosen at once: none goes into another's account, and little more than one of each is looked at", async () => {
  let looks = 0, files = 0, accountsIn = 0;
  for (let k = 1; k <= 40; k++) {
    const { next, int, pick } = dice(k * 7_919), store = await open(), balances = next() < 0.5, months = pick([3, 6]);
    const kinds = ["daily", ...(next() < 0.85 ? ["savings"] : []), ...(next() < 0.3 ? ["tax free"] : []), ...(next() < 0.25 ? ["bills"] : [])], all: { kind: string; text: string }[] = [];
    for (const kind of kinds) {
      const own = kind === "bills" ? ["ALDER COURT STRATA FEE", "BILL PAYMENT GLOWFERN HYDRO", "HEARTHSTONE MORTGAGE", "WILLOW MUTUAL INSURANCE", pick(SHOPS)] : [...SHOPS].sort(() => next() - 0.5).slice(0, int(8, 12)), pays = int(140_000, 260_000), earns = int(10, 6_000), puts = pick([10_000, 15_000, 20_000, 50_000]);
      let balance = int(20_000, 900_000);
      for (let m = 6; m < 6 + months; m++) {
        const lines: Line[] = [];
        if (kind === "daily" || kind === "bills") {
          for (let i = kind === "daily" ? int(12, 40) : int(4, 9); i > 0; i--) lines.push([month(m, int(1, 28)), pick(own), -int(300, 18_000)]);
          lines.push(kind === "daily" ? [month(m, 15), "BRIGHT FOUNDRY PAYROLL", pays] : [month(m, 3), "TRANSFER FROM CHEQUING", puts * 5]);
        } else {
          for (let i = int(0, 2); i > 0; i--) lines.push([month(m, int(2, 26)), "TRANSFER FROM CHEQUING", next() < 0.4 ? int(1_000, 90_000) : puts]);
          lines.push([month(m, 28), "INTEREST PAID", Math.round(earns * (0.9 + next() * 0.2))]);
        }
        lines.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
        all.push({ kind, text: csv(lines, balances ? balance : undefined) });
        balance += lines.reduce((n, l) => n + l[2], 0);
      }
    }
    all.sort(() => next() - 0.5);
    files += all.length;
    accountsIn += kinds.length;
    let items = await listOf(store, all.map((file) => file.text));
    const into = (): void => { for (const item of items) if (item.at === "saved") assert.equal(accounts(store).find((account) => account.id === item.account)?.name, all[item.key]!.kind, `household ${k}${balances ? " with balances" : ""}: a file of ${all[item.key]!.kind}`); };
    for (let round = 0; round < all.length + 2; round++) {
      items = (await saveTogether(store, items, suggest(store), again, () => true)).items;
      into();
      const wait = items.find(isOpen);
      if (!wait) break;
      looks++;
      items = await look(store, items, wait.key, all[wait.key]!.kind);
    }
    assert.ok(items.every((item) => item.at === "saved"), `household ${k}: all of them are in`);
  }
  assert.ok(looks < accountsIn * 1.6, `${looks} looks for ${accountsIn} accounts, ${files} files`);
});
