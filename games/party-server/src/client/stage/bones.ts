// The dancer's skeleton: from a pose (coach/pose.ts: where the hips, hands and feet are) to where each
// bone is, the arms and legs bent to reach (two-bone IK). The sizes are coach/sizes.ts's, which the
// camera's judge shares. On top of the pose, what a body does by itself: the head and chest arrive a
// little after the hips, a landing presses down and springs back, and hands go round the head and the
// chest, never through them (solve.ts, as the teachers' do; a 团子's head is a good deal bigger than the
// person's the moves were written for). Pure sums (three.js without a page), so the covers (art/) use it too.
import { Bone, Matrix4, Quaternion, Vector3 } from "three";
import type { Pose } from "../coach/pose";
import { ANKLE_Y, CHEST_Y, FOREARM, HIP_W, HIP_Y, SHIN, SHOULDER_W, SHOULDER_Y, SPINE_Y, THIGH, UPPER_ARM } from "../coach/sizes";
import type { HandShape } from "./hands";
import type { Pack } from "./pack";
import { Arm, CAP, Way, putCap, solveArms, type Build as Limbs, type World } from "./solve";

export const NECK_Y = SHOULDER_Y + 0.04;
export const HEAD_Y = 0.05;
const HIP_DROP = 0.04;
const DOWN = new Vector3(0, -1, 0);
const SIDES = ["R", "L"] as const;
type Side = (typeof SIDES)[number];

/** How a dancer differs from the coach's build: a bigger head for the small ones. */
export interface Build {
  head: number;
}

/** Its limbs, sleeves and trouser legs and all; its mittens. */
const LIMBS: Limbs = { upper: UPPER_ARM, fore: FOREARM, thigh: THIGH, shin: SHIN, armR: [0.076, 0.068, 0.052], legR: [0.100, 0.086, 0.066], palm: 0.036, hand: 1.18, shoe: 0.074 };
/** the mittens' own points to keep out of things (x, y, z, how thick): the palm's sides and middle, then the fingertips, the thumb's */
const PALM = [0.040, -0.100, 0.002, 0.034, -0.040, -0.100, 0.002, 0.034, 0, -0.055, 0.004, 0.038];
const MITTENS: Record<HandShape, Float64Array> = {
  open: Float64Array.from([...PALM, 0.004, -0.190, 0.018, 0.026, 0.066, -0.176, 0.016, 0.026, -0.070, -0.170, 0.016, 0.026, 0.112, -0.092, 0.028, 0.026]),
  fist: Float64Array.from([...PALM, 0, -0.112, 0.040, 0.034, 0.034, -0.108, 0.036, 0.032, -0.034, -0.108, 0.036, 0.032, 0.020, -0.080, 0.064, 0.026]),
  point: Float64Array.from([...PALM, 0, -0.112, 0.040, 0.034, 0.032, -0.208, 0.008, 0.026, -0.034, -0.108, 0.036, 0.032, 0.020, -0.080, 0.064, 0.026]),
  thumb: Float64Array.from([...PALM, 0, -0.112, 0.040, 0.034, 0.034, -0.108, 0.036, 0.032, -0.034, -0.108, 0.036, 0.032, 0.140, -0.066, 0.022, 0.026]),
  vee: Float64Array.from([...PALM, -0.026, -0.206, 0.010, 0.026, 0.060, -0.200, 0.010, 0.026, -0.034, -0.108, 0.036, 0.032, 0.020, -0.080, 0.064, 0.026]),
};
const mirrored = (a: Float64Array) => a.map((x, i) => (i % 4 ? x : -x));
const MITTENS_L = Object.fromEntries(Object.entries(MITTENS).map(([k, v]) => [k, mirrored(v)])) as Record<HandShape, Float64Array>;

/** A value that follows another on a spring: it overshoots a little and settles. */
class Spring {
  x = 0;
  private v = 0;
  constructor(
    private readonly k: number,
    private readonly damp: number,
  ) {}
  to(target: number, dt: number): number {
    // (in small steps, so a slow frame can't throw it)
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

export class Bones {
  readonly list: Bone[];
  readonly inverses: Matrix4[];
  readonly root: Bone;
  readonly head: Bone;
  readonly chest: Bone;
  readonly hips: Bone;
  private readonly b = new Map<string, Bone>();
  private readonly lag = { hYaw: new Spring(260, 20), hPitch: new Spring(220, 15), hRoll: new Spring(200, 13), cRoll: new Spring(320, 24), press: new Spring(420, 17) };
  private fresh = true;
  private lastFeet = { R: 0, L: 0 };
  private pressure = 0;
  /** half the head, and its middle from the head's bone */
  private readonly skull: { c: Vector3; h: Vector3 };
  readonly arms = { R: new Arm(1), L: new Arm(-1) };
  /** what a hand stays out of, this frame */
  readonly solid: World = { trunk: new Float64Array(CAP * 8), trunkN: 0, head: new Float64Array(CAP * 4), headN: 0, legs: new Float64Array(CAP * 4), legsN: 0, front: [0, 0, 1] };
  /** how many times the arms are gone over, at most: it's a long way round that head */
  rounds = 14;
  private readonly round = { R: new Way(), L: new Way() };

  constructor(
    pack: Pack,
    private readonly build: Build = { head: 1 },
  ) {
    this.list = pack.bones.map((x) => {
      const b = new Bone();
      b.name = x.name;
      this.b.set(x.name, b);
      return b;
    });
    this.inverses = pack.bones.map((x) => new Matrix4().compose(new Vector3(...x.at), new Quaternion(...x.turn), new Vector3(1, 1, 1)).invert());
    const g = (n: string) => this.b.get(n)!;
    this.root = g("root");
    this.hips = g("hips");
    this.chest = g("chest");
    this.head = g("head");
    this.root.add(g("hips"));
    g("hips").add(g("spine"), g("thR"), g("thL"));
    g("spine").add(g("chest"));
    g("chest").add(g("neck"), g("shR"), g("shL"));
    g("neck").add(g("head"));
    for (const s of SIDES) {
      g(`sh${s}`).add(g(`up${s}`));
      g(`up${s}`).add(g(`lo${s}`));
      g(`lo${s}`).add(g(`hand${s}`));
      g(`th${s}`).add(g(`kn${s}`));
      g(`kn${s}`).add(g(`foot${s}`));
      g(`lo${s}`).position.set(0, -UPPER_ARM, 0);
      g(`hand${s}`).position.set(0, -FOREARM, 0);
      g(`th${s}`).position.set((s === "R" ? 1 : -1) * HIP_W, -HIP_DROP, 0);
      g(`kn${s}`).position.set(0, -THIGH, 0);
      g(`foot${s}`).position.set(0, -SHIN, 0);
    }
    for (const n of ["hips", "spine", "chest", "neck", "head"]) g(n).rotation.order = "YXZ";
    g("spine").position.set(0, SPINE_Y, 0);
    g("chest").position.set(0, CHEST_Y, 0);
    g("neck").position.set(0, NECK_Y, 0);
    g("head").position.set(0, HEAD_Y, 0);
    g("head").scale.setScalar(build.head);
    const at = pack.bones.find((x) => x.name === "head")!.at;
    this.skull = { c: new Vector3(pack.head.c[0] - at[0], pack.head.c[1] - at[1], pack.head.c[2] - at[2]), h: new Vector3(...pack.head.h) };
  }

  bone(name: string): Bone {
    return this.b.get(name)!;
  }

  /** Forget how it was moving: a jump to another moment, or a still picture. */
  still() {
    this.fresh = true;
  }

  private readonly v = { a: new Vector3(), b: new Vector3(), c: new Vector3(), d: new Vector3(), n: new Vector3(), t: new Vector3() };
  private readonly q = { a: new Quaternion(), b: new Quaternion(), c: new Quaternion(), d: new Quaternion(), chest: new Quaternion(), hip: new Quaternion(), root: new Quaternion() };
  private readonly m = new Matrix4();

  /** Into a pose, its hands in these shapes. `dt` in seconds since the last one (0: a still). */
  apply(p: Pose, dt: number, hands: readonly [HandShape, HandShape] = ["open", "open"]) {
    const g = (n: string) => this.b.get(n)!;
    const L = this.lag;
    const still = this.fresh || dt <= 0 || dt > 0.25;
    if (still) {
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
    const press = dt > 0 && dt <= 0.25 ? L.press.to(this.pressure * 0.045, dt) : 0;
    const hYaw = dt > 0 ? L.hYaw.to(p.hYaw, dt) : p.hYaw;
    const hPitch = (dt > 0 ? L.hPitch.to(p.hPitch, dt) : p.hPitch) + press * 1.6;
    const hRoll = dt > 0 ? L.hRoll.to(p.hRoll, dt) : p.hRoll;
    const cRoll = dt > 0 ? L.cRoll.to(p.cRoll, dt) : p.cRoll;

    this.root.position.set(p.rx, 0, p.rz);
    this.root.rotation.set(0, p.turn, 0);
    g("hips").position.set(p.px, HIP_Y + p.py - press, p.pz);
    g("hips").rotation.set(p.pitch, p.yaw, p.roll);
    g("spine").rotation.set(p.cPitch * 0.4, p.cYaw * 0.4, cRoll * 0.4);
    g("chest").rotation.set(p.cPitch * 0.6, p.cYaw * 0.6, cRoll * 0.6);
    g("neck").rotation.set(hPitch * 0.3, hYaw * 0.3, hRoll * 0.3);
    this.head.rotation.set(hPitch * 0.7, hYaw * 0.7, hRoll * 0.7);
    for (const s of SIDES) {
      const sh = s === "R" ? p.sR : p.sL;
      g(`sh${s}`).position.set((s === "R" ? 1 : -1) * SHOULDER_W, SHOULDER_Y + sh[0], sh[1]);
    }
    // (what it stands on first: the turntable may have turned since)
    this.root.updateWorldMatrix(true, true);
    const hipQ = this.hips.getWorldQuaternion(this.q.hip);
    const rootQ = this.root.getWorldQuaternion(this.q.root);
    for (const s of SIDES) {
      const f = s === "R" ? p.fR : p.fL;
      const side = s === "R" ? 1 : -1;
      const target = this.root.localToWorld(this.v.t.set(f.x, ANKLE_Y + f.lift, f.z));
      const pole = this.v.n.set(side * 0.18, 0, 1).applyQuaternion(hipQ);
      const shin = this.twoBone(g(`th${s}`), g(`kn${s}`), THIGH, SHIN, target, pole);
      // the foot flat (or tipped by its pitch), turned by its yaw
      this.q.a.setFromAxisAngle(this.v.a.set(0, 1, 0), f.yaw).multiply(this.q.b.setFromAxisAngle(this.v.b.set(1, 0, 0), -f.pitch));
      if (f.edge) this.q.a.multiply(this.q.b.setFromAxisAngle(this.v.b.set(0, 0, 1), -side * f.edge));
      const world = this.q.a.premultiply(rootQ);
      g(`foot${s}`).quaternion.copy(shin).invert().multiply(world);
    }
    this.root.updateMatrixWorld(true);
    this.reach(p, hands, still ? 0 : dt);
    this.root.updateMatrixWorld(true);
  }

  /** a capsule between two places on a bone, in the body's own space */
  private put(c: Float64Array, i: number, of: Bone, a: readonly [number, number, number], b: readonly [number, number, number], ra: number, rb = ra) {
    const p = of.localToWorld(this.v.a.set(...a)).applyMatrix4(this.toBody);
    const q = of.localToWorld(this.v.b.set(...b)).applyMatrix4(this.toBody);
    putCap(c, i * CAP, p.x, p.y, p.z, q.x, q.y, q.z, ra, rb);
  }
  private readonly toBody = new Matrix4();

  /** Both arms where the pose wants them, or as near as the head, the chest, the legs and each other let them. */
  private reach(p: Pose, hands: readonly [HandShape, HandShape], dt: number) {
    const g = (n: string) => this.b.get(n)!;
    const w = this.solid;
    // (everything in the space the body stands in: the mesh may be small, turned, squashed)
    const top = this.root.parent;
    this.toBody.copy(top ? top.matrixWorld : IDENTITY).invert();
    const inv = this.q.a.setFromRotationMatrix(this.m.extractRotation(top ? top.matrixWorld : IDENTITY)).invert();
    const T = w.trunk;
    this.put(T, 0, this.chest, [-0.110, 0.190, -0.004], [0.110, 0.190, -0.004], 0.078);
    this.put(T, 1, this.chest, [-0.056, 0.100, 0.004], [0.056, 0.100, 0.004], 0.118);
    this.put(T, 2, this.chest, [-0.044, -0.060, 0.006], [0.044, -0.060, 0.006], 0.118);
    this.put(T, 3, this.hips, [-0.050, 0.010, -0.004], [0.050, 0.010, -0.004], 0.116);
    this.put(T, 4, this.hips, [-0.060, -0.050, -0.010], [0.060, -0.050, -0.010], 0.114);
    w.trunkN = 5;
    // the head, a rounded box
    const { c, h } = this.skull;
    const r = h.z * 0.92;
    const k = this.build.head;
    for (let i = 0; i < 3; i++) {
      const y = c.y + (i - 1) * (h.y - r);
      this.put(w.head, i, this.head, [-(h.x - r), y, c.z], [h.x - r, y, c.z], (r + 0.012) * k);
    }
    w.headN = 3;
    for (const [i, s] of SIDES.entries()) {
      this.put(w.legs, i, g(`th${s}`), [0, 0, 0], [0, -THIGH, 0], LIMBS.legR[0], LIMBS.legR[1]);
    }
    w.legsN = 2;
    const chestQ = this.chest.getWorldQuaternion(this.q.chest).premultiply(inv);
    const f = this.v.c.set(0, 0, 1).applyQuaternion(chestQ);
    w.front = [f.x, f.y, f.z];
    w.beside = this.build.head > 1.1 ? 1 : 0;
    for (const s of SIDES) {
      const a = this.arms[s];
      const [hand, palm, elbow, sh] = s === "R" ? [p.hR, p.pR, p.eR, p.sR] : [p.hL, p.pL, p.eL, p.sL];
      const S = g(`up${s}`).getWorldPosition(this.v.a).applyMatrix4(this.toBody);
      [a.sx, a.sy, a.sz] = [S.x, S.y, S.z];
      const t = this.chest.localToWorld(this.v.t.set(hand[0], SHOULDER_Y + hand[1] + sh[0], hand[2] + sh[1])).applyMatrix4(this.toBody);
      [a.tx, a.ty, a.tz] = [t.x, t.y, t.z];
      const e = this.v.d.set(...elbow).applyQuaternion(chestQ);
      [a.ex, a.ey, a.ez] = [e.x, e.y, e.z];
      const n = this.v.n.set(...palm).applyQuaternion(chestQ);
      [a.nx, a.ny, a.nz] = [n.x, n.y, n.z];
      a.fk = 0;
      a.hand = (s === "R" ? MITTENS : MITTENS_L)[s === "R" ? hands[0] : hands[1]];
      a.points = 7;
    }
    solveArms(this.arms.R, this.arms.L, w, LIMBS, this.rounds);
    for (const s of SIDES) {
      const a = this.arms[s];
      this.round[s].ease(a, LIMBS, dt);
      const up = g(`up${s}`);
      const lo = g(`lo${s}`);
      const upQ = this.q.b.copy(chestQ);
      const d = this.v.a.set(a.cx - a.sx, a.cy - a.sy, a.cz - a.sz).normalize();
      up.quaternion.setFromUnitVectors(DOWN, d.applyQuaternion(this.q.c.copy(upQ).invert()));
      upQ.multiply(up.quaternion);
      const e = this.v.b.set(a.wx - a.cx, a.wy - a.cy, a.wz - a.cz).normalize();
      lo.quaternion.setFromUnitVectors(DOWN, e.applyQuaternion(this.q.c.copy(upQ).invert()));
      upQ.multiply(lo.quaternion);
      this.m.makeBasis(this.v.a.fromArray(a.X), this.v.b.fromArray(a.Y), this.v.c.fromArray(a.Z));
      g(`hand${s}`).quaternion.copy(upQ).invert().multiply(this.q.d.setFromRotationMatrix(this.m));
    }
  }

  /**
   * Two-bone IK: turn `upper` (along its own -y, `l1` long) and `lower` (at its end, `l2` long) so the
   * end of `lower` is at `target`, bending towards `pole`. Returns lower's turn in the world. It's
   * swung from hanging straight down as its own body sees it, so a sleeve or a trouser leg goes round
   * with a body that turns, rather than being wrung.
   */
  private twoBone(upper: Bone, lower: Bone, l1: number, l2: number, target: Vector3, pole: Vector3): Quaternion {
    const A = upper.getWorldPosition(this.v.a);
    const to = this.v.b.copy(target).sub(A);
    const scale = upper.getWorldScale(this.v.c).x || 1;
    let d = to.length() / scale;
    if (d < 1e-5) to.set(0, -1, 0);
    to.normalize();
    d = Math.min(l1 + l2 - 0.002, Math.max(Math.abs(l1 - l2) + 0.01, d));
    const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const sinA = Math.sqrt(1 - cosA * cosA);
    const n = this.v.c.copy(pole).addScaledVector(to, -pole.dot(to));
    if (n.lengthSq() < 1e-8) n.set(0, 0, 1).addScaledVector(to, -to.z);
    n.normalize();
    const upperDir = this.v.d.copy(to).multiplyScalar(cosA).addScaledVector(n, sinA);
    // (from the elbow to the end, both along these directions)
    const lowerDir = this.v.a.copy(to).multiplyScalar(d).addScaledVector(upperDir, -l1).normalize();
    const parent = upper.parent!.getWorldQuaternion(this.q.b);
    upper.quaternion.setFromUnitVectors(DOWN, upperDir.applyQuaternion(this.q.c.copy(parent).invert()));
    const upperWorld = this.q.a.copy(parent).multiply(upper.quaternion);
    const local = lowerDir.applyQuaternion(this.q.b.copy(upperWorld).invert()).normalize();
    lower.quaternion.setFromUnitVectors(DOWN, local);
    upper.updateWorldMatrix(false, true);
    return this.q.c.copy(upperWorld).multiply(lower.quaternion);
  }
}
const IDENTITY = new Matrix4();
