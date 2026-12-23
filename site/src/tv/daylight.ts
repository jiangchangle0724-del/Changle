/**
 * What time of day it is outside the big screen's window: how high the sun stands over Vancouver, how far that is
 * from night to dusk to day (the city is painted three times: scripts/art/tv_city.py), and the colours of the sky.
 * Plain arithmetic from UTC, so it is right on a TV anywhere, whatever it thinks of B.C.'s clocks.
 */
export const HOURS = ["night", "dusk", "day"] as const;
export type Hour = (typeof HOURS)[number];

/**
 * How high the sun stands over Vancouver, in degrees; below the horizon it is negative. (The almanac's short formulas,
 * good to a hundredth of a degree: tests/tv-room.test.ts holds them against the world clock's.) In one piece, with
 * nothing from outside it: the page's own first picture runs it too, as it is written here (scripts/openings.ts).
 */
export function sunOver(ms: number): number {
  const rad = Math.PI / 180;
  const d = (ms - 946728000000) / 86400000;
  const g = (357.529 + 0.98560028 * d) * rad;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const tilt = 23.439 * rad;
  const up = Math.asin(Math.sin(tilt) * Math.sin(l));
  const turned = ((18.697374558 + 24.06570982441908 * d) * 15 - 123.12) * rad - Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  return Math.asin(Math.sin(49.28 * rad) * Math.sin(up) + Math.cos(49.28 * rad) * Math.cos(up) * Math.cos(turned)) / rad;
}
/** Whether it is on its way up. */
export const morningAt = (ms: number) => sunOver(ms + 600_000) > sunOver(ms);

const ease = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 0 night, 1 dusk (dawn is the same picture), 2 day; between them, the later picture over the earlier one. */
export const hourAt = (sun: number) => (sun < 0 ? ease(-11, -5, sun) : 1 + ease(0.5, 7.5, sun));
/** The picture nearest to it: what the page shows before anything else is here. */
export const nearest = (hour: number): Hour => HOURS[Math.round(hour)];

type Rgb = [number, number, number];
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Rgb;
const css = (c: Rgb) => `rgb(${c.map(Math.round).join(" ")})`;

/** From the top of the window down to the mountains, by the sun's altitude. White words stand on the first two: they stay deep. */
type Row = [sun: number, top: string, middle: string, low: string, horizon: string];
const NIGHT: Row = [-14, "#100c35", "#1d134f", "#331e6a", "#58308a"];
const DAY: Row[] = [
  [13, "#1f66c0", "#2e77c9", "#73b1ea", "#cfe9fa"],
  [40, "#1a5fbc", "#2a74c9", "#65aaeb", "#bfe2fa"],
];
const EVENING: Row[] = [NIGHT, [-8, "#181a5e", "#392c86", "#7b479f", "#c06a9e"], [-4, "#23308e", "#6a45ab", "#dd6fa0", "#ffb06c"], [0, "#2a489f", "#7a5ab4", "#ee8a8c", "#ffc67c"], [6, "#2a60b4", "#4e7bc0", "#dcb6b0", "#ffe0a8"], ...DAY];
/** Cooler and pinker than the evening. */
const MORNING: Row[] = [NIGHT, [-8, "#171c60", "#33358a", "#7560ad", "#b981b4"], [-4, "#28409a", "#5f5fb4", "#d487b4", "#ffc0a6"], [0, "#2f57a8", "#6a75bb", "#e2a6ba", "#ffd8ac"], [6, "#2c67b8", "#4a84c4", "#bccbe0", "#ffeac6"], ...DAY];
/** The same under a ceiling of clouds: night, dusk, day. */
const GREY = [
  ["#131233", "#1d1b45", "#2e2a5b", "#46406f"],
  ["#30335e", "#50507f", "#866f94", "#b98f96"],
  ["#4f6183", "#6d80a0", "#9badc5", "#bfcbd9"],
].map((r) => r.map(rgb));

/** The sky's four colours, from the top down. `cloud`: from 0, clear, to 1, no blue left. */
export function skyColours(sun: number, morning: boolean, cloud: number): Rgb[] {
  const rows = morning ? MORNING : EVENING;
  const next = rows.findIndex((r) => r[0] >= sun);
  const b = rows[next < 0 ? rows.length - 1 : next];
  const a = rows[next < 0 ? rows.length - 1 : Math.max(0, next - 1)];
  const t = a === b ? 0 : (sun - a[0]) / (b[0] - a[0]);
  const hour = hourAt(sun);
  const from = Math.min(1, Math.floor(hour));
  const veil = ease(0.35, 1, cloud);
  return [0, 1, 2, 3].map((i) => mix(mix(rgb(a[i + 1] as string), rgb(b[i + 1] as string), t), mix(GREY[from][i], GREY[from + 1][i], hour - from), veil));
}

/** ...as a background. The mountains begin some 60% down the picture, and a TV's own top edge is 25% down it. */
export function skyOver(sun: number, morning: boolean, cloud: number): string {
  const c = skyColours(sun, morning, cloud);
  return `linear-gradient(${css(c[0])} 16%, ${css(c[1])} 33%, ${css(c[2])} 47%, ${css(c[3])} 60%)`;
}
