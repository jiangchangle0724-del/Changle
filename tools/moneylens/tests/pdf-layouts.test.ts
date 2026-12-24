// The PDF reader on the ways statements are known to be laid out (tests/pdflayouts.ts): every line once, on its day, the
// right way round, under its name, and the sums agree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { guessMerchant, whoOf } from "../src/core/classify";
import type { ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfPage } from "../src/core/pdftext";
import { reconcile } from "../src/core/reconcile";
import { BANK, CARD, dayAfter, dayOnce, funds, headed, iso, month, namesOverTwo, nameUnder, numbered, OPEN, OWED, SET, setAs, unsigned, type Kind } from "./pdflayouts";
import type { MadeRun } from "./pdfmake";
import { BANK_PAGE_1, BANK_PAGE_2, BANK_PAGE_3, CARD_SUMMARY, CARD_TABLE, width } from "./pdfsamples";
import { seeded } from "./seeded";

/** Every way, by what it is: the ones of pdflayouts.ts, and the first two real layouts (pdfsamples.ts). */
const paper = (runs: readonly MadeRun[]): PdfPage => ({ width: 612, height: 792, runs: runs.map(({ text, x, y, size = 9 }) => ({ text, x, y, w: width(text, size), h: size })) });
const LAYOUTS: Record<string, PdfPage[]> = {
  "the day once": dayOnce(), "the day after": dayAfter(), "the name under": nameUnder(false), "the name under, the day each time": nameUnder(true), "funds out and in": funds(), "no signs": unsigned(),
  "numbered": numbered(), "names over two lines": namesOverTwo(), "headings": headed(), "the first card": [paper(CARD_SUMMARY), paper(CARD_TABLE)], "two accounts": [paper(BANK_PAGE_1), paper(BANK_PAGE_2), paper(BANK_PAGE_3)],
};
/** What a layout reads as, and that it is right as it stands. */
const readAll = (pages: PdfPage[], how: string): ParsedStatement[] => {
  const read = readPdfStatement(pages, { currency: "CAD" });
  assert.ok(read.ok, `${how}: ${read.ok ? "" : read.error}`);
  return read.statements;
};
const sound = (name: string, pages: PdfPage[]): ParsedStatement[] => {
  const statements = readAll(pages, name);
  for (const s of statements) assert.equal(reconcile(s.lines, s.opening, s.closing).status, "reconciled", name);
  return statements;
};
const one = (pages: PdfPage[], how: string): ParsedStatement => {
  const read = readPdfStatement(pages, { currency: "CAD" });
  assert.ok(read.ok, `${how}: ${read.ok ? "" : read.error}`);
  assert.equal(read.statements.length, 1, how);
  return read.statements[0]!;
};

test("a chequing account's statement, six ways: every line on its day, money in as money in, and the sums agree", () => {
  for (const [how, pages] of Object.entries({
    "the day once, the name and the amounts on a second line": dayOnce(), "the day after the amounts": dayAfter(), "the day once, the name under the line": nameUnder(false), "the day on every line, the name under it": nameUnder(true),
    "two dates, funds out and funds in": funds(), "one column of amounts without a sign": unsigned(),
  })) {
    const s = one(pages, how);
    assert.deepEqual(s.lines.map((l) => [l.posted, l.amount]), BANK.map((e) => [iso(e.day), e.amount]), how);
    assert.notEqual(s.account.kind, "credit", how);
    assert.deepEqual([s.opening, s.closing, s.unread], [OPEN, BANK.at(-1)!.after, 0], how);
    assert.equal(reconcile(s.lines, s.opening, s.closing).status, "reconciled", how);
    const called = s.lines.map((l) => guessMerchant(whoOf(l)));
    assert.deepEqual(called.filter((_, i) => ["shop", "bill", "rent"].includes(BANK[i]!.kind)), BANK.filter((e) => ["shop", "bill", "rent"].includes(e.kind)).map((e) => e.who), how);
    assert.ok(!s.warnings.includes("sign-guessed") && !s.warnings.includes("lines-left-out"), `${how}: ${s.warnings.join(" ")}`);
  }
});

test("a card's statement, three ways: purchases are money out, a payment and a refund are not, and the sums agree", () => {
  for (const [how, pages, last4] of [
    ["a number before the dates, a minus after a payment", numbered(), "3456"], ["the names of the columns over two lines, a reference under each line", namesOverTwo(), "1234"], ["payments under a heading of their own, a column of categories", headed(), "8739"],
  ] as const) {
    const s = one(pages, how);
    const want = [...CARD].map((e) => [iso(e.day + 1), iso(e.day), e.amount]);
    assert.deepEqual(s.lines.map((l) => [l.posted, l.date, l.amount]), want, how);
    assert.deepEqual([s.account.kind, s.account.last4], ["credit", last4], how);
    assert.deepEqual([s.opening, s.closing, s.unread], [OWED, CARD.at(-1)!.after, 0], how);
    assert.equal(reconcile(s.lines, s.opening, s.closing).status, "reconciled", how);
    assert.deepEqual(s.lines.map((l) => guessMerchant(whoOf(l))).filter((_, i) => CARD[i]!.kind !== "thanks"), CARD.filter((e) => e.kind !== "thanks").map((e) => e.who), how);
    assert.ok(!s.lines.some((l) => /retail and grocery/i.test(`${l.description} ${l.memo ?? ""}`)), how);
  }
});

test("the same statement is read whatever way its file sets the words: in pieces, letter by letter, out of order, twice", () => {
  const random = seeded(99);
  for (const [name, pages] of Object.entries(LAYOUTS)) {
    const whole = sound(name, pages);
    for (const how of SET) for (let n = 0; n < (/pieces|off|order/.test(how) ? 12 : 1); n++) assert.deepEqual(readAll(pages.map((page) => setAs(page, how, random)), `${name}, ${how}`), whole, `${name}, ${how}`);
  }
});

test("a dash is a dash, a space a space and a letter a letter, whichever of them a statement is printed with", () => {
  for (const [name, pages] of Object.entries(LAYOUTS)) {
    const whole = sound(name, pages);
    for (const [how, print] of Object.entries<(text: string) => string>({
      "an en dash": (t) => t.replace(/-/g, "\u2013"), "an em dash": (t) => t.replace(/-/g, "\u2014"), "a minus": (t) => t.replace(/-/g, "\u2212"), "a hyphen that holds": (t) => t.replace(/-/g, "\u2011"),
      "a space that holds": (t) => t.replace(/ /g, "\u00a0"), "letters set as one": (t) => t.replace(/fi/g, "\ufb01").replace(/ff/g, "\ufb00"),
    })) assert.deepEqual(readAll(pages.map((page) => ({ ...page, runs: page.runs.map((run) => ({ ...run, text: print(run.text) })) })), `${name}, ${how}`), whole, `${name}, ${how}`);
  }
});

test("a mark in the margin at any height, a panel beside the table, a foot and small print are no part of a statement; nor does the size it is printed at change it", () => {
  const run = (text: string, x: number, y: number, h = 8) => ({ text, x, y, w: text.length * h * 0.5, h });
  const sized = (page: PdfPage, by: number): PdfPage => ({ ...page, runs: page.runs.map((r) => ({ ...r, x: r.x * by, y: r.y * by, w: r.w * by, h: r.h * by })) });
  const around: Record<string, (page: PdfPage, i: number) => PdfPage> = {
    "a panel to the right": (page) => ({ ...page, runs: [...page.runs, ...Array.from({ length: 40 }, (_, i) => run(["Important information", "Interest rate 19.99%", "Call us at 1 800 555 0199", "$10.00", "Dec 30"][i % 5]!, 612, 90 + i * 11))] }),
    "a foot on each page": (page, i) => ({ ...page, runs: [...page.runs, run(`Page ${i + 1}`, 520, 770), run("Invented Financial, PO Box 555, Vancouver BC", 60, 770), run("0001234-0005678", 60, 780, 6)] }),
    "small print under it": (page) => { const last = Math.max(...page.runs.map((r) => r.y)); return { ...page, runs: [...page.runs, run("Your account is protected. A fee of $5.00 applies from December 31, 2026.", 60, last + 26), run("Interest is worked out on the daily closing balance and is $0.00 this month.", 60, last + 38)] }; },
    "printed larger": (page) => sized(page, 1.25), "printed smaller": (page) => sized(page, 0.75), "further to the right": (page) => ({ ...page, runs: page.runs.map((r) => ({ ...r, x: r.x + 30 })) }),
  };
  for (const [name, pages] of Object.entries(LAYOUTS)) {
    const whole = sound(name, pages);
    for (const [how, put] of Object.entries(around)) assert.deepEqual(readAll(pages.map(put), `${name}, ${how}`), whole, `${name}, ${how}`);
    for (const [text, x] of [["12", 20], ["*", 30], ["0001234", 5], ["$12.34", 15]] as const) for (let y = 22; y < 500; y += 4)
      assert.deepEqual(readAll(pages.map((page) => ({ ...page, runs: [...page.runs, { text, x, y, w: text.length * 3.5, h: 7 }] })), `${name}, "${text}" at ${y}`), whole, `${name}, "${text}" at ${y}`);
  }
});

test("three hundred invented months, broken over pages anywhere: every line read, once, on its day, under its name", () => {
  const random = seeded(20261223), pick = <T>(of: readonly T[]): T => of[Math.floor(random() * of.length)]!;
  const shops = ["PEARBELL GROCER", "DUSKFOG COFFEE", "MOSSPARCEL ONLINE", "DIRECT ORCHARD", "MOBILE LANTERN", "9 ELEPHANTS", "BILL S PIZZA"], bills = ["GLOWFERN ENERGY", "BROOKNET INTERNET", "COASTBIRD VISA"];
  for (let n = 0; n < 100; n++) {
    let day = 1;
    const entries = month(OPEN, Array.from({ length: 1 + Math.floor(random() * 40) }, () => {
      day = Math.min(31, day + (random() < 0.5 ? 0 : 1 + Math.floor(random() * 2)));
      const kind = pick<Exclude<Kind, "thanks" | "refund">>(["shop", "shop", "shop", "sent", "bill", "rent", "cash", "fee", "pay"]);
      return [day, kind, kind === "shop" ? pick(shops) : kind === "bill" ? pick(bills) : kind === "pay" ? "CLOUDPEBBLE LTD" : kind === "sent" ? pick(["MIRA", "SAM INVENTED"]) : kind === "rent" ? "MOONBURROW HOMES" : "", (kind === "pay" ? 1 : -1) * (1 + Math.floor(random() * 250000))];
    }));
    for (const [how, pages] of Object.entries({ before: dayOnce(entries, 3 + Math.floor(random() * 25), random() < 0.5), after: dayAfter(entries, 3 + Math.floor(random() * 40)), under: nameUnder(random() < 0.3, entries, 3 + Math.floor(random() * 25)) })) {
      const label = `${how} ${n}`, s = one(pages, label);
      assert.deepEqual(s.lines.map((l) => [l.posted, l.amount]), entries.map((e) => [iso(e.day), e.amount]), label);
      assert.deepEqual([s.opening, s.closing, s.unread], [OPEN, entries.at(-1)!.after, 0], label);
      const named = (i: number): boolean => ["shop", "bill", "rent"].includes(entries[i]!.kind);
      assert.deepEqual(s.lines.map((l) => guessMerchant(whoOf(l))).filter((_, i) => named(i)), entries.filter((_, i) => named(i)).map((e) => e.who), label);
    }
  }
});
