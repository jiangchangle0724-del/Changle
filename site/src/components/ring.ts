/**
 * People round a small table, seen from where we stand (WhoRing.tsx): their feet are on an ellipse, the
 * first one nearest to us, the next to their left, so going down the list is passing the phone round.
 * A place is a part of the way round, 0 to 1. In px of a 390px phone, from the middle of the table;
 * tests/crowd.test.ts.
 */
export const RX = 148;
export const RY = 80;
/** how far below the middle of its box the table stands: heads and hats need the room above */
export const LOW = 18;
const TURN = Math.PI * 2;
const STEPS = 360;
/** how far along the drawn ellipse each step is: places are even there, not in angle, so nobody bunches up at the sides */
const along = [0];
for (let i = 1; i <= STEPS; i++) {
  const [a, b] = [((i - 1) / STEPS) * TURN, (i / STEPS) * TURN];
  along.push(along[i - 1] + Math.hypot(RX * (Math.sin(b) - Math.sin(a)), RY * (Math.cos(b) - Math.cos(a))));
}
const whole = along[STEPS];
export const part = (u: number) => ((u % 1) + 1) % 1;

/** The angle of a place, from the front. */
export function angleAt(u: number) {
  const d = part(u) * whole;
  let [lo, hi] = [0, STEPS];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (along[mid] <= d) lo = mid;
    else hi = mid;
  }
  return ((lo + (d - along[lo]) / (along[hi] - along[lo])) / STEPS) * TURN;
}

/** Which place a point is nearest to, seen from the middle of the table (`x`, `y` from there). */
export function placeOf(x: number, y: number) {
  const f = part(Math.atan2(-x / RX, y / RY) / TURN) * STEPS;
  const i = Math.floor(f);
  return (along[i] + (along[Math.min(STEPS, i + 1)] - along[i]) * (f - i)) / whole;
}

/** The short way round from one place to another. */
export function round(from: number, to: number) {
  const d = part(to - from);
  return d > 0.5 ? d - 1 : d;
}

/** Where somebody there stands, how big they look, and who is in front of whom. */
export function spot(u: number) {
  const a = angleAt(u);
  const front = (1 + Math.cos(a)) / 2;
  return { x: -RX * Math.sin(a), y: RY * Math.cos(a), k: 0.86 + 0.2 * front, z: Math.round(10 + 80 * front) };
}

/** How big everyone is, by how many there are: a table for four has room, one for twenty is a crowd. */
export const sizeFor = (n: number) => (n <= 4 ? 1.04 : n <= 6 ? 1 : n <= 8 ? 0.94 : n <= 10 ? 0.84 : n <= 12 ? 0.76 : n <= 15 ? 0.7 : 0.6);

/** How wide a name may be: as far as it is to the next one, at the front of the table. */
export const nameRoom = (n: number) => Math.min(76, Math.floor(whole / n) - 3);
