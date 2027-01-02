// What a drop rains down (空投, room/drop.ts), drawn over the table in the same picture: a toy plane comes over, clouds
// gather along the top, and out of them come parcels under parachutes, turning and swinging as they fall, seen from below
// while they're up there and from above as they go by. One that's caught swells, and is a handful of coins that fly to where
// the money is counted. The big one is a crate: each knock has its lid further open. Around Chinese New Year they're red
// envelopes, printed in gold, and the big one is a big one.
//
// It has a scene and a light of its own and no perspective (a unit is a px of the page), drawn after the board with the
// depth wiped: where a thing is and how big is fall.ts's to say, and the page finds it under a finger by the same sums.
// Everything is made here from simple shapes, each kind drawn in one go (instances): nothing to fetch.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CustomBlending,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  Euler,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Light,
  type Material,
  type MeshStandardMaterialParameters,
  type Texture,
} from "three";
import { BIG, DROP, type DropLook } from "../../room/drop";
import { RAIN, sizeOn, spotOf, type RainIn } from "./fall";
import { box, one, tint } from "./shape";

const { PI, abs, cos, exp, floor, max, min, sin } = Math;
type V3 = [number, number, number];
const CREAM = "#fff5e2";
const GOLD = "#ffc53d";

/** A parcel's parachute, its paper, and its ribbon. */
const LOOKS = [
  { chute: "#ff4f45", paper: "#e5ac68", band: "#f0443a" },
  { chute: "#10b3a3", paper: "#ffd35c", band: "#0e9f92" },
  { chute: "#3b7bff", paper: "#f8ecd6", band: "#2f6bf0" },
  { chute: "#a25ef8", paper: "#ff9fc6", band: "#8f4beb" },
];

/** A thin round bar from `a` to `b`. */
function bar(a: V3, b: V3, r: number, color: string): BufferGeometry {
  const from = new Vector3(...a);
  const way = new Vector3(...b).sub(from);
  const g = new CylinderGeometry(r, r, way.length(), 5, 1, true);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize()));
  return tint(g.translate(from.x + way.x / 2, from.y + way.y / 2, from.z + way.z / 2), color);
}

/** A parachute, its rim at y 0: eight gores in two colours turn about, each with its belly and its scallop, darker inside;
 * and the lines from its seams down to a ring `ring` wide, `down` under the rim. */
function chute(color: string, r: number, high: number, ring: number, down: number): BufferGeometry[] {
  const GORES = 8;
  const [A, B] = [5, 6];
  const parts: BufferGeometry[] = [];
  for (let g = 0; g < GORES; g++)
    for (const inside of [false, true]) {
      const pos: number[] = [];
      const index: number[] = [];
      const k = inside ? 0.965 : 1;
      for (let j = 0; j <= B; j++)
        for (let i = 0; i <= A; i++) {
          const v = j / B;
          const belly = sin((PI * i) / A);
          const a = ((g + i / A) / GORES) * 2 * PI;
          const lat = v * 0.47 * PI;
          const wide = k * r * sin(lat) * (1 + 0.08 * belly * v);
          pos.push(wide * sin(a), k * high * cos(lat) + 5.5 * belly * v ** 4 - high * 0.094, wide * cos(a));
        }
      for (let j = 0; j < B; j++)
        for (let i = 0; i < A; i++) {
          const a = j * (A + 1) + i;
          const c = a + A + 1;
          const two = [a, c, a + 1, a + 1, c, c + 1];
          index.push(...(inside ? two.reverse() : two));
        }
      const geo = new BufferGeometry();
      geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
      geo.setIndex(index);
      geo.computeVertexNormals();
      const c = new Color(g % 2 ? CREAM : color);
      if (inside) c.multiplyScalar(0.62);
      parts.push(tint(geo, `#${c.getHexString()}`));
    }
  parts.push(tint(new SphereGeometry(3.6, 10, 8).scale(1, 0.7, 1).translate(0, high * 0.91, 0), CREAM));
  for (let g = 0; g < GORES; g++) {
    const a = (g / GORES) * 2 * PI;
    parts.push(bar([r * 0.995 * sin(a), 0, r * 0.995 * cos(a)], [ring * sin(a), -down, ring * cos(a)], 0.75, "#efe2c6"));
  }
  return parts;
}

/** A parcel under its parachute, its middle at the origin. */
function parcel(look: (typeof LOOKS)[number]): BufferGeometry {
  const y = -40;
  const label = (k: number) => [
    tint(box(17, 11.5, 1.4, 0.5).translate(-7, y - 5, k * 19.3), CREAM),
    tint(box(4.4, 4.4, 1.5, 0.3).translate(-2.4, y - 2.4, k * 19.5), "#e8453c"),
    tint(box(8, 1.2, 1.5, 0.3).translate(-9.6, y - 6.4, k * 19.5), "#8d7f6c"),
  ];
  return one([
    ...chute(look.chute, 43, 42, 11, 38).map((g) => g.translate(0, 16, 0)),
    tint(box(39, 33, 39, 4.5, 2).translate(0, y, 0), look.paper),
    tint(box(8.5, 34.2, 40.2, 1.6).translate(0, y, 0), look.band),
    tint(box(40.2, 34.2, 8.5, 1.6).translate(0, y, 0), look.band),
    ...[-1, 1].map((k) => tint(new SphereGeometry(7, 12, 8).scale(1.25, 0.72, 0.72).rotateZ(k * 0.5).translate(k * 8, y + 20.5, 0), look.band)),
    tint(new SphereGeometry(4, 10, 8).translate(0, y + 19, 0), look.band),
    ...label(1),
    ...label(-1),
  ]);
}

/** The crate the big one is: its parachute and what of it stays put; and its lid, hinged along the back at the origin. */
const CRATE = { y: -37, w: 52, h: 38 };
const WOOD = ["#e2a25a", "#d39048", "#eab06a"];
function crate(): BufferGeometry {
  const { y, w, h } = CRATE;
  const star = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 5.4 : 12;
    const a = (i / 10) * 2 * PI;
    if (i) star.lineTo(r * sin(a), r * cos(a));
    else star.moveTo(0, r);
  }
  const side = (turn: number) => [
    ...[0, 1, 2].map((i) => tint(box(w, h / 3 - 1.4, 4.5, 1.2).translate(0, y - h / 2 + (i + 0.5) * (h / 3), w / 2 - 2), WOOD[(i + turn) % 3])),
    ...[-1, 1].map((k) => tint(box(8, h, 6.4, 1.2).translate(k * (w / 2 - 4), y, w / 2 - 1.6), "#b8722f")),
    ...[-1, 1].flatMap((k) => [-1, 1].map((j) => tint(box(10.5, 9, 7.6, 1.4).translate(k * (w / 2 - 4.6), y + j * (h / 2 - 4.4), w / 2 - 1.4), GOLD))),
  ].map((g) => g.rotateY((turn * PI) / 2));
  return one([
    ...chute("#ffb300", 43, 42, 17, 31).map((g) => g.translate(0, 16, 0)),
    tint(box(w - 7, h - 3, w - 7, 1).translate(0, y - 2, 0), "#4a2b12"),
    ...[0, 1, 2, 3].flatMap(side),
    ...[0, PI].map((turn) => tint(new ExtrudeGeometry(star, { depth: 2.4, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2 }).translate(0, y, w / 2 + 0.6).rotateY(turn), "#ffd23f")),
  ]);
}
function crateLid(): BufferGeometry {
  const w = CRATE.w + 3;
  return one([
    ...[0, 1, 2, 3].map((i) => tint(box(w, 4.6, w / 4 - 1, 1.2).translate(0, 2.3, (i + 0.5) * (w / 4)), WOOD[i % 3])),
    ...[-1, 1].map((k) => tint(box(7.5, 6.6, w + 0.6, 1.4).translate(k * (w / 2 - 6), 2.6, w / 2), "#b8722f")),
  ]);
}

/** A coin with its rim. */
const coin = (): BufferGeometry =>
  new LatheGeometry(
    [[0, 1], [6.3, 1], [6.9, 1.7], [8.7, 1.7], [9.2, 1.1], [9.2, -1.1], [8.7, -1.7], [6.9, -1.7], [6.3, -1], [0, -1]].map(([x, y]) => new Vector2(x, y)),
    18,
  );

/** A red envelope is this big; its picture is one of five in a row, four fronts and the back. */
const ENV = { w: 57, h: 84, r: 7, thick: 2.6 };
const CELL = { w: 200, h: 295, gap: 4 };
const SHEET = { w: 1024, h: 384 };
/** What's printed on the four fronts (luck, spring, good fortune, and the sheep whose year 2027 is): the outlines of Noto Serif CJK SC
 * Black (SIL Open Font License, fonts/licences), 500 to an em, their middle at the origin. */
const FRONTS = [
  "M176 -240 142 -195H-52L-48 -181H224C230 -181 236 -184 238 -189C214 -210 176 -240 176 -240ZM-186 -238 -190 -236C-180 -216 -170 -188 -168 -160C-111 -110 -39 -218 -186 -238ZM58 28V97H19V28ZM115 28H151V97H115ZM19 216V200H151V233H162C184 233 218 220 218 217V39C228 37 236 32 238 28L176 -20L146 14H22L-46 -12V237H-36C-9 237 19 222 19 216ZM19 186V111H58V186ZM131 -121V-52H42V-121ZM42 -30V-38H131V-19H143C164 -19 199 -30 200 -33V-110C210 -112 216 -116 220 -120L156 -168L126 -135H44L-22 -160V-11H-14C13 -11 42 -25 42 -30ZM115 186V111H151V186ZM-108 214V5C-102 22 -98 42 -98 60C-57 98 -5 21 -106 -22C-84 -47 -67 -73 -54 -98C-42 -100 -36 -102 -32 -106L-91 -164L-128 -128H-233L-228 -114H-124C-144 -49 -189 28 -246 84L-242 88C-218 76 -196 62 -176 46V235H-164C-130 235 -108 219 -108 214Z",
  "M-54 188V120H50V188ZM120 -146 86 -104H-8C-2 -120 4 -138 8 -154H200C208 -154 214 -157 215 -162C190 -184 150 -214 150 -214L114 -168H12C15 -182 18 -195 20 -208C32 -209 38 -214 40 -222L-62 -238C-64 -216 -66 -192 -70 -168H-212L-208 -154H-74C-77 -138 -81 -121 -86 -104H-193L-189 -90H-90C-96 -72 -104 -55 -112 -38H-232L-228 -24H-120C-146 26 -186 72 -242 111L-238 115C-196 100 -160 80 -130 58V237H-116C-77 237 -54 221 -54 216V202H50V235H64C90 235 127 220 128 216V56C146 78 169 96 194 108C197 80 214 58 243 38L244 30C191 28 128 14 94 -24H220C228 -24 234 -26 235 -32C210 -54 166 -85 166 -85L129 -38H-40C-30 -54 -21 -72 -14 -90H167C174 -90 180 -92 181 -98C158 -118 120 -146 120 -146ZM-54 45H50V106H-54ZM-48 31 -84 18C-70 4 -60 -10 -50 -24H80C84 -12 90 0 97 12L78 -2L46 31Z",
  "M94 60V182H-88V60ZM-165 46V236H-154C-122 236 -88 220 -88 212V196H94V230H106C132 230 170 218 170 214V72C182 70 188 65 192 61L122 8L88 46H-84L-165 15ZM-40 -239V-147H-234L-230 -133H-40V-35H-208L-204 -21H202C210 -21 215 -24 216 -29C190 -52 146 -84 146 -84L108 -35H34V-133H220C228 -133 234 -136 235 -141C209 -163 166 -196 166 -196L128 -147H34V-216C50 -218 54 -224 55 -232Z",
  "M-136 -236 -140 -234C-122 -209 -104 -174 -100 -140C-34 -91 27 -216 -136 -236ZM-186 -27 -182 -13H-42V83H-237L-233 97H-42V238H-27C13 238 36 223 36 219V97H222C230 97 235 94 236 89C210 66 166 34 166 34L126 83H36V-13H178C186 -13 192 -16 193 -21C168 -42 126 -73 126 -73L88 -27H36V-114H200C208 -114 214 -116 215 -122C188 -144 144 -176 144 -176L106 -128H38C74 -150 113 -181 136 -204C148 -204 154 -208 155 -214L56 -238C50 -206 38 -160 26 -128H-208L-204 -114H-42V-27Z",
];
function envelope(front: number): BufferGeometry {
  const o = new Shape();
  const { w, h, r } = ENV;
  const [x, y] = [w / 2, h / 2];
  o.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  const face = (cell: number, back: boolean) => {
    const g = new ShapeGeometry(o, 4).toNonIndexed();
    const p = g.getAttribute("position");
    const uv = g.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      const [u, v] = [p.getX(i) / w + 0.5, p.getY(i) / h + 0.5];
      uv.setXY(i, (CELL.gap + cell * (CELL.w + CELL.gap) + u * CELL.w) / SHEET.w, 1 - (CELL.gap + (1 - v) * CELL.h) / SHEET.h);
    }
    if (back) g.rotateY(PI);
    return g.translate(0, 0, (back ? -1 : 1) * (ENV.thick / 2 + 0.05));
  };
  const rim = new ExtrudeGeometry(o, { depth: ENV.thick, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -ENV.thick / 2);
  const uv = rim.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.06);
  const parts = [face(front, false), face(4, true), rim.index ? rim.toNonIndexed() : rim];
  const g = new BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]] as const)
    g.setAttribute(name, new BufferAttribute(new Float32Array(parts.flatMap((p) => [...(p.getAttribute(name).array as Float32Array)])), size));
  return g;
}
/** The envelopes' print: red paper, and what's gold on it (`shine`: the same again, where it's metal and how smooth). */
function envelopePrint(): { map: CanvasTexture; shine: CanvasTexture } {
  const make = () => {
    const cv = document.createElement("canvas");
    cv.width = SHEET.w;
    cv.height = SHEET.h;
    return cv;
  };
  const [paper, foil] = [make(), make()];
  const map = new CanvasTexture(paper);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const shine = new CanvasTexture(foil);
  const both = (go: (c: CanvasRenderingContext2D, ink: string) => void, color = GOLD) => {
    go(paper.getContext("2d")!, color);
    // (green: how rough; blue: how much of a metal)
    go(foil.getContext("2d")!, "rgb(0,96,92)");
  };
  {
    const c = paper.getContext("2d")!;
    c.fillStyle = "#c4121f";
    c.fillRect(0, 0, SHEET.w, SHEET.h);
    const f = foil.getContext("2d")!;
    f.fillStyle = "rgb(0,138,0)";
    f.fillRect(0, 0, SHEET.w, SHEET.h);
    for (let i = 0; i < 5; i++) {
      const x = CELL.gap + i * (CELL.w + CELL.gap);
      const y = CELL.gap;
      const { w, h } = CELL;
      const g = c.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, i === 3 ? "#f2434a" : "#ee2f38");
      g.addColorStop(1, "#bd0f1d");
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      if (i === 4) {
        // (the back: its flap, held by a gold seal)
        c.fillStyle = "rgba(90,0,10,0.35)";
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + w / 2, y + h * 0.42);
        c.lineTo(x + w, y);
        c.fill();
        both((k, ink) => {
          k.fillStyle = ink;
          k.beginPath();
          k.arc(x + w / 2, y + h * 0.4, 20, 0, 2 * PI);
          k.fill();
        });
        continue;
      }
      both((k, ink) => {
        k.strokeStyle = k.fillStyle = ink;
        k.lineWidth = 5;
        k.strokeRect(x + 12, y + 12, w - 24, h - 24);
        k.lineWidth = 2;
        k.strokeRect(x + 20, y + 20, w - 40, h - 40);
        // (a square knot in each corner)
        for (const [cx, cy] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) k.fillRect(x + cx - 11, y + cy - 11, 22, 22);
        // (the round in the middle)
        k.beginPath();
        k.arc(x + w / 2, y + h * 0.46, 70, 0, 2 * PI);
        k.fill();
        // (waves along the bottom)
        k.lineWidth = 4;
        for (const row of [0, 1])
          for (let n = 0; n < 5; n++) {
            k.beginPath();
            k.arc(x + 36 + n * 32 + row * 16 - 8, y + h - 34 + row * 9, 13 - row * 2, PI, 2 * PI);
            k.stroke();
          }
      });
      for (const [cx, cy] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) {
        c.fillStyle = "#cf1a26";
        c.fillRect(x + cx - 5, y + cy - 5, 10, 10);
      }
      c.fillStyle = "#c4121f";
      c.save();
      c.translate(x + w / 2, y + h * 0.46);
      c.scale(0.2, 0.2);
      c.fill(new Path2D(FRONTS[i]));
      c.restore();
      c.strokeStyle = "#c4121f";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x + w / 2, y + h * 0.46, 62, 0, 2 * PI);
      c.stroke();
    }
    map.needsUpdate = shine.needsUpdate = true;
  }
  return { map, shine };
}

/** The plane, its nose to the right; and one of its two propellers. */
function plane(red: boolean): { body: BufferGeometry; prop: BufferGeometry } {
  const [hull, trim, tip] = red ? ["#e8323a", "#ffc53d", "#fff0c9"] : [CREAM, "#f0443a", "#ffd35c"];
  const body = new LatheGeometry([[0.4, -80], [6, -77], [11, -62], [18, -32], [21.5, -4], [21.5, 30], [19, 50], [12.5, 65], [5, 72.5], [0.3, 74]].map(([r, y]) => new Vector2(r, y)), 28).rotateZ(-PI / 2);
  // (its belly in the other colour, a line between the two)
  const p = body.getAttribute("position");
  const a = new Float32Array(p.count * 3);
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    c.set(p.getY(i) < -0.34 * Math.hypot(p.getY(i), p.getZ(i)) ? trim : hull);
    a.set([c.r, c.g, c.b], i * 3);
  }
  body.setAttribute("color", new BufferAttribute(a, 3));
  const wing = (k: number) => [
    tint(box(38, 5.4, 92, 2.4, 2).translate(0, 0, k * 46).rotateX(-k * 0.07).translate(8, 18, 0), trim),
    tint(box(38.6, 6, 15, 2.4, 2).translate(0, 0, k * 86).rotateX(-k * 0.07).translate(8, 18, 0), tip),
    tint(new CylinderGeometry(7.4, 6, 34, 14).rotateZ(-PI / 2).translate(15, 12, k * 42), "#4b5574"),
    tint(new SphereGeometry(7.4, 14, 10).scale(0.8, 1, 1).translate(32, 12, k * 42), tip),
    ...[-34, -18, -2, 14, 30].map((x) => tint(new SphereGeometry(3.9, 10, 8).scale(1, 1, 0.35).translate(x, 5.5, k * (21 - abs(x - 12) * 0.035)), "#2c4a78")),
  ];
  return {
    body: one([
      body,
      ...wing(1),
      ...wing(-1),
      tint(new SphereGeometry(15, 18, 12).scale(1.05, 0.78, 1.04).translate(50, 10.5, 0), "#2c4a78"),
      tint(box(22, 36, 5, 2.2, 2).rotateZ(0.36).translate(-68, 25, 0), trim),
      tint(box(13, 9, 5.8, 2.2).rotateZ(0.36).translate(-74.5, 40, 0), tip),
      tint(box(19, 4.2, 66, 2).translate(-68, 9, 0), trim),
      // (its ramp is down)
      tint(box(28, 2.6, 19, 1).rotateZ(0.5).translate(-45, -21, 0), "#8b93ad"),
    ]),
    prop: one([0, 1, 2].map((i) => tint(box(1.8, 19, 4.6, 0.8).translate(0, 9.5, 0).rotateX((i * 2 * PI) / 3), "#39405a"))),
  };
}

/** A cloud: a few balls of it, whiter on top. */
function cloud(seed: number): BufferGeometry {
  const balls: BufferGeometry[] = [];
  const r = (i: number) => (abs(sin(seed * 12.9898 + i * 78.233)) * 43758.5453) % 1;
  for (let i = 0; i < 6; i++) {
    const big = 20 + 15 * r(i) * (1 - abs(i - 2.5) / 5);
    balls.push(tint(new SphereGeometry(big, 14, 10).translate((i - 2.5) * 23 + 6 * r(i + 9), 7 * r(i + 20) - 5 * abs(i - 2.5), 14 * r(i + 30) - 7), "#ffffff"));
  }
  const g = one(balls);
  const p = g.getAttribute("position");
  const col = g.getAttribute("color");
  for (let i = 0; i < p.count; i++) {
    const k = max(0, min(1, (p.getY(i) + 34) / 62));
    col.setXYZ(i, 0.66 + 0.34 * k, 0.74 + 0.26 * k, 0.94 + 0.06 * k);
  }
  return g;
}

/** Rays of light, for behind the big one. */
function rays(): Texture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const c = cv.getContext("2d")!;
  c.translate(128, 128);
  for (let i = 0; i < 12; i++) {
    c.rotate((2 * PI) / 12);
    const g = c.createLinearGradient(0, 0, 0, -126);
    g.addColorStop(0, "rgba(255,236,170,0.95)");
    g.addColorStop(1, "rgba(255,200,80,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-3, 0);
    c.lineTo(-14, -126);
    c.lineTo(14, -126);
    c.lineTo(3, 0);
    c.fill();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The sky it all comes out of, over the board: darkest at the top. */
function skyGeometry(top: string, low: string): BufferGeometry {
  const g = new PlaneGeometry(1, 1, 1, 1);
  const [a, b] = [new Color(top), new Color(low)];
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) > 0;
    const c = up ? a : b;
    col.set([c.r, c.g, c.b, up ? 0.82 : 0.34], i * 4);
  }
  g.setAttribute("color", new BufferAttribute(col, 4));
  return g;
}

const clamp = (x: number) => max(0, min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** One of this many things at most of each kind at once. */
const MOST = { coins: 120, scraps: 96 };
/** The clouds along the top: where across (0 to 1), how big, and how far down (px, at a phone's size). */
const CLOUDS = [
  [0.0, 1.5, 6],
  [0.3, 1.02, -12],
  [0.55, 1.36, 2],
  [0.8, 0.96, -14],
  [1.02, 1.42, 8],
];

/** Models for the pictures of a board without 3D (scripts/toys/drop.ts). */
export const MODELS = { glow: () => new PlaneGeometry(1, 1), parcel: (i: number) => parcel(LOOKS[i]), crate, crateLid, CRATE, coin, envelope, envelopePrint, plane, cloud, rays };
/** Paper, print and metal, as the pieces are drawn with: in the colours they're made of (the board's own things are
 * toned as a photograph is, which takes the brightness out of a toy), and how much of the room shows in them. */
const plain = (o: MeshStandardMaterialParameters) => new MeshStandardMaterial({ toneMapped: false, envMapIntensity: 1, ...o });
export const MATTER = {
  room: 0.3,
  toy: () => plain({ vertexColors: true, roughness: 0.5 }),
  puff: () => plain({ vertexColors: true, roughness: 1, emissive: "#8fa6d8", emissiveIntensity: 0.16 }),
  gold: () => plain({ color: GOLD, roughness: 0.28, metalness: 0.66, emissive: "#d08a00", emissiveIntensity: 0.42 }),
  print: (p: { map: Texture; shine: Texture }) => plain({ map: p.map, roughnessMap: p.shine, metalnessMap: p.shine, roughness: 1, metalness: 1, emissive: "#ffffff", emissiveMap: p.map, emissiveIntensity: 0.14 }),
};

/** From up at the viewer's left, a little cold light from behind, and the sky's own. */
export function lights(): Light[] {
  const key = new DirectionalLight("#fff3dd", 1.95);
  key.position.set(-260, 420, 520);
  const back = new DirectionalLight("#b9d2ff", 0.9);
  back.position.set(320, 160, -260);
  return [new HemisphereLight("#ffffff", "#756ca8", 1.02), key, back];
}

export class Rain {
  readonly scene = new Scene();
  readonly cam = new OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  private look: DropLook | null = null;
  /** What falls, a kind each; the big one and its lid. */
  private kinds: InstancedMesh[] = [];
  private bigOne = new Group();
  private lid = new Group();
  private glow: Mesh;
  private beams: Mesh;
  private coins: InstancedMesh;
  private scraps: InstancedMesh;
  private sky: Mesh;
  private clouds: Mesh[];
  private flyer = new Group();
  private props: Mesh[] = [];
  private m = new Matrix4();
  private q = new Quaternion();
  private e = new Euler();
  private p = new Vector3();
  private s = new Vector3();
  private c = new Color();
  private made = new Map<DropLook, () => void>();

  constructor() {
    this.scene.add(...lights());
    this.sky = new Mesh(skyGeometry("#16306e", "#0b1030"), new MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, toneMapped: false }));
    // (seen through, and still drawn before what's in front of it: three draws what it calls transparent last)
    Object.assign(this.sky.material, { blending: CustomBlending, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor });
    this.sky.renderOrder = -10;
    const puff = MATTER.puff();
    this.clouds = CLOUDS.map((_, i) => new Mesh(cloud(i + 1), puff));
    this.coins = this.many(coin(), MATTER.gold(), MOST.coins);
    this.scraps = this.many(new PlaneGeometry(9, 6), plain({ roughness: 0.7, side: DoubleSide }), MOST.scraps);
    for (let i = 0; i < MOST.scraps; i++) this.scraps.setColorAt(i, this.c.set("#ffffff"));
    this.glow = new Mesh(MODELS.glow(), new MeshBasicMaterial({ color: "#ffe48a", toneMapped: false }));
    this.beams = new Mesh(new PlaneGeometry(250, 250), new MeshBasicMaterial({ map: rays(), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.scene.add(this.sky, ...this.clouds, this.bigOne, this.beams, this.flyer);
    this.bigOne.add(this.lid, this.glow);
    this.hide();
  }

  private many(g: BufferGeometry, m: Material, n: number): InstancedMesh {
    const x = new InstancedMesh(g, m, n);
    x.frustumCulled = false;
    x.count = 0;
    this.scene.add(x);
    return x;
  }

  /** What falls this time: made the first time it does. */
  private dress(look: DropLook) {
    if (this.look === look) return;
    this.look = look;
    for (const k of this.kinds) k.visible = false;
    for (const x of [...this.bigOne.children]) if (x !== this.lid && x !== this.glow) this.bigOne.remove(x);
    this.lid.clear();
    this.flyer.clear();
    if (!this.made.has(look)) {
      const toy = MATTER.toy();
      const { body, prop } = plane(look === "red");
      const hull = new Mesh(body, toy);
      const props = [-42, 42].map((z) => {
        const x = new Mesh(prop, toy);
        x.position.set(39, 12, z);
        return x;
      });
      let kinds: InstancedMesh[];
      let big: Mesh;
      let lid: Mesh | null = null;
      if (look === "air") {
        kinds = LOOKS.map((l) => this.many(parcel(l), toy, DROP.parcels));
        big = new Mesh(crate(), toy);
        lid = new Mesh(crateLid(), toy);
      } else {
        const m = MATTER.print(envelopePrint());
        kinds = FRONTS.map((_, i) => this.many(envelope(i), m, DROP.parcels));
        big = new Mesh(envelope(0), m);
      }
      this.made.set(look, () => {
        this.kinds = kinds;
        for (const k of kinds) k.visible = true;
        this.bigOne.add(big);
        if (lid) this.lid.add(lid);
        this.flyer.add(hull, ...props);
        this.props = props;
      });
    }
    this.made.get(look)!();
    const warm = look === "red";
    (this.clouds[0].material as MeshStandardMaterial).color.set(warm ? "#fff0d6" : "#ffffff");
    (this.clouds[0].material as MeshStandardMaterial).emissive.set(warm ? "#d8744a" : "#8fa6d8");
    this.sky.geometry.dispose();
    this.sky.geometry = warm ? skyGeometry("#6a1030", "#1d0a26") : skyGeometry("#16306e", "#0b1030");
  }

  private hide() {
    for (const x of [this.sky, ...this.clouds, this.bigOne, this.beams, this.flyer]) x.visible = false;
    for (const x of [...this.kinds, this.coins, this.scraps]) x.count = 0;
  }

  /** Make ready what a drop of this look is drawn with. */
  prepare(look: DropLook): Scene {
    this.dress(look);
    return this.scene;
  }

  /** A frame, `w` by `h` px. False: nothing to draw. */
  update(f: RainIn | null, w: number, h: number): boolean {
    if (!f) {
      this.hide();
      return false;
    }
    this.dress(f.look);
    const { t, fall } = f;
    const size = sizeOn(w, h);
    this.cam.left = 0;
    this.cam.right = w;
    this.cam.top = 0;
    this.cam.bottom = -h;
    this.cam.updateProjectionMatrix();
    const out = f.leaving === null ? 0 : clamp(f.leaving / 420);
    // The sky comes over the board, and the clouds down along its top.
    const on = smooth(clamp((t + DROP.fly) / 480)) * (1 - out);
    this.sky.visible = on > 0.002;
    this.sky.position.set(w / 2, -h / 2, -900);
    this.sky.scale.set(w, h, 1);
    (this.sky.material as MeshBasicMaterial).opacity = on;
    this.clouds.forEach((c, i) => {
      const in_ = smooth(clamp((t + 1500 - 130 * ((i * 2) % 5)) / 800)) * (1 - smooth(out));
      c.visible = in_ > 0.01;
      const [x, big, down] = CLOUDS[i];
      // (a wide screen has five of them too: bigger ones, not taller)
      const k = size * big;
      const wide = max(1, w / (560 * size));
      c.position.set(x * w + 9 * sin(t / 1900 + i * 2), 120 * k * (1 - in_) - (down + 4 * sin(t / 1300 + i)) * size, 520 + 40 * i);
      c.scale.set(k * wide, k, k);
    });
    this.fly(t, w, h, size);

    const taken = new Map(f.bursts.filter((b) => !b.stays).map((b) => [b.i, b.t]));
    const n = this.kinds.map(() => 0);
    const red = f.look === "red";
    for (let i = 0; i < fall.length; i++) {
      const since = taken.has(i) ? t - taken.get(i)! : -1;
      if (since > RAIN.pop) {
        if (i === BIG) this.bigOne.visible = this.beams.visible = false;
        continue;
      }
      // (caught: it stays where it was caught)
      const at = spotOf(fall, i, since >= 0 ? taken.get(i)! : t, w, h, f.look);
      if (!at || out >= 1) {
        if (i === BIG) this.bigOne.visible = this.beams.visible = false;
        continue;
      }
      const u = since < 0 ? -1 : since / RAIN.pop;
      let s = at.s * (u < 0 ? 1 : u < 0.4 ? 1 + 0.24 * (u / 0.4) : 1.24 * (1 - smooth((u - 0.4) / 0.6))) * (1 - out);
      const it = fall[i];
      const turn = 2 * PI * it.phase;
      // (from below while it's up there, from above as it goes by)
      const tip = mix(-0.34, 0.4, at.k);
      this.p.set(at.x, -at.y, i === BIG ? 260 : -240 + 420 * at.near + i * 2);
      if (i === BIG) {
        const shook = f.knocks.n ? t - f.knocks.t : 1e9;
        const wob = shook < RAIN.shake ? exp(-shook / 130) * sin(shook / 21) : 0;
        const open = [0, 0.3, 0.78, 1.5][min(3, f.knocks.n)];
        const was = [0, 0, 0.3, 0.78][min(3, f.knocks.n)];
        s *= 1 + 0.16 * (shook < 200 ? sin((PI * shook) / 200) : 0);
        this.bigOne.visible = true;
        this.bigOne.position.copy(this.p);
        this.bigOne.scale.setScalar(s);
        this.bigOne.rotation.set(tip * 0.8, red ? 0.42 * sin(t / 620 + turn) : 0.5 * sin(t / 1500 + turn) - 0.35, (-at.lean * PI) / 180 * 0.6 + 0.2 * wob);
        const up = mix(was, open, clamp(shook / 130));
        this.lid.position.set(0, CRATE.y + CRATE.h / 2 + 0.4, -(CRATE.w + 3) / 2);
        this.lid.rotation.x = -up;
        this.glow.visible = !red && f.knocks.n > 0;
        this.glow.scale.set(CRATE.w - 9, CRATE.w - 9, 1);
        this.glow.rotation.x = -PI / 2;
        this.glow.position.set(0, CRATE.y + CRATE.h / 2 - 1, 0);
        this.beams.visible = true;
        this.beams.position.set(at.x, -at.y - (red ? 0 : 24 * s), 180);
        this.beams.rotation.z = t / 2600;
        this.beams.scale.setScalar(at.s * (red ? 0.78 : 1) * (0.72 + 0.22 * min(3, f.knocks.n) + 0.05 * sin(t / 180)) * (u < 0 ? 1 : 1 + u));
        (this.beams.material as MeshBasicMaterial).opacity = (0.3 + 0.22 * min(3, f.knocks.n)) * (u < 0 ? 1 : 1 - u) * (1 - out);
        continue;
      }
      // (an envelope comes down as a leaf does; a parcel turns about its lines)
      if (red) this.e.set(tip * 0.7 + 0.25 * sin(t / 410 + turn), 1.02 * sin(t / (430 + 160 * it.phase) + turn), (-at.lean * PI) / 110);
      else this.e.set(tip, turn + ((it.phase > 0.5 ? 1 : -1) * t) / 1250, (-at.lean * PI) / 180, "ZXY");
      this.q.setFromEuler(this.e);
      const breath = red ? 0 : 0.025 * sin(t / 240 + turn);
      this.kinds[it.look].setMatrixAt(n[it.look]++, this.m.compose(this.p, this.q, this.s.set(s * (1 + breath), s * (1 - breath), s * (1 + breath))));
      this.e.order = "XYZ";
    }
    this.kinds.forEach((k, i) => {
      k.count = n[i];
      k.instanceMatrix.needsUpdate = true;
    });
    this.burst(f, w, h, size);
    return true;
  }

  /** The plane, from the left edge to past the right one. */
  private fly(t: number, w: number, h: number, size: number) {
    const [from, to] = RAIN.plane;
    const k = (t + from) / (from - to);
    this.flyer.visible = k > 0 && k < 1;
    if (!this.flyer.visible) return;
    const s = min((w * 0.66) / 154, 2.6 * size, (h * 0.4) / 92);
    const far = 110 * s;
    // (slower in the middle of the screen, where it's looked at)
    const x = mix(-far, w + far, k + 0.055 * sin(2 * PI * k));
    this.flyer.position.set(x, -max(h * 0.26, 62 * s) - 16 * size * sin(PI * k) + 5 * sin(t / 130), 380);
    this.flyer.scale.setScalar(s);
    this.flyer.rotation.set(-0.42 + 0.14 * sin(t / 420), -0.42 + 0.3 * k, 0.06 + 0.05 * sin(t / 300), "YXZ");
    for (const p of this.props) p.rotation.x = t / 17;
  }

  /** Coins out of what was caught, on their way to where they're counted, and scraps of its paper. */
  private burst(f: RainIn, w: number, h: number, size: number) {
    let n = 0;
    let scraps = 0;
    for (const b of f.bursts) {
      const since = f.t - b.t;
      const big = b.i === BIG;
      const count = b.stays ? 2 : big ? RAIN.bigCoins : RAIN.coins;
      if (since < 0 || since > RAIN.air + count * RAIN.each + 700) continue;
      const at = spotOf(f.fall, b.i, b.t, w, h, f.look);
      if (!at) continue;
      for (let i = 0; i < count && n < MOST.coins; i++) {
        const u = (since - i * RAIN.each) / RAIN.air;
        if (u < 0 || u >= 1) continue;
        // (out of it every which way, then all to one place)
        const a = i * 2.4 + b.i;
        const r = (big ? 105 : 46) * at.s * (0.55 + 0.45 * ((i * 0.618) % 1));
        const e = u * (0.5 + 0.5 * u * u);
        const bend = (from: number, by: number, to: number) => (1 - e) ** 2 * from + 2 * e * (1 - e) * (from + 2.2 * by) + e * e * to;
        const x = bend(at.x, r * cos(a), b.to.x);
        const y = bend(at.y, r * sin(a) * 0.8, b.to.y);
        this.q.setFromEuler(this.e.set(PI / 2 + since / 90 + i, since / 140 + i * 1.3, 0));
        const s = size * (big ? 1.35 : 1.15) * mix(1, 0.62, e) * clamp(u * 9);
        this.coins.setMatrixAt(n++, this.m.compose(this.p.set(x, -y, 640 + i), this.q, this.s.setScalar(s)));
      }
      const pieces = big ? 22 : b.stays ? 3 : 6;
      const life = since / (big ? 900 : 620);
      if (life >= 1) continue;
      const own = b.color ?? (f.look === "red" ? "#ffcf5a" : big ? GOLD : LOOKS[f.fall[b.i].look].chute);
      const other = f.look === "red" ? "#f2343d" : big ? "#d39048" : LOOKS[f.fall[b.i].look].paper;
      for (let i = 0; i < pieces && scraps < MOST.scraps; i++) {
        const a = i * 2.399 + b.i * 1.7;
        const go = (big ? 190 : 92) * at.s * (0.5 + 0.5 * ((i * 0.377 + 0.2) % 1)) * (1 - exp(-3.2 * life));
        const x = at.x + go * cos(a);
        const y = at.y + go * sin(a) * 0.9 + 130 * size * life * life;
        this.q.setFromEuler(this.e.set(since / 110 + i, since / 150 + i * 2, since / 190 + i));
        this.scraps.setColorAt(scraps, this.c.set(i % 2 ? own : other));
        this.scraps.setMatrixAt(scraps++, this.m.compose(this.p.set(x, -y, 560 + i), this.q, this.s.setScalar(at.s * 1.1 * (1 - smooth(clamp((life - 0.55) / 0.45))))));
      }
    }
    this.coins.count = n;
    this.coins.instanceMatrix.needsUpdate = true;
    this.scraps.count = scraps;
    this.scraps.instanceMatrix.needsUpdate = true;
    if (this.scraps.instanceColor) this.scraps.instanceColor.needsUpdate = true;
  }

  /** (tests) */
  debug() {
    const tri = (g: BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
    return {
      look: this.look,
      up: this.kinds.map((k) => k.count),
      big: this.bigOne.visible,
      coins: this.coins.count,
      plane: this.flyer.visible,
      triangles: floor(
        [...this.kinds, this.coins, this.scraps].reduce((a, k) => a + k.count * tri(k.geometry), 0) +
          [...this.clouds, ...(this.bigOne.visible ? this.bigOne.children : []), ...(this.flyer.visible ? this.flyer.children : [])].reduce((a, x) => a + ((x as Mesh).isMesh ? tri((x as Mesh).geometry) : 0), 0),
      ),
    };
  }
}
