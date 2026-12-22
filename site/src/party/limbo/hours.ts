import { LIMBO_ANGLES } from "../../shared/engine/games/limbo";

/**
 * The sky over the stage. The sun goes down with the bar: the first bar is played with it still over
 * the horizon, it touches the water at the third, and it is gone by the sixth; then the moon and the
 * stars, and at the deepest bars a green light over a black sea. The page draws the sky (Backdrop.tsx)
 * and the stage lights its people with the same colours (scene3d/world.ts), so both ask here.
 */

export type Hour = {
  /** the sky from overhead to the horizon, and the glow on it */
  top: string;
  mid: string;
  low: string;
  glow: string;
  /** the sun: how high its middle is over the horizon, in its own half-widths (-1 and it's gone), and its colours, top and bottom */
  sun: number;
  sunTop: string;
  sunLow: string;
  /** how clearly the stars show, and how high the moon is (0 to 1 each) */
  stars: number;
  moon: number;
  /** the light on people: from the front, from above, off the water; and the edge of light from behind */
  key: string;
  above: string;
  below: string;
  rim: string;
  /** how much the water glitters */
  glitter: number;
};

type Stop = [angle: number, hour: Hour];

const STOPS: Stop[] = [
  [20, { top: "#1d1650", mid: "#7a3488", low: "#ff8562", glow: "#ffc074", sun: 0.42, sunTop: "#ffd07a", sunLow: "#ff5d74", stars: 0, moon: 0, key: "#fff0df", above: "#e6cfff", below: "#ff9f86", rim: "#ff9d68", glitter: 1 }],
  [38, { top: "#17123f", mid: "#5c2a7d", low: "#ff6b70", glow: "#ff9a72", sun: -0.12, sunTop: "#ffad66", sunLow: "#ff4a72", stars: 0.08, moon: 0, key: "#ffeade", above: "#dcc6ff", below: "#ec7a90", rim: "#ff7f70", glitter: 0.85 }],
  [51, { top: "#120f35", mid: "#3d2569", low: "#cf4d8d", glow: "#ff7f9c", sun: -0.72, sunTop: "#ff8f6a", sunLow: "#ff3f78", stars: 0.32, moon: 0, key: "#ffe6e6", above: "#cdbdff", below: "#b35a9c", rim: "#ff6f9e", glitter: 0.5 }],
  [60, { top: "#0f0d2b", mid: "#262057", low: "#6e44b4", glow: "#b072ff", sun: -1.25, sunTop: "#ff7a6a", sunLow: "#e2387a", stars: 0.66, moon: 0.25, key: "#f1e8ff", above: "#bdb6ff", below: "#7457c0", rim: "#a98cff", glitter: 0.42 }],
  [73, { top: "#0b0a22", mid: "#17234f", low: "#2a6fb0", glow: "#4fc3ff", sun: -1.6, sunTop: "#ff7a6a", sunLow: "#e2387a", stars: 0.92, moon: 0.78, key: "#e8efff", above: "#a9bcff", below: "#3f74b8", rim: "#7cc8ff", glitter: 0.6 }],
  [90, { top: "#07071a", mid: "#0c2340", low: "#1c8f7d", glow: "#4be38f", sun: -2, sunTop: "#ff7a6a", sunLow: "#e2387a", stars: 1, moon: 1, key: "#e9fff4", above: "#9fd9e0", below: "#2f8d86", rim: "#6bf0b0", glitter: 0.7 }],
];

/** `k` of the way from one colour to another (hex both). */
export const blend = (a: string, b: string, k: number) => {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * k);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
};

/** The sky for a bar at this angle, between the hours written down above. */
export function hourAt(angle: number): Hour {
  const last = STOPS[STOPS.length - 1];
  if (angle <= STOPS[0][0]) return STOPS[0][1];
  if (angle >= last[0]) return last[1];
  const i = STOPS.findIndex(([a]) => a > angle);
  const [a0, h0] = STOPS[i - 1];
  const [a1, h1] = STOPS[i];
  const k = (angle - a0) / (a1 - a0);
  const out = {} as Record<string, string | number>;
  for (const key of Object.keys(h0) as (keyof Hour)[]) {
    const p = h0[key];
    const q = h1[key];
    out[key] = typeof p === "string" ? blend(p, q as string, k) : p + ((q as number) - p) * k;
  }
  return out as Hour;
}

/** Fireworks want a dark sky: the hour of the show, unless it's later already. The people it is for stand in the light of the stage all the same. */
export const SHOW = 66;
export const showAt = (angle: number): Hour => ({ ...hourAt(Math.max(SHOW, angle)), key: "#fff1ea", above: "#ddd0ff", below: "#c886c4", rim: "#ffb3d0" });

/** The hour a level is played at (every way to play goes through the same evening, whatever its angles). */
export const hourOf = (level: number) => LIMBO_ANGLES[Math.max(0, Math.min(LIMBO_ANGLES.length - 1, level))];
