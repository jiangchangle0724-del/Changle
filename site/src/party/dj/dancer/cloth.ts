/**
 * Her skirt as cloth (Dec 22; Steve: "还是像一张纸一样…模特还是要全面大改造"). Before, a skirt was a stiff shape on a few
 * springy bones; now it's a net of points hanging from her waist: each keeps its distance to the ones beside it
 * (the cloth doesn't stretch), it falls, it's slowed by the air it pushes, it lies on her hips and legs and never goes
 * through them, and what it does when she turns (flares, wraps, swings back) nobody made: it comes out of that.
 * There's more cloth round the hem than she is round (`rest`: the pattern it was cut from), so it hangs in folds.
 * Small steps, one pass each (XPBD, "small steps"): the same however fast the screen draws.
 * The net is coarse; what's drawn is a smooth sheet through it (`Drape`). No three.js here: tested without a page.
 */

/** A part of her a skirt lies on: round a bone, how far out her skin is, slice by slice (bodies.py wrote it, in mm). */
export type Shape = { bone: string; y0: number; dy: number; n: number; a: number; cx: number[]; cz: number[]; r: number[] };
/** What the outfit's file says of its skirt. */
export type SkirtData = {
  /** points round it and down it (the first row is the waist's) */
  nu: number;
  nv: number;
  /** how many rows are sewn to her (they go where her hips take them) */
  sewn: number;
  /** where the points hang at rest, in her own metres (x y z, row by row, mm) */
  at: number[];
  /** the pattern: each row's length round (between neighbours), each row's drop from the one above, in mm */
  round: number[];
  drop: number[];
  /** kg a square metre, how it bends (0 floats like silk to 1 stands like leather), how much air it catches */
  weight: number;
  bend: number;
  air: number;
  /** a slit, open from this row down: the net is a strip then, its first and last columns on top of each other above it */
  slit?: number;
};
/** A body part as the solver uses it: its shape, and where the bone is now (column-major 4×4, and the inverse of it). */
type Solid = { s: Shape; m: Float64Array; inv: Float64Array; rMax: number };
/** a round thing that pushes the cloth (her hands): where, how big */
export type Ball = { x: number; y: number; z: number; r: number };

const G = -9.81;
/** a step of the solver, and the most of them for one picture */
const H = 1 / 240;
const MOST = 14;
/** cloth lies this far off her skin */
const SKIN = 0.004;

/** The inverse of a turn-and-move matrix (no scale). */
export function rigidInverse(m: ArrayLike<number>, o: Float64Array) {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[j * 4 + i] = m[i * 4 + j];
  for (let i = 0; i < 3; i++) o[12 + i] = -(o[i] * m[12] + o[4 + i] * m[13] + o[8 + i] * m[14]);
  o[3] = o[7] = o[11] = 0;
  o[15] = 1;
}

export class Cloth {
  readonly n: number;
  /** where each point is, and was a step ago (x y z) */
  readonly x: Float64Array;
  private readonly p: Float64Array;
  private readonly v: Float64Array;
  /** where the sewn rows were at the last picture and are at this one: the steps between go smoothly from one to the other */
  private readonly from: Float64Array;
  private readonly to: Float64Array;
  /** pairs kept at a length: a, b, and the length; how much each gives */
  private readonly ca: Uint16Array;
  private readonly cb: Uint16Array;
  private readonly len: Float32Array;
  private readonly give: Float32Array;
  private readonly solids: Solid[];
  private left = 0;
  private settled = false;
  readonly balls: Ball[] = [];

  constructor(readonly d: SkirtData, shapes: Shape[]) {
    const { nu, nv } = d;
    const n = (this.n = nu * nv);
    this.x = new Float64Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.x[i] = d.at[i] / 1000;
    this.p = this.x.slice();
    this.v = new Float64Array(n * 3);
    this.from = this.x.slice(0, nu * d.sewn * 3);
    this.to = this.from.slice();
    this.solids = shapes.map((s) => ({ s, m: new Float64Array(16), inv: new Float64Array(16), rMax: Math.max(...s.r) / 1000 + 0.03 }));
    const a: number[] = [];
    const b: number[] = [];
    const l: number[] = [];
    const g: number[] = [];
    // (a strip's last column has nobody after it)
    const last = d.slit === undefined ? nu : nu - 1;
    if (d.slit !== undefined) for (let j = d.sewn; j < d.slit; j++) {
      a.push(j * nu);
      b.push(j * nu + nu - 1);
      l.push(0);
      g.push(0);
    }
    const tie = (i: number, k: number, len: number, give: number) => {
      a.push(i);
      b.push(k);
      l.push(len);
      g.push(give);
    };
    const at = (u: number, j: number) => j * nu + ((u + nu) % nu);
    // (each point stands for this much cloth: its weight)
    const area = (d.round.reduce((s, r) => s + r, 0) / nv / 1000) * (d.drop.reduce((s, r) => s + r, 0) / Math.max(1, nv - 1) / 1000);
    const mass = Math.max(1e-5, area * d.weight);
    // how much a tie gives, for its share of a step: hardly at all along the cloth, a little on the bias, more in bending
    const bias = 2e-6 / mass;
    const bend = (3e-3 * Math.pow(10, -3.2 * d.bend)) / mass;
    for (let j = 0; j < nv; j++) {
      const r = d.round[j] / 1000;
      for (let u = 0; u < nu; u++) {
        const open = u >= last;
        if (j >= d.sewn && !open) tie(at(u, j), at(u + 1, j), r, 0);
        if (j >= d.sewn && (last === nu || u + 2 <= last)) tie(at(u, j), at(u + 2, j), r * 2, bend);
        if (j + 1 < nv && j + 1 >= d.sewn) {
          const h = d.drop[j] / 1000;
          tie(at(u, j), at(u, j + 1), h, 0);
          if (!open) {
            const m = (d.round[j] + d.round[j + 1]) / 2000;
            const k = Math.hypot(h, m);
            tie(at(u, j), at(u + 1, j + 1), k, bias);
            tie(at(u + 1, j), at(u, j + 1), k, bias);
          }
          if (j + 2 < nv) tie(at(u, j), at(u, j + 2), h + d.drop[j + 1] / 1000, bend);
        }
      }
    }
    // (in an order that doesn't run round her one way: every other column first)
    const order = a.map((_, i) => i).sort((i, k) => (a[i] % 2) - (a[k] % 2) || i - k);
    this.ca = Uint16Array.from(order, (i) => a[i]);
    this.cb = Uint16Array.from(order, (i) => b[i]);
    this.len = Float32Array.from(order, (i) => l[i]);
    this.give = Float32Array.from(order, (i) => g[i]);
  }
  /** Where a bone is now (its shape goes with it). */
  bone(name: string, m: ArrayLike<number>) {
    for (const s of this.solids)
      if (s.s.bone === name) {
        for (let i = 0; i < 16; i++) s.m[i] = m[i];
        rigidInverse(s.m, s.inv);
      }
  }
  /** Where the sewn rows' point `i` is now. */
  sew(i: number, x: number, y: number, z: number) {
    this.to[i * 3] = x;
    this.to[i * 3 + 1] = y;
    this.to[i * 3 + 2] = z;
  }

  /** Off her by how much, and which way is out: 0 when `x y z` is clear of her. */
  private push(x: number, y: number, z: number, out: Float64Array): number {
    let most = 0;
    for (const { s, m, inv, rMax } of this.solids) {
      const ly = inv[1] * x + inv[5] * y + inv[9] * z + inv[13];
      const t = (ly - s.y0) / s.dy;
      if (t < 0 || t > s.n - 1) continue;
      const lx = inv[0] * x + inv[4] * y + inv[8] * z + inv[12];
      const lz = inv[2] * x + inv[6] * y + inv[10] * z + inv[14];
      const k = Math.min(s.n - 2, Math.floor(t));
      const f = t - k;
      const cx = (s.cx[k] * (1 - f) + s.cx[k + 1] * f) / 1000;
      const cz = (s.cz[k] * (1 - f) + s.cz[k + 1] * f) / 1000;
      const dx = lx - cx;
      const dz = lz - cz;
      const d = Math.hypot(dx, dz);
      if (d > rMax || d < 1e-6) continue;
      let a = ((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * s.a - 0.5;
      if (a < 0) a += s.a;
      const a0 = Math.floor(a) % s.a;
      const a1 = (a0 + 1) % s.a;
      const g = a - Math.floor(a);
      const r0 = s.r[k * s.a + a0] * (1 - g) + s.r[k * s.a + a1] * g;
      const r1 = s.r[(k + 1) * s.a + a0] * (1 - g) + s.r[(k + 1) * s.a + a1] * g;
      const r = (r0 * (1 - f) + r1 * f) / 1000 + SKIN;
      const deep = r - d;
      if (deep <= most) continue;
      most = deep;
      // (which way her skin faces: out from the bone, leaning as it widens or narrows along it)
      const lean = (r1 - r0) / 1000 / s.dy;
      const q = 1 / Math.sqrt(1 + lean * lean);
      const nx = (dx / d) * q;
      const ny = -lean * q;
      const nz = (dz / d) * q;
      out[0] = m[0] * nx + m[4] * ny + m[8] * nz;
      out[1] = m[1] * nx + m[5] * ny + m[9] * nz;
      out[2] = m[2] * nx + m[6] * ny + m[10] * nz;
      out[3] = deep * q;
    }
    return most > 0 ? out[3] : 0;
  }

  /** `dt` seconds on. (The bones and the sewn rows have been told first.) */
  step(dt: number) {
    const sewn = this.to.length;
    if (!this.settled || dt > 0.4) {
      // the first picture, or the page was away: the cloth goes where she is, as it hung
      this.carry();
      this.settled = true;
      this.left = 0;
      return;
    }
    this.left += dt;
    let k = Math.floor(this.left / H);
    this.left -= k * H;
    if (k > MOST) k = MOST;
    if (k < 1) return;
    const { x, p, v, n, ca, cb, len, give, d } = this;
    const nu = d.nu;
    const strip = d.slit !== undefined;
    const o = new Float64Array(4);
    const drag = Math.exp(-H * 0.9);
    const free = nu * d.sewn;
    const hh = H * H;
    for (let s = 1; s <= k; s++) {
      const f = s / k;
      p.set(x);
      for (let i = 0; i < sewn; i++) x[i] = this.from[i] + (this.to[i] - this.from[i]) * f;
      for (let i = free; i < n; i++) {
        const q = i * 3;
        v[q] *= drag;
        v[q + 1] = v[q + 1] * drag + G * H;
        v[q + 2] *= drag;
        // the air: it holds back what moves face on, and lets by what moves along the cloth
        const u = i % nu;
        const l = strip ? i - (u ? 1 : 0) : i - u + ((u + nu - 1) % nu);
        const r = strip ? i + (u < nu - 1 ? 1 : 0) : i - u + ((u + 1) % nu);
        const a = i - nu;
        const b = i + nu < n ? i + nu : i;
        const ax = x[r * 3] - x[l * 3], ay = x[r * 3 + 1] - x[l * 3 + 1], az = x[r * 3 + 2] - x[l * 3 + 2];
        const bx = x[b * 3] - x[a * 3], by = x[b * 3 + 1] - x[a * 3 + 1], bz = x[b * 3 + 2] - x[a * 3 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const L = Math.hypot(nx, ny, nz) || 1;
        nx /= L;
        ny /= L;
        nz /= L;
        const vn = v[q] * nx + v[q + 1] * ny + v[q + 2] * nz;
        const c = Math.min(0.9, (d.air * Math.abs(vn) * H) / d.weight) * vn;
        v[q] -= c * nx;
        v[q + 1] -= c * ny;
        v[q + 2] -= c * nz;
        x[q] += v[q] * H;
        x[q + 1] += v[q + 1] * H;
        x[q + 2] += v[q + 2] * H;
      }
      for (let c = 0; c < ca.length; c++) {
        const i = ca[c] * 3;
        const j = cb[c] * 3;
        const wi = ca[c] < free ? 0 : 1;
        const wj = cb[c] < free ? 0 : 1;
        if (!wi && !wj) continue;
        const dx = x[i] - x[j], dy = x[i + 1] - x[j + 1], dz = x[i + 2] - x[j + 2];
        const L = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (L < 1e-9) continue;
        // (a fold may close up: the ties across it only pull apart what bends too sharply, softly)
        const e = ((L - len[c]) / L) / (wi + wj + give[c] / hh);
        const ex = dx * e, ey = dy * e, ez = dz * e;
        if (wi) {
          x[i] -= ex;
          x[i + 1] -= ey;
          x[i + 2] -= ez;
        }
        if (wj) {
          x[j] += ex;
          x[j + 1] += ey;
          x[j + 2] += ez;
        }
      }
      for (let i = free; i < n; i++) {
        const q = i * 3;
        for (const b of this.balls) {
          const dx = x[q] - b.x, dy = x[q + 1] - b.y, dz = x[q + 2] - b.z;
          const L = Math.hypot(dx, dy, dz);
          if (L >= b.r || L < 1e-6) continue;
          const e = (b.r - L) / L;
          x[q] += dx * e;
          x[q + 1] += dy * e;
          x[q + 2] += dz * e;
        }
        const deep = this.push(x[q], x[q + 1], x[q + 2], o);
        if (deep > 0) {
          x[q] += o[0] * deep;
          x[q + 1] += o[1] * deep;
          x[q + 2] += o[2] * deep;
          // cloth on skin holds a little: what slid along her this step slides less
          const mx = x[q] - p[q], my = x[q + 1] - p[q + 1], mz = x[q + 2] - p[q + 2];
          const mn = mx * o[0] + my * o[1] + mz * o[2];
          const hold = 0.12;
          x[q] -= (mx - mn * o[0]) * hold;
          x[q + 1] -= (my - mn * o[1]) * hold;
          x[q + 2] -= (mz - mn * o[2]) * hold;
        }
        if (x[q + 1] < 0.012) x[q + 1] = 0.012;
        for (let c = 0; c < 3; c++) {
          let w = (x[q + c] - p[q + c]) / H;
          // (never faster than cloth goes: a snag let go doesn't fling it)
          w = w > 7 ? 7 : w < -7 ? -7 : w;
          v[q + c] = w;
        }
      }
    }
    this.from.set(this.to);
  }

  /** The cloth put where her waist is now, hanging as it did (turned and moved with it). */
  carry() {
    const { nu, sewn } = this.d;
    const { x, to } = this;
    // the turn (about the upright) and move that take the first row from where it was to where it is
    const m = [0, 0, 0, 0, 0, 0];
    for (let u = 0; u < nu; u++) for (let c = 0; c < 3; c++) {
      m[c] += x[u * 3 + c] / nu;
      m[3 + c] += to[u * 3 + c] / nu;
    }
    let s = 0;
    let k = 0;
    for (let u = 0; u < nu; u++) {
      const ax = x[u * 3] - m[0], az = x[u * 3 + 2] - m[2], bx = to[u * 3] - m[3], bz = to[u * 3 + 2] - m[5];
      s += ax * bz - az * bx;
      k += ax * bx + az * bz;
    }
    const t = Math.atan2(s, k);
    const co = Math.cos(t);
    const si = Math.sin(t);
    for (let i = nu * sewn; i < this.n; i++) {
      const q = i * 3;
      const ax = x[q] - m[0], az = x[q + 2] - m[2];
      x[q] = m[3] + ax * co - az * si;
      x[q + 1] += m[4] - m[1];
      x[q + 2] = m[5] + ax * si + az * co;
    }
    x.set(to);
    this.from.set(to);
    this.p.set(x);
    this.v.fill(0);
  }
}

/** The smooth sheet through the net's points: `ku` × `kv` places for each square of it, a B-spline (round folds, no corners). */
export class Drape {
  readonly count: number;
  readonly index: Uint32Array;
  /** each place's own spot on the pattern: metres round, metres down (for the cloth's weave, sequins, a print) */
  readonly uv: Float32Array;
  readonly pos: Float32Array;
  readonly nor: Float32Array;
  private readonly cols: number;
  private readonly rows: number;
  private readonly wu: Float32Array;
  private readonly wv: Float32Array;
  private readonly iv: Uint16Array;

  constructor(readonly d: SkirtData, readonly ku = 2, readonly kv = 3, readonly to = 1) {
    const { nu, nv } = d;
    const squares = d.slit === undefined ? nu : nu - 1;
    const cols = (this.cols = squares * ku + 1);
    const rows = (this.rows = Math.max(2, Math.round((nv - 1) * kv * to) + 1));
    this.count = cols * rows;
    this.pos = new Float32Array(this.count * 3);
    this.nor = new Float32Array(this.count * 3);
    this.uv = new Float32Array(this.count * 2);
    const b = (t: number) => [((1 - t) ** 3) / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const db = (t: number) => [-((1 - t) ** 2) / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, (t * t) / 2];
    this.wu = new Float32Array(ku * 8);
    for (let k = 0; k < ku; k++) this.wu.set([...b(k / ku), ...db(k / ku)], k * 8);
    this.wv = new Float32Array(rows * 8);
    this.iv = new Uint16Array(rows * 4);
    const down = [0];
    for (let j = 0; j < nv - 1; j++) down.push(down[j] + d.drop[j] / 1000);
    const widest = Math.max(...d.round);
    for (let j = 0; j < rows; j++) {
      const s = Math.min(nv - 1, (j / (rows - 1)) * (nv - 1) * to);
      const i = Math.min(nv - 2, Math.floor(s));
      const t = s - i;
      const B = b(t);
      const D = db(t);
      // (at the waist and the hem the sheet reaches the last row itself: the row past it is the last one, mirrored)
      const id = [i - 1, i, i + 1, i + 2];
      const w = new Float32Array(8);
      const at = [0, 0, 0, 0];
      const add = (slot: number, row: number, wb: number, wd: number) => {
        if (row < 0) {
          add(slot, 0, wb * 2, wd * 2);
          add(slot, -row, -wb, -wd);
        } else if (row > nv - 1) {
          add(slot, nv - 1, wb * 2, wd * 2);
          add(slot, 2 * (nv - 1) - row, -wb, -wd);
        } else {
          const k = id.indexOf(row);
          w[k] += wb;
          w[4 + k] += wd;
        }
      };
      id.forEach((row, k) => (at[k] = Math.max(0, Math.min(nv - 1, row))));
      id.forEach((row, k) => add(k, row, B[k], D[k]));
      this.wv.set(w, j * 8);
      this.iv.set(at, j * 4);
      const y = down[i] + (down[i + 1] - down[i]) * t;
      const r = (d.round[i] + (d.round[i + 1] - d.round[i]) * t) / widest;
      for (let u = 0; u < cols; u++) {
        this.uv[(j * cols + u) * 2] = ((u / ku - squares / 2) * widest * (0.55 + 0.45 * r)) / 1000;
        this.uv[(j * cols + u) * 2 + 1] = y;
      }
    }
    const I: number[] = [];
    for (let j = 0; j < rows - 1; j++)
      for (let u = 0; u < cols - 1; u++) {
        const a = j * cols + u;
        I.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    this.index = Uint32Array.from(I);
  }

  /** The sheet as the net is now (`off`: this far out from it, a layer over or under another). */
  draw(x: Float64Array, off = 0) {
    const { cols, rows, ku, wu, wv, iv, pos, nor } = this;
    const nu = this.d.nu;
    const strip = this.d.slit !== undefined;
    // down first, for each column of the net; then round
    const C = new Float64Array(nu * 9);
    for (let j = 0; j < rows; j++) {
      const a = iv[j * 4] * nu * 3, b = iv[j * 4 + 1] * nu * 3, c = iv[j * 4 + 2] * nu * 3, e = iv[j * 4 + 3] * nu * 3;
      const o = j * 8;
      for (let i = 0; i < nu * 3; i++) {
        const u = Math.floor(i / 3);
        const k = u * 9 + (i % 3);
        C[k] = x[a + i] * wv[o] + x[b + i] * wv[o + 1] + x[c + i] * wv[o + 2] + x[e + i] * wv[o + 3];
        C[k + 3] = x[a + i] * wv[o + 4] + x[b + i] * wv[o + 5] + x[c + i] * wv[o + 6] + x[e + i] * wv[o + 7];
      }
      for (let u = 0; u < cols; u++) {
        const col = Math.floor(u / ku);
        const f = (u % ku) * 8;
        let px = 0, py = 0, pz = 0, ux = 0, uy = 0, uz = 0, vx = 0, vy = 0, vz = 0;
        const take = (c: number, w: number, dw: number) => {
          const s = c * 9;
          px += C[s] * w; py += C[s + 1] * w; pz += C[s + 2] * w;
          ux += C[s] * dw; uy += C[s + 1] * dw; uz += C[s + 2] * dw;
          vx += C[s + 3] * w; vy += C[s + 4] * w; vz += C[s + 5] * w;
        };
        for (let k = 0; k < 4; k++) {
          const c = col - 1 + k;
          const w = wu[f + k];
          const dw = wu[f + 4 + k];
          if (!strip) take(((c % nu) + nu) % nu, w, dw);
          // (at a strip's edges the sheet reaches the last column itself: what's past it is the ones before, mirrored)
          else if (c < 0) {
            take(0, w * 2, dw * 2);
            take(-c, -w, -dw);
          } else if (c > nu - 1) {
            take(nu - 1, w * 2, dw * 2);
            take(2 * (nu - 1) - c, -w, -dw);
          } else take(c, w, dw);
        }
        let nx = uz * vy - uy * vz, ny = ux * vz - uz * vx, nz = uy * vx - ux * vy;
        const L = Math.hypot(nx, ny, nz) || 1;
        nx /= L; ny /= L; nz /= L;
        const i = (j * cols + u) * 3;
        nor[i] = nx; nor[i + 1] = ny; nor[i + 2] = nz;
        pos[i] = px + nx * off; pos[i + 1] = py + ny * off; pos[i + 2] = pz + nz * off;
      }
    }
  }
}
