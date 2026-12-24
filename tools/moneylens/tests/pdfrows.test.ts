/**
 * Statements whose table is set as a web page sets one (src/core/pdfrows.ts): long names over several lines, the
 * amounts beside the top, the middle or the bottom of them, names of columns over several lines too, rows cut by the
 * end of a page. Every line is read once, on its day, the right way round, under its whole name. Set by
 * tests/webtable.ts here; scripts/check-app.ts has a browser print one.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ParsedStatement } from "../src/core/model";
import { inRows } from "../src/core/pdfrows";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfPage } from "../src/core/pdftext";
import { reconcile } from "../src/core/reconcile";
import { seeded } from "./seeded";
import { webTable, type Look } from "./webtable";

const SHOPS = ["PEARBELL GROCER #12 VANCOUVER BC", "DUSKFOG COFFEE", "WILLOW MUTUAL INSURANCE MONTHLY PREMIUM", "MOSSWAY RENT", "Pre-authorized payment GLOWTHREAD PHONE", "Interac e-Transfer sent to Mira Fernsby", "TINSEL & THREAD 4417", "BRINEHOLLOW FUEL BURNABY BC", "Point of sale purchase KITEFIELD BOOKS", "ATM withdrawal"];
const PAYS = ["Payroll Deposit CLOUDPEBBLE LTD", "Interac e-Transfer received from Ivo Lanternby", "Deposit", "Interest paid", "REFUND TINSEL & THREAD"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const money = (n: number): string => (Math.abs(n) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

type Line = { posted: string; amount: number; words: string; balance: number };
const squash = (text: string): string => text.replace(/[\s*]+/g, "").toLowerCase();

/** The one statement of these pages; every line of it as it was written, and the balances. */
function right(pages: PdfPage[], lines: readonly Line[], opening: number, how: string): ParsedStatement {
  const read = readPdfStatement(pages, { currency: "CAD" });
  assert.ok(read.ok, `${how}: ${read.ok ? "" : read.error}`);
  assert.equal(read.statements.length, 1, how);
  const s = read.statements[0]!;
  assert.deepEqual(s.lines.map((l) => [l.posted, l.amount, squash(l.description + (l.memo ?? ""))]), lines.map((l) => [l.posted, l.amount, squash(l.words)]), how);
  assert.deepEqual([s.opening, s.closing, s.unread, reconcile(s.lines, s.opening, s.closing).status], [opening, lines.at(-1)!.balance, 0, "reconciled"], how);
  return s;
}

const months = (opening: number, entries: [day: number, amount: number, words: string][]): Line[] => {
  let balance = opening;
  return entries.map(([day, amount, words]) => ({ posted: `2026-11-${String(day).padStart(2, "0")}`, amount, words, balance: (balance += amount) }));
};
const HEAD = ["Willow Savings", "Account statement", "Statement period: November 1, 2026 to November 30, 2026"];
const PLAIN: Look = { size: 9, line: 1.3, pad: [4, 5], widths: [60, 110, 80, 80, 90], cells: "middle", names: "middle", edges: ["left", "left", "right", "right", "right"], named: ["left", "left", "right", "right", "right"], again: true, cut: false };
const FEW = months(500000, [[2, -8217, "PEARBELL GROCER #12 VANCOUVER BC"], [3, -450, "DUSKFOG COFFEE"], [3, -12000, "Interac e-Transfer sent to Mira Fernsby"], [15, 245000, "Payroll Deposit CLOUDPEBBLE LTD"], [28, -7345, "Pre-authorized payment GLOWTHREAD PHONE"]]);
const rowsOf = (lines: readonly Line[]): string[][] => lines.map((l) => [`Nov ${Number(l.posted.slice(8))}`, l.words, l.amount < 0 ? money(l.amount) : "", l.amount > 0 ? money(l.amount) : "", money(l.balance)]);
const NAMES = ["Date", "Description", "Withdrawals ($)", "Deposits ($)", "Balance ($)"];

test("a name over several lines is one name, whichever of its lines the day and the amounts stand beside", () => {
  for (const cells of ["top", "middle", "bottom"] as const) {
    const s = right(webTable([...HEAD, "Opening balance $5,000.00"], NAMES, rowsOf(FEW), { ...PLAIN, cells }), FEW, 500000, cells);
    // (the whole of it, a word broken at its hyphen too, in the place a name has: none of it under the line)
    assert.deepEqual(s.lines.map((l) => [l.description, l.memo]), FEW.map((l) => [l.words, undefined]), cells);
  }
});

test("names of columns over two and three lines, at the other edge of their column than its amounts", () => {
  const names = ["Date", "Description of transaction", "Cheques & Debits ($)", "Deposits & Credits ($)", "Balance ($)"];
  for (const named of ["left", "center", "right"] as const) for (const at of ["top", "middle", "bottom"] as const) for (const edge of ["left", "center", "right"] as const) {
    const look: Look = { ...PLAIN, widths: [50, 80, 60, 60, 70], names: at, named: ["left", "left", named, named, named], edges: ["left", "left", edge, edge, edge] };
    right(webTable([...HEAD, "Opening balance $5,000.00"], names, rowsOf(FEW), look), FEW, 500000, `names ${named} and ${at}, amounts ${edge}`);
  }
});

test("a day too wide for its column goes on under itself too", () => {
  for (const [date, wide] of [[(iso: string) => `${MONTHS[10]} ${iso.slice(8)}, 2026`, 38], [(iso: string) => iso, 34], [(iso: string) => `${Number(iso.slice(8))} November 2026`, 48]] as const)
    for (const cells of ["top", "middle"] as const)
      right(webTable([...HEAD, "Opening balance $5,000.00"], NAMES, rowsOf(FEW).map(([, ...rest], i) => [date(FEW[i]!.posted), ...rest]), { ...PLAIN, widths: [wide + 10, 110, 80, 80, 90], cells }), FEW, 500000, `${date("2026-11-03")}, ${cells}`);
});

test("a row cut in two by the end of a page is one line, with the names of the columns again or without", () => {
  const long = months(500000, Array.from({ length: 34 }, (_, i): [number, number, string] => [1 + Math.floor(i * 0.8), i % 9 === 4 ? 90000 : -1000 - 37 * i, i % 9 === 4 ? PAYS[0]! : SHOPS[i % SHOPS.length]!]));
  let cuts = 0;
  for (const again of [true, false]) for (let more = 0; more < 6; more++) {
    const pages = webTable([...HEAD, ...Array.from({ length: more }, () => "Thank you for banking with Willow Savings"), "Opening balance $5,000.00"], NAMES, rowsOf(long), { ...PLAIN, widths: [60, 90, 80, 80, 90], cells: "top", again, cut: true });
    assert.ok(pages.length > 1);
    // (does a page begin with the rest of a name?)
    if (!pages[1]!.runs.filter((run) => !NAMES.some((name) => name.startsWith(run.text)))[0]?.text.startsWith("Nov")) cuts++;
    right(pages, long, 500000, `${again ? "names again" : "names once"}, ${more} lines down`);
  }
  assert.ok(cuts > 3, `${cuts} of the pages begin inside a row`);
});

test("a table in French, and one in Chinese: the names over two lines, a comma for the cents, a Chinese name with no space put in it", () => {
  const french = (n: number): string => (Math.abs(n) / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  const rows = FEW.map((l) => [`2026-11-${l.posted.slice(8)}`, l.words, l.amount < 0 ? french(l.amount) : "", l.amount > 0 ? french(l.amount) : "", french(l.balance)]);
  right(webTable(["Caisse Boréale", "Relevé de compte", "Période du 1 novembre 2026 au 30 novembre 2026", "Solde d'ouverture 5\u00a0000,00 $"], ["Date", "Description de l'opération", "Retraits ($)", "Dépôts ($)", "Solde ($)"], rows, { ...PLAIN, widths: [70, 100, 60, 60, 80] }), FEW, 500000, "in French");
  const chinese = months(500000, [[2, -8217, "永和豆浆大王温哥华店"], [3, -450, "阿婆粥面"], [3, -12000, "转账给林小满的房租"], [15, 245000, "工资 云朵科技有限公司"], [28, -7345, "长青互联网月费自动扣款"]]);
  const pages = webTable(["Willow Savings", "账单周期 2026-11-01 至 2026-11-30", "期初余额 $5,000.00"], ["日期", "交易说明", "支出 ($)", "存入 ($)", "余额 ($)"], chinese.map((l) => [l.posted, l.words, l.amount < 0 ? money(l.amount) : "", l.amount > 0 ? money(l.amount) : "", money(l.balance)]), { ...PLAIN, widths: [70, 60, 60, 60, 80] });
  const s = right(pages, chinese, 500000, "in Chinese");
  assert.deepEqual(s.lines.map((l) => l.description), chinese.map((l) => l.words));
});

test("what a page says of its own, after the table or over its names, is no part of the last row", () => {
  const long = months(500000, Array.from({ length: 30 }, (_, i): [number, number, string] => [1 + Math.floor(i * 0.9), -1000 - 37 * i, SHOPS[i % SHOPS.length]!]));
  for (const cells of ["top", "middle", "bottom"] as const) {
    const pages = webTable([...HEAD, "Opening balance $5,000.00"], NAMES, rowsOf(long), { ...PLAIN, widths: [60, 90, 80, 80, 90], cells });
    assert.ok(pages.length > 1);
    // (a heading over the names on every page after the first, where the days start or where the wording does; and small print that begins there too)
    const print = (y: number, x: number): PdfPage["runs"] => ["Your account is subject to the terms", "of the agreement you accepted when", "you opened it, as they have been", "amended since. Interest is worked", "out on each day's closing balance", "and paid once a month.", "Please read this with care."].map((text, i) => ({ text, x, y: y + i * 11.7, w: text.length * 4.5, h: 9 }));
    for (const x of [55, 115]) {
      const more = pages.map((page, i) => (i ? { ...page, runs: [...page.runs, { text: "Willow Savings, continued", x, y: 38, w: 100, h: 9 }] } : page));
      right([...more, { width: 612, height: 792, runs: print(60, x) }], long, 500000, `${cells}, at ${x}`);
    }
  }
});

/** More rows than a page holds, and the pages they are on. */
const LONG = months(500000, Array.from({ length: 34 }, (_, i): [number, number, string] => [1 + Math.floor(i * 0.8), i % 9 === 4 ? 90000 : -1000 - 37 * i, i % 9 === 4 ? PAYS[0]! : SHOPS[i % SHOPS.length]!]));
const longPages = (look: Partial<Look> = {}): PdfPage[] => webTable([...HEAD, "Opening balance $5,000.00"], NAMES, rowsOf(LONG), { ...PLAIN, widths: [60, 90, 80, 80, 90], ...look });
/** Where the lines of a page stand, from the top down. */
const heights = (page: PdfPage): number[] => [...new Set(page.runs.map((run) => run.y))].sort((a, b) => a - b);

test("a row whose cells a printer set a few points up or down from each other, where the page ends, is one row", () => {
  // (another program that prints web pages moves the cells that meet the page's end, each by as much as it needs)
  for (const cells of ["top", "middle", "bottom"] as const) for (const by of [-4, -2.5, 2.5, 4]) for (const what of ["the day", "the amounts", "the words"] as const) {
    const pages = longPages({ cells }), [first] = pages, end = Math.max(...first!.runs.filter((run) => run.x > 380).map((run) => run.y));
    const own = (x: number): boolean => (what === "the day" ? x < 110 : what === "the words" ? x > 110 && x < 200 : x > 200);
    // (a name of several lines is moved whole: the lines from there to the end)
    const from = what === "the words" ? end - (cells === "top" ? 3 : cells === "middle" ? 18 : 30) : end - 3, runs = first!.runs.map((run) => (own(run.x) && run.y >= from ? { ...run, y: run.y + by } : run));
    if (what === "the words" && first!.runs.filter((run) => own(run.x) && run.y >= from).length !== first!.runs.filter((run) => own(run.x) && run.y >= end - 3).length) continue;
    right([{ ...first!, runs }, ...pages.slice(1)], LONG, 500000, `${what} by ${by}, ${cells}`);
  }
});

test("a line that a page's end cuts through, and that is printed on both pages, is there once", () => {
  for (const again of [true, false]) for (const cells of ["top", "middle", "bottom"] as const) {
    const pages = longPages({ cells, again }), [first, second] = pages, last = heights(first!).at(-1)!;
    const names = again ? heights(second!).filter((y) => second!.runs.some((run) => run.y === y && NAMES.includes(run.text))).at(-1)! : 40;
    const down = names + 12, over = first!.runs.filter((run) => run.y === last).map((run) => ({ ...run, y: down }));
    const rest = second!.runs.map((run) => (run.y > names ? { ...run, y: run.y + 13 } : run));
    // (only a line that says which it is: one with the balance after it, or words by themselves)
    if (!over.some((run) => run.x > 380) && !over.every((run) => run.x > 110 && run.x < 200)) continue;
    right([first!, { ...second!, runs: [...rest, ...over] }, ...pages.slice(2)], LONG, 500000, `${again ? "names again" : "names once"}, ${cells}`);
  }
});

test("two days, or two amounts, in columns so narrow that they touch are two", () => {
  const two = FEW.map((l) => [l.posted, l.posted, l.words, l.amount < 0 ? money(l.amount) : "", l.amount > 0 ? money(l.amount) : "", money(l.balance)]);
  const names = ["Transaction date", "Posting date", "Description", "Withdrawals ($)", "Deposits ($)", "Balance ($)"];
  const look: Look = { ...PLAIN, widths: [58, 58, 110, 80, 70, 70], edges: ["left", "left", "left", "right", "right", "right"], named: ["left", "left", "left", "right", "right", "right"] };
  const pages = webTable([...HEAD, "Opening balance $5,000.00"], names, two, look);
  // (what a printer that writes a whole line at once makes of them: one run, with no space where the columns meet)
  const touching = pages.map((page) => {
    const runs: PdfPage["runs"] = [];
    for (const run of page.runs) {
      const last = runs[runs.length - 1];
      const both = last && last.y === run.y && ((/^2026-\d\d-\d\d$/.test(last.text) && /^2026-/.test(run.text)) || (/^[\d,]+\.\d\d$/.test(last.text) && /^[\d,]+\.\d\d$/.test(run.text) && run.x - last.x < 90));
      if (both) runs[runs.length - 1] = { ...last, text: last.text + run.text, w: run.x + run.w - last.x };
      else runs.push(run);
    }
    return { ...page, runs };
  });
  assert.ok(touching[0]!.runs.some((run) => run.text === "2026-11-022026-11-02") && touching[0]!.runs.some((run) => /\.\d\d\d/.test(run.text)), "days and amounts touch");
  right(touching, FEW, 500000, "touching");
});

test("a line that says the table goes on is no part of the row under it", () => {
  for (const cells of ["top", "middle", "bottom"] as const) for (const said of ["(continued)", "Continued from the page before", "(suite)"]) {
    const pages = longPages({ cells }).map((page, i) => {
      if (!i) return page;
      const names = heights(page).filter((y) => page.runs.some((run) => run.y === y && NAMES.includes(run.text))).at(-1)!;
      return { ...page, runs: [...page.runs.map((run) => (run.y > names ? { ...run, y: run.y + 13 } : run)), { text: said, x: 115, y: names + 13, w: said.length * 4.4, h: 9 }] };
    });
    right(pages, LONG, 500000, `${said}, ${cells}`);
  }
});

test("rows with no more between them than between the lines of one", () => {
  for (const cells of ["top", "middle", "bottom"] as const) right(webTable([...HEAD, "Opening balance $5,000.00"], NAMES, rowsOf(FEW), { ...PLAIN, pad: [0.4, 5], cells }), FEW, 500000, cells);
});

test("a hundred and sixty invented statements, set every way a page sets a table", () => {
  const random = seeded(20261224), pick = <T>(of: readonly T[]): T => of[Math.floor(random() * of.length)]!;
  for (let n = 0; n < 160; n++) {
    const opening = 5000000 + Math.floor(random() * 400000), kind = pick(["both", "both", "one", "no balance", "two days"] as const);
    let day = 1;
    const lines = months(opening, Array.from({ length: 5 + Math.floor(random() * 26) }, () => {
      day = Math.min(30, day + Math.floor(random() * 3));
      const into = random() < 0.25;
      return [day, (into ? 1 : -1) * (125 + Math.floor(random() ** 3 * 180000)), pick(into ? PAYS : SHOPS)];
    }));
    const date = pick([(iso: string) => `Nov ${Number(iso.slice(8))}`, (iso: string) => `Nov ${iso.slice(8)}, 2026`, (iso: string) => iso, (iso: string) => `11/${iso.slice(8)}/2026`, (iso: string) => `${Number(iso.slice(8))} Nov 2026`]);
    const what = pick(["Description", "Transaction", "Details", "Transaction details"]), [out, into, balance] = pick([["Withdrawals ($)", "Deposits ($)", "Balance ($)"], ["Debit", "Credit", "Balance"], ["Money out", "Money in", "Balance"], ["Cheques & Debits ($)", "Deposits & Credits ($)", "Balance ($)"]] as const);
    const minus = pick(["-", "-$", "("]), one = (amount: number): string => (amount < 0 ? (minus === "(" ? `(${money(amount)})` : minus + money(amount)) : money(amount));
    const names = kind === "one" ? ["Date", what, "Amount ($)", balance] : kind === "no balance" ? ["Date", what, out, into] : kind === "two days" ? ["Transaction date", "Posting date", what, out, into, balance] : ["Date", what, out, into, balance];
    const rows = lines.map((l) => {
      const both = [l.amount < 0 ? money(l.amount) : "", l.amount > 0 ? money(l.amount) : ""], d = date(l.posted);
      return kind === "one" ? [d, l.words, one(l.amount), money(l.balance)] : kind === "no balance" ? [d, l.words, ...both] : kind === "two days" ? [d, d, l.words, ...both, money(l.balance)] : [d, l.words, ...both, money(l.balance)];
    });
    const size = pick([7.5, 8, 9, 10]), days = kind === "two days" ? 2 : 1, sums = names.length - days - 1, edge = pick(["right", "right", "left", "center"] as const), named = pick([edge, edge, "left", "center"] as const);
    const cells = pick(["middle", "middle", "top", "bottom"] as const);
    const look: Look = {
      size, line: pick([1.15, 1.3, 1.5]), pad: [pick([1.5, 3, 5]), pick([3, 5])], cells, names: pick(["top", "middle", "bottom"]), again: random() < 0.7, cut: cells === "top" && random() < 0.5,
      widths: [...Array<number>(days).fill(size * pick([6, 7.5])), size * pick([11, 14, 20]), ...Array<number>(sums).fill(size * pick([6.5, 8]))],
      edges: [...Array<"left">(days + 1).fill("left"), ...Array<typeof edge>(sums).fill(edge)], named: [...Array<"left">(days + 1).fill("left"), ...Array<typeof named>(sums).fill(named)],
    };
    const head = [...HEAD, `Opening balance $${money(opening)}`, `Closing balance $${money(lines.at(-1)!.balance)}`];
    right(webTable(head, names, rows, look), lines, opening, `${n}: ${kind}, ${JSON.stringify(look)}`);
  }
});

test("a file with more on its pages than any statement is read as its lines lie: what it can cost is bounded (T-11)", () => {
  const cells = Array.from({ length: 30 }, (_, i) => ({ text: "x", x: 20 + i * 15, right: 26 + i * 15, h: 9, runs: [{ text: "x", x: 20 + i * 15, y: 0, w: 6, h: 9 }] }));
  const names = ["Date", "Description", "Amount"].map((text, i) => ({ text, x: 20 + i * 150, right: 70 + i * 150, h: 9, runs: [{ text, x: 20 + i * 150, y: 0, w: 50, h: 9 }] }));
  const page = (lines: number) => [{ y: 20, h: 9, cells: names }, ...Array.from({ length: lines }, (_, i) => ({ y: 32 + i * 12, h: 9, cells }))];
  assert.equal(inRows([page(2001)], "CAD", ".", "left"), null);
  // (and a line with a thousand cells is no row of names)
  assert.equal(inRows([[{ y: 20, h: 9, cells: [...names, ...Array.from({ length: 1000 }, (_, i) => ({ ...cells[0]!, x: 500 + i * 15, right: 506 + i * 15 }))] }]], "CAD", ".", "left"), null);
});
