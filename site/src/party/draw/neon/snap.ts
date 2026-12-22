/*
 * Hold the finger still at the end of a line and it becomes the shape it was meant to be: a straight
 * line, a true circle, a triangle, a box, a star (你画我猜). For people who say they can't draw.
 * Points are board units (0..1); what comes back is points again, so nothing else needs to know.
 */

type P = [number, number];
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function toPoints(p: readonly number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) {
    const q: P = [p[i], p[i + 1]];
    if (!out.length || dist(out[out.length - 1], q) > 0.0015) out.push(q);
  }
  return out;
}

/** The same line as `n` points, evenly spaced. */
function even(p: P[], n: number): P[] {
  const at = [0];
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + dist(p[i - 1], p[i]));
  const whole = at[at.length - 1];
  const out: P[] = [];
  let k = 1;
  for (let i = 0; i < n; i++) {
    const d = (whole * i) / (n - 1);
    while (k < p.length - 1 && at[k] < d) k++;
    const f = (d - at[k - 1]) / Math.max(1e-9, at[k] - at[k - 1]);
    out.push([p[k - 1][0] + (p[k][0] - p[k - 1][0]) * f, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * f]);
  }
  return out;
}

function offLine(q: P, a: P, b: P) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const h = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(q[0] - a[0] - dx * h, q[1] - a[1] - dy * h);
}

/** The corners left when everything within `e` of a straight side is dropped (Douglas–Peucker). */
function corners(p: P[], e: number): number[] {
  const keep = new Set([0, p.length - 1]);
  const go = (a: number, b: number) => {
    let far = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = offLine(p[i], p[a], p[b]);
      if (d > far) [far, at] = [d, i];
    }
    if (far > e && at > 0) {
      keep.add(at);
      go(a, at);
      go(at, b);
    }
  };
  go(0, p.length - 1);
  return [...keep].sort((x, y) => x - y);
}

/** how sharply the way turns at b, in degrees (0: straight on) */
function turn(a: P, b: P, c: P) {
  const u = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const v = Math.atan2(c[1] - b[1], c[0] - b[0]);
  return Math.abs((((v - u) * 180) / Math.PI + 540) % 360 - 180);
}

const flat = (q: P[]) => q.flatMap((x) => x);
/** corners that stay sharp: a corner said twice is where the curve through the points stops */
const sharp = (q: P[], closed: boolean) => {
  const out: P[] = [];
  const all = closed ? [...q, q[0]] : q;
  all.forEach((x, i) => {
    if (i === 0 || i === all.length - 1) out.push(x);
    else out.push(x, x);
  });
  return flat(out);
};

/** A line nearly level, upright or at 45° becomes exactly that, about its middle. */
function squareUp(a: P, b: P): [P, P] {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const step = Math.PI / 4;
  const near = Math.round(ang / step) * step;
  if (Math.abs(ang - near) > (7 * Math.PI) / 180) return [a, b];
  const l = dist(a, b) / 2;
  const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const d: P = [Math.cos(near) * l, Math.sin(near) * l];
  return [
    [m[0] - d[0], m[1] - d[1]],
    [m[0] + d[0], m[1] + d[1]],
  ];
}

/** The piece of a circle that fits these points, if one does (least squares). */
function arcOf(p: P[], big: number): number[] | null {
  const n = p.length;
  const mx = p.reduce((s, q) => s + q[0], 0) / n;
  const my = p.reduce((s, q) => s + q[1], 0) / n;
  let uu = 0;
  let vv = 0;
  let uv = 0;
  let ur = 0;
  let vr = 0;
  for (const [x, y] of p) {
    const u = x - mx;
    const v = y - my;
    const r = u * u + v * v;
    uu += u * u;
    vv += v * v;
    uv += u * v;
    ur += u * r;
    vr += v * r;
  }
  const det = uu * vv - uv * uv;
  if (Math.abs(det) < 1e-12) return null;
  const cu = (ur * vv - vr * uv) / (2 * det);
  const cv = (vr * uu - ur * uv) / (2 * det);
  const r = Math.sqrt(cu * cu + cv * cv + (uu + vv) / n);
  if (r > big * 3) return null;
  const cx = mx + cu;
  const cy = my + cv;
  if (Math.max(...p.map((q) => Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - r))) > big * 0.055) return null;
  // how far round it goes, added up step by step (it may pass where the angle starts over)
  const from = Math.atan2(p[0][1] - cy, p[0][0] - cx);
  let sweep = 0;
  for (let i = 1; i < n; i++) {
    const a = Math.atan2(p[i - 1][1] - cy, p[i - 1][0] - cx);
    const b = Math.atan2(p[i][1] - cy, p[i][0] - cx);
    sweep += ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  }
  if (Math.abs(sweep) < 0.6 || Math.abs(sweep) > 6.4) return null;
  const k = Math.max(8, Math.ceil(Math.abs(sweep) * 9));
  return Array.from({ length: k + 1 }, (_, i) => [cx + Math.cos(from + (sweep * i) / k) * r, cy + Math.sin(from + (sweep * i) / k) * r]).flat();
}

export type Snapped = { kind: "line" | "arc" | "circle" | "ellipse" | "box" | "shape" | "path"; p: number[] };

export function snapShape(raw: readonly number[]): Snapped | null {
  const all = toPoints(raw);
  if (all.length < 4) return null;
  const p = even(all, 72);
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const big = Math.hypot(x1 - x0, y1 - y0);
  if (big < 0.06) return null;
  let long = 0;
  for (let i = 1; i < p.length; i++) long += dist(p[i - 1], p[i]);
  const first = p[0];
  const last = p[p.length - 1];
  const gap = dist(first, last);

  // a straight line
  const stray = Math.max(...p.map((q) => offLine(q, first, last)));
  if (gap > big * 0.8 && stray < gap * 0.075 && long < gap * 1.15) return { kind: "line", p: flat(squareUp(first, last)) };

  const closed = gap < Math.max(big * 0.28, long * 0.1);
  if (closed) {
    const rx = (x1 - x0) / 2;
    const ry = (y1 - y0) / 2;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    // round enough: every point about as far from the middle as the ellipse in its box
    const off = p.map((q) => Math.abs(Math.hypot((q[0] - cx) / Math.max(rx, 1e-4), (q[1] - cy) / Math.max(ry, 1e-4)) - 1));
    const mean = off.reduce((a, b) => a + b, 0) / off.length;
    const around = long / (Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry))));
    const loop = corners([...p, p[0]], big * 0.075);
    const pts = loop.slice(0, -1).map((i) => (i >= p.length ? p[0] : p[i]));
    // the start may sit in the middle of a side: then it isn't a corner
    const real = pts.filter((q, i) => pts.length < 3 || turn(pts[(i - 1 + pts.length) % pts.length], q, pts[(i + 1) % pts.length]) > 24);
    const boxy = real.length === 4 && real.every((q) => Math.min(Math.abs(q[0] - x0), Math.abs(q[0] - x1)) < rx * 0.42 && Math.min(Math.abs(q[1] - y0), Math.abs(q[1] - y1)) < ry * 0.42);
    const cornerness = boxy ? p.filter((q) => Math.abs((q[0] - cx) / rx) > 0.8 && Math.abs((q[1] - cy) / ry) > 0.8).length / p.length : 0;
    if (mean < 0.095 && around < 1.35 && cornerness < 0.1) {
      const same = rx / ry > 0.78 && rx / ry < 1.28;
      const r = (rx + ry) / 2;
      const a = same ? r : rx;
      const b = same ? r : ry;
      const start = Math.atan2((first[1] - cy) / b, (first[0] - cx) / a);
      const way = p.reduce((s, q, i) => (i ? s + (p[i - 1][0] - cx) * (q[1] - cy) - (q[0] - cx) * (p[i - 1][1] - cy) : 0), 0) < 0 ? -1 : 1;
      const out: P[] = [];
      for (let i = 0; i <= 56; i++) out.push([cx + Math.cos(start + (way * i * Math.PI * 2) / 56) * a, cy + Math.sin(start + (way * i * Math.PI * 2) / 56) * b]);
      return { kind: same ? "circle" : "ellipse", p: flat(out) };
    }
    if (boxy) {
      const s = rx / ry > 0.84 && rx / ry < 1.19 ? (rx + ry) / 2 : 0;
      const w = s || rx;
      const h = s || ry;
      return {
        kind: "box",
        p: sharp(
          [
            [cx - w, cy - h],
            [cx + w, cy - h],
            [cx + w, cy + h],
            [cx - w, cy + h],
          ],
          true,
        ),
      };
    }
    // (a heart or a leaf has curves for sides: it stays as it was drawn)
    const bow = Math.max(...p.map((q) => Math.min(...real.map((a, i) => offLine(q, a, real[(i + 1) % real.length])))));
    if (real.length >= 3 && real.length <= 10 && bow < big * 0.05) return { kind: "shape", p: sharp(real, true) };
    return null;
  }

  // open and round: a smile, a rainbow, a moon
  const bend = arcOf(p, big);
  if (bend) return { kind: "arc", p: bend };

  // open: a few straight stretches (a roof, a lightning bolt, stairs), if it really was that
  const loop = corners(p, big * 0.055);
  const pts = loop.map((i) => p[i]);
  if (pts.length < 3 || pts.length > 9) return null;
  for (let i = 1; i < pts.length - 1; i++) if (turn(pts[i - 1], pts[i], pts[i + 1]) < 28) return null;
  const worst = Math.max(...p.map((q) => Math.min(...pts.slice(1).map((b, i) => offLine(q, pts[i], b)))));
  if (worst > big * 0.05) return null;
  return { kind: "path", p: sharp(pts, false) };
}
