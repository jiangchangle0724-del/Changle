/**
 * Days and seasons by their names, for a question: 「圣诞节花了多少」, "Black Friday purchases", 「去年夏天」. Each is the
 * days people spend for it, and the answer says which days those are. With no year said it is the latest there has been.
 * A phrase is read in small letters and simplified characters, as the times in when.ts are.
 */
import { addDays, addMonths, dayNumber, daysBetween, makeDay, type Day } from "../core/dates";
import { unitOf, whenAt, type Unit, type When } from "./when";

type Span = readonly [Day, Day];
const on = (year: number, month: number, day: number): Day => makeDay(year, month, day)!;
/** The `n`th Monday (0) to Sunday (6) of a month. (1970-01-01 was a Thursday.) */
function nth(year: number, month: number, weekday: number, n: number): Day {
  const first = on(year, month, 1);
  return addDays(first, ((weekday - ((dayNumber(first) + 3) % 7) + 7) % 7) + 7 * (n - 1));
}
/** Easter Sunday, by the calendar's own sum. */
function easter(year: number): Day {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return on(year, Math.floor(n / 31), (n % 31) + 1);
}
/** What goes by the moon, from 2020 on: month and day of the lunar year's first day, the fifth of its fifth month, the full moon of its eighth. */
const MOON: Readonly<Record<"year" | "boats" | "moon", string>> = {
  year: "0125 0212 0201 0122 0210 0129 0217 0206 0126 0213 0203 0123 0211 0131 0219 0208",
  boats: "0625 0614 0603 0622 0610 0531 0619 0609 0528 0616 0605 0624 0612 0601 0620 0610",
  moon: "1001 0921 0910 0929 0917 1006 0925 0915 1003 0922 0912 1001 0919 0908 0927 0916",
};
const moon = (what: keyof typeof MOON, year: number): Day | null => {
  const at = MOON[what].split(" ")[year - 2020];
  return at ? on(year, Number(at.slice(0, 2)), Number(at.slice(2))) : null;
};
const about = (day: Day | null, before: number, after: number): Span | null => (day ? [addDays(day, -before), addDays(day, after)] : null);
const blackFriday = (year: number): Day => addDays(nth(year, 11, 3, 4), 1);

/** Each by its names, and its days in the year it begins in. */
const FEASTS: readonly (readonly [string, (year: number) => Span | null])[] = [
  ["圣诞(?:节|那(?:一)?周|前后|假期?)?|christmas(?: week| ?time)?|xmas", (y) => [on(y, 12, 20), on(y, 12, 26)]],
  ["圣诞(?:和|到|加)?(?:新年|元旦)(?:假期?)?|(?:the )?holidays|(?:the )?(?:christmas |winter |festive )?holiday season|(?:the )?christmas (?:holidays|break)", (y) => [on(y, 12, 20), on(y + 1, 1, 1)]],
  ["寒假|winter break", (y) => [on(y, 12, 20), on(y + 1, 1, 4)]],
  ["平安夜|圣诞前夜|christmas eve", (y) => [on(y, 12, 24), on(y, 12, 24)]],
  ["节礼日|拆礼(?:物)?日|boxing day", (y) => [on(y, 12, 26), on(y, 12, 26)]],
  ["节礼周|boxing week", (y) => [on(y, 12, 26), on(y, 12, 31)]],
  ["跨年(?:夜)?|新年(?:夜|前夜|假期)?|new year'?s eve", (y) => [on(y, 12, 31), on(y + 1, 1, 1)]],
  ["元旦(?:节)?|new year'?s(?: day)?", (y) => [on(y, 1, 1), on(y, 1, 1)]],
  ["春节|过年|大年初一|农历新年|农历年|新春|(?:chinese|lunar) new year|spring festival", (y) => about(moon("year", y), 1, 6)],
  ["除夕(?:夜)?|大年三十|(?:chinese|lunar) new year'?s eve", (y) => about(moon("year", y), 1, -1)],
  ["家庭日|family day", (y) => about(nth(y, 2, 0, 3), 0, 0)],
  ["维多利亚(?:女王)?日|victoria day", (y) => about(addDays(nth(y, 5, 0, 4), on(y, 5, 25) <= nth(y, 5, 0, 4) ? -7 : 0), 0, 0)],
  ["(?:卑诗|bc)省?日|b\\.?c\\.? day", (y) => about(nth(y, 8, 0, 1), 0, 0)],
  ["劳动节|labou?r day", (y) => about(nth(y, 9, 0, 1), 0, 0)],
  ["五一(?:假期|黄金周|长假)?", (y) => [on(y, 5, 1), on(y, 5, 5)]],
  ["情人节|valentine'?s?(?: day)?", (y) => [on(y, 2, 14), on(y, 2, 14)]],
  ["复活节(?:假期?)?|easter(?: (?:weekend|long weekend))?", (y) => about(easter(y), 2, 1)],
  ["母亲节|mother'?s day", (y) => about(nth(y, 5, 6, 2), 0, 0)],
  ["端午(?:节)?|dragon boat(?: festival)?", (y) => about(moon("boats", y), 0, 0)],
  // (a number by itself is no festival)
  ["618(?=那几天|期间|大促|购物节|的时候|花|买)|六一八", (y) => [on(y, 6, 1), on(y, 6, 18)]],
  ["父亲节|father'?s day", (y) => about(nth(y, 6, 6, 3), 0, 0)],
  ["加拿大(?:国庆)?(?:节|日)|canada day", (y) => [on(y, 7, 1), on(y, 7, 1)]],
  ["中秋(?:节)?|mid-?autumn(?: festival)?|moon festival", (y) => about(moon("moon", y), 0, 0)],
  // (Canada's: the second Monday of October, and the weekend before it)
  ["感恩节(?:假期?)?|thanksgiving(?: (?:weekend|day))?", (y) => about(nth(y, 10, 0, 2), 2, 0)],
  // (China's; Canada's has the country's name before it)
  ["国庆(?:节|假期|黄金周)?(?:那几天)?|十一(?:假期|黄金周)|golden week", (y) => [on(y, 10, 1), on(y, 10, 7)]],
  ["万圣节(?:前夜)?|hallowe'?en", (y) => [on(y, 10, 31), on(y, 10, 31)]],
  ["双十一|双11|光棍节|singles'? day", (y) => [on(y, 11, 1), on(y, 11, 11)]],
  ["双十二|双12", (y) => [on(y, 12, 12), on(y, 12, 12)]],
  ["黑(?:色星期)?五(?:那几天)?|black friday(?: weekend)?", (y) => about(blackFriday(y), 0, 3)],
  ["网络星期一|网一|cyber monday", (y) => about(blackFriday(y), -3, 3)],
  ["春天|春季|spring", (y) => [on(y, 3, 1), on(y, 5, 31)]],
  ["夏天|夏季|summer", (y) => [on(y, 6, 1), on(y, 8, 31)]],
  ["暑假|summer (?:break|holidays?|vacation)", (y) => [on(y, 7, 1), on(y, 8, 31)]],
  ["秋天|秋季|autumn|fall", (y) => [on(y, 9, 1), on(y, 11, 30)]],
  ["冬天|冬季|winter", (y) => [on(y, 12, 1), addDays(on(y + 1, 3, 1), -1)]],
];
const YEAR_ZH = "(?:(今年|去年|前年|(20\\d\\d) ?年)的?)?", BEFORE = "(?:(?:over|during|around|for|on|at|in|since) )?(?:the )?(?:(last|this|past) )?", AFTER = "(?:,? (?:of |in )?(20\\d\\d)|,? (last|this) year)?";
/** And stretches of a year by what people call them, which nothing else in the app asks for. */
const QUARTER = "一二三四1234";
/** The day, week, month or year so many of them ago. */
const ago = (n: number, unit: Unit, today: Day): When | undefined => (n > 0 && n < 100 ? unitOf(unit, n, today) : undefined);
/** B.C.'s long weekends in a year, Saturday to Monday; Easter's begins on its Friday. */
const LONG = (y: number): Span[] => [
  ...[nth(y, 2, 0, 3), addDays(nth(y, 5, 0, 4), on(y, 5, 25) <= nth(y, 5, 0, 4) ? -7 : 0), nth(y, 8, 0, 1), nth(y, 9, 0, 1), nth(y, 10, 0, 2)].map((monday): Span => [addDays(monday, -2), monday]),
  [addDays(easter(y), -2), addDays(easter(y), 1)]];
const PARTS: readonly (readonly [RegExp, (m: RegExpExecArray, today: Day) => When | undefined])[] = [
  [/^(?:(上个?|上次的?)|这个?|最近的?)?长周末|^(?:over |on |during )?(?:the |this )?(last )?long weekend(?![a-z])/, (m, t) => {
    const now = Number(t.slice(0, 4)), last = [...LONG(now), ...LONG(now - 1)].filter(([from, to]) => (m[1] || m[2] ? to : from) < t || from === t).sort(([a], [b]) => b.localeCompare(a))[0];
    return last && { from: last[0], to: last[1], named: true };
  }],
  // ("the weekend" is one of them, the latest)
  [/^(?:over |at |on |for |during )?the weekend(?![a-z])/, (_, t) => whenAt("this weekend", t)?.when],
  // 「三个月前」, "two years ago": that month, that year, that week or that day
  [/^(\d{1,2}|一|两|二|三|四|五|六|七|八|九|十|半)(?: ?个?)(天|日|周|星期|礼拜|月|年)(?:以|之)?前/, (m, t) => ago("一二三四五六七八九十".indexOf(m[1]!.replace("两", "二")) + 1 || Number(m[1]), /天|日/.test(m[2]!) ? "day" : /周|星期|礼拜/.test(m[2]!) ? "week" : m[2] === "月" ? "month" : "year", t)],
  [/^(\d{1,2}|an?|one|two|three|four|five|six|a couple of|a few) (day|week|month|year)s? ago(?![a-z])/, (m, t) => ago(["a", "one", "two", "three", "four", "five", "six"].indexOf(m[1]!.replace(/^an$/, "a").replace("a couple of", "two").replace("a few", "three")) || Number(m[1]) || 1, m[2] as Unit, t)],
  // 「半年来」, 「几个月以来」
  [/^(?:这|近|过去|最近)?(?:大?(半)年|(一)年|(?:好?几)个月)(?:以)?来/, (m, t) => ({ from: addDays(addMonths(t, m[1] ? -6 : m[2] ? -12 : -3), 1), to: t })],
  // what there was when a year or a month began: the day before it
  [/^(?:今年)?(?:年初|开年)(?:的?时候|时)?(?=我?们?(?:还|总共|一共)?有)/, (_, t) => ({ ...unitOf("day", 0, addDays(unitOf("year", 0, t).from, -1)), named: true })],
  [/^(?:这个?)?月初(?:的?时候|时)?(?=我?们?(?:还|总共|一共)?有)/, (_, t) => ({ ...unitOf("day", 0, addDays(unitOf("month", 0, t).from, -1)), named: true })],
  [/^(?:(今年|去年|前年|(20\d\d) ?年)的?)?第?([一二三四1-4])季度?(?![a-z0-9])/, (m, t) => quarter(QUARTER.indexOf(m[3]!) % 4, m[2] ? Number(m[2]) : m[1] ? Number(t.slice(0, 4)) - ["今年", "去年", "前年"].indexOf(m[1]) : undefined, t)],
  [/^(?:in |during )?(?:the )?(?:q([1-4])|(first|second|third|fourth) quarter)(?: (?:of )?(20\d\d|last year|this year))?(?![a-z0-9])/, (m, t) => quarter(m[1] ? Number(m[1]) - 1 : ["first", "second", "third", "fourth"].indexOf(m[2]!), m[3] ? (/^\d/.test(m[3]) ? Number(m[3]) : Number(t.slice(0, 4)) - Number(m[3] === "last year")) : undefined, t)],
  [/^(?:in |during )?(?:the )?(first|second) half of (?:the |this )?(?:(last) )?(?:year|(20\d\d))(?![a-z0-9])/, (m, t) => {
    const y = m[3] ? Number(m[3]) : Number(t.slice(0, 4)) - Number(m[2] === "last" || (m[1] === "second" && t.slice(5) < "07-01"));
    return m[1] === "first" ? { from: on(y, 1, 1), to: on(y, 6, 30) } : { from: on(y, 7, 1), to: on(y, 12, 31) };
  }],
  // 「昨天晚上」: a statement says the day, and not the hour
  [/^(今天|今日|昨天|昨日|前天)(?:早上|上午|中午|下午|晚上|夜里)/, (m, t) => unitOf("day", /^今/.test(m[1]!) ? 0 : /^昨/.test(m[1]!) ? 1 : 2, t)],
  [/^(?:yesterday|this) (?:morning|afternoon|evening)(?![a-z])/, (m, t) => unitOf("day", m[0].startsWith("y") ? 1 : 0, t)],
  [/^大前天/, (_, t) => unitOf("day", 3, t)],
  [/^前(?:几|两|三)天/, (_, t) => ({ from: addDays(t, -7), to: t })],
  [/^(?:my )(month|week|year)(?![a-z])/, (m, t) => unitOf(m[1] as Unit, 0, t)],
];
/** A quarter of a year: the latest that has begun, when no year is said. */
function quarter(index: number, year: number | undefined, today: Day): When | undefined {
  const now = Number(today.slice(0, 4)), y = year ?? (on(now, 3 * index + 1, 1) <= today ? now : now - 1), from = on(y, 3 * index + 1, 1);
  return from > today ? undefined : { ...unitOf("quarter", 0, from), back: (now - y) * 4 + Math.floor((Number(today.slice(5, 7)) - 1) / 3) - index };
}
const READ = FEASTS.map(([names, span]) => [new RegExp(`^${YEAR_ZH}${BEFORE}(?:${names})(?:那(?:一)?天|那几天|当天|当日|期间|的?时候|前后)?${AFTER}(?![a-z0-9])`), span] as const);

const NTH = "一二三四", NTH_EN = ["first", "second", "third", "fourth"];
/** A part of a month: 「十二月中旬」, 「上个月最后一周」, "the first two weeks of November", "late December". */
function partOfMonth(text: string, today: Day): { length: number; when: When } | undefined {
  const en = /^(?:in |during )?(?:the )?(?:(first|second|third|fourth|last) (week|two weeks|ten days|half) of |(early|mid|late)[- ])/.exec(text), lead = en?.[0].length ?? 0;
  const month = whenAt(text.slice(lead), today) ?? (/^[上中下]旬/.test(text) ? { length: 0, when: unitOf("month", 0, today) } : undefined);
  if (!month || month.when.unit !== "month") return undefined;
  const at = lead + month.length, { from, to } = month.when, day = (n: number): Day => addDays(from, n - 1), size = daysBetween(from, to) + 1;
  const made = (length: number, first: Day, last: Day): { length: number; when: When } | undefined => (first <= today ? { length, when: { from: first, to: last < to ? last : to, named: true } } : undefined);
  if (en) {
    const long = en[2] === "week" ? 7 : en[2] === "ten days" ? 10 : en[2] === "half" ? 15 : 14, n = NTH_EN.indexOf(en[1] ?? "");
    if (en[3]) return en[3] === "early" ? made(at, from, day(10)) : en[3] === "mid" ? made(at, day(11), day(20)) : made(at, day(21), to);
    return en[1] === "last" || (en[2] === "half" && n === 1) ? made(at, day(en[2] === "half" ? 16 : size - long + 1), to) : made(at, day(n * long + 1), day((n + 1) * long));
  }
  const zh = /^的?(?:([上中下])旬|(?:第([一二三四])|(最后))一?个?(?:周|星期|礼拜))/.exec(text.slice(at));
  if (!zh) return undefined;
  const end = at + zh[0].length, n = NTH.indexOf(zh[2] ?? " ");
  return zh[1] ? (zh[1] === "上" ? made(end, from, day(10)) : zh[1] === "中" ? made(end, day(11), day(20)) : made(end, day(21), to)) : zh[3] ? made(end, day(size - 6), to) : made(end, day(n * 7 + 1), day(n * 7 + 7));
}

/** The longest name of a day or a season that `text` begins with; or the week, or the day, just before or after it. */
export function feastAt(text: string, today: Day): { length: number; when: When } | undefined {
  const beside = /^(?:in |during )?(?:the )?(week|day) (before|after) /.exec(text), of = beside && feastAt(text.slice(beside[0].length), today);
  if (beside && of) {
    const n = beside[1] === "week" ? 7 : 1, { from, to } = of.when, when = beside[2] === "before" ? { from: addDays(from, -n), to: addDays(from, -1) } : { from: addDays(to, 1), to: addDays(to, n) };
    return when.from <= today ? { length: beside[0].length + of.length, when: { ...when, named: true } } : undefined;
  }
  let best: { length: number; when: When } | undefined = partOfMonth(text, today);
  for (const [pattern, span] of READ) {
    const m = pattern.exec(text);
    // ("did my rent fall")
    if (!m || m[0].length <= (best?.length ?? 0) || (m[0] === "fall" && !/^ (?:spending|season|purchases|expenses)/.test(text.slice(4)))) continue;
    const now = Number(today.slice(0, 4)), said = m[2] ?? m[4], year = said ? Number(said) : m[1] === "前年" ? now - 2 : m[1] === "去年" || m[5] === "last" ? now - 1 : m[1] || m[5] ? now : undefined;
    const has = (y: number): Span | null => { const s = span(y); return s && s[0] <= today ? s : null; };
    // (the latest that has begun; "last Christmas" is not the one that is hardly over)
    const latest = [now, now - 1, now - 2].map(has).find((s) => s && !(m[3] === "last" && daysBetween(s[1], today) < 21)) ?? null;
    // (「今年夏天」, asked in the first days of January, is the one that has been: the answer says which days)
    const found = year === undefined ? latest : has(year) ?? (m[1] === "今年" || m[5] === "this" ? latest : undefined);
    if (!found) continue;
    const [from, to] = found;
    best = { length: m[0].length, when: { from, to, named: true, ...(from === to ? { unit: "day" as const, back: daysBetween(from, today) } : {}) } };
    const by = /^的?(前|后)(一周|一个?星期|一个?礼拜|一天)/.exec(text.slice(m[0].length)), n = by && /天/.test(by[2]!) ? 1 : 7;
    if (by && (by[1] === "前" || addDays(to, 1) <= today)) best = { length: m[0].length + by[0].length, when: { named: true, ...(by[1] === "前" ? { from: addDays(from, -n), to: addDays(from, -1) } : { from: addDays(to, 1), to: addDays(to, n) }) } };
  }
  for (const [pattern, make] of PARTS) {
    const m = pattern.exec(text), when = m && m[0].length > (best?.length ?? 0) ? make(m, today) : undefined;
    if (when) best = { length: m![0].length, when };
  }
  return best;
}

/** The same time a year earlier: of a whole month that month, of one that is not over the same days of it. */
export function yearBefore(when: When, today: Day): When {
  const days = when.days && { days: when.days };
  if ((when.unit === "month" || when.unit === "quarter") && when.to < today) return { ...unitOf(when.unit, 0, addMonths(when.from, -12)), back: when.back! + (when.unit === "month" ? 12 : 4), ...days };
  return { from: addMonths(when.from, -12), to: addMonths(when.to > today ? today : when.to, -12), ...days };
}
