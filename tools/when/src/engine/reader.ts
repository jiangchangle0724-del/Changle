// How a gathering's times are said to whoever reads the page. Most in Vancouver's time, by the
// period: "周六晚上", "12月26日 · 18–24 点". In a call between places (call.ts) by the reader's own
// clock, and by the hour, since an evening here is a morning there: "周日 9–14 点", "12月27日 ·
// 中国时间". What the screens show goes through here; what is kept doesn't.
import { hoursSaid, periodOf, placesAt, slotThere, thereAt, thereDate, thereEvery, thereFull, thereShort } from "./call";
import { deadlineLabel, deadlineSoon } from "./deadline";
import { everyWhen, spanLabel, whenLabel, type Span } from "./minutes";
import { clock, dateLabel, everyLabel, hoursLabel, partHeading, partHeadingShort, partLabel, partRange, weekdayLabel } from "./slots";
import { capital } from "./text";
import type { Day, EventState, Lang, Part } from "./types";
import { timeName, VANCOUVER, wallAt } from "./zone";

/**
 * `tz`: the reader's zone, which only a call goes by; `off`: their phone is on another clock than
 * Vancouver's (offClock). `from` and `to` everywhere: the part of a slot, to the minute; `from`
 * alone, it starts then.
 */
export function readerOf(asked: Pick<EventState, "grain" | "hours" | "places">, tz: string, lang: Lang, off = false) {
  const { grain, hours, places = [] } = asked;
  const zh = lang === "zh";
  const call = places.length > 0;
  const zone = call ? tz : VANCOUVER;
  const at = (day: Day, part: Part, from?: number, to?: number) => slotThere(zone, asked, day, part, from, to);

  /** The hours of it: its minutes where it has them ("19:30–22:00", "19:30 开始"), the period's own otherwise ("18–24 点", "6 pm–midnight"), nothing for a half or a whole day. */
  const hoursOf = (day: Day, part: Part, from?: number, to?: number): string => {
    if (from !== undefined && to === undefined) {
      const time = clock(at(day, part, from).from, lang);
      return zh ? `${time} 开始` : `from ${time}`;
    }
    if (call) return hoursSaid(at(day, part, from, to), lang);
    if (from !== undefined && to !== undefined) return spanLabel([from, to], lang);
    const range = partRange(grain, part);
    return range ? (zh ? `${hoursLabel(range, lang)} 点` : spanLabel(range, lang)) : "";
  };

  return {
    call,
    tz: zone,
    lang,
    /** whose time it is: "中国时间" */
    whose: timeName(zone, lang, places),
    /** and whether that has to be said: in a call, and to someone whose own clock says something else */
    marked: call || off,
    hoursOf,
    /** "周六晚上", "Sat evening"; a whole day is just the day. In a call its hours: "周日 9–14 点", "Sun 10–11:30 am" */
    short: (day: Day, part: Part, from?: number, to?: number): string => {
      if (call) return thereShort(at(day, part, from, to), lang);
      if (part === "day") return weekdayLabel(day, lang);
      return zh ? `${weekdayLabel(day, lang)}${partLabel(part, lang)}` : `${weekdayLabel(day, lang)} ${partLabel(part, lang)}`;
    },
    /** The line under that: "12月26日 · 18–24 点"; in a call, whose hours those are: "12月27日 · 中国时间". */
    under: (day: Day, part: Part, from?: number, to?: number): string =>
      [...(call ? [thereDate(at(day, part, from, to), lang)] : [dateLabel(day, lang), hoursOf(day, part, from, to)]), call || off ? timeName(zone, lang, places) : ""].filter(Boolean).join(" · "),
    /** All of it in one: "12月26日 周六 晚上 19:30–22:00", "12月27日 周日 9–14 点". */
    full: (day: Day, part: Part, from?: number, to?: number): string => {
      if (!call) return whenLabel(day, part, lang, from, to);
      const said = thereFull(at(day, part, from, to), lang);
      return zh && from !== undefined && to === undefined ? `${said} 开始` : said;
    },
    /** Where it is every week: "每周六", "Every Saturday"; and with its hours, "每周六 晚上 19–21 点", in a call "每周日 9–14 点". */
    every: (day: Day, part: Part, from?: number): string => capital(everyLabel(call ? at(day, part, from).day : day, lang)),
    everyFull: (day: Day, part: Part, from?: number, to?: number): string => capital(call ? thereEvery(at(day, part, from, to), lang) : everyWhen(day, part, lang, from, to)),
    /** The day it falls on, by this clock. */
    dayOf: (day: Day, part: Part, from?: number): Day => (call ? at(day, part, from).day : day),
    /** What part of the day it is: its period, or, in a call, what its hours are here. */
    period: (day: Day, part: Part): string => partLabel(call ? periodOf(at(day, part)) : part, lang),
    /** Beside a row of the grid: the name and the hours, whichever says more in large. */
    row: (part: Part, range: Span | null): { name: string; under: string | null } => {
      const name = (of: Part) => (zh ? partHeading(of, lang) : partHeadingShort(of, lang));
      if (!range) return { name: name(part), under: null };
      return call ? { name: rowHours(range, lang), under: name(periodOf({ from: range[0], to: range[1] })) } : { name: name(part), under: hoursLabel(range, lang) };
    },
    /** Some minutes of a day, as this clock has them. */
    span: (day: Day, [from, to]: Span): string => {
      if (!call) return spanLabel([from, to], lang);
      const here = thereAt(zone, day, from, to);
      return spanLabel([here.from, here.to! > 1440 ? here.to! - 1440 : here.to!], lang);
    },
    clock: (day: Day, minutes: number): string => clock(call ? thereAt(zone, day, minutes).from : minutes, lang),
    /** What to add to a day's minutes to have this clock's. */
    lead: (day: Day, minutes: number): number => (call ? thereAt(zone, day, minutes).from - minutes : 0),
    today: (now: number): Day => wallAt(zone, now).day,
    /** A deadline: "12月25日 周五 20:00", "周五 20:00". */
    moment: (ms: number): string => deadlineLabel(ms, lang, zone),
    soon: (ms: number, now: number): string => deadlineSoon(ms, now, lang, zone),
    /** In a call: when it is everywhere else, each place with its hours ("温哥华", "周六 18–23 点"). */
    elsewhere: (day: Day, part: Part, from?: number, to?: number): { name: string; when: string }[] => {
      const here = at(day, part, from, to);
      return placesAt(asked, lang, day, part, from, to)
        .filter((x) => x.day !== here.day || x.from !== here.from)
        .map((x) => ({ name: x.name, when: thereShort(x, lang) }));
    },
  };
}
export type Reader = ReturnType<typeof readerOf>;

/** A row's hours as short as they go: "9–14", "18:30–23"; "9–2", "6:30–11". */
function rowHours([from, to]: Span, lang: Lang): string {
  const one = (minutes: number): string => {
    const [hour, minute] = [Math.floor(minutes / 60) % 24, minutes % 60];
    const said = lang === "zh" ? (hour === 0 && minutes > 0 ? 24 : hour) : hour % 12 || 12;
    return minute ? `${said}:${String(minute).padStart(2, "0")}` : String(said);
  };
  // (a narrow column breaks them after the dash)
  return `${one(from)}–\u200b${one(to)}`;
}
