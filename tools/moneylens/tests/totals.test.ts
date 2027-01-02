/**
 * What a statement adds its lines up in is none of them (Steve, 1 January 2027: "Closing totals", with a day on it, had
 * been read as a transaction, and was the month over again). In a PDF, in a table, and where one was kept before this.
 * Every statement here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { preview, save } from "../src/app/incoming";
import { readFile } from "../src/app/importing";
import { accounts, BOOK, everyTxn, groupOf, imports, storedTxns, txns } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { joinAccounts, listed, removeImport } from "../src/app/transactions";
import { newId } from "../src/core/ids";
import type { ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfPage, PdfRun } from "../src/core/pdftext";
import { reconcile } from "../src/core/reconcile";
import { isTotals } from "../src/core/sums";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { tenth, width } from "./pdfsamples";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const run = (text: string, x: number, y: number, size = 9): PdfRun => ({ text, x, y, w: tenth(width(text, size)), h: size });
const endingRun = (text: string, edge: number, y: number, size = 9): PdfRun => ({ text, x: tenth(edge - width(text, size)), y, w: tenth(width(text, size)), h: size });

test("a sum says so in words that no shop has; \"Total\" and a name is left alone", () => {
  for (const said of ["Closing totals", "CLOSING TOTALS", "Closing total", "Opening totals", "Totals", "Subtotal", "Sub-total", "Grand total", "Page totals", "Total for this period", "Total of all withdrawals", "Total deposits", "Total payments and credits",
    "Totaux", "Totaux de clôture", "Sous-total", "合计", "本期合计", "总计", "小計"]) assert.ok(isTotals(said), said);
  for (const shop of ["TOTAL", "TOTAL WINE & MORE", "TOTAL PET #114", "TOTAL CREDIT RECOVERY", "TOTAL FITNESS MONTHLY", "TOTAL FOR HER SPA", "TOTALLY TOFU", "Closing costs", "TOTAL TOOLS 0042", "CAFE TOTAL", "合计小吃店", "会计师事务所", ""]) assert.ok(!isTotals(shop), shop);
});

/** A bank account's page: a day, words, what went out, what came in and the balance; each row as written. */
const bankPage = (rows: readonly (readonly [day: string, words: string, out?: string, into?: string, balance?: string])[], after: PdfRun[] = []): PdfPage => ({
  width: 612, height: 792,
  runs: [
    run("Sample Bank", 54, 30), run("Chequing account statement", 54, 44), run("Account number: 00123-4567890", 54, 58), run("For the period Oct. 1, 2026 to Oct. 31, 2026", 54, 72),
    run("Date", 54, 100), run("Description", 110, 100), endingRun("Withdrawals ($)", 380, 100), endingRun("Deposits ($)", 470, 100), endingRun("Balance ($)", 560, 100),
    ...rows.flatMap(([day, words, out, into, balance], i) => {
      const y = 120 + 13 * i;
      return [...(day ? [run(day, 54, y)] : []), run(words, 110, y), ...(out ? [endingRun(out, 380, y)] : []), ...(into ? [endingRun(into, 470, y)] : []), ...(balance ? [endingRun(balance, 560, y)] : [])];
    }),
    ...after,
  ],
});
const one = (pages: readonly PdfPage[]): ParsedStatement => {
  const read = readPdfStatement([...pages]);
  assert.ok(read.ok, read.ok ? "" : read.error);
  assert.equal(read.statements.length, 1);
  return read.statements[0]!;
};
const MONTH = [["Oct. 1", "Opening balance", "", "", "1,000.00"], ["Oct. 2", "CAFE MAPLE #12", "4.50", "", "995.50"], ["Oct. 15", "PAYROLL DEPOSIT ACME WIDGETS", "", "2,500.00", "3,495.50"], ["Oct. 20", "RENT", "1,600.00", "", "1,895.50"]] as const;

test("a PDF's sum is no line, with its day or without, with the balance beside it or not; and the sums agree", () => {
  for (const [what, last] of Object.entries({
    "on a day": ["Oct. 31", "Closing totals", "1,604.50", "2,500.00"],
    "on a day, with the balance": ["Oct. 31", "Closing totals", "1,604.50", "2,500.00", "1,895.50"],
    "on no day": ["", "Closing totals", "1,604.50", "2,500.00"],
    "one way only": ["Oct. 31", "Total withdrawals", "1,604.50"],
    "a balance that has both ways beside it": ["Oct. 31", "Closing balance", "1,604.50", "2,500.00", "1,895.50"],
  } as const)) {
    const statement = one([bankPage([...MONTH, last])]);
    assert.deepEqual(statement.lines.map((line) => [line.posted, line.amount, line.description]), [["2026-10-02", -450, "CAFE MAPLE #12"], ["2026-10-15", 250000, "PAYROLL DEPOSIT ACME WIDGETS"], ["2026-10-20", -160000, "RENT"]], what);
    assert.deepEqual([statement.opening, statement.closing, statement.unread], [100000, 189550, 0], what);
    assert.equal(reconcile(statement.lines, statement.opening, statement.closing).status, "reconciled", what);
  }
});

test("money both ways in one row is no transaction whatever it is called, and is said to be unread; a shop called Total is one", () => {
  const strange = one([bankPage([...MONTH, ["Oct. 31", "ACTIVITY", "1,604.50", "2,500.00"]])]);
  assert.deepEqual([strange.lines.length, strange.unread], [3, 1]);
  const shop = one([bankPage([...MONTH, ["Oct. 21", "TOTAL WINE & MORE", "31.20", "", "1,864.30"]])]);
  assert.deepEqual(shop.lines.at(-1), { posted: "2026-10-21", amount: -3120, description: "TOTAL WINE & MORE", balance: 186430 });
  // (a column that says 0.00 for the way it did not go is no money that way)
  const zeros = one([bankPage([["Oct. 2", "CAFE MAPLE #12", "4.50", "0.00", "995.50"], ["Oct. 15", "PAYROLL DEPOSIT ACME WIDGETS", "0.00", "2,500.00", "3,495.50"]])]);
  assert.deepEqual(zeros.lines.map((line) => line.amount), [-450, 250000]);
});

test("nor is a table's, in a file or pasted, with a day in it", () => {
  const HINTS = { kind: "chequing" as const, currency: "CAD", today: "2026-11-28" };
  const table = ["Date,Description,Withdrawals,Deposits,Balance", "2026-10-02,CAFE MAPLE #12,4.50,,995.50", "2026-10-15,PAYROLL DEPOSIT ACME WIDGETS,,2500.00,3495.50", "2026-10-20,RENT,1600.00,,1895.50", "2026-10-31,Closing totals,1604.50,2500.00,"];
  for (const text of [table.join("\n"), table.join("\n").replace(/,/g, "\t"), table.join("\n").replace("2026-10-31", "")]) {
    const read = readFile(bytesOf(text), HINTS);
    assert.equal(read.is, "read");
    if (read.is !== "read") continue;
    assert.deepEqual(read.statements[0]!.lines.map((line) => line.amount), [-450, 250000, -160000]);
  }
});

/** A vault into which such a row was saved, as it was before. */
async function before(): Promise<{ store: Store; account: string; importId: string; sum: string }> {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf(["Date,Description,Amount,Balance", "2026-10-02,CAFE MAPLE #12,-4.50,995.50", "2026-10-15,PAYROLL DEPOSIT ACME WIDGETS,2500.00,3495.50", "2026-10-20,RENT,-1600.00,1895.50"].join("\n")), { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.ok(read.is === "read" && save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented chequing", kind: "chequing" } }).ok);
  const account = accounts(store)[0]!.id, record = imports(store)[0]!, sum = newId();
  assert.ok(store.add("txn", groupOf(account), { id: sum, account, posted: "2026-10-31", amount: 89550, description: "Closing totals", importId: record.id, parser: "pdf", category: "card-payment" }).ok);
  return { store, account, importId: record.id, sum };
}

test("one that was kept before is no longer shown and counts nowhere; the person's own line of that name stays", async () => {
  const { store, account, sum } = await before();
  assert.equal(everyTxn(store).length, 4);
  assert.deepEqual([storedTxns(store).length, txns(store).length, txns(store, account).length, listed(store).total], [3, 3, 3, 3]);
  assert.equal(listed(store, { search: "totals" }).total, 0);
  const { totals } = overviewOf(store, { month: "2026-10", today: "2026-11-28" }).currencies[0]!;
  assert.deepEqual([totals.income, totals.spending], [250000, 160450]);
  // typed in by hand, it is what somebody called a purchase
  assert.ok(store.add("txn", groupOf(account), { id: newId(), account, posted: "2026-10-21", amount: -900, description: "Totals" }).ok);
  assert.equal(listed(store).total, 4);
  assert.ok(store.get(sum), "and what was kept is kept");
});

test("it goes where its account goes, and with its statement", async () => {
  const { store, account, importId, sum } = await before();
  const other = newId();
  assert.ok(store.add("account", BOOK, { id: other, name: "Invented other", kind: "chequing", currency: "CAD" }).ok);
  assert.deepEqual(joinAccounts(store, other, account), { ok: true });
  assert.equal(store.get(sum)?.account, other);
  const gone = removeImport(store, importId);
  assert.ok(gone.ok && gone.removed.length === 4);
  assert.deepEqual([everyTxn(store).length, imports(store).length], [0, 0]);
});
