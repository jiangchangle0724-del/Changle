// A place's own clock. Everything about a gathering is kept in Vancouver's time (time.ts); a call
// between places (call.ts) is read by everyone on the clock where they are, and this is where the
// one turns into the other. The phone's own tables say how far a place is ahead, except where they
// can be out of date: Vancouver is always UTC-7 here, and Alberta and Manitoba stopped changing
// their clocks too (site/src/tools/permanent.ts has the dates and the sources).
import { CITIES, CITY_BY_ID } from "./cities";
import { fromUtc, utcMidnight, VANCOUVER_OFFSET_MS } from "./time";
import type { Day, Lang } from "./types";

/** Whose clock everything here is kept by. */
export const VANCOUVER = "America/Vancouver";

/** What older tables go on saying in winter, and what the clocks there read, in minutes from UTC. */
const STALE: Readonly<Record<string, readonly [said: number, reads: number]>> = { "America/Edmonton": [-420, -360], "America/Winnipeg": [-360, -300] };

const clocks = new Map<string, Intl.DateTimeFormat | null>();
function clockOf(tz: string): Intl.DateTimeFormat | null {
  let clock = clocks.get(tz);
  if (clock === undefined) {
    try {
      clock = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
    } catch {
      // not a zone this phone has heard of
      clock = null;
    }
    clocks.set(tz, clock);
  }
  return clock;
}

const QUARTER = 900_000;
const known = new Map<string, number>();
/** How far ahead of UTC the clocks in a zone are at a moment, in minutes. A zone the phone doesn't know is read as Vancouver. */
export function aheadAt(tz: string, ms: number): number {
  const home = VANCOUVER_OFFSET_MS / 60_000;
  if (tz === VANCOUVER) return home;
  // (asked once for each quarter of an hour: clocks change on one, and asking is slow)
  const key = `${tz} ${Math.floor(ms / QUARTER)}`;
  const had = known.get(key);
  if (had !== undefined) return had;
  const clock = clockOf(tz);
  if (!clock) return home;
  const at: Record<string, number> = {};
  for (const { type, value } of clock.formatToParts(ms)) at[type] = Number(value);
  const minute = Math.floor(ms / 60_000) * 60_000;
  const said = Math.round((Date.UTC(at.year, at.month - 1, at.day, at.hour % 24, at.minute) - minute) / 60_000);
  const stale = STALE[tz];
  const ahead = stale && said === stale[0] ? stale[1] : said;
  if (known.size > 4000) known.clear();
  known.set(key, ahead);
  return ahead;
}

/** A moment as the clock there reads it: the day, and the minutes since its midnight. */
export type Wall = { day: Day; minutes: number };
export function wallAt(tz: string, ms: number): Wall {
  const local = ms + aheadAt(tz, ms) * 60_000;
  const day = fromUtc(local);
  return { day, minutes: Math.floor((local - utcMidnight(day)) / 60_000) };
}
/** The moment the clock there reads that time of that day. */
export function momentAt(tz: string, day: Day, minutes: number): number {
  const local = utcMidnight(day) + minutes * 60_000;
  // (asked a second time from where the first answer puts it: that can be the other side of the clocks changing)
  return local - aheadAt(tz, local - aheadAt(tz, local) * 60_000) * 60_000;
}

/** The clocks in two zones read the same at all these moments. */
export const sameClock = (a: string, b: string, at: readonly number[]): boolean => at.every((ms) => aheadAt(a, ms) === aheadAt(b, ms));

/** The zone this phone is set to; Vancouver when it doesn't say. */
export function phoneZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || VANCOUVER;
  } catch {
    return VANCOUVER;
  }
}

/** Whose time it is, said: "中国时间", "Toronto time". One of these places where one is in that zone, any city the world clock has otherwise, and what the phone calls it where that has none. */
export function timeName(tz: string, lang: Lang, places: readonly string[] = []): string {
  const city = [...places.map((id) => CITY_BY_ID[id]), ...CITIES].find((c) => c?.tz === tz);
  if (city) return lang === "zh" ? `${city.zh}时间` : `${city.en} time`;
  for (const timeZoneName of ["longGeneric", "long"] as const) {
    try {
      const name = new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", { timeZone: tz, timeZoneName }).formatToParts(0).find((part) => part.type === "timeZoneName")?.value;
      if (name) return name;
    } catch {
      // a phone from before that style of name, or a zone it doesn't know
    }
  }
  return lang === "zh" ? "当地时间" : "local time";
}
