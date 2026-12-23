/**
 * Her own shape, for what lies on her: her skirt (cloth.ts), her hair (springs.ts), her hands (hands.ts). Round each bone,
 * how far out her skin (and what she wears on it) is each way, slice by slice along it; bodies' scripts measured it
 * (scripts/dj-dancer). A point asks how deep it is in her and which way is out. No three.js: tested without a page.
 */

/** A part of her: round a bone, `n` slices `dy` metres apart from `y0`, `a` ways round; each slice's middle and radii in mm. */
export type Shape = { bone: string; y0: number; dy: number; n: number; a: number; cx: number[]; cz: number[]; r: number[] };

/** The inverse of a turn-and-move matrix (column-major, no scale). */
export function rigidInverse(m: ArrayLike<number>, o: Float64Array) {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[j * 4 + i] = m[i * 4 + j];
  for (let i = 0; i < 3; i++) o[12 + i] = -(o[i] * m[12] + o[4 + i] * m[13] + o[8 + i] * m[14]);
  o[3] = o[7] = o[11] = 0;
  o[15] = 1;
}

type Part = { s: Shape; m: Float64Array; inv: Float64Array; rMax: number };

export class Solid {
  private readonly parts: Part[];
  /** the way out of her, from the last `depth` that was more than nothing (a unit vector) */
  readonly out = new Float64Array(3);

  constructor(shapes: Shape[]) {
    this.parts = shapes.map((s) => {
      const m = new Float64Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return { s, m, inv: m.slice(), rMax: Math.max(...s.r) / 1000 };
    });
  }
  get bones() {
    return this.parts.map((p) => p.s.bone);
  }
  /** Where a bone is now (its shape goes with it). */
  bone(name: string, m: ArrayLike<number>) {
    for (const p of this.parts)
      if (p.s.bone === name) {
        for (let i = 0; i < 16; i++) p.m[i] = m[i];
        rigidInverse(p.m, p.inv);
      }
  }
  /** How deep a place is in her, or nearer her than `near` (m): 0 when it's clear. `out` is the way out. */
  depth(x: number, y: number, z: number, near: number): number {
    let most = 0;
    for (const { s, m, inv, rMax } of this.parts) {
      const t = (inv[1] * x + inv[5] * y + inv[9] * z + inv[13] - s.y0) / s.dy;
      if (t < 0 || t > s.n - 1) continue;
      const k = Math.min(s.n - 2, Math.floor(t));
      const f = t - k;
      const dx = inv[0] * x + inv[4] * y + inv[8] * z + inv[12] - (s.cx[k] * (1 - f) + s.cx[k + 1] * f) / 1000;
      const dz = inv[2] * x + inv[6] * y + inv[10] * z + inv[14] - (s.cz[k] * (1 - f) + s.cz[k + 1] * f) / 1000;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > rMax + near || d < 1e-6) continue;
      let a = ((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * s.a - 0.5;
      if (a < 0) a += s.a;
      const a0 = Math.floor(a) % s.a;
      const a1 = (a0 + 1) % s.a;
      const g = a - Math.floor(a);
      const r0 = s.r[k * s.a + a0] * (1 - g) + s.r[k * s.a + a1] * g;
      const r1 = s.r[(k + 1) * s.a + a0] * (1 - g) + s.r[(k + 1) * s.a + a1] * g;
      // (her skin leans as it widens or narrows along the bone)
      const lean = (r1 - r0) / 1000 / s.dy;
      const q = 1 / Math.sqrt(1 + lean * lean);
      const deep = ((r0 * (1 - f) + r1 * f) / 1000 - d) * q + near;
      if (deep <= most) continue;
      most = deep;
      const nx = (dx / d) * q;
      const ny = -lean * q;
      const nz = (dz / d) * q;
      const o = this.out;
      o[0] = m[0] * nx + m[4] * ny + m[8] * nz;
      o[1] = m[1] * nx + m[5] * ny + m[9] * nz;
      o[2] = m[2] * nx + m[6] * ny + m[10] * nz;
    }
    return most;
  }
}
