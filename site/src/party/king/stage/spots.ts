/**
 * 国王游戏 · who stands where. `k` is how wide the picture is: 0 a phone held upright, 1 a
 * television. Everywhere: x to the right, z toward the camera, the feet on y.
 */
import { DAIS } from "./court";
import { SEAT } from "./props";
import { mix } from "./spring";

export type Spot = { x: number; y: number; z: number };

/** The cup on its little table, at the front. */
export const CUP_Z = 3.1;

/** Ministers either side of the carpet: the first pair nearest the front. */
export function lines(n: number, k: number): Spot[] {
  const cols = k > 0.55 ? (n > 10 ? 3 : n > 5 ? 2 : 1) : n > 6 ? 2 : 1;
  return Array.from({ length: n }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const at = Math.floor(i / 2);
    const row = Math.floor(at / cols);
    const col = at % cols;
    const x = mix(1.5, 1.95, k) + col * mix(1.0, 1.25, k) + (row % 2) * 0.14;
    const z = mix(0.9, 0.7, k) - row * mix(1.28, 1.35, k) - col * 0.42;
    return { x: side * x, y: 0, z };
  });
}

/** Everyone in rows as for a photograph, the front row first. */
export function photo(n: number, k: number): Spot[] {
  const most = k > 0.55 ? 8 : k > 0.25 ? 5 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.max(1, Math.ceil(n / most));
  const out: Spot[] = [];
  // the odd ones out go to the back
  let left = n;
  for (let r = 0; r < rows; r++) {
    const here = Math.min(left, Math.ceil(left / (rows - r)));
    left -= here;
    for (let i = 0; i < here; i++) {
      const u = i - (here - 1) / 2;
      out.push({ x: u * 1.24, y: 0, z: 1.2 - r * 1.42 - Math.abs(u) * -0.1 });
    }
  }
  return out;
}
export const photoSize = (n: number, k: number) => {
  const s = photo(n, k);
  const xs = s.map((p) => p.x);
  const zs = s.map((p) => p.z);
  return { w: Math.max(...xs) - Math.min(...xs) + 1.3, far: Math.min(...zs), near: Math.max(...zs) };
};

/** On the throne. */
export const THRONE: Spot = { x: 0, y: DAIS.y + SEAT, z: DAIS.z + 0.12 };

/** Called out to the front, side by side on the carpet (one alone stands aside, so the king shows; a television has room to stand further apart). */
export function front(n: number, k: number): Spot[] {
  if (n === 1) return [{ x: -0.62, y: 0, z: 2.5 }];
  // (a dance may call six)
  const gap = n > 3 ? mix(1.04, 1.36, k) : n > 2 ? mix(1.18, 1.62, k) : mix(1.42, 1.62, k);
  return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * gap, y: 0, z: 2.5 }));
}
/** Everyone's called: in rows as for a photograph, and the king (first in the list) out in front of them all, to lead. */
export function everyone(n: number, k: number): Spot[] {
  return [{ x: 0, y: 0, z: 2.75 }, ...(n > 1 ? photo(n - 1, k) : [])];
}
/** and how far apart (two of them or more). */
export const between = (n: number, k: number) => front(n, k)[1].x - front(n, k)[0].x;
