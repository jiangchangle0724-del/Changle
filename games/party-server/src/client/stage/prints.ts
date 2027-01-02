// The lesson's footprints on the stage's floor: where each foot goes, and on which count, the way a dance
// school paints them. The right foot's are yellow like the coach's right glove, the left one's white. A
// whole print takes the weight; only its ball (or its heel) is a tap; an outline alone is a foot in the
// air over it. The next one to step on is bright, with a ring closing in on it as its beat comes, and the
// number on it is the count. They're read off the coach's own feet, so they lie where the coach steps.
import { CanvasTexture, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, SRGBColorSpace, ShaderMaterial, Vector3 } from "three";
import { poseOf, sheetOf } from "../coach/moves";
import { exaggerate } from "../coach/pose";
import type { Does } from "../coach/footwork";

export interface Step {
  /** the beat in the 8-count it's there on (0 = count 1) */
  at: number;
  foot: 1 | -1;
  does: Does;
  /** where on the floor (m), and which way the toes point */
  x: number;
  z: number;
  yaw: number;
}

const kept = new Map<string, readonly Step[]>();
/** Where a move's feet come down through its eight counts, danced as big as this song dances it. */
export function stepsOf(id: string, big = 1): readonly Step[] {
  const key = `${id}|${big}`;
  const had = kept.get(key);
  if (had) return had;
  const F = sheetOf(id);
  const out: Step[] = [];
  if (F)
    for (let from = 0; from < 8; from += F.len) {
      for (const f of F.list) {
        const at = from + f.at;
        if (at >= 8) break;
        // (a foot that only holds the other's weight where it stands is no step to take)
        const o = exaggerate(poseOf({ kind: "move", id }, at + 0.03, 0), big);
        const g = f.foot > 0 ? o.fR : o.fL;
        const c = Math.cos(o.turn), s = Math.sin(o.turn);
        out.push({ at, foot: f.foot, does: f.does, x: o.rx + g.x * c + g.z * s, z: o.rz - g.x * s + g.z * c, yaw: g.yaw + o.turn });
      }
    }
  kept.set(key, out);
  return out;
}

/** How far out from the middle a move's feet go (m), for the camera. */
export const reachOf = (id: string, big = 1): number => stepsOf(id, big).reduce((m, s) => Math.max(m, Math.abs(s.x) + 0.12), 0.3);

const spans = new Map<string, { top: number; wide: number }>();
/** How high and how far out a move's hands go (m, from the floor and from the middle), for the camera: never less than the head and the shoulders. */
export function handsOf(id: string, big = 1): { top: number; wide: number } {
  const key = `${id}|${big}`;
  const had = spans.get(key);
  if (had) return had;
  // (a pose's hands are measured from between the shoulders)
  const SHOULDERS = 1.36;
  let top = 1.8, wide = 0.45;
  for (let q = 0; q < 8; q += 0.25) {
    const o = exaggerate(poseOf({ kind: "move", id, only: "hands" }, q, 0), big);
    for (const h of [o.hR, o.hL]) {
      top = Math.max(top, SHOULDERS + h[1] + 0.14);
      wide = Math.max(wide, Math.hypot(h[0], h[2] * 0.4) + 0.12);
    }
  }
  const out = { top, wide };
  spans.set(key, out);
  return out;
}

/** How much of a print shows: all of it, its ball, its heel, or its outline. */
const PART: Record<Does, number> = { step: 0, stomp: 0, lean: 0, swivel: 0, touch: 1, toe: 1, slide: 1, heel: 2, kick: 3, knee: 3, flick: 3 };
const MOST = 20;
/** two steps nearer to each other than this (m) are one print */
const SAME = 0.055;
const RIGHT = new Color("#ffcf2e");
const LEFT = new Color("#f3f0ff");

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** The counts, white on clear, side by side: 1 to 8, and the "and" between them. */
function digits(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 9 * 96;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.font = "800 84px system-ui, 'PingFang SC', 'Noto Sans SC', Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#fff";
  for (let i = 0; i < 9; i++) g.fillText(i < 8 ? String(i + 1) : "+", i * 96 + 48, 52);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const W = 0.44;
const H = 0.68;

export class Prints {
  readonly mesh: InstancedMesh;
  private readonly look: InstancedBufferAttribute;
  private readonly more: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private readonly tex: CanvasTexture;
  private readonly mat: ShaderMaterial;
  /** how much of them is there: they come and go softly */
  private up = 0;
  private was: { id: string; big: number } | null = null;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3(1, 1, 1);
  private readonly y = new Vector3(0, 1, 0);

  constructor() {
    const g = new PlaneGeometry(W, H);
    g.rotateX(-Math.PI / 2);
    this.look = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    this.more = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    this.tint = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    g.setAttribute("aLook", this.look);
    g.setAttribute("aMore", this.more);
    g.setAttribute("aTint", this.tint);
    this.tex = digits();
    this.mat = new ShaderMaterial({
      uniforms: { uDigits: { value: this.tex }, uUp: { value: 0 } },
      vertexShader: `attribute vec4 aLook, aMore; attribute vec3 aTint; varying vec2 vP; varying vec4 vLook, vMore; varying vec3 vTint;
void main() { vP = (uv - 0.5) * vec2(${W.toFixed(3)}, ${H.toFixed(3)}); vLook = aLook; vMore = aMore; vTint = aTint; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      // aLook: how bright, which part of it (PART), which foot, the digit (-1: none); aMore: the ring's way in (0: closed, -1: none), a flash as it lands, the foot's on it, which way it's turned
      fragmentShader: `varying vec2 vP; varying vec4 vLook, vMore; varying vec3 vTint; uniform sampler2D uDigits; uniform float uUp;
float ell(vec2 p, vec2 r) { float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
void main() {
  // (the sole: its ball, wider on the outside, and its heel)
  float ball = ell(vP - vec2(0.010 * vLook.z, 0.062), vec2(0.066, 0.092));
  float heel = ell(vP - vec2(0.0, -0.098), vec2(0.049, 0.060));
  float sole = smin(ball, heel, 0.034);
  float aa = fwidth(sole) + 0.0008;
  int part = int(vLook.y + 0.5);
  float fill = 1.0 - smoothstep(-aa, aa, part == 1 ? ball + 0.006 : part == 2 ? heel : sole);
  if (part == 3) fill = 0.0;
  float line = 1.0 - smoothstep(0.0035, 0.0035 + aa, abs(sole + 0.003));
  // (a tap's and a foot in the air's outline is dashed)
  if (part > 0) line *= 0.45 + 0.55 * step(0.42, fract(atan(vP.x, vP.y + 0.015) * 2.55));
  float ringD = abs(sole - 0.010 - 0.105 * max(0.0, vMore.x));
  float ring = vMore.x < 0.0 ? 0.0 : (1.0 - smoothstep(0.0035, 0.0035 + aa * 1.6, ringD)) * (1.0 - 0.75 * vMore.x);
  float glow = exp(-max(0.0, sole) * 26.0) * step(0.0, sole);
  float a = vLook.x * (fill * 0.80 + line * 0.9) + ring + glow * (0.12 * vLook.x + 0.75 * vMore.y + 0.42 * vMore.z);
  vec3 col = mix(vTint, vec3(1.0), 0.65 * vMore.y);
  if (vLook.w > -0.5) {
    // (the count, on the ball of the foot, whichever way the toes point: read from the room)
    vec2 v = (vP - vec2(0.010 * vLook.z, 0.060)) / 0.112;
    float c = cos(vMore.w), s = sin(vMore.w);
    vec2 d = vec2(v.x * c - v.y * s, v.x * s + v.y * c);
    if (abs(d.x) < 0.5 && abs(d.y) < 0.5) {
      float t = texture2D(uDigits, vec2((vLook.w + 0.5 + d.x * 0.92) / 9.0, d.y + 0.5)).a;
      float on = fill > 0.5 ? 1.0 : 0.0;
      col = mix(col, mix(vTint, vec3(0.045, 0.030, 0.110), on), t);
      a = mix(a, max(a, mix(0.95, 1.0, on) * min(1.0, vLook.x * 1.3)), t);
    }
  }
  a = min(1.0, a) * uUp;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    this.mesh = new InstancedMesh(g, this.mat, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -3;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  /**
   * The prints for `id` at beat `p` of its eight counts (before 0: counting in), or none (null).
   * `round`: it goes round and round, so what's been stepped on comes again.
   */
  frame(id: string | null, big: number, p: number, dt: number, round = false) {
    const steps = id ? stepsOf(id, big) : [];
    if (id && steps.length) this.was = { id, big };
    const to = id && steps.length ? 1 : 0;
    this.up = Math.abs(to - this.up) < 0.02 ? to : this.up + (to - this.up) * (1 - Math.exp(-dt * 7));
    this.mesh.visible = this.up > 0.01;
    this.mat.uniforms.uUp!.value = this.up;
    if (!this.mesh.visible) {
      this.was = null;
      return;
    }
    // (on their way out: as they were)
    if (!to || !this.was) return;
    // where they come down, each spot once
    const spots: { s: Step; on: Step[] }[] = [];
    for (const s of steps) {
      const at = spots.find((q) => q.s.foot === s.foot && Math.hypot(q.s.x - s.x, q.s.z - s.z) < SAME);
      if (at) at.on.push(s);
      else spots.push({ s, on: [s] });
    }
    // how long until each step (one that's been: a round later, or never)
    const wait = (s: Step) => {
      const w = s.at - p;
      return w > -0.04 ? w : round ? w + 8 : 99;
    };
    const order = [...steps].filter((s) => s.does !== "lean").sort((a, b) => wait(a) - wait(b));
    const first = order[0] ? wait(order[0]) : 99;
    const second = order.find((s) => wait(s) > first + 0.2);
    let n = 0;
    for (const { s, on } of spots.slice(0, MOST)) {
      const next = [...on].filter((x) => x.does !== "lean").sort((a, b) => wait(a) - wait(b))[0] ?? null;
      const w = next ? wait(next) : 99;
      // (the last step this foot took: is it here?)
      const mine = steps.filter((x) => x.foot === s.foot && x.at <= p + 0.04).sort((a, b) => b.at - a.at)[0];
      const here = !!mine && on.includes(mine);
      const since = here ? p - mine.at : 99;
      const shown = here && w > 0.9 ? mine : (next ?? on[0]!);
      const now = w < 50 && w <= first + 0.02;
      const soon = !!second && w < 50 && w <= wait(second) + 0.02;
      const bright = now ? 0.62 + 0.38 * smooth(1 - w) : soon ? 0.44 : w < 50 ? 0.22 : 0.12;
      const label = w < 50 && next ? (Math.abs(next.at - Math.round(next.at)) < 0.1 ? Math.round(next.at) % 8 : 8) : -1;
      this.look.setXYZW(n, here ? Math.max(bright, 0.55) : bright, PART[shown.does], s.foot, label);
      const turn = Math.PI + shown.yaw;
      this.more.setXYZW(n, now && w < 1 && w > 0 ? w : -1, since < 0.5 ? (1 - since / 0.5) ** 2 : 0, here ? 1 : 0, turn);
      const c = s.foot > 0 ? RIGHT : LEFT;
      this.tint.setXYZ(n, c.r, c.g, c.b);
      this.q.setFromAxisAngle(this.y, turn);
      // (a pose's foot is its ankle: the sole lies ahead of it)
      this.mesh.setMatrixAt(n, this.m.compose(this.p.set(s.x + 0.068 * Math.sin(shown.yaw), 0.006, s.z + 0.068 * Math.cos(shown.yaw)), this.q, this.s));
      n++;
    }
    this.mesh.count = n;
    this.look.needsUpdate = this.more.needsUpdate = this.tint.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.tex.dispose();
    this.mesh.dispose();
  }
}
