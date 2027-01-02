/**
 * Her hands kept out of her (Nov 25; Steve: "帮我查这个舞蹈，手会穿身体"). The dances were danced by other
 * bodies: on hers a hand went up to 15 cm into her hips or thighs (the dances learned from videos,
 * itsme and gnarly, most), a forearm into her waist. Her shape comes with her figure (its file's
 * `shapes`, wear.py; bodyFrom here): around each bone of her trunk and thighs, how far her skin and
 * what she wears on it are from it each way, slice by slice along it. (Her skirt is cloth: it gives
 * way to a hand by itself, cloth.ts.) Each
 * frame, after the dance has posed her (keepHands), an arm with its hand, forearm or elbow in that
 * shape, or nearer it than its own thickness, is turned out of it at the shoulder (or its forearm at
 * the elbow, about the elbow's hinge), as little as takes it out, softly: a hand comes to rest on her.
 */
import * as THREE from "three";
import type { Shape } from "./solid";

/** directions around a bone, and the slices' height (m) */
const A = 24;
const DY = 0.015;
/** how many slices each part rounds off over at its ends */
const ROUND = 2;
/** her trunk and thighs (and a skirt): what a hand mustn't go into */
// (not her head: her hair is soft, a hand can go in it)
const PARTS = ["Hips", "Spine", "Spine1", "Spine2", "LeftUpLeg", "RightUpLeg"];

type Part = { bone: THREE.Object3D; y0: number; n: number; cx: Float32Array; cz: Float32Array; r: Float32Array; inv: THREE.Matrix4 };
type Arm = {
  /** her upper arm, forearm and hand */
  up: THREE.Object3D; knee: THREE.Object3D; foot: THREE.Object3D;
  /** her hand's middle finger's bone, and her fingertip where it is on it */
  tip: THREE.Object3D; tipAt: THREE.Vector3;
  /** her elbow's hinge, on her upper arm (bending it the positive way brings her forearm forward) */
  hinge: THREE.Vector3;
};
export type Body = { parts: Part[]; arms: Arm[] };

/** Her shape and her arms, from her figure's file (figure.ts): measured with what she wears on, `DY` and `A` as here. */
export function bodyFrom(root: THREE.Object3D, shapes: Shape[]): Body | null {
  const parts: Part[] = [];
  for (const s of shapes) {
    const bone = root.getObjectByName(s.bone);
    if (!bone || !PARTS.includes(s.bone) || s.a !== A || Math.abs(s.dy - DY) > 1e-6) continue;
    const mm = (l: number[]) => Float32Array.from(l, (x) => x / 1000);
    parts.push({ bone, y0: s.y0, n: s.n, cx: mm(s.cx), cz: mm(s.cz), r: mm(s.r), inv: new THREE.Matrix4() });
  }
  const arms: Arm[] = [];
  for (const s of ["Left", "Right"]) {
    const [up, knee, foot, tip, end] = ["Arm", "ForeArm", "Hand", "HandMiddle1", "HandMiddle3"].map((b) => root.getObjectByName(s + b));
    if (!up || !knee || !foot || !tip || !end) return null;
    // (her bones' rest turns are none: the way along her middle finger is where its last joint sits from its first, a
    // fingertip past it)
    const along = end.position.clone().add(end.parent === tip ? new THREE.Vector3() : (end.parent as THREE.Object3D).position);
    arms.push({ up, knee, foot, tip, tipAt: along.multiplyScalar(1 + 0.02 / Math.max(0.01, along.length())), hinge: foot.position.clone().normalize().cross(new THREE.Vector3(0, 0, 1)).normalize() });
  }
  return { parts, arms };
}

const _l = new THREE.Vector3();
/** the part depthAt last found deepest (for the checks' words) */
let deepest = "";

/** Her parts' places as she stands now (after the dance has posed her and her matrices are worked out). */
function posed(b: Body) {
  for (const p of b.parts) p.inv.copy(p.bone.matrixWorld).invert();
}

/**
 * How deep `p` (world) is in her: positive inside her skin, or nearer it than `rad` (the thing's own
 * thickness, m), negative clear of it; `out` set to the way out (world, a unit vector).
 */
function depthAt(b: Body, p: THREE.Vector3, rad: number, out: THREE.Vector3): number {
  let best = -Infinity;
  for (const part of b.parts) {
    _l.copy(p).applyMatrix4(part.inv);
    const fs = (_l.y - part.y0) / DY;
    if (fs < 0 || fs > part.n - 1) continue;
    const s0 = Math.min(part.n - 2, Math.floor(fs));
    const ts = fs - s0;
    const s1 = s0 + 1;
    if (!(part.r[s0 * A] > 0) || !(part.r[s1 * A] > 0)) continue;
    const cx = part.cx[s0] * (1 - ts) + part.cx[s1] * ts;
    const cz = part.cz[s0] * (1 - ts) + part.cz[s1] * ts;
    const dx = _l.x - cx, dz = _l.z - cz;
    const rho = Math.hypot(dx, dz);
    const fa = ((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * A - 0.5;
    const af = Math.floor(fa);
    const ta = fa - af;
    const a0 = ((af % A) + A) % A, a1 = (a0 + 1) % A;
    // (rounded off at its ends, so nothing coming from above or below it jumps out)
    const end = Math.min(fs, part.n - 1 - fs) / ROUND;
    const R = ((part.r[s0 * A + a0] * (1 - ta) + part.r[s0 * A + a1] * ta) * (1 - ts) + (part.r[s1 * A + a0] * (1 - ta) + part.r[s1 * A + a1] * ta) * ts) * (end >= 1 ? 1 : Math.sqrt(1 - (1 - end) * (1 - end)));
    const d = R + rad - rho;
    if (d > best) {
      best = d;
      deepest = part.bone.name;
      if (rho > 1e-6) out.set(dx, 0, dz).transformDirection(part.bone.matrixWorld);
      else out.set(0, 0, 1).transformDirection(part.bone.matrixWorld);
    }
  }
  return best;
}

/** Along one arm, from the elbow to the fingertip: each place, how far along it is and how thick there (m). */
const ALONG: readonly [number, number][] = [[0, 0.022], [0.5, 0.03], [1, 0.024], [1.5, 0.016], [2, 0.012], [2.6, 0.008]];
const _e = new THREE.Vector3(), _w = new THREE.Vector3(), _k = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3();

/** One arm's place `i` along ALONG (world; 0 her elbow, 1 mid forearm ... 5 her fingertip). */
function place(arm: Arm, i: number, to: THREE.Vector3): THREE.Vector3 {
  arm.knee.getWorldPosition(_e);
  arm.foot.getWorldPosition(_w);
  arm.tip.getWorldPosition(_k);
  _t.copy(arm.tipAt).applyMatrix4(arm.tip.matrixWorld);
  const f = ALONG[i][0];
  // (0 to 1 elbow to wrist, 1 to 2 wrist to knuckles, 2 to 3 knuckles to fingertip, scaled to fit)
  if (f <= 1) return to.copy(_e).lerp(_w, f);
  if (f <= 2) return to.copy(_w).lerp(_k, f - 1);
  return to.copy(_k).lerp(_t, Math.min(1, (f - 2) / 0.6));
}

const PLACES = ["elbow", "forearm", "wrist", "palm", "knuckles", "fingertip"];

/**
 * The deepest any of her hands or forearms goes in her now (m; 0 clear), and where ("Left fingertip in
 * Hips"): what the checks measure.
 */
export function handDepth(b: Body): { depth: number; where: string } {
  posed(b);
  let depth = 0;
  let where = "";
  b.arms.forEach((arm, s) => {
    for (let i = 0; i < ALONG.length; i++) {
      const d = depthAt(b, place(arm, i, _p), ALONG[i][1], _n);
      if (d > depth) {
        depth = d;
        where = `${s ? "Right" : "Left"} ${PLACES[i]} in ${deepest}`;
      }
    }
  });
  return { depth, where };
}

const _r = new THREE.Vector3(), _v = new THREE.Vector3();
const _s = new THREE.Vector3(), _a = new THREE.Vector3(), _dir = new THREE.Vector3(), _to = new THREE.Vector3(), _h = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qk = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _keep = new THREE.Quaternion();
const ONE = new THREE.Quaternion();
/** how much of a turn each try takes: as far as it should, half, twice, three times, a quarter */
const TRIES = [1, 0.5, 2, 3, 0.25];

/** How far a place `d` deep in her (or that much nearer her than its thickness) is moved out: softly, so a hand comes to rest on her. */
function push(d: number): number {
  const gap = -d;
  const s = 0.01;
  if (gap >= s) return 0;
  return s * Math.exp(gap / s - 1) - gap;
}

/**
 * How far the arm's place deepest in her has to go out (m, 0 none), that place in `_a` (its index
 * returned in `scanned`) and in `_dir` the way out of her for all its places in her, the deeper the more.
 */
let scanned = -1;
function scan(b: Body, arm: Arm, near = 0): number {
  let worst = 0;
  scanned = -1;
  _dir.set(0, 0, 0);
  for (let i = 0; i < ALONG.length; i++) {
    place(arm, i, _p);
    const d = push(depthAt(b, _p, Math.max(0.002, ALONG[i][1] - near), _n));
    if (d <= 1e-5) continue;
    _dir.addScaledVector(_n, d);
    if (d > worst) {
      worst = d;
      scanned = i;
      _a.copy(_p);
    }
  }
  if (worst > 0) _dir.normalize();
  return worst;
}

/** `o` turned by `q` more, in the world. */
function turnBy(o: THREE.Object3D, q: THREE.Quaternion) {
  o.parent!.getWorldQuaternion(_pq);
  o.getWorldQuaternion(_wq);
  o.quaternion.copy(_pq.invert().multiply(_qk.copy(q).multiply(_wq)));
  o.updateMatrixWorld(true);
}

/** How far her elbow bends (the sine of it about its hinge: below 0, bent the wrong way). */
function bend(arm: Arm): number {
  arm.up.getWorldPosition(_s);
  arm.knee.getWorldPosition(_e);
  arm.foot.getWorldPosition(_w);
  _u.subVectors(_e, _s).normalize();
  _f.subVectors(_w, _e).normalize();
  _h.copy(arm.hinge).applyQuaternion(arm.up.getWorldQuaternion(_wq));
  return _u.cross(_f).dot(_h);
}

/**
 * After the dance has posed her and her matrices are worked out (her feet too: her thighs are where
 * they stand): each arm with its hand, forearm or elbow in her moved out, a few times over, the place
 * deepest in her each time: her whole arm turned at the shoulder, or, when that won't take it out, her
 * forearm at the elbow (about its hinge, never bending it back). A turn that would take any of it
 * further in is taken back and tried at half, twice, three times or a quarter of it.
 * `near`: so much nearer her they may be (m; a hand laid on her hip: its flesh gives, and it lies flatter than a ball round its bone).
 */
export function keepHands(b: Body, near = 0) {
  posed(b);
  for (const arm of b.arms) {
    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      for (const joint of [arm.up, arm.knee]) {
        // (where it's deepest in her now, and the way out)
        const worst = scan(b, arm, near);
        if (worst <= 1e-4 || (joint === arm.knee && scanned < 1)) break;
        joint.getWorldPosition(_s);
        if (joint === arm.up) {
          _r.subVectors(_a, _s);
          _to.copy(_a).addScaledVector(_dir, worst).sub(_s);
          _q.setFromUnitVectors(_r.normalize(), _to.normalize());
        } else {
          // (about her elbow's hinge, as far as moves the place that far out)
          _h.copy(arm.hinge).applyQuaternion(arm.up.getWorldQuaternion(_wq));
          const along = _v.crossVectors(_h, _r.subVectors(_a, _s)).dot(_dir);
          if (Math.abs(along) < 0.04) break;
          _q.setFromAxisAngle(_h, Math.max(-0.6, Math.min(0.6, worst / along)));
        }
        const was = joint === arm.knee ? bend(arm) : 0;
        _keep.copy(joint.quaternion);
        for (const k of TRIES) {
          turnBy(joint, k <= 1 ? _qk.copy(ONE).slerp(_q, k) : _qk.copy(_q).multiply(k > 2 ? _q : ONE).multiply(_q));
          const fine = joint !== arm.knee || bend(arm) >= Math.min(was, 0) - 0.02;
          if (fine && scan(b, arm, near) < worst - 1e-5) {
            moved = true;
            break;
          }
          joint.quaternion.copy(_keep);
          joint.updateMatrixWorld(true);
        }
        if (moved) break;
      }
      if (!moved) break;
    }
  }
}
