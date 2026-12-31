/**
 * A real dancer's motion (FBX: Unity-Chan's stage show, Microsoft's Rocketbox) as plain numbers for onto.py: every bone's place
 * and turn in the world, thirty times a second, the rest pose before them. The files themselves stay out of the repository
 * (README: where they come from and what may be done with them).
 *
 * usage (from site/): npx tsx scripts/dj-dancer/mocap/read.ts <out dir> <a.fbx> [b.fbx …]   → name.json, name.f32
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

const FPS = 30;
const page = globalThis as unknown as { window?: unknown; document?: unknown };
// (FBXLoader reads pictures too, on a page: here there's no page and they aren't wanted)
page.window ??= globalThis;
page.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };

const [out, ...files] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const f of files) {
  const b = readFileSync(f);
  const fbx = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const bones: THREE.Object3D[] = [];
  fbx.traverse((o) => {
    if ((o as THREE.Bone).isBone || o.type === "Bone") bones.push(o);
  });
  const clip = fbx.animations.reduce((x, y) => (y.duration * y.tracks.length > x.duration * x.tracks.length ? y : x));
  const n = Math.round(clip.duration * FPS) + 1;
  const buf = new Float32Array((n + 1) * bones.length * 7);
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  let k = 0;
  const put = () => {
    fbx.updateMatrixWorld(true);
    for (const x of bones) {
      x.getWorldPosition(v);
      x.getWorldQuaternion(q);
      buf.set([v.x, v.y, v.z, q.x, q.y, q.z, q.w], k);
      k += 7;
    }
  };
  put();
  const mixer = new THREE.AnimationMixer(fbx);
  mixer.clipAction(clip).play();
  for (let i = 0; i < n; i++) {
    mixer.setTime(Math.min(clip.duration - 1e-4, i / FPS));
    put();
  }
  const name = basename(f).replace(/\.fbx$/i, "");
  writeFileSync(join(out, `${name}.f32`), Buffer.from(buf.buffer));
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ name, fps: FPS, frames: n, bones: bones.map((x) => x.name) }));
  console.log(name, n, "frames of", bones.length, "bones");
}
