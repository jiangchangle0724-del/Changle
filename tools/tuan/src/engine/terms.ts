// What a pasted list says besides its goods (把接龙搬过来, T120; the goods: src/engine/paste.ts): until when it takes
// orders, where and when it's picked up, what bringing it costs. Read by rules as the goods are, and only offered: each is
// a line with a tick on the merchant's page (src/client/ui/PasteSheet.tsx), so one read wrong is seen before it counts.
import { NAMES } from "./area-of";
import { areas } from "./areas";
import { MONEY_MAX, OPEN_FOR_MAX_MS } from "./offer";
import { dayAfter, realDay, vancouverDay, vancouverTime } from "./time";
import { asSeen } from "./text";

export interface TermsPoint {
  name: string;
  /** src/engine/areas.ts, or "" */
  area: string;
  address: string;
  hours: string;
}
export interface Terms {
  /** when it stops taking orders (ms), or null */
  closesAt: number | null;
  points: TermsPoint[];
  delivery: TermsDelivery[];
}
/** Bringing it: to which areas (ids, and "vancouver" for the whole of the city; none: not said), for how much, from how much, free from how much. */
export interface TermsDelivery {
  areas: string[];
  fee: number;
  min: number;
  freeFrom: number | null;
}

/** A line's full-width marks and digits as plain ones, and pictures out. */
const DIGITS = "零一二三四五六七八九";
/** 八, 十一, 二十, 三十五 as a number. */
const counted = (said: string): number => {
  const [tens, ones] = said.includes("十") ? said.split("十") : ["零", said];
  return (tens ? DIGITS.indexOf(tens) : 1) * 10 + (/[两兩]/.test(ones) ? 2 : ones ? DIGITS.indexOf(ones) : 0);
};
const plain = (raw: string): string => raw.replace(/(?:二?十[一二三四五六七八九]?|[一二两兩三四五六七八九])(?=[点點](?!心))|(?<=[点點])[二三四五]?十[一二三四五六七八九]?(?=分|\s|$|[,，。；;!！)）前截到至结結关關停])/g, (n) => String(counted(n))).replace(/[\u2460-\u2473\u24f5-\u24fe\u2776-\u2793]/g, "; ").normalize("NFKC").replace(/^\s*\(?\d{1,2}[.、)]\s*(?=\D)/, "").replace(/(:[0-5]\d|\d ?[ap]m)(?=[A-Z][A-Za-z])(?![AP]M)/g, "$1 ").replace(/[\u{1f4cd}\u{1f4cc}]\ufe0f?(?=\s*[\p{L}\d])/gu, (_, at: number) => (at ? "; ⌖ " : "⌖ ")).replace(/(?<=\S\s*)[\u23f0\u23f1\u23f3\u231b\u{1f550}-\u{1f567}\u{1f4c5}\u{1f4c6}\u{1f5d3}\u{1f697}\u{1f699}\u{1f69a}\u{1f6f5}\u{1f4e6}]\ufe0f?(?=\s*[\p{L}\d$])/gu, "; ").replace(/(?![©®])[\p{Extended_Pictographic}\u{1f3fb}-\u{1f3ff}\ufe0f\u200d]/gu, " ").replace(/\s+/g, " ").trim();
const CJK = /[\u3400-\u9fff]/;

// ---------- a day and a time, as people write them ----------

const WEEK = "一二三四五六日";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
/** A day as it was said: a date (with its month and its year, if those are said), a day of the week, or so many days from today. "often": no one day ("每天", "周一至周五", "weekends"), when it can be picked up, never when a list closes. */
type Day = { y?: number; m?: number; d: number } | { week: number; next: number } | { from: number } | "often";
const ZH_WEEK = "(?:周|週|星期|礼拜|禮拜)";
const EN_WEEK = String.raw`(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?`;
const MONTH = String.raw`(?<![a-z])((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z]))\.?`;
const M = "(1[0-2]|0?[1-9])";
const D = String.raw`(3[01]|[12]\d|0?[1-9])(?!\d)`;
const YEAR = String.raw`(?:,? (20\d\d)(?![\d:]))?`;
/** What comes behind a number that counts or measures something, and is no date: "2.5公里", "9.5折", "1.5元". */
const MEASURED = String.raw`[.%]| ?(?:刀|元|块|塊|加币|折|\/|磅|斤|公斤|公里|千米|米|寸|吋|分|小时|lbs?(?![a-z])|kg|g(?![a-z])|ml|oz|km|miles?|hours?|hrs?|min)`;
const monthOf = (month: string): number => MONTHS.indexOf(month.slice(0, 3).toLowerCase()) + 1;
const onWeek = (next: string | undefined, day: string): Day => ({ week: WEEK.includes(day) ? WEEK.indexOf(day) : day === "天" ? 6 : DAYS.indexOf(day.slice(0, 3).toLowerCase()), next: next ? (/^下下/.test(next) ? 2 : 1) : 0 });
/** Every way a day is said, and the day it is. The first that fits. */
const SAID: [string, (...m: string[]) => Day][] = [
  // ("每周三", "every Friday": the next one)
  [String.raw`每个?${ZH_WEEK}([一二三四五六日天])(?![一二三四五六日天、和及与&/至到~–-])`, (day) => onWeek("", day)],
  [String.raw`(?<![a-z])every (${EN_WEEK})(?!s?[a-z]|s? ?(?:-|–|to|through|thru|&|and|/) ?${EN_WEEK})`, (day) => onWeek("", day)],
  [String.raw`每天|每日|天天|每个?${ZH_WEEK}[一二三四五六日天](?:[、,，]?[一二三四五六日天])*|(?:周|週)末|平日|工作日|${ZH_WEEK}[一二三四五六日天](?: ?[、和及与&/至到~–-] ?${ZH_WEEK}?[一二三四五六日天](?!\d))+|周六日(?!\d)|(?<![a-z])(?:every ?day|daily|weekdays?|weekends?|(?:every )?${EN_WEEK}s? ?(?:-|–|to|through|thru|&|and|/) ?${EN_WEEK}s?|(?:mon|tues|wednes|thurs|fri|satur|sun)days)(?![a-z])`, () => "often"],
  [String.raw`(?<!\d)(20\d\d) ?[-/.年] ?${M} ?[-/.月] ?${D}(?: ?[日号號])?`, (y, m, d) => ({ y: Number(y), m: Number(m), d: Number(d) })],
  // ("1月3-5日", "Dec 28-30": from the first of them on)
  [String.raw`(?<!\d)${M} ?月 ?${D}(?! ?[点點:])(?: ?[日号號])?(?: ?[-–—~至到] ?\d{1,2} ?[日号號])?`, (m, d) => ({ m: Number(m), d: Number(d) })],
  [String.raw`(?<![\d$./])${M}\/${D}(?![/\d])`, (m, d) => ({ m: Number(m), d: Number(d) })],
  [String.raw`(?<![\d$¥.价價])${M}\.${D}(?!${MEASURED})`, (m, d) => ({ m: Number(m), d: Number(d) })],
  // ("12-5 20:00", "6-30截单": with a time behind it, or a day no hour could be; "2-5点" is from two to five)
  [String.raw`(?<![\d$./-])${M}-(?=(?:2[5-9]|3[01])(?!\d)|\d{1,2} ?(?:\d{1,2}(?:-\d{1,2})?(?::\d|[点點]| ?[ap]m)|[凌早上中下傍晚夜]|截|前))${D}(?![-/]|${MEASURED}|:| ?[点點时時ap])`, (m, d) => ({ m: Number(m), d: Number(d) })],
  [String.raw`(?<![\d$#.])(3[01]|[12]\d|0?[1-9]) ?[号號](?![楼樓店铺鋪线線门門馆館桌位仓倉院摊攤车車码碼路街柜机機]|公路|出口)`, (d) => ({ d: Number(d) })],
  [String.raw`${MONTH} ?${D}(?:st|nd|rd|th)?(?!:| ?[ap]\.?m(?![a-z]))(?: ?[-–] ?\d{1,2}(?:st|nd|rd|th)?(?![\d:]| ?[ap]\.?m(?![a-z])))?${YEAR}`, (month, d, y) => ({ ...(y && { y: Number(y) }), m: monthOf(month), d: Number(d) })],
  // ("3 Dec 1 to 4 pm" is the third)
  [String.raw`(?<![\d:.$/-])${D}(?:st|nd|rd|th)?(?: of)? ${MONTH}(?! ?\d{1,2}(?:st|nd|rd|th)?(?![\d:]| ?(?:[ap]\.?m(?![a-z])|-|–|~|to |noon|midnight)))${YEAR}`, (d, month, y) => ({ ...(y && { y: Number(y) }), m: monthOf(month), d: Number(d) })],
  [String.raw`(?:(?<![a-z])the |(?<=(?<![a-z])${EN_WEEK},? ))${D}(?:st|nd|rd|th)(?! (?:ave?|st|street|floor|fl|rd|road|level|avenue)(?![a-z]))`, (d) => ({ d: Number(d) })],
  [String.raw`(?:(下{1,2})[个個]?|本|[这這][个個]?)?${ZH_WEEK}([一二三四五六日天])`, onWeek],
  [String.raw`(?<![a-z])(?:(next) |this |coming )?(${EN_WEEK})(?![a-z])\.?`, onWeek],
  // (a day with a name; 元旦 where it's a day to come or to stop, and not 元旦礼盒)
  ...(
    [
      ["平安夜|(?<![a-z])(?:christmas|x-?mas) eve(?![a-z])", 12, 24],
      ["(?<![a-z])(?:christmas|x-?mas) day(?![a-z])|[圣聖][诞誕][节節]?(?:当[天日晚]|當[天日晚])", 12, 25],
      ["(?<![a-z])boxing day(?![a-z])", 12, 26],
      ["跨年夜|(?<![a-z])(?:new year[’']?s? eve|nye)(?![a-z])", 12, 31],
      ["(?<![a-z])new year[’']?s? day(?![a-z])|元旦(?:当[天日晚]|當[天日晚]|(?= ?(?:前|截|早|上午|中午|下午|晚|自[提取]|取|\\d{1,2} ?[:点點])))", 1, 1],
      ["(?<![a-z])valentine[’']?s? day(?![a-z])|情人[节節](?:当[天日晚]|當[天日晚]|(?= ?(?:前|截|早|上午|中午|下午|晚|自[提取]|取|\\d{1,2} ?[:点點])))", 2, 14],
    ] as const
  ).map(([one, m, d]): [string, () => Day] => [one, () => ({ m, d })]),
  [String.raw`(大)?(?:([后後]天)|(明[天日晚])|今[天日晚夜])`, (far, after, next) => ({ from: after ? (far ? 3 : 2) : next ? 1 : 0 })],
  [String.raw`(?<![a-z])(?:today|tonight|(tomorrow))(?![a-z])`, (next) => ({ from: next ? 1 : 0 })],
];
const PART = "凌晨|清晨|早晨|早上|早|上午|正午|中午|下午|午后|傍晚|晚上|晚间|夜晚|晚|深夜|半夜|午夜|夜里|夜";
const HOUR = String.raw`(?:(?:12 ?)?(?:noon|midnight)(?![a-z])|零[点點]|\d{1,2}(?:(?::[0-5]\d(?!\d))| ?(?:[点點]|[时時](?![代间間]))(?:半|[0-5]?\d(?![\d:]| ?[点點])分?|整|钟|鐘)?)?(?: ?[ap]\.? ?m(?![a-z])\.?)?)`;
const TIME = new RegExp(String.raw`(?<![\d$¥.#/])(?:(${PART}) ?)?(${HOUR})(?: ?(?:-|~|–|—|到|至|to|until|till|and|&) ?(?:${PART})? ?(${HOUR})(?![\d/]))?(?: ?(?:sharp|左右))?(?: ?(?:以后|以後|之后|以前|[后後])(?!天)|起(?![送订訂])| ?onwards?)?|(${PART})|(?<![a-z])(?:in the |the )?(morning|afternoon|evening|night)(?![a-z])`, "giy");
const ANY_DAY = new RegExp(SAID.map(([one]) => `(?:${one})`).join("|"), "gi");
const EACH_DAY = SAID.map(([one, day]) => [new RegExp(one, "iy"), day] as const);

interface When {
  at: number;
  to: number;
  text: string;
  day: Day | null;
  /** the day in its own words, and the ways it's said: by its date, its day of the week, how far off it is */
  said: string;
  by: string[];
  part: string;
  clock: string;
}
/** "1-5" alone: from one to five, but where a list closes, the fifth of January. */
const DASHED = new RegExp(String.raw`(?<![\d$./-])${M}-${D}(?![-/]|${MEASURED}|:| ?[点點时時ap])`, "g");
/** Every day or time a line names, where it stands in it. `closes`: it says when the list does. */
function whensIn(given: string, closes = false): When[] {
  const line = given.slice(0, 1_000).replace(closes ? DASHED : /(?!)/g, "$1/$2");
  const days: When[] = [];
  for (const { index, 0: text } of line.matchAll(ANY_DAY)) {
    const last = days[days.length - 1];
    for (const [one, day] of EACH_DAY) {
      one.lastIndex = index;
      const m = one.exec(line);
      if (!m) continue;
      const bit: When = { at: index, to: index + text.length, text, day: day(...m.slice(1)), said: text, by: [], part: /晚|夜|tonight/i.test(text) ? "晚" : "", clock: "" };
      // ("Wed Dec 30", "1月4日（周一）", "明天（周五）": one day, said twice)
      const between = last ? line.slice(last.to, bit.at) : "x";
      bit.by = bit.day === "often" || !bit.day ? [] : ["d" in bit.day ? "date" : "week" in bit.day ? "week" : "from"];
      if (last?.by.length && bit.by.length && /^[\s,，]*\(?\s*$/.test(between) && !last.by.includes(bit.by[0])) {
        last.by.push(bit.by[0]);
        last.to = bit.to + (between.includes("(") ? (/^\s*\)/.exec(line.slice(bit.to))?.[0].length ?? 0) : 0);
        last.day = typeof last.day === "object" && last.day && "d" in last.day ? last.day : bit.day;
        last.part ||= bit.part;
      } else days.push(bit);
      break;
    }
  }
  // ("12月26日(五)")
  for (const one of days) one.to += /^ ?\([一二三四五六日]\)/.exec(line.slice(one.to))?.[0].length ?? 0;
  const out: When[] = [];
  let from = 0;
  const timesTo = (to: number) => {
    while (from < to) {
      TIME.lastIndex = from;
      const m = TIME.exec(line);
      const [all = "", part = "", clock = "", until = "", alone = "", english = ""] = m ?? [];
      const last = out[out.length - 1];
      const joined = !!last?.day && !last.clock && /^[\s,，:()\-–—]*(?:(?:的|at|by|before|between|from|after|until|till|@)\s*)?$/i.test(line.slice(last.to, from));
      // (a number alone is no time: it has a part of the day, or its own 点, :00 or pm; "Fri 4-7" has a day before it)
      const clear = !!m && from + all.length <= to && (!!(part || alone) || /[:点點时時]|m|noon|midnight/i.test(clock + until) || (joined && (until !== "" || !!english)));
      if (!clear) {
        from++;
        continue;
      }
      const bit = { part: part || alone || english.toLowerCase(), clock };
      if (joined && !(last.part && !bit.clock)) Object.assign(last, { to: from + all.length, part: bit.part || last.part, clock: bit.clock });
      // ("今晚": and "周五晚上" before its hour)
      else out.push({ at: from, to: from + all.length, text: "", day: null, said: "", by: [], ...bit });
      from += all.length;
    }
  };
  for (const [n, one] of days.entries()) {
    timesTo(one.at);
    const last = out[out.length - 1];
    // ("8 PM Dec 28", "at 3 pm on Sat": its day after it, unless that one has a time of its own)
    const own = days[n + 1]?.at ?? line.length;
    TIME.lastIndex = one.to + (/^[\s,，:]*(?:at |from |between |@ ?)?/i.exec(line.slice(one.to))?.[0].length ?? 0);
    const then = TIME.lastIndex < own ? TIME.exec(line) : null;
    if (last && last.clock && !last.day && !/\d|noon|midnight/i.test(then?.[0] ?? "") && /^[\s,，]*(?:on )?\s*\(?$/i.test(line.slice(last.to, one.at))) Object.assign(last, { to: one.to, day: one.day, said: one.said, part: last.part || one.part });
    else out.push(one);
    from = one.to;
  }
  timesTo(line.length);
  for (const one of out) one.text = line.slice(one.at, one.to).trim().replace(/(?<![ap]\.m)\.$/i, "");
  return out;
}
/** The day named, as "2026-12-25": the next one there is. */
function dayOf(day: Day | null, today: string): string | null {
  if (!day || day === "often") return null;
  if ("from" in day) return dayAfter(today, day.from);
  // (Monday is 0)
  const now = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  if ("week" in day) return dayAfter(today, day.next ? 7 * day.next - now + day.week : (day.week - now + 7) % 7);
  const pad = (n: number) => String(n).padStart(2, "0");
  const [year, month] = today.split("-").map(Number);
  // "25号": this month's, or the next one's
  const tries = day.y ? [[day.y, day.m!]] : day.m ? [[year, day.m], [year + 1, day.m]] : [[year, month], month === 12 ? [year + 1, 1] : [year, month + 1]];
  return tries.map(([y, m]) => `${y}-${pad(m)}-${pad(day.d)}`).find((one) => realDay(one) && one >= today) ?? null;
}
/** The hour and minute said; one with nothing to tell morning from evening is the evening's (a list closes at 8 at night). With no hour: by the end of that day, or of that part of it. */
function clockOf({ part, clock }: When): [number, number] | null {
  if (!clock) return /早|上午|正午|中午|凌晨|清晨|morning/.test(part) ? [12, 0] : /下午|午后|afternoon/.test(part) ? [18, 0] : [23, 59];
  if (/noon/i.test(clock)) return [12, 0];
  if (/midnight|零/i.test(clock)) return [23, 59];
  const m = /^(\d{1,2})(?::(\d{2})| ?[点點时時](?:(半)|(\d{1,2}))?)?[^ap]*([ap])?/i.exec(clock);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[3] ? 30 : Number(m[2] ?? m[4] ?? 0);
  const half = m[5]?.toLowerCase();
  const morning = half === "a" || /凌晨|清晨|早|上午|morning/.test(part);
  // ("周四晚12点" is the end of Thursday, and so is its "夜里1点" for a list)
  if (/(?<!傍)晚|夜|night/.test(part) && (hour === 12 || hour < 5)) return [23, 59];
  if (half === "a" && hour === 12) hour = 0;
  else if (!morning && hour < 12 && (half === "p" || /下午|午后|傍晚|晚|夜|afternoon|evening|night/.test(part) || (/中午/.test(part) && hour < 3) || (!part && !half && !m[2] && hour > 0))) hour += 12;
  return hour < 24 && minute < 60 ? [hour, minute] : hour === 24 && minute === 0 ? [23, 59] : null;
}

// ---------- where ----------

/** The city itself, with no side of it said. */
const CITY = /(?<!north |west |大|北|西|东|東)(?:[温溫]哥[华華](?![东東西市])|vancouver(?! (?:east|west)))/i;
const ELSEWHERE = /其他|其它|其余|elsewhere|other areas|everywhere else/i;
/** `id`: "" for everywhere else. */
interface Named {
  id: string;
  from: number;
  to: number;
}
/** Every area a line names, by whatever name (area-of.ts), in the order they come. */
function namedIn(line: string): Named[] {
  const all = [...NAMES, ["vancouver", CITY] as [string, RegExp], ["", ELSEWHERE] as [string, RegExp]].flatMap(([id, is]) => [...line.matchAll(new RegExp(is.source, "gi"))].map((m): Named => ({ id, from: m.index, to: m.index + m[0].length })));
  // (one name inside another's: "vancouver" in "north vancouver")
  return all.filter((one) => !all.some((other) => other !== one && other.from <= one.from && other.to >= one.to && other.to - other.from > one.to - one.from)).sort((a, b) => a.from - b.from);
}
const idsIn = (line: string): string[] => [...new Set(namedIn(line).map(({ id }) => id))];
/** …but for the city: an area a place is in. */
const placesIn = (line: string): string[] => idsIn(line).filter((id) => id && id !== "vancouver");

const CLOSES = /截[单單团團止]|[结結收关關封][单單团團](?!价|價|子)|停止?接[龙龍单單]|接[龙龍单單](?:到|至)|接?受?预[订定訂](?:到|至)(?![店家货貨达底])|最[后後晚]下[单單]|最[后後晚]?(?:接[龙龍]|下[单單]|预[订定訂]|報名|报名)[^,，。]{0,14}(?:结束|結束|为止|為止)|之?前(?:接[龙龍]|下[单單]|预[订定訂]|报名|報名|付款|订购)|deadline|(?:pre-?)?order(?:s|ing)? (?:(?:are |is )?(?:accepted |open |due |must be |need to be )?(?:in )?(?:by|before|until|till|due|no later than)|(?:will )?close)|last day (?:to|for) (?:pre-?)?order|\bclos(?:es?|ing)\b(?! time)|截(?=\s*(?:$|[,，。;；)）]))|cut ?-?off|last call/i;
/** "接龙时间：周一至周五晚8点", "Order window: Dec 20 - Dec 28": it closes with the last of them. */
const WINDOW = /(?:接[龙龍]|下[单單]|预[订定訂]|訂購|订购|团购|團購|收[单單])(?:时间|時間|日期|期间|期間)\s*:|(?:order(?:ing)?|pre-?orders?) (?:window|period|dates?)\s*:/i;
const PICKS = /自提|自取|取货|取貨|取餐|提货|提貨|交货|交貨|面交|来取|來取|\p{L} ?取(?=\s|$|[,，。;；()（）])|pick ?-?up|\bcollect(?:ion)?\b|meet ?-?up/iu;
/** "Made the morning you pick up", "text us before you pick up": somebody does it, and what stands before that isn't where. */
const SOMEBODY = /[^,;:.(]*(?<![a-z])(?:you|we|i|they|to|can|please|must) (?=pick ?-?up)/i;
const TWO_PICKS = new RegExp(`(?:${PICKS.source}).+(?:${PICKS.source})`, "iu");
/** A line that says where, by itself: "地址：列治文 No.3 Rd", "📍 Metrotown". */
const WHERE = /^(?:⌖ *)?(?:地址|地点|地點|店址|位置|location|address|where)\s*[:：]|^⌖(?!.*(?:送|截|deliver|close|order))/i;
const BRINGS = /(?:满|滿) ?\$? ?\d+ ?(?:刀|元|块)?(?:以上)?(?:免费|免費|包)送(?:货|貨|到家|上门|上門)?(?=\s|$|[,，。;；)）!！])(?!\s*\S{0,6}[一1](?:份|个|盒|袋|包|瓶|杯))|送货|送貨|配送|外送|运费|運費|邮费|免运|免運|包邮|起送|deliver|shipping/i;
/** "满$50免费送 Richmond": bringing it, where the line says to where ("满$50免费送小菜" gives something away). */
const FREE_TO = /免费送|免費送|包送|可送|送到|送至/;
const brings = (line: string): boolean => BRINGS.test(line) || (FREE_TO.test(line) && idsIn(line).some(Boolean));
/** "5pm the day before": before a day it doesn't name. */
const DAY_BEFORE = /the (?:day|night) before|(?:day|hours?|hrs) (?:in advance|ahead|prior)|前一[天日晚]|提前/i;
const NOT_BRINGS = /不送|不配送|不包送|no deliver|只能自提|仅限自提/i;
/** What goes before a place or a time ("取货地点：", "pickup at"), to be taken off. */
const LEADS = /⌖|(?:自提|自取|取货|取貨|取餐|提货|提貨)(?:地点|地點|地址|时间|時間|点|點|处)?|pick ?-?up(?: (?:location|address|times?|date|window|hours|spot|point)s?)?|地点|地點|店址|地址|位置|时间|時間|交货|交貨|面交|来取|來取|现场|現場|取(?=\s*(?:$|[,，。;；)）]))|均可?|都(?:可以?|行)|location|address|where|meet ?-?up|collect(?:ion)?|仅限|仅|只限|只|可以|也可|可|(?<![\p{L}])(?:at|in|on|from|only|between|is|near)(?![\p{L}])/giu;
const trimmed = (text: string): string => text.replace(/^[\s\-–—•·|/,，.。:：;；、&+=()（）]+|[\s\-–—•·|/,，.。:：;；、&+=(（]+$/g, "").trim();
/** With no number of a street in it (the way a shop that sells from home writes where). */
const STREET = /(?:#?\d{1,4} ?- ?)?\d{2,5} +(?:no\.? ?\d|[A-Z][\p{L}'.]*)(?: [\p{L}\d'.#-]+){0,5}/iu;

const cents = (text: string | undefined): number | null => {
  const value = text === undefined ? NaN : Math.round(Number(text) * 100);
  return value >= 0 && value <= MONEY_MAX ? value : null;
};

/** What a line says of money: a fee (none: free), from how much it's free, the least one may order, or none of these (a deposit, what's under the free amount). */
interface Cost {
  at: number;
  to: number;
  as: "fee" | "freeFrom" | "min" | "";
  cents: number;
}
const SUM = String.raw`\$? ?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)(?![\d.]*\d)(?: ?(?:刀|元|块|加币))?`;
/** The first that fits a place in the line has it. */
const COSTS: [RegExp, Cost["as"]][] = (
  [
    [String.raw`(?:免费|免費|free) ?(?:自[提取]|取[货貨]|pick)|(?:自[提取]|取[货貨]|pick ?-?up)[^,;$\d]{0,4}(?:免费|免費|free)`, ""],
    [String.raw`(?:(?<![不未])(?:满|滿)|超过|over|above|at least) ?${SUM}(?:\+|以上| or more| and up)?[^\d$,;]{0,12}(?:免|包邮|包郵|包送|free)(?:运费?|運費?|费送?[货貨]?|費送?[货貨]?|邮费?)?(?: (?:delivery|shipping))?`, "freeFrom"],
    [String.raw`(?:免运费?|免運費?|免邮费?|免费[送配][货貨送]?|免費[送配][货貨送]?|包邮|包郵|free)[^\d$;。]{0,44}?(?:(?<![a-z])(?:over|above|orders?|with|from|when|spend(?:ing)?|on)(?![a-z])|满|滿|买)[^\d$;。]{0,12}${SUM}(?:\+|以上| or more| and up)?(?: ?min(?:imum|\.)?(?: order)?)?`, "freeFrom"],
    [String.raw`${SUM}(?:\+|以上| or more| and up)[^\d$,;]{0,4}(?:免|包邮|包郵|包送|free)(?:运费?|運費?|费送?[货貨]?|費送?[货貨]?|邮费?)?`, "freeFrom"],
    [String.raw`(?:不满|不滿|未满|未滿|不足|不够|under|below|less than) ?${SUM}`, ""],
    [String.raw`${SUM}(?:以上)?(?:起送|起订|起訂)(?!价|價)|(?:起送|起订|起訂|最低消费|(?<![a-z])min(?:imum|\.)?)(?:价|價)?(?: order)?(?: of| is)?[^\d$,;]{0,4}${SUM}|${SUM} min(?:imum|\.)?(?![a-z])(?: order)?`, "min"],
    [String.raw`(?:订金|訂金|定金|押金|deposit|(?<![a-z])tips?|小费|加急|立减|减|減|优惠|save|(?<![不未])(?:满|滿)|over|above)[^\d$,;]{0,6}${SUM}|${SUM} ?off(?![a-z])`, ""],
    [String.raw`免运费?|免運費?|免邮费?|包邮|包郵|免费|免費|(?<![a-z-])free(?![a-z-])`, "fee"],
    [String.raw`\$ ?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)|(?<![\d.])(\d+(?:\.\d{1,2})?) ?(?:刀|元|块|加币)`, "fee"],
    [String.raw`(?:运费|運費|送[货貨]费?|送貨費|配送费?|外送费?|邮费|郵費|delivery(?: fee)?|shipping(?: fee)?)(?: is)?[ :]{0,3}(\d+(?:\.\d{1,2})?)(?![\d.]| ?(?:km|公里|min|分|小时|天|hour|day|%|:|点))`, "fee"],
  ] as [string, Cost["as"]][]
).map(([one, as]) => [new RegExp(one, "gi"), as]);
function costsIn(line: string): Cost[] {
  const out: Cost[] = [];
  for (const [is, as] of COSTS)
    for (const m of line.matchAll(is)) {
      const [at, to] = [m.index, m.index + m[0].length];
      const said = m.slice(1).find((one) => one !== undefined)?.replace(/,/g, "");
      const value = said === undefined ? 0 : cents(said);
      if (value !== null && !out.some((one) => one.at < to && at < one.to)) out.push({ at, to, as, cents: value });
    }
  return out.sort((a, b) => a.at - b.at);
}
/** So much by area, as a line has it ("列治文$5 温哥华、本拿比$8", "$7 delivery to Burnaby, $9 to Surrey"), and what it says of all of them. */
function feesIn(line: string): { each: { areas: string[]; fee: number | null; freeFrom: number | null }[]; fee: number | null; freeFrom: number | null; min: number | null } {
  const costs = costsIn(line);
  const asked = costs.filter(({ as }) => as === "fee" || as === "freeFrom");
  const by = new Map<Cost | null, string[]>();
  let last = null as { to: number; cost: Cost | null; back: boolean } | null;
  for (const { id, from, to } of namedIn(line)) {
    const before = [...asked].reverse().find((one) => one.to <= from);
    const after = asked.find((one) => one.at >= to);
    const within = asked.find((one) => one.at < to && from < one.to);
    // ("$7 to Burnaby and New West": both are behind what they cost)
    // ("$5（列治文）、$8（本拿比、温哥华）": in brackets behind it, with no cost of its own in there)
    const inside = /^[^()]*\(\s*$/.test(line.slice(before?.to ?? 0, from)) && !asked.some((one) => one.at >= to && !/\)/.test(line.slice(to, one.at)));
    const back: boolean = !!before && ((inside && /^\s*\(\s*$/.test(line.slice(before.to, from))) || /(?:^|[^a-z])(?:to|in|for|within)\s*(?:the )?$|[送到至去]\s*$/i.test(line.slice(before.to, from)) || (!!last?.back && /^[\s,、/&和与及]*(?:and |or )?$/i.test(line.slice(last.to, from))));
    const cost: Cost | null = within ?? (back ? before! : after && !/[;。]/.test(line.slice(to, after.at)) ? after : (before ?? null));
    by.set(cost, [...(by.get(cost) ?? []), id]);
    last = { to, cost, back };
  }
  const free = asked.filter((one) => !by.has(one));
  const fees = free.filter(({ as }) => as === "fee");
  // ("市区$5，郊区$10", "$5-$10 by distance": no one fee; "运费$5，送上楼加$3" has one)
  const [first, second] = fees.filter((one) => one.cents);
  const one = !second || second.cents === first.cents || (/(?:费|費|送[货貨]?|运|delivery|shipping|is)[ :]{0,2}$/i.test(line.slice(0, first.at)) && /[,;]/.test(line.slice(first.to, second.at))) ? (first ?? fees[0]) : undefined;
  const of = (as: Cost["as"]): number | null => (as === "fee" ? one : costs.find((cost) => cost.as === as && !by.has(cost)))?.cents ?? null;
  return {
    each: [...by].map(([cost, ids]) => ({ areas: [...new Set(ids)].filter(Boolean), fee: cost?.as === "fee" ? cost.cents : null, freeFrom: cost?.as === "freeFrom" ? cost.cents : null })),
    fee: of("fee"),
    freeFrom: of("freeFrom"),
    min: of("min"),
  };
}

const MONEY = /\$ ?\d|\d ?(?:刀|元|块)/;
/** What a line may be about: when it closes, where it's picked up, what bringing it costs. */
const ABOUT = [(line: string) => CLOSES.test(line) || WINDOW.test(line), (line: string) => PICKS.test(line) || WHERE.test(line), brings];
const kindsOf = (line: string): number => ABOUT.filter((is) => is(line)).length;
/** A full stop that ends no sentence: "No. 3 Rd", "Jan. 8", "min. order". */
const SHORT = String.raw`(?<!(?:^|(?<!\d)[:;] ?)\d{1,2}\.)(?<!(?<!\d)1[.)] .{1,40} \d\.)(?<!\b(?:no|st|rd|ave|dr|mt|blvd|min|max|apt|hrs?|mins?|approx)\.)(?:(?<!\b(?:mon|tues?|wed|thu(?:rs)?|fri|sat|sun|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.)|(?! \d))`;
/** No line of a list is longer: one that is, is read a stretch at a time. */
const LONG = /\S.{0,600}(?=\s|$)|\S.{0,600}/g;
const SENTENCES = new RegExp(String.raw`(?<=[^\s.]{2}[.!])${SHORT} (?=[A-Z$])|(?<=[。！])\s*`, "i");
/** Where a line may be cut: behind a comma or a full stop; in Chinese at a space as well, and behind 截单 where the next thing is written on ("周五晚8点截单周六自取"). */
const [CUTS, CUTS_ZH] = [String.raw`[,，。;；|]\s*|(?<=\.)${SHORT} `, String.raw`[,，。;；|]\s*|(?<![\s/、或和及&+~–-])\s+(?!取(?:[\s,，。;；]|$)|[/、或和及&+~–-])|(?<=截[单單止团團]|结单|收单)(?=(?!时间|時間|日期|[:后後前了])[^,，。;；|\s]{2,24}(?:自[提取]|[取提]货|送货|配送))`].map((one) => new RegExp(one, "gi"));
/** A line in pieces, each from where to where, and where the next begins: cut at these, but never between a day and its hour, nor (`brackets`) inside a pair of them. */
function cutAt(line: string, at: RegExp, closes = false, brackets = false): [from: number, to: number, next: number][] {
  const whole: { at: number; to: number }[] = [...whensIn(line, closes), ...(brackets ? [...line.matchAll(/\([^()]*\)/g)].map(({ index, 0: all }) => ({ at: index, to: index + all.length })) : [])];
  const cuts = [...line.matchAll(at)].filter(({ index, 0: all }) => index + all.length > 0 && index + all.length < line.length && !whole.some((one) => one.at < index + all.length && index < one.to));
  return [0, ...cuts.map(({ index, 0: all }) => index + all.length)].map((from, n) => [from, cuts[n]?.index ?? line.length, cuts[n] ? cuts[n].index + cuts[n][0].length : line.length]);
}
/** How far what follows is from this: by a full stop, a comma, or only a space. */
const apart = (text: string): number => (/(?:[;。|]|(?<!\d)\.)\s*$/.test(text) ? 2 : /,\s*$/.test(text) ? 1 : 0);
/** A line with its days and times taken out. */
const without = (line: string): string => [...whensIn(line)].reverse().reduce((rest, one) => `${rest.slice(0, one.at)} ${rest.slice(one.to)}`, line);
/** Its word stands at the end of it, behind what it says ("周六列治文自取", "周五晚8点截单"), or is all there is of it. */
const ENDS = new RegExp(`(?:${[CLOSES, PICKS, BRINGS].map((word) => word.source).join("|")})[^\\p{L}\\d:]*[哦啦哈]?[^\\p{L}\\d:]*$`, "iu");
/** …and something before it. */
const done = (text: string): boolean => ENDS.test(text) && /[\p{L}\d]/u.test(text.replace(ENDS, ""));
/**
 * A line that says two or three of them, each by itself: "周四晚10点截单，周六 2-5点 列治文自取". What stands between two goes with the
 * one before it ("Pickup Sunday 1-4 pm, Mount Pleasant"), unless that one has such a thing already and the next ends in its word.
 */
function clauses(line: string): string[] {
  if (kindsOf(line) < 2 && !TWO_PICKS.test(line)) return [line];
  const pieces = cutAt(line, CJK.test(line) ? CUTS_ZH : CUTS, CLOSES.test(line), true).map(([from, , next]) => line.slice(from, next));
  const about = pieces.map((piece) => ABOUT.findIndex((is) => is(piece)));
  /** Whether a clause of this kind, with this said already, can have what the piece says: when, where or how much. 2: it's what it still wants, 1: it can, 0: it can't. */
  const room = (kind: number, text: string, piece: string): 0 | 1 | 2 => {
    const whens = whensIn(piece);
    const ids = idsIn(piece);
    const [had, known] = [whensIn(text, kind === 0), idsIn(text)];
    const time = whens.length > 0 && !had.some((one) => one.clock || !!whens[0].day);
    // ("本团", "请于": all else there may be before a day and its hour)
    if (kind === 0) return time && whens.length === 1 && !ids.length && !/\p{L}/u.test(without(piece).replace(/\([^()]*\)|[请請于在到至务必最晚前约本团單单]/g, "")) ? 2 : 0;
    const goesOn = ids.length > 0 && !done(text);
    if (kind === 1) return MONEY.test(piece) ? 0 : time || (ids.length > 0 && !known.length) ? 2 : goesOn ? 1 : 0;
    // ("送货范围：" wants to be told where, "运费：列治文$5" may go on to 本拿比)
    return whens.length ? 0 : MONEY.test(piece) ? (MONEY.test(text) ? 1 : 2) : goesOn && (!MONEY.test(text) || known.length > 0) ? 1 : 0;
  };
  /** "截单" by itself, with no day behind it: what's before it says when. */
  const wants = (at: number): boolean => about[at] === 0 && !done(pieces[at]) && !whensIn(pieces[at + 1] ?? "").length;
  const out: string[] = [];
  let kind = -1;
  let text = "";
  for (let at = 0; at < pieces.length; at++) {
    const next = about.findIndex((one, n) => n >= at && one >= 0);
    const own =
      next === at
        ? // ("📍Metrotown 正门自取" is one, and "运费$5，满$60包邮")
          kind !== about[at] || (kind === 1 && (ENDS.test(text) || apart(text) > 0)) || (kind === 2 && idsIn(text).length > 0 && idsIn(pieces[at]).length > 0)
        : // (up to the next one's word, if nearer to it than to what's before, or if that one has no more room for it)
          next > at && ENDS.test(pieces[next]) && (whensIn(pieces[at]).length > 0 || idsIn(pieces[at]).length > 0 || MONEY.test(pieces[at])) && pieces.slice(at, next).every((one) => apart(one) <= apart(text)) && (wants(next) || room(kind, text, pieces[at]) < 1 + apart(text) - apart(pieces[next - 1])) && room(about[next], "", pieces.slice(at, next).join("")) > 0;
    if (kind >= 0 && own) {
      out.push(text);
      [text, kind] = ["", -1];
    }
    // (all up to the piece with the word, where there's no clause yet)
    const to = kind < 0 && next >= 0 ? next : at;
    text += pieces.slice(at, to + 1).join("");
    if (about[to] >= 0) kind = about[to];
    at = to;
  }
  return [...out, text].map((one) => one.trim()).filter(Boolean);
}
/** "Metrotown / Brentwood", "Coquitlam（周一 5点）；Surrey（周二）": the places of one line, each with its own words. */
const SEVERAL = /\s*[;；、]\s*|\s*\/(?!\d)\s*|(?<!\d)\/| (?:and|or) |\s*(?:或者?|以及)\s*|(?:^|\s|(?<!\d):)\s*\(?[1-9]\d?[.)](?!\d)\s*/gi;

/** A bracket whose other half went to another piece. */
const evened = (text: string): string => {
  const [open, shut] = [text.split(/[(（]/).length, text.split(/[)）]/).length];
  return shut > open ? text.replace(/[)）](?!.*[)）])/, " ") : open > shut ? text.replace(/[(（]/, " ") : text;
};
/** What's said in place of a place. */
const NO_PLACE = /另行|通知|待定|再定|再说|私信|私聊|联系|聯繫|群里|见群|\bt\.?b\.?[acd]\b|to be (?:announced|confirmed|decided)|let you know|message|\bdm\b|免费|\bfree\b|营业时间|(?:opening|business|store) hours/i;
/** Where the shop is, said without saying where: "到店自取", "我家楼下". */
const OURS = /^(?:(?:预[订定]|统一|全部|请|到|在|本|我|的) ?)*(?:小?店|家)?(?:[内內里中]|门口|門口|楼下|樓下)?$/;
/** One place's words, as a pickup line has them: when, and where. */
function placeIn(line: string): { time: string; day: string; place: string } {
  // (a day it's shut is no day to come)
  const said = line.replace(/[,，;；]?[^,，;；]*(?:休息|不营业|closed)[^,，;；]*/gi, "");
  const when = whensIn(said);
  // ("周六2-5点、周日11-1点", "Fri 4-7 / Sat 10-1": as it was written)
  const time = when.reduce((text, one, n) => `${text}${n && !/^\s*(?:[-–—~、,/&和及与到至]|and|to)?\s*$/i.test(said.slice(when[n - 1].to, one.at)) ? " " : n ? said.slice(when[n - 1].to, one.at) : ""}${one.text}`, "");
  return { time, day: when[0]?.said ?? "", place: trimmed(evened(without(said)).replace(/【[^】]*】/g, " ").replace(LEADS, " ").replace(/[在@](?= ?[\p{L}])/gu, " ").replace(/[(（][\s,，;；]*[)）]/g, " ").replace(/(?:^|[,，:：;；])\s*(?=[,，:：;；])/g, "").replace(/\s+/g, " ")) };
}
/** Some place we know, short enough to be one's name. */
const isPlace = (place: string): boolean => placesIn(place).length === 1 && Array.from(place).reduce((n, one) => n + (CJK.test(one) ? 2 : 1), 0) <= 40;

/** Whether it says when the list closes. */
const saidCloses = (line: string): boolean => (CLOSES.test(line) || WINDOW.test(line)) && whensIn(line, true).length > 0;
export const saysCloses = (raw: string): boolean => saidCloses(plain(raw.slice(0, 400)));
/** …or when or where it's picked up: nothing that's said of the good above it (paste.ts). */
export function saysTerms(raw: string): boolean {
  const line = plain(raw.slice(0, 400));
  return line.startsWith("⌖") || saidCloses(line) || (PICKS.test(line) && (whensIn(line).length > 0 || placesIn(line).length > 0));
}

export function termsOf(text: string, now: number): Terms {
  const today = vancouverDay(now);
  const said = asSeen(text.slice(0, 20_000)).split(/\r?\n/).map(plain).flatMap((line) => line.match(LONG) ?? []).flatMap((line) => line.split(SENTENCES)).filter((line) => line.trim()).flatMap(clauses);
  let closesAt: number | null = null;
  const points: TermsPoint[] = [];
  let hours = "";
  /** where bringing it goes and for how much, a line's each; and what's said with no place, which goes for all of them */
  const rules: { areas: string[]; fee: number | null; min: number | null; freeFrom: number | null }[] = [];
  const all: { fee: number | null; min: number | null; freeFrom: number | null } = { fee: null, min: null, freeFrom: null };
  /** "取货地点", and the places on the lines under it */
  let listing = false;
  /** the places the line before this one named */
  let named: TermsPoint[] = [];
  for (const line of said) {
    const before = named;
    named = [];
    const window = !CLOSES.test(line) && WINDOW.test(line);
    const last = window ? /(?:到|至|[-–—~]|(?<![a-z])(?:to|until|till|through)(?![a-z]))(?=\s*[^-–—~]*$)/i.exec(line) : null;
    // ("下单时间：周五晚8点前")
    const closes = window ? (last ?? /前|止|(?<![a-z])(?:by|before)(?![a-z])/i.exec(line)) : CLOSES.exec(line);
    if (window && !closes) continue;
    if (closes) {
      if (closesAt !== null || DAY_BEFORE.test(line)) continue;
      // the time that stands nearest to the word
      // (after "截单：", what follows it)
      const label = /^\s*(?:时间|時間|time|date)?\s*[:：]/i.test(line.slice(closes.index + closes[0].length));
      const end = closes.index + closes[0].length;
      const near = last
        ? whensIn(line.slice(end), true).map((when) => ({ ...when, day: when.day ?? whensIn(line.slice(0, closes.index), true).pop()?.day ?? null }))[0]
        : whensIn(line, true)
            .filter((when) => when.day !== "often")
            .map((when) => ({ when, far: Math.min(Math.abs(when.at - end), Math.abs(closes.index - when.to)) + (label && when.at < closes.index ? 1_000 : 0) }))
            .sort((a, b) => a.far - b.far)[0]?.when;
      if (near && near.day !== "often") {
        const clock = clockOf(near);
        const day = near.day ? dayOf(near.day, today) : today;
        if (clock && day) {
          let at = vancouverTime(day, ...clock);
          // (a time already past today is tomorrow's; a weekday's, next week's; a date's, over)
          if (at <= now && !(near.day && typeof near.day === "object" && "d" in near.day)) at = vancouverTime(dayAfter(day, near.day && typeof near.day === "object" && "week" in near.day ? 7 : 1), ...clock);
          if (at > now && at - now <= OPEN_FOR_MAX_MS) closesAt = at;
        }
      }
      continue;
    }
    const spot = line.replace(SOMEBODY, "");
    const here = placeIn(spot);
    // ("Pickup at Steveston Village. Fri 4-7 / Sat 10-1": its hours, by themselves)
    if (here.time && !here.place && before.length && !PICKS.test(line) && !brings(line)) {
      for (const point of before) point.hours ||= here.time;
      continue;
    }
    const under: boolean = listing && !brings(line) && isPlace(here.place);
    listing = under;
    if ((PICKS.test(line) || WHERE.test(line) || under) && !/\$/.test(line)) {
      // "列治文/本拿比 周日 11:00", "Coquitlam（周一 5点）；Surrey（周二）": places, each at its own time or all at one
      const pieces = cutAt(spot, SEVERAL).map(([from, to]) => placeIn(spot.slice(from, to))).filter(({ place, time }) => place || time);
      if (!pieces.length) listing = true;
      const several = pieces.length > 1 && pieces.every(({ place }) => isPlace(place));
      const times = pieces.filter(({ time }) => time);
      for (const { place: all, time } of several ? pieces.map((one) => ({ ...one, time: times.length === 1 ? times[0].time : one.time && !one.day && pieces[0].day ? `${pieces[0].day} ${one.time}` : one.time })) : [here]) {
        // ("列治文三号路，时间私聊": the one without the other)
        const place = NO_PLACE.test(all) ? trimmed(all.split(",").filter((one) => !NO_PLACE.test(one)).join(",")) : all;
        const street = STREET.exec(place)?.[0] ?? "";
        const area = placesIn(place)[0] ?? "";
        if (!place || NO_PLACE.test(place) || (!area && !street && (OURS.test(place) || Array.from(place).length > 24 || !/[\p{L}]/u.test(place)))) {
          hours ||= time;
          continue;
        }
        const known = areas.find(({ id }) => id === area);
        // (a street and number is the address; the place goes by its area)
        const name = street && known ? (CJK.test(line) ? known.zh : known.en) : place;
        // (said twice: what the second adds)
        const point = points.find((one) => one.name === name) ?? { name: Array.from(name).slice(0, 40).join(""), area, address: "", hours: "" };
        point.address ||= street ? place : "";
        point.hours ||= time;
        if (!points.includes(point)) points.push(point);
        named.push(point);
      }
      continue;
    }
    if (brings(line) && !NOT_BRINGS.test(line)) {
      // (so much by how far: no one fee)
      if ((line.match(/\d ?(?:km|公里)/gi)?.length ?? 0) > 1) continue;
      const { each, fee, freeFrom, min } = feesIn(line);
      if (fee === null && freeFrom === null && min === null && each.every((one) => one.fee === null && one.freeFrom === null)) continue;
      if (each.length) rules.push(...each.map((one) => ({ areas: one.areas, fee: one.fee ?? fee, min, freeFrom: one.freeFrom ?? freeFrom })));
      else [all.fee, all.min, all.freeFrom] = [fee ?? all.fee, min ?? all.min, freeFrom ?? all.freeFrom];
    }
  }
  // ("Burnaby" on one line and "Metrotown, Burnaby" on another are one place: the one that says where)
  const places = points.filter((point) => {
    const only = !point.address && areas.some(({ id, zh, en }) => id === point.area && [zh, en.toLowerCase()].includes(point.name.toLowerCase()));
    const where = only && points.find((other) => other !== point && other.area === point.area);
    if (where) where.hours ||= point.hours;
    return !where;
  });
  if (hours) for (const point of places) point.hours ||= hours;
  const kept = rules.length ? rules : all.fee !== null || all.min !== null || all.freeFrom !== null ? [{ areas: [] as string[], fee: null, min: null, freeFrom: null }] : [];
  const delivery = kept.map((one) => ({ areas: one.areas, fee: one.fee ?? all.fee ?? 0, min: one.min ?? all.min ?? 0, freeFrom: one.freeFrom ?? all.freeFrom }));
  return { closesAt, points: places.slice(0, 6), delivery };
}
