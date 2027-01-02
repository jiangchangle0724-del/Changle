/**
 * Her skirt as cloth (Dec 22; Steve: "还是像一张纸一样…模特还是要全面大改造"). Before, a skirt was a stiff shape on a few
 * springy bones; now it's a net of points hanging from her waist: each keeps its distance to the ones beside it
 * (the cloth doesn't stretch), it falls, it's slowed by the air it pushes, it lies on her hips and legs and never goes
 * through them, and what it does when she turns (flares, wraps, swings back) nobody made: it comes out of that.
 * There's more cloth round the hem than she is round (`rest`: the pattern it was cut from), so it hangs in folds.
 * Small steps, one pass each (XPBD, "small steps"): the same however fast the screen draws.
 * The net is coarse; what's drawn is a smooth sheet through it (`Drape`). No three.js here: tested without a page.
 * Since Dec 24 a net may hang from any bone (`anchor`), not only her hips: a wide sleeve from her upper arm.
 */

import { rigidInverse, Solid, type Shape } from "./solid";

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
  /** how much it remembers the shape it was made in, on her hips (none: it may ride up a leg and stay there) */
  keep?: number;
  /** how far off her it's kept (m; a wide net needs more, or a knee comes through between its points) */
  clear?: number;
  /** strings, not a sheet: how little one holds on to the next (1 and up; none: cloth) */
  loose?: number;
  /** slits: between column `u` and the next, which lie on top of each other above row `v` and are open from there down */
  cuts?: { u: number; v: number }[];
};
/** a round thing that pushes the cloth (her hands): where, how big */
export type Ball = { x: number; y: number; z: number; r: number };

const G = -9.81;
/** the solver's steps: how many a second, on a machine that's slow half as many; and the longest a picture's worth of them is (s) */
const STEPS = 240;
const LONGEST = 0.16;
/** cloth lies this far off her skin */
const SKIN = 0.004;

export class Cloth {
  readonly n: number;
  private h = 1 / STEPS;
  /** half the work (a little stretchier) */
  easy() {
    this.h = 2 / STEPS;
  }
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
  private readonly her: Solid;
  private left = 0;
  private settled = false;
  readonly balls: Ball[] = [];
  /** the air round her (m/s; alive.ts `breeze`): it runs through the cloth in ripples, no two places at once */
  wind: readonly [number, number, number] = [0, 0, 0];
  private time = 0;
  private readonly puff: Float64Array;
  /** each bone, where it was at the last picture and where it is now: between them her legs move through the cloth's steps
   *  (a leg that jumped a hand's width in one would be out through the other side of it) */
  private readonly moves = new Map<string, { was: Float64Array; now: Float64Array; at: Float64Array; told: boolean }>();
  /** where each point would hang if it hung on her hips as it was made; and that, now */
  private readonly made: Float64Array;
  private readonly there: Float64Array;
  private hips: Float64Array | null = null;

  /** `anchor`: the bone it was made on; `on`: which of her shapes it lies on */
  constructor(readonly d: SkirtData, shapes: Shape[], private readonly anchor = "Hips", on = /Hips|Leg/) {
    const { nu, nv } = d;
    const n = (this.n = nu * nv);
    this.x = new Float64Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.x[i] = d.at[i] / 1000;
    this.p = this.x.slice();
    this.v = new Float64Array(n * 3);
    this.puff = new Float64Array(n).fill(1);
    this.made = this.x.slice();
    this.there = this.x.slice();
    this.from = this.x.slice(0, nu * d.sewn * 3);
    this.to = this.from.slice();
    this.her = new Solid(shapes.filter((q) => on.test(q.bone)));
    const a: number[] = [];
    const b: number[] = [];
    const l: number[] = [];
    const g: number[] = [];
    const cut = new Map((d.cuts ?? []).map((c) => [c.u, c.v]));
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
    const aside = d.loose ? 4e-4 * d.loose : 0;
    for (let j = 0; j < nv; j++) {
      const r = d.round[j] / 1000;
      for (let u = 0; u < nu; u++) {
        const open = cut.has(u);
        if (j >= d.sewn && (!open || j < cut.get(u)!)) tie(at(u, j), at(u + 1, j), open ? 0 : r, aside);
        if (j >= d.sewn && !open && !d.loose && !cut.has((u + 1) % nu)) tie(at(u, j), at(u + 2, j), r * 2, bend);
        if (j + 1 < nv && j + 1 >= d.sewn) {
          const h = d.drop[j] / 1000;
          tie(at(u, j), at(u, j + 1), h, 0);
          if (!open && !d.loose) {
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
    let b = this.moves.get(name);
    if (!b) this.moves.set(name, (b = { was: new Float64Array(16), now: new Float64Array(16), at: new Float64Array(16), told: false }));
    for (let i = 0; i < 16; i++) b.now[i] = m[i];
    // (first told where her hips are at rest: what it was made on)
    if (name === this.anchor && !this.hips) {
      this.hips = new Float64Array(16);
      rigidInverse(m, this.hips);
    }
    if (!b.told) {
      b.told = true;
      b.was.set(b.now);
      this.place(name, b.now);
    }
  }
  private place(name: string, m: Float64Array) {
    this.her.bone(name, m);
    const a = this.hips;
    if (name !== this.anchor || !a) return;
    // from where it was made to where her hips are, in one
    const t = new Float64Array(12);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) t[c * 3 + r] = m[r] * a[c * 4] + m[4 + r] * a[c * 4 + 1] + m[8 + r] * a[c * 4 + 2] + (c === 3 ? m[12 + r] : 0);
    }
    const { made, there } = this;
    for (let i = 0; i < made.length; i += 3) {
      const x = made[i], y = made[i + 1], z = made[i + 2];
      there[i] = t[0] * x + t[3] * y + t[6] * z + t[9];
      there[i + 1] = t[1] * x + t[4] * y + t[7] * z + t[10];
      there[i + 2] = t[2] * x + t[5] * y + t[8] * z + t[11];
    }
  }
  /** Her bones `f` of the way from where they were to where they are. */
  private between(f: number) {
    for (const [name, b] of this.moves) {
      const { was, now, at } = b;
      if (f >= 1) {
        this.place(name, now);
        continue;
      }
      for (let i = 0; i < 16; i++) at[i] = was[i] + (now[i] - was[i]) * f;
      // (a mix of two turns, made a turn again)
      let l = Math.hypot(at[0], at[1], at[2]) || 1;
      at[0] /= l; at[1] /= l; at[2] /= l;
      const d = at[0] * at[4] + at[1] * at[5] + at[2] * at[6];
      at[4] -= d * at[0]; at[5] -= d * at[1]; at[6] -= d * at[2];
      l = Math.hypot(at[4], at[5], at[6]) || 1;
      at[4] /= l; at[5] /= l; at[6] /= l;
      at[8] = at[1] * at[6] - at[2] * at[5];
      at[9] = at[2] * at[4] - at[0] * at[6];
      at[10] = at[0] * at[5] - at[1] * at[4];
      this.place(name, at);
    }
  }
  /** Where the sewn rows' point `i` is now. */
  sew(i: number, x: number, y: number, z: number) {
    this.to[i * 3] = x;
    this.to[i * 3 + 1] = y;
    this.to[i * 3 + 2] = z;
  }

  /** `dt` seconds on. (The bones and the sewn rows have been told first.) */
  step(dt: number) {
    const sewn = this.to.length;
    this.time += dt;
    if (!this.settled || dt > 0.4) return this.hang();
    const H = this.h;
    this.left += dt;
    let k = Math.floor(this.left / H);
    this.left -= k * H;
    if (k * H > LONGEST) k = Math.floor(LONGEST / H);
    if (k < 1) return;
    const { x, p, v, n, ca, cb, len, give, d } = this;
    const nu = d.nu;
    const cut = new Set((d.cuts ?? []).map((c) => c.u));
    const prev = Array.from({ length: nu }, (_, u) => (cut.has((u + nu - 1) % nu) ? u : (u + nu - 1) % nu));
    const next = Array.from({ length: nu }, (_, u) => (cut.has(u) ? u : (u + 1) % nu));
    const her = this.her;
    const o = her.out;
    const drag = Math.exp(-H * 0.9);
    const free = nu * d.sewn;
    const hh = H * H;
    const keep = (d.keep ?? 0) * H;
    const clear = d.clear ?? SKIN;
    const there = this.there;
    const { puff, time } = this;
    const [wx, wy, wz] = this.wind;
    const blows = wx !== 0 || wy !== 0 || wz !== 0;
    if (blows) for (let i = free; i < n; i++) puff[i] = 1 + 0.6 * Math.sin(x[i * 3] * 8 - x[i * 3 + 2] * 5 + x[i * 3 + 1] * 6 - time * 4.3) + 0.3 * Math.sin(x[i * 3 + 1] * 15 - x[i * 3] * 11 - time * 7.1);
    for (let s = 1; s <= k; s++) {
      const f = s / k;
      this.between(f);
      p.set(x);
      for (let i = 0; i < sewn; i++) x[i] = this.from[i] + (this.to[i] - this.from[i]) * f;
      for (let i = free; i < n; i++) {
        const q = i * 3;
        v[q] *= drag;
        v[q + 1] = v[q + 1] * drag + G * H;
        v[q + 2] *= drag;
        // the air: it holds back what moves face on, and lets by what moves along the cloth
        const u = i % nu;
        const l = i - u + prev[u];
        const r = i - u + next[u];
        const a = i - nu;
        const b = i + nu < n ? i + nu : i;
        const ax = x[r * 3] - x[l * 3], ay = x[r * 3 + 1] - x[l * 3 + 1], az = x[r * 3 + 2] - x[l * 3 + 2];
        const bx = x[b * 3] - x[a * 3], by = x[b * 3 + 1] - x[a * 3 + 1], bz = x[b * 3 + 2] - x[a * 3 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const L = Math.hypot(nx, ny, nz) || 1;
        nx /= L;
        ny /= L;
        nz /= L;
        let vn = v[q] * nx + v[q + 1] * ny + v[q + 2] * nz;
        if (blows) vn -= (wx * nx + wy * ny + wz * nz) * puff[i];
        const c = Math.min(0.9, (d.air * Math.abs(vn) * H) / d.weight) * vn;
        v[q] -= c * nx;
        v[q + 1] -= c * ny;
        v[q + 2] -= c * nz;
        if (keep) {
          // (more near her hips than at the hem)
          const k = keep * (1.6 - (1.2 * i) / n);
          v[q] += (there[q] - x[q]) * k;
          v[q + 1] += (there[q + 1] - x[q + 1]) * k;
          v[q + 2] += (there[q + 2] - x[q + 2]) * k;
        }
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
        const deep = her.depth(x[q], x[q + 1], x[q + 2], clear);
        if (deep > 0) {
          x[q] += o[0] * deep;
          x[q + 1] += o[1] * deep;
          x[q + 2] += o[2] * deep;
          // cloth on skin holds a little: what slid along her this step slides less
          const mx = x[q] - p[q], my = x[q + 1] - p[q + 1], mz = x[q + 2] - p[q + 2];
          const mn = mx * o[0] + my * o[1] + mz * o[2];
          const hold = 0.03;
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
    for (const b of this.moves.values()) b.was.set(b.now);
  }

  /** As it was made, on her hips where they are now, at rest. (Her legs then have to come to where they are a little at a time:
   *  put straight on her in the middle of a step, a leg would be through it.) */
  hang() {
    this.between(1);
    for (const b of this.moves.values()) b.was.set(b.now);
    this.x.set(this.there);
    for (let i = 0; i < this.to.length; i++) this.x[i] = this.to[i];
    this.from.set(this.to);
    this.p.set(this.x);
    this.v.fill(0);
    this.left = 0;
    this.settled = true;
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
  /** each drawn column's four columns of the net, and how much of each (and of which way the sheet runs there) */
  private readonly qu: Uint16Array;
  private readonly wu: Float32Array;
  private readonly wv: Float32Array;
  private readonly iv: Uint16Array;

  constructor(readonly d: SkirtData, ku = 2, kv = 3, to = 1) {
    const { nu, nv } = d;
    // round it panel by panel (a panel ends at a slit; with none, one panel meets itself)
    const cuts = (d.cuts ?? []).map((c) => c.u).sort((a, b) => a - b);
    const panels = cuts.length ? cuts.map((c, k) => ({ from: (c + 1) % nu, n: (cuts[(k + 1) % cuts.length] - c - 1 + nu * (cuts.length === 1 || cuts[(k + 1) % cuts.length] <= c ? 1 : 0)) % (nu + 1) })) : [{ from: 0, n: nu }];
    const round: { p: number; s: number }[] = [];
    panels.forEach((p, k) => {
      for (let i = 0; i <= p.n * ku; i++) round.push({ p: k, s: i / ku });
    });
    const cols = (this.cols = round.length);
    const rows = (this.rows = Math.max(2, Math.round((nv - 1) * kv * to) + 1));
    this.count = cols * rows;
    this.pos = new Float32Array(this.count * 3);
    this.nor = new Float32Array(this.count * 3);
    this.uv = new Float32Array(this.count * 2);
    const b = (t: number) => [((1 - t) ** 3) / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const db = (t: number) => [-((1 - t) ** 2) / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, (t * t) / 2];
    this.qu = new Uint16Array(cols * 4);
    this.wu = new Float32Array(cols * 8);
    round.forEach(({ p, s }, i) => {
      const { from, n } = panels[p];
      const whole = !cuts.length;
      const c = whole ? Math.floor(s) : Math.min(n - 1, Math.floor(s));
      const t = s - c;
      const at = [0, 0, 0, 0];
      const w = new Float32Array(8);
      const add = (col: number, wb: number, wd: number) => {
        // (at a slit's edge the sheet reaches the last column itself: what's past it is the ones before, mirrored)
        if (!whole && col < 0) return void (add(0, wb * 2, wd * 2), add(-col, -wb, -wd));
        if (!whole && col > n) return void (add(n, wb * 2, wd * 2), add(2 * n - col, -wb, -wd));
        const k = col - (c - 1);
        at[k] = (((from + col) % nu) + nu) % nu;
        w[k] += wb;
        w[4 + k] += wd;
      };
      const B = b(t);
      const D = db(t);
      for (let k = 0; k < 4; k++) add(c - 1 + k, B[k], D[k]);
      this.qu.set(at, i * 4);
      this.wu.set(w, i * 8);
    });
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
        this.uv[(j * cols + u) * 2] = ((round[u].s + panels[round[u].p].from - nu / 2) * widest * (0.55 + 0.45 * r)) / 1000;
        this.uv[(j * cols + u) * 2 + 1] = y;
      }
    }
    const I: number[] = [];
    for (let j = 0; j < rows - 1; j++)
      for (let u = 0; u < cols - 1; u++) {
        if (round[u].p !== round[u + 1].p) continue;
        const a = j * cols + u;
        I.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    this.index = Uint32Array.from(I);
  }

  /** The sheet as the net is now (`off`: this far out from it, a layer over or under another). */
  draw(x: Float64Array, off = 0) {
    const { cols, rows, qu, wu, wv, iv, pos, nor } = this;
    const nu = this.d.nu;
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
        let px = 0, py = 0, pz = 0, ux = 0, uy = 0, uz = 0, vx = 0, vy = 0, vz = 0;
        for (let k = 0; k < 4; k++) {
          const w = wu[u * 8 + k];
          const dw = wu[u * 8 + 4 + k];
          const s = qu[u * 4 + k] * 9;
          px += C[s] * w; py += C[s + 1] * w; pz += C[s + 2] * w;
          ux += C[s] * dw; uy += C[s + 1] * dw; uz += C[s + 2] * dw;
          vx += C[s + 3] * w; vy += C[s + 4] * w; vz += C[s + 5] * w;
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
