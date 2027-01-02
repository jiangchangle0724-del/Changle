// The baggage claim, in the middle of the board (claim.ts has its times and places): the islands go down into
// the sea and an airport's belt comes up in their place, dark plates going round a cream hub, a yellow sign on
// it that turns to the viewer, an amber light on the sign. Twelve suitcases drop onto the belt, all in the colour
// of the team they belong to, its letter on each. One that's opened hops, its lid flies up and what's in it comes
// out and hangs over it, turning: a pair of socks, a camera, a diamond. Three alike fly together over the sign.
//
// Made here from a few simple shapes, every kind of thing drawn in one go (instances): nothing to fetch, and
// under 20,000 triangles for the lot. Built when the first claim of a visit comes.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BAGS, BAG_KINDS } from "../../engine/fortune";
import { CLAIM, caseAngle, lands, type ClaimIn } from "./claim";

const { PI, abs, cos, exp, max, min, sin } = Math;
/** How far under the sea it waits (board units). */
const DEEP = 96;
const PLATES = 30;
/** The belt leans outward: its height at the inner edge and at the outer. */
const LEAN = { in: 33, out: 17 };
const slope = (r: number) => LEAN.in + ((LEAN.out - LEAN.in) * (r - CLAIM.inner)) / (CLAIM.outer - CLAIM.inner);
const TILT = Math.atan((LEAN.in - LEAN.out) / (CLAIM.outer - CLAIM.inner));
/** What's come out of a case hangs this high over the belt, this much bigger than it was in there. */
const ITEM = { high: 62, big: 1.18, spin: 1.5 };

/** One flat colour for the whole of a shape (the cases' shells stay white: each takes its instance's colour). */
function tint(g: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g;
}
/** Shapes made one: the same attributes on all of them (a rounded box has no index, a box has). */
function one(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    g.deleteAttribute("uv");
    return g;
  });
  const g = mergeGeometries(flat)!;
  for (const p of [...parts, ...flat]) p.dispose();
  return g;
}
const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);

const SHELL = "#ffffff";
const TRIM = "#3a3a48";
const STRAP = "#c9c9c9";
const LINING = "#f2dfc0";

/** The lower half of a case, its middle at the origin on the belt: shell, seam, straps, handle, feet, and the lining seen once it's open. */
function caseBody(): BufferGeometry {
  const { long: w, deep: d, high: h } = CLAIM;
  const low = h * 0.54;
  return one([
    tint(box(w, low, d, 6).translate(0, low / 2, 0), SHELL),
    tint(box(w + 1, 2.4, d + 1, 1.1).translate(0, low - 0.9, 0), TRIM),
    tint(new BoxGeometry(w - 11, 1.2, d - 11).translate(0, low + 0.5, 0), LINING),
    ...[-0.27, 0.27].map((k) => tint(box(7.5, low + 0.6, d + 1.6, 2).translate(k * w, low / 2, 0), STRAP)),
    // (the handle, on the side away from the hub)
    tint(box(26, 4, 4, 1.8).translate(0, low * 0.62, d / 2 + 6.5), TRIM),
    ...[-11, 11].map((x) => tint(box(4, 4, 8, 1.6).translate(x, low * 0.62, d / 2 + 3), TRIM)),
    ...[-1, 1].map((k) => tint(new CylinderGeometry(4.2, 4.2, 5, 12).rotateZ(PI / 2).translate(k * (w / 2 - 9), 4.5, -d / 2 - 1.6), TRIM)),
  ]);
}
/** The lid, its hinge (the side toward the hub) along the origin. */
function caseLid(): BufferGeometry {
  const { long: w, deep: d, high: h } = CLAIM;
  const up = h * 0.46;
  return one([
    tint(box(w, up, d, 5.6).translate(0, up / 2, d / 2), SHELL),
    tint(new BoxGeometry(w - 11, 1, d - 11).translate(0, -0.4, d / 2), LINING),
    ...[-0.27, 0.27].map((k) => tint(box(7.5, up + 0.9, d + 1.6, 2).translate(k * w, up / 2, d / 2), STRAP)),
    ...[-0.27, 0.27].map((k) => tint(box(10, 4.4, 3, 1).translate(k * w, 1, d + 0.9), "#e9c46a")),
  ]);
}

/** A pair of socks, one behind the other, striped. */
function socks(): BufferGeometry {
  const sock = (main: string, band: string) => [
    tint(new CapsuleGeometry(7, 17, 4, 12).translate(0, 9, 0), main),
    tint(new CapsuleGeometry(7, 13, 4, 12).rotateZ(PI / 2).translate(8, -5.5, 0), main),
    tint(new SphereGeometry(7.3, 12, 10).translate(15, -5.5, 0), band),
    tint(new SphereGeometry(7.25, 12, 10).translate(-0.6, -5, 0), band),
    tint(new CylinderGeometry(7.5, 7.5, 3, 16).translate(0, 9, 0), band),
    tint(new CylinderGeometry(7.5, 7.5, 3, 16).translate(0, 3.2, 0), "#fff6e4"),
    tint(new CylinderGeometry(8, 7.6, 7, 16).translate(0, 19, 0), band),
  ];
  return one([...sock("#ff6f59", "#ffd166").map((g) => g.translate(-7, 1, -5.5)), ...sock("#ff6f59", "#ffd166").map((g) => g.rotateZ(-0.16).translate(-3, -1, 7.5))]);
}
/** A little camera: red, its lens out in front. */
function camera(): BufferGeometry {
  return one([
    tint(box(42, 26, 15, 5), "#2f80d1"),
    tint(box(42.6, 9, 15.6, 3).translate(0, -4, 0), "#f6efe0"),
    tint(box(16, 7, 11, 2.4).translate(0, 15, 0), "#2f80d1"),
    tint(new CylinderGeometry(10.5, 10.5, 9, 24).rotateX(PI / 2).translate(0, -1.5, 10), "#2b2d3a"),
    tint(new CylinderGeometry(7.6, 7.6, 10, 24).rotateX(PI / 2).translate(0, -1.5, 10.6), "#f6efe0"),
    tint(new CylinderGeometry(6, 6, 10.4, 24).rotateX(PI / 2).translate(0, -1.5, 11), "#1a2a52"),
    tint(new SphereGeometry(2, 10, 8).translate(-2, 1, 16), "#ffffff"),
    tint(new CylinderGeometry(3, 3, 3.4, 14).translate(14, 14.2, 0), "#ff6f59"),
    tint(box(7, 4.6, 3, 1).translate(-14, 7.6, 7.4), "#fff3b8"),
  ]);
}
/** A cut diamond: its crown and its point, in flat faces. */
function gem(): BufferGeometry {
  const g = new LatheGeometry(
    [
      [0, -21],
      [19, 3],
      [19.6, 5],
      [12, 13],
      [0, 13],
    ].map(([x, y]) => new Vector2(x, y)),
    8,
  ).toNonIndexed();
  g.computeVertexNormals();
  // (each face its own blue, as light breaks in it)
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  const c = new Color();
  for (let i = 0; i < n; i += 3) {
    const k = (i / 3) % 5;
    c.set(["#7fe0ff", "#bff2ff", "#58c7f5", "#e6fbff", "#8fd3ff"][k]);
    for (let j = 0; j < 3; j++) a.set([c.r, c.g, c.b], (i + j) * 3);
  }
  g.setAttribute("color", new BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
}
/** The three, in the order of BAG_KINDS: also for their pictures (scripts/toys/bags.ts). */
export const ITEMS: Record<(typeof BAG_KINDS)[number]["id"], () => BufferGeometry> = { socks, camera, gem };
export const CASE = { body: caseBody, lid: caseLid };

/** One plate of the belt: a slice of the ring, leaning out, its front edge over the next one's back. */
function plate(): BufferGeometry {
  const wide = (2 * PI) / PLATES;
  const pos: number[] = [];
  const A = 5;
  const R = 3;
  const at = (i: number, j: number, lip = 0): [number, number, number] => {
    const a = wide * (i / A) * 1.06;
    const r = CLAIM.inner + ((CLAIM.outer - CLAIM.inner) * j) / R;
    // (bowed, as the plates of a real one are: the front edge curves ahead at the rim)
    const bow = 0.055 * sin((PI * j) / R);
    return [r * sin(a + bow), slope(r) + 2.2 * (i / A) - lip, -r * cos(a + bow)];
  };
  const tri = (...p: [number, number, number][]) => p.forEach((x) => pos.push(...x));
  for (let i = 0; i < A; i++)
    for (let j = 0; j < R; j++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      tri(a, c, b, b, c, d);
    }
  for (let j = 0; j < R; j++) {
    const [a, b, c, d] = [at(A, j), at(A, j + 1), at(A, j, 4), at(A, j + 1, 4)];
    tri(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

/** What the sign says: the mark for a baggage claim, and whose. */
function signFace(): { tex: CanvasTexture; write(label: string, font: string): void } {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 160;
  const c = cv.getContext("2d")!;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return {
    tex,
    write(label, font) {
      c.fillStyle = "#ffc62e";
      c.fillRect(0, 0, 512, 160);
      c.fillStyle = "#1d1b2e";
      c.strokeStyle = "#1d1b2e";
      // (a suitcase, in the black square such signs have)
      c.beginPath();
      c.roundRect(18, 20, 120, 120, 16);
      c.fill();
      c.fillStyle = "#ffc62e";
      c.beginPath();
      c.roundRect(40, 62, 76, 54, 9);
      c.fill();
      c.lineWidth = 8;
      c.strokeStyle = "#ffc62e";
      c.beginPath();
      c.roundRect(61, 44, 34, 24, 7);
      c.stroke();
      c.fillStyle = "#1d1b2e";
      c.fillRect(54, 62, 6, 54);
      c.fillRect(96, 62, 6, 54);
      let px = 66;
      c.textBaseline = "middle";
      do c.font = `800 ${px}px ${font}`;
      while (c.measureText(label).width > 340 && (px -= 4) > 22);
      c.fillText(label, 156, 84);
      tex.needsUpdate = true;
    },
  };
}
/** The round sticker with the team's letter on every case. */
function stickerFace(): { tex: CanvasTexture; write(letter: string, color: string, font: string): void } {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 96;
  const c = cv.getContext("2d")!;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  return {
    tex,
    write(letter, color, font) {
      c.fillStyle = "#fffaf0";
      c.fillRect(0, 0, 96, 96);
      c.fillStyle = color;
      c.font = `800 62px ${font}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(letter, 48, 52);
      tex.needsUpdate = true;
    },
  };
}

const UP = new Vector3(0, 1, 0);
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp = (x: number) => max(0, min(1, x));
/** Up to 1 and a little past, and back (`hz` times a second, dying away). */
const spring = (t: number, hz = 2.2, damp = 5.5) => (t <= 0 ? 0 : 1 - exp(-damp * t) * cos(2 * PI * hz * t));

export class Carousel {
  readonly root = new Group();
  private belt: InstancedMesh;
  private body: InstancedMesh;
  private lid: InstancedMesh;
  private tag: InstancedMesh;
  private items: InstancedMesh[];
  private sign = new Group();
  private lamp: MeshStandardMaterial;
  private strip: MeshStandardMaterial;
  private face = signFace();
  private stick = stickerFace();
  private font: string;
  private key = "";
  private m = new Matrix4();
  private n = new Matrix4();
  private p = new Vector3();
  private q = new Quaternion();
  private r = new Quaternion();
  private s = new Vector3(1, 1, 1);
  private c = new Color();
  /** Cases and things that came down or burst this frame, for sparks (main.ts). */
  readonly puffs: { x: number; z: number; what: "land" | "open" | "win" }[] = [];
  private told = new Set<string>();

  constructor(font: string) {
    this.font = font;
    const mesh = (g: BufferGeometry, m: Material, n: number, parent: Group = this.root) => {
      const x = new InstancedMesh(g, m, n);
      x.castShadow = x.receiveShadow = true;
      x.frustumCulled = false;
      parent.add(x);
      return x;
    };
    this.belt = mesh(plate(), new MeshStandardMaterial({ color: "#34343f", roughness: 0.62, metalness: 0.1 }), PLATES);
    this.belt.castShadow = false;
    const skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.36 });
    this.body = mesh(caseBody(), skin, BAGS);
    this.lid = mesh(caseLid(), skin, BAGS);
    this.tag = mesh(new CircleGeometry(10.5, 24).rotateX(-PI / 2), new MeshStandardMaterial({ map: this.stick.tex, roughness: 0.5 }), BAGS);
    this.tag.castShadow = false;
    const thing = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
    const glass = new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.15, flatShading: true, emissive: "#3aa9e0", emissiveIntensity: 0.28 });
    this.items = BAG_KINDS.map((k) => {
      const x = mesh(ITEMS[k.id](), k.id === "gem" ? glass : thing, k.n);
      x.receiveShadow = false;
      x.count = 0;
      return x;
    });

    // The hub the belt goes round, its wall outside, and the strip of light along that.
    const lathe = (pts: [number, number][], m: Material) => {
      const x = new Mesh(new LatheGeometry(pts.map(([a, b]) => new Vector2(a, b)), 72), m);
      x.castShadow = x.receiveShadow = true;
      this.root.add(x);
      return x;
    };
    const cream = new MeshStandardMaterial({ color: "#f3e8d2", roughness: 0.5 });
    lathe([[CLAIM.inner, -20], [CLAIM.inner, 35], [CLAIM.inner - 5, 40], [104, 46], [70, 50], [0, 51]], cream);
    lathe([[CLAIM.outer - 1, 8], [CLAIM.outer - 1, 20], [CLAIM.outer + 3, 24], [CLAIM.rim - 4, 24], [CLAIM.rim, 19], [CLAIM.rim + 2, -24]], cream);
    this.strip = new MeshStandardMaterial({ color: "#ffb13d", emissive: "#ff9a1f", emissiveIntensity: 1, roughness: 0.4 });
    lathe([[CLAIM.rim - 8.5, 24.2], [CLAIM.rim - 7.5, 26], [CLAIM.rim - 5, 26], [CLAIM.rim - 4, 24.2]], this.strip).castShadow = false;
    lathe([[CLAIM.inner - 12, 42.5], [CLAIM.inner - 20, 44.6]], new MeshStandardMaterial({ color: "#ffc62e", roughness: 0.5, side: 2 })).castShadow = false;

    // The sign, on two posts, with its light on top.
    const dark = new MeshStandardMaterial({ color: "#2b2940", roughness: 0.5 });
    const board = new Mesh(box(176, 58, 9, 4), dark);
    board.position.y = 52;
    board.castShadow = true;
    const front = new Mesh(new PlaneGeometry(168, 52.5), new MeshStandardMaterial({ map: this.face.tex, roughness: 0.45, emissive: "#ffffff", emissiveMap: this.face.tex, emissiveIntensity: 0.22 }));
    front.position.set(0, 52, 4.7);
    const back = front.clone();
    back.rotation.y = PI;
    back.position.z = -4.7;
    this.sign.add(board, front, back);
    for (const x of [-52, 52]) {
      const post = new Mesh(new CylinderGeometry(3.4, 3.4, 30, 12), dark);
      post.position.set(x, 10, 0);
      this.sign.add(post);
    }
    this.lamp = new MeshStandardMaterial({ color: "#ffab2e", emissive: "#ff8a00", emissiveIntensity: 1, roughness: 0.3 });
    const cup = new Mesh(new CylinderGeometry(9, 10, 5, 20), dark);
    cup.position.y = 83.5;
    const bulb = new Mesh(new SphereGeometry(8, 20, 12, 0, 2 * PI, 0, PI / 2), this.lamp);
    bulb.position.y = 86;
    bulb.scale.y = 1.25;
    this.sign.add(cup, bulb);
    this.sign.position.y = 48;
    this.root.add(this.sign);
    this.root.visible = false;
  }

  /** How far the islands are down for it (0 to 1): all the way while it's up (isles.ts `sunk`). */
  static sunk(f: ClaimIn | null): number {
    if (!f) return 0;
    return f.leaving !== null ? 1 - smooth(clamp((f.leaving - 120) / CLAIM.down)) : smooth(clamp(f.t / 420));
  }

  /** A new claim: whose cases they are. */
  private dress(f: ClaimIn) {
    this.key = f.key;
    this.told.clear();
    this.face.write(f.label, this.font);
    this.stick.write(f.letter, f.color, this.font);
    const white = new Color("#ffffff");
    const ink = new Color("#151428");
    for (let i = 0; i < BAGS; i++) {
      // (all of one colour, no two beside each other quite the same)
      const k = [0, 0.26, -0.16, 0.12][i % 4];
      this.c.set(f.color).lerp(k > 0 ? white : ink, abs(k));
      this.body.setColorAt(i, this.c);
      this.lid.setColorAt(i, this.c);
    }
    this.body.instanceColor!.needsUpdate = this.lid.instanceColor!.needsUpdate = true;
  }

  /** A frame. `yaw`: which way the viewer is from the middle. True while it's up. */
  update(f: ClaimIn | null, yaw: number): boolean {
    this.root.visible = !!f;
    if (!f) {
      this.key = "";
      return false;
    }
    if (f.key !== this.key) this.dress(f);
    const t = f.t / 1000;
    const still = !!f.still;
    const turn = still ? 0 : f.t;
    const gone = f.leaving === null ? 0 : smooth(clamp(f.leaving / CLAIM.down));
    const up = still ? (f.t > 0 ? 1 : 0) : spring((f.t - 180) / 1000, 1.15, 6.4);
    this.root.position.y = -DEEP * (1 - up) - DEEP * 1.25 * gone;

    // The belt goes round; its light, and the sign's, blink as it starts, and again for three alike.
    for (let i = 0; i < PLATES; i++) {
      this.q.setFromAxisAngle(UP, -((i / PLATES) * 2 * PI + (CLAIM.spin * turn) / 1000));
      this.belt.setMatrixAt(i, this.m.makeRotationFromQuaternion(this.q));
    }
    this.belt.instanceMatrix.needsUpdate = true;
    const won = f.win ? (f.t - f.win.at) / 1000 : -1;
    const blink = still ? 1 : t < 1.5 || won >= 0 ? 0.5 + 0.5 * sin(t * (won >= 0 ? 22 : 15)) : 0.45 + 0.12 * sin(t * 2.4);
    this.lamp.emissiveIntensity = 0.3 + 1.5 * blink;
    this.strip.emissiveIntensity = 0.35 + 1.1 * blink;
    this.sign.rotation.y = yaw;
    this.sign.rotation.z = still || won < 0 ? 0 : 0.05 * sin(won * 26) * exp(-won * 3);

    const shown = BAG_KINDS.map(() => 0);
    for (let i = 0; i < BAGS; i++) {
      const a = caseAngle(i, turn);
      const o = f.open.find((x) => x.slot === i);
      const age = o ? (f.t - o.at) / 1000 : -1;
      // It drops onto the belt, squashing a little as it lands.
      const fall = still ? 1 : (f.t - lands(i)) / 1000;
      const drop = still ? 0 : max(0, -fall) * 900 + (fall > 0 ? abs(sin(fall * 15)) * 16 * exp(-fall * 7) : 0);
      const there = still ? 1 : clamp((fall + 0.18) / 0.1);
      const squash = still || fall < 0 ? 0 : 0.2 * exp(-fall * 11) * cos(fall * 30);
      if (fall >= 0 && !still) this.tell(`land${i}`, a, "land");
      const hop = o && !still ? 20 * sin(PI * clamp(age / 0.26)) : 0;
      const held = f.press === i && !o ? 0.14 : 0;
      // (one that's shut gives a wriggle now and then, each in its turn: there's something in there)
      const w = !o && !still && !f.win && f.t > CLAIM.ready + 700 ? (((t * 0.9 + i * 5) % BAGS) as number) : 9;
      const wriggle = w < 0.34 ? sin(w * 55) * 0.05 * (1 - w / 0.34) : 0;
      this.p.set(CLAIM.r * sin(a), CLAIM.top + drop + hop, -CLAIM.r * cos(a));
      // (its handle outward, leaning as the belt does)
      this.q.setFromAxisAngle(UP, PI - a + wriggle);
      this.r.setFromAxisAngle(this.s.set(1, 0, 0), TILT);
      this.q.multiply(this.r);
      const sc = max(1e-4, there);
      this.s.set(sc * (1 + squash * 0.5 + held * 0.35), sc * (1 - squash - held), sc * (1 + squash * 0.5 + held * 0.35));
      this.m.compose(this.p, this.q, this.s);
      this.body.setMatrixAt(i, this.m);
      // The lid, on its hinge on the hub's side: shut, or flung open.
      const open = o ? (still ? 1 : spring(age - 0.05, 2.3, 6)) : 0;
      this.n.makeRotationX(-1.95 * open).setPosition(0, CLAIM.high * 0.54, -CLAIM.deep / 2);
      this.n.premultiply(this.m);
      this.lid.setMatrixAt(i, this.n);
      this.tag.setMatrixAt(i, this.n.multiply(this.m.makeTranslation(0, CLAIM.high * 0.46 + 0.7, CLAIM.deep / 2)));
      if (!o) continue;
      if (age >= 0.04 && !still) this.tell(`open${i}`, a, "open");

      // What was in it: up out of it and hanging there, turning. Three alike come together over the sign.
      const k = o.kind;
      const mine = f.win?.kind === k;
      const out = still ? 1 : spring(age - 0.1, 1.9, 5);
      const nth = shown[k]++;
      const meet = mine && won >= 0 ? smooth(clamp((won * 1000 - CLAIM.meet + 260) / 420)) : 0;
      const away = f.win && !mine ? smooth(clamp(won / 0.3)) : 0;
      const a2 = a;
      const r0 = CLAIM.r + 4;
      this.p.set(r0 * sin(a2), CLAIM.top + ITEM.high * out + (still ? 0 : 3 * sin(t * 2.2 + i)), -r0 * cos(a2));
      if (meet) {
        const b = yaw + (nth / 3) * 2 * PI + won * 2.6;
        const close = 40 * (1 - 0.35 * smooth(clamp((won - 0.75) / 0.3)));
        this.p.lerp(this.s.set(close * sin(b), 178 + 8 * sin(won * 5), close * cos(b)), meet);
      }
      this.q.setFromAxisAngle(UP, (still ? yaw : yaw + sin(age * ITEM.spin) * 0.75) + meet * won * 3);
      const pulse = meet ? 1 + 0.5 * meet + 0.12 * sin(won * 18) * exp(-won * 1.5) : 1;
      const big = max(1e-4, ITEM.big * out * (1 - away) * (1 - gone) * pulse);
      this.items[k].setMatrixAt(nth, this.m.compose(this.p, this.q, this.s.setScalar(big)));
      if (meet >= 1) this.tell("win", 0, "win");
    }
    for (const x of [this.body, this.lid, this.tag]) x.instanceMatrix.needsUpdate = true;
    this.items.forEach((x, k) => {
      x.count = shown[k];
      x.instanceMatrix.needsUpdate = true;
    });
    return true;
  }

  /** Something to throw a little dust or a few sparks for, once. */
  private tell(id: string, a: number, what: "land" | "open" | "win") {
    if (this.told.has(id)) return;
    this.told.add(id);
    this.puffs.push({ x: what === "win" ? 0 : CLAIM.r * sin(a), z: what === "win" ? 0 : -CLAIM.r * cos(a), what });
  }

  /** (tests) */
  debug() {
    return { up: this.root.visible, y: Math.round(this.root.position.y), items: this.items.map((x) => x.count), triangles: [this.belt, this.body, this.lid, this.tag, ...this.items].reduce((n, x) => n + (x.geometry.index ? x.geometry.index.count : x.geometry.getAttribute("position").count) / 3 * x.count, 0) };
  }
}
