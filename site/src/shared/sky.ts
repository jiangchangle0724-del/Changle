/**
 * A place's weather for the days ahead, from MET Norway's forecast (api.met.no, Locationforecast 2.0:
 * CC BY 4.0, commercial use too, with the source named), cut down to what a window shows: how warm,
 * how much cloud, what falls. The rooms server cuts and keeps it (worker/sky.ts); the world clock
 * reads it for any moment of the next nine days (skyAt). Nothing browser-only in here.
 */

/** What comes down, or hangs in the air; "" for a dry sky. */
export type Fall = "" | "fog" | "drizzle" | "rain" | "pour" | "sleet" | "flurry" | "snow" | "blizzard" | "storm";
const LETTERS: Record<Fall, string> = { "": "-", fog: "f", drizzle: "d", rain: "r", pour: "p", sleet: "l", flurry: "u", snow: "s", blizzard: "b", storm: "t" };
const FALLS = Object.fromEntries(Object.entries(LETTERS).map(([k, v]) => [v, k])) as Record<string, Fall>;

/** One place, as it travels. Steps are an hour apart for two days and a half, then six. */
export type Sky = {
  /** the first step, in hours since 1970 */
  from: number;
  /** each step, in hours after the first */
  h: number[];
  /** °C */
  t: number[];
  /** how much of the sky is cloud, in tenths, a digit each ("a" is all of it) */
  c: string;
  /** what falls, a letter each */
  w: string;
};
export type Skies = { at: number; cities: Record<string, Sky> };

/** MET's name for the weather (lightrainshowers_day, heavysnowandthunder) as one of ours. */
export function fallOf(symbol: string | undefined): Fall {
  if (!symbol) return "";
  if (symbol.includes("thunder")) return "storm";
  if (symbol.startsWith("fog")) return "fog";
  if (symbol.includes("sleet")) return "sleet";
  const [light, heavy] = [symbol.startsWith("light"), symbol.startsWith("heavy")];
  if (symbol.includes("snow")) return light ? "flurry" : heavy ? "blizzard" : "snow";
  if (symbol.includes("rain")) return light ? "drizzle" : heavy ? "pour" : "rain";
  return "";
}

type Ahead = { summary?: { symbol_code?: string } };
type Step = { time?: string; data?: { instant?: { details?: { air_temperature?: number; cloud_area_fraction?: number } }; next_1_hours?: Ahead; next_6_hours?: Ahead } };

/** MET's answer, forty kilobytes of it, as less than one. Null when it isn't one. */
export function slim(raw: unknown): Sky | null {
  const steps = (raw as { properties?: { timeseries?: Step[] } } | null)?.properties?.timeseries;
  if (!Array.isArray(steps)) return null;
  const out: Sky = { from: 0, h: [], t: [], c: "", w: "" };
  for (const s of steps) {
    const hour = Date.parse(s?.time ?? "") / 3_600_000;
    const { air_temperature: temp, cloud_area_fraction: cloud } = s?.data?.instant?.details ?? {};
    if (!Number.isInteger(hour) || typeof temp !== "number" || !Number.isFinite(temp)) continue;
    if (!out.h.length) out.from = hour;
    if (out.h.length && hour - out.from <= out.h[out.h.length - 1]) continue;
    out.h.push(hour - out.from);
    out.t.push(Math.round(temp));
    out.c += Math.round(Math.max(0, Math.min(100, cloud ?? 0)) / 10).toString(11);
    out.w += LETTERS[fallOf((s.data?.next_1_hours ?? s.data?.next_6_hours)?.summary?.symbol_code)];
  }
  return out.h.length ? out : null;
}

/** What came over the network, or was kept on the phone, is only believed if it holds together. */
export function isSky(v: unknown): v is Sky {
  const s = v as Sky | null;
  return !!s && Number.isInteger(s.from) && Array.isArray(s.h) && s.h.length > 0 && s.h.every(Number.isFinite) && Array.isArray(s.t) && s.t.length === s.h.length && s.t.every(Number.isFinite) && typeof s.c === "string" && s.c.length === s.h.length && typeof s.w === "string" && s.w.length === s.h.length;
}

export type Weather = {
  /** °C, whole */
  temp: number;
  /** how much of the sky is cloud, 0 to 1 */
  cover: number;
  fall: Fall;
  /** how far something is coming down, 0 to 1, and how thick the fog is: these pass from one hour into the next, so a picture never jumps */
  wet: number;
  mist: number;
  /** how white the ground is with snow, 0 to 1: it builds up while it snows, and goes in the rain and the warm */
  lying: number;
  /** 1 while the forecast reaches this moment, less just before its first hour and just after its last, so a picture can ease into it */
  sure: number;
};
/** hours the picture takes to ease in and out at the forecast's two ends */
const EDGE = 3;
/** the least cloud there is while something comes down: a shower out of a blue sky would look like a mistake */
const CLOUDED: Partial<Record<Fall, number>> = { drizzle: 0.74, flurry: 0.74, rain: 0.9, sleet: 0.9, snow: 0.9, pour: 1, blizzard: 1, storm: 1 };
/** what an hour of it does to the snow on the ground */
const SETTLES: Partial<Record<Fall, number>> = { flurry: 0.1, snow: 0.25, blizzard: 0.5, sleet: 0.04, drizzle: -0.1, rain: -0.25, pour: -0.5, storm: -0.4 };
/** and what's there already when it's snowing as the forecast begins; in deep cold there nearly always is some */
const BEGUN: Partial<Record<Fall, number>> = { sleet: 0.25, flurry: 0.5, snow: 0.8, blizzard: 1 };
const DEEP_COLD = -12;

const between = (a: number, b: number, f: number) => a + (b - a) * f;
const within = (v: number) => Math.max(0, Math.min(1, v));

/** The weather at an instant; null when the forecast doesn't go there (yesterday, or in two weeks). */
export function skyAt(sky: Sky, ms: number): Weather | null {
  const x = ms / 3_600_000 - sky.from;
  const last = sky.h.length - 1;
  // (the last step speaks for the six hours after it, as the ones before it do)
  const end = sky.h[last] + (last ? Math.min(6, sky.h[last] - sky.h[last - 1]) : 1);
  const sure = Math.min(1, 1 + x / EDGE, 1 + (end - x) / EDGE);
  if (sure <= 0) return null;
  const fall = (k: number): Fall => FALLS[sky.w[k]] ?? "";
  // the snow on the ground, step by step up to now
  let i = 0;
  let lying = BEGUN[fall(0)] ?? (sky.t[0] <= DEEP_COLD ? 0.7 : 0);
  const settle = (k: number, was: number) => within(was + (sky.h[k + 1] - sky.h[k]) * ((SETTLES[fall(k)] ?? 0) - Math.max(0, sky.t[k] - 1) * 0.03));
  while (i < last && sky.h[i + 1] <= x) lying = settle(i++, lying);
  const j = Math.min(last, i + 1);
  const f = j === i ? 0 : within((x - sky.h[i]) / (sky.h[j] - sky.h[i]));
  const cover = (k: number) => Math.max(parseInt(sky.c[k], 11) / 10, CLOUDED[fall(k)] ?? 0);
  const wet = (k: number) => (fall(k) && fall(k) !== "fog" ? 1 : 0);
  const mist = (k: number) => (fall(k) === "fog" ? 1 : 0);
  return {
    temp: Math.round(between(sky.t[i], sky.t[j], f)),
    cover: between(cover(i), cover(j), f),
    fall: fall(i),
    wet: between(wet(i), wet(j), f),
    mist: between(mist(i), mist(j), f),
    lying: j === i ? lying : between(lying, settle(i, lying), f),
    sure,
  };
}
