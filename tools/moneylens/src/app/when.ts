/**
 * The times a question or a search can name, in Chinese and in English: a day, a week, a month, a quarter, a year,
 * "the last 30 days", "from October to December", "since June", weekends. The caller owns the calendar day; there is
 * no clock here. A phrase is read in small letters and simplified characters (ask.ts turns a question into both).
 */
import { addDays, addMonths, dayNumber, daysBetween, makeDay, monthOf, type Day } from "../core/dates";

export type Unit = "day" | "week" | "month" | "quarter" | "year";
export type When = {
  from: Day;
  to: Day;
  /** One whole unit of the calendar; `back`: 0 the one today is in, 1 the one before it, and so on. */
  unit?: Unit;
  back?: number;
  /** Only Saturdays and Sundays, or only the days between them, of whatever time is asked about. */
  days?: "weekend" | "weekday";
  /** Said by the name of a day or a season (feasts.ts): which days those are is to be told. */
  named?: true;
};

/** The first and the last day there is, for "at weekends" with no time said. */
const EVER = { from: "1900-01-01", to: "2199-12-31" } as const;
const MONTHS = "january february march april may june july august september october november december".split(" ");
/** A month's name, or its first three letters ("sept" too), as part of a pattern. */
const MONTH = `(?:${MONTHS.map((m) => (m.length > 3 ? `${m.slice(0, 3)}(?:${m.slice(3)}${m === "september" ? "|t" : ""})?` : m)).join("|")})`;
const monthNumber = (name: string): number => MONTHS.findIndex((m) => m.startsWith(name.slice(0, 3))) + 1;

const DIGITS = "一二三四五六七八九";
const WORDS: Record<string, number> = { a: 1, one: 1, two: 2, couple: 2, few: 3, several: 3, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirty: 30, sixty: 60, ninety: 90 };
/** A small whole number, in figures, in Chinese (to ninety-nine) or in an English word; NaN for anything else. */
export function numberOf(text: string): number {
  if (/^\d+$/.test(text)) return Number(text);
  if (text in WORDS) return WORDS[text]!;
  const m = /^([一二三四五六七八九])?(十)?([一二三四五六七八九])?$/.exec(text.replace(/[两俩]/g, "二").replace("仨", "三"));
  if (!m || !text || (m[1] && m[3] && !m[2])) return NaN;
  const digit = (s?: string): number => (s ? DIGITS.indexOf(s) + 1 : 0);
  return m[2] ? (m[1] ? digit(m[1]) : 1) * 10 + digit(m[3]) : digit(m[1] ?? m[3]);
}
export const NUMBER = "\\d{1,3}|[一二两三四五六七八九十]{1,3}";
const EN_NUMBER = `\\d{1,3}|${Object.keys(WORDS).join("|")}`;

/** The unit that a day is in, or one `back` of it. */
export function unitOf(unit: Unit, back: number, day: Day): When {
  if (unit === "day") return { from: addDays(day, -back), to: addDays(day, -back), unit, back };
  if (unit === "week") {
    // (weeks begin on Monday; 1970-01-01 was a Thursday)
    const monday = addDays(day, -(((dayNumber(day) + 3) % 7) + 7) % 7 - 7 * back);
    return { from: monday, to: addDays(monday, 6), unit, back };
  }
  const month = Number(day.slice(5, 7)), size = unit === "month" ? 1 : unit === "quarter" ? 3 : 12;
  const first = unit === "month" ? month : unit === "quarter" ? month - ((month - 1) % 3) : 1;
  const from = addMonths(makeDay(Number(day.slice(0, 4)), first, 1)!, -size * back);
  return { from, to: addDays(addMonths(from, size), -1), unit, back };
}

/** The same stretch of time just before this one: the month before a month, the 30 days before the last 30. */
export function before(when: When): When {
  const days = when.days && { days: when.days };
  if (when.unit) return { ...unitOf(when.unit, 1, when.from), back: when.back! + 1, ...days };
  const length = daysBetween(when.from, when.to) + 1;
  return { from: addDays(when.from, -length), to: addDays(when.from, -1), ...days };
}

const isWeekend = (day: Day): boolean => (((dayNumber(day) + 3) % 7) + 7) % 7 > 4;
/** Whether a day is in it. */
export const covers = (when: When, day: Day): boolean =>
  day >= when.from && day <= when.to && (when.days === undefined || isWeekend(day) === (when.days === "weekend"));

/** A whole month by its number: the latest one there has been, when no year is said. */
function monthAt(month: number, year: number | undefined, today: Day): When | undefined {
  const from = month >= 1 && month <= 12 ? makeDay(year ?? Number(today.slice(0, 4)) - Number(month > Number(today.slice(5, 7))), month, 1) : null;
  if (!from) return undefined;
  const back = (Number(today.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - month;
  return { ...unitOf("month", 0, from), back };
}
/** One day of a month: the latest one there has been, when no year is said. */
function dayAt(month: number, day: number, year: number | undefined, today: Day): When | undefined {
  const now = Number(today.slice(0, 4));
  const at = makeDay(year ?? now, month, day), on = at && (year !== undefined || at <= today) ? at : makeDay(year ?? now - 1, month, day);
  return on ? { from: on, to: on, unit: "day", back: daysBetween(on, today) } : undefined;
}
const wholeYear = (year: number, today: Day): When => ({ from: `${year}-01-01`, to: `${year}-12-31`, unit: "year", back: Number(today.slice(0, 4)) - year });
/** The last `n` of something, today among them. */
function lastly(n: number, unit: string, today: Day): When | undefined {
  if (!(n > 0)) return undefined;
  const days = unit === "day" ? n : unit === "week" ? n * 7 : null;
  if (days !== null) return { from: addDays(today, 1 - days), to: today };
  return { from: addDays(addMonths(today, unit === "year" ? -12 * n : -n), 1), to: today };
}
const unitZh = (s: string): string => (/天|日/.test(s) ? "day" : /周|星期|礼拜/.test(s) ? "week" : /年/.test(s) ? "year" : "month");
/** The latest Saturday and Sunday there have been, or the ones before them. */
function weekendOf(back: number, today: Day): When {
  const { from } = unitOf("week", isWeekend(today) ? back : back + 1, today);
  return { from: addDays(from, 5), to: addDays(from, 6) };
}
const WEEKDAYS = "monday tuesday wednesday thursday friday saturday sunday".split(" ");
/** A day of the week: the latest there has been, or last week's. */
function weekdayOf(index: number, last: boolean, today: Day): When | undefined {
  if (index < 0) return undefined;
  let day = addDays(unitOf("week", last ? 1 : 0, today).from, index);
  if (day > today) day = addDays(day, -7);
  return { from: day, to: day, unit: "day", back: daysBetween(day, today) };
}
const until = (when: When | undefined, today: Day): When | undefined => (when && when.from <= today ? { from: when.from, to: today } : undefined);

type Make = (m: RegExpExecArray, today: Day) => When | undefined;
type Phrase = [RegExp, Make];
/** A year before its month, in figures or by where it stands to this one: 「2025 年」, 「去年」. */
const YEAR_ZH = "(?:(\\d{4} ?年|[今去前上旧本]年) ?的? ?)?";
/** And after its month: "2025", "last year". */
const YEAR_EN = "(?:,? (\\d{4}|(?:of )?(?:last|this) year|(?:of )?(?:the )?year before last))?";
const year = (s: string | undefined, today: Day): number | undefined => {
  if (!s) return undefined;
  const now = Number(today.slice(0, 4));
  return /\d{4}/.test(s) ? Number(/\d{4}/.exec(s)![0]) : /前|before last/.test(s) ? now - 2 : /[去上旧]|last/.test(s) ? now - 1 : now;
};
/** "Last March", 「this March」: the latest there has been; the one that is on is never the last. */
function monthSaid(month: number, last: boolean, today: Day): When | undefined {
  const at = monthAt(month, undefined, today);
  return at && last && at.back === 0 ? monthAt(month, Number(today.slice(0, 4)) - 1, today) : at;
}
// (the longest that matches is taken, so the order in these lists says nothing)
/** A month, a day or a year by its number or its name. */
const NAMED: Phrase[] = [
  [new RegExp(`^${YEAR_ZH}(\\d{1,2}) ?月份?`), (m, t) => monthAt(Number(m[2]), year(m[1], t), t)],
  [new RegExp(`^${YEAR_ZH}(十[一二]?|[一二三四五六七八九])月份?`), (m, t) => monthAt(numberOf(m[2]!), year(m[1], t), t)],
  [new RegExp(`^(${MONTH})${YEAR_EN}`), (m, t) => monthAt(monthNumber(m[1]!), year(m[2], t), t)],
  [new RegExp(`^(last|this|previous) (${MONTH})`), (m, t) => monthSaid(monthNumber(m[2]!), m[1] !== "this", t)],
  [new RegExp(`^${YEAR_ZH}(\\d{1,2}) ?月 ?(\\d{1,2}) ?[日号]`), (m, t) => dayAt(Number(m[2]), Number(m[3]), year(m[1], t), t)],
  [new RegExp(`^(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?${YEAR_EN}(?!\\d)`), (m, t) => dayAt(monthNumber(m[1]!), Number(m[2]), year(m[3], t), t)],
  [new RegExp(`^(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTH})${YEAR_EN}(?!\\d)`), (m, t) => dayAt(monthNumber(m[2]!), Number(m[1]), year(m[3], t), t)],
  [/^(\d{4}) ?年/, (m, t) => wholeYear(Number(m[1]), t)],
];
const PHRASES: Phrase[] = [
  ...NAMED,
  [/^(?:今天|今日|今晚|today|tonight)/, (_, t) => unitOf("day", 0, t)],
  [/^(?:昨天|昨日|昨晚|琴日|寻日|yesterday|last night)/, (_, t) => unitOf("day", 1, t)],
  [/^(?:前天|前日|(?:the )?day before yesterday)/, (_, t) => unitOf("day", 2, t)],
  [/^(?:(?:这|本|这个|今个)(?:周|星期|礼拜)|this week|(?:the )?week so far)/, (_, t) => unitOf("week", 0, t)],
  [/^(?:上个?(?:周|星期|礼拜)|(?:the )?(?:last|previous) week)/, (_, t) => unitOf("week", 1, t)],
  [/^(?:上上个?(?:周|星期|礼拜)|(?:the )?week before last)/, (_, t) => unitOf("week", 2, t)],
  [/^(?:这个?月|本月|当月|今个?月|this month|(?:the )?month (?:so far|to date))/, (_, t) => unitOf("month", 0, t)],
  [/^(?:上个?月|(?:the )?(?:last|previous) month)/, (_, t) => unitOf("month", 1, t)],
  [/^(?:上上个?月|前个月|(?:the )?month before last)/, (_, t) => unitOf("month", 2, t)],
  [/^(?:(?:这个?|本)季度|this quarter)/, (_, t) => unitOf("quarter", 0, t)],
  [/^(?:上个?季度|(?:the )?(?:last|previous) quarter)/, (_, t) => unitOf("quarter", 1, t)],
  [/^(?:今年(?:以来|到现在|至今)?|本年|年初(?:以来|到现在|至今)|this year(?: so far)?|(?:the )?year (?:so far|to date)|ytd)/, (_, t) => unitOf("year", 0, t)],
  [/^(?:去年|上年|旧年|(?:the )?(?:last|previous) year)/, (_, t) => unitOf("year", 1, t)],
  [/^(?:前年|(?:the )?year before last)/, (_, t) => unitOf("year", 2, t)],
  [/^(今年|去年|前年)?的?([上下])半年/, (m, t) => {
    const y = Number(t.slice(0, 4)), late = m[2] === "下", at = m[1] ? y - ["今年", "去年", "前年"].indexOf(m[1]) : late && t < `${y}-07-01` ? y - 1 : y;
    return late ? { from: `${at}-07-01`, to: `${at}-12-31` } : { from: `${at}-01-01`, to: `${at}-06-30` };
  }],
  // the last so many
  [new RegExp(`^(?:最近|近|过去|这|前)的? ?(${NUMBER}) ?个?(?:多)?(天|日|周|星期|礼拜|月|年)(?:以?[内来里])?`), (m, t) => lastly(numberOf(m[1]!), unitZh(m[2]!), t)],
  [/^(?:最近|近|过去|这)的?几(天|日|周|个?星期|个?礼拜)(?:以?[内来里])?/, (m, t) => lastly(unitZh(m[1]!) === "day" ? 7 : 3, unitZh(m[1]!), t)],
  [/^(?:最近|近|过去)的?几个?月(?:以?[内来里])?/, (_, t) => lastly(3, "month", t)],
  [/^(?:最近|近|过去|这)的?半个月/, (_, t) => lastly(15, "day", t)],
  [/^(?:最近|近|过去|这)的?(?:半年|大半年)/, (_, t) => lastly(6, "month", t)],
  [/^(?:最近|近来|近期|近日|这阵子|这段时间|这段日子|recently|lately|these days)/, (_, t) => lastly(30, "day", t)],
  [new RegExp(`^(?:(?:the |over the |in the |during the )?(?:last|past|previous) )(?:(${EN_NUMBER})(?: of)? )(day|week|month|year)s?`), (m, t) => lastly(numberOf(m[1]!), m[2]!, t)],
  [/^(?:the |over the |in the |during the )?past (day|week|month|year)/, (m, t) => lastly(m[1] === "day" ? 2 : 1, m[1]!, t)],
  // (a year by its number alone could be an amount)
  [/^(?:in|during|for|throughout) (20\d{2})(?!\d)/, (m, t) => wholeYear(Number(m[1]), t)],
  [/^(\d{1,2}) ?[号日]|^(?:on )?the (\d{1,2})(?:st|nd|rd|th)/, (m, t) => {
    const day = Number(m[1] ?? m[2]), now = dayAt(Number(t.slice(5, 7)), day, Number(t.slice(0, 4)), t);
    if (now && now.from <= t) return now;
    const past = addMonths(`${monthOf(t)}-01`, -1);
    return dayAt(Number(past.slice(5, 7)), day, Number(past.slice(0, 4)), t);
  }],
  // since a month
  [new RegExp(`^(?:[从自] ?)?${YEAR_ZH}(\\d{1,2}) ?月份?(?:以来|开始|至今|到现在|到今天)`), (m, t) => until(monthAt(Number(m[2]), year(m[1], t), t), t)],
  [new RegExp(`^since (${MONTH})${YEAR_EN}`), (m, t) => until(monthAt(monthNumber(m[1]!), year(m[2], t), t), t)],
  [/^since (?:the )?(?:last|previous) (month|year|week)/, (m, t) => until(unitOf(m[1] as Unit, 1, t), t)],
  // days of the week
  [/^(?:这个?周末|this weekend)/, (_, t) => weekendOf(0, t)],
  [/^(?:上个?周末|(?:the )?last weekend)/, (_, t) => weekendOf(isWeekend(t) ? 1 : 0, t)],
  [/^(?:周末|双休日|礼拜六日|(?:on |at |over )?(?:the )?weekends?)/, () => ({ ...EVER, days: "weekend" })],
  [/^(?:工作日|平日|周一到周五|(?:on )?(?:week ?days?|work ?days?))/, () => ({ ...EVER, days: "weekday" })],
  [/^(上个?|这个?|本)?(?:周|星期|礼拜)([一二三四五六日天])/, (m, t) => weekdayOf("一二三四五六日".indexOf(m[2]!.replace("天", "日")), /^上/.test(m[1] ?? ""), t)],
  [new RegExp(`^(?:on )?(last |this )?(${WEEKDAYS.join("|")})`), (m, t) => weekdayOf(WEEKDAYS.indexOf(m[2]!), m[1] === "last ", t)],
];

type Hit = { length: number; when: When };
/** The longest of some phrases that `text` begins with. Never the first part of a longer English word. */
function longest(phrases: readonly Phrase[], text: string, today: Day): Hit | undefined {
  let best: Hit | undefined;
  for (const [pattern, make] of phrases) {
    const m = pattern.exec(text), length = m?.[0].length ?? 0;
    if (!m || length <= (best?.length ?? 0) || (/[a-z0-9]/.test(text[length - 1]!) && /[a-z0-9]/.test(text[length] ?? ""))) continue;
    const when = make(m, today);
    if (when) best = { length, when };
  }
  return best;
}

/** From one named day, month or year to another, or to today: "10月到12月", "from November 22 to December 5", 「12月1号到15号」. */
function spanAt(text: string, today: Day): Hit | undefined {
  const start = /^(?:[从自] ?|from |between )?/.exec(text)![0], a = longest(NAMED, text.slice(start.length), today);
  if (!a) return undefined;
  const at = start.length + a.length, join = /^ ?(?:到|至|[-–~]|to\b|through\b|until\b|till\b|and\b) ?/.exec(text.slice(at))?.[0];
  if (!join || (/and/.test(join) && start !== "between ")) return undefined;
  const tail = text.slice(at + join.length), said = text.slice(start.length, at), end = (length: number): number => at + join.length + length;
  const now = /^(?:今天|现在|目前|today|now)(?![a-z])/.exec(tail);
  if (now) return a.when.from <= today ? { length: end(now[0].length), when: { from: a.when.from, to: today } } : undefined;
  // a day said by itself is one of the month that it began in
  const day = a.when.unit === "day" ? /^(\d{1,2})(?: ?[日号]|(?:st|nd|rd|th)?(?![\d月]| ?月|[-/.]\d))/.exec(tail) : null;
  if (day) {
    const to = makeDay(Number(a.when.from.slice(0, 4)), Number(a.when.from.slice(5, 7)), Number(day[1]));
    if (to && to >= a.when.from) return { length: end(day[0].length), when: { from: a.when.from, to } };
  }
  const b = longest(NAMED, tail, today);
  if (!b) return undefined;
  const dated = (s: string): boolean => /\d{4}|[今去前上旧本]年|year/.test(s);
  let { from } = a.when, { to } = b.when;
  // with no year said, the later one is the latest there has been, and the earlier one the last before it
  if (from > to && !dated(said)) from = addMonths(from, -12);
  // with only the first one's, the later one is the next after it
  else if (dated(said) && !dated(tail.slice(0, b.length))) while (addMonths(to, -12) >= from) to = b.when.unit === "month" ? addDays(addMonths(`${monthOf(to)}-01`, -11), -1) : addMonths(to, -12);
  return from <= to ? { length: end(b.length), when: { from, to } } : undefined;
}

/** The longest phrase of time that `text` begins with. */
export function whenAt(text: string, today: Day): Hit | undefined {
  const one = longest(PHRASES, text, today), span = spanAt(text, today);
  return span && span.length > (one?.length ?? 0) ? span : one;
}

const LEAD = "(?:(?:at|by|on|until|till|before) )?(?:the )?(?:very )?";
const lastOf = (unit: "month" | "year", back: number, today: Day): Day => unitOf(unit, back, today).to;
const backOf = (said: string | undefined): number => (!said || /^(?:这|本|当|今|this|current)/.test(said) ? 0 : /^上上|^前/.test(said) ? 2 : /^(?:上|去|last)/.test(said) ? 1 : -1);
/** The end of a month by its number: with no year said, the one nearest to today. */
function endIn(month: number, year: number | undefined, today: Day): Day | undefined {
  const at = monthAt(month, year, today)?.to;
  if (!at || year !== undefined) return at;
  const next = unitOf("month", 0, addMonths(`${monthOf(at)}-01`, 12)).to;
  return daysBetween(today, next) < Math.abs(daysBetween(at, today)) ? next : at;
}
const ENDS: [RegExp, (m: RegExpExecArray, today: Day) => Day | undefined][] = [
  [/^(上上|前|上|这|本|当|下)?(?:一?个)?月的?[底末]/, (m, t) => lastOf("month", backOf(m[1]), t)],
  [new RegExp(`^${YEAR_ZH}(\\d{1,2}) ?月份?的?[底末]`), (m, t) => endIn(Number(m[2]), year(m[1], t), t)],
  [new RegExp(`^${YEAR_ZH}(十[一二]?|[一二三四五六七八九])月份?的?[底末]`), (m, t) => endIn(numberOf(m[2]!), year(m[1], t), t)],
  [/^([今去前明])?年[底末]/, (m, t) => lastOf("year", backOf(m[1]), t)],
  [new RegExp(`^${LEAD}end of (?:the )?(?:(last|this|next|current) )?(month|year)`), (m, t) => lastOf(m[2] as "month" | "year", backOf(m[1]), t)],
  [new RegExp(`^${LEAD}end of (${MONTH})${YEAR_EN}`), (m, t) => endIn(monthNumber(m[1]!), year(m[2], t), t)],
  [new RegExp(`^${LEAD}(?:(last|this|next) )?(month|year)[- ]?end`), (m, t) => lastOf(m[2] as "month" | "year", backOf(m[1]), t)],
];
/** The last day of a month or a year that is said by its end: 「上个月底」, "the end of November", 「年底」. */
export function endAt(text: string, today: Day): { length: number; day: Day } | undefined {
  let best: { length: number; day: Day } | undefined;
  for (const [pattern, make] of ENDS) {
    const m = pattern.exec(text), day = m && m[0].length > (best?.length ?? 0) ? make(m, today) : undefined;
    if (day) best = { length: m![0].length, day };
  }
  return best;
}
/** A day said without its year is the latest there has been. This is the next one, for what is still to come: "the 15th", 「1 月 5 号」, "Friday". */
export function nextDay(text: string, day: Day, today: Day): Day {
  if (day >= today || /\d{4}|[昨前上去旧]|yesterday|last/.test(text)) return day;
  if (/周|星期|礼拜|[a-z]day/.test(text)) return addDays(day, 7);
  return addMonths(day, /月|\b(?!the\b)[a-z]{3,}/.test(text) ? 12 : 1);
}

/** What a phrase of time means, when all of it is one. */
export function whenOf(text: string, today: Day): When | undefined {
  const hit = whenAt(text, today);
  return hit?.length === text.length ? hit.when : undefined;
}

/** A stretch of time as a search can carry it, for words that a search box would not read by itself ("前一个月"). */
export const written = (when: When): string => `${when.from}..${when.to}${when.days ? `:${when.days}` : ""}`;
export function readWritten(text: string): When | undefined {
  const m = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})(?::(weekend|weekday))?$/.exec(text);
  return m ? { from: m[1]!, to: m[2]!, ...(m[3] ? { days: m[3] as "weekend" | "weekday" } : {}) } : undefined;
}
