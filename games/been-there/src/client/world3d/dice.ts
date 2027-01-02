// The dice, real ones: thrown from the viewer's side of the table onto the board beside the team that
// threw, tumbling, hitting the board three times, each lower, and coming to rest on the roll (the
// faces up are the throw's, the same on every screen). Where they are is worked out from the time
// since they left the hand, not stepped frame by frame: a screen that comes in late sees them where
// they are by then, and one that comes in after sees them lying there.
// Every throw's dice are these: a move's (the ride tells the layer, ui/Ride.tsx), and any other's (another
// team's on a phone, a throw that moved no token: ui/Board.tsx useToss), whose sum pops over the dice
// here, a little sign facing the viewer. And while a phone's own throw waits for the server's answer
// the dice shake in the air (in the hand), and are thrown from there.
import { CanvasTexture, Color, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { DiceLook } from "../diceLooks";

const RAD = Math.PI / 180;
/** A die's edge (board units: some 3 cm to a traveler's 6, big enough to read from a chair). */
export const DIE = 54;
const HALF = DIE / 2;
/** How fast things fall (board units a second each second: a unit is 0.6 mm). */
const G = 16350;
/** A throw: when a die first hits the board, hits it again, and a last time (ms since it left the
 * hand: the ride's two clacks are at the first two), and when it has stopped sliding; the second die
 * leaves this much later. */
export const HITS = [340, 540, 640] as const;
const STILL = 720;
const LATER = 55;
/** Where it's let go: this far back toward the viewer from where it will lie, and this high. */
const BACK = 330;
const HIGH = 210;
/** How far along its way it is at each hit (of 1). */
const ALONG = [0.74, 0.94, 0.99] as const;
/** Turns still to go at the start and at each hit: it spins freely in the air and loses spin at each
 * hit, flat on the last. */
const TURNS = [2.2, 0.62, 0.13, 0] as const;
/** The dice lie between the globe's ring and where the tokens stand. */
const BAND = 231;
/** Clear of a token by this much (a die's half, a token's base, a little air). */
const CLEAR = 64;
/** Doubles: the two knock together, a hop this long (ms) and this high. */
const KNOCK_MS = 280;
const KNOCK_UP = 20;
/** Gone: they shrink away in this long (s). */
const LEAVE = 0.26;
/** A throw no ride plays: its sum pops over the dice this long after they left the hand (they lie
 * still by then), in this long (ms). */
export const SUM_AT = 760;
const SUM_IN = 220;
/** In the hand, the throw not answered yet: the dice shake in the air this far back toward the viewer
 * from where they'll lie and this high, going round each other this far apart so many times a second,
 * bobbing this much; they come in this long (s). A throw within `soon` (s) of the hand is thrown from
 * it, eased out of the shake in `blend` (ms). */
const HELD = { back: 170, high: 150, apart: 46, round: 2.1, bob: 12, grow: 0.12, soon: 0.3, blend: 150 };

/** The local direction of each face's value (opposite faces add up to 7), and which of the cube's
 * six sides (+x, -x, +y, -y, +z, -z) wears it. */
const FACES: Record<number, [number, number, number]> = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
const SIDES = [2, 5, 1, 6, 3, 4];
/** Pips on a 3×3 grid, numbered 1-9 row by row (as art/dice.tsx). */
const PIPS: Record<number, number[]> = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

/** A small deterministic run of numbers: every screen throws the same throw. */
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

/** One die's throw: where it's let go and where it lies (its middle, on the board), how it lies, and
 * the way it spins (an axis in the room, turning toward how it lies). */
export interface Throw {
  from: Vector3;
  to: Vector3;
  rest: Quaternion;
  axis: Vector3;
  /** Ms after the throw that this die leaves the hand. */
  later: number;
}

export interface DiceIn {
  /** The throw: another key is another throw. */
  key: number;
  values: number[];
  /** Ms since they left the hand. */
  t: number;
  seat: number;
  /** Doubles: ms since the two knocked together; null: not (yet). */
  knock: number | null;
  /** What the throw makes ("7", or "7 → 0"), to pop over the dice once they lie: for a throw no ride
   * plays (a ride's sum is the page's own). */
  sum?: string;
  /** How the thrower's dice look (diceLooks.ts). None: ivory. */
  look?: DiceLook;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

/** How clear of the `tokens` `n` dice lie at `a` round the board (board units, from a die's middle to a token's). */
function roomAt(a: number, tokens: { x: number; y: number }[], n: number): number {
  const cx = Math.cos(a) * BAND;
  const cy = Math.sin(a) * BAND;
  // (the tangent there: the dice lie along it)
  const tx = -Math.sin(a);
  const ty = Math.cos(a);
  let room = Infinity;
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * (DIE + 12);
    for (const t of tokens) room = Math.min(room, Math.hypot(cx + tx * o - t.x, cy + ty * o - t.y));
  }
  return room;
}

/** Beside the thrower at `mover`: the nearest stretch of the band with room for `n` dice clear of the
 * `tokens`, the viewer's side of it for choice (an angle round the board), for a camera at `yaw`. */
export function beside(mover: { x: number; y: number }, tokens: { x: number; y: number }[], yaw: number, n = 2): number {
  const toViewer = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const phi = Math.atan2(mover.y, mover.x);
  let best = { score: -Infinity, a: phi };
  for (const d of [24, -24, 38, -38, 52, -52, 68, -68, 90, -90]) {
    const a = phi + d * RAD;
    const room = roomAt(a, tokens, n);
    // (the nearest stretch that's clear; of the two sides, the viewer's; none clear, the roomiest)
    const score = (room >= CLEAR ? 1000 : room) - Math.abs(d) * 2 + 20 * (Math.cos(a) * toViewer.x + Math.sin(a) * toViewer.z);
    if (score > best.score) best = { score, a };
  }
  return best.a;
}

/**
 * Lay a throw out: `values` thrown by the team standing at `mover` (board units, the table unturned),
 * the camera's `yaw`, everyone's tokens at `tokens`. The dice come from the viewer's side and lie on
 * the board's inner band beside the thrower, clear of the tokens, on whichever side has room. `held`:
 * where each die is in the hand, if they were shaking there (they're let go from where they are), and
 * `at` where the hand meant them to lie (`beside`, as it closed): there, unless the thrower is off to that very place.
 */
export function layThrow(key: number, values: number[], mover: { x: number; y: number }, tokens: { x: number; y: number }[], yaw: number, held?: Vector3[], at?: number): Throw[] {
  const r = rand(key * 7919 + 13);
  const toViewer = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const n = values.length;
  const aside = at === undefined ? 0 : Math.atan2(Math.sin(at - Math.atan2(mover.y, mover.x)), Math.cos(at - Math.atan2(mover.y, mover.x)));
  const a = at !== undefined && Math.abs(aside) < 92 * RAD && roomAt(at, tokens, n) >= CLEAR ? at : beside(mover, tokens, yaw, n);
  const out: Throw[] = [];
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * (DIE + 12);
    const rad = BAND + (r() - 0.5) * 10;
    const to = new Vector3(Math.cos(a) * rad - Math.sin(a) * o, HALF, Math.sin(a) * rad + Math.cos(a) * o);
    // Let go on the viewer's side, a little to one side: it flies in over the near edge of the board.
    const back = toViewer.clone().applyAxisAngle(Y, (r() - 0.5) * 30 * RAD);
    const from = to.clone().addScaledVector(back, BACK * (0.92 + r() * 0.16));
    from.y = HIGH * (0.9 + r() * 0.2);
    if (held?.[i]) from.copy(held[i]);
    // How it lies: its roll up, turned any way round.
    const up = new Vector3(...(FACES[values[i]] ?? FACES[1]));
    const rest = new Quaternion().setFromUnitVectors(up, Y).premultiply(new Quaternion().setFromAxisAngle(Y, r() * Math.PI * 2));
    // It rolls forward along its way (about the axis across it), not quite true.
    const way = to.clone().sub(from).setY(0).normalize();
    const axis = new Vector3().crossVectors(Y, way).applyAxisAngle(way, (r() - 0.5) * 50 * RAD).applyAxisAngle(Y, (r() - 0.5) * 40 * RAD).normalize();
    out.push({ from, to, rest, axis, later: i * LATER });
  }
  return out;
}

/** Where the hand is over the board: the viewer's side of where its throw will lie, `at` round the board (`beside`). */
export function handOver(at: number, yaw: number, out: Vector3): Vector3 {
  return out.set(Math.cos(at) * BAND + Math.sin(yaw) * HELD.back, HELD.high, Math.sin(at) * BAND + Math.cos(yaw) * HELD.back);
}

const M = new Matrix4();
const SPIN = new Quaternion();
const TUMBLE = [new Vector3(1, 0.45, 0.2).normalize(), new Vector3(-0.3, 0.5, 1).normalize()];

/** A die in the hand, `s` seconds into the shake: the `i`th of `n` going round the hand's middle `over`. */
export function heldAt(i: number, n: number, s: number, over: Vector3, pos: Vector3, quat: Quaternion): void {
  const a = s * Math.PI * 2 * HELD.round + (i * Math.PI * 2) / n;
  pos.set(over.x + Math.cos(a) * HELD.apart, over.y + Math.sin(a * 2 + i * 1.7) * HELD.bob, over.z + Math.sin(a) * HELD.apart);
  quat.setFromAxisAngle(TUMBLE[i % 2], s * Math.PI * 2 * (2.1 + i * 0.5)).premultiply(SPIN.setFromAxisAngle(Y, s * 4 + i * 2));
}

/**
 * Where a die is `ms` after its throw began: its middle into `pos`, how it's turned into `quat`. In the
 * air it flies as a thrown thing does (the same fall for everything), on the board its lowest corner
 * touches it and no lower, and at the end it lies flat on its roll.
 */
export function dieAt(th: Throw, ms: number, pos: Vector3, quat: Quaternion): void {
  const t = Math.max(0, ms - th.later);
  // Which stretch: the flight (0), the two bounces (1, 2), the last slide (3).
  const k = t < HITS[0] ? 0 : t < HITS[1] ? 1 : t < HITS[2] ? 2 : 3;
  const t0 = k === 0 ? 0 : HITS[k - 1];
  const t1 = k === 3 ? STILL : HITS[k];
  const s = Math.min(1, (t - t0) / (t1 - t0));
  // Along its way: evenly through the air; the last of it a slide that stops.
  const u0 = k === 0 ? 0 : ALONG[k - 1];
  const u1 = k === 3 ? 1 : ALONG[k];
  const u = u0 + (u1 - u0) * (k === 3 ? 1 - (1 - s) * (1 - s) : s);
  pos.x = th.from.x + (th.to.x - th.from.x) * u;
  pos.z = th.from.z + (th.to.z - th.from.z) * u;
  // Its spin: so many turns still to go, fewer after each hit, none once it lies.
  const turns = k === 3 ? 0 : TURNS[k] + (TURNS[k + 1] - TURNS[k]) * s;
  quat.copy(th.rest);
  if (turns) quat.premultiply(SPIN.setFromAxisAngle(th.axis, -turns * Math.PI * 2));
  // Its height: how far its lowest corner is under its middle as it's turned, and the air under that.
  const e = M.makeRotationFromQuaternion(quat).elements;
  const low = HALF * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
  let air = 0;
  if (k === 0) {
    // (let go at `from`, upward enough to come down at the first hit)
    const T = HITS[0] / 1000;
    const h = Math.max(0, th.from.y - HALF);
    const v = (0.5 * G * T * T - h) / T;
    const x = (s * HITS[0]) / 1000;
    air = Math.max(0, h + v * x - 0.5 * G * x * x);
  } else if (k < 3) {
    const T = (t1 - t0) / 1000;
    air = 0.5 * G * T * T * s * (1 - s);
  }
  pos.y = low + air;
}

/** What's drawn on a face under its pips (art/dice.tsx has its flat cousin): wood's grain, stone's veins, a potter's
 * rings with a leaf in each corner, a line round it, confetti. Each face its own, the same on every screen. */
function mark(g: CanvasRenderingContext2D, S: number, v: number, m: NonNullable<DiceLook["mark"]>): void {
  const r = rand(v * 977 + 31);
  g.save();
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = m.color;
  if (m.kind === "grain") {
    for (let y = -S * 0.05; y < S * 1.05; y += S * (0.045 + r() * 0.05)) {
      g.lineWidth = S * (0.006 + r() * 0.018);
      g.beginPath();
      const a = S * (0.01 + r() * 0.03);
      const p = r() * 6.3;
      for (let x = 0; x <= S; x += S / 12) g.lineTo(x, y + Math.sin(p + (x / S) * 4.4) * a);
      g.stroke();
    }
  } else if (m.kind === "veins") {
    for (let i = 0; i < 4; i++) {
      let x = r() < 0.5 ? 0 : r() * S;
      let y = x ? 0 : r() * S;
      let a = Math.atan2(S * (0.3 + r() * 0.4) - y, S * (0.3 + r() * 0.4) - x);
      g.lineWidth = S * (0.008 + r() * 0.016);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 16; k++) {
        a += (r() - 0.5) * 1.1;
        x += Math.cos(a) * S * 0.09;
        y += Math.sin(a) * S * 0.09;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  } else if (m.kind === "flecks") {
    const colors = m.color.split(",");
    for (let i = 0; i < 34; i++) {
      g.save();
      g.translate(r() * S, r() * S);
      g.rotate(r() * 6.3);
      g.fillStyle = colors[i % colors.length];
      if (i % 3) g.fillRect(-S * 0.03, -S * 0.011, S * 0.06, S * 0.022);
      else {
        g.beginPath();
        g.arc(0, 0, S * 0.017, 0, 6.283);
        g.fill();
      }
      g.restore();
    }
  } else {
    const line = (inset: number, w: number) => {
      const q = S * inset;
      g.lineWidth = S * w;
      g.beginPath();
      g.roundRect(q, q, S - q * 2, S - q * 2, S * 0.13);
      g.stroke();
    };
    line(0.065, 0.02);
    if (m.kind === "ring") {
      line(0.105, 0.008);
      // (a leaf in each corner, inside the rings)
      for (const [cx, cy, turn] of [[0.2, 0.2, 45], [0.8, 0.2, 135], [0.8, 0.8, 225], [0.2, 0.8, 315]]) {
        if (PIPS[v].some((p) => Math.abs(0.24 + ((p - 1) % 3) * 0.26 - cx) < 0.1 && Math.abs(0.24 + Math.floor((p - 1) / 3) * 0.26 - cy) < 0.1)) continue;
        g.save();
        g.translate(cx * S, cy * S);
        g.rotate((turn * Math.PI) / 180);
        for (const s of [-1, 0, 1]) {
          g.save();
          g.rotate(s * 0.75);
          g.beginPath();
          g.ellipse(S * 0.045, 0, S * 0.045, S * 0.016, 0, 0, 6.283);
          g.fill();
          g.restore();
        }
        g.restore();
      }
    }
  }
  g.restore();
}

/** A face of a die: its pips on ivory, the one and the four red (as Chinese dice, and art/dice.tsx), or as an earned
 * pair looks. */
function face(v: number, c: { face: string; edge: string; pip: string; red: string; mark?: DiceLook["mark"] }): CanvasTexture {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!;
  const bg = g.createRadialGradient(S * 0.36, S * 0.3, S * 0.1, S * 0.5, S * 0.5, S * 0.86);
  bg.addColorStop(0, c.face);
  bg.addColorStop(1, c.edge);
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  if (c.mark) mark(g, S, v, c.mark);
  const red = v === 1 || v === 4;
  for (const p of PIPS[v]) {
    const x = S * (0.24 + ((p - 1) % 3) * 0.26);
    const y = S * (0.24 + Math.floor((p - 1) / 3) * 0.26);
    const rr = S * (v === 1 ? 0.17 : 0.1);
    // (a pip is a little hollow: darker at its top, a line of light under it)
    g.fillStyle = "rgba(255, 255, 255, 0.5)";
    g.beginPath();
    g.arc(x, y + S * 0.012, rr, 0, 6.283);
    g.fill();
    g.fillStyle = red ? c.red : c.pip;
    g.beginPath();
    g.arc(x, y, rr, 0, 6.283);
    g.fill();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A throw's sum on a little sign: the page's .dice-sum (the board's paper, its ink round it and in
 * the number), drawn here because it stands in the room, over the dice, facing the viewer. */
function sign(c: { paper: string; ink: string; font: string }) {
  const W = 384;
  const H = 128;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  const font = `800 78px ${c.font}`;
  // (the sign's height of the picture's: the pill and the ink round it)
  const h = H - 22;
  const write = (text: string) => {
    g.clearRect(0, 0, W, H);
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const w = Math.min(W - 14, Math.max(h * 1.25, g.measureText(text).width + 62));
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    const r = h / 2;
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fillStyle = c.paper;
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = c.ink;
    g.stroke();
    g.fillStyle = c.ink;
    g.fillText(text, W / 2, H / 2 + 5);
    tex.needsUpdate = true;
  };
  return { tex, write, font, ratio: W / H, fill: (h + 8) / H };
}

const Q = new Quaternion();
/** (the pair the page's own colours make: see diceLooks.ts) */
const IVORY = "Ivory dice";

/** The dice on the board: one or two, made once and thrown again and again. */
export class Dice3D {
  root = new Group();
  private dice: { mesh: Mesh }[] = [];
  /** What each pair that's been thrown here is made of, its six sides (both dice of a pair wear the same). */
  private kits = new Map<string, MeshStandardMaterial[]>();
  private kit: MeshStandardMaterial[];
  /** The pair they are now: its English name, for tests. */
  private wears = "";
  private key: number | null = null;
  private lay: Throw[] = [];
  private gone = 1;
  private glow = new Color("#ffcf7a");
  private pos = new Vector3();
  /** The throw's age as last told (ms), and whether its doubles are knocking: for `moving`. */
  private t = 0;
  private knocking = false;
  /** In the hand: for how long (s; 0: not), where its middle is, and how long a throw is still thrown
   * from it (s). */
  private held = 0;
  private over = new Vector3();
  private soon = 0;
  /** Where the hand's throw will lie, round the board: chosen as it closes, and kept. (Chosen anew each frame, the hand
   * jumped across the board as the answer came: the thrower's token counts as there already.) */
  private aim = 0;
  /** Out of the hand into the throw: where each die was let go and how it was turned, and how far the
   * easing out of the shake has got (1: done). */
  private letGo = [
    { p: new Vector3(), q: new Quaternion() },
    { p: new Vector3(), q: new Quaternion() },
  ];
  private ease = 1;
  /** The sum's sign: what it says, how far it has popped out (of 1), and whether it's fading away. */
  sum: Sprite;
  private sayer: ReturnType<typeof sign>;
  private said = "";
  private pop = 1;
  private fading = false;
  /** Where the dice of the throw in play lie (the middle of them, board units), for the page's sum. */
  at: { x: number; y: number } | null = null;

  constructor(colors: { face: string; edge: string; pip: string; red: string; paper?: string; ink?: string; font?: string }) {
    const geo = new RoundedBoxGeometry(DIE, DIE, DIE, 4, DIE * 0.14);
    this.kit = this.make({ ...colors, rough: 0.32, metal: 0 });
    this.kits.set("", this.kit);
    for (let i = 0; i < 2; i++) {
      const mesh = new Mesh(geo, this.kit);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.root.add(mesh);
      this.dice.push({ mesh });
    }
    this.sayer = sign({ paper: colors.paper ?? "#1c2238", ink: colors.ink ?? "#f1e6cf", font: colors.font || "system-ui, sans-serif" });
    // (a sign, not a thing in the room's light: its own colours whatever the hour, over everything)
    this.sum = new Sprite(new SpriteMaterial({ map: this.sayer.tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
    this.sum.center.set(0.5, -0.3);
    this.sum.renderOrder = 30;
    this.sum.visible = false;
    this.root.add(this.sum);
    // (the page's display face in the sign's weight, if the page hasn't asked for it yet)
    try {
      void document.fonts?.load(this.sayer.font, "0123456789").catch(() => {});
    } catch {
      // (no font loading here: the sign is written in whatever the browser has)
    }
  }

  private make(c: { face: string; edge: string; pip: string; red: string; rough: number; metal: number; mark?: DiceLook["mark"] }): MeshStandardMaterial[] {
    const faces = [1, 2, 3, 4, 5, 6].map((v) => face(v, c));
    return SIDES.map((v) => new MeshStandardMaterial({ map: faces[v - 1], roughness: c.rough, metalness: c.metal, emissive: this.glow, emissiveIntensity: 0 }));
  }
  /** Be this pair (made the first time it's thrown: six little pictures). Ivory, everyone's, was made at the start. */
  private wear(look: DiceLook | undefined): void {
    const id = !look || look.name.en === IVORY ? "" : look.name.en;
    if (id === this.wears) return;
    let kit = this.kits.get(id);
    if (!kit) this.kits.set(id, (kit = this.make(look!)));
    this.wears = id;
    this.kit = kit;
    for (const die of this.dice) die.mesh.material = kit;
  }
  private glowing(k: number): void {
    for (const m of this.kit) m.emissiveIntensity = k;
  }

  /**
   * A frame. `d`: the throw in play (null: none, the dice leave). `mover`: where its thrower stands,
   * `tokens` where everyone does (board units), `yaw` the camera's, `dt` seconds since the last frame.
   * `holder`: with no throw in play, where the team stands whose dice are in the hand (the throw
   * hasn't been answered yet), or null, and `look` how those look. True: a new throw has just been laid out (`at`
   * says where).
   */
  update(d: DiceIn | null, mover: { x: number; y: number } | null, tokens: { x: number; y: number }[], yaw: number, dt: number, holder: { x: number; y: number } | null = null, look?: DiceLook): boolean {
    const was = this.key;
    // (a throw stays the pair it was thrown as, and a pair on its way out what it was)
    if (d ? d.key !== this.key : holder) this.wear(d ? d.look : look);
    this.step(d, mover, tokens, yaw, dt, holder);
    this.label(d, dt);
    return this.key !== null && this.key !== was;
  }

  private step(d: DiceIn | null, mover: { x: number; y: number } | null, tokens: { x: number; y: number }[], yaw: number, dt: number, holder: { x: number; y: number } | null): void {
    if (d && mover && d.key !== this.key) {
      this.key = d.key;
      // (shaking in the hand a moment ago: let go from where they are)
      const held = this.soon > 0 && d.values.length === this.dice.length && this.dice.every((x) => x.mesh.visible);
      if (held)
        this.dice.forEach((x, i) => {
          this.letGo[i].p.copy(x.mesh.position);
          this.letGo[i].q.copy(x.mesh.quaternion);
        });
      this.lay = layThrow(d.key, d.values, mover, tokens, yaw, held ? this.letGo.map((l) => l.p) : undefined, held ? this.aim : undefined);
      this.ease = held ? 0 : 1;
      this.gone = 0;
      this.at = { x: this.lay.reduce((s, t) => s + t.to.x, 0) / this.lay.length, y: this.lay.reduce((s, t) => s + t.to.z, 0) / this.lay.length };
    }
    if (!d || d.key !== this.key) {
      this.knocking = false;
      if (!d && holder) {
        // In the hand: the two go round each other in the air, tumbling, until the throw comes.
        this.key = null;
        if (!this.held) this.aim = beside(holder, tokens.filter((t) => t !== holder), yaw);
        this.held += dt;
        this.soon = HELD.soon;
        handOver(this.aim, yaw, this.over);
        const k = Math.min(1, this.held / HELD.grow);
        this.dice.forEach((die, i) => {
          die.mesh.visible = true;
          heldAt(i, this.dice.length, this.held, this.over, die.mesh.position, die.mesh.quaternion);
          die.mesh.scale.setScalar(Math.max(0.001, k * (2 - k)));
        });
        this.glowing(0);
        this.gone = 0;
        return;
      }
      this.held = 0;
      this.soon = Math.max(0, this.soon - dt);
      // (the throw is over, or the hand opened with nothing thrown: they shrink away where they are)
      if (this.gone < 1) {
        this.gone = Math.min(1, this.gone + dt / LEAVE);
        const k = 1 - this.gone * this.gone;
        for (const die of this.dice) {
          die.mesh.scale.setScalar(Math.max(0.001, k));
          if (this.gone >= 1) die.mesh.visible = false;
        }
      }
      if (!d) this.key = null;
      return;
    }
    this.held = 0;
    this.soon = 0;
    this.t = d.t;
    const n = this.lay.length;
    // Doubles: a hop toward each other and a glow, once.
    const kn = d.knock !== null && n === 2 ? Math.min(1, d.knock / KNOCK_MS) : null;
    const hop = kn !== null && kn < 1 ? Math.sin(kn * Math.PI) : 0;
    this.knocking = kn !== null && kn < 1;
    // (out of the hand: eased from the shake into the throw's own way)
    const w = this.ease < 1 ? this.ease * this.ease * (3 - 2 * this.ease) : 1;
    this.dice.forEach((die, i) => {
      const th = this.lay[i];
      die.mesh.visible = !!th;
      if (!th) return;
      dieAt(th, d.t, die.mesh.position, die.mesh.quaternion);
      if (w < 1) {
        die.mesh.position.lerpVectors(this.letGo[i].p, die.mesh.position, w);
        die.mesh.quaternion.copy(Q.slerpQuaternions(this.letGo[i].q, die.mesh.quaternion, w));
      }
      die.mesh.scale.setScalar(1);
      if (hop) {
        const other = this.lay[1 - i].to;
        this.pos.copy(other).sub(th.to).setY(0).normalize();
        die.mesh.position.addScaledVector(this.pos, hop * 6);
        die.mesh.position.y += hop * KNOCK_UP;
        die.mesh.rotateOnWorldAxis(X, (i ? -1 : 1) * hop * 0.2);
      }
    });
    this.glowing(hop * 0.26);
    if (this.ease < 1) this.ease = Math.min(1, this.ease + (dt * 1000) / HELD.blend);
  }

  /** Where the dice in play lie, or will: each one's place on the board. */
  get lying(): { x: number; y: number }[] {
    return this.key === null || this.gone >= 1 ? [] : this.lay.map((l) => ({ x: l.to.x, y: l.to.z }));
  }

  /** The sum's sign: it pops out over the dice once they lie, and goes with them. */
  private label(d: DiceIn | null, dt: number): void {
    const mat = this.sum.material;
    const on = !!d && d.key === this.key && d.sum !== undefined && d.t >= SUM_AT && !!this.at;
    if (on) {
      if (d!.sum !== this.said) {
        this.said = d!.sum!;
        this.sayer.write(this.said);
      }
      const p = Math.min(1, (d!.t - SUM_AT) / SUM_IN);
      // (a little past its size and back)
      const c = 1.70158;
      this.pop = 0.55 + 0.45 * (1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2));
      mat.opacity = Math.min(1, p * 4);
      this.sum.position.set(this.at!.x, DIE, this.at!.y);
      this.sum.visible = true;
      this.fading = false;
    } else if (this.sum.visible) {
      mat.opacity = Math.max(0, mat.opacity - dt / LEAVE);
      this.fading = mat.opacity > 0;
      if (!this.fading) this.sum.visible = false;
    }
  }

  /** How big the sum's sign is drawn: `px` high on the screen, where a screen pixel there is `perPx`
   * of the view's own units (a sprite's size is the view's, not the board's: main.ts). */
  sumSize(perPx: number, px: number): void {
    const h = (px / this.sayer.fill) * perPx * this.pop;
    this.sum.scale.set(h * this.sayer.ratio, h, 1);
  }

  /** Shrinking away: the scene isn't at rest yet. */
  get leaving(): boolean {
    return (this.gone > 0 && this.gone < 1) || this.fading;
  }

  /** In the hand, in the air, knocking together or the sum popping out: the scene isn't at rest. */
  get moving(): boolean {
    return this.held > 0 || this.ease < 1 || this.knocking || (this.key !== null && this.t < SUM_AT + SUM_IN + 60);
  }

  /** For tests: each die on the board now, where it is and which face is up. */
  debug(): { x: number; y: number; z: number; up: number; flat: number }[] {
    const up = new Vector3();
    return this.dice
      .filter((d) => d.mesh.visible)
      .map((d) => {
        let best = 1;
        let most = -2;
        for (const [v, n] of Object.entries(FACES)) {
          const y = up.set(n[0], n[1], n[2]).applyQuaternion(d.mesh.quaternion).y;
          if (y > most) {
            most = y;
            best = Number(v);
          }
        }
        return { x: Math.round(d.mesh.position.x), y: +d.mesh.position.y.toFixed(1), z: Math.round(d.mesh.position.z), up: best, flat: +most.toFixed(3) };
      });
  }

  /** For tests: what the sum's sign says (null: it isn't up), and whether the dice are in the hand. */
  debugToss(): { sum: string | null; hand: boolean; look: string } {
    return { sum: this.sum.visible && !this.fading ? this.said : null, hand: this.held > 0, look: this.wears };
  }
}
