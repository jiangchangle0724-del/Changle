// The stage: a turntable set in a mirror-black floor, its gold rim lit by a ring of bulbs (one for each
// beat of a full streak); behind the coach a round neon gate that dances like an equaliser; beams from
// above, and the song's own weather in its own colours. Everything keeps the beat it's told. The
// dancers (dancer.ts) are lit by the same few lights the site's toys are.
import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, DirectionalLight, DoubleSide, Group, InstancedMesh, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, type MeshDepthMaterial, MeshStandardMaterial, NeutralToneMapping, NoToneMapping, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Points, Quaternion, RingGeometry, SRGBColorSpace, Scene, ShaderMaterial, SkinnedMesh, SphereGeometry, TorusGeometry, Vector2, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer, type Material, type Texture } from "three";
import { HOUSE, type Theme, type Weather } from "../../shared/themes";
import { envScene } from "./light";

/** The turntable's radius (m), and its bulbs: a full streak's beats (protocol.ts COMBO_FULL). */
export const TABLE_R = 1.46;
export const BULBS = 32;
const GATE = { r: 1.66, y: 1.42, z: -2.1 };
const BARS = 64;
const NIGHT = new Color("#0e0c22");
const GOLD = new Color("#ffc24a");

export interface Beat {
  /** the beat count, going up by one a beat; how far into it (0 to 1) */
  at: number;
  /** how much of the show is on: 0 the lobby's idling, 1 a dance */
  on: number;
  /** the floor's streak against a full bar, 0 to 1 */
  hype: number;
  /** a gold move, this beat */
  gold: boolean;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;

export class World {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(28, 16 / 9, 0.1, 60);
  /** the dancers go in here */
  readonly cast = new Group();
  readonly canvas: HTMLCanvasElement;
  /** the edges' two colours, for the dancers */
  readonly rimA = new Color("#ff5fa2");
  readonly rimB = new Color("#31b9ff");

  private readonly owned: { dispose(): void }[] = [];
  private readonly back: ShaderMaterial;
  private readonly floor: ShaderMaterial;
  private readonly gate = new Group();
  private readonly tube: MeshBasicMaterial;
  private readonly halo: ShaderMaterial;
  private readonly bars: InstancedMesh;
  private readonly bulbs: InstancedMesh;
  private readonly bulbGlow: InstancedMesh;
  private readonly table = new Group();
  private readonly beams: Mesh[] = [];
  private readonly beamMat: ShaderMaterial[] = [];
  private readonly lanterns = new Group();
  private readonly sky: Points;
  private readonly skyMat: ShaderMaterial;
  private readonly key: DirectionalLight;
  private readonly mirror: WebGLRenderTarget;
  private readonly mirrorCam = new PerspectiveCamera();
  private readonly mirrorOff: (Mesh | Points | Group)[] = [];
  private bursts: { pts: Points; mat: ShaderMaterial; born: number }[] = [];
  private readonly shades: InstancedMesh;

  private w = 0;
  private h = 0;
  private aim: { from: Theme; to: Theme; t: number } = { from: HOUSE, to: HOUSE, t: 1 };
  private readonly cA = new Color(HOUSE.a);
  private readonly cB = new Color(HOUSE.b);
  private readonly cN = new Color(HOUSE.neon);
  private flash = 0;
  private spin = 0;
  private spinV = 0.10;
  private lanternsUp = 0;
  /** 0: everything; 1: no reflections; 2: fewer pixels; 3: no shadows either */
  level = 0;

  /** `env`: the light everything shines with, worked out ahead of time (light.ts); without it, it's worked out here. */
  constructor(
    private readonly reduced: boolean,
    env: Texture | null = null,
  ) {
    const r = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer = r;
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.toneMappingExposure = 1.06;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setClearColor(NIGHT, 1);
    r.autoClear = false;
    this.canvas = r.domElement;
    this.canvas.className = "stage-canvas";
    const { scene } = this;
    if (env) this.owned.push(env);
    else {
      const pm = new PMREMGenerator(r);
      const made = pm.fromScene(envScene(), 0.03);
      env = made.texture;
      this.owned.push(made, pm);
    }
    scene.environment = env;
    scene.environmentIntensity = 0.95;

    this.key = new DirectionalLight("#fff4e6", 2.1);
    this.key.position.set(-2.6, 5.4, 4.8);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.radius = 3;
    Object.assign(this.key.shadow.camera, { left: -3.6, right: 3.6, top: 3.4, bottom: -2.2, near: 1, far: 14 });
    scene.add(this.key);

    // ---- behind everything: the song's light, rays turning slowly in it, haze along the floor's edge
    this.back = this.shader({
      uniforms: { uA: { value: this.cA }, uB: { value: this.cB }, uN: { value: this.cN }, uC: { value: new Vector2() }, uHorizon: { value: 0 }, uAspect: { value: 1 }, uT: { value: 0 }, uKick: { value: 0 }, uHype: { value: 0 }, uFlash: { value: 0 }, uOn: { value: 0 } },
      vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: `varying vec2 vP; uniform vec3 uA, uB, uN; uniform vec2 uC; uniform float uHorizon, uAspect, uT, uKick, uHype, uFlash, uOn;
${NOISE}
void main() {
  vec2 p = vec2(vP.x * uAspect, vP.y);
  vec2 q = p - uC;
  float r = length(q * vec2(0.86, 1.0));
  float a = atan(q.y, q.x);
  vec3 night = vec3(0.0044, 0.0037, 0.0160);
  vec3 col = mix(night, uB * 0.52, smoothstep(2.35, 0.25, r));
  col = mix(col, uA * 0.92, smoothstep(1.35, 0.0, r) * (0.66 + 0.10 * uHype));
  // rays, soft at both ends
  float ray = smoothstep(0.30, 0.74, 0.5 + 0.5 * sin(a * 12.0 + uT * 0.10)) * 0.6 + smoothstep(0.45, 0.8, 0.5 + 0.5 * sin(a * 7.0 - uT * 0.07)) * 0.4;
  col += mix(uB, uA, 0.6) * ray * smoothstep(2.4, 0.7, r) * smoothstep(0.35, 0.9, r) * (0.10 + 0.10 * uKick * uOn + 0.05 * uHype);
  // lights out of focus, far behind
  vec2 g = p * 2.6 + vec2(uT * 0.02, 0.0);
  vec2 id = floor(g);
  float hh = hash(id);
  vec2 o = g - id - 0.5 - 0.28 * vec2(hash(id + 3.0) - 0.5, hash(id + 7.0) - 0.5);
  float bo = smoothstep(0.20 + 0.16 * hh, 0.14 + 0.16 * hh, length(o)) * step(0.62, hh) * (0.5 + 0.5 * sin(uT * (0.4 + hh) + hh * 40.0));
  col += mix(uA, uN, hash(id + 11.0)) * bo * 0.055 * smoothstep(-0.2, 0.9, p.y - uHorizon + 0.2);
  // haze where the floor begins
  float hz = exp(-abs(p.y - uHorizon) * 5.0) * (0.75 + 0.5 * noise(vec2(p.x * 1.6 - uT * 0.05, uT * 0.08)));
  col += mix(uA, uN, 0.25) * hz * 0.16;
  col += uN * uFlash * 0.35 * smoothstep(2.2, 0.0, r);
  col *= 1.0 - 0.55 * smoothstep(0.55, 1.35, length(vec2(vP.x * 0.92, vP.y * 0.85)));
  col += (hash(gl_FragCoord.xy + fract(uT)) - 0.5) / 320.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      depthTest: false,
      depthWrite: false,
    });
    const full = new Mesh(new PlaneGeometry(2, 2), this.back);
    full.frustumCulled = false;
    full.renderOrder = -10;
    scene.add(full);
    this.owned.push(full.geometry);
    this.mirrorOff.push(full);

    // ---- the floor: near black, a mirror a little rough, rings of light running out on each beat
    this.mirror = new WebGLRenderTarget(16, 16, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, samples: 0 });
    this.owned.push(this.mirror);
    this.floor = this.shader({
      uniforms: { uMir: { value: this.mirror.texture }, uMat: { value: new Matrix4() }, uMirOn: { value: 1 }, uA: { value: this.cA }, uB: { value: this.cB }, uN: { value: this.cN }, uT: { value: 0 }, uBeat: { value: 0 }, uOn: { value: 0 }, uHype: { value: 0 }, uSpin: { value: 0 }, uFlash: { value: 0 }, uPx: { value: new Vector2(1 / 640, 1 / 360) } },
      vertexShader: `varying vec4 vM; varying vec3 vW; uniform mat4 uMat; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vM = uMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec4 vM; varying vec3 vW; uniform sampler2D uMir; uniform float uMirOn; uniform vec3 uA, uB, uN; uniform float uT, uBeat, uOn, uHype, uSpin, uFlash; uniform vec2 uPx;
${NOISE}
float line(float d, float w) { float f = fwidth(d) + 1e-4; return 1.0 - smoothstep(w, w + f * 1.5, abs(d)); }
void main() {
  float r = length(vW.xz);
  float a = atan(vW.x, vW.z);
  float inside = 1.0 - smoothstep(${TABLE_R.toFixed(3)} - 0.012, ${TABLE_R.toFixed(3)}, r);
  vec3 col = mix(vec3(0.010, 0.008, 0.030), uB * 0.10, 0.55);
  // the turntable: lacquer, gold lines laid in it, turning
  float ta = a + uSpin;
  float seg = abs(fract(ta / 6.28318 * 16.0) - 0.5) * 6.28318 / 16.0 * r;
  float petal = abs(sin(ta * 8.0));
  float inlay = line(r - 1.30, 0.006) + line(r - 1.26, 0.002) + line(r - (0.74 + 0.16 * petal), 0.004) + line(r - 0.60, 0.003) + line(r - (0.36 + 0.10 * abs(sin(ta * 4.0))), 0.003);
  inlay += line(seg, 0.0025) * step(0.94, r) * step(r, 1.24);
  vec3 lac = mix(vec3(0.055, 0.010, 0.040), uB * 0.30, 0.45) * (0.75 + 0.25 * smoothstep(1.4, 0.2, r));
  col = mix(col, lac, inside);
  // the glow under the coach, and the rings that run out from it on the beat
  float fr = fract(uBeat);
  float wave = r - fr * 3.0;
  float w1 = exp(-wave * wave * 26.0) * (1.0 - fr) * uOn;
  float wv2 = r - (fr + 1.0) * 3.0;
  float w2 = exp(-wv2 * wv2 * 12.0) * (1.0 - fr) * uOn;
  // tiles outside the table, some lit
  vec2 tc = vec2(floor(a / 6.28318 * 40.0), floor((r - ${TABLE_R.toFixed(3)}) / 0.44));
  float tl = hash(tc + floor(uBeat) * 0.37);
  vec2 tf = vec2(fract(a / 6.28318 * 40.0), fract((r - ${TABLE_R.toFixed(3)}) / 0.44));
  float edge = smoothstep(0.0, 0.06, tf.x) * smoothstep(1.0, 0.94, tf.x) * smoothstep(0.0, 0.05, tf.y) * smoothstep(1.0, 0.95, tf.y);
  float tiles = (1.0 - inside) * edge * smoothstep(5.2, 1.6, r);
  float lit = step(0.84 - 0.16 * uHype, tl);
  vec3 glow = mix(uA, uN, step(0.5, fract(tl * 7.0))) * tiles * (0.022 + lit * (0.07 + 0.24 * pow(1.0 - fr, 2.0) * uOn + 0.08 * uHype));
  glow += mix(uA, uN, 0.5) * (w1 * 0.55 + w2 * 0.20) * (0.35 + 0.65 * edge) ;
  glow += uA * 0.16 * exp(-r * r * 1.3) + uN * uFlash * 0.35 * exp(-r * 0.6);
  vec3 gold = vec3(1.0, 0.56, 0.12);
  // the mirror
  vec3 v = normalize(cameraPosition - vW);
  float fres = 0.16 + 0.84 * pow(1.0 - max(v.y, 0.0), 3.6);
  vec3 ref = vec3(0.0);
  if (uMirOn > 0.5) {
    // a little rough: seven looks at a softened picture along a short upright smear, and a slow ripple
    vec2 uv = vM.xy / vM.w;
    vec2 rip = (vec2(noise(vW.xz * 7.0), noise(vW.zx * 7.0 + 9.0)) - 0.5) * vec2(0.0040, 0.0026);
    float ws = 0.0;
    for (int i = 0; i < 7; i++) {
      float k = float(i) / 3.0 - 1.0;
      float wt = exp(-k * k * 2.0);
      vec3 s1 = textureLod(uMir, uv + rip + vec2(0.0, uPx.y * k * 7.5), 1.5 + abs(k) * 0.9).rgb;
      ref += s1 * wt;
      ws += wt;
    }
    ref /= ws;
  }
  col += glow;
  col = mix(col, gold * 0.62, min(1.0, inlay) * inside * 0.75);
  col += ref * mix(0.34, 0.92, fres) * mix(1.0, 1.1, inside);
  // away into the light behind
  gl_FragColor = vec4(col, smoothstep(8.2, 3.0, length(vW.xz - vec2(0.0, 0.9))));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: true,
    });
    const fg = new CircleGeometry(9, 72);
    fg.rotateX(-Math.PI / 2);
    const floor = new Mesh(fg, this.floor);
    floor.renderOrder = -5;
    scene.add(floor);
    this.owned.push(fg);
    this.mirrorOff.push(floor);

    // ---- the turntable's rim and its bulbs
    const rim = new LatheGeometry([[TABLE_R - 0.050, 0], [TABLE_R - 0.050, 0.020], [TABLE_R - 0.040, 0.034], [TABLE_R - 0.015, 0.040], [TABLE_R + 0.030, 0.040], [TABLE_R + 0.052, 0.030], [TABLE_R + 0.060, 0.012], [TABLE_R + 0.060, 0]].map(([x, y]) => new Vector2(x!, y!)), 120);
    const rimMat = new MeshStandardMaterial({ color: GOLD, metalness: 0.92, roughness: 0.24 });
    this.table.add(new Mesh(rim, rimMat));
    this.owned.push(rim, rimMat);
    const bg = new SphereGeometry(0.026, 14, 10);
    const bm = new MeshBasicMaterial({ color: 0xffffff });
    this.bulbs = new InstancedMesh(bg, bm, BULBS);
    const gg = new PlaneGeometry(0.34, 0.34);
    const gm = this.shader({
      vertexShader: `varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = instanceColor; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - d), 2.6), 1.0); }`,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    this.bulbGlow = new InstancedMesh(gg, gm, BULBS);
    const m = new Matrix4();
    const c = new Color();
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * Math.PI * 2;
      m.setPosition(Math.sin(a) * (TABLE_R + 0.006), 0.050, Math.cos(a) * (TABLE_R + 0.006));
      this.bulbs.setMatrixAt(i, m);
      this.bulbGlow.setMatrixAt(i, m);
      this.bulbs.setColorAt(i, c);
      this.bulbGlow.setColorAt(i, c);
    }
    this.bulbs.frustumCulled = this.bulbGlow.frustumCulled = false;
    this.bulbGlow.renderOrder = 6;
    this.table.add(this.bulbs, this.bulbGlow);
    this.owned.push(bg, bm, gg);
    scene.add(this.table);

    // ---- the gate: a neon ring, bars round it like an equaliser's
    this.gate.position.set(0, GATE.y, GATE.z);
    const tg = new TorusGeometry(GATE.r, 0.030, 14, 128);
    this.tube = new MeshBasicMaterial({ color: 0xffffff });
    const tg2 = new TorusGeometry(GATE.r - 0.13, 0.010, 8, 128);
    const t2 = new Mesh(tg2, this.tube);
    this.gate.add(new Mesh(tg, this.tube), t2);
    this.owned.push(tg, tg2, this.tube);
    const hg = new RingGeometry(GATE.r - 0.62, GATE.r + 0.62, 128, 1);
    this.halo = this.shader({
      uniforms: { uC: { value: this.cN }, uK: { value: 0.5 } },
      vertexShader: `varying float vR; void main() { vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vR; uniform vec3 uC; uniform float uK; void main() { float d = abs(vR - ${GATE.r.toFixed(2)}); gl_FragColor = vec4(uC * (exp(-d * 15.0) * 0.80 + exp(-d * 4.6) * 0.30 * smoothstep(0.62, 0.30, d)) * uK, 1.0); }`,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      side: DoubleSide,
    });
    const halo = new Mesh(hg, this.halo);
    halo.position.z = -0.02;
    this.gate.add(halo);
    this.owned.push(hg);
    const rg = new BoxGeometry(0.050, 1, 0.030);
    rg.translate(0, 0.5, 0);
    const rm = new MeshBasicMaterial({ color: 0xffffff });
    this.bars = new InstancedMesh(rg, rm, BARS);
    this.bars.frustumCulled = false;
    for (let i = 0; i < BARS; i++) this.bars.setColorAt(i, c);
    this.gate.add(this.bars);
    this.owned.push(rg, rm);
    scene.add(this.gate);

    // ---- beams from above, their light thinning as it falls
    for (let i = 0; i < 6; i++) {
      const geo = new ConeGeometry(0.62, 6.4, 28, 1, true);
      geo.translate(0, -3.2, 0);
      const mat = this.shader({
        uniforms: { uC: { value: new Color() }, uK: { value: 0 }, uT: { value: 0 } },
        vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main() { vY = -position.y / 6.4; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying float vY; varying vec3 vN; varying vec3 vV; uniform vec3 uC; uniform float uK; void main() { float e = pow(abs(dot(vN, vV)), 1.6); float f = pow(1.0 - vY, 1.7) * smoothstep(0.0, 0.03, vY); gl_FragColor = vec4(uC * e * f * uK, 1.0); }`,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
        side: DoubleSide,
      });
      const b = new Mesh(geo, mat);
      b.position.set((i - 2.5) * 1.36, 5.0, -1.7 - (i % 2) * 0.7);
      b.renderOrder = 4;
      scene.add(b);
      this.beams.push(b);
      this.beamMat.push(mat);
      this.owned.push(geo);
      this.mirrorOff.push(b);
    }

    // ---- lanterns, for the New Year's songs
    this.lanterns.visible = false;
    this.buildLanterns();
    scene.add(this.lanterns);

    // ---- the weather
    const N = 150;
    const seed = new Float32Array(N * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    const sg = new BufferGeometry();
    sg.setAttribute("position", new BufferAttribute(new Float32Array(N * 3), 3));
    sg.setAttribute("aSeed", new BufferAttribute(seed, 4));
    this.skyMat = this.shader({
      uniforms: { uT: { value: 0 }, uKind: { value: 0 }, uA: { value: this.cA }, uN: { value: this.cN }, uH: { value: 720 }, uK: { value: 0 }, uUp: { value: 0 } },
      vertexShader: `attribute vec4 aSeed; varying vec4 vS; varying float vA; varying float vSpin; uniform float uT, uH, uUp; void main() { vS = aSeed;
  float sp = 0.10 + 0.13 * aSeed.w;
  float y = mod(aSeed.y * 4.6 + uT * sp * (uUp > 0.5 ? 1.0 : -1.0), 4.6);
  float x = (aSeed.x - 0.5) * 9.0 + sin(uT * (0.4 + aSeed.z) + aSeed.w * 20.0) * 0.22;
  float z = -2.6 + aSeed.z * 4.4;
  // (the middle kept clear, in front of the coach)
  if (z > -0.4 && abs(x) < 1.0) x += sign(x) * 1.2;
  vA = smoothstep(0.0, 0.5, y) * smoothstep(4.6, 3.6, y);
  vSpin = uT * (0.5 + aSeed.x) * (aSeed.y > 0.5 ? 1.0 : -1.0) + aSeed.w * 6.0;
  vec4 mv = viewMatrix * vec4(x, y - 0.1, z, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uH * (0.055 + 0.050 * aSeed.w) / -mv.z; }`,
      fragmentShader: `varying vec4 vS; varying float vA; varying float vSpin; uniform float uKind, uK; uniform vec3 uA, uN;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y;
  float c = cos(vSpin), s = sin(vSpin);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float flip = 0.35 + 0.65 * abs(sin(vSpin * 1.7));
  vec3 col = vS.x < 0.34 ? uN : vS.x < 0.67 ? mix(uA, vec3(1.0), 0.45) : vec3(1.0);
  float m = 0.0;
  int kind = int(uKind + 0.5);
  if (kind == 0) { m = step(max(abs(q.x) / 0.30, abs(q.y) / (0.52 * flip)), 1.0); vec3 cc = vS.z < 0.25 ? vec3(1.0, 0.37, 0.64) : vS.z < 0.5 ? vec3(1.0, 0.82, 0.24) : vS.z < 0.75 ? vec3(0.19, 0.73, 1.0) : vec3(0.71, 0.91, 0.23); col = cc * cc; }
  else if (kind == 1) { vec2 e = q / vec2(0.34 * flip + 0.1, 0.62); m = smoothstep(1.0, 0.86, length(e)) ; col = mix(vec3(1.0, 0.42, 0.55), vec3(1.0, 0.80, 0.86), vS.z); }
  else if (kind == 2) { float d = length(p); m = smoothstep(0.80, 0.74, d) * (0.10 + 0.9 * smoothstep(0.52, 0.80, d)) + 0.9 * smoothstep(0.20, 0.10, length(p - vec2(-0.30, 0.34))); col = mix(vec3(0.75, 0.96, 1.0), uN, 0.25); }
  else if (kind == 3) { float a = atan(q.x, q.y); float rr = 0.42 + 0.32 * pow(abs(cos(a * 2.5)), 2.6); m = smoothstep(rr, rr - 0.07, length(q)); col = mix(vec3(1.0, 0.80, 0.20), uN, step(0.6, vS.z)); }
  else if (kind == 4) { m = smoothstep(0.62, 0.10, length(p)) * 0.9; col = vec3(1.0); }
  else if (kind == 5) { vec2 e = q / vec2(0.44 * flip + 0.06, 0.44); float d = length(e); m = smoothstep(1.0, 0.92, d); col = mix(vec3(1.0, 0.52, 0.08), vec3(1.0, 0.86, 0.36), smoothstep(0.2, 0.9, d) * 0.6 + 0.4 * flip); }
  else if (kind == 6) { vec2 h = p * vec2(1.25, 1.2) + vec2(0.0, 0.22); h.y -= 0.55 * abs(h.x) - 0.05; m = smoothstep(0.64, 0.58, length(h)); col = mix(vec3(1.0, 0.26, 0.42), vec3(1.0, 0.62, 0.76), vS.z); }
  else { m = pow(max(0.0, 1.0 - length(p)), 2.4) * 1.1; }
  float al = m * vA * uK;
  if (al < 0.01) discard;
  gl_FragColor = vec4(col, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
    });
    this.sky = new Points(sg, this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 5;
    scene.add(this.sky);
    this.owned.push(sg);
    this.mirrorOff.push(this.sky);

    // ---- a soft dark spot under everyone's feet
    const dg = new PlaneGeometry(1, 1);
    dg.rotateX(-Math.PI / 2);
    const dm = this.shader({
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.01, 0.0, 0.04, pow(max(0.0, 1.0 - d), 1.5) * 0.85); }`,
      transparent: true,
      depthWrite: false,
    });
    this.shades = new InstancedMesh(dg, dm, 17);
    this.shades.frustumCulled = false;
    this.shades.renderOrder = -4;
    this.shades.count = 0;
    scene.add(this.shades);
    this.owned.push(dg);
    this.mirrorOff.push(this.shades as unknown as Mesh);

    scene.add(this.cast);
    this.setTheme(HOUSE, true);
  }

  private shader(o: ConstructorParameters<typeof ShaderMaterial>[0]): ShaderMaterial {
    const m = new ShaderMaterial(o);
    this.owned.push(m);
    return m;
  }

  private buildLanterns() {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const a = (t - 0.5) * Math.PI * 0.92;
      pts.push(new Vector2(0.075 + 0.215 * Math.cos(a) ** 0.72, 0.21 * Math.sin(a)));
    }
    const body = new LatheGeometry(pts, 40);
    const p = body.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.045 * Math.cos(a * 10);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    body.computeVertexNormals();
    const red = new MeshStandardMaterial({ color: "#e5203a", emissive: "#ff3b20", emissiveIntensity: 0.75, roughness: 0.42 });
    const gold = new MeshStandardMaterial({ color: GOLD, metalness: 0.85, roughness: 0.28, emissive: "#6a3a00", emissiveIntensity: 0.5 });
    const cap = new LatheGeometry([[0, 0.035], [0.105, 0.035], [0.115, 0.018], [0.105, 0], [0, 0]].map(([x, y]) => new Vector2(x!, y!)), 28);
    const cord = new BoxGeometry(0.010, 2.2, 0.010);
    cord.translate(0, 1.3, 0);
    const tassel = new ConeGeometry(0.036, 0.26, 12);
    tassel.translate(0, -0.40, 0);
    const spots: [number, number, number, number][] = [[-2.35, 2.72, -1.5, 1.15], [2.35, 2.72, -1.5, 1.15], [-1.62, 3.02, -2.6, 0.95], [1.62, 3.02, -2.6, 0.95], [-3.35, 2.92, -2.4, 1.1], [3.35, 2.92, -2.4, 1.1]];
    for (const [x, y, z, k] of spots) {
      const g = new Group();
      const top = new Mesh(cap, gold);
      top.position.y = 0.185;
      const low = new Mesh(cap, gold);
      low.position.y = -0.22;
      g.add(new Mesh(body, red), top, low, new Mesh(cord, gold), new Mesh(tassel, gold));
      g.position.set(x, y, z);
      g.scale.setScalar(k);
      g.userData.y = y;
      this.lanterns.add(g);
    }
    this.owned.push(body, red, gold, cap, cord, tassel);
  }

  /** The song's colours: over most of a second, or at once. */
  setTheme(t: Theme, now = false) {
    if (!now && t === this.aim.to) return;
    const mix = (a: string, b: string, k: number) => `#${new Color(a).lerp(new Color(b), k).getHexString()}`;
    const { from, to, t: k } = this.aim;
    this.aim = now ? { from: t, to: t, t: 1 } : { from: { ...to, a: mix(from.a, to.a, k), b: mix(from.b, to.b, k), neon: mix(from.neon, to.neon, k) }, to: t, t: 0 };
    if (now) this.tint();
  }

  private tint() {
    const { from, to, t } = this.aim;
    const k = smooth(0, 1, t);
    this.cA.set(from.a).lerp(new Color(to.a), k);
    this.cB.set(from.b).lerp(new Color(to.b), k);
    this.cN.set(from.neon).lerp(new Color(to.neon), k);
    this.tube.color.copy(this.cN).lerp(new Color("#ffffff"), 0.42).multiplyScalar(1.35);
    this.rimA.copy(this.cA).lerp(new Color("#ffffff"), 0.10).multiplyScalar(1.05);
    this.rimB.copy(this.cN).lerp(new Color("#ffffff"), 0.10).multiplyScalar(1.05);
    const kinds: Weather[] = ["confetti", "petals", "bubbles", "stars", "snow", "gold", "hearts", "sparks"];
    const w = t < 0.5 ? from.weather : to.weather;
    this.skyMat.uniforms.uKind!.value = kinds.indexOf(w);
    this.skyMat.uniforms.uUp!.value = w === "bubbles" || w === "hearts" || w === "sparks" ? 1 : 0;
    this.skyMat.uniforms.uK!.value = Math.abs(t - 0.5) * 2 * (w === "sparks" ? 0.55 : w === "snow" ? 0.8 : 0.9);
  }

  /** Something that lies on the floor: the mirror doesn't show it. */
  lay(o: Mesh) {
    this.scene.add(o);
    this.mirrorOff.push(o);
  }

  /** The turntable goes round once, fast (a song coming on, a costume changed). */
  whirl() {
    if (!this.reduced) this.spinV = Math.max(this.spinV, 7.2);
  }

  /** A moment of light all over. */
  pop(k = 1) {
    this.flash = Math.max(this.flash, k);
  }

  /** Fireworks over the stage: a few shells, in the song's colours. */
  fireworks(shells = 3) {
    if (this.reduced) {
      this.pop(0.7);
      return;
    }
    for (let s = 0; s < shells; s++) {
      const n = 110;
      const dir = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 2 - 1;
        const a = Math.random() * Math.PI * 2;
        const q = Math.sqrt(1 - u * u);
        dir.set([q * Math.cos(a), u, q * Math.sin(a), 0.65 + 0.35 * Math.random()], i * 4);
      }
      const c = s % 3 === 0 ? this.cN.clone() : s % 3 === 1 ? new Color("#ffd24a") : this.cA.clone().lerp(new Color("#ffffff"), 0.4);
      const { pts, mat } = this.shell(dir, c, new Vector3((s - (shells - 1) / 2) * 1.75 + (Math.random() - 0.5) * 0.5, 2.55 + Math.random() * 0.55, -1.5 - Math.random() * 0.6));
      this.scene.add(pts);
      this.bursts.push({ pts, mat, born: this.t + s * 0.16 });
    }
    this.pop(0.8);
  }

  /** One shell: its sparks' ways out (and how far), its colour, where it bursts. */
  private shell(dir: Float32Array, color: Color, at: Vector3): { pts: Points; mat: ShaderMaterial } {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array((dir.length / 4) * 3), 3));
    geo.setAttribute("aDir", new BufferAttribute(dir, 4));
    const mat = new ShaderMaterial({
      uniforms: { uAge: { value: 0 }, uC: { value: color }, uO: { value: at }, uH: this.skyMat.uniforms.uH! },
      vertexShader: `attribute vec4 aDir; uniform float uAge, uH; uniform vec3 uO; varying float vF; varying float vT; void main() { float t = clamp(uAge, 0.0, 1.0); float e = 1.0 - pow(1.0 - t, 3.0);
  vec3 p = uO + aDir.xyz * aDir.w * 1.25 * e - vec3(0.0, 0.75 * t * t, 0.0); vF = (1.0 - t) * (0.6 + 0.4 * sin(uAge * 60.0 + aDir.x * 50.0)); vT = aDir.w; vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uH * 0.085 * (1.0 - 0.55 * t) / -mv.z; }`,
      fragmentShader: `varying float vF; varying float vT; uniform vec3 uC; void main() { float d = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(mix(uC, vec3(1.0), smoothstep(0.35, 0.0, d)) * pow(max(0.0, 1.0 - d), 1.8) * vF * 2.0, 1.0); }`,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 7;
    return { pts, mat };
  }

  /**
   * Start on every shader the stage will want, as it's drawn and as the mirror sees it: the lanterns'
   * and a firework's too, first seen in the middle of a dance. Made on first use, they hold the page
   * up while the graphics chip works them out: a second or more at the start, and a stumble later.
   */
  prime() {
    const { renderer: r, scene, camera } = this;
    // (as fit() will have it: a stage without shadows has shaders of its own)
    this.key.castShadow = this.level < 3;
    // (kept: a firework's shader goes with the last one using it, and the next would start over)
    const spark = this.shell(new Float32Array(4), new Color(), new Vector3());
    this.owned.push(spark.pts.geometry, spark.mat);
    scene.add(spark.pts);
    r.compile(scene, camera);
    if (this.level < 1) {
      const tone = r.toneMapping;
      r.toneMapping = NoToneMapping;
      r.setRenderTarget(this.mirror);
      for (const seen of [this.table, this.gate, this.lanterns, this.cast, spark.pts]) r.compile(seen, camera, scene);
      r.setRenderTarget(null);
      r.toneMapping = tone;
    }
    scene.remove(spark.pts);
    // (the shadows are drawn with materials of their own, which compile() doesn't look at)
    if (this.key.castShadow) {
      const seen = new Set<string>();
      this.cast.traverse((one) => {
        if (!(one instanceof Mesh) || !one.customDepthMaterial) return;
        // (three draws a shadow with the far sides, a cloth's with both; and with the picture on it, if it has one)
        const lit = one.material as MeshStandardMaterial;
        const dim = one.customDepthMaterial as MeshDepthMaterial;
        const key = `${dim.uuid} ${lit.side === DoubleSide} ${!!lit.map} ${lit.alphaToCoverage}`;
        if (seen.has(key)) return;
        seen.add(key);
        const dark = one instanceof SkinnedMesh ? new SkinnedMesh(one.geometry, dim) : new Mesh(one.geometry, dim);
        if (dark instanceof SkinnedMesh) dark.bind((one as SkinnedMesh).skeleton, (one as SkinnedMesh).bindMatrix);
        dim.side = lit.side === DoubleSide ? DoubleSide : BackSide;
        dim.map = lit.map;
        // (hair, whose strands cover part of a pixel, is there or not in its shadow)
        dim.alphaTest = lit.alphaToCoverage ? 0.5 : lit.alphaTest;
        r.setRenderTarget(this.mirror);
        r.compile(dark, camera, scene);
        r.setRenderTarget(null);
      });
    }
  }

  /** Every shader started on is there. */
  get primed(): boolean {
    // (three has it, its types don't)
    return (this.renderer.info.programs ?? []).every((p) => (p as unknown as { isReady(): boolean }).isReady());
  }

  private t = 0;

  resize(w: number, h: number): boolean {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (w === this.w && h === this.h) return false;
    this.w = w;
    this.h = h;
    this.fit();
    return true;
  }

  /** The pixels to draw: as many as the screen has, up to about a full-HD screen's (fewer on a slow device). */
  fit() {
    const most = [2.3e6, 2.0e6, 1.15e6, 0.75e6][this.level]!;
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(most / (this.w * this.h)));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    const mw = Math.min(720, Math.round((this.w * dpr) / 2));
    this.mirror.setSize(mw, Math.round((mw * this.h) / this.w));
    this.floor.uniforms.uPx!.value.set(1 / mw, this.w / this.h / mw);
    this.camera.aspect = this.w / this.h;
    this.skyMat.uniforms.uH!.value = this.h * dpr * 1.6;
    this.key.castShadow = this.level < 3;
  }

  /** A step down: true when there's one left to take. */
  lighten(): boolean {
    if (this.level >= 3) return false;
    this.level++;
    this.fit();
    return true;
  }

  private readonly tmp = { m: new Matrix4(), q: new Quaternion(), p: new Vector3(), s: new Vector3(), c: new Color(), v: new Vector3(), v4: new Vector4() };

  /** One frame. `feet`: where everybody stands (x, z, how wide). */
  frame(dt: number, beat: Beat, lit: number, feet: readonly (readonly [number, number, number])[]) {
    this.t += dt;
    const { t, tmp } = this;
    if (this.aim.t < 1) {
      this.aim.t = Math.min(1, this.aim.t + dt / 0.8);
      this.tint();
    }
    const whole = Math.floor(beat.at);
    const frac = beat.at - whole;
    const kick = this.reduced ? 0.25 : Math.exp(-frac * 4.6) * beat.on;
    this.flash = Math.max(0, this.flash - dt * 1.7);
    // the table: slow, and after a whirl slow again
    this.spinV += (0.10 - this.spinV) * (1 - Math.exp(-dt * 1.9));
    this.spin += (this.reduced ? 0 : this.spinV) * dt;
    this.table.rotation.y = -this.spin;

    // the bulbs: the streak so far, lit from the front round both ways; the rest run round, dim
    const n = Math.max(0, Math.min(BULBS, Math.round(lit)));
    const full = n >= BULBS;
    for (let i = 0; i < BULBS; i++) {
      // (which one this is, seen from the room: the table's turned under it)
      const a = (((i / BULBS) * Math.PI * 2 - this.spin) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      const order = Math.abs(a) / Math.PI;
      const on = order * BULBS < n || full;
      const run = this.reduced ? 0.3 : 0.22 + 0.5 * Math.max(0, Math.sin((i / BULBS) * Math.PI * 8 - t * 3.0)) ** 6;
      const k = on ? 1.15 + 0.6 * kick + (beat.gold ? 0.6 : 0) : run;
      const c = tmp.c.copy(on ? GOLD : this.cN).lerp(new Color("#ffffff"), on ? 0.35 : 0.1);
      this.bulbs.setColorAt(i, c.clone().multiplyScalar(k * 1.5));
      this.bulbGlow.setColorAt(i, c.multiplyScalar(k * (on ? 0.62 : 0.30)));
    }
    this.bulbs.instanceColor!.needsUpdate = true;
    this.bulbGlow.instanceColor!.needsUpdate = true;

    // the gate's bars: a made-up spectrum that kicks on the beat
    for (let i = 0; i < BARS; i++) {
      const a = (i / BARS) * Math.PI * 2;
      const x = Math.abs(((i / BARS) * 2 - 1 + 2) % 2 - 1);
      const base = 0.05 + 0.05 * Math.sin(t * 1.4 + i * 0.7);
      const low = Math.exp(-(((x - 0.12) * 5) ** 2)) * kick;
      const mid = (0.5 + 0.5 * Math.sin(i * 1.93 + whole * 2.4)) * (0.35 + 0.65 * Math.exp(-((frac * 2) % 1) * 4)) * beat.on;
      const len = this.reduced ? 0.12 : base + 0.40 * low + 0.24 * mid * (0.6 + 0.6 * beat.hype) + 0.3 * this.flash;
      const r = GATE.r + 0.085;
      tmp.p.set(Math.sin(a) * r, Math.cos(a) * r, 0);
      tmp.q.setFromAxisAngle(tmp.v.set(0, 0, 1), -a);
      tmp.s.set(1, Math.max(0.03, len), 1);
      this.bars.setMatrixAt(i, tmp.m.compose(tmp.p, tmp.q, tmp.s));
      this.bars.setColorAt(i, tmp.c.copy(this.cN).lerp(this.cA, 0.55 * x).multiplyScalar(0.72 + 0.4 * low + 0.4 * this.flash));
    }
    this.bars.instanceMatrix.needsUpdate = true;
    this.bars.instanceColor!.needsUpdate = true;
    this.halo.uniforms.uK!.value = 0.55 + 0.45 * kick + 0.7 * this.flash + 0.2 * beat.hype;

    for (const [i, b] of this.beams.entries()) {
      const sway = this.reduced ? 0 : Math.sin(t * 0.55 + i * 1.9) * 0.26 + (beat.on > 0.5 ? Math.sin((beat.at / 8 + i * 0.17) * Math.PI * 2) * 0.12 : 0);
      b.rotation.set(0.10, 0, (i - 2.5) * -0.055 + sway);
      const u = this.beamMat[i]!.uniforms;
      (u.uC!.value as Color).copy(beat.gold ? GOLD : i % 2 ? this.cN : this.cA);
      const mine = ((whole % 3) + 3) % 3 === i % 3 ? kick : 0;
      u.uK!.value = 0.09 + 0.10 * beat.on + 0.10 * beat.hype + 0.22 * mine + 0.5 * this.flash;
    }

    const up = this.aim.to.lanterns ? 1 : 0;
    this.lanternsUp += (up - this.lanternsUp) * (1 - Math.exp(-dt * 3));
    this.lanterns.visible = this.lanternsUp > 0.01;
    if (this.lanterns.visible)
      for (const [i, g] of this.lanterns.children.entries()) {
        g.position.y = (g.userData.y as number) + (1 - this.lanternsUp) * 2.4;
        g.rotation.z = this.reduced ? 0 : Math.sin(t * 0.9 + i * 1.3) * 0.055;
      }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]!;
      const age = (t - b.born) / 1.5;
      b.pts.visible = age > 0;
      b.mat.uniforms.uAge!.value = Math.max(0, age);
      if (age >= 1) {
        this.scene.remove(b.pts);
        b.pts.geometry.dispose();
        b.mat.dispose();
        this.bursts.splice(i, 1);
      }
    }

    this.shades.count = Math.min(17, feet.length);
    for (const [i, f] of feet.slice(0, 17).entries()) this.shades.setMatrixAt(i, tmp.m.compose(tmp.p.set(f[0], 0.004, f[1]), tmp.q.identity(), tmp.s.set(f[2], 1, f[2] * 0.72)));
    this.shades.instanceMatrix.needsUpdate = true;

    const cam = this.camera;
    cam.updateMatrixWorld();
    const c0 = tmp.v.set(GATE.z * 0, GATE.y, GATE.z).project(cam);
    const b = this.back.uniforms;
    b.uAspect!.value = cam.aspect;
    b.uC!.value.set(c0.x * cam.aspect, c0.y);
    b.uHorizon!.value = tmp.v.set(0, 0, -10).project(cam).y;
    b.uT!.value = this.reduced ? 0 : t;
    b.uKick!.value = kick;
    b.uHype!.value = beat.hype;
    b.uFlash!.value = this.flash;
    b.uOn!.value = beat.on;
    const f = this.floor.uniforms;
    f.uT!.value = t;
    f.uBeat!.value = this.reduced ? 0.8 : beat.at;
    f.uOn!.value = beat.on;
    f.uHype!.value = beat.hype;
    f.uSpin!.value = this.spin;
    f.uFlash!.value = this.flash;
    this.skyMat.uniforms.uT!.value = this.reduced ? 3 : t;
    this.draw();
  }

  /** The mirror's picture first (the stage seen from below the floor), then the stage. */
  private draw() {
    const { renderer: r, scene, camera } = this;
    const on = this.level < 1;
    this.floor.uniforms.uMirOn!.value = on ? 1 : 0;
    if (on) {
      const m = this.mirrorCam;
      m.copy(camera);
      // the camera turned over in the floor: its picture is upside down, which the lookup undoes
      const flip = this.tmp.m.makeScale(1, -1, 1);
      m.matrixAutoUpdate = false;
      m.matrixWorldAutoUpdate = false;
      m.matrixWorld.multiplyMatrices(flip, camera.matrixWorld);
      m.matrixWorldInverse.copy(m.matrixWorld).invert();
      m.projectionMatrix.copy(camera.projectionMatrix);
      m.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      (this.floor.uniforms.uMat!.value as Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
      const seen = this.mirrorOff.map((o) => o.visible);
      for (const o of this.mirrorOff) o.visible = false;
      // (mirrored, every triangle is wound the other way round)
      const gl = r.getContext();
      gl.frontFace(gl.CW);
      r.setRenderTarget(this.mirror);
      r.setClearColor(0x000000, 1);
      r.clear();
      const tone = r.toneMapping;
      r.toneMapping = 0;
      // (its picture has no room for more than white: the neon in it at its own colour, not burnt out)
      const { tmp } = this;
      tmp.c.copy(this.tube.color);
      this.tube.color.copy(this.cN).multiplyScalar(0.62);
      const uK = this.halo.uniforms.uK!;
      const k = uK.value as number;
      uK.value = k * 0.45;
      r.render(scene, m);
      this.tube.color.copy(tmp.c);
      uK.value = k;
      r.toneMapping = tone;
      gl.frontFace(gl.CCW);
      r.setRenderTarget(null);
      r.setClearColor(NIGHT, 1);
      this.mirrorOff.forEach((o, i) => (o.visible = seen[i]!));
    }
    r.clear();
    r.render(scene, camera);
  }

  dispose() {
    for (const b of this.bursts) {
      b.pts.geometry.dispose();
      b.mat.dispose();
    }
    for (const o of this.owned) o.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
export type { Material };
