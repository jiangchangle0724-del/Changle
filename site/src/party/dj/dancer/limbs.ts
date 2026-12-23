/**
 * Her shoulders and limbs, moving as a body's do.
 *
 * Her dances came from other figures, and each figure's collarbones stand differently: theirs level, hers sloping down to
 * her shoulders. Taken over as they stood, her shoulders were up round her ears in every dance. Here only how far a
 * collarbone moves from where it rests is kept (and where a dance has none of it, as those learnt from videos, it goes up
 * and forward with the arm, as a collarbone does); her arms point where they pointed.
 *
 * And a limb that's turned about its own length turns more and more along it: its joint not at all, its far end all the
 * way. Bones of their own carry that (scripts/dj-dancer gives them their part of her skin): none of the turn, half, all.
 */
import * as THREE from "three";
import type { DanceHead } from "./dances";

type V3 = readonly [number, number, number];
type Rest = Record<string, V3>;

const way = (rest: Rest, from: string, to: string) => new THREE.Vector3(rest[to][0] - rest[from][0], rest[to][1] - rest[from][1], rest[to][2] - rest[from][2]).normalize();
/** how far a turn turns about `a` (radians, -π to π) */
export function turnAbout(q: THREE.Quaternion, a: THREE.Vector3): number {
  const t = 2 * Math.atan2(q.x * a.x + q.y * a.y + q.z * a.z, q.w);
  return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t;
}

/** Where the dances' own figures' collarbones are when they stand easy, against hers (their idle dances' middle). */
const EASY: Record<string, [number, number, number, number]> = {
  Left: [0.0068, 0.1269, 0.3263, 0.9367],
  Right: [0.0034, -0.1698, -0.3106, 0.9352],
};

const _c = new THREE.Quaternion();
const _a = new THREE.Quaternion();
const _n = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const OUT = new THREE.Vector3(0, 0, 1);

/** A dance's shoulders put right for her (in place). */
export function easeShoulders(d: { head: DanceHead; q: Int16Array }, rest: Rest) {
  const { head, q } = d;
  const B = head.bones.length;
  for (const side of ["Left", "Right"] as const) {
    const c = head.bones.indexOf(`${side}Shoulder`);
    const a = head.bones.indexOf(`${side}Arm`);
    if (c < 0 || a < 0) continue;
    const s = side === "Left" ? 1 : -1;
    const arm = way(rest, `${side}Arm`, `${side}ForeArm`);
    const read = (k: THREE.Quaternion, o: number) => k.set(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize();
    const write = (k: THREE.Quaternion, o: number) => k.toArray().forEach((x, i) => (q[o + i] = Math.round(x * 32767)));
    // (never moved: the dance has nothing to say about it)
    let most = 0;
    for (let j = 0; j < head.frames; j++) most = Math.max(most, 1 - Math.abs(read(_c, (j * B + c) * 4).w));
    const still = most < 1e-4;
    const easy = _n.fromArray(EASY[side]).normalize().invert().clone();
    let w = 1;
    for (let j = 0; j < head.frames; j++) {
      const oc = (j * B + c) * 4;
      const oa = (j * B + a) * 4;
      read(_c, oc);
      read(_a, oa);
      if (still) {
        _v.copy(arm).applyQuaternion(_a);
        const k = Math.max(0, Math.min(1, (Math.asin(Math.max(-1, Math.min(1, _v.y))) + 0.85) / 2.2));
        const up = 0.5 * k * k * (3 - 2 * k);
        const forward = 0.2 * Math.max(0, _v.z) - 0.1 * Math.max(0, -_v.z);
        _n.setFromAxisAngle(OUT, s * up).multiply(_r.setFromAxisAngle(UP, -s * forward));
      } else _n.copy(_c).multiply(easy);
      // her arm as it was, on the collarbone as it is now
      _a.premultiply(_c).premultiply(_r.copy(_n).invert()).normalize();
      // (one sign all the way: the player eases between neighbours)
      if (j && _a.x * q[oa - B * 4] + _a.y * q[oa - B * 4 + 1] + _a.z * q[oa - B * 4 + 2] + _a.w * q[oa - B * 4 + 3] < 0) _a.set(-_a.x, -_a.y, -_a.z, -_a.w);
      if (!j) w = Math.sign(_a.w) || 1;
      if (!j && w < 0) _a.set(-_a.x, -_a.y, -_a.z, -_a.w);
      write(_n.normalize(), oc);
      write(_a, oa);
    }
  }
}

/** Her limbs' turning bones, set from how her joints are turned now. */
export function makeRolls(bones: Map<string, THREE.Object3D>, rest: Rest): () => void {
  type Roll = { of: THREE.Object3D; along: THREE.Vector3; none?: THREE.Object3D; half: THREE.Object3D; all?: THREE.Object3D; was: number };
  const rolls: Roll[] = [];
  for (const s of ["Left", "Right"]) {
    const b = (n: string) => bones.get(s + n);
    for (const [of, from, to, none, half, all] of [
      ["Arm", "Arm", "ForeArm", "ArmTop", "ArmRoll", ""],
      ["UpLeg", "UpLeg", "Leg", "UpLegTop", "UpLegRoll", ""],
      ["Hand", "ForeArm", "Hand", "", "ForeArmRoll", "ForeArmTip"],
    ])
      if (b(of) && b(half)) rolls.push({ of: b(of)!, along: way(rest, s + from, s + to), none: none ? b(none) : undefined, half: b(half)!, all: all ? b(all) : undefined, was: 0 });
  }
  return () => {
    for (const r of rolls) {
      let t = turnAbout(r.of.quaternion, r.along);
      // (past half a turn it goes on the way it was going, not back round the other way)
      if (t - r.was > Math.PI) t -= 2 * Math.PI;
      else if (r.was - t > Math.PI) t += 2 * Math.PI;
      if (Math.abs(t) > 3.8) t -= Math.sign(t) * 2 * Math.PI;
      r.was = t;
      if (r.none) {
        r.none.quaternion.copy(r.of.quaternion).multiply(_r.setFromAxisAngle(r.along, -t));
        r.half.quaternion.copy(r.none.quaternion).multiply(_r.setFromAxisAngle(r.along, t / 2));
      } else r.half.quaternion.setFromAxisAngle(r.along, t / 2);
      r.all?.quaternion.setFromAxisAngle(r.along, t);
    }
  };
}
