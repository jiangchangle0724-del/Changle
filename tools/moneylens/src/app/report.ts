/**
 * A year on one page (C31): for each currency, each category's amount in each of the year's twelve months and the
 * year's total. Read-only, in each account's own currency, and summed by `summarize` alone (core/analytics.ts), as the
 * overview sums: split lines by their parts, refunds lowering spending, moves between the person's own accounts left
 * out, a closed account's lines left out.
 */
import { summarize, type Totals } from "../core/analytics";
import { addDays, type Day } from "../core/dates";
import { toDecimalString } from "../core/amounts";
import type { Store } from "../vault/sync";
import { textCell, type Lang } from "./export";
import { onceFor } from "./once";
import { inOne } from "./onemoney";
import { accounts, bookOf, txns } from "./ledger";
import { overviewData } from "./overview";
import { begunOn, paidOver, reachOf, STARTS_BY } from "./reach";

/** Twelve amounts, January first, and the year's. */
export type Row = { months: number[]; total: number };
export type CategoryRow = Row & { category: string };
export type ReportCurrency = {
  currency: string;
  /** Money in, money out and what was left over (in less out), month by month. */
  income: Row;
  spending: Row;
  net: Row;
  /** Income categories and expense categories, each as a positive number when the money went the usual way. */
  incomeRows: CategoryRow[];
  spendingRows: CategoryRow[];
  /** The lines with no category, apart: what came in, and what went out. */
  unsortedIn: Row;
  unsortedOut: Row;
  /** Moves between the person's own accounts, which are none of the above: the year's, out and in. */
  movedOut: number;
  movedIn: number;
  /** For each of the twelve months, whether its records say what came in (reach.ts, `paidOver`). */
  known: boolean[];
  /** The first day the statements tell of, where the year had begun by then. */
  since?: Day;
};
export type Report = { years: string[]; year: string | null; currencies: ReportCurrency[] };

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const LAST = ["31", "28", "31", "30", "31", "30", "31", "31", "30", "31", "30", "31"];
const monthRange = (year: string, i: number): { from: Day; to: Day } => {
  const leap = Number(year) % 4 === 0 && (Number(year) % 100 !== 0 || Number(year) % 400 === 0);
  return { from: `${year}-${MONTHS[i]}-01`, to: `${year}-${MONTHS[i]}-${i === 1 && leap ? "29" : LAST[i]}` };
};
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

/** The year asked for when it has lines, else the newest that has; and the years that have lines, newest first. */
export const reportOf = (book: Store, year?: string): Report => {
  const store = inOne(book);
  return onceFor(store, `report ${year ?? ""}`, () => draw(store, year));
};

function draw(store: Store, year?: string): Report {
  const kept = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
  const lines = txns(store).filter((t) => kept.has(t.account));
  const years = [...new Set(lines.map((t) => t.posted.slice(0, 4)))].sort().reverse();
  const chosen = year !== undefined && years.includes(year) ? year : years[0] ?? null;
  if (chosen === null) return { years, year: null, currencies: [] };
  const from = `${chosen}-01-01`, to = `${chosen}-12-31`;
  const { entries, kindOf } = overviewData(store, { from, to, asOf: to }, lines.map((txn) => ({ txn, currency: kept.get(txn.account)!.currency })));
  const paid = paidOver(store, reachOf(store, to), { entries, kindOf });
  const whole = summarize(entries, kindOf, { from, to });
  const months = MONTHS.map((_, i) => summarize(entries, kindOf, monthRange(chosen, i)));
  const currencies = Object.keys(whole).sort((a, b) => whole[b]!.count - whole[a]!.count || compare(a, b)).map((currency): ReportCurrency => {
    const year = whole[currency]!, begun = begunOn(store, currency);
    const each = months.map((m) => m[currency]);
    const row = (of: (t: Totals) => number): Row => ({ months: each.map((t) => t ? of(t) : 0), total: of(year) });
    const categories = (kind: "income" | "expense"): CategoryRow[] => {
      // every category that moved in some month, even one whose months come to nothing over the year
      const ids = new Set(each.flatMap((t) => Object.keys(t?.byCategory ?? {})).filter((id) => kindOf(id) === kind));
      return [...ids].map((category) => ({ category, ...row((t) => t.byCategory[category] ?? 0) }))
        .sort((a, b) => b.total - a.total || compare(a.category, b.category));
    };
    return {
      currency,
      income: row((t) => t.income), spending: row((t) => t.spending), net: row((t) => t.net),
      incomeRows: categories("income"), spendingRows: categories("expense"),
      unsortedIn: row((t) => t.unsortedIn), unsortedOut: row((t) => t.unsortedOut),
      movedOut: year.movedOut, movedIn: year.movedIn,
      known: MONTHS.map((_, i) => { const { from, to } = monthRange(chosen, i); return paid(currency, from, to); }),
      ...(begun && !begun.byHand && begun.day >= addDays(from, STARTS_BY) && begun.day <= to ? { since: begun.day } : {}),
    };
  });
  return { years, year: chosen, currencies };
}

/** The year the report opens on: the newest, but in January the one that is over, since the new one has hardly begun. */
export const yearToOpen = (today: Day): string | undefined => (today.slice(5, 7) === "01" ? String(Number(today.slice(0, 4)) - 1) : undefined);

const WORDS = {
  zh: { header: ["币种", "收支", "分类"], total: "全年", totals: "合计", in: "收入", out: "支出", net: "结余", unsorted: "未分类" },
  en: { header: ["Currency", "In or out", "Category"], total: "Year", totals: "Totals", in: "Money in", out: "Money out", net: "Left over", unsorted: "Uncategorized" },
};

/** The report's table as a file: a row for each line of each currency's table, amounts as decimals. */
export function reportCsv(store: Store, year: string, lang: Lang): string {
  const report = reportOf(store, year);
  const words = WORDS[lang];
  const book = bookOf(store);
  const name = (id: string): string => book.categories.find((c) => c.id === id)?.[lang] ?? id;
  const rows = [[...words.header, ...MONTHS.map((m) => `${report.year ?? year}-${m}`), words.total].map(textCell).join(",")];
  for (const c of report.currencies) {
    const write = (kind: string, label: string, row: Row): void => {
      rows.push([...[c.currency, kind, label].map(textCell), ...[...row.months, row.total].map((n) => toDecimalString(n, c.currency))].join(","));
    };
    write(words.totals, words.in, c.income);
    write(words.totals, words.out, c.spending);
    write(words.totals, words.net, c.net);
    for (const r of c.incomeRows) write(words.in, name(r.category), r);
    if (c.unsortedIn.months.some((n) => n !== 0)) write(words.in, words.unsorted, c.unsortedIn);
    for (const r of c.spendingRows) write(words.out, name(r.category), r);
    if (c.unsortedOut.months.some((n) => n !== 0)) write(words.out, words.unsorted, c.unsortedOut);
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}

export const reportName = (year: string): string => `moneylens-report-${year}.csv`;
