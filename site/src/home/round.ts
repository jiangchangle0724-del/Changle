/*
 * The lazy Susan's arithmetic, shared by the home page's table (Table.tsx) and whoever sits round it
 * at an online table (online/table). The pictures (docs/ART.md) were drawn looking down 35 degrees, so
 * the table's top is a flat picture laid back by the other 55 in CSS, and everything standing on it or
 * round it is an upright picture placed with these numbers.
 */
export const SEATS = 7;
export const STEP = (2 * Math.PI) / SEATS;
const TILT = (55 * Math.PI) / 180;
export const SIN = Math.sin(TILT);
export const COS = Math.cos(TILT);
/** the ring the dishes stand on, on a 390px phone; everything else is measured in it */
export const RING = 150;
/** how far the eye is from the middle of the table, in rings */
export const EYE = 2.8;
/** how much bigger a dish is at the front than level with the hub */
export const FRONT = EYE / (EYE - SIN);
export const mod = (n: number, m: number) => ((n % m) + m) % m;

/**
 * Where something stands round the table, seen by the same eye: `a` from the front (radians, to the
 * right), `r` rings out. In px of a 390px phone from the hub; `k` is how big it looks (1 level with the hub).
 */
export function spot(a: number, r = 1) {
  const c = Math.cos(a);
  const k = EYE / (EYE - r * c * SIN);
  return { x: RING * r * Math.sin(a) * k, y: RING * r * c * COS * k, k };
}
