// What a pasted list says besides its goods (把接龙搬过来, T120; the goods: src/engine/paste.ts): until when it takes
// orders, where and when it's picked up, what bringing it costs. Read by rules as the goods are, and only offered: each is
// a line with a tick on the merchant's page (src/client/ui/PasteSheet.tsx), so one read wrong is seen before it counts.
import { NAMES } from "./area-of";
import { areas } from "./areas";
import { MONEY_MAX, OPEN_FOR_MAX_MS } from "./offer";
import { dayAfter, realDay, vancouverDay, vancouverTime } from "./time";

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
const HOURS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
const plain = (raw: string): string => raw.replace(/十[一二]?|[一二两兩三四五六七八九](?=[点點](?!心))/g, (n, at: number, all: string) => (/^[点點](?!心)/.test(all.slice(at + n.length)) ? String(/[两兩]/.test(n) ? 2 : HOURS.indexOf(n)) : n)).replace(/[\u2460-\u2473\u24f5-\u24fe\u2776-\u2793]/g, "; ").normalize("NFKC").replace(/(?![©®])[\p{Extended_Pictographic}\u{1f3fb}-\u{1f3ff}\ufe0f\u200d]/gu, " ").replace(/\s+/g, " ").trim();
const CJK = /[\u3400-\u9fff]/;

// ---------- a day and a time, as people write them ----------

const WEEK = "一二三四五六日";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
/** Days that are no one day ("每天", "周一至周五", "weekends"): when it can be picked up, never when a list closes. */
const EN_DAY = String.raw`(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?`;
const OFTEN = String.raw`每天|每日|天天|每(?:周|週|星期)[一二三四五六日天](?:[、,，]?[一二三四五六日天])*|(?:周|週)末|平日|工作日|(?:周|週|星期)[一二三四五六日天] ?(?:至|到|-|~|–) ?(?:周|週|星期)?[一二三四五六日天]|every ?day|daily|weekdays?|weekends?|(?:every )?${EN_DAY} ?(?:-|–|to|through|thru|&|and) ?${EN_DAY}(?![a-z])|every ${EN_DAY}(?![a-z])`;
const OFTEN_ONLY = new RegExp(`^(?:${OFTEN})$`, "i");
/** …but for "每周三", "every Friday": the next one. */
const anyDay = (day: string): boolean => OFTEN_ONLY.test(day) && !/^(?:每(?:周|週|星期)[一二三四五六日天]|every [a-z]+)$/i.test(day);
const DAY = String.raw`${OFTEN}|(?:本|这个?|這個?|下个?|下個?)?(?:周|週|星期|礼拜|禮拜)[一二三四五六日天]|今天|今日|今晚|明天|明日|明晚|后天|後天|\d{1,2} ?月 ?\d{1,2} ?[日号號]?|(?<![\d$])\d{1,2}\/\d{1,2}(?!\d)|(?<![\d$.])(?:1[0-2]|0?[1-9])\.(?:3[01]|[12]\d|0?[1-9])(?![\d.])(?= ?(?:$|[,，]|[凌早上中下傍晚夜]|\d{1,2}[:点點]|日|号))|(?<![\d$])\d{1,2} ?[号號](?!楼|店|铺)|(?:next )?(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?(?![a-z])\.?|(?:${MONTHS.join("|")})[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?|today|tonight|tomorrow`;
const PART = "凌晨|早上|早|上午|中午|下午|傍晚|晚上|晚间|晚|夜里";
const CLOCK = String.raw`(?:noon|midnight|正午|午夜|零[点點]|\d{1,2}(?::\d{2}| ?[点點](?:半|\d{1,2}分?)?)? ?(?:[ap]\.?m\.?)?)`;
// (from where something stands: a space before a date would leave its month to be an hour)
const WHEN = new RegExp(String.raw`(?=\S)(?:(?<day>${DAY})(?:日|早上?)?(?: ?[(（][^)）]{1,8}[)）])?[ ,，]*(?:at |by |before |between |from |after |until |till |@ ?)?)?(?<part>${PART})? ?(?<clock>${CLOCK})?(?: ?(?:-|~|–|—|到|至|to|and) ?(?:${PART})? ?${CLOCK})?(?: ?(?:以后|以後|之后|后|後|以前)(?!天)| onwards?)?`, "gi");

interface When {
  at: number;
  text: string;
  day: string;
  part: string;
  clock: string;
}
/** Every day or time a line names, where it stands in it. */
function whensIn(line: string): When[] {
  const out: When[] = [];
  for (const m of line.matchAll(WHEN)) {
    const { day = "", part = "", clock = "" } = m.groups!;
    // (a number alone is no time: it has a day before it, a part of the day, or its own 点, :00 or pm)
    if (!m[0].trim() || (!day && !(clock && (part || /[:点點]|m|noon|午/i.test(clock))))) continue;
    const one: When = { at: m.index + (m[0].length - m[0].trimStart().length), text: m[0].trim().replace(/[\s,，]*(?:(?<![a-z])(?:at|by|before|between|from|after|until|till)|@)$/i, ""), day, part, clock };
    const last = out[out.length - 1];
    const between = last ? line.slice(last.at + last.text.length, one.at) : "x";
    // ("Wed Dec 30 at 9 pm", "1月4日 周一 17:30": one day said twice, and its hour)
    if (last && !last.clock && /^[\s,，]*(?:at |by |before |between |from |after |until |till |@ ?)?$/i.test(between) && (!one.day || (!!last.day && /\d/.test(one.day) !== /\d/.test(last.day))))
      out[out.length - 1] = { at: last.at, text: line.slice(last.at, one.at + one.text.length), day: one.day && /\d/.test(one.day) ? one.day : last.day || one.day, part: one.part || last.part, clock: one.clock };
    else if (last && last.clock && !last.day && one.day && !one.clock && /^[\s,，]*(?:on )?$/i.test(between)) out[out.length - 1] = { ...last, text: line.slice(last.at, one.at + one.text.length), day: one.day };
    else out.push(one);
  }
  return out;
}

/** The day named, as "2026-12-25": the next one there is. */
function dayOf(said: string, today: string): string | null {
  const text = said.toLowerCase();
  if (!text) return null;
  if (/今|today|tonight/.test(text)) return today;
  if (/明|tomorrow/.test(text)) return dayAfter(today, 1);
  if (/[后後]天/.test(text)) return dayAfter(today, 2);
  // (Monday is 0)
  const now = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const zh = /(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])/.exec(text)?.[1];
  const en = DAYS.findIndex((day) => new RegExp(`\\b${day}`).test(text));
  const week = zh ? WEEK.indexOf(zh === "天" ? "日" : zh) : en;
  if (week >= 0) return dayAfter(today, /^(?:下|next)/.test(text) ? 7 - now + week : (week - now + 7) % 7);
  const pad = (n: number) => String(n).padStart(2, "0");
  const month = MONTHS.findIndex((one) => text.startsWith(one));
  const [a, b] = (text.match(/\d{1,2}/g) ?? []).map(Number);
  const [m, d] = month >= 0 ? [month + 1, a] : b === undefined ? [0, a] : [a, b];
  const [year, thisMonth] = today.split("-").map(Number);
  if (!m) {
    // "25号": this month's, or the next one's
    const here = `${year}-${pad(thisMonth)}-${pad(d)}`;
    if (realDay(here) && here >= today) return here;
    const next = thisMonth === 12 ? `${year + 1}-01-${pad(d)}` : `${year}-${pad(thisMonth + 1)}-${pad(d)}`;
    return realDay(next) ? next : null;
  }
  const here = `${year}-${pad(m)}-${pad(d)}`;
  const day = realDay(here) && here >= today ? here : `${year + 1}-${pad(m)}-${pad(d)}`;
  return realDay(day) ? day : null;
}
/** The hour and minute said; one with nothing to tell morning from evening is the evening's (a list closes at 8 at night). */
function clockOf({ part, clock }: When): [number, number] | null {
  if (/noon|正午/i.test(clock)) return [12, 0];
  if (/midnight|午夜|零/i.test(clock)) return [23, 59];
  const m = /^(\d{1,2})(?::(\d{2})| ?[点點](?:(半)|(\d{1,2}))?)? ?([ap])?/i.exec(clock);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[3] ? 30 : Number(m[2] ?? m[4] ?? 0);
  const half = m[5]?.toLowerCase();
  const morning = half === "a" || /凌晨|早|上午/.test(part);
  // ("周四晚12点" is the end of Thursday)
  if (/晚|夜/.test(part) && hour === 12) return [23, 59];
  if (half === "a" && hour === 12) hour = 0;
  else if (!morning && hour < 12 && (half === "p" || /下午|傍晚|晚|夜/.test(part) || (/中午/.test(part) && hour < 3) || (!part && !half && !m[2] && hour > 0))) hour += 12;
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

/** "列治文$5 温哥华、本拿比$8", "Richmond, Burnaby $10; Vancouver $7": what each area costs, where every one named has its fee. */
function feesIn(line: string): { areas: string[]; fee: number }[] {
  const named = namedIn(line);
  const fees: (number | null)[] = [];
  for (let at = named.length - 1; at >= 0; at--) {
    const after = line.slice(named[at].to, named[at + 1]?.from);
    const own = /^ ?(?:内|內|地区|市区|市)? ?(?:免费|免費|免运费?|(?:is |are )?free)(?![^\d]{0,12}\d)/i.test(after) ? 0 : cents(/^(?:(?!满|滿|over|above|free|免)[^\d]){0,6}\$? ?(\d+(?:\.\d{1,2})?)(?! ?(?:(?:刀|元)?(?:以上|起)|km|公里|min|分))/i.exec(after)?.[1]);
    // (and those before it with nothing but a comma between)
    fees[at] = own ?? (/^[\s,，、/&和与及]*(?:and |or )?$/i.test(after) ? (fees[at + 1] ?? null) : null);
  }
  const by = new Map<number, string[]>();
  for (const [at, { id }] of named.entries()) if (fees[at] !== null) by.set(fees[at]!, [...new Set([...(by.get(fees[at]!) ?? []), id])]);
  return new Set(named.map(({ id }) => id)).size > 1 && fees.every((one) => one !== null) ? [...by].map(([fee, ids]) => ({ areas: ids.filter(Boolean), fee })) : [];
}

const CLOSES = /截单|截單|截止|截团|截團|结单|收单|停止接龙|接[龙龍](?:到|至)|(?:接[龙龍]|下单|预[订定]|报名)[^,，。]{0,14}(?:结束|結束|为止|為止)|之?前(?:接[龙龍]|下单|下單|预[订定]|报名|付款)|deadline|(?:pre-?)?orders? (?:by|before|until|till|due|no later than)|orders? close|\bclos(?:es?|ing)\b(?! time)|截(?=\s*(?:$|[,，。;；)）]))|cut ?-?off|last call/i;
const PICKS = /自提|自取|取货|取貨|取餐|提货|提貨|交货|交貨|面交|来取|來取|\p{L}取(?=\s*(?:$|[,，。;；()（）]))|pick ?-?up|\bcollect(?:ion)?\b|meet ?-?up/iu;
/** "Made the morning you pick up", "text us before you pick up": somebody does it, and what stands before that isn't where. */
const SOMEBODY = /[^,;:.(]*(?<![a-z])(?:you|we|i|they|to|can|please|must) (?=pick ?-?up)/i;
/** A line that says where, by itself: "地址：列治文 No.3 Rd". */
const WHERE = /^(?:地址|地点|地點|店址|位置|location|address|where)\s*[:：]/i;
const BRINGS = /送货|送貨|配送|外送|运费|運費|邮费|免运|免運|包邮|起送|deliver|shipping/i;
/** "满$50免费送 Richmond": bringing it, where the line says to where ("满$50免费送小菜" gives something away). */
const FREE_TO = /免费送|免費送|包送|可送|送到|送至/;
const brings = (line: string): boolean => BRINGS.test(line) || (FREE_TO.test(line) && idsIn(line).some(Boolean));
/** "5pm the day before": before a day it doesn't name. */
const DAY_BEFORE = /the (?:day|night) before|(?:day|hours?|hrs) (?:in advance|ahead|prior)|前一[天日晚]|提前/i;
const NOT_BRINGS = /不送|不配送|不包送|no deliver|只能自提|仅限自提/i;
/** What goes before a place or a time ("取货地点：", "pickup at"), to be taken off. */
const LEADS = /(?:自提|自取|取货|取貨|取餐|提货|提貨)(?:地点|地點|地址|时间|時間|点|點|处)?|pick ?-?up(?: (?:location|address|times?|date|window|hours|spot|point)s?)?|地点|地點|店址|地址|位置|时间|時間|交货|交貨|面交|来取|來取|现场|現場|取(?=\s*(?:$|[,，。;；)）]))|均可?|都(?:可以?|行)|location|address|where|meet ?-?up|collect(?:ion)?|仅限|仅|只限|只|可以|也可|可|(?<![\p{L}])(?:at|in|on|from|only|between|is|near)(?![\p{L}])/giu;
const trimmed = (text: string): string => text.replace(/^[\s\-–—•·|/,，.。:：;；、&+=()（）]+|[\s\-–—•·|/,，.。:：;；、&+=(（]+$/g, "").trim();
/** With no number of a street in it (the way a shop that sells from home writes where). */
const STREET = /(?:#?\d{1,4} ?- ?)?\d{2,5} +(?:no\.? ?\d|[A-Z][\p{L}'.]*)(?: [\p{L}\d'.#-]+){0,5}/iu;

const cents = (text: string | undefined): number | null => {
  const value = text === undefined ? NaN : Math.round(Number(text) * 100);
  return value >= 0 && value <= MONEY_MAX ? value : null;
};

const kindsOf = (line: string): number => [CLOSES.test(line), PICKS.test(line) || WHERE.test(line), brings(line)].filter(Boolean).length;
/** A line that says two things, in two ("周四晚10点截单，周六自取"); what says neither goes with the one before it ("Pickup Sunday 1-4 pm, Mount Pleasant"). */
function clauses(line: string): string[] {
  if (kindsOf(line) < 2) return [line];
  const out: string[] = [];
  for (const piece of line.split(/[,，。;；|]|\. |(?<=[单單止])\s+/).map((one) => one.trim()).filter(Boolean)) {
    if (out.length && (!kindsOf(piece) || !kindsOf(out[out.length - 1]))) out[out.length - 1] += `, ${piece}`;
    else out.push(piece);
  }
  return out;
}
/** "Metrotown / Brentwood", "Coquitlam（周一 5点）；Surrey（周二）": the places of one line, each with its own words. */
const SEVERAL = /\s*[;；、]\s*|\s*\/(?!\d)\s*|(?<!\d)\/| (?:and|or) /i;

/** A bracket whose other half went to another piece. */
const evened = (text: string): string => {
  const [open, shut] = [text.split(/[(（]/).length, text.split(/[)）]/).length];
  return shut > open ? text.replace(/[)）](?!.*[)）])/, " ") : open > shut ? text.replace(/[(（]/, " ") : text;
};
/** What's said in place of a place. */
const NO_PLACE = /另行|通知|待定|再定|再说|私信|私聊|联系|聯繫|群里|见群|\bt\.?b\.?[acd]\b|to be (?:announced|confirmed|decided)|let you know|message|\bdm\b|免费|\bfree\b|营业时间|(?:opening|business|store) hours/i;
/** One place's words, as a pickup line has them: when, and where. */
function placeIn(line: string): { time: string; day: string; place: string } {
  // (a day it's shut is no day to come)
  const said = line.replace(/[,，;；]?[^,，;；]*(?:休息|不营业|closed)[^,，;；]*/gi, "");
  const when = whensIn(said);
  let rest = said;
  for (const one of when) rest = rest.replace(one.text, " ");
  // ("周六 14:00-17:00" is said as it was written)
  return { time: when.map((one) => one.text).join(" "), day: when[0]?.day ?? "", place: trimmed(evened(rest).replace(/【[^】]*】/g, " ").replace(LEADS, " ").replace(/[在@](?= ?[\p{L}])/gu, " ").replace(/[(（][\s,，;；]*[)）]/g, " ").replace(/(?:^|[,，:：;；])\s*(?=[,，:：;；])/g, "").replace(/\s+/g, " ")) };
}
/** Some place we know, short enough to be one's name. */
const isPlace = (place: string): boolean => placesIn(place).length === 1 && Array.from(place).reduce((n, one) => n + (CJK.test(one) ? 2 : 1), 0) <= 40;

export function termsOf(text: string, now: number): Terms {
  const today = vancouverDay(now);
  const said = text.slice(0, 20_000).split(/\r?\n/).map(plain).filter(Boolean).flatMap((line) => line.split(/(?<=[^\s.]{2}[.!])(?<!\b(?:no|st|rd|ave|dr|mt|blvd|mon|tues?|wed|thu(?:rs)?|fri|sat|sun|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.) (?=[A-Z$])|(?<=[。！])\s*/i)).filter((line) => line.trim()).flatMap(clauses);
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
    const closes = CLOSES.exec(line);
    if (closes) {
      if (closesAt !== null || DAY_BEFORE.test(line)) continue;
      // the time that stands nearest to the word
      // (after "截单：", what follows it)
      const label = /^\s*(?:时间|時間|time|date)?\s*[:：]/i.test(line.slice(closes.index + closes[0].length));
      const near = whensIn(line)
        .filter((when) => !anyDay(when.day))
        .map((when) => ({ when, far: Math.min(Math.abs(when.at - closes.index - closes[0].length), Math.abs(closes.index - when.at - when.text.length)) + (label && when.at < closes.index ? 1_000 : 0) }))
        .sort((a, b) => a.far - b.far)[0]?.when;
      if (near) {
        // ("周四中午截单": noon; "周四早上": by the end of it)
        const clock = near.clock ? clockOf(near) : ((/中午|早|上午/.test(near.part) ? [12, 0] : /下午/.test(near.part) ? [18, 0] : [23, 59]) as [number, number]);
        const day = near.day ? dayOf(near.day, today) : today;
        if (clock && day) {
          let at = vancouverTime(day, ...clock);
          // (a time already past today is tomorrow's; a weekday's, next week's)
          if (at <= now) at = vancouverTime(dayAfter(day, near.day && !/今|today|tonight/i.test(near.day) ? 7 : 1), ...clock);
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
      const pieces = spot.split(SEVERAL).map(placeIn).filter(({ place, time }) => place || time);
      if (!pieces.length) listing = true;
      const several = pieces.length > 1 && pieces.every(({ place }) => isPlace(place));
      const times = pieces.filter(({ time }) => time);
      for (const { place, time } of several ? pieces.map((one) => ({ ...one, time: times.length === 1 ? times[0].time : one.time && !one.day && pieces[0].day ? `${pieces[0].day} ${one.time}` : one.time })) : [here]) {
        const street = STREET.exec(place)?.[0] ?? "";
        const area = placesIn(place)[0] ?? "";
        if (!place || NO_PLACE.test(place) || (!area && !street && (Array.from(place).length > 24 || !/[\p{L}]/u.test(place)))) {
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
      const freeFrom = cents((/(?:满|滿|over|above|超过) ?\$? ?(\d+(?:\.\d{1,2})?)(?=[^\d]{0,8}(?:免|包邮|包郵|free))/i.exec(line) ?? /(?:免运费?|免運費?|免费送货|包邮|free)[^\d$]{0,40}\$? ?(\d+(?:\.\d{1,2})?)/i.exec(line) ?? /\$ ?(\d+(?:\.\d{1,2})?) ?(?:以上|\+)?[^\d]{0,4}(?:免|包邮|free)/i.exec(line))?.[1]);
      const min = cents((/(\d+(?:\.\d{1,2})?) ?(?:刀|元)?(?:以上)?(?:起送|起订)/.exec(line) ?? /(?:起送|起订|minimum|min\.?)(?: order)?[^\d]{0,6}\$? ?(\d+(?:\.\d{1,2})?)/i.exec(line))?.[1]);
      // (the number with a money sign first: "within 10 km $6")
      const fee = cents(
        (/(?<!free )(?:运费|運費|送货费?|送貨費?|配送费?|外送费?|邮费|deliver(?:y|ies)?(?: fee)?|shipping(?: fee)?)(?:(?!over|above|from|free)[^$满滿免,，;；]){0,30}\$ ?(\d+(?:\.\d{1,2})?)(?! ?(?:刀|元)?(?:以上|起))/i.exec(line) ??
          /(?<!free )(?:运费|運費|送货费?|送貨費?|配送费?|外送费?|邮费|delivery(?: fee)?|shipping(?: fee)?)(?:(?!over|above|from)[^\d$满滿免起,，]){0,8}\$? ?(\d+(?:\.\d{1,2})?)(?![\d.]| ?(?:(?:刀|元)?(?:以上|起)|km|公里|min|分|小时|hour|%))/i.exec(line) ??
          /\$ ?(\d+(?:\.\d{1,2})?) (?:flat )?(?:delivery|shipping)/i.exec(line) ??
          /(?:otherwise|under that|否则|不满|未满|不足)[^\d$]{0,10}\$ ?(\d+(?:\.\d{1,2})?)/i.exec(line))?.[1],
      );
      // (so much by how far: no one fee)
      if ((line.match(/\d ?(?:km|公里)/gi)?.length ?? 0) > 1) continue;
      const each = feesIn(line);
      if (freeFrom === null && min === null && fee === null && !each.length) continue;
      const where = idsIn(line).filter(Boolean);
      if (each.length) rules.push(...each.map((one) => ({ ...one, min, freeFrom })));
      else if (where.length) rules.push({ areas: where, fee, min, freeFrom });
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
