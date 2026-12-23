// A bit of cloth in a hand: a dance handkerchief (手绢) that opens like a flower as it twirls and trails
// when the arm swings, or a long silk ribbon. Points joined by threads: each keeps going, falls, is held
// back by the air, and the threads pull it to its shape. It hangs in the teacher's own space (body.ts)
// and stays out of her as her hands do. Plain sums, a few hundred threads: a slow television manages.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, SRGBColorSpace, Vector3, type Quaternion } from "three";
import { field, out, type World } from "./solve";

export type Kind = "hanky" | "ribbon";

interface Shape {
  /** flat, before it's hung up: x, y of each point; the first `held` of them are in the hand */
  flat: [number, number][];
  held: number;
  /** threads: from, to, how long, how much it gives (0 to 1) */
  threads: [number, number, number, number][];
  faces: number[];
  uv: number[];
}

const SEGS = 24;
const RINGS = [0.012, 0.055, 0.105, 0.155, 0.198, 0.225];
const BIG = 0.225;

/** Eight petals round a middle that's gathered in the fingers; a little more cloth at the edge than it needs, so it ruffles. */
function hanky(): Shape {
  const flat: [number, number][] = [];
  const edge = (a: number, r: number) => r * (1 - 0.15 * (r / BIG) ** 3 * (1 - Math.abs(Math.cos(4 * a)) ** 0.8));
  for (const r of RINGS) for (let s = 0; s < SEGS; s++) {
    const a = (s / SEGS) * 2 * Math.PI;
    flat.push([edge(a, r) * Math.cos(a), edge(a, r) * Math.sin(a)]);
  }
  const at = (r: number, s: number) => r * SEGS + ((s + SEGS) % SEGS);
  const far = (i: number, j: number) => Math.hypot(flat[i]![0] - flat[j]![0], flat[i]![1] - flat[j]![1]);
  const threads: Shape["threads"] = [];
  const faces: number[] = [];
  for (let r = 0; r < RINGS.length; r++)
    for (let s = 0; s < SEGS; s++) {
      const i = at(r, s);
      if (r > 0) threads.push([i, at(r, s + 1), far(i, at(r, s + 1)) * (1 + 0.10 * (r / 5) ** 2), 0.9]);
      if (r + 1 < RINGS.length) {
        threads.push([i, at(r + 1, s), far(i, at(r + 1, s)), 1]);
        threads.push([i, at(r + 1, s + 1), far(i, at(r + 1, s + 1)), 0.35], [i, at(r + 1, s - 1), far(i, at(r + 1, s - 1)), 0.35]);
        faces.push(i, at(r + 1, s), at(r + 1, s + 1), i, at(r + 1, s + 1), at(r, s + 1));
      }
      if (r + 2 < RINGS.length) threads.push([i, at(r + 2, s), far(i, at(r + 2, s)), 0.12]);
    }
  return { flat, held: SEGS, threads, faces, uv: flat.flatMap(([x, y]) => [0.5 + x / (BIG * 2.1), 0.5 + y / (BIG * 2.1)]) };
}

const LONG = 17, STEP = 0.062, WIDE = 0.078;
/** A silk about a metre long, held by its end. */
function ribbon(): Shape {
  const flat: [number, number][] = [];
  for (let k = 0; k < LONG; k++) {
    const w = (WIDE / 2) * (k === 0 ? 0.35 : k === 1 ? 0.75 : 1);
    flat.push([-w, -k * STEP], [w, -k * STEP]);
  }
  const far = (i: number, j: number) => Math.hypot(flat[i]![0] - flat[j]![0], flat[i]![1] - flat[j]![1]);
  const threads: Shape["threads"] = [];
  const faces: number[] = [];
  const uv: number[] = [];
  for (let k = 0; k < LONG; k++) {
    const a = k * 2, b = a + 1;
    uv.push(0, k / (LONG - 1), 1, k / (LONG - 1));
    if (k > 0) threads.push([a, b, far(a, b), 1]);
    if (k + 1 < LONG) {
      threads.push([a, a + 2, far(a, a + 2), 1], [b, b + 2, far(b, b + 2), 1], [a, b + 2, far(a, b + 2), 0.5], [b, a + 2, far(b, a + 2), 0.5]);
      faces.push(a, a + 2, b, b, a + 2, b + 2);
    }
    if (k + 2 < LONG) threads.push([a, a + 4, far(a, a + 4), 0.06], [b, b + 4, far(b, b + 4), 0.06]);
  }
  return { flat, held: 2, threads, faces, uv };
}

const SHAPES: Partial<Record<Kind, Shape>> = {};
const shapeOf = (k: Kind): Shape => (SHAPES[k] ??= k === "hanky" ? hanky() : ribbon());

/** Red with a hem of gold sequins, and a peony sewn in the middle. */
function hankyPrint(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const ground = g.createRadialGradient(256, 256, 12, 256, 256, 250);
  ground.addColorStop(0, "#8f0a1a");
  ground.addColorStop(0.45, "#cf1226");
  ground.addColorStop(1, "#f0212f");
  g.fillStyle = ground;
  g.fillRect(0, 0, 512, 512);
  g.translate(256, 256);
  // the hem follows the petals
  const edge = (a: number, r: number) => r * (1 - 0.15 * (1 - Math.abs(Math.cos(4 * a)) ** 0.8));
  const line = (r: number, w: number, col: string) => {
    g.beginPath();
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * 2 * Math.PI;
      g.lineTo(edge(a, r) * Math.cos(a), edge(a, r) * Math.sin(a));
    }
    g.closePath();
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  };
  line(236, 26, "#f0a81e");
  line(219, 4, "#ffe59a");
  line(196, 3, "#ff8a5c");
  g.fillStyle = "#fff0bd";
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * 2 * Math.PI;
    g.beginPath();
    g.arc(edge(a, 233) * Math.cos(a), edge(a, 233) * Math.sin(a), 4.2, 0, 2 * Math.PI);
    g.fill();
  }
  // leaves, then three rounds of petals, darker inside
  const petal = (far: number, long: number, wide: number, turn: number, n: number, col: string, rim: string) => {
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate(turn + (i * 2 * Math.PI) / n);
      g.beginPath();
      g.moveTo(far - long, 0);
      g.bezierCurveTo(far - long * 0.4, -wide, far + long * 0.45, -wide * 1.05, far + long * 0.86, -wide * 0.32);
      g.quadraticCurveTo(far + long * 0.70, 0, far + long * 0.86, wide * 0.32);
      g.bezierCurveTo(far + long * 0.45, wide * 1.05, far - long * 0.4, wide, far - long, 0);
      g.fillStyle = col;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = rim;
      g.stroke();
      g.restore();
    }
  };
  petal(122, 44, 17, Math.PI / 8, 8, "#1f8a5b", "#bfe6a2");
  petal(84, 52, 38, 0, 8, "#ff9db8", "#fff1f0");
  petal(54, 40, 28, Math.PI / 8, 8, "#ff6f97", "#ffd6de");
  petal(30, 26, 17, 0, 8, "#ee3f72", "#ffb8c6");
  g.beginPath();
  g.arc(0, 0, 13, 0, 2 * Math.PI);
  g.fillStyle = "#ffcf4a";
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function ribbonPrint(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ee1f30";
  g.fillRect(0, 0, 32, 64);
  g.fillStyle = "#ffcf52";
  g.fillRect(0, 0, 2.5, 64);
  g.fillRect(29.5, 0, 2.5, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
const mats: Partial<Record<Kind, MeshStandardMaterial>> = {};
const matOf = (k: Kind) => (mats[k] ??= new MeshStandardMaterial({ map: k === "hanky" ? hankyPrint() : ribbonPrint(), side: DoubleSide, roughness: 0.42, metalness: 0.05, emissive: "#5a0510", emissiveIntensity: 0.35 }));
/** what every cloth's shadow is drawn with: got ready with the stage (world.ts prime) */
const SHADE = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });

const H = 1 / 120;

export class Cloth {
  readonly mesh: Mesh;
  private readonly shape: Shape;
  private readonly p: Float64Array;
  private readonly was: Float64Array;
  private readonly pin: Float64Array;
  private readonly pinWas: Float64Array;
  private readonly at: BufferAttribute;
  private readonly up: BufferAttribute;
  /** how much of it there is (0: none, in the fist; 1: all) */
  private size = 0;
  private left = 0;
  private hung = false;

  constructor(readonly kind: Kind) {
    this.shape = shapeOf(kind);
    const n = this.shape.flat.length;
    this.p = new Float64Array(n * 3);
    this.was = new Float64Array(n * 3);
    this.pin = new Float64Array(this.shape.held * 3);
    this.pinWas = new Float64Array(this.shape.held * 3);
    const g = new BufferGeometry();
    this.at = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    this.up = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    g.setAttribute("position", this.at);
    g.setAttribute("normal", this.up);
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.shape.uv), 2));
    g.setIndex(this.shape.faces);
    this.mesh = new Mesh(g, matOf(kind));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = SHADE;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get there(): boolean {
    return this.size > 0.01;
  }

  /** what a handkerchief hangs along: it swings after the hand */
  private readonly bob = new Vector3();
  private readonly bobWas = new Vector3();
  private twirl: number | null = null;

  /**
   * A moment later. `on`: whether it's out; `hand`, `turned`: the hand, in the teacher's space;
   * `side`: which hand; `spin`: how far round it's twirled on a fingertip (radians), or null: it's held in
   * the fist and trails; `dt` 0: a still picture.
   */
  frame(on: boolean, hand: Vector3, turned: Quaternion, side: 1 | -1, spin: number | null, world: World, dt: number) {
    const to = on ? 1 : 0;
    this.size += (to - this.size) * (dt > 0 ? 1 - Math.exp(-dt / 0.09) : 1);
    if (!this.there) {
      this.mesh.visible = false;
      this.hung = false;
      return;
    }
    this.mesh.visible = true;
    // where the fingers hold it: out of the top of the fist, turned with the twirl
    const n = this.shape.held;
    A.set(side, 0, 0).applyQuaternion(turned);
    B.set(0, -1, 0).applyQuaternion(turned);
    C.crossVectors(A, B);
    this.twirl = spin;
    if (spin === null) O.set(side * 0.040, -0.074, 0.022).applyQuaternion(turned).add(hand);
    else {
      // on the tip of the first finger, tipped towards the room
      O.set(side * 0.030, -0.172, 0.006).applyQuaternion(turned).add(hand);
      A.copy(B).multiplyScalar(0.55).add(UP);
      A.normalize();
      B.crossVectors(A, FRONT).normalize();
      C.crossVectors(A, B);
    }
    this.pinWas.set(this.pin);
    const c = Math.cos(spin ?? 0), s = Math.sin(spin ?? 0);
    for (let i = 0; i < n; i++) {
      const [fx, fy] = this.shape.flat[i]!;
      const x = fx * c - fy * s, y = fx * s + fy * c;
      this.pin[i * 3] = O.x + B.x * x + C.x * y;
      this.pin[i * 3 + 1] = O.y + B.y * x + C.y * y;
      this.pin[i * 3 + 2] = O.z + B.z * x + C.z * y;
    }
    const still = dt <= 0;
    if (!this.hung || still) {
      this.hang();
      this.pinWas.set(this.pin);
      this.hung = true;
    }
    // (a still picture: let it fall for a second)
    let steps = still ? 90 : 0;
    if (!still) {
      this.left += Math.min(dt, 0.05);
      steps = Math.floor(this.left / H);
      this.left -= steps * H;
    }
    for (let k = 1; k <= steps; k++) this.step(k / steps);
    if (steps) this.clear(world);
    this.draw();
  }

  /** Straight out of the hand, as it would lie flat. */
  private hang() {
    const { flat } = this.shape;
    for (let i = 0; i < flat.length; i++) {
      const [x, y] = flat[i]!;
      const k = this.kind === "hanky" ? 1 : 1;
      this.p[i * 3] = O.x + (B.x * x + C.x * y) * k + A.x * 0.01;
      this.p[i * 3 + 1] = this.kind === "ribbon" ? O.y + y : O.y + B.y * x + C.y * y + A.y * 0.01;
      this.p[i * 3 + 2] = O.z + (B.z * x + C.z * y) * k + A.z * 0.01;
    }
    this.was.set(this.p);
    this.bob.copy(O).setY(O.y - 0.16);
    this.bobWas.copy(this.bob);
  }

  /** The flower a handkerchief wants to be: a dish on a fingertip, spinning; or a bell hanging after the hand. */
  private bloom() {
    const { p, shape } = this;
    const twirl = this.twirl;
    if (twirl === null) {
      // the bell's axis: a bob on a thread, dragged along behind
      const v = V.copy(this.bob).sub(this.bobWas).multiplyScalar(Math.exp(-3.2 * H));
      this.bobWas.copy(this.bob);
      this.bob.add(v);
      this.bob.y -= 6.5 * H * H;
      D.copy(this.bob).sub(O).normalize();
      this.bob.copy(O).addScaledVector(D, 0.16);
      B.crossVectors(D, Math.abs(D.y) > 0.9 ? FRONT : UP).normalize();
      C.crossVectors(D, B);
    } else D.copy(A);
    const c = Math.cos(twirl ?? 0), s = Math.sin(twirl ?? 0);
    const k = twirl === null ? 0.035 : 0.10;
    for (let i = shape.held; i < shape.flat.length; i++) {
      const [fx, fy] = shape.flat[i]!;
      const r = Math.hypot(fx, fy) * this.size;
      const x = (fx * c - fy * s) * this.size, y = (fx * s + fy * c) * this.size;
      const q = r / BIG;
      const a = Math.atan2(fy, fx);
      // open: nearly flat, its petals up and down; hanging: folded down along the axis, more towards the edge
      const wide = twirl === null ? 0.80 - 0.16 * q : 0.985;
      const along = twirl === null ? r * 0.60 + 0.030 * q * q * Math.cos(8 * a) : -0.050 * q * q + 0.030 * q ** 3 * Math.cos(8 * a + 1);
      const j = i * 3;
      p[j] = p[j]! + (O.x + B.x * x * wide + C.x * y * wide + D.x * along - p[j]!) * k;
      p[j + 1] = p[j + 1]! + (O.y + B.y * x * wide + C.y * y * wide + D.y * along - p[j + 1]!) * k;
      p[j + 2] = p[j + 2]! + (O.z + B.z * x * wide + C.z * y * wide + D.z * along - p[j + 2]!) * k;
    }
  }

  private step(f: number) {
    const { p, was, pin, pinWas, shape } = this;
    const n = p.length / 3;
    const drag = Math.exp(-(this.kind === "hanky" ? 3.4 : 2.6) * H);
    const g = (this.kind === "hanky" ? 7.5 : 6.0) * H * H;
    for (let i = shape.held; i < n; i++) {
      const j = i * 3;
      const x = p[j]!, y = p[j + 1]!, z = p[j + 2]!;
      p[j] = x + (x - was[j]!) * drag;
      p[j + 1] = y + (y - was[j + 1]!) * drag - g;
      p[j + 2] = z + (z - was[j + 2]!) * drag;
      was[j] = x;
      was[j + 1] = y;
      was[j + 2] = z;
    }
    for (let j = 0; j < shape.held * 3; j++) p[j] = pinWas[j]! + (pin[j]! - pinWas[j]!) * f;
    if (this.kind === "hanky") this.bloom();
    const held = shape.held;
    const size = Math.max(0.05, this.size);
    for (let it = 0; it < 4; it++)
      for (const [a, b, len, give] of shape.threads) {
        const i = a * 3, j = b * 3;
        const dx = p[j]! - p[i]!, dy = p[j + 1]! - p[i + 1]!, dz = p[j + 2]! - p[i + 2]!;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const wa = a < held ? 0 : 1, wb = b < held ? 0 : 1;
        if (wa + wb === 0) continue;
        const k = (((d - len * size) / d) * give) / (wa + wb);
        p[i] = p[i]! + dx * k * wa;
        p[i + 1] = p[i + 1]! + dy * k * wa;
        p[i + 2] = p[i + 2]! + dz * k * wa;
        p[j] = p[j]! - dx * k * wb;
        p[j + 1] = p[j + 1]! - dy * k * wb;
        p[j + 2] = p[j + 2]! - dz * k * wb;
      }
  }

  /** Out of the body, the head and the legs, and off the floor. */
  private clear(w: World) {
    const { p, was } = this;
    for (let i = this.shape.held; i < p.length / 3; i++) {
      const j = i * 3;
      for (const [c, n] of [[w.trunk, w.trunkN], [w.head, w.headN], [w.legs, w.legsN]] as const) {
        const d = field(c, n, p[j]!, p[j + 1]!, p[j + 2]!) - 0.012;
        if (d >= 0) continue;
        p[j] = p[j]! - out.x * d;
        p[j + 1] = p[j + 1]! - out.y * d;
        p[j + 2] = p[j + 2]! - out.z * d;
        // (it slides over what it lies on, slowly)
        was[j] = was[j]! + (p[j]! - was[j]!) * 0.35;
        was[j + 1] = was[j + 1]! + (p[j + 1]! - was[j + 1]!) * 0.35;
        was[j + 2] = was[j + 2]! + (p[j + 2]! - was[j + 2]!) * 0.35;
      }
      if (p[j + 1]! < 0.012) {
        p[j + 1] = 0.012;
        was[j] = p[j]!;
        was[j + 2] = p[j + 2]!;
      }
    }
  }

  private draw() {
    const P = this.at.array as Float32Array;
    const N = this.up.array as Float32Array;
    P.set(this.p);
    N.fill(0);
    const F = this.shape.faces;
    for (let k = 0; k < F.length; k += 3) {
      const a = F[k]! * 3, b = F[k + 1]! * 3, c = F[k + 2]! * 3;
      const ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!;
      const vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const i of [a, b, c]) {
        N[i] = N[i]! + x;
        N[i + 1] = N[i + 1]! + y;
        N[i + 2] = N[i + 2]! + z;
      }
    }
    for (let i = 0; i < N.length; i += 3) {
      const l = Math.hypot(N[i]!, N[i + 1]!, N[i + 2]!) || 1;
      N[i] = N[i]! / l;
      N[i + 1] = N[i + 1]! / l;
      N[i + 2] = N[i + 2]! / l;
    }
    this.at.needsUpdate = this.up.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

const A = new Vector3();
const B = new Vector3();
const C = new Vector3();
const D = new Vector3();
const O = new Vector3();
const V = new Vector3();
const UP = new Vector3(0, 0.42, 0.50);
const FRONT = new Vector3(0, 0, 1);
