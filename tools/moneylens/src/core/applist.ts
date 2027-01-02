/**
 * The list a bank's own app shows, off screenshots of it (31 December 2026). It is no table: a name with its amount across
 * from it, the day over all the lines of that day, or under each name, or to the left of it; what is left in the account
 * under the amount, or nowhere; what is not posted yet under a heading of its own. It is set out here as the table it
 * could be, a line for each, and is then read as any statement is (scans.ts, pdfstatement.ts): which way the money went,
 * whose account it is, what the balances say.
 */
import { addDays, type Day, makeDay, parseDay } from "./dates";
import { linesOf, type PdfPage, type PdfRun } from "./pdftext";

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const WEEKDAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\\.?,?\\s*";
const ENGLISH = new RegExp(`^(?:${WEEKDAY})?(?:([a-z]{3,9})\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})(?:st|nd|rd|th)?\\s*([a-z]{3,9})\\.?)(?:,?\\s*(20\\d\\d))?(?:,?\\s*${WEEKDAY})?$`, "i");
const CHINESE = /^(?:(20\d\d)年)?(\d{1,2})月(\d{1,2})[日号](?:\s*(?:周|星期|礼拜)[一二三四五六日天])?$/, NUMBERS = /^(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})$/;
const BEFORE: Record<string, number> = { today: 0, 今天: 0, yesterday: 1, 昨天: 1, 前天: 2 };

/** The day a text says and nothing else but the time on it, as an app writes it: "Tue, Dec 29", "December 29, 2026", "29 Dec", "Today", "12月29日 16:48". With no year, the last such day there has been by the day of the picture. */
export function dayOn(text: string, by: Day): Day | null {
  const said = text.normalize("NFKC").trim().replace(/[\s,·•|]*(?:at )?\d{1,2}:\d\d(?::\d\d)?(?:\s?[ap]\.?m\.?)?$/i, "").replace(/[\s·•:|]+$/, ""), before = BEFORE[said.toLowerCase()];
  if (before !== undefined) return addDays(by, -before);
  const of = (year: string | undefined, month: number, day: number): Day | null => {
    if (year) return makeDay(Number(year), month, day);
    const now = makeDay(Number(by.slice(0, 4)), month, day);
    return now && now <= addDays(by, 1) ? now : makeDay(Number(by.slice(0, 4)) - 1, month, day);
  };
  const [, year, m, d] = CHINESE.exec(said) ?? NUMBERS.exec(said) ?? [];
  if (m && d) return of(year, Number(m), Number(d));
  const found = ENGLISH.exec(said), name = (found?.[1] ?? found?.[4] ?? "").toLowerCase(), month = MONTHS.indexOf(name.slice(0, 3)) + 1;
  // (a word that only begins as a month does is none: "Market 24")
  return found && month && parseDay(`${name} 1 2000`, "MDY") ? of(found[5], month, Number(found[2] ?? found[3])) : null;
}

const AMOUNT = /^[-+(]*\s?(?:CAD|USD|CNY|CA|US|C|A)?\s?[$¥￥]?\s?[-+]?\s?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d\d\)?(?:\s?(?:CR|DR|CAD|USD))?$/i;
const NOT_YET = /^(?:pending|processing|authori[sz]ed|not (?:yet )?posted|待入账|未入账|处理中)\b|^(?:待入账|未入账|处理中)/i, POSTED = /^(?:posted|completed|cleared|settled|recent|history|transactions?|已入账|已完成)(?:\s+(?:transactions?|activity|history))?$/i;
/** Words of a shop's receipt, which is set as such a list is. */
const RECEIPT = /^(?:sub-?total|total|gst|pst|hst|tax|change|cash|tip|balance due|小计|合计|找零)\b/i;

/** An amount in the smallest unit, below nothing where it says so. */
const centsOf = (text: string): number => Number(text.replace(/\D/g, "")) * (/-|\(|DR$/i.test(text) ? -1 : 1);

/** A line of the list. `top` and `foot`: from where to where on the page it stands. */
export type Listed = { day: Day; name: string; more?: string; amount: string; balance?: string; top: number; foot: number; pending?: true };

/** The lines of an app's list on a page; null where it is none. `by`: the day the picture was taken. */
export function listOn(page: PdfPage, by: Day): Listed[] | null {
  const runs = page.runs.map((run) => ({ ...run, text: run.text.replace(/[\u2010-\u2015\u2212]/g, "-").trim(), middle: run.y - run.h * 0.36 })).filter((run) => run.text !== "").sort((a, b) => a.middle - b.middle || a.x - b.x), wide = page.width;
  type Run = (typeof runs)[number];
  if (runs.filter((run) => RECEIPT.test(run.text)).length > 1) return null;
  const days = runs.flatMap((run) => { const day = run.x < wide * 0.6 ? dayOn(run.text, by) : null; return day ? [{ run, day }] : []; });
  // (a month over the number of its day, at the left edge of the row: "DEC" and "29")
  for (const run of runs) {
    const under = /^[a-z]{3,4}\.?$/i.test(run.text) && MONTHS.includes(run.text.slice(0, 3).toLowerCase()) ? runs.find((one) => /^\d{1,2}$/.test(one.text) && one.middle > run.middle && one.middle - run.middle < run.h * 3.2 && Math.abs(one.x + one.w / 2 - run.x - run.w / 2) < run.h * 1.2) : undefined, day = under ? dayOn(`${run.text} ${under.text}`, by) : null;
    if (under && day) days.push({ run: { ...run, middle: (run.middle + under.middle) / 2, h: under.middle - run.middle + run.h }, day }), (run.text = under.text = "");
  }
  const isDay = new Set(days.map(({ run }) => run.text)), words = runs.filter((run) => /\p{L}{2}/u.test(run.text) && run.x < wide * 0.6 && !isDay.has(run.text) && !AMOUNT.test(run.text));
  const amounts = runs.filter((run) => AMOUNT.test(run.text) && run.x + run.w > wide * 0.72 && run.x > wide * 0.3);
  // --- each amount with a name across from it; under it, by itself, what was left after it
  type Row = { name: Run; parts: Run[]; amount: Run; balance?: Run; more: Run[] };
  const rows: Row[] = [], taken = new Set<Run>();
  for (const amount of amounts) {
    const across = words.filter((run) => !taken.has(run) && Math.abs(run.middle - amount.middle) < Math.max(run.h, amount.h) * 1.15 && !NOT_YET.test(run.text)).sort((a, b) => a.middle - b.middle)[0], last = rows.at(-1);
    // (set in the middle of two lines, its own is the upper of them)
    const over = across && across.middle > amount.middle + amount.h * 0.3 ? words.filter((run) => !taken.has(run) && run.middle < amount.middle - amount.h * 0.3 && amount.middle - run.middle < amount.h * 2 && Math.abs(run.x - across.x) < amount.h && !NOT_YET.test(run.text) && !POSTED.test(run.text)).at(-1) : undefined, first = over ?? across;
    if (first) {
      // (a long name can have been found in two parts)
      const parts = words.filter((run) => !taken.has(run) && Math.abs(run.middle - first.middle) < first.h * 0.5).sort((a, b) => a.x - b.x), name = { ...first, text: parts.map((run) => run.text).join(" "), x: parts[0]!.x };
      for (const run of parts) taken.add(run);
      rows.push({ name, parts, amount, more: [] });
    }
    else if (last && !last.balance && amount.middle - last.amount.middle < last.amount.h * 3) {
      // (beside it, further along, or under it)
      const before = Math.abs(amount.middle - last.amount.middle) < amount.h * 0.6 && amount.x < last.amount.x;
      [last.amount, last.balance] = before ? [amount, last.amount] : [last.amount, amount];
    }
  }
  if (!rows.length || !days.length) return null;
  // (what was left can have words across from it too, the bank's kind for the line: the second of two lines set close, in a
  // smaller type or going from one to the next as a balance does, is more of the first)
  const high = rows.map((row) => row.name.h).sort((a, b) => a - b)[rows.length >> 1]!;
  const close = (row: Row, next: Row | undefined): boolean => !!next && !row.balance && next.name.middle - row.name.middle < high * 3 && Math.abs(next.name.x - row.name.x) < high, pairs: { row: Row; under?: Row }[] = [];
  for (let i = 0; i < rows.length; i++) pairs.push(close(rows[i]!, rows[i + 1]) ? { row: rows[i]!, under: rows[++i]! } : { row: rows[i]! });
  const both = pairs.flatMap(({ row, under }) => (under ? [{ row, under }] : [])), small = both.filter(({ row, under }) => under.name.h + under.amount.h < (row.name.h + row.amount.h) * 0.94).length;
  const goesOn = both.slice(1).filter(({ row, under }, i) => { const before = both[i]!, step = centsOf(before.under.amount.text) - centsOf(under.amount.text); return step === centsOf(before.row.amount.text) || -step === centsOf(row.amount.text); }).length;
  if (both.length >= pairs.length * 0.6 && (small >= both.length * 0.8 || (both.length > 1 && goesOn >= (both.length - 1) * 0.6))) {
    for (const { row, under } of both) {
      row.balance = under.amount;
      for (const run of under.parts) taken.delete(run);
    }
    rows.splice(0, rows.length, ...pairs.map(({ row }) => row));
  }
  const until = (i: number): number => rows[i + 1]?.name.middle ?? Infinity;
  for (const [i, row] of rows.entries()) row.more = words.filter((run) => !taken.has(run) && run.middle > row.name.middle && run.middle < until(i) - run.h * 0.4 && run.middle - row.name.middle < high * 5);
  // (what stands under the names is most often set smaller: between the two is where a name's own second line is told from it)
  const smaller = rows.flatMap((row) => row.more[0]?.h ?? []).sort((a, b) => a - b), least = smaller.length ? Math.max(high * 0.88, (high + Math.min(high, smaller[smaller.length >> 1]!)) / 2) : high * 0.88;
  /** The second line of a long name: set close under it, where its first word had no more room before the amount. */
  const wrapped = (row: Row): Run | undefined => {
    const [next] = row.more, end = Math.max(...row.parts.map((run) => run.x + run.w));
    if (!next || next.h < least || next.middle - row.name.middle > high * 2.4 || Math.abs(next.x - row.name.x) > high || NOT_YET.test(next.text) || POSTED.test(next.text)) return undefined;
    return end + (next.w * next.text.split(" ")[0]!.length) / next.text.length + high * 1.4 > row.amount.x ? next : undefined;
  };
  // --- where the days are: beside each, under each, or over all of a day
  const besides = (row: Row) => days.find(({ run }) => run.x + run.w < row.name.x + 2 && Math.abs(run.middle - row.name.middle) < Math.max(row.name.h * 1.8, run.h));
  const beneath = (row: Row, i: number) => days.find(({ run }) => run.middle > row.name.middle + row.name.h * 0.5 && run.middle < until(i) - run.h * 0.4 && run.middle - row.name.middle < high * 3.4);
  const share = (n: number): boolean => n >= rows.length * 0.6, left = share(rows.filter(besides).length), own = !left && days[0]!.run.middle > rows[0]!.name.middle && share(rows.filter(beneath).length);
  // --- what is not posted yet: under a heading that says so, until the one that says the rest is, or, with none, the first day over the others
  /** What a line says under its name, not a heading further down. */
  const said = (row: Row): Run[] => row.more.filter((run) => run.middle - row.name.middle < high * (2.6 + (wrapped(row) ? 2.2 : 0)) && Math.abs(run.x - row.name.x) < high * 1.5), all = new Set(rows.flatMap(said));
  const heads = words.filter((run) => !taken.has(run) && !all.has(run)), posted = heads.filter((run) => POSTED.test(run.text)), waits = heads.filter((run) => NOT_YET.test(run.text));
  const waiting = (row: Row): boolean => {
    if (said(row).some((run) => NOT_YET.test(run.text))) return true;
    const over = waits.filter((run) => run.middle < row.name.middle).at(-1);
    if (!over) return false;
    const ends = posted.some((run) => run.middle > over.middle) ? posted.find((run) => run.middle > over.middle) : left || own ? undefined : days.find(({ run }) => run.middle > over.middle + run.h * 2.4)?.run;
    return !ends || ends.middle > row.name.middle;
  };
  let last: Day | null = null;
  const list = rows.flatMap((row, i): Listed[] => {
    const mine = left ? besides(row) : own ? beneath(row, i) : days.filter(({ run }) => run.middle < row.name.middle).at(-1), pending = waiting(row), day = (last = mine?.day ?? (left ? last : null)) ?? (pending ? by : null);
    if (!day) return [];
    const second = wrapped(row), more = said(row).find((run) => run !== second && !NOT_YET.test(run.text) && !POSTED.test(run.text))?.text, low = Math.max(row.amount.middle, row.balance?.middle ?? 0, row.name.middle, ...(own && mine ? [mine.run.middle] : []));
    return [{ day, name: second ? `${row.name.text} ${second.text}` : row.name.text, ...(more ? { more } : {}), amount: row.amount.text, ...(row.balance ? { balance: row.balance.text } : {}), top: Math.min(row.name.middle, row.amount.middle) - row.name.h * 1.3, foot: low + row.name.h * 1.1, ...(pending ? { pending } : {}) }];
  });
  // (some other thing with prices on it has most of them by no day)
  return list.length >= 2 && list.length >= amounts.length * 0.5 ? list : null;
}

/** A letter-size page's width, in PDF points: what pictures are made into (scans.ts). */
export const PAGE = 612;
/** The lines set out as the table they could be, under what stands over the list (`over`); `rows`: how far down the page each is. */
export function tableOf(lines: readonly Pick<Listed, "day" | "name" | "more" | "amount" | "balance">[], over: readonly PdfRun[]): { page: PdfPage; rows: number[] } {
  const at = (text: string, x: number, y: number): PdfRun => ({ text, x, y, w: text.length * 4.4, h: 8 }), to = (text: string, right: number, y: number): PdfRun => ({ ...at(text, right - text.length * 4.4, y) });
  const top = Math.max(20, ...over.map((run) => run.y)) + 26, yuan = lines.filter((line) => /[¥￥]/.test(line.amount)).length * 2 > lines.length, rows = lines.map((_, i) => top + 18 + i * 24);
  const amount = (text: string): string => text.replace(/[¥￥]\s?/, ""), runs = lines.flatMap((line, i): PdfRun[] => {
    const y = rows[i]!;
    return [at(line.day, 40, y), at(line.name, 120, y), ...(line.more ? [at(line.more, 330, y)] : []), to(amount(line.amount), 470, y), ...(line.balance ? [to(amount(line.balance), 570, y)] : [])];
  });
  // (what the bank files a line under is no part of its name: a column of its own, as some statements have)
  const names = [at("Date", 40, top), at("Description", 120, top), ...(lines.some((line) => line.more) ? [at("Category", 330, top)] : []), to("Amount", 470, top), ...(lines.some((line) => line.balance) ? [to("Balance", 570, top)] : []), ...(yuan ? [at("Currency: CNY", 40, top - 13)] : [])];
  return { page: { width: PAGE, height: top + 60 + lines.length * 24, runs: [...over, ...names, ...runs] }, rows };
}

/** The last four figures of an account, as an app sets them by themselves under its name: "•••• 4431", "(4431)", "...4431". */
const FOUR = /^(?:[•●·*xX.…\s-]*[•●·*xX.…][•●·*xX.…\s-]*(\d{4})|\((\d{4})\))$/;
/** What stands over the list: whose account it is, its number said as a statement says it. */
export const overList = (page: PdfPage, top: number): PdfRun[] => {
  const lines = linesOf({ ...page, runs: page.runs.filter((run) => run.y < top) }).slice(-10), whose = lines.some((line) => line.runs.some((run) => /\b(?:visa|mastercard|credit|card)\b|信用卡/i.test(run.text))) ? "Card" : "Account";
  return lines.flatMap((line, i) => line.runs.map((run) => {
    // (the dots before them are small, and can be passed over: four figures alone on their line, that are no year)
    const [, one, two] = FOUR.exec(run.text) ?? (line.runs.length === 1 ? /^((?!19|20)\d{4})$/.exec(run.text) : null) ?? [], four = one ?? two;
    return { ...run, text: four ? `${whose} ending in ${four}` : run.text, y: 20 + i * 12, h: 8 };
  }));
};
