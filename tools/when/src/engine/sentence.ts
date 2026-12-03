// 一句话填: what a sentence like "周末都行，工作日晚上可以，周三不行" says about a gathering's slots.
// It reads days (周三, 周一三五, 工作日, 周末, 下周五, 明天, 12月5号, 5号到8号), parts of the day (晚上,
// 白天, 8点以后) and how (有空, 可以调, 不行), in Chinese or English. A clause that says how covers
// what came before it in that clause; one that doesn't is "free" unless the next says otherwise;
// later clauses win where they overlap. "除了…" and "…除外" take slots out, "只有…" starts from
// nothing. Rules, not a model: the same words always mean the same thing, and the page says back
// what was understood before anything is filled in.
import { dateLabel, PART_HOURS, partHeading, partRange, partsOf, slotKey, weekdayLabel } from "./slots";
import { addDays, weekday } from "./time";
import type { Answer, Answers, Day, Grain, Lang, Part, SlotKey, Times } from "./types";

/** What the reading needs to know: the days asked about, how, and today (for 明天 and 下周). */
export type SentenceContext = { days: readonly Day[]; grain: Grain; today: Day };
/** Minutes from midnight: from, up to (not including). */
type Window = readonly [number, number];
type Said = "yes" | "maybe" | "no";
/** Days and parts said together ("周六下午"); no days: every day; no parts: the whole day (all but 凌晨). */
type Seg = { days: Day[] | null; parts: Part[]; windows: Window[] };
/** One thing understood: these slots, answered so, but for the ones after 除了. */
export type Heard = { said: Said; segs: Seg[]; except: Seg[] };
export type Reading = { heard: Heard[]; only: boolean };

type Tok =
  /** `weekdays` and `week` (its Monday, or null for every week) when said as weekdays, for 这周五或周六 */
  | { k: "days"; days: Day[]; part?: Part; weekdays?: number[]; week?: Day | null }
  | { k: "parts"; parts: Part[] }
  | { k: "window"; window: Window }
  | { k: "said"; said: Said }
  | { k: "all"; strong: boolean }
  | { k: "except" }
  | { k: "exceptAfter" }
  | { k: "only" }
  | { k: "sep" };

// ---------- words ----------

const SIMPLIFIED: Record<string, string> = {
  週: "周",
  點: "点",
  後: "后",
  個: "个",
  沒: "没",
  時: "时",
  號: "号",
  開: "开",
  調: "调",
  題: "题",
  這: "这",
  還: "还",
  禮: "礼",
  間: "间",
  來: "来",
  說: "说",
  説: "说",
};
const CN_DIGIT: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const NUM = "(\\d{1,2}|[一二两三四五六七八九十]{1,3})";
/** "12", "十二", "二十五", "三": a number up to 31; null for anything else. */
function num(text: string): number | null {
  if (/^\d+$/.test(text)) return Number(text);
  const tens = /^([一二两三四五六七八九])?十([一二三四五六七八九])?$/.exec(text);
  if (tens) return (tens[1] ? CN_DIGIT[tens[1]] : 1) * 10 + (tens[2] ? CN_DIGIT[tens[2]] : 0);
  return text.length === 1 && text in CN_DIGIT ? CN_DIGIT[text] : null;
}
/** 一 to 六 and 日 / 天 / 七: Monday to Saturday, and Sunday (0). */
const zhWeekday = (char: string): number => ("日天七7".includes(char) ? 0 : (num(char) ?? Number(char)) % 7);
const EN_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const EN_DAY = "(mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)";
const enWeekday = (word: string): number => EN_DAYS.indexOf(word.slice(0, 3));
const EN_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Monday of the week a day is in (weeks start on Monday, as Chinese calendars do). */
const mondayOf = (day: Day): Day => addDays(day, -((weekday(day) + 6) % 7));
/** Weekdays from one to another, Monday first: 周五到周日 is 5, 6, 0. */
function weekdayRun(from: number, to: number): number[] {
  const [a, b] = [(from + 6) % 7, (to + 6) % 7];
  const out: number[] = [];
  for (let i = a; i !== (b + 1) % 7; i = (i + 1) % 7) out.push((i + 1) % 7);
  return out.length ? out : [from];
}

// ---------- reading the words ----------

type Matcher = { re: RegExp; make: (m: RegExpExecArray, ctx: SentenceContext) => Tok | null };
const words = (list: string) =>
  list
    .split("|")
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()[\]\\]/g, "\\$&"))
    .join("|");
const how = (list: string, s: Said): Matcher => ({ re: new RegExp(`(?:${words(list)})`, "y"), make: () => ({ k: "said", said: s }) });

/** The days of this gathering within a week, by weekday; a week given as the Monday it starts on, or none for every week. */
function inWeek(ctx: SentenceContext, weekdays: readonly number[], monday: Day | null): Day[] {
  return ctx.days.filter((day) => weekdays.includes(weekday(day)) && (monday === null || mondayOf(day) === monday));
}
/** 这 / 本 / this: this week; 下 / next: the one after; 下下: the one after that. */
function weekOf(prefix: string | undefined, ctx: SentenceContext): Day | null {
  if (!prefix) return null;
  const ahead = /下下/.test(prefix) ? 2 : /下|next/.test(prefix) ? 1 : 0;
  return addDays(mondayOf(ctx.today), ahead * 7);
}
/** The day of this gathering with this month (or any) and date, the first one. */
function dated(ctx: SentenceContext, month: number | null, date: number): Day | null {
  return ctx.days.find((day) => Number(day.slice(8, 10)) === date && (month === null || Number(day.slice(5, 7)) === month)) ?? null;
}
/** Every day of the gathering from one to another, both kept. */
const between = (ctx: SentenceContext, from: Day, to: Day): Day[] => ctx.days.filter((day) => day >= (from < to ? from : to) && day <= (from < to ? to : from));

/** A clock time to minutes from midnight. Without 上午 or 下午, 1 to 11 o'clock "after" means the afternoon or evening. */
function minutesOf(hour: number, minute: number, qualifier: string | undefined, bare: "pm" | "am"): number | null {
  if (hour > 24 || minute > 59) return null;
  let h = hour;
  const q = qualifier ?? "";
  if (/下午|晚上|傍晚|晚|pm|p\.m\./.test(q)) h = h < 12 ? h + 12 : h;
  else if (/中午/.test(q)) h = h <= 3 ? h + 12 : h;
  else if (/凌晨|早上|上午|早|am|a\.m\./.test(q)) h = h === 12 ? 0 : h;
  else if (h >= 1 && h <= 11 && (bare === "pm" || h <= 6)) h += 12;
  return Math.min(24 * 60, h * 60 + minute);
}
const minute = (half: string | undefined, mins: string | undefined) => (half === "半" ? 30 : mins ? Number(mins) : 0);
/** "Before 10" starts at 6:00: nobody saying it means the small hours (凌晨 is said by name). */
const EARLY = 6 * 60;

const MATCHERS: Matcher[] = [
  // where one thing said ends: a stop, a comma, "but"
  { re: /[,。;!?\n；！？]|\.(?!\d)|但是|但|不过|可是|然后|另外|此外|而且|还有|\bbut\b|\bhowever\b|\balso\b|\bplus\b/y, make: () => ({ k: "sep" }) },
  { re: /除了|除去|除开|除|except for|except|other than|apart from/y, make: () => ({ k: "except" }) },
  { re: /除外|以外|之外/y, make: () => ({ k: "exceptAfter" }) },
  { re: /只有|只能|只|仅仅|仅|唯独|\bonly\b|\bjust\b/y, make: () => ({ k: "only" }) },
  // how: not free, could move things, free (the longest words win: 不行 before 行, 可以调 before 可以)
  how(
    "不行|不可以|不能来|不能去|不能|不太行|不太方便|来不了|去不了|没空|没有空|没时间|没有时间|不方便|不来|不去|不ok|不好|有事|有安排|有约|在忙|忙|上班|加班|出差|不在|no|not|can't|cant|cannot|can not|won't|unavailable|busy|nope|out of town|away",
    "no",
  ),
  how(
    "可以调|能调|可调|调一调|调一下|可能|也许|或许|大概|估计|看情况|不一定|说不定|勉强|尽量|争取|待定|再说|maybe|might|possibly|perhaps|probably|if needed|if need be|if necessary|tentatively|tentative|could",
    "maybe",
  ),
  how("有空|有时间|可以|都行|行|没问题|方便|能来|能去|能|来|去|ok|okay|好|空着|空|闲|free|available|works|work|good|fine|can|yes|open", "yes"),
  { re: /随时|任何时候|什么时候都|啥时候都|哪天都|哪天|anytime|any time|whenever|any day/y, make: () => ({ k: "all", strong: true }) },
  { re: /全都|全部|都|全|\ball\b|everything/y, make: () => ({ k: "all", strong: false }) },
  { re: /每天|天天|每一天|every ?day|daily|all week/y, make: (_, ctx) => ({ k: "days", days: [...ctx.days] }) },
  // days
  { re: /工作日|平日|平时|上班日|周中|weekdays?|work ?days?/y, make: (_, ctx) => ({ k: "days", days: inWeek(ctx, [1, 2, 3, 4, 5], null) }) },
  { re: /(这个|这|本|下下个|下下|下个|下)?周末|(this |next |coming )?weekends?/y, make: (m, ctx) => ({ k: "days", days: inWeek(ctx, [6, 0], weekOf(m[1] ?? m[2]?.trim(), ctx)) }) },
  {
    // 周三, 下周五, 周一三五 (but 周一三点 is Monday at three), 周1、3, 周一到周五
    re: /(这个|这|本|下下个|下下|下个|下)?(?:周|星期|礼拜)((?:[一二三四五六日天七]|[1-7](?!\d))(?:[、，,和跟及与/](?:[一二三四五六日天七]|[1-7](?!\d))|[一二三四五六日天七](?![点时:号]))*)(?:(?:到|至|~|-|—)(?:周|星期|礼拜)?([一二三四五六日天七1-7])(?![点时:号\d]))?/y,
    make: (m, ctx) => {
      const listed = [...m[2].replace(/[^一二三四五六日天七1-7]/g, "")].map(zhWeekday);
      const run = m[3] ? weekdayRun(listed[listed.length - 1], zhWeekday(m[3])) : [];
      const [weekdays, week] = [[...listed, ...run], weekOf(m[1], ctx)];
      return { k: "days", days: inWeek(ctx, weekdays, week), weekdays, week };
    },
  },
  {
    re: /(这个|这|本|下下个|下下|下个|下)(?:周|星期|礼拜)(?![一二三四五六日天七1-7末])|(this|next) week(?!end)/y,
    make: (m, ctx) => ({ k: "days", days: inWeek(ctx, [0, 1, 2, 3, 4, 5, 6], weekOf(m[1] ?? m[2], ctx)) }),
  },
  {
    re: new RegExp(`(this |next |coming )?${EN_DAY}s?(?:\\s*(?:-|–|to|through|thru)\\s*${EN_DAY}s?)?\\b`, "y"),
    make: (m, ctx) => {
      const from = enWeekday(m[2]);
      const [weekdays, week] = [m[3] ? weekdayRun(from, enWeekday(m[3])) : [from], weekOf(m[1]?.trim(), ctx)];
      return { k: "days", days: inWeek(ctx, weekdays, week), weekdays, week };
    },
  },
  {
    re: /大后天|后天|明天|明日|明早|明晚|今天|今日|今晚|今早|day after tomorrow|tomorrow night|tonight|tomorrow|today/y,
    make: (m, ctx) => {
      const w = m[0];
      const ahead = /大后天/.test(w) ? 3 : /后天|day after/.test(w) ? 2 : /明|tomorrow/.test(w) ? 1 : 0;
      const day = addDays(ctx.today, ahead);
      const part: Part | undefined = /晚|night/.test(w) ? "eve" : /早/.test(w) ? "morning" : undefined;
      return { k: "days", days: ctx.days.includes(day) ? [day] : [], part };
    },
  },
  {
    // 12月5号, 12月5号到8号, 5号到12月8号, 5号到8号, 5到8号, 5号, 20号前, 10号以后
    re: new RegExp(`(?:${NUM}月)?${NUM}(号|日)?(?:(?:到|至|~|-|—)(?:${NUM}月)?${NUM}(?:号|日)|(以前|之前|前|以后|之后|往后|后|起))?`, "y"),
    make: (m, ctx) => {
      const [month, date, mark, month2, date2, side] = [m[1] ? num(m[1]) : null, num(m[2]), m[3], m[4] ? num(m[4]) : null, m[5] ? num(m[5]) : null, m[6]];
      // a bare number is a date only with 号 / 日, a month, or a range that ends in 号 / 日
      if (date === null || (!mark && month === null && date2 === null)) return null;
      const from = dated(ctx, month, date);
      if (side) return { k: "days", days: from ? (/前/.test(side) ? between(ctx, ctx.days[0], from) : between(ctx, from, ctx.days[ctx.days.length - 1])) : [] };
      if (date2 === null) return { k: "days", days: from ? [from] : [] };
      const to = dated(ctx, month2 ?? month, date2);
      return { k: "days", days: from && to ? between(ctx, from, to) : [] };
    },
  },
  {
    // 12/5, 12.5, 12/5-12/8
    re: /(\d{1,2})[/.](\d{1,2})(?:\s*(?:到|至|~|-|—|to)\s*(?:(\d{1,2})[/.])?(\d{1,2}))?/y,
    make: (m, ctx) => {
      const from = dated(ctx, Number(m[1]), Number(m[2]));
      if (!m[4]) return { k: "days", days: from ? [from] : [] };
      const to = dated(ctx, m[3] ? Number(m[3]) : Number(m[1]), Number(m[4]));
      return { k: "days", days: from && to ? between(ctx, from, to) : [] };
    },
  },
  {
    // Dec 5, December 5th, Dec 5-8, Dec 5 to Dec 8
    re: /(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:-|–|to|through|thru)\s*(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(\d{1,2})(?:st|nd|rd|th)?)?/y,
    make: (m, ctx) => {
      const month = EN_MONTHS.indexOf(m[1].slice(0, 3)) + 1;
      const from = dated(ctx, month, Number(m[2]));
      if (!m[4]) return { k: "days", days: from ? [from] : [] };
      const to = dated(ctx, m[3] ? EN_MONTHS.indexOf(m[3].slice(0, 3)) + 1 : month, Number(m[4]));
      return { k: "days", days: from && to ? between(ctx, from, to) : [] };
    },
  },
  {
    // before Dec 20, by Dec 20, after Dec 10, from Dec 10
    re: /(before|until|till|by|after|from|since)\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?/y,
    make: (m, ctx) => {
      const at = dated(ctx, EN_MONTHS.indexOf(m[2].slice(0, 3)) + 1, Number(m[3]));
      if (!at) return { k: "days", days: [] };
      return { k: "days", days: /before|until|till|by/.test(m[1]) ? between(ctx, ctx.days[0], at) : between(ctx, at, ctx.days[ctx.days.length - 1]) };
    },
  },
  { re: /(?:the )?(\d{1,2})(?:st|nd|rd|th)\b/y, make: (m, ctx) => ({ k: "days", days: [dated(ctx, null, Number(m[1]))].filter((d): d is Day => !!d) }) },
  // hours: 8点以后, 晚上8点半以后, 10点以前, 2点到5点, after 6pm, before noon, 2-5pm
  {
    re: new RegExp(`(凌晨|早上|上午|中午|下午|傍晚|晚上|早|晚)?${NUM}(?:点|:|时)(?:(半)|(\\d{1,2})分?)?(以后|之后|往后|过后|后|起|开始|以前|之前|前)?`, "y"),
    make: (m) => {
      const hour = num(m[2]);
      if (hour === null) return null;
      const before = !!m[5] && /前/.test(m[5]);
      const at = minutesOf(hour, minute(m[3], m[4]), m[1], before ? "am" : "pm");
      if (at === null) return null;
      return { k: "window", window: before ? [at > EARLY ? EARLY : 0, at] : [at, 24 * 60] };
    },
  },
  {
    re: new RegExp(`(凌晨|早上|上午|中午|下午|傍晚|晚上|早|晚)?${NUM}(?:点|:00)?(半)?(?:到|至|~|-|—)(凌晨|早上|上午|中午|下午|傍晚|晚上|早|晚)?${NUM}(?:点|:00)(半)?`, "y"),
    make: (m) => {
      const [h1, h2] = [num(m[2]), num(m[5])];
      if (h1 === null || h2 === null) return null;
      let from = minutesOf(h1, m[3] ? 30 : 0, m[1] ?? m[4], "pm");
      const to = minutesOf(h2, m[6] ? 30 : 0, m[4] ?? m[1], "pm");
      if (from === null || to === null) return null;
      if (from >= to) from = minutesOf(h1, m[3] ? 30 : 0, "上午", "am")!;
      return from < to ? { k: "window", window: [from, to] } : null;
    },
  },
  {
    re: /(after|from|past|since|before|until|till|by)\s+(noon|midnight|(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?)(?:\s*(?:-|–|to|until|till)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?)?/y,
    make: (m) => {
      const before = /before|until|till|by/.test(m[1]);
      const at = m[2] === "noon" ? 12 * 60 : m[2] === "midnight" ? 24 * 60 : minutesOf(Number(m[3]), Number(m[4] ?? 0), m[5] ?? (m[6] ? m[8] : undefined), before ? "am" : "pm");
      if (at === null) return null;
      if (m[6]) {
        const to = minutesOf(Number(m[6]), Number(m[7] ?? 0), m[8] ?? m[5], "pm");
        return to !== null && at < to ? { k: "window", window: [at, to] } : null;
      }
      return { k: "window", window: before ? [at > EARLY ? EARLY : 0, at] : [at, 24 * 60] };
    },
  },
  {
    // 8pm, at 8:30pm: from then on
    re: /(?:at\s+|around\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/y,
    make: (m) => {
      const at = minutesOf(Number(m[1]), Number(m[2] ?? 0), m[3], "pm");
      return at === null ? null : { k: "window", window: [at, 24 * 60] };
    },
  },
  {
    re: /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/y,
    make: (m) => {
      const from = minutesOf(Number(m[1]), Number(m[2] ?? 0), m[3] ?? m[6], "pm");
      const to = minutesOf(Number(m[4]), Number(m[5] ?? 0), m[6], "pm");
      return from !== null && to !== null && from < to ? { k: "window", window: [from, to] } : null;
    },
  },
  // parts of the day
  { re: /凌晨|半夜|午夜/y, make: () => ({ k: "parts", parts: ["dawn"] }) },
  { re: /全天|一整天|整天|全日|all day|whole day|the whole day/y, make: () => ({ k: "parts", parts: ["morning", "noon", "afternoon", "eve"] }) },
  { re: /白天|日间|daytime|during the day/y, make: () => ({ k: "parts", parts: ["morning", "noon", "afternoon"] }) },
  { re: /早上|早晨|清早|一早|大早|上午|早|mornings?|breakfast/y, make: () => ({ k: "parts", parts: ["morning"] }) },
  { re: /中午|午饭|午餐|午间|lunch(?:time)?|noon|midday/y, make: () => ({ k: "parts", parts: ["noon"] }) },
  { re: /下午|午后|afternoons?/y, make: () => ({ k: "parts", parts: ["afternoon"] }) },
  { re: /深夜|夜里|夜间|夜晚|晚上|晚间|傍晚|晚饭|晚餐|下班后|下班以后|下班之后|放学后|晚|evenings?|nights?|dinner|after work|after school/y, make: () => ({ k: "parts", parts: ["eve"] }) },
];

/** The words of a sentence, as the reader understands them, in order; anything else is passed over. */
function tokens(text: string, ctx: SentenceContext): Tok[] {
  const plain = [...text.normalize("NFKC").toLowerCase()].map((c) => SIMPLIFIED[c] ?? c).join("");
  const out: Tok[] = [];
  // a weekday said right after one of a given week, joined by 或 / 和 / or, is of that week too
  let lastWeek: { week: Day; end: number } | null = null;
  for (let at = 0; at < plain.length;) {
    let best: { tok: Tok; length: number } | null = null;
    for (const { re, make } of MATCHERS) {
      re.lastIndex = at;
      const m = re.exec(plain);
      if (!m || m[0].length === 0 || (best && m[0].length <= best.length)) continue;
      // an English word must be a whole word: "can" isn't the start of "candy"
      if (/[a-z]$/.test(m[0]) && /[a-z]/.test(plain[at + m[0].length] ?? "")) continue;
      if (/^[a-z]/.test(m[0]) && /[a-z]/.test(plain[at - 1] ?? "")) continue;
      const tok = make(m, ctx);
      if (tok) best = { tok, length: m[0].length };
    }
    if (best) {
      const tok = best.tok;
      if (tok.k === "days" && tok.weekdays) {
        if (tok.week) lastWeek = { week: tok.week, end: at + best.length };
        else if (lastWeek && /^\s*(?:或者|或|还是|和|跟|与|及|、|\/|or|and)?\s*$/.test(plain.slice(lastWeek.end, at))) {
          tok.days = inWeek(ctx, tok.weekdays, lastWeek.week);
          lastWeek.end = at + best.length;
        } else lastWeek = null;
      }
      out.push(tok);
    }
    at += best ? best.length : 1;
  }
  return out;
}

// ---------- putting it together ----------

/**
 * A clause being read. `lead`: how, said before the slots ("not Wednesday", "free on weekends");
 * `loose` when it came right after a finished clause, so it counts only if slots follow ("周三不能来"
 * is done at 不能; a 来 after it says nothing new). `done`: said how after its slots.
 */
type Building = { segs: Seg[]; except: Seg[]; inExcept: boolean; lead?: Said; loose: boolean; strong: boolean; done: boolean };
/** A clause that is only "除了…": after something understood it takes from that ("全天都行，除了周日"); first, it waits for the clause it belongs to ("除了周三，其他都行"). */
const onlyBut = (g: Building) => g.except.length > 0 && g.segs.length === 0 && !g.lead && !g.strong && !g.done;
const fresh = (): Building => ({ segs: [], except: [], inExcept: false, loose: false, strong: false, done: false });
const named = (g: Building) => g.segs.length > 0 || g.except.length > 0 || g.strong;

/** What a sentence says about this gathering: the things understood, in order. Nothing understood: none. */
export function readSentence(text: string, ctx: SentenceContext): Reading {
  const heard: Heard[] = [];
  // clauses that named slots but not how, waiting for the next to say (or "free")
  let waiting: Building[] = [];
  let only = false;
  let g = fresh();
  const settle = (b: Building, how: Said) => {
    const segs = b.segs.length > 0 ? b.segs : b.strong || b.except.length > 0 ? [{ days: null, parts: [], windows: [] }] : [];
    if (segs.length > 0) heard.push({ said: how, segs, except: b.except });
  };
  const flush = (how: Said) => {
    for (const w of waiting) settle(w, how);
    waiting = [];
  };
  // a new day starts a new run of days and parts once the one before has both ("周六下午，周日晚上")
  const add = (tok: Extract<Tok, { k: "days" | "parts" | "window" }>) => {
    const list = g.inExcept ? g.except : g.segs;
    let seg = list[list.length - 1];
    const full = seg && seg.days !== null && (seg.parts.length > 0 || seg.windows.length > 0);
    if (!seg || (tok.k === "days" && full)) list.push((seg = { days: null, parts: [], windows: [] }));
    if (tok.k === "days") {
      seg.days = [...(seg.days ?? []), ...tok.days];
      if (tok.part) seg.parts.push(tok.part);
    } else if (tok.k === "parts") seg.parts.push(...tok.parts);
    else seg.windows.push(tok.window);
  };
  // clauses waiting come before this one: they take its how first (or "free", when it says "not")
  const finish = (b: Building, how: Said) => {
    flush(how === "no" ? "yes" : how);
    settle(b, how);
  };
  const close = (end: boolean) => {
    if (onlyBut(g)) {
      if (heard.length > 0 && waiting.length === 0) {
        heard[heard.length - 1].except.push(...g.except);
        g = fresh();
      } else if (end) settle({ ...g, strong: true }, "yes");
      else g.inExcept = false;
      return;
    }
    if (named(g) && !g.done) {
      if (g.lead) finish(g, g.lead);
      else waiting.push(g);
    } else if (!g.done && g.lead && !g.loose) {
      // "都行", "OK", "可以": everything, or the clauses waiting
      if (waiting.length > 0) flush(g.lead);
      else if (g.lead !== "no") settle({ ...g, strong: true }, g.lead);
    }
    g = fresh();
  };
  for (const tok of tokens(text, ctx)) {
    if (tok.k === "sep") close(false);
    else if (tok.k === "only") only = true;
    else if (tok.k === "except") {
      if (g.done) g = fresh();
      g.inExcept = true;
    } else if (tok.k === "exceptAfter") {
      g.except.push(...g.segs);
      g.segs = [];
    } else if (tok.k === "all") {
      g.inExcept = false;
      if (tok.strong) g.strong = true;
    } else if (tok.k === "said") {
      g.inExcept = false;
      if (g.done) g = { ...fresh(), lead: tok.said, loose: true };
      else if (named(g)) {
        finish(g, tok.said);
        g = { ...fresh(), done: true };
      } else g.lead ??= tok.said;
    } else {
      if (g.done) g = fresh();
      add(tok);
    }
  }
  close(true);
  flush("yes");
  return { heard, only };
}

/** The slots one run of days and parts covers, with the part of a slot a window gives where it isn't all of it. */
function slotsOf(seg: Seg, ctx: SentenceContext): Map<SlotKey, number[] | null> {
  const out = new Map<SlotKey, number[] | null>();
  const days = seg.days ?? ctx.days;
  const parts = partsOf(ctx.grain);
  for (const day of days) {
    if (ctx.grain === "day") {
      out.set(slotKey(day, "day"), null);
      continue;
    }
    const whole =
      seg.parts.length === 0 && seg.windows.length === 0
        ? parts.filter((p) => p !== "dawn")
        : seg.parts.flatMap((p): Part[] => (ctx.grain === "half" ? (HALF_OF[p] ?? []) : [p])).filter((p) => parts.includes(p));
    for (const part of whole) out.set(slotKey(day, part), null);
    for (const [from, to] of seg.windows) {
      for (const part of parts) {
        const range = partRange(ctx.grain, part) ?? hoursOf(part);
        const [a, b] = [Math.max(from, range[0]), Math.min(to, range[1])];
        if (b - a < 30) continue;
        const key = slotKey(day, part);
        // a whole part, or the part of it the window gives (only by the period, which has times)
        out.set(key, ctx.grain === "periods" && (a > range[0] || b < range[1]) && !out.has(key) ? [a, b] : null);
      }
    }
  }
  return out;
}
const HALF_OF: Partial<Record<Part, Part[]>> = { dawn: [], morning: ["am"], noon: ["am", "pm"], afternoon: ["pm"], eve: ["eve"] };
const hoursOf = (part: Part): readonly [number, number] => {
  const h = PART_HOURS[part as Exclude<Part, "day">];
  return [h.start[0] * 60 + h.start[1], h.end[0] * 60 + h.end[1]];
};

/**
 * My answers after a sentence: from what I had (or from nothing, after 只有), each thing understood
 * in turn, free or could-move with the part of a slot an hour gave, or not free.
 */
export function applyReading(reading: Reading, ctx: SentenceContext, answers: Answers, times: Times): { answers: Answers; times: Times } {
  const next: Answers = reading.only ? {} : { ...answers };
  const nextTimes: Times = reading.only ? {} : { ...times };
  for (const h of reading.heard) {
    const out = new Set(h.except.flatMap((seg) => [...slotsOf(seg, ctx).keys()]));
    for (const seg of h.segs)
      for (const [slot, span] of slotsOf(seg, ctx)) {
        if (out.has(slot)) continue;
        if (h.said === "no") {
          delete next[slot];
          delete nextTimes[slot];
          continue;
        }
        next[slot] = (h.said === "yes" ? 2 : 1) as Answer;
        if (span) nextTimes[slot] = span;
        else delete nextTimes[slot];
      }
  }
  return { answers: next, times: nextTimes };
}

/**
 * The days a sentence names outright, for asking about just those ("下周末去徒步", "这周五或周六唱K",
 * "12月20号前打羽毛球"): every day of the things it says yes or maybe to, but for the ones after 除了.
 * Parts of the day and hours alone ("晚上吃饭") name no days.
 */
export function daysSaid(text: string, ctx: SentenceContext): Day[] {
  const out = new Set<Day>();
  for (const h of readSentence(text, ctx).heard) {
    if (h.said === "no") continue;
    const but = new Set(h.except.flatMap((seg) => (seg.parts.length === 0 && seg.windows.length === 0 ? (seg.days ?? []) : [])));
    for (const seg of h.segs) for (const day of seg.days ?? []) if (!but.has(day)) out.add(day);
  }
  return ctx.days.filter((day) => out.has(day));
}

/** Some days, as few words as say them: "周末", "周一、周三", "12月5日到12月8日" / "weekends", "Mon, Wed", "Dec 5–8". */
export const sayDays = (days: readonly Day[], ctx: SentenceContext, lang: Lang): string => daysLabel(days, ctx, lang);

// ---------- saying it back ----------

const ZH_WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const EN_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Runs of days in order (Monday first for weekdays): "周一到周四", "周六、周日". */
function runs<T>(items: readonly T[], next: (a: T, b: T) => boolean, one: (x: T) => string, span: (a: T, b: T) => string, join: string): string {
  const out: string[] = [];
  for (let i = 0; i < items.length;) {
    let j = i;
    while (j + 1 < items.length && next(items[j], items[j + 1])) j++;
    if (j - i >= 2) out.push(span(items[i], items[j]));
    else for (let k = i; k <= j; k++) out.push(one(items[k]));
    i = j + 1;
  }
  return out.join(join);
}
/** "每天", "周末", "工作日", "周一、周三", "12月5日到12月8日" / "every day", "weekends", "Mon–Thu", "Dec 5–8". */
function daysLabel(days: readonly Day[] | null, ctx: SentenceContext, lang: Lang): string {
  const zh = lang === "zh";
  const set = new Set(days ?? ctx.days);
  const list = ctx.days.filter((d) => set.has(d));
  if (list.length === 0) return zh ? "（不在这次的日子里）" : "(not among these days)";
  if (list.length === ctx.days.length) return zh ? "每天" : "every day";
  const kinds = [...new Set(list.map(weekday))];
  if (ctx.days.filter((d) => kinds.includes(weekday(d))).length === list.length && list.length > kinds.length) {
    const sorted = kinds.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    if (sorted.join() === "6,0") return zh ? "周末" : "weekends";
    if (sorted.join() === "1,2,3,4,5") return zh ? "工作日" : "weekdays";
    return runs(
      sorted,
      (a, b) => (a + 1) % 7 === b,
      (w) => (zh ? ZH_WEEK : EN_WEEK)[w],
      (a, b) => (zh ? `${ZH_WEEK[a]}到${ZH_WEEK[b]}` : `${EN_WEEK[a]}–${EN_WEEK[b]}`),
      zh ? "、" : ", ",
    );
  }
  const one = (d: Day) => (zh ? `${dateLabel(d, lang)}${weekdayLabel(d, lang)}` : `${weekdayLabel(d, lang)} ${dateLabel(d, lang)}`);
  return runs(
    list,
    (a, b) => addDays(a, 1) === b,
    one,
    (a, b) => (zh ? `${dateLabel(a, lang)}到${dateLabel(b, lang)}` : `${dateLabel(a, lang)}–${dateLabel(b, lang)}`),
    zh ? "、" : ", ",
  );
}
const clockOf = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
/** "晚上", "下午、晚上", "20:00 以后" / "evening", "after 20:00"; nothing for the whole day. */
function partsLabel(seg: Seg, lang: Lang): string {
  const zh = lang === "zh";
  const names = seg.parts.map((p) => (zh ? partHeading(p, lang) : (PART_EN_PLAIN[p] ?? p)));
  const day = ["morning", "noon", "afternoon", "eve"];
  const all = day.every((p) => seg.parts.includes(p as Part)) && seg.parts.length === 4;
  const out = all ? [zh ? "全天" : "all day"] : [...new Set(names)];
  for (const [from, to] of seg.windows)
    out.push(from === 0 ? (zh ? `${clockOf(to)} 以前` : `before ${clockOf(to)}`) : to >= 24 * 60 ? (zh ? `${clockOf(from)} 以后` : `after ${clockOf(from)}`) : `${clockOf(from)}–${clockOf(to)}`);
  return out.join(zh ? "、" : ", ");
}
const PART_EN_PLAIN: Partial<Record<Part, string>> = { dawn: "early hours", morning: "morning", noon: "midday", afternoon: "afternoon", eve: "evening" };

/** One thing understood, said back: "周末", "工作日 晚上", "每天 20:00 以后（周三除外）". How it's answered is shown beside it. */
export function heardLine(h: Heard, ctx: SentenceContext, lang: Lang): string {
  const zh = lang === "zh";
  const seg = (s: Seg) => [daysLabel(s.days, ctx, lang), ctx.grain === "day" ? "" : partsLabel(s, lang)].filter(Boolean).join(zh ? " " : ", ");
  const main = h.segs.map(seg).join(zh ? "；" : "; ");
  if (h.except.length === 0) return main;
  const but = h.except.map(seg).join(zh ? "、" : ", ");
  return zh ? `${main}（${but}除外）` : `${main} (not ${but})`;
}
