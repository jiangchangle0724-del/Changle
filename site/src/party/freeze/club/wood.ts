/**
 * 木头人蹦迪 · the wood (Dec 21): the moment the music cuts, everything in the club turns to wood,
 * spreading from the middle of the floor: the 团子, the lit floor, the screen behind, the mirror ball.
 * One pattern does all of it, worked out in the shader from where each point is inside its own piece,
 * so the grain runs through a toy the way it runs through a block that was carved: long lines down
 * the front, rings on top of the head. Nothing to download: the noise it reads is made here.
 */
import type * as THREE_NS from "three";

type Three = typeof THREE_NS;

/** What every wooden thing reads: where the change has got to, and the lights' beat. */
export type ClubUniforms = {
  uNoise: { value: THREE_NS.Texture };
  /** how far from the middle of the floor the wood has got (below 0: nothing is wood) */
  uWood: { value: number };
  /** and how far the colour has come back, once the music starts again */
  uThaw: { value: number };
  /** the bright edge of the change, 0 to 1 */
  uFlare: { value: number };
  /** beats since the music's first (the floor and the wall flash by it), and how hard */
  uBeat: { value: number };
  uPulse: { value: number };
  /** the lamps: 1 the club, 0 dark (a fake stop) */
  uPower: { value: number };
  /** slow motion: the floor goes cold */
  uCold: { value: number };
};

export function clubUniforms(noise: THREE_NS.Texture): ClubUniforms {
  return { uNoise: { value: noise }, uWood: { value: -9 }, uThaw: { value: -9 }, uFlare: { value: 0 }, uBeat: { value: 0 }, uPulse: { value: 0 }, uPower: { value: 1 }, uCold: { value: 0 } };
}

/** A repeatable random number for a cell. */
const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth noise that repeats every `px` by `py` cells. */
function smooth(u: number, v: number, px: number, py: number, s: number) {
  const x = u * px;
  const y = v * py;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (i: number, j: number) => hash((x0 + i) % px, (y0 + j) % py, s);
  const a = at(0, 0) + (at(1, 0) - at(0, 0)) * sx;
  const b = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
  return a + (b - a) * sy;
}

/**
 * The noise, 256 square, repeating: r slow clouds (what bends the rings), g fine fibres running up,
 * b how near the edge of a splinter a point is (the cracks), a specks.
 */
export function noiseData(size = 256): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(size * size * 4);
  const CELLS = 7;
  const cx: number[] = [];
  const cy: number[] = [];
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) (cx.push(i + 0.15 + 0.7 * hash(i, j, 11)), cy.push(j + 0.15 + 0.7 * hash(i, j, 23)));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const r = 0.5 * smooth(u, v, 4, 4, 1) + 0.28 * smooth(u, v, 8, 8, 2) + 0.15 * smooth(u, v, 16, 16, 3) + 0.07 * smooth(u, v, 32, 32, 4);
      const g = 0.6 * smooth(u, v, 64, 3, 5) + 0.4 * smooth(u, v, 128, 6, 6);
      // the cracks: how much farther the second nearest splinter's heart is than the nearest
      const gx = u * CELLS + (r - 0.5) * 0.5;
      const gy = v * CELLS + (smooth(u, v, 8, 8, 9) - 0.5) * 0.5;
      let d1 = 9;
      let d2 = 9;
      const bx = Math.floor(gx);
      const by = Math.floor(gy);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const ci = (((bx + i) % CELLS) + CELLS) % CELLS;
          const cj = (((by + j) % CELLS) + CELLS) % CELLS;
          const k = cj * CELLS + ci;
          const dx = cx[k] - ci + bx + i - gx;
          const dy = cy[k] - cj + by + j - gy;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) ((d2 = d1), (d1 = d));
          else if (d < d2) d2 = d;
        }
      const n = (y * size + x) * 4;
      data[n] = 255 * r;
      data[n + 1] = 255 * g;
      data[n + 2] = 255 * Math.min(1, (d2 - d1) * 1.6);
      data[n + 3] = 255 * hash(x, y, 7);
    }
  }
  return data;
}

export function noiseTexture(THREE: Three, size = 256): THREE_NS.DataTexture {
  const t = new THREE.DataTexture(noiseData(size), size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** What every patched shader has: the uniforms, the front of the change, and the grain. */
export const WOOD_GLSL = /* glsl */ `
uniform sampler2D uNoise;
uniform float uWood;
uniform float uThaw;
uniform float uFlare;
uniform float uBeat;
uniform float uPulse;
uniform float uPower;
uniform float uCold;

// how much of a point (on the ground plan) is wood: 0 none, 1 all of it; y: how near the moving edge it is
vec2 fzFront(vec3 w) {
  float n = texture2D(uNoise, w.xz * 0.13 + w.y * 0.09).r - 0.5;
  float d = length(w.xz) + n * 1.9 + w.y * 0.12;
  float on = 1.0 - smoothstep(uWood - 0.35, uWood, d);
  float off = 1.0 - smoothstep(uThaw - 0.35, uThaw, d);
  float a = (uWood - d) * 3.4;
  float b = (uThaw - d) * 3.4;
  // a thin ember line, with a little glow behind it
  float edge = exp(-a * a * 2.0) + 0.22 * exp(-max(a, 0.0)) * step(0.0, a) + exp(-b * b * 2.0);
  return vec2(on * (1.0 - off), edge * uFlare);
}

// a block of wood: p is the point inside it (y up the trunk), s its own number.
// x: how dark (0 the pale spring wood, 1 the dark line of a ring), y: height for the relief
vec2 fzGrain(vec3 p, float s) {
  float slow = texture2D(uNoise, vec2(p.x * 0.23 + p.z * 0.19 + s * 3.7, p.y * 0.21 + s * 1.3)).r - 0.5;
  // the heart of the log is behind the face and leans, so the rings make long arches down the front
  vec2 c = vec2(0.16 * sin(s * 40.0), -0.62 + 0.12 * cos(s * 23.0));
  float r = length(p.xz - c + vec2(0.05, 0.34) * p.y) * 7.6 + slow * 2.3;
  float ring = fract(r);
  float late = 0.16 * smoothstep(0.1, 0.8, ring) * (1.0 - smoothstep(0.93, 1.0, ring)) + 0.84 * smoothstep(0.70, 0.90, ring) * (1.0 - smoothstep(0.91, 1.0, ring));
  float fibre = texture2D(uNoise, vec2((p.x + p.z * 0.83) * 1.7 + s, p.y * 0.32 + s * 2.0)).g;
  float dark = late * 0.86 + (0.55 - fibre) * 0.62 + slow * 0.22;
  return vec2(clamp(dark, 0.0, 1.0), -late * 0.16 + fibre * 0.6);
}

vec3 fzWoodColor(float dark, float s) {
  vec3 pale = vec3(0.80, 0.50, 0.235);
  vec3 deep = vec3(0.33, 0.145, 0.045);
  vec3 c = mix(pale, deep, dark * 0.92);
  // no two pieces come from the same tree
  return c * (0.9 + 0.22 * fract(s * 7.13)) * mix(vec3(1.0), vec3(1.06, 0.97, 0.86), fract(s * 3.71));
}

// relief from a height that isn't in a texture (as three's own bump maps do it)
vec3 fzRelief(vec3 pos, vec3 n, float h, float amount) {
  vec3 dx = dFdx(pos);
  vec3 dy = dFdy(pos);
  vec3 r1 = cross(dy, n);
  vec3 r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * amount;
  return normalize(abs(det) * n - g);
}
`;
