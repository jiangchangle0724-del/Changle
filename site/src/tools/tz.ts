/**
 * Time zone math on top of Intl: no library, daylight saving handled by the browser's own tables,
 * except where those tables are known to be out of date (PERMANENT_TIME, permanent.ts).
 */

import { PERMANENT_TIME, permanentOffset } from "./permanent";
export { PERMANENT_TIME, permanentOffset };
export { CITIES, CITY_BY_ID, type City } from "../shared/cities";
export const DEFAULT_CITIES = ["vancouver", "toronto", "paris", "china", "london", "tokyo", "sydney"];

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number };

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      weekday: "short",
    });
    fmtCache.set(tz, f);
  }
  return f;
}

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** What the browser's own tables say the wall clock reads in `tz`. */
function rawParts(tz: string, ms: number): Parts {
  const out: Record<string, string> = {};
  for (const p of fmt(tz).formatToParts(new Date(ms))) out[p.type] = p.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    second: Number(out.second),
    weekday: WEEK.indexOf(out.weekday),
  };
}

function rawOffset(tz: string, ms: number) {
  const p = rawParts(tz, ms);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

export function partsIn(tz: string, ms: number): Parts {
  const fixed = PERMANENT_TIME[tz] ? permanentOffset(tz, ms, rawOffset(tz, ms)) : null;
  // a place on permanent time is a fixed distance from UTC, so its wall clock is plain arithmetic
  return fixed === null ? rawParts(tz, ms) : rawParts("UTC", ms + fixed * 60000);
}

/** Minutes the zone is ahead of UTC at that instant. */
export function offsetMin(tz: string, ms: number) {
  const raw = rawOffset(tz, ms);
  return (PERMANENT_TIME[tz] ? permanentOffset(tz, ms, raw) : null) ?? raw;
}

const QUARTER = 15 * 60_000;
const offsets = new Map<string, number>();
/** The same, looked up once per quarter of an hour (clocks change on one): asking the browser is too slow for every frame of a drag. */
export function offsetAt(tz: string, ms: number) {
  const key = `${tz} ${Math.floor(ms / QUARTER)}`;
  const had = offsets.get(key);
  if (had !== undefined) return had;
  if (offsets.size > 6000) offsets.clear();
  const off = offsetMin(tz, ms);
  offsets.set(key, off);
  return off;
}

/** The instant when the wall clock in `tz` reads the given date and time. */
export function zonedToUtc(tz: string, year: number, month: number, day: number, hour: number, minute: number) {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const off = offsetMin(tz, guess);
  let ms = guess - off * 60000;
  const off2 = offsetMin(tz, ms);
  if (off2 !== off) ms = guess - off2 * 60000;
  return ms;
}

/** A calendar-day difference between two zone-local dates. */
export function dayDiff(a: Parts, b: Parts) {
  return Math.round((Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / 86400000);
}
