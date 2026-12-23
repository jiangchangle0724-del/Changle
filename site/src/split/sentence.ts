/**
 * 一句话记账 (2026-12-02, Steve's second of eight; as JotSplit and SaySplit): one sentence, typed or
 * said with the phone keyboard's microphone ("晚饭 186 小王付的 大家平分", "Uber $23.50, Steve paid,
 * split with 小王"), read into what 记一笔 fills in: the amount, its currency, who paid, who it is
 * for, the day, and what it was. Plain code on the phone, no AI and no network, quick enough for
 * every key. When in doubt a part is left out: the person sees what was read before it is kept.
 *
 * How: the parts are found in turn (the people named, the day, the amount and its currency, who
 * paid, who it is for), each marking the stretch of the sentence it used, so no word is read twice;
 * what nobody used is the note. The words it goes by are words.ts, SENTENCE_SAYS (every Chinese
 * character a person might see lives there). The rules, case by case: tests/split-sentence.test.ts.
 *
 * Where it differs from the first plan (docs/codex-tasks/split/C2-sentence.md): English weekdays only
 * in full (Sun, Sat, Wed, Mon are words too: Sun Sui Wah is a restaurant); 出 on its own isn't paying
 * (小王出差 is a business trip; 出的, 出了, 出钱 are); "my treat" and "Steve's treat" are.
 */
import { SENTENCE_SAYS as S } from "./words";
import { fromMinor, isAmount, toMinor } from "./core/money";
import { CURRENCY_BY_CODE } from "../tools/money";

/** What one sentence says about an expense: each part only when the sentence says it. */
export type Said = {
  /** The amount as the keypad holds it: digits, at most one point and two decimals, no thousands
   *  commas, no zeros in front ("186", "23.50", "0.99"), or several joined by "+" ("45+23.5"). */
  amount?: string;
  /** A currency the sentence names: a code from CURRENCIES (tools/money.ts). */
  currency?: string;
  /** Who paid: one of the people's ids. */
  payer?: string;
  /** Who it is for, shared evenly: the people's ids, in their order, at least one. */
  among?: string[];
  /** Which day: 0 today, 1 yesterday, 2 the day before, and so on back. */
  daysAgo?: number;
  /** Which day, when it says a date (12月20日, 12/20, Dec 20): that day, "2026-12-20", the latest that isn't to come. */
  date?: string;
  /** What is left once the parts above are taken out: what it was ("晚饭", "Dinner at Miku"). */
  note?: string;
};

type Span = { from: number; to: number };
/** Someone named: their id; null for 我 on a phone that doesn't know which of them it is. */
type Mention = Span & { id: string | null };
type Headcount = Span & { size: number };
/** A number that may be the amount, with whatever beside it the span takes in (a sign, a currency, a unit). */
type Amount = Span & { text: string; money: boolean; currency?: string; count: boolean; per?: Span };

/** The longest a sentence is read to: past this it is a paste, not a sentence. */
const LONGEST = 400;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** One word as a pattern: a Latin letter at either end only at a word's edge; a space, any spaces. */
const pat = (w: string) => `${/^[A-Za-z]/.test(w) ? "(?<![A-Za-z])" : ""}${esc(w).replace(/ /g, "\\s+")}${/[A-Za-z]$/.test(w) ? "(?![A-Za-z])" : ""}`;
/** Any of these words, the longest first. */
const any = (words: readonly string[]) => [...words].sort((a, b) => b.length - a.length).map(pat).join("|");
/** One of the words starting exactly where it is tried (sticky), in any case. */
const startsWith = (words: readonly string[]) => new RegExp(`(?:${any(words)})`, "iy");
/** One of the words (then any spaces) ending a text: tried on what comes before something. */
const endsWith = (words: readonly string[]) => new RegExp(`(?:${any(words)})\\s*$`, "i");

const SPACES = /\s*/y;
/** What parts of a sentence apart, besides spaces. */
const MARKS = /[,，。、；;！!？?：:]/;
const DIGIT_OF = new Map([...S.digits].map((ch, i) => [ch, S.digitValues[i]]));
const DIGITS = esc(S.digits);
const PLACES = esc(Object.keys(S.places).join(""));
const TEN = esc(Object.keys(S.places).find((k) => S.places[k] === 10) ?? "");
/** A run of Chinese numerals, a digit or ten first (百货, 万达, 千岛湖 aren't numbers); Arabic digits may stand among them (3千, 1万2). */
const CJK_NUMBER = new RegExp(`(?:\\d*(?:[${DIGITS}]|${TEN})|\\d+(?=[${PLACES}]))[${DIGITS}${PLACES}\\d]*`, "g");
const ARABIC = /(?<![\d.])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(?!\d)/g;
const ONE_DIGIT = new RegExp(`\\d(?![\\d.])|[${DIGITS}](?![${DIGITS}${PLACES}])`, "y");

const ME = new RegExp(`(?<!${any(S.notMeBefore)})(?:${any(S.me)})(?!${any(S.notMeAfter)})`, "gi");
const DAYS = S.days.map((d) => ({ back: d.back, re: new RegExp(any(d.says), "gi") }));
const TIME_OF_DAY = startsWith(S.timeOfDay);
const TIME_IN_NOTE = startsWith(S.timeInNote);
const PAUSES = new RegExp(any(S.pauses), "gi");
const MONTH = `(?<m>${S.months.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join("|")}|Sept)\\.?`;
const ORDINAL = "(?:st|nd|rd|th)?";
/** The ways a date is written: 2026年12月20日 and 12月20号; 2026-12-20; 12/20 where the line begins (anywhere else it may be a share of something); Dec 20th; 20 Dec. */
const DATES = [
  `(?<!\\d)(?:(?<y>\\d{4})\\s*[${S.yearMark}]\\s*)?(?<m>\\d{1,2})\\s*[${S.monthMark}]\\s*(?<d>\\d{1,2})(?:\\s*[${S.dayMarks}])?(?!\\d)`,
  "(?<!\\d)(?<y>\\d{4})[-/.](?<m>\\d{1,2})[-/.](?<d>\\d{1,2})(?!\\d)",
  "(?<=^\\s*)(?<y>)(?<m>\\d{1,2})/(?<d>\\d{1,2})(?![\\d/])",
  `(?<![A-Za-z])(?<y>)${MONTH}\\s+(?<d>\\d{1,2})${ORDINAL}(?![\\d.:]|[A-Za-z])`,
  `(?<!\\d)(?<y>)(?<d>\\d{1,2})${ORDINAL}\\s+${MONTH}(?![A-Za-z])`,
].map((re) => new RegExp(`(?<all>${re})`, "i"));
/** The time right after a date (12/20 19:30): no part of what it was. */
const CLOCK = /\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m(?![a-z]))?/iy;
const PUNCTUATION = new RegExp(any(S.punctuation), "gi");
const REPEATED = new RegExp(`(${any([...S.me, ...S.days.flatMap((d) => d.says), ...S.paidAfter, ...S.shareAlone])})(?:[\\s,]*\\1)+`, "gi");
const LAST_CJK = S.lastWeek.filter((w) => !/[A-Za-z]/.test(w)).map(esc).join("|");
const LAST_LATIN = S.lastWeek.filter((w) => /[A-Za-z]/.test(w)).map(pat).join("|");
const WEEKDAYS = new RegExp(`(?:(${LAST_CJK})|(${LAST_LATIN})\\s+)?(?:${S.weekdays.map((names) => `(${any(names)})`).join("|")})`, "gi");
const CURRENCY_WORDS = Object.entries(S.currencies)
  .flatMap(([code, words]) => words.map((w) => ({ code, w })))
  .sort((a, b) => b.w.length - a.w.length);
const CURRENCY_ALT = CURRENCY_WORDS.map((c) => `(${pat(c.w)})`).join("|");
const CURRENCY = new RegExp(CURRENCY_ALT, "gi");
const CURRENCY_BEFORE = new RegExp(`(?:${CURRENCY_ALT})\\s*$`, "i");
const CURRENCY_AFTER = new RegExp(`(?:${CURRENCY_ALT})`, "iy");
/** Which currency a match of one of the three above names. */
const codeOf = (m: RegExpExecArray | RegExpMatchArray) => CURRENCY_WORDS[m.slice(1).findIndex((g) => g !== undefined)].code;
const PLAIN_SIGN = endsWith(S.plainSigns);
const NOT_NUMBERS = new RegExp(any(S.notNumbers), "g");
const SPOKEN_DECIMAL = new RegExp(`([\\d${DIGITS}${PLACES}]+)${S.point}([\\d${DIGITS}]{1,2})(?![\\d${DIGITS}${PLACES}])`, "g");
const TWO_DIGITS = new RegExp(`([\\d${DIGITS}])([\\d${DIGITS}])(?![\\d${DIGITS}${PLACES}])`, "y");
const WHOLE = startsWith(S.wholeUnits);
const TENTHS = startsWith(S.tenthUnits);
const HUNDREDTHS = startsWith(S.hundredthUnits);
const PLAIN_UNIT = startsWith(S.plainUnits);
/** A count after a number: 4个人, 4 个人, 3 ways; and right after it only, 3晚 (186 晚饭 is money, then dinner). */
const COUNT = startsWith(S.counts);
const COUNT_RIGHT_AFTER = startsWith(S.countsRightAfter);
const PLUS = startsWith(S.plus);
const PAID_AFTER = new RegExp(`(?:(?:${any(S.paidBetween)})\\s*)?(?:${any(S.paidAfter)})`, "iy");
const PAID_AT_END = startsWith(S.paidAtEnd);
const PAID_BEFORE = endsWith(S.paidBefore);
const PAID_ON = endsWith(S.paidOn);
const SELF_TREAT = startsWith(S.selfTreat);
const PER_BEFORE = endsWith(S.perBefore);
const PER_AFTER = startsWith(S.perAfter);
const NUMBER_START = new RegExp(`[\\d${DIGITS}${TEN}]`, "y");
const PER_ITEM = startsWith(S.perItem);
const TOTAL_BEFORE = endsWith(S.totalBefore);
const PER_WORD = new RegExp(any(S.perBefore), "gi");
const HEADCOUNT = new RegExp(`([\\d${DIGITS}${PLACES}]+)\\s*(?:${any(S.peopleUnits)})|(?:${any(S.pair)})`, "gi");
const JUST_US = new RegExp(any(S.justUs), "gi");
const EVERYONE = new RegExp(`(?:${any(S.everyone)})(?:\\s*(?:${any(S.shareAfter)}))?`, "gi");
const SHARE_ALONE = new RegExp(any(S.shareAlone), "gi");
const SHARE_BEFORE = endsWith(S.shareAlone);
const SHARE_AFTER = startsWith(S.shareAfter);
const SHARE_WITH = endsWith(S.shareWith);
const SHARE_AMONG = endsWith(S.shareAmong);
const EXCEPT_BEFORE = endsWith(S.exceptBefore);
const EXCLUSION = new RegExp(any(S.exceptBefore), "gi");
const EXCEPT_AFTER = startsWith(S.exceptAfter);
const LINK_BEFORE = endsWith(S.nameLinks);
const LINK_AFTER = startsWith(S.nameLinks);
const JOINER = new RegExp(`\\s*(?:${any(S.joiners)})\\s*|\\s+`, "iy");
const FILLER_START = new RegExp(`^(?:${any(S.fillers)})`, "i");
const FILLER_END = new RegExp(`(?:${any(S.fillers)})$`, "i");

const overlaps = (a: Span, b: Span) => a.from < b.to && b.from < a.to;

/** Past any spaces from `i`. */
function skip(t: string, i: number): number {
  SPACES.lastIndex = i;
  SPACES.exec(t);
  return SPACES.lastIndex;
}

/** Where `re` (sticky) ends when it matches right after `i` (any spaces between), or -1. */
function next(t: string, i: number, re: RegExp): number {
  re.lastIndex = skip(t, i);
  return re.exec(t) ? re.lastIndex : -1;
}

/** Remove spoken punctuation and hesitations before looking for adjacent words.
 * Never collapse repeated digits: 33 and 三三 are numbers in their own right. */
function dictation(t: string): string {
  return t.replace(PUNCTUATION, ", ").replace(PAUSES, " ").replace(/\.{2,}/g, " ")
    .replace(REPEATED, "$1").replace(/\b([a-z]+)(?:[\s,]+\1\b)+/gi, "$1");
}

/** Keep the original offsets even when a name or weekday contains digits. */
function masked(t: string, spans: Span[]): string {
  const chars = t.split("");
  for (const s of spans) chars.fill(" ", s.from, s.to);
  return chars.join("");
}

function headcounts(t: string): Headcount[] {
  const counts: Headcount[] = [];
  for (const m of t.matchAll(HEADCOUNT)) {
    const from = m.index, to = from + m[0].length;
    // Neither the start of 人民币 nor a rate like 一人三十 is a headcount.
    const rate = PER_BEFORE.exec(m[0]);
    if (rate && /^\d*$/.test(m[0].slice(0, rate.index))) continue;
    if (m[1] && next(t, from + m[1].length, CURRENCY_AFTER) >= 0) continue;
    const size = m[1] ? chinese(m[1]) : 2;
    if (size !== null) counts.push({ from, to, size });
  }
  return counts;
}

/** Multiply in whole minor units. An inconsistent stated total is a reason
 * to leave the amount blank, just like a fraction of a yen or an overflow. */
function rateTotal(price: string, heads: number, currency?: string, stated?: Amount[]): string | undefined {
  const decimals = currency ? CURRENCY_BY_CODE[currency].decimals : 2;
  const minor = toMinor(price, decimals);
  if (minor === null || !isAmount(minor * heads)) return;
  const total = minor * heads;
  if (stated && (stated.length !== 1 || toMinor(stated[0].text, decimals) !== total)) return;
  return fromMinor(total, decimals).replace(/\.00$|(\.\d)0$/, "$1");
}

/**
 * Read one sentence. `people` is the ledger's roster, in its order; `me` the id of whoever is
 * typing (undefined when this phone doesn't know which of them it is); `weekday` today's day of the
 * week, 0 for Sunday to 6 for Saturday (Date.getDay()), and `today` its date ("2026-12-22"), without
 * which no date is read. Never throws.
 */
export function readSentence(text: string, people: { id: string; name: string }[], me: string | undefined, weekday: number, today?: string): Said {
  try {
    return read(dictation(String(text ?? "").normalize("NFKC").slice(0, LONGEST)), people, me, weekday, today);
  } catch {
    return {};
  }
}

/** Several expenses said at once. */
export type Lines = {
  /** An expense each, in their order: the line's own words, and what they say (with what a heading over it says). */
  each: { text: string; said: Said }[];
  /** What the list itself says they come to (合计 436), written as an amount is. */
  total?: string;
  /** Lines with no amount to be read, as they were written: nothing comes of them, and the person is told which. */
  unread: string[];
};

/** As many expenses as one go takes. */
export const LINES_MAX = 40;

/** What stands before each line of a list, a dash, a dot or its number: never an amount ("12.5 咖啡"). */
const BULLET = /^\s*(?:[-–—*•·▪◦]+\s*|[(（]?\d{1,2}[.、)）]\s*(?=[^\d\s]))/;
const TOTAL = new RegExp(`^(?:${any(S.totalLine)})`, "i");

/** Before a name by itself: it isn't who paid. */
const NOT_THEIRS = new RegExp(`^(?:${any([...S.notTheirs, ...S.nameLinks, ...S.shareAmong, ...S.exceptBefore])})$`, "i");
/** A sum, as far as standing beside it goes: its last digit and what it is in; its sign and first digit. */
const SUM_ENDS = `[\\d${DIGITS}${PLACES}](?:\\s*(?:${any([...S.wholeUnits, ...S.tenthUnits, ...S.plainUnits])}|${CURRENCY_WORDS.map((c) => pat(c.w)).join("|")}))?`;
const SUM_BEGINS = `(?:${CURRENCY_WORDS.map((c) => pat(c.w)).join("|")}|[${esc(S.plainSigns.join(""))}])?\\s*[\\d${DIGITS}${TEN}]`;

/** Does a name in a line by itself stand for who paid: 我 on its own, or anyone right beside the sum (晚饭 186 小王, 小王 186 晚饭, dinner 60 by Amy). */
function beside(text: string, who: string, words: string[]): boolean {
  if (S.meAlone.includes(who)) return true;
  if (S.meAtAnEnd.includes(who.toLowerCase()) && [words[0], words.at(-1)].includes(who)) return true;
  const t = dictation(text.normalize("NFKC"));
  return new RegExp(`${SUM_ENDS}[\\s,]*(?:by\\s+)?${pat(who)}[\\s,.。!！]*$|(?:^|[\\s,(])${pat(who)}[\\s,)]+${SUM_BEGINS}`, "i").test(t);
}

/**
 * A list of expenses, a line each (or apart by ；): typed, said, or pasted from a chat. A line that names only a day,
 * who paid or who it is for (周六, 小李付的) is a heading, and holds for the lines under it that don't say otherwise.
 * What the list says it comes to is not an expense. Two or more sentences on one line, an amount in each, are a line
 * each too (a phone's microphone puts the full stops in). One line alone is one expense, whatever it says so far.
 */
export function readLines(text: string, people: { id: string; name: string }[], me: string | undefined, weekday: number, today?: string): Lines {
  const called = people.map((p) => p.name.trim().normalize("NFKC"));
  const names = new Map<string, string>([...S.me.map((w) => [w.toLowerCase(), me ?? ""] as const), ...people.map((p, i) => [called[i].toLowerCase(), p.id] as const)]);
  const whose = (w: string) => names.get(w.toLowerCase());
  // (a name with a space in it is one word of a note all the same)
  const WORD = new RegExp([...called.filter((n) => /\s/.test(n)).map((n) => `${pat(n)}(?![^\\s()])`), "[^\\s()]+"].join("|"), "gi");
  const read = (t: string, list = false): Said => {
    const said = readSentence(t, people, me, weekday, today);
    if (said.payer || !said.note) return said;
    // (小王：晚饭 186 is his; and so is a line with his name alone in it: 晚饭 186 小王, 晚饭（小王）186. In a list,
    // wherever it stands; in one by itself, right beside the sum: 小王 生日蛋糕 58 may well be his cake)
    const words: string[] = said.note.match(WORD) ?? [];
    const theirs = words.filter(whose);
    const first = whose(/^\s*([^:：]+?)\s*[:：]\s*\S/.exec(t)?.[1].normalize("NFKC") ?? "") && whose(words[0]);
    const alone = !said.among && theirs.length === 1 && !NOT_THEIRS.test(words[words.indexOf(theirs[0]) - 1] ?? "");
    const payer = first || (alone && (list || beside(t, theirs[0], words)) ? whose(theirs[0]) : "");
    if (!payer) return said;
    const { note: _, ...rest } = said;
    const note = words.filter((w, i) => (first ? i > 0 : w !== theirs[0])).join(" ");
    return { ...rest, payer, ...(note ? { note } : {}) };
  };
  const apart = (line: string) => {
    const parts = line.split(/(?<=[。！？!?])|(?<=\.)\s+/).filter((p) => p.trim());
    const sums = parts.map((p) => !!read(p).amount);
    if (sums.filter(Boolean).length < 2) return [line];
    // (one with no amount goes on with the one before it: 晚饭 186。小李付的。)
    return parts.reduce<string[]>((all, p, i) => (sums[i] || !all.length ? [...all, p] : [...all.slice(0, -1), all.at(-1) + p]), []);
  };
  const lines = text
    .split(/[\n\r；;]+/)
    .flatMap((l) => apart(l.replace(BULLET, "")))
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { each: lines.map((l) => ({ text: l, said: read(l) })), unread: [] };
  const found: Lines = { each: [], unread: [] };
  let over: Said = {};
  for (const line of lines) {
    const said = read(line, true);
    if (!said.amount) {
      if (!said.note && Object.keys(said).length) over = { ...over, ...said };
      else found.unread.push(line);
    } else if (!said.note && !said.payer && TOTAL.test(line)) found.total = said.amount;
    else if (found.each.length < LINES_MAX) {
      // (a day of its own, said either way, is the one that counts)
      const { daysAgo, date, ...rest } = over;
      const day = said.daysAgo ?? said.date;
      found.each.push({ text: line, said: { ...(day === undefined ? over : rest), ...said } });
    }
    else found.unread.push(line);
  }
  return found;
}

function read(t: string, people: { id: string; name: string }[], me: string | undefined, weekday: number, today?: string): Said {
  const said: Said = {};
  const used: Span[] = [];
  const free = (s: Span) => !used.some((u) => overlaps(u, s));
  const use = (from: number, to: number) => from < to && used.push({ from, to });

  // the people named: each name where it stands (a Latin one only as a whole word), and 我, I, me
  const found: Mention[] = [];
  for (const p of people) {
    const name = p.name.trim();
    if (name) for (const m of t.matchAll(new RegExp(pat(name), "gi"))) found.push({ from: m.index, to: m.index + m[0].length, id: p.id });
  }
  for (const m of t.matchAll(ME)) found.push({ from: m.index, to: m.index + m[0].length, id: me ?? null });
  // (where two overlap the longer stays; of two alike, someone named 我 before the 我 of whoever types)
  found.sort((a, b) => b.to - b.from - (a.to - a.from) || a.from - b.from);
  const mentions: Mention[] = [];
  for (const f of found) if (!mentions.some((k) => overlaps(k, f))) mentions.push(f);
  mentions.sort((a, b) => a.from - b.from);
  // Adjacent repetitions of a name are one mention, including without spaces.
  for (let i = mentions.length - 1; i > 0; i--) {
    const a = mentions[i - 1], b = mentions[i];
    if (a.id === b.id && /^[\s,]*$/.test(t.slice(a.to, b.from))) {
      a.to = b.to;
      mentions.splice(i, 1);
    }
  }
  const named = (s: Span) => mentions.some((m) => overlaps(m, s));

  // the day: today, yesterday, the day before; or a day of the week, the latest (上周五, last
  // Friday: the latest before today). The first one said counts.
  let day: (Span & { back: number }) | null = null;
  for (const d of DAYS) for (const m of t.matchAll(d.re)) if (!day || m.index < day.from) day = { from: m.index, to: m.index + m[0].length, back: d.back };
  for (const m of t.matchAll(WEEKDAYS)) {
    if (day && day.from <= m.index) break;
    const target = m.slice(3).findIndex((g) => g !== undefined);
    const back = (weekday - target + 7) % 7;
    day = { from: m.index, to: m.index + m[0].length, back: (m[1] || m[2]) && !back ? 7 : back };
  }
  const date = today && !day ? dateIn(t, today) : null;
  if (date && !named(date)) {
    said.date = date.day;
    use(date.from, date.to);
  }
  if (day && !named(day)) {
    said.daysAgo = day.back;
    const end = next(t, day.to, TIME_OF_DAY);
    use(day.from, end >= 0 && next(t, day.to, TIME_IN_NOTE) < 0 && !named({ from: day.to, to: end }) ? end : day.to);
  }

  const pair = [...t.matchAll(JUST_US)].find((m) => free({ from: m.index, to: m.index + m[0].length }));
  if (pair) use(pair.index, pair.index + pair[0].length);
  const counts = headcounts(masked(t, [...used, ...mentions]));

  // the amount: the first number with money beside it (a sign, a currency, 块), or failing that the
  // biggest that isn't a count (3 天 酒店 600: the 600); numbers joined by + or 加 are one sum
  const chains: Amount[][] = [];
  for (const n of amountsIn(t, [...used, ...counts], mentions)) {
    if (n.count) continue;
    const last = chains.at(-1)?.at(-1);
    const plus = last ? next(t, last.to, PLUS) : -1;
    if (last && plus >= 0 && skip(t, plus) === n.from) chains.at(-1)!.push(n);
    else chains.push([n]);
  }
  const worth = (c: Amount[]) => c.reduce((a, n) => a + (toMinor(n.text, 2) ?? 0), 0);
  const rates = chains.filter((c) => c.some((n) => n.per));
  const chain = rates[0] ?? chains.find((c) => c.some((n) => n.money)) ??
    chains.reduce<Amount[] | undefined>((best, c) => (!best || worth(c) > worth(best) ? c : best), undefined);
  const codes = new Set<string>();
  const per = chain?.find((n) => n.per)?.per;
  if (per) use(per.from, per.to);
  if (chain) {
    const terms = chain.map((n) => n.text).filter((x) => x !== "0");
    if (terms.length && !per) said.amount = terms.join("+");
    for (const n of chain) if (n.currency) codes.add(n.currency);
    use(chain[0].from, chain.at(-1)!.to);
  }

  // the currency: named anywhere, by its name, code or sign; two different ones say none
  for (const m of t.matchAll(CURRENCY)) {
    const s = { from: m.index, to: m.index + m[0].length };
    if (!free(s) || named(s)) continue;
    codes.add(codeOf(m));
    use(s.from, s.to);
  }
  if (codes.size === 1) said.currency = [...codes][0];

  // who paid: someone then a paying word (小王付的, Steve paid), paid by someone, on someone
  let selfTreat = false;
  for (const m of mentions) {
    if (!free(m)) continue;
    const head = t.slice(0, m.from);
    let paid = next(t, m.to, PAID_AFTER);
    // (晚饭 186 小王请: with nothing after it, a treat; 小王请假 is a day off)
    if (paid < 0) {
      const treat = next(t, m.to, PAID_AT_END);
      const after = treat < 0 ? "" : t[skip(t, treat)];
      if (treat >= 0 && (after === undefined || MARKS.test(after))) paid = treat;
    }
    // The "for" in "paid for Jason" introduces the participant.
    if (paid >= 0 && mentions.some((p) => p.from === skip(t, paid))) {
      const forWhom = SHARE_AMONG.exec(t.slice(0, paid));
      if (forWhom && forWhom.index > m.to) paid = forWhom.index;
    }
    const by = PAID_BEFORE.exec(head);
    const on = PAID_ON.exec(head);
    const end = skip(t, m.to);
    const [from, to] = paid >= 0 ? [m.from, paid] : by ? [by.index, m.to] : on && (end >= t.length || MARKS.test(t[end])) ? [on.index, m.to] : [-1, -1];
    if (from < 0 || !free({ from, to })) continue;
    if (m.id) said.payer = m.id;
    selfTreat = !!m.id && m.id === me && next(t, m.from, SELF_TREAT) === to;
    use(from, to);
    break;
  }

  // who it is for: lists of people (joined by 和, 、, and…), read by the words next to them; the
  // first that says, in this order: all but them, them with whoever types, them; else everyone
  const lists: Mention[][] = [];
  for (const m of mentions) {
    if (!free(m)) continue;
    const last = lists.at(-1)?.at(-1);
    JOINER.lastIndex = last?.to ?? 0;
    if (last && (last.to === m.from || (JOINER.exec(t) && JOINER.lastIndex === m.from))) lists.at(-1)!.push(m);
    else lists.push([m]);
  }
  const ids = (list: Mention[]) => new Set(list.flatMap((m) => (m.id ? [m.id] : [])));
  let but: Set<string> | null = null;
  let some: Set<string> | null = null;
  let uncertain = rates.length > 1;
  for (const list of lists) {
    const from = list[0].from;
    const to = list.at(-1)!.to;
    const head = t.slice(0, from);
    const except = EXCEPT_BEFORE.exec(head);
    const exceptAfter = next(t, to, EXCEPT_AFTER);
    const withMe = SHARE_WITH.exec(head);
    const among = SHARE_AMONG.exec(head);
    const count = counts.find((c) => c.from === skip(t, to));
    const end = count?.to ?? to;
    const shared = next(t, end, SHARE_AFTER);
    const rate = per && (per.from === skip(t, end) || chain?.[0].from === skip(t, end));
    const alone = list.length === 1 && per && per.from === skip(t, end) && S.alone.includes(t.slice(per.from, per.to).trim());
    // A connected "me and Jason" can stand alone. Two names merely side by
    // side (or a number of people without names) don't specify a group.
    const joined = list.length > 1 && list.some((m) => m.id === me) &&
      list.slice(1).every((m, i) => t.slice(list[i].to, m.from).trim().length > 0);
    const shareList = (among && free({ from: among.index, to: from })) ||
      (list.length > 1 && (shared >= 0 || rate || joined));
    // A dangling "and" near a sharing instruction can mean that a name
    // wasn't on the ledger. Never multiply by just the names we recognized.
    const linked = LINK_BEFORE.test(head) || next(t, to, LINK_AFTER) >= 0;
    if (linked && (shareList || except || withMe || per || t.slice(to).search(SHARE_ALONE) >= 0)) uncertain = true;
    const exclude = except && free({ from: except.index, to: from });
    if (exclude || exceptAfter >= 0) {
      but ??= new Set();
      for (const id of ids(list)) but.add(id);
      if (list.some((m) => !m.id)) uncertain = true;
      use(exclude ? except.index : from, exceptAfter >= 0 ? exceptAfter : to);
    } else if (withMe && free({ from: withMe.index, to: from })) {
      if (!me || list.some((m) => !m.id)) uncertain = true;
      some ??= new Set([...(me ? [me] : []), ...ids(list)]);
      use(withMe.index, to);
    } else if (shareList || alone) {
      some ??= ids(list);
      if (list.some((m) => !m.id) || (count && count.size !== some.size)) uncertain = true;
      use(among?.index ?? from, shared >= 0 ? shared : end);
    } else {
      // A counted list may include a name missing from this ledger. Don't
      // turn the last person's "平分" into an instruction to split with all.
      const partial = counts.find((c) => c.from >= to && c.size > list.length &&
        /^[\s,\p{Script=Han}]{0,4}$/u.test(t.slice(to, c.from)) && next(t, c.to, SHARE_AFTER) >= 0);
      if (partial) {
        uncertain = true;
        use(from, next(t, partial.to, SHARE_AFTER));
      }
    }
  }
  let all = false;
  // An unresolved "everyone but …" must not silently include that person.
  for (const m of t.matchAll(EXCLUSION)) {
    const s = { from: m.index, to: m.index + m[0].length };
    if (free(s) && !named(s)) uncertain = true;
  }
  for (const re of [EVERYONE, SHARE_ALONE])
    for (const m of t.matchAll(re)) {
      const s = { from: m.index, to: m.index + m[0].length };
      if (!free(s)) continue;
      all = true;
      use(s.from, s.to);
    }
  const everyone = people.map((p) => p.id);
  // A headcount supplies a multiplier, never the identities of a subset.
  const sizes = new Set<number>();
  if (pair) sizes.add(2);
  for (const c of counts) {
    if (per || (c.size === everyone.length && next(t, c.to, SHARE_AFTER) >= 0)) {
      sizes.add(c.size);
      use(c.from, c.to);
    }
  }
  const [size] = sizes;
  const namedGroup = but ? everyone.filter((id) => !but.has(id)) : some ? everyone.filter((id) => some.has(id)) : undefined;
  const group = namedGroup ?? (selfTreat && said.payer ? [said.payer] : all || per || pair ? everyone : []);
  const conflict = sizes.size > 1 || (size !== undefined && !!namedGroup && size !== namedGroup.length);
  if (!uncertain && !conflict && group.length && (size === undefined || size === group.length)) said.among = [...new Set(group)];

  if (per && chain && !conflict && !uncertain && codes.size <= 1) {
    const heads = size ?? said.among?.length;
    if (heads && chain.length === 1) {
      const stated = chains.find((c) => c !== chain && TOTAL_BEFORE.test(t.slice(0, c[0].from)));
      const total = rateTotal(chain[0].text, heads, said.currency, stated);
      if (total) said.amount = total;
      if (stated) use(stated[0].from, stated.at(-1)!.to);
    }
  }

  // what it was: what nobody used, with the little words that only joined the parts gone
  const note = noteOf(t, used);
  if (note) said.note = note;
  return said;
}

/** The numbers in the sentence, in order, each with what stands beside it: a sign, a currency, a unit (with tenths: 23块5), or a count (4个人: not money). */
function amountsIn(t: string, used: Span[], mentions: Mention[]): Amount[] {
  const taken = (s: Span) => used.some((u) => overlaps(u, s)) || mentions.some((m) => overlaps(m, s));
  // Keep the offsets, but break numeric runs at a weekday, name, count or
  // word containing a numeral (周六88, 65一起分, 八块五一人).
  const chars = masked(t, [...used, ...mentions]).split("");
  for (const m of t.matchAll(PER_WORD)) chars.fill(" ", m.index, m.index + m[0].length);
  const runs: (Span & { whole: number; frac: string; one: boolean })[] = [];
  for (const m of chars.join("").matchAll(SPOKEN_DECIMAL)) {
    const whole = chinese(m[1]);
    const to = m.index + m[0].length;
    // Without a money word, a spoken point might be a time of day.
    if (whole === null || (next(t, to, WHOLE) < 0 && next(t, to, PLAIN_UNIT) < 0 &&
      next(t, to, CURRENCY_AFTER) < 0 && !CURRENCY_BEFORE.test(t.slice(0, m.index)))) continue;
    const frac = [...m[2]].map((d) => DIGIT_OF.get(d) ?? d).join("");
    runs.push({ from: m.index, to, whole, frac, one: false });
  }
  for (const m of t.matchAll(NOT_NUMBERS)) {
    // 万一 starts a word on its own but is also part of 一万一千.
    if (S.places[m[0][0]] && (DIGIT_OF.has(t[m.index - 1]) || /\d/.test(t[m.index - 1]))) continue;
    chars.fill(" ", m.index, m.index + m[0].length);
  }
  const numbers = chars.join("");
  for (const m of numbers.matchAll(CJK_NUMBER)) {
    const s = { from: m.index, to: m.index + m[0].length };
    const value = chinese(m[0]);
    if (value === null || runs.some((w) => overlaps(w, s))) continue;
    // (a single Chinese character, 一 or 十: a number only with money right after it)
    runs.push({ ...s, whole: value, frac: "", one: [...m[0]].length === 1 });
  }
  for (const m of numbers.matchAll(ARABIC)) {
    const s = { from: m.index, to: m.index + m[0].length };
    if (runs.some((r) => overlaps(r, s))) continue;
    const [whole, frac = ""] = m[1].replace(/,/g, "").split(".");
    runs.push({ ...s, whole: Number(whole || "0"), frac, one: false });
  }
  runs.sort((a, b) => a.from - b.from);
  const out: Amount[] = [];
  for (const r of runs) {
    if (taken(r) || out.some((n) => overlaps(n, r))) continue;
    // a time (7:30) or a day (12/25) isn't an amount
    if (/^[:/]\d/.test(t.slice(r.to, r.to + 2)) || /\d[:/]$/.test(t.slice(Math.max(0, r.from - 2), r.from))) continue;
    let whole = r.whole;
    let frac = r.frac.slice(0, 2);
    let from = r.from;
    let to = r.to;
    let money = false;
    let currency: string | undefined;
    let count = false;
    // before it: a currency (US$, USD) or a plain sign ($, ¥)
    const head = t.slice(0, r.from);
    const named = CURRENCY_BEFORE.exec(head);
    const sign = PLAIN_SIGN.exec(head);
    if (named && !taken({ from: named.index, to: r.from })) {
      money = true;
      currency = codeOf(named);
      from = named.index;
    } else if (sign && !taken({ from: sign.index, to: r.from })) {
      money = true;
      from = sign.index;
    }
    // after it: a currency, 块 (then tenths and hundredths), 毛, dollars; or a count
    CURRENCY_AFTER.lastIndex = skip(t, r.to);
    const cur = CURRENCY_AFTER.exec(t);
    const whole_ = next(t, r.to, WHOLE);
    const tenths = next(t, r.to, TENTHS);
    if (cur && !taken({ from: r.to, to: CURRENCY_AFTER.lastIndex })) {
      money = true;
      currency ??= codeOf(cur);
      to = CURRENCY_AFTER.lastIndex;
    } else if (whole_ >= 0 || tenths >= 0) {
      money = true;
      // (23块5, 3块2毛5: a digit right after 块 is tenths, one right after 毛 hundredths; 5毛, 5毛5: tenths first)
      let i = whole_;
      let tenth = false;
      if (whole_ < 0) {
        frac = String(whole % 10);
        whole = Math.floor(whole / 10);
        i = tenths;
        tenth = true;
      } else if (!frac) {
        TWO_DIGITS.lastIndex = i;
        const cents = TWO_DIGITS.exec(numbers);
        const d1 = digitAt(numbers, i);
        if (cents && next(t, i + 2, HUNDREDTHS) >= 0) {
          frac = [cents[1], cents[2]].map((d) => DIGIT_OF.get(d) ?? d).join("");
          i = next(t, i + 2, HUNDREDTHS);
        } else if (d1) {
          frac = d1.d;
          i = d1.to;
          const t1 = next(t, i, TENTHS);
          const h = next(t, i, HUNDREDTHS);
          if (t1 >= 0) [i, tenth] = [t1, true];
          else if (h >= 0) [i, frac] = [h, "0" + frac];
        }
      }
      const d2 = tenth ? digitAt(numbers, i) : null;
      if (d2) {
        frac += d2.d;
        i = d2.to;
        const h = next(t, i, HUNDREDTHS);
        if (h >= 0) i = h;
      }
      to = i;
    } else if (next(t, r.to, PLAIN_UNIT) >= 0) {
      money = true;
      to = next(t, r.to, PLAIN_UNIT);
    } else if (!money) {
      COUNT_RIGHT_AFTER.lastIndex = r.to;
      count = COUNT_RIGHT_AFTER.test(t) || next(t, r.to, COUNT) >= 0;
    }
    const before = PER_BEFORE.exec(t.slice(0, from));
    const after = next(t, to, PER_ITEM) >= 0 ? -1 : next(t, to, PER_AFTER);
    const per = before && !taken({ from: before.index, to: from }) ? { from: before.index, to: from }
      : after >= 0 && next(numbers, after, NUMBER_START) < 0 && !taken({ from: to, to: after }) ? { from: skip(t, to), to: after } : undefined;
    if (per) money = true;
    if (r.one && !money) continue;
    // (glued to letters it is part of a word or a code, AC855, 5k; unless they said what it is, usd20, 3pm)
    if (!money && !count && ((/[A-Za-z]/.test(t[r.from - 1] ?? "") && !SHARE_BEFORE.test(head)) ||
      (/[A-Za-z]/.test(t[r.to] ?? "") && next(t, r.to, SHARE_AFTER) < 0))) continue;
    if (Number.isSafeInteger(whole)) out.push({ from, to, text: asTyped(whole, frac), money, currency, count, per });
  }
  return out;
}

/** The digit right after a unit (23块5: the 5), Arabic or Chinese, on its own. */
function digitAt(t: string, i: number): { d: string; to: number } | null {
  ONE_DIGIT.lastIndex = i;
  const m = ONE_DIGIT.exec(t);
  if (!m) return null;
  return { d: /\d/.test(m[0]) ? m[0] : String(DIGIT_OF.get(m[0])), to: ONE_DIGIT.lastIndex };
}

/** An amount as the keypad holds it: no zeros in front, at most two decimals (as typed), "0" for nothing. */
function asTyped(whole: number, frac: string): string {
  const w = String(Math.trunc(whole));
  const f = frac.slice(0, 2);
  if (!/[1-9]/.test(w + f)) return "0";
  return f ? `${w}.${f}` : w;
}

/**
 * A number in Chinese numerals (Arabic digits may stand for the digits): 十二 12, 一百零五 105,
 * 两百五 250 (one digit right after a place, no 零 between, is the place below it), 三万五 35000,
 * 1万2 12000, 二〇二六 2026. Null when it isn't one.
 */
function chinese(s: string): number | null {
  let total = 0;
  let section = 0;
  let num = 0;
  let digits = 0;
  let lastPlace = 0;
  let zero = false;
  for (const ch of s) {
    const place = S.places[ch];
    if (place) {
      if (digits && num === 0) return null;
      if (place === 10000) {
        total += (section + num || 1) * 10000;
        section = 0;
      } else section += (digits ? num : 1) * place;
      num = 0;
      digits = 0;
      lastPlace = place;
      zero = false;
      continue;
    }
    const d = /\d/.test(ch) ? Number(ch) : DIGIT_OF.get(ch);
    if (d === undefined) return null;
    if (d === 0 && lastPlace) zero = true;
    num = num * 10 + d;
    digits += 1;
  }
  if (digits === 1 && lastPlace >= 10 && !zero) num *= lastPlace / 10;
  const value = total + section + num;
  return Number.isSafeInteger(value) ? value : null;
}

/** A date in the sentence and where it stands, or null: with no year the latest that isn't after `today` ("2026-12-22"), and never one that is. */
function dateIn(t: string, today: string): (Span & { day: string }) | null {
  for (const re of DATES) {
    const g = re.exec(t)?.groups;
    if (!g) continue;
    const month = Number(g.m) || S.months.findIndex((m) => m.slice(0, 3).toLowerCase() === g.m.slice(0, 3).toLowerCase()) + 1;
    const on = (year: number) => `${year}-${String(month).padStart(2, "0")}-${g.d.padStart(2, "0")}`;
    const year = Number(g.y || today.slice(0, 4));
    const day = !g.y && on(year) > today ? on(year - 1) : on(year);
    // (a day there is: the 31st of November isn't)
    if (day > today || new Date(`${day}T00:00:00Z`).toJSON()?.slice(0, 10) !== day) continue;
    const from = t.indexOf(g.all);
    CLOCK.lastIndex = from + g.all.length;
    return { day, from, to: CLOCK.test(t) ? CLOCK.lastIndex : from + g.all.length };
  }
  return null;
}

/** What nobody used, a stretch at a time (a stretch ends at a part or a mark), each without the little joining words at its ends, one space between. */
function noteOf(t: string, used: Span[]): string {
  const out: string[] = [];
  let piece = "";
  const flush = () => {
    let p = piece.replace(/\s+/g, " ").trim();
    for (let was = ""; p && p !== was; ) {
      was = p;
      p = p.replace(FILLER_START, "").replace(FILLER_END, "").trim();
    }
    if (p && p !== out.at(-1)) out.push(p);
    piece = "";
  };
  for (let i = 0; i < t.length; i++) {
    // (a mark between two digits, 7:30 or 1,5, belongs to them)
    const digits = /\d/.test(t[i - 1] ?? "") && /\d/.test(t[i + 1] ?? "");
    const end = (MARKS.test(t[i]) && !digits) || (t[i] === "." && (i + 1 >= t.length || /\s/.test(t[i + 1])));
    if (end || used.some((u) => u.from <= i && i < u.to)) flush();
    else piece += t[i];
  }
  flush();
  return out.join(" ");
}
