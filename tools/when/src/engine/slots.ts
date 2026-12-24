// Days, parts of a day, and the slots people answer.
import { daysBetween, instant, isDay, weekday } from "./time";
import type { Answer, Answers, Day, Grain, Hours, Lang, Part, Settled, SlotKey } from "./types";

/** The periods of a day, from midnight on. */
export const PERIOD_PARTS: readonly Part[] = ["dawn", "morning", "noon", "afternoon", "eve"];
/** How gatherings made before 2026-11-14 were asked. */
export const HALF_PARTS: readonly Part[] = ["am", "pm", "eve"];
/** The parts of a day a gathering asks about; `hours`: a call's, which leaves out the periods it doesn't ask about. */
export const partsOf = (grain: Grain, hours?: Hours): readonly Part[] => (grain === "periods" ? (hours ? PERIOD_PARTS.filter((part) => hours[part]) : PERIOD_PARTS) : grain === "half" ? HALF_PARTS : ["day"]);

/** The minutes of the day each period covers, counted from midnight: from its start, up to (not including) its end. 晚上 runs to 23:59. */
export const PERIOD_MINUTES: Readonly<Record<string, readonly [number, number]>> = {
  dawn: [0, 360],
  morning: [360, 660],
  noon: [660, 840],
  afternoon: [840, 1080],
  eve: [1080, 1439],
};
/** A period's minutes in a gathering asked by the period (a call asks about only some of them); null for the half days and the whole day, which have no stated hours. */
export const partRange = (grain: Grain, part: Part, hours?: Hours): readonly [number, number] | null => (grain === "periods" ? (((hours ? hours[part] : PERIOD_MINUTES[part]) as readonly [number, number] | undefined) ?? null) : null);

const two = (n: number): string => String(n).padStart(2, "0");
/** An hour of the day as each language counts it: 18, 24 in Chinese, 6, 12 in English. */
export const hourLabel = (hour: number, lang: Lang): number => (lang === "zh" ? hour : hour % 12 || 12);
/** "19:30", "0:00" for a machine (a time field, a link), whoever reads the page. */
export const clock24 = (minutes: number): string => `${Math.floor(minutes / 60)}:${two(minutes % 60)}`;
/** A time of day from its minutes: "19:30", "0:00" in Chinese, "7:30 pm", "12 am" in English, as 随便 says them too. */
export function clock(minutes: number, lang: Lang): string {
  if (lang === "zh") return clock24(minutes);
  const [hour, minute] = [Math.floor(minutes / 60) % 24, minutes % 60];
  return `${hourLabel(hour, lang)}${minute ? `:${two(minute)}` : ""} ${hour < 12 ? "am" : "pm"}`;
}
/** The same in as few letters as it goes, where a row's name says which half of the day it is: "19:30", "7:30". */
export const clockShort = (minutes: number, lang: Lang): string => `${hourLabel(Math.floor(minutes / 60), lang)}:${two(minutes % 60)}`;
/** "18–24", "6–12": a period's hours, short, beside its name. */
export const hoursLabel = ([from, to]: readonly [number, number], lang: Lang): string => `${hourLabel(Math.floor(from / 60), lang)}–${hourLabel(Math.ceil(to / 60), lang)}`;

/** The hours a part stands for in a calendar: [hour, minute], Vancouver time. "day" is the whole day. */
export const PART_HOURS: Record<Exclude<Part, "day">, { start: [number, number]; end: [number, number] }> = {
  dawn: { start: [0, 0], end: [6, 0] },
  morning: { start: [6, 0], end: [11, 0] },
  noon: { start: [11, 0], end: [14, 0] },
  afternoon: { start: [14, 0], end: [18, 0] },
  am: { start: [9, 0], end: [12, 0] },
  pm: { start: [13, 0], end: [17, 0] },
  eve: { start: [18, 0], end: [22, 0] },
};

/** A gathering asks about at most this many days… */
export const MAX_DAYS = 31;
/** …none further than this many days after today. */
export const MAX_AHEAD = 56;

export const slotKey = (day: Day, part: Part): SlotKey => `${day}:${part}`;
const ALL_PARTS: ReadonlySet<string> = new Set<Part>(["dawn", "morning", "noon", "afternoon", "am", "pm", "eve", "day"]);

export function parseSlot(key: unknown): { day: Day; part: Part } | null {
  if (typeof key !== "string") return null;
  const [day, part, more] = key.split(":");
  if (more !== undefined || !isDay(day) || !ALL_PARTS.has(part)) return null;
  return { day, part: part as Part };
}

/** Every slot of a gathering, in the order they're shown: by day, then from the first part of the day to the last. */
export const slotsOf = (days: readonly Day[], grain: Grain, hours?: Hours): SlotKey[] => days.flatMap((day) => partsOf(grain, hours).map((part) => slotKey(day, part)));

/** When a slot is over. */
export function slotEnds(day: Day, part: Part, grain: Grain, hours?: Hours): number {
  const range = partRange(grain, part, hours);
  const [hour, minute] = part === "day" ? [24, 0] : range ? [0, range[1]] : PART_HOURS[part].end;
  return instant(day, hour, minute);
}
/** Whether a slot has gone by: nobody can come to it any more, so it can't be filled in and isn't offered. */
export const slotOver = (day: Day, part: Part, grain: Grain, now: number, hours?: Hours): boolean => now >= slotEnds(day, part, grain, hours);

/** When the time that was set comes: its start, where one is set; otherwise its period's (a whole day: from midnight on). */
export function slotBegins({ day, part, from }: Pick<Settled, "day" | "part" | "from">, grain: Grain, hours?: Hours): number {
  const range = partRange(grain, part, hours);
  const [hour, minute] = from !== undefined ? [0, from] : part === "day" ? [0, 0] : range ? [0, range[0]] : PART_HOURS[part].start;
  return instant(day, hour, minute);
}

/** The days a host may ask about, checked and put in order; null when the list won't do. */
export function cleanDays(input: unknown, today: Day): Day[] | null {
  if (!Array.isArray(input)) return null;
  const days = [...new Set(input.filter(isDay))].sort();
  if (days.length !== input.length || days.length < 1 || days.length > MAX_DAYS) return null;
  if (daysBetween(today, days[0]) < 0 || daysBetween(today, days[days.length - 1]) > MAX_AHEAD) return null;
  return days;
}

/** Someone's answers as sent by a phone: only this gathering's slots, only 1 or 2. */
export function cleanAnswers(input: unknown, slots: ReadonlySet<SlotKey>): Answers {
  const out: Answers = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (slots.has(key) && (value === 1 || value === 2)) out[key] = value;
  }
  return out;
}

/** What a tap does with a brush (有空 or 尽量来) in hand: the slot becomes that; one that is that already is cleared. */
export const brushed = (now: Answer | undefined, brush: Answer): Answer | undefined => (now === brush ? undefined : brush);

const WEEK_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const WEEK_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const weekdayLabel = (day: Day, lang: Lang): string => (lang === "zh" ? WEEK_ZH : WEEK_EN)[weekday(day)];
const WEEK_WHOLE = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "每周六", "every Saturday". */
export const everyLabel = (day: Day, lang: Lang): string => (lang === "zh" ? `每${weekdayLabel(day, lang)}` : `every ${WEEK_WHOLE[weekday(day)]}`);
/** "11月21日" / "Nov 21". */
export const dateLabel = (day: Day, lang: Lang): string => {
  const month = Number(day.slice(5, 7));
  const date = Number(day.slice(8, 10));
  return lang === "zh" ? `${month}月${date}日` : `${MONTH_EN[month - 1]} ${date}`;
};
/** "11月21日 周六" / "Sat, Nov 21". */
export const dayLabel = (day: Day, lang: Lang): string => (lang === "zh" ? `${dateLabel(day, lang)} ${weekdayLabel(day, lang)}` : `${weekdayLabel(day, lang)}, ${dateLabel(day, lang)}`);

/** From one day to another, the month once when it is the same: "12月26日到27日", "12月21日到1月3日" / "Dec 26–27", "Dec 21 – Jan 3". One day is just itself. */
export function daysRange(first: Day, last: Day, lang: Lang): string {
  if (first === last) return dateLabel(first, lang);
  const same = first.slice(0, 7) === last.slice(0, 7);
  const end = Number(last.slice(8, 10));
  if (lang === "zh") return `${dateLabel(first, lang)}到${same ? `${end}日` : dateLabel(last, lang)}`;
  return same ? `${dateLabel(first, lang)}–${end}` : `${dateLabel(first, lang)} – ${dateLabel(last, lang)}`;
}

const PART_ZH: Record<Part, string> = { dawn: "凌晨", morning: "早上", noon: "中午", afternoon: "下午", am: "上午", pm: "下午", eve: "晚上", day: "全天" };
// 凌晨 of a Saturday is what English calls Friday night: "early hours" keeps it on the right day
const PART_EN: Record<Part, string> = { dawn: "early hours", morning: "morning", noon: "midday", afternoon: "afternoon", am: "morning", pm: "afternoon", eve: "evening", day: "all day" };
export const partLabel = (part: Part, lang: Lang): string => (lang === "zh" ? PART_ZH : PART_EN)[part];
/** A part's name at the top of its column. The hours go under it, so 凌晨 can be "Night" there; "After­noon" may break at its soft hyphen. */
const HEAD_EN: Record<Part, string> = { dawn: "Night", morning: "Morning", noon: "Midday", afternoon: "After\u00adnoon", am: "Morning", pm: "After\u00adnoon", eve: "Evening", day: "All day" };
export const partHeading = (part: Part, lang: Lang): string => (lang === "zh" ? PART_ZH[part] : HEAD_EN[part]);
/** The same, short, for a column too narrow for it (larger text on a phone): "AM", "Noon", "PM". Chinese is short already. */
const HEAD_EN_SHORT: Record<Part, string> = { dawn: "Night", morning: "AM", noon: "Noon", afternoon: "PM", am: "AM", pm: "PM", eve: "Eve", day: "All day" };
export const partHeadingShort = (part: Part, lang: Lang): string => (lang === "zh" ? PART_ZH[part] : HEAD_EN_SHORT[part]);
/** "11/21" / "Nov 21": a date as short as it goes, for the side of a crowded grid. */
export const shortDate = (day: Day, lang: Lang): string => (lang === "zh" ? `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}` : dateLabel(day, lang));

/** "11月21日 周六 晚上" / "Sat, Nov 21, evening"; a whole day is just the day. */
export const slotLabel = (day: Day, part: Part, lang: Lang): string =>
  part === "day" ? dayLabel(day, lang) : lang === "zh" ? `${dayLabel(day, lang)} ${partLabel(part, lang)}` : `${dayLabel(day, lang)}, ${partLabel(part, lang)}`;
