// One settled gathering, for Apple Calendar or Google Calendar (task C2); or one that is every week
// from this one on (weekly.ts), which they repeat.
import { PART_HOURS } from "./slots";
import { addDays, instant, weekday } from "./time";
import type { Day, Part } from "./types";
import { aheadAt, momentAt, wallAt } from "./zone";

/** What was set. */
export type CalendarEntry = {
  /** The gathering's 8-character public code. */
  code: string;
  /** Its name, as the host typed it, up to 40 characters. */
  title: string;
  day: Day;
  part: Part;
  /** When it was set, in milliseconds. */
  setAt: number;
  /** The minutes of the day it runs, when the time was set to the minute (a gathering asked by the period); `from` alone: it starts then. */
  from?: number;
  to?: number;
  /** In a call between places (call.ts): the hours its period was asked about. */
  hours?: number[];
  /** Where it is, in the words on the ticket. */
  where?: string;
  /** Every week from then on: at the same time by the clock in this zone (weekly.ts). */
  weekly?: string;
  /** Those of them that are off, by how many weeks after this one they would be. */
  off?: readonly number[];
  /** One of those that are every week, for somebody who comes to that one alone: an entry of its own, beside any other they add. */
  alone?: boolean;
  /** How often the gathering has changed: a calendar that has it already takes the newer one for the same event. */
  changes?: number;
};

const address = (entry: CalendarEntry): string => `https://changle.ca/when/${entry.code}`;
const description = (entry: CalendarEntry): string => `约时间定的 · Set with When Works\n${address(entry)}`;
const date = (day: Day): string => day.replace(/-/g, "");
const utc = (ms: number): string => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
/** The same moment as the clock in a zone reads it: "20261226T190000". */
const local = (tz: string, ms: number): string => {
  const { day, minutes } = wallAt(tz, ms);
  return `${date(day)}T${String(Math.floor(minutes / 60)).padStart(2, "0")}${String(minutes % 60).padStart(2, "0")}00`;
};

/** From when to when; null for a whole day. */
function range(entry: CalendarEntry): [start: number, end: number] | null {
  if (entry.part === "day") return null;
  const at = (minutes: number): number => instant(entry.day, 0, minutes);
  if (entry.from !== undefined && entry.to !== undefined) return [at(entry.from), at(entry.to)];
  // a call: the hours it was asked about, or an hour from when it starts
  if (entry.hours) return entry.from !== undefined ? [at(entry.from), at(entry.from + 60)] : [at(entry.hours[0]), at(entry.hours[1])];
  const { start, end } = PART_HOURS[entry.part];
  // starting at a set time (几点开始): until the period's usual end, and two hours at least
  if (entry.from !== undefined) return [at(entry.from), at(Math.max(end[0] * 60 + end[1], entry.from + 120))];
  return [instant(entry.day, ...start), instant(entry.day, ...end)];
}

const DAY_MS = 86_400_000;
/** How far ahead a zone is, on the same day of every week through the year from then. */
const year = (tz: string, ms: number): number[] => Array.from({ length: 53 }, (_, i) => aheadAt(tz, ms + i * 7 * DAY_MS));
/** Its clocks change within that year. */
const changes = (tz: string, ms: number): boolean => year(tz, ms).some((ahead, _, all) => ahead !== all[0]);
/** The clocks in two zones keep the same distance through it (London's and Toronto's don't: three weeks in spring and one in autumn): what is weekly by the one is weekly by the other. */
const together = (a: string, b: string, ms: number): boolean => {
  const [there, here] = [year(a, ms), year(b, ms)];
  return there.every((ahead, i) => ahead - here[i] === there[0] - here[0]);
};

const offset = (minutes: number): string => `${minutes < 0 ? "-" : "+"}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, "0")}${String(Math.abs(minutes) % 60).padStart(2, "0")}`;
const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
/** When a zone's clocks change, for a calendar that doesn't know it by its name: as they did in the year before then, and by the same Sundays ever since. */
function zoneRules(tz: string, ms: number): string[] {
  const out = ["BEGIN:VTIMEZONE", `TZID:${tz}`];
  for (let at = ms - 366 * DAY_MS; at < ms; at += DAY_MS) {
    let [before, after] = [at, at + DAY_MS];
    const [was, is] = [aheadAt(tz, before), aheadAt(tz, after)];
    if (was === is) continue;
    while (after - before > 60_000) {
      const middle = before + Math.floor((after - before) / 120_000) * 60_000;
      if (aheadAt(tz, middle) === was) before = middle;
      else after = middle;
    }
    const { day, minutes } = wallAt("UTC", after + was * 60_000);
    const kind = is > was ? "DAYLIGHT" : "STANDARD";
    const [n, last] = [Math.ceil(Number(day.slice(8)) / 7), addDays(day, 7).slice(0, 7) !== day.slice(0, 7)];
    out.push(
      `BEGIN:${kind}`,
      `DTSTART:${date(day)}T${String(Math.floor(minutes / 60)).padStart(2, "0")}${String(minutes % 60).padStart(2, "0")}00`,
      `RRULE:FREQ=YEARLY;BYMONTH=${Number(day.slice(5, 7))};BYDAY=${last ? -1 : n}${WEEKDAYS[weekday(day)]}`,
      `TZOFFSETFROM:${offset(was)}`,
      `TZOFFSETTO:${offset(is)}`,
      `END:${kind}`,
    );
  }
  return [...out, "END:VTIMEZONE"];
}

/** RFC 5545 TEXT: escape backslashes first, and treat CRLF as one logical newline. */
const text = (value: string): string => value
  .replace(/\\/g, "\\\\")
  .replace(/;/g, "\\;")
  .replace(/,/g, "\\,")
  .replace(/\r\n|\r|\n/g, "\\n");

/** Count UTF-8 octets, including the continuation space, without splitting a code point. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let result = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > 75) {
      result += "\r\n ";
      octets = 1;
    }
    result += char;
    octets += size;
  }
  return result;
}

/**
 * The whole .ics file, with UTC times or an exclusive all-day end date. Every week is every week in
 * UTC too, so nothing depends on what a phone thinks of a zone; unless the clocks it goes by change:
 * then the times are that zone's own. Those that are off are left out of it.
 */
export function toIcs(entry: CalendarEntry): string {
  const at = range(entry);
  const zone = at && entry.weekly && changes(entry.weekly, at[0]) ? entry.weekly : null;
  const said = (ms: number) => (zone ? `;TZID=${zone}:${local(zone, ms)}` : `:${utc(ms)}`);
  const [start, end] = !at ? [`;VALUE=DATE:${date(entry.day)}`, `;VALUE=DATE:${date(addDays(entry.day, 1))}`] : at.map(said);
  const off = (entry.weekly && entry.off ? entry.off : []).map((n) => {
    if (!at) return `;VALUE=DATE:${date(addDays(entry.day, 7 * n))}`;
    const { day, minutes } = wallAt(zone ?? "UTC", at[0]);
    return said(momentAt(zone ?? "UTC", addDays(day, 7 * n), minutes));
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//changle.ca//When Works//ZH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(zone ? zoneRules(zone, at![0]) : []),
    "BEGIN:VEVENT",
    `UID:${entry.code}${entry.alone ? `-${date(entry.day)}` : ""}@when.changle.ca`,
    `DTSTAMP:${utc(entry.setAt)}`,
    ...(entry.changes === undefined ? [] : [`SEQUENCE:${entry.changes}`]),
    `SUMMARY:${text(entry.title)}`,
    ...(entry.where ? [`LOCATION:${text(entry.where)}`] : []),
    `DTSTART${start}`,
    `DTEND${end}`,
    ...(entry.weekly ? ["RRULE:FREQ=WEEKLY"] : []),
    ...off.map((when) => `EXDATE${when}`),
    `URL:${address(entry)}`,
    `DESCRIPTION:${text(description(entry))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}

/**
 * A link that opens Google Calendar with the event filled in. It repeats an event by the clock of the
 * zone it is told: the reader's own (`own`) as long as that keeps in step with the one the call goes by.
 */
export function googleCalendarUrl(entry: CalendarEntry, own?: string): string {
  const at = range(entry);
  const zone = at && entry.weekly && (own && together(own, entry.weekly, at[0]) ? own : entry.weekly);
  const [start, end] = !at ? [date(entry.day), date(addDays(entry.day, 1))] : at.map((ms) => (zone ? local(zone, ms) : utc(ms)));
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: entry.title,
    dates: `${start}/${end}`,
    ...(zone ? { ctz: zone, recur: "RRULE:FREQ=WEEKLY" } : {}),
    details: description(entry),
    ...(entry.where ? { location: entry.where } : {}),
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
