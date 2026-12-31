// What a city's New Year does on the board (client/midnight.ts says when): how long its fireworks go on,
// which go up when, and the room's day running on to the night for them and through the morning after.
// The sound (sound.ts) and the flat board (art/RoundBoard.tsx) keep to the same list.

/** How long a midnight's fireworks go on, and how long after them the room takes to come back to the time of
 * day it had (ms). The one at home (midnight.ts `atHome`) is the big one. */
export const SHOW = { away: 7000, home: 14_000 };
export const DAWN = 6000;
/** The room goes dark from this long before midnight, and is dark by the second (ms). */
const DUSK = [7000, 3000];

const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** The room's night (world3d/room.ts): from when to when its day is dark, and the hour the show has. */
const NIGHT = { from: 0.55, to: 0.82, show: 0.66 };

/**
 * The room's time of day during a midnight (`p`: 0 to 1, what the game's own has it at; `t`: ms from
 * midnight; `show`: how long the fireworks go on). It runs on to the night while they count down, stays there
 * for the fireworks, and runs on through the morning back to where the game's day is: by the end it's right
 * again, whatever it was. (By night already, it stays as it is.)
 */
export function dayDuring(p: number, t: number, show: number): number {
  if (p >= NIGHT.from && p <= NIGHT.to) return p;
  const dusk = (NIGHT.show - p + 1) % 1;
  const on = dusk * smooth((t + DUSK[0]) / (DUSK[0] - DUSK[1])) + (1 - dusk) * smooth((t - show) / DAWN);
  return (p + on) % 1;
}

/** How far the lamp over the table is turned down (0 to 1), `t` ms from midnight: out as the last seconds are
 * counted, and up again (or the morning in its place) once the fireworks are over. */
export const dimDuring = (t: number, show: number): number => smooth((t + 3400) / 2200) * (1 - smooth((t - show + 600) / 2600));

/** One firework: when it bursts (s from midnight), over which of the cities (its place in the list), how far
 * from it (board units across and toward the viewer), how high, and what kind. */
export interface Shell {
  t: number;
  city: number;
  dx: number;
  dz: number;
  up: number;
  kind: "peony" | "ring" | "willow";
}

/** How long a rocket takes up to where it bursts (s). */
export const RISE = 0.8;

/** The fireworks of a midnight over `n` cities, the same on every screen: the first as the clock strikes, the
 * last, two or three gold ones nearly at once, in time to be out by the end. (At home every other one goes up
 * somewhere else over the sea.) */
export function shellsOf(n: number, home: boolean): Shell[] {
  let a = 7919 + n;
  const r = () => {
    a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff;
    return a / 0x7fffffff;
  };
  const end = (home ? SHOW.home : SHOW.away) / 1000 - 2.2;
  const every = home ? 0.62 : 0.68;
  const out: Shell[] = [];
  const add = (t: number, kind: Shell["kind"], far: number, up: number) => {
    const round = r() * Math.PI * 2;
    out.push({ t, city: out.length % n, dx: Math.cos(round) * far, dz: Math.sin(round) * far, up, kind });
  };
  add(0.12, "peony", 0, 190);
  for (let i = 1, t = 0.12 + every; t < end - 0.75; t += every * (0.82 + 0.36 * r()), i++) add(t, i % 4 === 2 ? "ring" : i % 4 === 0 ? "willow" : "peony", home && i % 2 ? 90 + r() * 160 : 24 + r() * 66, 135 + r() * 80);
  for (let i = 0; i < (home ? 3 : 2); i++) add(end + i * 0.18, "willow", 26 + i * 34, 165 + i * 24);
  return out;
}
