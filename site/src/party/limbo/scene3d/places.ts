import { Z_BEFORE } from "./figure";

/**
 * Where everyone is when they aren't under the bar: the group photo before a game, the ones watching
 * behind the stands, the ones who are out sitting down with them, and everybody round the champion.
 */

export type Place = { x: number; z: number; /** which way they face (radians, 0 is toward the front) */ yaw: number; sit?: boolean };

/** A little untidiness, the same every time for the same person. */
const jig = (i: number, k: number) => (((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1) + 1) % 1;

/**
 * The group photo, in front of the bar: rows of up to four, the front one sitting on the floor once
 * there are more than three people. The tallest thing in it is always a face.
 */
export function photo(n: number): Place[] {
  if (n <= 0) return [];
  if (n === 1) return [{ x: 0, z: 0.9, yaw: 0.12 }];
  const rows: number[] = [];
  if (n <= 3) rows.push(n);
  else {
    // the front row sits: a third of them or so, never more than four
    const front = Math.min(4, Math.max(1, Math.round(n * 0.36)));
    rows.push(front);
    let left = n - front;
    while (left > 0) {
      const most = left > 4 ? Math.min(5, Math.ceil(left / Math.ceil(left / 5))) : left;
      rows.push(most);
      left -= most;
    }
  }
  const out: Place[] = [];
  rows.forEach((count, r) => {
    const sit = r === 0 && rows.length > 1;
    const gap = sit ? 0.62 : 0.54;
    for (let i = 0; i < count; i++) {
      const id = out.length;
      const x = (i - (count - 1) / 2) * gap + (jig(id, 1) - 0.5) * 0.05;
      out.push({ x, z: 1.35 - r * 0.62 - Math.abs(x) * 0.12 + (jig(id, 2) - 0.5) * 0.08, yaw: -x * 0.22 + (jig(id, 3) - 0.5) * 0.3, sit });
    }
  });
  return out;
}

/**
 * The ones watching: loose rows well behind the stands, across the camera's usual view (from the
 * right), the middle left open for whoever plays. `clear`: somebody is about to lean back that way, so
 * the ones on the right make room and go and stand on the far side of the near stand.
 */
export function watching(n: number, seats: boolean[], clear = false): Place[] {
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 6);
    const k = i % 6;
    const s = k % 2 ? 1 : -1;
    const step = Math.floor(k / 2);
    const across = (s > 0 ? (clear ? 1.95 : 1.04) : clear ? -0.72 : -0.8) + s * (step * 0.62 + row * 0.33);
    const depth = 3.1 + row * 0.8 + (jig(i, 4) - 0.5) * 0.3;
    const a = 37 * (Math.PI / 180);
    const x = -0.15 + across * Math.cos(a) - depth * Math.sin(a);
    const z = -0.3 - across * Math.sin(a) - depth * Math.cos(a);
    return { x, z, yaw: Math.atan2(-0.1 - x, 0.6 - z) + (jig(i, 5) - 0.5) * 0.3, sit: seats[i] };
  });
}

/** Round the champion's plinth: half on each side, a step back, turned toward them. */
export function round(n: number): Place[] {
  return Array.from({ length: n }, (_, i) => {
    const s = i % 2 ? 1 : -1;
    const step = Math.floor(i / 2);
    const x = s * (0.82 + (step % 3) * 0.6);
    const z = 0.62 - Math.floor(step / 3) * 0.7 - (step % 3) * 0.2;
    return { x, z, yaw: Math.atan2(-x, 2.6 - z) * 0.7 };
  });
}

/** The champion, on the plinth in front of the bar. */
export const TOP: Place = { x: 0, z: 1.05, yaw: 0 };
export const PLINTH_H = 0.3;

/** One person's place under the bar, as `Place` (figure.ts has where along it). */
export const under = (slot: number, depth: number, face: number): Place => ({ x: slot, z: Z_BEFORE + depth, yaw: face });
