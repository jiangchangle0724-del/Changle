/**
 * A statement in a PDF, read into lines (IMP-3): from the runs of text on its pages (web/pdf.ts,
 * pdftext.ts) to the transactions it lists and the balances it states.
 *
 * A PDF has no columns, only text at places. What this reader goes by:
 *
 * - The table of transactions is found by its row of column names ("DATE", "DESCRIPTION",
 *   "AMOUNT ($)"; a second row above it may say which date is which). A statement whose table
 *   has no such row is refused (`layout-unclear`), not guessed at.
 * - A line of the table starts with a date where the date column is, and ends with an amount
 *   where an amount column is. What stands between is its description. A line under it that
 *   starts where descriptions start, with no date and no amount, is more of the same line.
 * - A bank account's table may give its day once, for all that is posted on it: a line there with
 *   an amount and no date has the day of the line before it. Its wording may take two lines, the
 *   amounts beside the first (the name comes under it) or beside the last (the name comes with
 *   them); which of the two a statement does, its own lines show.
 * - The dates may stand after a column that numbers the lines, or after the amounts.
 * - Money: a column of withdrawals or debits is money out and one of deposits or credits money
 *   in. With one column for both, "CR" is money in and "DR" money out; a plain number is money
 *   out on a card's statement (a purchase raises what is owed) and money in on a bank account's;
 *   a minus turns it round.
 * - The balances are read where the statement names them ("Previous balance", "New balance",
 *   "Opening balance"…), a label and the amount beside it. A card's balance is what is owed, so
 *   it is a negative balance here unless it says "CR".
 * - A date without a year takes it from the statement's own date or period: the latest year that
 *   does not put the line after the statement's end.
 *
 * Nothing is taken on trust: what comes back goes through the same check as any import, the
 * opening balance plus the lines against the closing balance (ACC-2, reconcile.ts). A line that
 * starts like a transaction and could not be read is counted (`unread`), never dropped silently.
 *
 * Built from the layout of the operator's own statements, passed on as invented copies (IMP-9).
 * The first was a credit card's (25 November 2026). The second, a bank's statement of a chequing
 * and a savings account (20 December 2026), names its columns over two lines ("Amounts deducted" over
 * "from your account ($)"), so a column's name is read with the line above it; and it goes through
 * each account under a heading with its number ("Chequing Account # …"), so each comes back as a
 * statement of its own.
 */
import { dayNumber, parseDay, type DateStyle, type Day } from "./dates";
import type { AccountKind, ParsedLine, ParsedStatement, ReadResult, Warning } from "./model";
import { parseAmount } from "./money";
import { MAX_LINES } from "./ofx";
import { said as takenApart } from "./how";
import { linesOf, type PdfLine, type PdfPage, type PdfRun } from "./pdftext";
import { runningBalances } from "./reconcile";
import { lastFour, maskNumbers, tidy } from "./text";

/** What the caller knows before the file is read: the kind and currency of the account it is for. */
export type PdfHints = { kind?: AccountKind; currency?: string };

/**
 * Runs that stand together on a line: a word, a sentence, an amount. A gap of seven tenths of the type's height starts
 * the next one: the space between two words is under a third of it, and columns stand further apart than that.
 */
type Cell = { text: string; x: number; right: number; h: number; /** what it was made of, while its text is all of it */ runs?: PdfRun[] | undefined };
const CELL_GAP = 0.7;

/** Print has many dashes ("–$200.00", "Dec 1 — Dec 31") and letters set as one ("ﬁ"): read as the plain ones. */
const typed = (text: string): string => text.replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, "-").replace(/[\ufb00-\ufb06]/g, (joined) => joined.normalize("NFKC"));

function cellsOf(line: Pick<PdfLine, "runs">): Cell[] {
  const cells: (Cell & { runs: PdfRun[] })[] = [];
  for (const run of line.runs) {
    const last = cells[cells.length - 1];
    const tall = Math.max(run.h, last?.h ?? 0, 1);
    if (last && run.x - last.right < tall * CELL_GAP) {
      const apart = run.x - last.right >= tall * 0.25 && !/\s$/.test(last.text) && !/^\s/.test(run.text);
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
function partedAt(cell: Cell, start: number, slack: number): [string, string] {
  if (cell.right <= start - slack || !cell.runs?.some((run) => run.x >= start - slack)) return [cell.text, ""];
  const nearest = cell.runs.reduce((a, b) => (Math.abs(b.x - start) < Math.abs(a.x - start) ? b : a)).x;
  const edge = Math.abs(nearest - start) <= slack ? nearest : start;
  const text = (runs: PdfRun[]): string => cellsOf({ runs }).map((part) => part.text).join(" ");
  return [text(cell.runs.filter((run) => run.x < edge)), text(cell.runs.filter((run) => run.x >= edge))];
}

/** Text as its words are compared: no accents, no capitals. */
const plain = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------------------------------
// Amounts
// ---------------------------------------------------------------------------------------------

/** An amount as printed: how much, whether a minus (or brackets) stood on it, and whether "CR" or "DR" did. */
type Money = { value: number; minus: boolean; way: "CR" | "DR" | null };

/**
 * The amount these words end with, and how many of them it takes; null when they do not end with one. An amount
 * here has its cents ("83.58", not "83"): a store's number or a day at the end of a description is not money.
 */
function endAmount(words: readonly string[], currency: string, decimal: "." | ","): { money: Money; used: number } | null {
  let at = words.length - 1;
  let way: Money["way"] = null;
  const marked = /^(cr|dr|od)\.?$/i.exec(words[at] ?? "");
  if (marked && at > 0) {
    way = marked[1]!.toLowerCase() === "cr" ? "CR" : "DR";
    at--;
  }
  let text = words[at];
  if (text === undefined) return null;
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
  if (at > 0 && /^(?:[-+−(]?[A-Z]{0,3}\$|[-+−])$/.test(words[at - 1]!)) text = `${words[--at]}${text}`;
  const value = parseAmount(text, currency, { decimal });
  if (value === null) return null;
  return { money: { value: Math.abs(value), minus: value < 0, way }, used: words.length - at };
}

/** A cell that is one amount and nothing else. */
function amountOf(cell: Cell, currency: string, decimal: "." | ","): Money | null {
  // ("= $3,664.79", under a sum)
  const words = cell.text.replace(/^=\s*/, "").split(" ");
  const got = endAmount(words, currency, decimal);
  return got && got.used === words.length ? got.money : null;
}

type NumberRole = "amount" | "out" | "in" | "balance";

/** An amount of a line with our sign: plus is into the account. `credit`: the statement is a credit card's. */
function signed(money: Money, role: "amount" | "out" | "in", credit: boolean): number {
  const turned = (value: number): number => (money.minus ? -value : value);
  if (role === "out") return turned(-money.value);
  if (role === "in") return turned(money.value);
  if (money.way) return turned(money.way === "CR" ? money.value : -money.value);
  return turned(credit ? -money.value : money.value);
}

/** A balance with our sign. A card's is what is owed, unless it says "CR"; a bank account's is what is there, unless it says "DR" or "OD". */
function balanceOf(money: Money, credit: boolean): number {
  const turned = (value: number): number => (money.minus ? -value : value);
  if (money.way) return turned(money.way === "CR" ? money.value : -money.value);
  return turned(credit ? -money.value : money.value);
}

// ---------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------

/** A date as written: `full` has its year; `short` waits for the statement's. `numbers`: written in numbers only, month and day in an order to be settled. */
type Written = { raw: string; full: boolean; numbers: boolean };

const WORD = "[A-Za-z\\u00C0-\\u017F]{3,9}";
const DATE_FORMS: readonly { form: RegExp; full: boolean; numbers: boolean }[] = [
  { form: /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?!\d)/, full: true, numbers: true },
  { form: /^\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})(?!\d)/, full: true, numbers: true },
  { form: new RegExp(`^${WORD}\\.? ?\\d{1,2},? \\d{4}(?!\\d)`), full: true, numbers: false },
  { form: new RegExp(`^\\d{1,2}[ -]${WORD}\\.?,?[ -]\\d{4}(?!\\d)`), full: true, numbers: false },
  { form: new RegExp(`^${WORD}\\.? ?\\d{1,2}(?![\\d/]|[.,]\\d)`), full: false, numbers: false },
  { form: new RegExp(`^\\d{1,2}[ -]${WORD}\\.?(?![A-Za-z\\u00C0-\\u017F])`), full: false, numbers: false },
  { form: /^\d{1,2}\/\d{1,2}(?![\d/]|[.,]\d)/, full: false, numbers: true },
];

/** Is this one real day, in some year and some order? (2000 has a 29th of February.) */
const isDate = (written: Written): boolean => {
  if (!written.numbers) return parseDay(written.full ? written.raw : `${written.raw} 2000`, "MDY") !== null;
  if (/^\d{4}/.test(written.raw)) return parseDay(written.raw.replace(/[/.]/g, "-"), "YMD") !== null;
  const whole = written.full ? written.raw : `${written.raw}/2000`;
  return parseDay(whole, "MDY") !== null || parseDay(whole, "DMY") !== null;
};

/** The dates a text starts with, at most `most` of them, and what follows them. */
function leadingDates(text: string, most: number): { dates: Written[]; rest: string } {
  const dates: Written[] = [];
  let rest = text;
  while (dates.length < most) {
    let found: Written | null = null;
    for (const { form, full, numbers } of DATE_FORMS) {
      const m = form.exec(rest);
      if (!m) continue;
      const written = { raw: m[0], full, numbers };
      if (!isDate(written)) continue;
      found = written;
      break;
    }
    if (!found) break;
    dates.push(found);
    rest = rest.slice(found.raw.length).trimStart();
  }
  return { dates, rest };
}

/** Every date with its year in a text, in the order they stand. */
function fullDates(text: string, style: DateStyle): Day[] {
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
const AFTER_END = 7;

/** The day a written date is. One without a year is the latest such day that is not past the statement's end. */
function dayOf(written: Written, style: DateStyle, end: Day | undefined): Day | null {
  if (written.full) {
    if (!written.numbers) return parseDay(written.raw, "MDY");
    return /^\d{4}/.test(written.raw) ? parseDay(written.raw.replace(/[/.]/g, "-"), "YMD") : parseDay(written.raw, style);
  }
  if (!end) return null;
  const year = Number(end.slice(0, 4));
  for (const y of [year, year - 1]) {
    const day = written.numbers ? parseDay(`${written.raw}/${y}`, style) : parseDay(`${written.raw} ${y}`, "MDY");
    if (day && dayNumber(day) <= dayNumber(end) + AFTER_END) return day;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// The row of column names
// ---------------------------------------------------------------------------------------------

type Columns = {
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
};

const numberRole = (text: string): NumberRole | null =>
  /withdraw|debit|deduct|retrait|sortie|(?:paid|funds|money) out|支出|借方/.test(text)
    ? "out"
    : /deposit|credit|\badded\b|depot|entree|(?:paid|funds|money) in\b|存入|收入|贷方/.test(text)
      ? "in"
      : /balance|solde|余额/.test(text)
        ? "balance"
        : /amount|montant|金额/.test(text)
          ? "amount"
          : null;

/** Does a cell have a letter in it, or the sign for a number? What has none stands under no name and is no name: a page's number, a mark in the margin. */
const lettered = (cell: Cell): boolean => /[\p{L}#]/u.test(cell.text);

/** Two names of dates set so close that they came as one cell ("Trans. Date Eff. Date"), each with its own place. */
function datesApart(cell: Cell): Cell[] {
  const m = /^(.{0,14}\bdate)\s*(\S.{0,14}\bdate|date)$/i.exec(cell.text);
  if (!m) return [cell];
  // (where the file sets it, or as far along as its letters are)
  const about = cell.x + ((cell.right - cell.x) * (cell.text.length - m[2]!.length)) / cell.text.length;
  const x = cell.runs?.find((run) => Math.abs(run.x - about) <= 12 && m[2]!.startsWith(tidy(run.text)))?.x ?? about;
  return [{ ...cell, text: m[1]!, right: x }, { ...cell, text: m[2]!, x }];
}

/** A row of column names: short cells, a date first, and a column of money to its right. `above` is the line over it, which may finish the names ("POSTING" over "DATE"). */
function columnsOf(row: readonly Cell[], above: readonly Cell[]): Columns | null {
  const cells = row.flatMap(datesApart);
  if (cells.length < 3) return null;
  const columns: Columns = { dates: [], description: null, numbers: [], after: false, aside: [] };
  for (const cell of cells) {
    const text = plain(cell.text);
    if (text.length > 32) continue;
    const over = above
      .filter((a) => a.x <= cell.right + 6 && a.right >= cell.x - 6 && a.text.length <= 32)
      .map((a) => plain(a.text))
      .join(" ");
    // (a column's name can be set over two lines, "Amounts deducted" over "from your account ($)": what its own line
    // doesn't say, the two together may; never for the date or the descriptions, whose line above can say anything)
    const named = /\bdate\b|日期|description|detail|particular|transaction|activity|libelle|operation|说明|摘要|交易/.test(text);
    const role = numberRole(text) ?? (named || !over ? null : numberRole(`${over} ${text}`));
    if (/\bdate\b|日期/.test(text) && !role) columns.dates.push({ x: cell.x, posted: /post|inscri|report|入账|记账/.test(`${over} ${text}`) });
    else if (role) columns.numbers.push({ role, x: cell.x, right: cell.right });
    else if (columns.description === null && /description|detail|particular|transaction|activity|libelle|operation|说明|摘要|交易/.test(text)) columns.description = cell.x;
    else if (cell === cells[0] && /^(?:ref|reference|item|line|no|n°|#)\b[ .#]*(?:no|number|#)?\.?$|^#$/.test(text)) columns.numbered = cell.x;
    else if (columns.description !== null) columns.aside.push({ x: cell.x, right: cell.right, trade: /categor|类别|分类/.test(`${over} ${text}`) });
  }
  const { dates, numbers } = columns;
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
function columnsOver(row: readonly Cell[], above: readonly Cell[]): Columns | null {
  const cells = row.flatMap(datesApart), over = (cell: Cell) => (a: Cell): boolean => a.x <= cell.right && a.right >= cell.x;
  // (what else is on the lower line stands under none of the names: a panel beside the table)
  const dates = cells.filter((cell, i) => i < 2 && plain(cell.text) === "date");
  if (!dates.length || cells.some((cell, i) => i >= dates.length && (plain(cell.text) === "date" || above.some(over(cell))))) return null;
  const others = above.filter((a) => lettered(a) && !dates.some((cell) => over(cell)(a)));
  return columnsOf([...dates.map((cell) => ({ ...cell, text: `${above.filter(over(cell)).map((a) => a.text).join(" ")} date` })), ...others].sort((a, b) => a.x - b.x), []);
}

// ---------------------------------------------------------------------------------------------
// Lines of the table
// ---------------------------------------------------------------------------------------------

/** A line of the table. `money` is empty when no amount stands on it; `dates` when it gives none. */
type Row = { dates: Written[]; words: string; trade: string; money: Partial<Record<NumberRole, Money>> };

/** How far a date may start from where its column does. */
const DATE_SLACK = 8;

/** A line of the table: null when it is not one. It has a date where the dates are; its amounts may be on another line, or be missing. */
function rowOf(cells: readonly Cell[], columns: Columns, currency: string, decimal: "." | ","): Row | null {
  let line = [...cells];
  if (columns.after) {
    const at = line.findIndex((cell) => Math.abs(cell.x - columns.dates[0]!.x) <= DATE_SLACK * 2 && leadingDates(cell.text, 1).dates.length > 0);
    if (at < 1) return null;
    const { dates, rest } = leadingDates(line[at]!.text, 1);
    line = [...line.slice(0, at), ...(rest === "" ? [] : [{ ...line[at]!, text: rest, runs: undefined }]), ...line.slice(at + 1)];
    return { dates, ...moneyOf(line, columns, currency, decimal) };
  }
  if (columns.numbered !== undefined && line[0] && Math.abs(line[0].x - columns.numbered) <= DATE_SLACK) {
    // (the line's number, a cell of its own or run together with the dates)
    const rest = line[0].text.replace(/^\d{1,5}(?!\d)\s*/, "");
    if (rest === line[0].text) return null;
    if (rest === "") line.shift();
    else line[0] = { ...line[0], x: columns.dates[0]!.x, text: rest, runs: undefined };
  }
  const first = line[0];
  if (!first || Math.abs(first.x - columns.dates[0]!.x) > DATE_SLACK) return null;
  const lead = leadingDates(first.text, columns.dates.length);
  if (!lead.dates.length) return null;
  const rest: Cell[] = line.slice(1);
  // the second date, set as a cell of its own: where its column is, or anywhere before the descriptions start
  if (lead.dates.length < columns.dates.length && lead.rest === "" && rest[0] && (Math.abs(rest[0].x - columns.dates[1]!.x) <= DATE_SLACK || rest[0].x < (columns.description ?? 0) - DATE_SLACK)) {
    const next = leadingDates(rest[0].text, 1);
    if (next.dates.length) {
      lead.dates.push(next.dates[0]!);
      if (next.rest === "") rest.shift();
      else rest[0] = { ...rest[0], text: next.rest, runs: undefined };
    }
  }
  if (lead.rest !== "") rest.unshift({ ...first, text: lead.rest, runs: undefined });
  return { dates: lead.dates, ...moneyOf(rest, columns, currency, decimal) };
}

/** A line's wording and its amounts, from the right: each amount goes to the column of money whose right edge is nearest its own. */
function moneyOf(cells: readonly Cell[], columns: Columns, currency: string, decimal: "." | ","): Omit<Row, "dates"> {
  // (a column after the last of the amounts is no part of the line's wording or of its money)
  const last = Math.max(...columns.numbers.map((n) => n.right)) + DATE_SLACK;
  const rest = cells.filter((cell) => cell.x <= last);
  const money: Row["money"] = {};
  const reach = columns.numbers.length === 1 ? 60 : 30;
  while (rest.length && Object.keys(money).length < columns.numbers.length) {
    const cell = rest[rest.length - 1]!;
    const words = cell.text.split(" ");
    const got = endAmount(words, currency, decimal);
    if (!got) break;
    const column = columns.numbers.filter((n) => !(n.role in money) && Math.abs(n.right - cell.right) <= reach).sort((a, b) => Math.abs(a.right - cell.right) - Math.abs(b.right - cell.right))[0];
    if (!column) break;
    money[column.role] = got.money;
    if (got.used < words.length) {
      // (the amount was set against the words before it: those are the description's)
      rest[rest.length - 1] = { ...cell, text: words.slice(0, -got.used).join(" ") };
      break;
    }
    rest.pop();
  }
  // (the first of the columns beside the wording is where the wording ends)
  const [next, after] = [...columns.aside].sort((a, b) => a.x - b.x), beyond = next?.x ?? Infinity, end = (after?.x ?? Infinity) - DATE_SLACK;
  const parts = rest.map((cell, i): [string, string] => (i > 0 && cell.x >= beyond - DATE_SLACK ? ["", cell.x < end ? cell.text : ""] : partedAt(cell, beyond, DATE_SLACK)));
  const [words, beside] = [0, 1].map((side) => parts.map((part) => part[side]!).filter((text) => text !== "").join(" "));
  return { words: words!, trade: next?.trade ? beside! : "", money };
}

// ---------------------------------------------------------------------------------------------
// What the statement says of itself
// ---------------------------------------------------------------------------------------------

const OPENING = /^(?:(?:your )?(?:previous|prior|opening|beginning|starting|last)(?: statement| total| account)* balance|balance (?:(?:brought|carried) )?forward|solde (?:precedent|anterieur|reporte|d'ouverture)|上期(?:账单)?余额|期初余额)/;
const CLOSING = /^(?:(?:your |equals )?(?:new|closing|ending|final|statement|total)(?: new| statement| total| account)* balance|nouveau solde|solde (?:de cloture|final|de fermeture)|本期(?:账单)?余额|期末余额)/;
const PERIOD = /^(?:statement period|period covered|for the period|periode(?: du releve)?|账单周期)/;
const DATED = /^(?:statement date|closing date|period ending|date du releve|账单日)/;
const NUMBER = /^(?:(?:your )?(?:card|account) (?:number|no\.?|#)|numero de (?:carte|compte)|卡号|账号)(?![a-z])/;
/** A card's number as statements mask it, wherever it stands: "4510 55** **** 1234". */
const MASKED = /(?:^|\D)(?=[\d ]*[x*])[\dx*]{4}[ -]?[\dx*]{4}[ -]?[\dx*]{4}[ -]?(\d{4})(?!\d)/;
/** Two days with something between them, the last with its year: "NOV 24 TO DEC 23, 2026", "Nov. 30/26 - Dec. 31/26". */
const ONE_DAY = `(?:${WORD}\\.? ?\\d{1,2}(?:,? \\d{4}|/\\d{2})?|\\d{1,2}[ -]${WORD}\\.?(?:,?[ -]\\d{4})?|\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2})(?!\\d)`;
const RANGE = new RegExp(`(?:^|[^\\p{L}\\p{N}])(${ONE_DAY})\\s*(?:to|-|–|—|au|through|至)\\s*(${ONE_DAY})`, "giu");
/** Headings over a card's lines that say what kind they are. */
const PAYMENTS = /^(?:your |new )*payments?(?: received)?(?: (?:and|&) credits?)?$|^(?:vos )?paiements?$/;
const INTEREST = /^(?:your )?interest(?: charges?)?$|^(?:vos )?interets?$/;
/** A line of the table that is a sum of others, not one of them. */
const TOTAL = /^(?:sub-?total|totals?|sous-?total|小计|合计|总计)\b/;
const CARD = /mastercard|visa|american express|amex|credit card|credit limit|carte de credit|limite de credit|信用卡|信用额度/;

/**
 * Is a cell that starts with one of these names the name and nothing more? A date may follow it ("Previous balance,
 * Oct. 14, 2026"), a sentence may not ("Total balance for purposes of interest", "New balance not yet due").
 */
function isLabel(text: string, name: RegExp): boolean {
  const m = name.exec(text);
  if (!m) return false;
  const after = text
    .slice(m[0].length)
    .replace(/[\d\s.,:;()/\-]+/g, " ")
    .split(" ")
    .filter((word) => word !== "" && !/^(?:as|of|on|at|au|le|du|de|en|date|截至)$/.test(word) && parseDay(`${word} 1 2000`, "MDY") === null);
  return after.length === 0;
}

type Said = { opening?: Money; closing?: Money; period?: Day[]; dated?: Day; last4?: string; card: boolean };

/** An account a statement goes through, as its heading names it: its number's last four, and its kind when it says. */
type Heading = { last4?: string; kind?: AccountKind };
const HEADING = /\b(?:chequing|checking|savings|account|compte|cheques|epargne)\b[^#]{0,40}#\s*(\d[\d -]{5,}\d)/;

/**
 * A line that names an account and its number, with no amount on it ("Primary Chequing Account # 1234 5678-901"):
 * the lines under it are that account's. A line of figures (a summary's row) is not a heading.
 */
function headingOf(cells: readonly Cell[], currency: string, decimal: "." | ","): Heading | null {
  if (cells.some((cell) => amountOf(cell, currency, decimal))) return null;
  const text = plain(cells.map((cell) => cell.text).join(" "));
  const number = HEADING.exec(text)?.[1];
  const last4 = number ? lastFour(number) : "";
  if (last4.length !== 4) return null;
  const kind: AccountKind | undefined = /chequing|checking|cheques/.test(text) ? "chequing" : /savings|epargne/.test(text) ? "savings" : undefined;
  return { last4, ...(kind ? { kind } : {}) };
}

/** The period a text gives, when it gives one that a statement could cover; the first of its days can leave the year to the last. */
function rangeOf(text: string): [Day, Day] | null {
  const read = (day: string, year?: number): Day | null => {
    const whole = day.replace(/\/(\d{2})$/, ", 20$1");
    if (/^\d{4}/.test(whole)) return parseDay(whole.replace(/[/.]/g, "-"), "YMD");
    return /\d{4}$/.test(whole) ? parseDay(whole, "MDY") : year ? parseDay(`${whole} ${year}`, "MDY") : null;
  };
  for (const [, first, last] of text.matchAll(RANGE)) {
    const to = read(last!);
    if (!to) continue;
    const year = Number(to.slice(0, 4));
    const from = [read(first!, year), read(first!, year - 1)].find((day) => day !== null && day <= to);
    if (from && dayNumber(to) - dayNumber(from) <= 130) return [from, to];
  }
  return null;
}

/** The first amount that stands by itself to the right of a label, on its line. */
function beside(cells: readonly Cell[], at: number, currency: string, decimal: "." | ","): Money | undefined {
  for (const cell of cells.slice(at + 1)) {
    const money = amountOf(cell, currency, decimal);
    if (money) return money;
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------
// The reader
// ---------------------------------------------------------------------------------------------

/** A card's words for a payment it received. */
const THANKED = /\b(?:thank you|merci)\b/;

/**
 * Gives amounts printed without a sign the one their balances give them: each is what takes the balance before it to
 * the one beside it, up or down. True when every line had its answer, and then they are changed; else none is.
 */
function signedBy(lines: ParsedLine[], opening: number | undefined): boolean {
  const sizes: number[] = [];
  let before = opening;
  for (const line of lines) {
    if (before === undefined || line.balance === undefined || Math.abs(line.balance - before) !== Math.abs(line.amount)) return false;
    sizes.push(line.balance - before);
    before = line.balance;
  }
  lines.forEach((line, i) => (line.amount = sizes[i]!));
  return true;
}

/** How far below a line of the table a second line of its wording may stand, in heights of its type. */
const NEXT_LINE = 1.7;

export function readPdfStatement(pages: readonly PdfPage[], hints: PdfHints = {}): ReadResult {
  const currency = hints.currency ?? "CAD";
  const laid = pages.map((page) => linesOf(page).map((line) => ({ y: line.y, h: line.h, cells: cellsOf(line) })).filter((line) => line.cells.length));
  const everything = laid.flat();
  // how this statement writes its cents: with a point, or with a comma
  let [points, commas] = [0, 0];
  for (const line of everything) {
    for (const cell of line.cells) {
      if (/\d\.\d{2}(?:\D{0,4})$/.test(cell.text)) points++;
      else if (/\d,\d{2}(?:\D{0,4})$/.test(cell.text)) commas++;
    }
  }
  const decimal = commas > points ? "," : ".";

  // --- the table: its rows of names, and the lines under each
  /**
   * A line of the table, the lines of wording under it, whether the first of its two dates is the day it was posted,
   * the account it is under (`section`: 0 when the statement names none), and the heading it is under on a card's.
   */
  type Found = { row: Row; memo: string[]; postedFirst: boolean; section: number; under: "payments" | "interest" | "" };
  const found: Found[] = [];
  /** The accounts the table goes through, by the headings that name them; the first stands for none named. */
  const sections: Heading[] = [{}];
  let section = 0;
  /** Lines that start like one and could not be read, under each account. */
  const unreadIn = new Map<number, number>();
  const unreadOne = () => unreadIn.set(section, (unreadIn.get(section) ?? 0) + 1);
  let columns: Columns | null = null;
  let tables = 0;
  let everyTableBanked = true;
  /** Is it a bank account's table, with a column of money out or in? A day there can stand for the lines after it. */
  let banked = false;
  let day: Written[] = [];
  let under: Found["under"] = "";
  /** Where a line's second line of wording stands: under its amounts, or before them. Not known until a line shows it. */
  let names: "under" | "before" | null = null;
  /** Has the table said its closing balance? What stands under that with an amount and no day is no line of it. */
  let closed = false;
  for (const page of laid) {
    /** `last`: the line of the table just read. `head`: wording whose amounts are still to come, with its day. `end`: how far down the table has come. */
    const at: { last: { found: Found; y: number; h: number } | null; head: { dates: Written[]; words: string; dated: boolean } | null; end: { y: number; h: number } | null } = { last: null, head: null, end: null };
    const drop = () => {
      if (at.head?.dated) unreadOne();
      at.head = null;
    };
    const take = (row: Row, line: { y: number; h: number }): void => {
      const one: Found = { row, memo: [], postedFirst: columns!.dates.length === 2 && columns!.dates[0]!.posted, section, under };
      found.push(one);
      at.last = { found: one, y: line.y, h: line.h };
      at.head = null;
      at.end = line;
      if (row.dates.length) day = row.dates;
    };
    for (let n = 0; n < page.length; n++) {
      const line = page[n]!;
      // the line above this one, past what only stands beside it (a mark in the margin, a panel)
      const [left, right] = [line.cells[0]!.x, line.cells.at(-1)!.right];
      const before = page.slice(Math.max(0, n - 3), n).reverse().find((one) => one.cells.some((cell) => lettered(cell) && cell.x <= right && cell.right >= left));
      const above = before && line.y - before.y <= Math.max(line.h, before.h, 1) * 2.5 ? before.cells : [];
      /** The line from its first word on. */
      const worded = line.cells.slice(line.cells.findIndex(lettered));
      const named = columnsOf(worded, above) ?? columnsOver(worded, above);
      if (named) {
        columns = named;
        banked = named.numbers.some((number) => number.role === "out" || number.role === "in");
        tables++;
        everyTableBanked &&= banked;
        closed = false;
        drop();
        at.last = null;
        at.end = line;
        continue;
      }
      // (a mark in the margin, or a panel on either side of the table, is none of it)
      const [from, to] = columns
        ? [Math.min(columns.numbered ?? Infinity, columns.description ?? Infinity, ...columns.dates.map((date) => date.x)) - 2, Math.max(...columns.numbers.map((number) => number.right), ...columns.dates.map((date) => date.x)) + DATE_SLACK]
        : [-Infinity, Infinity];
      const cells = line.cells.filter((cell) => cell.right >= from && cell.x <= to), first = cells[0];
      if (!first) continue;
      const text = plain(cells.slice(Math.max(0, cells.findIndex(lettered))).map((cell) => cell.text).join(" "));
      if (PAYMENTS.test(text)) under = "payments";
      else if (INTEREST.test(text)) under = "interest";
      // (another heading of the kind, at the table's own edge: no line of it, and no words under one)
      else if (under && /charge|purchase|transaction|activit|credit|achat/.test(text) && first.x < (columns?.description ?? Infinity) - 4 && !(columns && rowOf(cells, columns, currency, decimal))) under = "";
      // a heading that names an account and its number: the lines under it are that account's, also after a page
      // that names it again ("(continued)")
      const heading = headingOf(cells, currency, decimal);
      if (heading) {
        const known = sections.findIndex((one) => one.last4 === heading.last4);
        section = known >= 0 ? known : sections.push(heading) - 1;
        closed = false;
        drop();
        at.last = null;
        at.end = line;
        continue;
      }
      // (a table goes on over the page, with or without its row of names again)
      if (!columns) continue;
      const near = (from: { y: number; h: number } | null, times: number): boolean => from !== null && line.y - from.y <= Math.max(line.h, from.h, 1) * times;
      const starts: number = columns.description ?? columns.dates[columns.dates.length - 1]!.x + 20;
      const row = rowOf(cells, columns, currency, decimal);
      if (row) {
        drop();
        if (Object.keys(row.money).length) take(row, line);
        // a day and words, and no amount: in a bank account's table its amount can stand beside the next line, the name
        else if (banked && row.words !== "") {
          at.head = { dates: row.dates, words: row.words, dated: true };
          at.last = null;
          at.end = line;
        } else {
          unreadOne();
          at.last = null;
        }
        continue;
      }
      if (first.x < starts - 4) {
        drop();
        at.last = null;
        continue;
      }
      if (!amountOf(cells[cells.length - 1]!, currency, decimal)) {
        const words = cells.map((cell) => cell.text).join(" ");
        if (/^\(?(?:continued|suite)\b/i.test(words)) continue;
        if (at.head && near(at.end, NEXT_LINE)) {
          at.head.words += ` ${words}`;
          at.end = line;
          continue;
        }
        drop();
        // Words between two amounts belong to the one above, or to the one still to come. Where a statement puts its
        // names is seen on its other lines; until then, words that only say how money moved want a name after them.
        if (banked && !closed && names !== "under" && (names === "before" || takenApart(words).who === "") && near(at.end, 3.5)) {
          at.head = { dates: day, words, dated: false };
          at.last = null;
          at.end = line;
        } else if (at.last && at.last.found.memo.length < 3 && near(at.last, NEXT_LINE)) {
          // more of the line above (not the long number some statements set there by itself)
          if (banked && !at.last.found.memo.length && takenApart(at.last.found.row.words).who === "") names ??= "under";
          if (/\p{L}/u.test(words)) at.last.found.memo.push(words);
          at.last = { found: at.last.found, y: line.y, h: line.h };
          at.end = line;
        } else at.last = null;
        continue;
      }
      // an amount, and no day: the day is the one before it, in a table that gives a day once
      const goesOn = banked && !closed && !columns.after && Math.abs(first.x - starts) <= DATE_SLACK * 2 && (at.end === null || near(at.end, 8));
      const rest = goesOn ? moneyOf(cells, columns, currency, decimal) : null;
      const label = plain(rest?.words ?? "");
      if (!rest || TOTAL.test(label) || !/\p{L}/u.test(rest.words) || (rest.money.out && rest.money.in) || !Object.keys(rest.money).length) {
        drop();
        at.last = null;
        continue;
      }
      if (rest.money.balance && !rest.money.out && !rest.money.in) {
        // the balance the table opens or closes with, on a line that needs no day
        drop();
        closed = isLabel(label, CLOSING);
        if (closed || isLabel(label, OPENING)) take({ dates: [], ...rest }, line);
        at.last = null;
        continue;
      }
      if (at.head) {
        if (at.head.dated) names = "before";
        take({ dates: at.head.dates, ...rest, words: `${at.head.words} ${rest.words}` }, line);
      } else if (day.length) take({ dates: day, ...rest }, line);
      else unreadOne();
    }
    drop();
  }
  if (!tables) return { ok: false, error: "layout-unclear" };
  if (found.length > MAX_LINES) return { ok: false, error: "too-long" };

  // --- the order of month and day, where dates are written in numbers only
  const numeric = found.flatMap((one) => one.row.dates).filter((written) => written.numbers && !/^\d{4}/.test(written.raw));
  const reads = (style: DateStyle): boolean => numeric.every((written) => parseDay(written.full ? written.raw : `${written.raw}/2000`, style) !== null);
  const [monthFirst, dayFirst] = [reads("MDY"), reads("DMY")];
  const style: DateStyle = monthFirst || !dayFirst ? "MDY" : "DMY";
  const dateWarnings = new Set<Warning>();
  if (numeric.length && monthFirst && dayFirst) dateWarnings.add("date-order-guessed");

  // --- what the statement says of itself: its balances, its period, its number, and whether it is a card's
  const said: Said = { card: false };
  let ranged: Day[] | undefined, masked: string | undefined, someDay: Day | undefined;
  laid.forEach((page, n) => {
    page.forEach((line, row) => {
      const whole = line.cells.map((c) => c.text).join(" ");
      ranged ??= rangeOf(whole) ?? undefined;
      if (n === 0) {
        masked ??= MASKED.exec(whole.toLowerCase())?.[1];
        if (!/due|expir|effective|valid|before|after|until/i.test(whole)) someDay ??= fullDates(whole, style)[0];
      }
      line.cells.forEach((cell, at) => {
        const text = plain(cell.text);
        // (the first page says what the statement is; the small print after it can name anything)
        if (n === 0 && CARD.test(text)) said.card = true;
        if (text.length > 80) return;
        /** What stands under a label, on the next line, where nothing stands beside it (something else can stand between, further along). */
        const under = (): string => page.slice(row + 1, row + 4).filter((next, i) => i === 0 || next.y - line.y <= Math.max(line.h, 1) * 2.5)
          .flatMap((next) => next.cells).find((c) => c.x <= cell.right + 12 && c.right >= cell.x - 12)?.text ?? "";
        if (!said.opening && isLabel(text, OPENING)) said.opening = beside(line.cells, at, currency, decimal);
        else if (!said.closing && isLabel(text, CLOSING)) said.closing = beside(line.cells, at, currency, decimal);
        if (!said.period && PERIOD.test(text)) {
          // (the two days of a period can be set as one run or as three; what else stands on the line comes after them)
          const days = fullDates(line.cells.slice(at).map((c) => c.text).join(" "), style);
          if (days.length >= 2) said.period = days.slice(0, 2);
          else said.dated ??= days[0];
        } else if (!said.dated && DATED.test(text)) said.dated = fullDates(line.cells.slice(at, at + 2).map((c) => c.text).join(" "), style)[0] ?? fullDates(under(), style)[0];
        if (!said.last4 && NUMBER.test(text)) {
          const beside = lastFour(line.cells.slice(at, at + 2).map((c) => c.text).join(" "));
          const digits = beside.length === 4 ? beside : lastFour(under());
          if (digits.length === 4) said.last4 = digits;
        }
      });
    });
  });
  // (a period is a period without the word for it; the year of the lines' days can come from any other day the first page gives)
  said.period ??= ranged;
  said.last4 ??= masked;
  // a table with a column of money out or in is a bank account's, whatever cards its first page offers
  const ofAccount = found.length > 0 && everyTableBanked;
  if (ofAccount) said.card = false;
  // --- the lines: one statement for each account the table goes through
  const groups = new Map<number, Found[]>();
  for (const one of found) groups.set(one.section, [...(groups.get(one.section) ?? []), one]);
  const several = groups.size > 1;
  const statements: ParsedStatement[] = [];
  let unread = [...unreadIn.values()].reduce((a, b) => a + b, 0);
  for (const [key, rows] of groups) {
    // (with one account, what the statement says of itself is that account's; with several, each says its own
    // balances in its table, on the lines that name them)
    const built = statementOf(rows, sections[key]!, unreadIn.get(key) ?? 0, several ? { card: said.card } : said);
    unread += built.unread;
    if (built.statement) statements.push(built.statement);
  }
  if (!statements.length) return { ok: false, error: unread ? "layout-unclear" : "no-lines" };
  return { ok: true, statements };

  /** One account's lines, read with the statement's dates, made into its statement; null with none read. */
  function statementOf(rows: Found[], heading: Heading, unreadBefore: number, says: Said): { statement: ParsedStatement | null; unread: number } {
    const kind: AccountKind | undefined = heading.kind ?? hints.kind ?? (says.card ? "credit" : undefined);
    const credit = kind === "credit";
    const [from, to] = [said.period?.[0], said.period?.[1] ?? said.dated];
    let openingSaid = says.opening, closingSaid = says.closing;
    /** The day of the line that states the opening balance: where the account's period starts, when none is said. */
    let openedOn: Day | undefined;
    const warnings = new Set<Warning>(dateWarnings);
    let unread = 0;
    const lines: ParsedLine[] = [];
    let unsigned = 0;
    let ways = 0;
    for (const { row, memo, postedFirst, under } of rows) {
      const days = row.dates.map((written) => dayOf(written, style, to ?? someDay));
      const posted = days[row.dates.length === 2 && postedFirst ? 0 : row.dates.length - 1];
      const other = row.dates.length === 2 ? days[postedFirst ? 1 : 0] : undefined;
      const { amount, out, in: into, balance } = row.money;
      if (!posted || (!amount && !out && !into)) {
        // A day that is no day, or one with no year where the statement gives none; or a line with a balance and no
        // amount ("Opening balance" set as a line of the table).
        const label = plain(row.words);
        if (balance && isLabel(label, OPENING)) {
          openingSaid ??= balance;
          openedOn ??= posted ?? undefined;
        } else if (balance && isLabel(label, CLOSING)) closingSaid ??= balance;
        else unread++;
        continue;
      }
      let value = 0;
      if (amount) {
        value = signed(amount, "amount", credit);
        if (amount.way || amount.minus) ways++;
        else unsigned++;
        // (what a card says it was paid is money in, also where it prints it as a plain number under "Your payments")
        if (credit && !amount.way && !amount.minus && (under === "payments" || THANKED.test(plain(row.words)))) value = amount.value;
      }
      if (out) value += signed(out, "out", credit);
      if (into) value += signed(into, "in", credit);
      // (interest listed by what it was charged on: "REGULAR PURCHASES", under "Your interest")
      const interest = credit && under === "interest" && !/interest|interet/.test(plain(row.words)) ? "INTEREST " : "";
      const line: ParsedLine = { posted, amount: value, description: tidy(maskNumbers(interest + row.words)) };
      if (other && other !== posted) line.date = other;
      if (row.trade) line.trade = tidy(row.trade, 60);
      if (memo.length) line.memo = tidy(maskNumbers(memo.join(" ")));
      if (balance) line.balance = balanceOf(balance, credit);
      lines.push(line);
    }
    if (!lines.length) return { statement: null, unread };
    // Oldest first. A statement that lists the newest first is turned round. One with no balances is then put in the
    // order of its days, lines of one day staying as they stood: a card's statement lists each card by itself. One with
    // a balance after every line is left in the order the balances follow.
    let [later, earlier] = [0, 0];
    for (let i = 1; i < lines.length; i++) {
      const step = dayNumber(lines[i]!.posted) - dayNumber(lines[i - 1]!.posted);
      if (step > 0) later++;
      else if (step < 0) earlier++;
    }
    if (earlier > later) lines.reverse();
    if (!lines.some((line) => line.balance !== undefined)) lines.sort((a, b) => dayNumber(a.posted) - dayNumber(b.posted));
    let opening = openingSaid ? balanceOf(openingSaid, credit) : undefined;
    let closing = closingSaid ? balanceOf(closingSaid, credit) : undefined;
    // one column for both ways, on a bank account, and not one line that says which way it went: the balances may
    if (!credit && unsigned > 0 && ways === 0 && !signedBy(lines, opening)) warnings.add("sign-guessed");
    if (opening === undefined || closing === undefined) {
      // the balances printed beside the lines say both, one on every line or one a day; where they do not follow from
      // the amounts and the opening one is stated, the last of them is still what the account ended with: the sum that
      // then does not agree is seen in the preview
      const run = runningBalances(lines);
      if (run && run.breaksAt === undefined) [opening, closing] = [opening ?? run.opening, closing ?? run.closing];
      else if (run && opening !== undefined && lines.at(-1)!.balance !== undefined) closing ??= run.closing;
    }
    if (opening === undefined || closing === undefined) warnings.add("no-closing-balance");
    if (unreadBefore + unread) warnings.add("lines-left-out");
    const last4 = heading.last4 ?? said.last4;
    const begins = from ?? openedOn;
    const statement: ParsedStatement = {
      parser: "pdf",
      account: { ...(kind ? { kind } : {}), currency, ...(last4 ? { last4 } : {}) },
      ...(begins ? { from: begins } : {}),
      ...(to ? { to, closingAsOf: to } : {}),
      ...(opening === undefined ? {} : { opening }),
      ...(closing === undefined ? {} : { closing }),
      lines,
      unread: unreadBefore + unread,
      warnings: [...warnings],
    };
    return { statement, unread };
  }
}
