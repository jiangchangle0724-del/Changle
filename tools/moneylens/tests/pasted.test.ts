/**
 * What is copied off a bank's page and pasted (pasted.ts): the same transactions, laid out the ways such pages lay them
 * out, are read the same. No bank's page was looked at for it: the ways are what pages do in general, and every name and
 * amount is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readPasted } from "../src/app/importing";
import { gridText, pastedAs, pastedList } from "../src/core/pasted";
import { formatMoney } from "./pastedhelp";

const TODAY = "2027-01-01", HINTS = { currency: "CAD", today: TODAY };
/** Newest first, as most pages have them: day, name, what it is filed under, cents, what was left. */
type Row = [day: string, name: string, kind: string, cents: number, left: number];
const ACCOUNT: Row[] = [
  ["2026-12-30", "WILLOW NOOK", "Restaurants", -1240, 118760],
  ["2026-12-30", "NORTH SHORE GROCER", "Groceries", -4640, 120000],
  ["2026-12-29", "PAYROLL CLOUDPEBBLE", "Income", 245000, 124640],
  ["2026-12-27", "E-TRANSFER TO JUNIPER FALLOW", "Transfers", -6000, -120360],
  ["2026-12-15", "MOONBURROW RENT", "Housing", -175000, -114360],
];
const CARD: Row[] = [
  ["2026-12-30", "WILLOW NOOK", "Restaurants", -1240, 0],
  ["2026-12-29", "PAYMENT - THANK YOU", "Payments", 50000, 0],
  ["2026-12-27", "ACME WIDGETS", "Shopping", -20000, 0],
  ["2026-12-27", "NORTH SHORE GROCER", "Groceries", -4640, 0],
  ["2026-12-15", "VELVETSPOON", "Restaurants", -3310, 0],
];
const MONTHS = "January February March April May June July August September October November December".split(" ");
const DAYS: Record<string, (day: string) => string> = {
  "Dec 30, 2026": (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]!.slice(0, 3)} ${Number(d.slice(8))}, ${d.slice(0, 4)}`,
  "December 30, 2026": (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}, ${d.slice(0, 4)}`,
  "30 Dec 2026": (d) => `${d.slice(8)} ${MONTHS[Number(d.slice(5, 7)) - 1]!.slice(0, 3)} ${d.slice(0, 4)}`,
  "2026-12-30": (d) => d,
  "DEC 30": (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]!.slice(0, 3).toUpperCase()} ${d.slice(8)}`,
  "Wed, Dec 30": (d) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${MONTHS[Number(d.slice(5, 7)) - 1]!.slice(0, 3)} ${Number(d.slice(8))}`,
};
const byDay = (rows: Row[]): [string, Row[]][] => [...new Set(rows.map((r) => r[0]))].map((day) => [day, rows.filter((r) => r[0] === day)]);
const ACCOUNT_HEAD = ["Accounts", "Pay bills", "Everyday chequing (4567)", "Current balance", "$1,187.60", "Search transactions", "Filter"], CARD_HEAD = ["Cards", "Maple Visa •••• 4567", "You owe", "$291.90", "Sort by", "Print"], FOOT = ["Show more", "1-5 of 40", "Need help? Call us.", "Terms of use"];
/** Each way of laying them out, as what the browser gives of it in words: a line for everything that is set by itself. */
const WAYS: Record<string, (rows: Row[], day: (d: string) => string, money: (cents: number) => string, left: boolean) => string[]> = {
  "a day over its lines": (rows, day, money) => byDay(rows).flatMap(([d, own]) => [day(d), ...own.flatMap(([, name, , cents]) => [name, money(cents)])]),
  "a day over its lines, and what each is filed under": (rows, day, money, left) => byDay(rows).flatMap(([d, own]) => [day(d), ...own.flatMap(([, name, kind, cents, l]) => [name, kind, money(cents), ...(left ? [formatMoney(l)] : [])])]),
  "each with its day before it": (rows, day, money, left) => rows.flatMap(([d, name, , cents, l]) => [day(d), name, money(cents), ...(left ? [formatMoney(l)] : [])]),
  "each with its day under its name": (rows, day, money) => rows.flatMap(([d, name, , cents]) => [name, day(d), money(cents)]),
  "each with its day at its end": (rows, day, money) => rows.flatMap(([d, name, , cents]) => [name, money(cents), day(d)]),
  "all on one line": (rows, day, money, left) => rows.map(([d, name, , cents, l]) => [day(d), name, money(cents), ...(left ? [formatMoney(l)] : [])].join(" ")),
  "a leaf of a calendar beside each": (rows, _, money, left) => rows.flatMap(([d, name, , cents, l]) => [MONTHS[Number(d.slice(5, 7)) - 1]!.slice(0, 3).toUpperCase(), String(Number(d.slice(8))), name, money(cents), ...(left ? [formatMoney(l)] : [])]),
  "a button and a word said of all beside each": (rows, day, money, left) => rows.flatMap(([d, name, , cents, l]) => [day(d), name, "Opens a dialog", "Interac flash", "Posted", money(cents), "CAD", ...(left ? [formatMoney(l)] : []), "View details", "10:32 AM"]),
  "the name of a column over each amount": (rows, day, money, left) => rows.flatMap(([d, name, , cents, l]) => [day(d), name, cents < 0 ? "Withdrawal" : "Deposit", money(cents), ...(left ? ["Balance", formatMoney(l)] : [])]),
  "each thing named to who listens": (rows, day, money, left) => rows.flatMap(([d, name, , cents, l]) => [`Transaction date: ${day(d)}`, `Description: ${name}`, `Amount: ${money(cents)}`, ...(left ? [`Balance: ${formatMoney(l)}`] : [])]),
};
const read = (text: string, html = "") => {
  const { reading } = readPasted({ text, html }, HINTS);
  assert.equal(reading.is, "read", `${reading.is === "refused" ? reading.why : reading.is}\n${text || html}`);
  return reading.is === "read" ? reading.statements : [];
};
const told = (rows: Row[]) => [...rows].reverse().map(([day, name, , cents]) => [day, cents, name]);

test("the same transactions of an account, however its page lays them out", () => {
  for (const [way, lay] of Object.entries(WAYS)) for (const [form, day] of Object.entries(DAYS)) for (const left of [true, false]) {
    // (with no sign of which way it went, only what was left after each can say it)
    for (const money of left && lay(ACCOUNT, day, formatMoney, true).length > lay(ACCOUNT, day, formatMoney, false).length ? [formatMoney, (c: number) => formatMoney(Math.abs(c))] : [formatMoney]) {
      const [one] = read([...ACCOUNT_HEAD, ...lay(ACCOUNT, day, money, left), ...FOOT].join("\n"));
      const said = `${way}; ${form}; ${left ? "with" : "without"} balances; ${money === formatMoney ? "signed" : "no signs"}`;
      assert.deepEqual(one!.lines.map((l) => [l.posted, l.amount, l.description]), told(ACCOUNT), said);
      assert.equal(one!.account.last4, "4567", said);
      // (an app's list and not a statement: it has no period of its own)
      assert.notEqual(one!.parser, "pdf", said);
    }
  }
});

test("a card's, where what was bought goes up and a payment comes off", () => {
  for (const [way, lay] of Object.entries(WAYS)) if (!/name of a column/.test(way)) for (const [form, day] of Object.entries(DAYS)) for (const money of [(c: number) => formatMoney(-c), (c: number) => (c > 0 ? `${formatMoney(c)} CR` : formatMoney(-c))]) {
    const [one] = read([...CARD_HEAD, ...lay(CARD, day, money, false), ...FOOT].join("\n"));
    assert.deepEqual(one!.lines.map((l) => [l.posted, l.amount, l.description]), told(CARD), `${way}; ${form}`);
    assert.deepEqual([one!.account.kind, one!.account.last4], ["credit", "4567"], `${way}; ${form}`);
  }
});

test("what is not posted yet, and what is still to come, is left out, and the first is said", () => {
  const day = DAYS["Dec 30, 2026"]!, [one] = read([...CARD_HEAD, "Pending (2)", "Dec 31, 2026", "FERNGLOW BOOKS", "$18.00", "BELLFERN MUSIC", "$6.99", "Posted transactions", ...WAYS["a day over its lines"]!(CARD, day, (c) => formatMoney(-c), false), "Upcoming", "Jan 15, 2027", "MOONBURROW RENT", "$1,750.00"].join("\n"));
  assert.deepEqual(one!.lines.map((l) => [l.posted, l.amount, l.description]), told(CARD));
  assert.ok(one!.warnings.includes("pending-left-out"));
});

test("what waits can be said of each by itself, or over them with no word of where that ends", () => {
  const day = DAYS["Dec 30, 2026"]!, lines = WAYS["each with its day before it"]!(CARD, day, (c) => formatMoney(-c), false), waits = ["Dec 31, 2026", "FERNGLOW BOOKS", "Pending", "$18.00", "Dec 31, 2026", "BELLFERN MUSIC", "Pending", "$6.99"];
  for (const text of [[...CARD_HEAD, ...waits, ...lines], [...CARD_HEAD, "Pending", ...waits.filter((line) => line !== "Pending"), ...lines], [...CARD_HEAD, ...waits.filter((line) => line !== "Pending").flatMap((line) => (/^\$/.test(line) ? [line, "Processing"] : [line])), ...lines]]) {
    const [one] = read(text.join("\n"));
    assert.deepEqual(one!.lines.map((l) => [l.posted, l.amount, l.description]), told(CARD), text.join(" | "));
    assert.ok(one!.warnings.includes("pending-left-out"));
  }
});

test("a shop is not lost for being called what a button is", () => {
  const rows: Row[] = [["2026-12-30", "SELECT FOOD MART", "", -1240, 0], ["2026-12-29", "NEXT", "", -4640, 0], ["2026-12-28", "DEPOSIT INTEREST", "", 120, 0], ["2026-12-27", "SHOW ME ALL RECORDS", "", -2000, 0], ["2026-12-26", "BALANCE YOGA", "", -2500, 0]], day = DAYS["Dec 30, 2026"]!;
  for (const way of ["a day over its lines", "each with its day before it", "all on one line", "each with its day at its end"]) assert.deepEqual(read(WAYS[way]!(rows, day, formatMoney, false).join("\n"))[0]!.lines.map((l) => [l.posted, l.amount, l.description]), told(rows), way);
});

test("days in numbers alone are read in their order, and what most of an account's lines are called is a name all the same", () => {
  const rows: Row[] = [["2026-12-30", "WILLOW NOOK", "", -1240, 0], ["2026-12-29", "WILLOW NOOK", "", -4640, 0], ["2026-12-15", "WILLOW NOOK", "", -900, 0], ["2026-12-02", "ACME WIDGETS", "", -2000, 0]];
  for (const day of [(d: string) => `${d.slice(5, 7)}/${d.slice(8)}/${d.slice(0, 4)}`, (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`]) for (const way of ["each with its day before it", "all on one line"])
    assert.deepEqual(read(WAYS[way]!(rows, day, (c) => formatMoney(c), false).join("\n"))[0]!.lines.map((l) => [l.posted, l.amount, l.description]), told(rows), way);
  // (a minus after the amount)
  assert.deepEqual(read(WAYS["each with its day before it"]!(rows, DAYS["2026-12-30"]!, (c) => `${formatMoney(-c)}-`, false).join("\n"))[0]!.lines.map((l) => l.amount), [-2000, -900, -4640, -1240]);
});

const cells = (tag: string, row: readonly string[]): string => `<tr>${row.map((cell) => `<${tag} style="padding:4px">${cell}</${tag}>`).join("")}</tr>`;
const split = (c: number): [string, string] => (c < 0 ? [formatMoney(-c), ""] : ["", formatMoney(c)]);

test("a table is read by its columns", () => {
  const day = DAYS["Dec 30, 2026"]!, names = ["Date", "Description", "Withdrawals", "Deposits", "Balance"], rows = ACCOUNT.map(([d, name, , c, l]) => [day(d), name, ...split(c), formatMoney(l)]);
  const table = `<meta charset='utf-8'><table class="t"><thead>${cells("th", names)}</thead><tbody>${rows.map((row) => cells("td", row)).join("")}</tbody></table>`, text = [...ACCOUNT_HEAD, names.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n");
  // the page's own making, and, where the browser gives none of it, the words with tabs between them
  for (const [what, [one]] of [["table", read(text, table)], ["tabs", read(text)], ["no names over the columns", read(rows.map((row) => row.join("\t")).join("\n"), table.replace(/<thead>.*<\/thead>/, ""))]] as const)
    assert.deepEqual(one!.lines.map((l) => [l.posted, l.amount, l.description]), told(ACCOUNT), what);
  assert.equal(read(text, table)[0]!.account.last4, "4567");
});

test("a table that is made of boxes is one by what it calls them", () => {
  const box = (role: string, what: string): string => `<div class="x" role="${role}">${what}</div>`, day = DAYS["December 30, 2026"]!;
  const row = ([, name, kind, c, l]: Row): string => box("row", [box("cell", `<a href="#"><b>${name}</b></a><button>Details</button>`), box("cell", kind), ...split(c).map((cell) => box("gridcell", cell && `<span>${cell}</span>`)), box("cell", formatMoney(l))].join("\n"));
  const html = `<style>.x{display:grid}</style>${box("table", box("rowgroup", box("row", ["Description", "Category", "Money out", "Money in", "Balance"].map((name) => box("columnheader", name)).join(""))) + byDay(ACCOUNT).map(([d, rows]) => `<h3>${day(d)}</h3>${rows.map(row).join("")}`).join(""))}`;
  const [one] = read([...ACCOUNT_HEAD, "x"].join("\n"), html);
  assert.deepEqual(one!.lines.map((l) => [l.posted, l.amount]), told(ACCOUNT).map(([d, c]) => [d, c]));
  assert.deepEqual(one!.lines.map((l) => l.description.replace(/ ?Details$/, "")), told(ACCOUNT).map(([, , name]) => name));
  assert.deepEqual(one!.lines.map((l) => l.trade), [...ACCOUNT].reverse().map((r) => r[2]));
  // its own headings say what waits
  const waits = gridText(`<h3>Pending</h3><h4>${day(CARD[0]![0])}</h4>${row(CARD[0]!)}<h3>Posted</h3>${CARD.slice(1).map((one) => `<h4>${day(one[0])}</h4>${row(one)}`).join("")}`, TODAY)!;
  assert.ok(!waits.includes("WILLOW NOOK") && waits.includes("ACME WIDGETS"));
});

test("anything else that is pasted is no list of transactions", () => {
  for (const text of ["", "The price rose to $12.40 on Dec 30.\nA word about it\n$3.20 more than in May.", "Dec 30, 2026\nWILLOW NOOK\n$12.40", "Milk 4.50\nBread 3.20\nEggs 6.10", "https://example.com/a/1.25/2.50", "Chapter 1\n12.50\nChapter 2\n13.75"]) {
    assert.equal(pastedList(text, TODAY), null, text);
    assert.equal(pastedAs({ text, html: `<p>${text}</p>` }, TODAY), null, text);
  }
  const { reading } = readPasted({ text: "hello", html: "<table><tr><td>hello</td></tr></table>" }, HINTS);
  assert.deepEqual(reading, { is: "refused", why: "nothing-pasted" });
});

test("a page made to be slow to read is read, or is none, in no time", () => {
  const long = [`${"<div role=row>".repeat(20_000)}x`, `<div role="row"${" a".repeat(50_000)}`, `${"<".repeat(100_000)} role=row>`, `<table>${"<tr><td>".repeat(50_000)}`, `<div role="row">${"<b>".repeat(60_000)}`];
  for (const html of long) { const from = performance.now(); pastedAs({ text: "x", html }, TODAY); assert.ok(performance.now() - from < 2500, `${html.slice(0, 30)}: ${Math.round(performance.now() - from)} ms`); }
  for (const text of ["Dec ".repeat(50_000), "1.".repeat(50_000), `${"-".repeat(50_000)}1.00`, "$ ".repeat(80_000), "Dec 30\n".repeat(30_000), "12.40\n".repeat(50_000)]) { const from = performance.now(); pastedAs({ text, html: "" }, TODAY); assert.ok(performance.now() - from < 2500, `${text.slice(0, 20)}: ${Math.round(performance.now() - from)} ms`); }
});
