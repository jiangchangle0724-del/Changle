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

/** The kinds of weather the page tells apart. */
export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

/** A WMO weather code's kind (open-meteo.com/en/docs: 0 clear … 95–99 thunderstorm). */
export function kindOf(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

export const WEATHER_LABEL: Record<WeatherKind, readonly [string, string]> = {
  clear: ["晴", "Clear"],
  partly: ["多云", "Partly cloudy"],
  cloudy: ["阴", "Cloudy"],
  fog: ["有雾", "Fog"],
  drizzle: ["小雨", "Drizzle"],
  rain: ["有雨", "Rain"],
  snow: ["有雪", "Snow"],
  storm: ["雷雨", "Thunderstorms"],
};

/** Lucide's weather icons (lucide.dev, ISC licence): sun, cloud-sun, cloud, cloud-fog, cloud-drizzle, cloud-rain, cloud-snow, cloud-lightning. */
const CLOUD = '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/>';
const PATHS: Record<WeatherKind, string> = {
  clear:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  partly:
    '<path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
  cloudy: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  fog: `${CLOUD}<path d="M16 17H7"/><path d="M17 21H9"/>`,
  drizzle: `${CLOUD}<path d="M8 19v1"/><path d="M8 14v1"/><path d="M16 19v1"/><path d="M16 14v1"/><path d="M12 21v1"/><path d="M12 16v1"/>`,
  rain: `${CLOUD}<path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/>`,
  snow: `${CLOUD}<path d="M8 15h.01"/><path d="M8 19h.01"/><path d="M12 17h.01"/><path d="M12 21h.01"/><path d="M16 15h.01"/><path d="M16 19h.01"/>`,
  storm: '<path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/>',
};

/** A kind's icon, decorative (its name is said in words next to it). */
export const weatherIcon = (kind: WeatherKind): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[kind]}</svg>`;
