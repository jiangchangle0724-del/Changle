/**
 * The list a bank's own app shows, off screenshots of it (src/core/applist.ts, and scans.ts, which reads it as a statement):
 * the ways such lists are set, invented (SEC-12), with no bank's among them. Pieces of text as the reader of pictures gives
 * them, in widths of a phone's screen.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { preview, save } from "../src/app/incoming";
import { imports } from "../src/app/ledger";
import { toldTo } from "../src/app/reach";
import { dayOn } from "../src/core/applist";
import type { ParsedStatement } from "../src/core/model";
import { readScans } from "../src/core/scans";
import { putRight, type Piece, type Shot, type Where } from "../src/core/shots";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { tenth, width } from "./pdfsamples";
import { testVault } from "./vaulthelp";

/** A phone's screen is so wide, in points. */
const WIDE = 390, TODAY = "2026-12-31", HINTS = { currency: "CAD", today: TODAY };
const text = (said: string, x: number, y: number, size = 16, sure = 0.98): Piece => { const w = tenth(width(said, size)), tall = size / 0.6; return { text: said, sure, x: (x - 3) / WIDE, x1: (x + w + 3) / WIDE, y: (y - tall / 2) / WIDE, y1: (y + tall / 2) / WIDE }; };
const right = (said: string, y: number, size = 16, sure?: number): Piece => text(said, WIDE - 20 - width(said, size), y, size, sure);
const shot = (pieces: readonly Piece[], day = TODAY, height = 844): Shot => ({ pieces, height: height / WIDE, day });
const OVER = [text("9:41", 30, 24, 15), text("Chequing", 20, 80, 24), text("•••• 4431", 20, 110, 14), text("Available balance", 20, 150, 14), text("$1,254.90", 20, 176, 24), text("Accounts", 30, 820, 11), text("Pay", 180, 820, 11), text("More", 330, 820, 11)];
const LINES = [["2026-12-29", "PEARBELL GROCER", "Groceries", -4_510, 125_490], ["2026-12-29", "DUSKFOG COFFEE", "Dining", -575, 130_000], ["2026-12-28", "PAYROLL CLOUDPEBBLE LTD", "Income", 190_000, 130_575], ["2026-12-26", "GLOWFERN ENERGY", "Bills", -8_890, -59_425]] as const;
const money = (c: number): string => `${c < 0 ? "-" : ""}$${(Math.abs(c) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

function one(...shots: Shot[]): { statement: ParsedStatement; where: (Where | null)[] } {
  const found = readScans(shots, HINTS);
  assert.equal(found.length, 1);
  assert.ok(found[0]!.read.ok, JSON.stringify(found[0]!.read));
  return { statement: found[0]!.read.statements[0]!, where: found[0]!.where[0]! };
}
const said = ({ statement }: { statement: ParsedStatement }): (string | number)[][] => statement.lines.map((line) => [line.posted, line.description, line.amount]);
/** Oldest first, as a statement's lines are kept. */
const WANT = [...LINES].reverse().map(([day, name, , amount]) => [day, name, amount]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));

test("a day as an app writes it, and nothing that only looks like one", () => {
  const cases: [string, string | null][] = [
    ["Tue, Dec 29", "2026-12-29"], ["Tuesday, December 29, 2026", "2026-12-29"], ["Dec 29", "2026-12-29"], ["29 Dec", "2026-12-29"], ["DEC 29", "2026-12-29"], ["December 29th", "2026-12-29"], ["Dec 29, 2025", "2025-12-29"], ["Dec. 29", "2026-12-29"], ["2026-12-29", "2026-12-29"],
    ["Today", TODAY], ["Yesterday", "2026-12-30"], ["今天", TODAY], ["昨天 16:48", "2026-12-30"], ["12月29日", "2026-12-29"], ["2026年12月29日 周二", "2026-12-29"], ["12月29日 16:48", "2026-12-29"], ["Dec 29 at 4:48 PM", "2026-12-29"],
    ["Jan 3", "2026-01-03"], ["PEARBELL GROCER", null], ["Market 24", null], ["May", null], ["Dec 45", null], ["$45.10", null], ["9:41", null], ["Decor 24", null],
  ];
  for (const [text, day] of cases) assert.equal(dayOn(text, TODAY), day, text);
});

test("days over their lines, under each name, or at the left edge; what is left under the amount, beside it, or nowhere", () => {
  const headed = (balances: boolean): Piece[] => {
    let y = 230, day = "";
    return LINES.flatMap(([on, name, , amount, left]) => {
      const over = on === day ? [] : [text({ "2026-12-29": "Tuesday, December 29", "2026-12-28": "Monday, December 28", "2026-12-26": "Saturday, December 26" }[on]!, 20, (y += 20), 13)];
      if (on !== day) (day = on), (y += 34);
      const row = [text(name, 20, y), right(money(amount), y), ...(balances ? [right(money(left), y + 22, 13)] : [])];
      y += 58;
      return [...over, ...row];
    });
  };
  const under = LINES.flatMap(([on, name, , amount], i) => [text(name, 20, 240 + i * 70), right(money(amount), 250 + i * 70), text(`Dec ${Number(on.slice(8))}, 2026`, 20, 262 + i * 70, 13)]);
  const kinds = LINES.flatMap(([on, name, kind, amount, left], i) => [text("DEC", 22, 236 + i * 74, 11), text(on.slice(8), 22, 254 + i * 74, 18), text(name, 70, 238 + i * 74), text(kind, 70, 260 + i * 74, 13), right(money(amount), 238 + i * 74), right(money(left), 260 + i * 74, 13)]);
  for (const [name, list, balances] of [["over", headed(false), false], ["over, with balances", headed(true), true], ["under", under, false], ["left", kinds, true]] as const) {
    const read = one(shot([...OVER, ...list]));
    assert.deepEqual(said(read), WANT, name);
    assert.deepEqual([read.statement.account.last4, read.statement.account.kind, read.statement.parser], ["4431", "chequing", "scan"], name);
    // (a balance under every line, and the first and the last are known by them)
    assert.deepEqual([read.statement.opening, read.statement.closing, read.statement.closingAsOf], balances ? [-50_535, 125_490, "2026-12-29"] : [undefined, undefined, undefined], name);
    // each line's place is its row's, whichever way round the list was
    read.where.forEach((place, i) => {
      const y = list.find((piece) => piece.text === read.statement.lines[i]!.description)!;
      assert.ok(place && place.shot === 0 && place.y < y.y + 0.02 && place.y1 > y.y1 - 0.02 && place.y1 - place.y < 0.25 && !place.cuts, `${name}, line ${i}`);
    });
  }
  // the bank's own kind for a line is kept as that, and is no part of its name
  assert.deepEqual(one(shot([...OVER, ...kinds])).statement.lines.map((line) => line.trade), ["Bills", "Income", "Dining", "Groceries"]);
  // a long name on two lines is one name
  const long = one(shot([...OVER, ...kinds.map((piece) => (piece.text === "PAYROLL CLOUDPEBBLE LTD" ? { ...text("PAYROLL CLOUDPEBBLE", 70, 238 + 2 * 74 - 10), x1: 270 / WIDE } : piece.text === "Income" ? text("LTD AND SONS", 70, 238 + 2 * 74 + 12) : piece))]));
  assert.ok(long.statement.lines.some((line) => line.description === "PAYROLL CLOUDPEBBLE LTD AND SONS"), JSON.stringify(long.statement.lines));
});

test("a list with no period of its own is kept with the days it covers, and what is left as of its last line", async () => {
  const kinds = (left: boolean): Piece[] => LINES.flatMap(([on, name, , amount, after], i) => [text(`${on.slice(5) === "12-29" ? "Dec 29" : on.slice(5) === "12-28" ? "Dec 28" : "Dec 26"}, 2026`, 20, 262 + i * 70, 13), text(name, 20, 240 + i * 70), right(money(amount), 240 + i * 70), ...(left ? [right(money(after), 262 + i * 70, 13)] : [])]);
  for (const left of [true, false]) {
    const { statement } = one(shot([...OVER, ...kinds(left)])), store = await Store.open(await testVault(), new MemoryCache());
    assert.deepEqual([statement.from, statement.to], [undefined, undefined]);
    assert.ok(save(store, preview(store, statement, ""), { account: { name: "Invented chequing", kind: "chequing" } }).ok);
    const [record] = imports(store), first = [...LINES].map(([day]) => day).sort()[0]!;
    assert.deepEqual([record!.from, record!.to, record!.closing], [first, "2026-12-29", left ? 125_490 : undefined]);
    // (it can be any part of the list: the account is known to its last line, not to the day it was imported as with a download)
    assert.deepEqual([toldTo({ ...record!, at: "2026-12-31T12:00:00.000Z" }), toldTo({ ...record!, parser: "csv", at: "2026-12-31T12:00:00.000Z" })], ["2026-12-29", "2026-12-31"]);
  }
  // (a day put right moves with the line it is of)
  const { statement } = one(shot([...OVER, ...kinds(true)])), last = statement.lines.length - 1, line = statement.lines[last]!;
  assert.equal(putRight({ statement, where: new Map() }, last, { ...line, posted: "2026-12-30" }).statement.closingAsOf, "2026-12-30");
});

test("what is left after each line says which amount was misread, and never makes up for a line that is not there", () => {
  const rows = (skip = -1, as: Record<string, string> = {}): Piece[] => LINES.flatMap(([on, name, , amount, left], i) => (i === skip ? [] : [text(`Dec ${Number(on.slice(8))}`, 20, 262 + i * 70, 13), text(name, 20, 240 + i * 70), right(as[money(amount)] ?? money(amount), 240 + i * 70), right(money(left), 262 + i * 70, 13)]));
  const read = one(shot([...OVER, ...rows(-1, { "$1,900.00": "$190.00" })]));
  assert.deepEqual([said(read), read.statement.warnings], [WANT, []]);
  const gone = one(shot([...OVER, ...rows(1)])), had = WANT.filter(([, name]) => name !== LINES[1]![1]);
  assert.deepEqual([said(gone), gone.where.map((place) => !!place?.unsure)], [had, had.map(([, name]) => name === LINES[0]![1])]);
});

test("what is not posted yet is left out, under a heading of its own or said by the line itself", () => {
  const rows = (from: number, some: readonly (readonly [string, number])[]): Piece[] => some.flatMap(([name, amount], i) => [text(name, 20, from + i * 56), right(money(amount), from + i * 56)]);
  const read = one(shot([...OVER, text("Pending", 20, 226, 18), ...rows(262, [["MOSSPARCEL ONLINE", -2_599]]), text("Posted", 20, 322, 18), text("Dec 29, 2026", 20, 352, 13), ...rows(386, [["PEARBELL GROCER", -4_510], ["DUSKFOG COFFEE", -575]])]));
  assert.deepEqual([said(read), read.statement.warnings.includes("pending-left-out")], [[["2026-12-29", "PEARBELL GROCER", -4_510], ["2026-12-29", "DUSKFOG COFFEE", -575]], true]);
  // (with no heading for the rest: the first day over the others ends it)
  const none = one(shot([...OVER, text("Pending", 20, 226, 18), ...rows(262, [["MOSSPARCEL ONLINE", -2_599]]), text("Dec 29, 2026", 20, 332, 13), ...rows(366, [["PEARBELL GROCER", -4_510], ["DUSKFOG COFFEE", -575]])]));
  assert.deepEqual(said(none).length, 2);
  const own = one(shot([...OVER, ...[["Pending", "MOSSPARCEL ONLINE", -2_599], ["Dec 29, 2026", "PEARBELL GROCER", -4_510], ["Dec 28, 2026", "DUSKFOG COFFEE", -575]].flatMap(([day, name, amount], i) => [text(String(name), 20, 240 + i * 70), right(money(Number(amount)), 240 + i * 70), text(String(day), 20, 262 + i * 70, 13)])]));
  assert.deepEqual(said(own), [["2026-12-28", "DUSKFOG COFFEE", -575], ["2026-12-29", "PEARBELL GROCER", -4_510]]);
});

test("a list gone down in several pictures is one list, a card's goes the other way, and yuan are yuan", () => {
  const row = ([on, name, , amount]: (typeof LINES)[number], y: number): Piece[] => [text(name, 20, y), right(money(amount), y), text(`Dec ${Number(on.slice(8))}, 2026`, 20, y + 22, 13)];
  const top = shot([...OVER, ...LINES.slice(0, 3).flatMap((line, i) => row(line, 240 + i * 180))]), down = shot([...OVER.slice(0, 1), ...OVER.slice(5), ...LINES.slice(1).flatMap((line, i) => row(line, 200 + i * 180))]);
  for (const order of [[top, down], [down, top]]) {
    const read = one(...order);
    assert.deepEqual(said(read), WANT);
    assert.deepEqual(new Set(read.where.map((place) => place!.shot)), new Set([0, 1]));
  }
  const visa = [text("Sample Visa card", 20, 80, 24), text("•••• 4821", 20, 110, 14), ...[["Dec 29, 2026", "PEARBELL GROCER", "$45.10"], ["Dec 27, 2026", "PAYMENT - THANK YOU", "-$300.00"], ["Dec 26, 2026", "DUSKFOG COFFEE", "$5.75"]].flatMap(([day, name, amount], i) => [text(name!, 20, 240 + i * 70), right(amount!, 240 + i * 70), text(day!, 20, 262 + i * 70, 13)])];
  const card = one(shot(visa));
  assert.deepEqual([said(card).map((line) => line[2]), card.statement.account.kind, card.statement.account.last4], [[-575, 30_000, -4_510], "credit", "4821"]);
  const yuan = one(shot([text("储蓄卡", 20, 80, 24), text("•••• 4431", 20, 110, 14), ...[["12月29日 16:48", "云朵咖啡", "-¥25.50"], ["12月28日 09:12", "小满书店", "-¥42.00"], ["12月27日 10:00", "工资", "¥8,000.00"]].flatMap(([day, name, amount], i) => [text(name!, 20, 240 + i * 70), right(amount!, 240 + i * 70), text(day!, 20, 262 + i * 70, 13)])]));
  assert.deepEqual([yuan.statement.account.currency, said(yuan)], ["CNY", [["2026-12-27", "工资", 800_000], ["2026-12-28", "小满书店", -4_200], ["2026-12-29", "云朵咖啡", -2_550]]]);
});

test("a shop's receipt, a page of prices and a page of words are no list", () => {
  const receipt = [text("PEARBELL GROCER", 100, 60, 20), text("Dec 29, 2026", 20, 100), ...[["MILK 2L", "5.49"], ["BREAD", "3.99"], ["APPLES", "4.20"], ["SUBTOTAL", "13.68"], ["GST", "0.00"], ["TOTAL", "13.68"]].flatMap(([name, amount], i) => [text(name!, 20, 150 + i * 30), right(amount!, 150 + i * 30)])];
  const prices = [text("Our menu", 100, 60, 20), ...[["Noodles", "$12.99"], ["Dumplings", "$9.50"], ["Tea", "$3.25"]].flatMap(([name, amount], i) => [text(name!, 20, 150 + i * 30), right(amount!, 150 + i * 30)])];
  for (const pieces of [receipt, prices, [text("A lovely day at the lake", 20, 300)]]) assert.deepEqual(readScans([shot(pieces)], HINTS).map(({ read }) => read.ok), [false]);
});
