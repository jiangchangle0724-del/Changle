/**
 * The camera card's eye (Dec 22): while the table holds still for the photo, it looks at the camera's
 * picture a dozen times a second, small and in grey, and when the shutter has gone it says where
 * something moved, for the photo to be marked. The holder still decides who.
 *
 * It knows nothing about people: whatever moves against the rest of the picture counts, a hand, a
 * head, somebody shaking with laughter. So there is no model to download, and nothing leaves the phone.
 *
 * A phone in a hand is never still, and a camera changes its exposure as it likes. So every look is
 * first laid over the first one (moved, turned, nearer or further, lighter or darker: the six numbers
 * that make the two agree best, whatever moved left out of it as odd). Then each point keeps the
 * darkest and the brightest it has been. Fast or slow, once or all the time, somebody who moved leaves
 * a patch of points that didn't stay the same.
 */

/** The side of the little picture it looks at. */
export const EYE = 128;
/** A place something moved: its middle and how far round it, in parts of the picture's side (0 to 1), and how much. */
export type Spot = { x: number; y: number; r: number; much: number };

/** fewer looks than this say nothing */
const FEW = 8;
/** how far off, in points, an edge may lie without anyone having moved; and for every point the phone itself has slid (people are nearer than the wall) */
const LOOSE = 0.3;
const LOOSER = 0.015;
/** how different, of 255, on top of that and of the picture's own noise */
const LEAST = 2;
/** brighter than this is only white: a lamp, a window. It says nothing until the exposure brings it back */
const WHITE = 244;
/** a patch must add up to this much (in points, each up to 1) to be somebody */
const SOMEBODY = 8;

type Level = { v: Float32Array; gx: Float32Array; gy: Float32Array; n: number };

/** Each point the mean of itself and its neighbours. */
function soft(v: Float32Array, n: number): Float32Array {
  const across = new Float32Array(v.length);
  const out = new Float32Array(v.length);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      across[i] = (v[x ? i - 1 : i] + v[i] + v[x < n - 1 ? i + 1 : i]) / 3;
    }
  for (let i = 0; i < v.length; i++) out[i] = (across[i >= n ? i - n : i] + across[i] + across[i < v.length - n ? i + n : i]) / 3;
  return out;
}
/** The same picture at half the size. */
function half(v: Float32Array, n: number): Float32Array {
  const m = n >> 1;
  const out = new Float32Array(m * m);
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) {
      const i = 2 * y * n + 2 * x;
      out[y * m + x] = (v[i] + v[i + 1] + v[i + n] + v[i + n + 1]) / 4;
    }
  return out;
}
/** Without what is thinner than three points: an edge that lies a hair off leaves a line, somebody who moved a patch. */
function thick(v: Float32Array, n: number): Float32Array {
  const pass = (u: Float32Array, pick: (a: number, b: number) => number) => {
    const out = new Float32Array(u.length);
    for (let y = 1; y < n - 1; y++)
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x;
        out[i] = pick(pick(pick(pick(u[i], u[i - 1]), u[i + 1]), u[i - n]), u[i + n]);
      }
    return out;
  };
  return pass(pass(v, Math.min), Math.max);
}
function level(v: Float32Array, n: number): Level {
  const gx = new Float32Array(v.length);
  const gy = new Float32Array(v.length);
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) {
      const i = y * n + x;
      gx[i] = (v[i + 1] - v[i - 1]) / 2;
      gy[i] = (v[i + n] - v[i - n]) / 2;
    }
  return { v, gx, gy, n };
}
/** Six equations in six unknowns, by elimination; false when they don't say enough. */
function solve(a: Float64Array, b: Float64Array): boolean {
  const n = b.length;
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let r = k + 1; r < n; r++) if (Math.abs(a[r * n + k]) > Math.abs(a[p * n + k])) p = r;
    if (Math.abs(a[p * n + k]) < 1e-9) return false;
    if (p !== k) {
      for (let c = 0; c < n; c++) [a[k * n + c], a[p * n + c]] = [a[p * n + c], a[k * n + c]];
      [b[k], b[p]] = [b[p], b[k]];
    }
    for (let r = 0; r < n; r++) {
      if (r === k) continue;
      const f = a[r * n + k] / a[k * n + k];
      if (!f) continue;
      for (let c = k; c < n; c++) a[r * n + c] -= f * a[k * n + c];
      b[r] -= f * b[k];
    }
  }
  for (let k = 0; k < n; k++) b[k] /= a[k * n + k];
  return true;
}
const middle = (v: number[]) => v.sort((p, q) => p - q)[v.length >> 1] ?? 0;

/** How a look lies over the first one: slid (in points of the full picture), turned, nearer, and its light. */
type Lie = { x: number; y: number; turn: number; near: number; gain: number; add: number };
const FLAT: Lie = { x: 0, y: 0, turn: 0, near: 0, gain: 1, add: 0 };

export function makeEye(n = EYE) {
  let first: Level[] | null = null;
  let lie: Lie = { ...FLAT };
  let lo = new Float32Array(0);
  let hi = new Float32Array(0);
  let last: Float32Array | null = null;
  let noise: number[] = [];
  /** the furthest the phone has slid each way: left, right, up, down */
  let slid = [0, 0, 0, 0];
  let looks = 0;
  let lost = 0;
  /** how many in a row have been no good */
  let row = 0;

  const start = (now: Level[] | null) => {
    first = now;
    lie = { ...FLAT };
    // (from two looks on: one alone has all its noise)
    lo = new Float32Array(n * n).fill(Infinity);
    hi = new Float32Array(n * n).fill(-Infinity);
    last = now ? now[0].v.map((v) => (v > WHITE ? -1 : v)) : null;
    noise = [];
    slid = [0, 0, 0, 0];
    looks = now ? 1 : 0;
    lost = row = 0;
  };

  /** `now` laid over the first picture at one size, a few steps nearer each time; gives back how odd the points are in the middle */
  const lay = (now: Level, was: Level, from: Lie, steps: number): { lie: Lie; odd: number; agree: number } => {
    const m = was.n;
    const k = n / m;
    const c = (m - 1) / 2;
    let p = { ...from };
    let odd = 4;
    let agree = 0;
    const step = m > 80 ? 2 : 1;
    for (let round = 0; round < steps; round++) {
      const a = new Float64Array(36);
      const b = new Float64Array(6);
      const j = new Float64Array(6);
      const off: number[] = [];
      let close = 0;
      let all = 0;
      for (let y = 1; y < m - 1; y += step)
        for (let x = 1 + (step > 1 ? (y >> 1) & 1 : 0); x < m - 1; x += step) {
          const i = y * m + x;
          const X = x - c;
          const Y = y - c;
          const px = x + p.x / k + p.near * X - p.turn * Y;
          const py = y + p.y / k + p.near * Y + p.turn * X;
          const qx = Math.floor(px);
          const qy = Math.floor(py);
          if (qx < 0 || qy < 0 || qx >= m - 1 || qy >= m - 1) continue;
          const fx = px - qx;
          const fy = py - qy;
          const q = qy * m + qx;
          const v = (now.v[q] * (1 - fx) + now.v[q + 1] * fx) * (1 - fy) + (now.v[q + m] * (1 - fx) + now.v[q + m + 1] * fx) * fy;
          const e = v * p.gain + p.add - was.v[i];
          all++;
          if (Math.abs(e) < 3 * odd + 3) close++;
          if ((all & 3) === 0) off.push(Math.abs(e));
          const w = 1 / (1 + (e / (2.5 * odd)) ** 2);
          const gx = was.gx[i];
          const gy = was.gy[i];
          j[0] = gx;
          j[1] = gy;
          j[2] = gy * X - gx * Y;
          j[3] = gx * X + gy * Y;
          j[4] = v;
          j[5] = 1;
          for (let r = 0; r < 6; r++) {
            const f = w * j[r];
            b[r] += f * e;
            for (let s = r; s < 6; s++) a[r * 6 + s] += f * j[s];
          }
        }
      for (let r = 0; r < 6; r++) for (let s = 0; s < r; s++) a[r * 6 + s] = a[s * 6 + r];
      // (a plain wall says nothing about where it is: then it stays where it was)
      a[0] += 1;
      a[7] += 1;
      a[14] += c * c;
      a[21] += c * c;
      a[28] += 100;
      a[35] += 1;
      odd = Math.max(0.6, 1.48 * middle(off));
      agree = all ? close / all : 0;
      if (all < m * m * (0.35 / (step * step)) || !solve(a, b)) return { lie: from, odd, agree: 0 };
      p = { x: p.x - b[0] * k, y: p.y - b[1] * k, turn: p.turn - b[2], near: p.near - b[3], gain: p.gain - b[4], add: p.add - b[5] };
    }
    return { lie: p, odd, agree };
  };

  return {
    /** start again: the next look is the first */
    begin() {
      start(null);
    },
    /** how many looks have counted */
    get looks() {
      return looks;
    },
    /** One look: `n` by `n` greys (0 to 255). */
    see(raw: Float32Array) {
      const v = soft(raw, n);
      const v1 = half(v, n);
      const now = [level(v, n), level(v1, n >> 1), level(half(v1, n >> 1), n >> 2)];
      if (!first) return start(now);
      let got = lay(now[2], first[2], lie, 5);
      got = lay(now[1], first[1], got.lie, 3);
      got = lay(now[0], first[0], got.lie, 3);
      const p = got.lie;
      // the two don't agree: the phone was swung round, a hand before the lens, the lights went
      if (got.agree < 0.6 || Math.abs(p.turn) > 0.3 || Math.abs(p.near) > 0.3 || p.gain < 0.4 || p.gain > 2.5) {
        lost++;
        last = null;
        // (it was still being pointed at the table: this is where the watching begins)
        if (++row >= 3 && looks < FEW) start(now);
        return;
      }
      row = 0;
      lie = p;
      slid = [Math.min(slid[0], p.x), Math.max(slid[1], p.x), Math.min(slid[2], p.y), Math.max(slid[3], p.y)];
      noise.push(got.odd);
      const over = new Float32Array(n * n).fill(-1);
      const c = (n - 1) / 2;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const px = x + p.x + p.near * (x - c) - p.turn * (y - c);
          const py = y + p.y + p.near * (y - c) + p.turn * (x - c);
          const qx = Math.floor(px);
          const qy = Math.floor(py);
          if (qx < 0 || qy < 0 || qx >= n - 1 || qy >= n - 1) continue;
          const fx = px - qx;
          const fy = py - qy;
          const q = qy * n + qx;
          const is = (v[q] * (1 - fx) + v[q + 1] * fx) * (1 - fy) + (v[q + n] * (1 - fx) + v[q + n + 1] * fx) * fy;
          if (is <= WHITE) over[y * n + x] = Math.max(0, is * p.gain + p.add);
        }
      // two looks together: half the noise
      if (last)
        for (let i = 0; i < over.length; i++) {
          if (over[i] < 0 || last[i] < 0) continue;
          const m = (over[i] + last[i]) / 2;
          if (m < lo[i]) lo[i] = m;
          if (m > hi[i]) hi[i] = m;
        }
      last = over;
      looks++;
    },
    /**
     * Where something moved, the most first: none when nothing did, null when it can't say (the camera
     * came too late, or the phone was waved about). In the picture as it was at the last look.
     */
    verdict(): Spot[] | null {
      if (!first || looks < FEW || lost > looks) return null;
      const { gx, gy } = first[0];
      const own = 2.6 * middle(noise.slice()) + LEAST;
      const loose = 2 * (LOOSE + LOOSER * Math.max(slid[1] - slid[0], slid[3] - slid[2]));
      let h: Float32Array = new Float32Array(n * n);
      for (let y = 2; y < n - 2; y++)
        for (let x = 2; x < n - 2; x++) {
          const i = y * n + x;
          let steep = 0;
          for (const k of [i, i - 1, i + 1, i - n, i + n]) steep = Math.max(steep, Math.abs(gx[k]) + Math.abs(gy[k]));
          h[i] = Math.max(0, Math.min(1, (hi[i] - lo[i] - own - loose * steep) / 16));
        }
      h = thick(h, n);
      for (let k = 0; k < 3; k++) h = soft(h, n);
      const spots: Spot[] = [];
      for (let k = 0; k < 2; k++) {
        let top = 0;
        for (let i = 1; i < h.length; i++) if (h[i] > h[top]) top = i;
        const peak = h[top];
        if (peak < 0.1) break;
        // the patch round the peak
        const mine = new Uint8Array(n * n);
        const todo = [top];
        mine[top] = 1;
        let much = 0;
        let mx = 0;
        let my = 0;
        let x0 = n;
        let y0 = n;
        let x1 = 0;
        let y1 = 0;
        while (todo.length) {
          const i = todo.pop()!;
          const x = i % n;
          const y = (i - x) / n;
          much += h[i];
          mx += h[i] * x;
          my += h[i] * y;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
          for (const j of [x ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) {
            if (j < 0 || j >= mine.length || mine[j] || h[j] < Math.max(peak * 0.2, 0.04)) continue;
            mine[j] = 1;
            todo.push(j);
          }
        }
        mx /= much;
        my /= much;
        if (much < SOMEBODY || (spots.length && much < spots[0].much * 0.6)) break;
        const r = Math.max(0.09, Math.min(0.22, (Math.max(x1 - x0, y1 - y0) + 1) / n / 2 + 0.02));
        const c = (n - 1) / 2;
        const cx = (mx + (x0 + x1) / 2) / 2;
        const cy = (my + (y0 + y1) / 2) / 2;
        const inside = (u: number) => Math.max(0.05, Math.min(0.95, (u + 0.5) / n));
        spots.push({ x: inside(cx + lie.x + lie.near * (cx - c) - lie.turn * (cy - c)), y: inside(cy + lie.y + lie.near * (cy - c) + lie.turn * (cx - c)), r, much });
        // what lies round it is its own
        h = h.slice();
        const far = (r * 1.5 * n) ** 2;
        for (let i = 0; i < h.length; i++) if (mine[i] || ((i % n) - mx) ** 2 + ((i - (i % n)) / n - my) ** 2 < far) h[i] = 0;
      }
      return spots;
    },
  };
}
export type Eye = ReturnType<typeof makeEye>;
