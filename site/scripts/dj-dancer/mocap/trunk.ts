/**
 * The dances from Mixamo, her trunk and neck put right (Dec 23; Steve: "脖子部分看起来还是有点别扭").
 *
 * retarget.ts used to line up every bone with Mixamo's before turning it: right for an arm (Mixamo's stand straight out, hers
 * hang), wrong for her back. Both figures stand upright, but the joints inside them don't sit in the same places (her neck's
 * line leans 31 degrees forward where Mixamo's leans 10, with the necks themselves alike), so in every dance her neck was
 * bent back by 21 degrees, her chest dropped by 9 and her hips tucked under by 15. Here that turn is taken out again: each
 * part of her back turns as far from how it stands as the dancer's did. Her arms, legs and head keep the way they point, and
 * her hips stay over her legs. retarget.ts doesn't put it in any more: only for files made before.
 *
 * usage (from site/): npx tsx scripts/dj-dancer/mocap/trunk.ts <dances in> <dances out> <id> [id …]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import * as THREE from "three";
import { readDance } from "../../../src/party/dj/dancer/dances";
import { herBones } from "./skeleton";

/** degrees each part is turned forward: where her bone pointed at rest, less where Mixamo's (its X Bot) does */
const TURN: Record<string, number> = { Hips: 15.3, Spine: 10.5, Spine1: -0.6, Spine2: -9.1, Neck: 21.5, ...JSON.parse(process.env.TURN ?? "{}") };

const [from, to, ...ids] = process.argv.slice(2);
const body = herBones("public/models/dancer/fig/party.fig.gz");
const X = new THREE.Vector3(1, 0, 0);
const bone = (n: string) => body.getObjectByName(n)!;
const pos = (n: string) => bone(n).getWorldPosition(new THREE.Vector3());
const hipsRest = bone("Hips").position.clone();
for (const id of ids) {
  const raw = gunzipSync(readFileSync(join(from, `${id}.bin.gz`)));
  const { head, q, hips } = readDance(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  const B = head.bones.length;
  const mine = head.bones.map((n) => (body.getObjectByName(n) ? n : null));
  const last = new Map<string, THREE.Quaternion>();
  const mm = head.mm ?? 1;
  // (her hips written to a tenth of a millimetre: rounded to whole ones twice, a standing foot would tremble)
  const fine = new Int16Array(hips.length);
  for (let f = 0; f < head.frames; f++) {
    mine.forEach((n, i) => {
      const o = (f * B + i) * 4;
      if (n) bone(n).quaternion.set(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize();
    });
    const at = [0, 1, 2].map((k) => (hips[f * 3 + k] * mm) / 1000);
    bone("Hips").position.set(hipsRest.x + at[0], hipsRest.y + at[1], hipsRest.z + at[2]);
    body.updateMatrixWorld(true);
    const world = new Map(mine.filter((n) => n).map((n) => [n!, bone(n!).getWorldQuaternion(new THREE.Quaternion())]));
    const socket = pos("LeftUpLeg").add(pos("RightUpLeg")).multiplyScalar(0.5);
    // (her collarbones go with her chest)
    const collar = ["LeftShoulder", "RightShoulder"].map((n) => bone(n).quaternion.clone());
    for (const [n, deg] of Object.entries(TURN)) world.get(n)!.multiply(new THREE.Quaternion().setFromAxisAngle(X, THREE.MathUtils.degToRad(deg)));
    ["LeftShoulder", "RightShoulder"].forEach((n, i) => world.get(n)!.copy(world.get("Spine2")!).multiply(collar[i]));
    const set = (n: string) => {
      const b = bone(n), up = world.get(b.parent!.name);
      b.quaternion.copy(up ? up.clone().invert().multiply(world.get(n)!) : world.get(n)!).normalize();
      b.updateMatrixWorld(true);
    };
    for (const n of mine) if (n) set(n);
    // (her pelvis tips about her hip joints, which stay where they were: her legs and feet do too)
    const by = socket.sub(pos("LeftUpLeg").add(pos("RightUpLeg")).multiplyScalar(0.5));
    [by.x, by.y, by.z].forEach((x, k) => (fine[f * 3 + k] = Math.round((at[k] + x) * 10000)));
    mine.forEach((n, i) => {
      if (!n) return;
      const b = bone(n).quaternion, was = last.get(n);
      // (one hemisphere from frame to frame, so the numbers between two go the short way)
      if (was ? was.dot(b) < 0 : b.w < 0) b.set(-b.x, -b.y, -b.z, -b.w);
      last.set(n, b.clone());
      b.toArray().forEach((x, j) => (q[(f * B + i) * 4 + j] = Math.round(x * 32767)));
    });
  }
  // (as pack.ts writes them)
  const json = new TextEncoder().encode(JSON.stringify({ ...head, mm: 0.1 }));
  const start = 4 + json.length + ((4 - ((4 + json.length) % 4)) % 4);
  const file = new Uint8Array(start + q.byteLength + fine.byteLength).fill(0x20);
  new DataView(file.buffer).setUint32(0, json.length, true);
  file.set(json, 4);
  file.set(new Uint8Array(q.buffer, q.byteOffset, q.byteLength), start);
  file.set(new Uint8Array(fine.buffer), start + q.byteLength);
  writeFileSync(join(to, `${id}.bin.gz`), gzipSync(file, { level: 9 }));
  console.log(id, head.frames, "frames");
}
