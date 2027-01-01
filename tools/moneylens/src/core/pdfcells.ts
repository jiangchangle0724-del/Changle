/**
 * The pieces a statement in a PDF is read from: the cells of a line, an amount as printed, a day as written, and the row
 * of names over a table. How they make a statement is pdfstatement.ts; how a row set over several lines is put on one,
 * pdfrows.ts.
 */
import { WEEKDAY, dayNumber, parseDay, type DateStyle, type Day } from "./dates";
import { parseAmount } from "./amounts";
import type { PdfLine, PdfRun } from "./pdftext";
import { tidy } from "./text";

/**
 * Runs that stand together on a line: a word, a sentence, an amount. A gap of seven tenths of the type's height starts
 * the next one: the space between two words is under a third of it, and columns stand further apart than that.
 */
export type Cell = { text: string; x: number; right: number; h: number; /** what it was made of, while its text is all of it */ runs?: PdfRun[] | undefined };
const CELL_GAP = 0.7;
/** The least a space is of the type's height: a quarter in the narrowest of the usual fonts, a hair less as it is measured. */
const SPACE = 0.2;

/** A Chinese character printed as the radical it is made of, which some files name instead ("⽀" for 支): those whose own name does not say so, each before its character. */
const RADICALS = "⼾户⺒巳⺝月⺟母⺠民⺩王⺫目⺬示⺮竹⺶羊⻁虎⻄西⻅见⻆角⻉贝⻋车⻑長⻓长⻔门⻗雨⻘青⻙韦⻚页⻛风⻜飞⻝食⻢马⻣骨⻤鬼⻥鱼⻦鸟⻧卤⻨麦⻩黄⻪黾⻬齐⻮齿⻰龙⻱龜⻳龟";
const asWritten = (radical: string): string => { const at = RADICALS.indexOf(radical); return at < 0 ? radical.normalize("NFKC") : RADICALS[at + 1]!; };
/** Print has many dashes ("–$200.00", "Dec 1 — Dec 31") and letters set as one ("ﬁ"): read as the plain ones. */
export const typed = (text: string): string => text.replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, "-").replace(/[\ufb00-\ufb06]/g, (joined) => joined.normalize("NFKC")).replace(/[\u2e80-\u2fdf]/g, asWritten);

export function cellsOf(line: Pick<PdfLine, "runs">, gap = CELL_GAP): Cell[] {
  const cells: (Cell & { runs: PdfRun[] })[] = [];
  for (const run of line.runs) {
    const last = cells[cells.length - 1];
    const tall = Math.max(run.h, last?.h ?? 0, 1);
    if (last && run.x - last.right < tall * gap) {
      const apart = run.x - last.right >= tall * SPACE && !/\s$/.test(last.text) && !/^\s/.test(run.text);
      last.text += (apart ? " " : "") + run.text;
      last.right = Math.max(last.right, run.x + run.w);
      last.h = Math.max(last.h, run.h);
      last.runs.push(run);
    } else cells.push({ text: run.text, x: run.x, right: run.x + run.w, h: run.h, runs: [run] });
  }
  return cells.map((cell) => ({ ...cell, text: tidy(typed(cell.text), 400) })).filter((cell) => cell.text !== "");
}

/**
 * What a cell has on either side of where a column starts, give or take `slack`: a long name can run up to the next
 * column and be one cell with it. Of the runs around that place, the one nearest to it is where the column starts (a PDF
 * can set its words letter by letter).
 */
export function partedAt(cell: Cell, start: number, slack: number): [string, string] {
  if (cell.right <= start - slack || !cell.runs?.some((run) => run.x >= start - slack)) return [cell.text, ""];
  const nearest = cell.runs.reduce((a, b) => (Math.abs(b.x - start) < Math.abs(a.x - start) ? b : a)).x;
  const edge = Math.abs(nearest - start) <= slack ? nearest : start;
  const text = (runs: PdfRun[]): string => cellsOf({ runs }).map((part) => part.text).join(" ");
  return [text(cell.runs.filter((run) => run.x < edge)), text(cell.runs.filter((run) => run.x >= edge))];
}

/** Text as its words are compared: no accents, no capitals. */
export const plain = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------------------------------
// Amounts
// ---------------------------------------------------------------------------------------------

/** An amount as printed: how much, whether a minus (or brackets) stood on it, and whether "CR" or "DR" did. */
export type Money = { value: number; minus: boolean; way: "CR" | "DR" | null };

/**
 * The amount these words end with, and how many of them it takes; null when they do not end with one. An amount
 * here has its cents ("83.58", not "83"): a store's number or a day at the end of a description is not money.
 */
export function endAmount(words: readonly string[], currency: string, decimal: "." | ","): { money: Money; used: number } | null {
  let at = words.length - 1;
  let way: Money["way"] = null;
  // (a mark that sends to a note under the table, and the statement's own currency, after the number: "45.10 *", "45.10 CAD")
  while (at > 0 && (/^[*†‡§^]+$/.test(words[at]!) || isOwn(words[at]!, currency)) && /\d[.,]\d\d\W*$/.test(words[at - 1]!)) at--;
  const marked = /^(cr|dr|od)\.?$/i.exec(words[at] ?? "");
  if (marked && at > 0) {
    way = marked[1]!.toLowerCase() === "cr" ? "CR" : "DR";
    at--;
  }
  let text = words[at]?.replace(/(\d\)?)[*†‡§^]+$/, "$1").replace(/^[<[](.*\d)[>\]]$/, "($1)");
  if (text === undefined) return null;
  // (a minus set apart after the number: "45.10 -")
  if (/^[-−]$/.test(text) && at > 0 && /\d[.,]\d\d$/.test(words[at - 1]!)) text = `${words[--at]}-`;
  if (decimal === ".") text = text.replace(/(\d)['’](?=\d{3})/g, "$1,");
  // a currency sign set apart, after the number ("83,58 $")
  if (text === "$" && at > 0) text = `${words[--at]} $`;
  // "CR" written against the number: "73.45CR"
  const glued = /^(.*\d)(cr|dr|od)$/i.exec(text);
  if (glued && !way) {
    way = glued[2]!.toLowerCase() === "cr" ? "CR" : "DR";
    text = glued[1]!;
  }
  if (!/(?:\d|^[-+−(]?[A-Z]{0,3}\$?[-+−]?)[.,]\d{2}\)?[-−]?(?: ?\$)?$/.test(text)) return null;
  // thousands set apart by spaces, where a comma is the decimal sign: "1 234,56"
  if (decimal === ",") while (at > 0 && /^[-+($]*\d{1,3}$/.test(words[at - 1]!) && /^\d{3}(?!\d)/.test(text)) text = `${words[--at]} ${text}`;
  // a sign or a currency sign set apart, before the number: "$ 83.58", "- 83.58"
  // (or both: "- $ 83.58")
  for (let n = 0; n < 2 && at > 0 && /^(?:[-+−(]?[A-Z]{0,3}\$|[-+−])$/.test(words[at - 1]!) && !/^[-+−(]/.test(text); n++) text = `${words[--at]}${text}`;
  const value = parseAmount(text, currency, { decimal });
  if (value === null) return null;
  return { money: { value: Math.abs(value), minus: value < 0, way }, used: words.length - at };
}

/** Is this word the statement's own currency? */
const isOwn = (word: string, currency: string): boolean => { const said = word.toUpperCase(); return said === currency || (currency === "CAD" && said === "CDN"); };

/** A cell that is one amount and nothing else. */
export function amountOf(cell: Cell, currency: string, decimal: "." | ","): Money | null {
  // ("= $3,664.79", under a sum; "CR 45.10"; "CAD 45.10")
  let words = cell.text.replace(/^=\s*/, "").split(" "), way: Money["way"] = null;
  for (let first = words[0]!; words.length > 1 && (isOwn(first, currency) || (!way && /^[cd]r\.?$/i.test(first))); first = words[0]!) {
    if (!isOwn(first, currency)) way = /^c/i.test(first) ? "CR" : "DR";
    words = words.slice(1);
  }
  const got = endAmount(words, currency, decimal);
  return got && got.used === words.length ? { ...got.money, way: got.money.way ?? way } : null;
}

export type NumberRole = "amount" | "out" | "in" | "balance";

/** An amount of a line with our sign: plus is into the account. `credit`: the statement is a credit card's. */
export function signed(money: Money, role: "amount" | "out" | "in", credit: boolean): number {
  const turned = (value: number): number => (money.minus ? -value : value);
  if (role === "out") return turned(-money.value);
  if (role === "in") return turned(money.value);
  if (money.way) return turned(money.way === "CR" ? money.value : -money.value);
  return turned(credit ? -money.value : money.value);
}

/** A balance with our sign. A card's is what is owed, unless it says "CR"; a bank account's is what is there, unless it says "DR" or "OD". */
export function balanceOf(money: Money, credit: boolean): number {
  const turned = (value: number): number => (money.minus ? -value : value);
  if (money.way) return turned(money.way === "CR" ? money.value : -money.value);
  return turned(credit ? -money.value : money.value);
}

// ---------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------

/** A date as written: `full` has its year; `short` waits for the statement's. `numbers`: written in numbers only, month and day in an order to be settled. */
export type Written = { raw: string; full: boolean; numbers: boolean };

export const WORD = "[A-Za-z\\u00C0-\\u017F]{3,9}";
const YEAR = "(?:19|20)\\d\\d", NTH = "(?:1er|\\d{1,2})", NO_LETTER = "(?![A-Za-z\\u00C0-\\u017F])";
/** `apart`: two numbers with little between them, which can be anything's ("24 07", "7-11"): a line's second day only where its first is written so too. */
export const DATE_FORMS: readonly { form: RegExp; full: boolean; numbers: boolean; apart?: true }[] = [
  // (two days in columns so narrow that they touch are two: "2026-11-032026-11-04")
  { form: /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:(?!\d)|(?=\d{4}[-/.]\d\d[-/.]\d\d(?!\d)))/, full: true, numbers: true },
  { form: /^\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})(?:(?!\d)|(?=\d\d[-/.]\d\d[-/.]\d{4}(?!\d)))/, full: true, numbers: true },
  // ("20261205", "2026 12 05", "05 12 2026")
  { form: new RegExp(`^${YEAR}(?:[01]\\d[0-3]\\d| [01]\\d [0-3]\\d)(?!\\d)`), full: true, numbers: true },
  { form: new RegExp(`^\\d\\d \\d\\d ${YEAR}(?!\\d)`), full: true, numbers: true },
  // ("Dec 5, 2026", "Dec-05-2026", "DEC 05/26"; "5 Dec 2026", "05DEC2026", "05-DEC-26", "05DEC26"; "2026 Dec 05")
  { form: new RegExp(`^${WORD}\\.?[ -]?\\d{1,2}(?:(?:,? |-)\\d{4}|/\\d\\d)(?![\\d/])`), full: true, numbers: false },
  { form: new RegExp(`^${NTH}[ -]?${WORD}\\.?(?:,?[ -]?\\d{4}|-?\\d\\d)(?!\\d)`), full: true, numbers: false },
  { form: new RegExp(`^${YEAR}[ -]${WORD}\\.?[ -]\\d{1,2}(?!\\d)`), full: true, numbers: false },
  { form: new RegExp(`^${WORD}\\.?[ -]?\\d{1,2}(?![\\d/]|[.,]\\d)`), full: false, numbers: false },
  { form: new RegExp(`^${NTH}[ -]?${WORD}\\.?${NO_LETTER}`), full: false, numbers: false },
  { form: /^\d{1,2}\/\d{1,2}(?![\d/]|[.,]\d)/, full: false, numbers: true },
  { form: /^(?:\d\d \d\d|\d{1,2}-\d{1,2})(?![\d/-]|[.,]\d)/, full: false, numbers: true, apart: true },
];

/** Is this one real day, in some year and some order? (2000 has a 29th of February.) */
export const isDate = (written: Written): boolean => {
  if (!written.numbers) return parseDay(written.full ? written.raw : `${written.raw} 2000`, "MDY") !== null;
  if (/^\d{4}/.test(written.raw)) return parseDay(written.raw.replace(/[/.]/g, "-"), "YMD") !== null;
  const whole = written.full ? written.raw : `${written.raw}/2000`;
  return parseDay(whole, "MDY") !== null || parseDay(whole, "DMY") !== null;
};

/** The dates a text starts with, at most `most` of them, and what follows them. `after`: the date that stands before the text. */
export function leadingDates(text: string, most: number, after?: Written): { dates: Written[]; rest: string } {
  const dates: Written[] = [];
  let rest = text;
  while (dates.length < most) {
    let found: Written | null = null;
    const said = rest.replace(WEEKDAY, ""), before = dates[dates.length - 1] ?? after;
    for (const { form, full, numbers, apart } of DATE_FORMS) {
      const m = form.exec(said);
      if (!m || (apart && before && !(form.exec(before.raw)?.[0] === before.raw && before.raw.includes("-") === m[0].includes("-")))) continue;
      const written = { raw: m[0], full, numbers };
      if (!isDate(written)) continue;
      found = written;
      break;
    }
    if (!found) break;
    dates.push(found);
    // (a comma after the day is the day's: its year may stand on the next line)
    rest = said.slice(found.raw.length).replace(/^,(?=\s|$)/, "").trimStart();
  }
  return { dates, rest };
}

/** Every date with its year in a text, in the order they stand. */
export function fullDates(text: string, style: DateStyle): Day[] {
  const days: Day[] = [];
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && /[\p{L}\p{N}]/u.test(text[i - 1]!)) continue;
    const { dates } = leadingDates(text.slice(i), 1);
    const written = dates[0];
    if (!written?.full) continue;
    const day = dayOf(written, style, undefined);
    if (day) days.push(day);
    i += written.raw.length - 1;
  }
  return days;
}

/** A line can be posted a little after the day its statement is dated; never much. */
export const AFTER_END = 7;

/** The day a written date is. One without a year is the latest such day that is not past the statement's end. */
export function dayOf(written: Written, style: DateStyle, end: Day | undefined): Day | null {
  if (written.full) {
    if (!written.numbers) return parseDay(written.raw, "MDY");
    return /^\d{4}/.test(written.raw) ? parseDay(written.raw.replace(/[/.]/g, "-"), "YMD") : parseDay(written.raw, style);
  }
  if (!end) return null;
  const year = Number(end.slice(0, 4));
  for (const y of [year, year - 1]) {
    const day = dayIn(written, style, y);
    if (day && dayNumber(day) <= dayNumber(end) + AFTER_END) return day;
  }
  return null;
}

/** The day a date without its year is in this one. */
export const dayIn = ({ raw, numbers }: Written, style: DateStyle, year: number): Day | null => (numbers ? parseDay(`${raw}/${year}`, style) : parseDay(`${raw} ${year}`, "MDY"));

// ---------------------------------------------------------------------------------------------
// The row of column names
// ---------------------------------------------------------------------------------------------

export type Columns = {
  /** Where each date column starts, and whether it is the day the line was posted. */
  dates: { x: number; posted: boolean }[];
  /** Where descriptions start, when the row names that column. */
  description: number | null;
  numbers: { role: NumberRole; x: number; right: number }[];
  /** Where a column before the dates numbers the lines ("REF.#"). */
  numbered?: number;
  /** Does the date stand after the amounts? */
  after: boolean;
  /** Columns that say something else of a line, what kind of merchant it is (`trade`) or a rate: what stands in them is no part of its wording. */
  aside: { x: number; right: number; trade: boolean }[];
  /** Where a column of cheques' or other numbers starts, between the date and the wording: no part of it either. */
  coded?: number;
  /** Whose table it is, where its two columns of money are called what only one has: what was bought and paid (a card's), or taken out and put in (a bank account's). */
  whose?: "card" | "account";
};
/** What a card's two columns are called. "Payments" beside anything else can be money out. */
const BOUGHT = /^(?:charges?|purchases?|achats?)\b/, PAID_IN = /^(?:your )?payments?\b|^paiements?\b/;

/** One column for both ways, by a name that says both: "Debit/Credit", "Deposits & withdrawals". */
const BOTH_WAYS = /\b(?:withdrawals?|debits?|retraits?)\b ?(?:\/|&|and|or|et|ou) ?(?:deposits?|credits?|depots?)\b|\b(?:deposits?|credits?|depots?)\b ?(?:\/|&|and|or|et|ou) ?(?:withdrawals?|debits?|retraits?)\b/;
export const numberRole = (text: string): NumberRole | null =>
  BOTH_WAYS.test(text)
    ? "amount"
    : /withdraw|debit|deduct|retrait|sortie|(?:paid|funds|money) out|支出|借方/.test(text)
      ? "out"
      : /deposit|credit|\badded\b|depot|entree|(?:paid|funds|money) in\b|存入|收入|贷方/.test(text)
        ? "in"
        : /balance|solde|余额/.test(text)
          ? "balance"
          : /amount|montant|金额/.test(text)
            ? "amount"
            : null;

/** Does a cell have a letter in it, or the sign for a number? What has none stands under no name and is no name: a page's number, a mark in the margin. */
export const lettered = (cell: Cell): boolean => /[\p{L}#]/u.test(cell.text);

/** Two names of dates set so close that they came as one cell ("Trans. Date Eff. Date"), each with its own place. */
export function datesApart(cell: Cell): Cell[] {
  const m = /^(.{0,14}\bdate)\s*(\S.{0,14}\bdate|date)$/i.exec(cell.text);
  if (!m) return [cell];
  // (where the file sets it, or as far along as its letters are)
  const about = cell.x + ((cell.right - cell.x) * (cell.text.length - m[2]!.length)) / cell.text.length;
  const x = cell.runs?.find((run) => Math.abs(run.x - about) <= 12 && m[2]!.startsWith(tidy(run.text)))?.x ?? about;
  return [{ ...cell, text: m[1]!, right: x }, { ...cell, text: m[2]!, x }];
}

/** About how wide a letter is, of the usual fonts: enough to tell where in a run one of its words stands. */
const wide = (text: string): number => [...text].reduce((sum, c) => sum + (/[A-Z&%@$\d]/.test(c) ? 0.62 : /[\s.,:;'|!()/\-ijlftr]/.test(c) ? 0.3 : 0.53), 0);

/** A run taken apart after so many of its letters, each part about where it stands. */
export function runAt(run: PdfRun, from: number, to: number): PdfRun {
  const share = run.w / Math.max(wide(run.text), 0.01);
  return { ...run, text: run.text.slice(from, to), x: run.x + wide(run.text.slice(0, from)) * share, w: wide(run.text.slice(from, to)) * share };
}

/** What a column is called, by how its name begins after another's: a day, wording, or money one way or the other. */
const kindOf = (text: string): string | null =>
  numberRole(text) ?? (/\bdate\b/.test(text) ? "date" : /^(?:description|details?|particulars?|transactions?|activity|merchant|payee)\b/.test(text) ? "words" : null);
/** Names that begin a column of their own, and never go on with the name before them ("date" and "amount" do: "Transaction date", "Deposit amount"). */
const BEGINS = /^(?:(?:total |your )?(?:withdraw|debit|deposit|credit|balance|(?:paid|funds|money) (?:in|out)\b|retrait|solde)|(?:transaction )?(?:description|details?|particulars?)\b|transactions?\b|activity\b)/;

/** A run's words, each about where it stands; two names that touch are two ("WithdrawalsDeposits"). */
export const wordsApart = (run: PdfRun): PdfRun[] => [...run.text.matchAll(/\S+?(?=\p{Lu}\p{Ll}|\s|$)/gu)].map((m) => runAt(run, m.index, m.index + m[0].length));

/**
 * Names of columns set so close that they came as one cell, or even as one run ("Deposits ($) Balance ($)", "Date
 * Description"), each about where it stands.
 */
export function namesApart(cell: Cell): Cell[] {
  const words = (cell.runs ?? []).flatMap(wordsApart);
  const parts: PdfRun[][] = [], text = (of: readonly PdfRun[]): string => plain(cellsOf({ runs: [...of] }, 9).map((part) => part.text).join(" "));
  words.forEach((word, i) => {
    const before = parts[parts.length - 1], rest = text(words.slice(i)), name = BEGINS.exec(rest)?.[0];
    const had = before ? kindOf(text(before)) : null, has = name ? kindOf(name) ?? "words" : null;
    // ("Transaction details" and "Description of transaction" are one name each)
    if (before && !(had && has && had !== has)) before.push(word);
    else parts.push([word]);
  });
  return parts.length < 2 ? [cell] : parts.flatMap((runs) => cellsOf({ runs }, 9));
}

const DAYS_PAIRED = /^trans(?:action)?\.?(?: date)? post(?:ed|ing)?\.?(?: date)?$|^post(?:ed|ing)?\.?(?: date)? trans(?:action)?\.?(?: date)?$/;
const DESCRIBED = /description|detail|particular|transaction|activity|libelle|operation|说明|摘要|交易/;

/** What some tables call a column that most call otherwise: each is the whole of its name, and is any word where the usual ones make a table. */
const OTHER_NAMES: readonly (readonly [RegExp, string])[] = [
  [/^(?:posted|processed|day|when|jour)$/, "Date"],
  [/^(?:dr|out|outgoing|spent|less|decreases?|subtractions?|money spent|(?:amount|taken|cash) out)$/, "Withdrawals"],
  [/^(?:cr|in|incoming|received|receipts?|plus|increases?|additions?|money (?:added|received)|(?:amount|put|cash) in)$/, "Deposits"],
  [/^(?:amt|value|sum|cad|usd|cdn|(?:c|us)?\$|\+ ?\/ ?-)$/, "Amount"], [/^bal$/, "Balance"],
];

/**
 * A row of column names: short cells, a date first, and a column of money to its right. `above` is the line over it,
 * which may finish the names ("POSTING" over "DATE"). By the names most tables have; and by the others some have, where
 * those make a table and the usual ones none, or one with a column of money less.
 */
export function columnsOf(row: readonly Cell[], above: readonly Cell[]): Columns | null {
  const usual = namedColumns(row, above), other = row.map((cell) => { const said = plain(cell.text).replace(/ ?\((?:\$|cad|usd|cdn)\)$|\.$/, ""), name = OTHER_NAMES.find(([form]) => form.test(said))?.[1]; return name ? { ...cell, text: name } : cell; });
  if (other.every((cell, i) => cell === row[i])) return usual;
  const named = namedColumns(other, above);
  return named && (!usual || named.numbers.length > usual.numbers.length) ? named : usual;
}

/** What a card's statement sets in a box over its table, each name over its day or its amount: a row with one of these is no table's. */
const BOXED = /^(?:(?:(?:your|total|new) )*(?:credit limit|available credit|cash (?:advance )?limit|minimum (?:payment|amount)(?: due)?|payment due(?: date)?|due date|(?:amount )?past due(?: amount)?)|limite de credit|credit disponible|paiement minimum(?: exigible)?|date d['’]echeance)$/;

function namedColumns(row: readonly Cell[], above: readonly Cell[]): Columns | null {
  const cells = row.flatMap(datesApart);
  if (cells.length < 3) return null;
  const overIt = (cell: Cell): string => above.filter((a) => a.x <= cell.right + 6 && a.right >= cell.x - 6 && a.text.length <= 32).map((a) => plain(a.text)).join(" ");
  if (cells.some((cell) => BOXED.test(plain(cell.text)) || BOXED.test(`${overIt(cell)} ${plain(cell.text)}`))) return null;
  // (two days side by side can be named without the word: "Trans.  Post  Description  Amount")
  const pair = [0, 1].find((i) => cells.length > i + 3 && DAYS_PAIRED.test(`${plain(cells[i]!.text)} ${plain(cells[i + 1]!.text)}`));
  if (pair !== undefined) for (const i of [pair, pair + 1]) if (!/date/i.test(cells[i]!.text)) cells[i] = { ...cells[i]!, text: `${cells[i]!.text} date` };
  const columns: Columns = { dates: [], description: null, numbers: [], after: false, aside: [] }, { dates } = columns;
  // (a card's two columns: what was bought, or its debits, and payments; an account's, where payments stand beside deposits, has them for money out)
  const names = cells.map((cell) => plain(cell.text)), at = (is: (name: string) => boolean): number => names.findIndex(is);
  const payments = at((name) => PAID_IN.test(name) && numberRole(name) !== "out"), bought = at((name) => BOUGHT.test(name)), out = bought >= 0 ? bought : at((name) => numberRole(name) === "out"), into = at((name) => numberRole(name) === "in" && !PAID_IN.test(name));
  const two = into < 0 && out >= 0 && payments >= 0 ? [out, payments] : bought >= 0 && into >= 0 ? [bought, into] : out < 0 && into >= 0 && payments >= 0 ? [payments, into] : [];
  if (two.length && two[0] !== payments) columns.whose = "card";
  else if (names.some((name) => /withdraw|retrait|(?:paid|funds|money) out/.test(name))) columns.whose = "account";
  for (const cell of cells) {
    const text = plain(cell.text);
    if (text.length > 32) continue;
    const over = overIt(cell);
    // (a column's name can be set over two lines, "Amounts deducted" over "from your account ($)": what its own line
    // doesn't say, the two together may; never for the date or the descriptions, whose line above can say anything)
    const named = /\bdate\b|日期|description|detail|particular|transaction|activity|libelle|operation|说明|摘要|交易/.test(text);
    const role = cell === cells[two[0]!] ? "out" : cell === cells[two[1]!] ? "in" : numberRole(text) ?? (named || !over ? null : numberRole(`${over} ${text}`));
    if (/\bdate\b|日期/.test(text) && !role) columns.dates.push({ x: cell.x, posted: /post|inscri|report|入账|记账/.test(`${over} ${text}`) });
    else if (role) columns.numbers.push({ role, x: cell.x, right: cell.right });
    else if (columns.description === null && DESCRIBED.test(text)) columns.description = cell.x;
    else if (cell === cells[0] && /^(?:ref|reference|item|line|no|n°|#)\b[ .#]*(?:no|number|#)?\.?$|^#$/.test(text)) columns.numbered = cell.x;
    else if (columns.description === null && dates.length && /^(?:cheque|check|chq|ref(?:erence)?|serial|code)\b[ ./#]*(?:cheque|ref|no|number|#)?[ .:#]*$/.test(text)) columns.coded = cell.x;
    else if (columns.description !== null) columns.aside.push({ x: cell.x, right: cell.right, trade: /categor|类别|分类/.test(`${over} ${text}`) });
  }
  const { numbers } = columns;
  if (dates.length < 1 || dates.length > 2 || !numbers.length) return null;
  // the dates come first, or after the lines' numbers; or there is one, after the amounts of a table that begins with the wording
  if (dates[0]!.x !== cells[columns.numbered === undefined ? 0 : 1]!.x) {
    if (dates.length !== 1 || columns.description !== cells[0]!.x || !numbers.some((n) => n.right < dates[0]!.x)) return null;
    columns.after = true;
  }
  // one column of each kind, and one column for both ways or one for each, never both
  const roles = numbers.map((n) => n.role);
  if (new Set(roles).size !== roles.length || (roles.includes("amount") && (roles.includes("out") || roles.includes("in")))) return null;
  // which date is the day a line was posted: the one that says so, or else the second of two
  if (dates.length === 1) dates[0]!.posted = true;
  else if (dates[0]!.posted === dates[1]!.posted) [dates[0]!.posted, dates[1]!.posted] = [false, true];
  numbers.sort((a, b) => a.right - b.right);
  return columns;
}

/**
 * The names of the columns can stand on two lines with the second word of the dates alone on the lower one:
 * "TRANSACTION  POSTING  ACTIVITY DESCRIPTION  AMOUNT ($)" over "DATE  DATE". Read as one row of names, the dates
 * where the lower line has them: over them two names can stand so close that they came as one.
 */
export function columnsOver(row: readonly Cell[], above: readonly Cell[]): Columns | null {
  const cells = row.flatMap(datesApart), over = (cell: Cell) => (a: Cell): boolean => a.x <= cell.right && a.right >= cell.x;
  // (what else is on the lower line stands under none of the names: a panel beside the table)
  const dates = cells.filter((cell, i) => i < 2 && plain(cell.text) === "date");
  if (!dates.length || cells.some((cell, i) => i >= dates.length && (plain(cell.text) === "date" || above.some(over(cell))))) return null;
  const others = above.filter((a) => lettered(a) && !dates.some((cell) => over(cell)(a)));
  return columnsOf([...dates.map((cell) => ({ ...cell, text: `${above.filter(over(cell)).map((a) => a.text).join(" ")} date` })), ...others].sort((a, b) => a.x - b.x), []);
}
