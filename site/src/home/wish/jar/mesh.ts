/**
 * A folded paper star, puffed up: as high as it is far from its edge, so a ridge runs from the middle
 * out to each of its five tips. The same shape scripts/art/wishjar.py draws, in fewer pieces.
 */
const THICK = 0.4;

/** how far the edge is from the middle, every degree from a tip, its corners rounded */
function outline(n = 360, tip = 1, valley = 0.6, soft = 6) {
  const g = Math.PI / 5;
  const raw = Float64Array.from({ length: n }, (_, i) => {
    const a = ((2 * Math.PI * i) / n) % (2 * g);
    const f = Math.min(a, 2 * g - a);
    return (tip * valley * Math.sin(g)) / (tip * Math.sin(f) + valley * Math.sin(g - f));
  });
  const reach = soft * 4;
  const out = new Float64Array(n);
  let most = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    let w = 0;
    for (let k = -reach; k <= reach; k++) {
      const e = Math.exp(-0.5 * (k / soft) ** 2);
      s += raw[(i + k + n) % n] * e;
      w += e;
    }
    out[i] = s / w;
    most = Math.max(most, out[i]);
  }
  return out.map((r) => r / most);
}

/** x, y, z and which way it faces, for every corner; and the triangles between them. `TURNS` round (a multiple of 5 that goes into 360), `RINGS` out from the middle: few for the heap, more for the one held up close. */
export function paperStar(TURNS: number, RINGS: number): { corners: Float32Array; faces: Uint16Array } {
  const edge = outline();
  const n = edge.length;
  const rim = Array.from(edge, (r, i) => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
  const far = (x: number, y: number) => {
    let best = 9;
    let a = rim[n - 1];
    for (const b of rim) {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const px = x - a[0];
      const py = y - a[1];
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
      const qx = px - t * dx;
      const qy = py - t * dy;
      best = Math.min(best, qx * qx + qy * qy);
      a = b;
    }
    return Math.sqrt(best);
  };
  const top = far(0, 0);
  const at: number[][] = [[0, 0, THICK]];
  for (let j = 1; j < RINGS; j++) {
    const t = Math.sin(((j / (RINGS - 1)) * Math.PI) / 2);
    // (five times the same round: one tip is worked out, the others are it)
    const tip: number[] = [];
    for (let i = 0; i < TURNS; i++) {
      const [rx, ry] = rim[(i * n) / TURNS];
      const s = i < TURNS / 5 ? (tip[i] = j < RINGS - 1 ? Math.min(1, far(t * rx, t * ry) / top) : 0) : tip[i % (TURNS / 5)];
      at.push([t * rx, t * ry, THICK * Math.sqrt(Math.max(0, 1 - (1 - s) ** 2))]);
    }
  }
  const tri: number[] = [];
  for (let i = 0; i < TURNS; i++) tri.push(0, 1 + i, 1 + ((i + 1) % TURNS));
  for (let j = 0; j < RINGS - 2; j++) {
    const a = 1 + j * TURNS;
    const b = a + TURNS;
    for (let i = 0; i < TURNS; i++) {
      const k = (i + 1) % TURNS;
      tri.push(a + i, b + i, b + k, a + i, b + k, a + k);
    }
  }
  // the other side is the same, and shares the edge
  const last = 1 + (RINGS - 2) * TURNS;
  const under = at.map((_, k) => (k >= last ? k : at.length + k));
  const all = [...at, ...at.slice(0, last).map(([x, y, z]) => [x, y, -z])];
  const upper = tri.length;
  for (let k = 0; k < upper; k += 3) tri.push(under[tri[k]], under[tri[k + 2]], under[tri[k + 1]]);
  // each corner faces the way the triangles round it do, on the whole
  const face = all.map(() => [0, 0, 0]);
  for (let k = 0; k < tri.length; k += 3) {
    const [a, b, c] = [all[tri[k]], all[tri[k + 1]], all[tri[k + 2]]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const i of [tri[k], tri[k + 1], tri[k + 2]]) for (let d = 0; d < 3; d++) face[i][d] += m[d];
  }
  const corners = new Float32Array(all.length * 6);
  all.forEach((p, i) => {
    const l = Math.hypot(...face[i]) || 1;
    corners.set([p[0], p[1], p[2], face[i][0] / l, face[i][1] / l, face[i][2] / l], i * 6);
  });
  return { corners, faces: Uint16Array.from(tri) };
}
