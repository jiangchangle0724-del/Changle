import { LOOKS } from "../shared/looks";

/** The 团子 nearest in colour to theirs at the table (the room gives the next free one when two are alike). */
export function lookFor(color: string): number {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb(/^#[0-9a-f]{6}$/i.test(color) ? color : LOOKS[0]!.color) as [number, number, number];
  let best = 0;
  let near = Infinity;
  LOOKS.forEach((l, i) => {
    const [x, y, z] = rgb(l.color) as [number, number, number];
    const far = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2;
    if (far < near) [best, near] = [i, far];
  });
  return best;
}
