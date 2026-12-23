/**
 * 从 Splitwise 搬过来 (2026-12-23): the file Splitwise makes of a group ("Export as spreadsheet"), read into a
 * ledger here in which everyone stands exactly where they did there, to the cent.
 *
 * The file is a CSV: Date, Description, Category, Cost, Currency, then a column for each person with what that line
 * does to where they stand: what they paid of it, less their part of it. So who paid what, and what each one bears,
 * is worked back out of those: someone who bears a part and paid nothing has it with a minus; whoever paid has the
 * rest; and what those who paid bore themselves is the cost, less everybody else's part. Of several who paid, how
 * much each put in isn't in the file: an even split is tried first, and either way what each one stands at is right.
 *
 * Its headings come in the language of whoever made it, so the columns go by their place and never by their names.
 * Nothing here touches the screen or the network (tests/split-movein.test.ts, with thousands of ledgers made up).
 */
import type { Rates } from "../tools/money";
import { isCode } from "../tools/money";
import type { Category } from "./categories";
import { applyChange, type Change } from "./changes";
import { allot, convert, isAmount, MAX_MEMBERS, type Decimals, type Ledger, type Split } from "./core";
import { decimalsOf } from "./format";
import { guessed } from "./kinds";
import { isDay, LEDGER_NAME_MAX, NAME_MAX, NOTE_MAX, startLedger, tidy } from "./ops";
import { todaysRate } from "./rates";
import { MOVED_FROM } from "./words";

/** One line of the file, in its own currency's smallest units; people by their place among `people`. */
type Moved =
  | { what: "expense"; day: string; note: string; category?: Category; currency: string; amount: number; paid: number[]; bears: number[] }
  | { what: "transfer"; day: string; currency: string; amount: number; from: number; to: number };

export type MovedIn = {
  /** what the file is called, as a ledger's name; empty when it says nothing */
  name: string;
  /** everyone in it, called as they can be here */
  people: string[];
  /** the currency most of its lines are in: the ledger settles in it */
  currency: string;
  lines: Moved[];
  /** lines left behind: in a currency no ledger settles in (which, and how many of each) */
  strange: { currency: string; n: number }[];
  /** lines left behind: nobody owes anybody for them (one's own, all of it) */
  idle: number;
  /** lines left behind: they don't add up, or can't be read */
  odd: number;
};

/** More people, or more lines, than one ledger holds: it can't be moved whole, and half of one is worse than none. */
export type TooBig = { people: number; lines: number };
export const LINES_MOST = 2000;

/** The bytes of a file as text: UTF-8, or what a Chinese Excel saves. */
export function textOf(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("gb18030").decode(bytes);
  }
}

/** A CSV's cells, line by line: apart by commas (or by what its first line is, once a spreadsheet has saved it again); in quotes, anything goes. */
export function cellsOf(text: string): string[][] {
  const head = text.slice(0, Math.max(text.search(/[\r\n]/), 0) || text.length);
  const apart = [",", ";", "\t"].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a));
  const rows: string[][] = [];
  let row = [""];
  let quoted = false;
  const put = (ch: string) => (row[row.length - 1] += ch);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') put(ch);
      else if (text[i + 1] === '"') put(text[++i]);
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === apart) row.push("");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      rows.push(row);
      row = [""];
    } else put(ch);
  }
  rows.push(row);
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

/** An amount in a cell, in smallest units, with its sign: "-84.62", "1,234.50", "1.234,50", "1200.00" yen. Null when it isn't one. */
function minorOf(cell: string, decimals: Decimals): number | null {
  let t = cell.normalize("NFKC").replace(/[\s'’]/g, "").replace(/^\((.*)\)$/, "-$1").replace(/^[−–]/, "-");
  // (a comma with one or two figures after it, at the end, is the point)
  t = /,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,(?=\d{3})/g, "");
  const m = /^([-+]?)(\d{1,12})(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  const more = (m[3] ?? "").padEnd(decimals + 1, "0");
  const n = Number(m[2] + more.slice(0, decimals)) + (Number(more[decimals]) >= 5 ? 1 : 0);
  return Number.isSafeInteger(n) ? (m[1] === "-" ? -n : n) : null;
}

/** The days of a column, each "2024-06-25": as Splitwise writes them, or as a spreadsheet saved them again (6/25/24, 25.06.2024, 2024/6/25). Null for one that is no day. */
function daysOf(cells: string[]): (string | null)[] {
  const parts = cells.map((c) => /^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})(?!\d)/.exec(c)?.slice(1).map(Number));
  // (day first, when one of them can be nothing else, or with points)
  const dayFirst = parts.some((p) => p && p[0] > 12 && p[0] < 32) || cells.some((c) => /^\d{1,2}\.\d/.test(c));
  return parts.map((p) => {
    if (!p) return null;
    const [y, m, d] = p[0] > 31 ? p : dayFirst ? [p[2], p[1], p[0]] : [p[2], p[0], p[1]];
    const day = `${y < 100 ? 2000 + y : y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return isDay(day) ? day : null;
  });
}

/** What people are called here: as they are there; one too long, by their first name and an initial; two alike, the second with a number. */
function calledHere(names: string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const words = name.normalize("NFKC").split(/\s+/).filter(Boolean);
    const short = [...name].length <= NAME_MAX || words.length < 2 ? name : `${words[0]} ${[...words.at(-1)!][0]}`;
    let called = tidy(short, NAME_MAX);
    for (let n = 2; taken.has(called.toLowerCase()); n++) called = `${tidy(short, NAME_MAX - 3)} ${n}`;
    taken.add(called.toLowerCase());
    return called;
  });
}

/** A ledger's name out of its file's: whistler-trip_2024-06-25_export.csv is "Whistler trip". */
export function nameOf(file: string): string {
  const said = file
    .replace(/\.[a-z]{2,4}$/i, "")
    .replace(/\s*\(\d+\)$/, "")
    .replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/[-_.\s]+/g, " ")
    .replace(/\b(?:splitwise|export(?:ed)?|expenses?)\b/gi, " ");
  const name = tidy(said.replace(/\s+/g, " "), LEDGER_NAME_MAX);
  return name && name === name.toLowerCase() ? name[0].toUpperCase() + name.slice(1) : name;
}

const sum = (ns: number[]) => ns.reduce((a, n) => a + n, 0);

/** What a line's people paid and bear, out of what it does to where each of them stands and what it cost. Null when they don't fit together. */
function workedOut(cost: number, nets: number[]): { amount: number; paid: number[]; bears: number[] } | null {
  const lent = sum(nets.filter((n) => n > 0));
  // (less than what is owed for it can't be what it cost)
  const amount = Math.max(cost, lent);
  const paying = nets.map((n) => (n > 0 ? 1 : 0));
  const others = nets.filter((n) => n < 0);
  // what those who paid bore themselves; of several, the same for each if everyone else's part says it was split evenly, else all of it to the one who paid most
  const own = amount - lent;
  const even = amount / (sum(paying) + others.length);
  const most = nets.indexOf(Math.max(...nets));
  const theirs = others.every((n) => Math.abs(-n - even) <= 1) ? allot(own, paying, 0) : nets.map((_n, i) => (i === most ? own : 0));
  const bears = nets.map((n, i) => (n < 0 ? -n : theirs[i]));
  return isAmount(amount) ? { amount, bears, paid: nets.map((n, i) => (n > 0 ? n + theirs[i] : 0)) } : null;
}

/** The file, read. Null when it isn't one of Splitwise's. */
export function readSplitwise(text: string, file = ""): MovedIn | TooBig | null {
  const [head, ...rows] = cellsOf(text.replace(/^\uFEFF/, ""));
  if (!head || head.length < 6) return null;
  const names = head.slice(5).map((n, i) => ({ n, i: i + 5 })).filter(({ n }) => n);
  const days = daysOf(rows.map((r) => r[0] ?? ""));
  // (a line that is somebody's: a day, a currency and a cost. The last one, "Total balance", has no cost)
  const real = rows.map((r, i) => ({ r, day: days[i] })).filter(({ r, day }) => day && /^[A-Za-z]{3}$/.test(r[4] ?? "") && minorOf(r[3] ?? "", 2) !== null);
  if (!names.length || !real.length) return null;
  if (names.length > MAX_MEMBERS || real.length > LINES_MOST) return { people: names.length, lines: real.length };

  const people = calledHere(names.map(({ n }) => n));
  const firsts = names.map(({ n }) => n.split(/\s+/)[0].toLowerCase());
  const lines: Moved[] = [];
  const strange = new Map<string, number>();
  let idle = 0;
  let odd = 0;
  for (const { r, day } of real) {
    const currency = r[4].toUpperCase();
    if (!isCode(currency)) {
      strange.set(currency, (strange.get(currency) ?? 0) + 1);
      continue;
    }
    const decimals = decimalsOf(currency);
    const cost = minorOf(r[3], decimals) ?? 0;
    const nets = names.map(({ i }) => minorOf(r[i] || "0", decimals) ?? NaN);
    // (rounded one by one, they can be a cent or two apart from nothing: that comes off the largest)
    const off = sum(nets);
    if (!(Math.abs(off) <= nets.length)) {
      odd++;
      continue;
    }
    const big = nets.reduce((a, n, i) => (Math.abs(n) > Math.abs(nets[a]) ? i : a), 0);
    nets[big] -= off;
    if (nets.every((n) => !n)) {
      idle++;
      continue;
    }
    const note = tidy(r[1] ?? "", NOTE_MAX);
    const [from, to] = [nets.findIndex((n) => n > 0), nets.findIndex((n) => n < 0)];
    const category = (r[2] ?? "").toLowerCase();
    // one paid another back: said so by its kind, or by who is named in it (Alice A. paid Bob B., in whichever language)
    const both = nets.filter(Boolean).length === 2 && nets[from] === cost;
    if (both && (MOVED_FROM.payment.includes(category) || (note.toLowerCase().includes(firsts[from]) && note.toLowerCase().includes(firsts[to])))) {
      lines.push({ what: "transfer", day: day!, currency, amount: cost, from, to });
      continue;
    }
    const got = cost >= 0 ? workedOut(cost, nets) : null;
    if (!got) {
      odd++;
      continue;
    }
    const kind = MOVED_FROM.kinds[category] ?? (guessed({ note }) ? undefined : MOVED_FROM.vague[category]);
    lines.push({ what: "expense", day: day!, note, currency, ...(kind ? { category: kind } : {}), ...got });
  }
  // the currency of most of its lines (of two alike, the first there)
  const often = new Map<string, number>();
  for (const l of lines) often.set(l.currency, (often.get(l.currency) ?? 0) + 1);
  const currency = [...often].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  return { name: nameOf(file), people, currency, lines, strange: [...strange].map(([c, n]) => ({ currency: c, n })), idle, odd };
}

/** The other currencies some of its lines are in: they need a rate. */
export const abroad = (m: MovedIn): string[] => [...new Set(m.lines.map((l) => l.currency))].filter((c) => c !== m.currency);

/** Amounts in another currency as the ledger's: each at the rate, and what rounding leaves over on the largest, so they still add up to `total`. */
function turned(amounts: number[], total: number, into: (n: number) => number): number[] {
  const out = amounts.map(into);
  out[out.indexOf(Math.max(...out))] += total - sum(out);
  return out;
}

/** How a line is shared, as this ledger would say it: evenly when that gives everyone the same cents (whoever's turn it was for the odd one), else each their amount. */
function sharedAs(amount: number, bears: number[], ids: string[]): { split: Split; rot: number } {
  const mask = bears.map((n) => (n > 0 ? 1 : 0));
  const among = ids.filter((_id, i) => mask[i]);
  for (let rot = 0; rot < among.length; rot++)
    if (allot(amount, mask, rot).every((n, i) => n === bears[i])) return { split: { how: "equal", among }, rot };
  return { split: { how: "exact", amounts: Object.fromEntries(ids.flatMap((id, i) => (bears[i] > 0 ? [[id, bears[i]]] : []))) }, rot: 0 };
}

/**
 * The ledger it becomes, and the changes that fill it (each one taken by the ledger as it then is, so the server
 * takes them too). `rates`: today's, for the lines in another currency; a line with no rate to be had is left out,
 * so the screen waits for them (abroad). `ledger` is the one to start; `filled` the same with everything in it.
 */
export function movedLedger(m: MovedIn, name: string, newId: () => string, rates: Rates | null): { ledger: Ledger; filled: Ledger; changes: Change[] } {
  const ids = m.people.map(() => newId());
  const ledger = startLedger(newId(), name, m.currency, m.people.map((p, i) => ({ id: ids[i], name: p })));
  let filled = ledger;
  const changes: Change[] = [];
  // (each at noon of its day, a second after the one before it: they stay in the file's order)
  const at = (day: string, i: number) => new Date(`${day}T12:00:00`).getTime() + i * 1000;
  m.lines.forEach((l, i) => {
    const rate = l.currency === m.currency ? null : todaysRate(rates, l.currency, m.currency);
    if (rate === "") return;
    const into = (n: number) => (rate === null ? n : (convert(n, decimalsOf(l.currency), rate, decimalsOf(m.currency)) ?? 0));
    const amount = into(l.amount);
    let change: Change;
    if (l.what === "transfer") change = { do: "transfer", transfer: { id: newId(), at: at(l.day, i), from: ids[l.from], to: ids[l.to], amount } };
    else {
      const payers = ids.flatMap((id, j) => (l.paid[j] > 0 ? [{ id, j }] : []));
      const paid = turned(l.paid, amount, into);
      const first = payers.reduce((a, p) => (l.paid[p.j] > l.paid[a.j] ? p : a));
      change = {
        do: "expense",
        expense: {
          kind: "expense",
          id: newId(),
          at: at(l.day, i),
          date: l.day,
          payer: first.id,
          amount,
          note: l.note,
          ...sharedAs(amount, turned(l.bears, amount, into), ids),
          ...(l.category ? { category: l.category } : {}),
          ...(payers.length > 1 ? { payers: Object.fromEntries(payers.map(({ id, j }) => [id, paid[j]])) } : rate !== null ? { paidIn: { currency: l.currency, amount: l.amount, rate } } : {}),
        },
      };
    }
    const next = applyChange(filled, change);
    if (!next) return;
    filled = next;
    changes.push(change);
  });
  return { ledger, filled, changes };
}
