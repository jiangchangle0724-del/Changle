// The day goes by while a round is on (2026-12-21): it starts in the afternoon, the sun goes down as the
// clock runs out, the lamps come on one after another, and the last half minute is played by night, so
// whoever wins dances under the lights. Only what it looks like: the rules don't know the hour, and every
// screen works it out of the same clock. This file is the light at each hour in each place; the arena
// (ui/Arena3D.tsx) hands it to the lamps, the sky (ui/sky.ts) and the sea.
import type { ArenaId } from "../engine";

export type Rgb = readonly [number, number, number];

export interface Hour {
  /** the light from the whole sky, the floor's throwing it back, and how strong they are */
  sky: Rgb;
  ground: Rgb;
  ambient: number;
  /** the sun, or the moon: its colour and strength, and where it stands: degrees round (0 the camera's side, 90 the right) and up */
  sun: Rgb;
  power: number;
  round: number;
  up: number;
  /** a light from behind, that lifts everyone off the floor */
  back: Rgb;
  backPower: number;
  /** the sky itself: overhead, along the horizon, and the glow round the sun */
  zenith: Rgb;
  horizon: Rgb;
  glow: Rgb;
  stars: number;
  /** the place's lamps: 0 all off, 1 all on (between, one after another from the left) */
  lamps: number;
  /** the light round everyone's edges (people.ts) */
  rim: number;
}

/** A colour as linear light, from its hex. */
function light(hex: string): Rgb {
  const part = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

/** the hours of a round (0 its start, 1 its end), and the light then */
type Day = readonly (readonly [at: number, Hour])[];

const hour = (sky: string, ground: string, ambient: number, sun: string, power: number, round: number, up: number, back: string, backPower: number, zenith: string, horizon: string, glow: string, stars: number, lamps: number, rim: number): Hour => ({
  sky: light(sky),
  ground: light(ground),
  ambient,
  sun: light(sun),
  power,
  round,
  up,
  back: light(back),
  backPower,
  zenith: light(zenith),
  horizon: light(horizon),
  glow: light(glow),
  stars,
  lamps,
  rim
});

const DAYS: Record<ArenaId, Day> = {
  // the seawall: a clear autumn afternoon, a sunset over the bay, the bridge and the city lit
  plaza: [
    [0, hour("#d9ecff", "#7d9a5c", 2.15, "#fff0d2", 3.7, -45, 48, "#bfe0ff", 0.9, "#3a8fdc", "#d8eef8", "#fff3d8", 0, 0, 0.26)],
    [0.3, hour("#dbe9fb", "#86975a", 2.1, "#ffe6b8", 3.8, -55, 42, "#c8def8", 0.9, "#3f8fd6", "#e4edf0", "#ffe9bf", 0, 0, 0.26)],
    [0.52, hour("#ffe2c6", "#8c7f52", 1.85, "#ffb868", 4.1, -74, 24, "#ffd0a0", 1.1, "#4c86c9", "#ffdcaa", "#ffc27a", 0, 0, 0.32)],
    [0.68, hour("#e2a7bd", "#5d4a5c", 1.75, "#ff8656", 2.6, -84, 13, "#ff9f86", 1.25, "#4c59a8", "#ffab86", "#ff8a5e", 0.05, 0.12, 0.38)],
    [0.775, hour("#a58ad2", "#3d3a5c", 1.92, "#ff7a5a", 0.02, -88, 8, "#d487b4", 1.2, "#33408f", "#e08aa6", "#ff7f6a", 0.3, 0.72, 0.42)],
    [0.776, hour("#a48ad3", "#3d3a5c", 1.92, "#a9c0ff", 0.02, 38, 50, "#d487b4", 1.2, "#33408f", "#df8aa7", "#ff7f6a", 0.3, 0.725, 0.42)],
    [0.88, hour("#a3b0ee", "#4a5270", 2.05, "#c4d4ff", 1.5, 24, 42, "#8f9fee", 1.5, "#18205a", "#6a6fc4", "#8f7fd0", 0.75, 1, 0.4)],
    [1, hour("#9cabec", "#454d6c", 2.0, "#ccdaff", 1.9, 22, 42, "#8fa3f0", 1.5, "#0b1034", "#36438c", "#5a5fb0", 1, 1, 0.4)]
  ],
  // the transit hall: daylight through the glass, then only the station's own lights
  metro: [
    [0, hour("#f4f8ff", "#8f9aa8", 2.7, "#ffffff", 2.7, -8, 74, "#cfe2f2", 0.95, "#69aee6", "#e2eff7", "#ffffff", 0, 0, 0.3)],
    [0.35, hour("#fbf3e6", "#93948f", 2.5, "#fff1d8", 2.9, -30, 58, "#dbe4ea", 0.95, "#5f9fdc", "#eee9dd", "#ffeccb", 0, 0, 0.3)],
    [0.58, hour("#ffe0c2", "#7d7a80", 2.0, "#ffbf7a", 3.0, -62, 34, "#ffc9a0", 1.0, "#5a74bd", "#ffc894", "#ffb26e", 0, 0.1, 0.34)],
    [0.74, hour("#c3a6d6", "#54557a", 1.8, "#ff9a6e", 1.0, -72, 26, "#d79ac0", 1.0, "#343f8c", "#d98ca4", "#ff8b70", 0.3, 0.75, 0.38)],
    [0.775, hour("#bba9dc", "#54567c", 1.88, "#ff9a6e", 0.02, -76, 22, "#c79cce", 1.0, "#2b357e", "#b683b0", "#c986a0", 0.45, 0.86, 0.39)],
    [0.776, hour("#bba9dc", "#54567c", 1.88, "#ffe8c6", 0.02, 0, 64, "#c79ccf", 1.0, "#2b357e", "#b583b0", "#c886a0", 0.45, 0.865, 0.39)],
    [0.84, hour("#b0b0e6", "#535a80", 1.96, "#ffe8c6", 1.1, 0, 64, "#a9a0e0", 1.0, "#1f2867", "#8478c0", "#9a80c8", 0.6, 0.97, 0.4)],
    [1, hour("#aab8ee", "#525c80", 2.0, "#ffe9c8", 1.9, 8, 58, "#93a8ee", 1.0, "#0d1238", "#3d4a92", "#6068b8", 1, 1, 0.42)]
  ],
  // the courtyard: a golden afternoon, a rose dusk over the roofs, red lanterns
  gallery: [
    [0, hour("#ffeeda", "#a88f66", 2.1, "#ffe0ae", 3.7, -57, 40, "#d6e4f4", 0.75, "#4d97d8", "#f2ead6", "#ffe9bd", 0, 0, 0.28)],
    [0.34, hour("#ffe8cc", "#a88a5e", 2.0, "#ffcf90", 3.9, -66, 31, "#f0dcc4", 0.85, "#548fcf", "#fbe2ba", "#ffd594", 0, 0, 0.3)],
    [0.56, hour("#ffcfae", "#86654c", 1.85, "#ffa45c", 3.6, -80, 19, "#ffb894", 1.05, "#5a6fbc", "#ffbd88", "#ff9c5c", 0, 0.08, 0.34)],
    [0.72, hour("#cf93ae", "#553f58", 1.72, "#ff7d56", 1.2, -86, 11, "#e08aa6", 1.15, "#3d458f", "#f08f86", "#ff7c62", 0.2, 0.55, 0.4)],
    [0.775, hour("#a588cc", "#433a5a", 1.95, "#ff7d5a", 0.02, -88, 8, "#c884b4", 1.15, "#2d3680", "#c87f9f", "#ff7f6a", 0.4, 0.82, 0.42)],
    [0.776, hour("#a488cd", "#433a5a", 1.95, "#a9c0ff", 0.02, 34, 52, "#c884b4", 1.15, "#2d3680", "#c77fa0", "#ff7f6a", 0.4, 0.825, 0.42)],
    [0.9, hour("#a8a6e4", "#544c68", 2.0, "#ccd4ff", 1.45, 22, 42, "#9a94e6", 1.4, "#151c52", "#5f62ae", "#8a78c0", 0.85, 1, 0.44)],
    [1, hour("#a0a4e4", "#4e4762", 1.95, "#d6dcff", 1.8, 20, 42, "#949cec", 1.4, "#0b0f33", "#363f84", "#6a62ac", 1, 1, 0.44)]
  ],
  // the night market: its lights are on from the first; the last of the dusk goes out behind it
  market: [
    [0, hour("#b08fd8", "#4a4160", 2.35, "#ff9d86", 1.5, -82, 20, "#ff9f8a", 1.7, "#3a3f94", "#f0909a", "#ff8a78", 0.15, 1, 0.42)],
    [0.3, hour("#9484d6", "#40395a", 2.2, "#ff8f86", 0.6, -86, 13, "#e88cae", 1.7, "#2a3181", "#c47aa8", "#ff7f7c", 0.4, 1, 0.44)],
    [0.36, hour("#8d84d8", "#3d3859", 2.18, "#ff8f86", 0.02, -88, 11, "#dc8ab4", 1.7, "#262d7a", "#b476a8", "#ee7f8c", 0.45, 1, 0.45)],
    [0.361, hour("#8d84d8", "#3d3859", 2.18, "#a9c0ff", 0.02, 30, 50, "#dc8ab4", 1.7, "#262d7a", "#b476a8", "#ee7f8c", 0.45, 1, 0.45)],
    [0.6, hour("#a2a8ea", "#54526e", 2.1, "#ccd6ff", 1.6, 24, 44, "#ffc08a", 1.75, "#161c56", "#6c62ac", "#a874b8", 0.8, 1, 0.46)],
    [1, hour("#9ca6e8", "#4c4d6a", 2.05, "#d2dcff", 1.9, 20, 42, "#ffc490", 1.8, "#0c1036", "#39407f", "#6a62ac", 1, 1, 0.46)]
  ]
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixed = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** The light in a place at an hour of its round (0 its start, 1 its end). */
export function hourAt(arena: ArenaId, at: number): Hour {
  const day = DAYS[arena];
  const t = Math.min(1, Math.max(0, Number.isFinite(at) ? at : 0));
  let index = 0;
  while (index < day.length - 2 && t > day[index + 1][0]) index++;
  const [from, a] = day[index];
  const [to, b] = day[index + 1];
  const k = Math.min(1, Math.max(0, (t - from) / Math.max(1e-6, to - from)));
  return {
    sky: mixed(a.sky, b.sky, k),
    ground: mixed(a.ground, b.ground, k),
    ambient: mix(a.ambient, b.ambient, k),
    sun: mixed(a.sun, b.sun, k),
    power: mix(a.power, b.power, k),
    round: mix(a.round, b.round, k),
    up: mix(a.up, b.up, k),
    back: mixed(a.back, b.back, k),
    backPower: mix(a.backPower, b.backPower, k),
    zenith: mixed(a.zenith, b.zenith, k),
    horizon: mixed(a.horizon, b.horizon, k),
    glow: mixed(a.glow, b.glow, k),
    stars: mix(a.stars, b.stars, k),
    lamps: mix(a.lamps, b.lamps, k),
    rim: mix(a.rim, b.rim, k)
  };
}

/** a match's last place, or a knockout's final, starts this late in the day already */
const LATE_START = 0.42;

/**
 * What hour it is in a round: how much of its clock has gone (`left` of `whole`, ms), from the afternoon to
 * the night; the last round of a match or a knockout starts at sunset. Overtime, and a round that's over,
 * are at night. `part`: a stage of 淘汰挑战赛 has only its share of the day (0 to 1): the evening falls
 * over all five.
 */
export function roundHour(left: number, whole: number, round: { last?: boolean; over?: boolean; part?: readonly [number, number] }): number {
  if (round.over) return 1;
  const gone = whole > 0 ? 1 - Math.min(1, Math.max(0, left / whole)) : 1;
  const [start, end] = round.part ?? [round.last ? LATE_START : 0, 1];
  return start + (end - start) * gone;
}
