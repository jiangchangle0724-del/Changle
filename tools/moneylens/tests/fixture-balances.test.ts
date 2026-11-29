/**
 * An invented CSV copy whose balances follow from its invented amounts (IMP-9, ACC-2): read back, it reconciles as the
 * original did, and is off by as much where the original was off. Every "real" file in here is made up for the test.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readAnyCsv, type CsvHints, type CsvRead } from "../src/core/anycsv";
import { reconcile } from "../src/core/reconcile";
import { inventCsv } from "../src/fixture/csv";
import { numberLike, numberStyle } from "../src/fixture/invent";
import { seeded } from "./seeded";

/** How each statement's sums come out: "reconciled", or "mismatch" with the difference, or "unchecked". */
const sums = (read: CsvRead): string[] => {
  assert.ok(read.ok, read.ok ? "" : read.error);
  return read.statements.map((s) => {
    const r = reconcile(s.lines, s.opening, s.closing);
    return r.status === "mismatch" ? `mismatch ${r.difference}` : r.status;
  });
};

/** The cells of a column, the row of names left out; split by `delimiter`, quotes taken off. */
const cells = (text: string, column: number, delimiter = ","): string[] =>
  text
    .split(/\r?\n/)
    .slice(1)
    .filter((row) => row !== "")
    .map((row) => (row.match(new RegExp(`("[^"]*"|[^${delimiter}]*)(${delimiter}|$)`, "g")) ?? []).map((cell) => cell.replace(new RegExp(`${delimiter}$`), "").replace(/^"|"$/g, ""))[column]!);

type Sample = { name: string; text: string; hints?: CsvHints; balance: number; amounts: number[]; delimiter?: string; shape: RegExp };

const SAMPLES: Sample[] = [
  {
    name: "one amount column",
    text: ["Date,Description,Amount,Balance", "2026-10-01,PAYROLL DEPOSIT,2500.00,3500.00", "2026-10-02,CAFE MAPLE,-4.50,3495.50", "2026-10-15,NORTH SHORE GROCER,-82.17,3413.33", "2026-10-20,RENT,-1200.00,2213.33"].join("\n"),
    balance: 3,
    amounts: [2],
    shape: /^-?\d+\.\d\d$/,
  },
  {
    name: "money out and money in apart, thousands grouped, in quotes, with Windows line endings",
    text: ['"Date","Description","Withdrawals","Deposits","Balance"', '"10/01/2026","PAYROLL","","2,500.00","3,512.40"', '"10/02/2026","CAFE MAPLE #12, VANCOUVER","4.50","","3,507.90"', '"10/15/2026","GROCER","82.17","","3,425.73"', '"10/31/2026","FEE","14.95","","3,410.78"'].join("\r\n") + "\r\n",
    balance: 4,
    amounts: [2, 3],
    shape: /^-?\d{1,3}(,\d{3})*\.\d\d$/,
  },
  {
    name: "newest first",
    text: ["Date,Description,Amount,Balance", "2026-10-20,RENT,-1200.00,2213.33", "2026-10-15,GROCER,-82.17,3413.33", "2026-10-02,CAFE,-4.50,3495.50", "2026-10-01,PAYROLL,2500.00,3500.00"].join("\n"),
    balance: 3,
    amounts: [2],
    shape: /^-?\d+\.\d\d$/,
  },
  {
    name: "a card, its balance what is owed",
    text: ["Date,Description,Amount,Balance", "2026-10-03,SUPERMARKET,312.40,662.40", "2026-10-09,BOOKS,68.03,730.43", "2026-10-12,REFUND,-20.00,710.43", "2026-10-23,PAYMENT THANK YOU,-350.25,360.18", "2026-10-30,AUTOLOAD,52.00,412.18"].join("\n"),
    hints: { kind: "credit" },
    balance: 3,
    amounts: [2],
    shape: /^-?\d+\.\d\d$/,
  },
  {
    name: "negative balances, written in parentheses",
    text: ["Date,Description,Amount,Balance", "2026-10-01,FEE,(14.95),(114.95)", "2026-10-02,CAFE,(4.50),(119.45)", "2026-10-05,DEPOSIT,300.00,180.55", "2026-10-09,RENT,(400.00),(219.45)"].join("\n"),
    balance: 3,
    amounts: [2],
    shape: /^(\(\d+\.\d\d\)|\d+\.\d\d)$/,
  },
  {
    name: "a currency sign after the number, a comma before the cents and a space in the thousands",
    text: ["Date;Libellé;Montant;Solde", "01/10/2026;PAIE;2 500,00 $;3 512,40 $", "13/10/2026;CAFÉ;-4,50 $;3 507,90 $", "31/10/2026;ÉPICERIE;-82,17 $;3 425,73 $"].join("\n"),
    balance: 3,
    amounts: [2],
    delimiter: ";",
    shape: /^-?\d{1,3}( \d{3})*,\d\d \$$/,
  },
  {
    name: "a currency sign before the number, a minus before it",
    text: ["Date,Description,Amount,Balance", '2026-10-01,PAYROLL,"$2,500.00","$1,312.40"', '2026-10-02,RENT,"-$1,800.00",-$487.60', "2026-10-15,GROCER,-$82.17,-$569.77", "2026-10-20,REFUND,$95.10,-$474.67"].join("\n"),
    balance: 3,
    amounts: [2],
    shape: /^-?\$\d{1,3}(,\d{3})*\.\d\d$/,
  },
];

test("each copy with balances is read back with the same layout, and reconciles", () => {
  for (const sample of SAMPLES) {
    const real = readAnyCsv(sample.text, sample.hints);
    assert.ok(real.ok, sample.name);
    assert.equal(real.layout.balance, sample.balance, sample.name);
    assert.ok(sums(real).every((s) => s === "reconciled"), `${sample.name}: ${sums(real).join()}`);
    for (let seed = 1; seed <= 25; seed++) {
      const made = inventCsv(sample.text, seeded(seed)).text;
      const copy = readAnyCsv(made, sample.hints);
      const where = `${sample.name}, seed ${seed}:\n${made}`;
      assert.ok(copy.ok, where);
      assert.deepEqual(copy.layout, real.layout, where);
      assert.deepEqual(sums(copy), sums(real), where);
      // the same lines, going the same way, in the same order, each with a balance
      assert.deepEqual(copy.statements[0]!.lines.map((line) => Math.sign(line.amount)), real.statements[0]!.lines.map((line) => Math.sign(line.amount)), where);
      assert.ok(copy.statements[0]!.lines.every((line) => line.balance !== undefined), where);
      // written as the original wrote its balances (an invented amount can take a balance below zero: it then has the minus the amounts are written with)
      for (const cell of cells(made, sample.balance, sample.delimiter)) assert.match(cell, sample.shape, where);
      // and no amount or balance of the original is in it: no cell of the copy's is one, and none holds a long one
      const core = (cell: string): string => /\d[\d.,\s]*\d|\d/.exec(cell)?.[0] ?? "";
      const secrets = [sample.balance, ...sample.amounts].flatMap((c) => cells(sample.text, c, sample.delimiter)).map(core).filter((digits) => /[1-9]/.test(digits));
      for (const c of [sample.balance, ...sample.amounts]) for (const cell of cells(made, c, sample.delimiter)) assert.ok(!secrets.includes(core(cell)), `${cell} in ${where}`);
      for (const secret of secrets.filter((digits) => digits.length >= 6)) assert.ok(!made.includes(secret), `${secret} in ${where}`);
    }
  }
});

test("the balances follow in the order the reader read the lines, and with its sign", () => {
  // newest first: each balance is the one below it plus this line's amount
  const newest = inventCsv(SAMPLES[2]!.text, seeded(3)).text.split("\n").slice(1).map((row) => row.split(",").map((cell) => Math.round(Number(cell) * 100)));
  for (let i = 0; i + 1 < newest.length; i++) assert.equal(newest[i]![3], newest[i + 1]![3]! + newest[i]![2]!, `row ${i + 1}`);
  // money out and money in apart: a withdrawal takes the balance down, a deposit puts it up
  const split = inventCsv(SAMPLES[1]!.text, seeded(3)).text.split("\r\n").slice(1, -1).map((row) => JSON.parse(`[${row}]`).map((cell: string) => Math.round(Number(cell.replace(/,/g, "")) * 100)) as number[]);
  for (let i = 1; i < split.length; i++) assert.equal(split[i]![4], split[i - 1]![4]! - split[i]![2]! + split[i]![3]!, `row ${i + 1}`);
  // a card that prints what is owed: a purchase puts it up, a payment takes it down
  const card = inventCsv(SAMPLES[3]!.text, seeded(3)).text.split("\n").slice(1).map((row) => row.split(",").map((cell) => Math.round(Number(cell) * 100)));
  for (let i = 1; i < card.length; i++) assert.equal(card[i]![3], card[i - 1]![3]! + card[i]![2]!, `row ${i + 1}`);
});

test("a card's balances stay on the side of zero they were on, so the copy reads the same way round", () => {
  // The file names the kind of account; the card owes a few dollars, and then more than 800 for a while. Invented amounts run far
  // from the real ones: left to chance, what is owed would turn into credit, and the copy would read the other way round.
  const card = ["Account Type,Date,Description,Amount,Balance", "Visa,2026-10-03,SUPERMARKET,-1.25,3.75", "Visa,2026-10-09,BOOKS,-806.03,809.78", "Visa,2026-10-12,PAYMENT THANK YOU,807.50,2.28", "Visa,2026-10-20,CAFE,-1.10,3.38", "Visa,2026-10-23,BUS,-2.40,5.78", "Visa,2026-10-30,CAFE,-1.05,6.83"].join("\n");
  const real = readAnyCsv(card);
  assert.ok(real.ok);
  assert.equal(real.statements[0]!.account.kind, "credit");
  assert.ok(real.statements[0]!.lines.every((line) => line.balance! < 0));
  for (let seed = 1; seed <= 40; seed++) {
    const made = inventCsv(card, seeded(seed)).text;
    const copy = readAnyCsv(made);
    assert.ok(copy.ok, made);
    assert.deepEqual(copy.layout, real.layout, made);
    assert.deepEqual(sums(copy), ["reconciled"], made);
    assert.ok(copy.statements[0]!.lines.every((line) => line.balance! < 0), made);
    // each balance owed is the one before, with this line's purchase added and its payment taken off
    const rows = made.split("\n").slice(1).map((row) => row.split(",").map((cell) => Math.round(Number(cell) * 100)));
    for (let i = 1; i < rows.length; i++) assert.equal(rows[i]![4], rows[i - 1]![4]! - rows[i]![3]!, made);
  }
});

test("a copy whose balances would be read another way is not made: its balances are then invented one by one, as before", () => {
  // A card paid off to 0.00 twice. The copy's amounts are invented, so a balance of exactly zero can't always stay zero; when what
  // comes out would turn the reading round, the copy keeps to the old way and the reader leaves its balances out.
  const card = ["Account Type,Date,Description,Amount,Balance", "Visa,2026-10-03,SUPERMARKET,-10.00,10.00", "Visa,2026-10-09,PAYMENT THANK YOU,10.00,0.00", "Visa,2026-10-12,CAFE,-3.00,3.00", "Visa,2026-10-20,PAYMENT THANK YOU,3.00,0.00", "Visa,2026-10-23,BUS,-2.40,2.40"].join("\n");
  const real = readAnyCsv(card);
  assert.ok(real.ok);
  let followed = 0;
  let fell = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const copy = readAnyCsv(inventCsv(card, seeded(seed)).text);
    assert.ok(copy.ok);
    if (copy.layout.balance === undefined) fell++;
    else {
      assert.deepEqual(copy.layout, real.layout, `seed ${seed}`);
      assert.deepEqual(sums(copy), ["reconciled"], `seed ${seed}`);
      followed++;
    }
  }
  assert.ok(followed > 0 && fell > 0, `${followed} followed, ${fell} fell back`);
});

test("an original that is off by some amount gives a copy off by the same amount", () => {
  // the balance after the grocer is 3.00 short, and so is every one after it
  const off = ["Date,Description,Amount,Balance", "2026-10-01,PAYROLL DEPOSIT,2500.00,3500.00", "2026-10-02,CAFE MAPLE,-4.50,3495.50", "2026-10-15,NORTH SHORE GROCER,-82.17,3410.33", "2026-10-20,RENT,-1200.00,2210.33"].join("\n");
  assert.deepEqual(sums(readAnyCsv(off)), ["mismatch -300"]);
  for (let seed = 1; seed <= 10; seed++) {
    const made = inventCsv(off, seeded(seed)).text;
    assert.deepEqual(sums(readAnyCsv(made)), ["mismatch -300"], made);
    // and the step that is off is the same step
    const rows = made.split("\n").slice(1).map((row) => row.split(",").map((cell) => Math.round(Number(cell) * 100)));
    assert.deepEqual(rows.slice(1).map((row, i) => row[3]! - rows[i]![3]! - row[2]!), [0, -300, 0], made);
  }
  // a split file, off by 10.00 where the money came in
  const split = ['"Date","Description","Withdrawals","Deposits","Balance"', '"10/01/2026","PAYROLL","","2,500.00","3,522.40"', '"10/02/2026","CAFE","4.50","","3,517.90"', '"10/15/2026","GROCER","82.17","","3,435.73"'].join("\n");
  const before = sums(readAnyCsv(split));
  for (let seed = 1; seed <= 10; seed++) assert.deepEqual(sums(readAnyCsv(inventCsv(split, seeded(seed)).text)), before);
});

test("a row that only states a balance gets one that the lines then follow from", () => {
  const opening = ["Date,Description,Amount,Balance", "2026-10-01,OPENING BALANCE,,1000.00", "2026-10-02,CAFE MAPLE,-4.50,995.50", "2026-10-15,NORTH SHORE GROCER,-82.17,913.33", "2026-10-20,DEPOSIT,500.00,1413.33"].join("\n");
  const real = readAnyCsv(opening);
  assert.deepEqual(sums(real), ["reconciled"]);
  for (let seed = 1; seed <= 10; seed++) {
    const made = inventCsv(opening, seeded(seed)).text;
    const rows = made.split("\n").slice(1).map((row) => row.split(","));
    assert.equal(rows[0]![2], "", made);
    const at = rows.map((row) => Math.round(Number(row[3]) * 100));
    for (let i = 1; i < rows.length; i++) assert.equal(at[i], at[i - 1]! + Math.round(Number(rows[i]![2]) * 100), made);
    assert.deepEqual(sums(readAnyCsv(made)), ["reconciled"]);
  }
});

test("a balance that would come out as a number of the original is not used: the balances are then invented one by one", () => {
  // A source of numbers that gives every digit as 5: the amounts come out 5.55 and 5.55, the first balance 5.55, and the second
  // would be 11.10, which is the original's own second balance.
  const file = ["Date,Description,Amount,Balance", "2026-10-01,CAFE,9.99,1.11", "2026-10-02,GROCER,9.99,11.10"].join("\n");
  assert.deepEqual(sums(readAnyCsv(file)), ["reconciled"]);
  const made = inventCsv(file, () => 0.5).text;
  const balances = cells(made, 3);
  assert.ok(!balances.includes("11.10") && !balances.includes("1.11"), made);
});

test("a balance that would come out as one of the original's amounts is not used either", () => {
  // Every digit as 5: the amounts come out 0.55, 5.55 and 55.55, and a first balance of 5.55 would make the second 11.10, the
  // original's last amount; one of 5.56 would make it 11.11, its second balance. Neither is used.
  const file = ["Date,Description,Amount,Balance", "2026-10-01,A,0.50,1.12", "2026-10-02,B,9.99,11.11", "2026-10-03,C,11.10,22.21"].join("\n");
  assert.deepEqual(sums(readAnyCsv(file)), ["reconciled"]);
  const made = inventCsv(file, () => 0.5).text;
  const original = new Set([...cells(file, 2), ...cells(file, 3)]);
  assert.deepEqual(cells(made, 3).filter((balance) => original.has(balance)), [], made);
});

test("a balance that holds a long number of the original inside it is not used", () => {
  // Every digit as 1: the amounts come out 11,111.11, -1.11 and -1,111.11, and the first balance that keeps every balance as big as
  // the original's is 12,223.34, which holds the original's last amount, 2,223.34, though it is not that number.
  const file = ["Date,Description,Amount,Balance", '2026-10-01,PAY,"12,345.67","23,456.78"', '2026-10-02,CAFE,-4.50,"23,452.28"', '2026-10-03,RENT,"-2,223.34","21,228.94"'].join("\n");
  assert.deepEqual(sums(readAnyCsv(file)), ["reconciled"]);
  const made = inventCsv(file, () => 0.1).text;
  const long = [...cells(file, 2), ...cells(file, 3)].map((cell) => cell.replace(/^-/, "")).filter((core) => core.length >= 6);
  for (const balance of cells(made, 3)) assert.ok(!long.some((core) => balance.includes(core)), `${balance} in ${made}`);
  // (and the copy still reads back with its balances, and reconciles)
  assert.deepEqual(sums(readAnyCsv(made)), ["reconciled"]);
});

test("a balance that says CR or DR keeps its word, turned where the balance turns", () => {
  const marked = ["Date,Description,Amount,Balance", "2026-10-01,FEE,-14.95,85.05 CR", "2026-10-02,CAFE,-4.50,80.55 CR", "2026-10-05,RENT,-400.00,319.45 DR", "2026-10-09,DEPOSIT,600.00,280.55 CR"].join("\n");
  assert.deepEqual(sums(readAnyCsv(marked)), ["reconciled"]);
  for (let seed = 1; seed <= 15; seed++) {
    const made = inventCsv(marked, seeded(seed)).text;
    assert.deepEqual(sums(readAnyCsv(made)), ["reconciled"], made);
    for (const cell of cells(made, 3)) assert.match(cell, /^\d+\.\d\d (CR|DR)$/, made);
  }
});

test("the amounts stay invented digit for digit as before; without balances, or with the layout unclear, the copy is as before", () => {
  // what the copy was before balances followed (written down from the code before this change, with these seeds)
  const before: [string, number, string][] = [
    ["Date,Description,Withdrawals,Deposits\n10/01/2026,PAYROLL DEPOSIT,,2500.00\n10/02/2026,CAFE MAPLE,4.50,\n10/15/2026,NORTH SHORE GROCER,82.17,", 3, "Date,Description,Withdrawals,Deposits\n03/05/2026,UXWZCMG DEPOSIT,,2131.66\n03/08/2026,AKTH MXEHR,2.57,\n03/13/2026,TBUKW IEYKC NDXLGM,55.18,"],
    ["Date,Description,Withdrawals,Deposits\n10/01/2026,PAYROLL DEPOSIT,,2500.00\n10/02/2026,CAFE MAPLE,4.50,\n10/15/2026,NORTH SHORE GROCER,82.17,", 11, "Date,Description,Withdrawals,Deposits\n03/07/2026,OBJYUSZ DEPOSIT,,1370.28\n03/08/2026,EHWT YSEMP,6.42,\n03/28/2026,QLBTD ARKPH ZDEBNH,37.52,"],
    ["2026-10-01,COFFEE,-4.50,-3.25,7.00\n2026-10-02,GROCER,-82.17,-60.00,9.10\n", 3, "2026-03-05,XWZCMG,-2.13,-2.66,1.47\n2026-03-08,HMXEHR,-25.77,-17.48,3.19\n"],
    ["2026-10-01,COFFEE,-4.50,-3.25,7.00\n2026-10-02,GROCER,-82.17,-60.00,9.10\n", 11, "2026-03-07,BJYUSZ,-1.37,-1.28,2.28\n2026-03-08,TYSEMP,-64.26,-50.71,1.64\n"],
    // a column called a balance that doesn't follow from the amounts at all: the reader leaves it out, and so the copy invents it as before
    ["Date,Description,Amount,Balance\n2026-10-01,RENT,-1200.00,950.00\n2026-10-02,COFFEE,-4.50,950.00\n2026-10-05,GROCER,-82.17,950.00\n", 3, "Date,Description,Amount,Balance\n2026-03-02,UXWZ,-1421.13,266.04\n2026-03-05,THMXEH,-6.15,770.74\n2026-03-08,WIEYKC,-51.94,344.51\n"],
  ];
  assert.equal(readAnyCsv(before[2]![0]).ok, false);
  for (const [text, seed, copy] of before) assert.equal(inventCsv(text, seeded(seed)).text, copy);
  // with balances, everything but the balances is as it was
  const withBalances: [number, string][] = [
    [3, "Date,Description,Amount,Balance\n2026-03-05,PUXWZCM DEPOSIT,3113.16,7047.24\n2026-03-08,XEHR EPSTB,-8.48,3194.15\n2026-03-13,DXLGM MODUK JHGQIW,-94.17,8324.48\n2026-03-28,ZQBA,-6049.99,2453.88"],
    [11, "Date,Description,Amount,Balance\n2026-03-07,DOBJYUS DEPOSIT,9037.02,8128.79\n2026-03-08,SEMP OKGQL,-1.71,1645.29\n2026-03-23,DEBNH ITNFO FQKDBS,-90.23,8339.57\n2026-03-28,VAQJ,-2384.96,9264.16"],
  ];
  const drop = (text: string): string[] => text.split("\n").map((row) => row.split(",").slice(0, 3).join(","));
  for (const [seed, copy] of withBalances) {
    const made = inventCsv(SAMPLES[0]!.text, seeded(seed)).text;
    assert.deepEqual(drop(made), drop(copy));
    assert.notDeepEqual(made, copy);
  }
});

test("a number written as the column writes its numbers", () => {
  // the mark before the cents and the digits after it, the grouping, the currency and its place
  assert.equal(numberLike("1,234.56", 9876543, 2, "."), "98,765.43");
  assert.equal(numberLike("3 512,40 $", 12345, 2, ","), "123,45 $");
  assert.equal(numberLike("12.50", 123456789, 2, ".", { grouping: "," }), "1,234,567.89");
  assert.equal(numberLike("CAD 10.00", 205, 2, "."), "CAD 2.05");
  assert.equal(numberLike("1500", 70000, 2, "."), "700");
  assert.equal(numberLike("1500", 70050, 2, "."), null);
  assert.equal(numberLike("12.500", 12345, 2, "."), "123.450");
  // below zero: as the cell writes it, or as the column does, or with a minus in front
  assert.equal(numberLike("(14.95)", 12345, 2, "."), "123.45");
  assert.equal(numberLike("14.95", -12345, 2, ".", { negative: "parens" }), "(123.45)");
  assert.equal(numberLike("$14.95", -12345, 2, ".", { negative: "inner" }), "$-123.45");
  assert.equal(numberLike("14.95", -12345, 2, ".", { negative: "trail" }), "123.45-");
  assert.equal(numberLike("$14.95", -12345, 2, "."), "-$123.45");
  assert.equal(numberLike("-$14.95", 12345, 2, "."), "$123.45");
  assert.equal(numberLike("+14.95", -12345, 2, "."), "-123.45");
  assert.equal(numberLike("-14.95", 12345, 2, ".", { plus: true }), "+123.45");
  // the column's style: from its own cells, and what they don't show from the amounts beside it
  assert.deepEqual(numberStyle(["12.00", "(3.00)", "1,000.00"], "."), { grouping: ",", negative: "parens" });
  assert.deepEqual(numberStyle(["12,00"], ",", ["1 234,00", "4,50-"]), { grouping: " ", negative: "trail" });
});
