// Shapes as distances: every function answers "how far is this point from my surface" (negative inside).
// Joined with smin they melt into each other like vinyl out of one mould.
const { abs, min, max, sqrt, pow, sin, cos, floor, PI } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sphere = (cx, cy, cz, r) => (x, y, z) => { x -= cx; y -= cy; z -= cz; return sqrt(x * x + y * y + z * z) - r; };
const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c);
  if (k < 1e-6) return -min(rx, ry, rz);
  const gx = a / rx, gy = b / ry, gz = c / rz;
  return ((k - 1) * k) / sqrt(gx * gx + gy * gy + gz * gz);
};
// between a ball (n = 2) and a box (n large): the toy's head, and the dumpling's
const squ = (cx, cy, cz, rx, ry, rz, n = 3) => (x, y, z) => {
  const a = abs((x - cx) / rx), b = abs((y - cy) / ry), c = abs((z - cz) / rz), an = pow(a, n), bn = pow(b, n), cn = pow(c, n), s = an + bn + cn;
  if (s < 1e-8) return -min(rx, ry, rz);
  const k = pow(s, 1 / n), g = k / s, gx = (a > 1e-9 ? an / a : 0) * g / rx, gy = (b > 1e-9 ? bn / b : 0) * g / ry, gz = (c > 1e-9 ? cn / c : 0) * g / rz;
  return (k - 1) / max(1e-6, sqrt(gx * gx + gy * gy + gz * gz));
};
const box = (cx, cy, cz, hx, hy, hz, r = 0.02) => (x, y, z) => {
  const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r, p = max(a, 0), q = max(b, 0), s = max(c, 0);
  return sqrt(p * p + q * q + s * s) + min(max(a, max(b, c)), 0) - r;
};
const cone = (A, B, ra, rb) => {
  const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - A[0], py = y - A[1], pz = z - A[2], h = clamp((px * bx + py * by + pz * bz) / l2, 0, 1), qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
    return sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h);
  };
};
// a ring round the y axis, squashed by sx and sz
const ring = (cx, cy, cz, R, r, sx = 1, sz = 1, flat = 1) => (x, y, z) => { const a = (x - cx) / sx, c = (z - cz) / sz, b = (y - cy) / flat, q = sqrt(a * a + c * c) - R; return (sqrt(q * q + b * b) - r) * min(1, flat); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const uni = (k, ...f) => { const n = f.length; return k > 0
  ? (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < n; i++) d = smin(d, f[i](x, y, z), k); return d; }
  : (x, y, z) => { let d = 1e9; for (let i = 0; i < n; i++) { const e = f[i](x, y, z); if (e < d) d = e; } return d; }; };
const cut = (f, g, k = 0.02) => (x, y, z) => smax(f(x, y, z), -g(x, y, z), k);
const inter = (f, g, k = 0.02) => (x, y, z) => smax(f(x, y, z), g(x, y, z), k);
const off = (f, o) => (x, y, z) => f(x, y, z) - o;
const shell = (f, t) => (x, y, z) => abs(f(x, y, z)) - t;
const mir = (f) => (x, y, z) => f(abs(x), y, z);
const flip = (f) => (x, y, z) => f(-x, y, z);
const above = (h) => (x, y) => h - y;
const below = (h) => (x, y) => y - h;
const turn = (f, o, ax, deg) => {
  const c = cos(deg * PI / 180), s = sin(deg * PI / 180);
  if (ax === "x") return (x, y, z) => { const b = y - o[1], d = z - o[2]; return f(x, o[1] + b * c + d * s, o[2] - b * s + d * c); };
  if (ax === "y") return (x, y, z) => { const a = x - o[0], d = z - o[2]; return f(o[0] + a * c - d * s, y, o[2] + a * s + d * c); };
  return (x, y, z) => { const a = x - o[0], b = y - o[1]; return f(o[0] + a * c + b * s, o[1] - a * s + b * c, z); };
};
const crv = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
/**
 * A lock of hair (a strap, a ribbon, a tail): runs through `pts`, `w` wide and `t` thick along the way,
 * its flat side facing away from `o`. `ridge` pinches it to a crest. Everything is a smooth function of
 * how far along you are, so it has no ripples.
 */
const lock = (pts, w, t, o = [0, 1.42, 0], ridge = 0, N = 40) => {
  const m = pts.length - 1, end = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]], K = [end(pts[0], pts[1]), ...pts, end(pts[m], pts[m - 1])];
  const pos = (u, c) => { const s = clamp(u, 0, 1) * m, j = min(m - 1, floor(s)); return crv(K[j][c], K[j + 1][c], K[j + 2][c], K[j + 3][c], s - j); };
  const at = (arr, u) => { const n = arr.length - 1, s = clamp(u, 0, 1) * n, i = min(n - 1, floor(s)); return max(0.004, crv(i ? arr[i - 1] : 2 * arr[0] - arr[1], arr[i], arr[i + 1], i + 2 <= n ? arr[i + 2] : 2 * arr[n] - arr[n - 1], s - i)); };
  const Q = [], bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = [pos(u, 0), pos(u, 1), pos(u, 2)], a = max(0, u - 0.01), b = min(1, u + 0.01);
    let tx = pos(b, 0) - pos(a, 0), ty = pos(b, 1) - pos(a, 1), tz = pos(b, 2) - pos(a, 2); const l = sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l;
    let nx = p[0] - o[0], ny = p[1] - o[1], nz = p[2] - o[2]; const k = nx * tx + ny * ty + nz * tz; nx -= tx * k; ny -= ty * k; nz -= tz * k; const q = sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const e = [...p, at(w, u), at(t, u), nx / q, ny / q, nz / q, tx, ty, tz], r = max(e[3], e[4]); Q.push(e);
    for (let c = 0; c < 3; c++) { bb[c] = min(bb[c], p[c] - r); bb[c + 3] = max(bb[c + 3], p[c] + r); }
  }
  return (x, y, z) => {
    const ex = max(bb[0] - x, 0, x - bb[3]), ey = max(bb[1] - y, 0, y - bb[4]), ez = max(bb[2] - z, 0, z - bb[5]), e = ex * ex + ey * ey + ez * ez; if (e > 0.01) return sqrt(e) + 0.002;
    let bi = 0, bd = 1e9; for (let i = 0; i <= N; i += 3) { const p = Q[i], a = x - p[0], b = y - p[1], c = z - p[2], d = a * a + b * b + c * c; if (d < bd) { bd = d; bi = i; } }
    let bu = 0; bd = 1e9; const i1 = min(N, bi + 4);
    for (let i = max(0, bi - 4); i < i1; i++) { const a = Q[i], b = Q[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * tx + py * ty + pz * tz) / (tx * tx + ty * ty + tz * tz + 1e-12), 0, 1), q0 = px - tx * h, q1 = py - ty * h, q2 = pz - tz * h, d = q0 * q0 + q1 * q1 + q2 * q2; if (d < bd) { bd = d; bu = (i + h) / N; } }
    const s = bu * N, i = min(N - 1, floor(s)), f = s - i, a = Q[i], b = Q[i + 1], v = (c) => a[c] + (b[c] - a[c]) * f;
    let dx = x - pos(bu, 0), dy = y - pos(bu, 1), dz = z - pos(bu, 2);
    if (bu > 0.0005 && bu < 0.9995) { const tx = v(8), ty = v(9), tz = v(10), al = dx * tx + dy * ty + dz * tz; dx -= tx * al; dy -= ty * al; dz -= tz * al; }
    const wd = v(3), th = v(4), dn = dx * v(5) + dy * v(6) + dz * v(7), rest = max(0, dx * dx + dy * dy + dz * dz - dn * dn), side = sqrt(rest) / wd;
    const T = th * (1 + ridge * max(0, 1 - side * 1.6)), k = sqrt((dn * dn) / (T * T) + side * side), g = sqrt((dn * dn) / (T * T * T * T) + rest / (wd * wd * wd * wd)); return k < 1e-6 ? -min(wd, th) : ((k - 1) * k) / g;
  };
};
export { clamp, mix, step, sphere, ell, squ, box, cone, ring, smin, smax, uni, cut, inter, off, shell, mir, flip, above, below, turn, lock };
