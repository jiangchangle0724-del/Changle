// Sparks: little lights thrown up that slow in the air and fall. A handful off a pin as it's put in
// (a place bought, won or handed over: pins.ts), in the owner's colour; and fireworks over the middle
// of the board when a team completes a set, in the team's colour, the set's and gold. All of them are
// one set of points, each flying its own way worked out on the graphics card from when it was thrown:
// nothing is stepped frame by frame, and a burst costs a few numbers written once.
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial, Vector3 } from "three";

/** As many alive at once (a set's fireworks are some 650, a pin's 36). */
const MOST = 1400;
/** How fast they fall (board units a second each second: far lighter than a die), and how the air
 * slows them (a second). */
const FALL = 420;
const DRAG = 2.4;

const SHADER = {
  vertex: `attribute vec3 vel;
attribute vec4 how;
attribute vec3 tint;
uniform float time;
uniform float pxK;
uniform float dpr;
varying vec3 vTint;
varying float vA;
void main() {
  // (how: when it was thrown, how long it lives, how big it is, how much it flickers)
  float age = time - how.x;
  float k = age / how.y;
  if (age < 0.0 || k >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vA = 0.0;
    vTint = vec3(0.0);
    return;
  }
  // thrown, slowed by the air, falling
  float glide = (1.0 - exp(-${DRAG.toFixed(1)} * age)) / ${DRAG.toFixed(1)};
  vec3 p = position + vel * glide;
  p.y -= ${FALL.toFixed(1)} * age * age * 0.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, how.z * (1.0 - 0.55 * k) * pxK / max(1.0, -mv.z) * dpr);
  // (bright at first, out by the end, flickering as it goes)
  vA = (1.0 - k * k) * (1.0 - how.w * (0.5 + 0.5 * sin(time * 46.0 + how.x * 91.0 + position.x)));
  vTint = tint;
}`,
  fragment: `varying vec3 vTint;
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.25, r) * vA;
  // (light added to what's under it: nothing of what's there is hidden)
  gl_FragColor = vec4(vTint * a * 1.25 + vec3(1.0) * smoothstep(0.45, 0.0, r) * vA * 0.28, 0.0);
}`,
};

/** A small deterministic run of numbers. */
function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLD = new Color("#ffd27a");
const WHITE = new Color("#fff6e0");

export class Sparks {
  points: Points;
  private mat: ShaderMaterial;
  private from: BufferAttribute;
  private vel: BufferAttribute;
  private how: BufferAttribute;
  private tint: BufferAttribute;
  private next = 0;
  private now = 0;
  /** When the last one alive goes out (s). */
  private till = 0;
  /** Shells still to go up: when (s), where, in which colours. */
  private due: { at: number; x: number; y: number; z: number; colors: Color[] }[] = [];
  private r = rand(977);
  private c = new Color();
  /** For tests: how many bursts have gone off, of each kind. */
  count = { pin: 0, coin: 0, shell: 0, stamp: 0 };

  constructor() {
    const geo = new BufferGeometry();
    const attr = (n: number) => {
      const a = new BufferAttribute(new Float32Array(MOST * n), n);
      a.setUsage(DynamicDrawUsage);
      return a;
    };
    this.from = attr(3);
    this.vel = attr(3);
    this.how = attr(4);
    this.tint = attr(3);
    // (none alive yet: each born long ago)
    for (let i = 0; i < MOST; i++) this.how.setXYZW(i, -100, 1, 0, 0);
    geo.setAttribute("position", this.from);
    geo.setAttribute("vel", this.vel);
    geo.setAttribute("how", this.how);
    geo.setAttribute("tint", this.tint);
    this.mat = new ShaderMaterial({
      uniforms: { time: { value: 0 }, pxK: { value: 1 }, dpr: { value: 1 } },
      vertexShader: SHADER.vertex,
      fragmentShader: SHADER.fragment,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.points = new Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.visible = false;
  }

  private put(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, flicker: number, c: Color) {
    const i = this.next;
    this.next = (this.next + 1) % MOST;
    this.from.setXYZ(i, x, y, z);
    this.vel.setXYZ(i, vx, vy, vz);
    this.how.setXYZW(i, this.now, life, size, flicker);
    this.tint.setXYZ(i, c.r, c.g, c.b);
    this.till = Math.max(this.till, this.now + life);
  }

  private wrote() {
    this.from.needsUpdate = this.vel.needsUpdate = this.how.needsUpdate = this.tint.needsUpdate = true;
  }

  /** A short, low ring off the rim of a traveler's base. No flicker. */
  dust(x: number, z: number, scale: number, paper: Color) {
    const r = this.r;
    for (let i = 0; i < 12; i++) {
      const a = (i + r() * 0.4) * Math.PI / 6;
      const dx = Math.cos(a) * scale, dz = Math.sin(a) * scale;
      const out = 0.9 + r() * 0.7;
      this.put(x + dx * 0.32, 2, z + dz * 0.32, dx * out, 110 + r() * 50, dz * out,
        0.35 + r() * 0.15, scale * (0.12 + r() * 0.08), 0, paper);
    }
    // Travelers land after update() has set the clock for this frame.
    this.points.visible = true;
    this.wrote();
  }

  /** Off a pin put in at (x, z) on the board (or where a payment's last coin lands): a handful thrown up
   * and out, in its colour and gold. */
  pin(x: number, z: number, color: Color, of: "pin" | "coin" = "pin") {
    const r = this.r;
    for (let i = 0; i < 36; i++) {
      const a = r() * Math.PI * 2;
      const out = 70 + r() * 170;
      const c = i % 4 === 3 ? GOLD : this.c.copy(color).lerp(WHITE, r() * 0.2);
      this.put(x, 26 + r() * 10, z, Math.cos(a) * out, 240 + r() * 340, Math.sin(a) * out, 0.6 + r() * 0.5, 10 + r() * 8, 0.5, c);
    }
    this.count[of]++;
    this.wrote();
  }

  /** Out from under a stamp as it's pressed onto the board at (x, z), its rim `rim` out: a low ring of
   * drops in the ink's colour. */
  stamp(x: number, z: number, rim: number, color: Color) {
    const r = this.r;
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.8) / n) * Math.PI * 2;
      const out = 90 + r() * 210;
      this.put(x + Math.cos(a) * rim, 3, z + Math.sin(a) * rim, Math.cos(a) * out, 60 + r() * 130, Math.sin(a) * out, 0.4 + r() * 0.35, 7 + r() * 7, 0.1, this.c.copy(color).lerp(WHITE, r() * 0.25));
    }
    this.count.stamp++;
    this.points.visible = true;
    this.wrote();
  }

  /** Fireworks over the board's middle: so many shells one after another from `at` (s, this layer's
   * clock), in the colours given (and gold). */
  fireworks(at: number, colors: Color[], shells = 5) {
    const r = this.r;
    for (let i = 0; i < shells; i++) {
      // (over the globe, each a little off the middle: the first right over it)
      const a = r() * Math.PI * 2;
      const d = i ? 50 + r() * 110 : 0;
      this.due.push({ at: at + i * 0.4 + (i ? r() * 0.14 : 0), x: Math.cos(a) * d, y: 150 + r() * 70, z: Math.sin(a) * d, colors: [colors[i % colors.length], i % 2 ? GOLD : colors[(i + 1) % colors.length]] });
    }
  }

  private shell(s: { x: number; y: number; z: number; colors: Color[] }) {
    const r = this.r;
    const n = 130;
    const speed = 520 + r() * 190;
    for (let i = 0; i < n; i++) {
      // (evenly over a ball, each a little off its place)
      const u = 1 - (2 * (i + 0.5)) / n;
      const ring = Math.sqrt(1 - u * u);
      const a = i * 2.399963 + r() * 0.3;
      const v = speed * (0.86 + r() * 0.28);
      const c = i % 5 === 4 ? WHITE : s.colors[i % 2];
      this.put(s.x, s.y, s.z, Math.cos(a) * ring * v, u * v + 90, Math.sin(a) * ring * v, 1.1 + r() * 0.6, 12 + r() * 8, 0.65, c);
    }
    this.count.shell++;
    this.wrote();
  }

  /** A frame: the layer's clock (s), how many px a board unit shows as a view's unit away, the
   * drawing's pixels to a CSS one. */
  update(now: number, pxK: number, dpr: number) {
    this.now = now;
    if (this.due.length) {
      const go = this.due.filter((s) => s.at <= now);
      if (go.length) {
        this.due = this.due.filter((s) => s.at > now);
        for (const s of go) this.shell(s);
      }
    }
    this.points.visible = now < this.till;
    this.mat.uniforms.time.value = now;
    this.mat.uniforms.pxK.value = pxK;
    this.mat.uniforms.dpr.value = dpr;
  }

  /** Something alight, or shells still to go up: the scene isn't at rest. */
  get busy(): boolean {
    return this.now < this.till || this.due.length > 0;
  }

  /** For tests: where a spark thrown from `from` at `vel` is `age` seconds on (as the shader has it). */
  static at(from: Vector3, vel: Vector3, age: number, out = new Vector3()): Vector3 {
    const glide = (1 - Math.exp(-DRAG * age)) / DRAG;
    out.copy(from).addScaledVector(vel, glide);
    out.y -= FALL * age * age * 0.5;
    return out;
  }
}
