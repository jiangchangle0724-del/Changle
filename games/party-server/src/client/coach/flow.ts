// From one move into the next, the way a dancer goes. The body starts for the next move a little before
// the change, so it's there on count 1 and not half a beat late; and a foot that's standing stays where
// it stands: each move has its own spots for the feet, so a foot keeps the difference until it next
// leaves the floor, and only then goes to where the new move wants it. Nobody's feet slide.
import { feetOf, poseOf, type Doing } from "./moves";
import { clonePose, exaggerate, mix, type Foot, type Pose } from "./pose";

/** How long before a change (beats) the body sets off for the next move. */
export const LEAD = 0.62;
/** With no warning (somebody pressed something): how long it takes to be in the new one. */
const LATE = 0.5;
/** A little step to where it should be: how long it takes (beats), and how far off (m) is worth one. */
const TIDY = 0.5;
const OFF = 0.035;
/** A move that ended off to one side: how much nearer the middle (m) each step brings it, so no step is a leap. */
const HOME = 0.15;

/** What comes next: a move (or a clap), where in its 8-count it starts, and in how many beats. */
export interface Then {
  doing: Doing;
  p: number;
  in: number;
}
export interface Now {
  doing: Doing;
  /** where in the move's 8-count */
  p: number;
  /** goes up by one a beat */
  beat: number;
  then?: Then | null;
}

export const same = (a: Doing, b: Doing) => a.kind === b.kind && (a.kind !== "move" || (b.kind === "move" && a.id === b.id && a.only === b.only)) && (a.kind !== "ready" || (b.kind === "ready" && a.part === b.part));
const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** How far a foot is from where its move has it, on the stage's floor. */
interface Off {
  x: number;
  z: number;
  yaw: number;
  lift: number;
  pitch: number;
  /** what will be left of it when this step's down */
  gx: number;
  gz: number;
  /** how far through its swing it was (0 to 1), or null: it stood */
  u: number | null;
  /** a little step of its own: since which beat */
  step: number | null;
}
const none = (): Off => ({ x: 0, z: 0, yaw: 0, lift: 0, pitch: 0, gx: 0, gz: 0, u: null, step: null });
type Offs = { R: Off; L: Off };
const SIDES = [["R", 1], ["L", -1]] as const;

/** A spot in the body's own frame, on the stage's floor; and back. */
const out = (o: Pose, x: number, z: number): [number, number] => {
  const c = Math.cos(o.turn), s = Math.sin(o.turn);
  return [o.rx + x * c + z * s, o.rz - x * s + z * c];
};
const back = (o: Pose, x: number, z: number): [number, number] => {
  const c = Math.cos(o.turn), s = Math.sin(o.turn);
  const dx = x - o.rx, dz = z - o.rz;
  return [dx * c - dz * s, dx * s + dz * c];
};
const TAU = 2 * Math.PI;
const near = (a: number) => a - TAU * Math.round(a / TAU);

export class Flow {
  private on: Doing | null = null;
  private at = 0;
  private off: Offs = { R: none(), L: none() };
  /** the move it's coming from, as long as it shows; `since`: the change came without warning, at this beat */
  private was: { doing: Doing; off: Offs; since: number | null } | null = null;
  private last: Pose | null = null;

  /** Forget where the feet are: a jump to another moment. */
  still() {
    this.on = null;
    this.was = null;
    this.last = null;
    this.off = { R: none(), L: none() };
  }

  /** The body at this moment. `big`: how much bigger than written its moves are danced. */
  pose(m: Now, secs: number, big = 1): Pose {
    const of = (d: Doing, p: number) => exaggerate(poseOf(d, p, secs), d.kind === "idle" || d.kind === "ready" ? 1 : big);
    const gone = m.beat - this.at;
    this.at = m.beat;
    const soon = m.then && m.then.in < LEAD && m.then.in >= 0 && !same(m.then.doing, m.doing) ? m.then : null;
    const doing = soon ? soon.doing : m.doing;
    const p = soon ? soon.p - soon.in : m.p;
    if (!this.on || !this.last || gone < -0.02 || gone > 1.5) {
      this.still();
      this.on = doing;
    }
    let o = of(doing, p);
    if (!same(doing, this.on!)) {
      // the feet are the next move's from here on, starting from where they are
      this.was = { doing: this.on!, off: this.off, since: soon ? null : m.beat };
      const l = this.last!;
      const from = (f: Foot, t: Foot): Off => {
        const [ax, az] = out(l, f.x, f.z), [bx, bz] = out(o, t.x, t.z);
        return { x: ax - bx, z: az - bz, yaw: near(f.yaw + l.turn - t.yaw - o.turn), lift: f.lift - t.lift, pitch: f.pitch - t.pitch, gx: 0, gz: 0, u: null, step: null };
      };
      this.off = { R: from(l.fR, o.fR), L: from(l.fL, o.fL) };
      this.on = doing;
    }
    this.settle(doing, p, Math.max(0, gone), m.beat);
    this.shift(o, this.off, this.share(doing, p));
    if (this.was) {
      const w = this.was;
      const k = w.since === null ? (soon ? 1 - soon.in / LEAD : 1) : (m.beat - w.since) / LATE;
      if (k >= 1 || k < 0) this.was = null;
      else {
        const old = this.shift(of(w.doing, m.p), w.off, this.share(w.doing, m.p));
        o = this.between(old, o, ease(k));
      }
    }
    this.last = clonePose(o);
    return o;
  }

  /** Old to new, but the feet: they're the new move's already. */
  private between(a: Pose, b: Pose, k: number): Pose {
    // (all the way round is where it started)
    const round = TAU * Math.round((a.turn - b.turn) / TAU);
    const to = round ? { ...b, turn: b.turn + round } : b;
    const o = mix(a, to, k, false);
    const [ax, az] = out(a, a.px, a.pz), [bx, bz] = out(b, b.px, b.pz);
    [o.px, o.pz] = back(o, ax + (bx - ax) * k, az + (bz - az) * k);
    for (const f of ["fR", "fL"] as const) {
      const [x, z] = back(o, ...out(b, b[f].x, b[f].z));
      o[f] = { ...b[f], x, z, yaw: b[f].yaw + near(b.turn - o.turn) };
    }
    return o;
  }

  /** A pose moved onto the feet where they are: each foot by its own difference, the hips by the standing one's. */
  private shift(o: Pose, off: Offs, share: number): Pose {
    const [hx, hz] = out(o, o.px, o.pz);
    let sx = 0, sz = 0;
    for (const [s, side] of SIDES) {
      const d = off[s];
      const f = side > 0 ? o.fR : o.fL;
      const [x, z] = out(o, f.x, f.z);
      const [nx, nz] = back(o, x + d.x, z + d.z);
      const own = d.step === null ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (this.at - d.step) / TIDY)));
      const g: Foot = { x: nx, z: nz, lift: Math.max(0, f.lift + d.lift + 0.055 * own), yaw: f.yaw + d.yaw, pitch: f.pitch + d.pitch - 0.3 * own, ...(f.edge ? { edge: f.edge } : {}) };
      if (side > 0) o.fR = g;
      else o.fL = g;
      const w = side > 0 ? share : 1 - share;
      sx += d.x * w;
      sz += d.z * w;
    }
    [o.px, o.pz] = back(o, hx + sx, hz + sz);
    return o;
  }

  /** How much of the weight is on the screen-right foot. */
  private share(d: Doing, p: number): number {
    const F = feetOf(d);
    return F ? F.share(p) : 0.5;
  }

  /** Each foot's difference goes while the foot's in the air, and only then (all of it, or as much as one step can). */
  private settle(d: Doing, p: number, gone: number, beat: number) {
    const F = feetOf(d);
    const share = F?.share(p) ?? 0.5;
    for (const [s, side] of SIDES) {
      const o = this.off[s];
      const soft = Math.exp(-gone * 7);
      o.lift *= soft;
      o.pitch *= soft;
      const other = this.off[side > 0 ? "L" : "R"];
      const far = Math.hypot(o.x, o.z) + 0.1 * Math.abs(o.yaw);
      if (far < 1e-4 && Math.hypot(other.x, other.z) < 1e-4) {
        o.x = o.z = o.yaw = 0;
        o.u = null;
        o.step = null;
        continue;
      }
      // where this step ends: the middle, or a step nearer to it than the foot that's standing (a move that
      // goes somewhere goes from wherever it starts)
      const aim = () => {
        const l = Math.hypot(other.x, other.z);
        const k = F?.goes ? 1 : l > HOME ? 1 - HOME / l : 0;
        o.gx = other.x * k;
        o.gz = other.z * k;
      };
      const fade = (from: number, to: number) => {
        const keep = (1 - ease(to)) / Math.max(1e-3, 1 - ease(from));
        o.x = o.gx + (o.x - o.gx) * keep;
        o.z = o.gz + (o.z - o.gz) * keep;
        o.yaw *= keep;
      };
      if (o.step !== null) {
        const t = (beat - o.step) / TIDY;
        fade(Math.max(0, t - gone / TIDY), Math.min(1, t));
        if (t >= 1) o.step = null;
        continue;
      }
      if (F) {
        const { u, lean } = F.swing(side, p);
        if (u !== null) {
          const on = o.u !== null && o.u <= u;
          if (!on) aim();
          fade(on ? o.u! : 0, u);
        } else if (o.u !== null) {
          o.x = o.gx;
          o.z = o.gz;
          o.yaw = 0;
        }
        o.u = u;
        // a foot that this move only leans on: with no weight on it, it's put where it should be
        const mine = side > 0 ? share : 1 - share;
        if (u === null && lean !== null && far > OFF && mine < 0.15 && lean < TIDY + 0.1 && other.step === null) {
          aim();
          o.step = beat;
        }
        continue;
      }
      // (a move that's only key frames: its feet are in the air when they're lifted or moving)
      const a = poseOf(d, p - 0.04, 0), b = poseOf(d, p + 0.04, 0);
      const [f, g] = side > 0 ? [a.fR, b.fR] : [a.fL, b.fL];
      const [ax, az] = out(a, f.x, f.z), [bx, bz] = out(b, g.x, g.z);
      const loose = Math.min(1, Math.max((f.lift + g.lift) / 0.04, Math.hypot(bx - ax, bz - az) / 0.08 / 0.35));
      const keep = Math.exp(-9 * loose * gone);
      aim();
      o.x = o.gx + (o.x - o.gx) * keep;
      o.z = o.gz + (o.z - o.gz) * keep;
      o.yaw *= keep;
      // standing still for a while, not where it should: a little step there, one foot after the other
      if (loose < 0.05 && far > OFF && other.step === null && (Math.hypot(other.x, other.z) <= far || side < 0) && !this.busy(d, p)) o.step = beat;
    }
  }

  /** Whether a key-frame move takes its feet anywhere in the next beat. */
  private busy(d: Doing, p: number): boolean {
    const a = poseOf(d, p, 0);
    for (const t of [0.25, 0.5, 0.75, 1]) {
      const b = poseOf(d, p + t, 0);
      for (const f of ["fR", "fL"] as const) {
        const [ax, az] = out(a, a[f].x, a[f].z), [bx, bz] = out(b, b[f].x, b[f].z);
        if (b[f].lift > 0.02 || Math.hypot(bx - ax, bz - az) > 0.03) return true;
      }
    }
    return false;
  }
}
