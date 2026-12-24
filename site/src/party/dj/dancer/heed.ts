/**
 * Her head to the room (Nov 21; Steve: "人物面部和头部表情僵硬"): turned a good way toward whoever watches when the dance turns it
 * away (not all the way: the dance's own turns stay), settling there smoothly, her neck taking its share; and a small nod.
 */
import * as THREE from "three";

export type Heed = { head: THREE.Object3D; neck: THREE.Object3D; yaw: number; pitch: number };
export function heedOf(root: THREE.Object3D): Heed | null {
  const head = root.getObjectByName("Head");
  const neck = root.getObjectByName("Neck");
  return head && neck ? { head, neck, yaw: 0, pitch: 0 } : null;
}

const _q = new THREE.Quaternion();
const _p = new THREE.Quaternion();
const _w = new THREE.Quaternion();
const _e = new THREE.Euler();
const _f = new THREE.Vector3();
const _t = new THREE.Vector3();

/** After the dance has posed her (her world matrices up to date): `eye` is who she turns to, `hold` leaves her head as the dance has it. */
export function heed(h: Heed, eye: THREE.Vector3, dt: number, nod = 0, hold = false) {
  _f.set(0, 0, 1).applyQuaternion(h.head.getWorldQuaternion(_q));
  _t.copy(eye).sub(h.head.getWorldPosition(new THREE.Vector3())).normalize();
  const yaw = Math.atan2(_t.x, _t.z) - Math.atan2(_f.x, _f.z);
  const wrap = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  // (Nov 21, Steve: "侧面人脸看起来还是很怪异": her face kept to the room as much as her neck lets it)
  const yawWant = hold ? 0 : Math.max(-1, Math.min(1, wrap * 0.85));
  // (Dec 24: up and down as well, further than before: the camera's below her eyes, and seen from below a face is all chin)
  const pitchWant = hold ? 0 : Math.max(-0.26, Math.min(0.2, (Math.asin(_t.y) - Math.asin(_f.y)) * 0.72));
  const ease = 1 - Math.exp(-dt * 4);
  h.yaw += (yawWant - h.yaw) * ease;
  h.pitch += (pitchWant - h.pitch) * ease;
  for (const [bone, part] of [[h.neck, 0.4], [h.head, 0.6]] as const) {
    bone.parent!.getWorldQuaternion(_p);
    bone.getWorldQuaternion(_w);
    _q.setFromEuler(_e.set((nod - h.pitch) * part, h.yaw * part, 0, "YXZ"));
    bone.quaternion.copy(_p.invert().multiply(_q.multiply(_w)));
    bone.updateMatrixWorld(true);
  }
}
