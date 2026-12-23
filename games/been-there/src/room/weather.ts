// The weather right now in each city, for the touchdown and the arrival card. The Worker asks the
// site's own weather (rooms.changle.ca/api/sky: site/worker/sky.ts), which has it from MET Norway
// (CC BY 4.0, commercial use too) and keeps MET's rules for every part of changle.ca at once. The
// Worker keeps the answer for 15 minutes; the pages ask the Worker.
// Nothing in the game's rules depends on it: if the weather can't be had, it just isn't shown.

export interface CityWeather {
  /** °C, rounded. */
  t: number;
  /** What the sky is like, as a WMO weather code: what pages have always been sent, those still open too. */
  code: number;
}

export interface WeatherReport {
  at: number;
  cities: Record<string, CityWeather>;
}

export type WeatherKind = "clear" | "cloudy" | "overcast" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export const WEATHER_TTL = 15 * 60_000;

/** What the sky looks like for a WMO weather code. */
export function weatherKind(code: number): WeatherKind {
  if (code <= 1) return "clear";
  if (code === 2) return "cloudy";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

/** As many cities as one request may ask about. */
const MOST = 12;

/** The requests that ask about these cities. */
export function weatherUrls(ids: string[]): string[] {
  const urls: string[] = [];
  for (let i = 0; i < ids.length; i += MOST) urls.push(`https://rooms.changle.ca/api/sky?c=${ids.slice(i, i + MOST).join(",")}`);
  return urls;
}

/** The site's letter for what comes down (site/src/shared/sky.ts), as a WMO code; sleet counts as snow. */
const CODES: Record<string, number> = { f: 45, d: 51, r: 61, p: 65, l: 71, u: 71, s: 73, b: 75, t: 95 };

/** One city's forecast, as the site sends it: steps `h` hours after `from` (hours since 1970), their °C, their cloud in tenths ("a" is ten), their letter. */
type Forecast = { from: number; h: number[]; t: number[]; c: string; w: string };
function isForecast(v: unknown): v is Forecast {
  const f = v as Partial<Forecast> | null | undefined;
  return !!f && typeof f.from === "number" && Array.isArray(f.h) && Array.isArray(f.t) && typeof f.c === "string" && typeof f.w === "string";
}

/** What a forecast says for now, or null when it doesn't reach now. */
function nowOf(f: Forecast, at: number): CityWeather | null {
  const hour = at / 3_600_000 - f.from;
  // (steps are an hour apart, six from the third day on)
  if (!(hour > -2) || hour > f.h[f.h.length - 1] + 6) return null;
  let i = 0;
  while (i + 1 < f.h.length && f.h[i + 1] <= hour) i++;
  const cloud = parseInt(f.c[i], 11);
  if (typeof f.t[i] !== "number") return null;
  return { t: Math.round(f.t[i]), code: CODES[f.w[i]] ?? (cloud <= 3 ? 0 : cloud <= 8 ? 2 : 3) };
}

/** The answers read, as the weather now; a city that's missing or unreadable is left out. */
export function parseWeather(answers: unknown[], at: number): WeatherReport {
  const cities: Record<string, CityWeather> = {};
  for (const answer of answers)
    for (const [id, f] of Object.entries((answer as { cities?: Record<string, unknown> } | null | undefined)?.cities ?? {})) {
      const now = isForecast(f) ? nowOf(f, at) : null;
      if (now) cities[id] = now;
    }
  return { at, cities };
}
