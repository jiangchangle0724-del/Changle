// Time and distance in Vancouver terms.
import type { RangeId, RangeMode, Text } from "./types";

export const RANGES: Record<RangeId, Text & { meters: number; drive: boolean; mode: RangeMode; minutes?: number }> = {
  walk5: { zh: "走路 5 分钟", en: "5 min walk", meters: 400, drive: false, mode: "walk", minutes: 5 },
  walk10: { zh: "走路 10 分钟", en: "10 min walk", meters: 800, drive: false, mode: "walk", minutes: 10 },
  walk15: { zh: "走路 15 分钟", en: "15 min walk", meters: 1200, drive: false, mode: "walk", minutes: 15 },
  walk20: { zh: "走路 20 分钟", en: "20 min walk", meters: 1600, drive: false, mode: "walk", minutes: 20 },
  walk30: { zh: "走路 30 分钟", en: "30 min walk", meters: 2400, drive: false, mode: "walk", minutes: 30 },
  drive5: { zh: "开车 5 分钟", en: "5 min drive", meters: 1500, drive: true, mode: "drive", minutes: 5 },
  drive10: { zh: "开车 10 分钟", en: "10 min drive", meters: 3500, drive: true, mode: "drive", minutes: 10 },
  drive15: { zh: "开车 15 分钟", en: "15 min drive", meters: 6000, drive: true, mode: "drive", minutes: 15 },
  drive25: { zh: "开车 25 分钟", en: "25 min drive", meters: 12000, drive: true, mode: "drive", minutes: 25 },
  drive40: { zh: "开车 40 分钟", en: "40 min drive", meters: 20000, drive: true, mode: "drive", minutes: 40 },
  // Google's widest search circle (50 km): from anywhere in the city it covers Greater Vancouver.
  any: { zh: "不限距离", en: "Any distance", meters: 50000, drive: true, mode: "any" },
  // Eating in an area that was named or picked (areas.ts): its size is the area's own (reachOf); this one
  // is only what a page draws when it doesn't know the area.
  area: { zh: "整个区", en: "Whole area", meters: 6000, drive: true, mode: "area" },
};

/** The ranges under each tab of the "how far" picker, nearest first. */
export const RANGE_MODES: Record<RangeMode, RangeId[]> = {
  walk: ["walk5", "walk10", "walk15", "walk20", "walk30"],
  drive: ["drive5", "drive10", "drive15", "drive25", "drive40"],
  any: ["any"],
  area: ["area"],
};

export const isRange = (x: unknown): x is RangeId => typeof x === "string" && Object.prototype.hasOwnProperty.call(RANGES, x);

/** Which way b lies from a: degrees clockwise from north, 0 to 359. */
export function bearingDegrees(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLng = (b.lng - a.lng) * rad;
  const y = Math.sin(dLng) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371e3;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Rough minutes to get there: streets aren't straight (×1.3); walking ~4.8 km/h; driving ~30 km/h
 * for the first 5 km of city streets and ~60 km/h beyond (arterials, bridges, highways), plus 2
 * minutes to park. So a "40 min drive" place shows about 33 minutes at the edge of its circle, and
 * Richmond Centre to Coquitlam Centre about 40, not the hour and more a flat city speed gave.
 */
export function travelMinutes(meters: number, drive: boolean): number {
  const m = meters * 1.3;
  if (!drive) return Math.max(1, Math.round(m / 80));
  const city = Math.min(m, 5000);
  return Math.max(1, Math.round(city / 500 + (m - city) / 1000 + 2));
}

/**
 * Vancouver is UTC-7 all year: B.C. stopped changing its clocks on 8 March 2026. The offset is written once, here,
 * as in 约时间 and 跟一单; nothing asks a phone's or the server's time-zone table. Some still say UTC-8 in winter:
 * on such a phone every opening time showed an hour early, and a dinner planned for 18:30 was looked up for 19:30
 * (found 2026-12-22, when GitHub's browsers had the old table).
 */
const OFFSET = -7 * 3600_000;

/** Vancouver's clock at a moment, to be read as UTC: getUTCHours(), or a formatter whose time zone is UTC. */
export const vancouverWall = (ms: number): Date => new Date(ms + OFFSET);

/** Day of week (0 = Sunday) and minutes since midnight, in Vancouver. */
export function vancouverClock(ms: number): { dow: number; minutes: number } {
  const w = vancouverWall(ms);
  return { dow: w.getUTCDay(), minutes: w.getUTCHours() * 60 + w.getUTCMinutes() };
}

/** Kitchens usually stop taking orders about this long before closing. */
export const LAST_ORDER_BEFORE_CLOSE = 30;
/** Don't suggest a place that closes sooner than this. */
export const MIN_MINUTES_BEFORE_CLOSE = 45;

// ---- planning ahead ----

/** A meal further ahead than this is planned: places are checked against their hours at that time. */
export const PLANNED_FROM = 15 * 60_000;
/** Lunch and dinner, in minutes after midnight, for the quick choices. */
export const LUNCH = 12 * 60;
export const DINNER = 18 * 60 + 30;

/** A day in Vancouver: year, month (1–12), day of the month. */
export interface Day {
  y: number;
  m: number;
  d: number;
}

/** The Vancouver date `days` after the one `ms` falls on. */
export function vancouverDay(ms: number, days = 0): Day {
  const x = vancouverWall(ms + days * 24 * 3600_000);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
}

/** A wall-clock time in Vancouver (minutes after midnight on `day`) as ms since epoch. */
export const vancouverMs = (day: Day, minutes: number): number => Date.UTC(day.y, day.m - 1, day.d, 0, minutes) - OFFSET;

/**
 * How many days a meal can be planned for, today included: four weeks (2026-12-22; it was the week that
 * Google has dated hours for, and 「下周三」 or 「跨年」 quietly looked for a place open now).
 */
export const PLAN_DAYS = 28;
export const planUntil = (now: number) => vancouverMs(vancouverDay(now, PLAN_DAYS), 0);

/**
 * Google gives a place's opening hours day by day, holidays and all, for today and the next six days.
 * Later than that only its usual week is known (Place.week).
 */
export const datedUntil = (now: number) => vancouverMs(vancouverDay(now, 7), 0);

/** A planned time from a phone: at least PLANNED_FROM ahead and within PLAN_DAYS, or null for now. */
export function cleanAt(x: unknown, now: number): number | null {
  if (typeof x !== "number" || !Number.isFinite(x)) return null;
  if (x - now < PLANNED_FROM || x > planUntil(now)) return null;
  return Math.round(x / 60_000) * 60_000;
}

/** When the meal is: the planned time while it's still ahead, otherwise now. */
export const mealTime = (at: number | null | undefined, now: number) => (at && at - now >= PLANNED_FROM ? at : now);

/** The quick choices still ahead: today's and tomorrow's lunch and dinner. */
export function mealSlots(now: number): { id: "lunch0" | "dinner0" | "lunch1" | "dinner1"; at: number }[] {
  const today = vancouverDay(now);
  const tomorrow = vancouverDay(now, 1);
  const slots = [
    { id: "lunch0" as const, at: vancouverMs(today, LUNCH) },
    { id: "dinner0" as const, at: vancouverMs(today, DINNER) },
    { id: "lunch1" as const, at: vancouverMs(tomorrow, LUNCH) },
    { id: "dinner1" as const, at: vancouverMs(tomorrow, DINNER) },
  ];
  return slots.filter((s) => s.at - now >= 2 * PLANNED_FROM);
}

