/** Where somebody stands on a drum (Stand.tsx): across and back, in its own units (its radius is 2), and how large they are. */
export type Place = { x: number; y: number; s: number; /** how far to the next one, so a long name stops there */ w: number; /** every other one of a long row: their name a step further off, so that each has twice the room */ off?: boolean; /** in the back row: their name goes over their head */ back: boolean };

/**
 * `n` people on one drum: side by side up to four, then in two rows, the back one looking through the gaps of the
 * front one. Each as large as there is room for.
 */
export function places(n: number): Place[] {
  if (n < 1) return [];
  const front = n > 4 ? Math.ceil((n + 1) / 2) : n;
  const y = n > 4 ? -0.72 : 0.02;
  const s = front > 4 ? 3.6 / front : [1.12, 1.06, 0.96, 0.86][front - 1];
  // (how far apart, so that the outermost still have the drum under them)
  const step = front > 1 ? Math.min(1.5 * s, (2 * (Math.sqrt(4 - y * y) - 0.5 * s)) / (front - 1)) : 0;
  const row = (k: number, half: number, at: number, back: boolean): Place[] => Array.from({ length: k }, (_, i) => ({ x: k > 1 ? -half + (2 * half * i) / (k - 1) : 0, y: at, s, w: k > 1 ? step : 3.6, back, off: k > (back ? 3 : 4) && i % 2 === 1 }));
  return [...row(n - front, ((front - 2) / 2) * step, 0.74, true), ...row(front, ((front - 1) / 2) * step, y, false)];
}
