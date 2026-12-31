/**
 * 顶住了: the water. The phone is a shallow box with some in it, and this is a small fluid in that box, in the
 * phone's own axes: x to its right edge, y to its bottom one, a cell is 1. Whichever way the pull goes, that is where
 * it runs, sloshes and comes to rest. Numbers only, so that the test can tip it (tests/topoff.test.ts): which way is
 * down comes from cup.ts, and Water.tsx draws it.
 *
 * Particles carry the water and a grid keeps it from being squeezed: the affine particle-in-cell method (Jiang et al.,
 * SIGGRAPH 2015), with the surface where it is between two cells (Gibou et al. 2002), so that it lies level at any
 * angle, and pressure that only pushes (Batty et al. 2007), so that it falls off a wall that has become the ceiling.
 */

/** particles in a cell full of water */
const PER = 2.6;
/** how far apart two of them are kept: a little less than evenly spread */
const APART = 0.56;
const SWEEPS = 22;
const OVER = 1.65;
/** how fast a crowd (or a gap) is put right, a second. (Any faster stirs the water: it never lies still) */
const EVEN = 2.4;
/** a wall holds them this far off */
const SKIN = 0.08;
/** a cell at least this full is water */
export const WET = 0.5;
/** and the line round it is drawn here: two or three drops on their own still have one */
const LINE = 0.38;
/** how often the line is smoothed: it keeps its waves and loses the grain of the drops */
const SMOOTH = 5;

/** heights of the box a second, squared: a quarter of what a phone would really see, so that it looks like a glass of it and not a drop */
const FALL = 16.6;

/** In shares of the earth's own: 1 is a phone standing on that edge. */
export type Pull = {
  x: number;
  y: number;
  /** the floor is a little hollow: how strongly it gathers the water in the middle */
  dish: number;
  /** how fast it calms down, a second */
  drag: number;
};

export class Flow {
  readonly nx: number;
  readonly ny: number;
  /** particles now, and in a box full to the brim */
  n = 0;
  readonly room: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly u: Float32Array;
  readonly v: Float32Array;
  /** how full each cell is: 1 is water. With a row more on every side, (nx + 2) wide; those outside say what is beside them */
  readonly full: Float32Array;

  // the velocity round each particle, as a slope
  private readonly a: Float32Array;
  private readonly b: Float32Array;
  private readonly c: Float32Array;
  private readonly d: Float32Array;
  // the grid: speeds on the cells' sides, pressure in their middles
  private readonly gu: Float32Array;
  private readonly wu: Float32Array;
  private readonly gv: Float32Array;
  private readonly wv: Float32Array;
  private readonly p: Float32Array;
  private readonly rhs: Float32Array;
  private readonly inv: Float32Array;
  private readonly even: Float32Array;
  private readonly wet: Int32Array;
  private readonly start: Int32Array;
  private readonly list: Int32Array;
  private lastDt = 1 / 60;

  constructor(wide: number, high: number, cells: number) {
    this.nx = Math.max(8, Math.round(Math.sqrt((cells * wide) / high)));
    this.ny = Math.max(8, Math.round((this.nx * high) / wide));
    const { nx, ny } = this;
    this.room = Math.floor(nx * ny * PER);
    const f = (n: number) => new Float32Array(n);
    [this.x, this.y, this.u, this.v, this.a, this.b, this.c, this.d] = Array.from({ length: 8 }, () => f(this.room));
    [this.gu, this.wu] = [f((nx + 1) * (ny + 2)), f((nx + 1) * (ny + 2))];
    [this.gv, this.wv] = [f((nx + 2) * (ny + 1)), f((nx + 2) * (ny + 1))];
    const padded = (nx + 2) * (ny + 2);
    [this.full, this.p, this.rhs, this.inv, this.even] = Array.from({ length: 5 }, () => f(padded));
    this.wet = new Int32Array(nx * ny);
    this.start = new Int32Array(nx * ny + 1);
    this.list = new Int32Array(this.room);
    // (a cell at a wall has nobody beyond it to be filled by)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const side = (k: number, m: number) => (k === 0 || k === m - 1 ? 5 / 6 : 1);
        this.even[(j + 1) * (nx + 2) + i + 1] = 1 / (PER * side(i, nx) * side(j, ny));
      }
  }

  /** So much of the box is water (0 to 1), lying as it comes to rest under this pull. */
  fill(share: number, pull: Pull) {
    const { nx, ny } = this;
    const [hx, hy] = [nx / 2, ny / 2];
    /** how high up a place is: the water takes the lowest there are */
    const height = (x: number, y: number) => pull.dish * hy * (((x - hx) / hx) ** 4 + ((y - hy) / hy) ** 4) - pull.x * x - pull.y * y;
    const step = Math.sqrt(2 / (Math.sqrt(3) * PER));
    const row = (step * Math.sqrt(3)) / 2;
    const at: { x: number; y: number; e: number }[] = [];
    for (let j = 0; (j + 0.5) * row < ny; j++)
      for (let i = 0; (i + 0.25 + (j % 2) * 0.5) * step < nx; i++) {
        const [x, y] = [(i + 0.25 + (j % 2) * 0.5) * step, (j + 0.5) * row];
        at.push({ x, y, e: height(x, y) });
      }
    at.sort((p, q) => p.e - q.e);
    this.n = Math.min(this.room, at.length, Math.round(share * this.room));
    for (let i = 0; i < this.n; i++) {
      this.x[i] = at[i].x;
      this.y[i] = at[i].y;
    }
    for (const k of [this.u, this.v, this.a, this.b, this.c, this.d]) k.fill(0);
    this.weigh();
    // (and it bears its own weight from the start: else it sinks into itself and comes up again)
    const top = this.n ? at[this.n - 1].e : 0;
    this.lastDt = 1 / 60;
    for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) this.p[j * (nx + 2) + i] = Math.max(0, top - height(i - 0.5, j - 0.5)) * FALL * ny * this.lastDt;
  }

  /** `dt` seconds on. */
  step(dt: number, pull: Pull) {
    let fast = 0;
    for (let i = 0; i < this.n; i++) fast = Math.max(fast, this.u[i] * this.u[i] + this.v[i] * this.v[i]);
    const go = Math.sqrt(fast) + Math.hypot(pull.x, pull.y) * FALL * this.ny * dt;
    const parts = Math.max(1, Math.min(4, Math.ceil((go * dt) / 2.2)));
    for (let k = 0; k < parts; k++) this.part(dt / parts, pull);
  }

  /** Over the edge: `k` of those that have run furthest go. `out` is told where from. */
  spill(k: number, x: number, y: number, out?: (x: number, y: number) => void) {
    if (k >= this.n) k = this.n;
    if (k <= 0) return;
    const { x: px, y: py } = this;
    let far = -Infinity;
    let near = Infinity;
    for (let i = 0; i < this.n; i++) {
      const s = px[i] * x + py[i] * y;
      if (s > far) far = s;
      if (s < near) near = s;
    }
    // (those within a cell or so of the lowest point, further up when they aren't enough)
    let from = Math.floor(Math.random() * this.n);
    for (let band = 1.2; k > 0; band *= 1.8) {
      for (let seen = 0; seen < this.n && k > 0; seen++) {
        from = from >= this.n - 1 ? 0 : from + 1;
        if (px[from] * x + py[from] * y < far - band) continue;
        out?.(px[from], py[from]);
        this.drop(from);
        k--;
      }
      if (far - band < near) break;
    }
    while (k-- > 0 && this.n) this.drop(this.n - 1);
  }
  /** Some of it back again: it swells by that much. */
  more(k: number) {
    for (; k > 0 && this.n && this.n < this.room; k--) {
      const [i, j] = [Math.floor(Math.random() * this.n), this.n++];
      for (const f of [this.x, this.y, this.u, this.v, this.a, this.b, this.c, this.d]) f[j] = f[i];
      this.x[j] += (Math.random() - 0.5) * 0.6;
      this.y[j] += (Math.random() - 0.5) * 0.6;
    }
    this.walls();
  }
  private drop(i: number) {
    const j = --this.n;
    for (const k of [this.x, this.y, this.u, this.v, this.a, this.b, this.c, this.d]) k[i] = k[j];
  }

  /** How fast the water goes here. */
  speed(x: number, y: number): [number, number] {
    const { nx, ny, gu, gv } = this;
    x = Math.max(SKIN, Math.min(nx - SKIN, x));
    y = Math.max(SKIN, Math.min(ny - SKIN, y));
    const i = x | 0;
    const j = y | 0;
    return [gu[(j + 1) * (nx + 1) + i] * (1 - x + i) + gu[(j + 1) * (nx + 1) + i + 1] * (x - i), gv[j * (nx + 2) + i + 1] * (1 - y + j) + gv[(j + 1) * (nx + 2) + i + 1] * (y - j)];
  }
  /** How full it is here: over WET is in the water. */
  at(x: number, y: number) {
    const i = Math.max(0, Math.min(this.nx - 1, x | 0));
    const j = Math.max(0, Math.min(this.ny - 1, y | 0));
    return this.full[(j + 1) * (this.nx + 2) + i + 1];
  }

  private part(dt: number, pull: Pull) {
    const { n, x, y, u, v } = this;
    for (let i = 0; i < n; i++) {
      x[i] += u[i] * dt;
      y[i] += v[i] * dt;
    }
    this.walls();
    this.spread();
    this.walls();
    this.toGrid();
    this.weigh();
    this.tug(dt, pull);
    this.press(dt);
    this.fromGrid();
  }

  /** The pull, and the hollow of the floor: hardly any in the middle, a slope towards the walls. */
  private tug(dt: number, { x, y, dish, drag }: Pull) {
    const { nx, ny, gu, gv } = this;
    const [hx, hy] = [nx / 2, ny / 2];
    const keep = Math.exp(-drag * dt);
    const g = FALL * ny * dt;
    for (let i = 0; i <= nx; i++) {
      const X = (i - hx) / hx;
      const add = (x - ((4 * dish * hy) / hx) * X * X * X) * g;
      for (let q = nx + 1 + i; q <= ny * (nx + 1) + i; q += nx + 1) gu[q] = gu[q] * keep + add;
    }
    for (let j = 0; j <= ny; j++) {
      const Y = (j - hy) / hy;
      const add = (y - 4 * dish * Y * Y * Y) * g;
      for (let q = j * (nx + 2) + 1; q <= j * (nx + 2) + nx; q++) gv[q] = gv[q] * keep + add;
    }
  }

  private walls() {
    const { nx, ny, n, x, y, u, v } = this;
    const [r, b] = [nx - SKIN, ny - SKIN];
    for (let i = 0; i < n; i++) {
      if (x[i] < SKIN) {
        x[i] = SKIN;
        if (u[i] < 0) u[i] = 0;
      } else if (x[i] > r) {
        x[i] = r;
        if (u[i] > 0) u[i] = 0;
      }
      if (y[i] < SKIN) {
        y[i] = SKIN;
        if (v[i] < 0) v[i] = 0;
      } else if (y[i] > b) {
        y[i] = b;
        if (v[i] > 0) v[i] = 0;
      }
    }
  }

  /** Two in the same place are moved apart. */
  private spread() {
    const { nx, ny, n, x, y, start, list } = this;
    start.fill(0);
    for (let i = 0; i < n; i++) start[(y[i] | 0) * nx + (x[i] | 0)]++;
    let sum = 0;
    for (let c = 0; c < nx * ny; c++) start[c] = sum += start[c];
    start[nx * ny] = sum;
    for (let i = n - 1; i >= 0; i--) list[--start[(y[i] | 0) * nx + (x[i] | 0)]] = i;
    const near = APART * APART;
    for (let cy = 0; cy < ny; cy++)
      for (let cx = 0; cx < nx; cx++) {
        const c = cy * nx + cx;
        const right = cx < nx - 1 ? 1 : 0;
        const end = start[c + 1];
        // (each pair once: with those after it in its own cell and the one to the right, then the three below)
        const below = cy < ny - 1 ? start[c + nx - (cx > 0 ? 1 : 0)] : 0;
        const last = cy < ny - 1 ? start[c + nx + 1 + right] : 0;
        for (let k = start[c]; k < end; k++) {
          const i = list[k];
          let m = k + 1;
          let to = start[c + 1 + right];
          for (let row = 0; row < 2; row++) {
            for (; m < to; m++) {
              const j = list[m];
              const dx = x[j] - x[i];
              const dy = y[j] - y[i];
              const d2 = dx * dx + dy * dy;
              if (d2 >= near) continue;
              if (d2 < 1e-8) {
                x[j] += 0.02;
                continue;
              }
              const d = Math.sqrt(d2);
              const s = (0.42 * (APART - d)) / d;
              x[i] -= dx * s;
              y[i] -= dy * s;
              x[j] += dx * s;
              y[j] += dy * s;
            }
            m = below;
            to = last;
          }
        }
      }
  }

  /** What the particles carry, onto the sides of the cells. */
  private toGrid() {
    const { nx, ny, n, x, y, u, v, a, b, c, d, gu, wu, gv, wv } = this;
    const [U, V] = [nx + 1, nx + 2];
    gu.fill(0);
    wu.fill(0);
    gv.fill(0);
    wv.fill(0);
    for (let k = 0; k < n; k++) {
      const px = x[k];
      const py = y[k];
      // sideways speeds sit in the middle of the cells' left and right sides
      let i = px | 0;
      let fx = px - i;
      let j = Math.floor(py - 0.5);
      let fy = py - 0.5 - j;
      let q = (j + 1) * U + i;
      let s = u[k] - a[k] * fx - b[k] * fy;
      let w = (1 - fx) * (1 - fy);
      gu[q] += w * s;
      wu[q] += w;
      w = fx * (1 - fy);
      gu[q + 1] += w * (s + a[k]);
      wu[q + 1] += w;
      w = (1 - fx) * fy;
      gu[q + U] += w * (s + b[k]);
      wu[q + U] += w;
      w = fx * fy;
      gu[q + U + 1] += w * (s + a[k] + b[k]);
      wu[q + U + 1] += w;
      // and the others in the middle of their tops and bottoms
      i = Math.floor(px - 0.5);
      fx = px - 0.5 - i;
      j = py | 0;
      fy = py - j;
      q = j * V + i + 1;
      s = v[k] - c[k] * fx - d[k] * fy;
      w = (1 - fx) * (1 - fy);
      gv[q] += w * s;
      wv[q] += w;
      w = fx * (1 - fy);
      gv[q + 1] += w * (s + c[k]);
      wv[q + 1] += w;
      w = (1 - fx) * fy;
      gv[q + V] += w * (s + d[k]);
      wv[q + V] += w;
      w = fx * fy;
      gv[q + V + 1] += w * (s + c[k] + d[k]);
      wv[q + V + 1] += w;
    }
    // (what fell in the row outside belongs to the one inside)
    for (const [out, row] of [[0, 1], [ny + 1, ny]])
      for (let i = 0; i <= nx; i++) {
        gu[row * U + i] += gu[out * U + i];
        wu[row * U + i] += wu[out * U + i];
      }
    for (const [out, col] of [[0, 1], [nx + 1, nx]])
      for (let j = 0; j <= ny; j++) {
        gv[j * V + col] += gv[j * V + out];
        wv[j * V + col] += wv[j * V + out];
      }
    for (let q = 0; q < gu.length; q++) if (wu[q] > 0) gu[q] /= wu[q];
    for (let q = 0; q < gv.length; q++) if (wv[q] > 0) gv[q] /= wv[q];
  }

  /** How full every cell is. */
  private weigh() {
    const { nx, ny, n, x, y, full, even } = this;
    const W = nx + 2;
    full.fill(0);
    for (let k = 0; k < n; k++) {
      const i = x[k] | 0;
      const j = y[k] | 0;
      const fx = x[k] - i - 0.5;
      const fy = y[k] - j - 0.5;
      const l = 0.5 * (0.5 - fx) * (0.5 - fx);
      const m = 0.75 - fx * fx;
      const r = 0.5 * (0.5 + fx) * (0.5 + fx);
      let q = j * W + i;
      let w = 0.5 * (0.5 - fy) * (0.5 - fy);
      full[q] += w * l;
      full[q + 1] += w * m;
      full[q + 2] += w * r;
      q += W;
      w = 0.75 - fy * fy;
      full[q] += w * l;
      full[q + 1] += w * m;
      full[q + 2] += w * r;
      q += W;
      w = 0.5 * (0.5 + fy) * (0.5 + fy);
      full[q] += w * l;
      full[q + 1] += w * m;
      full[q + 2] += w * r;
    }
    for (let q = 0; q < full.length; q++) full[q] *= even[q];
    for (let j = 1; j <= ny; j++) {
      full[j * W] = full[j * W + 1];
      full[j * W + nx + 1] = full[j * W + nx];
    }
    for (let i = 0; i < W; i++) {
      full[i] = full[W + i];
      full[(ny + 1) * W + i] = full[ny * W + i];
    }
  }

  /** Water isn't squeezed: the pressure that keeps as much coming into every cell as goes out, and what it does to the speeds. */
  private press(dt: number) {
    const { nx, ny, gu, gv, full, p, rhs, inv, wet } = this;
    const [U, V, W] = [nx + 1, nx + 2, nx + 2];
    // (walls stand still)
    for (let j = 1; j <= ny; j++) gu[j * U] = gu[j * U + nx] = 0;
    for (let i = 1; i <= nx; i++) gv[i] = gv[ny * V + i] = 0;
    const again = dt / this.lastDt;
    this.lastDt = dt;
    let n = 0;
    for (let j = 1; j <= ny; j++)
      for (let i = 1; i <= nx; i++) {
        const q = j * W + i;
        const f = full[q];
        if (f < WET) {
          p[q] = 0;
          continue;
        }
        wet[n++] = q;
        p[q] *= again;
        // next to air: the surface is somewhere between the two middles
        const l = i > 1 ? link(f, full[q - 1]) : 0;
        const r = i < nx ? link(f, full[q + 1]) : 0;
        const t = j > 1 ? link(f, full[q - W]) : 0;
        const b = j < ny ? link(f, full[q + W]) : 0;
        inv[q] = 1 / Math.max(1, l + r + t + b);
        const air = (i > 1 && full[q - 1] < WET) || (i < nx && full[q + 1] < WET) || (j > 1 && full[q - W] < WET) || (j < ny && full[q + W] < WET);
        const out = gu[j * U + i] - gu[j * U + i - 1] + gv[j * V + i] - gv[(j - 1) * V + i];
        const crowd = air ? Math.max(0, f - 1) : Math.max(-0.4, f - 1);
        rhs[q] = out - EVEN * Math.min(1, crowd);
      }
    for (let s = 0; s < SWEEPS; s++) {
      const back = s % 2;
      for (let k = 0; k < n; k++) {
        const q = wet[back ? n - 1 - k : k];
        const to = p[q] + OVER * ((p[q - 1] + p[q + 1] + p[q - W] + p[q + W] - rhs[q]) * inv[q] - p[q]);
        p[q] = to > 0 ? to : 0;
      }
    }
    for (let j = 1; j <= ny; j++) for (let i = 1; i < nx; i++) gu[j * U + i] -= slope(full, p, j * W + i, j * W + i + 1);
    for (let j = 1; j < ny; j++) for (let i = 1; i <= nx; i++) gv[j * V + i] -= slope(full, p, j * W + i, (j + 1) * W + i);
    // along a wall it slides
    for (let i = 0; i <= nx; i++) {
      gu[i] = gu[U + i];
      gu[(ny + 1) * U + i] = gu[ny * U + i];
    }
    for (let j = 0; j <= ny; j++) {
      gv[j * V] = gv[j * V + 1];
      gv[j * V + nx + 1] = gv[j * V + nx];
    }
  }

  /** And back to the particles. */
  private fromGrid() {
    const { nx, n, x, y, u, v, a, b, c, d, gu, gv } = this;
    const [U, V] = [nx + 1, nx + 2];
    for (let k = 0; k < n; k++) {
      const px = x[k];
      const py = y[k];
      let i = px | 0;
      let fx = px - i;
      let j = Math.floor(py - 0.5);
      let fy = py - 0.5 - j;
      let q = (j + 1) * U + i;
      let k0 = gu[q];
      let k1 = gu[q + 1];
      let k2 = gu[q + U];
      let k3 = gu[q + U + 1];
      a[k] = (k1 - k0) * (1 - fy) + (k3 - k2) * fy;
      b[k] = (k2 - k0) * (1 - fx) + (k3 - k1) * fx;
      u[k] = (k0 * (1 - fx) + k1 * fx) * (1 - fy) + (k2 * (1 - fx) + k3 * fx) * fy;
      i = Math.floor(px - 0.5);
      fx = px - 0.5 - i;
      j = py | 0;
      fy = py - j;
      q = j * V + i + 1;
      k0 = gv[q];
      k1 = gv[q + 1];
      k2 = gv[q + V];
      k3 = gv[q + V + 1];
      c[k] = (k1 - k0) * (1 - fy) + (k3 - k2) * fy;
      d[k] = (k2 - k0) * (1 - fx) + (k3 - k1) * fx;
      v[k] = (k0 * (1 - fx) + k1 * fx) * (1 - fy) + (k2 * (1 - fx) + k3 * fx) * fy;
    }
  }
}

/** What a cell so full (`f`) counts its neighbour for: water as 1, air as more the nearer the surface is to its own middle. */
const link = (f: number, beside: number) => (beside >= WET ? 1 : 1 / Math.max(0.15, (f - WET) / (f - beside)));
/** How the pressure changes from one cell to the next; there is none at the surface. */
function slope(full: Float32Array, p: Float32Array, a: number, b: number) {
  const fa = full[a];
  const fb = full[b];
  if (fa >= WET) return fb >= WET ? p[b] - p[a] : -p[a] * link(fa, fb);
  return fb >= WET ? p[b] * link(fb, fa) : 0;
}

/** Where the water ends, as a line round each piece of it: marching squares over how full the cells are, its corners rounded off. */
export class Shore {
  private readonly w: number;
  private readonly h: number;
  private readonly seen: Float32Array;
  private readonly next: Int32Array;
  private readonly from: Int32Array;
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;

  constructor(private readonly flow: Flow) {
    // (two rows more all round: the water goes on past the walls, so that a wall has no line along it)
    this.w = flow.nx + 4;
    this.h = flow.ny + 4;
    this.seen = new Float32Array(this.w * this.h);
    this.next = new Int32Array(2 * this.w * this.h).fill(-1);
    this.from = new Int32Array(2 * this.w * this.h);
    this.xs = new Float32Array(2 * this.w * this.h);
    this.ys = new Float32Array(2 * this.w * this.h);
  }

  /** Look again: `sure` is how much of what is new counts (a grain that comes and goes in one picture doesn't flicker). */
  look(sure = 1) {
    const { w, h, seen, flow } = this;
    const W = flow.nx + 2;
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const q = j * w + i;
        seen[q] += (flow.full[(j - 1) * W + i - 1] - seen[q]) * sure;
      }
  }

  /** How full it looks here, between the cells' middles: under a third or so is a drop on its own, too small for a line. */
  at(x: number, y: number) {
    const { w, seen } = this;
    const i = Math.floor(x + 1.5);
    const j = Math.floor(y + 1.5);
    const fx = x + 1.5 - i;
    const fy = y + 1.5 - j;
    const q = j * w + i;
    return (seen[q] * (1 - fx) + seen[q + 1] * fx) * (1 - fy) + (seen[q + w] * (1 - fx) + seen[q + w + 1] * fx) * fy;
  }

  /** Draws it, a cell being 1 and the corner of the box 0, 0. Water is on the right of the line. */
  draw(to: Pick<CanvasPath, "moveTo" | "quadraticCurveTo" | "closePath" | "arc">) {
    const { w, h, seen, next, from } = this;
    const below = w * h;
    let n = 0;
    const go = (a: number, b: number) => {
      next[a] = b;
      from[n++] = a;
    };
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const q = j * w + i;
        const [a, b, c, d] = [seen[q], seen[q + 1], seen[q + w + 1], seen[q + w]];
        const kind = (a >= LINE ? 1 : 0) | (b >= LINE ? 2 : 0) | (c >= LINE ? 4 : 0) | (d >= LINE ? 8 : 0);
        if (kind === 0 || kind === 15) continue;
        // (sides going round: top, right, bottom, left; a line sets out where water ends and comes in where it begins)
        const [top, right, bottom, left] = [q, below + q + 1, q + w, below + q];
        if (kind === 5 || kind === 10) {
          const joined = a + b + c + d >= 4 * LINE;
          if (kind === 5) joined ? (go(top, right), go(bottom, left)) : (go(top, left), go(bottom, right));
          else joined ? (go(right, bottom), go(left, top)) : (go(right, top), go(left, bottom));
          continue;
        }
        const out = kind & 1 && !(kind & 2) ? top : kind & 2 && !(kind & 4) ? right : kind & 4 && !(kind & 8) ? bottom : left;
        const back = !(kind & 1) && kind & 2 ? top : !(kind & 2) && kind & 4 ? right : !(kind & 4) && kind & 8 ? bottom : left;
        go(out, back);
      }
    const { xs, ys } = this;
    for (let k = 0; k < n; k++) {
      let e = from[k];
      let m = 0;
      while (next[e] >= 0) {
        const q = e < below ? e : e - below;
        const a = seen[q];
        const t = (LINE - a) / (seen[e < below ? q + 1 : q + w] - a);
        xs[m] = (q % w) - 1.5 + (e < below ? t : 0);
        ys[m++] = Math.floor(q / w) - 1.5 + (e < below ? 0 : t);
        const on = next[e];
        next[e] = -1;
        e = on;
      }
      // (a few drops together are round, whatever the grid makes of them; a gap as small as that is none)
      if (m < 8) {
        let [cx, cy, area] = [0, 0, 0];
        for (let i = 0; i < m; i++) {
          const o = i + 1 < m ? i + 1 : 0;
          cx += xs[i] / m;
          cy += ys[i] / m;
          area += xs[i] * ys[o] - xs[o] * ys[i];
        }
        if (area <= 0) continue;
        to.moveTo(cx + 0.5, cy);
        to.arc(cx, cy, 0.5, 0, Math.PI * 2);
        continue;
      }
      for (let pass = m < 14 ? SMOOTH : m < 40 ? SMOOTH - 2 : 0; pass < SMOOTH; pass++) {
        let bx = xs[m - 1];
        let by = ys[m - 1];
        const [x0, y0] = [xs[0], ys[0]];
        for (let i = 0; i < m; i++) {
          const x = xs[i];
          const y = ys[i];
          xs[i] = (bx + 2 * x + (i + 1 < m ? xs[i + 1] : x0)) / 4;
          ys[i] = (by + 2 * y + (i + 1 < m ? ys[i + 1] : y0)) / 4;
          bx = x;
          by = y;
        }
      }
      to.moveTo((xs[m - 1] + xs[0]) / 2, (ys[m - 1] + ys[0]) / 2);
      for (let i = 0; i < m; i++) {
        const o = i + 1 < m ? i + 1 : 0;
        to.quadraticCurveTo(xs[i], ys[i], (xs[i] + xs[o]) / 2, (ys[i] + ys[o]) / 2);
      }
      to.closePath();
    }
  }
}
