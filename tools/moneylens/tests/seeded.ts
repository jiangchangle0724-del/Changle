import type { Random } from "../src/fixture/invent";

/** A generator with a fixed seed, so that a test that fails can be run again. */
export function seeded(seed: number): Random {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The same, asked for a whole number from `a` to `b` (`int`) or for one of a list (`pick`). */
export function dice(seed: number): { next: Random; int: (a: number, b: number) => number; pick: <T>(list: readonly T[]) => T } {
  const next = seeded(seed), int = (a: number, b: number): number => a + Math.floor(next() * (b - a + 1));
  return { next, int, pick: (list) => list[int(0, list.length - 1)]! };
}
