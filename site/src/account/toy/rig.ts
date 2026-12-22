/** The toy's joints, how its skin goes with them, and how a pose (a row of numbers, pose.ts) turns them. */
import { Bone, BufferAttribute, Quaternion, Vector3, type BufferGeometry } from "three";
import { P, type Pose } from "./pose";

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

type Arm = [up: number, fwd: number, up2: number, fwd2: number];
/** the least there has to be of something (0 to 1) for it to be all right */
const least = (fine: (k: number) => boolean) => {
  if (fine(0)) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 8; i++) {
    const m = (lo + hi) / 2;
    if (fine(m)) hi = m;
    else lo = m;
  }
  return hi;
};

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
  // where a hand ends up for these angles, in the chest's measures (the same sums as below)
  const lenA = JOINT.elbow.distanceTo(JOINT.shoulder);
  const lenF = JOINT.hand.distanceTo(JOINT.elbow);
  const hand = V(0, 0, 0);
  const handAt = (s: 1 | -1, up: number, fwd: number, up2: number, fwd2: number) => {
    const far = step(55, 118, up);
    const big = 1 + 0.13 * far;
    hand.set(JOINT.shoulder.x * s, JOINT.shoulder.y, 0);
    hand.addScaledVector(dir(up, fwd, s, t), lenA * (1 + 0.2 * far) * big);
    return hand.addScaledVector(dir(up2, fwd2, s, t), lenF * big);
  };
  const qn = new Quaternion();
  /** below 1: the hand would be in the head (or in the body) */
  const inHead = (p: Vector3) => {
    const q = t2.copy(p).sub(JOINT.neck).applyQuaternion(qn);
    q.y += JOINT.neck.y - 1.42;
    return (Math.abs(q.x) / 0.69) ** 2.8 + (Math.abs(q.y) / 0.61) ** 2.8 + (Math.abs(q.z) / 0.61) ** 2.8;
  };
  const inBody = (p: Vector3) => (p.y > 0.98 ? 9 : (p.x / 0.335) ** 2 + (p.z / 0.3) ** 2 + (p.y < 0.4 ? ((0.4 - p.y) / 0.2) ** 2 : 0));
  const t2 = V(0, 0, 0);
  const reach = (a: (typeof arms)[number], up: number, fwd: number, up2: number, fwd2: number) => {
    // a hand never goes through the toy: on its way up it keeps clear of that head, on its way across, of the belly
    const lift = (k: number): Arm => [up > 60 ? Math.max(60, up - 40 * k) : up, fwd, up2 - 75 * k, fwd2];
    let k = least((v) => inHead(handAt(a.s, ...lift(v))) >= 1);
    if (k) [up, fwd, up2, fwd2] = lift(k);
    // (towards the front if it's in front, else out to its own side)
    const front = handAt(a.s, up, fwd, up2, fwd2).z > 0.05;
    const round = (k: number): Arm => (front ? [up < 62 ? up + 24 * k : up, fwd + (90 - fwd) * 0.9 * k, up2, fwd2 + (90 - fwd2) * 0.9 * k] : [up + 45 * k, fwd, up2 + 45 * k, fwd2 * (1 - 0.8 * k)]);
    k = least((v) => inBody(handAt(a.s, ...round(v))) >= 1);
    if (k) [up, fwd, up2, fwd2] = round(k);
    qa.setFromUnitVectors(a.restA, dir(up, fwd, a.s, t));
    a.arm.quaternion.copy(qa);
    qf.setFromUnitVectors(a.restF, dir(up2, fwd2, a.s, t));
    a.fore.quaternion.copy(qa.invert().multiply(qf));
    // short arms stretch when they reach up or out, or they would never clear that head
    const far = step(55, 118, up);
    const long = 1 + 0.2 * far;
    a.arm.scale.setScalar(1 + 0.13 * far);
    a.fore.position.set((JOINT.elbow.x - JOINT.shoulder.x) * a.s * long, (JOINT.elbow.y - JOINT.shoulder.y) * long, JOINT.elbow.z * long);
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
      qn.copy(neck.quaternion).invert();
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
