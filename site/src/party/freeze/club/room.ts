/**
 * 木头人蹦迪 · the club itself (Dec 21): a lit dance floor that becomes parquet, a wall of lamps with a
 * big screen that becomes carved boards, a mirror ball that becomes a turned wooden one, moving
 * beams, confetti that stops in the air with everyone else, and the chips that fly when they all
 * break out again. Made in code; the change itself is wood.ts.
 */
import type * as THREE_NS from "three";
import { WOOD_GLSL, type ClubUniforms } from "./wood";

type Three = typeof THREE_NS;

/** one pane of the floor, in 团子 widths */
export const TILE = 1.3;
export type Gels = { own: string; list: [string, string, string, string]; cold: [string, string] };

const rgb = (THREE: Three, hex: string) => new THREE.Color(hex);

/** The floor and the wall share three's standard material, patched with their own picture. */
function patch(m: THREE_NS.MeshStandardMaterial, key: string, uniforms: Record<string, { value: unknown }>, decl: string, color: string, rest: { rough: string; metal?: string; relief?: string; glow: string }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFzW;\nvarying vec3 vFzL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFzL = position;\nvFzW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vFzW;\nvarying vec3 vFzL;\n${WOOD_GLSL}\n${decl}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${color}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = ${rest.rough};`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\nmetalnessFactor = ${rest.metal ?? "0.0"};`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${rest.relief ?? ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${rest.glow}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

export type Room = ReturnType<typeof makeRoom>;

export function makeRoom(THREE: Three, u: ClubUniforms, gels: Gels, blank: THREE_NS.Texture, wide: boolean) {
  const scene = new THREE.Group();
  const under = new THREE.Group();
  const drop: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (drop.push(x), x);

  const g4 = gels.list.map((h) => rgb(THREE, h));
  const own = {
    ...u,
    uGels: { value: g4 },
    uColds: { value: gels.cold.map((h) => rgb(THREE, h)) },
    uScreenA: { value: blank },
    uScreenB: { value: blank },
    uScreenC: { value: rgb(THREE, gels.own) },
    uBall: { value: new THREE.Vector4(0, 6.2, 0, 0) },
    uStage: { value: 7 },
    uShine: { value: 0.2 },
    uWarm: { value: 0 },
    /** the screen on the wall: how big (it's square), and how high its middle is, in 团子 */
    uScreen: { value: new THREE.Vector2(4.7, 3.75) },
  };

  /* ---- the floor ---- */
  const floorMat = keep(
    patch(
      new THREE.MeshStandardMaterial({ roughness: 0.3, transparent: true }),
      "fz-floor",
      own,
      /* glsl */ `
uniform vec3 uGels[4];
uniform vec3 uColds[2];
uniform vec4 uBall;
uniform float uStage;
uniform float uShine;
uniform float uWarm;
float fzHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
vec3 fzGel(float n) { n = mod(n, 4.0); return n < 0.5 ? uGels[0] : n < 1.5 ? uGels[1] : n < 2.5 ? uGels[2] : uGels[3]; }
`,
      /* glsl */ `
vec2 fzAt = fzFront(vFzW);
vec2 fzT = vFzW.xz / ${TILE.toFixed(2)} + vec2(0.5, 0.0);
vec2 fzId = floor(fzT);
vec2 fzF = fract(fzT) - 0.5;
float fzH = fzHash(fzId);
float fzE = max(abs(fzF.x), abs(fzF.y));
float fzAA = fwidth(fzE) + 0.002;
float fzPane = 1.0 - smoothstep(0.462 - fzAA, 0.470 + fzAA, fzE);
float fzFar = 1.0 - smoothstep(uStage * 0.62, uStage * 1.25, length(vFzW.xz * vec2(1.0, 0.85)));
// the parquet: five strips to a pane, turned a quarter from one pane to the next
bool fzTurn = mod(fzId.x + fzId.y, 2.0) < 0.5;
vec2 fzP = fzTurn ? fzF.yx : fzF.xy;
vec2 fzPw = fzTurn ? vFzW.zx : vFzW.xz;
float fzStrip = floor((fzP.x + 0.5) * 5.0);
float fzS = fzHash(fzId + fzStrip * 7.7 + 3.0);
vec2 fzG = fzGrain(vec3(fzPw.x * 0.8, fzPw.y * 0.55 + fzS * 9.0, fzS * 0.5), fzS);
float fzAcross = abs(fract((fzP.x + 0.5) * 5.0) - 0.5);
float fzGap = max(smoothstep(0.455, 0.49, fzAcross), smoothstep(0.482, 0.497, fzE));
vec3 fzWoodC = fzWoodColor(fzG.x * 0.85 + 0.12, fzS) * (0.72 + 0.4 * fzS) * mix(1.0, 0.24, fzGap);
vec3 fzGlass = vec3(0.010, 0.008, 0.022) + vec3(0.02) * (1.0 - fzPane);
diffuseColor.rgb = mix(fzGlass, fzWoodC, fzAt.x);
// what stands on it shows through from below
diffuseColor.a = mix(1.0 - uShine * fzPane * 1.15, 1.0 - uShine * 0.42 * (1.0 - fzGap), fzAt.x);
diffuseColor.rgb *= mix(0.25, 1.0, fzFar) * mix(1.0, 0.12, smoothstep(uStage * 1.4, uStage * 2.8, abs(vFzW.x)) * fzAt.x);
`,
      {
        rough: "mix(mix(0.42, 0.16, fzPane), 0.4 + 0.22 * fzG.x, fzAt.x)",
        relief: "normal = fzRelief(-vViewPosition, normal, (fzG.y * 0.006 - fzGap * 0.018) * fzAt.x - (1.0 - fzPane) * 0.012 * (1.0 - fzAt.x), 1.0);",
        glow: /* glsl */ `
float fzN = floor(uBeat);
float fzB = uBeat - fzN;
float fzRow = mod(fzId.x + fzId.y * 3.0 + floor(fzH * 1.99), 4.0);
float fzOn = 1.0 - step(0.5, abs(fzRow - mod(fzN, 4.0)));
float fzHit = fzOn * exp(-fzB * 2.4) + 0.5 * (1.0 - step(0.5, abs(fzRow - mod(fzN - 1.0, 4.0)))) * exp(-(fzB + 1.0) * 2.4);
vec3 fzC = mix(fzGel(fzId.x * 1.0 + fzId.y * 3.0 + floor(fzN / 4.0)), mod(fzId.x + fzId.y, 2.0) < 0.5 ? uColds[0] : uColds[1], uCold);
float fzSoft = 0.42 + 0.9 * exp(-dot(fzF, fzF) * 6.5);
totalEmissiveRadiance = fzC * (0.10 + 1.7 * fzHit * uPulse) * fzSoft * fzPane * fzFar * uPower * (1.0 - fzAt.x);
// the mirror ball's flecks, going round
vec3 fzD = normalize(vFzW - uBall.xyz);
vec2 fzSp = vec2(atan(fzD.z, fzD.x) + uBall.w, acos(clamp(fzD.y, -1.0, 1.0)));
vec2 fzCell = fzSp * vec2(7.2, 13.0);
vec2 fzDot = (fract(fzCell) - 0.5) * vec2(1.0, 1.35);
float fzFleck = (1.0 - smoothstep(0.09, 0.17, length(fzDot))) * step(0.62, fzHash(floor(fzCell)));
totalEmissiveRadiance += vec3(0.75, 0.82, 1.0) * fzFleck * 0.42 * fzFar * uPower * (1.0 - fzAt.x) * (1.0 - uCold * 0.6);
totalEmissiveRadiance += vec3(1.0, 0.36, 0.06) * fzAt.y * 1.5 * fzFar;
`,
      },
    ),
  );
  // (on a TV the long swing looks right along the wall: it goes on, into the dark)
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(wide ? 110 : 44, 44)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.renderOrder = -1;
  scene.add(floor);

  /* ---- the wall behind: lamps either side of a screen; boards with the word cut into them ---- */
  const wallMat = keep(
    patch(
      new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }),
      "fz-wall",
      own,
      /* glsl */ `
uniform vec3 uGels[4];
uniform vec3 uColds[2];
uniform sampler2D uScreenA;
uniform sampler2D uScreenB;
uniform vec3 uScreenC;
uniform vec2 uScreen;
uniform float uStage;
uniform float uWarm;
float fzHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
`,
      /* glsl */ `
vec2 fzAt = fzFront(vec3(vFzL.x, abs(vFzW.y), vFzW.z));
vec2 fzQ = vec2(vFzL.x, abs(vFzW.y));
vec2 fzUv = (fzQ - vec2(0.0, uScreen.y)) / uScreen.x + 0.5;
float fzIn = step(0.0, fzUv.x) * step(fzUv.x, 1.0) * step(0.0, fzUv.y) * step(fzUv.y, 1.0);
// boards, side by side, each its own piece
float fzBw = 0.62;
float fzBi = floor(fzQ.x / fzBw + 0.5);
float fzBf = abs(fract(fzQ.x / fzBw + 0.5) - 0.5);
float fzS = fzHash(vec2(fzBi, 4.0));
vec2 fzG = fzGrain(vec3((fzQ.x - fzBi * fzBw) * 0.9, fzQ.y * 0.42 + fzS * 7.0, fzS * 0.4), fzS);
float fzGap = smoothstep(0.462, 0.492, fzBf);
float fzCut = texture2D(uScreenB, clamp(fzUv, 0.0, 1.0)).r * fzIn;
vec3 fzWoodC = fzWoodColor(fzG.x * 0.9 + 0.1, fzS) * (0.66 + 0.4 * fzS) * mix(1.0, 0.16, fzGap);
fzWoodC = mix(fzWoodC, vec3(0.030, 0.012, 0.005), smoothstep(0.25, 0.8, fzCut) * 0.94);
fzWoodC *= mix(1.0, 0.03, smoothstep(uStage * 1.1, uStage * 3.2, abs(fzQ.x)));
diffuseColor.rgb = mix(vec3(0.012, 0.010, 0.026), fzWoodC, fzAt.x);
`,
      {
        rough: "mix(0.55, 0.52 + 0.2 * fzG.x, fzAt.x)",
        relief: "normal = fzRelief(-vViewPosition, normal, (fzG.y * 0.008 - fzGap * 0.05 - fzCut * 0.10) * fzAt.x, 1.0);",
        glow: /* glsl */ `
// the lamps: columns that jump with the beat, made of round lights
float fzN2 = uBeat * 2.0;
float fzCol = floor(fzQ.x / 0.36 + 0.5);
float fzLv = mix(fzHash(vec2(abs(fzCol), floor(fzN2))), fzHash(vec2(abs(fzCol), floor(fzN2) + 1.0)), smoothstep(0.0, 1.0, fract(fzN2)));
fzLv = 0.9 + 5.6 * fzLv * (0.35 + 0.65 * exp(-fract(uBeat) * 1.6)) * uPulse;
vec2 fzLed = fract(vec2(fzQ.x / 0.36 + 0.5, fzQ.y / 0.36)) - 0.5;
float fzBulb = 1.0 - smoothstep(0.20, 0.40, length(fzLed));
float fzUp = clamp(fzQ.y / 6.5, 0.0, 1.0);
vec3 fzBar = mix(mix(uGels[3], uGels[1], smoothstep(0.0, 0.55, fzUp)), uGels[2], smoothstep(0.5, 1.0, fzUp));
fzBar = mix(fzBar, mix(uColds[0], uColds[1], fzUp), uCold);
float fzSide = smoothstep(0.0, 0.45, max(abs(fzUv.x - 0.5), abs(fzUv.y - 0.5)) * uScreen.x - uScreen.x * 0.5 - 0.05);
vec3 fzGlow = fzBar * fzBulb * (step(fzQ.y, fzLv) * 0.95 + 0.035) * fzSide;
// the screen itself, a grid of lights close up
vec2 fzPx = fract(fzUv * 74.0) - 0.5;
float fzDotM = 1.0 - smoothstep(0.30, 0.52, length(fzPx)) * 0.62;
vec4 fzSc = texture2D(uScreenA, clamp(fzUv, 0.0, 1.0));
vec3 fzPic = mix(uScreenC, vec3(1.0), 0.16 + 0.24 * uPulse * exp(-fract(uBeat) * 3.0)) * fzSc.r;
fzPic += uScreenC * (0.05 + 0.10 * uPulse * exp(-fract(uBeat) * 2.0)) * (1.0 - fzSc.r) + uScreenC * fzSc.g * 0.32;
fzGlow = mix(fzGlow, fzPic * fzDotM * 1.05, fzIn);
totalEmissiveRadiance = fzGlow * uPower * (1.0 - fzAt.x);
// a warm lamp over the boards, once they are boards
vec2 fzOff = (fzQ - vec2(0.0, uScreen.y + 0.1 * uScreen.x)) / uScreen.x * vec2(1.25, 1.45);
float fzWash = exp(-dot(fzOff, fzOff) * 2.6);
totalEmissiveRadiance += fzWoodC * vec3(1.0, 0.72, 0.42) * fzWash * 0.62 * fzAt.x * uWarm;
totalEmissiveRadiance += vec3(1.0, 0.36, 0.06) * fzAt.y * 1.3;
`,
      },
    ),
  );
  const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(wide ? 180 : 34, 13)), wallMat);
  wall.position.set(0, 6.5, -5);
  scene.add(wall);
  // and in the floor
  const wallBelow = new THREE.Mesh(wall.geometry, wallMat);
  wallBelow.scale.y = -1;
  wallBelow.position.set(0, -6.5, -5);
  wallBelow.renderOrder = -3;
  under.add(wallBelow);

  /* ---- the bench at the back, for the ones who are out ---- */
  const plain = (key: string, color: number, scaleG: string, rough = 0.5, metal = 0) =>
    keep(
      patch(
        new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }),
        key,
        own,
        "",
        /* glsl */ `
vec2 fzAt = fzFront(vFzW);
vec2 fzG = fzGrain(${scaleG}, 0.37);
diffuseColor.rgb = mix(diffuseColor.rgb, fzWoodColor(fzG.x, 0.37), fzAt.x);
`,
        { rough: `mix(${rough.toFixed(2)}, 0.55, fzAt.x)`, metal: `${metal.toFixed(2)} * (1.0 - fzAt.x)`, relief: "normal = fzRelief(-vViewPosition, normal, fzG.y * 0.012 * fzAt.x, 1.0);", glow: "totalEmissiveRadiance = vec3(1.0, 0.44, 0.09) * fzAt.y * 1.4;" },
      ),
    );
  const cube = keep(new THREE.BoxGeometry(1, 1, 1));
  const benchMat = plain("fz-bench", 0x17122c, "vec3(vFzW.y, vFzW.x * 0.6, vFzW.z)", 0.45);
  const lipMat = keep(new THREE.MeshBasicMaterial({ color: gels.own }));
  // (one on a phone, one either side of the screen on a TV)
  const benches = [0, 1].map(() => {
    const box = new THREE.Mesh(cube, benchMat);
    box.castShadow = box.receiveShadow = true;
    const lip = new THREE.Mesh(cube, lipMat);
    scene.add(box, lip);
    box.visible = lip.visible = false;
    return { box, lip };
  });
  /** A bench from `x0` to `x1`, `high`, for `rows` rows from `z` back; none for a null. */
  const seat = (i: number, at: { x0: number; x1: number; high: number; z: number; rows: number } | null) => {
    const { box, lip } = benches[i];
    box.visible = lip.visible = !!at;
    if (!at) return;
    const mid = (at.x0 + at.x1) / 2;
    box.scale.set(at.x1 - at.x0, at.high, 0.72 * at.rows + 0.2);
    box.position.set(mid, at.high / 2, at.z - (at.rows - 1) * 0.36);
    lip.scale.set(at.x1 - at.x0, 0.045, 0.03);
    lip.position.set(mid, at.high, at.z + 0.46);
  };

  /* ---- the mirror ball ---- */
  const ballGeo = keep(new THREE.SphereGeometry(0.72, 30, 20).toNonIndexed());
  ballGeo.computeVertexNormals();
  const ballMat = plain("fz-ball", 0xffffff, "vec3(vFzL.x, vFzL.y, vFzL.z) * 1.15", 0.13, 1);
  ballMat.envMapIntensity = 2.1;
  const ball = new THREE.Mesh(ballGeo, ballMat);
  const wire = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.018, 0.018, 9, 6)), keep(new THREE.MeshBasicMaterial({ color: 0x4a4470 })));
  scene.add(ball, wire);

  /* ---- the beams ---- */
  const coneGeo = keep(new THREE.CylinderGeometry(0.07, 1.5, 9, 24, 1, true));
  coneGeo.translate(0, -4.5, 0);
  const beamMat = (color: string) =>
    keep(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uC: { value: rgb(THREE, color) }, uA: { value: 0 } },
        vertexShader: "varying float vT; varying vec3 vN; varying vec3 vP; void main(){ vT = uv.y; vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position,1.0); vP = m.xyz; gl_Position = projectionMatrix * m; }",
        fragmentShader: "uniform vec3 uC; uniform float uA; varying float vT; varying vec3 vN; varying vec3 vP; void main(){ float f = abs(dot(normalize(vN), normalize(vP))); float a = pow(f, 2.2) * pow(vT, 1.7) * uA; gl_FragColor = vec4(uC * a, 1.0); }",
      }),
    );
  const beams = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(coneGeo, beamMat(gels.list[(i + 1) % 4]));
    m.renderOrder = 6;
    scene.add(m);
    return m;
  });
  // the one lamp left on when everything stops
  const lampGeo = keep(new THREE.CylinderGeometry(0.35, 4.2, 12, 40, 1, true));
  lampGeo.translate(0, -6, 0);
  const lamp = new THREE.Mesh(lampGeo, beamMat("#ffd9a0"));
  lamp.renderOrder = 6;
  scene.add(lamp);

  /* ---- confetti and chips ---- */
  const N_CONF = 84;
  const confGeo = keep(new THREE.PlaneGeometry(0.11, 0.17));
  const confMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.4, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12 }));
  const confetti = keep(new THREE.InstancedMesh(confGeo, confMat, N_CONF));
  confetti.frustumCulled = false;
  const conf = Array.from({ length: N_CONF }, (_, i) => {
    const r = (k: number) => {
      const s = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    confetti.setColorAt(i, g4[i % 4].clone().lerp(new THREE.Color(0xffffff), 0.12));
    return { x: r(1), y: r(2), z: r(3), vx: r(4) - 0.5, spin: 1.5 + r(5) * 4, a: r(6) * 6.3, b: r(7) * 6.3, fall: 0.55 + r(8) * 0.6, age: r(9) * 20 };
  });
  scene.add(confetti);

  const N_CHIP = 240;
  const chipGeo = keep(new THREE.BoxGeometry(0.17, 0.05, 0.1));
  const chipMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.65 }));
  const chips = keep(new THREE.InstancedMesh(chipGeo, chipMat, N_CHIP));
  chips.frustumCulled = false;
  chips.castShadow = true;
  chips.count = 0;
  scene.add(chips);
  type Chip = { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; b: number; wa: number; wb: number; life: number; s: number };
  let flying: Chip[] = [];
  const woody = [new THREE.Color(0xd9a066), new THREE.Color(0xb9773b), new THREE.Color(0xe9c08a)];

  const obj = new THREE.Object3D();
  const spread = { w: 8, h: 7, d: 7 };

  return {
    group: scene,
    under,
    uniforms: own,
    wall,
    wallBelow,
    seat,
    ball,
    wire,
    beams,
    lamp,
    lampMat: lamp.material as THREE_NS.ShaderMaterial,
    confetti,
    chips,
    spread,
    /** Hang the ball (over the floor, clear of the screen) and the lamps: `top` is as high as shows over the middle of the floor. */
    hang(at: { x: number; y: number; r: number }, top: number, wallZ: number, wide: boolean) {
      ball.scale.setScalar(at.r / 0.72);
      ball.position.set(at.x, at.y, -0.6);
      wire.position.set(at.x, at.y + at.r + 4.5, -0.6);
      own.uBall.value.set(0, Math.max(3.5, at.y), -0.6, own.uBall.value.w);
      beams.forEach((m, i) => m.position.set((i - 1.5) * (wide ? 3.4 : 1.5), top + 1.6, wallZ + 1.1));
      lamp.position.set(0, top + 3.2, 0.4);
      lamp.scale.set(wide ? 1.7 : 0.9, (top + 3.2) / 12, wide ? 1.7 : 0.9);
      spread.h = top + 0.5;
    },
    /** Someone breaks out of their wood: chips fly off them. */
    burst(x: number, y: number, z: number, n: number, color?: THREE_NS.Color, power = 1) {
      for (let i = 0; i < n; i++) {
        if (flying.length >= N_CHIP) flying.shift();
        const a = Math.random() * 6.283;
        const up = Math.random();
        const v = (1.6 + Math.random() * 2.6) * power;
        flying.push({ x: x + Math.cos(a) * 0.42, y: y + 0.15 + up * 0.85, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: (1.6 + up * 3.4) * power, vz: Math.sin(a) * v + 0.8, a: Math.random() * 6, b: Math.random() * 6, wa: (Math.random() - 0.5) * 22, wb: (Math.random() - 0.5) * 22, life: 1.5 + Math.random() * 0.7, s: 0.55 + Math.random() * 0.9 });
        chips.setColorAt(flying.length - 1, color && Math.random() < 0.4 ? color : woody[i % 3]);
      }
      if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
    },
    clearChips() {
      flying = [];
      chips.count = 0;
    },
    /** `dt` seconds on: nothing here moves on its own while time is stopped (dt 0). */
    step(dt: number, amount: number) {
      if (dt > 0 || !confetti.userData.set) {
        confetti.userData.set = true;
        conf.forEach((c, i) => {
          c.age += dt * c.fall;
          const h = spread.h;
          const y = h - (((c.y * h + c.age) % h) + h) % h;
          obj.position.set((c.x - 0.5) * spread.w + Math.sin(c.age * 1.3 + c.a) * 0.35 + c.vx, y + 0.05, (c.z - 0.62) * spread.d + Math.cos(c.age * 1.1 + c.b) * 0.3);
          obj.rotation.set(c.a + c.age * c.spin, c.b + c.age * 1.7, c.age * 0.6);
          obj.scale.setScalar(i < N_CONF * amount ? Math.min(1, y * 1.4, (h - y) * 1.4) : 0);
          obj.updateMatrix();
          confetti.setMatrixAt(i, obj.matrix);
        });
        confetti.instanceMatrix.needsUpdate = true;
      }
      if (flying.length && dt > 0) {
        flying = flying.filter((c) => (c.life -= dt) > 0);
        flying.forEach((c, i) => {
          c.vy -= 11 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          if (c.y < 0.03) {
            c.y = 0.03;
            c.vy = Math.abs(c.vy) * 0.32;
            c.vx *= 0.6;
            c.vz *= 0.6;
            c.wa *= 0.4;
            c.wb *= 0.4;
          }
          c.a += c.wa * dt;
          c.b += c.wb * dt;
          obj.position.set(c.x, c.y, c.z);
          obj.rotation.set(c.a, c.b, c.a * 0.5);
          obj.scale.setScalar(c.s * Math.min(1, c.life * 3));
          obj.updateMatrix();
          chips.setMatrixAt(i, obj.matrix);
        });
        chips.instanceMatrix.needsUpdate = true;
      }
      chips.count = flying.length;
    },
    dispose() {
      drop.forEach((x) => x.dispose());
    },
  };
}
