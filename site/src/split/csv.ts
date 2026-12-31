/**
 * 导出账目: a ledger as a CSV file, to open in a spreadsheet (docs/split.md: "export the expenses as
 * CSV"; "people can export their own data"). One row per expense or payment still in the ledger,
 * in the order they were recorded: the day (an expense's, the day it was spent; a payment's, the day
 * it was recorded), which kind, the note, its kind of spending (kinds.ts), who paid, how much (in the ledger's currency, and in the
 * one it was paid in, if another), the tip and the tax (in the ledger's currency, at the expense's
 * own rate; only in a ledger that has any), then a column for each person: what that row does to where they
 * stand (what they paid, less their part of it; a payment counts for the one who made it and against
 * the one paid). The last row adds each column up, so each person's total is where they stand, the
 * number the settle tab works from. Deleted entries aren't in it: they count for nothing (the record
 * keeps them).
 *
 * Written for Excel as much as anything: UTF-8 with a byte-order mark (without it Excel reads Chinese
 * as noise), each line ending in CR LF, and a field with a comma, a quote or a line break in it in
 * quotes. A note or a name is only ever text: one that starts the way a formula does (= + - @) gets
 * a ' in front of it, so a spreadsheet shows it rather than runs it. Nothing here touches the screen
 * (tests/split-screens.test.ts).
 */
import type { Lang } from "../i18n";
import { balances, coveredBy, coverOf, fromMinor, headOf, offsetEnds, paidBy, portionsOf, spent, type Ledger } from "./core";
import { decimalsOf, localDay, money } from "./format";
import { categoryOf } from "./kinds";
import { CATEGORY_WORD, spentOn, partOf } from "./lines";
import { inLedger } from "./summary";
import { say } from "./words";

/** Excel's sign that the file is UTF-8. */
const BOM = "\uFEFF";

/** A field as CSV writes it: in quotes when it holds a comma, a quote or a line break. */
const field = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** Text someone typed (a note, a name): never read as a formula. */
const text = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

/** The ledger as CSV, its headings in `lang`. */
export function csvOf(l: Ledger, lang: Lang): string {
  const cents = decimalsOf(l.currency);
  const plain = (n: number) => fromMinor(n, cents);
  const name = (id: string) => l.members.find((m) => m.id === id)?.name ?? "";
  const live = l.entries.filter((e) => e.gone === undefined);
  // the columns for another currency, only in a ledger that has any
  const abroad = live.some((e) => e.kind === "expense" && e.paidIn);
  // and for the tip and tax, only in one that has any
  const extras = live.some((e) => e.kind === "expense" && (e.tip || e.tax));
  // and for where it was bought and how it was paid, after the note, only in one that has any
  const shopped = live.some((e) => e.kind === "expense" && (e.merchant || e.place || e.payment));
  const blanks = (n: number) => Array<string>(n).fill("");
  let tips = 0;
  let taxes = 0;
  const rows: string[][] = [
    [
      say(lang, "csvWhen"),
      say(lang, "csvKind"),
      say(lang, "csvNote"),
      say(lang, "category"),
      ...(shopped ? [say(lang, "merchant"), say(lang, "place"), say(lang, "paidWith")] : []),
      say(lang, "csvPaidBy"),
      say(lang, "csvAmount"),
      say(lang, "csvCurrency"),
      ...(abroad ? [say(lang, "csvPaidIn"), say(lang, "csvPaidInAmount"), say(lang, "csvRate")] : []),
      ...(extras ? [say(lang, "csvTip"), say(lang, "csvTax")] : []),
      ...l.members.map((m) => text(m.name)),
    ],
  ];
  for (const e of live) {
    const parts = new Map<string, number>(l.members.map((m) => [m.id, 0]));
    const add = (id: string, n: number) => parts.set(id, (parts.get(id) ?? 0) + n);
    let row: string[];
    if (e.kind === "expense") {
      // (a refund the other way round: whoever got it holds everyone's part of it)
      const way = e.refund ? -1 : 1;
      // (代付: what it comes to so far, from one of the two to the other; one that another took the place of, nothing)
      const comes = !e.covers ? null : coverOf(l, e.payer) === e ? coveredBy(l, e) : 0;
      if (comes === null) {
        for (const [id, n] of Object.entries(paidBy(e))) add(id, way * n);
        for (const [id, part] of Object.entries(portionsOf(e, l))) add(id, -way * part);
      } else {
        const { from, to } = offsetEnds(e);
        add(to, comes);
        add(from, -comes);
      }
      const other = e.paidIn ? [e.paidIn.currency, fromMinor(e.paidIn.amount, decimalsOf(e.paidIn.currency)), e.paidIn.rate] : ["", "", ""];
      const tip = e.tip ? inLedger(e.tip, e) : 0;
      const tax = e.tax ? inLedger(e.tax, e) : 0;
      tips += tip;
      taxes += tax;
      row = [spentOn(e), say(lang, e.carried ? "csvCarried" : e.covers ? "csvCover" : e.offset ? "csvOffset" : e.refund ? "refund" : "csvExpense"), text(e.note), say(lang, CATEGORY_WORD[categoryOf(e)]), ...(shopped ? [text(e.merchant ?? ""), text(e.place ?? ""), text(e.payment ?? "")] : []), text(l.members.filter((m) => m.id in paidBy(e)).map((m) => m.name).join(say(lang, "nameAnd"))), plain(comes === null ? way * e.amount : Math.abs(comes)), l.currency, ...(abroad ? other : []), ...(extras ? [tip ? plain(tip) : "", tax ? plain(tax) : ""] : [])];
    } else {
      // (between two who are one: from hand to hand, and nothing to where they stand)
      const between = headOf(l, e.from) === headOf(l, e.to);
      add(e.from, between ? 0 : e.amount);
      add(e.to, between ? 0 : -e.amount);
      row = [localDay(e.at), say(lang, e.moved ? "csvMoved" : "csvPayment"), text(say(lang, "pictureWho", { from: name(e.from), to: name(e.to) }) + (partOf(l, e.id) ? ` · ${say(lang, "carriedTitle", { name: partOf(l, e.id)! })}` : "") + (e.late ? ` · ${say(lang, "lateExtra", { amount: money(e.late, l.currency, lang) })}` : "")), "", ...(shopped ? blanks(3) : []), text(name(e.from)), plain(e.amount), l.currency, ...(abroad ? ["", "", ""] : []), ...(extras ? ["", ""] : [])];
    }
    rows.push([...row, ...l.members.map((m) => plain(parts.get(m.id) ?? 0))]);
  }
  const stand = balances(l);
  rows.push(["", say(lang, "csvTotal"), "", "", ...(shopped ? blanks(3) : []), "", plain(spent(l)), l.currency, ...(abroad ? ["", "", ""] : []), ...(extras ? [plain(tips), plain(taxes)] : []), ...l.members.map((m) => plain(stand[m.id] ?? 0))]);
  return BOM + rows.map((r) => r.map(field).join(",")).join("\r\n") + "\r\n";
}
