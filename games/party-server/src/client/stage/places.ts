// Everyone's place on the stage beside the coach: in the wings while they dance, all to one side in a
// lesson, in a row round the star at the results. Metres on the stage: x to the TV's right, z towards
// the room; `wide` is how much of it, out from the coach, is in the picture.

/** Where they stand: both sides of the coach, all on its right (the words are on the left), or in a row for the results. */
export type Line = "wings" | "class" | "bow";

/** Where the k-th on a side stands (x out from the middle, z towards the room), nearest first. */
const WING: readonly (readonly [number, number])[] = [
  [1.98, 0.34],
  [2.78, -0.02],
  [1.98, -0.78],
  [2.84, -1.02],
  [3.56, -0.52],
  [2.10, -1.86],
  [3.02, -1.98],
  [3.80, -1.50],
  [2.52, -2.92],
  [3.56, -2.76],
];

/** The same on a screen too narrow for that (a phone held upright, act.ts): two side by side close by the coach, and those behind them between their shoulders. Shares of half the width in view. */
const NARROW: readonly (readonly [number, number])[] = [
  [0.52, 0.46],
  [0.84, -0.10],
  [0.74, -1.80],
  [0.48, -2.60],
  [1.04, -2.70],
  [0.80, -4.20],
  [1.16, -4.60],
  [0.52, -5.40],
  [0.92, -6.00],
  [1.24, -6.60],
];

export interface Spot {
  x: number;
  z: number;
  s: number;
}

/**
 * Everyone's spot: alternately right and left of the coach (in two teams, Red left and Blue right);
 * bigger when there are few. `wide`: half the width in view at the coach (m), so nobody's cut off on a
 * narrow screen.
 */
export function wings(sides: readonly (1 | -1)[], wide: number): Spot[] {
  const count = { r: 0, l: 0 };
  const most = Math.max(sides.filter((x) => x > 0).length, sides.filter((x) => x < 0).length);
  // (no taller than lets their names clear the card of moves over them)
  const s = most <= 1 ? 0.63 : most <= 4 ? 0.61 : 0.56;
  const far = Math.max(...WING.slice(0, Math.max(1, most)).map(([x, z]) => x / (1 + -z * 0.15)));
  const room = (wide - 0.48) / far;
  if (room < 0.42 && most > 1)
    return sides.map((side) => {
      const i = Math.min(NARROW.length - 1, side > 0 ? count.r++ : count.l++);
      const [x, z] = NARROW[i]!;
      return { x: side * x * wide, z, s: most > 2 ? 0.40 : 0.43 };
    });
  const k = Math.min(1.06, Math.max(0.42, room));
  return sides.map((side) => {
    const i = side > 0 ? count.r++ : count.l++;
    const [x, z] = WING[Math.min(i, WING.length - 1)]!;
    return { x: side * x * k, z, s: s * Math.min(1, 0.45 + 0.55 * k + 0.02) };
  });
}

/** A lesson: everybody on the coach's right, in rows of three (of two, where three would run off the side; of four, for more than fifteen), each row between the shoulders of the one before it. */
export function rows(n: number, wide: number): Spot[] {
  if (n > 2 && wide < 1.75) return Array.from({ length: n }, (_, i) => ({ x: Math.max(0.74, wide - 0.76) + (i % 2) * 0.42 - (Math.floor(i / 2) % 2) * 0.2, z: 0.34 - Math.floor(i / 2) * 0.95, s: 0.44 }));
  const from = 1.32;
  const across = n > 15 ? 4 : 3;
  const each = Math.max(0.36, (wide * 0.97 - 0.26 - from) / (across - 1));
  const s = Math.min(n <= 3 ? 0.64 : 0.56, each * 1.1);
  // (a squarer screen: a step nearer the coach, so nobody's cut off at the edge)
  const last = n >= 3 ? across - 1 : n === 2 ? 1.5 : 1;
  const near = Math.min(0.34, Math.max(0, from + last * each + s * 0.5 - wide));
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / across);
    const inRow = Math.min(across, n - row * across);
    return { x: from - near + (i % across) * each + (row % 2 ? each * 0.5 : inRow === 1 ? each : inRow === 2 ? each * 0.5 : 0), z: 0.30 - row * 0.80, s };
  });
}

/** The results: in a row across the front, a second behind it past eight (as many in each past sixteen); the middle kept for the star. */
export function bow(n: number, wide: number, star: boolean): Spot[] {
  const front = n > 16 ? Math.ceil(n / 2) : Math.min(n, 8);
  const row = (m: number, z: number, gap0: number): Spot[] => {
    const inner = star ? 1.02 : 0.34;
    const each = Math.min(0.78, (wide * (1 - z * 0.06) - inner - 0.28) / Math.max(1, Math.ceil(m / 2) - 0.4));
    return Array.from({ length: m }, (_, i) => ({ x: (i % 2 ? -1 : 1) * (inner + gap0 + Math.floor(i / 2) * each), z, s: Math.min(0.72, Math.max(0.46, each * 0.92)) }));
  };
  return [...row(front, 0.62, 0), ...row(n - front, -0.30, 0.3)];
}
