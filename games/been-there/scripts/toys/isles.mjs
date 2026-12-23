// Builds the middle of the 3D board (src/client/media/3d/isles.toy): a toy sea with an island for each
// region of the board, a plate on it for each of the region's cities and the city's landmark to stand
// there once it's bought, the bank's treasure chest on an island of its own, clouds, two boats, a balloon
// and an airliner. One mesh for all of it, each thing on a joint of its own (world3d/isles.ts moves them),
// so the whole middle is one draw. 1 here is 100 of the board's units; x and z as on the board.
//   node isles.mjs            the file
//   ONLY=paris,cairo SHEET=1  (while making them: only these landmarks)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MeshoptEncoder } from "meshoptimizer";
import { file, packMesh } from "./build.mjs";
import { col, MARKS, part, plane, SIZE } from "./marks.mjs";
import { net, openness, slim } from "./net.mjs";
import * as S from "./sdf.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
/** How much further off its true shape a thing may be than its part says: what's in the middle is seen from
 * further away than a traveler (0.004 is half a pixel on a television). */
const SMOOTH = Number(process.env.SMOOTH ?? 1.6);
const OUT = process.env.OUT ?? join(HERE, "../../src/client/media/3d/isles.toy");
const { clamp, uni, smin, smax, inter, cut, off, cone, ell, box, ring, sphere, lock, turn } = S;
const { abs, sin, cos, atan2, sqrt, PI, max, min, hypot } = Math;
const rnd = (n) => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const RAD = PI / 180;

// ---------------------------------------------------------------- the map of it

/** How far out the islands lie, how far the plates on one are from each other, a plate's radius, the sea's. */
const FAR = 1.32, APART = 0.272, PLATE = 0.132;
export const SEA = 1.84;
/** The regions in the order they come round the ring: where the middle of each is (degrees from the top,
 * clockwise: engine/board.ts, nine degrees a space), its cities as the ring passes them, its ground and trees. */
export const ISLES = [
  { deg: 18, cities: ["cairo", "capetown"], grass: "#ecbd4e", tree: "palm" },
  { deg: 69, cities: ["buenosaires", "mexicocity", "rio"], grass: "#4fc04a", tree: "palm" },
  { deg: 114, cities: ["istanbul", "mumbai", "dubai"], grass: "#f0ab4f", tree: "palm" },
  { deg: 159, cities: ["lasvegas", "vancouver", "newyork"], grass: "#3fb058", tree: "pine" },
  { deg: 204, cities: ["tokyo", "beijing", "shanghai"], grass: "#7bcd4c", tree: "blossom" },
  { deg: 246, cities: ["bangkok", "sydney", "singapore"], grass: "#2ebf7a", tree: "palm" },
  { deg: 291, cities: ["venice", "paris", "london"], grass: "#5ab84a", tree: "round" },
  { deg: 342, cities: ["seoul", "hongkong"], grass: "#43c493", tree: "blossom" },
].map((i) => ({ ...i, deg: (i.deg + 180) % 360 }));
/** From an island's own ground (u along the ring the way the tokens go, v out) to the board. */
const ground = (deg) => { const a = deg * RAD, c = cos(a), s = sin(a); return (u, v) => [(FAR + v) * s + u * c, -(FAR + v) * c + u * s]; };
/** Where each city's plate is: [x, z]. */
const plates = {};
for (const isle of ISLES) {
  const n = isle.cities.length, put = ground(isle.deg);
  isle.at = isle.cities.map((_, i) => put((i - (n - 1) / 2) * APART, n === 3 && i !== 1 ? 0.012 : -0.03));
  isle.cities.forEach((id, i) => (plates[id] = isle.at[i]));
}
/** How far a point of the sea is from an island's shore (below 0: on it). */
const shoreOf = (isle, i) => {
  const put = ground(isle.deg), n = isle.cities.length;
  // (round each plate, and where the trees stand between them)
  const c = [...isle.at.map(([x, z]) => [x, z, 0.178]), ...(n === 3 ? [-1, 1] : [0]).flatMap((k) => [-0.105, 0.09].map((v) => [...put(k * APART * 0.5, v), 0.095]))];
  return (x, z) => { let d = 9; for (const [cx, cz, r] of c) d = smin(d, hypot(x - cx, z - cz) - r, 0.09); return d + 0.008 * sin(atan2(x - put(0, 0)[0], z - put(0, 0)[1]) * 7 + i); };
};
const BANK = (x, z) => smin(hypot(x, z * 1.08) - 0.25, smin(hypot(x + 0.22, z + 0.06) - 0.12, hypot(x - 0.23, z + 0.04) - 0.115, 0.05), 0.12) + 0.008 * sin(atan2(x, z) * 6);
const shores = [BANK, ...ISLES.map(shoreOf)];

// ---------------------------------------------------------------- what stands there

const at = (f, x, y, z, k = 1, a = 0) => { const c = cos(a), s = sin(a); return (X, Y, Z) => { const u = (X - x) / k, v = (Y - y) / k, w = (Z - z) / k; return f(u * c - w * s, v, u * s + w * c) * k; }; };
/** The ground of an island: a beach coming up out of the sea, and the green (or the desert) on it. */
const beach = (d) => (x, y, z) => { const q = d(x, z), t = clamp(-q / 0.075, 0, 1); return smax((y - 0.05 * t * (2 - t)) * 0.8, smax(q, -0.04 - y, 0.01), 0.012); };
const TOP = 0.082;
const green = (d) => (x, y, z) => smax(d(x, z) + 0.034, smax(y - TOP, -0.02 - y, 0.01), 0.026);
const palm = (h, lean) => [
  lock([[0, 0, 0], [lean * 0.25, h * 0.4, 0], [lean * 0.7, h * 0.8, 0], [lean, h, 0]], [0.021, 0.017, 0.014, 0.013], [0.021, 0.017, 0.014, 0.013], [9, 0, 0]),
  uni(0.006, sphere(lean, h, 0, 0.018), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 2 * PI + 0.4, c = cos(a), s = sin(a), r = 0.15; return lock([[lean, h, 0], [lean + c * r * 0.5, h + 0.045, s * r * 0.5], [lean + c * r * 0.95, h + 0.005, s * r * 0.95], [lean + c * r * 1.15, h - 0.065, s * r * 1.15]], [0.016, 0.036, 0.032, 0.006], [0.013, 0.014, 0.012, 0.005], [lean, h - 0.6, 0], 0.4, 14); })),
];
const treeOf = (kind, n) => {
  if (kind === "palm") { const [trunk, leaves] = palm(0.22 + 0.06 * rnd(n), 0.075 * (rnd(n + 3) > 0.5 ? 1 : -1)); return { trunk, leaves, col: "#1fa858" }; }
  if (kind === "pine") return { trunk: col(0.015, -0.03, 0.06, 0.004), leaves: uni(0.012, cone([0, 0.045, 0], [0, 0.13, 0], 0.07, 0.012), cone([0, 0.1, 0], [0, 0.18, 0], 0.056, 0.01), cone([0, 0.15, 0], [0, 0.225, 0], 0.04, 0.006)), col: "#1f8d4e" };
  if (kind === "blossom") return { trunk: col(0.015, -0.03, 0.08, 0.004), leaves: uni(0.02, sphere(0, 0.13, 0, 0.066), sphere(0.045, 0.115, 0.02, 0.048), sphere(-0.04, 0.12, -0.015, 0.05), sphere(0.005, 0.17, -0.01, 0.045)), col: "#ff8ab5" };
  return { trunk: col(0.015, -0.03, 0.08, 0.004), leaves: uni(0.02, sphere(0, 0.13, 0, 0.068), sphere(0.04, 0.11, 0.02, 0.046)), col: "#2f9f4c" };
};
/** A ring lying flat, drawn round (R: its radius, at height y; its rim is `w` wide and `h` high to each side). */
function hoop(color, R, y, w, h, n, m, o) {
  const P = [], N = [], I = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
    // (only the part that shows: from its outer foot over the top to its inner one)
    const a = (i / n) * 2 * PI, b = -0.5 + (k / (m - 1)) * (PI + 1), c = cos(b), s = sin(b), l = hypot(c / w, s / h);
    P.push((R + w * c) * sin(a), y + h * s, (R + w * c) * cos(a));
    N.push((c / w / l) * sin(a), s / h / l, (c / w / l) * cos(a));
    if (k < m - 1) { const p = i * m + k, q = ((i + 1) % n) * m + k; I.push(p, q, q + 1, p, q + 1, p + 1); }
  }
  return { ...part(color, ring(0, y, 0, R, w, 1, 1, h / w), null, 0, o), mesh: { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) } };
}
function land() {
  const parts = [];
  const grove = (trees, col) => {
    const box = (r, y0, y1) => { const xs = trees.map((t) => t.x), zs = trees.map((t) => t.z); return [min(...xs) - r, y0, min(...zs) - r, max(...xs) + r, y1, max(...zs) + r]; };
    parts.push(part("#a9704a", uni(0, ...trees.map((t) => at(t.trunk, t.x, t.y, t.z, t.k, t.a))), box(0.14, 0.02, 0.42), 0.0115, { rough: 0.6, err: 0.0028 }));
    parts.push(part(col, uni(0, ...trees.map((t) => at(t.leaves, t.x, t.y, t.z, t.k, t.a))), box(0.25, 0.05, 0.5), 0.0145, { rough: 0.42, err: 0.0042 }));
  };
  ISLES.forEach((isle, i) => {
    const d = shores[i + 1], put = ground(isle.deg), xs = isle.at.map((p) => p[0]), zs = isle.at.map((p) => p[1]);
    const b = (y0, y1, m = 0.25) => [min(...xs) - m, y0, min(...zs) - m, max(...xs) + m, y1, max(...zs) + m];
    parts.push(part("#ffe6b4", beach(d), b(-0.05, 0.075), 0.0175, { rough: 0.6, err: 0.0036 }));
    parts.push(part(isle.grass, green(d), b(-0.03, 0.105), 0.016, { rough: 0.5, err: 0.003 }));
    const three = isle.cities.length === 3;
    // (between the plates, out of the landmarks' way whichever side they're seen from)
    const spots = three ? [[-0.5, -0.128], [0.5, -0.132], [i % 2 ? -0.5 : 0.5, 0.118]] : [[0, -0.135], [0, 0.112]];
    grove(spots.map(([u, v], k) => { const t = treeOf(isle.tree, i * 1.7 + k), [x, z] = put(u * APART, v); return { ...t, x, z, y: TOP - 0.012, k: (isle.tree === "palm" ? 0.5 : 0.56) + 0.16 * rnd(i * 5 + k * 7), a: i + k * 2 }; }), treeOf(isle.tree, 1).col);
    // (a few rocks in the shallows)
    const rocks = [[-1.75, 0.09, 0.03], [-1.62, 0.135, 0.021], [1.72, -0.1, 0.027]].map(([u, v, r]) => { const k = three ? 1 : 0.62, [x, z] = put(u * APART * k, v); return ell(x, 0.004, z, r, r * 0.86, r * 0.92); });
    parts.push(part("#c3bdd6", uni(0.01, ...rocks), b(-0.03, 0.05, 0.42), 0.0125, { rough: 0.5, err: 0.003 }));
  });
  // the bank's own island, in the middle
  const B = [-0.42, -0.05, -0.36, 0.42, 0.1, 0.36];
  parts.push(part("#ffe6b4", beach(BANK), B, 0.0175, { rough: 0.6, err: 0.0036 }));
  parts.push(part("#58c052", green(BANK), B, 0.016, { rough: 0.5, err: 0.003 }));
  // the tray it all lies in: a pale lip with a line of gold
  const R = SEA + 0.03;
  parts.push(hoop("#fff3dc", R, -0.012, 0.062, 0.053, 160, 9, { rough: 0.28 }), hoop("#f2bd4e", R - 0.052, 0.022, 0.015, 0.015, 160, 6, { rough: 0.26, metal: 0.55 }));
  return parts;
}
/** The bank's palms: on a joint of their own, always behind its chest as the viewer sees it. */
function palms() {
  const T = [[-0.215, -0.09, 1.16, 0], [0.225, -0.075, 0.98, 2.6], [-0.08, -0.205, 0.8, 1.2]].map(([x, z, k, a], i) => ({ ...treeOf("palm", 40 + i), x, z, k, a }));
  return [
    part("#a9704a", uni(0, ...T.map((t) => at(t.trunk, t.x, 0, t.z, t.k, t.a))), [-0.4, -0.05, -0.4, 0.45, 0.4, 0.12], 0.0115, { rough: 0.6 }),
    part("#1fa858", uni(0, ...T.map((t) => at(t.leaves, t.x, 0, t.z, t.k, t.a))), [-0.5, 0.02, -0.5, 0.55, 0.48, 0.2], 0.0145, { err: 0.0038 }),
  ];
}
// the bank: a treasure chest full of gold, and its lid (a joint of its own, at its hinge)
const CH = { w: 0.172, d: 0.115, h: 0.112 };
function chest() {
  const { w, d, h } = CH;
  const body = cut(box(0, h / 2, 0, w, h / 2, d, 0.02), box(0, h, 0, w - 0.02, 0.05, d - 0.02, 0.01), 0.008);
  const coins = [];
  for (let i = 0; i < 40; i++) { const u = rnd(i) * 2 - 1, v = rnd(i + 50) * 2 - 1, q = 1 - 0.55 * (u * u + v * v), o = [u * (w - 0.048), h - 0.012 + 0.052 * max(0, q), v * (d - 0.045)]; coins.push(turn(at((x, y, z) => smax(hypot(x, y) - 0.029, abs(z) - 0.008, 0.004), ...o), o, "x", 50 + 70 * rnd(i + 9))); }
  const b = [-0.2, -0.02, -0.15, 0.2, 0.23, 0.15];
  const band = (x0) => inter(off(box(0, h / 2, 0, w, h / 2, d, 0.02), 0.006), (x) => abs(x - x0) - 0.02, 0.004);
  return [
    part("#b45f33", body, b, 0.0105),
    part("#f7bd3a", uni(0, band(-0.12), band(0.12), box(0, h - 0.024, d + 0.004, 0.03, 0.03, 0.01, 0.006), uni(0, ...coins)), b, 0.0095, { rough: 0.24, metal: 0.5, err: 0.0034 }),
    part("#ff5c7c", uni(0, ell(0.05, h + 0.052, 0.03, 0.026, 0.022, 0.024), ell(-0.085, h + 0.034, 0.045, 0.02, 0.018, 0.019)), b, 0.0095, { rough: 0.12 }),
    part("#4fc3ff", uni(0, ell(-0.025, h + 0.058, 0.01, 0.022, 0.02, 0.021), ell(0.1, h + 0.026, 0.05, 0.018, 0.017, 0.018)), b, 0.0095, { rough: 0.12 }),
  ];
}
function lid() {
  // (its hinge at 0, shut: it lies forward over the chest)
  const { w, d } = CH;
  const f = (x, y, z) => smax(hypot(y, z - d) - d, smax(-y, abs(x) - w, 0.01), 0.012), g = (x, y, z) => smax(hypot(y, z - d) - d + 0.02, abs(x) - w + 0.02, 0.01);
  const b = [-0.2, -0.02, -0.02, 0.2, 0.14, 0.26];
  const band = (x0) => inter(off(f, 0.006), (x) => abs(x - x0) - 0.02, 0.004);
  return [part("#b45f33", cut(f, g, 0.008), b, 0.0105), part("#f7bd3a", uni(0, band(-0.12), band(0.12)), b, 0.0095, { rough: 0.24, metal: 0.5 })];
}
const PUFFS = [[0, -0.01, 0, 0.115], [0.145, -0.03, 0.01, 0.095], [-0.145, -0.03, 0, 0.1], [0.07, 0.07, -0.01, 0.1], [-0.065, 0.055, 0.015, 0.085], [0.245, -0.055, 0, 0.066], [-0.245, -0.052, 0.01, 0.07]];
const cloud = (n) => [part("#ffffff", (x, y, z) => smax(uni(0.022, ...PUFFS.slice(0, n).map(([a, b, c, r]) => ell(a, b, c, r, r * 0.92, r * 0.86)))(x, y, z), -0.085 - y, 0.03), [-0.36, -0.13, -0.16, 0.36, 0.2, 0.16], 0.021, { rough: 0.75, err: 0.0036 })];
const sail = (y1, dir, w, z0) => (x, y, z) => { const u = clamp((y - 0.05) / (y1 - 0.05), 0, 1), X = x * dir; return smax(smax(abs(z - z0 * sin(u * PI)) - 0.0078, smax(0.045 - y, y - y1, 0.006), 0.004), smax(0.008 - X, X - w * (1 - u) - 0.012, 0.006), 0.006); };
const boat = (hull, a, b) => [
  part(hull, cut(ell(0, 0.02, 0, 0.14, 0.055, 0.06), (x, y) => 0.03 - y, 0.006), [-0.18, -0.06, -0.09, 0.18, 0.06, 0.09], 0.0115, { rough: 0.3 }),
  part("#fff3dc", uni(0, box(0, 0.03, 0, 0.115, 0.006, 0.046, 0.004), sail(0.25, 1, 0.115, 0.03)), [-0.14, 0, -0.08, 0.16, 0.27, 0.08], 0.0095),
  part(a, sail(0.205, -1, 0.085, 0.024), [-0.13, 0.02, -0.08, 0.02, 0.23, 0.08], 0.0092),
  part(b, (x, y, z) => smax(sail(0.25, 1, 0.115, 0.03)(x, y, z) - 0.002, abs(y - 0.115) - 0.018, 0.002), [-0.02, 0.08, -0.06, 0.16, 0.15, 0.08], 0.0088),
  part("#8a5a35", col(0.0078, 0.02, 0.265, 0.003), [-0.02, 0, -0.02, 0.02, 0.28, 0.02], 0.0075, { rough: 0.6 }),
];
function balloon() {
  const bag = (x, y, z) => { const t = clamp((0.3 - y) / 0.26, 0, 1), r = 0.17 * (1 - 0.62 * t ** 1.7), q = hypot(x, z); return y > 0.3 ? hypot(q, (y - 0.3) * 1.02) - 0.17 : smax(q - r, 0.04 - y, 0.01) * 0.86; };
  const stripe = (x, y, z) => smax(bag(x, y, z) - 0.0035, (0.72 - abs(sin(atan2(x, z) * 4))) * 0.08, 0.004);
  const b = [-0.2, 0, -0.2, 0.2, 0.5, 0.2];
  return [
    part("#ff6b5e", bag, b, 0.0145, { rough: 0.35, err: 0.003 }),
    part("#fff3dc", stripe, b, 0.0125, { rough: 0.35, err: 0.003 }),
    part("#a9713f", uni(0, box(0, -0.075, 0, 0.036, 0.028, 0.036, 0.008), ...[-1, 1].flatMap((s) => [-1, 1].map((c) => cone([s * 0.03, -0.06, c * 0.03], [s * 0.05, 0.05, c * 0.05], 0.0062, 0.0062)))), [-0.08, -0.12, -0.08, 0.08, 0.07, 0.08], 0.0085, { rough: 0.6, err: 0.002 }),
    part("#ffd257", ell(0, 0.012, 0, 0.018, 0.028, 0.018), [-0.03, -0.03, -0.03, 0.03, 0.05, 0.03], 0.0085, { glow: 1 }),
  ];
}
/** A city's plate: cream while it's for sale, its owner's colour once it's bought (`own`). */
const plate = () => {
  // (turned round, not netted: its edge is seen)
  const n = 36, R = [[0, 0.02, 0, 1], [PLATE - 0.01, 0.02, 0, 1], [PLATE - 0.003, 0.017, 0.7, 0.7], [PLATE, 0.01, 1, 0], [PLATE, -0.03, 1, 0]], P = [], N = [], I = [];
  R.forEach(([r, y, a, b], k) => { for (let i = 0; i < n; i++) { const t = (i / n) * 2 * PI; P.push(r * sin(t), y, r * cos(t)); N.push(a * sin(t), b, a * cos(t)); if (k) { const p = (k - 1) * n + i, q = (k - 1) * n + ((i + 1) % n); if (k > 1) I.push(p, p + n, q); I.push(q, p + n, q + n); } } });
  return [{ ...part("#fff6e4", col(PLATE, -0.03, 0.02, 0.009), null, 0, { rough: 0.3, own: true }), mesh: { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) } }];
};
/** Its owner's flag, its foot at 0. */
const flag = () => [
  part("#fff3dc", uni(0.002, cone([0, 0, 0], [0, 0.38, 0], 0.0068, 0.0055)), [-0.015, -0.01, -0.015, 0.015, 0.39, 0.015], 0.0068, { err: 0.0016 }),
  part("#f7bd3a", sphere(0, 0.388, 0, 0.0135), [-0.02, 0.365, -0.02, 0.02, 0.41, 0.02], 0.0078, { rough: 0.24, metal: 0.55 }),
  part("#ff8a6b", (x, y, z) => { const u = clamp(x / 0.155, 0, 1), w = 0.012 * sin(u * 5.2) * u, h = 0.052 * (1 - 0.16 * u); return smax((abs(y - 0.318 - 0.006 * sin(u * 4)) - h) * 0.95, smax(abs(z - w) - 0.0056, smax(-x, x - 0.155 + 0.03 * (1 - abs(y - 0.318) / 0.052), 0.005), 0.004), 0.005); }, [-0.015, 0.25, -0.03, 0.17, 0.39, 0.03], 0.0088, { rough: 0.36, err: 0.002, own: true }),
];

// ---------------------------------------------------------------- all of it, in one mesh

/** Everything with a joint of its own, in the order the game counts them (world3d/isles.ts JOINTS). */
const ids = Object.keys(plates);
const only = process.env.ONLY?.split(",");
const THINGS = [
  ["land", land],
  ["chest", chest], ["lid", lid], ["palms", palms],
  ["boatA", () => boat("#ef4b3f", "#ffb23e", "#ef4b3f")], ["boatB", () => boat("#2f7fe0", "#5cc9f0", "#2f7fe0")],
  ["balloon", balloon],
  ...[7, 5, 7, 5].map((n, i) => [`cloud${i}`, () => cloud(n)]),
  ["plane", plane],
  ...ids.map((id) => [`plate-${id}`, plate]),
  ...ids.map((id) => [`flag-${id}`, flag]),
  // (from here on, what stands on the ring too: its four airliners, parked, and the landmarks)
  ...[0, 1, 2, 3].map((n) => [`park${n}`, plane]),
  ...ids.map((id) => [`mark-${id}`, MARKS[id]]),
];
await MeshoptEncoder.ready;
const V = [], N = [], C = [], M = [], J = [], W = [], I = [];
const runs = {};
const made = new Map();
let sum = {};
THINGS.forEach(([name, make], joint) => {
  const kind = name.split("-")[0];
  if (only && kind !== "mark" && name !== "land") return;
  if (only && kind === "mark" && !only.includes(name.slice(5))) return;
  if (only && name === "land") return;
  // (the plates, and the flags, are all the same one)
  const key = kind === "mark" ? name : kind.startsWith("park") ? "plane" : kind;
  if (!made.has(key)) {
    const t = performance.now(), parts = make(), whole = uni(0, ...parts.map((p) => p.f));
    const g = { V: [], N: [], C: [], M: [], I: [] }, big = kind === "mark" ? SIZE[name.slice(5)] : 1;
    const said = [];
    for (const p of parts) {
      const m = p.mesh ?? slim(net(p.f, p.b, p.h), p.err * SMOOTH, 0.1), A = openness(m, whole), base = g.V.length / 3;
      const rgb = [1, 3, 5].map((i) => parseInt(p.color.slice(i, i + 2), 16));
      for (let v = 0; v < m.P.length / 3; v++) {
        g.V.push(m.P[v * 3] * big, m.P[v * 3 + 1] * big, m.P[v * 3 + 2] * big);
        g.N.push(m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]);
        g.C.push(...rgb, Math.round(A[v] * 255));
        g.M.push(Math.round(p.rough * 255), Math.round(p.metal * 255), p.own ? 255 : 0, Math.round(p.glow * 255));
      }
      for (const i of m.I) g.I.push(i + base);
      said.push(m.I.length / 3);
    }
    // (its own triangles and points in the order the graphics card likes best, one thing after another)
    const idx = new Uint32Array(g.I), [map, count] = MeshoptEncoder.reorderMesh(idx, true, true);
    const sort = (src, size) => { const o = new Array(count * size); for (let v = 0; v < src.length / size; v++) if (map[v] < count) for (let c = 0; c < size; c++) o[map[v] * size + c] = src[v * size + c]; return o; };
    made.set(key, { V: sort(g.V, 3), N: sort(g.N, 3), C: sort(g.C, 4), M: sort(g.M, 4), I: [...idx], n: count });
    if (kind === "mark" || only || process.env.SAY) console.log(name.padEnd(18), String(idx.length / 3).padStart(5), "triangles", said.join(" "), Math.round(performance.now() - t), "ms");
  }
  const g = made.get(key), base = V.length / 3;
  for (const [to, from] of [[V, g.V], [N, g.N], [C, g.C], [M, g.M]]) for (const v of from) to.push(v);
  for (let v = 0; v < g.n; v++) { J.push(joint, 0, 0, 0); W.push(255, 0, 0, 0); }
  (runs[kind] ??= [I.length, 0])[1] += g.I.length;
  for (const i of g.I) I.push(i + base);
  sum[kind] = (sum[kind] ?? 0) + g.I.length / 3;
});
// the sea's chart: how far each point is from the nearest shore, and whose shore it is
const G = 128, chart = new Uint8Array(G * G * 4);
for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
  const x = ((i + 0.5) / G) * 2 * SEA - SEA, z = ((j + 0.5) / G) * 2 * SEA - SEA;
  let best = 9, who = 0;
  shores.forEach((f, k) => { const d = f(x, z); if (d < best) { best = d; who = k; } });
  chart.set([Math.round(clamp(best / 0.5, 0, 1) * 255), who * 28, 0, 255], (j * G + i) * 4);
}
const p = packMesh({ P: V, N, C, M, J, W, I }, true);
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const head = {
  v: p.v, i: p.i, top: 1, joints: THINGS.map((t) => t[0]), runs, chart: G, sea: SEA, ground: r4(TOP), hinge: [0, CH.h, -CH.d],
  plates: Object.fromEntries(ids.map((id) => [id, plates[id].map(r4)])),
  isles: ISLES.map((i) => ({ cities: i.cities, at: ground(i.deg)(0, 0).map(r4) })),
};
const buf = file(head, { ...p.rows, sea: MeshoptEncoder.encodeVertexBuffer(chart, G * G, 4) });
writeFileSync(OUT, buf);
console.log(p.i / 3, "triangles,", p.v, "points,", Math.round(buf.length / 1024), "KB", JSON.stringify(sum));
