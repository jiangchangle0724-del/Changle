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
import { askedIn } from "./cardbill";
import { currencyNamed, currencySaid } from "./currency";
import { addDays, dayNumber, parseDay, type DateStyle, type Day } from "./dates";
import type { AccountKind, ParsedLine, ParsedStatement, ReadResult, Warning } from "./model";
import { MAX_LINES } from "./ofx";
import { said as takenApart } from "./how";
import {
  AFTER_END, amountOf, balanceOf, type Cell, cellsOf, type Columns, columnsOf, columnsOver, dayIn, dayOf, endAmount, fullDates, leadingDates, lettered,
  type Money, type NumberRole, partedAt, plain, signed, WORD, type Written,
} from "./pdfcells";
import { anyones, COMES_IN, linesOfEach, PAID, whoPays, wordsOf as saidIn } from "./kinds";
import { inRows, type Line } from "./pdfrows";
import { linesOf, type PdfPage } from "./pdftext";
import { reconcile, runningBalances } from "./reconcile";
import { isTotals } from "./sums";
import { lastFour, maskNumbers, tidy, wordsOf } from "./text";

/**
 * What the caller knows before the file is read: the kind and currency of the account it is for, and what day it is. And
 * what the person says of what the pages leave open: which comes first, the month or the day, and whether its amounts,
 * printed with no sign, are money out and not in (`turned`). `places`: for pages made of pictures (scans.ts), to be told
 * where each line stands; there days that nowhere say their year are the last such days there have been.
 */
export type PdfHints = { kind?: AccountKind; currency?: string; today?: Day; days?: DateStyle; turned?: boolean; places?: Map<ParsedLine, Place> };
/** Where a line stands: on which page, from the foot of its first line of text (`y`) to the foot of its last (`y1`), in letters as high as `h`. */
export type Place = { page: number; y: number; y1: number; h: number };

// ---------------------------------------------------------------------------------------------
// Lines of the table
// ---------------------------------------------------------------------------------------------

/** A line of the table. `money` is empty when no amount stands on it; `dates` when it gives none. */
type Row = { dates: Written[]; words: string; trade: string; money: Partial<Record<NumberRole, Money>> };

/** A line as it is shown to the person when it could not be read. */
const wordsIn = ({ dates, words }: Pick<Row, "dates" | "words">): string => [...dates.map((date) => date.raw), words].join(" ");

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
    const next = leadingDates(rest[0].text, 1, lead.dates[0]);
    if (next.dates.length) {
      lead.dates.push(next.dates[0]!);
      if (next.rest === "") rest.shift();
      else rest[0] = { ...rest[0], text: next.rest, runs: undefined };
    }
  }
  if (lead.rest !== "") rest.unshift({ ...first, text: lead.rest, runs: undefined });
  return { dates: lead.dates, ...moneyOf(rest, columns, currency, decimal) };
}

/** Is it a number in a column of its own between the day and the wording, a cheque's? It is no part of a line. */
const isCode = (cell: Cell, { coded, description }: Columns): boolean =>
  coded !== undefined && cell.x >= coded - DATE_SLACK && cell.x < (description ?? Infinity) - DATE_SLACK && /^[\d-]+$/.test(cell.text);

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
    const whole = amountOf(cell, currency, decimal), got = whole ? { money: whole, used: words.length } : endAmount(words, currency, decimal);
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

const OPENING = /^(?:(?:your )?(?:previous|prior|opening|beginning|starting|last)(?: statement| total| account)* balance|balance (?:(?:brought|carried) )?forward|(?:your )?balance (?:from|on) (?:your |the )?(?:last|previous|prior) statement|(?:votre )?(?:solde (?:precedent|anterieur|reporte|initial|d.ouverture|au debut|(?:du|au) (?:dernier releve|releve precedent))|ancien solde)|上期(?:账单)?余额|期初余额)/;
const CLOSING = /^(?:(?:your |equals )?(?:new|closing|ending|final|statement|total)(?: new| statement| total| account)* balance|(?:votre )?(?:nouveau solde|solde (?:de cloture|final|de fermeture|total|a la fin|du releve))|本期(?:账单)?余额|期末余额)/;
/** Anything called a balance, or what is owed; and what is no balance the account began or ended with. */
const SOME_BALANCE = /\b(?:balance|owing|owed|solde)\b|\b(?:amount|total) due\b|\bbrought forward\b|\b(?:opening|closing) total\b|余额/;
const OTHER_SUM = /\b(?:available|average|minimum|min|limit|transfers?|interest|overdraft|deposits?|withdrawals?|credits?|debits?|fees?|purchases?|payments?|promotional|advances?|past due|disponible|moyen)\b|可用|最低/;
const PERIOD = /^(?:statement period|period covered|for the period|periode(?: du releve)?|账单周期)/;
const DATED = /^(?:statement date|closing date|period ending|date du releve|账单日)/;
const NUMBER = /^(?:(?:your )?(?:card|account) (?:number|no\.?|#)|numero de (?:carte|compte)|[卡账帐賬帳][号號]|账户号码|[賬帳]戶號碼)(?![a-z])/;
/** A card's number as statements mask it, wherever it stands: "4510 55** **** 1234". */
const MASKED = /(?:^|\D)(?=[\d ]*[x*])[\dx*]{4}[ -]?[\dx*]{4}[ -]?[\dx*]{4}[ -]?(\d{4})(?!\d)/;
/**
 * A bank account's number where it stands further into a line, said more loosely: "Transit 00123 Account no. 1234567",
 * "Everyday Chequing 1234-5678901". Only from what stands over the table, and only where no plain label gives it: a
 * number further down can be anybody's.
 */
const NUMBER_IN = /(?:^|[^a-z])(?:(?:account|acct|a\/c) ?(?:number|no\.?|#)|numero de compte|folio)\s*:?\s*([\dx*][\dx* -]{2,}\d)(?![\d-]|[.,]\d)/;
const NUMBER_AFTER = /(?:^|[^a-z])(?:chequing|checking|cheques|(?:e-?)?savings|epargne|account|compte|支票账户|储蓄账户)(?: statement)?\s*(?:no\.?|number|#)?\s*:?\s*\(?(\d[\d -]{5,}\d)(?![\d-]|[.,]\d)/;
const NUMBER_BEFORE = /^(\d[\d -]{5,}\d)\s*[-:]?\s(?=[a-z\d ]{0,30}\b(?:chequing|checking|cheques|e?savings|epargne|account|compte)\b)/;
/** The words such a number stands beside or under, and a cell that holds one and nothing else. */
const NUMBER_NEXT = /(?:^|[^a-z])(?:chequing|checking|cheques|(?:e-?)?savings|epargne|account|acct|a\/c|compte|folio|支票账户|储蓄账户)(?: ?(?:number|no\.?|#))?\s*:?$/;
const ALONE = /^[\dx*][\dx* -]{5,}\d$/;
/** What looks like the number of an account, and is a telephone's or a day. */
const NO_NUMBER = /^(?:1[ -])?\d{3}[ -]\d{3}[ -]\d{4}$|^(?:19|20)\d{2}[ -]?\d{2}[ -]?\d{2}(?!\d)/;
const TOLL_FREE = /^1[ -]\d{3}[ -]\d{3}[ -]\d{4}$/, IN_THREES = /^\d{3}[ -]\d{3}[ -]\d{4}$/;
/** "Account ending in 4567", "Visa Card ending 1-01234", "Everyday Chequing •••• 4567": what it is, and its last four. Not the account something is paid from. */
const ENDING = /^(?!.*\b(?:from|pay|paid|payments?|autopay|debit)\b)(?:.*[^a-z])?(card|mastercard|visa|account|acct|chequing|checking|savings)\b(?:[^\d]{0,14}\bend(?:ing|s)\b[^\d]{0,8}(?:\d{1,2}-)?\d?|[^a-z\d]{0,3}[x*•●·.…]{2,}[ -]?)(\d{4})(?!\d)/;
/** The marks and the four figures by themselves, as a bank's page sets them beside an account's name, or under it. */
const ITS_END = /^\(?[x*•●·.…]{2,}[ -]?\d{4}\)?$/;
/** The two kinds of bank account, where a statement names itself or its account: a few words, not a sentence of an offer. */
const CHEQUING = /\b(?:chequing|checking|cheques)\b|支票账户/, SAVINGS = /\b(?:e-?savings|savings?|saver|epargne)\b|储蓄/;
/** A bank can have "savings" in its own name: that says nothing of the account. */
const BANK_NAME = /\bsavings (?:(?:federal )?credit union|bank|trust|institution|society|(?:and|&) (?:loan|credit union))\b/g;
/** An account's own name ends in "account", or stands beside "Account type"; and the words of one that is only spoken of: the other end of a transfer, what is offered. */
const NAMED = /(?:^|[^a-z])(?:account|acct|a\/c|compte)$|^compte\b|账户$/, TYPED = /^(?:account|product)(?: (?:type|name))?\s*:?$/;
const NAME_TAIL = /(?:\s+(?:statement|summary|details|activity))?(?:\s*(?:number|no\.?|#))?\s*:?(?:\s*[\dx*][\dx* -]*)?$/;
const SPOKEN_OF = /^(?!(?:account )?statement (?:for|of)\b).*\b(?:to|from|for|with|linked|other|another|and|or|free|every|each|any|protection|overdraft|rates?|fees?|accounts)\b/;
/** A line that gives the account's number: what stands right over it, or before it, can be the account's name. */
const NUMBERED = /^(?:account|acct|a\/c)(?: ?(?:number|no\.?|#))|^(?:account|acct|a\/c)\s*:?\s*[\dx*]/;
const OFFER = /\b(?:open|get|earn|switch|apply|ask|offers?|save up|visit|learn|see|new|transfer)\b|[!?]|\$/;
const NAME_WORDS = 9;

/** Two days with something between them, the last with its year: "NOV 24 TO DEC 23, 2026", "Nov. 30/26 - Dec. 31/26", "12/01/2026 - 12/31/2026". */
const ONE_DAY = `(?:${WORD}\\.?[ -]?\\d{1,2}(?:(?:,? |-)\\d{4}|/\\d{2})?|(?:1er|\\d{1,2})[ -]?${WORD}\\.?(?:,?[ -]?\\d{4}|-?\\d{2}(?!\\d))?|\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.](?:\\d{4}|\\d{2})|\\d{1,2}/\\d{1,2}|\\d{8})(?!\\d)`;
const RANGE = new RegExp(`(?:^|[^\\p{L}\\p{N}])(${ONE_DAY})\\s*(?:to|-|–|—|au|through|至)\\s*:?\\s*(${ONE_DAY})`, "giu");
/** A month by itself: "December 2026", which a statement can be of. */
const MONTH = new RegExp(`(?:^|[^\\p{L}\\p{N}])(${WORD})\\.?,? (20\\d\\d)(?!\\d)`, "giu");
/** What a page calls the order of its days' numbers: "MM/DD", "JJ MM"; with one letter each only in a cell of its own ("Date (D M)"). */
const MONTH_THEN_DAY = /(?:^|[^A-Za-z])MM[ /.-]?(?:DD|JJ)(?![A-Za-z])/i, DAY_THEN_MONTH = /(?:^|[^A-Za-z])(?:DD|JJ)[ /.-]?MM(?![A-Za-z])/i, IN_LETTERS = /^(?:.{0,24}\bdate\b.{0,16}?)?[( ]*(?:(m)[ /.-](?:d|j)|(?:d|j)[ /.-]m)[) ]*$/i;
/** A day that is not the statement's own. */
const OTHER_DAY = /due|expir|effective|valid|before|after|until/i;
/** Headings over a card's lines that say what kind they are. */
const PAYMENTS = /^(?:your |new )*payments?(?: received)?(?: (?:and|&) credits?)?$|^(?:vos )?paiements?$/;
const INTEREST = /^(?:your )?interest(?: charges?)?$|^(?:vos )?interets?$/;
/** A line of the table that is a sum of others, not one of them. */
const TOTAL = /^(?:sub-?total|totals?|sous-?total|小计|合计|总计)\b/;
const CARD = /mastercard|visa|american express|amex|credit card|credit limit|carte de credit|limite de credit|信用卡|信用额度/;
/** What a card's statement alone has over its lines; and where a card is spoken of on any bank account's. */
const CARD_ONLY = /^(?:your |new )?(?:credit limit|available credit|minimum (?:payment|amount)|limite de credit|credit disponible|paiement minimum)\b|信用额度|最低还款/;
const NO_CARD = /\bdebit\b|\b(?:get|apply|ask|offers?|visit|learn|pay)\b|\b(?:credit )?cards\b|\b(?:loans?|mortgages?)\b/;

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

/** A day with its year, wherever it stands: beside a number it is none of it. */
const A_DAY = new RegExp(`(^|\\D)(?:${WORD}\\.? ?\\d{1,2},? \\d{4}|(?:1er|\\d{1,2})[ -]${WORD}\\.?,?[ -]\\d{4}|(?:19|20)\\d{2}[-/. ](?:0?[1-9]|1[0-2])[-/. ](?:0?[1-9]|[12]\\d|3[01])|(?:0?[1-9]|[12]\\d|3[01])[-/.](?:0?[1-9]|[12]\\d|3[01])[-/.](?:19|20)\\d{2})(?!\\d)`, "giu");
/** Which page it is, of how many. */
const A_PAGE = /(?:page )?\d{1,3} (?:of|de|sur) \d{1,3}(?!\d)/g;
/** `text` without the days and the pages it names. */
const bare = (text: string): string => text.replace(A_DAY, "$1~").replace(A_PAGE, "~").trim();
/** Figures, and the marks some of them are printed as: "4510 55** **** 1234", "XXXX-XXXXXX-X1234", "00123-1234567". */
const FIGURES = /[\dx*•●](?:[\dx*•● -]*[\dx*•●])?/g;

/**
 * The number a label names, as it is printed: from what follows the label in its cell, or from the cell after it, which
 * then starts with the number. Printed in wide groups, it goes on in cells that hold nothing else. What else a row says
 * is no part of it: "Page 1 of 3", the statement's date, a branch, a telephone. (Read with the number, they gave a card
 * another one every month, or two cards the same.)
 */
function printedAfter(rest: string, after: readonly string[]): string {
  let run = "";
  for (const [i, words] of [rest, ...after].entries()) {
    const text = bare(words);
    if (text === "" || /^[^\p{L}\p{N}*•●]*$/u.test(text)) continue;
    if (run) {
      if (!/^[\dx*•● -]{3,}$/.test(text) || NO_NUMBER.test(text)) break;
      run += ` ${text}`;
      continue;
    }
    // (figures with more of them after a stroke are a code, "041227/318"; ten in threes and four are a telephone's,
    // unless they stand right behind the label)
    const got = [...text.matchAll(FIGURES)].find((m) => m[0].replace(/[ -]/g, "").length > 3 && !/^\s*\/\s*\d/.test(text.slice(m.index + m[0].length)) && !(i > 0 ? NO_NUMBER : TOLL_FREE).test(m[0]));
    if (got && (i === 0 || /^[^\p{L}\p{N}*•●]*$/u.test(text.slice(0, got.index)))) {
      run = got[0];
      if (got.index + run.length < text.length) break;
    } else if (i > 0) break;
  }
  return run;
}
/** The last four figures of a number as printed; none where what it ends in is masked. */
const endOf = (printed: string): string => /\d{4}$/.exec(printed.replace(/[ -]/g, ""))?.[0] ?? "";

/** A bank account's number said loosely in cell `at` of a row, or beside or under it (`under`) in a cell that holds nothing else, as printed; "" when there is none. */
function looseNumber(cells: readonly Cell[], at: number, under: () => string): string {
  const text = plain(cells[at]!.text), words = bare(text);
  const next = NUMBER_NEXT.test(text) ? [cells[at + 1]?.text ?? "", under()].map((cell) => bare(plain(cell))).find((cell) => ALONE.test(cell)) : undefined;
  const got = (NUMBER_IN.exec(words) ?? NUMBER_AFTER.exec(words) ?? NUMBER_BEFORE.exec(words))?.[1]?.trim() ?? next ?? "";
  return lastFour(got).length === 4 && !NO_NUMBER.test(got) ? got : "";
}
const kindsIn = (words: string): AccountKind[] => {
  const text = words.replace(BANK_NAME, "");
  return [...(CHEQUING.test(text) ? ["chequing" as const] : []), ...(SAVINGS.test(text) ? ["savings" as const] : [])];
};
/** Is it a name, a few words, and not a sentence of an offer? */
const isName = (text: string): boolean => text.split(" ").length <= NAME_WORDS && !OFFER.test(text);
/**
 * The kind of account a cell calls its statement's own: "Everyday chequing account", "Statement of savings account";
 * "Chequing" beside "Account type" (`before`); "Student chequing" over its number (`next`), but not what stands first on
 * the page there (`first`): that can be the bank, and have "savings" in its name.
 */
function calledIn(text: string, before: string, next: string, first: boolean): AccountKind | undefined {
  const [label, ...rest] = text.split(/\s*:\s*/), typed = TYPED.test(before) ? text : rest.length && TYPED.test(label!) ? rest.join(" ") : undefined;
  const kinds = kindsIn(typed ?? text), own = typed !== undefined || NAMED.test(text.replace(NAME_TAIL, "")) || (NUMBERED.test(next) && !(first && kinds[0] === "savings"));
  return own && kinds.length === 1 && isName(text) && !SPOKEN_OF.test(text) ? kinds[0] : undefined;
}

/** What a line says of an account it names, its number or its kind: "Everyday Chequing 1234567", "SAVINGS". */
function namedIn(cells: readonly Cell[]): Heading {
  const said: Heading = {};
  cells.forEach((cell, at) => {
    const text = plain(cell.text);
    if (text.length > 80 || !isName(text)) return;
    // (a card's number is not the account's: a bank's statement can list what was bought with one)
    const labelled = NUMBER.test(text) && !/^(?:your )?card|carte|卡/.test(text) ? endOf(printedAfter(text.replace(NUMBER, ""), cells.slice(at + 1).map((c) => plain(c.text)))) : "";
    const four = labelled || lastFour(looseNumber(cells, at, () => "")), kinds = kindsIn(text);
    if (four) said.last4 ??= four;
    if (kinds.length === 1) said.kind ??= kinds[0]!;
    const currency = currencyNamed(cell.text);
    if (currency) said.currency ??= currency;
  });
  return said;
}

/**
 * The account a table's names stand under: a statement of several accounts says each one's name over its own table, with
 * its number or without. Looked for on the few lines over the names, up to the first that has an amount: that is another
 * table's.
 */
function headOver(page: readonly Line[], n: number, currency: string, decimal: "." | ","): Heading {
  let said: Heading = {};
  for (let k = n - 1, below = page[n]!; k >= Math.max(0, n - 5) && !(said.last4 && said.kind); below = page[k]!, k--) {
    const line = page[k]!;
    if (below.y - line.y > Math.max(line.h, below.h, 1) * 4.5 || line.cells.some((cell) => amountOf(cell, currency, decimal))) break;
    said = { ...namedIn(line.cells), ...said };
  }
  return said;
}

/** Does the next line of a table with an amount give the balance an account opens with? It stands close under line `n`, or, where the page ends there, at the top of the next one. */
function opensNext(page: readonly Line[], next: readonly Line[] | undefined, n: number, currency: string, decimal: "." | ","): boolean {
  const amounts = ({ cells }: Line): boolean => cells.some((cell) => amountOf(cell, currency, decimal));
  const here = page.slice(n + 1, n + 3).find(amounts), line = here ?? (page.slice(n + 1).some(amounts) ? undefined : next?.slice(0, 8).find(amounts));
  return !!line && isLabel(plain(leadingDates(line.cells.filter((cell) => !amountOf(cell, currency, decimal)).map((cell) => cell.text).join(" "), 2).rest), OPENING);
}

/** How many days outside its period a statement's line can be from: a purchase before it that was posted in it. */
const AROUND = 10;
/** The most days a statement is of, so that a period, or its lines, can be told from days that only stand together. */
const LONGEST = 130;
/**
 * Which stands first in days written in numbers, where the lines leave it open ("05/12/2026", on every line up to the 12th
 * of a month): what the page calls it ("MM/DD"), what another such day of the first page can only be ("31/12/2026"), or
 * else the way that puts all the lines in the period, or before the day, which the page says. Where it says nothing, the
 * way that makes one statement of them, when the other spreads them over half a year. Null where both ways fit.
 */
function orderOf(page: readonly Line[], days: readonly Written[], today: Day | undefined): DateStyle | null {
  const texts = page.map((line) => line.cells.map((cell) => cell.text).join(" ")), first = new Set<DateStyle>();
  for (const text of texts) if (MONTH_THEN_DAY.test(text) !== DAY_THEN_MONTH.test(text)) first.add(MONTH_THEN_DAY.test(text) ? "MDY" : "DMY");
  if (!first.size) for (const cell of page.flatMap((line) => line.cells)) { const m = IN_LETTERS.exec(cell.text); if (m) first.add(m[1] ? "MDY" : "DMY"); }
  if (first.size === 1) return [...first][0]!;
  first.clear();
  for (const text of texts) for (const [, a, , b] of text.matchAll(/(?:^|[^\d/.-])(\d{1,2})([/.-])(\d{1,2})\2(?:\d{4}|\d{2})(?![\d/.-])/g)) if (Number(a) > 12 !== Number(b) > 12) first.add(Number(a) > 12 ? "DMY" : "MDY");
  if (first.size === 1) return [...first][0]!;
  // (a line that begins with a day is one of the table's)
  const own = texts.filter((text) => !OTHER_DAY.test(text) && !leadingDates(text, 1).dates.length);
  /** The days the statement is of: two on one line, two that follow each other, or those before the only one; in numbers, read the same way as the lines. */
  const span = (style: DateStyle): readonly [Day, Day] | null => {
    const said = own.map((text) => rangeOf(text, style) ?? fullDates(text, style)), all = said.flat(), pair = (from: Day, to: Day | undefined): boolean => !!to && dayNumber(to) - dayNumber(from) >= 20 && dayNumber(to) - dayNumber(from) <= LONGEST;
    const range = said.find((days) => days.length === 2), at = all.findIndex((day, i) => pair(day, all[i + 1])), day = past(all, today, AROUND)[0];
    return range ? [range[0]!, range[1]!] : at >= 0 ? [all[at]!, all[at + 1]!] : day ? [addDays(day, -62), day] : null;
  };
  for (const slack of [0, AROUND]) {
    const fits = (["MDY", "DMY"] as const).filter((style) => {
      const [from, to] = span(style) ?? [];
      return from && to && from < to && days.every((written) => { const at = dayOf(written, style, to); return at !== null && dayNumber(at) >= dayNumber(from) - slack && dayNumber(at) <= dayNumber(to) + slack; });
    });
    if (fits.length === 1) return fits[0]!;
  }
  if (span("MDY") || span("DMY")) return null;
  const wide = (style: DateStyle): number => { const [from, to] = spread(days, style, "2026-12-31"); return to - from; };
  return wide("MDY") <= 45 && wide("DMY") > LONGEST ? "MDY" : wide("DMY") <= 45 && wide("MDY") > LONGEST ? "DMY" : null;
}

/** Of these days, those not more than so many days to come, the latest first; as they stand where nobody says what day it is. */
const past = (days: readonly Day[], today: Day | undefined, slack: number): Day[] => (today ? days.filter((day) => day <= addDays(today, slack)).sort().reverse() : [...days]);

/** The first and the last of these days, as numbers, those without a year taking it from `end`. */
function spread(days: readonly Written[], style: DateStyle, end: Day): [number, number] {
  let [first, last] = [Infinity, -Infinity];
  for (const written of days) {
    const day = dayOf(written, style, end), at = day ? dayNumber(day) : NaN;
    if (at < first) first = at;
    if (at > last) last = at;
  }
  return [first, last];
}

/**
 * The day by which lines that leave their year out ("Dec 5") get it: the end the statement says it has (`said`), as long as
 * that puts all of them in one statement before it, and none a year back (a period's first day, taken for its last, does).
 * Else another day the first page gives that does: the latest that is not to come, or the end of a month that begins with
 * one, or that it names; and if all it says is when to pay, that.
 */
function yearOf(page: readonly Line[], days: readonly Written[], style: DateStyle, said: Day | undefined, today: Day | undefined): Day | undefined {
  const fits = (end: Day): boolean => spread(days, style, end)[0] >= dayNumber(end) - LONGEST;
  if (!days.length || (said && fits(said))) return said;
  const texts = page.map((line) => line.cells.map((cell) => cell.text).join(" "));
  const of = (other: boolean): Day[] => texts.flatMap((text) => (OTHER_DAY.test(text) === other ? fullDates(text, style) : []));
  const given = of(false), all = past(given, today, AROUND), months = texts.flatMap((text) => [...text.matchAll(MONTH)].flatMap(([, word, year]) => parseDay(`${word} 1 ${year}`, "MDY") ?? []));
  return [...all, ...all.map((day) => addDays(day, 31)), ...past(months, today, 0).map((day) => addDays(day, 30)), ...past(of(true), today, 62), ...given].find(fits) ?? said ?? given[0];
}

/** The same where nothing on the page says a year: these are the last such days there have been, all in one stretch where they can be ("2 Jan" to "31 Jan", read on 4 January, are last year's). */
function lately(days: readonly Written[], style: DateStyle, today: Day): Day {
  const latest = addDays(today, -AFTER_END), had = days.flatMap((written) => dayOf(written, style, latest) ?? []).sort().reverse();
  return [today, ...had].find((end) => { const [from, to] = spread(days, style, end); return from >= dayNumber(end) - LONGEST && to <= dayNumber(today); }) ?? latest;
}

/** `called`: its kind is only what an account is called over the table, not beside the number. `turned`: a card's, that prints what was bought with a minus. */
type Said = { opening?: Money; closing?: Money; balances?: Money[]; period?: Day[]; dated?: Day; last4?: string; card: boolean; kind?: AccountKind; called?: boolean; turned?: boolean };

/** Which way a line went by its words: in, out as nearly all do, or not to be told: a card is paid, and a bill is. */
const wayOf = (words: string): number => (PAID.test(words) || /\b(?:thank you|merci|refund|return|rembours\w*|credits?)\b/.test(words) ? 0 : COMES_IN.test(words) ? 1 : -1);

/** Which way a line is printed to have gone, beside the others: under money out or in, or as a plain number (or "DR") against one with a minus or "CR". */
const wayPrinted = ({ amount, out, in: into }: Row["money"]): number => (out ? 1 : into ? -1 : !amount ? 0 : amount.minus || amount.way === "CR" ? -1 : 1);

/**
 * Whose the balances can only be: what an account has goes down by what is bought, and what is owed on a card goes up.
 * `turned`: a card's, its purchases printed with a minus. Null where they do not say: with one column of amounts, and only
 * the first and the last balance, a card's go as an account's do, seen from the other side.
 */
function byBalances(lines: readonly Row["money"][], ways: readonly number[], opening: Money | undefined, closing: Money | undefined): "account" | "card" | "turned" | null {
  const signs = lines.some(({ amount }) => amount?.minus || amount?.way);
  /** What a line adds, as our books have it, when it is a card's (`credit`) or an account's. */
  const adds = ({ amount, out, in: into }: Row["money"], credit: boolean): number => (amount ? signed(amount, "amount", credit) : 0) + (out ? signed(out, "out", credit) : 0) + (into ? signed(into, "in", credit) : 0);
  // the balance beside each line, whichever end of the table is the newest: does it go the way the line's words say (1), as an account's does, or the other (-1)?
  const steps = [0, 1].map((side) => lines.flatMap((line, i) => {
    const before = lines[side ? i + 1 : i - 1]?.balance, now = line.balance, size = Math.abs(adds(line, false));
    const step = before && now ? balanceOf(now, false) - balanceOf(before, false) : 0;
    return step && Math.abs(step) === size ? [Math.sign(step) * ways[i]!] : [];
  })).sort((a, b) => b.length - a.length)[0]!;
  const [has, owes] = [1, -1].map((way) => steps.filter((step) => step === way).length) as [number, number];
  if (has > 1 && has >= owes * 4) return "account";
  if (opening && closing) {
    const agree = ([["account", false, false], ["card", true, true], ["turned", true, false]] as const).filter(([name, owed, credit]) => (name !== "turned" || signs)
      && balanceOf(opening, owed) + lines.reduce((sum, line) => sum + adds(line, credit), 0) === balanceOf(closing, owed));
    if (agree.length === 1) return agree[0]![0];
  }
  return owes > 1 && owes >= has * 4 ? "card" : null;
}

/** An account a statement goes through, as its heading names it: its number's last four, and its kind and its currency when it says. */
type Heading = { last4?: string; kind?: AccountKind; currency?: string };
const HEADING = /\b(?:chequing|checking|savings|account|compte|cheques|epargne)\b[^#]{0,40}$/;

/**
 * A line that names an account and its number, with no amount on it ("Primary Chequing Account # 1234 5678-901"):
 * the lines under it are that account's. A line of figures (a summary's row) is not a heading.
 */
function headingOf(cells: readonly Cell[], currency: string, decimal: "." | ","): Heading | null {
  if (cells.some((cell) => amountOf(cell, currency, decimal))) return null;
  const words = cells.map((cell) => plain(cell.text)), at = words.findIndex((cell) => cell.includes("#")), text = words.join(" ");
  if (at < 0 || !HEADING.test(text.slice(0, text.indexOf("#")))) return null;
  const number = printedAfter(words[at]!.slice(words[at]!.indexOf("#") + 1), words.slice(at + 1)), last4 = endOf(number);
  if (number.length < 7 || !last4) return null;
  const kind: AccountKind | undefined = /chequing|checking|cheques/.test(text) ? "chequing" : /savings|epargne/.test(text) ? "savings" : undefined;
  const own = currencyNamed(cells.map((cell) => cell.text).join(" ").split("#")[0]!);
  return { last4, ...(kind ? { kind } : {}), ...(own ? { currency: own } : {}) };
}

/** The period a text gives, when it gives one that a statement could cover; the first of its days can leave the year to the last. In numbers alone only where their order is said (`style`). */
function rangeOf(text: string, style?: DateStyle): [Day, Day] | null {
  const read = (said: string, year?: number): Day | null => {
    const written = leadingDates(said, 1).dates[0];
    if (written?.raw !== said || (written.numbers && !style && !/^\d{4}/.test(said))) return null;
    return written.full ? dayOf(written, style ?? "MDY", undefined) : year ? dayIn(written, style ?? "MDY", year) : null;
  };
  for (const [, first, last] of text.matchAll(RANGE)) {
    const to = read(last!);
    if (!to) continue;
    const year = Number(to.slice(0, 4));
    const from = [read(first!, year), read(first!, year - 1)].find((day) => day !== null && day <= to);
    if (from && dayNumber(to) - dayNumber(from) <= LONGEST) return [from, to];
  }
  return null;
}

/**
 * The balances an account began and ended with, where the page calls one of them, or both, something the reader does not
 * know ("Balance on December 1"): the two among all it calls a balance that lie exactly as far apart as the lines come to.
 * Where none do, or more than one pair, they are as they were.
 */
function foundBalances(balances: readonly number[], sum: number, opening: number | undefined, closing: number | undefined): [number | undefined, number | undefined] {
  const all = new Set(balances);
  // (lines that come to nothing leave every balance where it was: one alone would seem to be both)
  if (sum === 0) return [opening, closing];
  if (opening !== undefined || closing !== undefined) return [opening ?? (all.has(closing! - sum) ? closing! - sum : undefined), closing ?? (all.has(opening! + sum) ? opening! + sum : undefined)];
  const pairs = [...all].filter((one) => all.has(one + sum));
  return pairs.length === 1 ? [pairs[0]!, pairs[0]! + sum] : [undefined, undefined];
}

/** The amount that stands by itself to the right of a label, on its line: the first, and not another label's ("Credit limit"). */
function beside(cells: readonly Cell[], at: number, is: (label: string) => boolean, currency: string, decimal: "." | ","): Money | undefined {
  let label = plain(cells[at]!.text);
  for (const cell of cells.slice(at + 1)) {
    const money = amountOf(cell, currency, decimal);
    if (money) return money;
    // (a day can stand between, or the currency)
    label = `${label} ${plain(cell.text).replace(/^(?:[a-z]{0,3}\$|cad|usd)$/, "")}`;
    if (!is(label)) return undefined;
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
 * the one beside it, up or down. True when every line had its answer, and then they are changed; else none is. Where no
 * opening balance is given, the first line's way is by its words: in where they say so, else out.
 */
function signedBy(lines: ParsedLine[], opening: number | undefined): boolean {
  const sizes: number[] = [], [first] = lines;
  let before = opening ?? (first?.balance === undefined || lines.length < 3 ? undefined : first.balance - (COMES_IN.test(saidIn(first)) ? 1 : -1) * Math.abs(first.amount));
  for (const line of lines) {
    if (before === undefined || line.balance === undefined || Math.abs(line.balance - before) !== Math.abs(line.amount)) return false;
    sizes.push(line.balance - before);
    before = line.balance;
  }
  lines.forEach((line, i) => (line.amount = sizes[i]!));
  return true;
}

/** How far below a line of the table a second line of its wording may stand, in heights of its type; and how many are kept. */
const NEXT_LINE = 1.7;
const MEMO_LINES = 3;

/**
 * How good a reading is, by what can be told of it without the statement: whether every account's sums agree; how many
 * of its lines were not read, or were read as something no line is (no words, a balance's own label, a day or an amount
 * left in the words); how many lines there are, and how many with both their days; and how much of the wording it has.
 */
function worth(read: ReadResult): number[] {
  if (!read.ok) return [0];
  let agree = 1, faults = 0, lines = 0, days = 0, letters = 0;
  for (const one of read.statements) {
    if (reconcile(one.lines, one.opening, one.closing).status !== "reconciled") agree = 0;
    faults += one.unread;
    lines += one.lines.length;
    for (const { description, memo = "", trade = "", date } of one.lines) {
      const said = plain(description);
      if (said === "" || isLabel(said, OPENING) || isLabel(said, CLOSING) || /[.,]\d{2}$/.test(said) || leadingDates(description, 1).dates.length) faults++;
      if (date) days++;
      // (letters only: half a day, "2026-11-", is no more of the wording)
      letters += `${description}${memo}${trade}`.replace(/\P{L}+/gu, "").length;
    }
  }
  return [1, agree, -faults, lines, days, letters];
}

export function readPdfStatement(pages: readonly PdfPage[], hints: PdfHints = {}): ReadResult {
  const laid = pages.map((page): Line[] => linesOf(page).map((line) => ({ y: line.y, h: line.h, cells: cellsOf(line) })).filter((line) => line.cells.length));
  // (what the person said of its account; else what it says itself; else what most are in. Where it goes through several
  // accounts, each heading says its own: `statementOf`)
  const { all, name } = currencySaid(laid), told = hints.kind ? { ...hints, each: hints.currency ?? "CAD" } : { ...hints, each: all ?? hints.currency ?? "CAD" };
  const currency = hints.kind ? told.each : all ?? name ?? told.each;
  // how this statement writes its cents: with a point, or with a comma
  let [points, commas] = [0, 0];
  for (const line of laid.flat()) {
    for (const cell of line.cells) {
      if (/\d\.\d{2}(?:\D{0,4})$/.test(cell.text)) points++;
      else if (/\d,\d{2}(?:\D{0,4})$/.test(cell.text)) commas++;
    }
  }
  const decimal = commas > points ? "," : ".";
  // As its lines stand; and, for a table set as a web page sets one, with its rows put together first (pdfrows.ts).
  // Which of the readings is right is seen in what comes of them, the first in case of doubt.
  let best = readLines(laid, laid, currency, decimal, told), good = worth(best);
  for (const lean of ["left", "right"] as const) {
    const rows = inRows(laid, currency, decimal, lean);
    if (!rows) break;
    const read = readLines(rows.pages, laid, currency, decimal, told), value = worth(read);
    // (a table that had rows to put together is read better so, all else being the same, as long as no word is lost)
    const at = value.findIndex((n, i) => i < 5 && n !== (good[i] ?? 0));
    if (at >= 0 ? value[at]! > (good[at] ?? 0) : rows.folded > 0 && value[5]! >= good[5]! && good[0]) [best, good] = [read, value];
  }
  return best;
}

/** `tabled`: the pages with the table's rows on a line each; `laid`: the pages as they are, for what the statement says of itself. `each`: the currency of an account that says none, of several. */
function readLines(tabled: readonly (readonly Line[])[], laid: readonly (readonly Line[])[], currency: string, decimal: "." | ",", hints: PdfHints & { each: string }): ReadResult {
  // --- the table: its rows of names, and the lines under each
  /**
   * A line of the table, the lines of wording under it, whether the first of its two dates is the day it was posted,
   * the account it is under (`section`: 0 when the statement names none), and the heading it is under on a card's.
   */
  type Found = { row: Row; memo: string[]; postedFirst: boolean; section: number; under: "payments" | "interest" | ""; place: Place };
  const found: Found[] = [];
  /** The accounts the table goes through, by the headings that name them; the first stands for none named. */
  const sections: Heading[] = [{}];
  let section = 0;
  /** What stands over the first table's names: of use once another table is another account's. */
  let first: Heading | null = null;
  const known = (n: number): Heading => (n === 0 ? { ...first, ...sections[0] } : sections[n]!);
  /** The account a table is of, by what stands over its names: the one before it, where that says nothing else. `ended`: that one has said its closing balance. */
  const accountUnder = (said: Heading, ended: boolean): number => {
    if (first === null) return (first = said), section;
    // (one member's number can be that of a chequing and of a savings account both)
    const now = known(section), agree = (one: Heading): boolean => !said.kind || !one.kind || said.kind === one.kind;
    const same = agree(now) && (!said.last4 || (now.last4 ? now.last4 === said.last4 : !ended));
    if (same) {
      // (what it had not said so far)
      if (section === 0) first = { ...said, ...first };
      else sections[section] = { ...said, ...sections[section] };
      return section;
    }
    const at = sections.findIndex((_, n) => (said.last4 ? known(n).last4 === said.last4 && agree(known(n)) : known(n).kind === said.kind));
    return at >= 0 ? at : sections.push(said) - 1;
  };
  /** What the lines say that start like one and could not be read, under each account. */
  const unreadIn = new Map<number, string[]>();
  const unreadOne = (words: string): void => {
    const before = unreadIn.get(section);
    if (before) before.push(words);
    else unreadIn.set(section, [words]);
  };
  let columns: Columns | null = null;
  let tables = 0;
  /** Where the first table starts: what stands over it is what the statement says of itself. */
  let top: { page: number; y: number } | null = null;
  let everyTableBanked = true;
  const tableOf = new Set<"card" | "account">();
  /** Is it a bank account's table, with a column of money out or in, or of what is left? A day there can stand for the lines after it. */
  let banked = false;
  let day: Written[] = [];
  let under: Found["under"] = "";
  /** Where a line's second line of wording stands: under its amounts, or before them. Not known until a line shows it. */
  let names: "under" | "before" | null = null;
  /** Has the table said its closing balance? What stands under that with an amount and no day is no line of it. */
  let closed = false;
  for (const [sheet, page] of tabled.entries()) {
    /** `last`: the line of the table just read. `head`: wording whose amounts are still to come, with its day. `end`: how far down the table has come. */
    const at: { last: { found: Found; y: number; h: number } | null; head: { dates: Written[]; words: string; dated: boolean; y: number } | null; end: { y: number; h: number } | null } = { last: null, head: null, end: null };
    const drop = () => {
      if (at.head?.dated) unreadOne(wordsIn(at.head));
      at.head = null;
    };
    const take = (row: Row, line: { y: number; h: number }): void => {
      const one: Found = { row, memo: [], postedFirst: columns!.dates.length === 2 && columns!.dates[0]!.posted, section, under, place: { page: sheet, y: at.head?.y ?? line.y, y1: line.y, h: line.h } };
      found.push(one);
      at.last = { found: one, y: line.y, h: line.h };
      at.head = null;
      at.end = line;
      if (row.dates.length) day = row.dates;
    };
    for (let n = 0; n < page.length; n++) {
      const line = page[n]!;
      if (line.more) {
        const words = line.cells.map((cell) => cell.text).join(" ");
        // (a store's number on a line of its own is part of its name; a long one that some statements set there is not)
        if (at.last && at.last.found.memo.length < MEMO_LINES && /\p{L}|^#?\d{1,6}$/u.test(words)) at.last.found.memo.push(words), (at.last.found.place.y1 = line.y);
        continue;
      }
      // the line above this one, past what only stands beside it (a mark in the margin, a panel)
      const [left, right] = [line.cells[0]!.x, line.cells.at(-1)!.right];
      const before = page.slice(Math.max(0, n - 3), n).reverse().find((one) => one.cells.some((cell) => lettered(cell) && cell.x <= right && cell.right >= left));
      const above = before && line.y - before.y <= Math.max(line.h, before.h, 1) * 2.5 ? before.cells : [];
      /** The line from its first word on. */
      const worded = line.cells.slice(line.cells.findIndex(lettered));
      const named = columnsOf(worded, above) ?? columnsOver(worded, above);
      if (named) {
        columns = named;
        const twoWays = named.numbers.some((number) => number.role === "out" || number.role === "in");
        banked = twoWays || named.numbers.some((number) => number.role === "balance");
        tables++;
        top ??= { page: sheet, y: line.y };
        everyTableBanked &&= twoWays;
        if (named.whose) tableOf.add(named.whose);
        // (a card's holders have a table each, and one account: only a bank's tables are told apart by what stands over them)
        if (banked) section = accountUnder(headOver(page, n, currency, decimal), closed);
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
      const cells = line.cells.filter((cell) => cell.right >= from && cell.x <= to && !(columns && isCode(cell, columns))), first = cells[0];
      if (!first) continue;
      const text = plain(cells.slice(Math.max(0, cells.findIndex(lettered))).map((cell) => cell.text).join(" "));
      if (PAYMENTS.test(text)) under = "payments";
      else if (INTEREST.test(text)) under = "interest";
      // (another heading of the kind, at the table's own edge: no line of it, and no words under one)
      else if (under && /charge|purchase|transaction|activit|credit|achat/.test(text) && first.x < (columns?.description ?? Infinity) - 4 && !(columns && rowOf(cells, columns, currency, decimal))) under = "";
      // a heading that names an account and its number: the lines under it are that account's, also after a page
      // that names it again ("(continued)")
      // (one without the sign of a number is a heading, and no wording, where an account opens under it)
      const heading = headingOf(cells, currency, decimal), opens = !heading && banked && !cells.some((cell) => amountOf(cell, currency, decimal)) && opensNext(page, tabled[sheet + 1], n, currency, decimal) ? namedIn(cells) : null;
      if (heading || opens?.last4 || opens?.kind) {
        const seen = heading ? sections.findIndex((one) => one.last4 === heading.last4 && (!one.kind || !heading.kind || one.kind === heading.kind)) : -1;
        section = !heading ? accountUnder(opens!, closed) : seen >= 0 ? seen : sections.push(heading) - 1;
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
          at.head = { dates: row.dates, words: row.words, dated: true, y: line.y };
          at.last = null;
          at.end = line;
        } else {
          unreadOne(wordsIn(row));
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
          at.head = { dates: day, words, dated: false, y: line.y };
          at.last = null;
          at.end = line;
        } else if (at.last && at.last.found.memo.length < MEMO_LINES && near(at.last, NEXT_LINE)) {
          // more of the line above (not the long number some statements set there by itself)
          if (banked && !at.last.found.memo.length && takenApart(at.last.found.row.words).who === "") names ??= "under";
          if (/\p{L}/u.test(words)) at.last.found.memo.push(words);
          at.last.found.place.y1 = line.y;
          at.last = { found: at.last.found, y: line.y, h: line.h };
          at.end = line;
        } else at.last = null;
        continue;
      }
      // an amount, and no day: the day is the one before it, in a table that gives a day once
      const goesOn = banked && !closed && !columns.after && Math.abs(first.x - starts) <= DATE_SLACK * 2 && (at.end === null || near(at.end, 8));
      const rest = goesOn ? moneyOf(cells, columns, currency, decimal) : null;
      const label = plain(rest?.words ?? "");
      if (!rest || TOTAL.test(label) || isTotals(label) || !/\p{L}/u.test(rest.words) || (rest.money.out && rest.money.in) || !Object.keys(rest.money).length) {
        drop();
        at.last = null;
        continue;
      }
      if (rest.money.balance && !rest.money.out && !rest.money.in && !rest.money.amount) {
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
      else unreadOne(rest.words);
    }
    drop();
  }
  if (!tables) return { ok: false, error: "layout-unclear" };
  if (found.length > MAX_LINES) return { ok: false, error: "too-long" };

  // --- a column of its own for each way, in which most amounts have a minus: it says what the column does, and turns nothing round
  for (const way of ["out", "in"] as const) {
    const all = found.flatMap(({ row }) => row.money[way] ?? []);
    if (all.filter(({ minus }) => minus).length * 2 > all.length) for (const { row } of found) if (row.money[way]) row.money[way] = { ...row.money[way], minus: !row.money[way].minus };
  }

  // --- the order of month and day, where dates are written in numbers only (the page's own, where the lines' are not)
  const dated = found.flatMap((one) => one.row.dates), numeric = dated.filter((written) => written.numbers && !/^\d{4}/.test(written.raw));
  const reads = (style: DateStyle): boolean => numeric.every((written) => parseDay(written.full ? written.raw : `${written.raw}/2000`, style) !== null);
  const [monthFirst, dayFirst] = [reads("MDY"), reads("DMY")];
  const told = hints.days ?? (monthFirst && dayFirst ? orderOf(laid[0] ?? [], numeric.length ? numeric : dated, hints.today) : null);
  const style: DateStyle = told ?? (monthFirst || !dayFirst ? "MDY" : "DMY");
  const dateWarnings = new Set<Warning>();
  // (a day that is the same either way, "12/12", leaves nothing open)
  if (monthFirst && dayFirst && !told && numeric.some(({ raw }) => { const [a, b] = raw.split(/[ /.-]/); return Number(a) !== Number(b); })) dateWarnings.add("date-order-guessed");

  // --- what the statement says of itself: its balances, its period, its number, and whether it is a card's
  const said: Said = { card: false };
  let ranged: Day[] | undefined, masked: string | undefined;
  // Over the table: the number said more loosely; the four figures an account or a card ends in; the words of the line
  // that gave the number; and the kinds of bank account named there.
  let loose: string | undefined, beside4 = "";
  const ends: { card?: string; account?: string; words?: string } = {}, kinds = new Set<AccountKind>(), called = new Set<AccountKind>();
  /** What each line says, to tell it from what the page says around them; and does the page have what only a card's has? */
  const lineWords = found.map((one) => plain([one.row.words, ...one.memo].join(" ")));
  let cardOnly = false;
  /** Where the first page's own first name ends: the bank's, most often. */
  const head = 1 + (laid[0]?.findIndex((line) => line.cells.some((c) => /\p{L}{3}/u.test(c.text) && !/\d|\b(?:statement|account|page)\b/i.test(c.text))) ?? -1);
  laid.forEach((page, n) => {
    page.forEach((line, row) => {
      const whole = line.cells.map((c) => c.text).join(" "), over = n === 0 && (top!.page > 0 || line.y < top!.y);
      // (in numbers, over the table only; the page's own can be in the other order than the lines')
      ranged ??= rangeOf(whole, over ? style : undefined) ?? (over ? rangeOf(whole, style === "MDY" ? "DMY" : "MDY") : null) ?? undefined;
      if (n === 0) masked ??= MASKED.exec(whole.toLowerCase())?.[1];
      line.cells.forEach((cell, at) => {
        const text = plain(cell.text);
        // (the first page says what the statement is; the small print after it can name anything. A bank account's lines
        // name cards too, "Visa Debit purchase", a card paid; and its page offers some)
        if (n === 0 && !NO_CARD.test(text) && !lineWords.some((words) => words.includes(text))) {
          if (CARD.test(text)) said.card = true;
          if (CARD_ONLY.test(text)) cardOnly = true;
        }
        if (text.length > 80) return;
        /** What stands under a label, on the next line, where nothing stands beside it (something else can stand between, further along). */
        const under = (): string => page.slice(row + 1, row + 4).filter((next, i) => i === 0 || next.y - line.y <= Math.max(line.h, 1) * 2.5)
          .flatMap((next) => next.cells).find((c) => c.x <= cell.right + 12 && c.right >= cell.x - 12)?.text ?? "";
        /**
         * The amount this label names: set against it in the same cell ("Closing balance $1,623.31"), beside it, or, in a
         * box whose names stand over their amounts, under it. There a name can take two lines ("Previous" over "balance").
         */
        const named = (is: (label: string) => boolean): Money | undefined => {
          const words = cell.text.split(" "), got = endAmount(words, currency, decimal);
          if (got && got.used < words.length) return is(plain(words.slice(0, -got.used).join(" "))) ? got.money : undefined;
          const next = is(text) ? beside(line.cells, at, is, currency, decimal) : undefined;
          if (next || line.cells.some((c) => amountOf(c, currency, decimal))) return next;
          let said = text, from: Line = line, over: Cell = cell;
          for (const down of page.slice(row + 1, row + 4)) {
            const beneath = down.y - from.y <= Math.max(from.h, 1) * 2.5 ? down.cells.find((c) => c.x <= over.right + 12 && c.right >= over.x - 12) : undefined;
            if (!beneath) return undefined;
            const money = amountOf(beneath, currency, decimal);
            if (money) return is(said) ? money : undefined;
            [said, from, over] = [`${said} ${plain(beneath.text)}`, down, beneath];
          }
          return undefined;
        };
        const opens = named((label) => isLabel(label, OPENING)), closes = named((label) => isLabel(label, CLOSING));
        said.opening ??= opens;
        said.closing ??= closes;
        // (called something else, it can be one of them: the lines tell, `foundBalances`)
        const some = opens ?? closes ?? named((label) => SOME_BALANCE.test(label) && !OTHER_SUM.test(label));
        if (some) (said.balances ??= []).push(some);
        if (!said.period && PERIOD.test(text)) {
          // (the two days of a period can be set as one run or as three; what else stands on the line comes after them. The
          // first of them can leave the year to the second: then the next full day on the line is another one, a due date)
          const rest = line.cells.slice(at).map((c) => c.text).join(" "), days = rangeOf(rest, style) ?? fullDates(rest, style);
          if (days.length >= 2) said.period = days.slice(0, 2);
          else said.dated ??= days[0];
        } else if (!said.dated && DATED.test(text)) said.dated = fullDates(line.cells.slice(at, at + 2).map((c) => c.text).join(" "), style)[0] ?? fullDates(under(), style)[0];
        if (!said.last4 && NUMBER.test(text)) {
          const after = line.cells.slice(at + 1).map((c) => plain(c.text));
          const four = endOf(printedAfter(text.replace(NUMBER, ""), after)) || endOf(printedAfter("", [plain(under())])) || (IN_THREES.test(after[0] ?? "") ? lastFour(after[0]!) : "");
          if (four) said.last4 = four, beside4 = plain(whole);
        }
        if (over && !loose) {
          const got = looseNumber(line.cells, at, under);
          if (got) loose = lastFour(got), beside4 ||= plain(whole);
        }
        if (over) {
          const its = [plain(line.cells[at + 1]?.text ?? ""), plain(under())].find((words) => ITS_END.test(words)), [, what, four] = ENDING.exec(its ? `${text} ${its}` : text) ?? [];
          if (what && four) {
            const of = /^(?:card|mastercard|visa)$/.test(what) ? "card" : "account";
            if (of === "account" && !ends.account) ends.words = text;
            ends[of] ??= four;
          }
          // (savings count wherever they are named, chequing only as a name: an account is called chequing on the best evidence only)
          for (const kind of kindsIn(text)) if (kind === "savings" || (isName(text) && !SPOKEN_OF.test(text))) kinds.add(kind);
          const own = calledIn(text, at ? plain(line.cells[at - 1]!.text) : "", plain(line.cells[at + 1]?.text ?? page[row + 1]?.cells[0]?.text ?? ""), row < head);
          if (own) called.add(own);
        }
      });
    });
  });
  // (a period is a period without the word for it; the year of the lines' days can come from any other day the first page gives)
  said.period ??= ranged;
  /** The day the lines' years go by, where they leave theirs out. */
  const yearBy = yearOf(laid[0] ?? [], dated.filter((written) => !written.full), style, said.period?.[1] ?? said.dated, hints.today) ?? (hints.places && hints.today ? lately(dated.filter((written) => !written.full), style, hints.today) : undefined);
  // --- a card's, or a bank account's? The balances tell, where only one of the two can have them; else what the page says
  // of itself and what the lines are called, together with the way most of them are printed to have gone.
  if (!said.last4 && !masked && !loose) beside4 ||= ends.words ?? "";
  const named4 = kindsIn(beside4), own = named4.length === 1 ? named4[0] : called.size === 1 && !(called.has("savings") && kinds.has("chequing")) ? [...called][0] : undefined;
  const words = found.map((one) => saidIn({ description: one.row.words, memo: one.memo.join(" ") })), ways = words.map(wayOf);
  const balances = byBalances(found.map((one) => one.row.money), ways, said.opening, said.closing);
  /** Lines printed to have gone the way their words say, as an account's do; and the other way, as a card's do. */
  const [as, against] = [1, -1].map((way) => found.filter(({ row: { money: { amount } } }, i) => amount && !amount.way && ways[i]! * (amount.minus ? -1 : 1) === way).length) as [number, number];
  if (found.length && sections.length < 2) {
    const pays = whoPays(found.map((one, i) => ({ words: words[i]!, amount: wayPrinted(one.row.money) })));
    const { banked: ofBank, carded } = linesOfEach(words), share = ofBank > carded ? ofBank / words.length : 0;
    const account = (own && !/\b(?:debited|drawn|paid|payments?)\b/.test(beside4) ? 3 : 0) + (tableOf.has("account") ? 6 : 0) + (share > 1 / 3 ? 3 : share > 1 / 6 ? 2 : 0) + (pays === "account" ? 3 : 0) + (as > 1 && as > against ? 2 : 0) + (everyTableBanked && !tableOf.size ? 1 : 0);
    const card = (cardOnly ? 3 : 0) + (said.card ? 2 : 0) + (tableOf.has("card") ? 3 : 0) + (carded && carded >= ofBank ? 4 : 0) + (pays === "card" ? 3 : 0) + (masked ? 1 : 0) + (ends.card && !ends.account && !loose ? 2 : 0) + (against > 1 && against > as ? 2 : 0);
    // (what is overdrawn can be printed with no sign of it, and goes up like what is owed: of a table of withdrawals and deposits only a credit limit is proof)
    said.card = balances && !(balances === "card" && tableOf.has("account") && !cardOnly) ? balances !== "account" : card > account;
  } else if (everyTableBanked) said.card = false;
  // (a card's page of a bank's website can print what was bought with a minus, and what was paid without)
  said.turned = balances === "turned" || (as > 1 && as > against * 3);
  const ofAccount = found.length > 0 && !said.card;
  // (a card's own number is masked, has its label, or is said by its end: any other on its first page can be the account
  // it is paid from; and a card a bank account's first page names is not the account)
  said.last4 ??= masked ?? (ofAccount ? loose ?? ends.account : ends.card ?? ends.account);
  // Which of the two kinds of bank account: the one named beside its number; the one an account is called there; or
  // chequing, where the page speaks of no savings over the table. (Savings alone are little proof: every bank offers some
  // there, and some have the word in their own name. So nothing there may be called chequing, and the lines have to agree.)
  if (ofAccount) {
    said.kind = own ?? (kinds.size === 1 && kinds.has("chequing") ? "chequing" : undefined);
    said.called = named4.length !== 1 && own === "savings";
  }
  // --- the lines: one statement for each account the table goes through
  const groups = new Map<number, Found[]>();
  for (const one of found) groups.set(one.section, [...(groups.get(one.section) ?? []), one]);
  const several = groups.size > 1;
  // (the one no heading named: by what stood over its table, or by the number the statement gives first)
  if (several) sections[0] = { ...(sections.some((one) => one.last4 === said.last4) ? {} : { last4: said.last4 }), ...known(0) };
  const statements: ParsedStatement[] = [];
  let unread = [...unreadIn.values()].reduce((n, lines) => n + lines.length, 0);
  for (const [key, rows] of groups) {
    // (with one account, what the statement says of itself is that account's; with several, each says its own
    // balances in its table, on the lines that name them)
    const built = statementOf(rows, sections[key]!, unreadIn.get(key) ?? [], several ? { card: said.card } : said);
    unread += built.unread;
    if (built.statement) statements.push(built.statement);
  }
  if (!statements.length) return { ok: false, error: unread ? "layout-unclear" : "no-lines" };
  return { ok: true, statements };

  /** One account's lines, read with the statement's dates, made into its statement; null with none read. */
  function statementOf(rows: Found[], heading: Heading, before: readonly string[], says: Said): { statement: ParsedStatement | null; unread: number } {
    const kind: AccountKind | undefined = heading.kind ?? hints.kind ?? (says.card ? "credit" : says.kind);
    const credit = kind === "credit";
    const [from, to] = [said.period?.[0], said.period?.[1] ?? said.dated];
    let openingSaid = says.opening, closingSaid = says.closing;
    /** The day of the line that states the opening balance: where the account's period starts, when none is said. */
    let openedOn: Day | undefined;
    const warnings = new Set<Warning>(dateWarnings);
    const unread = [...before];
    const lines: ParsedLine[] = [];
    let unsigned = 0;
    let ways = 0;
    for (const { row, memo, postedFirst, under, place } of rows) {
      const days = row.dates.map((written) => dayOf(written, style, yearBy));
      const posted = days[row.dates.length === 2 && postedFirst ? 0 : row.dates.length - 1];
      const other = row.dates.length === 2 ? days[postedFirst ? 1 : 0] : undefined;
      const { amount, out, in: into, balance } = row.money;
      // What adds the lines up is none of them, also with a day on it: it says so, or has money both ways. (Taken for one,
      // it was all that came in less all that went out, over again.)
      if (isTotals(row.words) || (out?.value && into?.value)) {
        const label = plain(row.words);
        // (its balance is the one under the balances: what the words beside it were first read with can be a sum)
        if (balance && (isLabel(label, OPENING) || /^(?:opening|beginning) /.test(label))) openingSaid = balance;
        else if (balance && (isLabel(label, CLOSING) || isTotals(row.words))) closingSaid = balance;
        else if (!isTotals(row.words)) unread.push(wordsIn(row));
        continue;
      }
      if (!posted || (!amount && !out && !into)) {
        // A day that is no day, or one with no year where the statement gives none; or a line with a balance and no
        // amount ("Opening balance" set as a line of the table).
        const label = plain(row.words);
        if (balance && isLabel(label, OPENING)) {
          openingSaid ??= balance;
          openedOn ??= posted ?? undefined;
        } else if (balance && isLabel(label, CLOSING)) closingSaid ??= balance;
        else unread.push(wordsIn(row));
        continue;
      }
      let value = 0;
      if (amount) {
        value = signed(amount, "amount", credit && !says.turned);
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
      hints.places?.set(line, place);
    }
    if (!lines.length) return { statement: null, unread: unread.length - before.length };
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
    if (!credit && unsigned > 0 && ways === 0 && !signedBy(lines, opening)) {
      // (or what it began and ended with: all of it came in, or all of it went out)
      const sum = lines.reduce((n, line) => n + line.amount, 0), moved = opening !== undefined && closing !== undefined ? closing - opening : NaN;
      if (hints.turned ?? (sum !== 0 && moved === -sum)) for (const line of lines) line.amount = -line.amount;
      else if (hints.turned === undefined && moved !== sum) warnings.add("sign-guessed");
    }
    if (opening === undefined || closing === undefined) {
      // the balances printed beside the lines say both, one on every line or one a day; where they do not follow from
      // the amounts and the opening one is stated, the last of them is still what the account ended with: the sum that
      // then does not agree is seen in the preview
      const run = runningBalances(lines);
      if (run && run.breaksAt === undefined) [opening, closing] = [opening ?? run.opening, closing ?? run.closing];
      else if (run && opening !== undefined && lines.at(-1)!.balance !== undefined) closing ??= run.closing;
    }
    if (opening === undefined || closing === undefined) [opening, closing] = foundBalances((says.balances ?? []).map((one) => balanceOf(one, credit)), lines.reduce((sum, line) => sum + line.amount, 0), opening, closing);
    if (opening === undefined || closing === undefined) warnings.add("no-closing-balance");
    if (unread.length) warnings.add("lines-left-out");
    const last4 = heading.last4 ?? said.last4;
    const begins = from ?? openedOn;
    // (what a card's statement asks for: when, and how much at least)
    const asked = credit && !several ? askedIn(laid, style, to ?? lines.at(-1)!.posted, currency, decimal) : {};
    // (what is called savings over the table can be an offer: where most lines are none of a savings account's, it was)
    const kept = kind === "savings" && says.called && !heading.kind && !hints.kind && lines.filter((line) => anyones(saidIn(line))).length * 2 < lines.length ? undefined : kind;
    const statement: ParsedStatement = {
      parser: "pdf",
      account: { ...(kept ? { kind: kept } : {}), currency: (hints.kind ? undefined : heading.currency) ?? (several ? hints.each : currency), ...(last4 ? { last4 } : {}) },
      ...(begins ? { from: begins } : {}),
      ...(to ? { to, closingAsOf: to } : {}),
      ...(opening === undefined ? {} : { opening }),
      ...(closing === undefined ? {} : { closing }),
      ...asked,
      lines,
      unread: unread.length,
      ...wordsOf(unread),
      warnings: [...warnings],
    };
    return { statement, unread: unread.length - before.length };
  }
}
