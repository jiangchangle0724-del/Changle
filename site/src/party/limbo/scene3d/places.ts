import { Z_BEFORE } from "./figure";

/**
 * Where everyone is when they aren't under the bar: the group photo before a game, the ones watching
 * behind the stands, the ones who are out sitting down with them, and everybody round the champion.
 */

export type Place = { x: number; z: number; /** which way they face (radians, 0 is toward the front) */ yaw: number; sit?: boolean; /** how high the step they stand on is */ up?: number };
/** A step for the people at the back of the photo to stand on. */
export type Step = { x: number; z: number; wide: number; up: number };

/** A little untidiness, the same every time for the same person. */
const jig = (i: number, k: number) => (((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1) + 1) % 1;

const STANDING = 0.54;
const SITTING = 0.62;
/** Each row further back stands this much higher than the one in front of it, */
const STEP_UP = 0.32;
/** and this far to the left of where it would be between them: the picture is taken from a little to the right. */
const SEEN_FROM = 0.1;

/** The rows of the photo, from the front, and how far each is moved over: everybody stands between two of the people in front. */
function rowsOf(n: number): { count: number; sit: boolean; x: number; z: number; up: number }[] {
  const rows: number[] = [];
  if (n <= 3) rows.push(n);
  else {
    // the front row sits: a third of them or so, or as many as it takes for the others to stand in one row of five; never more than four
    const front = Math.min(4, Math.max(1, n - 5, Math.round(n * 0.36)));
    rows.push(front);
    let left = n - front;
    while (left > 0) {
      const most = left > 4 ? Math.min(5, Math.ceil(left / Math.ceil(left / 5))) : left;
      rows.push(most);
      left -= most;
    }
  }
  // (a row of three behind a row of four is between them as it is; one of four behind four has to move over)
  const side: number[] = [];
  rows.forEach((count, r) => side.push(r < 2 ? 1 : (count - rows[r - 1]) % 2 ? side[r - 1] : -side[r - 1]));
  const moves = side.some((s) => s !== 1);
  return rows.map((count, r) => ({ count, sit: r === 0 && rows.length > 1, x: (r && moves ? (-side[r] * STANDING) / 4 : 0) - Math.max(0, r - 1) * SEEN_FROM, z: 1.35 - r * 0.62, up: Math.max(0, r - 1) * STEP_UP }));
}

/**
 * The group photo, in front of the bar: rows of up to four or five, the front one sitting on the floor once there
 * are more than three people, and a big table's back rows on steps, each face between two of those in front.
 */
export function photo(n: number): Place[] {
  if (n <= 0) return [];
  if (n === 1) return [{ x: 0, z: 0.9, yaw: 0.12 }];
  const out: Place[] = [];
  for (const row of rowsOf(n)) {
    for (let i = 0; i < row.count; i++) {
      const id = out.length;
      const x = row.x + (i - (row.count - 1) / 2) * (row.sit ? SITTING : STANDING) + (jig(id, 1) - 0.5) * 0.05;
      out.push({ x, z: row.z - Math.abs(x) * 0.12 + (jig(id, 2) - 0.5) * 0.08, yaw: -x * 0.22 + (jig(id, 3) - 0.5) * 0.3, sit: row.sit, up: row.up || undefined });
    }
  }
  return out;
}

/** How deep a step is, from its front edge to its back. */
export const STEP_DEEP = 0.52;

/** What the back rows of that photo stand on. */
export const steps = (n: number): Step[] => (n < 2 ? [] : rowsOf(n).filter((row) => row.up).map((row) => ({ x: row.x, z: row.z - 0.06, wide: row.count * STANDING + 0.1, up: row.up })));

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
    const row = Math.floor(step / 3);
    // (a big table's second row stands between the ones in front, on the champion's side of them)
    const x = s * (0.82 + (step % 3) * 0.6 - (row % 2) * 0.3);
    const z = 0.62 - row * 0.7 - (step % 3) * 0.2;
    return { x, z, yaw: Math.atan2(-x, 2.6 - z) * 0.7 };
  });
}

/** The champion, on the plinth in front of the bar. */
export const TOP: Place = { x: 0, z: 1.05, yaw: 0 };
export const PLINTH_H = 0.3;

/** One person's place under the bar, as `Place` (figure.ts has where along it). */
export const under = (slot: number, depth: number, face: number): Place => ({ x: slot, z: Z_BEFORE + depth, yaw: face });
