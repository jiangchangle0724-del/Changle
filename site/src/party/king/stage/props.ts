/**
 * 国王游戏 · the things on the stage that aren't people: the lacquer cup with its slips, the crown,
 * the throne. Sizes are in people (one tall is one unit); every maker returns something standing on
 * the floor at 0, facing +z.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture, FACE, HUE, lathe, rounded, slab, type Kit } from "./kit";
import { clamp } from "./spring";

const TAU = Math.PI * 2;
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, at?: [number, number, number]) => {
  const o = new THREE.Mesh(g, m);
  if (at) o.position.set(...at);
  to.add(o);
  return o;
};
/** Everything of one stuff becomes one draw. */
const melt = (list: THREE.BufferGeometry[]) => {
  const flat = list.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    x.deleteAttribute("uv");
    x.deleteAttribute("uv1");
    return x;
  });
  const out = mergeGeometries(flat);
  for (const g of new Set([...list, ...flat])) g.dispose();
  return out;
};
const moved = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

/* ———————————————————————————— the crown ———————————————————————————— */

/** How high the crown stands at an angle: five points with a swoop between them. */
const POINTS = 5;
const peak = (a: number) => {
  const t = (((a / TAU) * POINTS) % 1 + 1) % 1;
  const k = 1 - Math.abs(2 * t - 1);
  return 0.135 + 0.31 * k ** 1.7;
};
/** the tip nearest the front is dead ahead */
const TURN = Math.PI / POINTS;
const R = 0.355;
const flare = (y: number) => R + y * 0.2;

function crownWall() {
  const steps = 200;
  const rows = 9;
  const thick = 0.034;
  const pos: number[] = [];
  const idx: number[] = [];
  // outside up, over the edge, and down the inside, as one skin
  const lane = rows * 2 + 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const h = peak(a);
    const put = (y: number, out: number) => {
      const r = flare(y) + out;
      pos.push(Math.sin(a + TURN) * r, y, Math.cos(a + TURN) * r);
    };
    for (let j = 0; j <= rows; j++) put((h * j) / rows, 0);
    put(h + thick * 0.42, -thick * 0.22);
    put(h + thick * 0.42, -thick * 0.78);
    for (let j = rows; j >= 0; j--) put((h * j) / rows, -thick);
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < lane - 1; j++) {
      const p = i * lane + j;
      idx.push(p, p + lane, p + 1, p + 1, p + lane, p + lane + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 皇冠: about 0.95 across, sits on a head at its own 0. */
export function makeCrown(kit: Kit) {
  const { keep, mat } = kit;
  const g = new THREE.Group();
  const gold: THREE.BufferGeometry[] = [crownWall()];
  const band = lathe(
    [
      [R - 0.03, -0.02],
      [R + 0.05, -0.02],
      [R + 0.062, 0.055],
      [R + 0.05, 0.13],
      [R - 0.01, 0.13],
    ],
    0.022,
    80,
  );
  gold.push(band);
  const bead = new THREE.SphereGeometry(1, 14, 10);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    gold.push(bead.clone().scale(0.016, 0.016, 0.016).translate(Math.sin(a) * (R + 0.056), 0.122, Math.cos(a) * (R + 0.056)));
  }
  for (let i = 0; i < POINTS; i++) {
    const a = ((i + 0.5) / POINTS) * TAU + TURN;
    const y = 0.135 + 0.31 + 0.035;
    gold.push(bead.clone().scale(0.066, 0.066, 0.066).translate(Math.sin(a) * (flare(y) - 0.012), y, Math.cos(a) * (flare(y) - 0.012)));
  }
  const goldGeo = keep(melt(gold));
  mesh(goldGeo, mat.gold, g);
  // the jewels: one under every point, one in every dip, like the site's own signal lights
  const gems = [HUE.pink, HUE.cyan, 0x4be38f, HUE.violet, HUE.pink].map((c) => keep(new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05 })));
  const cut = keep(new THREE.IcosahedronGeometry(1, 3));
  for (let i = 0; i < POINTS; i++) {
    const a = ((i + 0.5) / POINTS) * TAU + TURN;
    const m = mesh(cut, gems[i], g, [Math.sin(a) * (flare(0.2) + 0.012), 0.205, Math.cos(a) * (flare(0.2) + 0.012)]);
    m.scale.set(0.05, 0.062, 0.03);
    m.rotation.y = a;
    const b = (i / POINTS) * TAU + TURN;
    const n = mesh(cut, mat.pearl, g, [Math.sin(b) * (R + 0.062), 0.055, Math.cos(b) * (R + 0.062)]);
    n.scale.setScalar(0.032);
  }
  // the red cap inside
  const cap = keep(new THREE.SphereGeometry(0.335, 32, 16, 0, TAU, 0, Math.PI / 2));
  const c = mesh(cap, mat.velvet, g, [0, 0.03, 0]);
  c.scale.set(1.02, 0.78, 1.02);
  return g;
}

/** The crown as a flat outline, for what's stamped, printed or bent out of neon. x −1…1, y −0.62…0.66 */
export const CROWN_LINE: [number, number][] = [
  [-0.78, -0.5],
  [-0.98, 0.36],
  [-0.48, -0.02],
  [0, 0.62],
  [0.48, -0.02],
  [0.98, 0.36],
  [0.78, -0.5],
];
/** Paint that outline with rounded corners. */
export function crownPath(g: CanvasRenderingContext2D | Path2D, cx: number, cy: number, s: number, r = 0.09) {
  const p = CROWN_LINE.map(([x, y]) => [cx + x * s, cy - y * s] as const);
  const n = p.length;
  const mid = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const start = mid(p[n - 1], p[0]);
  g.moveTo(...start);
  for (let i = 0; i < n; i++) {
    const q = p[(i + 1) % n];
    const m = mid(p[i], q);
    g.arcTo(p[i][0], p[i][1], m[0], m[1], r * s);
    g.lineTo(...m);
  }
  g.closePath();
}

/* ———————————————————————————— the slips ———————————————————————————— */

export const SLIP = { w: 0.42, h: 1.78, d: 0.066, r: 0.17 };
const PX = 300;
const PY = Math.round((PX * SLIP.h) / SLIP.w);

function slipFace(draw: (g: CanvasRenderingContext2D) => void) {
  return canvasTexture(PX, PY, (g) => {
    const wood = g.createLinearGradient(0, 0, PX, PY);
    wood.addColorStop(0, "#fff6e2");
    wood.addColorStop(0.5, "#ffe7bd");
    wood.addColorStop(1, "#f6cf92");
    g.fillStyle = wood;
    g.fillRect(0, 0, PX, PY);
    // the grain, barely there
    for (let i = 0; i < 26; i++) {
      const x = ((i * 53) % PX) + 4;
      g.strokeStyle = `rgba(176, 112, 40, ${0.05 + (i % 4) * 0.022})`;
      g.lineWidth = 1 + (i % 3);
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 8, PY * 0.3, x - 10, PY * 0.7, x + 5, PY);
      g.stroke();
    }
    draw(g);
  });
}

/** What every slip shows the room: a red tip, a gold crown, all of them alike. */
function slipBack() {
  return slipFace((g) => {
    const red = g.createLinearGradient(0, 0, 0, PY * 0.5);
    red.addColorStop(0, "#f0264a");
    red.addColorStop(1, "#b30f36");
    g.fillStyle = red;
    g.fillRect(0, 0, PX, PY * 0.47);
    g.fillStyle = "#ffc24a";
    g.fillRect(0, PY * 0.47, PX, 12);
    g.fillStyle = "rgba(196, 23, 64, 0.85)";
    g.fillRect(0, PY * 0.47 + 26, PX, 5);
    g.strokeStyle = "rgba(255, 210, 120, 0.9)";
    g.lineWidth = 7;
    roundRect(g, 26, 26, PX - 52, PY * 0.47 - 52, 78);
    g.stroke();
    g.fillStyle = "#ffcf66";
    g.beginPath();
    crownPath(g, PX / 2, PY * 0.165, 78);
    g.fill();
    // a string of gold beads down to the band
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(PX / 2, PY * 0.27 + i * 46, 9 - i, 0, TAU);
      g.fill();
    }
  });
}

/** What only its owner sees: a number, or the crown. */
export function slipFront(n: number | "king") {
  return slipFace((g) => {
    const king = n === "king";
    const top = king ? ["#ffd676", "#ffab1f"] : ["#fffdf6", "#fff1d2"];
    const fill = g.createLinearGradient(0, 0, 0, PY * 0.6);
    fill.addColorStop(0, top[0]);
    fill.addColorStop(1, top[1]);
    g.fillStyle = fill;
    g.fillRect(0, 0, PX, PY * 0.62);
    g.fillStyle = king ? "#c41740" : "#e8304a";
    g.fillRect(0, PY * 0.62, PX, 12);
    g.strokeStyle = king ? "rgba(140, 20, 40, 0.55)" : "rgba(232, 48, 74, 0.6)";
    g.lineWidth = 6;
    roundRect(g, 24, 24, PX - 48, PY * 0.62 - 48, 80);
    g.stroke();
    if (king) {
      g.fillStyle = "#c41740";
      g.beginPath();
      crownPath(g, PX / 2, PY * 0.225, 104);
      g.fill();
      g.fillStyle = "#ffd676";
      for (const x of [-46, 0, 46]) {
        g.beginPath();
        g.arc(PX / 2 + x, PY * 0.225 + 30, 9, 0, TAU);
        g.fill();
      }
      g.fillStyle = "#c41740";
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.font = `900 118px ${FACE}`;
      g.fillText("王", PX / 2, PY * 0.475);
    } else {
      const s = String(n);
      const size = s.length > 1 ? 176 : 250;
      g.font = `900 ${size}px ${FACE}`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      const m = g.measureText(s);
      const wide = m.width > PX - 76 ? (PX - 76) / m.width : 1;
      g.save();
      g.translate(PX / 2, PY * 0.3 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      g.scale(wide, 1);
      g.fillStyle = "#d3143f";
      g.fillText(s, 0, 0);
      g.restore();
      // a line under it, so 6 and 9 are never mistaken
      if (n === 6 || n === 9) {
        g.fillStyle = "#d3143f";
        g.fillRect(PX / 2 - 60, PY * 0.3 + m.actualBoundingBoxAscent / 2 + 34, 120, 14);
      }
    }
  });
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export type Slip = { root: THREE.Group; front: THREE.Mesh; body: THREE.Mesh; back: THREE.Mesh; show(n: number | "king" | null): void };

/** The slips' shared shapes, and one slip after another. Its middle is at 0. */
export function makeSlips(kit: Kit) {
  const { keep, mat } = kit;
  const shape = rounded(SLIP.w, SLIP.h, SLIP.r);
  const body = keep(slab(shape, SLIP.d, 0.02, 10, 3));
  const face = keep(new THREE.ShapeGeometry(rounded(SLIP.w - 0.006, SLIP.h - 0.006, SLIP.r), 10));
  // the picture runs over the whole face
  const p = face.attributes.position;
  const uv = face.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / SLIP.w + 0.5, p.getY(i) / SLIP.h + 0.5);
  const backTex = keep(slipBack());
  // the one in hand carries its own light: it has to be read in a dark room, by one pair of eyes
  const paper = (map: THREE.Texture, lit: boolean) =>
    keep(new THREE.MeshPhysicalMaterial({ map, color: lit ? 0x8a8a8a : 0xdcdcdc, roughness: 0.55, clearcoat: lit ? 0.35 : 0.16, clearcoatRoughness: 0.4, ...(lit ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.62 } : {}) }));
  const backs = [false, true].map((lit) => paper(backTex, lit));
  const pics = new Map<number | "king", THREE.Texture>();
  const fronts = new Map<string, THREE.MeshPhysicalMaterial>();
  const frontOf = (n: number | "king", lit: boolean) => {
    const id = `${n}${lit}`;
    let m = fronts.get(id);
    if (!m) {
      let pic = pics.get(n);
      if (!pic) {
        pic = keep(slipFront(n));
        pics.set(n, pic);
      }
      m = paper(pic, lit);
      fronts.set(id, m);
    }
    return m;
  };
  const plain = keep(slipFace(() => {}));
  const blanks = [false, true].map((lit) => paper(plain, lit));
  return {
    one(lit = false): Slip {
      const root = new THREE.Group();
      const blank = blanks[Number(lit)];
      const b = mesh(body, mat.bamboo, root);
      const front = mesh(face, blank, root, [0, 0, SLIP.d / 2 + 0.004]);
      const back = mesh(face, backs[Number(lit)], root, [0, 0, -SLIP.d / 2 - 0.004]);
      back.rotation.y = Math.PI;
      return {
        root,
        body: b,
        front,
        back,
        show(n) {
          front.material = n === null ? blank : frontOf(n, lit);
        },
      };
    },
  };
}

/* ———————————————————————————— the cup ———————————————————————————— */

/** where the rim is, how wide the mouth, where a slip's foot stands */
export const CUP = { rim: 1.42, r: 0.68, floor: 0.48 };

export function makeCup(kit: Kit) {
  const { keep, mat } = kit;
  const g = new THREE.Group();
  // the little drum table it stands on
  const table = keep(
    lathe(
      [
        [0, 0],
        [0.86, 0],
        [0.92, 0.05],
        [0.85, 0.27],
        [0.91, 0.33],
        [0.91, 0.38],
        [0, 0.38],
      ],
      0.035,
      72,
    ),
  );
  mesh(table, mat.dark, g);
  // the cup: lacquer outside, dark inside
  const wall = keep(
    lathe(
      [
        [0, 0.39],
        [0.58, 0.39],
        [0.635, 0.47],
        [0.6, 0.92],
        [0.672, CUP.rim],
        [0.615, CUP.rim],
        [0.55, 0.92],
        [0.57, 0.52],
        [0, 0.46],
      ],
      0.04,
      84,
    ),
  );
  mesh(wall, mat.lacquer, g);
  const gold: THREE.BufferGeometry[] = [];
  const hoop = (r: number, y: number, t: number, flat = 1) => gold.push(new THREE.TorusGeometry(r, t, 12, 84).rotateX(Math.PI / 2).scale(1, flat, 1).translate(0, y, 0));
  hoop(0.644, CUP.rim, 0.04);
  hoop(0.652, 1.25, 0.013, 1.4);
  hoop(0.632, 0.48, 0.03);
  hoop(0.632, 0.6, 0.011, 1.4);
  hoop(0.905, 0.355, 0.026);
  hoop(0.89, 0.04, 0.026);
  // little gold studs round the table, like a drum's
  const stud = new THREE.SphereGeometry(0.034, 12, 8);
  for (let i = 0; i < 26; i++) gold.push(stud.clone().translate(Math.sin((i / 26) * TAU) * 0.872, 0.2, Math.cos((i / 26) * TAU) * 0.872));
  // the crown on its front, bent round it
  const badge = slab(crownShape(0.25, 0.1), 0.07, 0.03, 6, 5);
  const bp = badge.attributes.position;
  const bn = badge.attributes.normal;
  for (let i = 0; i < bp.count; i++) {
    const y = bp.getY(i) + 0.9;
    // (the wall leans: narrowest halfway up)
    const wall = 0.6 + 0.07 * clamp((y - 0.92) / 0.5) + 0.033 * clamp((0.92 - y) / 0.45);
    const a = bp.getX(i) / wall;
    const r = wall + 0.012 + bp.getZ(i);
    bp.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
    // its own bevels, turned with the wall; the flat of it swells a little, as beaten gold does
    const nx = bn.getX(i) + (bn.getZ(i) > 0.9 ? (a * 0.9) / 1 : 0);
    const ny = bn.getY(i) + (bn.getZ(i) > 0.9 ? (y - 0.9) * 1.6 : 0);
    const nz = bn.getZ(i);
    const l = Math.hypot(nx, ny, nz) || 1;
    bn.setXYZ(i, (nx * Math.cos(a) + nz * Math.sin(a)) / l, ny / l, (nz * Math.cos(a) - nx * Math.sin(a)) / l);
  }
  gold.push(badge);
  mesh(keep(melt(gold)), mat.gold, g);
  const shadow = mesh(kit.flat, kit.shade, g, [0, 0.014, 0.05]);
  shadow.scale.set(2.8, 1, 2.6);
  shadow.renderOrder = 1;
  return g;
}

/** arcTo for a three.js shape: the corner as a curve through it (small corners, near enough round). */
function arcOn(s: THREE.Shape) {
  return (x1: number, y1: number, x2: number, y2: number, r: number) => {
    const { x, y } = s.currentPoint;
    const rr = Math.abs(r);
    const a = Math.hypot(x1 - x, y1 - y) || 1;
    const b = Math.hypot(x2 - x1, y2 - y1) || 1;
    const k = Math.min(rr, a, b);
    s.lineTo(x1 + ((x - x1) / a) * k, y1 + ((y - y1) / a) * k);
    s.quadraticCurveTo(x1, y1, x1 + ((x2 - x1) / b) * k, y1 + ((y2 - y1) / b) * k);
  };
}

/** The crown as a flat plate `s` half as wide, for a badge or a sign. */
export function crownShape(s: number, r = 0.09) {
  const out = new THREE.Shape();
  crownPath({ moveTo: (x: number, y: number) => out.moveTo(x, y), lineTo: (x: number, y: number) => out.lineTo(x, y), closePath: () => out.closePath(), arcTo: arcOn(out) } as unknown as Path2D, 0, 0, s, r);
  // (a canvas counts y down)
  const flip = new THREE.Shape(out.getPoints(6).map((p) => new THREE.Vector2(p.x, -p.y)));
  return flip;
}

/* ———————————————————————————— the throne ———————————————————————————— */

/** how high the king sits */
export const SEAT = 0.66;

const arch = (w: number, h: number, dip = 0) => {
  const s = new THREE.Shape();
  const x = w / 2;
  s.moveTo(-x, 0);
  s.lineTo(x, 0);
  s.lineTo(x, h * 0.62);
  s.bezierCurveTo(x, h * 0.9, x * 0.5, h * (0.93 - dip), 0, h);
  s.bezierCurveTo(-x * 0.5, h * (0.93 - dip), -x, h * 0.9, -x, h * 0.62);
  s.closePath();
  return s;
};

export function makeThrone(kit: Kit) {
  const { keep, mat } = kit;
  const g = new THREE.Group();
  const gold: THREE.BufferGeometry[] = [];
  // the back's gold frame: a round moulding, so it always has a bright edge somewhere
  const frame = arch(1.76, 2.5);
  frame.holes.push(new THREE.Path(arch(1.64, 2.38).getPoints(20)));
  const f = new THREE.ExtrudeGeometry(frame, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.095, bevelSegments: 9, curveSegments: 20 });
  gold.push(moved(f, 0, 0.5, -0.52));
  // pearls all the way round it
  const line = new THREE.CurvePath<THREE.Vector3>();
  {
    const x = 0.85;
    const h = 2.44;
    const at = (px: number, py: number) => new THREE.Vector3(px, py, 0);
    line.add(new THREE.LineCurve3(at(x, 0), at(x, h * 0.62)));
    line.add(new THREE.CubicBezierCurve3(at(x, h * 0.62), at(x, h * 0.9), at(x * 0.5, h * 0.93), at(0, h)));
    line.add(new THREE.CubicBezierCurve3(at(0, h), at(-x * 0.5, h * 0.93), at(-x, h * 0.9), at(-x, h * 0.62)));
    line.add(new THREE.LineCurve3(at(-x, h * 0.62), at(-x, 0)));
  }
  const pearl = new THREE.SphereGeometry(0.036, 12, 8);
  const pearls = Array.from({ length: 53 }, (_, i) => {
    const q = line.getPointAt(i / 52);
    return pearl.clone().translate(q.x, q.y + 0.5, -0.35);
  });
  pearl.dispose();
  mesh(keep(melt(pearls)), mat.pearl, g);
  // its quilted middle: buttons where the stitches cross
  const W = 1.62;
  const H = 2.26;
  const quilt = new THREE.PlaneGeometry(W, H, 56, 78);
  const q = quilt.attributes.position;
  const inside = arch(W, H).getPoints(24);
  const top = (x: number) => {
    // how high the arch is over x
    let y = 0;
    for (let i = 1; i < inside.length; i++) {
      const a = inside[i - 1];
      const b = inside[i];
      if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) y = Math.max(y, a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x));
    }
    return y;
  };
  const cell = 0.36;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i);
    const v = (q.getY(i) + H / 2) / H;
    const y = v * Math.max(0.3, top(clamp(x, -W / 2 + 0.002, W / 2 - 0.002)));
    const u1 = (x + y) / cell;
    const u2 = (x - y) / cell;
    const bump = Math.abs(Math.sin((u1 * Math.PI) / 1)) ** 0.5 * Math.abs(Math.sin((u2 * Math.PI) / 1)) ** 0.5;
    const edge = clamp(Math.min(W / 2 - Math.abs(x), 1) / 0.12) * clamp(v / 0.05) * clamp((1 - v) / 0.05);
    q.setXYZ(i, x, y + 0.45, -0.52 + 0.16 * edge * (0.35 + 0.65 * bump));
  }
  quilt.computeVertexNormals();
  mesh(keep(quilt), mat.velvet, g);
  const knob = new THREE.SphereGeometry(0.036, 14, 10);
  for (let a = -4; a <= 4; a++)
    for (let b = 0; b <= 12; b++) {
      if ((a + b) % 2) continue;
      const x = (a * cell) / 2;
      const y = (b * cell) / 2;
      if (Math.abs(x) > W / 2 - 0.14 || y < 0.5 || y > top(x) - 0.16) continue;
      gold.push(knob.clone().scale(1, 1, 0.7).translate(x, y + 0.45, -0.45));
    }
  // a crown for its crest, a ball on each shoulder
  gold.push(moved(slab(crownShape(0.3, 0.1), 0.12, 0.03, 6, 4), 0, 3.24, -0.5));
  const ball = new THREE.SphereGeometry(1, 24, 16);
  gold.push(ball.clone().scale(0.1, 0.1, 0.1).translate(0, 3.53, -0.5));
  for (const s of [-1, 1]) {
    gold.push(ball.clone().scale(0.05, 0.05, 0.05).translate(0.29 * s, 3.37, -0.5));
    gold.push(ball.clone().scale(0.13, 0.13, 0.13).translate(0.9 * s, 2.22, -0.5));
    // the arms: a post, a scroll at the front
    gold.push(new THREE.CapsuleGeometry(0.095, 0.78, 8, 18).rotateX(Math.PI / 2).translate(0.86 * s, 1.1, 0.02));
    gold.push(new THREE.CapsuleGeometry(0.085, 0.5, 8, 18).translate(0.86 * s, 0.8, 0.4));
    gold.push(ball.clone().scale(0.15, 0.15, 0.15).translate(0.86 * s, 1.13, 0.45));
    gold.push(ball.clone().scale(0.13, 0.1, 0.13).translate(0.8 * s, 0.08, 0.5));
    gold.push(ball.clone().scale(0.13, 0.1, 0.13).translate(0.8 * s, 0.08, -0.5));
  }
  // the box under the seat
  const base = slab(rounded(1.86, 0.42, 0.1), 1.24, 0.05, 6, 4);
  mesh(keep(moved(base, 0, 0.32, -0.02)), mat.dark, g);
  gold.push(moved(slab(rounded(1.9, 0.09, 0.04), 1.28, 0.03, 4, 3), 0, 0.5, -0.02));
  mesh(keep(melt(gold)), mat.gold, g);
  // the cushion, puffed
  const seat = new THREE.BoxGeometry(1.6, 0.2, 1.1, 30, 6, 22);
  const sp = seat.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i) / 0.8;
    const y = sp.getY(i) / 0.1;
    const z = sp.getZ(i) / 0.55;
    const e = (1 - Math.abs(x) ** 5) * (1 - Math.abs(z) ** 5);
    sp.setXYZ(i, x * 0.8 * (1 - 0.045 * y * y), y * (0.045 + 0.09 * Math.max(0, e) ** 0.6), z * 0.55 * (1 - 0.06 * y * y));
  }
  seat.computeVertexNormals();
  mesh(keep(moved(seat, 0, 0.58, 0.04)), mat.velvet, g);
  return g;
}

/* ———————————————————————————— a lantern ———————————————————————————— */

/** A round paper lantern: what glows, and its gold caps with a tassel, as two shapes to repeat. */
export function lanternShapes() {
  const paper = new THREE.SphereGeometry(0.42, 64, 14);
  const p = paper.attributes.position;
  const col = new Float32Array(p.count * 3);
  const hot = new THREE.Color(0xffa13d);
  const red = new THREE.Color(0xb80f36);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const rib = 1 - 0.035 * Math.abs(Math.sin(a * 8)) ** 6;
    p.setXYZ(i, x * rib, y * 0.82, z * rib);
    // brighter in its middle, as lit from inside
    const seam = Math.abs(Math.sin(a * 8)) ** 0.35;
    c.copy(red).lerp(hot, clamp(1 - ((y + 0.08) / 0.4) ** 2) ** 1.5 * 0.66 * (0.35 + 0.65 * seam));
    col.set([c.r, c.g, c.b], i * 3);
  }
  paper.computeVertexNormals();
  paper.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const cap = lathe([[0, 0.05], [0.16, 0.05], [0.19, 0], [0.16, -0.05], [0, -0.05]], 0.02, 24);
  const trim = melt([cap.clone().translate(0, 0.345, 0), cap.clone().translate(0, -0.345, 0), new THREE.SphereGeometry(0.05, 12, 8).translate(0, -0.45, 0), new THREE.CylinderGeometry(0.03, 0.075, 0.42, 12).translate(0, -0.68, 0), new THREE.CylinderGeometry(0.008, 0.008, 8, 5).translate(0, 4.35, 0)]);
  cap.dispose();
  return { paper, trim };
}
