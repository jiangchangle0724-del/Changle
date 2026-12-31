/**
 * A table set the way a web page sets one, put back in rows.
 *
 * Statements come out of a browser as often as out of a print shop: a page of online banking printed to a file, or a
 * statement made from such a page. A long name takes two or three lines there, in its own column, and so may the day,
 * with the amounts beside the middle of them; the names of the columns take several lines too, and stand over the middle
 * of a column, or at its left with the amounts at its right. Read line by line (pdfstatement.ts) such a table falls
 * apart: a name goes to the line before it, an amount to the column beside its own.
 *
 * Here the table is measured first, and by what stands in it rather than by its names: where the days start, where the
 * wording does, and the few edges the amounts keep to. Its rows are found by how far apart their lines stand, less
 * within one than between two, and each is then given back as one line under one line of names, every amount at the edge
 * of its own column. pdfstatement.ts reads that as it reads any other table, and keeps whichever of the two readings the
 * statement's own sums bear out.
 *
 * What a page's end does to a row differs by the program that printed it: it is cut in two (a browser), its cells are set
 * a little up or down from each other, it is pushed apart, or the line that is cut through is printed on both pages.
 */
import { amountOf, type Cell, cellsOf, type Columns, columnsOf, endAmount, leadingDates, namesApart, plain, runAt, wordsApart, type Written } from "./pdfcells";
import type { PdfRun } from "./pdftext";

/** A line of a page. `more`: words that go on with the line above, whatever a reader would make of them. */
export type Line = { y: number; h: number; cells: Cell[]; more?: true };

/** Where the names of a table's columns stand to what is under them, when that is not one over the other. */
export type Lean = "left" | "right";

type Span = { x: number; right: number; n: number };
type Head = { from: number; to: number; cells: Cell[]; columns: Columns };
/** A table on one page: its names (none on a page it only goes on over), and the lines under them. */
type Part = { page: number; head: Head | null; from: number; to: number };
/** Tables with the same names in the same places, on however many pages: measured as one. */
type Table = { head: Head; parts: Part[] };

const overlaps = (a: { x: number; right: number }, b: { x: number; right: number }, by = 0): boolean => a.x < b.right - by && b.x < a.right - by;

/**
 * Words that go on from one line to the next; a word or a number broken after its hyphen is one again ("e-" over
 * "Transfer", "2026-" over "11-03"), and Chinese has no space to begin with.
 */
const joined = (parts: readonly string[]): string =>
  parts.reduce((text, part) => {
    const whole = (/[\p{L}\p{N}][-/]$/u.test(text) && /^[\p{L}\p{N}]/u.test(part)) || (/\p{Script=Han}$/u.test(text) && /^\p{Script=Han}/u.test(part));
    return text === "" || part === "" || whole ? text + part : `${text} ${part}`;
  }, "");

/** Cells of several lines that stand over one another, each column as one cell, its words from the top down. */
function stacked(lines: readonly { cells: readonly Cell[] }[]): Cell[] {
  const all = lines.flatMap((line, row) => line.cells.map((cell) => ({ cell, row }))).sort((a, b) => a.cell.x - b.cell.x);
  const columns: { x: number; right: number; h: number; of: typeof all }[] = [];
  for (const one of all) {
    const last = columns[columns.length - 1];
    // (a word too long for its column runs into the next: that does not make them one)
    if (last && Math.min(one.cell.right, last.right) - one.cell.x > Math.min(one.cell.right - one.cell.x, last.right - last.x) / 2) {
      last.of.push(one);
      last.right = Math.max(last.right, one.cell.right);
      last.h = Math.max(last.h, one.cell.h);
    } else columns.push({ x: one.cell.x, right: one.cell.right, h: one.cell.h, of: [one] });
  }
  return columns.map(({ of, ...span }) => ({ ...span, text: joined(of.sort((a, b) => a.row - b.row || a.cell.x - b.cell.x).map(({ cell }) => cell.text)) }));
}

/**
 * Names set so close that they came as one cell, over (or under) others that stand apart: each word goes with the one it
 * is nearest to ("TRANSACTION POSTING" over "DATE  DATE").
 */
function shared(cell: Cell, lines: readonly (readonly Cell[])[]): Cell[] {
  const by = lines.map((others) => others.filter((other) => overlaps(other, cell, 0.5))).reduce((a, b) => (b.length > a.length ? b : a), []);
  if (by.length < 2) return [cell];
  const words = (cell.runs ?? []).flatMap(wordsApart);
  const near = (word: { x: number; w: number }): number => by.reduce((best, other, i) => (Math.abs(other.x + other.right - 2 * word.x - word.w) < Math.abs(by[best]!.x + by[best]!.right - 2 * word.x - word.w) ? i : best), 0);
  return by.flatMap((_, i): Cell[] => {
    const own = words.filter((word) => near(word) === i);
    return own.length ? [{ text: own.map((word) => word.text).join(" "), x: own[0]!.x, right: own.at(-1)!.x + own.at(-1)!.w, h: cell.h }] : [];
  });
}

/**
 * A run; or several that touch, as one: a file can set a word in pieces cut anywhere ("SEP 2" and "8 SEP 29"). `about`: it
 * was cut out of one, and starts about there, by how wide its letters usually are.
 */
type Run = PdfRun & { of?: PdfRun[]; about?: true };
const glued = (of: PdfRun[]): Run => {
  const [first, last] = [of[0]!, of[of.length - 1]!];
  return { ...first, text: of.map((run) => run.text).join(""), w: last.x + last.w - first.x, of };
};

/** A part of a run, where it stands: what it was made of says it best. */
function cut(run: Run, from: number, to: number): Run {
  let at = 0, about = run.about === true && from === 0;
  const of = (run.of ?? [run]).flatMap((part) => {
    const [a, b] = [Math.max(from - at, 0), Math.min(to - at, part.text.length)];
    if (a > 0 && a < b && from >= at) about = true;
    at += part.text.length;
    return a < b ? [runAt(part, a, b)] : [];
  });
  const { about: _, ...made } = (of.length > 1 ? glued(of) : of[0] ?? runAt(run, from, to)) as Run;
  return about ? { ...made, about } : made;
}

/** A line's runs, the days that begin one and the amounts that end one as runs of their own: columns a few points apart can come as one run. */
function runsOf(line: Line, currency: string, decimal: "." | ","): Run[] {
  const whole: Run[] = [];
  /** Is what touches the end of this the next column's? An amount after a word or another amount, a word after a day with its year: what stands there was too long for its own. */
  const next = (last: string, text: string): boolean => {
    const said = text.trim().split(" "), day = leadingDates(last.trim(), 1);
    return (/\p{L}$/u.test(last) && endAmount(said, currency, decimal)?.used === said.length) || (/\d$/.test(last) && /^[-(]?\$/.test(text)) || (day.dates[0]?.full === true && day.rest === "" && /^\p{L}/u.test(text));
  };
  for (const run of line.cells.flatMap((cell) => cell.runs ?? [])) {
    const last = whole[whole.length - 1];
    if (last && Math.abs(run.x - last.x - last.w) < run.h * 0.1 && !next(last.text, run.text)) whole[whole.length - 1] = glued([...(last.of ?? [last]), run]);
    else whole.push(run);
  }
  // (two amounts that touch: each has its cents, and no more than two figures of them)
  const cents = decimal === "." ? /\.\d\d(?=[-(]?\$?\d[\d,]*\.\d\d(?!\d))/ : /,\d\d(?=\d[\d ]*,\d\d(?!\d))/;
  const amounts = whole.flatMap((run): Run[] => {
    const at = cents.exec(run.text);
    return at ? [cut(run, 0, at.index + 3), cut(run, at.index + 3, run.text.length)] : [run];
  });
  return amounts.flatMap((run): Run[] => {
    const parts: Run[] = [], ends: Run[] = [];
    let [from, to] = [run.text.length - run.text.trimStart().length, run.text.trimEnd().length];
    if (from >= to) return [];
    for (let before: Written | undefined; ;) {
      const day = leadingDates(run.text.slice(from, to), 1, before), left = to - day.rest.length;
      if (!day.dates.length || day.rest === "" || !(/^\s/.test(run.text.slice(left - 1)) || (day.dates[0]!.full && /^\p{L}/u.test(day.rest)))) break;
      parts.push(cut(run, from, left));
      from = left;
      before = day.dates[0];
    }
    for (;;) {
      const said = run.text.slice(from, to).split(" "), got = said.length > 1 ? endAmount(said, currency, decimal) : null;
      if (!got || got.used >= said.length) break;
      const start = to - said.slice(-got.used).join(" ").length;
      ends.unshift(cut(run, start, to));
      to = run.text.slice(0, start).trimEnd().length;
    }
    return [...parts, cut(run, from, to), ...ends];
  });
}

/** Runs that go on from one column into the next, cut at the space nearest to where it starts. */
const cutAt = (runs: readonly Run[], starts: readonly number[], tall: number): Run[] =>
  starts.reduce<Run[]>((all, start) => all.flatMap((run) => {
    if (run.x >= start - 1.5 || run.x + run.w <= start + 1.5) return [run];
    const cuts = [...run.text.matchAll(/\s(?=\S)/g)].map((m) => m.index + 1), off = (at: number): number => Math.abs(cut(run, at, run.text.length).x - start);
    const at = cuts.reduce((a, b) => (off(b) < off(a) ? b : a), cuts[0] ?? 0);
    return at && off(at) < tall * 0.6 ? [cut(run, 0, at), cut(run, at, run.text.length)] : [run];
  }), [...runs]);

/** Nothing but these words. */
const only = (words: string): RegExp => new RegExp(`^(?:(?:${words})(?:\\s+|$))+$`);
/** What can finish a column's name on a line of its own: a unit, or more of the words such names are made of ("from your account ($)"), and not one other. */
const FINISH = only(
  "\\(?(?:en )?(?:[a-z]{0,3}\\$|cad|usd)\\)?|&|and|of|from|to|your|the|account|transactions?|dates?|details?|description|activity|amounts?|balances?|debits?|credits?|deposits?|withdrawals?|cheques?|checks?|payments?|charges?|paid|added|deducted|money|funds|out|in" +
  "|et|de|du|des|la|le|les|votre|compte|operations?|l'operation|montants?|soldes?|depots?|retraits?",
);
/** The same over the wording: a page can begin with the end of a name, right under the names of the columns ("payment", "Deposit"). */
const TOLD = only("&|and|of|the|your|transactions?|details?|description|activity|de|des|la|l'operation|operations?|libelle");
/** What the first line of a column's name can say, when its last says the rest. */
const START = /^(?:&|of|and|transactions?|trans\.?|post(?:ing|ed)?|effective|value|date|description|details?|activity|cheques?|checks?|withdrawals?|deposits?|debits?|credits?|money|paid|funds|amounts?|balance|account|running|de|montants?|soldes?|depots?|retraits?|operations?|libelle)(?!\p{L}).{0,20}$/u;

/** Does a cell say no more than this? Two names so wide that they touch can have come as one ("TransactionPosting"): then each of them. */
const says = (what: RegExp, { text, runs = [] }: Cell): boolean => what.test(plain(text)) || (runs.length > 1 && runs.every((run) => what.test(plain(run.text))));

/** The most lines a table's names take, those that stand between two others counted too. */
const NAME_LINES = 9;

/** The names on a line. They stand closer than cells do: a third of their height apart is another name, and so is one that begins over the end of the last. */
function namesOn(line: Line): Cell[] {
  const parts: PdfRun[][] = [];
  for (const run of line.cells.flatMap((cell) => cell.runs ?? [])) {
    const part = parts[parts.length - 1], last = part?.[part.length - 1];
    if (last && run.x > last.x + last.w - run.h * 0.3) part!.push(run);
    else parts.push([run]);
  }
  return parts.flatMap((runs) => cellsOf({ runs }, 0.36)).flatMap(namesApart);
}

/** The names on each line of a page; null on one with an amount or a day, or with more on it than any table has over it. */
const namesOf = (lines: readonly Line[], currency: string, decimal: "." | ","): (Cell[] | null)[] =>
  lines.map((line) => {
    if (line.cells.reduce((n, cell) => n + (cell.runs?.length ?? 0), 0) > 300 || line.cells.some((cell) => amountOf(cell, currency, decimal) || leadingDates(cell.text, 1).dates.length)) return null;
    const names = namesOn(line);
    return names.length > 24 ? null : names;
  });

/** The names of a table's columns, from this line on. */
function headFrom(lines: readonly Line[], names: readonly (Cell[] | null)[], n: number): (Head & { size: number }) | null {
  let best: (Head & { size: number }) | null = null;
  for (let to = n; to < lines.length && to < n + NAME_LINES && names[to]; to++) {
    const line = lines[to]!, before = lines[to - 1];
    if (to > n && line.y - before!.y > Math.max(line.h, before!.h, 1) * 1.9) break;
    const parts = names.slice(n, to + 1) as Cell[][];
    const cells = stacked(parts.map((one, i) => ({ cells: one.flatMap((cell) => shared(cell, parts.filter((_, at) => at !== i))) })));
    const columns = columnsOf(cells, []);
    if (!columns) continue;
    const size = columns.dates.length + columns.numbers.length + (columns.description === null ? 0 : 1);
    const placed = [...columns.dates, ...columns.numbers].map(({ x }) => cells.find((cell) => cell.x === x) ?? { x, right: x });
    const goesOn = (cell: Cell): boolean => says(placed.some((name) => overlaps(name, cell)) ? FINISH : TOLD, cell);
    if (!best || size > best.size || (size === best.size && line.cells.every(goesOn))) best = { from: n, to, cells, columns, size };
  }
  return best;
}

/** The tables of the pages, those with the same names in the same places together. */
function tablesOf(pages: readonly (readonly Line[])[], currency: string, decimal: "." | ","): Table[] {
  const tables: Table[] = [];
  let last: Table | null = null;
  pages.forEach((lines, page) => {
    const names = namesOf(lines, currency, decimal);
    let part: Part | null = last && { page, head: null, from: 0, to: lines.length };
    if (part) last!.parts.push(part);
    for (let n = 0; n < lines.length; n++) {
      let head = headFrom(lines, names, n);
      if (!head) continue;
      // (a line over the names can be taken for a part of them: one that says nothing a name begins with is let go)
      for (let next = n + 1; next <= head.to; next++) {
        const later = headFrom(lines, names, next);
        if (later && (later.size > head.size || (later.size === head.size && !lines.slice(head.from, later.from).every(({ cells }) => cells.every((cell) => says(START, cell)))))) head = later;
      }
      if (part) part.to = head.from;
      part = { page, head, from: head.to + 1, to: lines.length };
      const at = head, same = tables.find(({ head: one }) => one.cells.length === at.cells.length && one.cells.every((cell, i) => Math.abs(cell.x - at.cells[i]!.x) < 1.5 && Math.abs(cell.right - at.cells[i]!.right) < 1.5));
      if (same) same.parts.push(part);
      else tables.push({ head, parts: [part] });
      last = same ?? tables[tables.length - 1]!;
      n = head.to;
    }
  });
  // (one whose day stands after the amounts, or whose lines are numbered, is set by a print shop: it is left as it is)
  return tables
    .filter(({ head: { columns } }) => !columns.after && columns.numbered === undefined)
    .map(({ head, parts }) => ({ head, parts: parts.filter((part) => part.head || part.to > part.from) }));
}

/** Places that are one place, give or take `slack` from each to the next, the fullest first. */
function places(xs: readonly number[], slack: number): { x: number; n: number }[] {
  const found: { x: number; n: number; last: number }[] = [];
  for (const x of [...xs].sort((a, b) => a - b)) {
    const at = found[found.length - 1];
    if (at && x - at.last <= slack) (at.n++, (at.last = x));
    else found.push({ x, n: 1, last: x });
  }
  return found.sort((a, b) => b.n - a.n || a.x - b.x);
}

/** The columns the amounts make: they keep to an edge, or to a middle; whichever makes the fewest columns of them is how they are set. */
function moneyColumns(amounts: readonly { x: number; right: number }[], slack: number): Span[] {
  const edges = [(a: Omit<Span, "n">) => a.right, (a: Omit<Span, "n">) => a.x, (a: Omit<Span, "n">) => (a.x + a.right) / 2];
  const ways = edges.map((edge) => {
    const groups: (Span & { last: number })[] = [];
    for (const one of [...amounts].sort((a, b) => edge(a) - edge(b))) {
      const at = groups[groups.length - 1];
      if (at && (edge(one) - at.last <= slack || overlaps(one, at, slack))) Object.assign(at, { x: Math.min(at.x, one.x), right: Math.max(at.right, one.right), n: at.n + 1, last: edge(one) });
      else groups.push({ x: one.x, right: one.right, n: 1, last: edge(one) });
    }
    return groups;
  });
  const found = ways.reduce((a, b) => (b.length < a.length ? b : a));
  // (more than any table has: the fullest of them)
  return found.sort((a, b) => b.n - a.n).slice(0, 12).sort((a, b) => a.x - b.x);
}

/** Which column of amounts each name is over, in their order: the one it stands over, or else the one beside it on the side `lean` says. */
function under(names: readonly { x: number; right: number }[], columns: readonly Span[], lean: Lean): (Span | null)[] {
  const cost = (column: Span, k: number): number => {
    const name = names[k]!;
    if (overlaps(column, name)) return 0;
    if (names.some((one, i) => i !== k && (overlaps(column, one) || (one.x >= Math.min(column.x, name.x) && one.right <= Math.max(column.right, name.right))))) return Infinity;
    return (name.right <= column.x) === (lean === "left") ? 1 : 10;
  };
  let best: { cost: number; of: (Span | null)[] } = { cost: Infinity, of: [] };
  const go = (i: number, from: number, spent: number, of: (Span | null)[]): void => {
    if (spent >= best.cost) return;
    if (i === columns.length) return void (best = { cost: spent, of });
    for (let k = from; k < names.length; k++) go(i + 1, k + 1, spent + cost(columns[i]!, k), of.map((one, at) => (at === k ? columns[i]! : one)));
    // (amounts under none of the names are part of the wording)
    go(i + 1, from, spent + 100 * columns[i]!.n, of);
  };
  go(0, 0, 0, names.map(() => null));
  return best.of;
}

/**
 * A line of a table taken apart by its columns; `money`: which of the names each amount is under; `signs`: where a minus
 * or a bracket stands under one alone, its amount too wide to follow on the same line.
 */
type Piece = { line: Line; dates: string[]; words: Cell[]; money: Map<number, Cell>; signs: Map<number, string>; stray: boolean };
const hasMoney = (piece: Piece): boolean => piece.money.size > 0;

/** More runs than a hundred pages of such a table have: a file with more is read as its lines lie, and cannot make this take long (T-11). */
const MAX_RUNS = 60_000;

export function inRows(pages: readonly (readonly Line[])[], currency: string, decimal: "." | ",", lean: Lean): { pages: Line[][]; folded: number } | null {
  if (pages.flat().reduce((n, line) => n + line.cells.reduce((sum, cell) => sum + (cell.runs?.length ?? 0), 0), 0) > MAX_RUNS) return null;
  const tables = tablesOf(pages, currency, decimal);
  if (!tables.length) return null;
  let folded = 0;
  const changed = new Map<number, { from: number; to: number; lines: Line[] }[]>();
  for (const table of tables) {
    const { columns, cells: names } = table.head;
    const lines = table.parts.flatMap((part) => pages[part.page]!.slice(part.from, part.to));
    const tall = places(lines.map((line) => line.h), 0.2)[0]?.x ?? 10;

    // --- where the days and the wording start
    const starts: Run[] = [], worded: Run[] = [];
    const taken = new Map(lines.map((line) => [line, runsOf(line, currency, decimal)]));
    for (const runs of taken.values()) {
      let at = 0;
      for (let k = 0; k < columns.dates.length && at < runs.length; k++) {
        // (as many runs as are one day, whole words or single letters: what comes after them is the next column's)
        let end = at;
        for (let to = at + 1, text = ""; to <= runs.length && text.length < 24; to++) {
          text = textOf(runs.slice(at, to));
          const read = leadingDates(text, 1);
          if (read.dates.length && /^[,.]?$/.test(read.rest)) end = to;
        }
        if (end === at) break;
        starts.push(runs[at]!);
        at = end;
      }
      // (what follows a day is the wording, or on a row whose name stands over and under that line, its first amount)
      if (at < runs.length && amountsOn(runs.slice(at), currency, decimal)[0]?.x !== runs[at]!.x) worded.push(runs[at]!);
    }
    // (a day too wide for its column is on two lines, "2026-" over "11-03", and no line of it says a day: it stands under its name)
    /** Where most of these start: where the file puts one, when it says so of any there. */
    const given = (x: number, of: readonly Run[]): number => places(of.filter((run) => !run.about && Math.abs(run.x - x) < tall * 0.6).map((run) => run.x), 1.5)[0]?.x ?? x;
    const often = places(starts.map((run) => run.x), 1.5), dated = often.filter((place) => place.n * 5 >= often[0]!.n).slice(0, columns.dates.length).map((place) => given(place.x, starts)).sort((a, b) => a - b);
    const days = dated.length === columns.dates.length ? dated : columns.dates.map(({ x }) => dated.find((at) => Math.abs(at - x) < tall * 2) ?? x);
    // (the first of the places near the one most of them start at: a word that has a line to itself is where the file puts it)
    const after = days[days.length - 1]! + tall, told = places(worded.map((run) => run.x).filter((x) => x > after), 1.5), most = told[0]?.x;
    const words = most === undefined ? columns.description ?? after + tall * 3 : Math.min(...told.map((place) => place.x).filter((x) => x > most - tall * 1.2));

    // --- the columns of the amounts, and the name over each
    const amounts = [...taken.values()].flatMap((runs) => amountsOn(runs, currency, decimal)).filter((amount) => amount.x > words + 1);
    const heads = columns.numbers.map((number) => names.find((name) => name.x === number.x) ?? number);
    const spans = under(heads, moneyColumns(amounts, tall * 0.45), lean);
    const found = spans.filter((span) => span !== null);
    if (!found.length) continue;
    const last = Math.max(...found.map((span) => span.right));

    // --- each line by its columns
    const piece = (line: Line): Piece => {
      // (what was cut out of a run with the day before it starts where its column does)
      const runs = cutAt(taken.get(line)!, [...days.slice(1), words], tall).map((run): Run => {
        const at = run.about ? [...days.slice(1), words].find((x) => Math.abs(run.x - x) < tall * 0.6 || (x === words && run.x > x && run.x < x + tall * 1.2)) : undefined;
        return at === undefined ? run : { ...run, x: at, w: run.w + run.x - at };
      });
      // (a cheque's number, in a column of its own between the two, is neither the day nor the wording)
      const dates = days.map((x, k) => textOf(runs.filter((run) => run.x >= x - (k ? 1.5 : 3) && run.x < (days[k + 1] ?? columns.coded ?? words) - 1.5)));
      const money = new Map<number, Cell>(), signs = new Map<number, string>(), used = new Set<PdfRun>();
      spans.forEach((span, k) => {
        if (!span) return;
        const own = runs.filter((run) => run.x >= span.x - 1.5 && run.x + run.w <= span.right + 1.5), text = textOf(own), said = text.split(" ");
        if (/^[-(]$/.test(text)) signs.set(k, text);
        else if (!own.length || endAmount(said, currency, decimal)?.used !== said.length) return;
        else money.set(k, { text, x: own[0]!.x, right: span.right, h: line.h });
        for (const run of own) used.add(run);
      });
      const wording: Cell[] = [];
      for (const cell of cellsOf({ runs: runs.filter((run) => !used.has(run) && run.x >= words - 1.5 && run.x <= last + 2) })) {
        // (an amount set in one run with the words before it)
        const said = cell.text.split(" "), got = endAmount(said, currency, decimal);
        const k = got && got.used < said.length ? spans.findIndex((span, i) => span !== null && !money.has(i) && Math.abs(cell.right - span.right) <= 2) : -1;
        if (k < 0) wording.push(cell);
        else {
          money.set(k, { text: said.slice(-got!.used).join(" "), x: spans[k]!.x, right: spans[k]!.right, h: cell.h });
          wording.push({ text: said.slice(0, -got!.used).join(" "), x: cell.x, right: spans[k]!.x - 1, h: cell.h });
        }
      }
      // (a currency's sign by itself, at the left of a column of money, is no word)
      return { line, dates, words: wording.filter((cell) => !/^[A-Z]{0,3}\$$/.test(cell.text)), money, signs, stray: (runs[0]?.x ?? 0) < days[0]! - 3 };
    };

    const read = table.parts.map((part) => joinedSigns(pages[part.page]!.slice(part.from, part.to).map(piece), tall));
    // (nor is anything that stands over the names of a page and has no amounts the end of the table on the page before it)
    table.parts.forEach((part, i) => {
      if (!part.head && part.to < pages[part.page]!.length && !read[i]!.some(hasMoney)) for (const one of read[i]!) one.stray = true;
    });
    // (words that start where no words of a row do are none of the table's: a page's own heading, a foot)
    const begin = [words, ...places(read.flat().flatMap((one) => (one.money.size ? one.words.map((cell) => cell.x) : [])), 1.5).map((place) => place.x)];
    // (as are words that start where the days do and run on over the next column, several that run on under the amounts, and "(continued)")
    const across = ({ line, words: said }: Piece): boolean =>
      /^\(?(?:continued|suite)\b/i.test(said[0]?.text ?? "") || taken.get(line)!.some((run) => run.x < words - 1.5 && run.x + run.w > words + tall / 2) || said.some((cell) => cell.text.includes(" ") && found.some((span) => overlaps(cell, span, tall)));
    for (const one of read.flat()) if (!hasMoney(one) && (across(one) || (one.words[0] && !begin.some((x) => Math.abs(x - one.words[0]!.x) <= tall * 0.4)))) one.stray = true;
    const balance = columns.numbers.findIndex((number) => number.role === "balance");
    const level = onceOverPages(read, balance).map((pieces) => levelled(pieces, tall));
    // (how far apart two lines of one cell stand; null where none stand closer than two rows do, and there is nothing to put together)
    const pitch = usual(level.flatMap((pieces) => pitches(pieces, tall))), close = usual(level.flatMap((pieces) => leads(pieces, tall))), next = close && close.least < (pitch?.least ?? Infinity) - 0.3 ? close : null;
    const lead = next && (next.least + next.most) / 2, gap = next && gapOf(level, next, tall), one = mostWithin(next, gap, tall);
    const near = level.map((pieces) => groupsOf(pieces, one)), set = lead === null ? null : setOf(near.flat(), lead, tall);
    // (a table whose cells go on under themselves: then what stands between two gaps is a row)
    const wrapped = lead !== null && isWrapped(near.flat(), tall), whole = lead !== null && (wrapped || set === "middle");
    const groups = whole ? near.map((own, i) => gathered(own, lead, gap, set, i > 0, i < near.length - 1)) : near, broken = overPages(groups, set, lead ?? tall);
    for (const [i, part] of table.parts.entries()) {
      const own = pages[part.page]!, out: Line[] = [];
      if (part.head) {
        const cells: Cell[] = part.head.cells.map((name) => {
          const date = columns.dates.findIndex(({ x }) => Math.abs(x - name.x) < 1.6), number = columns.numbers.findIndex(({ x }) => Math.abs(x - name.x) < 1.6), span = spans[number];
          return date >= 0 ? { ...name, x: days[date]! } : span ? { ...name, x: Math.min(name.x, span.x), right: span.right } : columns.description !== null && Math.abs(columns.description - name.x) < 1.6 ? { ...name, x: words, right: Math.max(name.right, words + 1) } : name;
        });
        out.push({ ...own[part.head.to]!, cells: cells.sort((a, b) => a.x - b.x) });
      }
      const rows = groups[i]!.flatMap((group) => (broken.has(group) && group.filter(hasMoney).length === 1 ? [group] : partedRows(group, lead, set, tall, whole)));
      for (const row of completed(rows, tall, one, balance)) {
        if (row.length > 1) folded++;
        out.push(...asOne(row, days, words, wrapped));
      }
      const list = changed.get(part.page) ?? [];
      list.push({ from: part.head ? part.head.from : part.from, to: part.to, lines: out });
      changed.set(part.page, list);
    }
  }
  if (!changed.size) return null;
  return {
    folded,
    pages: pages.map((lines, page) => {
      const out: Line[] = [];
      let at = 0;
      for (const { from, to, lines: made } of (changed.get(page) ?? []).sort((a, b) => a.from - b.from)) {
        out.push(...lines.slice(at, from), ...made);
        at = to;
      }
      return [...out, ...lines.slice(at)];
    }),
  };
}

const textOf = (runs: readonly PdfRun[]): string => cellsOf({ runs: [...runs] }).map((cell) => cell.text).join(" ");

/** Puts a row broken over two pages together, on the page that has its amounts; the rows it did so for. */
function overPages(groups: Piece[][][], set: Set | null, lead: number): WeakSet<Piece[]> {
  const broken = new WeakSet<Piece[]>();
  /** A row and the rest of it have no more lines than the table's rows do, or a few: a page can begin with a text of its own. */
  const most = groups.flat().reduce((n, group) => (group.filter(hasMoney).length === 1 ? Math.max(n, group.length) : n), 3) + 2;
  for (let i = 1; i < groups.length; i++) {
    const above = groups[i - 1]!.at(-1), below = groups[i]![0];
    if (!above || !below || [...above, ...below].some((piece) => piece.stray) || (above.filter(hasMoney).length + below.filter(hasMoney).length === 1 && above.concat(below).filter((piece) => piece.words.length > 0).length > most)) continue;
    const [first, second] = [above, below].map((group) => group.some(hasMoney));
    // (what is at the top of a page and has no amounts is the rest of the row before it)
    if (first && !second) {
      const from = above.at(-1)!.line.y;
      above.push(...below.map((piece, n) => ({ ...piece, line: { ...piece.line, y: from + lead * (n + 1) } })));
      groups[i]!.shift();
      broken.add(above);
    } else if (!first && second && (set === "middle" || set === "bottom")) {
      const to = below[0]!.line.y;
      below.unshift(...above.map((piece, n) => ({ ...piece, line: { ...piece.line, y: to - lead * (above.length - n) } })));
      groups[i - 1]!.pop();
      broken.add(below);
    }
  }
  return broken;
}

/**
 * Puts an amount back beside the minus or the bracket left alone on a line over it: on the line with the row's other
 * amounts, when that stands between the two.
 */
function joinedSigns(pieces: Piece[], tall: number): Piece[] {
  pieces.forEach((piece, i) => {
    const near = pieces.slice(i + 1, i + 4).filter((one) => one.line.y - piece.line.y <= tall * 2);
    for (const [k, sign] of piece.signs) {
      const at = near.findIndex((one) => one.money.has(k)), amount = near[at]?.money.get(k);
      if (!amount) continue;
      const main = [piece, ...near.slice(0, at + 1)].find((one) => [...one.money.keys()].some((other) => other !== k)) ?? piece;
      near[at]!.money.delete(k);
      main.money.set(k, { ...amount, text: sign + amount.text });
    }
  });
  return pieces;
}

/** Every amount on a line and its place: runs that are one, by themselves or with those after them, or the end of a run of words. */
function amountsOn(runs: readonly PdfRun[], currency: string, decimal: "." | ","): { x: number; right: number }[] {
  const found: { x: number; right: number }[] = [];
  for (let i = 0; i < runs.length; ) {
    // (a minus well before an amount is the one of the column before, its own amount on the next line)
    const alone = /^[-\u2212(]$/.test(runs[i]!.text.trim()) && runs[i + 1] && runs[i + 1]!.x - runs[i]!.x - runs[i]!.w > runs[i]!.h * 0.4;
    // (one begins with a figure, a sign or a currency's: no word does)
    const can = !alone && /^\s*(?:[-+\u2212($\d]|[A-Z]{1,3}\s*\$)/.test(runs[i]!.text);
    let end = 0;
    for (let to = i + 1, text = ""; can && to <= runs.length && text.length < 20; to++) {
      const [last, next] = [runs[to - 2], runs[to - 1]!];
      if (to > i + 1 && next.x - last!.x - last!.w > next.h * 0.6) break;
      text = textOf(runs.slice(i, to));
      const said = text.split(" ");
      if (endAmount(said, currency, decimal)?.used === said.length) end = to;
    }
    const run = runs[i]!, right = (of: PdfRun): number => of.x + of.w;
    if (end) found.push({ x: run.x, right: right(runs[end - 1]!) });
    else {
      const said = run.text.trim().split(/\s+/), got = endAmount(said, currency, decimal);
      if (got) found.push({ x: right(run) - (run.w * said.slice(-got.used).join(" ").length) / run.text.length, right: right(run) });
    }
    i = Math.max(end, i + 1);
  }
  return found;
}

/**
 * How much further apart than the closest the lines of one cell can stand: a browser sets each at a whole step of its
 * own (three quarters of a point), and puts at least two between rows.
 */
const STEP = 1.1;

/** Closer than this, in heights of the type, no two lines of one column stand. */
const CLOSEST = 0.85;

/**
 * Cells of one row that a printer set a little up or down from the others (one does so in the row that meets the end of
 * a page), on one line again: two lines closer than those of one column can stand, with nothing as close over or under
 * them, and nothing in the one that is in the other.
 */
function levelled(pieces: readonly Piece[], tall: number): Piece[] {
  const out: Piece[] = [], close = (a: Piece | undefined, b: Piece | undefined): boolean => a !== undefined && b !== undefined && b.line.y - a.line.y < tall * CLOSEST;
  pieces.forEach((piece, i) => {
    const before = pieces[i - 1];
    const apart = before && !before.stray && !piece.stray && !before.dates.some((text, k) => text !== "" && piece.dates[k] !== "") && !(before.words.length && piece.words.length) && ![...before.money.keys()].some((k) => piece.money.has(k));
    if (!apart || !close(before, piece) || close(pieces[i - 2], before) || close(piece, pieces[i + 1])) return void out.push(piece);
    // (it stands where its wording does: that keeps its distance from the lines over and under it)
    out[out.length - 1] = before.words.length || !piece.words.length ? together(before, piece) : together(piece, before);
  });
  return out;
}

/** One line of two that say nothing against each other. */
const together = (a: Piece, b: Piece): Piece => ({
  line: { y: a.line.y, h: a.line.h, cells: [...a.line.cells, ...b.line.cells].sort((one, other) => one.x - other.x) },
  dates: a.dates.map((text, k) => text || b.dates[k]!), words: a.words.length ? a.words : b.words, money: new Map([...b.money, ...a.money]), signs: new Map([...b.signs, ...a.signs]), stray: false,
});

/**
 * Lines that a page's end cuts through can be printed on both pages, their upper half on the one and their lower half on
 * the other: they are there once. They are the same when the balance after them is, or when it is words by themselves,
 * the middle of a long name, and the same words. (Two purchases alike have two balances.)
 */
function onceOverPages(parts: Piece[][], balance: number): Piece[][] {
  const text = (piece: Piece): string => piece.words.map((cell) => cell.text).join(" ");
  const agree = (a: Piece, b: Piece): boolean =>
    !a.stray && !b.stray && a.dates.every((day, k) => day === "" || b.dates[k] === "" || day === b.dates[k]) && (!a.words.length || !b.words.length || text(a) === text(b)) && [...a.money].every(([k, { text: said }]) => (b.money.get(k)?.text ?? said) === said);
  const worded = (piece: Piece): boolean => !hasMoney(piece) && piece.words.length > 0 && piece.dates.every((day) => day === "");
  for (let i = 1; i < parts.length; i++) {
    const [above, below] = [parts[i - 1]!, parts[i]!];
    for (let n = Math.min(3, above.length, below.length); n > 0; n--) {
      const pairs = above.slice(-n).map((a, k): [Piece, Piece] => [a, below[k]!]);
      if (!pairs.every(([a, b]) => agree(a, b)) || !(pairs.some(([a, b]) => a.money.has(balance) && b.money.has(balance)) || (n === 1 && pairs.every((pair) => pair.every(worded))))) continue;
      parts[i - 1] = [...above.slice(0, -n), ...pairs.map(([a, b]) => together(a, b))];
      parts[i] = below.slice(n);
      break;
    }
  }
  return parts;
}

/** Distances that are one distance: a browser sets a line on a whole point or on the next (0.75 apart), and what is set by hand strays from it by less and less. */
type Band = { least: number; most: number };

/** The smallest of these distances that is no exception: a quarter as many are as it as are as the commonest. Null for none. */
function usual(all: readonly number[]): Band | null {
  const sorted = [...all].sort((a, b) => a - b);
  let end = 0;
  const bands = sorted.map((least, i) => {
    while (end < sorted.length && sorted[end]! <= least + 0.85) end++;
    return { least, end, n: end - i };
  });
  const fullest = bands.reduce((n, band) => Math.max(n, band.n), 0), found = bands.find((band) => band.n * 4 >= fullest);
  if (!found) return null;
  let to = found.end;
  while (to < sorted.length && sorted[to]! - sorted[to - 1]! < 0.6 && sorted[to]! < found.least + 2.2) to++;
  return { least: found.least, most: sorted[to - 1]! };
}

/** How far apart the rows that are next to each other stand, by their amounts. */
const pitches = (pieces: readonly Piece[], tall: number): number[] =>
  pieces.flatMap((piece, i) => (i && hasMoney(piece) && hasMoney(pieces[i - 1]!) && piece.line.y - pieces[i - 1]!.line.y >= tall * CLOSEST ? [piece.line.y - pieces[i - 1]!.line.y] : []));

/** How far apart the words of each column stand from those under them, where one of the two has no amounts beside it. */
function leads(pieces: readonly Piece[], tall: number): number[] {
  const apart: number[] = [];
  const follow = (has: (piece: Piece) => boolean): void => {
    let before: Piece | null = null;
    for (const piece of pieces) {
      if (!has(piece)) continue;
      const by = before ? piece.line.y - before.line.y : 0;
      if (before && (!hasMoney(piece) || !hasMoney(before)) && by >= tall * 0.9 && by <= tall * 2) apart.push(by);
      before = piece;
    }
  };
  follow((piece) => piece.words.length > 0);
  for (const k of pieces[0]?.dates.keys() ?? []) follow((piece) => piece.dates[k] !== "");
  return apart;
}

/** How far apart the last line of a row and the first of the next stand, whatever is on them (a row can begin with half a day, and end with a word); null where that is no more than two lines of a cell do. */
const gapOf = (parts: readonly (readonly Piece[])[], lead: Band, tall: number): Band | null =>
  usual(parts.flatMap((pieces) => pieces.map((piece, i) => (i ? piece.line.y - pieces[i - 1]!.line.y : 0))).filter((by) => by > lead.most + 0.3 && by < tall * 4));

/** The most that two lines of one row stand apart: as much as the lines of a cell do, and nearly as much as two rows do, where that is well more. */
function mostWithin(lead: Band | null, gap: Band | null, tall: number): number {
  if (!lead) return tall * CLOSEST;
  if (!gap) return lead.most + STEP;
  const room = gap.least - lead.most;
  return Math.min(gap.least - Math.max(Math.min(STEP, room / 2), room / 4), lead.most * 2);
}

/** Lines that stand no further apart than those of one row do, together. */
function groupsOf(pieces: readonly Piece[], most: number): Piece[][] {
  const groups: Piece[][] = [];
  for (const piece of pieces) {
    const group = groups[groups.length - 1], before = group?.[group.length - 1];
    if (before && !piece.stray && !before.stray && piece.line.y - before.line.y <= most) group!.push(piece);
    else groups.push([piece]);
  }
  return groups;
}

/** Is this one row whose cells a printer set a little apart, up or down? (One does so where it meets the end of a page.) */
const isShifted = (group: readonly Piece[], tall: number): boolean => group.length > 1 && group[group.length - 1]!.line.y - group[0]!.line.y < tall * CLOSEST;

/** Where a table's amounts stand in a row of several lines: beside the first, the last, or the middle of them. */
type Set = "top" | "bottom" | "middle";

/** How far the first and the last of these lines stand from the one with the amounts. */
const reaches = (group: readonly Piece[], main: Piece): [number, number] => [main.line.y - group[0]!.line.y, group[group.length - 1]!.line.y - main.line.y];

/** The way most of the table's rows are set, of those that show it; null when none does. */
function setOf(groups: readonly (readonly Piece[])[], lead: number, tall: number): Set | null {
  const votes: Record<Set, number> = { top: 0, middle: 0, bottom: 0 };
  for (const group of groups) {
    const money = group.filter(hasMoney);
    if (group.length < 2 || money.length !== 1 || isShifted(group, tall)) continue;
    const [above, below] = reaches(group, money[0]!);
    votes[Math.abs(above - below) <= lead * 0.2 ? "middle" : above > below ? "bottom" : "top"]++;
  }
  const most = Math.max(votes.top, votes.middle, votes.bottom);
  return most === 0 ? null : votes.top === most ? "top" : votes.middle === most ? "middle" : "bottom";
}

/** Is this one row, its cells set this way: each column's first line beside the amounts, or its last, or its middle? */
function isRow(row: readonly Piece[], set: Set, lead: number): boolean {
  const main = row.find(hasMoney)!;
  return [...main.dates.map((_, k) => row.filter((piece) => piece.dates[k] !== "")), row.filter((piece) => piece.words.length > 0)].every((of) => {
    if (!of.length) return true;
    const [first, last] = [of[0]!.line.y, of[of.length - 1]!.line.y];
    return Math.abs((set === "top" ? first : set === "bottom" ? last : (first + last) / 2) - main.line.y) <= lead * 0.2;
  });
}

/** A run of lines that stand no further apart than lines of one cell: one row, or several set as close. */
function partedRows(group: readonly Piece[], lead: number | null, set: Set | null, tall: number, whole: boolean): Piece[][] {
  const money = group.filter(hasMoney);
  const single = group.map((piece) => [piece]);
  // (`whole`: this is a table whose cells go on under themselves, and lines with one row's amounts and a gap on either side are that row)
  if (isShifted(group, tall) || (whole && money.length <= 1)) return [[...group]];
  if (lead === null || money.length === 0) return single;
  if (money.length === 1) {
    const at = group.indexOf(money[0]!), [above, below] = reaches(group, money[0]!);
    // (words on the side where this table has none are a line of their own: a heading, a card's number)
    if (set === "top") return [...single.slice(0, at), group.slice(at)];
    if (set === "bottom") return [group.slice(0, at + 1), ...single.slice(at + 1)];
    return Math.abs(above - below) <= lead * 0.2 ? [[...group]] : single;
  }
  // rows with nothing between them. Each begins with its amounts, or ends with them, or has as much under them as over them
  const mains = money.map((one) => group.indexOf(one));
  /** Where rows set this way are cut: the first line of each, and the one after the last. */
  const cutsOf = (way: Set): number[] => {
    if (way !== "middle") return way === "top" ? [...mains, group.length] : [0, ...mains.map((main) => main + 1)];
    return mains.reduce<number[]>((cuts, main) => {
      const y = group[main]!.line.y, reach = y - group[cuts[cuts.length - 1]!]!.line.y;
      let to = main + 1;
      while (to < group.length && !hasMoney(group[to]!) && group[to]!.line.y - y <= reach + lead * 0.2) to++;
      return [...cuts, to];
    }, [0]);
  };
  for (const way of set ? [set] : (["middle", "top", "bottom"] as const)) {
    const cuts = cutsOf(way), [first, last] = [cuts[0]!, cuts[cuts.length - 1]!], rows = cuts.slice(1).map((to, i) => group.slice(cuts[i], to));
    // (nothing says how this table's rows are set: then all of the lines have to be of one)
    if (!set && (first > 0 || last < group.length)) continue;
    if (rows.every((row) => row.filter(hasMoney).length === 1 && isRow(row, way, lead))) return [...single.slice(0, first), ...rows, ...single.slice(last)];
  }
  return single;
}

/** What stands in these lines: a day, wording, amounts. */
const has = (row: readonly Piece[]): [boolean, boolean, boolean] => [row.some((piece) => piece.dates.some((text) => text !== "")), row.some((piece) => piece.words.length > 0), row.some(hasMoney)];
/** How far under one row the next begins; Infinity where one of them is none, or none of the table's. */
const apart = (over: readonly Piece[] | undefined, under: readonly Piece[] | undefined): number =>
  !over || !under || [...over, ...under].some((piece) => piece.stray) ? Infinity : under[0]!.line.y - over[over.length - 1]!.line.y;

/** Is this a day by itself? */
const isDay = (text: string): boolean => {
  const { dates, rest } = leadingDates(text, 1);
  return dates.length > 0 && /^[,.]?$/.test(rest);
};

/**
 * Two rows that are one: a printer that meets the end of a page inside a row can set its cells, or its lines, further
 * apart than a row's are. Each has what the other lacks, a day, the wording or the amounts; or each has half of a day; or,
 * as close as the lines of a row (`one`), the one has an amount and no balance, and the other the balance alone.
 */
function completed(rows: readonly Piece[][], tall: number, one: number, balance: number): Piece[][] {
  const out: Piece[][] = [];
  const day = (row: readonly Piece[], k: number): string => joined(row.map((piece) => piece.dates[k]!));
  const sums = (row: readonly Piece[]): number[] => row.flatMap((piece) => [...piece.money.keys()]);
  for (const row of rows) {
    const before = out[out.length - 1], by = apart(before, row);
    if (before && by < tall * 2.5) {
      const [had, got] = [has(before), has(row)], halves = before[0]!.dates.some((_, k) => {
        const [a, b] = [day(before, k), day(row, k)];
        return a !== "" && b !== "" && !isDay(a) && !isDay(b) && isDay(joined([a, b]));
      });
      const [a, b] = [sums(before), sums(row)], amount = (of: number[]): boolean => of.length > 0 && !of.includes(balance), rest = (of: number[]): boolean => of.length === 1 && of[0] === balance;
      const parted = by <= one && !(had[0] && got[0]) && ((amount(a) && rest(b)) || (rest(a) && amount(b))) && ![...before, ...row].some((piece) => piece.words.some((cell) => /balance|solde|\u4f59\u989d/i.test(cell.text)));
      if (halves || parted || (by < tall * 1.5 && got.every((there, i) => there !== had[i]))) {
        out[out.length - 1] = [...before, ...row];
        continue;
      }
    }
    out.push(row);
  }
  return out;
}

/**
 * In a table whose names go on under themselves, words that a gap parts from their row are that row's still: the one over
 * them or under them, where the others' are, or the nearer. Where the page has a page `before` it or `after` it, its first
 * words can be the end of that page's last row, and its last the beginning of the next one's: overPages sees to those.
 */
function gathered(groups: readonly Piece[][], lead: number, gap: Band | null, set: Set | null, before: boolean, after: boolean): Piece[][] {
  const out: Piece[][] = [];
  let kept: Piece[] = [];
  /** How much more of this row is over its amounts than under them: where they stand in the middle, as much is still to come on the other side. */
  const short = (row: readonly Piece[] | undefined): number => {
    const money = row?.filter(hasMoney) ?? [];
    if (set !== "middle" || money.length !== 1) return 0;
    const [over, under] = reaches(row!, money[0]!);
    return over - under;
  };
  groups.forEach((group, i) => {
    const last = out[out.length - 1], next = groups[i + 1], up = short(last) > lead * 0.6, down = short(next) < -lead * 0.6;
    const alone = has(group).join() === "false,true,false" && !kept.length && (down || !(before && i === 0)) && (up || !(after && !next && set !== "top"));
    const over = last?.some(hasMoney) && set !== "bottom" && (up || !down) ? apart(last, group) : Infinity;
    const under = next?.some(hasMoney) && set !== "top" && (down || !up) ? apart(group, next) : Infinity;
    // (as far from the row over them as any row is: then they begin the next one, which was pushed down from there)
    const begins = !up && under <= lead * 2 && gap !== null && over > gap.least - 0.6 && over < gap.most + 0.6;
    if (alone && !begins && over <= under && over <= lead * 2) out[out.length - 1] = [...last!, ...group];
    else if (alone && (begins || under < over) && under <= lead * 2) kept = [...group];
    else {
      out.push([...kept, ...group]);
      kept = [];
    }
  });
  return out;
}

/**
 * Do the table's names go on under themselves only where the next word had no room? Then all of a cell is one name, cut
 * where its column ended. Where one line of them had room for more, what stands under is something else said of it.
 */
function isWrapped(groups: readonly (readonly Piece[])[], tall: number): boolean {
  // (a word by itself can be too long for the column, and run over its edge; several on a line never do)
  const right = groups.flat().flatMap((piece) => piece.words.filter((cell) => cell.text.includes(" "))).reduce((most, cell) => Math.max(most, cell.right), -Infinity);
  let [rows, cut, pairs, room] = [0, 0, 0, 0];
  for (const group of groups) {
    const lines = group.filter((piece) => piece.words.length > 0);
    if (!group.some(hasMoney)) continue;
    rows++;
    if (lines.length > 1) cut++;
    for (let i = 1; i < lines.length; i++) {
      const over = lines[i - 1]!.words.at(-1)!, next = lines[i]!.words[0]!, first = next.text.split(" ")[0]!;
      pairs++;
      // (a long number under a name is no part of it either: a reference)
      if (/^[\d\s*]{8,}$/.test(next.text) || over.right + tall * 0.2 + ((next.right - next.x) * first.length) / next.text.length < right - tall * 0.4) room++;
    }
  }
  // (a name or two too long for a wide column are left as they always were, their last word under them)
  return cut > 2 && cut * 5 >= rows && room * 10 <= pairs;
}

/**
 * A row as one line: its day, its words, its amounts. What stands under its first line and is not the rest of the name
 * (`wrapped`) stays a line of its own, marked as going on.
 */
function asOne(row: readonly Piece[], days: readonly number[], words: number, wrapped: boolean): Line[] {
  const main = row.find(hasMoney);
  if (!main) return row.map((piece) => piece.line);
  const dates = days.flatMap((x, k): Cell[] => {
    const text = joined(row.map((piece) => piece.dates[k]!)).replace(/,$/, "");
    return text === "" ? [] : [{ text, x, right: x + 1, h: main.line.h }];
  });
  const at = row.indexOf(main), below = !wrapped && main.words.length > 0 && row.slice(0, at).every((piece) => !piece.words.length);
  const wording = below || row.length === 1 ? [...main.words] : stacked(row.map((piece) => ({ cells: piece.words })));
  if (wording[0]) wording[0] = { ...wording[0], x: Math.min(wording[0].x, words + 1) };
  const money = new Map(row.flatMap((piece) => [...piece.money]).reverse());
  const line: Line = { y: main.line.y, h: main.line.h, cells: [...dates, ...wording, ...[...money.values()].sort((a, b) => a.right - b.right)] };
  return [line, ...(below ? row.slice(at + 1).filter((piece) => piece.words.length).map((piece): Line => ({ y: piece.line.y, h: piece.line.h, cells: piece.words, more: true })) : [])];
}
