// The weather each day shown: a glance at the days in the calendar, the day's over the city and in
// its heading (Steve, 2 December 2026: "我要这是你见过最惊艳的"). From MET Norway (api.met.no,
// Locationforecast 2.0: free, no key, commercial use too, CC BY 4.0, said in the page's foot; until 22
// December it was Open-Meteo, whose free forecast isn't for a site that sells memberships).
// Vancouver's forecast: the region's isn't one, but the city's is the one people plan by. It reaches
// nine days or ten, so the last few of the two weeks have none. Asked by the hourly :05 cron
// (src/worker.ts) and kept in KV for two days; the page only reads it, and without it shows no weather.
import { vanParts } from "./time";
import type { WeatherKind } from "./view/wx";

/** Where it's kept (KV CACHE). */
export const WEATHER_KEY = "events:weather:met";

/** Vancouver's forecast: an hour at a time for two days and a half, then six, with each six hours' highest and lowest. */
export const WEATHER_URL = "https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=49.26&lon=-123.12";

/** A day's weather: what it's like from seven in the morning to midnight, the highest and lowest °C (whole degrees). */
export interface DayWeather {
  kind: WeatherKind;
  hi: number;
  lo: number;
}

/** What's kept: when it was asked, and each day's. */
export interface Weather {
  fetchedAt: string;
  days: Record<string, DayWeather>;
  /** today's hours so far, which the forecast no longer has: the warmest and the coldest */
  gone?: { day: string; hi: number; lo: number };
  /** when MET last changed it, in its own words: next time it's only asked whether it has since */
  modified?: string;
}

type Ahead = { summary?: { symbol_code?: unknown }; details?: { air_temperature_max?: unknown; air_temperature_min?: unknown } };
type Step = { time?: unknown; data?: { instant?: { details?: { air_temperature?: unknown } }; next_1_hours?: Ahead; next_6_hours?: Ahead } };
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** What an hour is like: what comes down, or how much of the sky is cloud (0 to 1). */
type Hour = "storm" | "snow" | "rain" | "drizzle" | "fog" | number;

/** MET's name for the weather (api.met.no/weatherapi/weathericon/2.0/documentation: "lightrainshowers_day") as an hour of it. */
function hourOf(symbol: string): Hour {
  if (symbol.includes("thunder")) return "storm";
  if (/snow|sleet/.test(symbol)) return "snow";
  if (symbol.includes("rain")) return symbol.startsWith("light") ? "drizzle" : "rain";
  if (symbol.startsWith("fog")) return "fog";
  return symbol.startsWith("clearsky") ? 0 : symbol.startsWith("fair") ? 0.2 : symbol.startsWith("partlycloudy") ? 0.5 : 1;
}

/** The hours of a day as one kind: what comes down for two of them or more, else a morning of fog, else the clouds. */
function kindOf(hours: Hour[]): WeatherKind {
  const many = (...what: Hour[]) => hours.filter((h) => what.includes(h)).length;
  const some = Math.min(2, hours.length);
  if (many("storm")) return "storm";
  if (many("snow") >= some && many("snow") >= many("rain")) return "snow";
  if (many("rain") >= some) return "rain";
  if (many("snow", "rain", "drizzle") >= some) return "drizzle";
  if (many("fog") >= Math.min(3, hours.length)) return "fog";
  const cloud = hours.reduce<number>((sum, h) => sum + (typeof h === "number" ? h : 1), 0) / hours.length;
  return cloud < 0.3 ? "clear" : cloud < 0.75 ? "partly" : "cloudy";
}

/** from seven in the morning on: nobody goes out by the weather at four */
const UP = 7;
/** a day the forecast only just reaches isn't one (today is, however little is left of it) */
const ENOUGH = 10;
const HOUR = 3_600_000;

/** MET's answer as each day's weather, its days by Vancouver's calendar; null when it isn't one. `had`: what was kept before. */
export function parseWeather(raw: unknown, now: number, had: Weather | null = null): Weather | null {
  const steps = (raw as { properties?: { timeseries?: Step[] } } | null)?.properties?.timeseries;
  if (!Array.isArray(steps)) return null;
  const today = vanParts(now).date;
  const seen: Record<string, { hours: Hour[]; temps: number[] }> = {};
  const at = (ms: number) => (seen[vanParts(ms).date] ??= { hours: [], temps: [] });
  let first: number | null = null;
  for (const s of steps) {
    const ms = typeof s?.time === "string" ? Date.parse(s.time) : NaN;
    const temp = num(s?.data?.instant?.details?.air_temperature);
    if (!Number.isFinite(ms) || temp === null) continue;
    first ??= temp;
    at(ms).temps.push(temp);
    const long = s.data?.next_1_hours ? 1 : 6;
    const ahead = s.data?.next_1_hours ?? s.data?.next_6_hours;
    const symbol = ahead?.summary?.symbol_code;
    if (typeof symbol !== "string") continue;
    for (let k = 0; k < long; k++) if (vanParts(ms + k * HOUR).hour >= UP) at(ms + k * HOUR).hours.push(hourOf(symbol));
    // (six hours' own extremes go to the day most of them are in)
    if (long === 6) at(ms + 3 * HOUR).temps.push(...[num(ahead?.details?.air_temperature_max), num(ahead?.details?.air_temperature_min)].filter((v) => v !== null));
  }
  if (first === null) return null;
  const before = had?.gone?.day === today ? had.gone : null;
  const gone = { day: today, hi: Math.max(first, before?.hi ?? first), lo: Math.min(first, before?.lo ?? first) };
  const days: Record<string, DayWeather> = {};
  // (at five to midnight the forecast may start with tomorrow: today's stays as it was)
  if (had?.days[today]) days[today] = had.days[today];
  for (const [day, { hours, temps }] of Object.entries(seen)) {
    if (day < today || !temps.length || hours.length < (day === today ? 1 : ENOUGH)) continue;
    const all = day === today ? [...temps, gone.hi, gone.lo] : temps;
    days[day] = { kind: kindOf(hours), hi: Math.round(Math.max(...all)), lo: Math.round(Math.min(...all)) };
  }
  return Object.keys(days).length ? { fetchedAt: new Date(now).toISOString(), days, gone } : null;
}

/** Asks MET Norway and keeps the answer; a failed ask keeps what was kept before. Whether there's a forecast from now. */
export async function refreshWeather(env: { CACHE: KVNamespace }, now = Date.now()): Promise<boolean> {
  try {
    const had = await env.CACHE.get<Weather>(WEATHER_KEY, "json");
    // MET's terms (api.met.no/doc/TermsOfService): say who's asking, and don't fetch again what hasn't changed
    const headers: Record<string, string> = { accept: "application/json", "user-agent": "changle/1.0 (+https://changle.ca)" };
    if (had?.modified) headers["if-modified-since"] = had.modified;
    const res = await fetch(WEATHER_URL, { headers, signal: AbortSignal.timeout(5000) });
    const weather = res.status === 304 && had ? { ...had, fetchedAt: new Date(now).toISOString() } : res.ok ? parseWeather(await res.json(), now, had) : null;
    if (!weather) return false;
    const modified = res.headers.get("last-modified") ?? had?.modified;
    await env.CACHE.put(WEATHER_KEY, JSON.stringify({ ...weather, modified }), { expirationTtl: 2 * 86_400 });
    return true;
  } catch {
    return false;
  }
}

export { WEATHER_LABEL, weatherIcon, type WeatherKind } from "./view/wx";
