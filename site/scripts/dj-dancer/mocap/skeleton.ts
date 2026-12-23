/** Her skeleton as she stands at rest (every bone's turn none), read from one of her figure's files (public/models/dancer/fig/party.fig.gz). */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";

export function herBones(path: string): THREE.Group {
  const raw = gunzipSync(readFileSync(path));
  const file = JSON.parse(raw.subarray(8, 8 + raw.readUInt32LE(4)).toString("utf8")) as { bones: string[]; rest: Record<string, [number, number, number]>; parent: Record<string, string | null> };
  const root = new THREE.Group();
  const made = new Map<string, THREE.Bone>();
  for (const n of file.bones) {
    // (not her fingers, which move by themselves, nor the bones that only spread a limb's turn along it: limbs.ts)
    if (/Hand(Thumb|Index|Middle|Ring|Pinky)|Top$|Roll$|Tip$/.test(n)) continue;
    const up = file.parent[n];
    const from = up ? file.rest[up] : [0, 0, 0];
    const b = new THREE.Bone();
    b.name = n;
    b.position.set(file.rest[n][0] - from[0], file.rest[n][1] - from[1], file.rest[n][2] - from[2]);
    (up ? made.get(up)! : root).add(b);
    made.set(n, b);
  }
  root.updateMatrixWorld(true);
  return root;
}
