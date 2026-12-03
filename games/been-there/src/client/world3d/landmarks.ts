// Each city's landmark as a little model on its space (the board's 3D layer, world3d/main.ts): the
// pyramids on Cairo, the Eiffel Tower on Paris… Built from simple solids in board units (about 30 tall),
// front to +z (out to the table's edge), standing on y = 0, and merged into a few meshes for the whole
// board, so the 22 of them cost a handful of draws.
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
  type MeshStandardMaterialParameters,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const M = (
  color: string,
  rough = 0.75,
  metal = 0,
  extra: MeshStandardMaterialParameters = {},
) =>
  new MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: metal,
    ...extra,
  });
/** The palette: matte stone and paint, a little metal and glass. */
const P = {
  sand: M("#d8c49c"),
  stone: M("#b79e78"),
  white: M("#ece6da", 0.6),
  concrete: M("#c7c2b8"),
  granite: M("#9a9184"),
  dark: M("#3b3f47", 0.6),
  iron: M("#6a5a4b", 0.55, 0.35),
  copper: M("#6aa892", 0.6, 0.15),
  red: M("#cf4a2f", 0.55),
  blue: M("#3557a8", 0.5),
  gold: M("#d6ad3f", 0.35, 0.7),
  glass: M("#8fb2d4", 0.22, 0.55),
  silver: M("#b9c4cf", 0.3, 0.6),
  brick: M("#a2553f"),
  grass: M("#4e7a4b", 0.9),
  rock: M("#7c8577", 0.9),
  pink: M("#d35b8c", 0.35, 0.3),
  salmon: M("#c78b6e"),
  lead: M("#6f7e8d", 0.5, 0.3),
  black: M("#1d1f24", 0.5),
  cloud: M("#f4f6f8", 0.95, 0, { transparent: true, opacity: 0.85 }),
  pine: M("#2f5e3a", 0.9),
  wood: M("#6b4a32", 0.9),
  bulb: M("#fff1c4", 0.4, 0, { emissive: "#ffd27a", emissiveIntensity: 1 }),
};

type Part = Mesh;
const at = (m: Mesh, x = 0, y = 0, z = 0) => {
  m.position.set(x, y, z);
  return m;
};
const box = (
  w: number,
  h: number,
  d: number,
  m: Material,
  x = 0,
  y = 0,
  z = 0,
) => at(new Mesh(new BoxGeometry(w, h, d), m), x, y + h / 2, z);
const cyl = (
  rt: number,
  rb: number,
  h: number,
  m: Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 16,
) => at(new Mesh(new CylinderGeometry(rt, rb, h, seg), m), x, y + h / 2, z);
const cone = (
  r: number,
  h: number,
  m: Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 16,
) => at(new Mesh(new ConeGeometry(r, h, seg), m), x, y + h / 2, z);
const ball = (r: number, m: Material, x = 0, y = 0, z = 0) =>
  at(new Mesh(new SphereGeometry(r, 16, 10), m), x, y, z);
/** A square-cut taper (a frustum on four sides), its faces square to x and z. */
const taper = (
  rb: number,
  rt: number,
  h: number,
  m: Material,
  x = 0,
  y = 0,
  z = 0,
) => {
  const mesh = cyl(rt * Math.SQRT2, rb * Math.SQRT2, h, m, x, y, z, 4);
  mesh.rotation.y = Math.PI / 4;
  return mesh;
};
/** A dome: the top half of a ball. */
const dome = (r: number, m: Material, x = 0, y = 0, z = 0, sy = 1) => {
  const mesh = at(
    new Mesh(new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m),
    x,
    y,
    z,
  );
  mesh.scale.y = sy;
  return mesh;
};
/** A beam from a to b, w thick. */
const beam = (
  a: [number, number, number],
  b: [number, number, number],
  w: number,
  m: Material,
) => {
  const va = new Vector3(...a),
    vb = new Vector3(...b);
  const len = va.distanceTo(vb);
  const mesh = new Mesh(new BoxGeometry(w, len, w), m);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.copy(
    new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      vb.clone().sub(va).normalize(),
    ),
  );
  return mesh;
};
const lathe = (
  pts: [number, number][],
  m: Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 16,
) =>
  at(
    new Mesh(
      new LatheGeometry(
        pts.map(([r, h]) => new Vector2(r, h)),
        seg,
      ),
      m,
    ),
    x,
    y,
    z,
  );
const extrude = (
  shape: Shape,
  depth: number,
  m: Material,
  x = 0,
  y = 0,
  z = 0,
) => {
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return at(new Mesh(g, m), x, y, z);
};
const poly = (pts: [number, number][]) =>
  new Shape(pts.map(([x, y]) => new Vector2(x, y)));

function pyramid(w: number, h: number, x: number, z: number) {
  const m = cone(w * Math.SQRT1_2, h, P.sand, x, 0, z, 4);
  m.rotation.y = Math.PI / 4;
  return m;
}

/** The parts of each city's landmark. */
const BUILD: Record<string, (flying?: boolean) => Part[]> = {
  cairo: () => [
    pyramid(17, 14, -3, -2),
    pyramid(13, 10.5, 6, 3.5),
    pyramid(7.5, 6, -7.5, 6.5),
  ],
  capetown: () => {
    const hill = extrude(
      poly([
        [-14, 0],
        [-12, 6],
        [-10.5, 13],
        [-9, 15],
        [9, 15],
        [10.5, 13],
        [12.5, 6],
        [14, 0],
      ]),
      10,
      P.rock,
    );
    const cloth = ball(1, P.cloud, 0, 15.6, 0);
    cloth.scale.set(9.5, 1.4, 4.6);
    return [hill, cloth];
  },
  buenosaires: () => [
    box(8, 1.6, 8, P.white),
    taper(1.6, 1.05, 26, P.white, 0, 1.6),
    pyramid(2.2, 3, 0, 0).translateY(27.6),
  ],
  mexicocity: () => [
    box(20, 4, 20, P.stone),
    box(15, 4, 15, P.stone, 0, 4),
    box(10.5, 4, 10.5, P.stone, 0, 8),
    box(6.5, 3, 6.5, P.stone, 0, 12),
    box(4, 3, 4, P.dark, 0, 15),
    box(3, 15, 1.2, P.sand, 0, 0, 8.6).rotateX(-0.66).translateZ(-1),
  ],
  rio: () => [
    dome(10, P.grass, 0, 0, 0, 1.1),
    box(2.6, 2.6, 2.6, P.concrete, 0, 10.6),
    cyl(0.9, 1.7, 9, P.white, 0, 13.2),
    box(12, 1.2, 1.2, P.white, 0, 20),
    ball(1.15, P.white, 0, 23),
  ],
  istanbul: () => [
    box(14, 7, 12, P.salmon),
    dome(5.6, P.lead, 0, 7),
    dome(3.2, P.lead, 0, 7, 5.2, 0.8),
    ...[
      [-8, -7],
      [8, -7],
      [-8, 7],
      [8, 7],
    ].flatMap(([x, z]) => [
      cyl(0.6, 0.8, 21, P.white, x, 0, z, 10),
      cone(0.85, 3.4, P.lead, x, 21, z, 10),
    ]),
  ],
  mumbai: () => {
    const s = poly([
      [-11, 0],
      [11, 0],
      [11, 18],
      [-11, 18],
    ]);
    const hole = new Path();
    hole.moveTo(-4, 0);
    hole.lineTo(4, 0);
    hole.lineTo(4, 9);
    hole.absarc(0, 9, 4, 0, Math.PI, false);
    hole.lineTo(-4, 0);
    s.holes.push(hole);
    return [
      extrude(s, 7, P.sand),
      ...[
        [-9, -2.2],
        [9, -2.2],
        [-9, 2.2],
        [9, 2.2],
      ].flatMap(([x, z]) => [
        box(3, 3.4, 2.6, P.sand, x, 18, z),
        dome(1.4, P.sand, x, 21.4, z),
      ]),
      dome(3.4, P.sand, 0, 18, 0, 0.9),
    ];
  },
  dubai: () => {
    const parts: Part[] = [];
    let y = 0;
    for (const [r, h] of [
      [4.4, 7],
      [3.6, 6.5],
      [2.9, 6],
      [2.3, 5.5],
      [1.7, 4.6],
      [1.2, 4],
    ]) {
      parts.push(cyl(r * 0.92, r, h, P.silver, 0, y, 0, 6));
      y += h;
    }
    parts.push(cone(0.85, 6.5, P.silver, 0, y, 0, 6));
    return parts;
  },
  lasvegas: () => {
    const sign = extrude(
      poly([
        [-9, 0],
        [0, 5.6],
        [9, 0],
        [0, -5.6],
      ]),
      1,
      P.white,
      0,
      13,
      0,
    );
    const face = new Mesh(new BoxGeometry(1, 1, 1), vegasFace());
    face.scale.set(13, 7.4, 0.2);
    face.position.set(0, 13, 0.62);
    face.rotation.z = 0;
    const star = extrude(starShape(2.4, 1.1), 0.9, P.red, 0, 20.4, 0);
    const bulbs = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const c = Math.cos(a),
        sn = Math.sin(a);
      // round the diamond's edge
      const k = 1 / (Math.abs(c) / 9 + Math.abs(sn) / 5.6);
      return ball(0.45, P.bulb, c * k * 0.93, 13 + sn * k * 0.93, 0.7);
    });
    return [
      cyl(0.45, 0.5, 13, P.white, -4, 0),
      cyl(0.45, 0.5, 13, P.white, 4, 0),
      sign,
      face,
      star,
      ...bulbs,
    ];
  },
  vancouver: () => {
    const sw = at(
      new Mesh(new IcosahedronGeometry(6.4, 1), P.silver),
      3,
      9.4,
      2,
    );
    return [
      box(11, 3, 11, P.concrete, 3, 0, 2),
      sw,
      cyl(1.1, 1.3, 24, P.concrete, -7, 0, -5),
      cyl(3, 3, 2.4, P.glass, -7, 24, -5),
      cyl(0.25, 0.25, 4, P.concrete, -7, 26.4, -5),
      cyl(0.5, 0.6, 2.5, P.wood, -8, 0, 7),
      cone(2.8, 9, P.pine, -8, 2.5, 7, 10),
    ];
  },
  newyork: () => {
    const arm = beam([1.4, 20.5, 0], [2.4, 27, 0.4], 0.9, P.copper);
    return [
      box(9.5, 7, 9.5, P.granite),
      box(7.5, 4.5, 7.5, P.granite, 0, 7),
      cyl(1.6, 2.6, 10.5, P.copper, 0, 11.5),
      ball(1.3, P.copper, 0, 23.4),
      cyl(1.7, 1.7, 0.5, P.copper, 0, 24.2),
      ...Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + ((i - 2) / 4) * Math.PI * 0.9;
        return cone(
          0.25,
          1.4,
          P.copper,
          Math.sin(a) * 1.6,
          24.5,
          Math.cos(a) * 1.6 + 0.2,
          6,
        );
      }),
      arm,
      cone(0.7, 1.4, P.gold, 2.45, 27.2, 0.4, 8),
      ball(0.6, P.bulb, 2.45, 29.2, 0.4),
      box(1.4, 2.2, 0.5, P.copper, -1.9, 17, 1.2),
    ];
  },
  tokyo: () => {
    const legs = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) =>
      beam([sx * 7, 0, sz * 7], [sx * 1.3, 25, sz * 1.3], 1.1, P.red),
    );
    const mid = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) =>
      beam([sx * 4.3, 12, sz * 4.3], [sx * 1.3, 25, sz * 1.3], 0.7, P.white),
    );
    return [
      ...legs,
      ...mid,
      box(9, 1.6, 9, P.white, 0, 11),
      box(4.4, 1.2, 4.4, P.white, 0, 20),
      cyl(0.5, 1.3, 6, P.red, 0, 25, 0, 8),
      cyl(0.18, 0.4, 7, P.white, 0, 31, 0, 6),
    ];
  },
  beijing: () => [
    cyl(11, 11, 1.4, P.white, 0, 0, 0, 24),
    cyl(9.4, 9.4, 1.4, P.white, 0, 1.4, 0, 24),
    cyl(7.8, 7.8, 1.4, P.white, 0, 2.8, 0, 24),
    cyl(5, 5, 4, P.red, 0, 4.2, 0, 20),
    cone(7.4, 3, P.blue, 0, 8.2, 0, 20),
    cyl(4, 4, 2.4, P.red, 0, 11.2, 0, 20),
    cone(6, 2.6, P.blue, 0, 13.6, 0, 20),
    cyl(3, 3, 2, P.red, 0, 16.2, 0, 20),
    cone(4.6, 3.4, P.blue, 0, 18.2, 0, 20),
    ball(0.9, P.gold, 0, 22.2),
  ],
  shanghai: () => [
    ...[0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2;
      return beam(
        [Math.sin(a) * 6, 0, Math.cos(a) * 6],
        [0, 9, 0],
        0.9,
        P.concrete,
      );
    }),
    cyl(1.1, 1.3, 30, P.concrete),
    ball(4.2, P.pink, 0, 9.5),
    ball(3, P.pink, 0, 23),
    ball(1.3, P.pink, 0, 29),
    cyl(0.3, 0.7, 8, P.silver, 0, 30, 0, 8),
  ],
  bangkok: () => {
    const prang = (s: number, x: number, z: number) =>
      lathe(
        [
          [0, 0],
          [5.4 * s, 0],
          [5.4 * s, 2.5 * s],
          [4.2 * s, 2.5 * s],
          [4.2 * s, 5 * s],
          [3.5 * s, 7 * s],
          [3.2 * s, 11 * s],
          [2.6 * s, 16 * s],
          [2 * s, 20 * s],
          [1.2 * s, 24 * s],
          [0.5 * s, 27 * s],
          [0.15 * s, 30 * s],
          [0, 31 * s],
        ],
        P.white,
        x,
        0,
        z,
        12,
      );
    return [
      box(17, 1.6, 17, P.concrete),
      prang(1, 0, 0).translateY(1.6),
      ...[
        [-6.5, -6.5],
        [6.5, -6.5],
        [-6.5, 6.5],
        [6.5, 6.5],
      ].map(([x, z]) => prang(0.36, x, z).translateY(1.6)),
    ];
  },
  sydney: () => {
    const sail = (r: number, h: number, x: number, lean: number) => {
      const g = new SphereGeometry(r, 14, 8, 0, Math.PI, 0, Math.PI / 2);
      const m = new Mesh(g, P.white);
      m.scale.set(1, h / r, 0.62);
      m.position.set(x, 3, 0);
      m.rotation.set(0, -Math.PI / 2, lean);
      return m;
    };
    return [
      box(24, 3, 12, P.stone),
      sail(6, 13, -6, 0.1),
      sail(5.4, 11.5, 0, 0.1),
      sail(4.4, 9, 5.6, 0.1),
      sail(3.2, 6, 9.6, 0.08),
    ];
  },
  singapore: () => [
    box(4.2, 24, 6, P.glass, -9),
    box(4.2, 24, 6, P.glass, 0),
    box(4.2, 24, 6, P.glass, 9),
    box(32, 1.8, 5, P.white, 1.6, 24),
    box(4, 1.2, 4, P.grass, 14, 25.8),
  ],
  venice: () => {
    const gondola = box(9, 0.9, 1.6, P.black, 7.5, 0, 6.5);
    return [
      box(5, 21, 5, P.brick),
      box(5.4, 4, 5.4, P.white, 0, 21),
      box(5, 2, 5, P.brick, 0, 25),
      taper(2.6, 0.2, 8, P.copper, 0, 27),
      ball(0.6, P.gold, 0, 35.4),
      gondola,
      cyl(0.25, 0.25, 2.4, P.black, 11.6, 0.6, 6.5, 6),
    ];
  },
  paris: () => {
    const legs = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].flatMap(([sx, sz]) => [
      beam([sx * 7.5, 0, sz * 7.5], [sx * 4.2, 9, sz * 4.2], 1.6, P.iron),
      beam([sx * 4.2, 9, sz * 4.2], [sx * 1.5, 20, sz * 1.5], 1.1, P.iron),
    ]);
    const arches = [0, 1, 2, 3].map((i) => {
      const t = new Mesh(new TorusGeometry(4.6, 0.45, 6, 16, Math.PI), P.iron);
      const a = (i * Math.PI) / 2;
      t.position.set(Math.sin(a) * 6.2, 0.6, Math.cos(a) * 6.2);
      t.rotation.y = a;
      return t;
    });
    return [
      ...legs,
      ...arches,
      box(11.5, 1, 11.5, P.iron, 0, 8.5),
      box(5.6, 0.8, 5.6, P.iron, 0, 16.5),
      taper(1.5, 0.35, 13, P.iron, 0, 20),
      cyl(0.12, 0.2, 3, P.iron, 0, 33, 0, 6),
    ];
  },
  london: () => {
    const faces = [0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2;
      const f = cyl(2.3, 2.3, 0.3, P.white, 0, 0, 0, 20);
      f.rotation.set(Math.PI / 2, 0, 0);
      f.position.set(Math.sin(a) * 3.3, 23, Math.cos(a) * 3.3);
      f.rotateOnWorldAxis(new Vector3(0, 1, 0), a);
      f.position.set(Math.sin(a) * 3.35, 23, Math.cos(a) * 3.35);
      return f;
    });
    return [
      box(5.5, 20, 5.5, P.sand),
      box(6.5, 6, 6.5, P.sand, 0, 20),
      ...faces,
      box(5.5, 3, 5.5, P.sand, 0, 26),
      taper(3, 0.25, 9, P.dark, 0, 29),
      ball(0.5, P.gold, 0, 38.3),
      box(6, 2.6, 2.2, P.red, 7.5, 0, 6),
      box(6.05, 0.5, 2.25, P.dark, 7.5, 1.8, 6),
    ];
  },
  seoul: () => [
    dome(10, P.grass, 0, 0, 0, 0.9),
    cyl(1, 1.4, 15, P.white, 0, 7.5),
    cyl(3, 2.6, 3, P.concrete, 0, 22.5),
    cyl(0.3, 0.6, 9, P.red, 0, 25.5, 0, 8),
  ],
  // (not a city: an airliner parked on each route's space, nose round the ring)
  plane: (flying = false) => {
    const body = cyl(1.6, 1.6, 15, P.white, 0, 0, 0, 14);
    body.rotation.z = Math.PI / 2;
    body.position.set(0, 3.2, 0);
    const nose = ball(1.6, P.white, 7.5, 3.2, 0);
    nose.scale.set(1.6, 1, 1);
    const tail = cone(1.6, 4, P.white, 0, 0, 0, 14);
    tail.rotation.z = Math.PI / 2;
    tail.position.set(-9.5, 3.4, 0);
    const wing = box(3.6, 0.35, 17, P.silver, -0.5, 2.6);
    const fin = box(2.6, 4, 0.35, P.blue, -9.6, 4);
    const stab = box(1.8, 0.3, 6.5, P.silver, -10, 3.9);
    const windows = box(10, 0.5, 3.24, P.dark, 1, 3.6);
    const engines = [-4.2, 4.2].map((z) => {
      const e = cyl(0.7, 0.7, 2.6, P.silver, 0, 0, 0, 10);
      e.rotation.z = Math.PI / 2;
      e.position.set(0.4, 2, z);
      return e;
    });
    const gear = [
      cyl(0.25, 0.25, 1.6, P.dark, 4, 0, 0, 6),
      cyl(0.25, 0.25, 1.6, P.dark, -1, 0, -1.5, 6),
      cyl(0.25, 0.25, 1.6, P.dark, -1, 0, 1.5, 6),
    ];
    // (in the air, its wheels up: world3d/globe.ts)
    return [body, nose, tail, wing, fin, stab, windows, ...engines, ...(flying ? [] : gear)];
  },
  hongkong: () => {
    const tri = (r: number, h: number, y: number) => {
      const m = cyl(r * 0.92, r, h, P.glass, 0, y, 0, 3);
      return m;
    };
    return [
      tri(5.2, 13, 0),
      tri(4, 10, 13),
      tri(2.6, 8, 23),
      cyl(0.18, 0.18, 6, P.silver, -0.8, 31, 0, 6),
      cyl(0.18, 0.18, 6, P.silver, 0.8, 31, 0, 6),
      box(4, 30, 4, P.glass, -8.5, 0, -3),
      box(3, 2, 3, P.glass, -8.5, 30, -3),
      box(5, 17, 5, P.concrete, 7.5, 0, 4),
    ];
  },
};

function starShape(ro: number, ri: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? ri : ro;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return poly(pts);
}

let vegas: MeshStandardMaterial | null = null;
/** The Las Vegas sign's face: WELCOME over LAS VEGAS, in the sign's red. */
function vegasFace() {
  if (vegas) return vegas;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 146;
  const x = c.getContext("2d")!;
  x.fillStyle = "#f4efe2";
  x.fillRect(0, 0, 256, 146);
  x.fillStyle = "#cf2f2f";
  x.textAlign = "center";
  x.font = "bold 30px Figtree, Arial, sans-serif";
  x.fillText("WELCOME", 128, 52);
  x.font = "bold 44px Figtree, Arial, sans-serif";
  x.fillText("LAS VEGAS", 128, 104);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  vegas = new MeshStandardMaterial({
    map: tex,
    roughness: 0.5,
    transparent: false,
    side: DoubleSide,
  });
  return vegas;
}

export const LANDMARKS = Object.keys(BUILD);

/** The airliner of the route spaces by itself, its nose along +x and its top +y (`flying`: wheels up). */
export function airliner(flying = false): Group {
  const g = new Group();
  for (const p of BUILD.plane(flying)) g.add(p);
  return g;
}

/**
 * All the landmarks of the board, merged by material: `spots` says where each city's stands (board
 * units, the table unturned) and its angle (radians, facing out). Returns the group to add to the scene.
 */
export function landmarkTown(
  spots: {
    id: string;
    x: number;
    y: number;
    angle: number;
    scale?: number;
    along?: boolean;
  }[],
): Group {
  const byMat = new Map<Material, BufferGeometry[]>();
  const loose: Mesh[] = [];
  const holder = new Group();
  for (const s of spots) {
    const build = BUILD[s.id];
    if (!build) continue;
    const g = new Group();
    for (const p of build()) g.add(p);
    g.position.set(s.x, 0, s.y);
    // (facing out to the table's edge; `along`: its front, +x, along the ring the way the tokens go)
    g.rotation.y =
      Math.atan2(Math.sin(s.angle), -Math.cos(s.angle)) +
      (s.along ? Math.PI : 0);
    g.scale.setScalar(s.scale ?? 1);
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const mat = m.material as Material;
      // (a textured face stays a mesh of its own)
      if ((mat as MeshStandardMaterial).map) {
        const copy = new Mesh(m.geometry, mat);
        copy.applyMatrix4(m.matrixWorld);
        loose.push(copy);
        return;
      }
      let geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
      if (geo.index) geo = geo.toNonIndexed();
      // (only what every part has: positions, normals, uvs)
      for (const name of Object.keys(geo.attributes))
        if (!["position", "normal", "uv"].includes(name))
          geo.deleteAttribute(name);
      if (!geo.getAttribute("uv")) return;
      // (a mirrored part's faces would turn inside out)
      if (new Matrix4().copy(m.matrixWorld).determinant() < 0) return;
      const list = byMat.get(mat) ?? [];
      list.push(geo);
      byMat.set(mat, list);
    });
  }
  for (const [mat, list] of byMat) {
    const merged = mergeGeometries(list, false);
    if (!merged) continue;
    const mesh = new Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    holder.add(mesh);
  }
  for (const m of loose) {
    m.castShadow = true;
    holder.add(m);
  }
  return holder;
}
