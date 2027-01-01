/**
 * Days and seasons by their names, for a question: 「圣诞节花了多少」, "Black Friday purchases", 「去年夏天」. Each is the
 * days people spend for it, and the answer says which days those are. With no year said it is the latest there has been.
 * A phrase is read in small letters and simplified characters, as the times in when.ts are.
 */
import { addDays, addMonths, dayNumber, daysBetween, makeDay, type Day } from "../core/dates";
import { unitOf, type When } from "./when";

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
  ["节礼日|拆礼(?:物)?日|boxing day", (y) => [on(y, 12, 26), on(y, 12, 26)]],
  ["节礼周|boxing week", (y) => [on(y, 12, 26), on(y, 12, 31)]],
  ["跨年(?:夜)?|new year'?s eve", (y) => [on(y, 12, 31), on(y + 1, 1, 1)]],
  ["元旦(?:节)?|new year'?s(?: day)?", (y) => [on(y, 1, 1), on(y, 1, 1)]],
  ["春节|过年|大年初一|农历新年|农历年|新春|(?:chinese|lunar) new year|spring festival", (y) => about(moon("year", y), 1, 6)],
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
const READ = FEASTS.map(([names, span]) => [new RegExp(`^${YEAR_ZH}${BEFORE}(?:${names})${AFTER}(?![a-z0-9])`), span] as const);

/** The longest name of a day or a season that `text` begins with. */
export function feastAt(text: string, today: Day): { length: number; when: When } | undefined {
  let best: { length: number; when: When } | undefined;
  for (const [pattern, span] of READ) {
    const m = pattern.exec(text);
    // ("did my rent fall")
    if (!m || m[0].length <= (best?.length ?? 0) || (m[0] === "fall" && !/^ (?:spending|season|purchases|expenses)/.test(text.slice(4)))) continue;
    const now = Number(today.slice(0, 4)), said = m[2] ?? m[4], year = said ? Number(said) : m[1] === "前年" ? now - 2 : m[1] === "去年" || m[5] === "last" ? now - 1 : m[1] || m[5] ? now : undefined;
    const has = (y: number): Span | null => { const s = span(y); return s && s[0] <= today ? s : null; };
    // (the latest that has begun; one that ends in the year after it began is that year's too, in its first weeks)
    const found = year === undefined ? has(now) ?? has(now - 1) : has(year);
    if (!found) continue;
    const [from, to] = found;
    best = { length: m[0].length, when: { from, to, named: true, ...(from === to ? { unit: "day" as const, back: daysBetween(from, today) } : {}) } };
  }
  return best;
}

/** The same time a year earlier: of a whole month that month, of one that is not over the same days of it. */
export function yearBefore(when: When, today: Day): When {
  const days = when.days && { days: when.days };
  if ((when.unit === "month" || when.unit === "quarter") && when.to < today) return { ...unitOf(when.unit, 0, addMonths(when.from, -12)), back: when.back! + (when.unit === "month" ? 12 : 4), ...days };
  return { from: addMonths(when.from, -12), to: addMonths(when.to > today ? today : when.to, -12), ...days };
}
