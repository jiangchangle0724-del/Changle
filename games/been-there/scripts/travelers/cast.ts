// The six travelers: realistic MakeHuman bodies (CC0, via humanforge), each with its team's prop, and the
// shared animation set retargeted onto their (common) Mixamo-style rig.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
// (humanforge's runtime: the bake script points `humanforge` at a clone of it, README.md)
import { loadHumanPackage, HumanAvatar } from 'humanforge/src/human/runtime';

type V3 = [number, number, number];
const v = (a: V3 | THREE.Vector3) => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(...a));
const loader = new GLTFLoader();
let pkg: any;
const getPkg = async () => (pkg ??= await loadHumanPackage(location.origin + '/human'));

// ------------------------------------------------------------------ the rig
export interface Rig {
  root: THREE.Group;
  av: any;
  bones: Map<string, THREE.Bone>;
  /** Bind pose locals, to put back before exporting. */
  bind: Map<string, THREE.Quaternion>;
  bindPos: Map<string, THREE.Vector3>;
}
const short = (n: string) => n.replace(/^mixamorig:?/, '');
async function buildRig(cfg: any): Promise<Rig> {
  const av = new HumanAvatar(await getPkg());
  av.textureSize = '1k';
  av.normalMaps = true;
  await av.setConfig(cfg);
  const gone: THREE.Object3D[] = [];
  av.group.traverse((o: any) => {
    if (!o.isMesh) return;
    if (o.userData.softPass || /teeth|tongue|eyelashes/.test(o.name)) return void gone.push(o);
    o.geometry.morphAttributes = {};
    o.morphTargetInfluences = undefined;
    o.morphTargetDictionary = undefined;
  });
  gone.forEach((o) => o.parent?.remove(o));
  const bones = new Map<string, THREE.Bone>();
  for (const b of av.bones as THREE.Bone[]) {
    b.name = b.name.replace(/:/g, '');
    bones.set(short(b.name), b);
  }
  const bind = new Map<string, THREE.Quaternion>();
  const bindPos = new Map<string, THREE.Vector3>();
  for (const [n, b] of bones) {
    bind.set(n, b.quaternion.clone());
    bindPos.set(n, b.position.clone());
  }
  av.group.updateMatrixWorld(true);
  return { root: av.group, av, bones, bind, bindPos };
}
const wq = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
function toBind(r: Rig) {
  for (const [n, b] of r.bones) {
    b.quaternion.copy(r.bind.get(n)!);
    b.position.copy(r.bindPos.get(n)!);
  }
  r.root.updateMatrixWorld(true);
}

// ------------------------------------------------------------------ retargeting
const CHILD: Record<string, string> = {
  Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head',
  LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandMiddle1',
  RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandMiddle1',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase',
};
for (const s of ['Left', 'Right']) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
  CHILD[`${s}Hand${f}1`] = `${s}Hand${f}2`;
  CHILD[`${s}Hand${f}2`] = `${s}Hand${f}3`;
}
function mapOf(root: THREE.Object3D) {
  const m = new Map<string, THREE.Object3D>();
  root.traverse((o) => { if (/mixamorig/.test(o.name)) m.set(short(o.name), o); });
  return m;
}
function order(r: Rig) {
  const out: string[] = [];
  const walk = (o: THREE.Object3D) => { if ((o as any).isBone) out.push(short(o.name)); o.children.forEach(walk); };
  walk(r.bones.get('Hips')!);
  return out;
}
/** Pose the rig so each bone points the way the source's does at rest (its twist kept); its world rotations. */
function alignRest(r: Rig, src: Map<string, THREE.Object3D>) {
  for (const n of order(r)) {
    const c = CHILD[n];
    const b = r.bones.get(n), bc = c && r.bones.get(c), s = src.get(n), sc = c && src.get(c);
    if (!b || !bc || !s || !sc) continue;
    r.root.updateMatrixWorld(true);
    const dt = wp(bc).sub(wp(b)).normalize();
    const ds = wp(sc).sub(wp(s)).normalize();
    const w = new THREE.Quaternion().setFromUnitVectors(dt, ds).multiply(wq(b));
    b.quaternion.copy(wq(b.parent!).invert().multiply(w));
  }
  r.root.updateMatrixWorld(true);
  const R = new Map<string, THREE.Quaternion>();
  for (const [n, b] of r.bones) R.set(n, wq(b));
  return R;
}
const sources = new Map<string, Promise<any>>();
const source = (url: string) => {
  let s = sources.get(url);
  if (!s) sources.set(url, (s = loader.loadAsync(url)));
  return s;
};
export interface Take { from: string; clip: string; as: string; start?: number; end?: number; fps?: number; inPlace?: boolean; fingers?: boolean }
/** Absolute clips for the rig, from Mixamo-rigged takes (world-space rotation change from each one's rest). */
async function retarget(r: Rig, takes: Take[]) {
  const out: THREE.AnimationClip[] = [];
  for (const tk of takes) {
    const g = await source(tk.from);
    const srcRoot: THREE.Object3D = g.scene;
    const mixer = new THREE.AnimationMixer(srcRoot);
    mixer.stopAllAction();
    srcRoot.updateMatrixWorld(true);
    // (the file's own pose, before any clip: Mixamo's T-pose)
    const src = mapOf(srcRoot);
    const saved = new Map<string, [THREE.Vector3, THREE.Quaternion]>();
    for (const [n, o] of src) saved.set(n, [o.position.clone(), o.quaternion.clone()]);
    const Rs = new Map<string, THREE.Quaternion>();
    for (const [n, o] of src) Rs.set(n, wq(o));
    const sHips = src.get('Hips')!, sHip0 = wp(sHips), sFoot = wp(src.get('LeftFoot')!);
    toBind(r);
    const tHips = r.bones.get('Hips')!, tHip0 = wp(tHips), tFoot = wp(r.bones.get('LeftFoot')!);
    const k = (tHip0.y - tFoot.y) / (sHip0.y - sFoot.y);
    const Rt = alignRest(r, src);
    toBind(r);
    const clip = g.animations.find((c: THREE.AnimationClip) => c.name === tk.clip);
    if (!clip) throw new Error(`no clip ${tk.clip} in ${tk.from}: ${g.animations.map((c: any) => c.name)}`);
    const act = mixer.clipAction(clip);
    act.play();
    const fps = tk.fps ?? 30;
    const t0 = tk.start ?? 0, t1 = Math.min(clip.duration, tk.end ?? clip.duration);
    const n = Math.max(2, Math.round((t1 - t0) * fps) + 1);
    const names = order(r).filter((b) => src.has(b) && (tk.fingers || !/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(b)));
    const q: Record<string, number[]> = {};
    names.forEach((b) => (q[b] = []));
    const hp: number[] = [];
    const times = new Float32Array(n);
    let x0 = 0, z0 = 0;
    for (let i = 0; i < n; i++) {
      const t = t0 + ((t1 - t0) * i) / (n - 1);
      times[i] = t - t0;
      mixer.setTime(t);
      srcRoot.updateMatrixWorld(true);
      const W = new Map<string, THREE.Quaternion>();
      for (const b of order(r)) {
        const bone = r.bones.get(b)!;
        const pw = b === 'Hips' ? wq(bone.parent!) : W.get(short(bone.parent!.name))!;
        let w: THREE.Quaternion;
        if (src.has(b) && Rt.has(b)) w = wq(src.get(b)!).multiply(Rs.get(b)!.clone().invert()).multiply(Rt.get(b)!);
        else w = pw.clone().multiply(bone.quaternion);
        W.set(b, w);
        if (q[b]) {
          const l = pw.clone().invert().multiply(w);
          q[b].push(l.x, l.y, l.z, l.w);
        }
      }
      const off = wp(sHips).sub(sHip0).multiplyScalar(k);
      if (i === 0) { x0 = off.x; z0 = off.z; }
      if (tk.inPlace) { off.x -= x0; off.z -= z0; }
      const bp = r.bindPos.get('Hips')!;
      hp.push(bp.x + off.x, bp.y + off.y, bp.z + off.z);
    }
    // smooth quaternion signs (no flips between keys)
    for (const b of names) {
      const a = q[b];
      for (let i = 4; i < a.length; i += 4) {
        if (a[i] * a[i - 4] + a[i + 1] * a[i - 3] + a[i + 2] * a[i - 2] + a[i + 3] * a[i - 1] < 0) for (let j = 0; j < 4; j++) a[i + j] = -a[i + j];
      }
    }
    const tracks: THREE.KeyframeTrack[] = names.map((b) => new THREE.QuaternionKeyframeTrack(`${r.bones.get(b)!.name}.quaternion`, times, q[b]));
    tracks.push(new THREE.VectorKeyframeTrack(`${tHips.name}.position`, times, hp));
    out.push(new THREE.AnimationClip(tk.as, t1 - t0, tracks));
    for (const [nm, o] of src) { o.position.copy(saved.get(nm)![0]); o.quaternion.copy(saved.get(nm)![1]); }
    mixer.stopAllAction();
    mixer.uncacheRoot(srcRoot);
    for (const [nm, o] of src) { o.position.copy(saved.get(nm)![0]); o.quaternion.copy(saved.get(nm)![1]); }
  }
  toBind(r);
  return out;
}

// ------------------------------------------------------------------ posing (authored gestures)
/** Sample a clip's local rotations and hips position at time t onto the rig. */
function poseAt(r: Rig, clip: THREE.AnimationClip, t: number) {
  toBind(r);
  for (const tr of clip.tracks) {
    const [node, prop] = [tr.name.slice(0, tr.name.lastIndexOf('.')), tr.name.slice(tr.name.lastIndexOf('.') + 1)];
    const b = r.bones.get(short(node));
    if (!b) continue;
    const interp = tr.createInterpolant();
    const val = interp.evaluate(t);
    if (prop === 'quaternion') b.quaternion.fromArray(val as any).normalize();
    else if (prop === 'position') b.position.fromArray(val as any);
  }
  r.root.updateMatrixWorld(true);
}
interface Hinge { upper: THREE.Vector3; lower: THREE.Vector3 }
/** Each elbow's and knee's hinge axis, in the upper and lower bone's own frames: from the frame of a clip
 * where the joint is most bent. */
function hinges(r: Rig, clip: THREE.AnimationClip) {
  const out: Record<string, Hinge> = {};
  const chains: [string, string, string][] = [['LeftArm', 'LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm', 'RightHand'], ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg', 'RightFoot']];
  for (const [a, b, c] of chains) {
    let best = -1, axis = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    for (let t = 0; t <= clip.duration; t += clip.duration / 30) {
      poseAt(r, clip, t);
      const pa = wp(r.bones.get(a)!), pb = wp(r.bones.get(b)!), pc = wp(r.bones.get(c)!);
      const u = pb.clone().sub(pa).normalize(), f = pc.clone().sub(pb).normalize();
      const ang = u.angleTo(f);
      if (ang > best) { best = ang; axis = u.clone().cross(f).normalize(); qa = wq(r.bones.get(a)!); qb = wq(r.bones.get(b)!); }
    }
    out[a] = { upper: axis.clone().applyQuaternion(qa.clone().invert()), lower: axis.clone().applyQuaternion(qb.clone().invert()) };
  }
  toBind(r);
  return out;
}
/** The world rotation taking the bone's own +Y (along it) and hinge `hl` (its frame) to `dir` and `hinge`. */
function frameRot(dir: THREE.Vector3, hinge: THREE.Vector3, hl: THREE.Vector3) {
  const y0 = new THREE.Vector3(0, 1, 0), h0 = hl.clone().sub(y0.clone().multiplyScalar(hl.dot(y0))).normalize();
  const m0 = new THREE.Matrix4().makeBasis(y0, h0, y0.clone().cross(h0));
  const y1 = dir.clone().normalize(), h1 = hinge.clone().sub(y1.clone().multiplyScalar(hinge.dot(y1))).normalize();
  const m1 = new THREE.Matrix4().makeBasis(y1, h1, y1.clone().cross(h1));
  return new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose()));
}
/** Character axes: x its left, y up, z its front. Euler degrees about them, applied in that order. */
const turn = (e: V3) => new THREE.Quaternion().setFromEuler(new THREE.Euler((e[0] * Math.PI) / 180, (e[1] * Math.PI) / 180, (e[2] * Math.PI) / 180, 'XYZ'));
interface Limb { u: V3; f: V3; hinge?: V3; wrist?: V3; w?: number }
interface Key {
  t: number;
  L?: Limb; R?: Limb;
  hips?: V3; hipsTurn?: V3;
  spine?: V3; chest?: V3; neck?: V3; head?: V3;
  /** Feet stay where they were in the base pose (the hips moved). */
  plant?: boolean;
}
/** A pose clip over the base clip's first frame: the bones a key names (and their chains), keyframed. */
function author(r: Rig, base: THREE.AnimationClip, H: Record<string, Hinge>, name: string, keys: Key[], fps = 30) {
  const touched = new Set<string>(['Hips']);
  const data: Record<string, number[]> = {};
  const hp: number[] = [];
  const times: number[] = [];
  const dur = keys[keys.length - 1].t;
  const n = Math.max(2, Math.round(dur * fps) + 1);
  // keys are eased between (smoothstep), each value lerped
  const at = (t: number) => {
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
    const p = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    const s = p * p * (3 - 2 * p);
    return { a, b, s };
  };
  const mix3 = (x: V3 | undefined, y: V3 | undefined, s: number): V3 | undefined => (!x && !y ? undefined : ((x ?? [0, 0, 0]).map((xv, i) => xv + ((y ?? [0, 0, 0])[i] - xv) * s) as V3));
  // a limb's goal: its directions lerped between the keys that set it, and how much of it (0 where unset)
  const limbAt = (side: 'L' | 'R', t: number): (Limb & { w: number }) | undefined => {
    const ks = keys.filter((k) => k[side]);
    if (!ks.length) return undefined;
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
    const p = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    const s2 = p * p * (3 - 2 * p);
    const near = (k: Key) => k[side] ?? ks.reduce((m, x) => (Math.abs(x.t - k.t) < Math.abs(m.t - k.t) ? x : m))[side]!;
    const X = near(a), Y = near(b);
    const wa = a[side] ? (a[side]!.w ?? 1) : 0, wb = b[side] ? (b[side]!.w ?? 1) : 0;
    const u = v(X.u).normalize().lerp(v(Y.u).normalize(), s2).normalize();
    const f = v(X.f).normalize().lerp(v(Y.f).normalize(), s2).normalize();
    return { u: u.toArray() as V3, f: f.toArray() as V3, hinge: mix3(X.hinge, Y.hinge, s2), wrist: mix3(X.wrist, Y.wrist, s2), w: wa + (wb - wa) * s2 };
  };
  poseAt(r, base, 0);
  const baseLocal = new Map<string, THREE.Quaternion>();
  for (const [nm, b] of r.bones) baseLocal.set(nm, b.quaternion.clone());
  const baseHips = r.bones.get('Hips')!.position.clone();
  const feet0: Record<string, THREE.Vector3> = { Left: wp(r.bones.get('LeftFoot')!), Right: wp(r.bones.get('RightFoot')!) };
  const limbNow = (side: 'Left' | 'Right', legs = false): Limb => {
    const [a, b, c] = legs ? [`${side}UpLeg`, `${side}Leg`, `${side}Foot`] : [`${side}Arm`, `${side}ForeArm`, `${side}Hand`];
    const pa = wp(r.bones.get(a)!), pb = wp(r.bones.get(b)!), pc = wp(r.bones.get(c)!);
    return { u: pb.clone().sub(pa).normalize().toArray() as V3, f: pc.clone().sub(pb).normalize().toArray() as V3 };
  };
  for (let i = 0; i < n; i++) {
    const t = (dur * i) / (n - 1);
    times.push(t);
    const { a, b, s } = at(t);
    // start from the base pose
    for (const [nm, bone] of r.bones) bone.quaternion.copy(baseLocal.get(nm)!);
    const hips = r.bones.get('Hips')!;
    hips.position.copy(baseHips).add(v(mix3(a.hips, b.hips, s) ?? [0, 0, 0]));
    const W = new Map<string, THREE.Quaternion>();
    const deltas: Record<string, V3 | undefined> = { Hips: mix3(a.hipsTurn, b.hipsTurn, s), Spine1: mix3(a.spine, b.spine, s), Spine2: mix3(a.chest, b.chest, s), Neck: mix3(a.neck, b.neck, s), Head: mix3(a.head, b.head, s) };
    const limbs: Record<string, (Limb & { w: number }) | undefined> = { Left: limbAt('L', t), Right: limbAt('R', t) };
    for (const nm of order(r)) {
      const bone = r.bones.get(nm)!;
      const pw = nm === 'Hips' ? wq(bone.parent!) : W.get(short(bone.parent!.name))!;
      let w = pw.clone().multiply(bone.quaternion);
      const d = deltas[nm];
      if (d) { w = turn(d).multiply(w); touched.add(nm); }
      for (const side of ['Left', 'Right'] as const) {
        const lb = limbs[side];
        if (!lb || lb.w <= 0) continue;
        const h = H[`${side}Arm`];
        const u = v(lb.u).normalize(), f = v(lb.f).normalize();
        let hinge = u.clone().cross(f);
        if (lb.hinge) hinge = v(lb.hinge);
        else if (hinge.length() < 0.08) {
          const z = new THREE.Vector3(0, 0, 1);
          hinge = u.clone().cross(z).length() > 0.3 ? u.clone().cross(z) : u.clone().cross(new THREE.Vector3(0, 1, 0));
        }
        hinge.normalize();
        const base = w.clone();
        let goal: THREE.Quaternion | null = null;
        if (nm === `${side}Arm`) goal = frameRot(u, hinge, h.upper);
        if (nm === `${side}ForeArm`) goal = frameRot(f, hinge, h.lower);
        if (nm === `${side}Hand`) {
          // the wrist as the base pose holds it, then any bend asked for (character axes)
          goal = W.get(`${side}ForeArm`)!.clone().multiply(baseLocal.get(`${side}Hand`)!);
          if (lb.wrist) goal = turn(lb.wrist).multiply(goal);
        }
        if (goal) {
          w = nm === `${side}Hand` ? goal : base.slerp(goal, lb.w);
          touched.add(nm);
        }
      }
      W.set(nm, w);
      bone.quaternion.copy(pw.clone().invert().multiply(w));
    }
    // legs: the feet back where they stood (two-bone IK about each knee's hinge)
    if (a.plant || b.plant) {
      r.root.updateMatrixWorld(true);
      for (const side of ['Left', 'Right'] as const) {
        const up = r.bones.get(`${side}UpLeg`)!, lo = r.bones.get(`${side}Leg`)!, ft = r.bones.get(`${side}Foot`)!;
        const p0 = wp(up), p1 = wp(lo), p2 = wp(ft);
        const l1 = p1.distanceTo(p0), l2 = p2.distanceTo(p1);
        const goal = feet0[side].clone();
        const d = goal.clone().sub(p0);
        const dist = Math.min(l1 + l2 - 1e-4, d.length());
        const dir = d.clone().normalize();
        // the knee goes forward (character +z)
        const pole = new THREE.Vector3(0, 0, 1);
        const side2 = dir.clone().cross(pole).normalize();
        const fwd = side2.clone().cross(dir).normalize().negate();
        const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
        const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
        const knee = p0.clone().add(dir.clone().multiplyScalar(Math.cos(A) * l1)).add(fwd.clone().multiplyScalar(-Math.sin(A) * l1));
        const u = knee.clone().sub(p0).normalize(), f = goal.clone().sub(knee).normalize();
        const hg = H[`${side}UpLeg`];
        let hinge = u.clone().cross(f);
        if (hinge.length() < 0.02) hinge = new THREE.Vector3(side === 'Left' ? -1 : -1, 0, 0);
        hinge.normalize();
        const footW = wq(ft);
        const wu = frameRot(u, hinge, hg.upper), wl = frameRot(f, hinge, hg.lower);
        up.quaternion.copy(wq(up.parent!).invert().multiply(wu));
        r.root.updateMatrixWorld(true);
        lo.quaternion.copy(wu.clone().invert().multiply(wl));
        r.root.updateMatrixWorld(true);
        ft.quaternion.copy(wl.clone().invert().multiply(footW));
        r.root.updateMatrixWorld(true);
        touched.add(`${side}UpLeg`).add(`${side}Leg`).add(`${side}Foot`);
      }
    }
    for (const nm of r.bones.keys()) {
      (data[nm] ??= []).push(...r.bones.get(nm)!.quaternion.toArray());
    }
    hp.push(...hips.position.toArray());
  }
  const tracks: THREE.KeyframeTrack[] = [];
  for (const nm of touched) {
    const a = data[nm];
    for (let i = 4; i < a.length; i += 4) if (a[i] * a[i - 4] + a[i + 1] * a[i - 3] + a[i + 2] * a[i - 2] + a[i + 3] * a[i - 1] < 0) for (let j = 0; j < 4; j++) a[i + j] = -a[i + j];
    tracks.push(new THREE.QuaternionKeyframeTrack(`${r.bones.get(nm)!.name}.quaternion`, times, a));
  }
  tracks.push(new THREE.VectorKeyframeTrack(`${r.bones.get('Hips')!.name}.position`, times, hp));
  toBind(r);
  return new THREE.AnimationClip(name, dur, tracks);
}

// ------------------------------------------------------------------ props
const mat = (color: string, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
/** How far the body (and its clothes) reaches forward and back at height y, near the middle. */
function depthAt(r: Rig, y: number, xr = 0.07) {
  let front = -1, back = 1;
  const p = new THREE.Vector3();
  r.root.traverse((o: any) => {
    if (!o.isSkinnedMesh || /eyes|eyebrow|hair/.test(o.name)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      o.applyBoneTransform(i, p);
      if (Math.abs(p.y - y) < 0.02 && Math.abs(p.x) < xr) { front = Math.max(front, p.z); back = Math.min(back, p.z); }
    }
  });
  return { front, back };
}
function attach(r: Rig, bone: string, obj: THREE.Object3D) {
  r.root.updateMatrixWorld(true);
  r.bones.get(bone)!.attach(obj);
}
function tube(points: V3[], radius: number, m: THREE.Material, seg = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => v(p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 6, false), m);
}
const palm = (r: Rig, side: 'Left' | 'Right') => wp(r.bones.get(`${side}Hand`)!).lerp(wp(r.bones.get(`${side}HandMiddle1`)!), 0.6);

const PROPS: Record<string, (r: Rig, color: string) => void> = {
  camera(r, color) {
    const s2 = wp(r.bones.get('Spine2')!), neck = wp(r.bones.get('Neck')!);
    const y = s2.y - 0.06;
    const d = depthAt(r, y);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.085, 0.06, 3, 0.012), mat('#17181b', 0.45));
    const grip = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.08, 0.075, 2, 0.01), mat('#101113', 0.8));
    grip.position.set(-0.05, 0, 0.012);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.065, 24), mat('#141518', 0.35, 0.2));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.012, -0.004, 0.06);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.025, 24), mat('#1c2a45', 0.08, 0.6));
    glass.position.set(0.012, -0.004, 0.0931);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.003, 6, 24), mat(color, 0.4, 0.3));
    ring.position.set(0.012, -0.004, 0.08);
    const hump = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.03, 0.045, 2, 0.008), mat('#17181b', 0.45));
    hump.position.set(0.012, 0.05, 0.005);
    g.add(body, grip, lens, glass, ring, hump);
    g.position.set(0, y, d.front + 0.035);
    g.rotation.x = 0.12;
    const strap = mat(color, 0.7);
    const cz = d.front + 0.02;
    const nz = depthAt(r, neck.y - 0.02, 0.05);
    const st = tube([[-0.07, y + 0.035, cz], [-0.085, y + 0.12, cz - 0.01], [-0.075, neck.y - 0.04, nz.front - 0.005], [-0.06, neck.y, (nz.front + nz.back) / 2], [0, neck.y + 0.012, nz.back - 0.012], [0.06, neck.y, (nz.front + nz.back) / 2], [0.075, neck.y - 0.04, nz.front - 0.005], [0.085, y + 0.12, cz - 0.01], [0.07, y + 0.035, cz]], 0.0055, strap, 64);
    attach(r, 'Spine2', g);
    attach(r, 'Spine2', st);
  },
  pillow(r, color) {
    const neck = wp(r.bones.get('Neck')!);
    const nz = depthAt(r, neck.y + 0.01, 0.05);
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.038, 14, 40, Math.PI * 1.62), mat(color, 0.95));
    // (the gap in front)
    t.rotation.set(Math.PI / 2, 0, Math.PI / 2 + Math.PI * 0.19);
    t.scale.set(1, 1, 0.78);
    t.position.set(0, neck.y + 0.005, (nz.front + nz.back) / 2 - 0.01);
    attach(r, 'Spine2', t);
  },
  flag(r, color) {
    const p = palm(r, 'Right');
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1.18, 10), mat('#c9ccd2', 0.3, 0.9));
    pole.position.y = 0.47;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8), mat('#d8b04a', 0.3, 0.9));
    knob.position.y = 1.065;
    // a pennant with a little wave in it
    const sh = new THREE.PlaneGeometry(0.34, 0.22, 14, 1);
    const pos = sh.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 0.17; // 0..0.34 along the flag
      const yy = pos.getY(i);
      const taper = 1 - (x / 0.34) * 0.92;
      pos.setY(i, yy * taper);
      pos.setZ(i, Math.sin(x * 20) * 0.018 * (x / 0.34));
      pos.setX(i, x);
    }
    sh.computeVertexNormals();
    const flagM = mat(color, 0.75);
    flagM.side = THREE.DoubleSide;
    const flag = new THREE.Mesh(sh, flagM);
    flag.position.set(0.006, 0.93, 0);
    flag.rotation.y = Math.PI * 0.62;
    g.add(pole, knob, flag);
    g.name = 'prop-up';
    g.position.copy(p).add(new THREE.Vector3(0.005, -0.02, 0.012));
    attach(r, 'RightHand', g);
  },
  backpack(r, color) {
    const s2 = wp(r.bones.get('Spine2')!), sh = wp(r.bones.get('LeftArm')!);
    const y = s2.y - 0.07;
    const d = depthAt(r, y, 0.1);
    const ds = depthAt(r, sh.y - 0.02, 0.12);
    const g = new THREE.Group();
    const main = new THREE.Mesh(new RoundedBoxGeometry(0.31, 0.46, 0.17, 4, 0.05), mat(color, 0.85));
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.17, 0.06, 3, 0.025), mat(color, 0.85));
    pocket.position.set(0, -0.1, -0.09);
    const flap = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.09, 0.15, 3, 0.03), mat('#1d2a2c', 0.8));
    flap.position.set(0, 0.2, -0.01);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.38, 18), mat('#c46a2b', 0.8));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.29, 0.0);
    const bands = [-0.1, 0.1].map((x) => { const b = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.006, 6, 20), mat('#2b2b2b', 0.7)); b.rotation.y = Math.PI / 2; b.position.set(x, 0.29, 0); return b; });
    g.add(main, pocket, flap, roll, ...bands);
    g.position.set(0, y, d.back - 0.085);
    const strap = mat('#1d2a2c', 0.8);
    const straps = [-1, 1].map((sgn) => tube([[sgn * 0.09, y + 0.17, d.back - 0.02], [sgn * 0.1, sh.y + 0.035, (ds.front + ds.back) / 2 - 0.02], [sgn * 0.1, sh.y - 0.04, ds.front + 0.012], [sgn * 0.11, y - 0.05, d.front + 0.008], [sgn * 0.14, y - 0.2, d.front - 0.04], [sgn * 0.13, y - 0.2, d.back - 0.02]], 0.011, strap, 48));
    attach(r, 'Spine2', g);
    straps.forEach((s) => attach(r, 'Spine2', s));
  },
  suitcase(r, color) {
    const p = palm(r, 'Right');
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.4, 0.3, 4, 0.03), mat(color, 0.42));
    shell.position.y = -0.27;
    const trim = new THREE.Mesh(new RoundedBoxGeometry(0.158, 0.018, 0.308, 2, 0.008), mat('#3a2412', 0.6));
    trim.position.y = -0.2;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 20, Math.PI), mat('#2a1a0e', 0.5));
    handle.rotation.y = Math.PI / 2;
    handle.position.y = -0.07;
    const studs = [-1, 1].flatMap((sz) => [-1, 1].map((sy) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mat('#d6b15a', 0.3, 0.9)); m.position.set(0.075, -0.27 + sy * 0.17, sz * 0.13); return m; }));
    g.add(shell, trim, handle, ...studs);
    g.name = 'prop-up';
    g.position.copy(p).add(new THREE.Vector3(-0.015, 0.02, 0));
    attach(r, 'RightHand', g);
  },
  globe(r, color) {
    const p = palm(r, 'Left');
    const g = new THREE.Group();
    const tex = new THREE.CanvasTexture(worldCanvas());
    tex.colorSpace = THREE.SRGBColorSpace;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
    ball.rotation.z = 0.41;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.004, 6, 40, Math.PI * 1.2), mat('#c9a24a', 0.3, 0.9));
    ring.rotation.set(0, Math.PI / 2, 0.41 - Math.PI * 0.6);
    g.add(ball, ring);
    g.name = 'prop-up';
    g.position.copy(p).add(new THREE.Vector3(0.045, -0.035, 0.04));
    attach(r, 'LeftHand', g);
    // and the explorer's hat, its band the team's
    const head = wp(r.bones.get('Head')!);
    const hat = new THREE.Group();
    const felt = mat('#8a7a62', 0.85);
    const crownPts = [[0.0, 0.0], [0.098, 0.0], [0.1, 0.03], [0.097, 0.075], [0.085, 0.1], [0.04, 0.108], [0.0, 0.095]].map(([x, y]) => new THREE.Vector2(x, y));
    const crown = new THREE.Mesh(new THREE.LatheGeometry(crownPts, 32), felt);
    crown.scale.set(1, 1, 1.14);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.008, 40, 1, true), felt);
    const brimTop = new THREE.Mesh(new THREE.RingGeometry(0.095, 0.165, 40, 1), felt);
    brimTop.rotation.x = -Math.PI / 2;
    brimTop.position.y = 0.004;
    const brimBot = brimTop.clone();
    brimBot.rotation.x = Math.PI / 2;
    brimBot.position.y = -0.004;
    brim.scale.set(1, 1, 1.12); brimTop.scale.set(1, 1.12, 1); brimBot.scale.set(1, 1.12, 1);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1005, 0.1005, 0.024, 32, 1, true), mat(color, 0.6));
    band.scale.set(1, 1, 1.14);
    band.position.y = 0.017;
    hat.add(crown, brim, brimTop, brimBot, band);
    hat.position.set(head.x, head.y + 0.115, head.z + 0.01);
    hat.rotation.x = -0.08;
    attach(r, 'Head', hat);
  },
};
function worldCanvas() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#2f6fb8';
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#c9b27a';
  // rough continents (equirectangular): blobs
  const blobs: [number, number, number, number][] = [[60, 40, 30, 22], [70, 70, 14, 26], [130, 38, 34, 16], [138, 70, 16, 24], [175, 45, 38, 20], [205, 88, 16, 10], [60, 108, 60, 8], [180, 112, 70, 8]];
  for (const [bx, by, rx, ry] of blobs) { x.beginPath(); x.ellipse(bx, by, rx, ry, 0.2, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#6f9a4c';
  for (const [bx, by, rx, ry] of blobs.slice(0, 6)) { x.beginPath(); x.ellipse(bx + 3, by + 2, rx * 0.6, ry * 0.55, 0.2, 0, Math.PI * 2); x.fill(); }
  return c;
}

// ------------------------------------------------------------------ preview and export
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
export function shot(obj: THREE.Object3D, o: { yaw?: number; look?: number; dist?: number; h?: number; w?: number; hh?: number } = {}) {
  const W = o.w ?? 512, Hh = o.hh ?? 768;
  renderer.setSize(W, Hh);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b2340');
  scene.environment = env;
  scene.environmentIntensity = 0.45;
  const key = new THREE.DirectionalLight('#fff1dc', 2.6);
  key.position.set(1.5, 3, 2.2);
  const rim = new THREE.DirectionalLight('#9fc3ff', 1.8);
  rim.position.set(-2, 2.5, -2.5);
  scene.add(key, rim, new THREE.HemisphereLight('#bcd2ff', '#3a2c22', 0.6));
  const holder = new THREE.Group();
  const parent = obj.parent;
  holder.add(obj);
  holder.rotation.y = o.yaw ?? 0;
  scene.add(holder);
  const cam = new THREE.PerspectiveCamera(30, W / Hh, 0.01, 100);
  const look = o.look ?? 0.85;
  cam.position.set(0, o.h ?? look, o.dist ?? 4);
  cam.lookAt(0, look, 0);
  renderer.render(scene, cam);
  holder.remove(obj);
  parent?.add(obj);
  return renderer.domElement.toDataURL('image/png');
}
const b64 = (ab: ArrayBuffer) => {
  const b = new Uint8Array(ab);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};

export interface Member { key: string; color: string; prop: string; human: any }
export interface Plan {
  cast: Member[];
  /** The rig the clips are made on (an index into the cast). */
  canon: number;
  takes: Take[];
  /** Gestures authored over the idle clip. */
  gestures: Record<string, Key[]>;
}
let lastClips: THREE.AnimationClip[] = [];
let lastRig: Rig | null = null;
let canonHipsY = 0.86;
(window as any).makeClips = async (plan: Plan) => {
  const r = await buildRig(plan.cast[plan.canon].human);
  const clips = await retarget(r, plan.takes);
  const idle = clips.find((c) => c.name === 'idle')!;
  const walk = clips.find((c) => c.name === 'walk')!;
  const H = hinges(r, walk);
  for (const [name, keys] of Object.entries(plan.gestures)) clips.push(author(r, idle, H, name, keys));
  lastClips = clips;
  lastRig = r;
  canonHipsY = r.bindPos.get('Hips')!.y;
  // the clips on the canon's bare skeleton
  toBind(r);
  const skel = r.bones.get('Hips')!.clone(true);
  const holder = new THREE.Group();
  holder.name = 'rig';
  holder.userData.hipsY = canonHipsY;
  holder.add(skel);
  const raw = (await new GLTFExporter().parseAsync(holder, { binary: true, animations: clips })) as ArrayBuffer;
  return { glb: b64(raw), names: clips.map((c) => `${c.name}:${c.duration.toFixed(2)}`) };
};
/** Frames of a clip on the last rig built (to look at). */
(window as any).film = async (name: string, times: number[], o: any = {}) => {
  const r = lastRig!;
  const clip = lastClips.find((c) => c.name === name)!;
  const base = lastClips.find((c) => c.name === (o.base ?? 'idle'))!;
  const mixer = new THREE.AnimationMixer(r.root);
  let add: THREE.AnimationClip | null = null;
  if (o.additive) {
    add = THREE.AnimationUtils.makeClipAdditive(clip.clone(), 0, base);
    mixer.clipAction(base).play();
    const a = mixer.clipAction(add);
    a.blendMode = THREE.AdditiveAnimationBlendMode;
    a.play();
  } else mixer.clipAction(clip).play();
  const imgs: string[] = [];
  for (const t of times) {
    mixer.setTime(t);
    r.root.updateMatrixWorld(true);
    imgs.push(shot(r.root, { yaw: o.yaw ?? 0, dist: o.dist ?? 4.2, look: o.look ?? 0.85, w: 384, hh: 576 }));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(r.root);
  toBind(r);
  return { imgs };
};
(window as any).makeMember = async (m: Member, o: any = {}) => {
  const r = await buildRig(m.human);
  // props placed with the body standing as it idles, then carried by their bones
  const idle = lastClips.find((c) => c.name === 'idle')!;
  poseAt(r, idle, 0);
  // (the clips' hips are the canon's height: this body's legs are its own)
  const hipsY = r.bindPos.get('Hips')!.y;
  r.bones.get('Hips')!.position.multiplyScalar(hipsY / canonHipsY);
  r.root.updateMatrixWorld(true);
  r.root.userData.hipsY = hipsY;
  PROPS[m.prop]?.(r, m.color);
  const views = [shot(r.root, { yaw: 0, dist: 3.4, look: 0.95 }), shot(r.root, { yaw: Math.PI * 0.8, dist: 3.4, look: 0.95 }), shot(r.root, { yaw: -Math.PI / 2, dist: 3.4, look: 0.95 })];
  // (exported standing as it idles: bones without tracks, the fingers, keep that pose)
  r.root.traverse((x: any) => {
    if (!x.isMesh) return;
    const mt = x.material;
    for (const t of [mt.map, mt.normalMap]) if (t) t.userData.mimeType = 'image/png';
  });
  r.root.name = m.key;
  const raw = (await new GLTFExporter().parseAsync(r.root, { binary: true })) as ArrayBuffer;
  return { glb: b64(raw), views };
};
(window as any).castReady = true;
