// The real world as a globe set into the middle of a phone's 3D board, where its flat map is: NASA's
// day and night pictures (the big screen's globe's), its night side where it really is night now, a dot
// for each city in its region's colour. Most of it is under the board, the board's round hole its
// horizon, as a desk globe sits in its ring; it rises out of the board once its pictures are in. It
// rolls to bring the city of the team on turn round toward the viewer (for the view the table rests at
// that turn, so a table turned by two fingers turns it too), and when a team flies to another region an
// airliner flies the great circle a little above it, its trail in the team's colour, the world turning
// under it so the airliner keeps flying away up the screen.
import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TubeGeometry,
  Vector3,
  type Material,
} from "three";
import { subsolar } from "../globe/sun";
import { airliner } from "./landmarks";

const RAD = Math.PI / 180;
/** The globe's horizon on the board: inside where the tokens stand (art/RoundBoard.tsx `slots`: from
 * RT, 294, in toward the middle a row at a time, the third row of six at 191). */
const HOLE = 180;
/** How far under the board its middle is: the dome above it a little higher than a traveler. */
const SINK = 36;
/** Its radius (board units): its horizon is the hole's edge. */
export const GLOBE_R = Math.hypot(HOLE, SINK);
/** How long it takes to come up out of the board (ms). */
const RISE_MS = 1500;
/** A plane between two cities been to: how long it flies, and the wait before the next (ms; at random
 * between the two), as on the flat map (art/MapLife.tsx FLY, GAP). */
const AMBIENT = { fly: 7600, gap: [5000, 11000] as [number, number] };
/** How quickly it turns toward where it's going (s): at rest, and following a flight. */
const SETTLE = { rest: 0.45, fly: 0.16 };
/** The clouds over it: how far off the ground they float (of its radius), how long they take to drift
 * once round the world (s), how long they take to gather once they're drawn (s), and their picture's
 * size (a light phone's is half). */
const CLOUDS = { high: 1.013, round: 520, gather: 2.5, size: [512, 256] as [number, number] };

export interface GlobeOptions {
  /** The day and night pictures, of the whole world (art/satellite.ts MAP_FILES.globe). */
  day: string;
  night: string;
  /** City id → [lat, lon], and the colour of its dot (its region's). */
  cities: Record<string, [number, number]>;
  dots: Record<string, string>;
  /** The paper edge round each dot, and the brass of the ring it sits in. */
  paper: string;
  ring: string;
  /** The time its sun is at (art/satellite.ts sunNow: a test can fix it), and dusk: the sun's height
   * (its sine) at which night has fallen and at which it's full day (DUSK). */
  sunAt: () => number;
  dusk: [number, number];
  /** How long a flight takes (ms: art/RouteMap.tsx FLY_MS), its trail in the team's colour. */
  flyMs: number;
  /** A light phone: the pictures at half their size. */
  light?: boolean;
  /** It starts to come up out of the board: the page puts its flat map away. */
  onUp(): void;
}

export interface GlobeIn {
  /** The city of the team on turn (null: it isn't on a city). */
  focus: string | null;
  /** The latest flight: from where to where (city ids), changing `key` for each, the team (its colour:
   * `kind`), and when it takes off (performance.now ms; none, at once). */
  flight: { from: string; to: string; key: string | number; kind: number; at?: number } | null;
  /** Where the table rests this turn (degrees) and how far it leans back: the view the globe faces. */
  rest: number;
  /** The cities with buildings on the ring (their windows lit at night, a hotel's brighter), and the
   * cities the teams have been to (between turns a little airliner flies between two of them): as on
   * the flat map (art/MapLife.tsx). */
  glows?: { city: string; hotel: boolean }[];
  visited?: string[];
  lean: number;
}

/** A point on the globe (lat, lon in degrees) as a unit vector of its own frame: lon 0 toward +z, north +y. */
const toVec = (lat: number, lon: number) =>
  new Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));

/** Along the great circle from a to b (unit vectors), t from 0 to 1. */
function slerpUnit(a: Vector3, b: Vector3, t: number, out = new Vector3()) {
  const w = a.angleTo(b);
  const s = Math.sin(w);
  if (s < 1e-6) return out.copy(a);
  return out
    .copy(a)
    .multiplyScalar(Math.sin((1 - t) * w) / s)
    .addScaledVector(b, Math.sin(t * w) / s);
}

/** The direction along the surface at p (unit) toward q: the great circle's heading. */
const heading = (p: Vector3, q: Vector3) => q.clone().addScaledVector(p, -q.dot(p)).normalize();

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const SHADER = {
  vertex: `varying vec2 vUv;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vLocal = position;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragment: (dusk: [number, number]) => `uniform sampler2D day;
uniform sampler2D night;
uniform vec3 sun;
uniform vec3 light;
varying vec2 vUv;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormal);
  vec3 l = normalize(light);
  vec3 v = normalize(cameraPosition - vWorld);
  float lit = max(dot(n, l), 0.0);
  // (day where the sun is up now, the lights after dark, a warm dusk between)
  float d = smoothstep(${dusk[0].toFixed(3)}, ${dusk[1].toFixed(3)}, dot(normalize(vLocal), sun));
  vec3 dayC = texture2D(day, vUv).rgb;
  vec3 nightC = texture2D(night, vUv).rgb;
  vec3 col = mix(nightC * 1.35 + dayC * 0.05, dayC * (0.5 + 0.85 * lit), d);
  col += vec3(0.3, 0.11, 0.025) * d * (1.0 - d) * 0.6;
  // (the sea catches the lamp, by day)
  float sea = smoothstep(0.02, 0.16, dayC.b - max(dayC.r, dayC.g));
  vec3 h = normalize(l + v);
  col += vec3(1.0, 0.94, 0.82) * pow(max(dot(n, h), 0.0), 70.0) * sea * d * 0.7;
  // (the air glowing at the rim)
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);
  col += vec3(0.24, 0.5, 1.0) * rim * (0.18 + 0.5 * d);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};

/** Noise in space: a number from 0 to 1 at every point, the same each time, changing smoothly. */
function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const h = (a: number, b: number, c: number) => {
    let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1103515245);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const x00 = h(xi, yi, zi) + (h(xi + 1, yi, zi) - h(xi, yi, zi)) * u;
  const x10 = h(xi, yi + 1, zi) + (h(xi + 1, yi + 1, zi) - h(xi, yi + 1, zi)) * u;
  const x01 = h(xi, yi, zi + 1) + (h(xi + 1, yi, zi + 1) - h(xi, yi, zi + 1)) * u;
  const x11 = h(xi, yi + 1, zi + 1) + (h(xi + 1, yi + 1, zi + 1) - h(xi, yi + 1, zi + 1)) * u;
  const y0 = x00 + (x10 - x00) * v;
  const y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}

/** How much cloud there is over a point of the world (a unit vector), 0 to 1: banks and wisps of soft
 * noise worked out on the sphere itself (no seam, no pinch at the poles), more of it along the
 * equator and the temperate belts than over the deserts between and the poles. */
export function cloudAt(x: number, y: number, z: number): number {
  // (pushed about a little first, so the banks trail off in wisps)
  const wx = x + 0.28 * (noise3(x * 3.1 + 7, y * 3.1, z * 3.1) - 0.5);
  const wy = y + 0.2 * (noise3(x * 3.1, y * 3.1 + 13, z * 3.1) - 0.5);
  const wz = z + 0.28 * (noise3(x * 3.1, y * 3.1, z * 3.1 + 29) - 0.5);
  let n = 0;
  let amp = 0.5;
  let f = 2.3;
  for (let o = 0; o < 5; o++) {
    n += amp * noise3(wx * f + 11.3, wy * f * 1.5 + 5.1, wz * f + 3.7);
    f *= 2.07;
    amp *= 0.52;
  }
  const lat = Math.asin(Math.max(-1, Math.min(1, y)));
  const belt = 1 + 0.15 * Math.cos(6 * lat);
  const c = (n * belt - 0.52) / 0.24;
  return c <= 0 ? 0 : c >= 1 ? 1 : c * c * (3 - 2 * c);
}

/** The clouds' picture (the whole world, as the day's and night's pictures are laid out), drawn a few
 * rows at a time so no frame waits for it; `done` once it's whole. */
function drawClouds(w: number, h: number, done: (cv: HTMLCanvasElement) => void) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  if (!g) return;
  const img = g.createImageData(w, h);
  let row = 0;
  const some = () => {
    const till = Math.min(h, row + 12);
    for (; row < till; row++) {
      const lat = (0.5 - (row + 0.5) / h) * Math.PI;
      const cl = Math.cos(lat);
      const sl = Math.sin(lat);
      for (let i = 0; i < w; i++) {
        // (as toVec: lon 0 toward +z; the picture starts at lon -180)
        const lon = ((i + 0.5) / w) * Math.PI * 2 - Math.PI;
        const c = Math.round(255 * cloudAt(cl * Math.sin(lon), sl, cl * Math.cos(lon)));
        const k = (row * w + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = c;
        img.data[k + 3] = 255;
      }
    }
    if (row < h) setTimeout(some, 0);
    else {
      g.putImageData(img, 0, 0);
      done(cv);
    }
  };
  setTimeout(some, 0);
}

const CLOUD_SHADER = {
  vertex: `varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragment: (dusk: [number, number]) => `uniform sampler2D map;
uniform vec3 sunW;
uniform vec3 light;
uniform float show;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  float c = texture2D(map, vUv).r;
  vec3 n = normalize(vNormal);
  float lit = max(dot(n, normalize(light)), 0.0);
  // (white in the day's light, as the ground under them is lit; after dark a thin veil over the lights)
  float d = smoothstep(${dusk[0].toFixed(3)}, ${dusk[1].toFixed(3)}, dot(n, sunW));
  vec3 col = mix(vec3(0.03, 0.04, 0.08), vec3(0.6 + 0.5 * lit), d);
  float a = c * show * mix(0.3, 0.86, d);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`,
};

/** Load a picture as a texture (halved for a light phone). */
function loadTexture(url: string, half: boolean, anisotropy: number): Promise<Texture> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.onload = () => {
      let src: TexImageSource = img;
      if (half) {
        const c = document.createElement("canvas");
        c.width = Math.max(1, img.naturalWidth >> 1);
        c.height = Math.max(1, img.naturalHeight >> 1);
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        src = c;
      }
      const t = new Texture(src as HTMLImageElement);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = Math.min(4, anisotropy);
      t.needsUpdate = true;
      resolve(t);
    };
    img.onerror = () => reject(new Error(`${url} did not load`));
    img.src = url;
  });
}

/**
 * The globe's turn that puts the point p (a unit vector of its own frame) toward the viewer, its `north`
 * (a direction along the surface there) up the screen, for the table resting at `rest` degrees and
 * leaning back `lean` degrees (the world's frame is the board's: x across, y up, z toward the viewer at
 * rest 0). The point sits between facing the viewer and the top, in the middle of the dome as it shows.
 */
export function turnToward(p: Vector3, north: Vector3, rest: number, lean: number): Quaternion {
  const a = rest * RAD;
  const t = lean * RAD;
  // (from the middle toward the viewer, and up the screen there)
  const toward = new Vector3(Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t));
  const f = toward.clone().lerp(new Vector3(0, 1, 0), 0.4).normalize();
  const camUp = new Vector3(-Math.sin(a) * Math.cos(t), Math.sin(t), -Math.cos(a) * Math.cos(t));
  const u = camUp.addScaledVector(f, -camUp.dot(f)).normalize();
  const local = new Matrix4().makeBasis(p, north, new Vector3().crossVectors(p, north));
  const world = new Matrix4().makeBasis(f, u, new Vector3().crossVectors(f, u));
  return new Quaternion().setFromRotationMatrix(world.multiply(local.transpose()));
}

/** The horizon ring's face: pale, its degrees cut in dark (a picture over the ring's flat face: `inner`,
 * the hole's edge as a share of the ring's outer one). */
function degrees(inner: number): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  const R = 512;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "rgba(24, 16, 6, 0.9)";
  g.lineCap = "round";
  const r0 = inner * R;
  for (let d = 0; d < 360; d += 5) {
    const a = d * RAD;
    const long = d % 30 === 0;
    const mid = d % 10 === 0;
    const from = long ? r0 + 4 : mid ? r0 + (R - r0) * 0.38 : r0 + (R - r0) * 0.62;
    g.lineWidth = long ? 3.2 : 2;
    g.beginPath();
    g.moveTo(R + Math.cos(a) * from, R + Math.sin(a) * from);
    g.lineTo(R + Math.cos(a) * (R - 5), R + Math.sin(a) * (R - 5));
    g.stroke();
  }
  // (a fine line along each edge)
  g.lineWidth = 2;
  for (const r of [r0 + 3, R - 4]) {
    g.beginPath();
    g.arc(R, R, r, 0, Math.PI * 2);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A soft light fading out from the ring onto the table (`inner`: where the ring ends, as a share). */
function earthshine(inner: number): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(256, 256, inner * 256, 256, 256, 256);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(255, 255, 255, 0.35)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  return new CanvasTexture(c);
}

export class Globe {
  /** In the board's frame: stands at its middle. */
  root = new Group();
  /** The world and everything on it, turning together. */
  private world = new Group();
  private mat: ShaderMaterial;
  private up = 0;
  private upAt = 0;
  private target = new Quaternion();
  private aimed = false;
  private focus: string | null = null;
  private seenFlight: string | number | null | undefined = undefined;
  private flight: { a: Vector3; b: Vector3; start: number; pts: Vector3[]; trail: Mesh; tm: MeshBasicMaterial; to: string } | null = null;
  private plane: Group;
  private halo: Mesh;
  private haloAt = 0;
  private sunWas = -1;
  private flights = 0;
  private glows: InstancedMesh;
  private glowKey = "";
  /** The plane flying between two cities been to, between turns (art/MapLife.tsx: one at a time). */
  private ambient: { a: Vector3; b: Vector3; start: number; pts: Vector3[]; trail: Mesh; tm: MeshBasicMaterial; plane: Group } | null = null;
  private ambientNext = 0;
  private ambients = 0;
  /** From its middle toward the viewer, as the table rests this turn (world). */
  private facing = new Vector3(0, 1, 0);
  private o: GlobeOptions;

  private teams: string[];
  /** The clouds: their shell (it drifts round the world), its material, and since when they've been
   * drawn (ms; 0: not yet). */
  private clouds: Mesh;
  private cloudMat: ShaderMaterial;
  private cloudsAt = 0;
  private sunW = new Vector3();

  /** `teams`: the teams' colours, by kind (a flight's trail). `prime`: told of each picture as it
   * arrives (the layer sends it to the graphics card then, not with the globe's first frame). */
  constructor(o: GlobeOptions, teams: string[], anisotropy: number, prime?: (t: Texture) => void) {
    this.o = o;
    this.teams = teams;
    this.root.visible = false;
    this.root.add(this.world);
    const geo = new SphereGeometry(GLOBE_R, 96, 64);
    // (its picture starts at lon -180 on the -x side: turned so lon 0 faces +z, like toVec)
    geo.rotateY(-Math.PI / 2);
    const blank = new Texture();
    this.mat = new ShaderMaterial({
      uniforms: {
        day: { value: blank },
        night: { value: blank },
        sun: { value: new Vector3(0, 0, 1) },
        light: { value: new Vector3(0, 1, 0) },
      },
      vertexShader: SHADER.vertex,
      fragmentShader: SHADER.fragment(o.dusk),
    });
    // (no shadow of its own: low and lit from high up, it would fall on its own ring and the dark round it)
    const earth = new Mesh(geo, this.mat as Material);
    this.world.add(earth);
    // Clouds over it, drifting slowly round: drawn in code once the globe is up (below), gathering in.
    const shell = new SphereGeometry(GLOBE_R * CLOUDS.high, 64, 40);
    shell.rotateY(-Math.PI / 2);
    this.cloudMat = new ShaderMaterial({
      uniforms: { map: { value: blank }, sunW: { value: this.sunW }, light: { value: new Vector3(0, 1, 0) }, show: { value: 0 } },
      vertexShader: CLOUD_SHADER.vertex,
      fragmentShader: CLOUD_SHADER.fragment(o.dusk),
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
    this.clouds = new Mesh(shell, this.cloudMat as Material);
    this.clouds.visible = false;
    this.world.add(this.clouds);
    // The ring it sits in on the board, as a desk globe's horizon ring (it doesn't rise with it): brass
    // with its degrees cut in, every 10 and longer every 30, and the earth's own blue light on the table
    // round it.
    const OUT = HOLE + 16;
    const ring = new Mesh(
      new RingGeometry(HOLE - 1.5, OUT, 192),
      new MeshStandardMaterial({ color: o.ring, map: degrees((HOLE - 1.5) / OUT), metalness: 0.7, roughness: 0.38 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;
    ring.receiveShadow = true;
    const glow = new Mesh(
      new RingGeometry(OUT, OUT + 60, 192),
      new MeshBasicMaterial({ map: earthshine(OUT / (OUT + 60)), color: "#5b8dff", transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.4;
    this.root.add(ring, glow);

    // The cities: a dot in its region's colour with a paper edge, lying on the surface.
    const ids = Object.keys(o.cities);
    // (pulled toward the viewer in the depth test, so they never flicker into the surface)
    const onTop = { toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
    const edge = new InstancedMesh(new CircleGeometry(8.6, 24), new MeshBasicMaterial({ color: o.paper, ...onTop }), ids.length);
    const fill = new InstancedMesh(new CircleGeometry(6, 24), new MeshBasicMaterial(onTop), ids.length);
    const put = new Object3D();
    const z = new Vector3(0, 0, 1);
    ids.forEach((id, i) => {
      const p = toVec(...o.cities[id]);
      put.quaternion.setFromUnitVectors(z, p);
      put.position.copy(p).multiplyScalar(GLOBE_R + 0.9);
      put.updateMatrix();
      edge.setMatrixAt(i, put.matrix);
      put.position.copy(p).multiplyScalar(GLOBE_R + 1.4);
      put.updateMatrix();
      fill.setMatrixAt(i, put.matrix);
      fill.setColorAt(i, new Color(o.dots[id] ?? o.paper));
    });
    this.world.add(edge, fill);

    // The city of the team on turn: a ring of light round its dot, that pulses as it comes round.
    this.halo = new Mesh(
      new RingGeometry(11, 14.5, 48),
      new MeshBasicMaterial({ color: "#fff1cf", transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide, toneMapped: false, blending: AdditiveBlending }),
    );
    this.halo.visible = false;
    this.world.add(this.halo);

    this.plane = airliner(true);
    this.plane.scale.setScalar(2.3);
    this.plane.visible = false;
    this.plane.traverse((m) => {
      if ((m as Mesh).isMesh) m.castShadow = true;
    });
    this.world.add(this.plane);

    // The cities with buildings: a warm glow round the dot, a hotel's bigger (art/MapLife.tsx).
    this.glows = new InstancedMesh(
      new CircleGeometry(1, 32),
      new MeshBasicMaterial({ map: earthshine(0.18), color: "#ffc86b", transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, blending: AdditiveBlending }),
      ids.length,
    );
    this.glows.count = 0;
    this.world.add(this.glows);

    const primed = (t: Texture) => {
      prime?.(t);
      return t;
    };
    Promise.all([loadTexture(o.day, !!o.light, anisotropy).then(primed), loadTexture(o.night, !!o.light, anisotropy).then(primed)])
      .then(([day, night]) => {
        this.mat.uniforms.day.value = day;
        this.mat.uniforms.night.value = night;
        this.up = 1;
        drawClouds(CLOUDS.size[0] >> (o.light ? 1 : 0), CLOUDS.size[1] >> (o.light ? 1 : 0), (cv) => {
          const t = new CanvasTexture(cv);
          t.anisotropy = Math.min(4, anisotropy);
          prime?.(t);
          this.cloudMat.uniforms.map.value = t;
          this.clouds.visible = true;
          this.cloudsAt = -1;
        });
      })
      .catch(() => {
        // (no pictures, no globe: the flat map stays)
      });
  }

  private aim(p: Vector3, north: Vector3, rest: number, lean: number) {
    return turnToward(p, north, rest, lean);
  }

  /** North along the surface at p (or, at a pole, any way). */
  private north(p: Vector3) {
    const n = new Vector3(0, 1, 0).addScaledVector(p, -p.y);
    return n.lengthSq() < 1e-6 ? new Vector3(0, 0, -1) : n.normalize();
  }

  private setFlight(f: NonNullable<GlobeIn["flight"]>, now: number) {
    const ca = this.o.cities[f.from];
    const cb = this.o.cities[f.to];
    if (!ca || !cb) return;
    const a = toVec(...ca);
    const b = toVec(...cb);
    const angle = a.angleTo(b);
    // (the arc a little off the ground at its ends, higher in the middle the longer it is)
    const lift = 8 + 42 * (angle / Math.PI);
    const pts: Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const t = i / 96;
      pts.push(slerpUnit(a, b, t).multiplyScalar(GLOBE_R + 4 + lift * Math.sin(Math.PI * t)));
    }
    this.dropFlight();
    const tm = new MeshBasicMaterial({ color: this.teams[f.kind] ?? this.o.paper, transparent: true, opacity: 1, toneMapped: false });
    const trail = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 96, 2.4, 6, false), tm);
    trail.geometry.setDrawRange(0, 0);
    this.world.add(trail);
    this.flight = { a, b, start: f.at ?? now, pts, trail, tm, to: f.to };
    this.flights++;
  }

  private dropFlight() {
    if (!this.flight) return;
    this.world.remove(this.flight.trail);
    this.flight.trail.geometry.dispose();
    this.flight.tm.dispose();
    this.flight = null;
  }

  /** A frame: where it should face, its flight, its sun. True while anything on it moves. */
  update(g: GlobeIn, now: number, dt: number, light: Vector3): boolean {
    let busy = false;
    if (this.up === 1) {
      this.up = 2;
      this.upAt = now;
      this.root.visible = true;
      this.o.onUp();
    }
    if (this.up < 2) return false;
    // Up out of the board.
    const rise = Math.min(1, (now - this.upAt) / RISE_MS);
    const k = 1 - Math.pow(1 - rise, 3);
    this.world.position.y = -SINK - (GLOBE_R + 4 - SINK) * (1 - k);
    if (rise < 1) busy = true;

    // The sun where it is now (worked out again each half minute).
    const sunAt = this.o.sunAt();
    if (Math.abs(sunAt - this.sunWas) > 30_000) {
      this.sunWas = sunAt;
      const s = subsolar(sunAt);
      this.mat.uniforms.sun.value.copy(toVec(s.lat, s.lon));
    }
    this.mat.uniforms.light.value.copy(light);
    // The clouds: gathering once they're drawn, drifting round the world, lit as the ground is (their
    // day and night are the world's, wherever the globe has turned).
    if (this.cloudsAt) {
      if (this.cloudsAt < 0) this.cloudsAt = now;
      const gathered = Math.min(1, (now - this.cloudsAt) / (CLOUDS.gather * 1000));
      this.cloudMat.uniforms.show.value = gathered * gathered * (3 - 2 * gathered);
      if (gathered < 1) busy = true;
      this.clouds.rotation.y += (dt * Math.PI * 2) / CLOUDS.round;
      this.cloudMat.uniforms.light.value.copy(light);
      this.sunW.copy(this.mat.uniforms.sun.value).applyQuaternion(this.world.quaternion);
    }

    // A new flight (not the one there when it came up: an old one is only drawn).
    const f = g.flight;
    const key = f ? f.key : null;
    if (key !== this.seenFlight) {
      const first = this.seenFlight === undefined;
      this.seenFlight = key;
      if (f) {
        this.setFlight(f, now);
        if (first && this.flight) this.flight.start = -Infinity;
      } else this.dropFlight();
    }

    // Where it faces: the city the flight leaves before it takes off, the airliner as it flies (the
    // world turning under it), else the team on turn's city.
    let settle = SETTLE.rest;
    const fl = this.flight;
    const p = fl ? (now - fl.start) / this.o.flyMs : 2;
    if (fl && p < 1.25) {
      busy = true;
      const e = ease(Math.max(0, Math.min(1, p)));
      const at = slerpUnit(fl.a, fl.b, e);
      const to = e < 0.999 ? heading(at, fl.b) : heading(fl.b, fl.a).negate();
      this.target.copy(this.aim(at, to, g.rest, g.lean));
      settle = p < 0 ? SETTLE.rest : SETTLE.fly;
      // the airliner on the arc, nose along it, its trail behind it
      const n = fl.pts.length - 1;
      const i = Math.min(n - 1, Math.floor(e * n));
      const pos = fl.pts[i].clone().lerp(fl.pts[i + 1], e * n - i);
      const fwd = fl.pts[Math.min(n, i + 2)].clone().sub(fl.pts[Math.max(0, i - 1)]).normalize();
      const upv = pos.clone().normalize();
      upv.addScaledVector(fwd, -upv.dot(fwd)).normalize();
      this.plane.position.copy(pos);
      this.plane.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(fwd, upv, new Vector3().crossVectors(fwd, upv)));
      this.plane.visible = p >= 0 && p < 1;
      fl.trail.geometry.setDrawRange(0, p <= 0 ? 0 : Math.ceil(e * n) * 6 * 6);
      fl.tm.opacity = p < 1 ? 1 : 1 - 0.55 * Math.min(1, (p - 1) / 0.25);
    } else {
      this.plane.visible = false;
      if (fl) {
        // (the route stays drawn, faint, till the next one)
        fl.trail.geometry.setDrawRange(0, Infinity);
        fl.tm.opacity = 0.45;
      }
      const city = g.focus && this.o.cities[g.focus] ? g.focus : (fl?.to ?? this.focus);
      // (before anyone is on a city, the middle of the world's land: Europe, Africa and Asia round it)
      const c = city ? toVec(...this.o.cities[city]) : toVec(28, 45);
      this.target.copy(this.aim(c, this.north(c), g.rest, g.lean));
      if (city) {
        if (city !== this.focus) {
          this.focus = city;
          this.haloAt = now;
          // the ring of light round its dot
          this.halo.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), c);
          this.halo.position.copy(c).multiplyScalar(GLOBE_R + 2);
          this.halo.visible = true;
        }
      }
    }
    if (!this.aimed) {
      // (coming up, it turns the last of the way round, as if it had been spinning)
      this.aimed = true;
      this.world.quaternion.copy(this.target).premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -70 * RAD));
    }
    this.world.quaternion.slerp(this.target, 1 - Math.exp(-dt / settle));
    if (this.world.quaternion.angleTo(this.target) > 0.002) busy = true;

    const ra = g.rest * RAD;
    const rt = g.lean * RAD;
    this.facing.set(Math.sin(ra) * Math.sin(rt), Math.cos(rt), Math.cos(ra) * Math.sin(rt));
    this.updateGlows(g.glows ?? []);
    this.updateAmbient(g.visited ?? [], now, fl && p < 1.25);

    // The ring of light pulses twice as the city comes round, then stays.
    const h = (now - this.haloAt) / 1000;
    if (this.halo.visible && h < 1.6) {
      busy = true;
      const w = (h % 0.8) / 0.8;
      this.halo.scale.setScalar(1 + 0.9 * w);
      (this.halo.material as MeshBasicMaterial).opacity = 0.85 * (1 - w);
    } else {
      this.halo.scale.setScalar(1);
      (this.halo.material as MeshBasicMaterial).opacity = 0.75;
    }
    return busy;
  }

  /** The cities with buildings, glowing (laid out again only when they change). */
  private updateGlows(glows: { city: string; hotel: boolean }[]) {
    const key = glows.map((x) => `${x.city}${x.hotel ? "+" : ""}`).join(",");
    if (key === this.glowKey) return;
    this.glowKey = key;
    const put = new Object3D();
    const z = new Vector3(0, 0, 1);
    let n = 0;
    for (const x of glows) {
      const c = this.o.cities[x.city];
      if (!c) continue;
      const p = toVec(...c);
      put.quaternion.setFromUnitVectors(z, p);
      put.position.copy(p).multiplyScalar(GLOBE_R + 0.6);
      put.scale.setScalar(x.hotel ? 24 : 17);
      put.updateMatrix();
      this.glows.setMatrixAt(n++, put.matrix);
    }
    this.glows.count = n;
    this.glows.instanceMatrix.needsUpdate = true;
  }

  /** Between turns, now and then, a little airliner between two cities been to, the long way round
   * (its contrail fading behind it); only the side of the world facing the viewer, never during a
   * team's own flight, one at a time (art/MapLife.tsx's pace). */
  private updateAmbient(visited: string[], now: number, flying: boolean | null) {
    const am = this.ambient;
    if (am) {
      const p = (now - am.start) / AMBIENT.fly;
      if (p >= 1 || flying) {
        this.world.remove(am.trail, am.plane);
        am.trail.geometry.dispose();
        am.tm.dispose();
        this.ambient = null;
        this.ambientNext = now + AMBIENT.gap[0] + Math.random() * (AMBIENT.gap[1] - AMBIENT.gap[0]);
        return;
      }
      const n = am.pts.length - 1;
      const e = p;
      const i = Math.min(n - 1, Math.floor(e * n));
      const pos = am.pts[i].clone().lerp(am.pts[i + 1], e * n - i);
      const fwd = am.pts[Math.min(n, i + 2)].clone().sub(am.pts[Math.max(0, i - 1)]).normalize();
      const up = pos.clone().normalize();
      up.addScaledVector(fwd, -up.dot(fwd)).normalize();
      am.plane.position.copy(pos);
      am.plane.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(fwd, up, new Vector3().crossVectors(fwd, up)));
      // (its contrail: the last part of the way behind it, fading at both ends of the flight)
      const tail = Math.max(0, Math.floor((e - 0.35) * n));
      am.trail.geometry.setDrawRange(tail * 4 * 6, Math.max(0, Math.ceil(e * n) - tail) * 4 * 6);
      am.tm.opacity = 0.5 * Math.min(1, p / 0.12, (1 - p) / 0.15);
      return;
    }
    if (flying || visited.length < 2 || now < this.ambientNext) return;
    if (!this.ambientNext) {
      this.ambientNext = now + AMBIENT.gap[0];
      return;
    }
    // two cities been to, both on the side facing the viewer, not too near each other
    const q = this.world.quaternion;
    const toward = this.facing;
    const seen = visited
      .filter((c) => this.o.cities[c])
      .map((c) => ({ c, v: toVec(...this.o.cities[c]) }))
      .filter((x) => x.v.clone().applyQuaternion(q).dot(toward) > 0.25);
    const pairs: [Vector3, Vector3][] = [];
    for (const x of seen) for (const y of seen) if (x.c < y.c && x.v.angleTo(y.v) > 0.35) pairs.push([x.v, y.v]);
    if (!pairs.length) {
      this.ambientNext = now + AMBIENT.gap[0];
      return;
    }
    const [a0, b0] = pairs[Math.floor(Math.random() * pairs.length)];
    const [a, b] = Math.random() < 0.5 ? [a0, b0] : [b0, a0];
    const angle = a.angleTo(b);
    const lift = 5 + 26 * (angle / Math.PI);
    const pts: Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      pts.push(slerpUnit(a, b, t).multiplyScalar(GLOBE_R + 3 + lift * Math.sin(Math.PI * t)));
    }
    const tm = new MeshBasicMaterial({ color: "#f4f1ea", transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const trail = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 64, 0.9, 4, false), tm);
    trail.geometry.setDrawRange(0, 0);
    const plane = airliner(true);
    plane.scale.setScalar(1.25);
    this.world.add(trail, plane);
    this.ambient = { a, b, start: now, pts, trail, tm, plane };
    this.ambients++;
  }

  /** For tests: whether it's up, the city it faces, whether a flight is flying, how many cities glow and
   * how many planes have flown between cities been to. */
  debug(now: number) {
    const fl = this.flight;
    const p = fl ? (now - fl.start) / this.o.flyMs : 2;
    return {
      up: this.up === 2,
      risen: this.world.position.y > -SINK - 1,
      facing: this.focus,
      flying: p >= 0 && p < 1,
      flights: this.flights,
      plane: this.plane.visible,
      glows: this.glows.count,
      ambients: this.ambients,
      ambient: !!this.ambient,
      // (the clouds: drawn and gathered over it, and how far round the world they've drifted, radians)
      clouds: this.clouds.visible && this.cloudMat.uniforms.show.value >= 1,
      drift: +this.clouds.rotation.y.toFixed(4),
    };
  }
}
