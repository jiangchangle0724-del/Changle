// The dancer's skeleton: from a pose (coach/pose.ts: where the hips, hands and feet are) to where each
// bone is, the arms and legs bent to reach (two-bone IK). The sizes are coach/sizes.ts's, which the
// camera's judge shares. On top of the pose, what a body does by itself: the head and chest arrive a
// little after the hips, a landing presses down and springs back, and hands go round the head and the
// chest, never through them. Pure sums (three.js without a page), so the covers (art/) use it too.
import { Bone, Matrix4, Quaternion, Vector3 } from "three";
import type { Pose, V3 } from "../coach/pose";
import { ANKLE_Y, CHEST_Y, FOREARM, HIP_W, HIP_Y, SHIN, SHOULDER_W, SHOULDER_Y, SPINE_Y, THIGH, UPPER_ARM } from "../coach/sizes";
import type { Pack } from "./pack";

export const NECK_Y = SHOULDER_Y + 0.04;
export const HEAD_Y = 0.05;
const HIP_DROP = 0.04;
const DOWN = new Vector3(0, -1, 0);
const SIDES = ["R", "L"] as const;
/** 0 at a, 1 at b, eased (either way round) */
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
type Side = (typeof SIDES)[number];

/** How a dancer differs from the coach's build: a bigger head for the small ones. */
export interface Build {
  head: number;
}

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
  private readonly headInv = new Matrix4();

  /** Into a pose. `dt` in seconds since the last one (0: a still). */
  apply(p: Pose, dt: number) {
    const g = (n: string) => this.b.get(n)!;
    const L = this.lag;
    if (this.fresh || dt <= 0 || dt > 0.25) {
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
    this.headInv.copy(this.head.matrixWorld).invert();
    const chestQ = this.chest.getWorldQuaternion(this.q.chest);
    for (const s of SIDES) this.reach(s, s === "R" ? p.hR : p.hL, s === "R" ? p.sR : p.sL, s === "R" ? p.eR : p.eL, s === "R" ? p.pR : p.pL, chestQ);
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
      const world = this.q.a.premultiply(rootQ);
      g(`foot${s}`).quaternion.copy(shin).invert().multiply(world);
    }
    this.root.updateMatrixWorld(true);
  }

  private reach(s: Side, hand: V3, sh: readonly [number, number], elbow: V3, palmTo: V3, chestQ: Quaternion) {
    const g = (n: string) => this.b.get(n)!;
    // the wrist: between the shoulders plus the pose's offset, in the chest's frame
    const target = this.v.t.set(hand[0], SHOULDER_Y + hand[1] + sh[0], hand[2] + sh[1]);
    // (across the body: these hands are longer than the moves reckoned, so the wrist stops short and the hand lands where it should)
    const over = hand[0] * (s === "R" ? -1 : 1);
    if (over > 0.04) target.x = (s === "R" ? -1 : 1) * (0.04 + (over - 0.04) * 0.42);
    this.aroundChest(target);
    this.chest.localToWorld(target);
    this.aroundHead(target, s === "R" ? 1 : -1);
    const pole = this.v.n.set(...elbow).applyQuaternion(chestQ);
    const fore = this.twoBone(g(`up${s}`), g(`lo${s}`), UPPER_ARM, FOREARM, target, pole);
    // the hand along the forearm, its palm turned where the pose says
    const palm = this.v.c.set(...palmTo).applyQuaternion(chestQ);
    const y = this.v.a.set(0, 1, 0).applyQuaternion(fore);
    const z = this.v.b.copy(palm).addScaledVector(y, -palm.dot(y));
    if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z);
    z.normalize();
    const x = this.v.d.crossVectors(y, z).normalize();
    this.m.makeBasis(x, y, z);
    g(`hand${s}`).quaternion.copy(fore).invert().multiply(this.q.d.setFromRotationMatrix(this.m));
  }

  /** A wrist stays outside the chest (its hand is bigger than the pose's authors reckoned). */
  private aroundChest(t: Vector3) {
    if (t.y > SHOULDER_Y + 0.05 || t.y < -0.30) return;
    const rx = 0.205;
    const rz = 0.185;
    const k = Math.hypot(t.x / rx, t.z / rz);
    if (k >= 1 || t.z < -0.06) return;
    // (out through the front, mostly)
    t.z = Math.max(t.z, rz * Math.sqrt(Math.max(0, 1 - (t.x / rx) ** 2)));
  }

  /**
   * And outside the head, a good deal bigger than the person's the moves were written for, and never
   * in front of the face: hands at the cheeks go beside them, hands at the mouth under the chin, hands
   * on the head on top of it. Blended all the way, so a hand passing by swings round without a jump.
   */
  private aroundHead(world: Vector3, side: number) {
    const { c, h } = this.skull;
    const p = this.v.d.copy(world).applyMatrix4(this.headInv).sub(c);
    const room = 0.078 / this.build.head;
    // (how far in, on a rounded box with room for the hand, reaching a little further in front: 1 on it)
    // (below, hardly any: hands on the shoulders stay there)
    const q = [Math.abs(p.x) / (h.x + room), Math.abs(p.y) / (h.y + (p.y > 0 ? room : 0.012)), (p.z > 0 ? p.z / (h.z + room + 0.085) : -p.z / (h.z + room)) || 0];
    const k = (q[0]! ** 5 + q[1]! ** 5 + q[2]! ** 5) ** 0.2;
    const w = smooth(1.10, 0.90, k);
    if (w <= 0) return;
    const ax = Math.abs(p.x);
    const top = smooth(0.40, 0.85, p.y / h.y) * (1 - smooth(0.75, 1.15, ax / h.x));
    const beside = smooth(0.030, 0.085, ax) * (1 - top);
    const under = Math.max(0, 1 - top - beside);
    const s = p.x === 0 ? side : Math.sign(p.x);
    const x = top * p.x + beside * s * (h.x + room * 0.94) + under * (p.x + side * 0.030);
    const y = top * (h.y + room) + beside * p.y + under * -(h.y + room * 0.42);
    const z = top * Math.max(p.z, 0.02) + beside * Math.min(Math.max(p.z, -0.04), h.z * 0.62) + under * (h.z * 0.80);
    p.set(p.x + (x - p.x) * w, p.y + (y - p.y) * w, p.z + (z - p.z) * w);
    world.copy(p.add(c)).applyMatrix4(this.head.matrixWorld);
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
