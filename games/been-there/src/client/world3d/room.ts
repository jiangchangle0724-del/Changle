// The room the 3D board sits in: a wooden table under it, lit through a window by a sun that goes down
// as the game goes on, then by the lamp over the table, and by the morning after; a few of a
// traveler's things on the table. The board turns on the table as a lazy Susan does: the room stays
// put on the screen, so everything here is turned with the camera's yaw each frame.
//
// The board's face is the page's own, under the canvas: the room's light reaches it as a wash drawn
// over it (the window's panes of sun, the lamp's pool, the dusk), the same wash as on the table.
import { Backdrop, ROOM } from "./backdrop";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  type DirectionalLight,
  Group,
  type HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  RingGeometry,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from "three";

const RAD = Math.PI / 180;
/** One turn of the room's day (ms): an afternoon, a sunset, a night under the lamp, a morning. A quick
 * game sees the sun go down; a long one, the morning too. */
export const DAY_MS = 24 * 60_000;

/** The room's light at a moment of its day (`p`: 0 to 1, from early afternoon round to it again). */
interface Hour {
  p: number;
  /** The sun: how high (degrees), how far round from behind the viewer to their right (degrees), its
   * colour, how strong. */
  el: number;
  az: number;
  sun: string;
  sunI: number;
  /** The air: from above and from the table below, and how strong. */
  sky: string;
  ground: string;
  hemiI: number;
  /** The lamp over the table: its pool of light (0 to 1), and how much of the scene's light it is. */
  lamp: number;
  lampKey: number;
  /** What the room does to whatever the sun and the lamp don't reach: its tint, and how much. */
  shade: string;
  shadeA: number;
  /** The far wall and the window's glow on it, as a move's camera sees them through the haze. */
  wall: string;
  glow: string;
  /** The sky in the room's far window. */
  out: string;
  exposure: number;
}

const NIGHT = { el: -20, az: 70, sun: "#8a6cff", sunI: 0, sky: "#3f4682", ground: "#15122a", hemiI: 0.5, lamp: 1, lampKey: 1, shade: "#0e0c26", shadeA: 0.44, wall: "#16143a", glow: "#2b2754", out: "#0d1433", exposure: 1 };
const DAY: Hour[] = [
  { p: 0, el: 52, az: 38, sun: "#fff3e0", sunI: 2.6, sky: "#e8eeff", ground: "#6b4a2e", hemiI: 1, lamp: 0, lampKey: 0, shade: "#1c1430", shadeA: 0, wall: "#cdb596", glow: "#fff6e2", out: "#dcecff", exposure: 1.05 },
  { p: 0.25, el: 33, az: 50, sun: "#ffe9c4", sunI: 2.7, sky: "#e6e6f6", ground: "#6b4a2e", hemiI: 0.95, lamp: 0, lampKey: 0, shade: "#1c1430", shadeA: 0.07, wall: "#c9a67f", glow: "#ffe9bd", out: "#e3ecf8", exposure: 1.05 },
  { p: 0.4, el: 15, az: 62, sun: "#ffbf78", sunI: 2.8, sky: "#f2cfa8", ground: "#5a3c26", hemiI: 0.8, lamp: 0, lampKey: 0, shade: "#2a1630", shadeA: 0.16, wall: "#b97f55", glow: "#ffb869", out: "#ffd9a8", exposure: 1 },
  { p: 0.47, el: 9, az: 68, sun: "#ff8a52", sunI: 1.5, sky: "#c9a0c8", ground: "#3d2a2c", hemiI: 0.72, lamp: 0.25, lampKey: 0, shade: "#2a1840", shadeA: 0.24, wall: "#7d5a78", glow: "#ff8f66", out: "#ff9d6b", exposure: 1 },
  { p: 0.5, el: 9, az: 70, sun: "#ff7a5a", sunI: 0, sky: "#9a88d8", ground: "#2c2038", hemiI: 0.72, lamp: 0.45, lampKey: 0, shade: "#1c1638", shadeA: 0.26, wall: "#4d3f78", glow: "#8f6fc0", out: "#a878b4", exposure: 1 },
  { p: 0.58, ...NIGHT },
  { p: 0.82, ...NIGHT },
  { p: 0.86, el: 9, az: 26, sun: "#ffb7a0", sunI: 0, sky: "#8f86c8", ground: "#2c2238", hemiI: 0.62, lamp: 0.4, lampKey: 0, shade: "#1c1638", shadeA: 0.24, wall: "#5b5082", glow: "#c79bb0", out: "#7f78b8", exposure: 1 },
  { p: 0.9, el: 10, az: 26, sun: "#ffb7a0", sunI: 1.4, sky: "#c7b8e8", ground: "#3b2c34", hemiI: 0.78, lamp: 0, lampKey: 0, shade: "#221a3a", shadeA: 0.14, wall: "#a48f9c", glow: "#ffc4ae", out: "#ffc0a6", exposure: 1 },
  { p: 0.96, el: 34, az: 30, sun: "#fff0dc", sunI: 2.4, sky: "#e8eeff", ground: "#6b4a2e", hemiI: 1, lamp: 0, lampKey: 0, shade: "#1c1430", shadeA: 0.02, wall: "#cdb596", glow: "#fff3d6", out: "#dcecff", exposure: 1.05 },
  { p: 1, el: 52, az: 38, sun: "#fff3e0", sunI: 2.6, sky: "#e8eeff", ground: "#6b4a2e", hemiI: 1, lamp: 0, lampKey: 0, shade: "#1c1430", shadeA: 0, wall: "#cdb596", glow: "#fff6e2", out: "#dcecff", exposure: 1.05 },
];
const LAMP = { color: "#ffd7a3", el: 78, az: 12, key: 2.1 };
/** The window the sun comes through, behind the viewer's right: which way it faces (degrees round, as
 * the sun's), how high its middle is over the table, half its width and height, and the bars between
 * its three panes across and two up. Its light is kept on the board, where a phone looks: low on the
 * right in the early afternoon (`hi`: board units across and toward the viewer), across the middle to
 * the left by sunset (`lo`), in longer and longer shafts as the sun comes down. */
const WINDOW = { az: 50, up: 500, w: 210, h: 300, bar: 15, hi: [170, 130], lo: [-110, -30], from: 52, to: 9 };

/** The table: its radius (a board is 500: some 1.4 m across) and how thick its top is. */
const TABLE = { r: 1180, thick: 46 };
/** The grade: how much the panes of sun glow past their edges (of their own light); how dark the
 * frame's corners go by day and after dark; how much of the low sun leaks in from the window's side. */
const GRADE = { bloom: 0.26, dark: [0.14, 0.3] as [number, number], leak: 0.13 };

/** The grade for a moment's light: how dark the frame's corners are (0 to 1), and how much of the sun
 * leaks in from the window's side (none till it's getting low, none once it has gone). */
export function gradeAt(l: { sunI: number; low: number }): { dark: number; leak: number } {
  const sunOn = Math.min(1, l.sunI / 1.4);
  return { dark: GRADE.dark[0] + (GRADE.dark[1] - GRADE.dark[0]) * (1 - sunOn), leak: GRADE.leak * sunOn * Math.min(1, Math.max(0, (l.low - 0.3) / 0.5)) };
}
/** How far in from the edge of its frame the big screen's table fades out (CSS px). */
const EDGE = 36;

const COLS = ["sun", "sky", "ground", "shade", "wall", "glow", "out"] as const;
type Col = (typeof COLS)[number];
const tint = DAY.map((h) => Object.fromEntries(COLS.map((c) => [c, new Color(h[c])])) as Record<Col, Color>);

/** What the room looks like now: for tests, and for the page (the haze a move's camera looks into). */
export interface RoomNow {
  p: number;
  sun: number;
  lamp: number;
  wall: string;
  glow: string;
  /** The picture's grade now (`gradeAt`): how dark its corners, how much sun leaks in at its side. */
  dark: number;
  leak: number;
}

/** A small deterministic run of numbers (the table's grain is the same on every phone). */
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

/** The table's wood: four planks across with their grain along them, drawn once, tiling both ways. */
function wood(): CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const r = rand(11);
  const W = S / 4;
  for (let i = 0; i < 4; i++) {
    const x0 = i * W;
    const hue = 25 + r() * 5;
    const sat = 46 + r() * 8;
    const light = 36 + r() * 6;
    g.save();
    g.beginPath();
    g.rect(x0, 0, W, S);
    g.clip();
    g.fillStyle = `hsl(${hue} ${sat}% ${light}%)`;
    g.fillRect(x0, 0, W, S);
    // (broad bands of lighter and darker wood, then the fine grain: lines that wander a little and
    // come round to where they began, so the plank tiles along its length)
    for (let k = 0; k < 9; k++) {
      const gx = x0 + r() * W;
      const w = 18 + r() * 46;
      const amp = 6 + r() * 14;
      const n = 1 + Math.floor(r() * 2);
      const ph = r() * 6.28;
      g.strokeStyle = `hsla(${hue + (r() - 0.5) * 6} ${sat}% ${light + (r() - 0.5) * 16}% / 0.28)`;
      g.lineWidth = w;
      g.beginPath();
      for (let y = 0; y <= S; y += 32) {
        const x = gx + Math.sin((y / S) * 6.283 * n + ph) * amp;
        if (y) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    for (let k = 0; k < 120; k++) {
      const gx = x0 + r() * W;
      const amp = 2 + r() * 9;
      const n = 1 + Math.floor(r() * 3);
      const ph = r() * 6.28;
      g.strokeStyle = `hsla(${hue - 5} ${sat + 6}% ${light - 9 - r() * 13}% / ${0.1 + r() * 0.22})`;
      g.lineWidth = 0.6 + r() * 1.7;
      g.beginPath();
      for (let y = 0; y <= S; y += 16) {
        const x = gx + Math.sin((y / S) * 6.283 * n + ph) * amp;
        if (y) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.restore();
    // (the seam between two planks, a line of light along its edge, and where two boards meet end to end)
    g.fillStyle = "rgba(38, 20, 9, 0.6)";
    g.fillRect(x0, 0, 2.5, S);
    g.fillStyle = "rgba(255, 232, 200, 0.12)";
    g.fillRect(x0 + 2.5, 0, 2, S);
    g.fillStyle = "rgba(38, 20, 9, 0.5)";
    g.fillRect(x0, Math.floor(r() * (S - 4)), W, 2.5);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** A picture drawn on a small canvas, for the face of something on the table. */
function drawn(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A flat thing lying on the table (a booklet, a slip of card, a pack): its top face a picture. */
function slab(w: number, d: number, h: number, top: Texture, side: string): Mesh {
  const edge = new MeshStandardMaterial({ color: side, roughness: 0.7 });
  const face = new MeshStandardMaterial({ map: top, roughness: 0.6 });
  const m = new Mesh(new BoxGeometry(w, h, d), [edge, edge, face, edge, edge, edge]);
  m.position.y = h / 2;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A traveler's things on the table, round the board where a phone's corners show the table: a
 * passport on its boarding pass, a cup of tea (the two decks of cards are cards.ts's, put among
 * them by main.ts). To the size of the board's own pieces (a traveler some 6 cm high: a unit is
 * 0.6 mm). */
function things(R: number): { all: Group; steam: Sprite[] } {
  const out = new Group();
  const gold = "#d9b86a";
  // The passport (a globe and its name in both languages, in gold on dark red) on a boarding pass.
  const pass = slab(
    150,
    210,
    9,
    drawn(300, 420, (g) => {
      g.fillStyle = "#6e1f2b";
      g.fillRect(0, 0, 300, 420);
      g.strokeStyle = gold;
      g.fillStyle = gold;
      g.lineWidth = 3;
      g.strokeRect(14, 14, 272, 392);
      g.beginPath();
      g.arc(150, 190, 62, 0, 6.283);
      g.stroke();
      for (const k of [0.38, 0.75]) {
        g.beginPath();
        g.ellipse(150, 190, 62 * k, 62, 0, 0, 6.283);
        g.stroke();
      }
      for (const dy of [-30, 0, 30]) {
        const half = Math.sqrt(62 * 62 - dy * dy);
        g.beginPath();
        g.moveTo(150 - half, 190 + dy);
        g.lineTo(150 + half, 190 + dy);
        g.stroke();
      }
      g.textAlign = "center";
      g.font = "600 34px system-ui, sans-serif";
      g.fillText("护照", 150, 84);
      g.font = "600 26px system-ui, sans-serif";
      g.fillText("PASSPORT", 150, 320);
    }),
    "#531620",
  );
  const slip = slab(
    330,
    136,
    2,
    drawn(660, 272, (g) => {
      g.fillStyle = "#f4efe2";
      g.fillRect(0, 0, 660, 272);
      g.fillStyle = "#2f4f8f";
      g.fillRect(0, 0, 660, 58);
      g.fillStyle = "#f4efe2";
      g.font = "600 30px system-ui, sans-serif";
      g.fillText("登机牌  BOARDING PASS", 24, 40);
      g.strokeStyle = "#8a8474";
      g.setLineDash([10, 9]);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(486, 58);
      g.lineTo(486, 272);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#3a3630";
      for (let i = 0; i < 4; i++) g.fillRect(24, 96 + i * 38, 180 + ((i * 97) % 190), 12);
      for (let i = 0; i < 16; i++) g.fillRect(512 + i * 8, 96, i % 3 ? 3 : 5, 140);
    }),
    "#d8d2c2",
  );
  slip.rotation.y = 0.62;
  // (up the table's left side: the near corners are the two decks', cards.ts)
  slip.position.set(-R - 96, 1, R - 150);
  pass.rotation.y = 0.3;
  pass.position.set(-R - 84, 6.5, R - 158);
  // The cup of tea on its saucer: white china, the tea dark amber in it.
  const china = new MeshStandardMaterial({ color: "#f3efe6", roughness: 0.22 });
  const cup = new Group();
  const prof = (pts: [number, number][]) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 40);
  const saucer = new Mesh(prof([[0, 0], [58, 0], [96, 9], [100, 13], [96, 14], [56, 5], [0, 5]]), china);
  const bowl = new Mesh(prof([[0, 6], [30, 6], [34, 10], [52, 62], [56, 96], [52, 97], [48, 64], [30, 14], [0, 13]]), china);
  const tea = new Mesh(new CircleGeometry(51, 40), new MeshStandardMaterial({ color: "#8a4a16", roughness: 0.08, metalness: 0.1 }));
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 84;
  const ear = new Mesh(new TorusGeometry(22, 5.5, 10, 24, Math.PI * 1.25), china);
  ear.position.set(62, 58, 0);
  ear.rotation.z = -Math.PI * 0.62;
  cup.add(saucer, bowl, tea, ear);
  cup.traverse((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  cup.rotation.y = 2.4;
  cup.position.set(-R + 28, 0, -R - 2);
  // (it's hot: three wisps of steam off it, each a soft round of white that rises, spreads and goes)
  const puff = drawn(64, 64, (g) => {
    const fog = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    fog.addColorStop(0, "rgba(255, 255, 255, 0.9)");
    fog.addColorStop(0.5, "rgba(255, 255, 255, 0.32)");
    fog.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = fog;
    g.fillRect(0, 0, 64, 64);
  });
  const steam = [0, 1, 2].map(() => {
    const wisp = new Sprite(new SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false }));
    cup.add(wisp);
    return wisp;
  });
  out.add(slip, pass, cup);
  return { all: out, steam };
}

const WASH = {
  vertex: `varying vec2 vP;
void main() {
  vP = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragment: `uniform vec3 sunDir;
uniform vec3 sunCol;
uniform vec3 lampCol;
uniform vec4 shade;
uniform vec3 wn;
uniform vec3 wr;
uniform vec3 w0;
uniform vec3 win;
uniform float planeY;
uniform float gain;
uniform float fade;
uniform vec3 frame;
uniform float gloss;
uniform vec3 eye;
uniform sampler2D mirrored;
uniform vec3 mSky;
uniform vec3 mLamp;
uniform float mTown;
uniform vec4 mWall;
uniform vec3 lampDir;
uniform float bloom;
varying vec2 vP;
void main() {
  vec3 P = vec3(vP.x, planeY, vP.y);
  // The sun through the window: back along its ray to the window's wall, and through a pane or not
  // (the edges softer the further the light has come).
  float lit = 0.0;
  float halo = 0.0;
  float toward = dot(sunDir, wn);
  if (toward > 0.05) {
    float s = dot(w0 - P, wn) / toward;
    vec3 H = P + sunDir * s;
    vec2 q = vec2(dot(H - w0, wr), H.y - w0.y);
    float soft = 10.0 + s * 0.016;
    vec2 d = abs(q) - win.xy;
    lit = 1.0 - smoothstep(-soft, soft, max(d.x, d.y));
    lit *= smoothstep(win.z - soft * 0.5, win.z + soft * 0.5, abs(abs(q.x) - win.x / 3.0));
    lit *= smoothstep(win.z - soft * 0.5, win.z + soft * 0.5, abs(q.y));
    // (and their glow: so bright a light spills past the panes' edges and over their bars, as it
    // does in an eye or a lens)
    halo = 1.0 - clamp(max(d.x, d.y) / (170.0 + s * 0.05), 0.0, 1.0);
    halo *= halo;
  }
  // The lamp's pool of light over the middle of the table.
  float pool = 1.0 - smoothstep(160.0, 1250.0, length(vP));
  pool *= pool;
  // (no panes of light once the sun is gone)
  float sunUp = clamp((sunCol.r + sunCol.g + sunCol.b) * 4.0, 0.0, 1.0);
  lit *= sunUp;
  halo *= sunUp;
  float a = shade.a * (1.0 - 0.85 * max(pool * step(0.001, lampCol.r + lampCol.g), lit));
  vec3 add = (sunCol * (lit + halo * bloom) + lampCol * pool) * gain;
  // The wood and the board's lacquer are polished: seen low across them they show the room's far
  // window and its lamps (where the eye's ray, turned up off the table, meets the wall), stronger
  // the lower the eye; and from above, a glint of the lamp over the table.
  if (gloss > 0.0) {
    vec3 V = normalize(P - eye);
    if (V.y < -0.02) {
      vec3 R = vec3(V.x, -V.y, V.z);
      float qa = dot(R.xz, R.xz);
      float qb = 2.0 * dot(P.xz, R.xz);
      float qc = dot(P.xz, P.xz) - mWall.x * mWall.x;
      float t = (-qb + sqrt(max(0.0, qb * qb - 4.0 * qa * qc))) / max(1e-5, 2.0 * qa);
      vec3 Q = P + R * t;
      float th = atan(-Q.x, Q.z);
      if (th < 0.0) th += 6.2831853;
      float u = (th - (3.14159265 - mWall.w * 0.5)) / mWall.w;
      float v = (Q.y - mWall.y) / (mWall.z - mWall.y);
      float low = 1.0 + V.y;
      if (u > 0.0 && u < 1.0 && v > 0.0) {
        vec3 l = texture2D(mirrored, vec2(u, min(v, 1.0))).rgb;
        add += (mSky * l.r + mLamp * l.g + vec3(1.0, 0.82, 0.5) * l.b * mTown) * (0.03 + 0.62 * low * low * low * low) * gloss;
      }
      add += lampCol * pow(max(0.0, dot(R, lampDir)), 48.0) * 1.1 * gloss;
    }
  }
  // (on the big screen the table ends softly into the night round it)
  float edge = 1.0 - fade * smoothstep(545.0, 700.0, length(vP));
  // (and at the edge of its frame, which is close round the board there)
  if (frame.z > 0.0) edge *= smoothstep(0.0, frame.z, min(min(gl_FragCoord.x, frame.x - gl_FragCoord.x), min(gl_FragCoord.y, frame.y - gl_FragCoord.y)));
  gl_FragColor = vec4((shade.rgb * a + add) * edge, a * edge);
}`,
};

/** The picture's grade, drawn over everything in the frame (not the big screen's, whose table ends in
 * the night round it): its corners darker (a lens's own fall-off: the eye goes to the board), and the
 * low sun's light leaking in from the window's side of the frame. */
const GRADED = {
  vertex: `void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
  fragment: `uniform vec3 frame;
uniform vec4 dark;
uniform vec3 leak;
uniform vec3 leakCol;
void main() {
  vec2 c = gl_FragCoord.xy / frame.xy * 2.0 - 1.0;
  float r = length(c) * 0.7071;
  float a = dark.a * smoothstep(0.52, 1.0, r);
  float side = clamp(dot(c, leak.xy) * 0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(dark.rgb * a + leakCol * (leak.z * side * side * side), a);
}`,
};

const DUST = {
  vertex: `attribute vec3 how;
uniform vec3 sunDir;
uniform vec3 wn;
uniform vec3 wr;
uniform vec3 w0;
uniform vec3 win;
uniform float time;
uniform float dpr;
varying float vLit;
void main() {
  // Adrift: round and about, slowly, each its own way, and rising a little till it comes round again.
  vec3 P = position;
  P.x += sin(time * 0.11 * how.y + how.x) * 26.0;
  P.z += cos(time * 0.09 * how.z + how.x * 1.7) * 26.0;
  P.y = 30.0 + mod(P.y - 30.0 + time * 2.4 * how.y, 420.0);
  // In the window's light or not: back along the sun's ray to the window's wall, through a pane or not.
  float lit = 0.0;
  float toward = dot(sunDir, wn);
  if (toward > 0.05) {
    float s = dot(w0 - P, wn) / toward;
    vec3 H = P + sunDir * s;
    vec2 q = vec2(dot(H - w0, wr), H.y - w0.y);
    vec2 d = abs(q) - win.xy;
    lit = 1.0 - smoothstep(-24.0, 24.0, max(d.x, d.y));
    lit *= smoothstep(win.z - 12.0, win.z + 12.0, abs(abs(q.x) - win.x / 3.0));
    lit *= smoothstep(win.z - 12.0, win.z + 12.0, abs(q.y));
  }
  // (and it twinkles as it turns)
  vLit = lit * (0.55 + 0.45 * sin(time * 1.3 * how.z + how.x * 3.0));
  vec4 mv = modelViewMatrix * vec4(P, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = dpr * (1.6 + 640.0 / max(60.0, -mv.z)) * how.y;
}`,
  fragment: `uniform vec3 sunCol;
varying float vLit;
void main() {
  float a = smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5)) * vLit;
  // (light added to what's behind it: nothing taken away)
  gl_FragColor = vec4(sunCol * 4.0 * a, 0.0);
}`,
};

export class Room {
  /** Turned with the camera's yaw: the room stays put on the screen. */
  root = new Group();
  private table: Mesh;
  private wash: ShaderMaterial;
  private backdrop: Backdrop | null = null;
  /** The camera, in the room's own coordinates. */
  private eye = new Vector3(0, 1000, 1000);
  private steam: Sprite[] = [];
  private dust: ShaderMaterial | null = null;
  private dpr = { value: 1 };
  /** The drawing's size in its own pixels, and how far in from its edge the big screen's table fades. */
  private frame = { value: new Vector3(1, 1, 0) };
  private soft: boolean;
  private grade: ShaderMaterial | null = null;
  private graded: Mesh | null = null;
  private toWindow = new Vector3();
  private now: RoomNow = { p: 0, sun: 0, lamp: 0, wall: "", glow: "", dark: 0, leak: 0 };
  private light = newLight();
  private lamp = new Color(LAMP.color);
  private shade = new Color();

  /**
   * `R`, `T`: the board's radius and how thick it is (the table is under it). `soft`: the big screen's,
   * whose board stands in the page with no frame round it: the table ends softly round the board, and
   * nothing lies on it.
   */
  constructor(R: number, T: number, soft: boolean) {
    this.soft = soft;
    const grain = wood();
    // (a real table in the room, round, a little over two boards across; the big screen's has no edge:
    // it ends softly round the board. The planks the same width on both.)
    const across = soft ? 5200 : TABLE.r;
    grain.repeat.set((across * 2) / 1155, (across * 2) / 1155);
    const mat = new MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.3, roughness: 0.58, metalness: 0, transparent: soft });
    if (soft)
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.frame = this.frame;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTable;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTable = position.xy;");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec3 frame;\nvarying vec2 vTable;")
          .replace(
            "#include <dithering_fragment>",
            "#include <dithering_fragment>\ngl_FragColor.a *= (1.0 - smoothstep(545.0, 700.0, length(vTable))) * smoothstep(0.0, frame.z, min(min(gl_FragCoord.x, frame.x - gl_FragCoord.x), min(gl_FragCoord.y, frame.y - gl_FragCoord.y)));",
          );
      };
    this.table = new Mesh(new CircleGeometry(across, 96), mat);
    this.table.rotation.x = -Math.PI / 2;
    this.table.position.y = -T;
    this.table.receiveShadow = true;
    this.table.renderOrder = -8;
    if (!soft) {
      // Its edge, rounded off a little, the apron under it, and the room beyond (backdrop.ts).
      const side = new MeshStandardMaterial({ color: "#6b4528", roughness: 0.62 });
      const edge = new Mesh(new CylinderGeometry(TABLE.r, TABLE.r - 14, TABLE.thick, 96, 1, true), side);
      edge.position.y = -T - TABLE.thick / 2;
      const apron = new Mesh(new CylinderGeometry(TABLE.r - 130, TABLE.r - 130, 150, 64, 1, true), new MeshStandardMaterial({ color: "#3d2616", roughness: 0.8 }));
      apron.position.y = -T - TABLE.thick - 75;
      edge.renderOrder = apron.renderOrder = -8;
      this.backdrop = new Backdrop();
      this.root.add(edge, apron, this.backdrop.root);
    }

    // The room's light as a wash: over the board's face (the page's, under the canvas) and over the
    // table round it, the same.
    const wn = new Vector3(Math.sin(WINDOW.az * RAD), 0, Math.cos(WINDOW.az * RAD));
    const shared = {
      sunDir: { value: new Vector3(0, 1, 0) },
      sunCol: { value: new Color(0, 0, 0) },
      lampCol: { value: new Color(0, 0, 0) },
      shade: { value: [0, 0, 0, 0] },
      wn: { value: wn },
      wr: { value: new Vector3(wn.z, 0, -wn.x) },
      w0: { value: new Vector3(0, WINDOW.up, 0) },
      win: { value: new Vector3(WINDOW.w, WINDOW.h, WINDOW.bar) },
      fade: { value: soft ? 1 : 0 },
      frame: this.frame,
      // (what the polish shows: the room beyond the table, backdrop.ts; none on the big screen)
      eye: { value: this.eye },
      mirrored: { value: this.backdrop?.lights ?? null },
      mSky: this.backdrop?.shown.sky ?? { value: new Color(0, 0, 0) },
      mLamp: this.backdrop?.shown.lamp ?? { value: new Color(0, 0, 0) },
      mTown: this.backdrop?.shown.town ?? { value: 0 },
      mWall: { value: new Vector4(ROOM.wall, ROOM.low, ROOM.top, ROOM.arc) },
      lampDir: { value: LAMP_DIR },
      bloom: { value: GRADE.bloom },
    };
    // (the same light on both, each at its own height; the wood takes more of it than the page's board,
    // whose names must stay easy to read)
    const washAt = (planeY: number, gain: number, gloss: number) =>
      new ShaderMaterial({
        uniforms: { ...shared, planeY: { value: planeY }, gain: { value: gain }, gloss: { value: this.backdrop ? gloss : 0 } },
        vertexShader: WASH.vertex,
        fragmentShader: WASH.fragment,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        toneMapped: false,
      });
    this.wash = washAt(0, 1, 0.75);
    const onBoard = new Mesh(new CircleGeometry(R - 0.5, 128).rotateX(-Math.PI / 2), this.wash);
    onBoard.position.y = 0.1;
    onBoard.renderOrder = -4;
    const onTable = new Mesh(new RingGeometry(R + 0.5, soft ? 720 : TABLE.r - 1, 128, 1).rotateX(-Math.PI / 2), washAt(-T, 1.7, 1));
    onTable.position.y = -T + 0.4;
    onTable.renderOrder = -4;
    this.root.add(this.table, onBoard, onTable);
    if (!soft) {
      const on = things(R);
      this.steam = on.steam;
      // Dust in the sun: specks adrift over the table, seen only where the window's light falls
      // through them (the same panes as on the table: this shader works the same light out).
      const n = 260;
      const at = new Float32Array(n * 3);
      const how = new Float32Array(n * 3);
      const r = rand(31);
      for (let i = 0; i < n; i++) {
        at[i * 3] = (r() - 0.5) * 1400;
        at[i * 3 + 1] = 30 + r() * 420;
        at[i * 3 + 2] = (r() - 0.5) * 1400;
        how[i * 3] = r() * 6.283;
        how[i * 3 + 1] = 0.6 + r() * 0.8;
        how[i * 3 + 2] = 0.5 + r();
      }
      const geo = new BufferGeometry();
      geo.setAttribute("position", new BufferAttribute(at, 3));
      geo.setAttribute("how", new BufferAttribute(how, 3));
      this.dust = new ShaderMaterial({
        uniforms: { sunDir: shared.sunDir, sunCol: shared.sunCol, wn: shared.wn, wr: shared.wr, w0: shared.w0, win: shared.win, time: { value: 0 }, dpr: this.dpr },
        vertexShader: DUST.vertex,
        fragmentShader: DUST.fragment,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        toneMapped: false,
      });
      const dust = new Points(geo, this.dust);
      dust.frustumCulled = false;
      dust.renderOrder = 3;
      // (they lie on the table, the board's thickness under its face)
      on.all.position.y = -T;
      this.root.add(on.all, dust);
      // The grade, over everything but a card held up to be read (cards.ts).
      this.grade = new ShaderMaterial({
        uniforms: { frame: this.frame, dark: { value: new Vector4(0, 0, 0, 0) }, leak: { value: new Vector3(0, 1, 0) }, leakCol: { value: new Color(0, 0, 0) } },
        vertexShader: GRADED.vertex,
        fragmentShader: GRADED.fragment,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const over = new Mesh(new PlaneGeometry(2, 2), this.grade);
      over.frustumCulled = false;
      over.renderOrder = 35;
      this.graded = over;
      this.root.add(over);
    }
  }

  /** Drawing at its least (main.ts QUALITY's last step: a slow screen): no grade over the frame, one
   * whole layer of the picture less to lay down. */
  least(on: boolean) {
    if (this.graded) this.graded.visible = !on;
  }

  /** The drawing's size now (its own pixels, `dpr` of them to a CSS pixel). */
  size(w: number, h: number, dpr: number) {
    this.frame.value.set(w * dpr, h * dpr, this.soft ? EDGE * dpr : 0);
    this.dpr.value = dpr;
  }

  /**
   * A frame: the room at `p` of its day (0 to 1), seen with the camera's `yaw` from `eye` (the
   * scene's coordinates), `time` seconds on. Sets the scene's lights (the sun or the lamp as `key`,
   * the air as `hemi`), and says how it looks now.
   */
  update(p: number, yaw: number, key: DirectionalLight, hemi: HemisphereLight, eye: Vector3, time: number): RoomNow & { exposure: number; keyI: number } {
    this.root.rotation.y = yaw;
    this.eye.copy(eye).applyAxisAngle(UP, -yaw);
    // (the tea's steam: each wisp in turn up off the cup, wider and fainter as it goes, a little to one side)
    this.steam.forEach((wisp, i) => {
      const k = (time / 4.2 + i / 3) % 1;
      wisp.position.set(Math.sin(k * 5 + i * 2.1) * 14 * k, 92 + k * 150, Math.cos(k * 4 + i) * 10 * k);
      wisp.scale.setScalar(34 + k * 70);
      wisp.material.opacity = Math.sin(k * Math.PI) * 0.3;
    });
    if (this.dust) this.dust.uniforms.time.value = time;
    const l = lightAt(p, this.light);
    const byLamp = l.sunI <= 0.001;
    // (the lights are the scene's, the room turned in it)
    key.position.copy(byLamp ? LAMP_DIR : l.sun).applyAxisAngle(UP, yaw).multiplyScalar(1400);
    key.color.copy(byLamp ? this.lamp : l.col.sun);
    key.intensity = byLamp ? l.lampKey : l.sunI;
    hemi.color.copy(l.col.sky);
    hemi.groundColor.copy(l.col.ground);
    hemi.intensity = l.hemiI;

    const u = this.wash.uniforms;
    (u.sunDir.value as Vector3).copy(l.sun);
    // (the window, back up the sun's way from where its light lies on the board)
    const far = WINDOW.up / l.sun.y;
    (u.w0.value as Vector3).set(l.at[0] + l.sun.x * far, WINDOW.up, l.at[1] + l.sun.z * far);
    // (how much of the sun shows on the page's board: its panes read as light, never glare)
    (u.sunCol.value as Color).copy(l.col.sun).convertLinearToSRGB().multiplyScalar(0.16 * Math.min(1, l.sunI / 1.4));
    (u.lampCol.value as Color).copy(this.lamp).convertLinearToSRGB().multiplyScalar(0.1 * l.lamp);
    const shade = this.shade.copy(l.col.shade).convertLinearToSRGB();
    u.shade.value = [shade.r, shade.g, shade.b, l.shadeA];
    // (the room beyond the table: its wall in the day's light, the sky in its window and the town's
    // lights after dark, its lamps, and the low sun's panes on the wall toward sunset)
    this.backdrop?.light({ wall: l.col.wall, sky: l.col.out, town: l.lamp, lamp: this.lamp, lampOn: l.lamp, sun: l.col.sun, sunOn: Math.min(1, Math.max(0, (l.low - 0.5) / 0.35)) * Math.min(1, l.sunI / 1.4) });

    if (this.grade) {
      const g = this.grade.uniforms;
      const how = gradeAt(l);
      // (the corners: the room's own shade, deeper; more of it once the sun has gone)
      (g.dark.value as Vector4).set(shade.r * 0.45, shade.g * 0.45, shade.b * 0.5, how.dark);
      // (the leak: from where the window is on the screen, as the eye stands now: across and up it)
      const w0 = u.w0.value as Vector3;
      const to = this.toWindow.set(w0.x, 0, w0.z).applyAxisAngle(UP, yaw);
      const ex = eye.x;
      const ez = eye.z;
      const en = Math.hypot(ex, ez) || 1;
      // (the eye looks from (ex, ez) toward the middle: up the screen is that way, right is across it)
      const upX = -ex / en;
      const upZ = -ez / en;
      const sx = to.x * -upZ + to.z * upX;
      const sy = to.x * upX + to.z * upZ;
      const sn = Math.hypot(sx, sy) || 1;
      (g.leak.value as Vector3).set(sx / sn, sy / sn, how.leak);
      (g.leakCol.value as Color).copy(l.col.sun).convertLinearToSRGB();
    }
    const graded = this.graded?.visible ? gradeAt(l) : { dark: 0, leak: 0 };
    this.now = { p: l.p, sun: l.sunI, lamp: l.lamp, wall: `#${l.col.wall.getHexString()}`, glow: `#${l.col.glow.getHexString()}`, dark: graded.dark, leak: graded.leak };
    return { ...this.now, exposure: l.exposure, keyI: key.intensity };
  }
}

/** The room's light at a moment of its day, between the two moments of `DAY` round it. */
export interface Light {
  p: number;
  /** Toward the sun, in the room (across to the viewer's right, up, toward the viewer); never under
   * the window sill. */
  sun: Vector3;
  sunI: number;
  lamp: number;
  lampKey: number;
  hemiI: number;
  shadeA: number;
  exposure: number;
  /** Where the middle of the window's light lies on the table (board units: across, toward the viewer). */
  at: [number, number];
  /** How low the sun is: 0 high in the afternoon, 1 at the window sill. */
  low: number;
  col: Record<Col, Color>;
}

const newLight = (): Light => ({ p: 0, sun: new Vector3(0, 1, 0), sunI: 0, lamp: 0, lampKey: 0, hemiI: 1, shadeA: 0, exposure: 1, at: [0, 0], low: 0, col: Object.fromEntries(COLS.map((c) => [c, new Color()])) as Record<Col, Color> });

/** The room's light at `p` of its day (any number: the day goes round), written into `out`. */
export function lightAt(p: number, out: Light = newLight()): Light {
  p = ((p % 1) + 1) % 1;
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1].p <= p) i++;
  const a = DAY[i];
  const b = DAY[i + 1];
  const k = (p - a.p) / Math.max(1e-6, b.p - a.p);
  const mix = (x: number, y: number) => x + (y - x) * k;
  for (const c of COLS) out.col[c].copy(tint[i][c]).lerp(tint[i + 1][c], k);
  out.p = p;
  out.sunI = mix(a.sunI, b.sunI);
  out.lamp = mix(a.lamp, b.lamp);
  out.lampKey = mix(a.lampKey, b.lampKey) * LAMP.key;
  out.hemiI = mix(a.hemiI, b.hemiI);
  out.shadeA = mix(a.shadeA, b.shadeA);
  out.exposure = mix(a.exposure, b.exposure);
  // (the sun's own way, in the room: round from behind the viewer to their right, and up)
  const el = Math.max(WINDOW.to, mix(a.el, b.el));
  const az = mix(a.az, b.az) * RAD;
  out.sun.set(Math.sin(az) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az) * Math.cos(el * RAD));
  const low = Math.min(1, Math.max(0, (WINDOW.from - el) / (WINDOW.from - WINDOW.to)));
  out.at[0] = WINDOW.hi[0] + (WINDOW.lo[0] - WINDOW.hi[0]) * low;
  out.at[1] = WINDOW.hi[1] + (WINDOW.lo[1] - WINDOW.hi[1]) * low;
  out.low = low;
  return out;
}

const LAMP_DIR = new Vector3(Math.sin(LAMP.az * RAD) * Math.cos(LAMP.el * RAD), Math.sin(LAMP.el * RAD), Math.cos(LAMP.az * RAD) * Math.cos(LAMP.el * RAD));
const UP = new Vector3(0, 1, 0);
