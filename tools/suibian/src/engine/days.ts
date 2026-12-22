// Which day a line names: 明天, 周六, 下周三, 25号, 12/25, Dec 25, 圣诞节, 除夕. A day is counted from
// today in Vancouver (0 today). The days people go out for have their names here too, for the time
// picker's list. (On 2026-12-22 「25号晚上」 looked for a place tonight that is called "25号".)
import { vancouverClock, vancouverDay, type Day } from "./clock";
import type { Text } from "./types";

// ---- numbers, as they're written in a line ----

export const NUMBER = "(?:\\d+|两?[零〇一二三四五六七八九十百廿卅]+|两)";

export function numberOf(word: string): number {
  if (/^\d+$/.test(word)) return Number(word);
  // 廿五 is how Hong Kong writes 二十五.
  const w = word.replace("两", "二").replace("〇", "零").replace("廿", "二十").replace("卅", "三十").replace("十十", "十");
  const digit = (s: string) => "零一二三四五六七八九".indexOf(s);
  if (w.includes("百")) {
    // 一百二 is 120, 一百零二 is 102.
    const [hundreds, rest] = w.split("百");
    return (hundreds ? digit(hundreds) : 1) * 100 + (!rest ? 0 : rest.length === 1 ? digit(rest) * 10 : numberOf(rest.replace("零", "")));
  }
  if (!w.includes("十")) return digit(w);
  const [tens, ones] = w.split("十");
  return (tens ? digit(tens) : 1) * 10 + (ones ? digit(ones) : 0);
}

// ---- the days people go out for ----

type Date2 = [month: number, day: number];
export interface Holiday extends Text {
  /** Its month and day in a year; none when we don't have it (the lunar ones, after LUNAR ends). */
  on: (year: number) => Date2 | undefined;
  /** What people type for it, besides its two names. */
  words?: string;
  /** People say the day by it ("圣诞节 18:30"); the others are only in the list of days. */
  said?: true;
  /** Restaurants here often close or change their hours for it. */
  shut?: true;
}

const dowOf = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
const fixed = (m: number, d: number) => (): Date2 => [m, d];
/** The nth of a weekday in a month: Thanksgiving is the second Monday of October. */
const nth = (m: number, dow: number, n: number) => (y: number): Date2 => [m, 1 + ((dow - dowOf(y, m, 1) + 7) % 7) + (n - 1) * 7];

/**
 * By the Chinese calendar: New Year's Day, the Dragon Boat, Qixi and Mid-Autumn festivals, as in the Hong
 * Kong Observatory's tables. A test checks them against the computer's own Chinese calendar, and that there
 * are at least two more years of them.
 */
const LUNAR: Record<number, [spring: Date2, dragon: Date2, qixi: Date2, moon: Date2]> = {
  2026: [[2, 17], [6, 19], [8, 19], [9, 25]],
  2027: [[2, 6], [6, 9], [8, 8], [9, 15]],
  2028: [[1, 26], [5, 28], [8, 26], [10, 3]],
  2029: [[2, 13], [6, 16], [8, 16], [9, 22]],
  2030: [[2, 3], [6, 5], [8, 5], [9, 12]],
  2031: [[1, 23], [6, 24], [8, 24], [10, 1]],
};
const lunar = (which: 0 | 1 | 2 | 3, days = 0) => (y: number): Date2 | undefined => {
  const at = LUNAR[y]?.[which];
  if (!at) return undefined;
  const d = new Date(Date.UTC(y, at[0] - 1, at[1] + days));
  return [d.getUTCMonth() + 1, d.getUTCDate()];
};

/** Easter Sunday (the Gregorian rule, as Butcher wrote it down). */
function easter(y: number): Date2 {
  const a = y % 19;
  const [b, c] = [Math.floor(y / 100), y % 100];
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
}

export const HOLIDAYS: Holiday[] = [
  { zh: "元旦", en: "New Year's Day", on: fixed(1, 1), words: "new years day|新年第一天|新年第一餐|新年当天", said: true, shut: true },
  { zh: "除夕", en: "Lunar New Year's Eve", on: lunar(0, -1), words: "年三十|大年三十|年夜饭|团年饭|chinese new year's eve|lunar new years eve|chinese new years eve", said: true, shut: true },
  { zh: "春节", en: "Lunar New Year", on: lunar(0), words: "大年初一|年初一|chinese new year", said: true, shut: true },
  { zh: "元宵节", en: "Lantern Festival", on: lunar(0, 14), words: "元宵", said: true },
  { zh: "情人节", en: "Valentine's Day", on: fixed(2, 14), words: "valentines day|valentine's|valentines", said: true },
  { zh: "家庭日", en: "Family Day", on: nth(2, 1, 3), shut: true },
  { zh: "妇女节", en: "Women's Day", on: fixed(3, 8), words: "三八节|女神节|womens day" },
  { zh: "复活节", en: "Easter", on: easter, shut: true },
  { zh: "母亲节", en: "Mother's Day", on: nth(5, 0, 2), words: "mothers day", said: true },
  { zh: "维多利亚日", en: "Victoria Day", on: (y) => [5, 24 - ((dowOf(y, 5, 24) + 6) % 7)], shut: true },
  { zh: "儿童节", en: "Children's Day", on: fixed(6, 1) },
  { zh: "端午节", en: "Dragon Boat Festival", on: lunar(1), words: "端午", said: true },
  { zh: "父亲节", en: "Father's Day", on: nth(6, 0, 3), words: "fathers day", said: true },
  { zh: "加拿大国庆", en: "Canada Day", on: fixed(7, 1), words: "加拿大日", shut: true },
  { zh: "七夕", en: "Qixi", on: lunar(2), said: true },
  { zh: "BC 日", en: "B.C. Day", on: nth(8, 1, 1), words: "bc day|bc日", shut: true },
  { zh: "劳动节", en: "Labour Day", on: nth(9, 1, 1), words: "labor day", shut: true },
  { zh: "中秋节", en: "Mid-Autumn Festival", on: lunar(3), words: "中秋|mid-autumn|mid autumn|moon festival", said: true },
  { zh: "国庆节", en: "China's National Day", on: fixed(10, 1), words: "国庆" },
  { zh: "感恩节", en: "Thanksgiving", on: nth(10, 1, 2), said: true, shut: true },
  { zh: "万圣节", en: "Halloween", on: fixed(10, 31), said: true },
  { zh: "平安夜", en: "Christmas Eve", on: fixed(12, 24), words: "圣诞夜|圣诞前夜|xmas eve", said: true, shut: true },
  { zh: "圣诞节", en: "Christmas Day", on: fixed(12, 25), words: "圣诞|christmas|xmas", said: true, shut: true },
  { zh: "节礼日", en: "Boxing Day", on: fixed(12, 26), shut: true },
  { zh: "跨年夜", en: "New Year's Eve", on: fixed(12, 31), words: "跨年|新年夜|new years eve|nye", said: true, shut: true },
];

/** What a day is known as, if anything: "圣诞节". */
export const holidayOn = (day: Day): Holiday | undefined => HOLIDAYS.find((h) => {
  const at = h.on(day.y);
  return at?.[0] === day.m && at[1] === day.d;
});

// ---- days in a line ----

/** A day a line names, and where in it. `sure`: 0 a date, 1 a day of the week or 明天, 2 a holiday. */
export interface DaySaid {
  start: number;
  end: number;
  /** Days from today; more than a table can be planned for is said all the same. */
  day: number;
  sure: 0 | 1 | 2;
  /** 今天 by itself: "今天圣诞节大餐" is about Christmas. 下班 and 今天订 go by any other day: "drinks after work thursday". 今晚 is tonight whatever else is said. */
  weak?: "holiday" | "any";
}

const daysTo = (y: number, m: number, d: number, today: Day) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(today.y, today.m - 1, today.d)) / 86_400_000);
const exists = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const ZH_DATE = new RegExp(`(${NUMBER})月(?:份)?(${NUMBER})(?:号|日)?`, "g");
const ZH_DAY = new RegExp(`(下个?月|这个?月|本月)?(${NUMBER})(号|日)`, "g");
const FULL_DATE = /(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/g;
const SLASH_DATE = /(\d{1,2})\/(\d{1,2})(?:\/(?:\d{4}|\d{2}))?/g;
const DOT_DATE = /(1[0-2]|[1-9])\.([1-3]\d)(?=\s*(?:$|[晚中早下上周去吃和跟约圣平跨]|的晚))/g;
const EN_DATE = new RegExp(`\\b${MONTH}\\s*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:]|\\s*(?:am|pm|people|ppl|persons?|guests|of us)\\b)`, "g");
const EN_DATE_LAST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?![a-z])`, "g");
const EN_DAY = /\b(?:the|on|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b(?!\s*(?:ave|avenue|st|street|floor)\b)/g;
/** A number and 号 that isn't a day: 3号路, 8号店, 5号桌. */
const NOT_A_DAY = /^[路线楼桌店门馆码厅院街桥球车机铺]/;

const NEAR_DAYS: [RegExp, number][] = [
  [/大后天|大后日/g, 3],
  [/后天|后日|\b(?:the )?day after (?:tomorrow|tmr|tmrw)\b/g, 2],
  [/明天|明晚|明早|明日|明儿|听日|听晚|听朝|\b(?:tomorrow|tmrw?|tmw|2moro|tomoro)\b/g, 1],
  [/今天|今晚|今日|今儿|今早|下班|\b(?:today|tonight|tonite|after work)\b/g, 0],
];
const IN_DAYS = new RegExp(`(?:过)?(${NUMBER})天(?:以后|之后|后)|\\bin (\\d{1,2}) days\\b`, "g");
const WEEKDAY_ZH = /(下+|这|本)?个?(?:周|星期|礼拜)([一二三四五六日天1-7])/g;
const WEEKEND = /(下)?个?周末|\b(next )?weekend\b/g;
const WEEKDAY_EN = /\b(next )?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/g;
/** "sun" begins names of restaurants (Sun Sui Wah): the day only before a word that goes with a day. */
const SUN_AFTER = /^\s*(?:$|[^\sa-z]|(?:at|around|night|morning|afternoon|evening|noon|brunch|breakfast|lunch|dinner|dim sum|in|for|with|or|and|near|hot|ramen|sushi|kbbq|korean)\b)/;
/** A holiday's name in the words for the weeks around it, or for a party on some other day. */
const AROUND_HOLIDAY = /^(?:假|期间|前后|以前|之前|以后|之后|前|后|季|快乐|\s*(?:break|holidays?|season|shopping|lights|market))/;
const PARTY = /^\s*(?:聚|派对|趴|party|parties)/;
const SOME_DAY = /圣诞|christmas|xmas|万圣|halloween|春节|chinese new year|lunar new year$/;
const HOLIDAY_WORDS = HOLIDAYS.flatMap((h) => [h.zh, h.en, ...(h.words ?? "").split("|")].filter(Boolean).map((w) => ({ w: w.toLowerCase().replace("b.c.", "bc"), h }))).sort((a, b) => b.w.length - a.w.length);

const weakness = (text: string, after: string): Pick<DaySaid, "weak"> | undefined =>
  /^(?:下班|after work)$/.test(text) || (/^今天$/.test(text) && /^(?:想|要|先|就)?(?:预?订|预约|定)/.test(after)) ? { weak: "any" } : /^(?:今天|今日|今儿|today)$/.test(text) ? { weak: "holiday" } : undefined;

/** Every day a line names, in its order. `line`: lower case, simplified characters. */
export function daysSaid(line: string, now: number): DaySaid[] {
  const today = vancouverDay(now);
  const { dow } = vancouverClock(now);
  const out: DaySaid[] = [];
  /** What has been read already, a day that doesn't exist too: 2月30号 isn't the 30th. */
  const read: [number, number][] = [];
  const add = (start: number, text: string, day: number | undefined, sure: DaySaid["sure"]) => {
    const end = start + text.length;
    if (read.some(([a, b]) => a < end && start < b)) return;
    read.push([start, end]);
    if (day !== undefined && day >= 0) out.push({ start, end, day, sure, ...(weakness(text, line.slice(end)) ?? {}) });
  };
  /** The next time a month's day comes round. */
  const next = (m: number, d: number) => {
    const y = daysTo(today.y, m, d, today) < 0 ? today.y + 1 : today.y;
    return exists(y, m, d) ? daysTo(y, m, d, today) : undefined;
  };
  /** A day of the month by itself: this month's while it's ahead, else the next month's. */
  const nextDay = (d: number, skip = 0) => {
    for (let k = skip || (d < today.d ? 1 : 0); k < 14; k++) {
      const x = new Date(Date.UTC(today.y, today.m - 1 + k, 1));
      if (exists(x.getUTCFullYear(), x.getUTCMonth() + 1, d)) return daysTo(x.getUTCFullYear(), x.getUTCMonth() + 1, d, today);
    }
    return undefined;
  };
  const digitBefore = (at: number) => /[\d.$/:]/.test(line[at - 1] ?? "");

  for (const m of line.matchAll(FULL_DATE)) add(m.index, m[0], exists(+m[1], +m[2], +m[3]) ? daysTo(+m[1], +m[2], +m[3], today) : undefined, 0);
  for (const m of line.matchAll(ZH_DATE)) add(m.index, m[0], next(numberOf(m[1]), numberOf(m[2])), 0);
  for (const m of line.matchAll(ZH_DAY)) {
    const d = numberOf(m[2]);
    if (d < 1 || d > 31 || NOT_A_DAY.test(line.slice(m.index + m[0].length)) || (m[3] === "日" && d < 10 && !m[1])) continue;
    add(m.index, m[0], nextDay(d, m[1]?.startsWith("下") ? 1 : 0), 0);
  }
  for (const re of [SLASH_DATE, DOT_DATE]) {
    for (const m of line.matchAll(re)) {
      const [a, b] = [+m[1], +m[2]];
      if (digitBefore(m.index) || /^\d/.test(line.slice(m.index + m[0].length)) || (a === 24 && b === 7)) continue;
      add(m.index, m[0], a <= 12 ? next(a, b) : b <= 12 ? next(b, a) : undefined, 0);
    }
  }
  for (const m of line.matchAll(EN_DATE)) add(m.index, m[0], next(MONTHS.indexOf(m[1].slice(0, 3)) + 1, +m[2]), 0);
  for (const m of line.matchAll(EN_DATE_LAST)) add(m.index, m[0], next(MONTHS.indexOf(m[2].slice(0, 3)) + 1, +m[1]), 0);
  for (const m of line.matchAll(EN_DAY)) if (+m[1] >= 1 && +m[1] <= 31) add(m.index, m[0], nextDay(+m[1]), 0);

  for (const m of line.matchAll(IN_DAYS)) add(m.index, m[0], numberOf(m[1] ?? m[2]), 1);
  for (const [re, day] of NEAR_DAYS) for (const m of line.matchAll(re)) add(m.index, m[0], day, 1);
  // 下周三 is the week after this one's, which ends on its Sunday; 下下周三 one more.
  const inWeek = (weekday: number, weeks: number) => (weeks ? ((7 - dow) % 7) + (weekday || 7) + (weeks - 1) * 7 : (weekday - dow + 7) % 7);
  for (const m of line.matchAll(WEEKDAY_ZH)) if (line[m.index - 1] !== "上") add(m.index, m[0], inWeek(/[日天]/.test(m[2]) ? 0 : numberOf(m[2]) % 7, m[1]?.startsWith("下") ? m[1].length : 0), 1);
  // The weekend is the coming Saturday, or today on Saturday or Sunday; 下周末 is a week on.
  for (const m of line.matchAll(WEEKEND)) add(m.index, m[0], (dow === 0 ? 0 : 6 - dow) + (m[1] || m[2] ? 7 : 0), 1);
  for (const m of line.matchAll(WEEKDAY_EN)) {
    if (m[2] === "sun" && !SUN_AFTER.test(line.slice(m.index + m[0].length))) continue;
    add(m.index, m[0], inWeek(["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[2].slice(0, 3)), m[1] ? 1 : 0), 1);
  }

  for (const { w, h } of HOLIDAY_WORDS) {
    for (let at = line.indexOf(w); at !== -1; at = line.indexOf(w, at + 1)) {
      const after = line.slice(at + w.length);
      if (/[a-z]/.test(w[0]) && (/[a-z0-9]/.test(line[at - 1] ?? "") || /^[a-z0-9]/.test(after))) continue;
      if (AROUND_HOLIDAY.test(after) || (SOME_DAY.test(w) && PARTY.test(after))) continue;
      const [a, b] = [h.on(today.y), h.on(today.y + 1)];
      const here = a && daysTo(today.y, a[0], a[1], today);
      add(at, w, here !== undefined && here >= 0 ? here : b && daysTo(today.y + 1, b[0], b[1], today), 2);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** The day a line means: a date it names, else a day (明天, 周六), else a holiday; the first of several. */
export function dayOf(said: DaySaid[]): number | undefined {
  const [date, near, holiday] = ([0, 1, 2] as const).map((sure) => said.find((x) => x.sure === sure && x.weak !== "any"));
  return (date ?? (near?.weak ? (holiday ?? near) : near) ?? holiday ?? said[0])?.day;
}
