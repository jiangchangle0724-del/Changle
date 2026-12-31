/**
 * 趁热打铁 · Strike While Hot: the rules and the physics, for two people or for sixteen, in five ways to play.
 *
 * No screen, no sound, no clock of its own, and nothing but + - * / and square roots: every phone that is given the
 * same hands gets the same table, down to the last bit. That is what lets sixteen phones play without waiting for each
 * other (net.ts). Math.sin, Math.exp and Math.random are not the same on every phone: never use them in here.
 *
 * The lane is 10 wide and 18 long. Side 0 (gold) sits at +z, side 1 (jade) at -z.
 */

/** Half the lane's width and length, where its shoulders are cut, half the mouth of a fire, how far a spout turns. */
export const W = 5;
export const L = 9;
export const CUT = 1.7;
export const G = 3.7;
export const TURN = 0.92;
/** A step of the physics, and a tick: what one picture and one reading of everybody's hands cover (four steps). */
export const STEP = 1 / 240;
export const TICK = 1 / 60;
/** Where a bead can be: in a spout, on the lane, lying in a fire, not in play. */
export const LOAD = 0;
export const LANE = 1;
export const FIRE = 2;
export const AWAY = 3;
/** The five ways to play, and which of them both sides play together. */
export const DUEL = 0;
export const MILL = 1;
export const LAMP = 2;
export const NIAN = 3;
export const FIVE = 4;
export const COOP = [false, false, false, true, true];
/** What lies on the lane; the five elements are 5 to 9. */
export const ROUND = 0;
export const SQUARE = 1;
export const STONE = 2;
export const BEAST = 3;
export const ICE = 4;
export const METAL = 5;
/** `Table.over`: 0 or 1 the side that won, then: */
export const SLAIN = 2;
export const EATEN = 3;
export const TIME = 4;

/** muzzle speed; seconds for a loaded bead to go cold, and for a cold one in the fire to go white */
const SPEED = 27;
const COOL = 3.2;
const HEAT = 1.1;

export type Sizes = ReturnType<typeof sizes>;
/** Somebody at a spout. `x`: where it stands; `aim`, `want`: where it points and where it is told to; `load`: the beads in it, the next one last. */
export type Man = {
  i: number;
  s: number;
  x: number;
  dir: number;
  aim: number;
  want: number;
  fire: number;
  wait: number;
  scoop: number;
  idle: number;
  kick: number;
  load: number[];
  shots: number;
  hits: number;
  /** shots fired white-hot, and the hardest hit */
  hot: number;
  best: number;
  goals: number;
  saves: number;
  own: number;
  lit: number;
};
/** `by`, `man`: whose shot it is; `to`: whose it will be, lying in a fire; `T`: how hot, 0 to 1; `m`: how heavy (a hot one is heavier). */
export type Bead = {
  id: number;
  on: number;
  side: number;
  by: number;
  man: number;
  to: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  T: number;
  m: number;
  a: number;
  free: number;
  fresh: number;
  air: number;
};
/** Round (`r`) or square (`h`, half its side, and `c`, its corners). `m0`, `t0`: who of the gold side touched it last and when, `m1`, `t1` the same for jade. */
export type Puck = {
  id: number;
  kind: number;
  r: number;
  h: number;
  c: number;
  x: number;
  z: number;
  a: number;
  vx: number;
  vz: number;
  w: number;
  m: number;
  I: number;
  heat: number;
  tint: number;
  out: number;
  back: number;
  air: number;
  hp: number;
  lock: number;
  m0: number;
  m1: number;
  t0: number;
  t1: number;
  risk: number;
  bad: number;
};
export type Lamp = { x: number; z: number; own: number; h: number };
/** Something that happened, for the eyes and the ears: `k` says what, `t` in which tick, `s` whose side, `m` whose hand. */
export type Happened = {
  k: string;
  t?: number;
  s?: number;
  m?: number;
  b?: number;
  p?: number;
  i?: number;
  n?: number;
  x?: number;
  z?: number;
  dx?: number;
  dz?: number;
  nx?: number;
  nz?: number;
  f?: number;
  T?: number;
  hot?: number;
  hard?: number;
  hurt?: number;
  kind?: number;
  left?: number;
  run?: number;
  own?: boolean;
  two?: boolean;
  took?: boolean;
  flee?: boolean;
  /** how many ticks ago it was, by the time this phone heard of it (net.ts) */
  late?: number;
};
export type Table = {
  n: number;
  mode: number;
  level: number;
  sky: number;
  size: Sizes;
  /** ticks so far, the state of its own dice, seconds so far, seconds before anyone may fire */
  k: number;
  a: number;
  t: number;
  lead: number;
  late: number;
  over: number;
  /** seconds since the last goal (-1: none lately), by whom, and whether it was the last one */
  q: number;
  by: number;
  last: number;
  breath: number;
  held: number;
  acc: number;
  left: number;
  round: number;
  count: number[];
  streak: number;
  run: number;
  /** the Nian: its strength, out of how much, our three flames, whom it is after, until when, when it spits, whether it is furious */
  hp: number;
  full: number;
  lives: number;
  to: number;
  turn: number;
  spit: number;
  rage: number;
  cold: number[];
  /** the weather: 1 snow, 2 iron rain, 3 lights out; until the next, until it is over */
  wx: number;
  wt: number;
  wl: number;
  spin: number;
  beads: Bead[];
  pucks: Puck[];
  men: Man[];
  lamps: Lamp[];
  sockets: { x: number; z: number }[];
  score: number[];
  events: Happened[];
  cells: Int16Array;
  next: Int16Array;
  lane: Int16Array;
};

const s = Math.sqrt(CUT * CUT + (W - G) * (W - G));
/** The six straight walls of the lane, as "inside is n·p <= d"; the two short ends stay open: they are the fires. */
const WALLS: [number, number, number][] = [
  [1, 0, W],
  [-1, 0, W],
  ...[
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ].map(([a, b]): [number, number, number] => [(a * CUT) / s, (b * (W - G)) / s, (W * CUT + (L - CUT) * (W - G)) / s]),
];

// ---------- sums that come out the same everywhere (Math.sin and friends don't have to)
export function sin(x: number): number {
  x -= 6.283185307179586 * Math.floor(x / 6.283185307179586 + 0.5);
  if (x > 1.5707963267948966) x = 3.141592653589793 - x;
  else if (x < -1.5707963267948966) x = -3.141592653589793 - x;
  const q = x * x;
  return x * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - q / 156))))));
}
export const cos = (x: number) => sin(x + 1.5707963267948966);
const exp = (x: number) => {
  let sum = 1;
  let t = 1;
  for (let i = 1; i < 14; i++) {
    t = (t * x) / i;
    sum += t;
  }
  return sum;
};
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (k: number) => {
  k = clamp(k, 0, 1);
  return k * k * (3 - 2 * k);
};
/** Dice that fall the same everywhere for the same seed (for whoever plays a spout for the house, bots.ts). */
export const rng = (seed: number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
function rand(g: Table) {
  g.a = (g.a + 0x6d2b79f5) | 0;
  let t = Math.imul(g.a ^ (g.a >>> 15), 1 | g.a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** How big things are when n people share a side. The lane stays as it is; what rolls on it gets smaller, and each has fewer beads. */
export function sizes(n: number) {
  const k = 1 / (1 + 0.09 * (n - 1));
  const each = [15, 13, 12, 11, 10, 9, 8, 8][n - 1];
  const P = [2, 3, 4, 4, 5, 6, 6, 6][n - 1];
  return {
    k,
    R: 0.21 * k,
    rate: 0.105 * (1 + 0.06 * (n - 1)),
    each,
    hold: Math.min(12, each),
    gap: n > 1 ? Math.min(2.5, 6.9 / n) : 0,
    flux: (n * each) / 15,
    heavy: [1, 0.9, 0.95, 1.05, 1.2, 1.4, 1.55, 1.7][n - 1],
    slope: 1 + 0.08 * (n - 1),
    life: [30, 3, 2.3, 2, 1.8, 1.7, 1.6, 1.6][n - 1],
    dome: n < 2 ? 0 : 0.2 + 0.05 * n,
    pucks: P,
    puck: [1, 0.92, 0.86, 0.86, 0.8, 0.74, 0.74, 0.74][n - 1],
    win: n < 2 ? 3 : n < 3 ? 4 : n < 5 ? 5 : 7,
  };
}
export const POST = 0.3; // a lantern's foot
const LAMPS: [number, number][] = [];
for (let r = -3; r <= 3; r++)
  for (let c = -2; c <= 2; c++) {
    const odd = r & 1;
    if (odd && c === 2) continue;
    LAMPS.push([(c + (odd ? 0.5 : 0)) * 1.75, r * 1.72]);
  } // 31 of them, every other row set between
const RING = 2.75;
const SOCKETS = [0, 1, 2, 3, 4].map((i) => [sin((i * 6.283185307179586) / 5) * RING, -cos((i * 6.283185307179586) / 5) * RING]);

/** Where the pucks of a duel lie at the start, for two to six of them, and which of them are square. */
const LAID: Record<number, { at: [number, number][]; square: number[] }> = {
  2: {
    at: [
      [-1.9, 0],
      [1.9, 0],
    ],
    square: [0, 1],
  },
  3: {
    at: [
      [-3, 0],
      [0, 0],
      [3, 0],
    ],
    square: [0, 1, 0],
  },
  4: {
    at: [
      [-3.5, 0],
      [-1.2, 0],
      [1.2, 0],
      [3.5, 0],
    ],
    square: [1, 0, 0, 1],
  },
  5: {
    at: [
      [-3.2, 0.9],
      [3.2, 0.9],
      [0, 0],
      [-3.2, -0.9],
      [3.2, -0.9],
    ],
    square: [0, 1, 0, 1, 0],
  },
  6: {
    at: [
      [-3.1, 0.9],
      [0, 0.9],
      [3.1, 0.9],
      [-3.1, -0.9],
      [0, -0.9],
      [3.1, -0.9],
    ],
    square: [0, 1, 0, 1, 0, 1],
  },
};

function puck(id: number, kind: number, size: number, m: number, x: number, z: number, a = 0): Puck {
  const sq = kind === SQUARE || kind === ICE;
  return {
    id,
    kind,
    r: sq ? 0 : size,
    h: sq ? size : 0,
    c: sq ? size * 0.17 : 0,
    x,
    z,
    a,
    vx: 0,
    vz: 0,
    w: 0,
    m,
    I: sq ? (m * size * size * 2) / 3 : (m * size * size) / 2,
    heat: 0,
    tint: 0,
    out: -1,
    back: 0,
    air: 0,
    hp: 0,
    lock: 0,
    m0: -1,
    m1: -1,
    t0: -9,
    t1: -9,
    risk: -1,
    bad: -9,
  };
}

/** One match. `n`: people on each side; `mode`: DUEL to FIVE; `lead`: seconds before anyone may fire; `level`: how hard the Nian is; `sky`: does the weather turn. */
export type Laid = { seed?: number; n?: number; mode?: number; lead?: number; level?: number; sky?: boolean };
export function newGame({ seed = 1, n = 1, mode = DUEL, lead = 0, level = 1, sky = false }: Laid = {}): Table {
  const z = sizes(n);
  const extra = sky ? n * 2 : 0;
  const beads = n * 2 * z.each + extra;
  const g: Table = {
    n,
    mode,
    level,
    sky: sky ? 1 : 0,
    size: z,
    k: 0,
    a: seed | 0,
    t: 0,
    lead,
    late: 0,
    over: -1,
    q: -1,
    by: 0,
    last: 0,
    breath: 0,
    held: 0,
    acc: 0,
    left: mode === LAMP ? 60 : mode === FIVE ? 75 : 0,
    round: 0,
    count: [0, 0],
    streak: 0,
    run: -1,
    hp: 0,
    full: 0,
    lives: 3,
    to: 0,
    turn: 0,
    spit: 0,
    rage: 0,
    cold: [0, 0],
    wx: 0,
    wt: 22,
    wl: 0,
    spin: 0,
    beads: [],
    pucks: [],
    men: [],
    lamps: [],
    sockets: [],
    score: [0, 0],
    events: [],
    cells: new Int16Array(CX * CZ),
    next: new Int16Array(beads),
    lane: new Int16Array(beads),
  };
  for (let side = 0; side < 2; side++)
    for (let j = 0; j < n; j++)
      g.men.push({
        i: g.men.length,
        s: side,
        x: (j - (n - 1) / 2) * z.gap * (side ? -1 : 1),
        dir: side ? 1 : -1,
        aim: 0,
        want: 0,
        fire: 0,
        wait: 0,
        scoop: -1,
        idle: 0,
        kick: 0,
        load: [],
        shots: 0,
        hits: 0,
        hot: 0,
        best: 0,
        goals: 0,
        saves: 0,
        own: 0,
        lit: 0,
      });
  for (let i = 0; i < beads; i++) {
    const M = g.men[i % (2 * n)];
    const b = {
      id: i,
      on: LOAD,
      side: M.s,
      by: M.s,
      man: M.i,
      to: M.i,
      x: M.x,
      z: M.dir * -(L + 0.85),
      vx: 0,
      vz: 0,
      T: 1,
      m: 1,
      a: 0,
      free: 0,
      fresh: -1,
      air: 0,
    };
    g.beads.push(b);
    if (i >= n * 2 * z.each) b.on = AWAY;
    else if (M.load.length < z.hold) M.load.push(i);
    else {
      b.on = FIRE;
      b.x += (rand(g) - 0.5) * 0.8;
    }
  }
  if (mode === DUEL) {
    const P = z.pucks;
    const m = (8 * z.flux * z.heavy) / (P / 2);
    const { at, square } = LAID[P];
    at.forEach(([x, zz], i) => {
      const sq = square[i];
      g.pucks.push(puck(i, sq ? SQUARE : ROUND, (sq ? 0.82 : 0.98) * z.puck, m, x, zz, sq ? 0.4 : 0));
    });
  } else if (mode === MILL) g.pucks.push(puck(0, STONE, 1.75, 17 * z.flux, 0, 0));
  else if (mode === LAMP) for (const [x, zz] of LAMPS) g.lamps.push({ x, z: zz, own: -1, h: 0 });
  else if (mode === NIAN) {
    g.full = g.hp = 250 * z.flux * [0.62, 0.72, 0.78, 0.85, 0.9, 0.95, 1, 1][n - 1] * [0.7, 1, 1.14][level];
    g.to = rand(g) < 0.5 ? 0 : 1;
    g.turn = 9;
    g.spit = 5;
    g.pucks.push(puck(0, BEAST, n < 3 ? 1.5 : 1.8, 78 * z.flux, 0, 0, g.to ? 3.141592653589793 : 0));
    for (let i = 1; i < 5; i++) {
      const p = puck(i, ICE, 0.5, 2.6 * Math.sqrt(z.flux), 0, 0);
      p.out = 2;
      g.pucks.push(p);
    }
  } else if (mode === FIVE) {
    for (let i = 0; i < 5; i++) {
      g.pucks.push(puck(i, METAL + i, 0.74, 9 * z.flux * (1 - 0.04 * (n - 1)), 0, 0));
      g.sockets.push({ x: SOCKETS[i][0], z: SOCKETS[i][1] });
    }
    scatter(g);
  }
  return g;
}
function scatter(g: Table) {
  // the five stones, thrown out towards the two ends, each as far from its own ring as it can be
  const order = [0, 1, 2, 3, 4];
  for (let i = 4; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  const flip = g.round & 1 ? -1 : 1;
  const at = [
    [-2.6, 5.6],
    [2.6, 5.2],
    [0, -5.9],
    [-3.1, -4.4],
    [3.1, -4.7],
  ];
  order.forEach((k, i) => {
    const p = g.pucks[k];
    Object.assign(p, {
      x: at[i][0],
      z: at[i][1] * flip,
      vx: 0,
      vz: 0,
      w: 0,
      a: (rand(g) - 0.5) * 2,
      lock: 0,
      out: -1,
      back: 0,
      air: 0.42 + 0.1 * i,
      heat: 0,
      tint: 0,
    });
  });
}

function say(g: Table, e: Happened) {
  if (g.events.length < 600) {
    e.t = g.k;
    g.events.push(e);
  }
}

function shoot(g: Table, S: Man) {
  const i = S.load.pop()!; // (asked only with something in it)
  const b = g.beads[i];
  const hot = clamp(b.T, 0, 1);
  const a = S.aim + (rand(g) - 0.5) * 0.03;
  const v = SPEED * (0.92 + 0.16 * hot);
  const dx = sin(a);
  const dz = S.dir * cos(a);
  const out = 0.9 * (0.35 + 0.65 * g.size.k);
  b.on = LANE;
  b.by = S.s;
  b.man = S.i;
  b.x = S.x + dx * out;
  b.z = -S.dir * (L + 0.75) + dz * out;
  b.vx = dx * v;
  b.vz = dz * v;
  b.m = 0.72 + 0.88 * hot;
  b.free = 0;
  b.fresh = -1;
  b.air = 0;
  S.shots++;
  S.kick = 1;
  if (hot > 0.55) S.hot++;
  say(g, { k: "shot", s: S.s, m: S.i, b: i, x: b.x, z: b.z, dx, dz, hot });
}

// a bead against a puck: find the nearest point of the puck, push apart, trade speed and spin
function hit(g: Table, b: Bead, p: Puck) {
  const R = g.size.R;
  const dx = b.x - p.x;
  const dz = b.z - p.z;
  let nx;
  let nz;
  let depth;
  let px;
  let pz;
  if (p.r) {
    const q = dx * dx + dz * dz;
    const far = p.r + R;
    if (q >= far * far) return;
    const d = Math.sqrt(q) || 1e-6;
    depth = far - d;
    nx = dx / d;
    nz = dz / d;
    px = nx * p.r;
    pz = nz * p.r;
  } else {
    const reach = p.h * 1.42 + R;
    if (dx * dx + dz * dz > reach * reach) return;
    const c = cos(p.a);
    const q = sin(p.a);
    const lx = dx * c + dz * q;
    const lz = -dx * q + dz * c;
    const e = p.h - p.c;
    let cx = clamp(lx, -e, e);
    let cz = clamp(lz, -e, e);
    let ox = lx - cx;
    let oz = lz - cz;
    const d = Math.sqrt(ox * ox + oz * oz);
    if (d < 1e-6) {
      if (e - Math.abs(lx) < e - Math.abs(lz)) {
        ox = lx < 0 ? -1 : 1;
        oz = 0;
        cx = ox * e;
      } else {
        oz = lz < 0 ? -1 : 1;
        ox = 0;
        cz = oz * e;
      }
      depth = p.c + R + Math.abs(ox ? lx - cx : lz - cz);
    } else {
      depth = p.c + R - d;
      if (depth <= 0) return;
      ox /= d;
      oz /= d;
    }
    nx = ox * c - oz * q;
    nz = ox * q + oz * c;
    const kx = cx + ox * p.c;
    const kz = cz + oz * p.c;
    px = kx * c - kz * q;
    pz = kx * q + kz * c;
  }
  b.x += nx * depth;
  b.z += nz * depth;
  const rvx = b.vx - (p.vx - p.w * pz);
  const rvz = b.vz - (p.vz + p.w * px);
  const vn = rvx * nx + rvz * nz;
  if (vn >= 0) return;
  const rn = px * nz - pz * nx;
  const j = (-1.62 * vn) / (1 / b.m + 1 / p.m + (rn * rn) / p.I);
  b.vx += (j * nx) / b.m;
  b.vz += (j * nz) / b.m;
  p.vx -= (j * nx) / p.m;
  p.vz -= (j * nz) / p.m;
  p.w -= (rn * j) / p.I;
  if (p.kind === STONE) {
    const tx = -nz;
    const tz = nx;
    const vt = rvx * tx + rvz * tz;
    const jt = clamp(-vt * 0.3, -1, 1) * 0.25 * j;
    p.w -= ((px * tz - pz * tx) * jt) / p.I;
  } // the millstone turns under a glancing blow
  const f = -vn;
  const hard = clamp((f * b.m) / 40, 0, 1);
  const S = g.men[b.man];
  const first = f > 5 && b.fresh !== p.id;
  if (first) {
    b.fresh = p.id;
    S.hits++;
    p.heat = Math.min(1, p.heat + (hard * 0.42) / (p.kind === STONE || p.kind === BEAST ? 1 + 0.5 * g.n : 0.6 + 0.4 * g.size.flux));
    p.tint += ((b.by ? 1 : -1) - p.tint) * hard * 0.6;
    if (b.by) {
      p.m1 = b.man;
      p.t1 = g.t;
    } else {
      p.m0 = b.man;
      p.t0 = g.t;
    }
    if (nz * (b.by ? 1 : -1) < -0.3) p.bad = g.t;
  }
  if (f > S.best) S.best = f;
  if (f > 1.5) say(g, { k: "puck", p: p.id, kind: p.kind, s: b.by, m: b.man, b: b.id, x: p.x + px, z: p.z + pz, nx, nz, f, hard, T: b.T });
  if (first && p.kind === BEAST && g.hp > 0 && g.over < 0) {
    // it only minds what hits it from behind or the side
    const front = nx * sin(p.a) + nz * cos(p.a);
    const hurt = hard * (front > 0.45 ? 0.22 : 1) * (0.5 + 0.7 * b.T);
    g.hp = Math.max(0, g.hp - hurt);
    if (front <= 0.45) say(g, { k: "hurt", s: b.by, m: b.man, b: b.id, x: p.x + px, z: p.z + pz, hurt });
    if (!g.rage && g.hp < g.full * 0.45) {
      g.rage = 1;
      say(g, { k: "rage" });
    }
    if (g.hp <= 0) {
      g.over = 2;
      g.q = 0;
      g.last = 1;
      g.by = 0;
      say(g, { k: "slain", x: p.x, z: p.z });
      say(g, { k: "over", s: 2 });
    }
  } else if (first && p.kind === ICE) {
    p.hp -= hard * (0.4 + 0.9 * b.T);
    if (p.hp <= 0 && p.out < 0) {
      p.out = 2;
      say(g, { k: "shatter", p: p.id, s: b.by, m: b.man, x: p.x, z: p.z });
    }
  }
}

function walls(g: Table, o: Bead | Puck, r: number, e: number, big: boolean) {
  for (let i = 0; i < 6; i++) {
    const w = WALLS[i];
    const nx = w[0];
    const nz = w[1];
    const pen = o.x * nx + o.z * nz + r - w[2];
    if (pen <= 0) continue;
    o.x -= nx * pen;
    o.z -= nz * pen;
    const vn = o.vx * nx + o.vz * nz;
    if (vn <= 0) continue;
    o.vx -= (1 + e) * vn * nx;
    o.vz -= (1 + e) * vn * nz;
    if (vn > 2.5)
      say(g, {
        k: big ? "thud" : "wall",
        b: o.id,
        x: o.x + nx * r,
        z: o.z + nz * r,
        nx,
        nz,
        f: vn,
        T: "T" in o ? o.T : 0,
        s: "by" in o ? o.by : 0,
      });
  }
}
function corners(g: Table, p: Puck) {
  const c = cos(p.a);
  const q = sin(p.a);
  const e = p.h - p.c;
  for (let i = 0; i < 6; i++) {
    const [nx, nz, d] = WALLS[i];
    let far = -1e9;
    let fx = 0;
    let fz = 0;
    for (let k = 0; k < 4; k++) {
      const a = k & 1 ? e : -e;
      const b = k & 2 ? e : -e;
      const x = a * c - b * q;
      const z = a * q + b * c;
      const v = x * nx + z * nz;
      if (v > far) {
        far = v;
        fx = x;
        fz = z;
      }
    }
    const pen = p.x * nx + p.z * nz + far + p.c - d;
    if (pen <= 0) continue;
    p.x -= nx * pen;
    p.z -= nz * pen;
    const rx = fx + nx * p.c;
    const rz = fz + nz * p.c;
    const vn = (p.vx - p.w * rz) * nx + (p.vz + p.w * rx) * nz;
    if (vn <= 0) continue;
    const rn = rx * nz - rz * nx;
    const j = (1.5 * vn) / (1 / p.m + (rn * rn) / p.I);
    p.vx -= (j * nx) / p.m;
    p.vz -= (j * nz) / p.m;
    p.w -= (rn * j) / p.I;
    if (vn > 1.2) say(g, { k: "thud", b: 900 + p.id, x: p.x + rx, z: p.z + rz, nx, nz, f: vn, T: 0, s: 0 });
  }
}
// two pucks: (x, z) is where they touch, n points from b to a
function bump(g: Table, a: Puck, b: Puck, x: number, z: number, nx: number, nz: number, depth: number) {
  const A = a.lock ? 0 : 1 / a.m;
  const B = b.lock ? 0 : 1 / b.m;
  const sum = A + B;
  if (!sum) return;
  depth = Math.min(0.5, depth);
  a.x += (nx * depth * A) / sum;
  a.z += (nz * depth * A) / sum;
  b.x -= (nx * depth * B) / sum;
  b.z -= (nz * depth * B) / sum;
  const ax = x - a.x;
  const az = z - a.z;
  const bx = x - b.x;
  const bz = z - b.z;
  const vn = (a.vx - a.w * az - b.vx + b.w * bz) * nx + (a.vz + a.w * ax - b.vz - b.w * bx) * nz;
  if (vn >= 0) return;
  const ra = ax * nz - az * nx;
  const rb = bx * nz - bz * nx;
  const IA = a.lock || a.r ? 0 : 1 / a.I;
  const IB = b.lock || b.r ? 0 : 1 / b.I;
  const j = (-1.6 * vn) / (sum + ra * ra * IA + rb * rb * IB);
  a.vx += j * nx * A;
  a.vz += j * nz * A;
  a.w += ra * j * IA;
  b.vx -= j * nx * B;
  b.vz -= j * nz * B;
  b.w -= rb * j * IB;
  if (-vn > 1) say(g, { k: "clang", b: 900 + a.id * 9 + b.id, x, z, f: -vn });
}
function roundSquare(g: Table, a: Puck, b: Puck) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const c = cos(b.a);
  const q = sin(b.a);
  const lx = dx * c + dz * q;
  const lz = -dx * q + dz * c;
  const e = b.h - b.c;
  const cx = clamp(lx, -e, e);
  const cz = clamp(lz, -e, e);
  let ox = lx - cx;
  let oz = lz - cz;
  let d = Math.sqrt(ox * ox + oz * oz);
  const deep = d < 1e-3;
  if (deep) {
    ox = lx < 0 ? -1 : 1;
    oz = 0;
    d = 1;
  }
  const depth = a.r + b.c - (deep ? 0 : d);
  if (depth <= 0) return;
  ox /= d;
  oz /= d;
  const nx = ox * c - oz * q;
  const nz = ox * q + oz * c;
  const kx = cx + ox * b.c;
  const kz = cz + oz * b.c;
  bump(g, a, b, b.x + kx * c - kz * q, b.z + kx * q + kz * c, nx, nz, depth);
}
// two squares, each as five discs: one as wide as the square, and one in each corner
function squares(g: Table, a: Puck, b: Puck) {
  const discs = (p: Puck) => {
    const c = cos(p.a);
    const q = sin(p.a);
    const r = p.h * 0.3;
    const e = p.h - r;
    const o = [[p.x, p.z, p.h]];
    for (let k = 0; k < 4; k++) {
      const u = k & 1 ? e : -e;
      const v = k & 2 ? e : -e;
      o.push([p.x + u * c - v * q, p.z + u * q + v * c, r]);
    }
    return o;
  };
  const A = discs(a);
  const B = discs(b);
  let best = 0;
  let bx = 0;
  let bz = 0;
  let bn = 0;
  let bm = 0;
  for (const [x, z, r] of A)
    for (const [u, v, w] of B) {
      const dx = x - u;
      const dz = z - v;
      const d = Math.sqrt(dx * dx + dz * dz) || 1e-6;
      const pen = r + w - d;
      if (pen > best) {
        best = pen;
        bn = dx / d;
        bm = dz / d;
        bx = u + bn * w;
        bz = v + bm * w;
      }
    }
  if (best > 0) bump(g, a, b, bx, bz, bn, bm, best);
}
function meet(g: Table, a: Puck, b: Puck) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const d2 = dx * dx + dz * dz;
  const far = (a.r || a.h * 1.42) + (b.r || b.h * 1.42);
  if (d2 >= far * far) return;
  if (a.r && b.r) {
    const d = Math.sqrt(d2) || 1e-6;
    const nx = dx / d;
    const nz = dz / d;
    bump(g, a, b, b.x + nx * b.r, b.z + nz * b.r, nx, nz, a.r + b.r - d);
  } else if (a.r) roundSquare(g, a, b);
  else if (b.r) roundSquare(g, b, a);
  else squares(g, a, b);
}

function goal(g: Table, p: Puck, by: number) {
  const S = g.men[by ? p.m1 : p.m0];
  const O = g.men[by ? p.m0 : p.m1];
  const tS = by ? p.t1 : p.t0;
  const tO = by ? p.t0 : p.t1;
  const own = !!O && p.bad === tO && tO > tS + 0.5 && g.t - tO < 1;
  if (own) O.own++;
  else if (S) S.goals++;
  g.score[by]++;
  g.streak = g.run === by ? g.streak + 1 : 1;
  g.run = by;
  p.out = by;
  p.back = 0.6;
  p.risk = -1;
  g.by = by;
  g.q = 0;
  const win = g.mode === MILL ? 2 : g.size.win;
  const two = g.pucks.some((o) => o !== p && o.out === by && o.back > 0.35);
  g.last = g.score[by] >= win ? 1 : 0;
  say(g, { k: "goal", s: by, p: p.id, x: p.x, z: p.z, m: own ? O.i : S ? S.i : -1, own, two, run: g.streak });
  if (g.last) {
    g.over = by;
    say(g, { k: "over", s: by });
  }
}

const CX = 26;
const CZ = 46;
const CELL = 0.44;
const DRAG = exp(-0.5 * STEP);
const SPIN = exp(-0.7 * STEP);
const HEAVY = exp(-2 * STEP);
const FIVES = exp(-1.15 * STEP); // the grid that says which beads are near which
/** One 240th of a second. */
export function step(g: Table) {
  const dt = STEP;
  const R = g.size.R;
  const open = g.t >= g.lead && g.over < 0;
  g.t += dt;
  const play = g.t - g.lead;
  g.late = play > (g.mode === MILL ? 40 : 75) ? 1 : 0; // after a while the bellows go: nothing cools any more
  const cool = (dt / COOL) * (g.wx === 1 ? 2.3 : 1);
  const slope = g.size.slope * (g.mode === LAMP ? 1.35 : 1);
  const steep = Math.max(0, play - 50) * Math.max(0, play - 50) * 0.0008;
  const dome =
    g.mode === MILL
      ? (0.3 + 0.022 * Math.max(0, play) + steep) * (g.n < 2 ? 1 : 1.55 + 0.05 * g.n)
      : g.mode === DUEL
        ? g.n < 2
          ? Math.max(0, play - 90) * 0.012
          : g.size.dome * (1 + Math.max(0, play - 20) / 45 + steep)
        : 0; // (what won't end by itself gets steeper until it does)
  for (const S of g.men) {
    S.aim += clamp(S.want - S.aim, -9 * dt, 9 * dt);
    S.kick *= 1 - 14 * dt;
    S.wait -= dt;
    for (const i of S.load) {
      const b = g.beads[i];
      b.T = g.late ? 1 : play <= 0 ? 0.55 : Math.max(0, b.T - cool);
    }
    if (!open) continue;
    if (S.fire) {
      S.idle = S.load.length || S.scoop >= 0 ? 0 : S.idle + dt;
      if (S.scoop < 0 && S.wait <= 0) {
        if (S.load.length) {
          // (not on the way there: a finger put down somewhere else used to send the first ones where it had been)
          if (S.want - S.aim < 0.2 && S.aim - S.want < 0.2) {
            shoot(g, S);
            S.wait = g.size.rate;
          }
        } else {
          S.wait = 0.16;
          say(g, { k: "dry", s: S.s, m: S.i });
        }
      }
    } else S.idle += dt;
    // let go, and the spout dips into the fire: the beads lying at its foot come up, the whitest first. (Empty and still held,
    // it does so by itself, only later: a spout that did nothing seemed broken)
    if (S.scoop < 0 && S.idle > (S.fire ? 0.4 : 0.07) && S.load.length < g.size.hold) {
      let any = false;
      for (const b of g.beads)
        if (b.on === FIRE && b.to === S.i) {
          any = true;
          break;
        }
      if (any) {
        S.scoop = 0.32;
        say(g, { k: "scoop", s: S.s, m: S.i });
      }
    }
    if (S.scoop >= 0) {
      S.scoop -= dt;
      if (S.scoop < 0) {
        const lying = g.beads
          .filter((b) => b.on === FIRE && b.to === S.i)
          .sort((a, b) => b.T - a.T || a.id - b.id)
          .slice(0, g.size.hold - S.load.length);
        let T = 0;
        for (const b of lying) {
          b.on = LOAD;
          S.load.push(b.id);
          T += b.T;
        }
        S.load.sort((i, j) => g.beads[i].T - g.beads[j].T || i - j);
        say(g, { k: "loaded", s: S.s, m: S.i, n: lying.length, T: lying.length ? T / lying.length : 0 });
      }
    }
  }
  let n = 0;
  const lane = g.lane;
  const B = g.beads;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    if (b.on === FIRE) {
      // lying in the fire, rolling to whoever it is for
      b.vx += (g.men[b.to].x + (g.n > 1 ? ((b.id % 5) - 2) * 0.09 : 0) - b.x) * 9 * dt;
      b.vx *= 1 - 3.2 * dt;
      b.x += b.vx * dt;
      b.z += ((b.side ? -1 : 1) * (L + 0.85) - b.z) * 7 * dt;
      b.T = g.cold[b.side] > 0 ? Math.max(0, b.T - dt * 0.8) : Math.min(1, b.T + dt / HEAT);
      b.a += b.vx * dt * 5;
      continue;
    }
    if (b.on !== LANE) continue;
    if (b.air > 0) {
      b.air -= dt;
      continue;
    }
    lane[n++] = i;
    const v = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
    b.free += dt;
    b.T = Math.max(0, b.T - dt / (g.late ? 4 : 2.1));
    if (v > 0.01) {
      const k = Math.max(0, 1 - ((0.35 + 0.05 * v) * dt) / v);
      b.vx *= k;
      b.vz *= k;
    }
    const way = b.z > 0.5 ? 1 : b.z < -0.5 ? -1 : b.id & 1 ? 1 : -1; // the lane is a very shallow dome: what stops rolls to the nearer fire
    b.vz += way * (1.5 + 0.22 * Math.abs(b.z)) * slope * dt;
    if (v < 1.2 && b.free > 1.5) b.vx += sin(b.id * 2.4 + g.t * 1.7) * 2.4 * dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.a += v * dt;
    if (b.x > 3.4 || b.x < -3.4) walls(g, b, R, 0.74, false);
    if (g.mode === LAMP)
      for (const l of g.lamps) {
        const dx = b.x - l.x;
        const dz = b.z - l.z;
        const d2 = dx * dx + dz * dz;
        const far = POST + R;
        if (d2 >= far * far) continue;
        const d = Math.sqrt(d2) || 1e-6;
        const nx = dx / d;
        const nz = dz / d;
        b.x += nx * (far - d);
        b.z += nz * (far - d);
        const vn = b.vx * nx + b.vz * nz;
        if (vn >= 0) continue;
        b.vx -= 1.72 * vn * nx;
        b.vz -= 1.72 * vn * nz;
        if (vn > -1.2) continue;
        // a bead with some fire in it lights a lantern that isn't hotter than itself, and has none left then: one bead, one
        // lantern. (While each of them took every lantern it rolled past, the whole lane changed hands every five seconds,
        // and the last five decided it.)
        const { T } = b;
        const took = l.own !== b.by && T > 0.12 && T >= l.h * 0.85 && open;
        if (l.own === b.by) l.h = Math.max(l.h, T);
        if (took) {
          if (l.own >= 0) g.count[l.own]--;
          l.own = b.by;
          l.h = T;
          b.T = 0;
          g.count[b.by]++;
          g.men[b.man].lit++;
        }
        say(g, { k: "lamp", i: g.lamps.indexOf(l), s: b.by, m: b.man, b: b.id, x: l.x, z: l.z, nx, nz, f: -vn, T, took });
      }
    const home = (b.z > L + 0.12 || b.z < -L - 0.12) && b.free > 0.12;
    if (home || b.free > g.size.life) {
      // home, or spent: with many people at the table a bead lasts a moment, then crumbles and is back in the nearer fire
      const side = b.z > 0 ? 0 : 1;
      say(g, { k: home ? "in" : "ash", s: side, b: b.id, x: b.x, z: b.z, T: b.T, f: v });
      if (!home) {
        b.T = 0;
        b.z = (side ? -1 : 1) * (L + 0.85);
        b.vx = 0;
      }
      b.on = FIRE;
      b.side = side;
      b.vx *= 0.25;
      b.vz = 0;
      b.fresh = -1;
      let few = 1e9;
      for (const M of g.men) {
        if (M.s !== side) continue;
        let c = M.load.length;
        for (const o of B) if (o.on === FIRE && o !== b && o.to === M.i) c++;
        c += Math.abs(M.x - b.x) * 0.12;
        if (c < few) {
          few = c;
          b.to = M.i;
        }
      }
      n--;
    }
  }
  // beads against beads, each only with those in its own cell and the ones around it
  const cells = g.cells;
  const next = g.next;
  if (n > 1) {
    cells.fill(-1);
    for (let q = 0; q < n; q++) {
      const b = B[lane[q]];
      const c = clamp(Math.floor((b.x + 5.72) / CELL), 0, CX - 1) + CX * clamp(Math.floor((b.z + 10.12) / CELL), 0, CZ - 1);
      next[q] = cells[c];
      cells[c] = q;
    }
    for (let q = 0; q < n; q++) {
      const a = B[lane[q]];
      const ci = clamp(Math.floor((a.x + 5.72) / CELL), 0, CX - 1);
      const cj = clamp(Math.floor((a.z + 10.12) / CELL), 0, CZ - 1);
      for (let j = cj > 0 ? cj - 1 : 0; j <= cj + 1 && j < CZ; j++)
        for (let i = ci > 0 ? ci - 1 : 0; i <= ci + 1 && i < CX; i++)
          for (let o = cells[i + CX * j]; o >= 0; o = next[o]) {
            if (o <= q) continue;
            const b = B[lane[o]];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const d2 = dx * dx + dz * dz;
            if (d2 >= 4 * R * R || d2 < 1e-9) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const nz = dz / d;
            const half = (2 * R - d) / 2;
            a.x -= nx * half;
            a.z -= nz * half;
            b.x += nx * half;
            b.z += nz * half;
            const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
            if (vn >= 0) continue;
            const k = (-1.86 * vn) / (1 / a.m + 1 / b.m);
            a.vx -= (k * nx) / a.m;
            a.vz -= (k * nz) / a.m;
            b.vx += (k * nx) / b.m;
            b.vz += (k * nz) / b.m;
            if (-vn > 3)
              say(g, {
                k: "bead",
                b: a.id * 512 + b.id,
                x: (a.x + b.x) / 2,
                z: (a.z + b.z) / 2,
                f: -vn,
                T: Math.max(a.T, b.T),
                s: a.T > b.T ? a.by : b.by,
              });
          }
    }
  }
  for (const p of g.pucks) {
    if (p.heat > 0) p.heat = Math.max(0, p.heat - dt * 0.45);
    if (p.out >= 0) {
      if (p.kind <= STONE || p.kind >= METAL) {
        p.back -= dt;
        if (p.back <= 0 && g.over < 0) back(g, p);
      }
      continue;
    }
    if (p.air > 0) {
      p.air -= dt;
      p.a += p.w * dt;
      if (p.air <= 0) say(g, { k: "land", p: p.id, kind: p.kind, x: p.x, z: p.z });
      continue;
    }
    if (p.lock) {
      const q = g.sockets[p.id];
      const k = 1 - exp(-9 * dt);
      p.x += (q.x - p.x) * k;
      p.z += (q.z - p.z) * k;
      p.vx = p.vz = 0;
      p.a += (0 - p.a) * k;
      continue;
    }
    if (p.kind === BEAST) beast(g, p);
    const drag = p.kind === BEAST ? HEAVY : p.kind >= METAL ? FIVES : DRAG;
    p.vx *= drag;
    p.vz = p.vz * drag + p.z * dome * dt;
    if (p.kind === STONE) p.vx -= p.x * 1.1 * dt;
    p.w *= SPIN; // (big things feel the dome too: left alone, they roll off it)
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (p.kind !== BEAST) p.a += p.w * dt;
    if (p.r) walls(g, p, p.r, 0.5, true);
    else corners(g, p);
    for (let q = 0; q < n; q++) {
      const b = B[lane[q]];
      if (b.on === LANE) hit(g, b, p);
    }
    const az = Math.abs(p.z);
    const side = p.z > 0 ? 0 : 1;
    if (g.mode <= MILL) {
      const out = side ? -p.vz : p.vz;
      if (az > L - 1.5 && out > 0.3) p.risk = side;
      else if (p.risk >= 0 && az < L - 2.4) {
        const M = g.men[p.risk ? p.m1 : p.m0];
        if (M && g.t - (p.risk ? p.t1 : p.t0) < 1.5) {
          M.saves++;
          say(g, { k: "save", s: p.risk, m: M.i, p: p.id, x: p.x, z: p.z });
        }
        p.risk = -1;
      }
    }
    if (az > L + 0.25 && g.over < 0) {
      if (g.mode <= MILL) goal(g, p, side ? 0 : 1);
      else if (p.kind === ICE) {
        p.out = 2;
        g.cold[side] = 5;
        say(g, { k: "chill", s: side, x: p.x, z: p.z });
      } else if (p.kind >= METAL) {
        p.out = side;
        p.back = 1.4;
        g.left = Math.max(0, g.left - 4);
        say(g, { k: "lost5", s: side, p: p.id, x: p.x, z: p.z });
      }
    }
  }
  for (let i = 0; i < g.pucks.length; i++) {
    const a = g.pucks[i];
    if (a.out >= 0 || a.air > 0 || a.lock) continue;
    for (let j = i + 1; j < g.pucks.length; j++) {
      const b = g.pucks[j];
      if (b.out < 0 && !(b.air > 0) && !b.lock) meet(g, a, b);
    }
  }
  for (let i = 0; i < 2; i++) if (g.cold[i] > 0) g.cold[i] -= dt;
  if (!open) return;
  if (g.mode === MILL) {
    const p = g.pucks[0];
    const m = 17 * g.size.flux * clamp(1 - (play - 25) / 60, 0.3, 1);
    p.m = m;
    p.I = (m * p.r * p.r) / 2;
  }
  if (g.mode === LAMP) {
    for (const l of g.lamps) {
      if (l.h > 0) l.h = Math.max(0, l.h - (dt * 0.32) / (1 + g.n)); // (the more people, the longer one holds)
    }
    g.left -= dt;
    if (g.left <= 0) {
      if (g.count[0] === g.count[1]) {
        g.left = 10;
        say(g, { k: "even" });
      } else {
        g.left = 0;
        g.by = g.over = g.count[0] > g.count[1] ? 0 : 1;
        g.score[0] = g.count[0];
        g.score[1] = g.count[1];
        g.q = 0;
        g.last = 1;
        say(g, { k: "over", s: g.over });
      }
    }
  }
  if (g.mode === FIVE) five(g);
  if (g.sky) weather(g);
}
/** A puck that fell in comes back through the air, into whatever room there is in the middle. */
function back(g: Table, p: Puck) {
  let x = 0;
  let z = 0;
  let room = -1;
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) * 0.82;
    const v = i & 1 ? 0.7 : 0;
    let d = 9;
    for (const o of g.pucks) if (o !== p && o.out < 0) d = Math.min(d, Math.sqrt((o.x - u) * (o.x - u) + (o.z - v) * (o.z - v)));
    d -= Math.abs(Math.abs(u) - 1.9) * 0.12;
    if (g.pucks.length < 2) d = i === 4 ? 9 : 0;
    if (d > room + 0.01) {
      room = d;
      x = u;
      z = g.pucks.length < 2 ? 0 : v;
    }
  }
  Object.assign(p, {
    out: -1,
    air: 0.42,
    x,
    z,
    vx: 0,
    vz: 0,
    w: (rand(g) - 0.5) * 3,
    a: rand(g) * 3,
    heat: 0,
    tint: 0,
    m0: -1,
    m1: -1,
    t0: -9,
    t1: -9,
    bad: -9,
    risk: -1,
  });
  say(g, { k: "drop", p: p.id, x, z });
}
function beast(g: Table, p: Puck) {
  // it runs at one fire, and turns on the other when it has had enough or has eaten
  const dt = STEP;
  const dir = g.to ? -1 : 1;
  const want = g.to ? 3.141592653589793 : 0;
  p.a += clamp(want - p.a, -4.5 * dt, 4.5 * dt);
  if (g.t < g.lead || g.over >= 0) return;
  const turned = Math.abs(want - p.a) < 0.4 ? 1 : 0.2;
  const push = [1.6, 2, 2.22][g.level] * [0.95, 1.06, 1.17, 1.22, 1.25, 1.28, 1.31, 1.34][g.n - 1] * (g.rage ? 1.3 : 1) * turned;
  p.vz += dir * push * dt;
  p.vx += (sin(g.t * 1.3) * 1.6 - p.x * 0.5) * dt;
  g.turn -= dt;
  const flee = p.z * dir < -4.6;
  if (g.turn <= 0 || flee) {
    g.to = 1 - g.to;
    g.turn = (g.rage ? 7 : 9) + rand(g) * 3;
    say(g, { k: "turn", s: g.to, flee });
  }
  g.spit -= dt;
  if (g.spit <= 0) {
    g.spit = (g.rage ? 3 : 4.6) / Math.sqrt(0.6 + 0.4 * g.n) + rand(g) * 1.5;
    const c = g.pucks.find((o) => o.kind === ICE && o.out >= 0);
    if (c && turned === 1) {
      const a = (rand(g) - 0.5) * 0.9;
      Object.assign(c, {
        out: -1,
        x: clamp(p.x + sin(a) * 2, -4.2, 4.2),
        z: p.z + dir * (p.r + 0.75),
        vx: sin(a) * 4.4,
        vz: dir * (4.6 + p.vz * dir),
        w: (rand(g) - 0.5) * 6,
        a: rand(g) * 3,
        hp: 1.7 * Math.sqrt(g.size.flux),
        heat: 0,
        tint: 0,
      });
      say(g, { k: "spit", p: c.id, s: g.to, x: c.x, z: c.z });
    }
  }
  if (p.z * dir > L - p.r * 0.62) {
    g.lives--;
    g.cold[g.to] = 4;
    say(g, { k: "bite", s: g.to, x: p.x, z: p.z, left: g.lives });
    if (g.lives <= 0) {
      g.over = 3;
      g.q = 0;
      g.last = 1;
      g.by = g.to;
      say(g, { k: "over", s: 3 });
      return;
    }
    g.to = 1 - g.to;
    g.turn = 10;
    g.q = 0;
    g.by = 1 - g.to;
    Object.assign(p, { air: 0.7, x: 0, z: 0, vx: 0, vz: 0 });
  }
}
function five(g: Table) {
  // each stone has a ring of its own; slow enough and near enough, and it stays
  const dt = STEP;
  g.spin += dt * (g.round > 1 ? 0.05 * (g.round - 1) : 0);
  for (let i = 0; i < 5; i++) {
    const a = (i * 6.283185307179586) / 5 + g.spin;
    g.sockets[i].x = sin(a) * RING;
    g.sockets[i].z = -cos(a) * RING;
  }
  let home = 0;
  for (const p of g.pucks) {
    if (p.lock) {
      home++;
      continue;
    }
    if (p.out >= 0 || p.air > 0) continue;
    const q = g.sockets[p.id];
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const v = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
    if (d < 1.35 && v < 5) {
      p.vx += dx * 7 * dt;
      p.vz += dz * 7 * dt;
      p.vx *= 1 - 2.2 * dt;
      p.vz *= 1 - 2.2 * dt;
    }
    if (d < 0.4 && v < 2.4) {
      p.lock = 1;
      p.heat = 1;
      home++;
      g.score[0]++;
      say(g, { k: "home", p: p.id, x: q.x, z: q.z, n: home, m: g.t - p.t0 < g.t - p.t1 ? p.m0 : p.m1 });
    }
  }
  g.left -= dt;
  if (home === 5) {
    g.round++;
    g.left = Math.min(90, g.left + Math.max(6, 27 - 4 * g.round - g.n));
    g.q = 0;
    g.by = g.round & 1;
    say(g, { k: "ring", n: g.round });
    scatter(g);
  } else if (g.left <= 0) {
    g.left = 0;
    g.over = 4;
    g.q = 0;
    g.last = 1;
    say(g, { k: "over", s: 4 });
  }
}
function weather(g: Table) {
  // every so often: snow (beads cool fast), iron rain (more beads), lights out (a matter for the eyes only)
  const dt = STEP;
  if (g.wl > 0) {
    g.wl -= dt;
    if (g.wl <= 0) {
      g.wx = 0;
      say(g, { k: "clear" });
    }
    return;
  }
  g.wt -= dt;
  if (g.wt > 0 || g.late) return;
  g.wt = 20 + rand(g) * 8;
  const spare = g.beads.filter((b) => b.on === AWAY);
  let k = 1 + Math.floor(rand(g) * 3);
  if (k === 2 && !spare.length) k = rand(g) < 0.5 ? 1 : 3;
  g.wx = k;
  g.wl = k === 2 ? 3 : 9;
  say(g, { k: "sky", n: k });
  if (k === 2)
    spare.forEach((b, i) =>
      Object.assign(b, {
        on: LANE,
        by: i & 1,
        man: i & 1 ? g.n : 0,
        x: (rand(g) - 0.5) * 8,
        z: (rand(g) - 0.5) * 7,
        vx: (rand(g) - 0.5) * 2,
        vz: (rand(g) - 0.5) * 2,
        T: 1,
        m: 1.6,
        free: 0.2,
        fresh: -1,
        air: 0.35 + rand(g) * 1.3,
      }),
    );
}

/** How fast the evening runs just now: 1 as it is, 0 for the held breath of a goal, a third while a puck hangs on the lip. */
export function pace(g: Table) {
  const q = g.q;
  const end = g.n < 3 ? 2.1 : 1.2;
  const p = q < 0 ? 1 : q < 0.11 ? 0 : g.last ? 0.12 : q < end ? 0.1 : 0.1 + 0.9 * ease((q - end) / 0.6);
  return p * (1 + (0.36 - 1) * ease(g.breath));
}
/** One sixtieth of a second for everyone at the table. hands[i] is what the i-th person is doing: see `hand`. */
export function tick(g: Table, hands: ArrayLike<number>) {
  for (let i = 0; i < g.men.length; i++) {
    const v = hands[i];
    const S = g.men[i];
    S.want = (((v & 2047) - 1000) / 1000) * TURN;
    S.fire = (v >> 11) & 1;
  }
  g.k++;
  if (g.q >= 0) {
    g.q += TICK;
    if (!g.last && g.q > (g.n < 3 ? 2.7 : 1.8)) g.q = -1;
  }
  let lip = false;
  if (g.q < 0 && g.over < 0 && g.mode <= MILL && (g.n < 3 || Math.max(g.score[0], g.score[1]) >= (g.mode === MILL ? 1 : g.size.win - 1)))
    for (const p of g.pucks)
      if (p.out < 0 && !(p.air > 0) && Math.abs(p.z) > L - 1.15 && (p.z > 0 ? p.vz : -p.vz) > 0.25 && Math.abs(p.x) < 3.9) lip = true;
  g.breath = clamp(g.breath + (lip && g.held < 0.75 ? TICK * 9 : -TICK * 5), 0, 1);
  g.held = lip ? g.held + TICK : Math.max(0, g.held - TICK * 0.4);
  g.acc += pace(g) * 4;
  while (g.acc >= 1) {
    g.acc -= 1;
    step(g);
  }
}
/** What a hand is doing, in twelve bits: where it aims (-TURN..TURN) and whether it is firing. */
export const hand = (aim: number, fire: boolean) => (Math.round(clamp(aim / TURN, -1, 1) * 1000) + 1000) | (fire ? 2048 : 0);
/** Looking straight ahead, not firing. */
export const REST = 1000;

// ---------- the whole table as one row of numbers: to go back a moment and play it again, to hand it to a phone that has just joined, to check that two phones agree
/** The names of the fields that are one number. */
type Num<T> = { [K in keyof T]-?: T[K] extends number ? K : never }[keyof T];
const G1: Num<Table>[] = [
  "k",
  "a",
  "t",
  "late",
  "over",
  "q",
  "by",
  "last",
  "breath",
  "held",
  "acc",
  "left",
  "round",
  "streak",
  "run",
  "hp",
  "lives",
  "to",
  "turn",
  "spit",
  "rage",
  "wx",
  "wt",
  "wl",
  "spin",
];
const P1: Num<Puck>[] = [
  "x",
  "z",
  "a",
  "vx",
  "vz",
  "w",
  "m",
  "I",
  "heat",
  "tint",
  "out",
  "back",
  "air",
  "hp",
  "lock",
  "m0",
  "m1",
  "t0",
  "t1",
  "risk",
  "bad",
];
const M1: Num<Man>[] = [
  "aim",
  "want",
  "fire",
  "wait",
  "scoop",
  "idle",
  "kick",
  "shots",
  "hits",
  "hot",
  "best",
  "goals",
  "saves",
  "own",
  "lit",
];
/** How many numbers that row has. */
export const width = (g: Table) =>
  G1.length +
  6 +
  g.beads.length * 15 +
  g.pucks.length * P1.length +
  g.men.length * (M1.length + 13) +
  g.lamps.length * 2 +
  g.sockets.length * 2;
export function save(g: Table, o: Float64Array) {
  let i = 0;
  for (const k of G1) o[i++] = g[k];
  o[i++] = g.score[0];
  o[i++] = g.score[1];
  o[i++] = g.count[0];
  o[i++] = g.count[1];
  o[i++] = g.cold[0];
  o[i++] = g.cold[1];
  for (const b of g.beads) {
    o[i++] = b.on;
    o[i++] = b.side;
    o[i++] = b.by;
    o[i++] = b.man;
    o[i++] = b.to;
    o[i++] = b.x;
    o[i++] = b.z;
    o[i++] = b.vx;
    o[i++] = b.vz;
    o[i++] = b.T;
    o[i++] = b.m;
    o[i++] = b.a;
    o[i++] = b.free;
    o[i++] = b.fresh;
    o[i++] = b.air;
  }
  for (const p of g.pucks) for (const k of P1) o[i++] = p[k];
  for (const S of g.men) {
    for (const k of M1) o[i++] = S[k];
    o[i++] = S.load.length;
    for (let j = 0; j < 12; j++) o[i++] = j < S.load.length ? S.load[j] : -1;
  }
  for (const l of g.lamps) {
    o[i++] = l.own;
    o[i++] = l.h;
  }
  for (const q of g.sockets) {
    o[i++] = q.x;
    o[i++] = q.z;
  }
  return o;
}
export function load(g: Table, o: ArrayLike<number>) {
  let i = 0;
  for (const k of G1) g[k] = o[i++];
  g.score[0] = o[i++];
  g.score[1] = o[i++];
  g.count[0] = o[i++];
  g.count[1] = o[i++];
  g.cold[0] = o[i++];
  g.cold[1] = o[i++];
  for (const b of g.beads) {
    b.on = o[i++];
    b.side = o[i++];
    b.by = o[i++];
    b.man = o[i++];
    b.to = o[i++];
    b.x = o[i++];
    b.z = o[i++];
    b.vx = o[i++];
    b.vz = o[i++];
    b.T = o[i++];
    b.m = o[i++];
    b.a = o[i++];
    b.free = o[i++];
    b.fresh = o[i++];
    b.air = o[i++];
  }
  for (const p of g.pucks) for (const k of P1) p[k] = o[i++];
  for (const S of g.men) {
    for (const k of M1) S[k] = o[i++];
    const n = o[i++];
    S.load.length = 0;
    for (let j = 0; j < 12; j++, i++) if (j < n) S.load.push(o[i]);
  }
  for (const l of g.lamps) {
    l.own = o[i++];
    l.h = o[i++];
  }
  for (const q of g.sockets) {
    q.x = o[i++];
    q.z = o[i++];
  }
  return g;
}
const F = new Float64Array(1);
const U = new Uint32Array(F.buffer);
/** One number for the whole row: two phones that agree have the same. */
export function mark(row: ArrayLike<number>) {
  let h = 2166136261;
  for (let i = 0; i < row.length; i++) {
    F[0] = row[i] + 0;
    h = Math.imul(h ^ U[0], 16777619);
    h = Math.imul(h ^ U[1], 16777619);
  }
  return h >>> 0;
}
