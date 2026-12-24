// The PDF reader on the ways statements are known to be laid out (tests/pdflayouts.ts): every line once, on its day, the
// right way round, under its name, and the sums agree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { guessMerchant, whoOf } from "../src/core/classify";
import type { ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import type { PdfPage } from "../src/core/pdftext";
import { reconcile } from "../src/core/reconcile";
import { BANK, CARD, dayAfter, dayOnce, funds, headed, iso, month, namesOverTwo, nameUnder, numbered, OPEN, OWED, unsigned, type Kind } from "./pdflayouts";
import { seeded } from "./seeded";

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
