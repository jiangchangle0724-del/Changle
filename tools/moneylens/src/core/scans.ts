/**
 * A bank's statement off pictures of it (31 December 2026): a scan, a photograph of the paper, screenshots of its PDF or
 * of the bank's own page. What was read on them (src/ocr/reader.ts) is put on a page where it stands, as a PDF's text is
 * (pdftext.ts), and the PDF reader does the rest (pdfstatement.ts): one set of rules for all of them.
 *
 * What is of pictures alone is here. What a reading leaves out or takes for another letter is put right where the way a
 * statement writes tells. Pictures that go on from each other, a page gone down by hand, are made one page again, each
 * line once. Pages are put with the statement they are of. And of every line it is known where on which picture it
 * stands, so that the person can hold the one against the other; a row that became no line is said, never passed over.
 */
import { listOn, overList } from "./applist";
import type { Day } from "./dates";
import type { ParsedLine, ParsedStatement, ReadResult } from "./model";
import { type PdfHints, type Place, readPdfStatement } from "./pdfstatement";
import { linesOf, type PdfPage, type PdfRun } from "./pdftext";
import { runningBalances } from "./reconcile";
import { alike, type Piece, type Shot, type Where } from "./shots";
import { maskNumbers, tidy } from "./text";

/** A picture's width as a page of a PDF has it: a letter's, in points. */
export const PAGE = 612;

// ---------------------------------------------------------------------------------------------
// What a reading says, as it was printed
// ---------------------------------------------------------------------------------------------

const MONTH = "(?:jan(?:uary|vier)?|feb(?:ruary)?|f[ée]v(?:rier)?|mar(?:ch|s)?|a[pv]r(?:il)?|ma[yi]|june?|juin|july?|juil(?:let)?|aug(?:ust)?|ao[uû]t|sept?(?:ember|embre)?|oct(?:ober|obre)?|nov(?:ember|embre)?|dec(?:ember)?|d[ée]c(?:embre)?)";
/** Where a reading runs together what a day is written with, in the order they are parted: "2026to", "toMay", "3Feb", "May31", ",2026", "2026-12-282026-12-28". */
const PARTED = [/(\d)(?=(?:to|through|and|au)(?:\b|[a-z]))/gi, new RegExp(`\\b(to|from|and|au|du|period:?)(?=${MONTH}(?:\\b|\\d))`, "gi"), new RegExp(`(\\d)(?=${MONTH}(?:\\b|\\d))`, "gi"), new RegExp(`\\b(${MONTH}\\.?)(?=\\d)`, "gi"), /(\d,)(?=(?:19|20)\d\d(?:\D|$))/g, /((?:19|20)\d\d-[01]\d-[0-3]\d)(?=\S)/g];
/** A day of the month with a letter in it that is a digit: "l2 Jul", "Jul 3O". */
const DAY_FIRST = new RegExp(`^([\\dlIi|O@]{1,2})(?= ?${MONTH}\\b)`, "i"), DAY_LAST = new RegExp(`\\b(${MONTH}\\.? ?)([\\dlIi|O@]{1,2})(?=$|[ ,])`, "i");
/** A month's name a letter short or wrong, with a day and its comma after it, or a day before it and its year after: "Januar 1, 2026", "31 Decernber 2026". */
const NEAR_MONTH = /\b([A-Za-zÀ-ÿ]{4,10})(?= ?\d{1,2}, ?\d)|(\d{1,2} ?)([A-Za-zÀ-ÿ]{4,10})(?= ?20\d\d\b)/g, MONTHS = "january february march april may june july august september october november december janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
function monthMended(word: string): string {
  const low = word.toLowerCase().replace(/rn/g, "m");
  if (MONTHS.includes(word.toLowerCase())) return word;
  const near = MONTHS.filter((month) => month.length > 3 && (month === low || oneOff(month, low)));
  return near.length === 1 ? near[0]![0]!.toUpperCase() + near[0]!.slice(1) : word;
}
const digits = (text: string): string => text.replace(/[lIi|]/g, "1").replace(/[O@]/g, "0");
/** The words a statement's sums and columns are found by, with a space seen within one: a typewriter's thin letters have as much about them as its words ("ba lance"). */
const BROKEN = new RegExp(`\\b(?:${"balance previous opening closing statement account period number withdrawals? deposits? description amount payments? transaction posting purchases?".split(" ").map((word) => word.replace(/([a-z])(?=[a-z])/g, "$1 ?")).join("|")})\\b`, "gi");
/** Words a statement's names are made of, each as the names use it. */
const NAMES = new Set(("account activity amount amounts and available balance bank card cardholder cash category charges cheque cheques chequing closing credit credits current date debit debits deposit deposits description details due ending fee fees from in interest limit "
  + "direct fund funds insurance loan minimum mobile monthly money mortgage new number on online opening other out owing paid payment payments payroll period post posted posting previous purchase purchases received refund rent savings sent service spend statement summary "
  + "thank to total trans transaction transactions transfer type unbilled visa withdrawal withdrawals you your").split(" "));

/** "Openingbalance", "Transdate": the words it is made of, where all of it is such words; null for anything else. */
function wordsIn(run: string): string[] | null {
  const low = run.toLowerCase(), ways: (number[] | null)[] = [[]];
  for (let end = 1; end <= low.length; end++) {
    ways[end] = null;
    // (the longest last word first: "in" is no word where "savings" is)
    for (let from = 0; from <= end - 2; from++) if (ways[from] && NAMES.has(low.slice(from, end))) { ways[end] = [...ways[from]!, from]; break; }
  }
  const cuts = ways[low.length];
  return cuts && cuts.length > 1 ? cuts.map((from, i) => run.slice(from, cuts[i + 1] ?? run.length)) : null;
}

/** An amount as it was printed: "1.234.56" with the marks of thousands and cents it has, "S45.1O" with its sign and its nought. */
function amountMended(word: string): string {
  if (!/^[-+(]*[$S]?-?[\dOolI][\dOolI.,]*[.,][\dOolI]{2}[)-]?$/.test(word) || !/\d/.test(word)) return word;
  const right = digits(word.replace(/o/g, "0")).replace(/S/, "$"), parts = /^(\D*)(\d{1,3}(?:[.,]\d{3})+)([.,])(\d\d\D*)$/.exec(right);
  if (!parts) return right;
  const [, before, whole, mark, cents] = parts as unknown as [string, string, string, string, string], thousands = new Set(whole.replace(/\d/g, ""));
  // (one mark parts the thousands and the other the cents: where they are not two, what parts the cents is what it is not)
  return thousands.size === 1 && !thousands.has(mark) ? right : `${before}${whole.replace(/[.,]/g, ",")}.${cents}`;
}

/** Text as it was printed, as far as the way a statement writes tells: spaces between its words and in its days, a digit taken for a letter, the marks of an amount. */
export function mended(text: string): string {
  // (a digit of the day before it, seen again: no year has five)
  const apart = text.normalize("NFKC").replace(/^\d(?=20\d\d-\d\d-\d\d\b)/, "").replace(/\b0(?=ct(?:ober|obre)?\b)/gi, "O").replace(BROKEN, (word) => word.replace(/ /g, "")).replace(/\b(che)g(?=u(?:es?|ing)\b)/gi, (_, head: string) => head + (head === "CHE" ? "Q" : "q")).replace(/[A-Za-z]{6,}/g, (run) => wordsIn(run)?.join(" ") ?? run).replace(/([A-Za-z]{4,})(?=\d)/g, (run) => (NAMES.has(run.toLowerCase()) ? `${run} ` : run));
  const right = apart.replace(DAY_FIRST, digits).replace(DAY_LAST, (_, month: string, day: string) => month + digits(day)).replace(NEAR_MONTH, (_, first: string | undefined, day: string, last: string) => (first ? monthMended(first) : day + monthMended(last)));
  // (and a space seen after the point of an amount, or after the mark of its thousands, is none)
  return PARTED.reduce((said, where) => said.replace(where, "$1 "), right).replace(/(\d,) (?=\d{3}[.,] ?\d\d(?!\d))/g, "$1").replace(/(\d[.,]) (?=\d\d(?!\d))(?!\d\d[ /.-]\d)/g, "$1")
    .split(/\s+/).map(amountMended).join(" ").trim();
}

const A_MONTH = new RegExp(`^${MONTH}$`, "i"), SHORT_DAY = /^(?:(\d{1,2}) ?([A-Za-z]{2,4})\.?|([A-Za-z]{2,4})\.? ?(\d{1,2}))$/;
/** Is the one the other with a letter left out, put in or changed? */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x!) === b.slice(i + y!));
}
/** Days whose month was read a letter short or wrong ("11 Ju"): it is that of the nearest day on the page it can be. */
function daysMended(runs: readonly PdfRun[]): PdfRun[] {
  const days = runs.flatMap((run) => { const found = SHORT_DAY.exec(run.text), month = found?.[2] ?? found?.[3]; return month ? [{ run, month, right: A_MONTH.test(month) }] : []; });
  const put = new Map<PdfRun, string>();
  for (const { run, month } of days.filter((day) => !day.right)) {
    const near = days.filter((day) => day.right && oneOff(day.month.toLowerCase(), month.toLowerCase())).sort((a, b) => Math.abs(a.run.y - run.y) - Math.abs(b.run.y - run.y))[0];
    if (near) put.set(run, run.text.replace(month, near.month));
  }
  return runs.map((run) => (put.has(run) ? { ...run, text: put.get(run)! } : run));
}

const DAY_BEGUN = new RegExp(`^${MONTH}\\.? ?[0-3]$`, "i");
/** A day found as two pieces set over each other, "Mar 2" and "29": it is one, "Mar 29". */
function daysJoined(runs: readonly PdfRun[]): PdfRun[] {
  const taken = new Set<PdfRun>(), joined = new Map<PdfRun, PdfRun>();
  for (const run of runs) {
    if (!DAY_BEGUN.test(run.text)) continue;
    const rest = runs.find((one) => one !== run && /^\d{1,2}$/.test(one.text) && Math.abs(one.y - run.y) < run.h * 0.6 && one.x > run.x && one.x < run.x + run.w + run.h * 0.2);
    if (!rest || (rest.text.length === 2 && rest.text[0] !== run.text.at(-1))) continue;
    taken.add(rest);
    joined.set(run, { ...run, text: run.text + rest.text.slice(-1), w: Math.max(run.w, rest.x + rest.w - run.x) });
  }
  return taken.size ? runs.flatMap((run) => (taken.has(run) ? [] : [joined.get(run) ?? run])) : [...runs];
}
/** What begins, or an amount that ends, a little off the place where many others of its column do is taken from there: a speck was read with it, or its first letter was passed over. */
function squaredUp(runs: readonly PdfRun[]): PdfRun[] {
  const end = (run: PdfRun): number => run.x + run.w, amounts = runs.filter((run) => AN_AMOUNT.test(run.text) && !/\p{L}{3}/u.test(run.text));
  /** The place many others are at, where this one is near it and not there itself. */
  const place = (at: number, near: number, others: readonly number[]): number | undefined => {
    const count = (x: number): number => others.filter((one) => Math.abs(one - x) < 2).length;
    return count(at) > 2 ? undefined : others.filter((one) => Math.abs(one - at) < near && count(one) > 3).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
  };
  const lefts = runs.filter((run) => !amounts.includes(run)).map((run) => run.x), rights = amounts.map(end);
  return runs.map((run) => {
    const amount = amounts.includes(run), at = amount ? place(end(run), run.h * 0.9, rights) : place(run.x, run.h * 0.9, lefts);
    return at === undefined ? run : amount ? { ...run, w: Math.max(1, at - run.x) } : { ...run, x: at, w: Math.max(1, end(run) - at) };
  });
}

const A_DAY = new RegExp(`^(?:20\\d\\d-\\d\\d-\\d\\d|\\d{1,2} ?${MONTH}|${MONTH}\\.? ?\\d{1,2})\\b`, "i");
/** What was found twice, once: the end of a day by itself, or at the head of the words set close beside it ("2026-04-08", "8 Monthly fee"). */
function onceEach(runs: readonly PdfRun[]): PdfRun[] {
  const end = (run: PdfRun): number => run.x + run.w;
  return runs.flatMap((run) => {
    const over = runs.find((one) => one !== run && Math.abs(one.y - run.y) < run.h * 0.6 && one.x < run.x && end(one) - run.x > run.h * 0.2);
    if (!over) return [run];
    // (the one is within the other, and says nothing the other does not)
    if (end(run) <= end(over) + run.h * 0.8 && (run.text.length < 3 || over.text.replace(/ /g, "").includes(run.text.replace(/ /g, "")))) return [];
    // ("22026-12-08", beside a day that ends in 2)
    const cut = [1, 2, 3].find((n) => over.text.endsWith(run.text.slice(0, n)) && A_DAY.test(run.text.slice(n)));
    if (cut) return [{ ...run, text: run.text.slice(cut), x: end(over) + run.h * 0.2, w: Math.max(1, end(run) - end(over) - run.h * 0.2) }];
    // ("8 Monthly fee", "quing...4431": it begins with what the one before it ends with)
    let again = 0;
    for (let n = 1; n < run.text.length; n++) if (over.text.endsWith(run.text.slice(0, n)) && (n > 2 || run.text[n] === " ")) again = n;
    const rest = run.text.slice(again).trim();
    return again && rest ? [{ ...run, text: rest, x: end(over) + run.h * 0.2, w: Math.max(1, end(run) - end(over) - run.h * 0.2) }] : [run];
  });
}

/** What a page says in one box beside another set close is found as one line: the name of a balance begins its own again. */
const NAMED_AFTER = /^(.{6,}?) ((?:new|closing|ending|opening|previous|beginning|starting) balance:?)$/i;
const namesApart = (run: PdfRun): PdfRun[] => {
  const [, before, name] = NAMED_AFTER.exec(run.text) ?? [];
  if (!before || !name) return [run];
  const from = (run.w * (before.length + 1)) / run.text.length;
  // (as far apart as two cells of a table stand)
  return [{ ...run, text: before, w: Math.max(1, from - run.h * 1.6) }, { ...run, text: name, x: run.x + from, w: run.w - from }];
};

const DOTTED = /(^|[^.…·•●])[.…·•●]{2,} ?(\d{4})$/, WHOSE = /\b(?:che(?:qu|ck)ing|savings?|visa|mastercard|card|account)\b|账户|卡/i;
/** The dots an account's last figures stand after are small: taken for full stops, or passed over beside its name, they are put back ("Visa card...4821"; "Everyday Chequing" and "4431"). */
const dotsMended = (runs: readonly PdfRun[]): PdfRun[] => runs.map((run) => {
  if (DOTTED.test(run.text)) return { ...run, text: run.text.replace(DOTTED, "$1 •••• $2").trim() };
  const beside = /^(?!19|20)\d{4}$/.test(run.text) && runs.some((one) => WHOSE.test(one.text) && Math.abs(one.y - run.y) < run.h * 0.8 && one.x < run.x && run.x - one.x - one.w < run.h * 3);
  return beside ? { ...run, text: `•••• ${run.text}` } : run;
});

const CENTS = /^[-+(]*\$?-?(?:\d{1,3}(?:[,. ]\d{3})+|\d+)[.,]\d\d[)-]?$/, WHOLE = /^([-+(]*\$?-?\d[\d,]*)(\d\d[)-]?)$/;
/** Amounts whose point was passed over ("$11483"), where all the others of their column have theirs: put back, and told of. A yen sign among dollars is none. */
function pointsMended(runs: readonly PdfRun[], told: (run: PdfRun) => void): PdfRun[] {
  const all = runs.filter((run) => CENTS.test(run.text)), yen = runs.filter((run) => /^[-+]?[¥￥]/.test(run.text)).length;
  return runs.map((run) => {
    const text = yen * 4 < all.length ? run.text.replace(/^([-+]?)[¥￥](?=\d)/, "$1") : run.text, parts = CENTS.test(text) ? null : WHOLE.exec(text);
    if (!parts || !/\d{3}/.test(text.replace(/,/g, "")) || all.filter((one) => Math.abs(one.x + one.w - run.x - run.w) < 6).length < 3) return text === run.text ? run : { ...run, text };
    const right = { ...run, text: `${parts[1]}.${parts[2]}` };
    told(right);
    return right;
  });
}

// ---------------------------------------------------------------------------------------------
// Pictures as pages
// ---------------------------------------------------------------------------------------------

/** What stands on a page from `from` on down, until the next part, is what is on that picture, `down` further up. In points of the page. `row`: of a list set out as a table, where on the picture that line is, in widths. */
export type Part = { shot: number; from: number; down: number; row?: [y: number, y1: number]; slant?: Slant & { about: number } };
/** How far its columns lean for every width down it: by so much, and by so much more for every width to the right. `about`: from which row, in widths, it was set upright. */
type Slant = { by: number; more: number };
/** A statement's pages, made of pictures: on which picture each part of a page is; how far each picture leans; where something with a digit in it was read with doubt; where an amount is what the balances leave for it (`reckonedOn`); and whether some lines were left out as not posted yet. */
export type Scan = { pages: PdfPage[]; parts: Part[][]; falls: (Shot["fall"] | null)[]; low: Spot[]; reckoned?: Spot[]; pending?: boolean };
type Spot = { page: number; y: number };

/** Less sure than this of a line with a digit in it, it is to be looked at. */
const SURE = 0.8;
type Leaf = { page: PdfPage; low: number[]; parts: Part[]; pending?: boolean };
const partOf = (parts: readonly Part[], y: number): Part => parts.filter((one) => one.from < y).at(-1) ?? parts[0]!;

/**
 * How the columns of a sheet lean on its picture: on one that lies a little turned they go across as they go down, all the
 * same way; on one taken from above or below its middle, those on the left one way and those on the right the other. What
 * begins, or ends, at one place all the way down says it: the lean that brings most of them into line. None where the
 * columns stand about as well without it, as on a phone's or a computer's screen.
 */
function slantOf(pieces: readonly Piece[], height: number): Slant {
  const edges = pieces.flatMap((p) => { const y = (p.y + p.y1 - height) / 2; return AN_AMOUNT.test(p.text) ? [{ x: p.x, y, side: 0 }, { x: p.x1, y, side: 1 }] : [{ x: p.x, y, side: 0 }]; });
  const score = ({ by, more }: Slant): number => {
    // (twice, with the seams between the places elsewhere)
    const count = [0, 1, 2, 3].map(() => new Uint16Array(260));
    for (const { x, y, side } of edges) for (const half of [0, 1]) count[side * 2 + half]![Math.max(0, Math.min(259, Math.floor((x + (by + more * (x - 0.5)) * y + 0.1) / 0.005 + half / 2)))]!++;
    return count.reduce((sum, places) => sum + places.reduce((all, n) => all + n * n, 0), 0);
  };
  const upright = score({ by: 0, more: 0 });
  let best: Slant = { by: 0, more: 0 }, most = upright * 1.15;
  const look = (bys: readonly number[], mores: readonly number[]): void => { for (const more of mores) for (const by of bys) { const n = score({ by, more }); if (n > most) (most = n), (best = { by, more }); } };
  const steps = (from: number, by: number, n: number): number[] => Array.from({ length: 2 * n + 1 }, (_, i) => from + (i - n) * by);
  look(steps(0, 0.004, 20), steps(0, 0.03, 6));
  if (best.by || best.more) look(steps(best.by, 0.001, 4), steps(best.more, 0.0075, 4));
  return best;
}
/** Where something on a page made of a picture is across the picture. */
const acrossOn = (x: number, y: number, part: Part): number => x - (part.slant ? (part.slant.by + part.slant.more * (x - 0.5)) * (y - part.slant.about) : 0);

/** A picture as a page: each piece where it would stand were the page level. */
export function leafOf({ pieces, height, fall }: Pick<Shot, "pieces" | "height" | "fall">, shot = 0): Leaf {
  const slant = slantOf(pieces, height), low: number[] = [], runs = pieces.flatMap((p): PdfRun[] => {
    const text = mended(p.text), tall = p.y1 - p.y, middle = (p.y + p.y1) / 2, across = (p.x + p.x1) / 2, y = middle - (fall ? (fall.by + fall.more * middle) * (across - 0.5) : 0);
    if (!text) return [];
    const by = (x: number): number => x + (slant.by + slant.more * (x - 0.5)) * (middle - height / 2), [x, x1] = [by(p.x), by(p.x1)];
    // (a piece's box is a good deal higher than its type, and a little wider than its text)
    const run = { text, x: (x + tall * 0.2) * PAGE, y: (y + tall * 0.22) * PAGE, w: Math.max(1, (x1 - x - tall * 0.4) * PAGE), h: tall * 0.6 * PAGE };
    if (p.sure < SURE && /\d/.test(text)) low.push(run.y);
    return [run];
  });
  return { page: { width: PAGE, height: height * PAGE, runs: pointsMended(dotsMended(daysMended(squaredUp(onceEach(daysJoined(runs.flatMap(namesApart)))))), (run) => low.push(run.y)) }, low, parts: [{ shot, from: -Infinity, down: 0, ...(slant.by || slant.more ? { slant: { ...slant, about: height / 2 } } : {}) }] };
}

/** A page's rows, as two pictures of them are told to be of one: their numbers, and their letters. */
type Row = { y: number; numbers: string; letters: string; money: boolean };
const rowsOf = (page: PdfPage): Row[] => linesOf(page).map((line) => {
  const text = line.runs.map((run) => run.text).join(" ");
  return { y: line.y, numbers: (text.match(/\d+/g) ?? []).join(" "), letters: text.replace(/[^\p{L}]/gu, "").toLowerCase(), money: /\d[.,]\d\d(?!\d)/.test(text) };
});
const sameRow = (a: Row, b: Row): boolean => a.money && b.money && a.numbers === b.numbers && (a.letters === b.letters || alike(a.letters, b.letters) >= 0.6);

/** Where the second of two pictures goes on from the first, one having been gone down to the other: how much further down its rows are than on it, and after which of them they are new. Null where they have none in common. */
function jointOf(a: readonly Row[], b: readonly Row[]): { down: number; after: number; n: number } | null {
  const pairs = a.flatMap((one, i) => b.flatMap((two, j) => (one.y - two.y > PAGE * 0.04 && sameRow(one, two) ? [{ i, j, down: one.y - two.y }] : [])));
  let best: typeof pairs = [];
  for (const { down } of pairs) {
    const with_ = pairs.filter((pair) => Math.abs(pair.down - down) < PAGE * 0.012), [top, foot] = [with_[0]!, with_.at(-1)!];
    // (one row alone says it only where it is the last of the one and the first of the other: the same purchase can be on both)
    if (with_.length > best.length && (with_.length > 1 || !(a.slice(foot.i + 1).some((row) => row.money) || b.slice(0, top.j).some((row) => row.money)))) best = with_;
  }
  const last = best.at(-1);
  if (!last) return null;
  return { down: best.reduce((sum, pair) => sum + pair.down, 0) / best.length, after: b[last.j]!.y, n: best.length };
}

/** Pictures that go on from each other as one page; the others each its own. In the order they came in, or, of those that go on, the one their rows say. */
function joined(leaves: readonly Leaf[]): Leaf[] {
  if (leaves.length < 2) return [...leaves];
  const rows = leaves.map((leaf) => rowsOf(leaf.page)), joints = leaves.flatMap((_, i) => leaves.flatMap((_, j) => { const joint = i === j ? null : jointOf(rows[i]!, rows[j]!); return joint ? [{ i, j, ...joint }] : []; }))
    .sort((x, y) => y.n - x.n || Math.abs(x.j - x.i - 1) - Math.abs(y.j - y.i - 1) || x.down - y.down);
  // (each goes on from one, and is gone on from by one: those with the most rows in common first)
  const next = new Map<number, (typeof joints)[number]>(), taken = new Set<number>();
  const end = (i: number): number => { const joint = next.get(i); return joint ? end(joint.j) : i; };
  for (const joint of joints) if (!next.has(joint.i) && !taken.has(joint.j) && end(joint.j) !== joint.i) next.set(joint.i, joint), taken.add(joint.j);
  return leaves.flatMap((first, i) => {
    if (taken.has(i)) return [];
    let whole: Leaf = first, at = i, down = 0;
    for (let joint = next.get(at); joint; joint = next.get(at)) {
      const more = leaves[joint.j]!, from = joint.after + 1, seam = from + (down += joint.down), move = (y: number): number => y + down;
      whole = {
        page: { width: PAGE, height: Math.max(seam, move(more.page.height)), runs: [...whole.page.runs.filter((run) => run.y <= seam), ...more.page.runs.filter((run) => run.y > from).map((run) => ({ ...run, y: move(run.y) }))] },
        low: [...whole.low.filter((y) => y <= seam), ...more.low.filter((y) => y > from).map(move)], parts: [...whole.parts, { ...more.parts[0]!, from: seam, down }],
      };
      at = joint.j;
    }
    return [whole];
  });
}

/** A bank app's list (applist.ts) as the table it could be, a line for each; null where the page has none. What is not posted yet is left out, as it is of any file (ACC-5). `by`: the day the picture was taken. */
function tabled(leaf: Leaf, by: Day): Leaf | null {
  const list = listOn(leaf.page, by), lines = (list ?? []).filter((line) => !line.pending);
  if (!list || !lines.length) return null;
  const at = (text: string, x: number, y: number): PdfRun => ({ text, x, y, w: text.length * 4.4, h: 8 }), to = (text: string, right: number, y: number): PdfRun => ({ ...at(text, right - text.length * 4.4, y) });
  const over = overList(leaf.page, list[0]!.top), top = Math.max(20, ...over.map((run) => run.y)) + 26, yuan = lines.filter((line) => /[¥￥]/.test(line.amount)).length * 2 > lines.length, low: number[] = [], parts: Part[] = [];
  const amount = (text: string): string => text.replace(/[¥￥]\s?/, ""), runs = lines.flatMap((line, i): PdfRun[] => {
    const y = top + 18 + i * 24, part = partOf(leaf.parts, line.top + 1);
    parts.push({ shot: part.shot, from: y - 12, down: y - line.foot + part.down, row: [Math.max(0, line.top - part.down) / PAGE, (line.foot - part.down) / PAGE] });
    if (leaf.low.some((one) => one > line.top && one < line.foot + 2)) low.push(y);
    return [at(line.day, 40, y), at(line.name, 120, y), ...(line.more ? [at(line.more, 330, y)] : []), to(amount(line.amount), 470, y), ...(line.balance ? [to(amount(line.balance), 570, y)] : [])];
  });
  // (what the bank files a line under is no part of its name: a column of its own, as some statements have)
  const names = [at("Date", 40, top), at("Description", 120, top), ...(lines.some((line) => line.more) ? [at("Category", 330, top)] : []), to("Amount", 470, top), ...(lines.some((line) => line.balance) ? [to("Balance", 570, top)] : []), ...(yuan ? [at("Currency: CNY", 40, top - 13)] : [])];
  return { page: { width: PAGE, height: top + 60 + lines.length * 24, runs: [...over, ...names, ...runs] }, low, parts: [{ ...leaf.parts[0]!, from: -Infinity }, ...parts], ...(lines.length < list.length ? { pending: true } : {}) };
}

// ---------------------------------------------------------------------------------------------
// Pages as statements
// ---------------------------------------------------------------------------------------------

const SUM = /\b(?:balance|total|sub-?total|solde|owing)\b|余额|合计|小计/i, AN_AMOUNT = /\d[.,]\d\d\D{0,4}$/;
/** Does a row, or what was marked on one, belong to the line that stands there? */
const isOn = (y: number, place: Pick<Place, "y" | "y1" | "h">): boolean => y >= place.y - place.h * 0.4 && y <= place.y1 + place.h * 0.4;
const sumOf = (lines: readonly ParsedLine[]): number => lines.reduce((sum, line) => sum + line.amount, 0);
/** What rows of a page say that have an amount where its lines have theirs, and are none of them. */
function missedOn(page: PdfPage, taken: readonly Place[]): string[] {
  if (!taken.length) return [];
  const isLine = (y: number): boolean => taken.some((place) => isOn(y, place)), rows = linesOf(page), [first, last] = [Math.min(...taken.map((place) => place.y)), Math.max(...taken.map((place) => place.y1))];
  const ends = rows.filter((row) => isLine(row.y)).flatMap((row) => row.runs.filter((run) => AN_AMOUNT.test(run.text)).map((run) => run.x + run.w));
  return rows.filter((row) => row.y > first && row.y < last && !isLine(row.y) && row.runs.some((run) => AN_AMOUNT.test(run.text) && ends.some((end) => Math.abs(end - run.x - run.w) < 9)))
    .map((row) => row.runs.map((run) => run.text).join(" ")).filter((text) => !SUM.test(text));
}

/** What of a row has something on it, from where to where across, in widths: a sheet's row is mostly room, and too wide for a phone to show. */
export function cutsOf(page: PdfPage, place: Pick<Place, "y" | "y1" | "h">, part: Part): [number, number][] {
  const cuts: [number, number][] = [];
  for (const run of page.runs.filter((run) => isOn(run.y, place)).sort((a, b) => a.x - b.x)) {
    const [x, x1] = [run.x - 5, run.x + run.w + 5].map((x) => Math.min(1, Math.max(0, acrossOn(x / PAGE, (run.y - part.down) / PAGE, part)))) as [number, number], last = cuts.at(-1);
    if (last && x <= last[1] + 0.01) last[1] = Math.max(last[1], x1);
    else cuts.push([x, x1]);
  }
  return cuts;
}

const HAS_DAY = new RegExp(`${A_DAY.source}|^\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?\\b`, "i");
/**
 * The lines whose day is to be looked at, since no sum tells of one: one with no day of its own, on a sheet that gives every
 * line one, the same as the line before or not; and one whose day is out of turn between its neighbours', on a sheet that
 * otherwise goes by the day.
 */
function daysDoubted(lines: readonly ParsedLine[], places: ReadonlyMap<ParsedLine, Place>, pages: readonly PdfPage[]): Set<number> {
  const own = lines.map((line) => {
    const place = places.get(line), row = place ? pages[place.page]!.runs.filter((run) => isOn(run.y, place)).sort((a, b) => a.x - b.x).map((run) => run.text) : [];
    // (a day can be found as two pieces, "Mar" and "29"; and an amount is none, "12.28")
    return !place || HAS_DAY.test(row.slice(0, 2).join(" ")) || row.some((text) => HAS_DAY.test(text) && !AN_AMOUNT.test(text));
  });
  const each = lines.some(({ posted }, i) => i > 0 && own[i]! && own[i - 1]! && posted === lines[i - 1]!.posted), bare = each ? own.flatMap((has, i) => (has ? [] : [i])) : [];
  const turn = lines.flatMap(({ posted }, i) => { const [before, after] = [lines[i - 1]?.posted, lines[i + 1]?.posted]; return before && after && before <= after && (posted < before || posted > after) ? [i] : []; });
  return new Set([...bare, ...(turn.length <= Math.max(1, lines.length * 0.06) ? turn : [])]);
}

/** What became of some pages: the statements on them, and for each of their lines where on which picture it is. */
export type ScanRead = { read: ReadResult; where: (Where | null)[][] };

/** Reads the pages pictures were made into, as a PDF's. */
export function readScan(scan: Scan, hints: PdfHints = {}): ScanRead {
  const places = new Map<ParsedLine, Place>(), read = readPdfStatement(scan.pages, { ...hints, places });
  if (!read.ok) return { read, where: [] };
  const taken = read.statements.flatMap((statement) => statement.lines.flatMap((line) => places.get(line) ?? [])), missed = scan.pages.flatMap((page, n) => missedOn(page, taken.filter((place) => place.page === n)));
  const where: (Where | null)[][] = [], statements = read.statements.map((statement, n): ParsedStatement => {
    const { lines, opening, closing, from, to } = statement, agree = opening !== undefined && closing !== undefined && opening + sumOf(lines) === closing;
    const dayless = daysDoubted(lines, places, scan.pages);
    where.push(lines.map((line, i) => {
      const place = places.get(line);
      if (!place) return null;
      const part = partOf(scan.parts[place.page]!, place.y), fall = scan.falls[part.shot], lean = fall ? fall.by + (fall.more * (place.y - part.down)) / PAGE : 0;
      // (sums that agree leave no doubt of a digit; of one worked out from them, the picture has to say)
      const marked = (spots: readonly Spot[] = []): boolean => spots.some(({ page, y }) => page === place.page && isOn(y, place)), reckoned = marked(scan.reckoned), low = reckoned || dayless.has(i) || (!agree && marked(scan.low));
      if (part.row) return { shot: part.shot, y: part.row[0], y1: part.row[1], ...(low ? { unsure: true } : {}), ...(reckoned ? { reckoned } : {}) };
      return { shot: part.shot, y: Math.max(0, (place.y - part.down - place.h * 1.5) / PAGE), y1: (place.y1 - part.down + place.h * 0.8) / PAGE, cuts: cutsOf(scan.pages[place.page]!, place, part), ...(lean ? { lean } : {}), ...(low ? { unsure: true } : {}), ...(reckoned ? { reckoned } : {}) };
    }));
    // (what is on no line is said with the first of them: which account it is of is not known)
    const more = n || agree ? [] : missed.filter((text) => !(statement.unreadWords ?? []).some((words) => text.includes(words.slice(-8)))).map((text) => tidy(maskNumbers(text), 80));
    return {
      // (with no balances to check it by, all of it is looked at before it goes in: "read-with-doubt")
      // (a picture of a statement with its period on it is that statement; one of some lines is a list of them)
      ...statement, parser: from && to ? "pdf" : "scan", ...(!to && closing !== undefined && lines.at(-1)?.balance === closing ? { closingAsOf: lines.at(-1)!.posted } : {}), unread: statement.unread + more.length, ...(more.length || statement.unreadWords ? { unreadWords: [...(statement.unreadWords ?? []), ...more].slice(0, 5) } : {}),
      warnings: [...new Set([...statement.warnings, ...(scan.pending && !n ? ["pending-left-out" as const] : []), ...(more.length ? ["lines-left-out" as const] : []), ...(!agree || where[n]!.some((one) => one?.unsure) ? ["read-with-doubt" as const] : [])])],
    };
  });
  return { read: { ...read, statements }, where };
}

// ---------------------------------------------------------------------------------------------
// What the balances say of an amount that was read wrong, or not at all
// ---------------------------------------------------------------------------------------------

/** Digits a reading takes for each other. */
const ALIKE = "17 27 38 35 56 68 06 08 89 49 39 09 14".split(" ");
/** Can the one have been read as the other: a minus passed over, one digit taken for one like it, or one left out? In the smallest unit. */
function misread(was: number, is: number): boolean {
  if (is === -was) return true;
  const [a, b] = [String(Math.abs(was)), String(Math.abs(is))];
  if (Math.sign(was) !== Math.sign(is)) return false;
  if (b.length === a.length + 1) return [...b].some((_, i) => b.slice(0, i) + b.slice(i + 1) === a);
  const other = a.length === b.length ? [...a].flatMap((digit, i) => (digit === b[i] ? [] : [[digit, b[i]!].sort().join("")])) : [];
  return other.length === 1 && ALIKE.includes(other[0]!);
}

/** An amount as others on its page are printed. */
function printed(like: string, amount: number): string {
  const mark = /[.,](?=\d\d\D*$)/.exec(like)?.[0] ?? ".", whole = String(Math.trunc(amount / 100)).replace(/\B(?=(\d{3})+$)/g, mark === "." ? "," : " ");
  return like.replace(/\d[\d., ]*/, `${whole}${mark}${String(amount % 100).padStart(2, "0")}`);
}

/**
 * Where the lines do not come to what lies between the two balances, and one amount explains it: one that can have been
 * read for what is missing, or a row with a day and words whose amount could not be read. It is put there as it has to
 * be, and marked, for the person to hold against the picture. Where several could be it, they are marked and stay. With
 * a balance beside every line, those say which it is: an amount, or one of them.
 */
function reckonedOn(scan: Scan, hints: PdfHints): Scan {
  const places = new Map<ParsedLine, Place>(), read = readPdfStatement(scan.pages, { ...hints, places }), [one] = read.ok ? read.statements : [];
  if (!read.ok || read.statements.length !== 1) return scan;
  const { lines } = one!, along = runningBalances(lines), opening = one!.opening ?? along?.opening, closing = one!.closing ?? along?.closing;
  if (opening === undefined || closing === undefined) return scan;
  const short = closing - opening - sumOf(lines), last = lines.length - 1;
  /** How far each balance beside a line is from what the one before it and the line come to. */
  const steps = lines.map((line, i) => { const before = i ? lines[i - 1]!.balance : one!.opening; return line.balance === undefined || before === undefined ? 0 : line.balance - before - line.amount; });
  if (!short && !steps.some(Boolean)) return scan;
  const fits = (pages: PdfPage[]): boolean => { const again = readPdfStatement(pages, { ...hints, places: new Map() }), [now] = again.ok ? again.statements : []; return now?.opening !== undefined && now.opening === (one!.opening ?? now.opening) && now.closing === (one!.closing ?? now.closing) && now.opening + sumOf(now.lines) === now.closing && now.lines.length >= lines.length; };
  /** What of a line's row is this sum, as it was read. */
  const sumIn = (line: ParsedLine, sum: number): { run: PdfRun; place: Place } | null => {
    const place = places.get(line), run = place && scan.pages[place.page]!.runs.find((run) => isOn(run.y, place) && AN_AMOUNT.test(run.text) && !/\p{L}{3}/u.test(run.text) && Number(run.text.replace(/\D/g, "")) === Math.abs(sum));
    return run ? { run, place: place! } : null;
  };
  const amountIn = (line: ParsedLine): { run: PdfRun; place: Place } | null => sumIn(line, line.amount);
  /** The pages with these sums so many more, where that makes all of it agree. */
  const put = (sums: readonly { line: ParsedLine; was: number; by: number }[]): PdfPage[] | null => {
    const texts = new Map<PdfRun, string>();
    for (const { line, was, by } of sums) {
      const run = sumIn(line, was)?.run, is = was + by;
      if (!run) return null;
      const text = printed(run.text, Math.abs(is));
      texts.set(run, Math.sign(is) === Math.sign(was) ? text : /^-/.test(text) ? text.slice(1) : `-${text}`);
    }
    const pages = scan.pages.map((page) => ({ ...page, runs: page.runs.map((run) => (texts.has(run) ? { ...run, text: texts.get(run)! } : run)) }));
    return fits(pages) ? pages : null;
  };
  const spotsOf = (lines: readonly ParsedLine[]): Spot[] => lines.map((line) => { const { page, y } = places.get(line)!; return { page, y }; });
  /** How far one line stands from the one before it on their page; and whether that is as near as most do, with nothing between them: no line is missing there. */
  const stand = lines.map((line) => places.get(line)!), apart = stand.map((place, i) => (i && stand[i - 1]!.page === place.page ? Math.abs(place.y - stand[i - 1]!.y) : Infinity)), usual = [...apart].sort((a, b) => a - b)[Math.floor((apart.length - 1) / 2)]!;
  // (an app's list set out as a table has its lines as near whatever was between them)
  const near = (i: number): boolean => { const [a, b] = [stand[i - 1]!, stand[i]!]; return !partOf(scan.parts[b.page]!, b.y).row && apart[i]! <= usual * 1.5 && !linesOf(scan.pages[b.page]!).some(({ y }) => y > Math.min(a.y1, b.y1) + b.h * 0.4 && y < Math.max(a.y, b.y) - b.h * 0.4); };
  // the balances beside the lines (where many do not follow, the lines are in another order than they were posted in)
  const off = steps.flatMap((by, i) => (by ? [i] : []));
  if (off.length && off.length < 5) {
    const wrong: { line: ParsedLine; was: number; by: number }[] = [], open: ParsedLine[] = [];
    for (let i = 0; i <= last; i++) {
      const by = steps[i]!, line = lines[i]!, first = lines[0]!;
      if (!by) continue;
      // (a balance that was read wrong is off from the one before it, and the next is as far off from it the other way)
      if (i < last && steps[i + 1] === -by && misread(line.balance!, line.balance! - by)) { wrong.push({ line, was: line.balance!, by: -by }); i++; continue; }
      const amount = misread(line.amount, line.amount + by) || (i > 1 && i < last && near(i)), own = i === last && one!.closing === undefined && misread(line.balance!, line.balance! - by), before = i === 1 && one!.opening === undefined && misread(first.balance!, first.balance! + by);
      if (Number(amount) + Number(own) + Number(before) !== 1) open.push(line);
      else wrong.push(amount ? { line, was: line.amount, by } : own ? { line, was: line.balance!, by: -by } : { line: first, was: first.balance!, by });
    }
    const pages = open.length ? null : put(wrong);
    // (a row can be missing there, too: it is only told which it is after)
    return pages ? { ...scan, pages } : { ...scan, low: [...scan.low, ...spotsOf(open.length ? open : wrong.map(({ line }) => line))] };
  }
  if (!short) return scan;
  const could = lines.filter((line) => misread(line.amount, line.amount + short) && amountIn(line)), pages = could.length === 1 ? put([{ line: could[0]!, was: could[0]!.amount, by: short }]) : null, spots = spotsOf(could);
  if (pages) return { ...scan, pages, reckoned: spots };
  // a row whose amount is not there, or is no number: one alone
  const told = lines.flatMap((line) => amountIn(line) ?? []), taken = [...places.values()];
  const ends = told.reduce<number[]>((all, { run }) => (all.some((end) => Math.abs(end - run.x - run.w) < 9) ? all : [...all, run.x + run.w]), []), ofEnd = (run: PdfRun): boolean => ends.some((end) => Math.abs(end - run.x - run.w) < 9);
  const worded = (run: PdfRun): boolean => /\p{L}{3}/u.test(run.text) && !A_DAY.test(run.text), bare = scan.pages.flatMap((page, n) => {
    const here = taken.filter((place) => place.page === n);
    return here.length ? linesOf(page).filter((row) => !here.some((place) => isOn(row.y, place)) && A_DAY.test(row.runs[0]!.text) && row.runs.some(worded) && !row.runs.some((run) => AN_AMOUNT.test(run.text) && ofEnd(run))).map((row) => ({ page: n, row })) : [];
  });
  if (bare.length === 1 && told.length) {
    const { page, row } = bare[0]!, like = told[0]!.run.text.replace(/^-/, "");
    for (const end of ends) for (const sign of ["", "-"]) {
      const text = sign + printed(like, Math.abs(short)), w = text.length * row.h * 0.5, isIt = (run: PdfRun): boolean => row.runs.includes(run) && !worded(run) && run.x + run.w > end - w && run.x < end + 4;
      const pages = scan.pages.map((had, n) => (n !== page ? had : { ...had, runs: [...had.runs.filter((run) => !isIt(run)), { text, x: end - w, y: row.y, w, h: row.h }] }));
      if (fits(pages)) return { ...scan, pages, reckoned: [{ page, y: row.y }] };
    }
  }
  return could.length > 1 && could.length < 5 ? { ...scan, low: [...scan.low, ...spots] } : scan;
}

/** The number of a page, as it says itself: "Page 2 of 4". */
const numberOf = (page: PdfPage): number | undefined => { for (const { text } of page.runs) { const found = /\bpage ?(\d{1,2}) ?(?:of|de|sur|\/) ?\d{1,2}\b/i.exec(text); if (found) return Number(found[1]); } return undefined; };
const agrees = ({ read }: ScanRead): boolean => read.ok && read.statements.every((s) => s.opening !== undefined && s.closing !== undefined && s.opening + sumOf(s.lines) === s.closing);

/** Does a page begin another statement than those before it are of: another account's, or the next month's? */
function begins(one: ScanRead, before: readonly ScanRead[]): boolean {
  const said = ({ read }: ScanRead): ParsedStatement | undefined => (read.ok ? read.statements[0] : undefined), now = said(one), had = before.flatMap((read) => said(read) ?? []);
  if (!now || !had.length) return false;
  const differ = <T>(of: (statement: ParsedStatement) => T | undefined): boolean => of(now) !== undefined && had.some((statement) => of(statement) !== undefined && of(statement) !== of(now));
  return differ((s) => s.account.last4) || differ((s) => s.from) || differ((s) => s.to) || (differ((s) => s.opening) && differ((s) => s.closing));
}

/** What is on some pictures, chosen together: a statement for each there is one of, with what its pages were made of. */
export function readScans(shots: readonly Shot[], hints: PdfHints = {}): (ScanRead & { scan: Scan })[] {
  const falls = shots.map(({ fall }) => fall ?? null);
  const scanOf = (some: readonly Leaf[]): Scan => ({ pages: some.map((leaf) => leaf.page), parts: some.map((leaf) => leaf.parts), falls, low: some.flatMap((leaf, page) => leaf.low.map((y) => ({ page, y }))), ...(some.some((leaf) => leaf.pending) ? { pending: true } : {}) });
  const readAll = (some: readonly Leaf[]): ScanRead & { scan: Scan } => { const scan = scanOf(some); return { ...readScan(scan, hints), scan }; };
  const leaves: Leaf[] = [], alone: (ScanRead & { scan: Scan })[] = [], groups: number[][] = [];
  for (const leaf of joined(shots.map((shot, i) => leafOf(shot, i)))) {
    const one = readAll([leaf]);
    // (no table, and a list all the same: an app's own)
    const list = one.read.ok ? null : tabled(leaf, shots[leaf.parts[0]!.shot]!.day), as = list && readAll([list]);
    leaves.push(as?.read.ok ? list! : leaf);
    alone.push(as?.read.ok ? as : one);
  }
  for (const [i, one] of alone.entries()) {
    const group = groups.at(-1);
    if (!group || begins(one, group.map((n) => alone[n]!))) groups.push([i]);
    else group.push(i);
  }
  const whole = groups.flatMap((group) => {
    if (group.length === 1) return [alone[group[0]!]!];
    const numbers = group.map((n) => numberOf(leaves[n]!.page)), pages = group.map((n) => leaves[n]!);
    if (numbers.every((n) => n !== undefined) && new Set(numbers).size === numbers.length) pages.sort((a, b) => numbers[group.indexOf(leaves.indexOf(a))]! - numbers[group.indexOf(leaves.indexOf(b))]!);
    const whole = readAll(pages);
    if (agrees(whole)) return [whole];
    // (chosen the last page first; or each a statement of its own after all)
    const turned = readAll([...pages].reverse());
    return agrees(turned) ? [turned] : whole.read.ok ? [whole] : group.map((n) => alone[n]!);
  });
  return whole.map((one) => { const scan = one.read.ok && !agrees(one) ? reckonedOn(one.scan, hints) : one.scan; return scan === one.scan ? one : { ...readScan(scan, hints), scan }; });
}
