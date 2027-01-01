/**
 * What the big screen asks of its dancer (`Her`; figure.ts makes her), and her dances: each fetched when it's first wanted
 * and kept, played as three.js clips whose time is in beats (a loop `beats` long), set from the speaker's beat every frame.
 */
import * as THREE from "three";
import { danceFile, readDance, type DanceHead } from "./dances";
import type { Shape } from "./solid";

/** The files come gzipped (Cloudflare doesn't compress .glb or .bin): unzipped by the browser's own stream (or fflate). */
export async function fetchZipped(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const raw = new Uint8Array(await res.arrayBuffer());
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) return raw.buffer;
  if (typeof DecompressionStream !== "undefined") {
    const out = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(out).arrayBuffer();
  }
  const { gunzipSync } = await import("three/examples/jsm/libs/fflate.module.js");
  const u = gunzipSync(raw);
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
}

/**
 * A dance as a three.js clip, its time in beats (a loop `beats` long): each bone's turn, and the hips'
 * place over where they stand (`hipsRest`, her rest's). One more key than the file has, the first
 * again, so the loop closes.
 */
export function danceClip(d: { head: DanceHead; q: Int16Array; hips: Int16Array }, hipsRest: THREE.Vector3): THREE.AnimationClip {
  const { head, q, hips } = d;
  const B = head.bones.length;
  const N = head.frames;
  const times = new Float32Array(N + 1);
  for (let j = 0; j <= N; j++) times[j] = (j / N) * head.beats;
  const tracks: THREE.KeyframeTrack[] = [];
  for (let i = 0; i < B; i++) {
    const vals = new Float32Array((N + 1) * 4);
    for (let j = 0; j <= N; j++) {
      const o = ((j % N) * B + i) * 4;
      for (let c = 0; c < 4; c++) vals[j * 4 + c] = q[o + c] / 32767;
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${head.bones[i]}.quaternion`, times, vals));
  }
  const hv = new Float32Array((N + 1) * 3);
  const m = (head.mm ?? 1) / 1000;
  for (let j = 0; j <= N; j++) {
    const o = (j % N) * 3;
    hv[j * 3] = hipsRest.x + hips[o] * m;
    hv[j * 3 + 1] = hipsRest.y + hips[o + 1] * m;
    hv[j * 3 + 2] = hipsRest.z + hips[o + 2] * m;
  }
  tracks.push(new THREE.VectorKeyframeTrack("Hips.position", times, hv));
  return new THREE.AnimationClip(head.id, head.beats, tracks);
}

export type Her = {
  root: THREE.Group;
  /** which outfit this is (dances.ts OUTFITS) */
  outfit: string;
  /** her eyes' height, for framing */
  eyes: number;
  /** fetches a dance (once); resolves when it can be danced */
  learn(id: string): Promise<void>;
  knows(id: string): boolean;
  /** her pose: `dance` at `t` beats into it, eased in from `from` (k of the way) */
  pose(dance: string, t: number, from?: { dance: string; t: number } | null, k?: number): void;
  /** which way `dance` has her hips facing `t` beats into it (radians round her up axis, 0 the room), or
   * null before it's learnt; and its loop's length in beats */
  facing(dance: string, t: number): number | null;
  beats(dance: string): number | null;
  /** whether the dance she's in moves her fingers itself */
  fingers(): boolean;
  /** after `pose`: her hair and skirt swing on `dt` seconds */
  swing(dt: number): void;
  /** her eyes closed this much (0 open, 1 shut): her lids come down them (a blink) */
  blink(k: number): void;
  /** her face (0 to 1 each): a smile (closed first, then her teeth), her brows up */
  face(smile: number, brows: number): void;
  /** her eyes on someone (world), as far as eyes turn, her lids with them */
  look?(world: THREE.Vector3, off?: readonly [number, number]): void;
  /** the air round her from now on (m/s; alive.ts `breeze`): her hair and what hangs on her move in it */
  air?(wind: readonly [number, number, number]): void;
  /** her own shape under her clothes, part by part (figure.ts), for her hands to rest on (hands.ts) */
  shapes?: Shape[];
  /** her skirt's points where they are now, in the dance's own place (x y z; for the tests) */
  skirt?: ArrayLike<number> & { slice(): ArrayLike<number> };
  /** the same of her sleeves, left then right */
  cloths?: ArrayLike<number>[];
  /** less work a frame (a machine too slow for all of it) */
  easy?(): void;
  /** her hair and skirt back at rest (she was away a while) */
  still(): void;
  dispose(): void;
};

/** Her dances on a skeleton: each fetched when it's first wanted and kept, posed by its beat. */
export function danceMoves(on: THREE.Object3D, hipsRest: THREE.Vector3, fit?: (d: ReturnType<typeof readDance>) => void): Pick<Her, "learn" | "knows" | "pose" | "facing" | "beats" | "fingers"> & { stop(): void } {
  const mixer = new THREE.AnimationMixer(on);
  const actions = new Map<string, THREE.AnimationAction>();
  const learning = new Map<string, Promise<void>>();
  const own = new Set<string>();
  let now = "";

  // a file that didn't come is tried again, but not every frame: after half a minute
  const failed = new Map<string, number>();
  const learn = (id: string) => {
    let p = learning.get(id);
    const at = failed.get(id);
    if (!p && at !== undefined && performance.now() - at < 30_000) return Promise.reject(new Error(`${id} not here`));
    if (!p) {
      p = (async () => {
        const dance = readDance(await fetchZipped(danceFile(id)));
        if (dance.head.own) own.add(id);
        else fit?.(dance);
        const clip = danceClip(dance, hipsRest);
        const a = mixer.clipAction(clip);
        a.play();
        a.setEffectiveWeight(0);
        actions.set(id, a);
      })();
      learning.set(id, p);
      p.catch(() => {
        learning.delete(id);
        failed.set(id, performance.now());
      });
    }
    return p;
  };

  const facingOf = new Map<string, THREE.Interpolant>();
  const facing = (dance: string, t: number) => {
    const a = actions.get(dance);
    if (!a) return null;
    let f = facingOf.get(dance);
    if (!f) {
      const tr = a.getClip().tracks.find((x) => x.name === "Hips.quaternion");
      if (!tr) return null;
      f = new THREE.QuaternionLinearInterpolant(tr.times, tr.values, 4, new Float32Array(4));
      facingOf.set(dance, f);
    }
    const d = a.getClip().duration;
    const v = f.evaluate((((t % d) + d) % d));
    const q = new THREE.Quaternion(v[0], v[1], v[2], v[3]);
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return Math.atan2(ahead.x, ahead.z);
  };
  const pose = (dance: string, t: number, from: { dance: string; t: number } | null = null, k = 1) => {
    const a = actions.get(dance);
    const f = from ? actions.get(from.dance) : null;
    // only the one or two dancing are worked out (the rest skipped, not just weighed at nothing)
    for (const x of actions.values()) {
      x.enabled = x === a || (x === f && k < 1);
      x.setEffectiveWeight(0);
    }
    if (!a) return;
    now = dance;
    const at = (x: THREE.AnimationAction, beat: number) => {
      const d = x.getClip().duration;
      x.time = ((beat % d) + d) % d;
    };
    at(a, t);
    if (f && f !== a && k < 1) {
      at(f, from!.t);
      f.setEffectiveWeight(1 - k);
      a.setEffectiveWeight(k);
    } else a.setEffectiveWeight(1);
    mixer.update(0);
  };
  return {
    learn,
    knows: (id) => actions.has(id),
    pose,
    facing,
    beats: (dance) => actions.get(dance)?.getClip().duration ?? null,
    fingers: () => own.has(now),
    stop: () => void mixer.stopAllAction(),
  };
}
