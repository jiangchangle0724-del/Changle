// A teacher's skeleton: from a pose (coach/pose.ts: where the hips, hands and feet are) to where each of
// its seventy bones is. The arms and legs are bent to reach (two-bone IK) and kept out of everything
// (solve.ts); then what a body does by itself: the shoulders go up with the arms, the forearm turns with
// the palm, the elbows and knees stay round, the toes stay on the floor when the heel comes up, the
// head and chest arrive a little after the hips, and a ponytail swings. In the body's own space: the mesh
// can stand, turn and stretch wherever it's put. No page (the pictures, art/, and the tests use it too).
import { Bone, Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Foot, Pose, V3 } from "../coach/pose";
import { ANKLE_Y, FOREARM, SHIN, SHOULDER_Y, THIGH, UPPER_ARM } from "../coach/sizes";
import { Fingers, FINGERS, POINTS, type Grip } from "./fingers";
import { Arm, CAP, Way, between, field, out, pair, putCap, smooth, solveArms, type Build, type World } from "./solve";
import type { Suit } from "./suit";

/** How much thicker than the figure its clothes are, and what sits on its head (m). */
export interface Fit {
  trunk?: number;
  arms?: number;
  legs?: number;
  /** a skirt: how far down it hangs from the hips, and how wide it is there */
  skirt?: readonly [down: number, wide: number];
}

/** A body's shape, for what its hands stay out of: round bars, each [half its width, up, forwards, how thick] in the chest's space (the last
 * two: the hips'); the neck [up, forwards, up, forwards, thick below, thick above]; the head [x, up, forwards, x, up, forwards, thick, thick] in
 * its own. Measured off the two of them (art/coach/human.py), skin and hair. */
interface Shape {
  trunk: readonly (readonly [number, number, number, number])[];
  neck: readonly [number, number, number, number, number, number];
  head: readonly (readonly [number, number, number, number, number, number, number, number])[];
  arm: readonly [number, number, number];
  leg: readonly [number, number, number];
}
const SHAPES: { girl: Shape; boy: Shape } = {
  girl: {
    trunk: [[0.114, 0.257, -0.021, 0.079], [0.064, 0.157, 0.004, 0.107], [0.050, 0.124, 0.050, 0.050], [0.044, 0.010, 0.009, 0.083], [0.055, 0.107, 0.014, 0.084], [0.076, -0.012, -0.003, 0.102]],
    neck: [0.342, -0.024, 0.427, -0.011, 0.060, 0.040],
    head: [[0, 0.136, -0.012, 0, 0.136, 0.018, 0.093, 0.093], [-0.030, 0.066, 0.062, 0.030, 0.066, 0.062, 0.046, 0.046], [0, 0.034, 0.036, 0, 0.012, 0.070, 0.046, 0.034]],
    arm: [0.048, 0.038, 0.027],
    leg: [0.092, 0.056, 0.038],
  },
  boy: {
    trunk: [[0.112, 0.265, -0.022, 0.079], [0.062, 0.154, 0.001, 0.111], [0.034, 0.063, 0.005, 0.106], [0.028, -0.037, 0.014, 0.097], [0.028, 0.071, 0.014, 0.096], [0.033, -0.036, 0.001, 0.109]],
    neck: [0.273, -0.024, 0.434, -0.013, 0.066, 0.048],
    head: [[0, 0.142, -0.018, 0, 0.142, 0.014, 0.094, 0.094], [-0.030, 0.066, 0.058, 0.030, 0.066, 0.058, 0.049, 0.049], [0, 0.034, 0.030, 0, 0.010, 0.066, 0.049, 0.037]],
    arm: [0.056, 0.046, 0.032],
    leg: [0.099, 0.062, 0.046],
  },
};
/** And the figure the moves were made on: a bigger head, a slimmer trunk. A hand put on it, or near it, goes as near the real one. */
const MADE = (b: number): { trunk: Shape["trunk"]; neck: Shape["neck"]; head: Shape["head"] } => ({
  trunk: [[0.095 + b, 0.238, -0.013, 0.050], [0.044 + b, 0.135, -0.007, 0.101], [0.050 + b * 0.6, 0.124 + b, 0.050 - b * 0.7, 0.050], [0.036, -0.030, -0.002, 0.099], [0.048, 0.020, -0.004, 0.100], [0.054, -0.030, -0.022, 0.100]],
  neck: [0.270, -0.012, 0.400, 0.004, 0.050, 0.047],
  head: [[0, 0.136, -0.008, 0, 0.138, -0.004, 0.133, 0.133], [-0.030, 0.076, 0.034, 0.030, 0.076, 0.034, 0.092, 0.092], [0, 0, 0.048, 0, 0.026, 0.048, 0.044, 0.044]],
});

const SIDES = ["R", "L"] as const;
type Side = (typeof SIDES)[number];
const HIP_DROP = 0.04;
const UP = new Vector3(0, 1, 0);

/** A value that follows another on a spring: it overshoots a little and settles. */
class Spring {
  x = 0;
  private v = 0;
  constructor(
    private readonly k: number,
    private readonly damp: number,
  ) {}
  to(target: number, dt: number): number {
    const n = Math.min(8, Math.max(1, Math.ceil(dt / 0.012)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * this.k - this.v * this.damp) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x: number) {
    this.x = x;
    this.v = 0;
  }
}

interface Node {
  bone: Bone;
  parent: number;
  /** where it is in its parent at rest, and turned */
  at: Vector3;
  turn: Quaternion;
  /** as it stands in the model */
  restQ: Quaternion;
  /** in the body's space, this frame */
  p: Vector3;
  q: Quaternion;
}

interface Tail {
  nodes: number[];
  len: number[];
  pts: Vector3[];
  was: Vector3[];
  stiff: number;
  damp: number;
}

export class Body {
  readonly list: Bone[];
  readonly inverses: Matrix4[];
  readonly root: Bone;
  readonly head: Bone;
  readonly hips: Bone;
  readonly chest: Bone;
  readonly build: Build;
  readonly arms = { R: new Arm(1), L: new Arm(-1) };
  private readonly round = { R: new Way(), L: new Way() };
  readonly fingers: { R: Fingers; L: Fingers };
  /** what a hand stays out of, this frame */
  readonly world: World;
  /** how many times the arms are gone over: fewer for a small dancer on a slow device */
  rounds = 9;
  private readonly n: Node[];
  private readonly at = new Map<string, number>();
  private readonly lag = { hYaw: new Spring(260, 20), hPitch: new Spring(220, 15), hRoll: new Spring(200, 13), cRoll: new Spring(320, 24), press: new Spring(420, 17) };
  private readonly tails: Tail[];
  private fresh = true;
  private lastFeet = { R: 0, L: 0 };
  private pressure = 0;
  private fit: Fit = {};
  private readonly shape: Shape;
  private readonly made: ReturnType<typeof MADE>;
  private readonly was = { trunk: new Float64Array(CAP * 7), head: new Float64Array(CAP * 3) };
  private readonly hat: Suit["hat"];
  private readonly shoulderW: number;
  private readonly hipW: number;
  private readonly restArm: { R: Vector3; L: Vector3 };
  private readonly restLeg: { R: Vector3; L: Vector3 };

  constructor(
    suit: Suit,
    private readonly o: { head?: number } = {},
  ) {
    this.list = suit.joints.map((j) => {
      const b = new Bone();
      b.name = j.name;
      return b;
    });
    suit.joints.forEach((j, i) => this.at.set(j.name, i));
    this.inverses = suit.joints.map((j) => new Matrix4().compose(new Vector3(...j.at), new Quaternion(...j.turn), new Vector3(1, 1, 1)).invert());
    this.n = suit.joints.map((j, i) => {
      const at = new Vector3(...j.at);
      const restQ = new Quaternion(...j.turn);
      const turn = restQ.clone();
      if (j.parent >= 0) {
        const p = suit.joints[j.parent]!;
        const inv = new Quaternion(...p.turn).invert();
        at.sub(new Vector3(...p.at)).applyQuaternion(inv);
        turn.premultiply(inv);
        this.list[j.parent]!.add(this.list[i]!);
      }
      return { bone: this.list[i]!, parent: j.parent, at, turn, restQ, p: new Vector3(...j.at), q: restQ.clone() };
    });
    const bone = (n: string) => this.list[this.at.get(n)!]!;
    this.root = bone("root");
    this.head = bone("head");
    this.hips = bone("hips");
    this.chest = bone("chest");
    this.head.scale.setScalar(o.head ?? 1);
    this.shape = SHAPES[suit.who === "boy" ? "boy" : "girl"];
    // (his shoulders and ribs are broader)
    this.made = MADE(suit.who === "boy" ? 0.014 : 0);
    this.hat = suit.hat;
    this.shoulderW = this.node("shR").at.x;
    this.hipW = this.node("thR").at.x;
    this.build = { upper: UPPER_ARM, fore: FOREARM, thigh: THIGH, shin: SHIN, armR: this.shape.arm, legR: this.shape.leg, palm: 0.0145, hand: 1, shoe: 0.047 };
    this.fingers = { R: new Fingers(suit.joints, "R", this.build.palm), L: new Fingers(suit.joints, "L", this.build.palm) };
    const down = (s: string) => new Vector3(0, -1, 0).applyQuaternion(this.node(s).restQ);
    this.restArm = { R: down("upR"), L: down("upL") };
    this.restLeg = { R: down("thR"), L: down("thL") };
    this.world = { trunk: new Float64Array(CAP * 10), trunkN: 0, head: new Float64Array(CAP * 5), headN: 0, legs: new Float64Array(CAP * 6), legsN: 0, front: [0, 0, 1] };
    this.tails = suit.chains.map((c) => {
      const nodes = c.bones.map((b) => this.at.get(b)!);
      const len = nodes.map((_, i) => (i + 1 < nodes.length ? this.n[nodes[i + 1]!]!.at.length() : c.len));
      return { nodes, len, pts: [...nodes, 0].map(() => new Vector3()), was: [...nodes, 0].map(() => new Vector3()), stiff: c.stiff, damp: c.damp };
    });
  }

  private node(name: string): Node {
    return this.n[this.at.get(name)!]!;
  }
  bone(name: string): Bone {
    return this.list[this.at.get(name)!]!;
  }
  /** Where a bone is this frame, in the body's space. */
  where(name: string): Vector3 {
    return this.node(name).p;
  }
  /** Which way it's turned, in the body's space. */
  way(name: string): Quaternion {
    return this.node(name).q;
  }
  /** Where a bone is as the model stands. */
  rest(name: string): Vector3 {
    return new Vector3().setFromMatrixPosition(this.m.copy(this.inverses[this.at.get(name)!]!).invert());
  }

  /** What it's wearing. */
  wear(f: Fit) {
    this.fit = f;
    const a = (f.arms ?? 0) + 0.004, l = (f.legs ?? 0) + 0.003;
    const { arm, leg } = this.shape;
    this.build.armR = [arm[0] + a, arm[1] + a, arm[2] + a * 0.6];
    this.build.legR = [leg[0] + l, leg[1] + l, leg[2] + l];
  }

  /** Forget how it was moving: a jump to another moment, or a still picture. */
  still() {
    this.fresh = true;
  }

  private readonly v = { a: new Vector3(), b: new Vector3(), c: new Vector3(), d: new Vector3(), e: new Vector3() };
  private readonly q = { a: new Quaternion(), b: new Quaternion(), c: new Quaternion() };
  private readonly m = new Matrix4();

  /** a bone that turns in its parent like this (its place: where it's joined, moved by `by`) */
  private turned(name: string, x: number, y: number, z: number, by?: readonly [number, number, number]) {
    const n = this.node(name);
    const p = this.n[n.parent]!;
    n.q.copy(p.q).multiply(this.q.a.setFromEuler(EULER.set(x, y, z, "YXZ")));
    n.p.copy(n.at);
    if (by) n.p.set(n.p.x + by[0], n.p.y + by[1], n.p.z + by[2]);
    n.p.applyQuaternion(p.q).add(p.p);
  }

  /** Into a pose, its hands in these shapes. `dt` in seconds since the last one (0: a still). */
  apply(p: Pose, dt: number, grips: readonly [Grip, Grip] = ["open", "open"]) {
    const L = this.lag;
    const jump = this.fresh || dt <= 0 || dt > 0.25;
    if (jump) {
      L.hYaw.set(p.hYaw);
      L.hPitch.set(p.hPitch);
      L.hRoll.set(p.hRoll);
      L.cRoll.set(p.cRoll);
      L.press.set(0);
      this.pressure = 0;
      this.lastFeet = { R: p.fR.lift, L: p.fL.lift };
      this.fresh = false;
    }
    // a foot that comes down presses the body for a moment; it springs back
    const step = dt > 0 ? dt : 0.016;
    for (const s of SIDES) {
      const lift = s === "R" ? p.fR.lift : p.fL.lift;
      const fell = Math.max(0, this.lastFeet[s] - lift) / step;
      if (lift < 0.02 && fell > 0.4) this.pressure = Math.min(1, this.pressure + Math.min(0.55, fell * 0.10));
      this.lastFeet[s] = lift;
    }
    this.pressure *= Math.exp(-step * 14);
    const press = jump ? 0 : L.press.to(this.pressure * 0.045, dt);
    const hYaw = jump ? p.hYaw : L.hYaw.to(p.hYaw, dt);
    const hPitch = (jump ? p.hPitch : L.hPitch.to(p.hPitch, dt)) + press * 1.6;
    const hRoll = jump ? p.hRoll : L.hRoll.to(p.hRoll, dt);
    const cRoll = jump ? p.cRoll : L.cRoll.to(p.cRoll, dt);

    // ---- the trunk
    const root = this.node("root");
    root.p.set(p.rx, 0, p.rz);
    root.q.setFromAxisAngle(UP, p.turn);
    const feet = { R: { ...p.fR }, L: { ...p.fL } };
    this.apart(feet.R, feet.L);
    this.turned("hips", p.pitch, p.yaw, p.roll, [p.px, p.py - press, p.pz]);
    this.node("hips").p.y = this.reach(feet);
    this.turned("spine", p.cPitch * 0.4, p.cYaw * 0.4, cRoll * 0.4);
    this.turned("chest", p.cPitch * 0.6, p.cYaw * 0.6, cRoll * 0.6);
    this.turned("neck", hPitch * 0.4, hYaw * 0.4, hRoll * 0.4);
    this.turned("head", hPitch * 0.6, hYaw * 0.6, hRoll * 0.6);
    this.bodies();
    this.legs(p, feet);
    // ---- the arms
    const k = jump ? 1 : 1 - Math.exp(-dt / 0.045);
    this.fingers.R.to(grips[0], k);
    this.fingers.L.to(grips[1], k);
    this.ask("R", p.hR, p.pR, p.eR, p.sR, p.qR);
    this.ask("L", p.hL, p.pL, p.eL, p.sL, p.qL);
    const f = this.v.a.set(0, 0, 1).applyQuaternion(this.node("chest").q);
    this.world.front = [f.x, f.y, f.z];
    solveArms(this.arms.R, this.arms.L, this.world, this.build, this.rounds);
    for (const s of SIDES) this.round[s].ease(this.arms[s], this.build, jump ? 0 : dt);
    this.set("R");
    this.set("L");
    for (const t of this.tails) this.swing(t, jump ? 0 : dt);
    this.write();
  }

  // ---------- what hands stay out of

  private put(c: Float64Array, i: number, of: Node, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb = ra) {
    const a = this.v.a.set(ax, ay, az).applyQuaternion(of.q).add(of.p);
    const b = this.v.b.set(bx, by, bz).applyQuaternion(of.q).add(of.p);
    putCap(c, i * CAP, a.x, a.y, a.z, b.x, b.y, b.z, ra, rb);
  }

  private bodies() {
    const w = this.world;
    const chest = this.node("chest");
    const hips = this.node("hips");
    const head = this.node("head");
    const e = this.fit.trunk ?? 0;
    const { trunk, neck: N, head: h } = this.shape;
    // the shoulders, the ribs, the chest's front, the waist, the hips, the seat; the neck
    const T = w.trunk;
    trunk.forEach(([x, y, z, r], i) => this.put(T, i, i < 4 ? chest : hips, -x, y, z, x, y, z, r + e * (i === 0 ? 0.5 : i < 4 ? 0.8 : 0.5)));
    this.put(T, 6, chest, 0, N[0], N[1], 0, N[2], N[3], N[4], N[5]);
    w.trunkN = 7;
    if (this.fit.skirt) {
      const [d, r] = this.fit.skirt;
      this.put(T, 7, hips, -0.055, -0.04 - d, 0, 0.055, -0.04 - d, 0, r - 0.055);
      w.trunkN = 8;
    }
    // the head: its round back and top with the hair, the face, the jaw; a hat
    const H = w.head;
    const k = this.o.head ?? 1;
    h.forEach((c, i) => this.put(H, i, head, c[0] * k, c[1] * k, c[2] * k, c[3] * k, c[4] * k, c[5] * k, c[6] * k, c[7] * k));
    w.headN = 3;
    if (this.hat) {
      const [y0, y1, r] = this.hat;
      this.put(H, 3, head, 0, y0 * k, -0.010, 0, y1 * k, -0.010, r * k, r * 0.9 * k);
      w.headN = 4;
    }
    // the same of the figure the moves were made on
    const M = this.made, was = this.was;
    M.trunk.forEach(([x, y, z, r], i) => this.put(was.trunk, i, i < 4 ? chest : hips, -x, y, z, x, y, z, r + e * (i < 4 ? 0.8 : 0.5)));
    this.put(was.trunk, 6, chest, 0, M.neck[0], M.neck[1], 0, M.neck[2], M.neck[3], M.neck[4], M.neck[5]);
    M.head.forEach((c, i) => this.put(was.head, i, head, c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]));
  }

  /** A place for a hand, on or near the figure the moves were made on: as near this body. */
  private beside(p: Vector3) {
    const w = this.world, was = this.was;
    for (const [old, n, now, m] of [[was.trunk, 7, w.trunk, 7], [was.head, 3, w.head, 3]] as const) {
      const d = field(old, n, p.x, p.y, p.z);
      const k = smooth(0.15, 0.05, d);
      if (k <= 0) continue;
      for (let i = 0; i < 2; i++) {
        const by = (d - field(now, m, p.x, p.y, p.z)) * k;
        p.set(p.x + out.x * by, p.y + out.y * by, p.z + out.z * by);
        if (k < 1) break;
      }
    }
  }

  // ---------- legs

  private readonly leg = { R: limb(), L: limb() };
  private readonly shoeCaps = new Float64Array(CAP * 2);

  /** How high the hips can be with both legs reaching their feet: a wide step takes them down, no foot comes off the floor for it. */
  private reach(feet: { R: Foot; L: Foot }): number {
    const root = this.node("root");
    const hips = this.node("hips");
    let y = hips.p.y;
    for (const s of SIDES) {
      const f = feet[s];
      const h = this.v.a.set((s === "R" ? 1 : -1) * this.hipW, -HIP_DROP, 0).applyQuaternion(hips.q);
      const a = this.v.b.set(f.x, this.stand(f), f.z).applyQuaternion(root.q).add(root.p);
      const dx = a.x - hips.p.x - h.x, dz = a.z - hips.p.z - h.z;
      const l = THIGH + SHIN - 0.004;
      const top = a.y + Math.sqrt(Math.max(0.06, l * l - dx * dx - dz * dz)) - h.y;
      // the lower of the two, without a corner
      y = -Math.log(Math.exp(-70 * (y - top)) + 1) / 70 + top;
    }
    return y;
  }

  private legs(p: Pose, feet: { R: Foot; L: Foot }) {
    const root = this.node("root");
    const hips = this.node("hips");
    const C = this.world.legs;
    this.world.legsN = 4;
    const b = this.build;
    const F = this.v.e.set(0, 0, 1).applyQuaternion(hips.q).clone();
    const O = this.v.d.set(1, 0, 0).applyQuaternion(hips.q).clone();
    for (const s of SIDES) {
      const f = feet[s];
      const g = this.leg[s];
      g.sw = 0;
      const a = this.v.a.set(f.x, this.stand(f), f.z).applyQuaternion(root.q).add(root.p);
      g.ax = a.x;
      g.ay = a.y;
      g.az = a.z;
    }
    for (let it = 0; it < 4; it++) {
      for (const s of SIDES) {
        const side = s === "R" ? 1 : -1;
        const h = this.v.a.set(side * this.hipW, -HIP_DROP, 0).applyQuaternion(hips.q).add(hips.p);
        const g = this.leg[s];
        // the knee over the toes, turned out a little (as the hips see it, whichever way they're turned)
        const yaw = (feet[s].yaw - p.yaw) * 0.8 + side * 0.10;
        const pole = this.v.b.copy(F).multiplyScalar(Math.cos(yaw)).addScaledVector(O, Math.sin(yaw));
        this.bend(h, g, pole, THIGH, SHIN);
        const i = s === "R" ? 0 : 2;
        // (a thigh's more in front of its bone than behind it)
        putCap(C, i * CAP, h.x + g.ox * 0.024, h.y + g.oy * 0.024, h.z + g.oz * 0.024, g.kx + g.ox * 0.011, g.ky + g.oy * 0.011, g.kz + g.oz * 0.011, b.legR[0], b.legR[1]);
        putCap(C, (i + 1) * CAP, g.kx, g.ky, g.kz, g.ax, g.ay, g.az, b.legR[1], b.legR[2]);
      }
      if (it === 3) break;
      // knees and shins apart: the knees turn out of each other's way
      let any = false;
      for (const [i, j] of PAIRS) {
        const d = between(C, i * CAP, C, j * CAP) + 0.014;
        if (d >= 0) continue;
        any = true;
        const l = pair.gap > 1e-4 ? pair.gap : 1;
        const [nx, ny, nz] = pair.gap > 1e-4 ? [pair.x / l, pair.y / l, pair.z / l] : [F.x, F.y, F.z];
        for (const [s, sign, w] of [["R", 1, i === 0 ? pair.s : 1 - pair.s], ["L", -1, j === 2 ? pair.t : 1 - pair.t]] as const) {
          const g = this.leg[s];
          const c = (-d * 0.5 * sign * (nx * g.gx + ny * g.gy + nz * g.gz) * w) / (g.gx * g.gx + g.gy * g.gy + g.gz * g.gz + 0.0015);
          g.sw = Math.min(0.9, Math.max(-0.9, g.sw + c));
        }
      }
      if (!any) it = 2;
    }
    for (const s of SIDES) this.plant(s, feet[s], root.q);
  }

  /** Two shoes side by side, never one in the other; crossed, one leg goes in front. */
  private apart(R: Foot, L: Foot) {
    const over = smooth(0.06, -0.06, R.x - L.x);
    if (over > 0) {
      const d = R.z - L.z;
      const least = 0.19 * over;
      if (Math.abs(d) < least) {
        const k = ((d >= -0.01 ? least : -least) - d) / 2;
        R.z += k;
        L.z -= k;
      }
    }
    const S = this.shoeCaps;
    const r = this.build.shoe;
    for (let it = 0; it < 3; it++) {
      for (const [f, o] of [[R, 0], [L, CAP]] as const) {
        const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
        putCap(S, o, f.x - s * 0.016, f.lift, f.z - c * 0.016, f.x + s * 0.146, f.lift, f.z + c * 0.146, r, r);
      }
      const d = between(S, 0, S, CAP);
      if (d >= 0) return;
      let { x, z } = pair;
      // (which way: as they are; if they're on one spot, their own sides)
      x += 0.02 * Math.sign(R.x - L.x || 1);
      const l = Math.hypot(x, z) || 1;
      const k = (-d * 0.5) / l;
      R.x += x * k;
      R.z += z * k;
      L.x -= x * k;
      L.z -= z * k;
    }
  }

  /** How high the ankle is for this foot: tipped up on its heel, or up on its toes, it still stands on the floor. */
  private stand(f: Foot): number {
    const a = f.pitch;
    const heel = ANKLE_Y * Math.cos(a) + 0.052 * Math.sin(a);
    const ball = ANKLE_Y * Math.cos(a) - 0.110 * Math.sin(a);
    // (tipped over on its outer edge, that edge is what it stands on)
    const e = f.edge ?? 0;
    const edge = e > 0 ? ANKLE_Y * Math.cos(e) + 0.042 * Math.sin(e) : 0;
    const low = Math.max(heel, ball, edge);
    return Math.max(low, ANKLE_Y + f.lift);
  }

  /** two bones from h to the ankle, the knee towards the pole and turned aside by `sw` */
  private bend(h: Vector3, g: Limb, pole: Vector3, l1: number, l2: number) {
    const to = this.v.c.set(g.ax, g.ay, g.az).sub(h);
    let d = to.length() || 1e-6;
    to.divideScalar(d);
    const most = l1 + l2 - 0.0015;
    if (d > most) {
      d = most;
      g.ax = h.x + to.x * d;
      g.ay = h.y + to.y * d;
      g.az = h.z + to.z * d;
    }
    d = Math.max(d, 0.2);
    const cos = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const sin = Math.sqrt(1 - cos * cos);
    const n = this.v.d.copy(pole).addScaledVector(to, -pole.dot(to));
    if (n.lengthSq() < 1e-8) n.set(0, 0, 1).addScaledVector(to, -to.z);
    n.normalize();
    const m = this.v.e.crossVectors(to, n);
    const c = Math.cos(g.sw), s = Math.sin(g.sw), r = l1 * sin;
    g.kx = h.x + to.x * l1 * cos + (n.x * c + m.x * s) * r;
    g.ky = h.y + to.y * l1 * cos + (n.y * c + m.y * s) * r;
    g.kz = h.z + to.z * l1 * cos + (n.z * c + m.z * s) * r;
    g.gx = (m.x * c - n.x * s) * r;
    g.gy = (m.y * c - n.y * s) * r;
    g.gz = (m.z * c - n.z * s) * r;
    // (which way the knee sticks out, bent or straight)
    [g.ox, g.oy, g.oz] = [n.x * c + m.x * s, n.y * c + m.y * s, n.z * c + m.z * s];
  }

  /** a leg's bones where its knee and ankle are; its foot, and its toes flat when the heel's up */
  private plant(s: Side, f: Foot, rootQ: Quaternion) {
    const g = this.leg[s];
    const th = this.node(`th${s}`);
    const kn = this.node(`kn${s}`);
    const foot = this.node(`foot${s}`);
    const toe = this.node(`toe${s}`);
    const hips = this.node("hips");
    th.p.copy(th.at).applyQuaternion(hips.q).add(hips.p);
    kn.p.set(g.kx, g.ky, g.kz);
    foot.p.set(g.ax, g.ay, g.az);
    // swung from how it stands in the model
    this.swung(th, hips.q, this.restLeg[s], this.v.a.copy(kn.p).sub(th.p).normalize());
    // the kneecap faces the way the knee goes
    this.rolled(th, this.v.b.set(g.ox, g.oy, g.oz), 1.25);
    const shin = this.v.a.copy(foot.p).sub(kn.p).normalize().applyQuaternion(this.q.a.copy(th.q).invert());
    kn.q.copy(th.q).multiply(this.q.b.setFromUnitVectors(DOWN, shin));
    foot.q.copy(rootQ).multiply(this.q.a.setFromAxisAngle(UP, f.yaw)).multiply(this.q.b.setFromAxisAngle(this.v.a.set(1, 0, 0), -f.pitch));
    if (f.edge) foot.q.multiply(this.q.b.setFromAxisAngle(this.v.a.set(0, 0, 1), (s === "R" ? -1 : 1) * f.edge));
    // (a foot in the air lets its toes hang a little)
    const low = smooth(0.10, 0.02, f.lift);
    const bend = f.pitch < 0 ? Math.min(0.75, -f.pitch) * low : 0;
    toe.q.copy(foot.q).multiply(this.q.a.setFromAxisAngle(this.v.a.set(1, 0, 0), -bend));
    toe.p.copy(toe.at).applyQuaternion(foot.q).add(foot.p);
    this.half(`hp${s}`, hips.q, th, `th${s}`);
    this.half(`kh${s}`, th.q, kn, `kn${s}`);
  }

  // ---------- arms

  private ask(s: Side, hand: V3, palm: V3, elbow: V3, sh: readonly [number, number], fingers?: V3) {
    const a = this.arms[s];
    const side = s === "R" ? 1 : -1;
    const chest = this.node("chest");
    // an arm that goes up takes its shoulder up and in; one that reaches forward takes it along
    const up = smooth(-0.12, 0.52, hand[1]);
    const fwd = smooth(0.18, 0.50, hand[2]);
    const across = smooth(0.0, 0.25, -hand[0] * side);
    const sx = side * (this.shoulderW - 0.012 * up - 0.018 * across);
    // (hanging, a shoulder drops a little)
    const sy = SHOULDER_Y + sh[0] + 0.030 * up - 0.020 * smooth(-0.10, -0.42, hand[1]);
    const sz = sh[1] + 0.022 * fwd + 0.014 * across - 0.006 * up;
    const S = this.v.a.set(sx, sy, sz).applyQuaternion(chest.q).add(chest.p);
    const T = this.v.b.set(hand[0], SHOULDER_Y + hand[1] + sh[0], hand[2] + sh[1]).applyQuaternion(chest.q).add(chest.p);
    this.beside(T);
    [a.sx, a.sy, a.sz] = [S.x, S.y, S.z];
    [a.tx, a.ty, a.tz] = [T.x, T.y, T.z];
    const E = this.v.c.set(elbow[0], elbow[1], elbow[2]).applyQuaternion(chest.q);
    [a.ex, a.ey, a.ez] = [E.x, E.y, E.z];
    const N = this.v.d.set(palm[0], palm[1], palm[2]).applyQuaternion(chest.q);
    [a.nx, a.ny, a.nz] = [N.x, N.y, N.z];
    a.fk = 0;
    if (fingers) {
      const l = Math.hypot(...fingers);
      if (l > 0.02) {
        const F = this.v.e.set(fingers[0], fingers[1], fingers[2]).divideScalar(l).applyQuaternion(chest.q);
        [a.fx, a.fy, a.fz] = [F.x, F.y, F.z];
        a.fk = Math.min(1, l);
      }
    }
    a.hand = this.fingers[s].points;
    a.points = POINTS;
  }

  /** an arm's bones where the solver put its elbow, wrist and hand */
  private set(s: Side) {
    const a = this.arms[s];
    const chest = this.node("chest");
    const sh = this.node(`sh${s}`);
    const up = this.node(`up${s}`);
    const lo = this.node(`lo${s}`);
    const fo = this.node(`fo${s}`);
    const wr = this.node(`wr${s}`);
    const hand = this.node(`hand${s}`);
    sh.p.set(a.sx, a.sy, a.sz);
    sh.q.copy(chest.q);
    up.p.copy(sh.p);
    lo.p.set(a.cx, a.cy, a.cz);
    hand.p.set(a.wx, a.wy, a.wz);
    this.swung(up, chest.q, this.restArm[s], this.v.a.copy(lo.p).sub(up.p).normalize());
    this.m.makeBasis(this.v.a.fromArray(a.X), this.v.b.fromArray(a.Y), this.v.c.fromArray(a.Z));
    hand.q.setFromRotationMatrix(this.m);
    const d = this.v.a.copy(hand.p).sub(lo.p).normalize();
    // the inside of the elbow faces the way the forearm folds (a straight arm: as it hangs)
    const u = this.v.c.copy(lo.p).sub(up.p).normalize();
    const fold = this.v.b.copy(d).addScaledVector(u, -d.dot(u));
    const bent = fold.length();
    if (bent > 0.05) this.rolled(up, fold.divideScalar(bent), 1.55, smooth(0.08, 0.42, bent));
    lo.q.copy(up.q).multiply(this.q.b.setFromUnitVectors(DOWN, this.v.b.copy(d).applyQuaternion(this.q.a.copy(up.q).invert())));
    // how far the hand's turned round the forearm from how it hangs in the model: part of it all the way up
    const rest = this.node(`hand${s}`).turn;
    const rel = this.q.c.copy(lo.q).invert().multiply(hand.q).multiply(this.q.a.copy(rest).invert());
    let twist = 2 * Math.atan2(rel.y, rel.w);
    if (twist > Math.PI) twist -= 2 * Math.PI;
    if (twist < -Math.PI) twist += 2 * Math.PI;
    twist = Math.min(2.4, Math.max(-2.4, twist));
    // (a forearm turns so far by itself; the rest of it, and some of it while the arm's straight, is the whole arm's)
    const over = twist - Math.min(1.25, Math.max(-1.25, twist));
    const arm = over * 0.7 + (twist - over) * 0.30 * (1 - smooth(0.08, 0.42, bent));
    up.q.multiply(this.q.a.setFromAxisAngle(UP, arm));
    lo.q.copy(up.q).multiply(this.q.b.setFromUnitVectors(DOWN, this.v.b.copy(hand.p).sub(lo.p).normalize().applyQuaternion(this.q.a.copy(up.q).invert())));
    twist -= arm;
    fo.q.copy(lo.q).multiply(this.q.a.setFromAxisAngle(UP, twist * 0.5));
    fo.p.copy(lo.p).lerp(hand.p, 0.5);
    wr.q.copy(lo.q).multiply(this.q.a.setFromAxisAngle(UP, twist));
    wr.p.copy(hand.p);
    this.half(`dl${s}`, sh.q, up, `up${s}`);
    this.half(`el${s}`, up.q, lo, `lo${s}`);
    const F = this.fingers[s];
    for (let f = 0; f < 5; f++) {
      for (let k = 0; k < 3; k++) {
        const n = this.node(`${FINGERS[f]}${k}${s}`);
        const p = this.n[n.parent]!;
        n.q.copy(p.q).multiply(F.turns[f * 3 + k]!);
        n.p.copy(n.at).applyQuaternion(p.q).add(p.p);
      }
    }
  }

  /** a limb's bone turned from how it stands in the model to where it points, without a twist */
  private swung(n: Node, parentQ: Quaternion, rest: Vector3, dir: Vector3) {
    const local = this.v.c.copy(dir).applyQuaternion(this.q.c.copy(parentQ).invert()).normalize();
    n.q.copy(parentQ).multiply(this.q.b.setFromUnitVectors(rest, local)).multiply(n.restQ);
  }

  /** a limb's bone turned round itself, so what faces the front as the model stands faces this way: no further than `most`, and only `k` of it */
  private rolled(n: Node, to: Vector3, most: number, k = 1) {
    const axis = this.v.d.set(0, 1, 0).applyQuaternion(n.q);
    // (the front, in this bone's own space as it stands)
    const was = this.v.e.set(0, 0, 1).applyQuaternion(this.q.c.copy(n.restQ).invert()).applyQuaternion(n.q);
    was.addScaledVector(axis, -was.dot(axis)).normalize();
    const t = TO.copy(to).addScaledVector(axis, -to.dot(axis));
    if (t.lengthSq() < 1e-6) return;
    t.normalize();
    let a = Math.atan2(CROSS.crossVectors(was, t).dot(axis), was.dot(t));
    // (near half a turn either way is as good: less and less of it, so it never jumps)
    a = Math.min(most, Math.max(-most, a)) * smooth(Math.PI, Math.PI - 0.7, Math.abs(a)) * k;
    n.q.multiply(this.q.c.setFromAxisAngle(UP, a));
  }

  /** a half-way bone: between how it would be if the joint were straight, and the bone past it */
  private half(name: string, straight: Quaternion, past: Node, pastName: string) {
    const n = this.node(name);
    const was = this.q.c.copy(straight).multiply(this.node(pastName).turn);
    n.q.copy(was).slerp(past.q, 0.5);
    n.p.copy(past.p);
  }

  // ---------- what swings by itself

  private swing(t: Tail, dt: number) {
    const first = this.n[t.nodes[0]!]!;
    const top = this.n[first.parent]!;
    const from = this.v.a.copy(first.at).multiplyScalar(this.o.head ?? 1).applyQuaternion(top.q).add(top.p);
    const n = t.nodes.length;
    const settle = dt <= 0;
    const steps = settle ? 40 : Math.min(6, Math.max(1, Math.ceil(dt / 0.009)));
    const h = settle ? 0.012 : dt / steps;
    if (settle) {
      // where it'd hang with nothing moving
      let q = this.q.a.copy(top.q);
      t.pts[0]!.copy(from);
      for (let i = 0; i < n; i++) {
        q = q.multiply(this.n[t.nodes[i]!]!.turn);
        t.pts[i + 1]!.set(0, -t.len[i]!, 0).applyQuaternion(q).add(t.pts[i]!);
      }
      for (let i = 0; i <= n; i++) t.was[i]!.copy(t.pts[i]!);
    }
    const start = this.v.b.copy(t.pts[0]!);
    for (let k = 1; k <= steps; k++) {
      t.pts[0]!.copy(start).lerp(from, k / steps);
      const q = this.q.a.copy(top.q);
      for (let i = 0; i < n; i++) {
        const a = t.pts[i]!;
        const b = t.pts[i + 1]!;
        const w = t.was[i + 1]!;
        const node = this.n[t.nodes[i]!]!;
        // it keeps going, falls, is held back by the air, and pulled to its own shape
        const drag = Math.exp(-t.damp * h);
        const x = b.x + (b.x - w.x) * drag, y = b.y + (b.y - w.y) * drag - 5.5 * h * h, z = b.z + (b.z - w.z) * drag;
        w.copy(b);
        b.set(x, y, z);
        const shape = this.q.b.copy(q).multiply(node.turn);
        const goal = this.v.c.set(0, -t.len[i]!, 0).applyQuaternion(shape).add(a);
        b.lerp(goal, 1 - Math.exp(-t.stiff * h * (1.15 - (0.75 * i) / n)));
        // out of the back and the head
        const T = this.world;
        for (const [c, m] of [[T.trunk, T.trunkN], [T.head, T.headN]] as const) {
          const d = field(c, m, b.x, b.y, b.z) - 0.018;
          if (d < 0 && i > 0) b.set(b.x - out.x * d, b.y - out.y * d, b.z - out.z * d);
        }
        const l = this.v.d.copy(b).sub(a);
        const len = l.length() || 1;
        b.copy(a).addScaledVector(l, t.len[i]! / len);
        // this bone's turn: its own shape's, swung to where it points
        const dir = this.v.c.copy(b).sub(a).normalize().applyQuaternion(this.q.c.copy(shape).invert());
        q.copy(shape).multiply(this.q.c.setFromUnitVectors(DOWN, dir));
        node.q.copy(q);
        node.p.copy(a);
      }
    }
  }

  /** every bone's place in its parent, for three.js */
  private write() {
    for (const n of this.n) {
      if (n.parent < 0) {
        n.bone.position.copy(n.p);
        n.bone.quaternion.copy(n.q);
        continue;
      }
      const p = this.n[n.parent]!;
      const inv = this.q.a.copy(p.q).invert();
      n.bone.position.copy(n.p).sub(p.p).applyQuaternion(inv);
      n.bone.quaternion.copy(inv).multiply(n.q);
    }
    this.root.updateMatrixWorld(true);
  }
}

const DOWN = new Vector3(0, -1, 0);
const TO = new Vector3();
const CROSS = new Vector3();
/** a leg: its ankle, how far its knee's turned aside, the knee, which way it goes as it turns, and which way it sticks out */
const limb = () => ({ ax: 0, ay: 0, az: 0, sw: 0, kx: 0, ky: 0, kz: 0, gx: 0, gy: 0, gz: 0, ox: 0, oy: 0, oz: 1 });
type Limb = ReturnType<typeof limb>;
const EULER = new Euler();
const PAIRS = [[1, 3], [0, 3], [1, 2]] as const;
