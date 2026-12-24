// What a pasted list says besides its goods (把接龙搬过来, T120; the goods: src/engine/paste.ts): until when it takes
// orders, where and when it's picked up, what bringing it costs. Read by rules as the goods are, and only offered: each is
// a line with a tick on the merchant's page (src/client/ui/PasteSheet.tsx), so one read wrong is seen before it counts.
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
const plain = (raw: string): string => raw.normalize("NFKC").replace(/(?![©®])[\p{Extended_Pictographic}\u{1f3fb}-\u{1f3ff}\ufe0f\u200d]/gu, " ").replace(/\s+/g, " ").trim();
const CJK = /[\u3400-\u9fff]/;

// ---------- a day and a time, as people write them ----------

const WEEK = "一二三四五六日";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY = String.raw`(?:本|这个?|這個?|下个?|下個?)?(?:周|週|星期|礼拜|禮拜)[一二三四五六日天]|今天|今日|今晚|明天|明日|明晚|后天|後天|\d{1,2} ?月 ?\d{1,2} ?[日号號]?|(?<![\d$])\d{1,2}\/\d{1,2}(?!\d)|(?<![\d$])\d{1,2} ?[号號](?!楼|店|铺)|(?:next )?(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?(?![a-z])\.?|(?:${MONTHS.join("|")})[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?|today|tonight|tomorrow`;
const PART = "凌晨|早上|早|上午|中午|下午|傍晚|晚上|晚间|晚|夜里";
const CLOCK = String.raw`(?:\d{1,2}(?::\d{2}| ?[点點](?:半|\d{1,2}分?)?)? ?(?:[ap]\.?m\.?)?)`;
const WHEN = new RegExp(String.raw`(?:(?<day>${DAY})(?:日|早上?)?(?: ?[(（][^)）]{1,8}[)）])?[ ,，]*(?:at |by |before )?)?(?<part>${PART})? ?(?<clock>${CLOCK})?(?: ?(?:-|~|–|—|到|至|to|and) ?(?:${PART})? ?${CLOCK})?`, "gi");

interface When {
  at: number;
  text: string;
  day: string;
  part: string;
  clock: string;
}
/** Every day or time a line names, where it stands in it. */
const whensIn = (line: string): When[] =>
  [...line.matchAll(WHEN)].flatMap((m) => {
    const { day = "", part = "", clock = "" } = m.groups!;
    // (a number alone is no time: it has a day before it, a part of the day, or its own 点, :00 or pm)
    if (!m[0].trim() || (!day && !(clock && (part || /[:点點]|m/i.test(clock))))) return [];
    return [{ at: m.index + (m[0].length - m[0].trimStart().length), text: m[0].trim(), day, part, clock }];
  });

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

const PLACES: [string, RegExp][] = [
  ["richmond", /列治文|richmond/i],
  ["burnaby", /本拿比|本那比|burnaby|metrotown|铁道镇|鐵道鎮|lougheed/i],
  ["new-westminster", /新西敏|二埠|new west/i],
  ["tri-cities", /高[贵貴]林|coquitlam|port moody|满地宝|三联市|tri-?cit/i],
  ["surrey-delta", /素里|surrey|三角洲|delta|白石|white rock/i],
  ["langley", /[兰蘭]里|langley/i],
  ["north-shore", /北[温溫]|西[温溫]|北岸|north ?van|west ?van|north shore/i],
  ["downtown", /市中心|downtown|\bdt\b/i],
  ["vancouver-east", /[温溫]东|东[温溫]|[温溫]哥[华華][东東][区區]|east van/i],
  ["vancouver-west", /[温溫]哥[华華]西[区區]|温西|\bubc\b|kerrisdale|oakridge|marpole/i],
];
const placesIn = (line: string): string[] => PLACES.filter(([, is]) => is.test(line)).map(([id]) => id);
/** The city itself, with no side of it said. */
const CITY = /(?<!north |west |大)(?:[温溫]哥[华華](?![东東西市])|vancouver(?! (?:east|west)))/i;

/** "列治文$5 温哥华$8": what each area costs, where every one named has its own. */
function feesIn(line: string): { areas: string[]; fee: number }[] {
  const named = [...PLACES, ["vancouver", CITY] as [string, RegExp]]
    .flatMap(([id, is]) => {
      const m = is.exec(line);
      return m ? [{ id, from: m.index, to: m.index + m[0].length }] : [];
    })
    .sort((a, b) => a.from - b.from);
  const each = named.map(({ id, to }, at) => ({ areas: [id], fee: cents(/^[^\d]{0,6}\$? ?(\d+(?:\.\d{1,2})?)(?! ?(?:刀|元)?(?:以上|起))/.exec(line.slice(to, named[at + 1]?.from))?.[1]) }));
  return each.length > 1 && each.every((one): one is { areas: string[]; fee: number } => one.fee !== null) ? each : [];
}

const CLOSES = /截单|截單|截止|截团|截團|结单|停止接龙|deadline|order(?:s)? by|orders? close|\bcloses?\b|cut ?-?off/i;
const PICKS = /自提|自取|取货|取貨|取餐|提货|提貨|pick ?-?up/i;
const BRINGS = /送货|送貨|配送|外送|运费|運費|邮费|免运|免運|包邮|起送|deliver|shipping/i;
const NOT_BRINGS = /不送|不配送|不包送|no deliver|只能自提|仅限自提/i;
/** What goes before a place or a time ("取货地点：", "pickup at"), to be taken off. */
const LEADS = /(?:自提|自取|取货|取貨|取餐|提货|提貨)(?:地点|地點|地址|时间|時間|点|點|处)?|pick ?-?up(?: (?:location|address|time|spot|point))?|地点|地點|地址|时间|時間|location|address|仅限|仅|只限|只|可以|也可|可|(?<![\p{L}])(?:at|in|on|from|only)(?![\p{L}])/giu;
const trimmed = (text: string): string => text.replace(/^[\s\-–—•·|/,，.。:：;；、&+=()（）]+|[\s\-–—•·|/,，.。:：;；、&+=(（]+$/g, "").trim();
/** With no number of a street in it (the way a shop that sells from home writes where). */
const STREET = /(?:#?\d{1,4} ?- ?)?\d{2,5} +(?:no\.? ?\d|[A-Z][\p{L}'.]*)(?: [\p{L}\d'.#-]+){0,5}/iu;

const cents = (text: string | undefined): number | null => {
  const value = text === undefined ? NaN : Math.round(Number(text) * 100);
  return value >= 0 && value <= MONEY_MAX ? value : null;
};

/** The words between marks, for a line that says two things ("周四晚10点截单，周六自取"). */
const clauses = (line: string): string[] => ((CLOSES.test(line) ? 1 : 0) + (PICKS.test(line) ? 1 : 0) + (BRINGS.test(line) ? 1 : 0) > 1 ? line.split(/[,，。;；|]|\. |(?<=[单單止])\s+/) : [line]).map((one) => one.trim()).filter(Boolean);

export function termsOf(text: string, now: number): Terms {
  const today = vancouverDay(now);
  const said = text.slice(0, 20_000).split(/\r?\n/).map(plain).filter(Boolean).flatMap(clauses);
  let closesAt: number | null = null;
  const points: TermsPoint[] = [];
  let hours = "";
  let apart: TermsDelivery[] = [];
  let bring: TermsDelivery | null = null;
  for (const line of said) {
    const closes = CLOSES.exec(line);
    if (closes && closesAt === null) {
      // the time that stands nearest to the word
      const near = whensIn(line).map((when) => ({ when, far: Math.min(Math.abs(when.at - closes.index - closes[0].length), Math.abs(closes.index - when.at - when.text.length)) })).sort((a, b) => a.far - b.far)[0]?.when;
      if (near) {
        const clock = near.clock ? clockOf(near) : ([23, 59] as [number, number]);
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
    if (PICKS.test(line) && !/\$/.test(line)) {
      const when = whensIn(line);
      // ("周六 14:00-17:00" is said as it was written)
      const time = when.map((one) => one.text).join(" ");
      let rest = line;
      for (const one of when) rest = rest.replace(one.text, " ");
      const place = trimmed(rest.replace(/【[^】]*】/g, " ").replace(LEADS, " ").replace(/在(?=[\p{L}])/gu, " ").replace(/\s+/g, " "));
      const found = placesIn(place);
      if (!place || (!found.length && !STREET.test(place) && (Array.from(place).length > 24 || !/[\p{L}]/u.test(place)))) {
        hours ||= time;
        continue;
      }
      // "列治文/本拿比": two places
      const several = place.split(/[/、]| (?:and|or) /).map(trimmed).filter(Boolean);
      const each = several.length > 1 && several.every((one) => placesIn(one).length === 1 && Array.from(one).length <= (CJK.test(one) ? 16 : 32)) ? several : [place];
      for (const one of each) {
        const street = STREET.exec(one)?.[0] ?? "";
        const area = placesIn(one)[0] ?? "";
        const known = areas.find(({ id }) => id === area);
        // (a street and number is the address; the place goes by its area)
        const name = street && known ? (CJK.test(line) ? known.zh : known.en) : one;
        const same = points.find((point) => point.name === name);
        // (said twice: what the second adds)
        if (same) {
          same.address ||= street ? one : "";
          same.hours ||= time;
        } else points.push({ name: Array.from(name).slice(0, 40).join(""), area, address: street ? one : "", hours: time });
      }
      continue;
    }
    if (BRINGS.test(line) && !NOT_BRINGS.test(line)) {
      const freeFrom = cents((/(?:满|滿|over|above|超过) ?\$? ?(\d+(?:\.\d{1,2})?)(?=[^\d]{0,8}(?:免|包邮|包郵|free))/i.exec(line) ?? /(?:免运费?|免運費?|免费送货|包邮|free)[^\d$]{0,40}\$? ?(\d+(?:\.\d{1,2})?)/i.exec(line) ?? /\$ ?(\d+(?:\.\d{1,2})?) ?(?:以上|\+)?[^\d]{0,4}(?:免|包邮|free)/i.exec(line))?.[1]);
      const min = cents((/(\d+(?:\.\d{1,2})?) ?(?:刀|元)?(?:以上)?(?:起送|起订)/.exec(line) ?? /(?:起送|起订|minimum|min\.?)(?: order)?[^\d]{0,6}\$? ?(\d+(?:\.\d{1,2})?)/i.exec(line))?.[1]);
      const fee = cents(/(?<!free )(?:运费|運費|送货费?|送貨費?|配送费?|邮费|delivery(?: fee)?|shipping(?: fee)?)(?:(?!over|above|from)[^\d$满滿免起,，]){0,8}\$? ?(\d+(?:\.\d{1,2})?)(?! ?(?:刀|元)?(?:以上|起))/i.exec(line)?.[1]);
      if (freeFrom === null && min === null && fee === null) continue;
      const each = feesIn(line);
      if (each.length) apart = each.map((one) => ({ ...one, min: 0, freeFrom: null }));
      const where = [...placesIn(line), ...(CITY.test(line) ? ["vancouver"] : [])];
      const before: TermsDelivery = bring ?? { areas: [], fee: 0, min: 0, freeFrom: null };
      bring = { areas: [...new Set([...before.areas, ...where])], fee: fee ?? before.fee, min: min ?? before.min, freeFrom: freeFrom ?? before.freeFrom };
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
  // (each area at its own fee, and what's said of them all)
  const all = bring as TermsDelivery | null;
  const delivery = apart.length ? apart.map((one) => ({ ...one, min: all?.min ?? 0, freeFrom: all?.freeFrom ?? null })) : all ? [all] : [];
  return { closesAt, points: places.slice(0, 6), delivery };
}
