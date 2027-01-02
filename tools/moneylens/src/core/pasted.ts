/**
 * What somebody copied off their bank's own web page and pasted here (1 January 2027): the quickest way in there is on a
 * computer, and the only one where a page offers no file. It comes in one of three shapes, and each is made into what a
 * reader knows already:
 *
 * - a table, as the page has it (`<table>`, or what it calls one to who listens to it: `role="row"`): a CSV file's text,
 *   for the reader of any bank's (anycsv.ts), which then asks what the columns leave open;
 * - lines with tabs between them: the same;
 * - no table at all, and each thing a line of its own, one after another: a day, a name, what it is filed under, an
 *   amount, what was left, with the page's buttons and headings between them. That is the list a bank's app shows, and is
 *   set out as the same table (applist.ts), for the reader of a statement's pages (pdfstatement.ts): which way the money
 *   went, what the balances say.
 *
 * Nothing here touches the page or the network; what was copied is read in the readers' worker, as a file is.
 */
import { dayOn, type Listed, tableOf } from "./applist";
import { parseCsv } from "./csv";
import { addDays, type Day } from "./dates";
import type { PdfPage } from "./pdftext";
import { csvOf, isPaid, markupText } from "./xls";
import { MOST_COLUMNS, MOST_ROWS, said } from "./xlsx";

/** What the clipboard had: the piece of the page as it is built, where the browser gives it, and its words. */
export type Pasted = { html: string; text: string };

// ---- the list: a line for each thing

const AMOUNT = "[-+(]*\\s?(?:CAD|USD|CA|US)?\\s?[$¥￥]?\\s?[-+]?\\s?(?:\\d{1,3}(?:,\\d{3})+|\\d+)\\.\\d\\d-?\\)?(?:\\s?(?:CR|DR|CAD|USD)\\b)?";
const ALONE = new RegExp(`^${AMOUNT}$`, "i"), LAST = new RegExp(`(?:^|\\s)(${AMOUNT})$`, "i");
/** What a page calls its columns: over them, or before what is in them (said to who listens to the page). */
const NAMED = /^(?:(?:transaction|posted|posting|value|running|account|available)\s+)?(date|description|details?|amount|withdrawals?|deposits?|debits?|credits?|purchases?|money (?:in|out)|balance|日期|说明|金额|余额)(\s*[:：]\s*|\s*(?=$|[^\p{L}\s]))/iu;
const OUT = /^(?:withdrawals?|debits?|purchases?|money out)$/i, IN = /^(?:deposits?|credits?|money in)$/i, LEFT = /^(?:balance|余额)$/i;
/** What is no name of anything: the money it is in, the time of day. And the page's own buttons, which a shop can be called as well: those are only left out beside other words. */
const NOTHING = /^(?:CAD|USD|\d{1,2}:\d\d(?::\d\d)?(?:\s?[ap]\.?m\.?)?(?:\s[A-Z]{2,4})?)$/i;
const ASIDE = /^(?:(?:view|show|see|hide|load|read|go to|skip to|select|choose|(?:link )?opens (?:in|a))\s.*|more|less|expand|collapse|open|close|print|download|export|search|filters?|sort(?: by)?|edit|dispute|next|previous|back|menu|select|status|category|type|all|new|\d+\s?-\s?\d+ of \d+|\d+ of \d+|page \d+.*)$/i;
const NOT_YET = /^(?:pending|processing|authori[sz](?:ed|ations?)|待入账|未入账|处理中)(?:\s+(?:transactions?|activity|authori[sz]ations?|items))?(?:\s*\(\d+\))?$/i, POSTED = /^(?:posted|completed|cleared|settled|recent|history|已入账|已完成)(?:\s+(?:transactions?|activity|history|items))?(?:\s*\(\d+\))?$/i;
/** A day in numbers alone, whose order the reader works out, or asks. */
const NUMBERS = /^\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2})$/;
const dayIn = (text: string, by: Day): Day | null => dayOn(text, by) ?? (NUMBERS.test(text) ? text : null);

type Piece = { day: Day } | { amount: string; of?: string | undefined } | { words: string; aside?: boolean } | { waits: boolean } | { named: string };

/** What one line says: one thing, or a whole transaction with its day before it and its amounts after it. */
function piecesOf(line: string, by: Day): Piece[] {
  const named = NAMED.exec(line), rest = named ? line.slice(named[0].length) : line, of = named?.[1]?.toLowerCase();
  if (named && !rest) return [{ named: of! }];
  const day = dayIn(rest, by);
  if (day) return [{ day }];
  if (ALONE.test(rest)) return [{ amount: rest, of }];
  if (NOT_YET.test(line)) return [{ waits: true }];
  if (POSTED.test(line)) return [{ waits: false }];
  let text = named && /[:：]/.test(named[2]!) ? rest : line;
  if (ASIDE.test(text)) return [{ words: text, aside: true }];
  if (!/\p{L}{2}/u.test(text) || NOTHING.test(text)) return [];
  const amounts: string[] = [];
  for (let found = LAST.exec(text); found && amounts.length < 3; found = LAST.exec(text)) amounts.unshift(found[1]!.trim()), text = text.slice(0, found.index).trim();
  if (!amounts.length) return [{ words: text }];
  const words = text.split(" ");
  for (let n = Math.min(words.length - 1, 5); n > 0; n--) {
    const first = dayIn(words.slice(0, n).join(" "), by);
    if (first) return [{ day: first }, { words: words.slice(n).join(" ") }, ...amounts.map((amount) => ({ amount }))];
  }
  return [...(text ? [{ words: text }] : []), ...amounts.map((amount) => ({ amount }))];
}

/** A text's lines; a day set as a leaf of a calendar, its month over its number, is one. `between`: signs that are room between its words. */
function linesIn(text: string, by: Day, between = /[\s•·|›»]+/g): string[] {
  const lines = text.normalize("NFKC").replace(/[\u2010-\u2015\u2212]/g, "-").split(/[\n\r\t]+/).map((line) => line.replace(between, " ").trim()).filter(Boolean), out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const two = `${lines[i]} ${lines[i + 1] ?? ""}`, leaf = /^(?:[a-z]{3,9}\.? \d{1,2}|\d{1,2} [a-z]{3,9}\.?)$/i.test(two) && dayOn(two, by);
    out.push(leaf ? two : lines[i]!);
    if (leaf) i++;
  }
  return out;
}
/** What most of some things have; of two that are as many, the smaller. */
function usual(counts: readonly number[]): number {
  const times = new Map<number, number>();
  for (const n of counts) times.set(n, (times.get(n) ?? 0) + 1);
  return [...times].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
}

type Line = Pick<Listed, "day" | "name" | "more" | "amount" | "balance">;
/** One of them, as it is put together. `own`: its day stands with it, and `before` are the words that come before that. `asides`: what may be the page's own. `told`: the page says of this one whether it waits. */
type Found = { day?: Day | undefined; own?: true; before: string[]; words: string[]; asides: string[]; amounts: { text: string; of?: string | undefined }[]; waits: boolean; told?: true };

/** The transactions of such a text, those not posted yet left out (`pending`); null where it is no such list. `by`: today. */
export function pastedList(text: string, by: Day): { lines: Line[]; pending: boolean } | null {
  const lines = linesIn(text, by);
  if (lines.length > MOST_ROWS) return null;
  const pieces = lines.flatMap((line) => piecesOf(line, by)), is = (what: string): boolean[] => pieces.map((p) => what in p), first = is("amount").indexOf(true);
  // (the day is under each line, not over it: none before the first amount, and one after the last)
  const under = is("day").lastIndexOf(true) > is("amount").lastIndexOf(true) && !pieces.slice(0, first).some((p) => "day" in p);
  // (a word beside each, or one over all of them: what waits does until the page says that the rest is posted, or, where it does not, for a day)
  const beside = (piece: { waits: boolean }, i: number): boolean => "amount" in (pieces[i + 1] ?? {}) || pieces.filter((p) => "waits" in p && p.waits === piece.waits).length > 1;
  const all: Found[] = [], made = (): Found => ({ day: under ? undefined : day, before: [], words: [], asides: [], amounts: [], waits });
  let day: Day | undefined, waits = false, since: Day | null = null, now = made(), named: string | undefined;
  const next = (): void => { if (now.amounts.length) all.push(now); now = made(); };
  for (const [i, piece] of pieces.entries()) {
    const label = named;
    named = undefined;
    if ("named" in piece) named = piece.named;
    else if ("waits" in piece) {
      if (beside(piece, i)) now.waits = piece.waits, (now.told = true);
      else {
        waits = piece.waits, since = waits && !pieces.slice(i).some((p) => "waits" in p && !p.waits) ? "" : null;
        next();
      }
    } else if ("words" in piece) {
      if (now.amounts.length) next();
      (piece.aside ? now.asides : now.words).push(piece.words);
    } else if ("amount" in piece) now.amounts.push({ text: piece.amount, of: piece.of ?? label });
    else if (!under) {
      day = piece.day;
      if (waits && since !== null) { if (since && since !== day) waits = false; else since = day; }
      if (now.amounts.length) next();
      Object.assign(now, { day, own: true, before: [...now.before, ...now.words], words: [], asides: [], waits: now.told ? now.waits : waits });
    } else if (now.amounts.length) { now.day = piece.day; next(); }
  }
  next();
  // (what is over the list has amounts too: what the account holds, by no day. And what is still to come, in a list of its own, has not happened)
  const from = all.findIndex((one) => one.day), some = all.slice(Math.max(0, from)).filter((one) => !one.day || NUMBERS.test(one.day) || one.day <= addDays(by, 1));
  // (of what comes before the first one's, all but as much as the others have is the page's; and so is what most of them say alike)
  const before = usual(some.filter((one) => one.own).slice(1).map((one) => one.before.length)), long = usual(some.slice(1).map((one) => one.words.length)), times = new Map<string, number>();
  const said = some.map((one, i) => (one.own ? [...(before ? one.before.slice(-before) : []), ...one.words] : i || !long ? one.words : one.words.slice(-long)));
  for (const words of said) for (const word of new Set(words)) times.set(word, (times.get(word) ?? 0) + 1);
  const wordsOf = (one: Found, i: number): string[] => {
    const own = said[i]!.filter((word) => some.length < 4 || times.get(word)! <= some.length / 2);
    return (own.length ? own : said[i]!.length ? said[i]! : one.asides).slice(0, 3);
  };
  const posted = some.map((one, i) => ({ ...one, words: wordsOf(one, i) })).filter((one) => one.day && one.words.length && !one.waits);
  if (from < 0 || posted.length < 2 || posted.length < some.filter((one) => !one.waits).length * 0.6) return null;
  /** With its sign before it, where the page says which way it went. */
  const signed = ({ text, of = "" }: { text: string; of?: string | undefined }): string => `${/-|\(|DR\b/i.test(text) || OUT.test(of) ? "-" : /\+|CR\b/i.test(text) || IN.test(of) ? "+" : ""}${/[¥￥]/.test(text) ? "¥" : ""}${/\d[\d,]*\.\d\d/.exec(text)![0]}`;
  return {
    pending: some.some((one) => one.waits),
    lines: posted.map(({ day, words, amounts }) => {
      const left = amounts.find(({ of }) => of && LEFT.test(of)) ?? (amounts.length > 1 ? amounts.at(-1) : undefined), own = amounts.find((one) => one !== left);
      const [name, ...more] = words;
      return { day: day!, name: name!, ...(more.length ? { more: more.join(" ") } : {}), amount: signed(own ?? left!), ...(left && own ? { balance: signed(left) } : {}) };
    }),
  };
}

/** The last four figures of the account, where one is named over its transactions: "Everyday chequing (4567)", "Visa •••• 4567", "account ending in 4567". */
const FOUR = /(?:\(|[•●·*xX.…]{2,}\s?|\bending (?:in|with)\s|\d-)(\d{4})\)?$/;
function accountOver(text: string, by: Day): string | null {
  const lines = linesIn(text, by, /\s+/g), first = lines.findIndex((line) => piecesOf(line, by).some((piece) => "day" in piece)), over = lines.slice(0, Math.max(0, first)).slice(-12);
  const said = new Set(over.flatMap((line) => FOUR.exec(line)?.[1] ?? []));
  return said.size === 1 ? `${over.some((line) => /\b(?:visa|mastercard|credit|card)\b|信用卡/i.test(line)) ? "Card" : "Account"} ending in ${[...said][0]!}` : null;
}

// ---- a table that is none by its marks: rows and cells by what they are called to who listens

const TAG = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
const EMPTY = new Set("area base br col embed hr img input link meta source track wbr".split(" ")), IN_LINE = new Set("a abbr b bdi em i mark small span strong sub sup u".split(" "));
const CELL = /^(?:cell|gridcell|columnheader|rowheader)$/;
/** Its rows as a CSV file's text; null where it has none with an amount. A day that stands over its lines is put beside each of them. `by`: today. */
export function gridText(html: string, by: Day): string | null {
  if (!/\brole\s*=\s*["']?row\b/i.test(html)) return null;
  const rows: { cells: string[]; day?: Day | undefined; names: boolean }[] = [], open: string[] = [];
  let at = 0, row: { cells: string[]; names: boolean } | null = null, rowAt = 0, cellAt = 0, cell = "", between = "", day: Day | undefined, waits = false;
  const words = (text: string): void => { if (cellAt) cell += text; else if (!row) between += text; };
  const plain = (text: string): string => said(text).replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
  const heading = (): void => { const text = plain(between); between = ""; if (!text) return; const on = dayOn(text, by); if (on) day = on; else if (NOT_YET.test(text)) waits = true; else if (POSTED.test(text)) waits = false; };
  for (const found of html.matchAll(TAG)) {
    words(html.slice(at, found.index));
    at = found.index + found[0].length;
    const [, , close, name = "", marks = ""] = found, tag = name.toLowerCase();
    if (!tag) continue;
    if (!IN_LINE.has(tag)) words(" "), !row && between.trim() && heading();
    if (close) {
      const to = open.lastIndexOf(tag);
      if (to < 0) continue;
      open.length = to;
      if (row && cellAt > to) row.cells.push(plain(cell)), (cellAt = 0);
      if (row && rowAt > to) { if (!waits && rows.length < MOST_ROWS) rows.push({ ...row, day }); row = null; }
      continue;
    }
    if (EMPTY.has(tag) || /\/\s*$/.test(marks)) continue;
    open.push(tag);
    const role = /\brole\s*=\s*["']?([\w-]+)/i.exec(marks)?.[1]?.toLowerCase() ?? "";
    if (role === "row" && !row) (row = { cells: [], names: false }), (rowAt = open.length), (cellAt = 0);
    else if (row && !cellAt && CELL.test(role) && row.cells.length < MOST_COLUMNS) (cellAt = open.length), (cell = ""), (row.names ||= role === "columnheader");
  }
  const lines = rows.filter((one) => one.cells.length), own = lines.filter((one) => one.cells.some((cell) => dayOn(cell, by))).length, dated = lines.some((one) => one.day) && own < lines.length / 2;
  const table = lines.map((one) => (dated ? [one.names ? "Date" : one.day ?? "", ...one.cells] : one.cells));
  return table.some(isPaid) ? csvOf(table) : null;
}

/** What was pasted, for the reader that knows its shape; null where it is nothing of a bank's. */
export function pastedAs({ html, text }: Pasted, by: Day): { is: "table"; text: string } | { is: "list"; page: PdfPage; pending: boolean } | null {
  // (how much of it there is in each shape: a page sets other things in tables too, and its transactions in none)
  const list = pastedList(text, by), tables = ([[markupText(html), ","], [gridText(html, by), ","], [/\t/.test(text) ? text : null, "\t"]] as const).flatMap(([table, delimiter]) => {
    try {
      const rows = table ? parseCsv(table, { delimiter, maxRows: MOST_ROWS }).map((row) => row.map((cell) => cell.trim())) : [], n = rows.filter(isPaid).length;
      return n > 1 ? [{ n, rows, text: table! }] : [];
    } catch {
      return []; // (no table after all)
    }
  });
  const table = tables.sort((a, b) => b.n - a.n)[0], whose = accountOver(text, by);
  if (table && table.n >= (list?.lines.length ?? 0) * 0.7) {
    if (!whose) return { is: "table", text: table.text };
    // (whose it is stands over the table: said in a column of its own, as some files have it)
    const wide = Math.max(...table.rows.map((row) => row.length)), names = table.rows.findIndex((row) => isPaid(row)) - 1;
    return { is: "table", text: csvOf(table.rows.map((row, i) => [...row, ...Array<string>(wide - row.length).fill(""), i === names ? "Account" : `****${whose.slice(-4)}`])) };
  }
  return list && { is: "list", page: tableOf(list.lines, whose ? [{ text: whose, x: 40, y: 20, w: whose.length * 4.4, h: 8 }] : []).page, pending: list.pending };
}
