/**
 * A bank's statement off pictures of it (src/core/scans.ts): what a reading leaves out or takes for another letter put
 * right, a page that leans, pictures that go on from each other, statements told apart, where each line stands, and what
 * the balances say of an amount that could not be read. Every page is invented (SEC-12), and set down as the reader of
 * pictures would (src/ocr/reader.ts): pieces of text with where they are, in widths of the picture.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readPages, readPictured } from "../src/app/importing";
import type { ParsedStatement } from "../src/core/model";
import { leafOf, mended, PAGE, readScan, readScans } from "../src/core/scans";
import { keyOf, putRight, type Piece, type Shot, type Where } from "../src/core/shots";
import { tenth, width } from "./pdfsamples";

const TODAY = "2027-01-04", HINTS = { currency: "CAD", today: TODAY };
const en = (c: number): string => (Math.abs(c) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** Text as it stands on a sheet, in points: from here on, or up to there. */
type Set = { text: string; x: number; y: number; w: number; h?: number; sure?: number };
const at = (text: string, x: number, y: number): Set => ({ text, x, y, w: tenth(width(text, 9)) }), to = (text: string, right: number, y: number): Set => ({ ...at(text, right - width(text, 9), y) });

/** A picture of a sheet with these on it. `lean`: how much it falls for every dot across; `from`: the row of the sheet it begins at, `down` to which it goes. */
function shot(set: readonly Set[], { lean = 0, from = 0, down = 792 }: { lean?: number; from?: number; down?: number } = {}): Shot {
  const pieces = set.filter(({ y }) => y - 8 >= from && y + 4 <= down).map(({ text, x, y, w, h = 9, sure = 0.98 }): Piece => {
    // (a box as the reader finds one: higher than the type, a little wider than the text)
    const tall = h / 0.6, middle = y - from - tall * 0.22, turn = lean * (x + w / 2 - PAGE / 2);
    return { text, sure, x: (x - tall * 0.2) / PAGE, x1: (x + w + tall * 0.2) / PAGE, y: (middle - tall / 2 + turn) / PAGE, y1: (middle + tall / 2 + turn) / PAGE };
  });
  return { pieces, height: (down - from) / PAGE, day: TODAY, ...(lean ? { fall: { by: lean, more: 0 } } : {}) };
}

type Line = readonly [day: string, words: string, amount: number];
const LINES: Line[] = [["Dec 2", "PEARBELL GROCER", -4_510], ["Dec 3", "DUSKFOG COFFEE", -575], ["Dec 5", "MOSSBANK FUEL", -6_120], ["Dec 9", "PAYROLL DEPOSIT", 190_000], ["Dec 12", "DUSKFOG COFFEE", -640], ["Dec 15", "FOGLANTERN BOOKS", -3_215], ["Dec 15", "GLOWFERN ENERGY", -8_890],
  ["Dec 18", "PEARBELL GROCER", -7_134], ["Dec 20", "NUTHATCH SUSHI", -4_260], ["Dec 24", "HOLLOWAY INSURANCE", -11_483], ["Dec 28", "MOONBURROW BOOKS", -2_975], ["Dec 30", "Monthly fee", -495]];
const first = 120_000, want = LINES.map((line) => line[2]), total = want.reduce((a, b) => a + b, 0), days = LINES.map(([day]) => `2026-12-${day.slice(4).padStart(2, "0")}`);
const OVER = [at("Everyday chequing account", 40, 40), at("Account number 000-7782", 40, 56), at("Statement period: December 1, 2026 to December 31, 2026", 40, 72)];
/** An account's page: money out and in apart, and what is left after each. */
function account(lines = LINES, { start = first, over = OVER, balances = true, left = true } = {}): Set[] {
  let now = start;
  return [...over, ...(balances ? [at("Opening balance", 330, 56), to(`$${en(start)}`, 560, 56), at("Closing balance", 330, 72), to(`$${en(start + lines.reduce((sum, line) => sum + line[2], 0))}`, 560, 72)] : []),
    at("Date", 40, 110), at("Description", 110, 110), to("Withdrawals", 380, 110), to("Deposits", 470, 110), ...(left ? [to("Balance", 560, 110)] : []),
    ...lines.flatMap(([day, words, amount], i): Set[] => [at(day, 40, 126 + i * 15), at(words, 110, 126 + i * 15), to(en(amount), amount < 0 ? 380 : 470, 126 + i * 15), ...((now += amount), left ? [to(en(now), 560, 126 + i * 15)] : [])])];
}
/** A card's page: one column, what was paid with a minus. */
const card = (lines: readonly Line[], four = "4821"): Set[] => [at("Sample Visa card", 40, 40), at(`Card number XXXX XXXX XXXX ${four}`, 40, 56), at("Statement period: December 1, 2026 to December 31, 2026", 40, 72),
  at("Previous balance", 330, 56), to("$800.00", 560, 56), at("New balance", 330, 72), to(`$${en(80_000 - lines.reduce((sum, line) => sum + line[2], 0))}`, 560, 72), at("Date", 40, 110), at("Description", 110, 110), to("Amount ($)", 560, 110),
  ...lines.flatMap(([day, words, amount], i) => [at(day, 40, 126 + i * 15), at(words, 110, 126 + i * 15), to(amount > 0 ? `-${en(amount)}` : en(amount), 560, 126 + i * 15)])];
const CARD: Line[] = [["Dec 3", "PEARBELL GROCER", -4_510], ["Dec 5", "DUSKFOG COFFEE", -575], ["Dec 9", "PAYMENT - THANK YOU", 30_000], ["Dec 15", "FOGLANTERN BOOKS", -15_554], ["Dec 20", "MOSSBANK FUEL", -6_120]];

/** The one statement there is on these pictures, and where its lines are. */
function one(...shots: Shot[]): { statement: ParsedStatement; where: (Where | null)[] } {
  const found = readScans(shots, HINTS);
  assert.equal(found.length, 1);
  const [{ read, where }] = found as [(typeof found)[number]];
  assert.ok(read.ok, JSON.stringify(read));
  return { statement: read.statements[0]!, where: where[0]! };
}
const amounts = ({ statement }: { statement: ParsedStatement }): number[] => statement.lines.map((line) => line.amount);

test("what a reading leaves out or takes for another letter is as it was printed again", () => {
  const cases: [string, string][] = [
    ["Statement period:May1,2026 toMay31,2026", "Statement period: May 1, 2026 to May 31, 2026"], ["fromJune1toJune30,2026", "from June 1 to June 30, 2026"], ["Transdate", "Trans date"], ["Cheguing", "Chequing"], ["CHEGUE 118", "CHEQUE 118"], ["22026-03-01 PAYBYSTONE PARKING", "2026-03-01 PAYBYSTONE PARKING"], ["Jun @1", "Jun 01"], ["Previous ba lance", "Previous balance"], ["0ctober 1，2026", "October 1, 2026"], ["Trans da te", "Trans da te"], ["Openingbalance", "Opening balance"], ["Accountnumber000-1234567", "Account number 000-1234567"],
    ["JUL01", "JUL 01"], ["3Feb", "3 Feb"], ["15JAN15JAN", "15 JAN 15 JAN"], ["2026-07-282026-07-28OAKLEDGE", "2026-07-28 2026-07-28 OAKLEDGE"], ["Dec31,2026", "Dec 31, 2026"], ["l2 Jul", "12 Jul"], ["Jul 3O", "Jul 30"], ["lOJan", "10 Jan"], ["31 Decernber 2026", "31 December 2026"], ["Januar 1, 2026", "January 1, 2026"],
    ["S45.10", "$45.10"], ["S1,234.5O", "$1,234.50"], ["1.234.56", "1,234.56"], ["$1,234,56", "$1,234.56"], ["1.234,56", "1.234,56"], ["12,345,678.90", "12,345,678.90"], ["64. 66", "64.66"], ["1, 234. 56", "1,234.56"], ["O.99", "0.99"],
    // what is none of it stays as it is
    ["MARCHE 24", "MARCHE 24"], ["OLIO 1.99", "OLIO 1.99"], ["SOLO 12", "SOLO 12"], ["Summary", "Summary"], ["TOMATO 2", "TOMATO 2"], ["Dec 3, 2026", "Dec 3, 2026"], ["2026-12-03", "2026-12-03"], ["Page 1, 2 of 4", "Page 1, 2 of 4"], ["PEARBELL GROCER #4410", "PEARBELL GROCER #4410"], ["12.50%", "12.50%"],
  ];
  for (const [read, printed] of cases) assert.equal(mended(read), printed, read);
});

test("a sheet's picture is read as its PDF would be, level or not, and every line has its place on it", () => {
  for (const lean of [0, 0.004, -0.012, 0.0175, 0.03]) {
    const read = one(shot(account(), { lean })), { statement, where } = read;
    assert.deepEqual([amounts(read), statement.lines.map((line) => line.posted)], [want, days], `leaning ${lean}`);
    assert.deepEqual([statement.account.kind, statement.account.last4, statement.from, statement.to, statement.opening, statement.closing, statement.parser, statement.unread, statement.warnings], ["chequing", "7782", "2026-12-01", "2026-12-31", first, first + total, "pdf", 0, []]);
    where.forEach((place, i) => {
      const row = (126 + i * 15) / PAGE;
      assert.ok(place && place.shot === 0 && place.y < row - 0.008 && place.y1 > row && place.y1 - place.y < 0.05, `line ${i}: ${JSON.stringify(place)}`);
      // (its day, its words, its amount and what was left: four parts, or three where two stand close)
      assert.ok(place.cuts!.length >= 3 && place.cuts![0]![0] < 0.07 && place.cuts!.at(-1)![1] > 0.9);
      assert.equal(place.lean ?? 0, lean);
      assert.equal(place.unsure, undefined);
    });
  }
  // a card's, and what the pages' own reading says goes back to the page with it
  const [found] = readPictured([shot(card(CARD), { lean: 0.01 })], HINTS);
  assert.ok(found!.reading.is === "read" && found!.reading.from === "pdf" && found!.reading.where![0]!.length === CARD.length);
  assert.deepEqual([found!.reading.statements[0]!.account.kind, found!.reading.statements[0]!.lines.map((line) => line.amount)], ["credit", CARD.map((line) => line[2])]);
  // read again with something the person said, it still knows where its lines are
  const { pages, ...scan } = found!.scan, again = readPages(pages, { ...HINTS, kind: "credit" }, scan);
  assert.ok(again.is === "read" && again.where![0]!.every((place) => place?.shot === 0));
});

test("what the reader finds twice, a point it passed over, a month a letter short: none of it costs a line", () => {
  const page = account().flatMap((set): Set[] => {
    if (set.text === "Dec 15") return [set, { ...set, text: "15", x: set.x + 14, w: 11 }]; // the end of a day found again by itself
    if (set.text === "GLOWFERN ENERGY") return [{ ...set, text: "5 GLOWFERN ENERGY", x: 62, w: set.w + 48 }]; // and at the head of the words beside it
    if (set.text === "Dec 18") return [{ ...set, text: "De 18" }];
    if (set.text === "114.83") return [{ ...set, text: "11483" }];
    if (set.text === "29.75") return [{ ...set, text: "¥29.75" }];
    return [set];
  });
  const read = one(shot(page));
  assert.deepEqual([amounts(read), read.statement.lines.map((line) => line.posted)], [want, days]);
  assert.equal(read.statement.lines[6]!.description, "GLOWFERN ENERGY");
  // the period, and the name of the balance in the box beside it, found as one line
  const glued = one(shot(account().flatMap((set) => (set.text === "Closing balance" ? [] : set.text.startsWith("Statement period") ? [{ ...set, text: `${set.text} Closing balance`, w: 330 + width("Closing balance", 9) - 40 }] : [set]))));
  assert.deepEqual([glued.statement.closing, glued.statement.to], [first + total, "2026-12-31"]);
});

test("a day found as two pieces, one found with a speck before it, and an amount cut short at its end are where their columns are", () => {
  const as = (text: string, change: (set: Set) => Set[]) => one(shot(account().flatMap((set) => (set.text === text ? change(set) : [set])))), days_ = ({ statement }: { statement: ParsedStatement }) => statement.lines.map((line) => line.posted);
  // "Dec 2" and "20", the one set over the other; "Dec" and "20" side by side; a day that begins six points early
  assert.deepEqual(days_(as("Dec 20", (set) => [{ ...set, text: "Dec 2", w: set.w - 4 }, { ...set, text: "20", x: set.x + set.w - 9.5, w: 9.5 }])), days);
  const apart = as("Dec 20", (set) => [{ ...set, text: "Dec", w: 15 }, { ...set, text: "20", x: set.x + 19, w: 9.5 }]);
  assert.deepEqual([days_(apart), apart.where.some((place) => place?.unsure)], [days, false]);
  assert.deepEqual(days_(as("Dec 20", (set) => [{ ...set, x: set.x - 6, w: set.w + 6 }])), days);
  assert.deepEqual(amounts(as("42.60", (set) => [{ ...set, w: set.w - 5 }])), want);
});

test("a page gone down by hand is one page again, in whatever order its pictures come, and each line is there once", () => {
  const sheet = account(), top = shot(sheet, { down: 226 }), middle = shot(sheet, { from: 176, down: 262 }), end = shot(sheet, { from: 216, down: 330 });
  for (const order of [[top, middle, end], [end, middle, top], [middle, end, top]]) {
    const read = one(...order);
    assert.deepEqual(amounts(read), want);
    // (each line's place is on the picture it was taken from)
    const on = read.where.map((place) => order[place!.shot]!);
    assert.deepEqual([on[0], on.at(-1)], [top, end]);
    read.where.forEach((place, i) => {
      const from = on[i] === top ? 0 : on[i] === middle ? 176 : 216, row = (126 + i * 15 - from) / PAGE;
      assert.ok(place!.y < row && place!.y1 > row, `line ${i}`);
    });
  }
  // the same purchase twice, with the seam between them: they are two
  const twice: Line[] = [["Dec 2", "PEARBELL GROCER", -4_510], ["Dec 3", "DUSKFOG COFFEE", -575], ["Dec 3", "DUSKFOG COFFEE", -575], ["Dec 5", "MOSSBANK FUEL", -6_120]];
  assert.deepEqual(amounts(one(shot(card(twice), { down: 160 }), shot(card(twice), { from: 145, down: 300 }))), twice.map((line) => line[2]));
});

test("pages are put with the statement they are of, by its number and its period, and in the order they say", () => {
  const more: Line[] = [["Dec 31", "PEARBELL GROCER", -2_000], ["Dec 31", "Monthly fee", -500]], end = first + total + more.reduce((sum, line) => sum + line[2], 0);
  // (its closing balance is what the second page ends with)
  const one1 = account().map((set) => (set.text === `$${en(first + total)}` ? { ...set, text: `$${en(end)}` } : set)).concat(at("Page 1 of 2", 40, 780)), two = account(more, { start: first + total, balances: false }).concat(at("Page 2 of 2", 40, 780));
  for (const order of [[one1, two], [two, one1]]) assert.deepEqual(amounts(one(...order.map((page) => shot(page)))), [...want, ...more.map((line) => line[2])]);
  // two cards' statements and an account's, chosen together
  const other: Line[] = [["Dec 4", "BELLFERN MUSIC", -1_299], ["Dec 8", "QUILL & CO.", -5_609]];
  const found = readScans([shot(card(CARD)), shot(account()), shot(card(other, "9903"))], HINTS);
  assert.deepEqual(found.map(({ read }) => (read.ok ? [read.statements.length, read.statements[0]!.account.last4, read.statements[0]!.lines.length] : read.error)), [[1, "4821", CARD.length], [1, "7782", LINES.length], [1, "9903", 2]]);
  // no statement at all
  assert.deepEqual(readScans([shot([at("A lovely day at the lake", 40, 300)])], HINTS).map(({ read }) => read.ok), [false]);
});

test("a row that became no line is said, and what was read with doubt is marked, unless the balances agree", () => {
  // no balances anywhere: nothing to check by
  const bare = account(LINES, { balances: false, left: false }), hazy = bare.map((set) => (set.text === "88.90" ? { ...set, sure: 0.6 } : set.text === "Dec 20" ? { ...set, text: "~~" } : set)), read = one(shot(hazy));
  assert.equal(read.statement.lines.length, LINES.length - 1);
  assert.deepEqual([read.statement.unread, read.statement.unreadWords], [1, ["~~ NUTHATCH SUSHI 42.60"]]);
  assert.deepEqual(read.where.flatMap((place, i) => (place?.unsure ? [read.statement.lines[i]!.description] : [])), ["GLOWFERN ENERGY"]);
  assert.ok(read.statement.warnings.includes("read-with-doubt") && read.statement.warnings.includes("lines-left-out"));
  // the same doubt, and balances that agree with what was read
  assert.ok(one(shot(account().map((set) => (set.text === "88.90" ? { ...set, sure: 0.6 } : set)))).where.every((place) => !place?.unsure));
  // put right by the person, it is in doubt no more; and once the sums agree, none is
  const where = new Map(read.where.flatMap((place, i): [string, Where][] => (place ? [[keyOf(read.statement.lines[i]!, i), place]] : [])));
  const right = putRight({ statement: read.statement, where }, 6, { posted: "2026-12-15", amount: -8_990, description: "Glowfern Energy" });
  assert.deepEqual([right.statement.lines[6]!.amount, right.statement.from, right.where.get("#6")!.unsure, right.statement.warnings.includes("read-with-doubt")], [-8_990, "2026-12-01", undefined, false]);
});

test("an amount read wrong, or not at all, is what the balances leave for it, and is marked", () => {
  // a balance beside every line: it says which was misread, and there is no doubt of it
  const beside = one(shot(account().map((set) => (set.text === "42.60" ? { ...set, text: "47.60" } : set.text === "61.20" ? { ...set, text: "6.20" } : set))));
  assert.deepEqual([amounts(beside), beside.where.some((place) => place?.unsure)], [want, false]);
  // only the first and the last: one digit like another, a minus passed over, a digit left out
  for (const [was, is] of [["155.54", "155.64"], ["155.54", "15.54"]] as const) {
    const read = one(shot(card(CARD).map((set) => (set.text === was ? { ...set, text: is } : set))));
    assert.deepEqual(amounts(read), CARD.map((line) => line[2]), `${was} read as ${is}`);
    assert.deepEqual(read.where.map((place) => !!place?.reckoned), CARD.map((line) => en(line[2]) === was));
    assert.ok(read.where.every((place) => !place?.reckoned || place.unsure) && read.statement.warnings.includes("read-with-doubt"));
  }
  // (a payment whose minus was passed over: the PDF reader knows it by its words and the sums)
  assert.deepEqual(amounts(one(shot(card(CARD).map((set) => (set.text === "-300.00" ? { ...set, text: "300.00" } : set))))), CARD.map((line) => line[2]));
  // an amount no one could read
  for (const text of ["/", "~", null]) {
    const read = one(shot(card(CARD).flatMap((set) => (set.text !== "155.54" ? [set] : text === null ? [] : [{ ...set, text, x: 545, w: 8 }]))));
    assert.deepEqual([amounts(read), read.where.map((place) => !!place?.reckoned)], [CARD.map((line) => line[2]), [false, false, false, true, false]], String(text));
  }
  const out = one(shot(account(LINES, { left: false }).filter((set) => set.text !== "88.90"))), into = one(shot(account(LINES, { left: false }).filter((set) => set.text !== "1,900.00")));
  assert.deepEqual([amounts(out), amounts(into)], [want, want]);
  // two that nobody could read: what they came to together is no one's, and nothing is made up
  const two = one(shot(card(CARD).filter((set) => set.text !== "155.54" && set.text !== "61.20")));
  assert.deepEqual([two.statement.lines.length, two.where.some((place) => place?.reckoned)], [3, false]);
  // several could have been read for it (155.54 as 165.54, or 51.20 as 61.20): they are marked, and stay as they were read
  const several = one(shot(card(CARD).map((set) => (set.text === "155.54" ? { ...set, text: "165.54" } : set))));
  assert.deepEqual(amounts(several), [-4_510, -575, 30_000, -16_554, -6_120]);
  assert.deepEqual(several.where.map((place) => [!!place?.unsure, !!place?.reckoned]), [[false, false], [false, false], [false, false], [true, false], [true, false]]);
});

test("days that nowhere say their year are the last such days there have been", () => {
  const list = [at("Date", 40, 110), at("Description", 110, 110), to("Amount", 560, 110), ...([["Dec 29", "PEARBELL GROCER", "-45.10"], ["Jan 2", "DUSKFOG COFFEE", "-5.75"], ["Jan 3", "PAYROLL DEPOSIT", "1,900.00"]] as const).flatMap(([day, words, amount], i) => [at(day, 40, 126 + i * 15), at(words, 110, 126 + i * 15), to(amount, 560, 126 + i * 15)])];
  const { statement } = one(shot(list));
  assert.deepEqual(statement.lines.map((line) => line.posted), ["2026-12-29", "2027-01-02", "2027-01-03"]);
  // (some lines of an account, and not a statement with a period of its own)
  assert.equal(statement.parser, "scan");
  // a PDF that says no year is still not guessed at
  assert.equal(readPages([{ width: PAGE, height: 792, runs: list.map(({ text, x, y, w }) => ({ text, x, y, w, h: 9 })) }], HINTS).is, "refused");
  assert.equal(readScan({ pages: [], parts: [], falls: [], low: [] }, HINTS).read.ok, false);
});

test("on a page that names no balance but those beside its lines, they say which number was read wrong: an amount, or one of them", () => {
  const page = (change: (set: Set) => Set | null = (set) => set): Set[] => account(LINES, { over: [at("Everyday Chequing", 40, 40), at("•••• 4431", 160, 40)], balances: false }).flatMap((set) => change(set) ?? []), as = (was: string, is: string) => page((set) => (set.text === was ? { ...set, text: is } : set));
  const right = one(shot(page()));
  assert.deepEqual([amounts(right), right.statement.opening, right.statement.closing, right.statement.closingAsOf, right.statement.account.last4, right.statement.account.kind, right.statement.warnings], [want, first, first + total, "2026-12-30", "4431", "chequing", []]);
  for (const [name, was, is] of [
    ["an amount, one of its two like digits passed over", "114.83", "14.83"], ["an amount in the middle, two digits off: nothing else can be it", "71.34", "11.84"], ["the last one", "4.95", "1.95"],
    ["a balance in the middle", "2,981.55", "2,961.55"], ["the first balance", "1,154.90", "7,154.90"], ["the last balance", "2,597.03", "7,597.03"],
  ] as const) {
    assert.ok(page().some((set) => set.text === was), `${name}: ${was}`);
    const read = one(shot(as(was, is)));
    assert.deepEqual([amounts(read), read.statement.opening, read.statement.closing, read.statement.warnings], [want, first, first + total, []], `${name}: ${was} read as ${is}`);
  }
  // (of the last line either can be it: 4.95 and 2,597.03, or 4.35 and 2,597.63. It is marked, and stays)
  const either = one(shot(as("4.95", "4.35")));
  assert.deepEqual([either.statement.lines.at(-1)!.amount, either.where.map((place) => !!place?.unsure)], [-435, want.map((_, i) => i === want.length - 1)]);
  // a row that is not there is not made up for by the next one's amount: that one is marked
  for (const some of [["FOGLANTERN BOOKS"], [], ["Dec 15", "FOGLANTERN BOOKS"]]) {
    const gone = one(shot(page((set) => (Math.abs(set.y - (126 + 5 * 15)) < 1 && !some.includes(set.text) ? null : set)))), had = want.filter((_, i) => i !== 5);
    assert.deepEqual([amounts(gone), gone.where.map((place) => !!place?.unsure)], [had, had.map((_, i) => i === 5)], some.join());
    assert.ok(gone.statement.warnings.includes("read-with-doubt"));
  }
});

test("a sheet that lies turned, or was taken from below, has its columns upright again: no line loses its day, and its strip is still where it is", () => {
  // (days once each, so that one that is not found beside its line would be the line before's)
  const page = account(), turned = (by: number, more: number, lean = 0): Shot => {
    const flat = shot(page), about = flat.height / 2, x = (at: number, y: number): number => at - (by + more * (at - 0.5)) * (y - about);
    return { ...flat, pieces: flat.pieces.map((p) => { const y = (p.y + p.y1) / 2, down = lean * ((p.x + p.x1) / 2 - 0.5); return { ...p, x: x(p.x, y), x1: x(p.x1, y), y: p.y + down, y1: p.y1 + down }; }), ...(lean ? { fall: { by: lean, more: 0 } } : {}) };
  };
  for (const [by, more, lean] of [[0.032, 0, 0.032], [-0.045, 0, -0.045], [0, 0.12, 0], [0.02, -0.09, 0.02]] as const) {
    const picture = turned(by, more, lean), read = one(picture), name = `${by}, ${more}`;
    assert.deepEqual(read.statement.lines.map((line) => [line.posted, line.amount]), LINES.map((line, i) => [days[i]!, line[2]]), name);
    // each line's strip has its words and its amount on it, where they are on the picture
    for (const [i, place] of read.where.entries()) for (const text of [LINES[i]![1], en(LINES[i]![2])]) {
      const piece = picture.pieces.filter((p) => p.text === text).sort((a, b) => Math.abs((a.y + a.y1) / 2 - (place!.y + place!.y1) / 2) - Math.abs((b.y + b.y1) / 2 - (place!.y + place!.y1) / 2))[0]!;
      assert.ok(place!.cuts!.some(([x, x1]) => x <= piece.x + 0.012 && x1 >= piece.x1 - 0.012), `${name}, line ${i}: ${text} ${piece.x} ${piece.x1} ${JSON.stringify(place!.cuts)}`);
    }
  }
  assert.equal(leafOf(shot(page)).parts[0]!.slant, undefined);
});

test("a line with no day, on a sheet that gives each its own, and one whose day is out of turn, are to be looked at whatever the sums say", () => {
  const unsure = (change: (set: Set) => Set[]): string[] => { const read = one(shot(account().flatMap(change))); assert.deepEqual(amounts(read), want); return read.where.flatMap((place, i) => (place?.unsure ? [`${read.statement.lines[i]!.posted} ${read.statement.lines[i]!.description}`] : [])); };
  assert.deepEqual(unsure((set) => [set]), []);
  assert.deepEqual(unsure((set) => (set.text === "Dec 20" ? [] : [set])), ["2026-12-18 NUTHATCH SUSHI"]);
  assert.deepEqual(unsure((set) => (set.text === "Dec 20" ? [{ ...set, text: "Dec 29" }] : [set])), ["2026-12-29 NUTHATCH SUSHI"]);
  // (where a day is only said once, a line without one is no surprise)
  let was = "";
  assert.deepEqual(unsure((set) => { if (!/^Dec \d+$/.test(set.text)) return [set]; const again = set.text === was; was = set.text; return again ? [] : [set]; }), []);
});
