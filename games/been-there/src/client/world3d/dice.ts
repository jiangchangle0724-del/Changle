// The dice, real ones: thrown from the viewer's side of the table onto the board beside the team that
// threw, tumbling, hitting the board three times, each lower, and coming to rest on the roll (the
// faces up are the throw's, the same on every screen). Where they are is worked out from the time
// since they left the hand, not stepped frame by frame: a screen that comes in late sees them where
// they are by then, and one that comes in after sees them lying there.
import { CanvasTexture, Color, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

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
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

/**
 * Lay a throw out: `values` thrown by the team standing at `mover` (board units, the table unturned),
 * the camera's `yaw`, everyone's tokens at `tokens`. The dice come from the viewer's side and lie on
 * the board's inner band beside the thrower, clear of the tokens, on whichever side has room.
 */
export function layThrow(key: number, values: number[], mover: { x: number; y: number }, tokens: { x: number; y: number }[], yaw: number): Throw[] {
  const r = rand(key * 7919 + 13);
  const phi = Math.atan2(mover.y, mover.x);
  const toViewer = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const n = values.length;
  // Beside the thrower: the nearest stretch of the band with room, the viewer's side of it for choice.
  let best = { score: -Infinity, a: phi };
  for (const d of [24, -24, 38, -38, 52, -52, 68, -68, 90, -90]) {
    const a = phi + d * RAD;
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
    // (the nearest stretch that's clear; of the two sides, the viewer's; none clear, the roomiest)
    const score = (room >= CLEAR ? 1000 : room) - Math.abs(d) * 2 + 20 * (Math.cos(a) * toViewer.x + Math.sin(a) * toViewer.z);
    if (score > best.score) best = { score, a };
  }
  const a = best.a;
  const out: Throw[] = [];
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * (DIE + 12);
    const rad = BAND + (r() - 0.5) * 10;
    const to = new Vector3(Math.cos(a) * rad - Math.sin(a) * o, HALF, Math.sin(a) * rad + Math.cos(a) * o);
    // Let go on the viewer's side, a little to one side: it flies in over the near edge of the board.
    const back = toViewer.clone().applyAxisAngle(Y, (r() - 0.5) * 30 * RAD);
    const from = to.clone().addScaledVector(back, BACK * (0.92 + r() * 0.16));
    from.y = HIGH * (0.9 + r() * 0.2);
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

const M = new Matrix4();
const SPIN = new Quaternion();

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

/** A face of a die: its pips on ivory, the one and the four red (as Chinese dice, and art/dice.tsx). */
function face(v: number, c: { face: string; edge: string; pip: string; red: string }): CanvasTexture {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!;
  const bg = g.createRadialGradient(S * 0.36, S * 0.3, S * 0.1, S * 0.5, S * 0.5, S * 0.86);
  bg.addColorStop(0, c.face);
  bg.addColorStop(1, c.edge);
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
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

/** The dice on the board: one or two, made once and thrown again and again. */
export class Dice3D {
  root = new Group();
  private dice: { mesh: Mesh; mats: MeshStandardMaterial[] }[] = [];
  private key: number | null = null;
  private lay: Throw[] = [];
  private gone = 1;
  private glow = new Color("#ffcf7a");
  private pos = new Vector3();
  /** Where the dice of the throw in play lie (the middle of them, board units), for the page's sum. */
  at: { x: number; y: number } | null = null;

  constructor(colors: { face: string; edge: string; pip: string; red: string }) {
    const geo = new RoundedBoxGeometry(DIE, DIE, DIE, 4, DIE * 0.14);
    const faces = [1, 2, 3, 4, 5, 6].map((v) => face(v, colors));
    for (let i = 0; i < 2; i++) {
      const mats = SIDES.map((v) => new MeshStandardMaterial({ map: faces[v - 1], roughness: 0.32, metalness: 0, emissive: this.glow, emissiveIntensity: 0 }));
      const mesh = new Mesh(geo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.root.add(mesh);
      this.dice.push({ mesh, mats });
    }
  }

  /**
   * A frame. `d`: the throw in play (null: none, the dice leave). `mover`: where its thrower stands,
   * `tokens` where everyone does (board units), `yaw` the camera's, `dt` seconds since the last frame.
   * True: a new throw has just been laid out (`at` says where).
   */
  update(d: DiceIn | null, mover: { x: number; y: number } | null, tokens: { x: number; y: number }[], yaw: number, dt: number): boolean {
    const was = this.key;
    this.step(d, mover, tokens, yaw, dt);
    return this.key !== null && this.key !== was;
  }

  private step(d: DiceIn | null, mover: { x: number; y: number } | null, tokens: { x: number; y: number }[], yaw: number, dt: number): void {
    if (d && mover && d.key !== this.key) {
      this.key = d.key;
      this.lay = layThrow(d.key, d.values, mover, tokens, yaw);
      this.gone = 0;
      this.at = { x: this.lay.reduce((s, t) => s + t.to.x, 0) / this.lay.length, y: this.lay.reduce((s, t) => s + t.to.z, 0) / this.lay.length };
    }
    if (!d || d.key !== this.key) {
      // (the throw is over: they shrink away where they lie)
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
    const n = this.lay.length;
    // Doubles: a hop toward each other and a glow, once.
    const kn = d.knock !== null && n === 2 ? Math.min(1, d.knock / KNOCK_MS) : null;
    const hop = kn !== null && kn < 1 ? Math.sin(kn * Math.PI) : 0;
    this.dice.forEach((die, i) => {
      const th = this.lay[i];
      die.mesh.visible = !!th;
      if (!th) return;
      dieAt(th, d.t, die.mesh.position, die.mesh.quaternion);
      die.mesh.scale.setScalar(1);
      if (hop) {
        const other = this.lay[1 - i].to;
        this.pos.copy(other).sub(th.to).setY(0).normalize();
        die.mesh.position.addScaledVector(this.pos, hop * 6);
        die.mesh.position.y += hop * KNOCK_UP;
        die.mesh.rotateOnWorldAxis(X, (i ? -1 : 1) * hop * 0.2);
      }
      for (const m of die.mats) m.emissiveIntensity = hop * 0.26;
    });
  }

  /** Shrinking away: the scene isn't at rest yet. */
  get leaving(): boolean {
    return this.gone > 0 && this.gone < 1;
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
}
