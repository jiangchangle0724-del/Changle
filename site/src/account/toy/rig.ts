/**
 * The toy's joints, how its skin goes with them, and how a pose (a row of numbers) turns them. The
 * numbers are chased by springs, so any move can turn into any other at any moment, and everything
 * arrives with a little too much enthusiasm.
 */
import { Bone, BufferAttribute, Quaternion, Vector3, type BufferGeometry } from "three";

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** where the joints are when it stands at rest (its left is +x) */
export const JOINT = { hips: V(0, 0.4, 0), chest: V(0, 0.58, 0), neck: V(0, 0.9, 0), shoulder: V(0.185, 0.79, 0), elbow: V(0.345, 0.635, 0.005), wrist: V(0.455, 0.487, 0.032), hand: V(0.505, 0.42, 0.045), hip: V(0.125, 0.37, 0), ankle: V(0.136, 0.13, 0) } as const;

const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** bones, in the order the skin counts them */
export const BONES = ["hips", "chest", "armL", "foreL", "armR", "foreR", "legL", "footL", "legR", "footR"] as const;

/** From the file's four numbers a point (arm, forearm, leg, foot) to three.js's four bones a point. */
export function weigh(g: BufferGeometry, pos: Float32Array, rig: Uint8Array) {
  const n = pos.length / 3;
  const idx = new Uint8Array(n * 4);
  const wgt = new Uint8Array(n * 4);
  const w = new Float32Array(10);
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3];
    const y = pos[v * 3 + 1];
    const arm = rig[v * 4] / 255;
    const fore = rig[v * 4 + 1] / 255;
    const leg = rig[v * 4 + 2] / 255;
    const foot = rig[v * 4 + 3] / 255;
    const body = Math.max(0, 1 - arm - leg);
    const up = step(0.42, 0.68, y);
    const left = step(-0.035, 0.035, x);
    w[0] = body * (1 - up);
    w[1] = body * up;
    w[x > 0 ? 2 : 4] = arm * (1 - fore);
    w[x > 0 ? 3 : 5] = arm * fore;
    w[x > 0 ? 4 : 2] = 0;
    w[x > 0 ? 5 : 3] = 0;
    w[6] = leg * left * (1 - foot);
    w[7] = leg * left * foot;
    w[8] = leg * (1 - left) * (1 - foot);
    w[9] = leg * (1 - left) * foot;
    // the four that matter most, adding up to 255
    const top = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => w[b] - w[a]).slice(0, 4);
    const sum = top.reduce((s, i) => s + w[i], 0) || 1;
    let rest = 255;
    for (let k = 3; k >= 0; k--) {
      const q = k ? Math.round((w[top[k]] / sum) * 255) : rest;
      rest -= q;
      idx[v * 4 + k] = top[k];
      wgt[v * 4 + k] = q;
    }
  }
  g.setAttribute("skinIndex", new BufferAttribute(idx, 4));
  g.setAttribute("skinWeight", new BufferAttribute(wgt, 4, true));
}

/**
 * A pose, in degrees and the toy's own units. An arm is where its upper and lower halves point:
 * `up` 0 hangs down, 90 straight out, 150 overhead; `fwd` 0 to the side, 90 to the front.
 */
export const P = {
  // the whole toy: these follow the move exactly (a jump has to be a jump)
  x: 0, y: 1, z: 2, yaw: 3, pitch: 4, roll: 5, /** taller (+) or squashed (-) */ sq: 6,
  // from here on, sprung
  hipP: 7, hipY: 8, hipR: 9, chP: 10, chY: 11, chR: 12, hdP: 13, hdY: 14, hdR: 15,
  Lu: 16, Lf: 17, Lu2: 18, Lf2: 19, Ru: 20, Rf: 21, Ru2: 22, Rf2: 23,
  legLs: 24, legLo: 25, legRs: 26, legRo: 27, ftL: 28, ftR: 29,
} as const;
export const DIRECT = 7;
export const SIZE = 30;
export type Pose = Float32Array;

/** arms hanging a little off the body, the way it's cast */
export const REST: Pose = (() => {
  const r = new Float32Array(SIZE);
  r[P.Lu] = r[P.Ru] = 40;
  r[P.Lf] = r[P.Rf] = 6;
  r[P.Lu2] = r[P.Ru2] = 30;
  r[P.Lf2] = r[P.Rf2] = 24;
  return r;
})();

/** A row of numbers chasing another: `hz` how quickly, `z` how much it overshoots (1 not at all). */
export class Springs {
  readonly at: Pose = REST.slice();
  private readonly v = new Float32Array(SIZE);
  /** jump straight there */
  set(to: Pose) {
    this.at.set(to);
    this.v.fill(0);
  }
  kick(i: number, v: number) {
    this.v[i] += v;
  }
  step(to: Pose, dt: number, hz: number, z: number) {
    const w = hz * Math.PI * 2;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let k = 0; k < n; k++)
      for (let i = DIRECT; i < SIZE; i++) {
        // the head and the hips are heavier than the hands
        const f = i <= P.hdR ? w * 0.82 : w;
        this.v[i] += (f * f * (to[i] - this.at[i]) - 2 * z * f * this.v[i]) * h;
        this.at[i] += this.v[i] * h;
      }
    for (let i = 0; i < DIRECT; i++) this.at[i] = to[i];
  }
  /** how fast something turns, for what dangles from it */
  speed(i: number) {
    return this.v[i];
  }
}

export type Rig = { root: Bone; neck: Bone; handL: Bone; handR: Bone; bones: Bone[]; pose: (p: Pose) => void };

const D = Math.PI / 180;
const dir = (up: number, fwd: number, side: 1 | -1, o: Vector3) => o.set(Math.sin(up * D) * Math.cos(fwd * D) * side, -Math.cos(up * D), Math.sin(up * D) * Math.sin(fwd * D));

export function makeRig(): Rig {
  const b = (parent: Bone | null, at: Vector3, from: Vector3, side: 1 | -1 = 1) => {
    const o = new Bone();
    o.position.set((at.x - from.x) * side, at.y - from.y, at.z - from.z);
    parent?.add(o);
    return o;
  };
  const zero = V(0, 0, 0);
  const root = b(null, zero, zero);
  const hips = b(root, JOINT.hips, zero);
  const chest = b(hips, JOINT.chest, JOINT.hips);
  const neck = b(chest, JOINT.neck, JOINT.chest);
  const arms = ([1, -1] as const).map((s) => {
    const arm = new Bone();
    arm.position.set(JOINT.shoulder.x * s, JOINT.shoulder.y - JOINT.chest.y, 0);
    chest.add(arm);
    const fore = b(arm, JOINT.elbow, JOINT.shoulder, s);
    const hand = b(fore, JOINT.hand, JOINT.elbow, s);
    return { arm, fore, hand, s, restA: V((JOINT.elbow.x - JOINT.shoulder.x) * s, JOINT.elbow.y - JOINT.shoulder.y, JOINT.elbow.z).normalize(), restF: V((JOINT.hand.x - JOINT.elbow.x) * s, JOINT.hand.y - JOINT.elbow.y, JOINT.hand.z - JOINT.elbow.z).normalize() };
  });
  const legs = ([1, -1] as const).map((s) => {
    const leg = new Bone();
    leg.position.set(JOINT.hip.x * s, JOINT.hip.y - JOINT.hips.y, 0);
    hips.add(leg);
    const foot = b(leg, JOINT.ankle, JOINT.hip, s);
    return { leg, foot, s };
  });
  const [L, R] = arms;
  const bones = [hips, chest, L.arm, L.fore, R.arm, R.fore, legs[0].leg, legs[0].foot, legs[1].leg, legs[1].foot];
  const t = V(0, 0, 0);
  const qa = new Quaternion();
  const qf = new Quaternion();
  const reach = (a: (typeof arms)[number], up: number, fwd: number, up2: number, fwd2: number) => {
    qa.setFromUnitVectors(a.restA, dir(up, fwd, a.s, t));
    a.arm.quaternion.copy(qa);
    qf.setFromUnitVectors(a.restF, dir(up2, fwd2, a.s, t));
    a.fore.quaternion.copy(qa.invert().multiply(qf));
    // short arms stretch when they reach up or out, or they would never clear that head
    const far = step(55, 118, up);
    const k = 1 + 0.2 * far;
    a.arm.scale.setScalar(1 + 0.13 * far);
    a.fore.position.set((JOINT.elbow.x - JOINT.shoulder.x) * a.s * k, (JOINT.elbow.y - JOINT.shoulder.y) * k, JOINT.elbow.z * k);
  };
  return {
    root,
    neck,
    handL: L.hand,
    handR: R.hand,
    bones,
    pose(p) {
      root.position.set(p[P.x], p[P.y], p[P.z]);
      // turned about its middle, not its feet (a somersault), but standing where it stands
      root.rotation.set(p[P.pitch] * D, p[P.yaw] * D, p[P.roll] * D, "YXZ");
      const mid = 0.8;
      if (p[P.pitch] || p[P.roll]) {
        t.set(0, mid, 0).applyQuaternion(root.quaternion);
        root.position.x -= t.x;
        root.position.y += mid - t.y;
        root.position.z -= t.z;
      }
      const s = p[P.sq];
      root.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
      hips.rotation.set(p[P.hipP] * D, p[P.hipY] * D, p[P.hipR] * D);
      chest.rotation.set(p[P.chP] * D, p[P.chY] * D, p[P.chR] * D);
      neck.rotation.set(p[P.hdP] * D, p[P.hdY] * D, p[P.hdR] * D);
      reach(L, p[P.Lu], p[P.Lf], p[P.Lu2], p[P.Lf2]);
      reach(R, p[P.Ru], p[P.Rf], p[P.Ru2], p[P.Rf2]);
      // legs keep under a body that leans
      legs[0].leg.rotation.set((-p[P.legLs] - p[P.hipP]) * D, -p[P.hipY] * 0.6 * D, (p[P.legLo] - p[P.hipR]) * D);
      legs[1].leg.rotation.set((-p[P.legRs] - p[P.hipP]) * D, -p[P.hipY] * 0.6 * D, (-p[P.legRo] - p[P.hipR]) * D);
      legs[0].foot.rotation.set(p[P.ftL] * D, 0, -p[P.legLo] * D);
      legs[1].foot.rotation.set(p[P.ftR] * D, 0, p[P.legRo] * D);
    },
  };
}
