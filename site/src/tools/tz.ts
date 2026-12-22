/**
 * Time zone math on top of Intl: no library, daylight saving handled by the browser's own tables,
 * except where those tables are known to be out of date (PERMANENT_TIME, permanent.ts).
 */

import { PERMANENT_TIME, permanentOffset } from "./permanent";
export { PERMANENT_TIME, permanentOffset };

/** `at`: latitude and longitude, for its sun (clock/sky.ts); `scene`: whose picture stands in its window (clock/scenes.ts), its own when left out */
export type City = { id: string; tz: string; zh: string; en: string; at: [number, number]; scene?: string };

export const CITIES: City[] = [
  { id: "vancouver", tz: "America/Vancouver", zh: "温哥华", en: "Vancouver", at: [49.28, -123.12] },
  { id: "toronto", tz: "America/Toronto", zh: "多伦多", en: "Toronto", at: [43.65, -79.38] },
  { id: "paris", tz: "Europe/Paris", zh: "巴黎", en: "Paris", at: [48.86, 2.35] },
  { id: "china", tz: "Asia/Shanghai", zh: "中国", en: "China", at: [39.9, 116.4], scene: "beijing" },
  { id: "london", tz: "Europe/London", zh: "伦敦", en: "London", at: [51.51, -0.13] },
  { id: "tokyo", tz: "Asia/Tokyo", zh: "东京", en: "Tokyo", at: [35.68, 139.69] },
  { id: "sydney", tz: "Australia/Sydney", zh: "悉尼", en: "Sydney", at: [-33.87, 151.21] },
  { id: "newyork", tz: "America/New_York", zh: "纽约", en: "New York", at: [40.71, -74.01] },
  { id: "losangeles", tz: "America/Los_Angeles", zh: "洛杉矶", en: "Los Angeles", at: [34.05, -118.24] },
  { id: "seattle", tz: "America/Los_Angeles", zh: "西雅图", en: "Seattle", at: [47.61, -122.33] },
  { id: "calgary", tz: "America/Edmonton", zh: "卡尔加里", en: "Calgary", at: [51.05, -114.07] },
  { id: "montreal", tz: "America/Toronto", zh: "蒙特利尔", en: "Montreal", at: [45.5, -73.57] },
  { id: "halifax", tz: "America/Halifax", zh: "哈利法克斯", en: "Halifax", at: [44.65, -63.57] },
  { id: "hongkong", tz: "Asia/Hong_Kong", zh: "香港", en: "Hong Kong", at: [22.32, 114.17] },
  { id: "taipei", tz: "Asia/Taipei", zh: "台北", en: "Taipei", at: [25.03, 121.57] },
  { id: "singapore", tz: "Asia/Singapore", zh: "新加坡", en: "Singapore", at: [1.35, 103.82] },
  { id: "seoul", tz: "Asia/Seoul", zh: "首尔", en: "Seoul", at: [37.57, 126.98] },
  { id: "bangkok", tz: "Asia/Bangkok", zh: "曼谷", en: "Bangkok", at: [13.76, 100.5] },
  { id: "delhi", tz: "Asia/Kolkata", zh: "新德里", en: "New Delhi", at: [28.61, 77.21] },
  { id: "dubai", tz: "Asia/Dubai", zh: "迪拜", en: "Dubai", at: [25.2, 55.27] },
  { id: "moscow", tz: "Europe/Moscow", zh: "莫斯科", en: "Moscow", at: [55.75, 37.62] },
  { id: "berlin", tz: "Europe/Berlin", zh: "柏林", en: "Berlin", at: [52.52, 13.41] },
  { id: "madrid", tz: "Europe/Madrid", zh: "马德里", en: "Madrid", at: [40.42, -3.7] },
  { id: "rome", tz: "Europe/Rome", zh: "罗马", en: "Rome", at: [41.9, 12.5] },
  { id: "auckland", tz: "Pacific/Auckland", zh: "奥克兰", en: "Auckland", at: [-36.85, 174.76] },
  { id: "honolulu", tz: "Pacific/Honolulu", zh: "檀香山", en: "Honolulu", at: [21.31, -157.86] },
  { id: "mexicocity", tz: "America/Mexico_City", zh: "墨西哥城", en: "Mexico City", at: [19.43, -99.13] },
  { id: "saopaulo", tz: "America/Sao_Paulo", zh: "圣保罗", en: "São Paulo", at: [-23.55, -46.63] },
  // since 2026-12-22: where people here come from, and more of the places they call
  { id: "beijing", tz: "Asia/Shanghai", zh: "北京", en: "Beijing", at: [39.9, 116.4] },
  { id: "shanghai", tz: "Asia/Shanghai", zh: "上海", en: "Shanghai", at: [31.23, 121.47] },
  { id: "guangzhou", tz: "Asia/Shanghai", zh: "广州", en: "Guangzhou", at: [23.13, 113.26] },
  { id: "shenzhen", tz: "Asia/Shanghai", zh: "深圳", en: "Shenzhen", at: [22.54, 114.06] },
  { id: "chengdu", tz: "Asia/Shanghai", zh: "成都", en: "Chengdu", at: [30.57, 104.07] },
  { id: "edmonton", tz: "America/Edmonton", zh: "埃德蒙顿", en: "Edmonton", at: [53.55, -113.49] },
  { id: "winnipeg", tz: "America/Winnipeg", zh: "温尼伯", en: "Winnipeg", at: [49.9, -97.14] },
  { id: "ottawa", tz: "America/Toronto", zh: "渥太华", en: "Ottawa", at: [45.42, -75.7] },
  { id: "sanfrancisco", tz: "America/Los_Angeles", zh: "旧金山", en: "San Francisco", at: [37.77, -122.42] },
  { id: "chicago", tz: "America/Chicago", zh: "芝加哥", en: "Chicago", at: [41.88, -87.63] },
  { id: "kualalumpur", tz: "Asia/Kuala_Lumpur", zh: "吉隆坡", en: "Kuala Lumpur", at: [3.14, 101.69] },
  { id: "melbourne", tz: "Australia/Melbourne", zh: "墨尔本", en: "Melbourne", at: [-37.81, 144.96] },
  { id: "istanbul", tz: "Europe/Istanbul", zh: "伊斯坦布尔", en: "Istanbul", at: [41.01, 28.98] },
  { id: "cairo", tz: "Africa/Cairo", zh: "开罗", en: "Cairo", at: [30.04, 31.24] },
  { id: "athens", tz: "Europe/Athens", zh: "雅典", en: "Athens", at: [37.98, 23.73] },
  { id: "amsterdam", tz: "Europe/Amsterdam", zh: "阿姆斯特丹", en: "Amsterdam", at: [52.37, 4.9] },
];

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c])) as Record<string, City>;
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

<<<<<<< HEAD
/**
 * Places that stopped changing their clocks after many phones' time zone tables were written.
 * British Columbia (tz database 2026b), Alberta (2026c) and Manitoba (2026e) stayed on summer time
 * from 2026-11-01 instead of falling back; a phone with older tables puts Vancouver, Calgary and
 * Winnipeg an hour behind all winter. `from` is the instant the old tables fall back, `stale` the offset they
 * show from then on, `fixed` what the clocks there actually read. Tables will have caught up by
 * `until`; after that the browser is believed again.
 */
export const PERMANENT_TIME: Record<string, { from: number; until: number; stale: number; fixed: number }> = {
  "America/Vancouver": { from: Date.UTC(2026, 10, 1, 9), until: Date.UTC(2030, 0, 1), stale: -480, fixed: -420 },
  "America/Edmonton": { from: Date.UTC(2026, 10, 1, 8), until: Date.UTC(2030, 0, 1), stale: -420, fixed: -360 },
  "America/Winnipeg": { from: Date.UTC(2026, 10, 1, 7), until: Date.UTC(2030, 0, 1), stale: -360, fixed: -300 },
};

/** The offset the clocks really read when the browser's tables say `raw` for `tz` at `ms`, or null when the browser is right. */
export function permanentOffset(tz: string, ms: number, raw: number): number | null {
  const rule = PERMANENT_TIME[tz];
  if (!rule || ms < rule.from || ms >= rule.until) return null;
  return raw === rule.stale ? rule.fixed : null;
}

=======
>>>>>>> 03e7f96e6 (打碟, 跨年: midnight is the table's, not an old TV's)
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
