/**
 * The jar as the picture has it (scripts/art/wishjar.py draws it with these same numbers: change both,
 * or the stars fall through the glass). The world is Blender's: x to the right, y away from the eye,
 * z up; the jar stands on the table's middle and one unit is 150 of the stage's --u.
 */

/** the jar's inside: (radius, height) from the middle of its floor up to the lip, its corners rounded by ROUND */
const INSIDE: [number, number][] = [
  [0, 0.075],
  [0.44, 0.075],
  [0.555, 0.2],
  [0.555, 0.9],
  [0.44, 1.1],
  [0.44, 1.36],
];
const ROUND = 0.12;
/** the height of the lip, and how wide the mouth is */
export const MOUTH = { z: 1.4, r: 0.44 };
export const FLOOR = 0.075;

/** the eye: 25 degrees up, FAR away from the point LOOK above the table; the picture is WIDE x TALL there, and that point is DROP above its middle */
const PITCH = (25 * Math.PI) / 180;
export const FAR = 6;
export const LOOK = 0.668;
export const WIDE = 3.74;
export const TALL = 2.76;
export const DROP = 0.22;
/** --u to a unit */
export const UNIT = 150;

export type V3 = [number, number, number];
export const EYE: V3 = [0, -Math.cos(PITCH) * FAR, LOOK + Math.sin(PITCH) * FAR];
/** into the picture, and up it */
export const AHEAD: V3 = [0, Math.cos(PITCH), -Math.sin(PITCH)];
export const UP: V3 = [0, Math.sin(PITCH), Math.cos(PITCH)];

/** round the corners of an outline, as round_profile in scripts/art/kit.py does */
function rounded(pts: [number, number][], r: number, n = 6): [number, number][] {
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [p0, p1, p2] = [pts[i - 1], pts[i], pts[i + 1]];
    const l0 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]);
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.min(r, l0 * 0.49, l2 * 0.49);
    const a = [p1[0] + ((p0[0] - p1[0]) / l0) * k, p1[1] + ((p0[1] - p1[1]) / l0) * k];
    const b = [p1[0] + ((p2[0] - p1[0]) / l2) * k, p1[1] + ((p2[1] - p1[1]) / l2) * k];
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const q = [a[0] + (p1[0] - a[0]) * t, a[1] + (p1[1] - a[1]) * t];
      const s = [p1[0] + (b[0] - p1[0]) * t, p1[1] + (b[1] - p1[1]) * t];
      out.push([q[0] + (s[0] - q[0]) * t, q[1] + (s[1] - q[1]) * t]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** the glass a star can touch, as short straight pieces: each a point, the way to the next one, and its length */
export const WALL = (() => {
  const pts = rounded(INSIDE, ROUND);
  const out = new Float32Array((pts.length - 1) * 5);
  for (let i = 0; i < pts.length - 1; i++) {
    const [r, z] = pts[i];
    const dr = pts[i + 1][0] - r;
    const dz = pts[i + 1][1] - z;
    const len = Math.hypot(dr, dz);
    out.set([r, z, dr / len, dz / len, len], i * 5);
  }
  return out;
})();

/** how wide the jar is inside at a height */
export function widthAt(z: number) {
  if (z >= INSIDE[5][1]) return MOUTH.r;
  let w = 0;
  for (let i = 0; i < WALL.length; i += 5) {
    const z0 = WALL[i + 1];
    const z1 = z0 + WALL[i + 3] * WALL[i + 4];
    if (z >= z0 && z <= z1 && z1 > z0) w = Math.max(w, WALL[i] + (WALL[i + 2] * (z - z0)) / Math.max(1e-6, WALL[i + 3]));
  }
  return w;
}

/** a point of the world on the picture: units right of its middle, units down from its top, how far away, how much bigger than at FAR */
export function onPicture(x: number, y: number, z: number) {
  const ry = y - EYE[1];
  const rz = z - EYE[2];
  const depth = ry * AHEAD[1] + rz * AHEAD[2];
  const k = FAR / depth;
  return { x: x * k, y: TALL / 2 - (ry * UP[1] + rz * UP[2]) * k - DROP, depth, k };
}

/** the other way: the point `depth` away that shows at a place on the picture */
export function offPicture(px: number, py: number, depth: number): V3 {
  const k = depth / FAR;
  const right = px * k;
  const up = (TALL / 2 - DROP - py) * k;
  return [EYE[0] + right, EYE[1] + AHEAD[1] * depth + UP[1] * up, EYE[2] + AHEAD[2] * depth + UP[2] * up];
}
