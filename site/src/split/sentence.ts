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
import { guessed } from "./kinds";
import { WORD_STARTS, pattern } from "./older";
import { SENTENCE_SAYS as S } from "./words";
import { fromMinor, isAmount, toMinor } from "./core/money";
import { decimalsOf } from "./format";

/** What one sentence says about an expense: each part only when the sentence says it. */
export type Said = {
  /** The amount as the keypad holds it: digits, at most one point and two decimals, no thousands
   *  commas, no zeros in front ("186", "23.50", "0.99"), or several joined by "+" ("45+23.5"). */
  amount?: string;
  /** A currency the sentence names: a code from currencies.ts. */
  currency?: string;
  /** Who paid: one of the people's ids. */
  payer?: string;
  /** Who it is for, shared evenly: the people's ids, in their order, at least one. */
  among?: string[];
  /** No expense: `among`, one of them, owes `payer` that much from something else (欠; offset.ts). */
  owed?: true;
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
const pat = (w: string) => `${/^[A-Za-z]/.test(w) ? WORD_STARTS : ""}${esc(w).replace(/ /g, "\\s+")}${/[A-Za-z]$/.test(w) ? "(?![A-Za-z])" : ""}`;
/** Any of these words, the longest first. */
const any = (words: readonly string[]) => [...words].sort((a, b) => b.length - a.length).map(pat).join("|");
/** One of the words starting exactly where it is tried (sticky), in any case. */
const startsWith = (words: readonly string[]) => pattern(`(?:${any(words)})`, "iy");
/** One of the words (then any spaces) ending a text: tried on what comes before something. */
const endsWith = (words: readonly string[]) => pattern(`(?:${any(words)})\\s*$`, "i");

const SPACES = /\s*/y;
/** What parts of a sentence apart, besides spaces. */
const MARKS = /[,，。、；;！!？?：:]/;
const DIGIT_OF = new Map([...S.digits].map((ch, i) => [ch, S.digitValues[i]]));
const DIGITS = esc(S.digits);
const PLACES = esc(Object.keys(S.places).join(""));
const TEN = esc(Object.keys(S.places).find((k) => S.places[k] === 10) ?? "");
/** A run of Chinese numerals, a digit or ten first (百货, 万达, 千岛湖 aren't numbers); Arabic digits may stand among them, beside a place (3千, 1万2; 火锅186四个人 is two numbers). */
const NUMERALS = `(?:[${DIGITS}]|${TEN}\\d*|\\d+(?=[${PLACES}]))(?:[${DIGITS}]|[${PLACES}]\\d*)*`;
const CJK_NUMBER = pattern(NUMERALS, "g");
const ARABIC = pattern("(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)(?!\\d)", "g", "[\\d.]");
const ONE_DIGIT = pattern(`\\d(?![\\d.])|[${DIGITS}](?![${DIGITS}${PLACES}])`, "y");

const ME = pattern(`(?:${any(S.me)})(?!${any(S.notMeAfter)})`, "gi", any(S.notMeBefore));
const DAYS = S.days.map((d) => ({ back: d.back, re: pattern(any(d.says), "gi") }));
const TIME_OF_DAY = startsWith(S.timeOfDay);
const TIME_IN_NOTE = startsWith(S.timeInNote);
const PAUSES = pattern(any(S.pauses), "gi");
const MONTH = `(?<m>${S.months.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join("|")}|Sept)\\.?`;
const ORDINAL = "(?:st|nd|rd|th)?";
/** The ways a date is written: 2026年12月20日 and 12月20号; 2026-12-20; 12/20 where the line begins (anywhere else it may be a share of something); Dec 20th; 20 Dec. */
const DATES = [
  ["\\d", `(?:(?<y>\\d{4})\\s*[${S.yearMark}]\\s*)?(?<m>\\d{1,2})\\s*[${S.monthMark}]\\s*(?<d>\\d{1,2})(?:\\s*[${S.dayMarks}])?(?!\\d)`],
  ["\\d", "(?<y>\\d{4})[-/.](?<m>\\d{1,2})[-/.](?<d>\\d{1,2})(?!\\d)"],
  ["\\S\\s*", "(?<y>)(?<m>\\d{1,2})/(?<d>\\d{1,2})(?![\\d/])"],
  ["[A-Za-z]", `(?<y>)${MONTH}\\s+(?<d>\\d{1,2})${ORDINAL}(?![\\d.:]|[A-Za-z])`],
  ["\\d", `(?<y>)(?<d>\\d{1,2})${ORDINAL}\\s+${MONTH}(?![A-Za-z])`],
].map(([before, date]) => pattern(`(?<all>${date})`, "i", before));
/** The time right after a date (12/20 19:30): no part of what it was. */
const CLOCK = /\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m(?![a-z]))?/iy;
const PUNCTUATION = pattern(any(S.punctuation), "gi");
const REPEATED = pattern(`(${any([...S.me, ...S.days.flatMap((d) => d.says), ...S.paidAfter, ...S.shareAlone])})(?:[\\s,]*\\1)+`, "gi");
const LAST_CJK = S.lastWeek.filter((w) => !/[A-Za-z]/.test(w)).map(esc).join("|");
const LAST_LATIN = S.lastWeek.filter((w) => /[A-Za-z]/.test(w)).map(pat).join("|");
const WEEKDAYS = pattern(`(?:(${LAST_CJK})|(${LAST_LATIN})\\s+)?(?:${S.weekdays.map((names) => `(${any(names)})`).join("|")})`, "gi");
const CURRENCY_WORDS = Object.entries(S.currencies)
  .flatMap(([code, words]) => words.map((w) => ({ code, w })))
  .sort((a, b) => b.w.length - a.w.length);
const CURRENCY_ALT = CURRENCY_WORDS.map((c) => `(${pat(c.w)})`).join("|");
const CURRENCY = pattern(CURRENCY_ALT, "gi");
const CURRENCY_BEFORE = pattern(`(?:${CURRENCY_ALT})\\s*$`, "i");
const CURRENCY_AFTER = pattern(`(?:${CURRENCY_ALT})`, "iy");
/** Which currency a match of one of the three above names. */
const codeOf = (m: RegExpExecArray | RegExpMatchArray) => CURRENCY_WORDS[m.slice(1).findIndex((g) => g !== undefined)].code;
const PLAIN_SIGN = endsWith(S.plainSigns);
const NOT_NUMBERS = pattern(any(S.notNumbers), "g");
const SPOKEN_DECIMAL = pattern(`([\\d${DIGITS}${PLACES}]+)${S.point}([\\d${DIGITS}]{1,2})(?![\\d${DIGITS}${PLACES}])`, "g");
const TWO_DIGITS = pattern(`([\\d${DIGITS}])([\\d${DIGITS}])(?![\\d${DIGITS}${PLACES}])`, "y");
const WHOLE = startsWith(S.wholeUnits);
const TENTHS = startsWith(S.tenthUnits);
const HUNDREDTHS = startsWith(S.hundredthUnits);
const PLAIN_UNIT = startsWith(S.plainUnits);
/** A count after a number: 4个人, 4 个人, 3 ways; and right after it only, 3晚 (186 晚饭 is money, then dinner). */
const COUNT = startsWith(S.counts);
const COUNT_APART = pattern(`(?!${any([...S.notCounts, ...S.notOneOf])})(?:${any(S.countsApart)})(?=\\s*\\p{L})`, "iyu");
const COUNT_RIGHT_AFTER = pattern(`(?!${any(S.notCounts)})(?:${any(S.countsRightAfter)})`, "iy");
const PLUS = startsWith(S.plus);
const BETWEEN = `(?:(?:${any(S.paidBetween)})\\s*){0,2}`;
const PAID_AFTER = pattern(`${BETWEEN}(?:${any(S.paidAfter)})`, "iy");
const PAID_AT_END = startsWith(S.paidAtEnd);
const PAID_BEFORE = endsWith(S.paidBefore);
const PAID_ON = endsWith(S.paidOn);
/** 请大家喝奶茶, 请吃饭: taken up to 我们, but not as far as 大家 (who it is for) or 吃 (what it was). */
const TREATS = pattern(`${BETWEEN}(?:${any(S.treats)})(?:(?:${any(S.treatsWhom.filter((w) => !S.everyone.includes(w)))})|(?=\\s*(?:${any([...S.treatsWhom, ...S.treatsTo])})))`, "iy");
const ALONG = `(?!\\s*(?:(?:${any(S.along)}|[\\d${DIGITS}])\\s*)*(?:${any(S.cameAlong)}))`;
const GOT_AFTER = pattern(`${BETWEEN}(?:${any(S.gotAfter)})(?:\\s+(?:${any(S.gotThat)}))?${ALONG}`, "iy");
const GOT_AT_END = pattern(`${BETWEEN}(?:${any(S.gotAtEnd)})`, "iy");
const GOT_AT = pattern(`${BETWEEN}(?:${any(S.gotAt)})`, "iy");
/** 超市买的, Costco 买菜: a word or two of a place, then that they got it there. */
const GOT_THERE = pattern(`^\\s*(?<place>[\\p{L}&'\u2019]{1,12}?(?:\\s[\\p{L}&'\u2019]{1,12}?){0,2}?)\\s*(?:(?<got>${any(S.gotAfter)})|(?=${any(S.gotWhat)}))`, "iu");
const GOT_WHAT = pattern(`${BETWEEN}(?!${any(S.notGot)})(?=(?<verb>${any(S.gotWhat)}))`, "iy");
const CARD_AFTER = pattern(`(?:${any(S.cardAfter)})(?![${S.notCard}])`, "iy");
const CARD_BEFORE = endsWith(S.cardBefore);
const FOR_SOMEONE = pattern(`${BETWEEN}(?:${any(S.forSomeone)})`, "iy");
const BEFORE_FOR = endsWith(S.forSomeone);
const FOR_US = startsWith(S.treatsWhom);
const PRESENT = pattern(any(S.presents), "i");
const PORTION = startsWith(S.portion);
/** 老王买了个蛋糕, bought the turkey: right behind getting it, the little word before what it was. */
const GOT_ONE = pattern(`(?:${any([...S.paidAfter, ...S.gotAfter].filter((w) => w.endsWith(S.done) || /[a-z]$/i.test(w)))})(?:\\s+(?:${any(S.me)}))?\\s*$`, "i");
const ONE_OF = pattern(`(?:(?!${any(S.notOneOf)})(?:${any(S.oneOf)})(?=\\s*\\p{L})|(?:${S.theOne.join("|")})(?=\\s+\\p{L}))`, "yu");
/** Right before someone: whatever they got, it isn't they who are said to have (和小王买菜, 送小王). */
const NOT_BY_THEM = endsWith([...S.notTheirs, ...S.nameLinks, ...S.shareAmong, ...S.exceptBefore]);
const SELF_TREAT = startsWith(S.selfTreat);
const PER_BEFORE = endsWith(S.perBefore);
const PER_AFTER = startsWith(S.perAfter);
const NUMBER_START = pattern(`[\\d${DIGITS}${TEN}]`, "y");
const PER_ITEM = startsWith(S.perItem);
const TOTAL_BEFORE = endsWith(S.totalBefore);
const PER_WORD = pattern(any(S.perBefore), "gi");
const HEADCOUNT = pattern(`(${NUMERALS}|\\d+)\\s*(?:${any(S.peopleUnits)})|(?:${any(S.pair)})`, "gi");
const JUST_US = pattern(any(S.justUs), "gi");
const EVERYONE = pattern(`(?:${any(S.everyone)})(?:\\s*(?:${any(S.shareAfter)}))?`, "gi");
const SHARE_ALONE = pattern(any(S.shareAlone), "gi");
const SHARE_BEFORE = endsWith(S.shareAlone);
const SHARE_AFTER = startsWith(S.shareAfter);
const SHARE_WITH = endsWith(S.shareWith);
const SHARE_AMONG = endsWith(S.shareAmong);
const EXCEPT_BEFORE = endsWith(S.exceptBefore);
const EXCLUSION = pattern(any(S.exceptBefore), "gi");
const EXCEPT_AFTER = startsWith(S.exceptAfter);
const LINK_BEFORE = endsWith(S.nameLinks);
const LINK_AFTER = startsWith(S.nameLinks);
const JOINER = pattern(`\\s*(?:${any(S.joiners)})\\s*|\\s+`, "iy");
/** 欠, with 之前, 还 before it; and none of 没欠, don't owe. */
const OWES = pattern(`(?:(?:${any(S.owesBetween)})\\s*)*(?:${any(S.owes)})`, "gi");
const OWES_NOT = endsWith(S.owesNot);
const SET_OFF = pattern(any(S.setOff), "gi");
const OWES_FROM = pattern(`^(?:(?:${any([...S.owesFrom, ...S.owesBetween, ...S.me])})\\s*)+$`, "i");
const WHOSE = startsWith([S.whose]);
const OWES_EACH = endsWith(S.owesEach);
const EACH_OWED = startsWith(S.owesEach);
const FILLER_START = pattern(`^(?:${any(S.fillers)})`, "i");
const FILLER_END = pattern(`(?:${any(S.fillers)})$`, "i");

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

/** The verb GOT_WHAT found ahead of it, without taking it: where it stands. */
function gotWhat(t: string, i: number): Span | null {
  GOT_WHAT.lastIndex = skip(t, i);
  const m = GOT_WHAT.exec(t);
  return m ? { from: GOT_WHAT.lastIndex, to: GOT_WHAT.lastIndex + m.groups!.verb.length } : null;
}

/** Remove spoken punctuation and hesitations before looking for adjacent words.
 * Never collapse repeated digits: 33 and 三三 are numbers in their own right. */
function dictation(t: string): string {
  return t.replace(PUNCTUATION, ", ").replace(PAUSES, " ").replace(/\.{2,}/g, " ")
    .replace(REPEATED, "$1").replace(/\b([a-z]+)(?:[\s,]+\1\b)+/gi, "$1");
}

/** Stands for each letter of a name where only that it is one matters. */
const SOMEBODY = "\uE001";

/** Keep the original offsets even when a name or weekday contains digits. */
function masked(t: string, spans: Span[], by = " "): string {
  const chars = t.split("");
  for (const s of spans) chars.fill(by, s.from, s.to);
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
  const decimals = currency ? decimalsOf(currency) : 2;
  const minor = toMinor(price, decimals);
  if (minor === null || !isAmount(minor * heads)) return;
  const total = minor * heads;
  if (stated && (stated.length !== 1 || toMinor(stated[0].text, decimals) !== total)) return;
  return fromMinor(total, decimals).replace(/\.00$|(\.\d)0$/, "$1");
}

/** Who owes whom, as a sentence says it: usually one and one. `each`: so much for every one of several. `spans`: the words that say so, the first where it begins. */
type Owing = { from: string[]; to: string[]; each: boolean; spans: Span[]; end: number };

/**
 * Who owes whom (欠), from something else than what this ledger is for. Nobody named before it: whoever types owes it;
 * nobody after it: it is owed to them. 抵消小美 20 says the same of whoever types and 小美. Nothing where it is only half
 * said, or whoever types isn't known to be anybody. `plain`: the sentence without what was read of it so far.
 */
function owings(t: string, plain: string, mentions: Mention[], me: string | undefined): Owing[] {
  const blank = (from: number, to: number) => from <= to && !plain.slice(from, to).trim();
  /** Someone and whoever is joined to them (小美和阿杰), from the one at `i` on, or back. */
  const joined = (i: number, way: 1 | -1): Mention[] => {
    const all = [mentions[i]];
    for (let k = i + way; k >= 0 && k < mentions.length; k += way) {
      const [a, b] = way > 0 ? [mentions[k - 1], mentions[k]] : [mentions[k], mentions[k + 1]];
      JOINER.lastIndex = a.to;
      if (!JOINER.exec(t) || JOINER.lastIndex !== b.from || !t.slice(a.to, b.from).trim()) break;
      all[way > 0 ? "push" : "unshift"](mentions[k]);
    }
    return all;
  };
  const found: Owing[] = [];
  const off = [...t.matchAll(SET_OFF)].map((o) => ({ from: o.index, to: o.index + o[0].length }));
  for (const m of t.matchAll(OWES)) {
    const verb = { from: m.index, to: m.index + m[0].length };
    if (OWES_NOT.test(t.slice(0, verb.from)) || mentions.some((n) => overlaps(n, verb))) continue;
    // (小美和阿杰各欠我 20)
    const every = OWES_EACH.exec(t.slice(0, verb.from));
    const start = every && !mentions.some((n) => overlaps(n, { from: every.index, to: verb.from })) ? every.index : verb.from;
    const i = mentions.findIndex((n) => blank(n.to, start));
    const k = mentions.findIndex((n) => blank(verb.to, n.from));
    const by = i < 0 ? [] : joined(i, -1);
    const whom = k < 0 ? [] : joined(k, 1);
    const last = whom.at(-1)?.to ?? verb.to;
    // (欠小美的 20; 欠小美和阿杰各 20)
    const each = whom.length > 1 ? next(t, last, EACH_OWED) : -1;
    const end = Math.max(last, each, next(t, last, WHOSE));
    const ids = (list: Mention[]) => (list.length ? list.map((n) => n.id) : [me ?? null]);
    const [from, to] = [ids(by), ids(whom)];
    if ([...from, ...to].some((id) => !id) || from.some((id) => to.includes(id)) || (from.length > 1 && to.length > 1)) continue;
    found.push({ from: from as string[], to: to as string[], each: from.length > 1 ? start < verb.from || t.slice(verb.from, verb.to).includes(S.owesEach[2]) : to.length > 1 && each >= 0, spans: [{ from: by[0]?.from ?? start, to: end }, ...off], end });
  }
  if (found.length || !me || off.length !== 1) return found;
  const others = mentions.filter((n) => n.id !== me);
  if (others.length !== 1 || !others[0].id || !(blank(off[0].to, others[0].from) || blank(others[0].to, off[0].from))) return [];
  const spans = [others[0], ...off].sort((x, y) => x.from - y.from);
  return [{ from: [me], to: [others[0].id], each: false, spans: [...spans, ...mentions.filter((n) => n.id === me)], end: spans[1].to }];
}

/**
 * Read one sentence. `people` is the ledger's roster, in its order; `me` the id of whoever is
 * typing (undefined when this phone doesn't know which of them it is); `weekday` today's day of the
 * week, 0 for Sunday to 6 for Saturday (Date.getDay()), and `today` its date ("2026-12-22"), without
 * which no date is read. Never throws.
 */
export function readSentence(text: string, people: { id: string; name: string; away?: true }[], me: string | undefined, weekday: number, today?: string): Said {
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
const TOTAL = pattern(`^(?:${any(S.totalLine)})`, "i");
const ONE_SUM = pattern(any(S.oneSum), "i");
const ALL_OF_THEM = pattern(`^[\\s,，、]*(?:${any(S.allOfThem)})`, "i");
const ALL_BEFORE = endsWith(S.allOfThem);
const ALL_ALONE = pattern(`(?:^|[\\s,，、\\d])(?:${any(S.allOfThem)})\\s*$`, "i");
/** Marks and spaces, all of it, or at the end. */
const ONLY_MARKS = /^[\s,，。、；;！!？?：:.]+$/;
const ENDS_IN_MARKS = /[\s,，、]+$/;
/** The day a line begins with (昨天, 上周五, last Friday). */
const LEADS_DAY = pattern(`^\\s*(?:${any(S.days.flatMap((d) => d.says))}|(?:(?:${LAST_CJK})|(?:${LAST_LATIN})\\s+)?(?:${any(S.weekdays.flat())}))`, "i");
/** 和, 还有, and: between one thing with a sum and the next, right behind the first sum, or right before the second. */
const AND_AFTER = pattern(`^\\s*(?!${any(S.notAnother)})(?:${any(S.andAnother)})\\s*`, "i");
const AND_BEFORE = pattern(`\\s*(?:${any(S.andAnother)})\\s*$`, "i");
const AND_FIRST = pattern(`^[\\s,，、]*(?:${any(S.thenAnother)})[\\s,，、]*`, "i");
const SUM_FOR = startsWith(S.sumFor);
const FOR_HOW_MANY = endsWith(S.forHowMany);
const AT_HOUR = endsWith(S.atHour);
/** Stands where the 和 was: this one goes with the one before it. */
const WITH_LAST = "\uE000";
/** 老王买了, Kevin got, 老王去买: whoever that is, what comes next is theirs too (not 老王买的火鸡, which says whose the turkey is and no more). */
const GOES_ON = [...S.paidAfter, ...S.gotAfter].filter((w) => w.endsWith(S.done) || /[a-z]$/i.test(w));
const WENT_AND = pattern(`(?:${any(GOES_ON)})|(?:${any(S.gotWhat)})(?!${S.whose})`, "i");
const GOT_FIRST = startsWith(GOES_ON);
/** Somebody got it, though it doesn't say anyone we know. */
const SOMEBODY_GOT = pattern(any([...S.paidAfter, ...S.gotAfter]), "i");

/** A line cut at these places, without what is only marks. */
const cutAt = (t: string, cuts: number[]) => [0, ...cuts].map((from, i) => t.slice(from, cuts[i] ?? t.length)).map((p, i) => (i < cuts.length ? p.replace(AND_BEFORE, "") : p)).filter((p) => p.replace(ONLY_MARKS, ""));
function leadingDate(t: string, today: string): string {
  const date = dateIn(t, today);
  return date && !t.slice(0, date.from).trim() ? t.slice(0, date.to) : "";
}

/** Before a name by itself: it isn't who paid. */
const NOT_THEIRS = pattern(`^(?:${any([...S.notTheirs, ...S.nameLinks, ...S.shareAmong, ...S.exceptBefore])})$`, "i");
/** A sum, as far as standing beside it goes: its last digit and what it is in; its sign and first digit. */
const SUM_ENDS = `[\\d${DIGITS}${PLACES}](?:\\s*(?:${any([...S.wholeUnits, ...S.tenthUnits, ...S.plainUnits])}|${CURRENCY_WORDS.map((c) => pat(c.w)).join("|")}))?`;
const SUM_BEGINS = `(?:${CURRENCY_WORDS.map((c) => pat(c.w)).join("|")}|[${esc(S.plainSigns.join(""))}])?\\s*[\\d${DIGITS}${TEN}]`;

/** Does a name in a line by itself stand for who paid: 我 on its own, or anyone right beside the sum (晚饭 186 小王, 小王 186 晚饭, dinner 60 by Amy). */
function beside(text: string, who: string, words: string[]): boolean {
  if (S.meAlone.includes(who)) return true;
  if (S.meAtAnEnd.includes(who.toLowerCase()) && [words[0], words.at(-1)].includes(who)) return true;
  const t = dictation(text.normalize("NFKC"));
  return pattern(`${SUM_ENDS}[\\s,]*(?:by\\s+)?${pat(who)}[\\s,.。!！]*$|(?:^|[\\s,(])${pat(who)}[\\s,)]+${SUM_BEGINS}`, "i").test(t);
}

/**
 * A list of expenses, a line each (or apart by ；): typed, said, or pasted from a chat. A line that names only a day,
 * who paid or who it is for (周六, 小李付的) is a heading, and holds for the lines under it that don't say otherwise.
 * What the list says it comes to is not an expense. Two or more sentences on one line, an amount in each, are a line
 * each too (a phone's microphone puts the full stops in). One line alone is one expense, whatever it says so far.
 */
export function readLines(text: string, people: { id: string; name: string; away?: true }[], me: string | undefined, weekday: number, today?: string): Lines {
  const called = people.map((p) => p.name.trim().normalize("NFKC"));
  const names = new Map<string, string>([...S.me.map((w) => [w.toLowerCase(), me ?? ""] as const), ...people.map((p, i) => [called[i].toLowerCase(), p.id] as const)]);
  const whose = (w: string) => names.get(w.toLowerCase());
  // (a name with a space in it is one word of a note all the same)
  const WORD = pattern([...called.filter((n) => /\s/.test(n)).map((n) => `${pat(n)}(?![^\\s()])`), "[^\\s()]+"].join("|"), "gi");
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
    const parts = line.replace(/[。！？!?]|(\.)\s+/g, (end, dot) => `${dot ?? end}\n`).split("\n").filter((p) => p.trim());
    const sums = parts.map((p) => !!read(p).amount);
    if (sums.filter(Boolean).length < 2) return [line];
    // (one with no amount goes on with the one before it: 晚饭 186。小李付的。)
    return parts.reduce<string[]>((all, p, i) => (sums[i] || !all.length ? [...all, p] : [...all.slice(0, -1), all.at(-1) + p]), []);
  };
  /** Its sums (one added up, 45+23.5, is one), and the people in it. */
  const sumsIn = (t: string) => {
    const spots = named(t, people, me);
    const day = today ? dateIn(t, today) : null;
    const all = amountsIn(t, day ? [day] : [], spots).filter((n) => !n.count);
    return { spots, sums: all.filter((n, i) => !i || next(t, all[i - 1].to, PLUS) !== n.from) };
  };
  /** 火鸡 180 和红酒 60, 180 for the turkey and 60 for wine: a comma for the 和, and a mark that the two go together. Only when it does for the whole line: between any two of its sums there is one, or a comma, or somebody. */
  const anded = (line: string): string => {
    const t = dictation(line.normalize("NFKC").slice(0, LONGEST));
    const { spots, sums } = sumsIn(t);
    // (dinner for 2 and a cab 45; not wine for 15 and cake for 12, a sum both times)
    const forEach = sums.map((n) => FOR_HOW_MANY.test(t.slice(0, n.from)));
    if (!forEach.every(Boolean) && sums.some((n, i) => forEach[i] && !n.money && Number(n.text) <= 12)) return line;
    // (停车 12 打车 24 奶茶 32: with nothing between them, only when the words say what each was; 房间 302 押金 500 is one)
    const things = sums.map((n, i) => t.slice(sums[i - 1]?.to ?? 0, n.from).trim()).filter((x) => !TOTAL.test(x));
    const known = things.filter((note) => guessed({ note })).length;
    const listed = known === things.length || (things.length > 2 && known > 1);
    let out = "", at = 0;
    for (const [i, n] of sums.slice(0, -1).entries()) {
      const to = sums[i + 1].from;
      const gap = t.slice(n.to, to);
      if (/[,，、]/.test(gap) || spots.some((m) => m.from >= n.to && m.to <= to)) continue;
      const after = AND_AFTER.exec(gap);
      const before = AND_BEFORE.exec(gap);
      const cut = after && /\p{L}/u.test(gap.slice(after[0].length)) ? { from: n.to, to: n.to + after[0].length }
        : before && next(gap, 0, SUM_FOR) >= 0 ? { from: n.to + before.index, to }
        : listed && /\p{L}/u.test(gap) ? { from: n.to, to: n.to } : null;
      if (!cut) return line;
      out += `${t.slice(at, cut.from)}，${WITH_LAST}`;
      at = cut.to;
    }
    return at ? out + t.slice(at) : line;
  };
  /** By who got what, with nothing else between them: 火鸡 180 老王买的 红酒 60 Kevin 带的 (the sum, then who), 老王买的火鸡 180 Kevin 带的红酒 60 (who, then the sum). */
  const turns = (line: string): string[] => {
    const t = dictation(line.normalize("NFKC").slice(0, LONGEST));
    const { spots, sums } = sumsIn(t);
    const who = spots.flatMap((m) => {
      const to = BEFORE_FOR.test(t.slice(0, m.from)) ? -1 : Math.max(next(t, m.to, PAID_AFTER), next(t, m.to, GOT_AFTER));
      return to < 0 ? [] : [{ from: m.from, to }];
    });
    // (买菜 60 停车 8 都是我付的)
    const last = who.at(-1);
    if (last && sums.length > 1 && sums.every((n) => n.to <= last.from) && ALL_BEFORE.test(t.slice(0, last.from))) return cutAt(t, sums.map((n) => n.to));
    if (who.length < 2 || !sums.length) return [line];
    // (each of them has a sum of his own, or a few with a comma between them)
    const first = who[0].from < sums[0].from;
    const his = who.map((w, i) => sums.filter((n) => (first ? n.from >= w.to && n.from < (who[i + 1]?.from ?? t.length) : n.to <= w.from && n.to > (who[i - 1]?.to ?? 0))));
    if (his.some((h) => !h.length) || his.flat().length !== sums.length || his.some((h) => h.slice(1).some((n, i) => !/[,，、]/.test(t.slice(h[i].to, n.from))))) return [line];
    if (first) return cutAt(t, who.slice(1).map((w) => w.from));
    // (…老王买的，特别好吃，红酒 60…: what is said between two marks, with no sum in it, is about the one before)
    return cutAt(t, who.map((w, i) => {
      const aside = i < who.length - 1 ? /^[^,，、]*[,，、](?=[^,，、\d]*[,，、])/.exec(t.slice(w.to, his[i + 1][0].from)) : null;
      return aside && !aside[0].replace(/[\s,，、]/g, "") ? w.to + aside[0].length + t.slice(w.to + aside[0].length).search(/[,，、]/) : w.to;
    }));
  };
  /**
   * Several expenses said in one breath, as people do, and a phone's microphone puts commas in, or nothing:
   * 昨天火鸡 180 老王买的，红酒 60 Kevin 带的，蛋糕 50，大家平分. Each has a sum and what it was. What has no sum goes with the
   * one before it (蛋糕 50，阿杰买的); at the end, a day, who it is for, or who paid when nobody was said to have, holds
   * for all of them, and so does a day the first begins with. 老王买了火鸡 180 和红酒 60，蛋糕 50: he goes on until someone
   * else does; 火鸡 180 和红酒 60 老王买的: what is said behind the two is of both. In doubt it is one expense, as ever.
   */
  function breath(line: string): string[] {
    if (ONE_SUM.test(line)) return [line];
    // (老王买的：火鸡 180，土豆 20)
    const head = /^\s*([^:：\d]+?)\s*[:：]\s*(?=\S)/.exec(line);
    const holds = head && ((s: Said) => !s.amount && !s.note && Object.keys(s).length > 0)(read(head[1], true)) ? head[1] : "";
    const by = turns(anded(holds ? line.slice(head![0].length) : line));
    const cut = by.flatMap((p) => (by.length > 1 && sumsIn(p).sums.length < 2 ? [p] : p.replace(/[，、]|,(?!\d{3}(?!\d))/g, "$&\n").split("\n"))).filter((p) => p.replace(WITH_LAST, "").replace(ONLY_MARKS, ""));
    const parts = cut.map((p, i) => (i ? p.replace(WITH_LAST, "").replace(AND_FIRST, "") : p));
    // (都是老王付的, at the end: each of them, whoever paid isn't said for)
    const says = parts.map((p) => read(p.replace(ALL_OF_THEM, ""), true));
    const total = parts.map((p, i) => TOTAL.test(p.trimStart()) && !says[i].note);
    if (says.filter((s) => s.amount && s.note).length < 2 || says.some((s, i) => s.amount && !s.note && !total[i])) return [line];
    const paid = says.some((s) => s.amount && s.payer);
    // what is said behind the last of the ones a 和 ties together is of them all
    for (let i = parts.length - 1; i > 0; i--) {
      if (!cut[i].includes(WITH_LAST) || total[i] || !says[i].amount || !says[i - 1].amount) continue;
      const tail = parts[i].slice(sumsIn(parts[i]).sums.at(-1)?.to ?? 0);
      const s = read(tail, true);
      if (!Object.keys(s).length || s.amount || s.note || (s.payer && says[i - 1].payer) || (s.among && says[i - 1].among)) continue;
      parts[i - 1] = `${parts[i - 1].replace(ENDS_IN_MARKS, "")}，${tail.trim()}`;
      says[i - 1] = { ...s, ...says[i - 1] };
    }
    // and whoever went and got something goes on, until somebody else does (小王买的火鸡 180 goes on over a 和, no further)
    let his = "", on = false;
    for (const [i, s] of says.entries()) {
      if (!s.amount || total[i]) continue;
      const { spots, sums } = sumsIn(parts[i]);
      const who = spots.find((m) => m.id === s.payer);
      if (s.payer) {
        his = who && who.to <= sums[0].from ? people.find((p) => p.id === s.payer)?.name ?? "" : "";
        on = !!his && WENT_AND.test(parts[i].slice(who!.to, sums[0].from));
      } else if (!his || (!on && !cut[i].includes(WITH_LAST))) his = "";
      else if (next(parts[i], 0, GOT_FIRST) >= 0) parts[i] = `${his} ${parts[i].trimStart()}`;
      else if (!SOMEBODY_GOT.test(parts[i])) parts[i] = `${parts[i].slice(Math.max(0, next(parts[i], 0, ONE_OF))).replace(ENDS_IN_MARKS, "")}，${his} ${S.paidSaid}`;
    }
    const out: string[] = [];
    const over = holds ? [holds] : [];
    let lead = "";
    parts.forEach((p, i) => {
      if (says[i].amount) [out[out.length], lead] = [lead + p, ""];
      else if (!says[i].note && (!(says[i].payer && paid) || ALL_OF_THEM.test(p))) over.push(p.replace(ALL_OF_THEM, ""));
      else if (out.length) out[out.length - 1] += p;
      else lead += p;
    });
    const day = LEADS_DAY.exec(out[0])?.[0] ?? (today ? leadingDate(out[0], today) : "");
    return out.map((p, i) => {
      const said = read(p, true);
      if (!said.note && TOTAL.test(p.trimStart())) return p;
      const dated = said.daysAgo !== undefined || said.date !== undefined;
      const more = over.filter((o) => {
        const s = read(o, true);
        return !(s.payer && said.payer) && !(s.among && said.among) && !((s.daysAgo !== undefined || s.date !== undefined) && dated);
      });
      return `${i && day && !dated ? `${day} ` : ""}${[p, ...more].map((x) => x.replace(ENDS_IN_MARKS, "")).join("，")}`;
    });
  }
  /**
   * 火鸡 180 我买的，之前欠小美 20，阿杰 30: who owes whom is a line of its own, with its own sum and what is said behind it; a
   * name and a sum right after it is one more of the same. 小美和阿杰都欠我 20 is a line for each of the two.
   */
  function debts(line: string): string[] {
    const t = dictation(line.normalize("NFKC").slice(0, LONGEST));
    const { spots, sums } = sumsIn(t);
    const all = owings(t, t, spots, me);
    const several = (d: Owing) => d.each && d.from.length + d.to.length > 2;
    if (!all.length || (sums.length < 2 && !several(all[0]))) return [line];
    const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? "";
    const tidied = (p: string) => p.replace(AND_FIRST, "").replace(/^[\s,，、]+/, "").replace(ENDS_IN_MARKS, "").replace(AND_BEFORE, "");
    const out: string[] = [];
    let at = 0;
    for (const [i, d] of all.entries()) {
      const start = d.spans[0].from;
      const until = all[i + 1]?.spans[0].from ?? t.length;
      const own = sums.filter((n) => n.from >= d.end && n.from < until);
      if (start < at || !own.length) return [line];
      if (t.slice(at, start).replace(ONLY_MARKS, "")) out.push(...breath(tidied(t.slice(at, start))));
      // each stretch from here on with a sum of its own: this one, then what comes after the mark before the next
      const ends = own.map((n, k) => {
        const to = own[k + 1]?.from;
        if (to === undefined) return until;
        const mark = [...t.slice(n.to, to).matchAll(/[,，、。]/g)].at(-1);
        return mark ? n.to + mark.index + 1 : n.to;
      });
      const says = (from: string, to: string, rest: string) => out.push(`${from === me ? S.me[0] : nameOf(from)}${S.owes[2]}${to === me ? S.me[0] : nameOf(to)} ${rest}`);
      const rest = tidied(t.slice(d.end, ends[0])).trim();
      if (several(d)) for (const from of d.from) for (const to of d.to) says(from, to, rest);
      else out.push(tidied(t.slice(start, ends[0])));
      let more = true;
      for (const [k, n] of own.slice(1).entries()) {
        const part = t.slice(ends[k], ends[k + 1]);
        const who = spots.find((m) => m.from >= ends[k] && m.to <= n.from);
        // (阿杰 30, and nothing else: he owes it too, or is owed it, whichever of the two isn't whoever types)
        const same = more && who?.id && !tidied(`${t.slice(ends[k], who.from)}${t.slice(who.to, n.from)}`).trim() && [d.from[0], d.to[0]].includes(me ?? "");
        if (same && who.id !== me) says(d.from[0] === me ? d.from[0] : who.id!, d.from[0] === me ? who.id! : d.to[0], tidied(t.slice(n.from, ends[k + 1])).trim());
        else {
          more = false;
          out.push(...breath(tidied(part)));
        }
      }
      at = until;
    }
    return out;
  }
  const lines = text
    .split(/[\n\r；;]+/)
    .flatMap((l) => apart(l.replace(BULLET, "")))
    .flatMap((l) => {
      const cut = debts(l);
      return cut.length === 1 && cut[0] === l ? breath(l) : cut;
    })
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

/** The people named: each name where it stands (a Latin one only as a whole word), and 我, I, me. */
function named(t: string, people: { id: string; name: string; away?: true }[], me: string | undefined): Mention[] {
  const found: Mention[] = [];
  for (const p of people) {
    const name = p.name.trim();
    if (name) for (const m of t.matchAll(pattern(pat(name), "gi"))) found.push({ from: m.index, to: m.index + m[0].length, id: p.id });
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
  return mentions;
}

function read(t: string, people: { id: string; name: string; away?: true }[], me: string | undefined, weekday: number, today?: string): Said {
  const said: Said = {};
  const used: Span[] = [];
  const free = (s: Span) => !used.some((u) => overlaps(u, s));
  const use = (from: number, to: number) => from < to && used.push({ from, to });
  const mentions = named(t, people, me);
  const aName = (s: Span) => mentions.some((m) => overlaps(m, s));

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
  if (date && !aName(date)) {
    said.date = date.day;
    use(date.from, date.to);
  }
  if (day && !aName(day)) {
    said.daysAgo = day.back;
    const end = next(t, day.to, TIME_OF_DAY);
    use(day.from, end >= 0 && next(t, day.to, TIME_IN_NOTE) < 0 && !aName({ from: day.to, to: end }) ? end : day.to);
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
    if (!free(s) || aName(s)) continue;
    codes.add(codeOf(m));
    use(s.from, s.to);
  }
  if (codes.size === 1) said.currency = [...codes][0];

  // one owes another: nobody paid anything, and it is between the two of them
  // (one sum, and one to one: 火鸡 180，欠小美 20 is two things, readLines cuts them apart; 小美和阿杰都欠我 20 is two as well)
  const debts = chains.length > 1 ? [] : owings(t, masked(t, used), mentions, me);
  const owed = debts.length === 1 && debts[0].from.length === 1 && debts[0].to.length === 1 ? debts[0] : null;
  if (owed) {
    for (const s of owed.spans) use(s.from, s.to);
    said.payer = owed.to[0];
    said.owed = true;
  }

  // who paid: someone then a paying word (小王付的, Steve paid), paid by someone, on someone, on their card. What was
  // read so far may stand between the two (小王昨天付的, 小王 186 付的): it is read past.
  const plain = masked(t, used);
  /** Where `re` (sticky) matches right behind `i`, in the words as they are, or failing that past what was read so far. */
  const behind = (i: number, re: RegExp): Span | null => {
    for (const text of [t, plain]) {
      const from = skip(text, i);
      re.lastIndex = from;
      if (re.exec(text) && (re.lastIndex === from || free({ from, to: re.lastIndex }))) return { from, to: re.lastIndex };
    }
    return null;
  };
  /** Nothing comes after `i`, or only the sum. */
  const closes = (i: number) => {
    const at = skip(t, i);
    return at >= t.length || MARKS.test(t[at]) || at === chain?.[0].from;
  };
  const useAll = (spans: Span[]) => {
    if (!spans.length || !spans.every(free)) return false;
    // (晚饭 186 都是老王付的: 都是 goes with it; 去成都老王付的 is a place)
    const all = ALL_ALONE.exec(t.slice(0, spans[0].from));
    if (all) use(all.index + all[0].search(/[^\s,，、\d]/), spans[0].from);
    for (const s of spans) use(s.from, s.to);
    return true;
  };
  let selfTreat = false;
  /** Whose it was, when someone paid on their behalf (老王帮我付的, 帮小王和阿美买的票). */
  let behalf: Mention[] = [];
  /** Someone, and whoever is joined to them (小王和阿美). */
  const withThem = (first: Mention): Mention[] => {
    const all = [first];
    for (const m of mentions.filter((m) => m.from >= first.to)) {
      JOINER.lastIndex = all.at(-1)!.to;
      if (!JOINER.exec(t) || JOINER.lastIndex !== m.from) break;
      all.push(m);
    }
    return all;
  };

  // One person for another. The one after 帮 isn't who paid: that is whoever is named before it, or else whoever types.
  for (const first of owed ? [] : [...mentions, null]) {
    // (小王 帮 我 …; 小王 给 大家 …; or nobody named before it: 帮 小王 …)
    const whom = first ? withThem(first) : [];
    const head = first ? BEFORE_FOR.exec(plain.slice(0, first.from)) : null;
    if (first && !head) continue;
    for (const by of [...mentions, null]) {
      const word = by ? behind(by.to, FOR_SOMEONE) : head && { from: head.index, to: first!.from };
      if (!word || whom.includes(by!) || (first && skip(plain, word.to) !== first.from)) continue;
      const us = first ? null : behind(word.to, FOR_US);
      const to = whom.at(-1)?.to ?? us?.to;
      if (to === undefined) continue;
      const pays = behind(to, PAID_AFTER);
      const got = pays ?? behind(to, GOT_AFTER);
      if (!got && !behind(to, GOT_WHAT)) continue;
      const mine = whom.some((m) => m.id === (me ?? null));
      // (someone paid for whoever types, and it isn't said who: nothing to go by)
      if (mine && !by) continue;
      // (a present stays what it was, 给小王买的蛋糕, and nobody's in particular)
      const theirs = !!first && (!!pays || mine || S.onBehalf.some((w) => plain.slice(word.from, word.to).includes(w)) || !PRESENT.test(t));
      const everyone = us && S.everyone.includes(t.slice(us.from, us.to));
      const spans = [...(by ? [by] : []), ...(first && !theirs ? [] : [word, ...(first ? [{ from: first.from, to }] : us && !everyone ? [us] : []), ...(got ? [got] : [])])];
      if (!useAll(spans)) continue;
      if (by?.id) said.payer = by.id;
      if (theirs) behalf = whom;
      break;
    }
    if (behalf.length || said.payer) break;
  }

  for (const m of mentions) {
    if (said.payer) break;
    if (!free(m)) continue;
    const head = plain.slice(0, m.from);
    let paid = BEFORE_FOR.test(head) ? null : behind(m.to, PAID_AFTER) ?? behind(m.to, TREATS);
    // (晚饭 186 小王请, 小王出 180: with nothing after it but the sum; 小王请假 is a day off)
    if (!paid && !BEFORE_FOR.test(head)) {
      const last = behind(m.to, PAID_AT_END);
      if (last && closes(last.to)) paid = last;
    }
    // The "for" in "paid for Jason" introduces the participant.
    if (paid && mentions.some((p) => p.from === skip(t, paid!.to))) {
      const forWhom = SHARE_AMONG.exec(t.slice(0, paid.to));
      if (forWhom && forWhom.index > m.to) paid = { from: paid.from, to: forWhom.index };
    }
    const by = PAID_BEFORE.exec(head);
    const on = PAID_ON.exec(head);
    const card = behind(m.to, CARD_AFTER);
    const swiped = CARD_BEFORE.exec(head);
    const spans: Span[] | null = paid ? [m, paid]
      : card && (swiped || closes(card.to)) ? [{ from: swiped?.index ?? m.from, to: m.to }, card]
      : by ? [{ from: by.index, to: m.to }]
      : on && closes(m.to) ? [{ from: on.index, to: m.to }] : null;
    if (!spans || !useAll(spans)) continue;
    if (m.id) said.payer = m.id;
    selfTreat = !!m.id && m.id === me && !!paid && next(t, m.from, SELF_TREAT) === paid.to;
    break;
  }

  // nobody said to have paid: whoever went and got it did (火鸡 180 老王买的, Kevin brought wine), if it is one person
  if (!said.payer && !behalf.length) {
    const got = mentions.flatMap((m) => {
      if (!free(m) || NOT_BY_THEM.test(plain.slice(0, m.from))) return [];
      const last = behind(m.to, GOT_AT_END);
      const how = behind(m.to, GOT_AFTER) ?? (last && closes(last.to) ? last : null);
      // (Kevin bought me a coffee: his to be paid back, by whoever types)
      const mine = how && me && m.id !== me ? mentions.find((o) => o.id === me && o.from === skip(plain, how.to) && S.meAtAnEnd.includes(t.slice(o.from, o.to).toLowerCase())) : undefined;
      if (how) return [{ m, mine, spans: mine ? [m, how, mine] : [m, how] }];
      // (酒店 600 老王订: with nothing after it the verb goes too; 老王订酒店 is what it was)
      const verb = gotWhat(plain, m.to);
      if (verb) return [{ m, mine, spans: closes(verb.to) && verb.to - verb.from === 1 ? [m, verb] : [m] }];
      // (老王在超市买的, 老王去 Costco 买菜: the place stays, with what it was)
      const at = behind(m.to, GOT_AT);
      const there = at && GOT_THERE.exec(plain.slice(at.to));
      if (!there || mentions.some((o) => o !== m && o.from >= at!.to && o.from < at!.to + there[0].length)) return [];
      const end = at!.to + there[0].length;
      return [{ m, mine, spans: there.groups!.got ? [m, at!, { from: end - there.groups!.got.length, to: end }] : [m, at!] }];
    });
    if (got.length && got.every((g) => g.m.id === got[0].m.id) && useAll(got[0].spans)) {
      if (got[0].m.id) said.payer = got[0].m.id;
      if (got[0].mine) behalf = [got[0].mine];
    }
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
  let uncertain = rates.length > 1 || behalf.some((m) => !m.id);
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
    const portion = next(t, to, PORTION);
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
    } else if (portion >= 0) {
      if (list.some((m) => !m.id)) uncertain = true;
      some ??= ids(list);
      use(from, portion);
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
    if (free(s) && !aName(s)) uncertain = true;
  }
  for (const re of [EVERYONE, SHARE_ALONE])
    for (const m of t.matchAll(re)) {
      const s = { from: m.index, to: m.index + m[0].length };
      if (!free(s)) continue;
      all = true;
      use(s.from, s.to);
    }
  // (大家 is whoever is still counted; somebody left out from here on is in it by name)
  const counted = people.filter((p) => !p.away);
  const everyone = (counted.length ? counted : people).map((p) => p.id);
  // A headcount supplies a multiplier, never the identities of a subset.
  const sizes = new Set<number>();
  if (pair) sizes.add(2);
  for (const c of counts) {
    if (per || (c.size === everyone.length && next(t, c.to, SHARE_AFTER) >= 0)) {
      sizes.add(c.size);
      use(c.from, c.to);
    }
  }
  if (owed) {
    some = new Set(owed.from);
    but = null;
    sizes.clear();
    uncertain = false;
  }
  const [size] = sizes;
  // (paid on someone's behalf, it is theirs alone, unless the line says who shares it)
  if (behalf.length && !but && !some && !all && !pair) some = ids(behalf);
  const namedGroup = but ? everyone.filter((id) => !but.has(id)) : some ? people.map((p) => p.id).filter((id) => some.has(id)) : undefined;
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

  // (老王买了个蛋糕, Kevin bought the turkey: a cake, a turkey)
  for (const s of [...used]) {
    const from = skip(t, s.to);
    const to = GOT_ONE.test(t.slice(0, s.to)) ? next(t, from, ONE_OF) : -1;
    if (to >= 0 && free({ from, to })) use(from, to);
  }
  // (Kevin spent 180 on the turkey)
  const for_ = chain ? next(t, chain.at(-1)!.to, SUM_FOR) : -1;
  const one = for_ >= 0 ? next(t, for_, ONE_OF) : -1;
  if (one >= 0 && free({ from: for_, to: one })) use(for_, one);
  // what it was: what nobody used, with the little words that only joined the parts gone
  const note = owed ? noteOf(t, used).split(" ").filter((w) => !OWES_FROM.test(w)).join(" ") : noteOf(t, used);
  if (note) said.note = note;
  return said;
}

/** The numbers in the sentence, in order, each with what stands beside it: a sign, a currency, a unit (with tenths: 23块5), or a count (4个人: not money). */
function amountsIn(text: string, used: Span[], mentions: Mention[]): Amount[] {
  // (nobody's name is a unit or a word glued to the number: 186张伟付的 isn't 186 sheets, nor 186毛毛付的 18.60)
  const t = masked(text, mentions, SOMEBODY);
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
  const apart = new Set<Amount>();
  for (const r of runs) {
    if (taken(r) || out.some((n) => overlaps(n, r))) continue;
    // a time (7:30) or a day (12/25) isn't an amount, nor is a shop (7-11)
    if (/^[:/-]\d/.test(t.slice(r.to, r.to + 2)) || /\d[:/-]$/.test(t.slice(Math.max(0, r.from - 2), r.from))) continue;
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
    // (wine60 is what it was, and how much)
    const word = /[A-Za-z]+$/.exec(head)?.[0];
    if (!money && !count && ((word && !SHARE_BEFORE.test(head) && !guessed({ note: word })) ||
      (/[A-Za-z]/.test(t[r.to] ?? "") && next(t, r.to, SHARE_AFTER) < 0))) continue;
    if (!Number.isSafeInteger(whole)) continue;
    const n: Amount = { from, to, text: asTyped(whole, frac), money, currency, count, per };
    out.push(n);
    // (买了 3 瓶酒: three of them; 60 包东西, only when there is a sum besides. And dinner at 7)
    if (!money && !count && next(t, r.to, COUNT_APART) >= 0) apart.add(n);
    if (!money && (apart.has(n) || AT_HOUR.test(head)) && !frac && whole <= 12) n.count = true;
  }
  if (out.some((n) => !n.count && !apart.has(n))) for (const n of apart) n.count = true;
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
