// The stage's hours: which of the city's pictures shows an hour, the sky behind it, where the sun and
// the moon are. The pictures are drawn in art/ (Blender): the city stands on the lazy Susan, which
// turns 4° an hour, with the hours on its edge; art/shots.py has the same sunrise and sunset.

/** The city's pictures: `w` winter (November to February). One every 24 minutes from 07:00 to 01:48. */
export const FROM = 7;
export const STEP = 0.4;
export const FRAMES = 48;
export const TO = FROM + STEP * (FRAMES - 1);
export const SUNRISE = 8.8;
export const SUNSET = 17.4;
/** Degrees the table turns in an hour, and the hour that faces us in the pictures when it isn't turned. */
export const HOUR = 4;
export const NOON = 16.5;
/** Where the table rests on a view with nothing in it. */
export const REST = 12;
/** The files' folder: a new set of pictures gets a new number, as they're kept for a year. */
export const ART = "/go/a/v1";
export const cityAt = (i: number, size: "s" | "m" = "s") => `${ART}/city/w-${size}/${String(i).padStart(2, "0")}.webp`;

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** An hour of the day as the table has it: the small hours come after midnight. */
export const onTable = (h: number) => clamp(h < 4 ? h + 24 : h, FROM, TO);
export const frameAt = (h: number) => clamp(Math.round((onTable(h) - FROM) / STEP), 0, FRAMES - 1);
export const hourOfFrame = (i: number) => FROM + STEP * i;
/** Whether an hour is a night one: the page takes the night's colours with it. */
export const isNight = (h: number) => onTable(h) > SUNSET + 0.2 || onTable(h) < SUNRISE - 0.6;

/** Whether words on the sky are light: from the late afternoon to the morning. */
export const lightWords = (h: number) => onTable(h) > 16.25 || onTable(h) < 9;

/** The sky by the hour: its colour at the top, in the middle and behind the mountains. */
const SKY: [h: number, top: string, mid: string, low: string][] = [
  [7.0, "#15123f", "#3a2f78", "#7d5698"],
  [7.9, "#2c3a86", "#8068b4", "#e39aa6"],
  [8.7, "#4f86d6", "#b7b6ea", "#ffc3a4"],
  [9.8, "#52aaf2", "#a5d6fb", "#ffeccf"],
  [11.5, "#3ea2f5", "#8fcdfb", "#def1ff"],
  [14.4, "#46a3f2", "#99d0f9", "#e6f3ff"],
  [15.8, "#5b9fe8", "#b9cdf2", "#ffe0bd"],
  [16.7, "#5a74d4", "#cf9bd4", "#ffb688"],
  [17.4, "#3b3f9e", "#ab5fa3", "#ff8f6b"],
  [18.1, "#1f1d62", "#53388c", "#b05f95"],
  [19.2, "#0f0d2c", "#221c55", "#46327c"],
  [23.0, "#0c0a24", "#191645", "#332763"],
  [26.0, "#0a0920", "#15123b", "#281f52"],
];

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const RGB = SKY.map(([h, ...cs]) => ({ h, cs: cs.map(hex) }));

/** The three colours at an hour, as "rgb(…)"; `dull` (0 to 1) greys them for a wet or a cloudy day. */
export function skyAt(h: number, dull = 0): string[] {
  const t = onTable(h);
  let i = 1;
  while (i < RGB.length - 1 && RGB[i].h < t) i++;
  const a = RGB[i - 1];
  const b = RGB[i];
  const k = clamp((t - a.h) / (b.h - a.h), 0, 1);
  return a.cs.map((c, n) => {
    const v = c.map((x, j) => x + (b.cs[n][j] - x) * k);
    const grey = 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2];
    return `rgb(${v.map((x) => Math.round(x + (grey * 0.94 - x) * dull)).join(" ")})`;
  });
}

/** How grey a day's weather makes the sky. */
export const dullness = (kind: string | undefined): number => ({ clear: 0, partly: 0.12, cloudy: 0.42, fog: 0.5, drizzle: 0.45, rain: 0.55, snow: 0.38, storm: 0.6 })[kind ?? ""] ?? 0;

export const skyCss = (h: number, dull = 0) => {
  const [top, mid, low] = skyAt(h, dull);
  return `linear-gradient(${top},${mid} 52%,${low} 88%)`;
};

/** Where the sun is (0 to 1 across from the left, 0 to 1 up), and the moon; null: not up. North is ahead of us, so it goes from right to left. */
export function sunAt(h: number): { x: number; y: number } | null {
  const p = (onTable(h) - (SUNRISE - 0.2)) / (SUNSET + 0.3 - (SUNRISE - 0.2));
  return p < 0 || p > 1 ? null : { x: 0.92 - 0.84 * p, y: Math.sin(Math.PI * p) };
}
export function moonAt(h: number): { x: number; y: number } | null {
  const p = (onTable(h) - (SUNSET + 0.9)) / 10;
  return p < 0 || p > 1 ? null : { x: 0.93 - 0.62 * p, y: Math.sin(Math.PI * Math.min(1, 0.12 + p * 0.75)) };
}

/** The pictures' camera, to put things on the city: art/shots.py's (looking at 0, 0, 0.5 from 11.5 away, 22° up, a 92.5 mm lens on 36). */
const EL = (22 * Math.PI) / 180;
const CAM = { y: -11.5 * Math.cos(EL), z: 0.5 + 11.5 * Math.sin(EL) };
export const ASPECT = 0.7;
/** A point of the model as a place in the picture: across and down, 0 to 1, and how many picture-widths a unit is there. `turn`: with the table, at an hour. */
export function project(x: number, y: number, z: number, h: number | null): { u: number; v: number; k: number } {
  if (h !== null) {
    const a = (-(onTable(h) - NOON) * HOUR * Math.PI) / 180;
    [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  }
  const dy = y - CAM.y;
  const dz = z - CAM.z;
  const depth = dy * Math.cos(EL) - dz * Math.sin(EL);
  const up = dy * Math.sin(EL) + dz * Math.cos(EL);
  const f = 92.5 / 36 / depth;
  return { u: 0.5 + x * f, v: 0.5 - (up * f) / ASPECT, k: f };
}

/** Places in the city's model, by where they really are: an event's pin goes between the nearest. */
const SPOTS: [lat: number, lon: number, x: number, y: number][] = [
  [49.2827, -123.1207, -0.02, 0.06], // downtown
  [49.2888, -123.1111, 0.92, 0.44], // Canada Place
  [49.2768, -123.112, 0.42, -0.3], // BC Place
  [49.2734, -123.1038, 1.16, -0.46], // Science World
  [49.3017, -123.1417, -0.74, 0.33], // Stanley Park
  [49.2866, -123.142, -0.46, 0.0], // the West End
  [49.2797, -123.0995, 0.82, 0.05], // Chinatown
  [49.2684, -123.1683, -1.16, -1.05], // Kitsilano
  [49.2606, -123.246, -1.5, -0.8], // UBC
  [49.2712, -123.134, -0.36, -1.02], // Granville Island
  [49.262, -123.1, 0.3, -1.12], // Mount Pleasant
  [49.24, -123.113, 0.02, -1.36], // Queen Elizabeth Park
  [49.282, -123.037, 1.32, -0.98], // the PNE
  [49.31, -123.082, 0.34, 1.12], // Lonsdale
  [49.327, -123.166, -0.5, 1.12], // West Vancouver
  [49.38, -123.082, 0.5, 1.3], // Grouse
  [49.2276, -123.0, 1.16, -1.22], // Metrotown
  [49.268, -122.95, 1.52, -0.78], // Burnaby Mountain
  [49.17, -123.137, -0.12, -1.72], // Richmond
  [49.19, -122.849, 1.02, -1.5], // Surrey
  [49.206, -122.911, 1.2, -1.4], // New Westminster
  [49.28, -122.79, 1.7, -0.5], // Coquitlam
  [49.104, -122.66, 1.22, -1.6], // Langley
  [49.02, -122.8, 0.72, -1.74], // White Rock
];
/** Where on the model an event is (among its nearest places, by how near). */
export function spotOf(lat: number, lon: number): { x: number; y: number } {
  let sum = 0;
  let x = 0;
  let y = 0;
  for (const [a, o, px, py] of SPOTS) {
    const d2 = (a - lat) ** 2 + ((o - lon) * 0.65) ** 2;
    const w = 1 / (d2 * d2 + 1e-12);
    sum += w;
    x += w * px;
    y += w * py;
  }
  return { x: x / sum, y: y / sum };
}
