import * as THREE from "three";

/**
 * What a player is made of: the shapes of each part of the body, clothes and hair, built here (no
 * model to download). A toy person: a big head, a T-shirt, shorts, bare shins, socks and trainers.
 *
 * Every corner of a shape carries the number of the colour it takes (`SLOT`): the crew (crew.ts)
 * draws everyone's left and right arms in one go, and looks each corner's colour up in the row of a
 * small table that belongs to that person. So one arm can be sleeve and skin at once, and fifteen
 * people cost as many draw calls as one.
 */

/** The colours a person has, by their place in the colour table (crew.ts). */
export const SLOT = { skin: 0, shirt: 1, trim: 2, shorts: 3, hair: 4, shoe: 5, white: 6, glow: 7, hat: 8 } as const;
export type Slot = keyof typeof SLOT;
export const SLOTS = 9;

/** The head: how far it reaches each way from its middle (metres), and the middle's height over the head joint. */
export const HEAD = { x: 0.164, y: 0.171, z: 0.162 };
export const HEAD_Y = 0.145;

/**
 * No hairstyle reaches further than this over the skull at the front, the top and the sides: the
 * bar's heights and the way under it are measured on this shell (figure.ts), so whoever wears what
 * goes under the same bar with the same finger of daylight. Behind the head hair may hang.
 */
export const SHELL = 0.034;

type Piece = [THREE.BufferGeometry, Slot];

/** Several shapes as one, each corner with its colour's number. The pieces are used up. */
export function join(...pieces: Piece[]) {
  let verts = 0;
  let corners = 0;
  for (const [g] of pieces) {
    verts += g.getAttribute("position").count;
    corners += g.index ? g.index.count : g.getAttribute("position").count;
  }
  const pos = new Float32Array(verts * 3);
  const nor = new Float32Array(verts * 3);
  const slot = new Float32Array(verts);
  const idx = new Uint16Array(corners);
  let v = 0;
  let c = 0;
  for (const [g, s] of pieces) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    pos.set(p.array as Float32Array, v * 3);
    nor.set(n.array as Float32Array, v * 3);
    slot.fill(SLOT[s], v, v + p.count);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[c++] = g.index.getX(i) + v;
    else for (let i = 0; i < p.count; i++) idx[c++] = i + v;
    v += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("slot", new THREE.BufferAttribute(slot, 1));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** A shape turned on a lathe from (radius, height) pairs, bottom to top; `x` and `z` make it wider or flatter. */
function turned(points: [number, number][], seg: number, x = 1, z = 1) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (x !== 1 || z !== 1) {
    g.scale(x, 1, z);
    g.computeVertexNormals();
    // (a lathe's first and last columns are the same place twice: the seam's normals are made one)
    const n = g.getAttribute("normal") as THREE.BufferAttribute;
    const rows = points.length;
    for (let i = 0; i < rows; i++) {
      const a = i;
      const b = seg * rows + i;
      const nx = n.getX(a) + n.getX(b);
      const ny = n.getY(a) + n.getY(b);
      const nz = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(a, nx / l, ny / l, nz / l);
      n.setXYZ(b, nx / l, ny / l, nz / l);
    }
  }
  return g;
}

/** A ball, squashed and put somewhere. */
function ball(r: number, at: [number, number, number], scale: [number, number, number] = [1, 1, 1], w = 12, h = 9) {
  const g = new THREE.SphereGeometry(r, w, h);
  g.scale(...scale);
  g.translate(...at);
  return g;
}

/** Part of a shell round the skull, `e` over it: from the crown down to `down` of the way (1: the chin), tipped back by `tip` radians, and only `from`..`to` of the way round (0 is the face, turning by the left ear; the whole way by default). */
function cap(e: number, down: number, tip = 0, w = 22, h = 10, from = 0, to = 1) {
  // (a sphere's first column is at -x; the face is at +z, a quarter turn on)
  const g = new THREE.SphereGeometry(1, w, h, Math.PI / 2 + from * Math.PI * 2, (to - from) * Math.PI * 2, 0, down * Math.PI);
  // (tipped while it's still round: a skull isn't, and a shell tipped after would cut into it)
  if (tip) g.rotateX(-tip);
  g.scale(HEAD.x + e, HEAD.y + e, HEAD.z + e);
  return g;
}

/** A ball of hair (or a bobble) on the skull: which way from the head's middle, how big, and how far it stands out over the skull at its furthest. */
function knob(dir: [number, number, number], r: number, out: number, scale: [number, number, number] = [1, 1, 1], w = 11, h = 8) {
  const l = Math.hypot(...dir);
  const s = out - r * Math.max(...scale);
  return ball(r, [(dir[0] / l) * (HEAD.x + s), (dir[1] / l) * (HEAD.y + s), (dir[2] / l) * (HEAD.z + s)], scale, w, h);
}

/** Hair that hangs: turned from (radius, how far down) pairs, flattened front to back by `flat`, its end swung back by `swing` metres. */
function hang(points: [number, number][], flat: number, swing: number, at: [number, number, number] = [0, 0, 0], seg = 12) {
  const g = turned(
    points.map(([r, y]): [number, number] => [r, -y]).reverse(),
    seg,
    1,
    flat,
  );
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const end = points[points.length - 1][1];
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - swing * (p.getY(i) / end) ** 2);
  g.translate(...at);
  g.computeVertexNormals();
  return g;
}

/** The way a Santa hat goes, from the head's middle: up, over to one side and hanging down behind; and where its brim is. */
export const HAT = { path: [[0, 0.07, -0.02], [0, 0.17, -0.045], [0.02, 0.262, -0.09], [0.09, 0.292, -0.15], [0.158, 0.225, -0.185]] as [number, number, number][], brim: 0.084, wide: 0.178, ball: 0.043 };
/** A Santa hat, for December (season.ts), over whatever hair there is. It isn't hair, so it may stand out past the shell: when somebody leans it hangs away behind them. */
export function santa() {
  const path = new THREE.CatmullRomCurve3(HAT.path.map((p) => new THREE.Vector3(...p)));
  const ALONG = 14;
  const ROUND = 16;
  const cone = new THREE.TubeGeometry(path, ALONG, 1, ROUND, false);
  const p = cone.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i <= ALONG; i++) {
    const c = path.getPointAt(i / ALONG);
    const r = 0.176 * (1 - i / ALONG) ** 0.72 + 0.02;
    for (let j = 0; j <= ROUND; j++) {
      const n = i * (ROUND + 1) + j;
      p.setXYZ(n, c.x + (p.getX(n) - c.x) * r, c.y + (p.getY(n) - c.y) * r, c.z + (p.getZ(n) - c.z) * r);
    }
  }
  cone.computeVertexNormals();
  const brim = new THREE.TorusGeometry(HAT.wide, 0.037, 9, 26);
  brim.rotateX(Math.PI / 2);
  brim.scale(1, 1.15, 0.985);
  // (up over the forehead, down behind)
  brim.rotateX(-0.2);
  brim.translate(0, HAT.brim, -0.006);
  return join([cone, "hat"], [brim, "white"], [ball(HAT.ball, HAT.path[4], [1, 1, 1], 12, 9), "white"]);
}

/** A paper cone, for New Year: from its foot on the crown of the head to its tip (metres from the head's middle), how wide its foot is, its bobble, and how many bands it has. */
export const CONE = { foot: [0, 0.128, -0.022], tip: [0.036, 0.372, -0.07], wide: 0.112, ball: 0.038, bands: 5 } as { foot: [number, number, number]; tip: [number, number, number]; wide: number; ball: number; bands: number };
/** The hat for New Year: a cone in the colour of its wearer's shirt with gold bands, tinsel round its foot and a bobble on top. */
export function cone() {
  const [foot, tip] = [CONE.foot, CONE.tip].map((p) => new THREE.Vector3(...p));
  const axis = tip.clone().sub(foot);
  const high = axis.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  const set = (g: THREE.BufferGeometry, up: number) => g.applyQuaternion(turn).translate(foot.x + axis.x * up, foot.y + axis.y * up, foot.z + axis.z * up);
  const pieces: Piece[] = [];
  for (let i = 0; i < CONE.bands; i++) {
    const [a, b] = [i / CONE.bands, (i + 1) / CONE.bands];
    pieces.push([set(new THREE.CylinderGeometry(CONE.wide * (1 - b), CONE.wide * (1 - a), high / CONE.bands, 18, 1, true), ((a + b) / 2) * high), i % 2 ? "hat" : "shirt"]);
  }
  const tinsel = new THREE.TorusGeometry(CONE.wide, 0.0125, 7, 24);
  tinsel.rotateX(Math.PI / 2);
  pieces.push([set(tinsel, 0), "hat"], [ball(CONE.ball, CONE.tip, [1, 1, 1], 11, 8), "white"]);
  return join(...pieces);
}

/** A hairstyle: what sits on the skull (it never leaves the shell but behind), and what hangs from the back of the head and swings, from its own fixing point. */
export type Hair = { on: THREE.BufferGeometry; tail?: THREE.BufferGeometry; pivot?: [number, number, number] };

/** The hairstyles, by number (looks.ts gives them out, a tap on someone goes to the next). */
export const HAIRS: (() => Hair)[] = [
  // short, swept up at the front
  () => ({
    on: join(
      [cap(0.01, 0.55, 0.66), "hair"],
      [cap(0.017, 0.27, 0.05), "hair"],
      [knob([0.02, 0.74, 0.74], 0.07, 0.034, [1.3, 0.8, 0.9], 14, 10), "hair"],
      [knob([0.42, 0.78, 0.6], 0.064, 0.034, [1.1, 0.9, 1], 14, 10), "hair"],
      [knob([-0.4, 0.78, 0.62], 0.06, 0.028, [1, 0.8, 1], 14, 10), "hair"],
      [knob([0.12, 0.95, 0.34], 0.08, 0.034, [1.3, 0.8, 1.2], 14, 10), "hair"],
    ),
  }),
  // a ponytail
  () => ({
    on: join([cap(0.009, 0.52, 0.72), "hair"], [cap(0.016, 0.34, 0.14), "hair"], [ball(0.036, [0, 0.088, -0.166]), "trim"]),
    tail: join([
      hang(
        [
          [0, -0.03],
          [0.026, -0.018],
          [0.034, 0.02],
          [0.05, 0.1],
          [0.05, 0.17],
          [0.032, 0.25],
          [0, 0.31],
        ],
        0.92,
        0.02,
      ),
      "hair",
    ]),
    pivot: [0, 0.088, -0.19],
  }),
  // two buns
  () => ({
    on: join(
      [cap(0.011, 0.54, 0.64), "hair"],
      [cap(0.017, 0.33, -0.05), "hair"],
      [ball(0.058, [0.112, 0.128, -0.066]), "hair"],
      [ball(0.058, [-0.112, 0.128, -0.066]), "hair"],
      [ball(0.04, [0.095, 0.108, -0.054], [1.12, 0.8, 1.12], 10, 7), "trim"],
      [ball(0.04, [-0.095, 0.108, -0.054], [1.12, 0.8, 1.12], 10, 7), "trim"],
    ),
  }),
  // a round cloud of curls
  () => {
    const bits: Piece[] = [[cap(0.009, 0.57, 0.62, 18, 9), "hair"]];
    const n = 62;
    for (let i = 0; i < n; i++) {
      // (points spread evenly over a ball, the ones over the face and the neck left out)
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (y < -0.45 || (z > 0.12 && y < 0.5) || (z > -0.25 && y < -0.05)) continue;
      bits.push([knob([x, y, z], 0.052, z < -0.1 ? 0.046 : 0.034, [1, 1, 1], 8, 6), "hair"]);
    }
    return { on: join(...bits) };
  },
  // a bob to the jaw, a straight fringe
  () => ({
    on: join([cap(0.02, 0.41, -0.12), "hair"], [cap(0.021, 0.74, 0, 22, 12, 0.155, 0.845), "hair"], [ball(0.056, [0.148, -0.062, 0.034], [0.55, 1.35, 1]), "hair"], [ball(0.056, [-0.148, -0.062, 0.034], [0.55, 1.35, 1]), "hair"]),
  }),
  // a cap, worn backwards
  () => {
    const brim = new THREE.CylinderGeometry(0.108, 0.116, 0.014, 16, 1, false, Math.PI / 2, Math.PI);
    brim.rotateX(0.2);
    brim.translate(0, 0.024, -0.138);
    return {
      on: join([cap(0.005, 0.56, 0.82), "hair"], [cap(0.018, 0.42, 0.12), "trim"], [cap(0.024, 0.05, 0.12, 10, 3), "shirt"], [brim, "trim"]),
    };
  },
  // long, down the back
  () => ({
    on: join([cap(0.013, 0.5, 0.5), "hair"], [cap(0.017, 0.7, 0, 22, 12, 0.2, 0.8), "hair"], [knob([0.36, 0.78, 0.6], 0.074, 0.03, [1.35, 0.7, 0.85], 14, 10), "hair"], [knob([-0.3, 0.88, 0.46], 0.074, 0.028, [1.3, 0.7, 1], 14, 10), "hair"]),
    tail: join([
      hang(
        [
          [0, -0.09],
          [0.08, -0.07],
          [0.134, 0],
          [0.142, 0.1],
          [0.13, 0.2],
          [0.1, 0.28],
          [0, 0.31],
        ],
        0.36,
        -0.01,
        [0, 0, 0],
        16,
      ),
      "hair",
    ]),
    pivot: [0, -0.03, -0.108],
  }),
  // cropped, a sweatband
  () => {
    const band = turned(
      [
        [1, -0.026],
        [1.03, -0.017],
        [1.03, 0.017],
        [1, 0.026],
      ],
      24,
    );
    band.scale(HEAD.x * 0.975, 1, HEAD.z * 0.975);
    band.rotateX(-0.16);
    band.translate(0, 0.06, 0.002);
    return { on: join([cap(0.008, 0.5, 0.52), "hair"], [band, "trim"]) };
  },
  // a topknot, the sides short
  () => ({
    on: join([cap(0.005, 0.56, 0.62), "hair"], [cap(0.014, 0.27, 0.36), "hair"], [ball(0.062, [0, 0.122, -0.112], [1, 0.92, 1]), "hair"], [ball(0.044, [0, 0.104, -0.088], [1.12, 0.6, 1.12], 12, 8), "trim"]),
  }),
  // two braids
  () => {
    const braid = (s: number): Piece[] => [
      [ball(0.037, [s * 0.128, -0.02, 0], [1, 1, 1], 9, 7), "hair"],
      [ball(0.035, [s * 0.139, -0.076, 0.004], [1, 1, 1], 9, 7), "hair"],
      [ball(0.032, [s * 0.144, -0.13, 0.006], [1, 1, 1], 9, 7), "hair"],
      [ball(0.018, [s * 0.146, -0.164, 0.006], [1.3, 0.8, 1.3], 9, 6), "trim"],
      [ball(0.025, [s * 0.146, -0.192, 0.006], [0.9, 1.2, 0.9], 9, 6), "hair"],
    ];
    return { on: join([cap(0.012, 0.52, 0.56), "hair"], [cap(0.018, 0.33, -0.12), "hair"]), tail: join(...braid(1), ...braid(-1)), pivot: [0, 0, 0] };
  },
];

/** The shell every hairstyle stays inside, but behind: what the bar's heights are measured on. */
export function hairShell() {
  return cap(SHELL, 0.6, 0.5, 18, 10);
}

/** The face: a patch of the front of the head for the drawn expressions (faces.ts), its picture's corners the patch's. */
export function facePatch() {
  const w = 1.9;
  const g = new THREE.SphereGeometry(1, 14, 12, Math.PI / 2 - w / 2, w, Math.PI * 0.3, Math.PI * 0.46);
  g.scale(HEAD.x + 0.0022, HEAD.y + 0.0022, HEAD.z + 0.0022);
  return g;
}

/** The body's parts. Every one hangs from its joint the way `buildFigure` (figure.ts) puts it. */
export function bodyShapes(thigh: number, shin: number, ankle: number) {
  // a T-shirt: loose at the hem, round shoulders, a collar
  const shirt = turned(
    [
      [0, -0.052],
      [0.138, -0.052],
      [0.15, -0.04],
      [0.147, 0.03],
      [0.143, 0.11],
      [0.148, 0.2],
      [0.156, 0.28],
      [0.157, 0.34],
      [0.148, 0.394],
      [0.128, 0.43],
      [0.088, 0.459],
      [0.046, 0.472],
    ],
    22,
    1.14,
    0.79,
  );
  const collar = turned(
    [
      [0.05, 0.462],
      [0.066, 0.466],
      [0.066, 0.482],
      [0.048, 0.486],
    ],
    16,
    1.1,
    0.95,
  );
  const hips = turned(
    [
      [0, -0.078],
      [0.07, -0.076],
      [0.124, -0.05],
      [0.142, -0.005],
      [0.14, 0.034],
      [0.12, 0.052],
      [0, 0.052],
    ],
    18,
    1.12,
    0.78,
  );
  const sleeve = turned(
    [
      [0, -0.146],
      [0.05, -0.147],
      [0.064, -0.144],
      [0.066, -0.13],
      [0.063, -0.05],
      [0.06, -0.012],
      [0.051, 0.02],
      [0.032, 0.04],
      [0, 0.047],
    ],
    14,
  );
  const cuff = turned(
    [
      [0.055, -0.15],
      [0.067, -0.148],
      [0.068, -0.136],
      [0.064, -0.13],
    ],
    12,
  );
  const arm = turned(
    [
      [0, -0.3],
      [0.026, -0.294],
      [0.038, -0.27],
      [0.041, -0.2],
      [0.042, -0.12],
      [0.036, -0.1],
    ],
    10,
  );
  const forearm = turned(
    [
      [0, -0.262],
      [0.026, -0.256],
      [0.032, -0.23],
      [0.038, -0.13],
      [0.041, -0.04],
      [0.04, 0.004],
      [0.028, 0.03],
      [0, 0.04],
    ],
    10,
  );
  const hand = join([ball(0.045, [0, -0.02, 0], [0.92, 1.12, 0.74], 10, 8), "skin"], [ball(0.019, [0, -0.006, 0.034], [0.95, 1.5, 0.95], 7, 6), "skin"]);
  const leg = turned(
    [
      [0, -thigh - 0.05],
      [0.034, -thigh - 0.042],
      [0.051, -thigh - 0.01],
      [0.054, -thigh + 0.05],
      [0.06, -thigh + 0.16],
      [0.062, -thigh + 0.24],
    ],
    12,
  );
  const shorts = turned(
    [
      [0, -0.262],
      [0.076, -0.264],
      [0.088, -0.258],
      [0.089, -0.244],
      [0.086, -0.12],
      [0.087, -0.03],
      [0.076, 0.03],
      [0.048, 0.062],
      [0, 0.074],
    ],
    14,
  );
  const hem = turned(
    [
      [0.08, -0.266],
      [0.09, -0.262],
      [0.0905, -0.246],
      [0.087, -0.24],
    ],
    14,
  );
  const calf = turned(
    [
      [0.03, -shin + 0.04],
      [0.036, -shin + 0.09],
      [0.052, -shin + 0.22],
      [0.053, -shin + 0.3],
      [0.05, -0.05],
      [0.048, 0.01],
      [0.034, 0.04],
      [0, 0.05],
    ],
    12,
  );
  const sock = turned(
    [
      [0.034, -shin - 0.02],
      [0.041, -shin + 0.0],
      [0.043, -shin + 0.07],
      [0.0435, -shin + 0.1],
      [0.037, -shin + 0.106],
    ],
    12,
  );
  // a trainer: a white sole, the upper in its colour, a white toe
  const sole = new THREE.CapsuleGeometry(0.05, 0.135, 3, 12);
  sole.rotateX(Math.PI / 2);
  sole.scale(1, 0.36, 1);
  sole.translate(0, -ankle + 0.0195, 0.052);
  const upper = new THREE.CapsuleGeometry(0.044, 0.1, 5, 12);
  upper.rotateX(Math.PI / 2);
  upper.scale(1, 0.92, 1);
  upper.translate(0, -ankle + 0.05, 0.036);
  const toe = ball(0.043, [0, -ankle + 0.039, 0.098], [1.02, 0.66, 0.9], 10, 7);
  // the phone on the chest, its screen lit
  const phone = new THREE.BoxGeometry(0.086, 0.168, 0.011);
  const screen = new THREE.PlaneGeometry(0.076, 0.156);
  screen.translate(0, 0, 0.0059);
  return {
    chest: join([shirt, "shirt"], [collar, "trim"]),
    // (the shirt's own ball at the waist: a chest bent far back would open a gap at the front)
    pelvis: join([hips, "shorts"], [ball(0.134, [0, 0.076, 0], [1.18, 0.84, 0.84], 16, 10), "shirt"]),
    head: join([ball(1, [0, 0, 0], [HEAD.x, HEAD.y, HEAD.z], 22, 16), "skin"], [ball(0.034, [HEAD.x - 0.003, -0.012, -0.004], [0.5, 1.05, 0.8], 8, 6), "skin"], [ball(0.034, [-HEAD.x + 0.003, -0.012, -0.004], [0.5, 1.05, 0.8], 8, 6), "skin"], [ball(0.018, [0, -0.026, HEAD.z + 0.001], [1.05, 0.9, 0.8], 8, 6), "skin"]),
    hair: join([hairShell(), "hair"]),
    eyes: facePatch(),
    neck: join([new THREE.CylinderGeometry(0.043, 0.048, 0.1, 10), "skin"]),
    upperArm: join([sleeve, "shirt"], [cuff, "trim"], [arm, "skin"]),
    forearm: join([forearm, "skin"]),
    hand,
    thigh: join([shorts, "shorts"], [hem, "trim"], [leg, "skin"]),
    shin: join([calf, "skin"], [sock, "white"]),
    foot: join([sole, "white"], [upper, "shoe"], [toe, "white"]),
    phone: join([phone, "shoe"], [screen, "glow"]),
  };
}
