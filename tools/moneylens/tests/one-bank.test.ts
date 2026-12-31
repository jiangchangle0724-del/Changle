// Several accounts at one bank, whose CSV exports all look the same and name no account: each file finds its own by the
// lines and balances the accounts have (whose.ts, `signOf`), and is asked about where those do not say.
// Every household, account and line here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, reread } from "../src/app/importing";
import { preview, save } from "../src/app/incoming";
import { accounts } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { whose, type Whose } from "../src/app/whose";
import { savings } from "../src/core/kinds";
import { addDays, type Day } from "../src/core/dates";
import type { AccountKind, CsvLayout, ParsedStatement } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { dice } from "./seeded";
import { testVault } from "./vaulthelp";

type Line = readonly [day: Day, words: string, amount: number];
const TODAY = "2026-12-31", open = async (): Promise<Store> => openLedger(await testVault(), new MemoryCache());
const money = (cents: number): string => (cents / 100).toFixed(2);
/** An export: with a balance after each line, counted on from `opening`, or without. */
const csv = (lines: readonly Line[], opening?: number): string => {
  let balance = opening ?? 0;
  return `Date,Description,Amount${opening === undefined ? "" : ",Balance"}\n${lines.map(([day, words, amount]) => `${day},${words},${money(amount)}${opening === undefined ? "" : `,${money((balance += amount))}`}`).join("\n")}\n`;
};
const readOf = (text: string, kind?: AccountKind, layout?: CsvLayout): { statement: ParsedStatement; layout: CsvLayout } => {
  const reading = layout ? reread(text, layout, { currency: "CAD", today: TODAY, ...(kind ? { kind } : {}) }) : readFile(bytesOf(text), { currency: "CAD", today: TODAY, ...(kind ? { kind } : {}) });
  assert.ok(reading.is === "read" && reading.layout);
  return { statement: reading.statements[0]!, layout: reading.layout };
};
const asked = (store: Store, text: string): Whose => { const { statement, layout } = readOf(text); return whose(store, statement, layout); };
/** Puts a file into the account called `name`, made with its first one. */
function put(store: Store, name: string, text: string, kind: AccountKind = "chequing"): void {
  const known = accounts(store).find((a) => a.name === name), { layout } = readOf(text), { statement } = readOf(text, known?.kind ?? kind, layout);
  assert.ok(save(store, preview(store, statement, known?.id ?? ""), { account: known?.id ?? { name, kind }, layout }).ok);
}
/** What was said of a file: the account's name and why, "new", or "?" with those it may be. */
const said = (found: Whose): string => (found.to === "existing" ? `${found.account.name} ${found.because}` : found.maybe?.length ? `? ${found.maybe.map((a) => a.name).join(", ")}` : `new ${found.account.kind}`);

const month = (m: number, day: number): Day => `2026-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const daily = (m: number): Line[] => [[month(m, 2), "PEARBELL GROCER", -4_120 - m], [month(m, 6), "DUSKFOG COFFEE", -575], [month(m, 12), "BILL PAYMENT PINWHEEL MOBILE", -5_500], [month(m, 15), "BRIGHT FOUNDRY PAYROLL", 212_345], [month(m, 18), "TRANSFER TO SAVINGS", -20_000], [month(m, 26), "PEARBELL GROCER", -6_310 - m]];
const put_by = (m: number): Line[] => [[month(m, 8), "DEPOSIT", 3_000 + m], [month(m, 18), "TRANSFER FROM CHEQUING", 20_000], [month(m, 28), "INTEREST PAID", 113 + m]];

test("the second account of a bank is not put into the first: its lines are others, for the same days", async () => {
  for (const balance of [undefined, 123_456]) {
    const store = await open();
    put(store, "Daily", csv(daily(8), balance));
    assert.equal(said(asked(store, csv(put_by(8), balance && 90_001))), "new savings", "and it is told by its lines to be a savings account");
    put(store, "Put by", csv(put_by(8), balance && 90_001), "savings");
    // the next month each finds its own; the savings account's by what it opens with, where the file says
    assert.equal(said(asked(store, csv(daily(9), balance && 123_456 + daily(8).reduce((n, l) => n + l[2], 0)))), balance ? "Daily balance" : "Daily lines");
    assert.equal(said(asked(store, csv(put_by(9), balance && 90_001 + put_by(8).reduce((n, l) => n + l[2], 0)))), balance ? "Put by balance" : "? Put by, Daily", "once seen, money put in and interest could be another savings account's");
    put(store, "Put by", csv(put_by(9), balance && 90_001 + put_by(8).reduce((n, l) => n + l[2], 0)));
    if (!balance) assert.equal(said(asked(store, csv(put_by(10)))), "Put by lines", "from the third on it is taken for what it is");
  }
});

test("an export of the last ninety days is the account's that has the days it had before", async () => {
  const store = await open();
  put(store, "Daily", csv([...daily(6), ...daily(7), ...daily(8)]));
  put(store, "Other", csv([...daily(6), ...daily(7), ...daily(8)].map(([day, words, amount]) => [day, words, amount - 1_00] as const)));
  assert.equal(said(asked(store, csv([...daily(7), ...daily(8), ...daily(9)]))), "Daily lines", "the same shops, and other amounts");
  assert.equal(said(asked(store, csv([...daily(7), ...daily(8), ...daily(9)].map(([day, words, amount]) => [day, words, amount - 1_00] as const)))), "Other lines");
  // of a month neither has, the two have the same shops: a question
  assert.equal(said(asked(store, csv(daily(11)))), "? Daily, Other");
});

test("a person with one account is not asked, whatever a month brings; what does not fit it is a question", async () => {
  const store = await open();
  put(store, "Daily", csv(daily(8), 50_000));
  const closed = 50_000 + daily(8).reduce((n, l) => n + l[2], 0);
  assert.equal(said(asked(store, csv(daily(9), closed))), "Daily layout");
  assert.equal(said(asked(store, csv(daily(9), closed - 1_234))), "Daily layout", "a line between the two files came in too late for the first");
  assert.equal(said(asked(store, csv([[month(9, 13), "KITEFIELD BOOKS", -2_200], [month(9, 19), "MOSSBANK FUEL", -5_100]], 90_000))), "Daily layout", "other shops than ever before");
  assert.equal(said(asked(store, csv([[month(9, 13), "DEPOSIT", 2_200], [month(9, 19), "INTEREST PAID", 51]], 90_000))), "? Daily", "nothing in it is like what the account has, and it is what a savings account has");
  assert.equal(said(asked(store, csv([[month(8, 27), "DUSKFOG COFFEE", -575]], 90_000))), "? Daily", "one line, a day after the last the account has");
  assert.equal(said(asked(store, csv([[month(8, 12), "BILL PAYMENT PINWHEEL MOBILE", -5_500], [month(8, 28), "KITEFIELD BOOKS", -2_200]], 90_000))), "Daily layout", "one line it has, of an amount that is no round sum");
  assert.equal(said(asked(store, csv([[month(8, 18), "TRANSFER TO SAVINGS", -20_000], [month(8, 28), "KITEFIELD BOOKS", -2_200]], 90_000))), "? Daily", "a round sum the same day can be another account's");
  // the same file once more is still its own
  assert.equal(said(asked(store, csv(daily(8), 50_000))), "Daily layout");
});

test("a file is compared as its account's own layout reads it: the day before the month, or money out without a sign", async () => {
  // (every day of these can be a month, and nothing says that a purchase is money out: the person said both for the first)
  const open_ended = (m: string, cents: number): string => `Date,Description,Amount\n${m}/01/2026,PEARBELL GROCER,${money(4_100 + cents)}\n${m}/02/2026,DUSKFOG COFFEE,${money(575 + cents)}\n${m}/05/2026,BRIGHT FOUNDRY PAYROLL,${money(250_000 + cents)}\n${m}/08/2026,KITEFIELD BOOKS,${money(1_999 + cents)}\n`;
  const store = await open(), { layout } = readOf(open_ended("10", 0)), said_so: CsvLayout = { ...layout, dateStyle: "MDY", amount: { kind: "signed", columns: [{ column: 2 }], out: "plus" } };
  assert.notEqual(layout.dateStyle === "MDY" && layout.amount.kind === "signed" && layout.amount.out === "plus", true, "read by itself it is something else");
  const { statement } = readOf(open_ended("10", 0), "chequing", said_so);
  assert.ok(save(store, preview(store, statement, ""), { account: { name: "Daily", kind: "chequing" }, layout: said_so }).ok);
  assert.equal(said(asked(store, open_ended("10", 0))), "Daily layout", "the same file once more");
  assert.equal(said(asked(store, open_ended("11", 7))), "Daily layout", "and the month after it");
  assert.equal(said(asked(store, open_ended("10", 900))), "new chequing", "another account's, for the same days");
});

test("a file of another kind, or of a number nobody knows, is the account's that has its lines already", async () => {
  const store = await open();
  put(store, "Daily", csv(daily(8)));
  const paper = (lines: readonly Line[], last4?: string): ParsedStatement => ({ parser: "pdf", account: { kind: "chequing", currency: "CAD", ...(last4 ? { last4 } : {}) }, from: month(8, 1), to: month(8, 31), unread: 0, warnings: [],
    // (a bank's PDF has the day it was bought, its CSV the day it was taken)
    lines: lines.map(([day, words, amount]) => ({ posted: addDays(day, -1), description: `${words} VANCOUVER BC`, amount })) });
  assert.equal(said(whose(store, paper(daily(8)))), "Daily lines");
  assert.equal(said(whose(store, paper(daily(8), "4417"))), "Daily lines");
  assert.equal(said(whose(store, paper(daily(8).map(([day, words, amount]) => [day, words, amount - 7] as const)))), "new chequing", "other lines for those days: none of the accounts there are");
});

test("a savings account by its lines", () => {
  const of = (...words: string[]): boolean => savings({ parser: "csv", account: { currency: "CAD" }, lines: words.map((description) => ({ posted: "2026-08-01", amount: 100, description })), unread: 0, warnings: [] });
  assert.ok(of("INTEREST PAID") && of("DEPOSIT", "TRANSFER TO 1234567", "BONUS INTEREST") && of("Dépôt", "Intérêt"));
  assert.ok(!of("DEPOSIT", "TRANSFER FROM CHEQUING") && !of("INTEREST PAID", "PEARBELL GROCER") && !of());
});

const SHOPS = ["PEARBELL GROCER", "DUSKFOG COFFEE", "MOSSBANK FUEL", "QUILLMOSS SUSHI", "KITEFIELD BOOKS", "BILL PAYMENT PINWHEEL MOBILE", "BILL PAYMENT GLOWFERN HYDRO", "E-TRANSFER SENT MIRA FERNSBY", "ATM WITHDRAWAL", "TFR-TO C/C"];

test("sixty invented households with one to four accounts at a bank: no file goes into another's account, and one account is never asked about", async () => {
  let again = 0, found = 0;
  for (let k = 1; k <= 60; k++) {
    const { next, int, pick } = dice(k), store = await open(), balances = next() < 0.5, habit = pick(["monthly", "ninety", "once"] as const);
    const kinds = ["daily", ...(k % 4 ? ["savings"] : []), ...(k % 4 && next() < 0.35 ? ["tax free"] : []), ...(k % 4 && next() < 0.25 ? ["second"] : [])];
    const books = new Map(kinds.map((kind) => {
      const lines: Line[] = [];
      for (let m = 6; m <= 11; m++) {
        if (kind === "daily" || kind === "second") {
          for (let i = kind === "second" ? int(3, 10) : int(12, 40); i > 0; i--) lines.push([month(m, int(1, 28)), pick(SHOPS), -int(300, 18_000)]);
          for (const day of [15, 28]) lines.push([month(m, day), "BRIGHT FOUNDRY PAYROLL", int(140_000, 260_000)]);
        } else {
          for (let i = int(0, kind === "savings" ? 3 : 1); i > 0; i--) lines.push([month(m, int(2, 26)), "TRANSFER FROM CHEQUING", pick([10_000, 20_000, 50_000, int(1_000, 90_000)])]);
          lines.push([month(m, 28), "INTEREST PAID", int(3, 4_000)]);
        }
      }
      return [kind, { lines: lines.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), opening: int(20_000, 900_000) }] as const;
    }));
    const spans = habit === "once" ? [[6, 11]] : habit === "ninety" ? [[6, 8], [7, 9], [8, 10], [9, 11]] : [6, 7, 8, 9, 10, 11].map((m) => [m, m]);
    const made = new Set<string>();
    for (const [from, to] of spans) for (const kind of kinds) {
      const { lines, opening } = books.get(kind)!, first = month(from!, 1), some = lines.filter(([day]) => day >= first && day <= month(to!, 31));
      const text = csv(some, balances ? opening + lines.filter(([day]) => day < first).reduce((n, l) => n + l[2], 0) : undefined), is = asked(store, text);
      if (made.has(kind)) again++;
      if (is.to === "existing") {
        assert.equal(is.account.name, kind, `household ${k} (${habit}${balances ? ", balances" : ""}): ${kind} ${from}-${to} went to ${is.account.name}, ${is.because}`);
        found++;
      } else {
        assert.ok(!made.has(kind) || is.maybe?.some((a) => a.name === kind), `household ${k}: ${kind} ${from}-${to} is not among those it may be`);
        assert.ok(kinds.length > 1 || !made.has(kind), `household ${k}: asked about the one account it has`);
      }
      made.add(kind);
      put(store, kind, text, kind === "daily" || kind === "second" ? "chequing" : "savings");
    }
  }
  assert.ok(found > again * 0.8, `${found} of the ${again} files after an account's first found it by themselves`);
});
