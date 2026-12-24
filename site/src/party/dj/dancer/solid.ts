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

/** How far every place round a part of her is from her skin: a box of numbers (millimetres, 64 more than they are, as bytes), `lo` its corner from the bone. */
export type FieldFile = { bone: string; lo: [number, number, number]; step: number; n: [number, number, number]; mm: string };

/** Her chest, back and shoulders for her hair to lie on: the same questions as a Solid answers, right on top of a shoulder too (where slices round an upright bone aren't). */
export class Field {
  readonly out = new Float64Array(3);
  readonly name: string;
  private readonly v: Uint8Array;
  private readonly m = new Float64Array(16);
  private readonly inv = new Float64Array(16);
  constructor(private readonly f: FieldFile) {
    this.name = f.bone;
    this.v = Uint8Array.from(atob(f.mm), (c) => c.charCodeAt(0));
  }
  /** Where its bone is now. */
  bone(m: ArrayLike<number>) {
    for (let i = 0; i < 16; i++) this.m[i] = m[i];
    rigidInverse(this.m, this.inv);
  }
  /** How much nearer her than `near` (m) a place is: 0 when it's clear, or outside the box. `out` is the way out. */
  depth(x: number, y: number, z: number, near: number): number {
    const { f, v, m, inv } = this;
    const [nx, ny, nz] = f.n;
    const a = (inv[0] * x + inv[4] * y + inv[8] * z + inv[12] - f.lo[0]) / f.step;
    const b = (inv[1] * x + inv[5] * y + inv[9] * z + inv[13] - f.lo[1]) / f.step;
    const c = (inv[2] * x + inv[6] * y + inv[10] * z + inv[14] - f.lo[2]) / f.step;
    if (!(a >= 0 && b >= 0 && c >= 0 && a < nx - 1 && b < ny - 1 && c < nz - 1)) return 0;
    const i = Math.floor(a);
    const j = Math.floor(b);
    const k = Math.floor(c);
    const p = a - i;
    const q = b - j;
    const r = c - k;
    const o = (i * ny + j) * nz + k;
    const X = ny * nz;
    const [d000, d001, d010, d011, d100, d101, d110, d111] = [v[o], v[o + 1], v[o + nz], v[o + nz + 1], v[o + X], v[o + X + 1], v[o + X + nz], v[o + X + nz + 1]];
    const e00 = d000 + (d100 - d000) * p;
    const e01 = d001 + (d101 - d001) * p;
    const e10 = d010 + (d110 - d010) * p;
    const e11 = d011 + (d111 - d011) * p;
    const e0 = e00 + (e10 - e00) * q;
    const e1 = e01 + (e11 - e01) * q;
    const deep = near - (e0 + (e1 - e0) * r - 64) / 1000;
    if (deep <= 0) return 0;
    // the way it grows, which is the way out
    const gx = (1 - q) * ((1 - r) * (d100 - d000) + r * (d101 - d001)) + q * ((1 - r) * (d110 - d010) + r * (d111 - d011));
    const gy = (1 - r) * (e10 - e00) + r * (e11 - e01);
    const gz = e1 - e0;
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    const w = this.out;
    w[0] = (m[0] * gx + m[4] * gy + m[8] * gz) / l;
    w[1] = (m[1] * gx + m[5] * gy + m[9] * gz) / l;
    w[2] = (m[2] * gx + m[6] * gy + m[10] * gz) / l;
    return deep;
  }
}
