// Two solid bodies can't be in the same place, and neither can a hand and a hip. The moves say where the
// wrists and feet should go; this finds the nearest way to do it without an arm going through the chest,
// the head, a leg or the other arm: first the elbow turns aside, then the hand moves out, then the wrist
// bends along what it touches. Palms that clap meet exactly, a hand laid on a hip lies on it. It starts
// from the pose afresh every frame and does the same sums each time, so the same moment always looks the
// same and nothing jumps. Plain numbers, no page (tests/touch.test.ts goes over every move with it).

/** A body's limbs and trunk as capsules: ax, ay, az, bx, by, bz, their two radii. */
export const CAP = 8;

/** The shape of who's dancing (m). */
export interface Build {
  upper: number;
  fore: number;
  thigh: number;
  shin: number;
  /** the arms' and legs' thickness, clothes and all, from the top to the end */
  armR: readonly [shoulder: number, elbow: number, wrist: number];
  legR: readonly [hip: number, knee: number, ankle: number];
  /** half the palm's thickness, and how big the hand is (1: a teacher's) */
  palm: number;
  hand: number;
  /** half a shoe's width */
  shoe: number;
}

const EPS = 1e-9;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** what `field` and `near` found: how far, and which way out */
export const out = { d: 0, x: 0, y: 0, z: 0 };

function one(c: Float64Array, o: number, px: number, py: number, pz: number): number {
  const ax = c[o]!, ay = c[o + 1]!, az = c[o + 2]!;
  const dx = c[o + 3]! - ax, dy = c[o + 4]! - ay, dz = c[o + 5]! - az;
  const l = dx * dx + dy * dy + dz * dz;
  const t = l > EPS ? clamp(((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l, 0, 1) : 0;
  const qx = px - ax - dx * t, qy = py - ay - dy * t, qz = pz - az - dz * t;
  const q = Math.sqrt(qx * qx + qy * qy + qz * qz);
  const k = q > 1e-6 ? 1 / q : 0;
  out.x = qx * k;
  out.y = qy * k;
  out.z = qz * k;
  return q - (c[o + 6]! + (c[o + 7]! - c[o + 6]!) * t);
}

/** How far a point is from these capsules melted together (soft over `tau`), and which way out. */
export function field(c: Float64Array, n: number, px: number, py: number, pz: number, tau = 0.012): number {
  let best = 1e9;
  for (let i = 0; i < n; i++) {
    const d = one(c, i * CAP, px, py, pz);
    dist[i] = d;
    dirs[i * 3] = out.x;
    dirs[i * 3 + 1] = out.y;
    dirs[i * 3 + 2] = out.z;
    if (d < best) best = d;
  }
  let sum = 0, x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.exp((best - dist[i]!) / tau);
    if (w < 1e-3) continue;
    sum += w;
    x += dirs[i * 3]! * w;
    y += dirs[i * 3 + 1]! * w;
    z += dirs[i * 3 + 2]! * w;
  }
  const l = Math.sqrt(x * x + y * y + z * z);
  out.x = l > 1e-6 ? x / l : 0;
  out.y = l > 1e-6 ? y / l : 0;
  out.z = l > 1e-6 ? z / l : 1;
  out.d = best - tau * Math.log(sum);
  return out.d;
}
const dist = new Float64Array(32);
const dirs = new Float64Array(96);

/** The closest two points of two capsules: how far apart their skins are; the way from b to a, and where along each. */
export const pair = { d: 0, x: 0, y: 0, z: 0, s: 0, t: 0, gap: 0 };
export function between(a: Float64Array, i: number, b: Float64Array, j: number): number {
  const ax = a[i]!, ay = a[i + 1]!, az = a[i + 2]!;
  const ux = a[i + 3]! - ax, uy = a[i + 4]! - ay, uz = a[i + 5]! - az;
  const bx = b[j]!, by = b[j + 1]!, bz = b[j + 2]!;
  const vx = b[j + 3]! - bx, vy = b[j + 4]! - by, vz = b[j + 5]! - bz;
  const wx = ax - bx, wy = ay - by, wz = az - bz;
  const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz;
  const uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz;
  const den = uu * vv - uv * uv;
  let s = den > 1e-10 ? clamp((uv * vw - vv * uw) / den, 0, 1) : 0.5;
  const t = vv > EPS ? clamp((uv * s + vw) / vv, 0, 1) : 0;
  s = uu > EPS ? clamp((uv * t - uw) / uu, 0, 1) : 0;
  const x = wx + ux * s - vx * t, y = wy + uy * s - vy * t, z = wz + uz * s - vz * t;
  const q = Math.sqrt(x * x + y * y + z * z);
  pair.gap = q;
  pair.x = x;
  pair.y = y;
  pair.z = z;
  pair.s = s;
  pair.t = t;
  pair.d = q - (a[i + 6]! + (a[i + 7]! - a[i + 6]!) * s) - (b[j + 6]! + (b[j + 7]! - b[j + 6]!) * t);
  return pair.d;
}

/** One arm: what's asked of it, and what it does. Points in the body's own space. */
export class Arm {
  // asked
  sx = 0; sy = 0; sz = 0;
  /** the wrist, the elbow's way, the palm's, and the fingers' (with how much they mind) */
  tx = 0; ty = 0; tz = 0;
  ex = 0; ey = 0; ez = 0;
  nx = 0; ny = 0; nz = 0;
  fx = 0; fy = 0; fz = 0; fk = 0;
  /** the hand's own points to keep out (x, y, z, how thick), in its frame */
  hand: Float64Array = new Float64Array(0);
  points = 0;
  // done: the wrist, the elbow, and the hand's frame
  wx = 0; wy = 0; wz = 0;
  cx = 0; cy = 0; cz = 0;
  readonly X = new Float64Array(3);
  readonly Y = new Float64Array(3);
  readonly Z = new Float64Array(3);
  /** the way the palm would look if nothing were in its way */
  readonly P = new Float64Array(3);
  /** how far the elbow has turned aside, and how the wrist has bent (a turn about an axis) */
  swing = 0;
  bx = 0; by = 0; bz = 0;
  /** palms together lean on each other: a small turn of its own */
  lx = 0; ly = 0; lz = 0;
  /** upper arm, forearm, then the palm's two sides, as capsules */
  readonly caps = new Float64Array(CAP * 5);
  // which way the elbow goes as it turns
  gx = 0; gy = 0; gz = 0;

  constructor(readonly side: 1 | -1) {}
}

/** The elbow, the hand's frame and the capsules for where the wrist is now. */
function place(a: Arm, b: Build) {
  let dx = a.wx - a.sx, dy = a.wy - a.sy, dz = a.wz - a.sz;
  let d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  const most = b.upper + b.fore - 0.004;
  const least = 0.150;
  const want = clamp(d, least, most);
  dx /= d;
  dy /= d;
  dz /= d;
  d = want;
  a.wx = a.sx + dx * d;
  a.wy = a.sy + dy * d;
  a.wz = a.sz + dz * d;
  const cos = clamp((b.upper * b.upper + d * d - b.fore * b.fore) / (2 * b.upper * d), -1, 1);
  const sin = Math.sqrt(1 - cos * cos);
  // the elbow's way, square to the arm
  const k = a.ex * dx + a.ey * dy + a.ez * dz;
  let nx = a.ex - dx * k, ny = a.ey - dy * k, nz = a.ez - dz * k;
  let l = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (l < 1e-5) {
    nx = -dx * dz;
    ny = -dy * dz;
    nz = 1 - dz * dz;
    l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  }
  nx /= l;
  ny /= l;
  nz /= l;
  const mx = dy * nz - dz * ny, my = dz * nx - dx * nz, mz = dx * ny - dy * nx;
  const c = Math.cos(a.swing), s = Math.sin(a.swing);
  const h = b.upper * sin;
  a.cx = a.sx + dx * b.upper * cos + (nx * c + mx * s) * h;
  a.cy = a.sy + dy * b.upper * cos + (ny * c + my * s) * h;
  a.cz = a.sz + dz * b.upper * cos + (nz * c + mz * s) * h;
  a.gx = (mx * c - nx * s) * h;
  a.gy = (my * c - ny * s) * h;
  a.gz = (mz * c - nz * s) * h;
  // ---- the hand: along the forearm, or as far as a wrist bends towards where the fingers should point
  let ux = a.wx - a.cx, uy = a.wy - a.cy, uz = a.wz - a.cz;
  l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
  ux /= l;
  uy /= l;
  uz /= l;
  if (a.fk > 0) {
    const cosA = clamp(ux * a.fx + uy * a.fy + uz * a.fz, -1, 1);
    const ang = Math.acos(cosA);
    const go = Math.min(ang, 1.25) * a.fk;
    const sa = Math.sin(ang);
    if (sa > 1e-4) {
      const p = Math.sin(ang - go) / sa, q = Math.sin(go) / sa;
      ux = ux * p + a.fx * q;
      uy = uy * p + a.fy * q;
      uz = uz * p + a.fz * q;
    }
  }
  const Y = a.Y, X = a.X, Z = a.Z;
  Y[0] = -ux;
  Y[1] = -uy;
  Y[2] = -uz;
  const kn = -(a.nx * ux + a.ny * uy + a.nz * uz);
  Z[0] = a.nx - Y[0] * kn;
  Z[1] = a.ny - Y[1] * kn;
  Z[2] = a.nz - Y[2] * kn;
  l = Math.sqrt(Z[0] * Z[0] + Z[1] * Z[1] + Z[2] * Z[2]);
  if (l < 1e-4) {
    Z[0] = -Y[0] * Y[2];
    Z[1] = -Y[1] * Y[2];
    Z[2] = 1 - Y[2] * Y[2];
    l = Math.sqrt(Z[0] * Z[0] + Z[1] * Z[1] + Z[2] * Z[2]) || 1;
  }
  Z[0] /= l;
  Z[1] /= l;
  Z[2] /= l;
  a.P[0] = Z[0];
  a.P[1] = Z[1];
  a.P[2] = Z[2];
  const ang = Math.sqrt(a.bx * a.bx + a.by * a.by + a.bz * a.bz);
  if (ang > 1e-5) {
    turnBy(Y, a.bx / ang, a.by / ang, a.bz / ang, ang);
    turnBy(Z, a.bx / ang, a.by / ang, a.bz / ang, ang);
  }
  const lean = Math.sqrt(a.lx * a.lx + a.ly * a.ly + a.lz * a.lz);
  if (lean > 1e-5) {
    turnBy(Y, a.lx / lean, a.ly / lean, a.lz / lean, lean);
    turnBy(Z, a.lx / lean, a.ly / lean, a.lz / lean, lean);
  }
  X[0] = Y[1] * Z[2] - Y[2] * Z[1];
  X[1] = Y[2] * Z[0] - Y[0] * Z[2];
  X[2] = Y[0] * Z[1] - Y[1] * Z[0];
  const C = a.caps;
  cap(C, 0, a.sx, a.sy, a.sz, a.cx, a.cy, a.cz, b.armR[0], b.armR[1]);
  cap(C, CAP, a.cx, a.cy, a.cz, a.wx, a.wy, a.wz, b.armR[1], b.armR[2]);
  for (let k = 0; k < 2; k++) {
    const x = (k ? -0.026 : 0.022) * b.hand, y = -0.092 * b.hand;
    cap(C, CAP * (2 + k), a.wx + X[0]! * x * 0.4, a.wy + X[1]! * x * 0.4, a.wz + X[2]! * x * 0.4, a.wx + X[0]! * x + Y[0]! * y, a.wy + X[1]! * x + Y[1]! * y, a.wz + X[2]! * x + Y[2]! * y, 0.0190 * b.hand, b.palm + 0.002);
  }
  // the fingers, as one: from the knuckles to their middle tip
  const H = a.hand;
  if (a.points > 3) {
    const o = 3 * 4;
    const kn2 = -0.095 * b.hand;
    const kx = a.wx + Y[0]! * kn2, ky = a.wy + Y[1]! * kn2, kz = a.wz + Y[2]! * kn2;
    cap(C, CAP * 4, kx, ky, kz, a.wx + X[0]! * H[o]! + Y[0]! * H[o + 1]! + Z[0]! * H[o + 2]!, a.wy + X[1]! * H[o]! + Y[1]! * H[o + 1]! + Z[1]! * H[o + 2]!, a.wz + X[2]! * H[o]! + Y[2]! * H[o + 1]! + Z[2]! * H[o + 2]!, b.palm + 0.004, H[o + 3]! + 0.0045);
  } else cap(C, CAP * 4, a.wx, a.wy, a.wz, a.wx, a.wy, a.wz, 0.01, 0.01);
}

function cap(C: Float64Array, o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number) {
  C[o] = ax;
  C[o + 1] = ay;
  C[o + 2] = az;
  C[o + 3] = bx;
  C[o + 4] = by;
  C[o + 5] = bz;
  C[o + 6] = ra;
  C[o + 7] = rb;
}
export const putCap = cap;

function turnBy(v: Float64Array, x: number, y: number, z: number, a: number) {
  const c = Math.cos(a), s = Math.sin(a), k = (v[0]! * x + v[1]! * y + v[2]! * z) * (1 - c);
  const px = v[0]! * c + (y * v[2]! - z * v[1]!) * s + x * k;
  const py = v[1]! * c + (z * v[0]! - x * v[2]!) * s + y * k;
  const pz = v[2]! * c + (x * v[1]! - y * v[0]!) * s + z * k;
  v[0] = px;
  v[1] = py;
  v[2] = pz;
}

/** What an arm mustn't go through: the trunk (soft all round), the head, the legs. */
export interface World {
  trunk: Float64Array;
  trunkN: number;
  head: Float64Array;
  headN: number;
  legs: Float64Array;
  legsN: number;
  /** forward, as the chest sees it */
  front: readonly [number, number, number];
  /** a head too big to reach over: an arm that would be deep inside it goes up beside it, on its own side (0 to 1) */
  beside?: number;
}

/** how much of a sleeve can be pressed in (cloth, and an arm against the ribs) */
const PRESS_UPPER = 0.024;
const PRESS_FORE = 0.007;

// what this round's corrections add up to, for one arm
const step = { x: 0, y: 0, z: 0, s: 0, bx: 0, by: 0, bz: 0 };

/** Push a point of the arm out by (x, y, z). share: how much of the wrist's move it feels; elbow: how much of the elbow's turn; r: from the wrist, if it's the hand's. */
function push(a: Arm, x: number, y: number, z: number, share: number, elbow: number, hand: boolean, rx = 0, ry = 0, rz = 0) {
  if (elbow > 0) {
    // the elbow's turn, as far as it helps
    const gx = a.gx * elbow, gy = a.gy * elbow, gz = a.gz * elbow;
    const g = gx * gx + gy * gy + gz * gz;
    const k = clamp((x * gx + y * gy + z * gz) / (g + 0.0012), -0.5, 0.5);
    step.s += k;
    x -= gx * k;
    y -= gy * k;
    z -= gz * k;
  }
  if (hand) {
    // half by bending the wrist, the further from it the more
    const r2 = rx * rx + ry * ry + rz * rz;
    const w = 0.62 * smooth(0.03, 0.12, Math.sqrt(r2));
    const k = w / (r2 + 0.0008);
    step.bx += (ry * z - rz * y) * k;
    step.by += (rz * x - rx * z) * k;
    step.bz += (rx * y - ry * x) * k;
    x *= 1 - w;
    y *= 1 - w;
    z *= 1 - w;
  }
  const f = 1 / Math.max(0.5, share);
  step.x += x * f;
  step.y += y * f;
  step.z += z * f;
}

/** A point of the arm, with what this round has already done to it. */
const moved = { x: 0, y: 0, z: 0 };
function now(a: Arm, x: number, y: number, z: number, share: number, elbow: number, hand: boolean, rx = 0, ry = 0, rz = 0) {
  moved.x = x + step.x * share + a.gx * step.s * elbow;
  moved.y = y + step.y * share + a.gy * step.s * elbow;
  moved.z = z + step.z * share + a.gz * step.s * elbow;
  if (hand) {
    moved.x += step.by * rz - step.bz * ry;
    moved.y += step.bz * rx - step.bx * rz;
    moved.z += step.bx * ry - step.by * rx;
  }
}

function keepOut(a: Arm, w: World, r: number, bias: number) {
  // the trunk; the head; each leg: deeper than its skin, out it goes
  for (let k = 0; k < 3; k++) {
    const c = k === 0 ? w.trunk : k === 1 ? w.head : w.legs;
    const n = k === 0 ? w.trunkN : k === 1 ? w.headN : w.legsN;
    if (!n) continue;
    const d = field(c, n, moved.x, moved.y, moved.z) - r;
    if (d >= 0) continue;
    let { x, y, z } = out;
    if (bias > 0 && k === 0) {
      // (deep in the chest: out through the front rather than the back)
      const b = bias * smooth(0, 0.08, -d);
      x += w.front[0] * b;
      y += w.front[1] * b;
      z += w.front[2] * b;
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l;
      y /= l;
      z /= l;
    }
    if (k === 1 && w.beside) {
      const b = w.beside * smooth(0, 0.1, -d) * a.side;
      x += w.front[2] * b;
      z -= w.front[0] * b;
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l;
      y /= l;
      z /= l;
    }
    hit.x += -d * x;
    hit.y += -d * y;
    hit.z += -d * z;
    hit.n++;
  }
}
const hit = { x: 0, y: 0, z: 0, n: 0 };

const MAX_BEND = 1.15;
/** the most a wrist moves in one round (m): the arms feel their way out, they aren't thrown */
const MAX_STEP = 0.045;

/** Both arms, up to `rounds` times over: as soon as nothing is in anything's way, they're there. */
export function solveArms(R: Arm, L: Arm, w: World, b: Build, rounds: number) {
  for (const a of [R, L]) {
    a.wx = a.tx;
    a.wy = a.ty;
    a.wz = a.tz;
    a.swing = 0;
    a.bx = a.by = a.bz = a.lx = a.ly = a.lz = 0;
    place(a, b);
  }
  // who's in front when the arms cross: the wrist that's further forward in the pose
  const f = w.front;
  const order = (R.tx - L.tx) * f[0] + (R.ty - L.ty) * f[1] + (R.tz - L.tz) * f[2] + 0.02 >= 0 ? 1 : -1;
  for (let it = 0; it < rounds; it++) {
    let free = true;
    for (const a of [R, L]) {
      const o = a === R ? L : R;
      const sign = a === R ? order : -order;
      step.x = step.y = step.z = step.s = step.bx = step.by = step.bz = 0;
      body(a, w, b);
      arms(a, o, w, sign);
      if (!step.x && !step.y && !step.z && !step.s && !step.bx && !step.by && !step.bz) continue;
      free = false;
      a.swing = clamp(a.swing + clamp(step.s, -0.4, 0.4), -1.5, 1.5);
      const far = Math.sqrt(step.x * step.x + step.y * step.y + step.z * step.z);
      const most = far > MAX_STEP ? MAX_STEP / far : 1;
      a.wx += step.x * most;
      a.wy += step.y * most;
      a.wz += step.z * most;
      a.bx += step.bx;
      a.by += step.by;
      a.bz += step.bz;
      const l = Math.sqrt(a.bx * a.bx + a.by * a.by + a.bz * a.bz);
      if (l > MAX_BEND) {
        a.bx *= MAX_BEND / l;
        a.by *= MAX_BEND / l;
        a.bz *= MAX_BEND / l;
      }
      place(a, b);
    }
    if (palms(R, L, b)) free = false;
    if (free) break;
    place(R, b);
    place(L, b);
  }
}

/** one arm against the trunk, the head and the legs */
function body(a: Arm, w: World, b: Build) {
  // the upper arm's lower half and the elbow
  for (let k = 0; k < 2; k++) {
    const t = k ? 1 : 0.62;
    const x = a.sx + (a.cx - a.sx) * t, y = a.sy + (a.cy - a.sy) * t, z = a.sz + (a.cz - a.sz) * t;
    now(a, x, y, z, 0.5 * t, t, false);
    hit.x = hit.y = hit.z = hit.n = 0;
    keepOut(a, w, b.armR[0] + (b.armR[1] - b.armR[0]) * t - PRESS_UPPER, 0.2);
    if (hit.n) push(a, hit.x, hit.y, hit.z, 0.5 * t, t, false);
  }
  // along the forearm
  for (let k = 1; k <= 4; k++) {
    const t = k / 4;
    const x = a.cx + (a.wx - a.cx) * t, y = a.cy + (a.wy - a.cy) * t, z = a.cz + (a.wz - a.cz) * t;
    now(a, x, y, z, 0.5 + 0.5 * t, 1 - t, false);
    hit.x = hit.y = hit.z = hit.n = 0;
    keepOut(a, w, b.armR[1] + (b.armR[2] - b.armR[1]) * t - PRESS_FORE, 0.7);
    if (hit.n) push(a, hit.x, hit.y, hit.z, 0.5 + 0.5 * t, 1 - t, false);
  }
  // the hand
  const { X, Y, Z, hand: H } = a;
  for (let i = 0; i < a.points; i++) {
    const hx = H[i * 4]!, hy = H[i * 4 + 1]!, hz = H[i * 4 + 2]!;
    const rx = X[0]! * hx + Y[0]! * hy + Z[0]! * hz, ry = X[1]! * hx + Y[1]! * hy + Z[1]! * hz, rz = X[2]! * hx + Y[2]! * hy + Z[2]! * hz;
    now(a, a.wx + rx, a.wy + ry, a.wz + rz, 1, 0, true, rx, ry, rz);
    hit.x = hit.y = hit.z = hit.n = 0;
    keepOut(a, w, H[i * 4 + 3]!, 0.7);
    if (hit.n) push(a, hit.x, hit.y, hit.z, 1, 0, true, rx, ry, rz);
  }
}

/** one arm against the other: half of the way each */
function arms(a: Arm, o: Arm, w: World, sign: number) {
  const f = w.front;
  const P = a.P;
  const facing = -(P[0]! * o.P[0]! + P[1]! * o.P[1]! + P[2]! * o.P[2]!);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      // (upper arms never meet)
      if (i === 0 && j === 0) continue;
      // (hands whose palms face each other part the way the palms look, not one before the other)
      const palmed = i > 0 && j > 0 && i + j > 2 ? smooth(0.2, 0.6, facing) : 0;
      const tight = i < 2 && j < 2 ? 0.010 : 0.002;
      if (between(a.caps, i * CAP, o.caps, j * CAP) > 0.05) continue;
      const s = pair.s;
      const share = i === 0 ? 0.5 * s : i === 1 ? 0.5 + 0.5 * s : 1;
      const elbow = i === 0 ? s : i === 1 ? 1 - s : 0;
      const C = a.caps, c = i * CAP;
      const px = C[c]! + (C[c + 3]! - C[c]!) * s, py = C[c + 1]! + (C[c + 4]! - C[c + 1]!) * s, pz = C[c + 2]! + (C[c + 5]! - C[c + 2]!) * s;
      const rx = px - a.wx, ry = py - a.wy, rz = pz - a.wz;
      now(a, px, py, pz, share, elbow, i > 1, rx, ry, rz);
      // apart mostly the way they're apart already; one in front of the other when they cross
      let x = pair.x + (moved.x - px), y = pair.y + (moved.y - py), z = pair.z + (moved.z - pz);
      const need = pair.gap - pair.d - tight;
      const gap = Math.sqrt(x * x + y * y + z * z);
      if (gap >= need) continue;
      const cross = 0.75 * need * (i > 1 && j > 1 ? 0.6 : 1) * (1 - palmed);
      const away = need * palmed;
      x += f[0] * sign * cross - P[0]! * away;
      y += f[1] * sign * cross - P[1]! * away;
      z += f[2] * sign * cross - P[2]! * away;
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      const k = ((need - gap) * 0.55) / l;
      push(a, x * k, y * k, z * k, share, elbow, i > 1, rx, ry, rz);
    }
  }
}

/** Two palms that face each other and are nearly together meet, skin to skin, neither through the other: the wrists a little apart, the hands leaning on each other. */
function palms(R: Arm, L: Arm, b: Build): boolean {
  const leant = R.lx || R.ly || R.lz || L.lx || L.ly || L.lz;
  R.lx = R.ly = R.lz = L.lx = L.ly = L.lz = 0;
  const facing = -(R.P[0]! * L.P[0]! + R.P[1]! * L.P[1]! + R.P[2]! * L.P[2]!);
  if (facing < 0.4) return !!leant;
  let nx = L.P[0]! - R.P[0]!, ny = L.P[1]! - R.P[1]!, nz = L.P[2]! - R.P[2]!;
  const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= l;
  ny /= l;
  nz /= l;
  const cx = R.wx - L.wx, cy = R.wy - L.wy, cz = R.wz - L.wz;
  const along = cx * nx + cy * ny + cz * nz;
  const ox = cx - nx * along, oy = cy - ny * along, oz = cz - nz * along;
  const off = Math.sqrt(ox * ox + oy * oy + oz * oz);
  // (the wrists as far apart as they're thick)
  const wide = Math.max(b.palm, b.armR[2] * 0.84);
  const gap = along - 2 * wide;
  // (from so near, they're clapping)
  // (from behind each other, back to back, they aren't)
  const k = smooth(0.4, 0.75, facing) * smooth(0.13, 0.07, off) * (gap < 0 ? smooth(-0.17, -0.1, gap) : smooth(0.085, 0.045, gap));
  if (k <= 0) return !!leant;
  const m = (-gap * k) / 2;
  // (and one opposite the other)
  const e = -0.42 * k;
  R.wx += nx * m + ox * e;
  R.wy += ny * m + oy * e;
  R.wz += nz * m + oz * e;
  L.wx -= nx * m + ox * e;
  L.wy -= ny * m + oy * e;
  L.wz -= nz * m + oz * e;
  // the hands lean in until they touch
  const lean = Math.min(0.5, (wide - b.palm) / (0.095 * b.hand)) * k;
  for (const [a, s] of [[R, 1], [L, -1]] as const) {
    a.lx = (a.Y[1]! * nz - a.Y[2]! * ny) * lean * s;
    a.ly = (a.Y[2]! * nx - a.Y[0]! * nz) * lean * s;
    a.lz = (a.Y[0]! * ny - a.Y[1]! * nx) * lean * s;
  }
  return true;
}

/**
 * An arm from one frame to the next. Where the nearest way round something is suddenly the other way round (over the
 * other side of a head, in front of the other arm instead of behind it), it goes there as fast as a hand goes: it
 * doesn't blink across.
 */
export class Way {
  private readonly was = new Float64Array(7);
  /** dt: seconds since the last frame; 0 for a still, or after a jump */
  ease(a: Arm, b: Build, dt: number) {
    const w = this.was;
    const is = [a.wx - a.tx, a.wy - a.ty, a.wz - a.tz, a.swing, a.bx, a.by, a.bz];
    if (dt > 0) {
      const far = Math.hypot(is[0]! - w[0]!, is[1]! - w[1]!, is[2]! - w[2]!);
      const turn = Math.max(Math.abs(is[3]! - w[3]!), Math.hypot(is[4]! - w[4]!, is[5]! - w[5]!, is[6]! - w[6]!));
      const k = Math.min((dt * FASTEST) / (far + 1e-6), (dt * TURNS) / (turn + 1e-6));
      if (k < 1) {
        for (let i = 0; i < 7; i++) is[i] = w[i]! + (is[i]! - w[i]!) * k;
        a.wx = a.tx + is[0]!;
        a.wy = a.ty + is[1]!;
        a.wz = a.tz + is[2]!;
        a.swing = is[3]!;
        a.bx = is[4]!;
        a.by = is[5]!;
        a.bz = is[6]!;
        place(a, b);
      }
    }
    w.set(is);
  }
}
/** how fast that is: the wrist (m/s), the elbow and the wrist turning (radians a second) */
const FASTEST = 6;
const TURNS = 22;
