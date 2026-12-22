// Everybody on the stage beside the coach: each player's 团子, in the place the room gives it. It drops
// in when they join and hops when they shake their phone; while a dance plays it does the coach's move
// as hard as they're moving (or, with a camera on them, their own), jumps on a beat they hit, and
// stands clapping along while their phone isn't following them. At the results they line up.
import { Color, Vector3 } from "three";
import { poseOf, type Doing } from "../coach/moves";
import { BASE, groove, mix, over } from "../coach/pose";
import { Dancer, type FaceName } from "./dancer";
import { playerDress } from "./dress";
import { handsOf } from "./hands";
import { WRONG_BONES, livePose } from "./live";
import type { Pack } from "./pack";
import type { World } from "./world";

export interface PlayerNow {
  id: string;
  name: string;
  look: number;
  team?: 0 | 1;
  /** how hard they're moving, 0 to 1, already calmed down between beats */
  e: number;
  /** their phone has said nothing for a while */
  quiet: boolean;
  /** their phone isn't following them: they clap along */
  fan: boolean;
  /** when they last hit a beat, and got a gold move (page clock, ms) */
  hitAt: number;
  goldAt: number;
  /** their last beat's rating, 0 to 4 */
  rating: number | null;
  live?: readonly number[];
  wrong?: { mask: number; at: number };
}

/** Where they stand: both sides of the coach, all on its right (the words are on the left), or in a row for the results. */
export type Line = "wings" | "class" | "bow";

/** Where the k-th on a side stands (x out from the middle, z towards the room), nearest first. */
const WING: readonly (readonly [number, number])[] = [
  [1.98, 0.34],
  [2.78, -0.02],
  [1.98, -0.78],
  [2.84, -1.02],
  [3.56, -0.52],
  [2.10, -1.86],
  [3.02, -1.98],
  [3.80, -1.50],
];

export interface Spot {
  x: number;
  z: number;
  s: number;
}

/**
 * Everyone's spot: alternately right and left of the coach (in two teams, Red left and Blue right);
 * bigger when there are few. `wide`: half the width in view at the coach (m), so nobody's cut off on a
 * narrow screen.
 */
export function wings(sides: readonly (1 | -1)[], wide: number): Spot[] {
  const count = { r: 0, l: 0 };
  const most = Math.max(sides.filter((x) => x > 0).length, sides.filter((x) => x < 0).length);
  const s = most <= 1 ? 0.72 : most <= 2 ? 0.66 : most <= 4 ? 0.62 : 0.56;
  const far = Math.max(...WING.slice(0, Math.max(1, most)).map(([x, z]) => x / (1 + -z * 0.15)));
  const k = Math.min(1.06, Math.max(0.42, (wide - 0.36) / far));
  return sides.map((side) => {
    const i = side > 0 ? count.r++ : count.l++;
    const [x, z] = WING[Math.min(i, WING.length - 1)]!;
    return { x: side * x * k, z, s: s * Math.min(1, 0.45 + 0.55 * k + 0.02) };
  });
}

/** A lesson: everybody on the coach's right, in rows of three, each row between the shoulders of the one before it. */
export function rows(n: number, wide: number): Spot[] {
  const from = 1.32;
  const each = Math.max(0.36, (wide * 0.97 - 0.26 - from) / 2);
  const s = Math.min(n <= 3 ? 0.64 : 0.56, each * 1.1);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 3);
    const inRow = Math.min(3, n - row * 3);
    return { x: from + (i % 3) * each + (row % 2 ? each * 0.5 : inRow === 1 ? each : inRow === 2 ? each * 0.5 : 0), z: 0.30 - row * 0.80, s };
  });
}

/** The results: in a row across the front, a second behind it past eight; the middle kept for the star. */
export function bow(n: number, wide: number, star: boolean): Spot[] {
  const front = Math.min(n, 8);
  const row = (m: number, z: number, gap0: number): Spot[] => {
    const inner = star ? 1.02 : 0.34;
    const each = Math.min(0.78, (wide * (1 - z * 0.06) - inner - 0.28) / Math.max(1, Math.ceil(m / 2) - 0.4));
    return Array.from({ length: m }, (_, i) => ({ x: (i % 2 ? -1 : 1) * (inner + gap0 + Math.floor(i / 2) * each), z, s: Math.min(0.72, Math.max(0.46, each * 0.92)) }));
  };
  return [...row(front, 0.62, 0), ...row(n - front, -0.30, 0.3)];
}

class Member {
  readonly at: Spot;
  born: number;
  gone = 0;
  hop = 0;
  hopV = 0;
  squash = 0;
  hitAt = 0;
  goldAt = 0;
  eased: Float32Array | null = null;
  face: FaceName = "smile";
  faceUntil = 0;
  turn = 0;
  key = "";

  constructor(
    readonly dancer: Dancer,
    at: Spot,
    now: number,
  ) {
    this.at = { ...at };
    this.born = now;
  }
}

const RATE_FACE: FaceName[] = ["focus", "smile", "grin", "laugh", "star"];

export class Troupe {
  private readonly all = new Map<string, Member>();
  private readonly tmp = new Vector3();

  constructor(
    private readonly pack: Pack,
    private readonly world: World,
    private readonly reduced: boolean,
  ) {}

  /** How somebody comes on: called as each lands (the page plays a sound). */
  onLand: ((id: string) => void) | null = null;

  frame(o: { players: readonly PlayerNow[]; line: Line; away: boolean; star: string | null; scene: "lobby" | "dance" | "results" | "still"; doing: Doing; p: number; secs: number; local: number; dt: number; wide: number; frac: number }): [number, number, number][] {
    const { players, dt, local, secs } = o;
    const here = new Set(players.map((p) => p.id));
    const rest = o.line === "bow" ? players.filter((p) => p.id !== o.star) : players;
    let spots: Spot[];
    if (o.line === "bow") spots = bow(rest.length, o.wide, true);
    else if (o.line === "class") spots = rows(players.length, o.wide);
    else {
      let k = 0;
      spots = wings(players.map((p) => (p.team !== undefined ? (p.team ? 1 : -1) : k++ % 2 ? -1 : 1)), o.wide);
    }
    // (a song's name in lights: they wait in the wings, and hop on as the dance begins)
    if (o.away) spots = spots.map((q) => ({ ...q, x: q.x + Math.sign(q.x) * 2.2 }));
    const feet: [number, number, number][] = [];
    for (const [i, p] of players.entries()) {
      const starring = o.line === "bow" && p.id === o.star;
      const to = starring ? { x: 0, z: 0.12, s: 1 } : spots[o.line === "bow" ? rest.indexOf(p) : i]!;
      let m = this.all.get(p.id);
      if (!m) {
        m = new Member(new Dancer(this.pack, { small: true, build: { head: 1.30 } }), to, local);
        m.dancer.rim(this.world.rimA, this.world.rimB, 0.85);
        this.world.cast.add(m.dancer.mesh);
        this.all.set(p.id, m);
        if (this.reduced) m.born = local - 10_000;
      }
      m.gone = 0;
      const key = `${p.look}|${p.team ?? ""}`;
      if (key !== m.key) {
        if (m.key) m.hopV = Math.max(m.hopV, 1.8);
        m.key = key;
        m.dancer.wear(playerDress(p.look, p.team));
      }
      const far = Math.hypot(m.at.x - to.x, m.at.z - to.z);
      const k = this.reduced ? 1 : 1 - Math.exp(-dt * 6);
      // (across the stage: round behind the coach)
      const behind = far > 0.7 && (Math.sign(to.x) !== Math.sign(m.at.x) || Math.abs(m.at.x) < 1.1) && o.line !== "bow";
      m.at.x += (to.x - m.at.x) * (behind ? k * 0.6 : k);
      m.at.z += ((behind ? -1.3 : to.z) - m.at.z) * k;
      m.at.s += (to.s - m.at.s) * k;
      if (far > 0.25 && m.hop <= 0.001 && !this.reduced) m.hopV = 1.3;
      this.pose(m, p, o, i, starring);
      this.place(m, dt, local, p);
      m.dancer.rim(this.world.rimA, this.world.rimB, 0.85);
      feet.push([m.at.x + m.dancer.bones.hips.position.x * m.at.s, m.at.z, m.at.s * 0.95 * (1 - Math.min(0.5, m.hop))]);
      void secs;
    }
    for (const [id, m] of this.all) {
      if (here.has(id)) continue;
      m.gone += dt;
      const s = Math.max(0, 1 - m.gone / 0.28);
      m.dancer.mesh.scale.setScalar(Math.max(0.001, m.at.s * s));
      if (s <= 0) {
        this.world.cast.remove(m.dancer.mesh);
        m.dancer.dispose();
        this.all.delete(id);
      }
    }
    return feet;
  }

  private pose(m: Member, p: PlayerNow, o: Parameters<Troupe["frame"]>[0], i: number, starring: boolean) {
    const { local, dt } = o;
    const d = m.dancer;
    const own = o.secs + i * 1.73;
    let pose;
    let doing: Doing = { kind: "idle" };
    if (p.live && (o.scene === "dance" || starring)) {
      if (!m.eased || m.eased.length !== p.live.length) m.eased = Float32Array.from(p.live);
      const k = 1 - Math.exp(-dt / 0.055);
      for (let q = 0; q < p.live.length; q++) m.eased[q]! += (p.live[q]! - m.eased[q]!) * k;
      pose = livePose(m.eased);
      doing = o.doing;
    } else {
      m.eased = null;
      if (o.scene === "dance") {
        const still = groove(over(BASE, {}), o.frac, 0.35);
        if (p.fan) {
          doing = { kind: "clap" };
          pose = mix(still, poseOf(doing, o.frac, own), 0.85, false);
        } else {
          doing = o.doing;
          const e = p.quiet ? 0 : Math.min(1, p.e * 1.45);
          const move = poseOf(o.doing, o.p, o.secs);
          pose = e > 0.995 ? move : mix(still, move, e, false);
          if (e < 0.35) doing = { kind: "idle" };
        }
      } else if (o.scene === "results") {
        doing = starring ? o.doing : { kind: i % 3 === 1 ? "clap" : "cheer" };
        pose = starring ? poseOf(o.doing, o.p, o.secs) : poseOf(doing, (local / 1000) * 1.9 + i * 0.37, own);
      } else {
        // the lobby: shake your phone and your 团子 dances with the coach, as hard as you do
        const e = o.scene === "lobby" ? Math.min(1, Math.max(0, p.e * 1.7 - 0.12)) : 0;
        const idle = poseOf({ kind: "idle" }, 0, own);
        const along: Doing = o.doing.kind === "move" ? o.doing : { kind: "cheer" };
        pose = e > 0.02 ? mix(idle, poseOf(along, along.kind === "move" ? o.p : (local / 1000) * 2.6, own), e, false) : idle;
        if (e > 0.4) doing = along;
      }
    }
    // hands, a face for how it's going
    d.setHands(...handsOf(doing, o.p));
    if (p.hitAt > m.hitAt) {
      m.hitAt = p.hitAt;
      if (!this.reduced && m.hop < 0.03) m.hopV = Math.max(m.hopV, 0.75 + 0.28 * (p.rating ?? 2));
      d.light(HIT, 0.07);
      m.face = RATE_FACE[p.rating ?? 2]!;
      m.faceUntil = local + 700;
    }
    if (p.goldAt > m.goldAt) {
      m.goldAt = p.goldAt;
      d.light(GOLD, 0.75);
      if (!this.reduced && m.hop < 0.12) m.hopV = 2.4;
      m.face = "star";
      m.faceUntil = local + 1400;
    }
    const base: FaceName = o.scene === "results" ? (starring ? "star" : i % 2 ? "laugh" : "grin") : o.scene === "lobby" ? (p.fan ? "smile" : p.e > 0.3 ? "laugh" : "smile") : p.fan ? "smile" : p.quiet ? "sleepy" : p.e > 0.45 ? "grin" : "smile";
    d.setFace(local < m.faceUntil ? m.face : base);
    // a camera player's wrong parts, red a moment
    const w = p.wrong && local - p.wrong.at < 600 ? p.wrong.mask : 0;
    d.tint(w ? WRONG_BONES.flatMap((b, k) => (w & (1 << k) ? b : [])) : null);
    d.frame(pose, dt);
    // turned a little towards the coach while they aren't dancing with everyone
    const turn = o.scene === "dance" && !p.fan ? 0 : starring ? 0 : -Math.sign(m.at.x) * 0.30;
    m.turn += (turn - m.turn) * (1 - Math.exp(-dt * 5));
  }

  /** On the floor, or on the way down to it: dropping in, hopping, a squash as it lands. */
  private place(m: Member, dt: number, local: number, p: PlayerNow) {
    let y = 0;
    const age = (local - m.born) / 1000;
    const FALL = 0.46;
    if (age < FALL) y = 3.1 * (1 - (age / FALL) ** 2);
    else if (age < FALL + 0.05 && m.squash < 0.1) {
      m.squash = 1;
      m.hopV = 2.1;
      this.onLand?.(p.id);
    }
    if (age >= FALL) {
      m.hopV -= 11.5 * dt;
      m.hop = Math.min(0.42, m.hop + m.hopV * dt);
      if (m.hop <= 0) {
        if (m.hopV < -0.9) m.squash = Math.max(m.squash, Math.min(1, -m.hopV / 3.4));
        m.hop = 0;
        m.hopV = Math.max(0, m.hopV);
      }
      y = m.hop;
    }
    m.squash *= Math.exp(-dt * 9);
    const sq = Math.sin(Math.min(1, m.squash) * Math.PI * 0.5) * 0.20;
    const str = age < FALL ? 0.16 : Math.min(0.10, Math.max(0, m.hopV) * 0.03);
    const s = m.at.s;
    const mesh = m.dancer.mesh;
    mesh.scale.set(s * (1 + sq * 0.55 - str * 0.4), s * (1 - sq + str), s * (1 + sq * 0.55 - str * 0.4));
    mesh.position.set(m.at.x, y * s, m.at.z);
    mesh.rotation.y = m.turn;
  }

  /** Where each one's name goes: over the head (world). */
  over(id: string, out: Vector3): Vector3 | null {
    const m = this.all.get(id);
    if (!m || m.gone) return null;
    m.dancer.bones.head.getWorldPosition(out);
    out.y += 0.62 * m.at.s;
    return out;
  }

  scaleOf(id: string): number {
    return this.all.get(id)?.at.s ?? 0.6;
  }

  dispose() {
    for (const m of this.all.values()) {
      this.world.cast.remove(m.dancer.mesh);
      m.dancer.dispose();
    }
    this.all.clear();
    void this.tmp;
  }
}
const HIT = new Color("#ffffff");
const GOLD = new Color("#ffb82e");
