// Sparks: little lights thrown up that slow in the air and fall. A handful off a pin as it's put in
// (a place bought, won or handed over: pins.ts), in the owner's colour; fireworks over the middle
// of the board when a team completes a set, in the team's colour, the set's and gold; and rockets over a
// city's island as the real one has its New Year (year.ts). All of them are
// one set of points, each flying its own way worked out on the graphics card from when it was thrown:
// nothing is stepped frame by frame, and a burst costs a few numbers written once.
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial, Vector3 } from "three";
import type { Shell } from "./year";

/** As many alive at once (a set's fireworks are some 650, a pin's 36). */
const MOST = 1400;
/** How fast they fall (board units a second each second: far lighter than a die), and how the air
 * slows them (a second). */
const FALL = 420;
const DRAG = 2.4;
/** …and how much of that one that hangs in the air falls (a willow's). */
const HANG = 0.36;
/** Added to how much a spark flickers: it's one of a firework's burst. */
const BURST = 2;
/** How long a burst's light stays on what's around it (s: a third of it left by then). */
const GLOW = 0.3;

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
  // thrown, slowed by the air, falling (a size under nought: one that hangs in the air, and sinks slowly)
  float glide = (1.0 - exp(-${DRAG.toFixed(1)} * age)) / ${DRAG.toFixed(1)};
  vec3 p = position + vel * glide;
  p.y -= ${FALL.toFixed(1)} * (how.z < 0.0 ? ${HANG.toFixed(2)} : 1.0) * age * age * 0.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, abs(how.z) * (1.0 - 0.55 * k) * pxK / max(1.0, -mv.z) * dpr);
  // (bright at first, out by the end, flickering as it goes. A burst's come up as they draw apart:
  // a hundred lights added up in one place are a white blot.)
  float burst = step(${BURST.toFixed(1)}, how.w);
  float flick = how.w - burst * ${BURST.toFixed(1)};
  vA = mix(1.0, smoothstep(0.0, 0.3, age), burst) * (1.0 - k * k) * (1.0 - flick * (0.5 + 0.5 * sin(time * 46.0 + how.x * 91.0 + position.x)));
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
/** A New Year's fireworks, two colours each. */
const FESTIVE = [
  ["#ffd27a", "#ff6f91"],
  ["#7fdcff", "#fff6e0"],
  ["#c79bff", "#ffd27a"],
  ["#8dffb8", "#ffd27a"],
  ["#ff9a5c", "#fff6e0"],
].map((x) => x.map((c) => new Color(c)));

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
  /** Shells still to go up: when (s), where, in which colours, what kind, how big. */
  private due: { at: number; x: number; y: number; z: number; colors: Color[]; kind?: Shell["kind"]; size?: number; dot?: number }[] = [];
  /** The last burst: when (s), its colour. */
  private lit = { at: -100, color: new Color() };
  private r = rand(977);
  private c = new Color();
  /** For tests: how many bursts have gone off, of each kind. */
  count = { pin: 0, coin: 0, shell: 0, stamp: 0, rocket: 0, crown: 0, burst: 0, splash: 0 };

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

  /** (`later`: it's only seen this long from now, s.) */
  private put(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, flicker: number, c: Color, later = 0) {
    const i = this.next;
    this.next = (this.next + 1) % MOST;
    this.from.setXYZ(i, x, y, z);
    this.vel.setXYZ(i, vx, vy, vz);
    this.how.setXYZW(i, this.now + later, life, size, flicker);
    this.tint.setXYZ(i, c.r, c.g, c.b);
    this.till = Math.max(this.till, this.now + later + life);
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

  /** Off a landmark as it springs up at (x, z): a crown of them from round its plate, in its owner's colour and
   * gold. (The phone that bought it looks from close by: they start apart, each faint, or they'd be one
   * white blot.) */
  crown(x: number, z: number, color: Color) {
    const r = this.r;
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.7) / n) * Math.PI * 2;
      const rim = 13 + r() * 9;
      const out = 30 + r() * 95;
      const c = i % 3 === 2 ? GOLD : this.c.copy(color).lerp(WHITE, 0.15 + r() * 0.3);
      this.put(x + Math.cos(a) * rim, 8 + r() * 12, z + Math.sin(a) * rim, Math.cos(a) * out, 170 + r() * 230, Math.sin(a) * out, 0.6 + r() * 0.5, 4.5 + r() * 4.5, BURST + 0.45, c);
    }
    this.count.crown++;
    this.points.visible = true;
    this.wrote();
  }

  /** In the air at (x, y, z): one of three alike, gone in a burst of gold (the baggage claim: carousel.ts). */
  burst(x: number, y: number, z: number, color: Color) {
    const r = this.r;
    for (let i = 0; i < 54; i++) {
      // (even round a ball, out from it)
      const up = 1 - (2 * (i + 0.5)) / 54;
      const a = i * 2.39996 + r() * 0.3;
      const flat = Math.sqrt(1 - up * up);
      const out = 190 + r() * 210;
      const c = i % 4 === 3 ? WHITE : this.c.copy(color).lerp(GOLD, r());
      this.put(x + Math.cos(a) * flat * 16, y + up * 16, z + Math.sin(a) * flat * 16, Math.cos(a) * flat * out, up * out + 130, Math.sin(a) * flat * out, 0.7 + r() * 0.6, 9 + r() * 8, BURST + 0.4, c);
    }
    this.count.burst++;
    this.points.visible = true;
    this.wrote();
  }

  /** Water thrown up round something coming out of the sea, `rim` from the board's middle. */
  splash(rim: number, color: Color) {
    const r = this.r;
    const n = 84;
    for (let i = 0; i < n; i++) {
      const a = ((i + r()) / n) * Math.PI * 2;
      const out = 20 + r() * 90;
      const from = rim + (r() - 0.5) * 20;
      this.put(Math.cos(a) * from, 4, Math.sin(a) * from, Math.cos(a) * out, 130 + r() * 230, Math.sin(a) * out, 0.45 + r() * 0.4, 7 + r() * 9, 0, this.c.copy(color).lerp(WHITE, r() * 0.6), r() * 0.12);
    }
    this.count.splash++;
    this.points.visible = true;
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

  /**
   * A New Year's firework (year.ts `shellsOf`): a rocket up from (x, z) on the board, bursting
   * `left` seconds from now over (x + dx, z + dz). (None left: it bursts at once. `by`: so much bigger.)
   */
  rocket(x: number, z: number, of: Shell, n: number, left: number, by = 1) {
    const r = this.r;
    const to = { x: x + of.dx, y: of.up, z: z + of.dz };
    if (left > 0.12) {
      const steps = 24;
      for (let i = 0; i < steps; i++) {
        // (fast off the ground, slowing as it gets there)
        const k = 1 - (1 - i / steps) ** 1.8;
        this.put(x + (to.x - x) * k, 14 + (to.y - 14) * k, z + (to.z - z) * k, (r() - 0.5) * 26, -30 - r() * 50, (r() - 0.5) * 26, 0.28 + r() * 0.3, (9 - 4 * k) * by, 0.4, GOLD, (i / steps) * left);
      }
      this.points.visible = true;
      this.wrote();
    }
    this.count.rocket++;
    this.due.push({ at: this.now + Math.max(0, left), ...to, colors: of.kind === "willow" ? [GOLD, WHITE] : FESTIVE[n % FESTIVE.length], kind: of.kind, size: (of.kind === "ring" ? 0.72 : 0.84) * by, dot: by });
  }

  private shell(s: (typeof this.due)[number]) {
    const r = this.r;
    const big = s.size ?? 1;
    const dot = s.dot ?? 1;
    const kind = s.kind ?? "peony";
    this.lit.at = this.now;
    this.lit.color.copy(s.colors[0]);
    this.count.shell++;
    if (kind === "ring") {
      // (a hoop, tipped this way or that, round a small heart)
      const tip = 0.5 + r() * 0.7, turn = r() * Math.PI * 2;
      const n = 84;
      for (let i = 0; i < n; i++) {
        const heart = i % 4 === 3;
        const a = (i / n) * Math.PI * 2;
        const v = (heart ? 190 : 560) * big * (0.96 + r() * 0.08);
        const u = Math.cos(a) * v, w = Math.sin(a) * v;
        const flat = w * Math.cos(tip);
        this.put(s.x, s.y, s.z, u * Math.cos(turn) - flat * Math.sin(turn), w * Math.sin(tip) + 80, u * Math.sin(turn) + flat * Math.cos(turn), 1 + r() * 0.4, (16 + r() * 6) * dot, BURST + 0.4, heart ? WHITE : s.colors[i % 2]);
      }
      return this.wrote();
    }
    if (kind === "willow") {
      // (gold, thrown wide and hanging: each branch a few sparks one behind another, sinking as they go out)
      const branches = 46;
      for (let i = 0; i < branches; i++) {
        const u = 1 - (1.5 * (i + 0.5)) / branches;
        const ring = Math.sqrt(1 - u * u);
        const a = i * 2.399963 + r() * 0.3;
        const v = 470 * big * (0.85 + r() * 0.3);
        for (let k = 0; k < 3; k++) {
          const w = v * (1 - k * 0.13);
          this.put(s.x, s.y, s.z, Math.cos(a) * ring * w, u * w + 70, Math.sin(a) * ring * w, 1.5 + r() * 0.9 - k * 0.2, -(17 - k * 4 + r() * 4) * dot, BURST + 0.55, k ? GOLD : s.colors[i % 2]);
        }
      }
      return this.wrote();
    }
    const n = 130;
    const speed = (520 + r() * 190) * big;
    const from = this.v.set(s.x, s.y, s.z);
    for (let i = 0; i < n; i++) {
      // (evenly over a ball, each a little off its place)
      const u = 1 - (2 * (i + 0.5)) / n;
      const ring = Math.sqrt(1 - u * u);
      const a = i * 2.399963 + r() * 0.3;
      const v = speed * (0.86 + r() * 0.28);
      const c = i % 5 === 4 ? WHITE : s.colors[i % 2];
      const life = 1.1 + r() * 0.6;
      const vel = this.w.set(Math.cos(a) * ring * v, u * v + 90, Math.sin(a) * ring * v);
      this.put(s.x, s.y, s.z, vel.x, vel.y, vel.z, life, (12 + r() * 8) * (s.kind ? 1.4 : 1) * dot, BURST + 0.65, c);
      // (a New Year's crackles as it goes out)
      if (s.kind && i % 4 === 0) {
        const later = life * (0.5 + r() * 0.35);
        const p = Sparks.at(from, vel, later, this.p);
        this.put(p.x, p.y, p.z, (r() - 0.5) * 90, (r() - 0.5) * 90, (r() - 0.5) * 90, 0.12 + r() * 0.2, 13 * dot, 0.9, WHITE, later);
      }
    }
    this.wrote();
  }
  private v = new Vector3();
  private w = new Vector3();
  private p = new Vector3();

  /** The last burst's light on what's around it: how much of it is left (0 to 1), and its colour. */
  glow(now: number): { k: number; color: Color } {
    const age = now - this.lit.at;
    return { k: age < 0 || age > 4 * GLOW ? 0 : Math.exp(-age / GLOW), color: this.lit.color };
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
