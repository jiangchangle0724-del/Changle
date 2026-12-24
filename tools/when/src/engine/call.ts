// A call between places (跟外地的人视频). Whoever has found a time everyone is awake on the world clock
// (世界时间, changle.ca/tools/clock) brings its cities along to ask which day suits. The gathering
// keeps them, and from there:
//   - it asks only about the hours when all of them are awake, worked out once, as it is made;
//   - everyone reads it on the clock where they are: the days and hours on the grid (lay.ts), the
//     best time and the ticket (reader.ts). What is kept and sent is Vancouver's time as ever;
//   - the words for the group say the time in every one of the places.
// A gathering where people meet has none of this: someone in Toronto who is asked to dinner in
// Vancouver needs to know when it is in Vancouver.
import { CITIES, CITY_BY_ID } from "./cities";
import { deadlineLabel } from "./deadline";
import { MIN_SPAN, spanLabel, type Span } from "./minutes";
import { clock, dateLabel, dayLabel, everyLabel, partRange, PERIOD_MINUTES, PERIOD_PARTS, weekdayLabel } from "./slots";
import { addDays, instant } from "./time";
import type { Day, EventState, Hours, Lang, Part } from "./types";
import { aheadAt, phoneZone, sameClock, VANCOUVER, wallAt } from "./zone";

/** The most cities a call keeps: as many as the world clock shows. */
export const PLACES_MAX = 12;
/** The cities as kept: ones the clock knows, each once. Fewer than two are no call between places. */
export function cleanPlaces(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const known = [...new Set(input)].filter((id): id is string => typeof id === "string" && Object.hasOwn(CITY_BY_ID, id)).slice(0, PLACES_MAX);
  return known.length > 1 ? known : [];
}

/** Awake is seven in the morning to eleven at night by the clock there, as the world clock has it (site/src/tools/clock/meet.ts). */
const [UP, DOWN] = [7 * 60, 23 * 60];
const STEP = 30;
const DAY = 1440;
/** The evening runs to 23:59 (slots.ts): that is midnight. */
export const midnight = (minutes: number): number => (minutes === DAY - 1 ? DAY : minutes);

/** How far ahead of Vancouver a zone is over these days, in minutes: one number, or two where the clocks change among them. */
function leads(tz: string, days: readonly Day[]): number[] {
  const at = days.filter((_, i) => i % 7 === 0 || i === days.length - 1).map((day) => instant(day, 12));
  return [...new Set(at.map((ms) => aheadAt(tz, ms) - aheadAt(VANCOUVER, ms)))];
}

/** How many of the places are awake in each half hour of a day in Vancouver, on every one of these days. */
function upAt(places: readonly string[], days: readonly Day[]): number[] {
  const ahead = places.map((id) => leads(CITY_BY_ID[id].tz, days));
  return Array.from({ length: DAY / STEP }, (_, i) => {
    const awake = (lead: number) => {
      const there = (((i * STEP + lead) % DAY) + DAY) % DAY;
      return there >= UP && there + STEP <= DOWN;
    };
    return ahead.filter((all) => all.every(awake)).length;
  });
}
/** There is a time of the day when all of them are awake. */
export const everMeet = (places: readonly string[], days: readonly Day[]): boolean => Math.max(...upAt(places, days)) === places.length;

/**
 * The part of each period when everyone is awake, on every one of these days; when there is no such
 * time (Vancouver, Paris and Tokyo), when the most of them are. In a period with two such stretches
 * it is the longer one. Vancouver's minutes, like everything that is kept.
 */
export function awakeHours(places: readonly string[], days: readonly Day[]): Hours {
  const up = upAt(places, days);
  const most = Math.max(...up);
  const hours: Hours = {};
  for (const part of PERIOD_PARTS) {
    const [first, end] = PERIOD_MINUTES[part];
    let best: number[] | null = null;
    for (let from = first; from < midnight(end); from += STEP) {
      let to = from;
      while (to < midnight(end) && up[to / STEP] === most) to += STEP;
      if (to === from) continue;
      const run = [from, Math.min(to, end)];
      if (run[1] - run[0] >= MIN_SPAN && (!best || run[1] - run[0] > best[1] - best[0])) best = run;
      from = to;
    }
    if (best) hours[part] = best;
  }
  return hours;
}

/**
 * The days a new call asks about: a week. Six days where the hours fall on two dates somewhere (in
 * China the evening here is the next morning), so that nobody's grid is wider than a week.
 */
export function callDays(places: readonly string[], first: Day): Day[] {
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const starts = Object.values(awakeHours(places, week)).map(([from]) => from);
  const wide = places.some((id) => new Set(week.flatMap((day) => starts.map((from) => wallAt(CITY_BY_ID[id].tz, instant(day, 0, from)).day))).size > 7);
  return wide ? week.slice(0, 6) : week;
}

/**
 * The zone a phone reads a call by: its own. One the world clock has no city for goes by the place
 * whose clock reads the same, if there is one, so it can be called by a name everyone knows.
 */
export function readerZone(places: readonly string[], days: readonly Day[], own: string = phoneZone()): string {
  const zones = places.map((id) => CITY_BY_ID[id]?.tz).filter(Boolean);
  if (zones.includes(own)) return own;
  const noon = days.map((day) => instant(day, 12));
  if (sameClock(own, VANCOUVER, noon)) return VANCOUVER;
  return CITIES.some((city) => city.tz === own) ? own : (zones.find((tz) => sameClock(own, tz, noon)) ?? own);
}

/** This phone is on another clock than Vancouver's on one of these days. A gathering where people meet is in Vancouver's time for it too, but then the page says so. */
export const offClock = (days: readonly Day[], own: string = phoneZone()): boolean =>
  !sameClock(
    own,
    VANCOUVER,
    days.map((day) => instant(day, 12)),
  );

/** A stretch of time by the clock in a zone: its day there, and its minutes from that day's midnight (`to` runs past 1440 where it goes on into the next day). `to` is left out for a time that only starts. */
export type There = { day: Day; from: number; to?: number };
export function thereAt(tz: string, day: Day, from: number, to?: number): There {
  const start = wallAt(tz, instant(day, 0, from));
  return { day: start.day, from: start.minutes, ...(to === undefined ? {} : { to: start.minutes + midnight(to) - from }) };
}
/** A slot of a call, or the part of it given, by the clock in a zone. */
export function slotThere(tz: string, { grain, hours }: Pick<EventState, "grain" | "hours">, day: Day, part: Part, from?: number, to?: number): There {
  const range = partRange(grain, part, hours) ?? [0, DAY];
  return from !== undefined && to === undefined ? thereAt(tz, day, from) : thereAt(tz, day, from ?? range[0], to ?? range[1]);
}

/** "9–14 点", "9:30–14:00"; "9 am–2 pm". A time that only starts: "10:00", "10 am". */
export function hoursSaid({ from, to }: Pick<There, "from" | "to">, lang: Lang): string {
  if (to === undefined) return clock(from, lang);
  const end = to > DAY ? to - DAY : to;
  if (lang === "zh" && from % 60 === 0 && end % 60 === 0) return `${from / 60}–${end / 60} 点`;
  return spanLabel([from, end] satisfies Span, lang);
}
/** What part of the day a stretch is, by its middle: 9 to 14 is 中午, 22 to 2 is 晚上. */
export function periodOf({ from, to = from + 1 }: Pick<There, "from" | "to">): Part {
  const middle = Math.ceil((from + to) / 2 - 1) % DAY;
  return PERIOD_PARTS.find((part) => middle < midnight(PERIOD_MINUTES[part][1])) ?? "eve";
}
/** "周日 9–14 点", "Sun 9 am–2 pm". */
export const thereShort = (at: There, lang: Lang): string => `${weekdayLabel(at.day, lang)} ${hoursSaid(at, lang)}`;
/** "12月27日 周日 9–14 点", "Sun, Dec 27, 9 am–2 pm". */
export const thereFull = (at: There, lang: Lang): string => `${dayLabel(at.day, lang)}${lang === "zh" ? " " : ", "}${hoursSaid(at, lang)}`;
/** The same time every week: "每周日 9–14 点", "every Sunday, 9 am–2 pm". */
export const thereEvery = (at: There, lang: Lang): string => `${everyLabel(at.day, lang)}${lang === "zh" ? " " : ", "}${hoursSaid(at, lang)}`;
/** "12月27日", "Dec 27". */
export const thereDate = (at: There, lang: Lang): string => dateLabel(at.day, lang);

/** A call's time in every one of its places, in the places' order; those whose clocks read the same go together. */
export type PlaceTime = There & { ids: string[]; name: string; tz: string };
export function placesAt(call: Pick<EventState, "grain" | "hours" | "places">, lang: Lang, day: Day, part: Part, from?: number, to?: number): PlaceTime[] {
  const out: PlaceTime[] = [];
  for (const id of call.places ?? []) {
    const { tz } = CITY_BY_ID[id];
    const at = slotThere(tz, call, day, part, from, to);
    const same = out.find((x) => x.day === at.day && x.from === at.from);
    if (same) same.ids.push(id);
    else out.push({ ...at, ids: [id], name: "", tz });
  }
  return out.map((x) => ({ ...x, name: x.ids.map((id) => CITY_BY_ID[id][lang]).join(lang === "zh" ? "、" : ", ") }));
}

/**
 * The same as the group reads it: the first place's time and whose it is, to stand in a sentence
 * ("12月26日 周六 19:00（温哥华时间）"), and a line for each of the others ("中国：12月27日 周日 10:00").
 * `weekly`: as what it is every week ("每周六 19:00（温哥华时间）", "中国：每周日 10:00"); `day`, in the first
 * place, is then the date of this one. Null for a gathering that isn't a call.
 */
export function callSaid(call: Pick<EventState, "grain" | "hours" | "places">, lang: Lang, day: Day, part: Part, from?: number, to?: number, weekly = false): { when: string; others: string[]; day: string } | null {
  const [first, ...rest] = placesAt(call, lang, day, part, from, to);
  if (!first) return null;
  const said = weekly ? thereEvery : thereFull;
  return { when: whoseTime(said(first, lang), first.ids[0], lang), others: rest.map((at) => `${at.name}${lang === "zh" ? "：" : ": "}${said(at, lang)}`), day: dayLabel(first.day, lang) };
}
const whoseTime = (when: string, id: string, lang: Lang): string => (lang === "zh" ? `${when}（${CITY_BY_ID[id].zh}时间）` : `${when} (${CITY_BY_ID[id].en} time)`);
/** A call's deadline as the group reads it: by the first place's clock, and whose that is. */
export const callDeadline = (places: readonly string[], ms: number, lang: Lang): string => whoseTime(deadlineLabel(ms, lang, CITY_BY_ID[places[0]].tz), places[0], lang);

/** The world clock at the time that was set for a call ("s=1" says so there), with its cities: where everyone can see what sky the others have. */
export function clockLink(places: readonly string[], ms: number): string {
  return `/tools/clock?t=${new Date(ms).toISOString().slice(0, 16).replace(/[-:]/g, "")}Z&c=${places.join(",")}&s=1`;
}
