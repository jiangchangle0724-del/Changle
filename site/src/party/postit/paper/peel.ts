import type { Sheet } from "./engine";

/**
 * How a note leaves its pad, as a function of how far along it is (0 to 1), so it can be played by the
 * clock or pulled by a finger. Two ways, the way the head went: a nod tears it off downwards, top edge
 * first, like a page off a wall calendar; tipping back flips it up and over, bottom edge first.
 */
export type Way = "down" | "up";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** A note at rest on the pad: held along the top, its foot standing off a little, one corner turned up. */
export function resting(w: number, h: number, breath = 0): Partial<Sheet> {
  const c = Math.min(w, h);
  return {
    bow: { dx: 0, dy: -1, from: -h * 0.05, k: 0.00042 * (500 / h) * (1 + breath * 0.5) },
    curl: { dx: Math.SQRT1_2, dy: -Math.SQRT1_2, at: (w + h) * 0.5 * Math.SQRT1_2 - c * (0.2 + 0.014 * breath), r: c * 0.1, wrap: 1.75 },
  };
}

/** How far the lifted part's shade reaches on the note under it, and how dark. */
export function peeling(w: number, h: number, way: Way, p: number): { sheet: Partial<Sheet>; cast: NonNullable<Sheet["cast"]> } {
  const t = clamp(p);
  const lean = way === "down" ? 0.16 : -0.13;
  const s = way === "down" ? 1 : -1;
  const dx = Math.sin(lean);
  const dy = Math.cos(lean) * s;
  const reach = (h * Math.abs(dy) + w * Math.abs(dx)) / 2;
  const r = mix(h * 0.15, h * 0.1, t);
  // the line it lifts along runs the whole sheet, and a bit: its last edge comes away too
  const at = mix(reach, -reach - r * 1.4, Math.pow(t, 0.92));
  // once most of it is off, the pad lets go and the rest follows
  const go = clamp((t - 0.42) / 0.58);
  const away = go * go;
  return {
    sheet: {
      curl: { dx, dy, at, r, wrap: Math.PI * 0.97 },
      fold: { soft: r * 0.55, dark: 0.42 * (1 - away) },
      bow: { dx: 0, dy: -s, from: -h * 0.5, k: 0.0002 * (500 / h) * (1 - t) },
      y: -s * away * h * 0.75,
      x: (way === "down" ? 1 : -1) * away * w * 0.12,
      z: r * 0.35 * t + away * h * 0.1,
      rz: (way === "down" ? -0.2 : 0.16) * away,
      rx: s * 0.25 * away,
    },
    cast: { dx, dy, at, soft: r * 1.15, dark: 0.5 * (1 - away) },
  };
}
