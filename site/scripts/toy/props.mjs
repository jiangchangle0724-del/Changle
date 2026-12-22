// What the toy holds, and what floats out of it. Each is about its own middle (or the grip), y up, facing +z.
import * as S from "./sdf.mjs";

const { clamp, mix, step, uni, smax, smin, mir, inter, cut, off, cone, ell, squ, box, ring, sphere, lock, turn } = S;
const { abs, sin, cos, atan2, sqrt, PI, min, max } = Math;
const P = (slot, f, b, h = 0.012) => ({ slot, f, b, h });
const tube = (r, y0, y1, k = 0.012, flare = 0) => (x, y, z) => smax(sqrt(x * x + z * z) - r - flare * (y - y0), smax(y0 - y, y - y1, k), k);
const flat = (d2, t, r) => (x, y, z) => { const d = d2(x, y) + r, w = abs(z) - t + r; return min(max(d, w), 0) + sqrt(max(d, 0) ** 2 + max(w, 0) ** 2) - r; };
const poly = (q) => (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const ex = q[j][0] - q[i][0], ey = q[j][1] - q[i][1], wx = x - q[i][0], wy = y - q[i][1], h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * h, by = wy - ey * h; d = min(d, bx * bx + by * by); const c1 = y >= q[i][1], c2 = y < q[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d); };
const props = {};

// a mug of beer, foam over the rim
props.mug = () => {
  const glass = uni(0.015, tube(0.1, -0.1, 0.1, 0.02), cut(turn(ring(0.115, 0, 0, 0.062, 0.02), [0.115, 0, 0], "x", 90), tube(0.09, -0.2, 0.2), 0.01));
  return [
    P("glass", (x, y, z) => glass(x, y, z) - 0.006 * abs(cos(atan2(x, z) * 5)), [-0.16, -0.14, -0.14, 0.24, 0.14, 0.14]),
    P("white", uni(0.03, ell(0, 0.11, 0, 0.108, 0.04, 0.108), sphere(0.05, 0.14, 0.03, 0.045), sphere(-0.045, 0.145, -0.01, 0.05), sphere(0.01, 0.14, -0.05, 0.045), ell(0.02, 0.08, 0.1, 0.03, 0.05, 0.02)), [-0.16, 0.0, -0.16, 0.16, 0.24, 0.16]),
  ];
};
// bubble tea
props.tea = () => {
  const cup = tube(0.078, -0.13, 0.1, 0.02, 0.09);
  const pearls = [];
  for (let i = 0; i < 9; i++) pearls.push(sphere(cos(i * 2.4) * 0.066, -0.098 + 0.026 * (i % 3) * 0.9, sin(i * 2.4) * 0.066, 0.0215));
  return [
    P("tea", cup, [-0.14, -0.17, -0.14, 0.14, 0.14, 0.14]),
    P("dark", uni(0, ...pearls), [-0.13, -0.16, -0.13, 0.13, 0.0, 0.13], 0.008),
    P("white", uni(0.02, tube(0.105, 0.095, 0.118, 0.012), inter(ell(0, 0.112, 0, 0.1, 0.05, 0.1), (x, y) => 0.1 - y, 0.01)), [-0.15, 0.06, -0.15, 0.15, 0.2, 0.15]),
    P("main", cone([0.01, 0.0, 0], [0.045, 0.31, 0.01], 0.016, 0.016), [-0.05, -0.05, -0.05, 0.1, 0.36, 0.06], 0.008),
  ];
};
props.phone = () => [
  P("main", uni(0.004, box(0, 0, 0, 0.075, 0.14, 0.017, 0.016), box(-0.035, 0.095, -0.02, 0.028, 0.033, 0.008, 0.006)), [-0.11, -0.18, -0.06, 0.11, 0.18, 0.05]),
  P("dark", uni(0, box(0, 0, 0.0155, 0.066, 0.13, 0.004, 0.003), sphere(-0.045, 0.108, -0.026, 0.0115), sphere(-0.025, 0.084, -0.026, 0.0115)), [-0.09, -0.15, -0.05, 0.09, 0.15, 0.04], 0.007),
];
props.mic = () => [
  P("dark", uni(0.006, cone([0, -0.15, 0], [0, 0.06, 0], 0.026, 0.036)), [-0.06, -0.2, -0.06, 0.06, 0.12, 0.06]),
  P("metal", (x, y, z) => sphere(0, 0.115, 0, 0.066)(x, y, z) - 0.0035 * abs(sin(x * 95) * sin(y * 95) + sin(z * 95) * 0.5), [-0.1, 0.02, -0.1, 0.1, 0.2, 0.1], 0.009),
  P("main", ring(0, 0.062, 0, 0.046, 0.013), [-0.08, 0.03, -0.08, 0.08, 0.1, 0.08], 0.008),
];
// a toy sword: gold guard, a blunt bright blade
props.sword = () => [
  P("blade", (x, y, z) => { const w = mix(0.05, 0.036, clamp(y / 0.62, 0, 1)) * (1 - step(0.55, 0.68, y)); return smax(abs(x) * 0.42 + abs(z) * 0.96 - w * 0.42, smax(0.05 - y, y - 0.68, 0.01), 0.008) * 0.95; }, [-0.08, 0.02, -0.04, 0.08, 0.72, 0.04], 0.0105),
  P("metal", uni(0.012, cone([-0.105, 0.055, 0], [0.105, 0.055, 0], 0.024, 0.024), sphere(0, -0.135, 0, 0.034)), [-0.16, -0.2, -0.06, 0.16, 0.11, 0.06]),
  P("main", (x, y, z) => cone([0, -0.12, 0], [0, 0.04, 0], 0.023, 0.023)(x, y, z) - 0.004 * abs(sin(y * 80 + atan2(x, z))), [-0.05, -0.16, -0.05, 0.05, 0.08, 0.05], 0.009),
];
// two decks and a mixer, on a little stand of its own (feet on y = 0)
props.deck = () => {
  const top = 0.5, body = box(0, top - 0.05, 0, 0.5, 0.05, 0.2, 0.028);
  const platter = (s) => tube(0.145, 0, 0.02, 0.008);
  const at = (f, x, y, z) => (a, b, c) => f(a - x, b - y, c - z);
  return [
    P("main", uni(0.03, body, mir(cone([0.36, top - 0.1, 0], [0.4, 0.02, 0], 0.035, 0.03)), mir(cone([0.33, 0.03, -0.12], [0.47, 0.03, 0.14], 0.024, 0.024))), [-0.62, 0, -0.28, 0.62, 0.6, 0.28], 0.016),
    P("dark", uni(0, mir(at(platter(), 0.3, top, 0)), mir(at((x, y, z) => platter()(x, y, z) - 0.002 * abs(sin(sqrt(x * x + z * z) * 160)), 0.3, top, 0))), [-0.5, 0.48, -0.2, 0.5, 0.56, 0.2], 0.01),
    P("trim", uni(0, mir(at(tube(0.052, 0, 0.026, 0.006), 0.3, top, 0)), ...[-0.06, 0, 0.06].map((x) => box(x, top + 0.012, 0.06, 0.011, 0.012, 0.024, 0.006)), box(0, top - 0.05, 0.2, 0.3, 0.012, 0.006, 0.005)), [-0.4, 0.4, -0.1, 0.4, 0.56, 0.24], 0.008),
    P("metal", uni(0, ...[-0.075, -0.025, 0.025, 0.075].map((x) => at(tube(0.0145, 0, 0.026, 0.005), x, top, -0.07)), mir(sphere(0.3, top + 0.03, 0, 0.012))), [-0.4, 0.48, -0.12, 0.4, 0.56, 0.06], 0.007),
  ];
};
// --- what floats out ---
const heart2 = (x, y) => { x = abs(x); y += 0.55; if (y + x > 1) return sqrt((x - 0.25) ** 2 + (y - 0.75) ** 2) - sqrt(2) / 4; const m = 0.5 * max(x + y, 0); return sqrt(min(x * x + (y - 1) ** 2, (x - m) ** 2 + (y - m) ** 2)) * Math.sign(x - y); };
const FX = [-0.16, -0.16, -0.08, 0.16, 0.16, 0.08];
props.heart = () => [P("fx", (x, y, z) => { const d = heart2(x / 0.13, y / 0.13) * 0.13, w = 0.052 * sqrt(clamp(-d / 0.05, 0, 1)); return d > 0 ? sqrt(d * d + z * z) * 0.9 - 0.006 : (abs(z) - w) * 0.7 - 0.006; }, FX)];
props.star = () => { const q = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, k = i % 2 ? 0.066 : 0.125; q.push([cos(a) * k, sin(a) * k]); } const d2 = poly(q); return [P("fx", flat((x, y) => d2(x, y) - 0.014, 0.036, 0.03), FX)]; };
props.note = () => [P("fx", uni(0.01, turn(ell(-0.055, -0.085, 0, 0.05, 0.036, 0.034), [-0.055, -0.085, 0], "z", 18), turn(ell(0.075, -0.065, 0, 0.05, 0.036, 0.034), [0.075, -0.065, 0], "z", 18), cone([-0.012, -0.08, 0], [-0.012, 0.09, 0], 0.012, 0.012), cone([0.118, -0.06, 0], [0.118, 0.115, 0], 0.012, 0.012), box(0.053, 0.1, 0, 0.074, 0.02, 0.016, 0.012)), [-0.16, -0.16, -0.07, 0.17, 0.16, 0.07], 0.01)];
props.drop = () => [P("fx", (x, y, z) => { const q = sqrt(x * x + z * z), t = clamp((y + 0.03) / 0.12, 0, 1); return (sqrt(q * q + min(0, y + 0.03) ** 2) - mix(0.052, 0.002, t ** 0.8)) * 0.8; }, [-0.08, -0.12, -0.08, 0.08, 0.12, 0.08], 0.009)];
props.zed = () => [P("fx", uni(0.012, cone([-0.06, 0.07, 0], [0.06, 0.07, 0], 0.02, 0.02), cone([0.06, 0.07, 0], [-0.06, -0.07, 0], 0.02, 0.02), cone([-0.06, -0.07, 0], [0.06, -0.07, 0], 0.02, 0.02)), [-0.12, -0.12, -0.05, 0.12, 0.12, 0.05], 0.009)];
props.spark = () => [P("fx", (x, y, z) => { const a = abs(x) / 0.11, b = abs(y) / 0.11, c = abs(z) / 0.05; const k = a ** 0.62 + b ** 0.62 + c ** 0.62; return (k ** (1 / 0.62) - 1) * 0.03; }, [-0.13, -0.13, -0.07, 0.13, 0.13, 0.07], 0.009)];

export { props };
