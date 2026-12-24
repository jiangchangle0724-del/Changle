/**
 * The sky over a city at an instant: how high its sun stands, when it rises and sets, tonight's
 * moon, and the colors all of that gives (paint.ts draws them). Plain arithmetic, nothing asked of
 * the network; tests/clock.test.ts holds it against almanacs.
 */
const RAD = Math.PI / 180;
const DAY = 86_400_000;
/** 2000-01-01 12:00 UTC, where the almanac's formulas count from */
const J2000 = 946_728_000_000;

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
/** 0 below `a`, 1 above `b`, and a gentle slope between them (either may be the larger) */
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The sun's declination and the hour angle it has at a longitude (the Astronomical Almanac's short formulas, good to about 0.01°). */
function sunAt(lon: number, ms: number) {
  const d = (ms - J2000) / DAY;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const sidereal = (18.697374558 + 24.06570982441908 * d) * 15 * RAD;
  let hour = (sidereal + lon * RAD - ra) % (2 * Math.PI);
  if (hour > Math.PI) hour -= 2 * Math.PI;
  if (hour < -Math.PI) hour += 2 * Math.PI;
  return { dec, hour };
}

/** How high the sun stands, in degrees; below the horizon it is negative. */
export function sunAltitude([lat, lon]: readonly [number, number], ms: number) {
  const { dec, hour } = sunAt(lon, ms);
  return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(hour)) / RAD;
}

/** The day (or the night) an instant falls in: from sunrise to sunset, or from sunset to sunrise. */
export type Watch = { up: boolean; from: number; to: number };

/** The middle of the sun's day nearest to an instant, and half that day's length in ms (0 when it never rises, half a day when it never sets). */
function noonNear([lat, lon]: readonly [number, number], ms: number) {
  let noon = ms;
  for (let i = 0; i < 3; i++) noon -= (sunAt(lon, noon).hour / (2 * Math.PI)) * DAY;
  const { dec } = sunAt(lon, noon);
  // the sun's upper edge on the horizon, bent by the air: 0.833° below it
  const c = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec));
  return { noon, half: c >= 1 ? 0 : c <= -1 ? DAY / 2 : (Math.acos(c) / (2 * Math.PI)) * DAY };
}

export function watchAt(at: readonly [number, number], ms: number): Watch {
  const { noon, half } = noonNear(at, ms);
  if (ms >= noon - half && ms < noon + half) return { up: true, from: noon - half, to: noon + half };
  if (ms < noon - half) {
    const before = noonNear(at, noon - DAY);
    return { up: false, from: before.noon + before.half, to: noon - half };
  }
  const after = noonNear(at, noon + DAY);
  return { up: false, from: noon + half, to: after.noon - after.half };
}

/** The moon's phase: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(ms: number) {
  const age = (ms - Date.UTC(2000, 0, 6, 18, 14)) / DAY / 29.530588853;
  return age - Math.floor(age);
}

/* ---------------- colors ---------------- */

export type Rgb = [number, number, number];
export const hex = (s: string): Rgb => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.round(a * 1000) / 1000})`;

/** The sky from the top down to the horizon, then what stands against it: far off, the city, close by. */
export type Palette = { top: Rgb; middle: Rgb; low: Rgb; horizon: Rgb; far: Rgb; city: Rgb; near: Rgb };
const NAMES = ["top", "middle", "low", "horizon", "far", "city", "near"] as const;
type Row = [altitude: number, ...colors: string[]];

/** By the sun's altitude, going down. White words stand on the top and the middle at every hour, so those two stay deep. */
const EVENING: Row[] = [
  [-18, "#060a28", "#0e1644", "#1b2763", "#2f3b7c", "#1a245e", "#0f1744", "#080d2f"],
  [-12, "#0c133f", "#1a2768", "#39458f", "#6360a8", "#2f387e", "#19215c", "#0d1340"],
  [-6, "#1a2a6c", "#48489a", "#a9649b", "#f58f76", "#7c5597", "#3f3677", "#231f50"],
  [-1, "#2b4a9a", "#6c5cab", "#e97b68", "#ffb765", "#bb6a86", "#6e4580", "#3d2c5c"],
  [5, "#2c63b4", "#4a79ba", "#cbb1ab", "#ffd79a", "#b0959f", "#6b7aa3", "#3f5585"],
  [14, "#1f66c0", "#2e77c9", "#73b1ea", "#cfe9fa", "#86b9e3", "#4f8fcb", "#2c68a8"],
  [40, "#1a5fbc", "#2a74c9", "#65aaeb", "#bfe2fa", "#7ab2e4", "#4488c9", "#2562a5"],
];
/** The same on its way up: cooler and pinker than the evening. */
const MORNING: Row[] = [
  EVENING[0],
  [-12, "#0e1645", "#1e2f72", "#40549b", "#6f7cb8", "#303f85", "#1b2862", "#0e1746"],
  [-6, "#1e3478", "#4a5ba6", "#a184bd", "#f7b3ab", "#8574b0", "#4a4b8c", "#292c60"],
  [-1, "#305aab", "#6068b2", "#dd9fb4", "#ffd3a8", "#b58fb8", "#6d6a9f", "#40457a"],
  [5, "#2f69ba", "#4577ba", "#b9c3d8", "#ffe6bd", "#a3afcf", "#6687b8", "#3c5f95"],
  EVENING[5],
  EVENING[6],
];
const ready = (rows: Row[]) => rows.map(([alt, ...c]) => ({ alt: alt as number, c: (c as string[]).map(hex) }));
const KEYS = { evening: ready(EVENING), morning: ready(MORNING) };

export function palette(altitude: number, morning: boolean): Palette {
  const rows = morning ? KEYS.morning : KEYS.evening;
  const i = Math.max(1, rows.findIndex((r) => altitude <= r.alt));
  const [a, b] = altitude >= rows[rows.length - 1].alt ? [rows[rows.length - 1], rows[rows.length - 1]] : [rows[i - 1], rows[i]];
  const t = a === b ? 0 : clamp((altitude - a.alt) / (b.alt - a.alt));
  return Object.fromEntries(NAMES.map((n, j) => [n, mix(a.c[j], b.c[j], t)])) as Palette;
}

/** Any color under cloud: slate, blue rather than grey, and never so light that white words are lost on it. The night's own blue mostly stays. */
export function slate(c: Rgb, much: number): Rgb {
  const top = Math.max(...c);
  const l = 0.72 * (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) + 0.28 * top;
  return mix(c, [l * 0.71, l * 0.88, Math.min(255, l * 1.1)], much * (0.45 + 0.55 * smooth(40, 130, top)));
}
/** what stands against it keeps clear of it: with no color left between them, only light and dark tell a tower from the cloud behind it */
const DEEPER: Partial<Record<keyof Palette, number>> = { city: 0.3, near: 0.2, far: 0.12 };
/** The same sky under cloud: its colors run together. */
export const dull = (p: Palette, much: number) => Object.fromEntries(NAMES.map((n) => [n, mix(slate(p[n], much), [0, 0, 0], (DEEPER[n] ?? 0) * much)])) as Palette;

/** How many of a city's windows are still lit at an hour of its own day (0 to 24): the evening's nearly all, one in twelve in the small hours. */
export function litShare(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  if (h < 1) return 0.2 - 0.12 * h;
  if (h < 5) return 0.08;
  if (h < 6.5) return 0.08 + (h - 5) * 0.28;
  if (h < 17) return 0.5;
  if (h < 18.5) return 0.5 + (h - 17) * 0.253;
  if (h < 21.5) return 0.88;
  return 0.88 - (h - 21.5) * 0.272;
}

/* ---------------- people ---------------- */

/** What people there are most likely doing: asleep, just up, out and about, or about to turn in. */
export type Doing = "asleep" | "up" | "day" | "late";
export const doingAt = (hour: number): Doing => (hour < 6 || hour >= 23 ? "asleep" : hour < 8 ? "up" : hour >= 22 ? "late" : "day");
