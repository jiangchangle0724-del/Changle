/**
 * A CSV statement with the same layout and invented contents (IMP-9): the same lines and fields,
 * the same delimiter, quotes and line endings, the row of column names as it was, and every word
 * and number under it invented (invent.ts). The operator shares this in place of the file his
 * bank gave him, which stays on his device (SEC-12).
 *
 * The amounts are invented one by one. Where the reader understood the file and found a column of
 * balances after each line, the copy's balances follow from its invented amounts: the first one
 * invented, each next one the one before plus that line's amount, in the order the reader read the
 * lines and with the sign it read them with, so the copy reconciles as the original did (ACC-2),
 * and one that did not is off by the same sum. A file the reader did not settle, or one without
 * balances, has every number invented one by one.
 */
import { csvPreview, readAnyCsv, readCsvAs, type CsvRead } from "../core/anycsv";
import type { CsvLayout, ParsedStatement } from "../core/model";
import { parseAmount } from "../core/amounts";
import { exponentOf } from "../core/money";
import { reconcile } from "../core/reconcile";
import { maskNumbers, tidy } from "../core/text";
import { Inventor, isPlainNumber, numberLike, numberStyle, type NumberStyle, type Random } from "./invent";

type Field = { value: string; quoted: boolean; lead: string; trail: string };
type Line = { fields: Field[]; end: string };

/** The text cut into lines and fields, keeping what writing it back needs: which fields were in quotes, the spaces around them, and how each line ended. */
function scan(text: string, delimiter: string): Line[] {
  const lines: Line[] = [];
  let i = 0;
  const blank = (c: string | undefined): boolean => (c === " " || c === "\t") && c !== delimiter;
  while (i < text.length) {
    const fields: Field[] = [];
    let end = "";
    for (;;) {
      let lead = "";
      while (blank(text[i])) lead += text[i++];
      let value = "";
      let quoted = false;
      if (text[i] === '"') {
        quoted = true;
        i++;
        while (i < text.length && !(text[i] === '"' && text[i + 1] !== '"')) {
          if (text[i] === '"') i++;
          value += text[i++];
        }
        i++;
      }
      while (i < text.length && text[i] !== delimiter && text[i] !== "\n" && text[i] !== "\r") value += text[i++];
      const trail = quoted ? "" : (/[ \t]+$/.exec(value)?.[0] ?? "");
      fields.push({ value: trail ? value.slice(0, -trail.length) : value, quoted, lead, trail });
      if (text[i] === delimiter) {
        i++;
        continue;
      }
      if (text[i] === "\r" && text[i + 1] === "\n") end = "\r\n";
      else if (text[i] === "\n" || text[i] === "\r") end = text[i]!;
      i += end.length;
      break;
    }
    lines.push({ fields, end });
  }
  return lines;
}

/** The lines written back with a value for each field: the spaces, quotes and line endings as they were, and quotes added where a value needs them. */
function join(lines: readonly Line[], delimiter: string, value: (n: number, column: number) => string): string {
  return lines
    .map(
      (line, n) =>
        line.fields
          .map((field, column) => {
            const v = value(n, column);
            const quote = field.quoted || v.includes(delimiter) || /["\r\n]/.test(v);
            return `${field.lead}${quote ? `"${v.replace(/"/g, '""')}"` : v}${field.trail}`;
          })
          .join(delimiter) + line.end,
    )
    .join("");
}

// ---------------------------------------------------------------------------------------------
// Balances that follow from the amounts
// ---------------------------------------------------------------------------------------------

/** A balance with "CR" or "DR" beside it, after the number or before it, as the reader takes it (anycsv.ts, `amountOf`). */
const MARK_AFTER = /^(.*?[\d)])(\s*)(cr|dr|db)(\.?)$/i;
const MARK_BEFORE = /^(cr|dr|db)(\.?\s*)([-+($\d].*)$/i;

/**
 * A balance as the reader takes it from its cell (anycsv.ts, `readRows`): the number with its sign, or, with "CR" or
 * "DR" beside it, money you have and money you owe, the other way round on a card. Null for a cell that isn't a number.
 */
function printedOf(cell: string, decimal: "." | ",", currency: string, credit: boolean): number | null {
  const text = cell.trim();
  const after = MARK_AFTER.exec(text);
  const before = after ? null : MARK_BEFORE.exec(text);
  const mark = (after?.[3] ?? before?.[1])?.toLowerCase();
  const value = parseAmount(after ? after[1]! : before ? before[3]! : text, currency, { decimal });
  if (value === null || mark === undefined) return value;
  return (mark === "cr") === !credit ? Math.abs(value) : -Math.abs(value);
}

/** A word written in capitals, with a first capital, or neither, as `like` is. */
const caseLike = (word: string, like: string): string => (like === like.toLowerCase() ? word : like === like.toUpperCase() ? word.toUpperCase() : word[0]!.toUpperCase() + word.slice(1));

/** A balance written as `like`, the original's cell, wrote its own (`numberLike`), with its "CR" or "DR" turned where the balance went the other way. */
function balanceLike(like: string, printed: number, places: number, decimal: "." | ",", style: NumberStyle, credit: boolean): string | null {
  const text = like.trim();
  const after = MARK_AFTER.exec(text);
  const before = after ? null : MARK_BEFORE.exec(text);
  if (!after && !before) return numberLike(text, printed, places, decimal, style);
  const raw = after ? after[3]! : before![1]!;
  const has = printed >= 0 === !credit;
  const word = (raw.toLowerCase() === "cr") === has ? raw : caseLike(has ? "cr" : "dr", raw);
  const number = numberLike(after ? after[1]! : before![3]!, Math.abs(printed), places, decimal, { ...style, negative: undefined });
  if (number === null) return null;
  return after ? `${number}${after[2]}${word}${after[4]}` : `${word}${before![2]}${number}`;
}

/** A word no file holds, one for each row: letters only, which the reader keeps as they are (digits it would cut to four, IMP-6). */
const tagFor = (k: number): string => `QZ${String(k).replace(/\d/g, (d) => String.fromCharCode(65 + Number(d)))}Q`;

/** The columns a row keeps its money in. */
const moneyColumns = (layout: CsvLayout): number[] => (layout.amount.kind === "signed" ? layout.amount.columns.map((entry) => entry.column) : layout.amount.kind === "split" ? [layout.amount.out, layout.amount.in] : [layout.amount.column]);

/** How each statement's sums come out: the difference, 0 when they agree, null when they could not be checked. */
const sumsOf = (statements: readonly ParsedStatement[]): (number | null)[] =>
  statements.map((s) => {
    const sums = reconcile(s.lines, s.opening, s.closing);
    return sums.status === "reconciled" ? 0 : sums.status === "mismatch" ? sums.difference : null;
  });

/**
 * The copy's balances, by line, made to follow from its invented amounts; null when they can't be, and the balances are
 * then invented one by one like any other number.
 *
 * Which rows the reader read, as which lines, with which amounts and in which order, is the reader's own answer: each
 * row is given a word of its own where the reader takes the description from, the file and the copy are read again with
 * the layout, and the lines come back carrying their words. A row that only states a balance (an opening balance) is given
 * an amount of zero for this, so that it comes back too, in its place; nothing else of the row changes.
 */
function followed(lines: readonly Line[], header: number, delimiter: string, read: Extract<CsvRead, { ok: true }>, invented: readonly (readonly string[])[], inventor: Inventor): Map<number, string> | null {
  const layout = read.layout;
  const column = layout.balance;
  const words = layout.description[0];
  if (column === undefined || words === undefined || (layout.header && header < 0)) return null;
  const money = moneyColumns(layout);
  const decimal = layout.decimal;
  const original = (n: number, c: number): string => lines[n]!.fields[c]?.value ?? "";
  const fits = (line: Line): boolean => line.fields.length === layout.width || (line.fields.length > layout.width && line.fields.slice(layout.width).every((field) => field.value.trim() === ""));
  const rows = lines.map((_, n) => n).filter((n) => n > header && fits(lines[n]!));
  const tags = new Map<string, number>(rows.map((n, k) => [tagFor(k), n]));
  const tagOf = new Map<number, string>(rows.map((n, k) => [n, tagFor(k)]));
  const only = new Set(rows.filter((n) => money.every((c) => original(n, c).trim() === "") && original(n, column).trim() !== ""));
  const zero = `0${decimal}00`;
  const probe = (value: (n: number, c: number) => string): CsvRead => readCsvAs(join(lines, delimiter, (n, c) => (c === words && tagOf.has(n) ? tagOf.get(n)! : c === money[0] && only.has(n) ? zero : value(n, c))), layout);
  const was = probe(original);
  const is = probe((n, c) => invented[n]![c]!);
  if (!was.ok || !is.ok || was.statements.length !== read.statements.length) return null;
  const copied = new Map<number, number>();
  for (const s of is.statements) for (const line of s.lines) if (tags.has(line.description)) copied.set(tags.get(line.description)!, line.amount);

  const style = numberStyle(
    rows.map((n) => original(n, column)),
    decimal,
    rows.flatMap((n) => money.map((c) => original(n, c))),
  );
  // The original's amounts and balances, as their digits and marks: a balance of the copy is none of them, and holds none of the long ones.
  const coreOf = (cell: string): string => /\d[\d.,\s]*\d|\d/.exec(cell)?.[0] ?? "";
  const secrets = new Set(rows.flatMap((n) => [column, ...money].map((c) => coreOf(original(n, c)))).filter((core) => /[1-9]/.test(core)));
  const long = [...secrets].filter((core) => core.length >= 6);
  const leaks = (text: string): boolean => secrets.has(coreOf(text)) || long.some((core) => text.includes(core));
  const out = new Map<number, string>();

  for (const s of was.statements) {
    // the statement's lines in the order the reader read them, oldest first, rows that only state a balance among them
    const items = s.lines.map((line) => ({ n: tags.get(line.description), line }));
    if (items.some((item) => item.n === undefined || !copied.has(item.n))) return null;
    const credit = s.account.kind === "credit";
    const places = exponentOf(s.account.currency);
    const printed = items.map((item) => (original(item.n!, column).trim() === "" ? null : printedOf(original(item.n!, column), decimal, s.account.currency, credit)));
    // The reader's balance is the printed one, or the printed one turned round, on a card that prints what is owed: which, the lines it gave back say.
    const rho = items.some((item, i) => item.line.balance !== undefined && item.line.balance !== 0 && item.line.balance === -printed[i]!) ? -1 : 1;
    if (items.some((item, i) => item.line.balance !== (printed[i] === null ? undefined : rho * printed[i]!))) return null;
    const first = printed.findIndex((p) => p !== null);
    if (first < 0) continue;
    // Where the original's balance does not follow from its amounts, and by how much: the copy is off there, by as much.
    const off = new Map<number, number>();
    for (let i = first + 1, last = first, sum = 0; i < items.length; i++) {
      sum += items[i]!.line.amount;
      if (printed[i] === null) continue;
      const step = rho * printed[i]! - rho * printed[last]! - sum;
      if (step !== 0) off.set(i, step);
      [last, sum] = [i, 0];
    }
    const size = (v: number): number => String(Math.floor(Math.abs(v) / 10 ** places)).length;
    // Where the copy's balances stand against its first one: the sums of its invented amounts, step by step, with the original's differences.
    const from: (number | null)[] = [];
    for (let i = first, at = 0; i < items.length; i++) {
      if (i > first) at += copied.get(items[i]!.n!)! + (off.get(i) ?? 0);
      from[i] = printed[i] === null ? null : at;
    }
    // The first balances that keep every balance on the side of zero the original's is on, when there are any: a card's file is read
    // the other way round when most of what it owes turns into credit, and a reader goes by that.
    let [low, high] = [-Infinity, Infinity];
    for (let i = first; i < items.length; i++) {
      if (printed[i] === null) continue;
      const side = Math.sign(rho * printed[i]!);
      if (side > 0) low = Math.max(low, -from[i]! + 1);
      else if (side < 0) high = Math.min(high, -from[i]! - 1);
      else [low, high] = [Math.max(low, -from[i]!), Math.min(high, -from[i]!)];
    }
    /** A first balance on the right side, as far past the edge as the original's first balance is big: invented digits for that distance. */
    const inside = (): number | null => {
      if (low > high) return null;
      const reach = Math.abs(printedOf(inventor.text(original(items[first]!.n!, column)), decimal, s.account.currency, credit) ?? 0);
      if (low === -Infinity && high === Infinity) return null;
      if (low === -Infinity) return high - reach;
      if (high === Infinity) return low + reach;
      return low + (reach % (high - low + 1));
    };
    // The first balance is invented from the original's, digit by digit (`Inventor.text`). Of a few such, and one put on the right
    // side of zero where that takes it, the one whose balances keep the original's signs best, and then their sizes, is taken;
    // none that holds an amount or balance of the original.
    let best: { score: number; texts: Map<number, string> } | null = null;
    const perfect = printed.filter((p) => p !== null).length * 3;
    for (let tries = 0; tries < 24 && (best === null || best.score < perfect); tries++) {
      const drawn = tries % 2 === 1 ? inside() : null;
      const start = drawn !== null ? rho * drawn : printedOf(inventor.text(original(items[first]!.n!, column)), decimal, s.account.currency, credit);
      if (start === null) return null;
      const texts = new Map<number, string>();
      let score = 0;
      let leaked = false;
      for (let i = first; i < items.length; i++) {
        if (printed[i] === null) continue;
        const at = rho * start + from[i]!;
        const text = balanceLike(original(items[i]!.n!, column), rho * at, places, decimal, style, credit);
        if (text === null) return null;
        if (leaks(text)) leaked = true;
        score += (Math.sign(rho * at) === Math.sign(printed[i]!) ? 2 : 0) + (size(at) === size(printed[i]!) ? 1 : 0);
        texts.set(items[i]!.n!, text);
      }
      if (!leaked && (best === null || score > best.score)) best = { score, texts };
    }
    if (best === null) return null;
    for (const [n, text] of best.texts) out.set(n, text);
  }
  // Read back, the copy has the original's layout, and its sums come out as the original's did; short of that, nothing is changed.
  const copy = readAnyCsv(join(lines, delimiter, (n, c) => (c === column && out.has(n) ? out.get(n)! : invented[n]![c]!)));
  if (!copy.ok || JSON.stringify(copy.layout) !== JSON.stringify(layout) || JSON.stringify(sumsOf(copy.statements)) !== JSON.stringify(sumsOf(read.statements))) return null;
  return out;
}

export type CsvFixture = { text: string; delimiter: string; /** The line kept as it was, counting from 0: the row of column names. */ header: number | null };

export function inventCsv(text: string, random: Random): CsvFixture {
  const mark = text.startsWith("﻿") ? "﻿" : "";
  const body = text.slice(mark.length);
  const shown = csvPreview(body);
  const delimiter = shown?.delimiter ?? ",";
  const lines = scan(body, delimiter);
  // the row of column names, found again among the lines: the first whose cells are the names the reader saw
  const cut = (cells: readonly string[]): string => {
    const all = cells.map((cell) => tidy(maskNumbers(cell.trim()), 40));
    while (all.length && all[all.length - 1] === "") all.pop();
    return all.join("\n");
  };
  const names = shown?.names ? cut(shown.names) : null;
  const header = names === null ? -1 : lines.findIndex((line) => cut(line.fields.map((field) => field.value)) === names);
  const inventor = new Inventor(random);
  lines.forEach((line, n) => {
    if (n !== header) for (const field of line.fields) inventor.learn(field.value);
  });
  // The column the reader takes the account from, when it can read the file. A reader tells the accounts in a file apart
  // by what stands there, so one real account has to come out as one invented account, and two as two.
  const read = readAnyCsv(body);
  const account = read.ok ? read.layout.account : undefined;
  /** What a cell that is one number and nothing else was given: the same number again gets the same again. */
  const given = new Map<string, string>();
  const invented = lines.map((line, n) =>
    line.fields.map((field, column) => {
      // (in the row of names the words stay; a number there is nobody's column name, so it goes)
      if (n === header) return field.value.replace(/\d/g, () => String(Math.floor(random() * 10)));
      if (column === account) return inventor.account(field.value);
      if (isPlainNumber(field.value)) {
        // (a file the reader can't read yet may keep its account in such a column too, and is the file most worth sharing)
        if (!given.has(field.value)) given.set(field.value, inventor.text(field.value));
        return given.get(field.value)!;
      }
      return inventor.text(field.value);
    }),
  );
  // every number above is invented as it was before; then, where the reader settled the file and it has balances, they are made to follow
  const balances = read.ok ? followed(lines, header, delimiter, read, invented, inventor) : null;
  const column = read.ok ? read.layout.balance : undefined;
  const written = join(lines, delimiter, (n, c) => (balances && c === column && balances.has(n) ? balances.get(n)! : invented[n]![c]!));
  return { text: mark + written, delimiter, header: header < 0 ? null : header };
}
