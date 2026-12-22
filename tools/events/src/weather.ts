// The weather each day shown: a glance at the two weeks in the day strip, the day's in its heading
// (Steve, 2 December 2026: "我要这是你见过最惊艳的"). From Open-Meteo (open-meteo.com: free, no key,
// CC BY 4.0, said in the page's foot), Vancouver's forecast: the region's isn't one, but the city's
// is the one people plan by. Asked by the hourly :05 cron (src/worker.ts) and kept in KV for two
// days; the page only reads it, and without it shows no weather.

/** Where it's kept (KV CACHE). */
export const WEATHER_KEY = "events:weather";

/** Vancouver's daily forecast, 16 days, its days by Vancouver's calendar. */
export const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=49.26&longitude=-123.12&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FVancouver&forecast_days=16";

/** A day's weather: its WMO code, the highest and lowest °C (whole degrees), the likeliest rain in %. */
export interface DayWeather {
  code: number;
  hi: number;
  lo: number;
  rain: number | null;
}

/** What's kept: when it was asked, and each day's. */
export interface Weather {
  fetchedAt: string;
  days: Record<string, DayWeather>;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Open-Meteo's answer as each day's weather; null when it isn't one (a day with no code or temperatures is left out). */
export function parseWeather(raw: unknown, fetchedAt: string): Weather | null {
  const daily = (raw as { daily?: Record<string, unknown> } | null)?.daily;
  const col = (k: string) => (Array.isArray(daily?.[k]) ? (daily![k] as unknown[]) : null);
  const time = col("time");
  const code = col("weather_code");
  const hi = col("temperature_2m_max");
  const lo = col("temperature_2m_min");
  const rain = col("precipitation_probability_max");
  if (!time || !code || !hi || !lo) return null;
  const days: Record<string, DayWeather> = {};
  time.forEach((d, i) => {
    const c = num(code[i]);
    const h = num(hi[i]);
    const l = num(lo[i]);
    if (typeof d !== "string" || !DATE.test(d) || c === null || h === null || l === null) return;
    const r = num(rain?.[i]);
    days[d] = { code: Math.round(c), hi: Math.round(h), lo: Math.round(l), rain: r === null ? null : Math.round(r) };
  });
  return Object.keys(days).length ? { fetchedAt, days } : null;
}

/** Asks Open-Meteo and keeps the answer; a failed ask keeps what was kept before. Whether it was kept. */
export async function refreshWeather(env: { CACHE: KVNamespace }, now = Date.now()): Promise<boolean> {
  try {
    const res = await fetch(WEATHER_URL, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return false;
    const weather = parseWeather(await res.json(), new Date(now).toISOString());
    if (!weather) return false;
    await env.CACHE.put(WEATHER_KEY, JSON.stringify(weather), { expirationTtl: 2 * 86_400 });
    return true;
  } catch {
    return false;
  }
}

export { kindOf, WEATHER_LABEL, weatherIcon, type WeatherKind } from "./view/wx";
