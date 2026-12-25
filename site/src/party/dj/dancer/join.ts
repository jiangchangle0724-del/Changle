/**
 * Where a dance's loop goes round. Its last half beat was eased into its start (scripts/dj-dancer/mocap/loop.ts), so her
 * feet don't slide; but an arm that ended far from where it starts had to be there in a quarter of a second, and flicked,
 * every time round. Above her waist the way back is made again here: longer, leaving and arriving as fast as it was
 * going, over whatever stretch of the join lets her hands and her head go no faster than they do in the rest of the dance.
 */
import * as THREE from "three";
import type { DanceHead } from "./dances";

type V3 = readonly [number, number, number];
const UPPER = /^(Spine|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand)$)/;
const CHAIN = ["Spine", "Spine1", "Spine2"];
/** how much her head counts beside her hands */
const HEAD = 0.6;

/** `d`'s way round, made again (in place); how fast her hands went there and go now, in metres a second. */
export function softJoin(d: { head: DanceHead; q: Int16Array }, rest: Record<string, V3>): { was: number; is: number } {
  const { head, q } = d;
  const N = head.frames;
  const B = head.bones.length;
  const at = (b: string) => head.bones.indexOf(b);
  const get = (j: number, i: number, k = new THREE.Quaternion()) => {
    const o = (((j % N) + N) % N) * B * 4 + i * 4;
    return k.set(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize();
  };
  const upper = head.bones.map((b, i) => (UPPER.test(b) ? i : -1)).filter((i) => i >= 0);
  const step = (a: string, b: string) => new THREE.Vector3(rest[b][0] - rest[a][0], rest[b][1] - rest[a][1], rest[b][2] - rest[a][2]);
  const limbs = [["LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand"], ["RightShoulder", "RightArm", "RightForeArm", "RightHand"], ["Neck", "Head"]].map((l) => {
    const names = [...CHAIN, ...l].filter((b) => at(b) >= 0 && rest[b]);
    return { i: names.map(at), v: names.slice(1).map((b, k) => step(names[k], b)) };
  });
  if (N < 24 || limbs.some((l) => l.i.length < 4)) return { was: 0, is: 0 };
  const p = new THREE.Vector3();
  const r = new THREE.Quaternion();
  /** where a limb's end is from her hips, her bones' turns given */
  const end = (l: (typeof limbs)[number], turn: (i: number) => THREE.Quaternion, out: THREE.Vector3) => {
    out.set(0, 0, 0);
    r.identity();
    for (let k = 0; k < l.v.length; k++) {
      r.multiply(turn(l.i[k]));
      out.add(p.copy(l.v[k]).applyQuaternion(r));
    }
    return out;
  };
  const k0 = new THREE.Quaternion();
  const fade = Math.max(3, Math.round((head.beats ? N / head.beats : 15) / 2));
  const seam = (j: number) => j >= N - fade - 2 || j < 1;
  const facts = limbs.map((l, n) => {
    const w = Array.from({ length: N }, (_, j) => end(l, (i) => get(j, i, k0), new THREE.Vector3()));
    const fast = w.map((x, j) => x.distanceTo(w[(j + 1) % N]));
    const usual = fast.slice(2, N - fade - 2).sort((a, b) => a - b);
    return { was: Math.max(...fast.filter((_, j) => seam(j))), ref: Math.max(n < 2 ? 0.012 : 0.004, usual[Math.floor(usual.length * 0.9)]) };
  });
  const was = Math.max(facts[0].was, facts[1].was);
  // (her two hands judged together: one may have been still where the other wasn't)
  facts[0].ref = facts[1].ref = Math.max(facts[0].ref, facts[1].ref);
  if (facts.every((f, n) => f.was <= f.ref * (n < 2 ? 1.15 : 1.6))) return { was: was * head.fps, is: was * head.fps };

  /** each bone's way from frame -A to frame B, as fast at its ends as the dance is there */
  const one = new THREE.Quaternion();
  const way = (i: number, A: number, Z: number) => {
    const T = A + Z;
    const a = get(-A, i);
    const b = get(Z, i);
    if (a.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w);
    const out = (x: THREE.Quaternion, y: THREE.Quaternion) => {
      // (y after x, a frame's turn, for a third of the way)
      const t = x.clone().invert().multiply(y);
      if (t.w < 0) t.set(-t.x, -t.y, -t.z, -t.w);
      const s = Math.hypot(t.x, t.y, t.z);
      const ang = Math.min(1.1, ((2 * Math.atan2(s, t.w)) * T) / 3);
      return s < 1e-6 ? one.clone() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(t.x / s, t.y / s, t.z / s), ang);
    };
    const c = a.clone().multiply(out(get(-A - 1, i), a));
    const e = b.clone().multiply(out(get(Z + 1, i), b));
    const m = [a, c, e, b];
    return (s: number, into: THREE.Quaternion) => {
      const l = m.map((x) => x.clone());
      for (let n = 3; n > 0; n--) for (let k = 0; k < n; k++) l[k].slerp(l[k + 1], s);
      return into.copy(l[0]);
    };
  };
  let best: { cost: number; A: number; Z: number; is: number } | null = null;
  const far = Math.min(Math.round(N * 0.3), Math.round(1.5 * head.fps));
  const on = Math.min(Math.round(N * 0.18), Math.round(0.9 * head.fps));
  for (let A = fade; A <= far; A += 3)
    for (let Z = 1; Z <= on; Z += 3) {
      const T = A + Z;
      let top = 0;
      let jerk = 0;
      let is = 0;
      limbs.forEach((l, n) => {
        const w = new Map(l.i.map((i) => [i, way(i, A, Z)]));
        const pts = Array.from({ length: T + 1 }, (_, j) => end(l, (i) => w.get(i)!(j / T, k0), new THREE.Vector3()));
        const v = pts.slice(1).map((x, j) => x.clone().sub(pts[j]));
        const k = n < 2 ? 1 : HEAD;
        v.forEach((x, j) => {
          top = Math.max(top, (k * x.length()) / facts[n].ref);
          if (n < 2) is = Math.max(is, x.length());
          if (j) jerk = Math.max(jerk, (k * x.distanceTo(v[j - 1])) / facts[n].ref);
        });
      });
      const cost = Math.max(top, 0.9) + 0.6 * jerk + (0.35 * T) / head.fps;
      if (!best || cost < best.cost) best = { cost, A, Z, is };
    }
  if (!best) return { was: was * head.fps, is: was * head.fps };
  const { A, Z } = best;
  const made = upper.map((i) => way(i, A, Z));
  const k = new THREE.Quaternion();
  upper.forEach((i, u) => {
    const news = Array.from({ length: A + Z - 1 }, (_, j) => made[u]((j + 1) / (A + Z), k).clone());
    news.forEach((x, j) => {
      const f = (((j + 1 - A) % N) + N) % N;
      const o = f * B * 4 + i * 4;
      const s = x.x * q[o] + x.y * q[o + 1] + x.z * q[o + 2] + x.w * q[o + 3] < 0 ? -1 : 1;
      q[o] = Math.round(x.x * s * 32767);
      q[o + 1] = Math.round(x.y * s * 32767);
      q[o + 2] = Math.round(x.z * s * 32767);
      q[o + 3] = Math.round(x.w * s * 32767);
    });
  });
  return { was: was * head.fps, is: best.is * head.fps };
}
