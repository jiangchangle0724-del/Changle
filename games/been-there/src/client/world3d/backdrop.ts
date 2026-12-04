// The far side of the room the 3D board's table stands in (room.ts): the floor and its rug, chairs
// drawn up to the table, and the wall beyond, with what a traveler keeps there (framed posters, a
// console with a lamp and suitcases, a plant, a floor lamp) and a tall window onto the sky. Seen when
// the camera comes down for a move or the board is leaned back: out of focus, as things two or three
// metres behind a board game are, so it's painted soft, on a wall that curves round the far side.
// Nothing here is a file: it's drawn once, in code.
import { BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, ShaderMaterial, SRGBColorSpace } from "three";

/** The room, in board units (0.6 mm): how far under the table top the floor is; how far off the wall
 * is, from where to where it's painted (`low` to `top`: what a camera over the table can see of it)
 * and how high it goes on, plain, above that; how much of the way round it goes (radians, centred on
 * straight ahead). */
export const ROOM = { floor: -1265, wall: 5400, low: -1265, top: 1500, high: 4300, arc: 3.6 };

/** A small deterministic run of numbers (the room is the same on every screen). */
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

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** A picture out of focus: painted small, then spread over its full size in two steps (no filter:
 * not every phone's canvas has one). `paint` draws on a `w` by `h` page whatever the size. */
function soft(w: number, h: number, blur: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const [small, gs] = canvas(Math.round(w / blur), Math.round(h / blur));
  gs.scale(1 / blur, 1 / blur);
  paint(gs);
  const [mid, gm] = canvas(Math.round(w / Math.sqrt(blur)), Math.round(h / Math.sqrt(blur)));
  gm.imageSmoothingEnabled = true;
  gm.imageSmoothingQuality = "high";
  gm.drawImage(small, 0, 0, mid.width, mid.height);
  const [out, go] = canvas(w, h);
  go.imageSmoothingEnabled = true;
  go.imageSmoothingQuality = "high";
  go.drawImage(mid, 0, 0, w, h);
  return out;
}

const W = 2048;
const H = 512;
/** Where things are along the wall (0 to 1, left to right; straight ahead is the middle) and up it
 * (0 the floor, 1 the top of what's painted: a move's camera sees the wall from a little under the
 * table's top, 0.46, to some way over it, and looks to the left of straight ahead): the window, the
 * console's lamp, the lamp by the plant. */
const WINDOW = { u0: 0.452, u1: 0.538, v0: 0.36, v1: 1.1 };
const LAMP = { u: 0.335, v: 0.69 };
const SIDE_LAMP = { u: 0.205, v: 0.72 };
/** The low sun's light on the wall, the panes of the window behind the viewer thrown across it. */
const PATCH = { u0: 0.285, u1: 0.43, v0: 0.2, v1: 0.74, lean: 0.03 };

const px = (u: number) => u * W;
const py = (v: number) => (1 - v) * H;

/** The wall as it is in an even light: its paint, and what stands and leans along it. */
function wallPaint(g: CanvasRenderingContext2D) {
  const r = rand(5);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#d9d2c5");
  bg.addColorStop(0.55, "#e9e2d5");
  bg.addColorStop(0.93, "#d2c8b8");
  bg.addColorStop(0.94, "#6a513b");
  bg.addColorStop(1, "#4d3a2a");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  /** A box standing on the floor: from `u` across `w`, up to `v`. */
  const stand = (u: number, w: number, v: number, fill: string) => {
    g.fillStyle = fill;
    g.fillRect(px(u), py(v), px(w), py(0) - py(v));
  };
  // A door, far left; a bookcase, right of the window (seldom in view: the room goes on).
  stand(0.085, 0.07, 1.02, "#5b4330");
  stand(0.092, 0.056, 1.0, "#7a5c42");
  stand(0.585, 0.13, 1.02, "#4a3525");
  for (let row = 0; row < 4; row++) {
    const v = 0.08 + row * 0.24;
    let u = 0.592;
    while (u < 0.705) {
      const w = 0.006 + r() * 0.009;
      g.fillStyle = `hsl(${Math.round(r() * 360)} ${16 + r() * 22}% ${30 + r() * 24}%)`;
      g.fillRect(px(u), py(v + 0.13 + r() * 0.05), px(w) - 1.5, py(v) - py(v + 0.13 + r() * 0.05));
      u += w;
    }
  }
  // The console: dark wood on legs, a lamp on it, pictures leant against the wall on it, two
  // suitcases stood beside it.
  stand(0.312, 0.004, 0.47, "#4a3424");
  stand(0.406, 0.004, 0.47, "#4a3424");
  g.fillStyle = "#6b4a2e";
  g.fillRect(px(0.306), py(0.47), px(0.11), py(0.4) - py(0.47));
  g.fillStyle = "#4a3424";
  g.fillRect(px(0.306), py(0.47), px(0.11), 7);
  // (the pictures: a sun over the sea, and mountains)
  const pictures: [number, number, number, string, string, (x: number, y: number, w: number, h: number) => void][] = [
    [0.372, 0.635, 0.31, "#f3c56a", "#e8744f", (x, y, w, h) => {
      g.fillStyle = "#fff1c9";
      g.beginPath();
      g.arc(x + w * 0.5, y + h * 0.42, w * 0.2, 0, 6.283);
      g.fill();
      g.fillStyle = "#2f6f8f";
      g.fillRect(x, y + h * 0.62, w, h * 0.38);
    }],
    [0.401, 0.59, 0.22, "#bfe0e6", "#5f9aa8", (x, y, w, h) => {
      g.fillStyle = "#3d5a73";
      g.beginPath();
      g.moveTo(x, y + h);
      g.lineTo(x + w * 0.3, y + h * 0.35);
      g.lineTo(x + w * 0.52, y + h * 0.7);
      g.lineTo(x + w * 0.74, y + h * 0.25);
      g.lineTo(x + w, y + h);
      g.fill();
    }],
  ];
  for (const [u, v, hgt, top, bottom, draw] of pictures) {
    const h = hgt * H;
    const w = h * 0.74;
    const x = px(u) - w / 2;
    const y = py(v) - h / 2;
    g.fillStyle = "#3a2a1d";
    g.fillRect(x - 8, y - 8, w + 16, h + 16);
    g.fillStyle = "#f2ecdf";
    g.fillRect(x - 3, y - 3, w + 6, h + 6);
    const sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, top);
    sky.addColorStop(1, bottom);
    g.fillStyle = sky;
    g.fillRect(x, y, w, h);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    draw(x, y, w, h);
    g.restore();
  }
  /** A lamp: a stem up from `foot` and a shade round (u, v). */
  const lamp = (l: { u: number; v: number }, foot: number) => {
    g.fillStyle = "#3a2a1d";
    g.fillRect(px(l.u) - 3, py(l.v), 6, py(foot) - py(l.v));
    g.fillStyle = "#efe2c6";
    g.beginPath();
    g.moveTo(px(l.u) - 19, py(l.v) - 30);
    g.lineTo(px(l.u) + 19, py(l.v) - 30);
    g.lineTo(px(l.u) + 31, py(l.v) + 22);
    g.lineTo(px(l.u) - 31, py(l.v) + 22);
    g.fill();
  };
  lamp(LAMP, 0.47);
  stand(0.421, 0.017, 0.31, "#b8763f");
  stand(0.4395, 0.011, 0.24, "#2f7f86");
  g.fillStyle = "rgba(40, 28, 18, 0.5)";
  g.fillRect(px(0.421), py(0.22), px(0.017), 5);
  g.fillRect(px(0.4395), py(0.17), px(0.011), 4);
  // The window's recess and its curtains (its panes are light: lightPaint).
  g.fillStyle = "#1e1a22";
  g.fillRect(px(WINDOW.u0) - 9, 0, px(WINDOW.u1 - WINDOW.u0) + 18, py(WINDOW.v0) + 9);
  g.fillStyle = "#cfc4b2";
  g.fillRect(px(WINDOW.u0) - 16, py(WINDOW.v0) + 6, px(WINDOW.u1 - WINDOW.u0) + 32, 10);
  for (const side of [-1, 1]) {
    const x = side < 0 ? px(WINDOW.u0) - 50 : px(WINDOW.u1) + 10;
    const cloth = g.createLinearGradient(x, 0, x + 40, 0);
    cloth.addColorStop(0, "#b9a183");
    cloth.addColorStop(0.5, "#e3d2b6");
    cloth.addColorStop(1, "#a88f70");
    g.fillStyle = cloth;
    g.fillRect(x, 0, 40, py(0.05));
  }
  // A plant in a pot, and a lamp on a stand beside it, toward the left.
  stand(0.243, 0.024, 0.2, "#7a5236");
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
    const len = 80 + r() * 150;
    g.fillStyle = `hsl(${128 + r() * 26} ${30 + r() * 18}% ${22 + r() * 16}%)`;
    g.beginPath();
    g.ellipse(px(0.255) + Math.cos(a) * len * 0.55, py(0.2) + Math.sin(a) * len * 0.55, len * 0.5, 15 + r() * 10, a, 0, 6.283);
    g.fill();
  }
  stand(0.193, 0.024, 0.4, "#5a3f2b");
  lamp(SIDE_LAMP, 0.4);
  // (the corners of the room go dark)
  const dim = g.createLinearGradient(0, 0, W, 0);
  dim.addColorStop(0, "rgba(20, 14, 24, 0.75)");
  dim.addColorStop(0.16, "rgba(20, 14, 24, 0)");
  dim.addColorStop(0.84, "rgba(20, 14, 24, 0)");
  dim.addColorStop(1, "rgba(20, 14, 24, 0.75)");
  g.fillStyle = dim;
  g.fillRect(0, 0, W, H);
}

/** The lights along the wall, each in its own colour of the picture: red the window's panes and the
 * glow round them, green the lamps and their pools on the wall, blue the town's lights seen through
 * the window after dark. */
function lightPaint(g: CanvasRenderingContext2D) {
  const r = rand(9);
  // (on black: each colour of the picture is how much light, wherever nothing is painted, none)
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";
  // The window: its glow on the wall round it, then its panes, two across.
  const wx = px(WINDOW.u0);
  const ww = px(WINDOW.u1 - WINDOW.u0);
  const sill = py(WINDOW.v0);
  const halo = g.createRadialGradient(wx + ww / 2, sill * 0.45, sill * 0.2, wx + ww / 2, sill * 0.45, sill * 1.2);
  halo.addColorStop(0, "rgba(110, 0, 0, 1)");
  halo.addColorStop(1, "rgba(0, 0, 0, 1)");
  g.fillStyle = halo;
  g.fillRect(wx - sill * 1.2, 0, ww + sill * 2.4, H);
  g.fillStyle = "rgb(255, 0, 0)";
  const rowH = sill / 2.6;
  for (let i = 0; i < 2; i++) for (let j = -1; j < 3; j++) g.fillRect(wx + (i * ww) / 2 + 5, sill - (j + 1) * rowH + 5, ww / 2 - 10, rowH - 10);
  // The lamps: each shade, and its light on the wall.
  for (const [l, size] of [[LAMP, 190], [SIDE_LAMP, 210]] as const) {
    const pool = g.createRadialGradient(px(l.u), py(l.v), 6, px(l.u), py(l.v), size);
    pool.addColorStop(0, "rgba(0, 255, 0, 1)");
    pool.addColorStop(0.22, "rgba(0, 130, 0, 1)");
    pool.addColorStop(1, "rgba(0, 0, 0, 1)");
    g.fillStyle = pool;
    g.fillRect(px(l.u) - size, py(l.v) - size, size * 2, size * 2);
  }
  // The town after dark, through the panes.
  for (let i = 0; i < 54; i++) {
    const x = wx + 8 + r() * (ww - 16);
    const y = sill * (0.3 + r() * 0.66);
    const s = 4 + r() * 9;
    const dot = g.createRadialGradient(x, y, 0, x, y, s);
    dot.addColorStop(0, `rgba(0, 0, ${150 + Math.round(r() * 105)}, 1)`);
    dot.addColorStop(1, "rgba(0, 0, 0, 1)");
    g.fillStyle = dot;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
}

/** The low sun's light on the wall: three panes across and two up, thrown long and leaning. */
function patchPaint(g: CanvasRenderingContext2D) {
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff";
  const x0 = px(PATCH.u0);
  const w = px(PATCH.u1 - PATCH.u0);
  const y0 = py(PATCH.v1);
  const h = py(PATCH.v0) - py(PATCH.v1);
  const lean = px(PATCH.lean);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const top = lean * (1 - j / 2);
      const bottom = lean * (1 - (j + 1) / 2);
      g.beginPath();
      g.moveTo(x0 + (i * w) / 3 + 8 + top, y0 + (j * h) / 2 + 6);
      g.lineTo(x0 + ((i + 1) * w) / 3 - 8 + top, y0 + (j * h) / 2 + 6);
      g.lineTo(x0 + ((i + 1) * w) / 3 - 8 + bottom, y0 + ((j + 1) * h) / 2 - 6);
      g.lineTo(x0 + (i * w) / 3 + 8 + bottom, y0 + ((j + 1) * h) / 2 - 6);
      g.fill();
    }
}

/** The floor: dark boards, and a rug under the table. */
function floorPaint(g: CanvasRenderingContext2D, S: number) {
  const r = rand(21);
  g.fillStyle = "#3b2819";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "20, 12, 6" : "96, 66, 40"}, ${0.1 + r() * 0.2})`;
    g.fillRect(0, (i / 40) * S, S, S / 40 - 1.5);
  }
  // (the rug: a border, a field, a medallion)
  const c = S / 2;
  const half = S * 0.2;
  g.fillStyle = "#7c2f2b";
  g.fillRect(c - half * 1.25, c - half, half * 2.5, half * 2);
  g.fillStyle = "#d8c39a";
  g.fillRect(c - half * 1.25 + 9, c - half + 9, half * 2.5 - 18, half * 2 - 18);
  g.fillStyle = "#2f5a66";
  g.fillRect(c - half * 1.25 + 16, c - half + 16, half * 2.5 - 32, half * 2 - 32);
  g.fillStyle = "#d8c39a";
  g.beginPath();
  g.ellipse(c, c, half * 0.55, half * 0.42, 0, 0, 6.283);
  g.fill();
  g.fillStyle = "#7c2f2b";
  g.beginPath();
  g.ellipse(c, c, half * 0.4, half * 0.3, 0, 0, 6.283);
  g.fill();
}

const texture = (c: HTMLCanvasElement, srgb: boolean) => {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
};

/** A chair drawn up to the table: a seat on four legs and a slatted back that shows over the table's
 * edge. Its front is toward -z as made. */
function chair(wood: MeshLambertMaterial): Group {
  const out = new Group();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), wood);
    m.position.set(x, y, z);
    out.add(m);
  };
  const seat = 750;
  box(700, 50, 680, 0, seat, 0);
  for (const sx of [-1, 1]) {
    box(52, seat, 52, sx * 310, seat / 2, -300);
    // (the back legs go on up as the back's posts)
    box(52, seat + 800, 52, sx * 310, (seat + 800) / 2, 310);
  }
  box(700, 150, 34, 0, seat + 730, 314);
  for (const sx of [-1.5, -0.5, 0.5, 1.5]) box(74, 560, 26, sx * 150, seat + 380, 314);
  return out;
}

/** What the wall is lit with now (room.ts works them out from its day). */
export interface BackdropLight {
  /** The room's own light on the wall and the floor (the far wall's colour as the day has it). */
  wall: Color;
  /** The sky in the window, and how much the town's lights show in it (0 to 1). */
  sky: Color;
  town: number;
  /** The lamps (colour, and 0 to 1). */
  lamp: Color;
  lampOn: number;
  /** The low sun on the wall (colour, and 0 to 1). */
  sun: Color;
  sunOn: number;
}

export class Backdrop {
  root = new Group();
  private wall: ShaderMaterial;
  private floor: MeshBasicMaterial;
  private wood: MeshLambertMaterial;
  /** The wall's lights (the window, the lamps, the town), and how they show now: what a polished
   * table reflects of the room (room.ts). */
  lights: CanvasTexture;
  shown: { sky: { value: Color }; lamp: { value: Color }; town: { value: number } };

  constructor() {
    // (the wall's pictures are the screen's own colours, as painted: its shader writes them as they are)
    const paint = texture(soft(W, H, 4, wallPaint), false);
    const lights = (this.lights = texture(soft(W, H, 5, lightPaint), false));
    const patch = texture(soft(W, H, 8, patchPaint), false);
    this.wall = new ShaderMaterial({
      uniforms: {
        paint: { value: paint },
        lights: { value: lights },
        sunlit: { value: patch },
        wall: { value: new Color(1, 1, 1) },
        sky: { value: new Color(1, 1, 1) },
        lamp: { value: new Color(0, 0, 0) },
        sun: { value: new Color(0, 0, 0) },
        town: { value: 0 },
        rise: { value: (ROOM.high - ROOM.low) / (ROOM.top - ROOM.low) },
      },
      vertexShader: `uniform float rise;
varying vec2 vUv;
void main() {
  // (the picture covers the wall's lower part; over it, its top row goes on up)
  vUv = vec2(uv.x, uv.y * rise);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
      // (the colours come in as the screen's own, and the picture is the screen's too: no tone mapping)
      fragmentShader: `uniform sampler2D paint;
uniform sampler2D lights;
uniform sampler2D sunlit;
uniform vec3 wall;
uniform vec3 sky;
uniform vec3 lamp;
uniform vec3 sun;
uniform float town;
varying vec2 vUv;
void main() {
  vec3 p = texture2D(paint, vUv).rgb;
  vec3 l = texture2D(lights, vUv).rgb;
  float s = texture2D(sunlit, vUv).r;
  vec3 c = p * wall * (1.0 + 1.6 * s * sun) + sky * l.r + lamp * l.g * (0.35 + 0.65 * p) + vec3(1.0, 0.82, 0.5) * l.b * town;
  gl_FragColor = vec4(c, 1.0);
}`,
      side: DoubleSide,
      toneMapped: false,
    });
    this.shown = { sky: this.wall.uniforms.sky, lamp: this.wall.uniforms.lamp, town: this.wall.uniforms.town };
    // The wall curves round the far side (seen from inside): its picture runs left to right.
    const height = ROOM.high - ROOM.low;
    const shell = new Mesh(new CylinderGeometry(ROOM.wall, ROOM.wall, height, 64, 1, true, Math.PI - ROOM.arc / 2, ROOM.arc), this.wall);
    shell.position.y = ROOM.low + height / 2;
    // (the cylinder's picture is mirrored seen from inside: turned back)
    shell.scale.x = -1;
    shell.renderOrder = -9;

    const [fc, fg] = canvas(512, 512);
    floorPaint(fg, 512);
    this.floor = new MeshBasicMaterial({ map: texture(fc, true), toneMapped: false });
    const floor = new Mesh(new CircleGeometry(ROOM.wall + 40, 48).rotateX(-Math.PI / 2), this.floor);
    floor.position.y = ROOM.floor;
    floor.renderOrder = -9;

    // Three chairs drawn up to the far side of the table.
    this.wood = new MeshLambertMaterial({ color: "#5a3a22" });
    for (const deg of [-90, -34, -146]) {
      const c = chair(this.wood);
      const a = (deg * Math.PI) / 180;
      c.position.set(Math.cos(a) * 1400, ROOM.floor, Math.sin(a) * 1400);
      // (its front to the table, its back away from it)
      c.rotation.y = Math.PI / 2 - a;
      this.root.add(c);
    }
    this.root.add(shell, floor);
  }

  /** The room's light now (the colours as the scene has them: made the screen's own for the wall). */
  light(l: BackdropLight) {
    const u = this.wall.uniforms;
    (u.wall.value as Color).copy(l.wall).convertLinearToSRGB().multiplyScalar(1.18);
    (u.sky.value as Color).copy(l.sky).convertLinearToSRGB();
    (u.lamp.value as Color).copy(l.lamp).convertLinearToSRGB().multiplyScalar(l.lampOn);
    (u.sun.value as Color).copy(l.sun).convertLinearToSRGB().multiplyScalar(l.sunOn);
    u.town.value = l.town;
    const k = 0.12 * l.lampOn;
    this.floor.color.copy(l.wall).multiplyScalar(0.8);
    this.floor.color.setRGB(this.floor.color.r + l.lamp.r * k, this.floor.color.g + l.lamp.g * k, this.floor.color.b + l.lamp.b * k);
  }
}
