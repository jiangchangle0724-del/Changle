// C31: a year's report. Invented accounts, merchants and transactions only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewData } from "../src/app/overview";
import { reportCsv, reportName, reportOf, yearToOpen, type ReportCurrency } from "../src/app/report";
import { summarize } from "../src/core/analytics";
import { parseCsv } from "../src/core/csv";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

/** The other side of a move, in an account not kept here: since C45 a pair counts only when both lines name each other. */
const OTHER = idOf(4242);
const otherSide = (store: Store, of: Txn, id: string): Txn => {
  assert.ok(store.add("txn", groupOf(OTHER), { id, account: OTHER, posted: of.posted, amount: -of.amount, description: "INVENTED OTHER SIDE", pair: of.id } as unknown as Value).ok);
  return of;
};


const A = idOf(1), B = idOf(2), C = idOf(3), D = idOf(4);
async function vault() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id = A, currency = "CAD", closed = false) => assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: "INVENTED UNKNOWN SHOP", ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  account();
  return { store, line, account };
}
const zeros = (): number[] => Array(12).fill(0);
const at = (month: number, amount: number): number[] => zeros().map((_, i) => i === month - 1 ? amount : 0);
const one = (report: ReturnType<typeof reportOf>, currency = "CAD"): ReportCurrency => report.currencies.find((c) => c.currency === currency)!;

test("no lines: no years, no year, no currencies", async () => {
  const { store } = await vault();
  assert.deepEqual(reportOf(store, "2026"), { years: [], year: null, currencies: [] });
});

test("the years are those with lines in kept accounts, newest first; a year without lines gives the newest", async () => {
  const { store, line, account } = await vault();
  account(B, "CAD", true);
  line("2019-05-01", -100, { account: B }); // a closed account's year is not one
  line("2024-02-01", -100, { account: idOf(99) }); // nor one of an account no longer there
  line("2025-12-31", -100);
  line("2023-01-01", -100);
  line("2026-01-01", -100);
  line("2025-03-03", -100);
  const report = reportOf(store, "2030");
  assert.deepEqual(report.years, ["2026", "2025", "2023"]);
  assert.equal(report.year, "2026");
  assert.equal(reportOf(store).year, "2026");
  assert.equal(reportOf(store, "2023").year, "2023");
  assert.equal(reportOf(store, "2019").year, "2026");
  // in January it opens on the year that is over, once there is one
  assert.deepEqual(["2026-12-31", "2027-01-01", "2027-01-31", "2027-02-01"].map((day) => yearToOpen(day)), [undefined, "2026", "2026", undefined]);
  assert.equal(reportOf(store, yearToOpen("2028-01-05")).year, "2026", "none of its own: the newest");
});

test("the totals are summarize's, for the year and for each month; lines of other years are left out", async () => {
  const { store, line } = await vault();
  line("2025-12-31", -999, { category: "dining" });
  line("2027-01-01", -999, { category: "dining" });
  line("2026-01-01", -1000, { category: "dining" });
  line("2026-01-31", 50000, { category: "pay" });
  line("2026-02-28", -300, { category: "groceries" });
  line("2026-03-01", -200);
  line("2026-06-15", 700);
  line("2026-12-31", -400, { category: "dining" });
  const report = reportOf(store, "2026");
  const { entries, kindOf } = overviewData(store, { from: "0000-01-01", to: "9999-12-31", asOf: "9999-12-31" });
  const year = summarize(entries, kindOf, { from: "2026-01-01", to: "2026-12-31" }).CAD!;
  const c = one(report);
  assert.equal(c.income.total, year.income); assert.equal(c.spending.total, year.spending); assert.equal(c.net.total, year.net);
  assert.equal(c.spending.total, 1000 + 300 + 200 + 400);
  const ends = ["31", "28", "31", "30", "31", "30", "31", "31", "30", "31", "30", "31"];
  for (let i = 0; i < 12; i++) {
    const m = String(i + 1).padStart(2, "0");
    const month = summarize(entries, kindOf, { from: `2026-${m}-01`, to: `2026-${m}-${ends[i]}` }).CAD;
    assert.equal(c.income.months[i], month?.income ?? 0, `income ${m}`);
    assert.equal(c.spending.months[i], month?.spending ?? 0, `spending ${m}`);
    assert.equal(c.net.months[i], month?.net ?? 0, `net ${m}`);
  }
  assert.deepEqual(c.spendingRows.find((r) => r.category === "dining"), { category: "dining", months: [1000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 400], total: 1400 });
  assert.deepEqual(c.incomeRows, [{ category: "pay", months: at(1, 50000), total: 50000 }]);
  // each row's months add up to its total
  for (const r of [c.income, c.spending, c.net, c.unsortedIn, c.unsortedOut, ...c.incomeRows, ...c.spendingRows]) assert.equal(r.months.reduce((a, b) => a + b, 0), r.total);
});

test("February has its 29th in a leap year, and the 29th is not lost", async () => {
  const { store, line } = await vault();
  line("2028-02-29", -250, { category: "dining" });
  line("2028-03-01", -100, { category: "dining" });
  const c = one(reportOf(store, "2028"));
  assert.deepEqual(c.spendingRows[0]!.months, [0, 250, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test("a split counts by its parts, a refund lowers its category, and moves are no category and no total", async () => {
  const { store, line } = await vault();
  line("2026-04-02", -1000, { splits: [{ amount: -600, category: "groceries" }, { amount: -300, category: "dining" }, { amount: -100, category: null }] });
  line("2026-04-03", -500, { category: "shopping" });
  line("2026-05-03", 200, { category: "shopping" }); // a refund
  line("2026-04-04", -2500, { category: "transfer" });
  // (to a card whose own lines are here for that day: with none of them it would be what was spent, cardpaid.test.ts)
  assert.ok(store.add("account", BOOK, { id: idOf(902), name: "Invented card", kind: "credit", currency: "CAD" }).ok);
  assert.ok(store.add("txn", groupOf(idOf(902)), { id: idOf(903), account: idOf(902), posted: "2026-04-01", amount: -1, description: "INVENTED", category: "transfer" }).ok);
  line("2026-04-05", -800, { category: "card-payment" });
  otherSide(store, line("2026-04-06", 4000, { pair: idOf(900) }), idOf(900));
  otherSide(store, line("2026-04-07", -700, { pair: idOf(901), splits: [{ amount: -700, category: "dining" }] }), idOf(901)); // a move, split or not
  const c = one(reportOf(store, "2026"));
  assert.deepEqual(c.spendingRows, [
    { category: "groceries", months: at(4, 600), total: 600 },
    { category: "dining", months: at(4, 300), total: 300 }, // (the same total: by the id)
    { category: "shopping", months: [0, 0, 0, 500, -200, 0, 0, 0, 0, 0, 0, 0], total: 300 },
  ]);
  assert.deepEqual(c.unsortedOut, { months: at(4, 100), total: 100 });
  assert.equal(c.spending.total, 600 + 300 + 300 + 100);
  assert.deepEqual(c.spending.months, [0, 0, 0, 1500, -200, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(c.income.total, 0);
  assert.deepEqual(c.incomeRows, []);
  assert.equal(c.movedOut, 2500 + 800 + 700 + 1); assert.equal(c.movedIn, 4000);
  assert.ok(![...c.spendingRows, ...c.incomeRows].some((r) => ["transfer", "card-payment", "investing"].includes(r.category)));
});

test("the uncategorized are apart, in and out; a category that comes to nothing over the year still has its row", async () => {
  const { store, line } = await vault();
  line("2026-07-01", -120);
  line("2026-07-02", 80);
  line("2026-08-01", 30000, { category: "pay" });
  line("2026-09-01", -45, { category: "fees" });
  line("2026-10-01", 45, { category: "fees" });
  const c = one(reportOf(store, "2026"));
  assert.deepEqual(c.unsortedOut, { months: at(7, 120), total: 120 });
  assert.deepEqual(c.unsortedIn, { months: at(7, 80), total: 80 });
  assert.deepEqual(c.spendingRows, [{ category: "fees", months: [0, 0, 0, 0, 0, 0, 0, 0, 45, -45, 0, 0], total: 0 }]);
  assert.equal(c.income.total, 30080);
  assert.ok(![...c.spendingRows, ...c.incomeRows].some((r) => (r.category as string | null) === null));
});

test("the person's own categories count as their kind; currencies stay apart, the busiest first", async () => {
  const { store, line, account } = await vault();
  account(B, "USD"); account(C, "JPY");
  store.add("category", BOOK, { id: idOf(70), kind: "expense", zh: "宠物", en: "Pets" });
  store.add("category", BOOK, { id: idOf(71), kind: "transfer", zh: "存钱", en: "Saving" });
  line("2026-03-01", -100, { category: idOf(70) });
  line("2026-03-02", -100, { category: idOf(71) });
  for (const d of ["01", "02", "03"]) line(`2026-03-${d}`, -10, { account: B, category: "dining" });
  line("2026-03-04", -5000, { account: C, category: "dining" });
  const report = reportOf(store, "2026");
  assert.deepEqual(report.currencies.map((c) => [c.currency, c.spending.total]), [["USD", 30], ["CAD", 100], ["JPY", 5000]]);
  assert.deepEqual(one(report).spendingRows.map((r) => r.category), [idOf(70)]);
  assert.equal(one(report).movedOut, 100);
  assert.deepEqual(one(report, "USD").spendingRows, [{ category: "dining", months: at(3, 30), total: 30 }]);
});

test("a closed account's lines are left out, as the overview leaves them", async () => {
  const { store, line, account } = await vault();
  account(D, "CAD", true);
  line("2026-01-05", -100, { category: "dining" });
  line("2026-01-05", -9999, { account: D, category: "dining" });
  line("2026-01-05", 9999, { account: D, category: "pay" });
  const report = reportOf(store, "2026");
  assert.equal(report.currencies.length, 1);
  assert.equal(one(report).spending.total, 100);
  assert.deepEqual(one(report).incomeRows, []);
  store.change(A, { closed: true });
  assert.deepEqual(reportOf(store, "2026"), { years: [], year: null, currencies: [] });
});

test("the CSV: BOM, CRLF, the header in each language, a formula-looking name guarded, amounts as decimals", async () => {
  const { store, line, account } = await vault();
  account(C, "JPY");
  store.add("category", BOOK, { id: idOf(70), kind: "expense", zh: "=HYPERLINK(\"x\")", en: "@SUM(1,2)" });
  line("2026-01-10", 250075, { category: "pay" });
  line("2026-02-10", -123456, { category: idOf(70) });
  line("2026-02-11", -5, { category: "dining" });
  line("2026-03-01", -999);
  line("2026-12-31", -1500, { account: C, category: "dining" });
  const months = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map((m) => `2026-${m}`);
  for (const lang of ["zh", "en"] as const) {
    const csv = reportCsv(store, "2026", lang);
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.ok(csv.endsWith("\r\n"));
    assert.doesNotMatch(csv.replaceAll("\r\n", ""), /[\r\n]/);
    const rows = parseCsv(csv);
    assert.deepEqual(rows[0], lang === "zh" ? ["币种", "收支", "分类", ...months, "全年"] : ["Currency", "In or out", "Category", ...months, "Year"]);
    const [inWord, outWord, netWord, totals, unsorted] = lang === "zh" ? ["收入", "支出", "结余", "合计", "未分类"] : ["Money in", "Money out", "Left over", "Totals", "Uncategorized"];
    const pad = (...first: string[]) => [...first, ...Array(12 - first.length).fill("0.00")];
    assert.deepEqual(rows.slice(1), [
      ["CAD", totals, inWord, ...pad("2500.75"), "2500.75"],
      ["CAD", totals, outWord, ...pad("0.00", "1234.61", "9.99"), "1244.60"],
      ["CAD", totals, netWord, ...pad("2500.75", "-1234.61", "-9.99"), "1256.15"],
      ["CAD", inWord, lang === "zh" ? "工资" : "Pay", ...pad("2500.75"), "2500.75"],
      ["CAD", outWord, lang === "zh" ? "'=HYPERLINK(\"x\")" : "'@SUM(1,2)", ...pad("0.00", "1234.56"), "1234.56"],
      ["CAD", outWord, lang === "zh" ? "外食" : "Eating out", ...pad("0.00", "0.05"), "0.05"],
      ["CAD", outWord, unsorted, ...pad("0.00", "0.00", "9.99"), "9.99"],
      ["JPY", totals, inWord, ...Array(12).fill("0"), "0"],
      ["JPY", totals, outWord, ...Array(11).fill("0"), "1500", "1500"],
      ["JPY", totals, netWord, ...Array(11).fill("0"), "-1500", "-1500"],
      ["JPY", outWord, lang === "zh" ? "外食" : "Eating out", ...Array(11).fill("0"), "1500", "1500"],
    ]);
    // the guard comes before the quotes, as export.ts writes it
    assert.ok(csv.includes(lang === "zh" ? `"'=HYPERLINK(""x"")"` : `"'@SUM(1,2)"`));
  }
  assert.equal(reportName("2026"), "moneylens-report-2026.csv");
});

test("the CSV of an empty vault is its header alone", async () => {
  const { store } = await vault();
  assert.equal(reportCsv(store, "2026", "en").split("\r\n")[0], "\uFEFFCurrency,In or out,Category,2026-01,2026-02,2026-03,2026-04,2026-05,2026-06,2026-07,2026-08,2026-09,2026-10,2026-11,2026-12,Year");
  assert.equal(reportCsv(store, "2026", "en").split("\r\n").length, 2);
});
