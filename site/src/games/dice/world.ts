import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bowlAt, DEEP, RIM, ROUND } from "./throw";
import { under, type Eye, type Look, type Tone } from "./table";
import { oops } from "../../lib/oops";

/**
 * 七八九 in 3D: a round lacquer table at night, a night-sky porcelain bowl with a gold rim, the two
 * dice, and the table's one glass, its beer lit from inside like a lamp. Everything is made here from
 * geometry and a few pictures painted at the start; nothing is downloaded. Stage.tsx owns the canvas
 * and the clock, table.ts says each frame what is where.
 *
 * Lengths are in sides of a die; the bowl's floor is y = 0, the table lies a little under it, and z
 * comes towards whoever is looking.
 */

const TABLE_Y = -0.46;
const TABLE_R = 9.4;
/** the glass: how far from the middle, how wide at the foot and at the lip, how tall, how thick */
const G = { at: 5.1, foot: 1.06, lip: 1.34, tall: 3.7, wall: 0.075, base: 0.34 };
const INSIDE = G.tall - G.base;
const RING = 3.42;
const BULBS = 30;
const FOV = 30;
const DEG = Math.PI / 180;
const smooth = (x: number) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

export type Box = { x: number; y: number; w: number; h: number };
export type World = {
  resize(w: number, h: number, dpr: number): void;
  /** the part of the screen that is the picture's own (the rest lies under words and buttons), and how much of its foot is for words at times */
  place(box: Box, foot?: number): void;
  render(look: Look, now: number): void;
  /** the spot over the bowl, `height` up, that a point of the screen lies on */
  over(x: number, y: number, height: number): { x: number; z: number };
  /** how many pixels one side of a die is, over the bowl */
  scale(): number;
  /** where the glass's lip is on the screen, for the tag beside it */
  lip(): { x: number; y: number };
  gel(color: string): void;
  /** builds everything ahead; fails when something in it can't be drawn on this phone */
  warm(): Promise<unknown>;
  /** the same, found out later */
  broken(): boolean;
  info(): { calls: number; tris: number };
  /** (scripts/dice_still.py photographs the table without what stands on it) */
  scene: THREE.Scene;
  dispose(): void;
};

/* ---------------- pictures painted at the start ---------------- */

/** (the same speckles every time) */
function seeded(a: number) {
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function spot(stops: [number, string][], size = 128) {
  return painted(size, size, (g) => {
    const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, color] of stops) r.addColorStop(at, color);
    g.fillStyle = r;
    g.fillRect(0, 0, size, size);
  });
}

/**
 * The glaze inside the bowl, seen from above and unrolled along the wall: a night sky, after the
 * tenmoku tea bowls whose spots shine blue and violet.
 */
function glaze() {
  const S = 1024;
  const R = S / 2;
  return painted(S, S, (g) => {
    const rand = seeded(789);
    const base = g.createRadialGradient(R, R, 0, R, R, R);
    base.addColorStop(0, "#1b2f86");
    base.addColorStop(0.32, "#14226e");
    base.addColorStop(0.62, "#0d1450");
    base.addColorStop(0.88, "#0a0c36");
    base.addColorStop(1, "#160d33");
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    // fine streaks running down from the rim, as glaze does in the fire
    g.lineCap = "round";
    for (let i = 0; i < 620; i++) {
      const a = rand() * Math.PI * 2;
      const from = R * (0.985 - rand() * 0.06);
      const to = R * (0.9 - rand() * rand() * 0.42);
      const l = g.createLinearGradient(R + Math.cos(a) * from, R + Math.sin(a) * from, R + Math.cos(a) * to, R + Math.sin(a) * to);
      const hue = rand() < 0.3 ? "188,160,255" : rand() < 0.5 ? "120,190,255" : "90,120,255";
      l.addColorStop(0, `rgba(${hue},${0.1 + rand() * 0.22})`);
      l.addColorStop(1, `rgba(${hue},0)`);
      g.strokeStyle = l;
      g.lineWidth = 0.8 + rand() * 2.2;
      g.beginPath();
      g.moveTo(R + Math.cos(a) * from, R + Math.sin(a) * from);
      g.lineTo(R + Math.cos(a + 0.01) * to, R + Math.sin(a + 0.01) * to);
      g.stroke();
    }
    // the spots: dark inside, a ring of light round each, more of them towards the middle
    g.globalCompositeOperation = "lighter";
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 74; i++) {
      const a = rand() * Math.PI * 2;
      const d = R * 0.9 * Math.pow(rand(), 0.72);
      const r = (5 + rand() * rand() * 30) * (1 - (d / R) * 0.45);
      const x = R + Math.cos(a) * d;
      const y = R + Math.sin(a) * d;
      if (spots.some(([u, v, w]) => Math.hypot(u - x, v - y) < (w + r) * 1.05)) continue;
      spots.push([x, y, r]);
      const tint = [
        [64, 128, 255],
        [70, 205, 255],
        [150, 110, 255],
        [90, 160, 255],
      ][Math.floor(rand() * 4)];
      const halo = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.3);
      halo.addColorStop(0, `rgba(${tint},0)`);
      halo.addColorStop(0.24, `rgba(${tint},0.62)`);
      halo.addColorStop(0.42, `rgba(${tint},0.24)`);
      halo.addColorStop(1, `rgba(${tint},0)`);
      g.fillStyle = halo;
      g.beginPath();
      g.arc(x, y, r * 2.3, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
    for (const [x, y, r] of spots) {
      const core = g.createRadialGradient(x, y, 0, x, y, r * 0.95);
      core.addColorStop(0, "rgba(6,8,34,0.9)");
      core.addColorStop(0.7, "rgba(8,10,46,0.62)");
      core.addColorStop(1, "rgba(8,10,46,0)");
      g.fillStyle = core;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    // stars
    for (let i = 0; i < 520; i++) {
      const a = rand() * Math.PI * 2;
      const d = R * 0.98 * Math.sqrt(rand());
      g.fillStyle = `rgba(${rand() < 0.4 ? "200,225,255" : "255,240,214"},${0.25 + rand() * 0.6})`;
      g.beginPath();
      g.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, 0.5 + rand() * rand() * 1.9, 0, 7);
      g.fill();
    }
  });
}

/** The same glaze where it ran down the outside of the bowl: thick and blue under the rim, thin and dark by the foot, a gold line round it. */
function glazeRun() {
  const W = 1536;
  const H = 384;
  return painted(W, H, (g) => {
    const rand = seeded(97);
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, "#27389c");
    base.addColorStop(0.3, "#1a2478");
    base.addColorStop(0.72, "#0f1450");
    base.addColorStop(1, "#0a0b32");
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    // (drawn twice, a picture's width apart: it closes round the bowl)
    const twice = (x: number, r: number, draw: (x: number) => void) => {
      draw(x);
      if (x < r) draw(x + W);
      else if (x > W - r) draw(x - W);
    };
    g.lineCap = "round";
    for (let i = 0; i < 900; i++) {
      const x = rand() * W;
      const from = H * rand() * 0.12;
      const to = H * (0.2 + rand() * rand() * 0.72);
      const l = g.createLinearGradient(0, from, 0, to);
      const hue = rand() < 0.3 ? "188,160,255" : rand() < 0.5 ? "120,190,255" : "90,120,255";
      l.addColorStop(0, `rgba(${hue},${0.12 + rand() * 0.3})`);
      l.addColorStop(1, `rgba(${hue},0)`);
      g.strokeStyle = l;
      g.lineWidth = 0.8 + rand() * 2.6;
      twice(x, 8, (at) => {
        g.beginPath();
        g.moveTo(at, from);
        g.lineTo(at + 2, to);
        g.stroke();
      });
    }
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 46; i++) {
      const x = rand() * W;
      const y = H * (0.14 + rand() * 0.6);
      const r = 7 + rand() * rand() * 26;
      const tint = rand() < 0.5 ? "70,150,255" : "150,110,255";
      twice(x, r * 2.2, (at) => {
        const halo = g.createRadialGradient(at, y, r * 0.5, at, y, r * 2.2);
        halo.addColorStop(0, `rgba(${tint},0)`);
        halo.addColorStop(0.26, `rgba(${tint},0.5)`);
        halo.addColorStop(0.46, `rgba(${tint},0.18)`);
        halo.addColorStop(1, `rgba(${tint},0)`);
        g.fillStyle = halo;
        g.fillRect(at - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
      });
    }
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#d9a24a";
    g.fillRect(0, H * 0.13, W, 4);
    g.fillRect(0, H * 0.165, W, 2);
    g.fillRect(0, H * 0.9, W, 4);
  });
}

/** The table from above: plum lacquer with a gold inlay, cloud scrolls between two lines. */
function lacquer() {
  const S = 1536;
  const R = S / 2;
  const u = R / TABLE_R;
  return painted(S, S, (g) => {
    const rand = seeded(43);
    const base = g.createRadialGradient(R, R * 0.92, 0, R, R, R);
    base.addColorStop(0, "#3b1650");
    base.addColorStop(0.45, "#2b1040");
    base.addColorStop(0.8, "#1c092e");
    base.addColorStop(1, "#12051f");
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const a = rand() * Math.PI * 2;
      const d = R * Math.sqrt(rand());
      g.fillStyle = `rgba(255,214,140,${0.05 + rand() * 0.2})`;
      g.fillRect(R + Math.cos(a) * d, R + Math.sin(a) * d, 1.4, 1.4);
    }
    const gold = g.createLinearGradient(0, 0, S, S);
    gold.addColorStop(0, "#ffe6a6");
    gold.addColorStop(0.35, "#e2a843");
    gold.addColorStop(0.6, "#ffdc8c");
    gold.addColorStop(1, "#b87a24");
    g.strokeStyle = gold;
    g.fillStyle = gold;
    const ring = (r: number, w: number, alpha = 1) => {
      g.globalAlpha = alpha;
      g.lineWidth = w * u;
      g.beginPath();
      g.arc(R, R, r * u, 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    };
    ring(RING - 0.27, 0.035);
    ring(RING + 0.27, 0.035);
    ring(6.05, 0.05);
    ring(6.2, 0.02);
    ring(8.75, 0.07);
    ring(8.95, 0.025);
    // scrolls: a fret of little clouds between the two outer rings
    const N = 28;
    for (let i = 0; i < N; i++) {
      g.save();
      g.translate(R, R);
      g.rotate((i / N) * Math.PI * 2);
      g.translate(0, -7.45 * u);
      g.globalAlpha = 0.72;
      g.lineWidth = 0.052 * u;
      g.lineCap = "round";
      for (const s of [-1, 1]) {
        g.beginPath();
        for (let k = 0; k <= 40; k++) {
          const a = (k / 40) * Math.PI * 3.1;
          const r = 0.36 * u * (1 - k / 52);
          const x = s * (0.4 * u - Math.cos(a) * r);
          const y = Math.sin(a) * r * 0.92;
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
      }
      g.beginPath();
      g.moveTo(-0.78 * u, 0.42 * u);
      g.quadraticCurveTo(0, 0.86 * u, 0.78 * u, 0.42 * u);
      g.stroke();
      g.beginPath();
      g.arc(0, -0.5 * u, 0.07 * u, 0, 7);
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  });
}

/* ---------------- shapes ---------------- */

/** A profile of (radius, height) spun round the upright axis. */
function spun(points: [number, number][], steps = 96) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)),
    steps,
  );
}

function bowlInside() {
  const pts: [number, number][] = [];
  const along: number[] = [0];
  const N = 46;
  for (let i = 0; i <= N; i++) {
    const r = RIM * Math.sin(((i / N) * Math.PI) / 2);
    pts.push([r, bowlAt(r)]);
    if (i) along.push(along[i - 1] + Math.hypot(r - pts[i - 1][0], bowlAt(r) - pts[i - 1][1]));
  }
  const around = 120;
  const geo = spun(pts, around);
  // the glaze's picture lies in the bowl from above, stretched evenly down the wall
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const all = along[N];
  for (let j = 0; j <= around; j++)
    for (let i = 0; i <= N; i++) {
      const a = (j / around) * Math.PI * 2;
      const d = (along[i] / all) * 0.5;
      uv.setXY(j * (N + 1) + i, 0.5 + Math.sin(a) * d, 0.5 + Math.cos(a) * d);
    }
  return geo;
}

function dieGeometry() {
  return new RoundedBoxGeometry(1, 1, 1, 6, ROUND);
}

/* ---------------- light ---------------- */

/** The room everything glossy reflects: violet dusk, a long warm lamp over the table, pink and cyan signs at the sides. */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const sky = new THREE.SphereGeometry(20, 32, 20);
  const n = sky.attributes.position.count;
  const col = new Float32Array(n * 3);
  const low = new THREE.Color("#150b33");
  const high = new THREE.Color("#5b43a8");
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const y = sky.attributes.position.getY(i) / 20;
    c.lerpColors(low, high, Math.pow(Math.max(0, y * 0.5 + 0.5), 1.4)).toArray(col, i * 3);
  }
  sky.setAttribute("color", new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  /** `round`: a bulb, or a glow without an edge, instead of a panel (whose corners would show in the bowl) */
  const lamp = (color: string, power: number, w: number, h: number, at: [number, number, number], round?: THREE.Texture) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, ...(round && { map: round, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }) }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp("#fff1dc", 9, 5.4, 1.5, [-2.6, 6.4, 1.2]);
  const bulb = spot([[0, "#fff"], [0.62, "#fff"], [0.86, "#555"], [1, "#000"]]);
  const glow = spot([[0, "#fff"], [0.35, "#999"], [0.7, "#2a2a2a"], [1, "#000"]]);
  lamp("#ffffff", 6, 1.7, 1.7, [2.6, 6.2, 2.4], bulb);
  lamp("#ff8fc4", 5, 1.1, 5.4, [-6.2, 1.8, -1.6]);
  lamp("#6fd8ff", 5.5, 1.1, 5.4, [6.2, 1.8, -1.2]);
  lamp("#ffc36a", 4, 5, 1.0, [0, 1.5, -6.4]);
  lamp("#fff4e6", 1.1, 9, 5.6, [0.4, 3.2, 7.6], glow);
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.015);
  p.dispose();
  bulb.dispose();
  glow.dispose();
  s.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return t;
}

const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
// how near the middle of the nearest bubble, and that bubble's own number
vec2 bubbles(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float d = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    float h = hash21(i + g);
    vec2 o = vec2(h, hash21(i + g + 17.3)) * 0.8 + 0.1;
    float q = length(g + o - f) / (0.45 + 0.55 * h);
    if (q < d) { d = q; id = h; }
  }
  return vec2(d, id);
}
`;

/** The beer's own shape: as wide as the glass is there, up to a surface that leans. */
const BEER_SHAPE = /* glsl */ `
uniform float uLevel;
uniform vec2 uLean;
uniform float uTime;
uniform float uFizz;
const float FOOT = ${(G.foot - G.wall).toFixed(4)};
const float LIP = ${(G.lip - G.wall).toFixed(4)};
const float BASE = ${G.base.toFixed(4)};
const float INSIDE = ${INSIDE.toFixed(4)};
float widthAt(float y){ return mix(FOOT, LIP, clamp((y + BASE) / (INSIDE + BASE), 0.0, 1.0)); }
float surfaceAt(vec2 xz){
  float wave = 0.02 * uFizz * (sin(xz.x * 5.0 + uTime * 9.0) + cos(xz.y * 4.3 - uTime * 7.0));
  return uLevel * INSIDE + dot(uLean, xz) * smoothstep(0.0, 0.12, uLevel) + wave;
}
`;

const TONES: Record<Tone, string> = { calm: "#8a5cff", pour: "#ffab2e", drink: "#ff4f6d", turn: "#2ee6e6", fire: "#ff5a2e" };

export function createWorld(canvas: HTMLCanvasElement): World {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  // (a shader this phone's chip won't take: the photograph is better than a table with holes in it)
  let broken = false;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    // (whoever plays only sees a photograph: this is how anybody finds out)
    const why = gl.getShaderInfoLog(fragment)?.trim() || gl.getShaderInfoLog(vertex)?.trim() || gl.getProgramInfoLog(program)?.trim();
    if (!broken && !gl.isContextLost()) oops("error", new Error(`七八九: a shader didn't compile. ${why?.slice(0, 200) ?? ""}`));
    broken = true;
  };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let shadowsOf = "";
  const scene = new THREE.Scene();
  const env = studio(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.85;
  const eye = new THREE.PerspectiveCamera(FOV, 1, 0.5, 90);

  const key = new THREE.DirectionalLight("#fff0dc", 2.3);
  key.position.set(-4.6, 10, 5.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5.2, right: 5.2, top: 6.6, bottom: -5.6, near: 2, far: 24 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  const cool = new THREE.DirectionalLight("#7ad8ff", 0.85);
  cool.position.set(6, 4, -5);
  scene.add(key, key.target, cool, new THREE.HemisphereLight("#cfc4ff", "#3a1f6a", 0.75));
  /** the beer is a lamp */
  const glow = new THREE.PointLight("#ff9a2a", 0, 15, 1.7);
  scene.add(glow);

  const time = { value: 0 };
  const tone = { value: new THREE.Color(TONES.calm) };
  const mood = { value: 0 };
  const gelNow = new THREE.Color("#2ed3d9");
  /** which way is up on the screen: the beer and the room keep to it when the phone is tipped */
  const upNow = new THREE.Vector2(0, 1);
  const color = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  const v3b = new THREE.Vector3();
  const obj = new THREE.Object3D();

  const gold = new THREE.MeshStandardMaterial({ color: "#ffcf74", metalness: 1, roughness: 0.2, envMapIntensity: 1.5, emissive: "#a8621a", emissiveIntensity: 0.32 });
  const added = (map: THREE.Texture | null, more: THREE.MeshBasicMaterialParameters = {}) =>
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, ...more });

  /* ---------------- behind it all: the bar at night, out of focus ---------------- */
  const LAMPS = 16;
  const backUniforms = {
    uTime: time,
    uTone: tone,
    uMood: mood,
    uGel: { value: gelNow },
    uAspect: { value: 0.5 },
    uTilt: { value: 0 },
    uPan: { value: 0 },
    uUp: { value: upNow },
    uLamps: {
      value: Array.from({ length: LAMPS }, (_, i) => {
        const rand = seeded(i * 97 + 5);
        rand();
        return new THREE.Vector4((i / LAMPS) * 2.4 - 1.2 + rand() * 0.14, 0.2 + rand() * 0.95, 0.045 + rand() * rand() * 0.13, rand());
      }),
    },
  };
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: backUniforms,
      depthWrite: false,
      toneMapped: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime, uMood, uAspect, uTilt, uPan;
        uniform vec2 uUp;
        uniform vec3 uTone, uGel;
        uniform vec4 uLamps[${LAMPS}];
        ${NOISE}
        void main(){
          vec2 p = vec2(vUv.x * uAspect, vUv.y);
          // (level with the room, however the phone is held)
          p = vec2(p.x * uUp.y - p.y * uUp.x - uPan, dot(p, uUp) - uTilt);
          vec3 low = vec3(0.0045, 0.0022, 0.0165), high = vec3(0.017, 0.0075, 0.052);
          vec3 c = mix(low, high, smoothstep(-0.7, 1.1, p.y));
          vec2 q = p - vec2(0.0, 0.46);
          c += mix(vec3(0.052, 0.013, 0.105), uTone * 0.16, uMood) * exp(-2.6 * dot(q, q));
          for (int i = 0; i < ${LAMPS}; i++) {
            vec4 l = uLamps[i];
            vec2 at = vec2(l.x * max(uAspect, 0.62) + 0.012 * sin(uTime * 0.3 + l.w * 40.0), l.y + 0.01 * cos(uTime * 0.23 + l.w * 30.0));
            float d = length(p - at) / l.z;
            float disc = smoothstep(1.0, 0.86, d) * (0.62 + 0.38 * smoothstep(0.4, 1.0, d));
            vec3 hue = l.w < 0.28 ? vec3(1.0, 0.36, 0.62) : l.w < 0.52 ? vec3(1.0, 0.7, 0.26) : l.w < 0.76 ? uGel : vec3(0.62, 0.4, 1.0);
            c += hue * hue * disc * (0.062 + 0.026 * sin(uTime * (0.5 + l.w) + l.w * 50.0));
          }
          c += (hash21(gl_FragCoord.xy) - 0.5) / 160.0;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  back.frustumCulled = false;
  // (after everything solid, so only what shows of it is painted)
  back.renderOrder = 50;
  scene.add(back);

  /* ---------------- the table: it turns, and brings the glass to the front ---------------- */
  const susan = new THREE.Group();
  scene.add(susan);
  const topMap = lacquer();
  topMap.generateMipmaps = true;
  const topMat = new THREE.MeshPhysicalMaterial({ map: topMap, roughness: 0.5, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.5, emissive: "#ffffff", emissiveMap: topMap, emissiveIntensity: 0.3 });
  // the beer's lamp lights the bowl and the dice; on the lacquer its light is painted (the pool), or it would be a white-hot dot
  const unlamped = (sh: { fragmentShader: string }) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("( NUM_POINT_LIGHTS > 0 )", "( 0 > 1 )"));
  };
  topMat.onBeforeCompile = unlamped;
  const edgeMat = gold.clone();
  edgeMat.onBeforeCompile = unlamped;
  const top = new THREE.Mesh(new THREE.CircleGeometry(TABLE_R, 128), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = TABLE_Y;
  top.receiveShadow = true;
  const edge = new THREE.Mesh(new THREE.TorusGeometry(TABLE_R, 0.1, 12, 160), edgeMat);
  edge.rotation.x = Math.PI / 2;
  edge.position.y = TABLE_Y - 0.02;
  susan.add(top, edge);

  /* the lights let into it, running round the way the game goes */
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.082, 14, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), BULBS);
  const halos = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    added(
      spot([
        [0, "rgba(255,255,255,1)"],
        [0.12, "rgba(255,255,255,0.55)"],
        [0.4, "rgba(255,255,255,0.12)"],
        [1, "rgba(255,255,255,0)"],
      ]),
    ),
    BULBS,
  );
  for (let i = 0; i < BULBS; i++) {
    const a = (i / BULBS) * Math.PI * 2;
    bulbs.setMatrixAt(i, m4.makeScale(1, 0.62, 1).setPosition(Math.sin(a) * RING, TABLE_Y + 0.02, Math.cos(a) * RING));
    obj.position.set(Math.sin(a) * RING, TABLE_Y + 0.03, Math.cos(a) * RING);
    obj.rotation.set(-Math.PI / 2, 0, 0);
    obj.scale.setScalar(1);
    obj.updateMatrix();
    halos.setMatrixAt(i, obj.matrix);
    bulbs.setColorAt(i, color.set("#ffffff"));
    halos.setColorAt(i, color.set("#000000"));
  }
  halos.renderOrder = 2;
  halos.frustumCulled = bulbs.frustumCulled = false;
  // (they stay put while the table turns under them: the way round is the table's, not the glass's)
  scene.add(bulbs, halos);

  const shadeTex = spot([
    [0, "rgba(4,2,16,0.85)"],
    [0.45, "rgba(4,2,16,0.5)"],
    [1, "rgba(4,2,16,0)"],
  ]);
  const shade = (w: number, d: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    return m;
  };
  const bowlShade = shade(8.2, 8.2);
  bowlShade.position.set(0.25, TABLE_Y + 0.012, 0.2);
  scene.add(bowlShade);

  /* ---------------- the bowl ---------------- */
  const glazeMap = glaze();
  const inside = new THREE.Mesh(
    bowlInside(),
    new THREE.MeshPhysicalMaterial({ map: glazeMap, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9, emissive: "#ffffff", emissiveMap: glazeMap, emissiveIntensity: 0.62, side: THREE.DoubleSide }),
  );
  inside.receiveShadow = true;
  scene.add(inside);
  const outsideMap = glazeRun();
  // (the shape begins at the rim, and so does the picture)
  outsideMap.flipY = false;
  const outside = new THREE.Mesh(
    spun(
      [
        [RIM + 0.07, DEEP + 0.015],
        // (seen from the side, over a glass that is nearly empty: a round belly, no corners)
        ...new THREE.SplineCurve(
          [
            [RIM + 0.1, DEEP - 0.08],
            [RIM - 0.02, DEEP - 0.42],
            [RIM - 0.34, 0.42],
            [RIM - 0.92, -0.02],
            [1.62, -0.2],
            [1.4, -0.26],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
        )
          .getSpacedPoints(40)
          .map((v): [number, number] => [v.x, v.y]),
        [1.34, TABLE_Y + 0.02],
        [1.28, TABLE_Y],
      ],
      120,
    ),
    new THREE.MeshPhysicalMaterial({ map: outsideMap, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1, emissive: "#ffffff", emissiveMap: outsideMap, emissiveIntensity: 0.42, side: THREE.DoubleSide }),
  );
  outside.castShadow = true;
  scene.add(outside);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM + 0.035, 0.066, 14, 160), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = DEEP + 0.012;
  rim.castShadow = true;
  scene.add(rim);

  /* ---------------- the dice ---------------- */
  const pip = new THREE.MeshPhysicalMaterial({ color: "#fbfaff", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.95, emissive: "#ffffff", emissiveIntensity: 0.1 });
  pip.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vDie;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDie = position;");
    // the pips are worked out where they are drawn: sharp at any size, sunk a little into the side
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vDie;
        uniform mat3 normalMatrix;
        // xyz: the way out from the pip's middle; w: how far from its edge (below 0: inside)
        vec4 pipAt(vec3 p, out float red){
          vec3 a = abs(p);
          vec3 ex, ey;
          vec2 u;
          int n;
          if (a.z > a.x && a.z > a.y) { u = p.xy; ex = vec3(1, 0, 0); ey = vec3(0, 1, 0); n = p.z > 0.0 ? 5 : 2; }
          else if (a.y > a.x) { u = p.xz; ex = vec3(1, 0, 0); ey = vec3(0, 0, 1); n = p.y > 0.0 ? 3 : 4; }
          else { u = p.yz; ex = vec3(0, 1, 0); ey = vec3(0, 0, 1); n = p.x > 0.0 ? 6 : 1; }
          red = (n == 1 || n == 4) ? 1.0 : 0.0;
          float r = n == 1 ? 0.178 : 0.105;
          const float o = 0.245;
          vec2 best = vec2(9.0);
          if (n == 1 || n == 3 || n == 5) best = u;
          if (n > 1) {
            vec2 s = n >= 4 ? vec2(u.x < 0.0 ? -1.0 : 1.0, u.y < 0.0 ? -1.0 : 1.0) : vec2(u.x + u.y < 0.0 ? -1.0 : 1.0);
            vec2 c = u - s * o;
            if (dot(c, c) < dot(best, best)) best = c;
            if (n == 6) { c = u - vec2(0.0, s.y * o) - vec2(0.0); c = vec2(u.x - s.x * o, u.y); if (dot(c, c) < dot(best, best)) best = c; }
          }
          float d = length(best);
          return vec4((ex * best.x + ey * best.y) / max(d, 1e-4), d - r);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float pipRed;
        vec4 pipHere = pipAt(vDie, pipRed);
        // (never wide: over the edge of a side the distance jumps to another side's pips)
        float pipEdge = clamp(fwidth(pipHere.w), 0.002, 0.03);
        float pipOn = 1.0 - smoothstep(-pipEdge, pipEdge, pipHere.w);
        // a soft dark line just inside the lip: it is a hollow
        float pipDip = smoothstep(-0.05, 0.0, pipHere.w) * pipOn;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.011, 0.009, 0.03), vec3(0.86, 0.012, 0.055), pipRed) * (1.0 - 0.35 * pipDip), pipOn);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize(normal - normalize(normalMatrix * pipHere.xyz + 1e-5) * pipOn * clamp(1.0 + pipHere.w * 9.0, 0.0, 1.0) * 0.55);`,
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.28, 0.0, 0.015) * pipRed, pipOn);");
  };
  const dieGeo = dieGeometry();
  const dice = [0, 1].map(() => {
    const m = new THREE.Mesh(dieGeo, pip);
    m.castShadow = true;
    m.receiveShadow = true;
    m.name = "die";
    scene.add(m);
    return m;
  });
  const dieShades = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = "die";
    m.renderOrder = 1;
    scene.add(m);
    return m;
  });

  /* ---------------- the glass ---------------- */
  const glass = new THREE.Group();
  glass.name = "glass";
  glass.position.set(0, TABLE_Y, -G.at);
  susan.add(glass);
  const glassShade = shade(4.6, 4.6);
  glassShade.name = "under";
  glassShade.position.y = 0.014;
  glass.add(glassShade);
  // its light on the lacquer
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    added(
      spot(
        [
          [0, "rgba(255,170,60,0.9)"],
          [0.22, "rgba(255,140,40,0.42)"],
          [0.55, "rgba(255,110,30,0.1)"],
          [1, "rgba(255,100,20,0)"],
        ],
        256,
      ),
    ),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.02;
  pool.renderOrder = 2;
  pool.name = "under";
  glass.add(pool);
  const coaster = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.05, 10, 72), gold);
  coaster.rotation.x = Math.PI / 2;
  coaster.position.y = 0.03;
  coaster.name = "under";
  glass.add(coaster);

  const beerUniforms = { uLevel: { value: 0.3 }, uLean: { value: new THREE.Vector2() }, uTime: time, uFizz: { value: 0.2 }, uHead: { value: 0.04 }, uLit: { value: 1 } };
  const beerGeo = (() => {
    // heights from 0 to 1; the shader makes them the glass's shape up to the surface
    const pts: [number, number][] = [[0, 0]];
    for (let i = 0; i <= 26; i++) pts.push([1, i / 26]);
    return spun(pts, 72);
  })();
  const beer = new THREE.Mesh(
    beerGeo,
    new THREE.ShaderMaterial({
      uniforms: beerUniforms,
      vertexShader: /* glsl */ `
        ${BEER_SHAPE}
        varying vec3 vN, vV;
        varying float vUp, vH;
        varying vec2 vRound;
        void main(){
          vec2 way = length(position.xz) > 0.5 ? normalize(position.xz) : vec2(0.0);
          float top = max(0.0, surfaceAt(way * widthAt(uLevel * INSIDE)));
          float y = position.y * top;
          float r = widthAt(y) * 0.985;
          vec3 p = vec3(way.x * r, BASE + y, way.y * r);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * vec3(way.x, -0.08, way.y));
          vV = -normalize(mv.xyz);
          vUp = position.y;
          vH = y;
          vRound = way;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${NOISE}
        uniform float uTime, uFizz, uLevel, uLit;
        varying vec3 vN, vV;
        varying float vUp, vH;
        varying vec2 vRound;
        void main(){
          float f = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
          // seen through the middle it is clear gold, towards the sides you look along it: deep amber
          vec3 deep = vec3(0.21, 0.026, 0.0), amber = vec3(0.68, 0.15, 0.002), gold = vec3(0.92, 0.36, 0.018), pale = vec3(1.0, 0.6, 0.1);
          vec3 c = mix(deep, amber, smoothstep(0.02, 0.42, f));
          c = mix(c, gold, smoothstep(0.4, 0.92, f) * (0.55 + 0.45 * smoothstep(0.0, 2.6, vH)));
          // the light gathered at the foot, and under the head
          c = mix(c, pale, 0.55 * smoothstep(0.55, 0.0, vH) * smoothstep(0.2, 0.75, f));
          c = mix(c, pale, 0.4 * smoothstep(0.75, 1.0, vUp) * smoothstep(0.1, 0.7, f));
          // threads of bubbles going up
          float a = atan(vRound.x, vRound.y);
          float bub = 0.0;
          for (int k = 0; k < 2; k++) {
            float s = k == 0 ? 7.0 : 11.0;
            float col = floor(a * s);
            float h = hash21(vec2(col, 3.0 + float(k)));
            float gy = vH * (3.2 + 2.6 * h) - uTime * (0.7 + 0.5 * h + 1.7 * uFizz) + h * 13.0;
            float one = hash21(vec2(col, floor(gy) + 7.0));
            vec2 q = vec2(fract(a * s) - 0.5 - 0.3 * (one - 0.5) - 0.12 * sin(vH * 4.0 + h * 20.0), fract(gy) - 0.5 - 0.3 * (one - 0.5));
            float size = (0.05 + 0.1 * one * one) * (k == 0 ? 1.0 : 1.35);
            bub += smoothstep(size, size * 0.4, length(q * vec2(0.62, 1.0))) * step(0.5 - 0.4 * uFizz, h) * step(0.3, one);
          }
          c += vec3(1.0, 0.72, 0.28) * bub * 0.4 * f;
          c *= uLit;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  beer.frustumCulled = false;
  beer.renderOrder = 4;
  glass.add(beer);

  /* the head: a cushion of foam, thicker than it looks because half of it sits in the beer */
  const foamGeo = (() => {
    const rings = 16;
    const around = 72;
    const pos: number[] = [0, 0, 0];
    const idx: number[] = [];
    for (let r = 1; r <= rings; r++)
      for (let a = 0; a < around; a++) {
        const k = (a / around) * Math.PI * 2;
        pos.push((Math.sin(k) * r) / rings, r / rings, (Math.cos(k) * r) / rings);
      }
    for (let a = 0; a < around; a++) idx.push(0, 1 + a, 1 + ((a + 1) % around));
    for (let r = 1; r < rings; r++)
      for (let a = 0; a < around; a++) {
        const p = 1 + (r - 1) * around + a;
        const q = 1 + (r - 1) * around + ((a + 1) % around);
        idx.push(p, p + around, q, q, p + around, q + around);
      }
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return g;
  })();
  const foam = new THREE.Mesh(
    foamGeo,
    new THREE.ShaderMaterial({
      uniforms: beerUniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        ${NOISE}
        ${BEER_SHAPE}
        uniform float uHead;
        varying vec3 vP, vV, vN;
        varying float vQ, vTop;
        float topAt(vec2 xz, float q){
          float s = surfaceAt(xz);
          float bump = vnoise(xz * 2.6 + vec2(0.0, uTime * 0.12 * uFizz)) * 0.13 + vnoise(xz * 6.5) * 0.05;
          return s + uHead * INSIDE * (1.0 - 0.32 * pow(q, 7.0)) + bump * (1.0 - 0.7 * q * q) * smoothstep(0.02, 0.2, uLevel) * (0.35 + uHead * 9.0);
        }
        void main(){
          vec2 way = length(position.xz) > 1e-4 ? normalize(position.xz) : vec2(0.0);
          float q = position.y;
          // the last rings turn down the inside of the glass
          float flatQ = min(1.0, q / 0.8);
          float down = max(0.0, (q - 0.8) / 0.2);
          float r = widthAt(uLevel * INSIDE + 0.1) * 0.985 * sin(flatQ * 1.5707963);
          vec2 xz = way * r;
          float y = topAt(xz, sin(flatQ * 1.5707963));
          float under = surfaceAt(xz) - min(0.34, uLevel * INSIDE * 0.24);
          y = mix(y, under, down);
          r = down > 0.0 ? widthAt(y) * 0.99 : r;
          vec3 p = vec3(way.x * r, BASE + y, way.y * r);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vP = mv.xyz;
          vV = p;
          vQ = q;
          vTop = 1.0 - down;
          vN = normalize(normalMatrix * normalize(vec3(way.x * (0.25 * flatQ * flatQ + down), 1.0 - down, way.y * (0.25 * flatQ * flatQ + down)) + 1e-5));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${NOISE}
        uniform float uLevel, uLit, uTime;
        varying vec3 vP, vV, vN;
        varying float vQ, vTop;
        void main(){
          if (uLevel < 0.012) discard;
          vec3 flat_ = normalize(cross(dFdx(vP), dFdy(vP)));
          if (flat_.z < 0.0) flat_ = -flat_;
          float side = 1.0 - vTop;
          bool onTop = side < 0.02;
          vec3 n = normalize(mix(vN, flat_, onTop ? 0.22 : 0.0));
          vec2 at = onTop ? vV.xz * 9.0 : vec2(atan(vV.x, vV.z) * 10.5, vV.y * 9.5);
          vec2 b = bubbles(at);
          vec2 b2 = bubbles(at * 2.3 + 7.0);
          // each bubble catches the light on one side; under them the whole head rises and falls a little
          float relief = (bubbles(at + vec2(0.16, 0.18)).x - b.x) * 0.26 + (bubbles(at * 2.3 + 7.0 + vec2(0.2, 0.22)).x - b2.x) * 0.16;
          vec2 w = vV.xz * 1.9 + vec2(0.0, uTime * 0.03);
          float swell = onTop ? vnoise(w + vec2(0.34, 0.4)) - vnoise(w) : 0.0;
          float light = 0.62 + 0.42 * dot(n, normalize(vec3(-0.35, 0.85, 0.45))) + relief + 0.42 * swell;
          // lower in the glass less light gets down to it, and least where it meets the glass
          light *= mix(0.84, 1.0, smoothstep(0.1, 0.9, uLevel));
          if (onTop) light *= 1.0 - 0.2 * smoothstep(0.42, 0.78, vQ) + 0.14 * smoothstep(0.76, 0.8, vQ);
          // a few that grew large: along the glass, and where the head thins into the beer
          vec2 big = bubbles(at * 0.46 + 3.0);
          float grown = step(0.6, big.y) * (onTop ? smoothstep(0.3, 0.6, vQ) * smoothstep(0.78, 0.68, vQ) : smoothstep(0.25, 0.6, side));
          float skin = grown * smoothstep(0.9, 0.78, big.x);
          float ring = skin * smoothstep(0.56, 0.74, big.x);
          float glint = skin * smoothstep(0.03, 0.3, bubbles(at * 0.46 + 3.0 + vec2(0.13, 0.15)).x - big.x) * smoothstep(0.62, 0.3, big.x);
          vec3 cream = vec3(0.9, 0.79, 0.58), low = vec3(0.52, 0.25, 0.06), gold = vec3(0.92, 0.42, 0.05);
          vec3 c = mix(low, cream, clamp(light, 0.0, 1.0));
          // down the side it thins into the beer, whose light comes up through it
          float thin = smoothstep(0.3, 0.98, side + 0.4 * (vnoise(at * 0.8) - 0.5) + 0.12 * (b.x - 0.6));
          c = mix(c, gold, onTop ? 0.0 : thin * 0.92);
          c = mix(c, mix(c * 0.8, gold, 0.22), skin - ring);
          c += vec3(1.0, 0.9, 0.7) * (ring * 0.1 + glint * 0.5);
          c *= uLit;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  foam.frustumCulled = false;
  foam.renderOrder = 5;
  glass.add(foam);

  /* the glass itself is only what it reflects, laid over whatever is behind it */
  const shellPts: [number, number][] = [];
  for (let i = 0; i <= 10; i++) shellPts.push([G.foot + (G.lip - G.foot) * (i / 10), 0.06 + (G.tall - 0.06) * (i / 10)]);
  const shell = spun(shellPts, 96);
  const clear = (side: THREE.Side, power: number) => {
    const m = new THREE.MeshPhysicalMaterial({ color: "#000000", roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: power, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side });
    m.onBeforeCompile = (sh) => {
      unlamped(sh);
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <opaque_fragment>",
        /* glsl */ `float away = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        outgoingLight += vec3(0.16, 0.2, 0.34) * pow(away, 3.6) * ${(power * 0.55).toFixed(2)};
        #include <opaque_fragment>`,
      );
    };
    return m;
  };
  const shellBack = new THREE.Mesh(shell, clear(THREE.BackSide, 0.5));
  shellBack.renderOrder = 3;
  const shellFront = new THREE.Mesh(shell, clear(THREE.FrontSide, 0.95));
  shellFront.renderOrder = 9;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(G.lip - G.wall / 2, 0.05, 12, 96), new THREE.MeshPhysicalMaterial({ color: "#dfe6ff", roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.5, envMapIntensity: 1.7, emissive: "#9fb4ff", emissiveIntensity: 0.2 }));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = G.tall;
  lip.renderOrder = 10;
  const footMat = new THREE.MeshPhysicalMaterial({ color: "#b8630f", roughness: 0.08, clearcoat: 1, envMapIntensity: 1.5, emissive: "#ff8a1a", emissiveIntensity: 0.55, transparent: true, opacity: 0.86 });
  const foot = new THREE.Mesh(
    spun(
      [
        [0, 0.02],
        [G.foot - 0.12, 0.02],
        [G.foot, 0.1],
        [G.foot + 0.02, G.base - 0.04],
        [0, G.base - 0.02],
      ],
      72,
    ),
    footMat,
  );
  foot.renderOrder = 3;
  glass.add(shellBack, shellFront, lip, foot);
  /** what can be seen through, and how much of it there is */
  const clearOf = [shellBack, shellFront, lip, foot].map((m) => [m.material, (m.material as THREE.Material).opacity] as [THREE.Material, number]);

  /* round the lip while it is being filled: gold, then red */
  const warnMat = added(null, { color: "#ffc24a" });
  const warn = new THREE.Mesh(new THREE.TorusGeometry(G.lip + 0.02, 0.055, 10, 96), warnMat);
  warn.rotation.x = Math.PI / 2;
  warn.position.y = G.tall + 0.01;
  warn.renderOrder = 11;
  glass.add(warn);

  /* what runs down the outside when it was one drop too many */
  const spill = { uSpill: { value: 0 }, uTime: time };
  const runs = new THREE.Mesh(
    (() => {
      const pts: [number, number][] = [
        [G.lip - 0.16, G.tall + 0.1],
        [G.lip - 0.02, G.tall + 0.16],
        [G.lip + 0.08, G.tall + 0.06],
      ];
      for (let i = 0; i <= 16; i++) pts.push([G.lip + 0.055 + (G.foot - G.lip) * (i / 16), G.tall - 0.06 - (G.tall - 0.08) * (i / 16)]);
      pts.push([G.foot + 0.6, 0.05], [G.foot + 1.25, 0.03]);
      return spun(pts, 120);
    })(),
    new THREE.ShaderMaterial({
      uniforms: spill,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: "varying vec3 vP, vV; varying vec3 vN; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }",
      fragmentShader: /* glsl */ `
        ${NOISE}
        uniform float uSpill, uTime;
        varying vec3 vP, vV, vN;
        void main(){
          float a = atan(vP.x, vP.z);
          float r = length(vP.xz);
          // how far down from the lip, and on along the table
          float far = ${(G.tall + 0.16).toFixed(3)} - vP.y + max(0.0, r - ${(G.foot + 0.1).toFixed(3)}) * 1.2;
          float reach = (0.5 + 0.16 * vnoise(vec2(a * 2.4 + 3.0, 1.0))) * smoothstep(0.0, 0.16, uSpill);
          for (int i = 0; i < 13; i++) {
            float h = hash21(vec2(float(i), 2.0)), h2 = hash21(vec2(float(i), 8.0));
            float mid = (float(i) + 0.75 * (h - 0.5)) * 0.4833 - 3.14159;
            float wide = 0.12 + 0.13 * h2;
            float off = (mod(a - mid + 9.42478, 6.28318) - 3.14159) / (wide * (1.0 + 0.5 * smoothstep(0.9, 0.2, far)));
            float run = smoothstep(0.08 + 0.3 * h2, 1.0, uSpill) * (1.3 + 4.6 * h * h);
            reach = max(reach, 0.3 + run * sqrt(max(0.0, 1.0 - off * off)) - (1.0 - step(abs(off), 1.0)) * 9.0);
          }
          float d = reach - far;
          if (uSpill < 0.004 || d < 0.0) discard;
          vec2 b = bubbles(vec2(a * 17.0, vP.y * 12.0 + uTime * 0.7 * (1.0 - uSpill * 0.8)));
          float tip = smoothstep(0.4, 0.0, d);
          vec3 c = mix(vec3(0.78, 0.38, 0.07), vec3(0.88, 0.78, 0.6), clamp(0.66 + 0.2 * smoothstep(0.9, 0.3, b.x) + 0.3 * tip - 0.3 * smoothstep(1.2, 3.5, d), 0.0, 1.0));
          vec3 n = normalize(gl_FrontFacing ? vN : -vN);
          // (round the side of the glass it is seen edge on: needles, unless it fades there)
          float turned = mix(1.0, smoothstep(0.12, 0.4, dot(n, normalize(-vV))), smoothstep(0.3, 0.55, far) * step(vP.y, ${(G.tall - 0.1).toFixed(3)}) * step(0.08, vP.y));
          if (turned < 0.02) discard;
          float lit = 0.9 + 0.2 * dot(n, normalize(vec3(-0.4, 0.7, 0.6)));
          lit *= 1.0 - 0.28 * smoothstep(0.12, 0.0, d);
          gl_FragColor = vec4(c * lit, turned * smoothstep(0.0, 0.03, d) * mix(0.97, 0.82, smoothstep(0.4, 2.6, d)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  runs.renderOrder = 12;
  runs.frustumCulled = false;
  runs.visible = false;
  glass.add(runs);

  /* ---------------- the bottle ---------------- */
  const bottle = new THREE.Group();
  const flask: [number, number][] = [
    [0, 0.06],
    [0.72, 0.0],
    [0.92, 0.1],
    [0.96, 0.3],
    [0.96, 3.35],
    [0.9, 3.72],
    [0.68, 4.12],
    [0.46, 4.52],
    [0.38, 4.95],
    [0.35, 5.75],
    [0.4, 5.79],
    [0.41, 5.95],
    [0.34, 6.0],
    [0.27, 5.98],
    [0.26, 5.6],
  ];
  const green = new THREE.MeshPhysicalMaterial({ color: "#0b5b34", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.25, emissive: "#0a5a30", emissiveIntensity: 0.4, side: THREE.DoubleSide });
  const flaskMesh = new THREE.Mesh(spun(flask, 64), green);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.972, 0.972, 1.9, 64, 1, true),
    new THREE.MeshStandardMaterial({
      roughness: 0.55,
      envMapIntensity: 0.5,
      map: painted(1024, 320, (g) => {
        g.fillStyle = "#fff3dc";
        g.fillRect(0, 0, 1024, 320);
        g.fillStyle = "#e23b4e";
        g.fillRect(0, 0, 1024, 26);
        g.fillRect(0, 294, 1024, 26);
        g.fillStyle = "#c98a2b";
        g.fillRect(0, 34, 1024, 5);
        g.fillRect(0, 281, 1024, 5);
        g.fillStyle = "#2a1450";
        g.font = "800 168px 'Unbounded Variable', 'Unbounded', 'Noto Sans SC', sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        for (const x of [0, 512, 1024]) g.fillText("789", x, 166);
      }),
    }),
  );
  label.position.y = 1.85;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.62, 40, 1, true), new THREE.MeshStandardMaterial({ color: "#e2ab47", metalness: 0.85, roughness: 0.32 }));
  neck.position.y = 4.82;
  bottle.add(flaskMesh, label, neck);
  // the group's origin is the mouth, so it tips round it
  for (const m of [flaskMesh, label, neck]) m.position.y -= 5.96;
  bottle.visible = false;
  scene.add(bottle);

  /* the beer on its way down: it leaves the mouth as a flat ribbon, twists once or twice and draws in, and
     where it goes into the head it takes some of that with it */
  const streamUniforms = { uTime: time, uFront: { value: 0 }, uTail: { value: 1 }, uFromX: { value: 0.9 }, uFromY: { value: 4.8 }, uToY: { value: 1 }, uTopY: { value: 1.2 } };
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 22, 40, true),
    new THREE.ShaderMaterial({
      uniforms: streamUniforms,
      // (drawn with the glass and what is in it, front after back)
      transparent: true,
      vertexShader: /* glsl */ `
        uniform float uTime, uFront, uTail, uFromX, uFromY, uToY, uTopY;
        varying vec3 vN, vV;
        varying float vFroth;
        void main(){
          float along = 0.5 - position.y;
          float in_ = uTail > 0.0 ? 0.0 : max(0.0, 1.0 - along / 0.12);  // still in the neck: 1 at its start, 0 at the mouth
          float k = mix(uTail, uFront, max(0.0, (along - 0.12) / 0.88)); // 0 at the mouth, 1 at the surface
          float y = mix(uFromY, uToY, k) + 0.3 * in_;
          float drop = max(0.0, uFromY - y);
          float x = uFromX - 0.52 * sqrt(drop / 4.0 + 0.0001) + 0.3 * in_;  // thrown out a little, then straight down
          float w = 0.195 * mix(1.06, 0.6, smoothstep(0.0, 0.62, k)) * (0.72 + 0.28 * uFront) * (1.0 - 0.5 * uTail);
          // its first drop is round, and so is its last
          if (uFront < 1.0) w *= sqrt(clamp((uFront - k) / 0.07, 0.0, 1.0));
          if (uTail > 0.0) w *= sqrt(clamp((k - uTail) / 0.16, 0.0, 1.0));
          float turn = drop * 2.5 - uTime * 2.2;
          float flat_ = 0.34 * exp(-drop * 0.55) * sin(turn);
          float run = 0.045 * sin(drop * 6.5 - uTime * 23.0) + 0.025 * sin(drop * 13.0 - uTime * 37.0);
          float land = smoothstep(0.26, 0.0, y - uTopY) * step(1.0, uFront);
          float wide = w * (1.0 + flat_ + run) * (1.0 + 0.75 * land * land);
          float deep = w * (1.0 - flat_ + run) * (1.0 + 0.75 * land * land);
          vec3 p = vec3(x + position.x * wide, y, position.z * deep);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * vec3(position.x * deep, -0.35 * land * w, position.z * wide));
          vV = -normalize(mv.xyz);
          vFroth = land + 0.3 * sin(position.x * 7.0 + uTime * 19.0) * land;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN, vV;
        varying float vFroth;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV);
          float f = clamp(dot(n, v), 0.0, 1.0);
          // dark along its sides, the light coming through the middle, a lamp down either flank
          vec3 c = mix(vec3(0.24, 0.032, 0.0), vec3(0.74, 0.21, 0.004), smoothstep(0.0, 0.62, f * f));
          c = mix(c, vec3(0.98, 0.44, 0.03), 0.75 * smoothstep(0.6, 1.0, f * f));
          vec3 r = reflect(-v, n);
          c += vec3(1.0, 0.9, 0.72) * (0.8 * smoothstep(0.93, 0.985, dot(r, normalize(vec3(-0.8, 0.06, 0.6)))) + 0.22 * smoothstep(0.95, 0.99, dot(r, normalize(vec3(0.9, 0.06, 0.42)))));
          c = mix(c, vec3(0.9, 0.78, 0.56) * (0.72 + 0.28 * f), smoothstep(0.35, 0.95, vFroth));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  stream.renderOrder = 6;
  stream.frustumCulled = false;
  stream.visible = false;
  glass.add(stream);
  /* and what jumps up where it lands */
  const DROPS = 9;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshPhysicalMaterial({ color: "#e08a1c", roughness: 0.12, clearcoat: 1, envMapIntensity: 1.2, emissive: "#c86400", emissiveIntensity: 0.5 }), DROPS);
  drops.renderOrder = 7;
  drops.frustumCulled = false;
  drops.visible = false;
  glass.add(drops);

  /* ---------------- the table's own penalty: sweets in the glass ---------------- */
  const SWEETS = 7;
  const SWEET_R = 0.58;
  const candy = new THREE.InstancedMesh(new THREE.SphereGeometry(SWEET_R, 32, 22), new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1, emissive: "#ffffff", emissiveIntensity: 0.05 }), SWEETS);
  const CANDY = ["#ff5fa2", "#ffc83d", "#35d6e6", "#a970ff", "#7be04c", "#ff8a3d", "#ff3b5c"];
  for (let i = 0; i < SWEETS; i++) candy.setColorAt(i, color.set(CANDY[i]));
  candy.castShadow = true;
  candy.visible = false;
  candy.frustumCulled = false;
  candy.renderOrder = 4;
  glass.add(candy);
  /** where each comes to lie in this glass, dropped in one after another: six fill it, a seventh rolls off */
  const LIE = [
    [0.35, 0.92, 0],
    [-0.53, 1.67, 0],
    [0.56, 2.06, 0],
    [-0.27, 2.66, 0.54],
    [-0.13, 2.77, -0.6],
    [0.64, 3.25, 0.12],
    [-0.68, 3.6, 0],
  ];

  /* ---------------- the phone is the glass ---------------- */
  const diveUniforms = {
    uTime: time,
    uDive: { value: 0 },
    uLine: { value: 0 },
    uUp: { value: upNow },
    uMouth: { value: new THREE.Vector2(0, 1) },
    uSpout: { value: new THREE.Vector2(0, 1) },
    uFizz: beerUniforms.uFizz,
    uAspect: { value: 0.5 },
    uFoam: { value: 0.1 },
    uHave: { value: 1 },
    uOut: { value: 0 },
    uDrift: { value: 0 },
    uStir: { value: 0 },
    uWas: { value: 0 },
    uSeen: { value: 0 },
    uTurn: { value: 0 },
    uWide: { value: 0.5 },
    uSize: { value: 1 },
    uTall: { value: 400 },
    uAt: { value: new THREE.Vector2() },
    uFrom: { value: new THREE.Vector2() },
    uSide: { value: 1 },
    uPours: { value: new THREE.Vector2() },
  };
  const dive = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: diveUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: /* glsl */ `
        ${NOISE}
        varying vec2 vUv;
        uniform float uTime, uDive, uLine, uFizz, uAspect, uFoam, uHave, uOut, uDrift, uStir, uWas;
        uniform vec2 uUp, uMouth, uSpout;
        uniform float uSeen, uTurn, uWide, uSize, uTall;
        uniform float uSide;
        uniform vec2 uAt, uFrom, uPours;
        // (premultiplied: a over b)
        vec4 over_(vec4 a, vec4 b){ return a + b * (1.0 - a.a); }
        void main(){
          // half the glass, from its middle to its mouth, is 1 (whichever way round the phone shows it): its
          // bubbles and its froth stay as large as they are when the picture turns
          bool side_ = abs(uMouth.x) > 0.5;
          vec2 p = vec2(vUv.x * uAspect, vUv.y) / (side_ ? uAspect : 1.0);
          float across = side_ ? 1.0 / uAspect : uAspect;
          // somebody else's, seen from outside: it is turned, and what is beside it is the room (inside: 1 in the glass)
          float inside = 1.0, foot = 0.0, weir = 0.0;
          vec4 behind = vec4(0.0), rind = vec4(0.0);
          if (uSeen > 0.002) {
            vec2 s = vec2(vUv.x * uAspect, vUv.y);
            vec2 o = (s - uAt) / uSize;
            float co = cos(uTurn), si = sin(uTurn);
            p = vec2(o.x * co - o.y * si, o.x * si + o.y * co);
            // (a little narrower at its foot)
            across = uWide * (1.0 - uSeen * 0.09 * (1.0 - clamp(p.y, -1.0, 1.0)));
            // round, looked at a little from above: its mouth is an ellipse, and so is its foot
            float bow = 0.09 * uSeen * sqrt(max(0.0, 1.0 - (p.x * p.x) / (across * across)));
            float corner = 0.12 * uSeen * smoothstep(0.1, -0.1, p.y);
            vec2 b = vec2(abs(p.x) - across, p.y > 0.0 ? p.y - 1.0 - bow : -p.y - 1.0 + 0.06 * uSeen - bow * 0.9) + corner;
            float sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - corner;
            float px = 1.6 / (uSize * uTall);
            inside = smoothstep(px, -px, sd);
            // (what is in it lies on a thick floor, bowed as the foot is)
            float floor_ = -0.84 - bow * 0.9;
            foot = smoothstep(floor_ - px, floor_ + px, p.y);
            float near_ = p.y - 1.0 + bow, far_ = p.y - 1.0 - bow;
            float mouth_ = exp(-near_ * near_ * 7000.0) + 0.55 * exp(-far_ * far_ * 9000.0) + 0.1 * smoothstep(-0.004, 0.004, near_);
            float body = smoothstep(0.004, -0.004, near_);
            float thru_ = across - abs(p.x);
            float wall_ = (exp(-(thru_ - 0.018) * (thru_ - 0.018) * 9000.0) + 0.24 * exp(-thru_ * 13.0)) * body;
            float streak = body * foot * (0.2 * smoothstep(0.05, 0.0, abs(p.x / across + 0.7)) + 0.1 * smoothstep(0.02, 0.0, abs(p.x / across - 0.78)));
            float block = (1.0 - foot) * body * (0.16 + 0.5 * exp(-(p.y - floor_) * (p.y - floor_) * 5000.0) + 0.34 * exp(-(sd + 0.02) * (sd + 0.02) * 5000.0) + 0.24 * smoothstep(0.3, 0.0, abs(p.x / across + 0.4)));
            float lit = clamp((mouth_ + wall_ + streak + block) * inside, 0.0, 1.0) * uSeen;
            rind = vec4(mix(vec3(0.5, 0.58, 1.0), vec3(1.0, 0.98, 1.0), clamp(mouth_ + wall_, 0.0, 1.0)) * lit, lit);
            // the room steps back, and a glow stays round the glass
            float halo = exp(-max(sd, 0.0) * 8.0) * (1.0 - inside) * uSeen;
            behind = vec4(vec3(0.3, 0.16, 0.62) * halo * 0.3, (0.36 * (1.0 - inside) + 0.1 * inside) * uSeen);
            // the beer sinks towards the lip it runs over, until it is as thin there as what falls from it
            float deep_ = max(0.0, uLine - dot(uSpout, uUp) - 0.1);
            weir = deep_ * exp(-pow(max(0.0, 1.0 - p.y) * 3.0, 1.4)) * smoothstep(0.0, 0.5, uOut) * uSeen;
            // what runs over its lip: out a little, and straight down
            if (uPours.x > uPours.y) {
              float fall = uFrom.y - s.y;
              float past = max(fall, 0.0);
              float mid = uFrom.x + uSide * uSize * (0.012 + 0.15 * (1.0 - exp(-past * 3.0))) + 0.006 * sin(fall * 17.0 - uTime * 21.0) * smoothstep(0.1, 0.8, past);
              float thick = uSize * (0.092 - 0.036 * smoothstep(0.0, 1.2, past)) * (0.6 + 0.4 * uOut) * (1.0 + 0.16 * sin(fall * 9.0 - uTime * 26.0) * smoothstep(0.15, 0.9, past));
              float fx = (s.x - mid) / thick;
              // (its top is round: it comes over the edge)
              float ends = smoothstep(-0.11 * uSize - 0.02, -0.11 * uSize + 0.02, fall - 0.1 * uSize * fx * fx * step(fall, 0.0)) * smoothstep(uPours.x, uPours.x - 0.08, fall) * smoothstep(uPours.y - 0.02, uPours.y + 0.14, fall + 0.02);
              float st = smoothstep(1.0, 0.8, abs(fx)) * ends;
              float thread = vnoise(vec2(fx * 3.4, fall * 2.4 - uTime * 7.0)) * vnoise(vec2(fx * 6.0 + 4.0, fall * 4.0 - uTime * 11.0));
              vec3 sc = mix(vec3(0.6, 0.15, 0.004), vec3(0.95, 0.42, 0.03), 1.0 - fx * fx) + vec3(1.0, 0.62, 0.2) * thread * 0.8 + vec3(1.0, 0.92, 0.74) * smoothstep(0.2, 0.0, abs(fx + 0.42)) * 0.55;
              behind = over_(vec4(sc * st, st), behind);
            }
            // (beside it there is only that: most of a big screen, and none of what follows)
            if (inside < 0.001) {
              behind *= smoothstep(0.3, 0.75, uDive);
              if (behind.a < 0.004) discard;
              gl_FragColor = vec4(behind.rgb / behind.a, behind.a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              return;
            }
          }
          // in the glass: how near its side (−1 to 1), how far up it (−1 at its foot, 1 at its mouth)
          float wall = (p.x * uMouth.y - p.y * uMouth.x) / across;
          float high = dot(p, uMouth);
          // in the beer: across, and up, level with the room
          vec2 q = vec2(p.x * uUp.y - p.y * uUp.x, dot(p, uUp));
          vec2 off = p - uSpout;
          float gone = length(off);
          float x = q.x - uDrift;
          float wave = 0.018 * sin(q.x * 7.0 + uTime * 2.6) + 0.012 * sin(q.x * 12.0 - uTime * 3.4);
          float rough = 0.042 * sin(q.x * 4.6 - uTime * 8.0) + 0.026 * sin(q.x * 9.7 + uTime * 11.0) + 0.012 * sin(q.x * 19.0 - uTime * 17.0);
          // (it dips where it runs out)
          float line = uLine + wave * (0.5 + uFizz) + rough * uStir - uOut * 0.09 * exp(-gone * gone * 7.0) * (1.0 - uSeen) - weir;
          float d = line - q.y;                                  // below the surface: above 0
          float edge = max(fwidth(d), 0.001);
          if (uSeen > 0.002) edge = 1.4 / (uSize * uTall);        // (next to where it stopped above, nobody knows how fast d changes)
          // the glass closes in from the sides as the eye comes to it
          float open = mix(0.2, 1.7, smoothstep(0.35, 1.0, uDive)) * max(across, 0.8);
          float in_ = smoothstep(open, open - 0.12, abs(wall) * across) * smoothstep(0.3, 0.75, uDive);
          // (its top is bubble upon bubble, not torn; worked out only where it can be seen)
          float tops = 0.0;
          if (abs(d + 0.05) < 0.07) {
            float dome = bubbles(vec2(x * 5.0, 1.5 + uTime * 0.06)).x;
            float dome2 = bubbles(vec2(x * 12.0 + 3.0, 4.5 + uTime * 0.09)).x;
            tops = 0.03 * vnoise(vec2(x * 2.6, uTime * 0.14)) + 0.05 * sqrt(max(0.0, 1.0 - dome * dome)) + 0.018 * sqrt(max(0.0, 1.0 - dome2 * dome2));
          }
          float beer = smoothstep(-edge, edge, d + tops) * in_ * uHave * mix(1.0, foot, uSeen);

          /* the glass in front of it all: its lip along the mouth, its sides, the signs outside in them */
          float come = smoothstep(0.62, 1.0, uDive);
          float rim = 1.0 - high - 0.012 - 0.03 * (1.0 - wall * wall);
          float lip = exp(-rim * rim * 9000.0) + 0.34 * exp(-(rim - 0.026) * (rim - 0.026) * 3000.0) + 0.16 * smoothstep(0.16, 0.0, abs(rim));
          float side = 1.0 - abs(wall);
          float glint = exp(-side * side * 900.0 * across * across / 0.31) * 0.8 + 0.16 * smoothstep(0.2, 0.0, side * across / 0.56);
          float tall = smoothstep(-1.1, -0.2, high) * smoothstep(1.0, 0.86, high);
          // (as thin on a wide screen as on a phone)
          float in1 = side * max(1.0, across / 0.56), left_ = step(wall, 0.0);
          float pink = left_ * smoothstep(0.022, 0.012, abs(in1 - 0.14 - 0.02 * high)) + (1.0 - left_) * smoothstep(0.012, 0.006, abs(in1 - 0.2 - 0.02 * high));
          float blue = left_ * smoothstep(0.02, 0.011, abs(in1 - 0.23 - 0.02 * high)) + (1.0 - left_) * smoothstep(0.024, 0.014, abs(in1 - 0.12 - 0.02 * high));
          vec3 shine = vec3(0.62, 0.7, 1.0) * (lip + glint * 0.55) + (vec3(1.0, 0.2, 0.5) * pink + vec3(0.16, 0.5, 1.0) * blue) * tall * 0.62;
          // (seen from outside it has edges of its own)
          shine = mix(shine, (vec3(1.0, 0.2, 0.5) * pink + vec3(0.16, 0.5, 1.0) * blue) * tall * 0.5, uSeen);
          shine *= come;

          /* the froth it left where it has been: a ring for every mouthful, running down in tongues */
          float dry = 0.0;
          float wet = smoothstep(uWas * 2.0 - 1.0 + 0.02, uWas * 2.0 - 1.0 - 0.03, high) * come;
          if (beer < 0.99 && wet > 0.0) {
            float around = wall * across;
            float up_ = high / 0.23 + 0.12 * sin(around * 5.0);
            float ring_ = floor(up_), f = fract(up_);
            float h = hash21(vec2(ring_, 5.0));
            float top_ = 0.66 + 0.26 * h;
            float tongue = 0.1 + 0.62 * pow(vnoise(vec2(around * 9.0 + ring_ * 13.0, 2.0)), 2.4);
            float band = smoothstep(top_, top_ - 0.05, f) * smoothstep(top_ - tongue - 0.05, top_ - tongue + 0.06, f);
            band *= smoothstep(0.3, 0.52, vnoise(vec2(around * 2.3 + ring_ * 5.7, 1.0)));
            dry = 0.04 * wet;
            if (band > 0.01) {
              // (fine along its upper edge, coarser where it has run down and thinned)
              vec2 l = vec2(around, high);
              float cell = mix(bubbles(l * 26.0).x, bubbles(l * 46.0 + 9.0).x, smoothstep(top_ - 0.26, top_ - 0.06, f));
              dry += wet * band * (0.34 + 0.5 * smoothstep(top_ - 0.3, top_, f)) * (0.58 + 0.42 * smoothstep(0.95, 0.4, cell));
            }
          }
          vec3 froth_ = vec3(1.0, 0.86, 0.62);
          float over = clamp(dry + max(shine.r, max(shine.g, shine.b)), 0.0, 1.0);
          float alpha = beer + (1.0 - beer) * over;
          if (max(alpha * inside, max(behind.a, rind.a)) < 0.004) discard;
          vec3 dryC = (froth_ * dry + shine) / max(over, 0.001);

          vec3 deep = vec3(0.2, 0.024, 0.0), amber = vec3(0.62, 0.135, 0.002), gold = vec3(0.92, 0.36, 0.02);
          float down = clamp(d / 1.5, 0.0, 1.0);
          vec3 c = mix(gold, amber, smoothstep(0.0, 0.42, down));
          c = mix(c, deep, smoothstep(0.35, 1.0, down));
          c *= 1.0 - 0.34 * pow(abs(wall), 2.4);
          // light wandering through it
          float ray = vnoise(vec2(x * 3.0 + uTime * 0.18, q.y * 0.8 - uTime * 0.12)) * vnoise(vec2(x * 5.0 - uTime * 0.21, 2.0));
          c += vec3(0.9, 0.34, 0.03) * ray * 0.6 * (1.0 - down);
          // drawn to the corner it leaves by, in long threads
          if (uOut > 0.01) {
            vec2 to = off / max(gone, 0.001);
            float pull = uOut * exp(-gone * 1.5);
            float thread = vnoise(vec2(to.x * 9.0 + to.y * 5.0, gone * 1.7 + uTime * 5.5)) * vnoise(vec2(to.x * 17.0 - to.y * 11.0, gone * 2.6 + uTime * 8.0));
            c = mix(c, gold * 1.05, pull * 0.6);
            c += vec3(1.0, 0.66, 0.2) * thread * pull * 1.3;
          }
          // bubbles, near and far
          if (d > 0.0) for (int i = 0; i < 3; i++) {
            float s = 5.0 + float(i) * 5.5;
            vec2 g = vec2(x * s, q.y * s * 0.8 - uTime * (0.9 + 0.7 * uFizz) * (1.7 - 0.35 * float(i)));
            vec2 id = floor(g);
            float h = hash21(id + float(i) * 31.0);
            vec2 b = fract(g) - 0.5 - vec2(0.3 * (h - 0.5), 0.0) - 0.08 * vec2(sin(uTime * 2.0 + h * 40.0), 0.0);
            float size_ = 0.06 + 0.14 * fract(h * 7.0);
            float r = length(b);
            float ring = smoothstep(size_, size_ - 0.03, r) * (0.25 + 0.75 * smoothstep(size_ * 0.35, size_, r));
            float spark = smoothstep(size_ * 0.4, 0.0, length(b - vec2(-size_, size_) * 0.38));
            c += (vec3(1.0, 0.55, 0.12) * ring * 0.32 + vec3(1.0, 0.92, 0.7) * spark * 0.6) * step(0.58, h) * (0.85 - 0.2 * float(i));
          }
          // the head on top
          float froth = uFoam * (1.0 + 0.35 * vnoise(vec2(x * 4.0, uTime * 0.3)) + 0.18 * vnoise(vec2(x * 11.0, uTime * 0.5))) * (1.0 - 0.45 * uOut * exp(-gone * 2.2));
          float inFoam = smoothstep(froth * 0.9 + 0.012, froth * 0.9 - 0.012, d);
          if (inFoam > 0.0) {
          vec2 fp = vec2(x, q.y - line) * 13.0;
          vec2 b = bubbles(fp);
          vec2 b2 = bubbles(fp * 2.3 + 5.0);
          // each bubble catches the light on its upper left; the finest on top, larger ones down in the beer
          float relief = (bubbles(fp + vec2(0.17, -0.2)).x - b.x) * 0.3 + (bubbles(fp * 2.3 + 5.0 + vec2(0.2, -0.24)).x - b2.x) * 0.2;
          float low = clamp(d / max(froth, 0.001), 0.0, 1.0);
          vec3 cream = mix(vec3(0.7, 0.36, 0.09), vec3(0.93, 0.83, 0.65), clamp(0.86 - 0.42 * low * low + relief + 0.1 * smoothstep(0.02, -0.05, d), 0.0, 1.0));
          vec2 big = bubbles(fp * 0.5 + 3.0);
          float skin = step(0.55, big.y) * smoothstep(0.9, 0.76, big.x) * smoothstep(0.35, 0.8, low);
          cream = mix(cream, mix(cream * 0.86, gold, 0.24), skin * smoothstep(0.74, 0.5, big.x));
          cream += vec3(1.0, 0.92, 0.74) * skin * smoothstep(0.05, 0.3, bubbles(fp * 0.5 + 3.0 + vec2(0.15, -0.17)).x - big.x) * 0.4;
          c = mix(c, cream, inFoam);
          }
          c += shine * 0.5;
          vec4 all_ = vec4(mix(dryC, c, beer / max(alpha, 0.001)), alpha);
          if (uSeen > 0.002) {
            float g = all_.a * inside;
            all_ = over_(vec4(rind.rgb * 0.9, rind.a * 0.8), over_(vec4(all_.rgb * g, g), behind)) * smoothstep(0.3, 0.75, uDive);
            all_.rgb /= max(all_.a, 0.001);
          }
          gl_FragColor = all_;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  dive.frustumCulled = false;
  dive.renderOrder = 100;
  dive.visible = false;
  scene.add(dive);

  /* ---------------- the eye ---------------- */
  let W = 1;
  let H = 1;
  let box: Box = { x: 0, y: 0, w: 1, h: 1 };
  let foot_ = 0;
  let ppu = 60;
  const aim = new THREE.Vector3();

  /** The eye stands so far back that what has to fit does, in the box; and the box's middle is what it looks at. */
  function stand(e: Eye, sx: number, sy: number, room = 0, roll = 0) {
    const f = H / (2 * Math.tan((FOV * DEG) / 2));
    const tall = Math.max(40, box.h - foot_ * room);
    const d = Math.max((e.wide * f) / box.w, (e.tall * f) / tall);
    ppu = f / d;
    aim.set(e.x, e.y, e.z);
    const up = e.up * DEG;
    const round = e.round * DEG;
    eye.position.set(aim.x + d * Math.cos(up) * Math.sin(round), aim.y + d * Math.sin(up), aim.z + d * Math.cos(up) * Math.cos(round));
    eye.lookAt(aim);
    if (roll) eye.rotateZ(roll);
    eye.near = Math.max(0.3, d - 16);
    eye.far = d + 60;
    const mx = box.x + box.w / 2 + sx * ppu;
    const my = box.y + tall / 2 + sy * ppu;
    eye.setViewOffset(W, H, W / 2 - mx, H / 2 - my, W, H);
    eye.updateMatrixWorld();
  }

  const lipNow = { x: 0, y: 0 };
  let toneTo = TONES.calm;

  function render(L: Look, now: number) {
    const t = (now / 1000) % 1000;
    const dt = Math.min(0.1, Math.max(0, t - time.value));
    time.value = t;
    // (the glass is the phone's own; the room behind it stays level)
    const deep = smooth((L.dive - 0.45) / 0.5);
    const roll = L.roll * deep;
    stand(L.eye, L.shakeX, L.shakeY, L.room, roll);
    if (L.seen) upNow.set(L.up.x, L.up.y);
    else upNow.set(Math.sin(roll), Math.cos(roll));

    /* the light of the moment */
    if (L.mood > 0.02) toneTo = TONES[L.tone];
    tone.value.lerp(color.set(toneTo), 1 - Math.exp(-dt * 7));
    mood.value = L.mood;
    // (the backdrop stays with the horizon: the eye looking down sees less of it)
    backUniforms.uTilt.value = (L.eye.up - 41) / 46;
    // (and round the table, what is far off goes along with the eye)
    backUniforms.uPan.value = L.eye.round / 40;

    susan.rotation.y = L.susan;

    /* dice */
    for (const i of [0, 1]) {
      const d = L.dice[i];
      dice[i].position.set(d.p.x, d.p.y, d.p.z);
      dice[i].quaternion.set(d.q.x, d.q.y, d.q.z, d.q.w);
      const s = under(d.p);
      const m = dieShades[i];
      const r = Math.hypot(d.p.x, d.p.z);
      const slope = r > 0.01 ? (bowlAt(r + 0.02) - bowlAt(r - 0.02)) / 0.04 : 0;
      v3.set((-slope * d.p.x) / (r || 1), 1, (-slope * d.p.z) / (r || 1)).normalize();
      m.quaternion.setFromUnitVectors(v3b.set(0, 0, 1), v3);
      m.position.set(d.p.x + v3.x * 0.02, s.y + 0.015, d.p.z + v3.z * 0.02);
      m.scale.setScalar(1.75 + s.off * 0.5);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - s.off * 0.42);
    }

    /* the ring of lights: a comet or three running the way the game goes */
    for (let i = 0; i < BULBS; i++) {
      const at = i / BULBS;
      let k = 0;
      for (let c = 0; c < 3; c++) {
        const behind = (((L.run * 0.5 + c / 3 - at) * L.way) % 1 + 1) % 1;
        k = Math.max(k, Math.exp(-behind * 15));
      }
      const on = 0.14 + (0.2 + 0.8 * L.lights) * k;
      color.set("#ff9a2e").lerp(tone.value, 0.85 * L.mood);
      halos.setColorAt(i, color.multiplyScalar(on * (0.7 + 0.5 * L.lights)));
      bulbs.setColorAt(i, color.multiplyScalar(1 / (on * (0.7 + 0.5 * L.lights))).lerp(v3color(1, 0.93, 0.76), 0.3 + 0.6 * Math.min(1, on)).multiplyScalar(0.62 + 0.9 * on));
    }
    bulbs.instanceColor!.needsUpdate = true;
    halos.instanceColor!.needsUpdate = true;

    /* the glass */
    const wet = L.sweets ? 0 : L.level;
    const lit = 0.9 + 0.1 * Math.sin(t * 1.3);
    beerUniforms.uLevel.value = wet;
    beerUniforms.uHead.value = L.head;
    beerUniforms.uFizz.value = L.fizz;
    // (the glass is on the turning table: its own left and right turn with it)
    const c = Math.cos(L.susan);
    const s = Math.sin(L.susan);
    beerUniforms.uLean.value.set(L.leanX * c - L.leanZ * s, L.leanX * s + L.leanZ * c);
    beer.visible = foam.visible = wet > 0.012 && L.dive < 0.85;
    // it is in the hand now: the glass on the table makes way for the one the screen is
    const stands = 1 - smooth((L.dive - 0.6) / 0.35);
    for (const [m, o] of clearOf) m.opacity = o * stands;
    for (const m of [shellBack, shellFront, lip, foot]) m.visible = stands > 0.01;
    glass.getWorldPosition(v3);
    glow.position.set(v3.x, TABLE_Y + 1.1 + wet * 1.6, v3.z);
    glow.intensity = (10 + 46 * wet) * lit * (L.sweets ? 0.3 : 1);
    (pool.material as THREE.MeshBasicMaterial).opacity = (0.22 + 0.62 * wet) * lit * (L.sweets ? 0.35 : 1);
    pool.scale.setScalar(0.8 + 0.42 * wet);
    footMat.emissiveIntensity = L.sweets ? 0.1 : 0.2 + 0.7 * Math.min(1, wet * 3);
    footMat.color.set(L.sweets ? "#6d78c8" : "#b8630f");
    footMat.emissive.set(L.sweets ? "#5a6cff" : "#ff8a1a");
    warn.visible = L.danger > 0.01;
    warnMat.color.set("#ffc24a").lerp(color.set("#ff2f4c"), Math.min(1, L.danger * 1.25)).multiplyScalar(L.danger * (1.05 + 0.45 * Math.sin(t * (6 + 16 * L.danger))));
    runs.visible = L.spill > 0.004 && !L.sweets;
    spill.uSpill.value = L.spill;

    /* the bottle and what runs out of it */
    bottle.visible = L.bottle > 0.01;
    if (bottle.visible) {
      const tip = L.flow;
      const mx = 1.02 + (1 - L.bottle) * 3.4;
      const my = 4.72 + (1 - L.bottle) * 3.2 - 0.14 * tip;
      // (in front of the glass's middle, on the side the eye sees)
      bottle.position.set(v3.x + mx, TABLE_Y + my, v3.z + 0.05);
      // its foot points up and away: nearly level while it waits, steep while it runs
      bottle.rotation.set(0, 0, -(180 - 90 + (8 + 34 * tip) + 0) * DEG - Math.PI / 2 + Math.PI / 2);
      bottle.rotation.z = (90 + 8 + 34 * tip) * DEG;
      // (what has left it falls straight down, wherever the bottle goes)
      if (!L.fall[1]) {
        streamUniforms.uFromX.value = mx - 0.06;
        streamUniforms.uFromY.value = my - 0.12;
      }
    }
    stream.visible = L.fall[0] > 0 && L.fall[1] < 1 && !L.sweets;
    if (stream.visible) {
      const top = G.base + (wet + L.head) * INSIDE + 0.06;
      [streamUniforms.uFront.value, streamUniforms.uTail.value] = L.fall;
      streamUniforms.uToY.value = G.base + wet * INSIDE;
      streamUniforms.uTopY.value = top;
      // (the glass is turned round when it is at the front: the bottle still stands on the right)
      stream.rotation.y = drops.rotation.y = -L.susan;
      const x = streamUniforms.uFromX.value - 0.52 * Math.sqrt(Math.max(0, streamUniforms.uFromY.value - top) / 4);
      for (let i = 0; i < DROPS; i++) {
        // (each its own little jump, over and over, never two alike)
        const turn = t * (1.9 + 0.17 * (i % 4)) + i * 0.377;
        const k = turn % 1;
        const a = Math.floor(turn) * 2.4 + i * 1.9;
        const far = 0.12 + (0.2 + 0.16 * ((i * 0.618) % 1)) * k;
        const big = L.fall[0] >= 1 ? (0.45 + 0.55 * ((i * 0.77) % 1)) * (1 - k * k) : 0;
        const high = (0.24 + 0.3 * ((i * 0.41) % 1)) * 4 * k * (1 - k);
        drops.setMatrixAt(i, m4.makeScale(big, big, big).setPosition(x + Math.sin(a) * far, top + high, Math.cos(a) * far));
      }
      drops.instanceMatrix.needsUpdate = true;
    }
    drops.visible = stream.visible;

    /* sweets */
    candy.visible = !!L.sweets;
    if (L.sweets) {
      for (let i = 0; i < SWEETS; i++) {
        const k = L.sweets[i] ?? 0;
        const [x, y, z] = LIE[i];
        if (k <= 0) {
          candy.setMatrixAt(i, m4.makeScale(0, 0, 0));
          continue;
        }
        if (k > 1) {
          // taken: up out of the glass, and past the eye to whoever it is
          const up = 1 - (1 - Math.min(1, (k - 1) / 0.52)) ** 2;
          const on = Math.max(0, (k - 1.34) / 0.66) ** 2;
          const near = eye.near + 2.5;
          v3b.set((i % 2 ? 1 : -1) * (0.7 + 0.3 * i), -Math.tan((FOV * DEG) / 2) * near * 1.5 - 1, -near).applyMatrix4(eye.matrixWorld);
          glass.worldToLocal(v3b);
          const top = G.tall + 1.5 + 0.35 * (i % 3);
          candy.setMatrixAt(i, k >= 2 ? m4.makeScale(0, 0, 0) : m4.makeTranslation(x + (v3b.x - x) * on, (y + (top - y) * up) * (1 - on) + v3b.y * on, z + (v3b.z - z) * on));
          continue;
        }
        // falls in, two small bounces
        const h = k < 0.5 ? 1 - (k / 0.5) ** 2 : k < 0.8 ? 0.09 * (1 - ((k - 0.65) / 0.15) ** 2) : 0.02 * (1 - ((k - 0.9) / 0.1) ** 2);
        const gone = i >= 6 ? L.spill : 0;
        // (the seventh hops off the heap, over the rim, and rolls away on the table)
        candy.setMatrixAt(i, m4.makeTranslation(x * (k < 0.5 ? k * 2 : 1) - gone * 3.4, Math.max(SWEET_R, y + h * 4.2 + gone * 2 - gone * gone * 6.4), z + gone * 0.8));
      }
      candy.instanceMatrix.needsUpdate = true;
    }

    /* the dive */
    dive.visible = L.dive > 0.3 && !L.sweets;
    if (dive.visible) {
      diveUniforms.uDive.value = L.dive;
      // where it stands in the glass on the table, and from there to where it lies in the one in the hand
      const unit = L.mouth.x ? W / H : 1;
      v3b.set(v3.x, TABLE_Y + G.base + wet * INSIDE, v3.z).project(eye);
      diveUniforms.uLine.value = (v3b.y + (L.line - v3b.y) * deep) / unit;
      diveUniforms.uMouth.value.set(L.mouth.x, L.mouth.y);
      diveUniforms.uSpout.value.set(L.spout.x / unit, L.spout.y / unit);
      diveUniforms.uAspect.value = W / H;
      diveUniforms.uFoam.value = 0.055 + L.head * 0.9;
      // (the last drop: nothing is left lying across the foot of the screen)
      diveUniforms.uHave.value = Math.min(1, wet / 0.05);
      diveUniforms.uOut.value = L.out;
      diveUniforms.uDrift.value = L.drift;
      diveUniforms.uStir.value = L.stir;
      diveUniforms.uWas.value = L.was;
      diveUniforms.uSeen.value = L.seen;
      diveUniforms.uTurn.value = L.turn;
      diveUniforms.uWide.value = L.wide;
      diveUniforms.uSize.value = L.size;
      // (half its height, in the picture's own points: how fine an edge can be)
      diveUniforms.uTall.value = (H * renderer.getPixelRatio()) / 2;
      diveUniforms.uAt.value.set(L.at.x, L.at.y);
      diveUniforms.uFrom.value.set(L.from.x, L.from.y);
      diveUniforms.uSide.value = L.side;
      diveUniforms.uPours.value.set(L.pours[0], L.pours[1]);
    }
    backUniforms.uAspect.value = W / H;

    v3b.set(v3.x + G.lip, TABLE_Y + G.tall * 0.62, v3.z).project(eye);
    lipNow.x = ((v3b.x + 1) / 2) * W;
    lipNow.y = ((1 - v3b.y) / 2) * H;

    // the shadows are drawn again only when what casts them has moved
    const casts = [L.dice[0], L.dice[1]].map((d) => `${d.p.x.toFixed(3)} ${d.p.y.toFixed(3)} ${d.p.z.toFixed(3)} ${d.q.x.toFixed(3)} ${d.q.y.toFixed(3)}`).join(" ") + ` ${L.susan.toFixed(3)} ${L.sweets?.join(" ") ?? ""}`;
    if (casts !== shadowsOf) {
      shadowsOf = casts;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, eye);
  }
  const white = new THREE.Color();
  const v3color = (r: number, g: number, b: number) => white.setRGB(r, g, b);

  const ray = new THREE.Vector3();
  return {
    resize(w, h, dpr) {
      W = w;
      H = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      eye.aspect = w / h;
      eye.updateProjectionMatrix();
    },
    place(b, foot = 0) {
      box = b;
      foot_ = foot;
    },
    render,
    over(x, y, height) {
      ray.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(eye).sub(eye.position).normalize();
      const k = (height - eye.position.y) / Math.min(-0.05, ray.y);
      return { x: eye.position.x + ray.x * k, z: eye.position.z + ray.z * k };
    },
    scale: () => ppu,
    lip: () => lipNow,
    gel(c) {
      gelNow.set(c);
    },
    async warm() {
      // everything that only comes up later is built now, so the first pour doesn't stop the picture
      const hidden = [bottle, stream, drops, runs, candy, dive, warn];
      const was = hidden.map((m) => m.visible);
      for (const m of hidden) m.visible = true;
      stand({ x: 0, y: 0, z: 0, up: 41, round: 0, wide: 7, tall: 7 }, 0, 0);
      await renderer.compileAsync(scene, eye);
      // (and drawn once, unseen: what doesn't work on this phone shows now)
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, eye);
      hidden.forEach((m, i) => (m.visible = was[i]));
      if (broken) throw new Error("七八九: a shader didn't compile");
    },
    broken: () => broken,
    scene,
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    dispose() {
      env.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material ?? []].flat()) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
          mat.dispose();
        }
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
    },
  };
}
