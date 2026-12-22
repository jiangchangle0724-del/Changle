// "Been here": as a token lands, a real rubber stamp (turned wood, a brass collar, a rubber face) drops
// out of the air beside it, is pressed onto the board and lifts away, and its ink lies there: the city's
// own passport stamp, until the next landing. The page paints what it prints (ui/stampPaint.ts) and says
// when the token lands (ui/stage3d.ts `stamp`); the thump, the buzz and the camera's knock are the
// ride's, for the moment it touches (ui/ridePlan.ts BEAT.touch).
import { BufferAttribute, CanvasTexture, Color, Group, LatheGeometry, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector2 } from "three";

export interface StampIn {
  /** The landing: another key is another stamp. */
  key: number;
  /** Where the token lands (board units, the table unturned). */
  x: number;
  y: number;
  /** Ms since the landing; below zero while it's still to come. */
  t: number;
  /** What it prints, painted, and its ink's colour. */
  art: HTMLCanvasElement;
  color: string;
  /** Only the ink: motion's reduced, or the move was cut short. */
  quiet?: boolean;
}

/** Ms after the landing: it starts down, touches the board (BEAT.touch), lets go of it, is gone. */
export const STAMP = { from: -300, touch: 80, lift: 200, gone: 640 };
/** How high it comes from and goes to (board units), and its ink's radius. */
const HIGH = 620;
export const INK = 37;
/** Its place: this far out on the inner band (as the dice: dice.ts), between the globe and the tokens. */
const BAND = 231;
/** The ink stays this clear, at least, of the middle of another token's base, and of a die's. */
const OF_TOKEN = 60;
const OF_DIE = 76;
/** Ink fading as another stamp comes down (s). */
const FADE = 0.6;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** How the stamp is held `t` ms after the landing: how high, how far it leans (radians), how far it is
 * off to the side it comes from and goes to (of 1), how much it's pressed (its height, of 1), and its
 * size (it's whole all the way down, and small only as it comes and goes); null: it isn't there. */
export function held(t: number): { up: number; lean: number; aside: number; press: number; size: number } | null {
  if (t < STAMP.from || t >= STAMP.gone) return null;
  if (t < STAMP.touch) {
    // (falling: quicker and quicker, upright by the time it's down)
    const u = (t - STAMP.from) / (STAMP.touch - STAMP.from);
    return { up: HIGH * (1 - u * u), lean: 0.6 * (1 - u) * (1 - u), aside: (1 - u) * (1 - u), press: 1, size: clamp01(0.4 + u * 6) };
  }
  if (t < STAMP.lift) {
    const p = (t - STAMP.touch) / (STAMP.lift - STAMP.touch);
    return { up: 0, lean: 0, aside: 0, press: 1 - 0.13 * Math.sin(Math.PI * Math.sqrt(p)), size: 1 };
  }
  const v = (t - STAMP.lift) / (STAMP.gone - STAMP.lift);
  return { up: HIGH * Math.pow(v, 2.2), lean: -0.5 * v, aside: v * v, press: 1, size: clamp01((1 - v) * 5) };
}

/** Where the ink goes for a token landing at (x, y): beside it on the inner band, a little to one side
 * where something's in the way (other tokens, the dice). */
export function beside(x: number, y: number, tokens: readonly { x: number; y: number }[], dice: readonly { x: number; y: number }[]): { x: number; y: number } {
  const phi = Math.atan2(y, x);
  let best = { room: -Infinity, x: 0, y: 0 };
  for (const d of [0, 7, -7, 14, -14, 21, -21, 28, -28]) {
    const a = phi + (d * Math.PI) / 180;
    const px = Math.cos(a) * BAND;
    const py = Math.sin(a) * BAND;
    let room = Infinity;
    for (const t of tokens) room = Math.min(room, Math.hypot(t.x - px, t.y - py) / OF_TOKEN);
    for (const t of dice) room = Math.min(room, Math.hypot(t.x - px, t.y - py) / OF_DIE);
    // (the nearest that's clear; none clear, the roomiest)
    if (room >= 1) return { x: px, y: py };
    if (room > best.room) best = { room, x: px, y: py };
  }
  return best;
}

/** The stamp's outline, from its rubber up: [how far out, how high, what of]. A step between two
 * materials is there twice, once in each. */
const TURNED: [number, number, "rubber" | "brass" | "wood" | "dark"][] = [
  [0, 0, "rubber"], [INK - 1, 0, "rubber"], [INK, 1, "rubber"], [INK, 6, "rubber"],
  [INK - 3, 6, "dark"], [INK - 3, 9, "dark"],
  [INK, 9, "brass"], [INK + 1.6, 10.5, "brass"], [INK + 1.6, 16, "brass"], [INK, 17.5, "brass"],
  [INK - 2, 17.5, "wood"], [INK - 3, 24, "wood"], [27, 31, "wood"], [15, 38, "wood"], [9.5, 47, "wood"], [8.6, 58, "wood"],
  [11, 68, "wood"], [17.5, 77, "wood"], [21, 87, "wood"], [20, 97, "wood"], [13, 105, "wood"], [0, 108, "wood"],
];

function body(colors: Record<"rubber" | "brass" | "wood" | "dark", Color>) {
  const n = 28;
  const geo = new LatheGeometry(TURNED.map(([r, y]) => new Vector2(Math.max(0.001, r), y)), n);
  // (each ring of points in its own material's colour)
  const c = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < geo.attributes.position.count; i++) colors[TURNED[i % TURNED.length][2]].toArray(c, i * 3);
  geo.setAttribute("color", new BufferAttribute(c, 3));
  return geo;
}

interface Ink {
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  key: number | null;
  going: boolean;
}

const picture = (art: HTMLCanvasElement, anisotropy: number) => {
  const tex = new CanvasTexture(art);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = anisotropy;
  return tex;
};

export class Stamp3D {
  readonly root = new Group();
  /** (the stamp itself: its lean is about its foot) */
  private tool: Mesh;
  private inks: Ink[] = [];
  private key: number | null = null;
  /** What the next one prints, sent to the graphics card while its token is still on its way. */
  private next: { key: number; tex: CanvasTexture } | null = null;
  private at = { x: 0, y: 0 };
  private touched = false;
  private quiet = false;
  /** Where the one in play has got to (ms after its landing): it's seen through though the next landing
   * is already being told. */
  private t = Infinity;
  /** For tests: how many times it has come down on the board. */
  hits = 0;

  constructor(private anisotropy = 1, private send: (t: CanvasTexture) => void = () => {}) {
    this.tool = new Mesh(
      body({ rubber: new Color("#3a2b3f"), dark: new Color("#1d1420"), brass: new Color("#d9a441"), wood: new Color("#8a4a22") }),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.18, envMapIntensity: 0.9 }),
    );
    this.tool.castShadow = true;
    this.tool.visible = false;
    this.root.add(this.tool);
    const flat = new PlaneGeometry(2 * INK, 2 * INK).rotateX(-Math.PI / 2);
    // (a picture from the start: a material that gets its first one later is built anew right then)
    const blank = document.createElement("canvas");
    blank.width = blank.height = 4;
    for (let i = 0; i < 2; i++) {
      // (its own colour whatever the hour, as the names printed on the board: print.ts)
      const mesh = new Mesh(flat, new MeshBasicMaterial({ map: picture(blank, 1), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      mesh.renderOrder = -4;
      mesh.position.y = 1;
      mesh.visible = false;
      this.root.add(mesh);
      this.inks.push({ mesh, key: null, going: false });
    }
  }

  /** The stamp's up in the air, or ink's fading: the scene isn't at rest. */
  get busy(): boolean {
    return this.tool.visible || this.inks.some((i) => i.going);
  }

  /**
   * A frame. `s`: the latest landing (null: none yet); `tokens` and `dice`: what stands and lies on the
   * board; `yaw`: which way round it the camera is. True in the frame it touches the board.
   */
  update(s: StampIn | null, tokens: readonly { x: number; y: number }[], dice: readonly { x: number; y: number }[], yaw: number, dt: number): boolean {
    let hit = false;
    if (s && s.key !== this.key && s.key !== this.next?.key) {
      this.next?.tex.dispose();
      this.next = { key: s.key, tex: picture(s.art, this.anisotropy) };
      this.send(this.next.tex);
    }
    if (s && s.key !== this.key && s.t < STAMP.gone + 2000) {
      // Another landing: the last one's ink goes, and this one's place is chosen as it starts down.
      if (s.t >= STAMP.from) {
        this.key = s.key;
        this.touched = false;
        this.quiet = !!s.quiet;
        this.at = beside(s.x, s.y, tokens.filter((t) => Math.hypot(t.x - s.x, t.y - s.y) > 1), dice);
        for (const i of this.inks) if (i.key !== null) i.going = true;
      }
    }
    const mine = s && s.key === this.key ? s : null;
    this.t = mine ? mine.t : this.t + dt * 1000;
    const pose = this.key !== null && !this.quiet ? held(this.t) : null;
    this.tool.visible = !!pose;
    if (pose) {
      // (from the viewer's right and back there: the token is on its left)
      const cx = Math.cos(yaw);
      const sz = -Math.sin(yaw);
      this.tool.position.set(this.at.x + cx * 70 * pose.aside, pose.up, this.at.y + sz * 70 * pose.aside);
      this.tool.rotation.set(0, yaw, -pose.lean, "YXZ");
      const wide = pose.size * (1 + (1 - pose.press) * 0.35);
      this.tool.scale.set(wide, pose.size * pose.press, wide);
    }
    if (mine && !this.touched && mine.t >= STAMP.touch) {
      this.touched = true;
      if (!this.quiet) {
        // (one the layer came too late for leaves its ink and no more)
        hit = mine.t < STAMP.touch + 400;
        if (hit) this.hits++;
      }
      this.print(mine, yaw);
    }
    for (const i of this.inks) {
      if (!i.going) continue;
      const m = i.mesh.material;
      m.opacity = Math.max(0, m.opacity - (dt / FADE) * 0.92);
      if (m.opacity > 0) continue;
      i.going = false;
      i.key = null;
      i.mesh.visible = false;
    }
    return hit;
  }

  /** The ink, where the stamp came down, the right way up for the viewer and a little askew, as a hand
   * leaves it. */
  private print(s: StampIn, yaw: number) {
    const i = this.inks.find((x) => x.key === null) ?? this.inks[0];
    if (this.next?.key !== s.key) return;
    i.mesh.material.map?.dispose();
    i.mesh.material.map = this.next.tex;
    this.next = null;
    i.key = s.key;
    i.going = false;
    i.mesh.material.opacity = 0.92;
    i.mesh.position.set(this.at.x, 1, this.at.y);
    i.mesh.rotation.y = yaw + (((s.key * 7919) % 100) / 100 - 0.5) * 0.3;
    i.mesh.visible = true;
  }

  /** For tests. */
  debug() {
    return { key: this.key, t: this.key === null ? null : Math.round(this.t), up: this.tool.visible ? Math.round(this.tool.position.y) : null, hits: this.hits, at: [Math.round(this.at.x), Math.round(this.at.y)], inks: this.inks.filter((i) => i.mesh.visible).map((i) => [i.key, +i.mesh.material.opacity.toFixed(2)]) };
  }
}
