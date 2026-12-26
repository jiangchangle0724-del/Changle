/*
 * The big screen's dancer (src/party/dj/dancer/, made by scripts/dj-dancer/; made over on Dec 22): her figure's files and
 * her dances, read as the TV page reads them. Run with `npx tsx tests/dancer.test.ts`
 *  1. Herself in each outfit is put together as the page does (figure.ts, without her pictures): on the Mixamo-named
 *     skeleton the dances are made for, every point's weights adding up to one, standing on the floor, about as tall as she
 *     was made, light enough to draw; her face's moves are her face's alone; and nothing her clothes always cover is in a file.
 *  2. Every dance and idle the page picks has its file; each reads, turns only bones she has, loops whole bars, and its own
 *     tempo is the one the page plans with (dances.ts).
 *  3. Played as the page plays it (three.js clips, time in beats), in each outfit: her feet stay near the floor and her
 *     hips over her feet, her shoulders down; her hair swings and stays out of her; her skirt hangs, covers her and never
 *     goes into her; and all of it comes to rest when she stands still.
 *  4. What she wears and dances when (Nov 18): a song's look by its tempo, the night's stretch's with the DJ; the same
 *     dance on every screen, from the look's, near the song's tempo when one is, eight bars each, the next one different.
 *     Her outfits' colours each change stuffs their cut really has.
 *  5. Her walks across the stage (Nov 20), one a look: checked like her dances (2 and 3), and a step takes her as far as
 *     her planted foot slides back in it (her `stride`), so her feet keep still on the stage going by; a step on each
 *     beat, or on every other on a much faster song.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { COLOURS, cutOf, danceAt, DANCE_BEATS, danceRate, DANCES, FIG_DIR, figFile, IDLES, idleAt, lookOf, LOOKS, MADE, OUTFITS, outfitFor, readDance, stepsPerBeat, WALKS, type Look } from "../src/party/dj/dancer/dances";
import { danceClip } from "../src/party/dj/dancer/her";
import { asSelf, dressed, readFig, type Self } from "../src/party/dj/dancer/figure";
import { softJoin } from "../src/party/dj/dancer/join";
import { easeShoulders } from "../src/party/dj/dancer/limbs";
import { Field, Solid } from "../src/party/dj/dancer/solid";
import type { Maps } from "../src/party/dj/dancer/stuff";
import { feetOf, plantFeet, standFeet } from "../src/party/dj/dancer/plant";
import { entryOf } from "../src/party/dj/dancer/entry";
import { bodyFrom, handDepth, keepHands } from "../src/party/dj/dancer/hands";
import { breeze, makeGlance } from "../src/party/dj/dancer/alive";
import { heed, heedOf } from "../src/party/dj/dancer/heed";
import { CAPTURED_SKATE } from "./support/captured";
import { LIMITS, motionFacts } from "./support/motion";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

const here = fileURLToPath(new URL("..", import.meta.url));
const dir = join(here, "public/models/dancer");
/** a file of hers, from its address */
const onDisk = (address: string) => join(here, "public", address.split("?")[0]);

const unzip = (f: string) => {
  const u = gunzipSync(readFileSync(f));
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
};

const BONES = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"];
for (const s of ["Left", "Right"]) BONES.push(...["Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot"].map((n) => s + n));

/** when the air on her stage is strongest, less a second and a half */
const WINDY = (() => {
  let at = 0, most = 0;
  for (let t = 0; t < 300; t += 0.1) if (Math.hypot(...breeze(t)) > most) (most = Math.hypot(...breeze(t))), (at = t);
  return at - 1.5;
})();

/** One outfit: herself in it (1), the dances on it (2 and 3, each dance's file read once), her hair and skirt (3). */
async function oneOutfit(me: Self, outfit: string, checkedDances: Set<string>) {
  const at = `${outfit}:`;
  // 1. herself in it
  const file = onDisk(figFile(outfit));
  ok(existsSync(file), `${at} its file is there`);
  if (!existsSync(file)) return;
  const wear = await readFig(unzip(file));
  const her = dressed(me, wear, outfit);
  const root = her.root;
  root.updateMatrixWorld(true);
  const bones = new Map<string, THREE.Object3D>();
  const skins: THREE.SkinnedMesh[] = [];
  let tris = 0;
  root.traverse((x) => {
    if ((x as THREE.Bone).isBone) bones.set(x.name, x);
    if ((x as THREE.SkinnedMesh).isSkinnedMesh) skins.push(x as THREE.SkinnedMesh);
    const g = (x as THREE.Mesh).isMesh ? (x as THREE.Mesh).geometry : null;
    tris += g ? (g.index ? g.index.count : g.getAttribute("position").count) / 3 : 0;
  });
  const missing = BONES.filter((b) => !bones.has(b));
  ok(!missing.length, `${at} her skeleton has the dances' bones${missing.length ? ` (not ${missing.join(", ")})` : ""}`);
  const unturned = [...bones.values()].every((b) => b.quaternion.angleTo(new THREE.Quaternion()) < 1e-4);
  ok(unturned, `${at} every bone's rest turn is none (the dances are made for that)`);
  let sumOff = 0;
  const box = new THREE.Box3();
  for (const m of skins) {
    const w = m.geometry.getAttribute("skinWeight");
    for (let i = 0; i < w.count; i++) sumOff = Math.max(sumOff, Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1));
    box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute("position") as THREE.BufferAttribute));
  }
  ok(sumOff < 0.02, `${at} every point's weights add up to one (out by ${sumOff.toFixed(4)} at most)`);
  const tall = box.max.y - box.min.y;
  ok(Math.abs(box.min.y) < 0.012 && tall > 1.65 && tall < 1.8, `${at} standing on the floor, ${tall.toFixed(2)} m tall in her heels and hair`);
  ok(tris < 125000, `${at} ${tris} triangles (her hair counted twice, as it's drawn): light enough for a TV`);
  // what her clothes always cover isn't in the file (wear.py check() says what; the same looked for here, in the file as
  // it's sent): nothing of her skin at the middle of her breasts, nor between her hips
  {
    const g = wear.parts.body.geo;
    const P = g.getAttribute("position");
    const I = g.index!;
    const c = new THREE.Vector3();
    let bare = 0;
    for (let t = 0; t < I.count; t += 3) {
      c.set(0, 0, 0);
      for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(P, I.getX(t + k)));
      c.divideScalar(3);
      const chest = (wear.file.cover ?? []).some(([x, y, z, r]) => Math.hypot(c.x - x, c.y - y, c.z - z) < r - 0.004);
      const hips = Math.abs(c.x) < 0.165 && c.y > 0.862 + 0.3 * Math.max(0, Math.abs(c.x) - 0.06) && c.y < 0.98;
      if (chest || hips) bare++;
    }
    ok(wear.file.cover?.length === 2 && bare === 0, `${at} nothing her clothes cover is in the file (${bare})`);
  }
  // her face's moves: her lids, her smiles, her brows, each only her face's, none far
  {
    const face = me.fig.parts.face;
    const P = face.geo.getAttribute("position");
    const off: string[] = [];
    for (const name of ["blinkL", "blinkR", "soft", "smile", "browUp"]) {
      const a = face.geo.morphAttributes.position?.[face.morphs.indexOf(name)];
      let most = 0;
      let moved = 0;
      let back = 0;
      for (let i = 0; a && i < a.count; i++) {
        const v = Math.hypot(a.getX(i), a.getY(i), a.getZ(i));
        if (v < 2e-4) continue;
        moved++;
        most = Math.max(most, v);
        if (P.getZ(i) < -0.02 || P.getY(i) < 1.42) back++;
      }
      if (!a || moved < 20 || most > 0.024 || back) off.push(`${name}: ${moved} points, ${(most * 1000).toFixed(1)} mm, ${back} elsewhere`);
    }
    ok(!off.length, `${at} her blinks, smiles and brows move her face, and only her face${off.length ? ` (${off.join("; ")})` : ""}`);
  }
  const chains = me.fig.file.hair?.chains ?? [];
  ok(chains.length >= 12 && chains.flat().every((b) => bones.has(b.name)), `${at} her hair hangs on ${chains.length} chains, each joint in her skeleton`);
  const hips = bones.get("Hips") as THREE.Object3D;
  const hipsRest = hips.position.clone();
  const lf = bones.get("LeftFoot") as THREE.Object3D;
  const rf = bones.get("RightFoot") as THREE.Object3D;
  const ankle = lf.getWorldPosition(new THREE.Vector3()).y;
  const toe = (bones.get("LeftToeBase") as THREE.Object3D).getWorldPosition(new THREE.Vector3()).y;

  // 2 and 3. her dances
  // her shape, that her hands are kept out of (Nov 25; dancer/hands.ts), and her hair (solid.ts)
  const body = bodyFrom(root, wear.file.shapes ?? []);
  ok(body && body.parts.length === 6 && body.arms.length === 2, `${at} her trunk's and thighs' shape in her file, for her hands (${body?.parts.map((p) => p.bone.name).join(", ")})`);
  const solid = new Field(me.fig.file.hair!.on);
  const own = new Solid((wear.file.shapes ?? []).filter((q) => /Hips|Leg/.test(q.bone)));
  const skirt = her.skirt!;
  ok(skirt && skirt.length > 500 * 3, `${at} her skirt is cloth (${skirt?.length / 3} points)`);
  const nu = wear.file.skirt!.nu;
  const hemAt = () => {
    let y = 0;
    for (let i = skirt.length / 3 - nu; i < skirt.length / 3; i++) y += skirt[i * 3 + 1];
    return hips.getWorldPosition(new THREE.Vector3()).y - y / nu;
  };
  her.swing(1 / 60);
  const long = hemAt();
  // is each leg inside her skirt: the skirt's row at the height of a place high on her thigh goes all the way round it
  const nv = wear.file.skirt!.nv;
  const inSkirt = () =>
    ["Left", "Right"].every((q) => {
      const [up, knee] = [`${q}UpLeg`, `${q}Leg`].map((b) => bones.get(b)!.getWorldPosition(new THREE.Vector3()));
      const way = knee.sub(up).normalize();
      // (kicked up to her hip, a thigh is out over the hem of a short skirt)
      if (way.y > -0.55) return true;
      const p = up.clone().addScaledVector(way, 0.1);
      let best = -1;
      let near = Infinity;
      for (let j = wear.file.skirt!.sewn; j < nv; j++) {
        let y = 0;
        for (let u = 0; u < nu; u++) y += skirt[(j * nu + u) * 3 + 1] / nu;
        if (Math.abs(y - p.y) < near) [near, best] = [Math.abs(y - p.y), j];
      }
      let turn = 0;
      for (let u = 0; u < nu; u++) {
        const [a, b] = [u, (u + 1) % nu].map((c) => Math.atan2(skirt[(best * nu + c) * 3] - p.x, skirt[(best * nu + c) * 3 + 2] - p.z));
        turn += Math.atan2(Math.sin(b - a), Math.cos(b - a));
      }
      return Math.abs(turn) > 5;
    });
  const walks: readonly { id: string; bpm: number; stride?: number }[] = Object.values(WALKS);
  let lastClip: THREE.AnimationClip | null = null;
  for (const d of [...DANCES, ...IDLES, ...walks]) {
    const f = join(dir, "dance", `${d.id}.bin.gz`);
    if (!existsSync(f)) {
      ok(false, `${d.id}: its file is there`);
      continue;
    }
    const dance = readDance(unzip(f));
    const h = dance.head;
    if (!checkedDances.has(d.id)) {
      checkedDances.add(d.id);
      ok(h.id === d.id && h.bones.every((b) => bones.has(b)), `${d.id}: reads, turns only her bones (${h.bones.length})`);
      ok(h.beats > 0 && (h.beats % 4 === 0 || h.beats === 2) && h.frames > 10, `${d.id}: a loop of whole bars (${h.beats} beats, ${h.frames} frames)`);
      ok(Math.abs(60 / h.beat - d.bpm) < 0.5, `${d.id}: its own tempo is the planned one (${(60 / h.beat).toFixed(1)} bpm)`);
    }
    // played as the page plays it
    const back = softJoin(dance, wear.file.rest);
    if (!checkedDances.has(`${d.id} join`)) {
      checkedDances.add(`${d.id} join`);
      // (Dec 24: eased into its start in half a beat, a dance flicked her hands back to it, up to six metres a second)
      ok(back.is < 3, `${d.id}: back round to its start her hands go as they dance (${back.is.toFixed(1)} m/s at most, ${back.was.toFixed(1)} in the file)`);
    }
    easeShoulders(dance, wear.file.rest);
    const clip = danceClip(dance, hipsRest);
    ok(Math.abs(clip.duration - h.beats) < 1e-6, `${at} ${d.id}: a clip ${h.beats} beats long`);
    const mixer = new THREE.AnimationMixer(root);
    const a = mixer.clipAction(clip);
    a.play();
    let lowFoot = 0;
    let far = 0;
    let shrug = 0;
    let nods = 0;
    const v = new THREE.Vector3();
    // (how far below the bottom of her neck her shoulders hang as she was made)
    const hang = wear.file.rest.Neck[1] - wear.file.rest.LeftArm[1];
    for (let k = 0; k < 24; k++) {
      a.time = (k / 24) * h.beats;
      mixer.update(0);
      root.updateMatrixWorld(true);
      const fy = Math.min(lf.getWorldPosition(v).y, rf.getWorldPosition(new THREE.Vector3()).y);
      lowFoot = Math.max(lowFoot, Math.abs(fy - ankle));
      const hp = hips.getWorldPosition(new THREE.Vector3());
      far = Math.max(far, Math.hypot(hp.x, hp.z));
      // (Dec 23; Steve: "脖子部分看起来还是有点别扭": the dances had her neck bent back from her chest by thirty degrees, all through)
      const nq = bones.get("Neck")!.quaternion;
      nods += (2 * Math.atan2(nq.x, nq.w)) / 24;
      // (her arms down, her shoulders are too: Dec 22, they were up round her ears in every dance)
      for (const q of ["Left", "Right"]) {
        const [sh, el, ch, nk] = [`${q}Arm`, `${q}ForeArm`, "Spine2", "Neck"].map((b) => bones.get(b)!.getWorldPosition(new THREE.Vector3()));
        const up = nk.clone().sub(ch).normalize();
        if (el.clone().sub(sh).normalize().dot(up) < -0.7) shrug = Math.max(shrug, sh.clone().sub(nk).dot(up) + hang);
      }
    }
    ok(shrug < 0.05, `${at} ${d.id}: with her arms down her shoulders are down (${(shrug * 100).toFixed(1)} cm up at most)`);
    ok(Math.abs(nods) < 0.35, `${at} ${d.id}: her neck comes up out of her chest as it does standing (${Math.round((nods * 180) / Math.PI)} degrees off, on the whole)`);
    ok(lowFoot < 0.3, `${at} ${d.id}: a foot near the floor all through (ankle off its rest height by ${lowFoot.toFixed(2)} m at most)`);
    // 5. a walk: how far a step takes her, from how fast her planted foot (the lower one) slides back
    if (d.stride && !checkedDances.has(`${d.id} stride`)) {
      checkedDances.add(`${d.id} stride`);
      const n = h.frames;
      const at2 = (k: number) => {
        a.time = (k / n) * h.beats;
        mixer.update(0);
        root.updateMatrixWorld(true);
        return [lf.getWorldPosition(new THREE.Vector3()), rf.getWorldPosition(new THREE.Vector3())];
      };
      const speeds: number[] = [];
      for (let k = 0; k < n; k++) {
        const [l0, r0] = at2(k);
        const [l1, r1] = at2(k + 1);
        if (Math.abs(l0.y - r0.y) < 0.01) continue;
        const [p0, p1] = l0.y < r0.y ? [l0, l1] : [r0, r1];
        speeds.push(((p0.z - p1.z) / (h.beats / n)) * (1 / h.beat));
      }
      speeds.sort((x, y) => x - y);
      const step = speeds[speeds.length >> 1] * h.beat;
      ok(Math.abs(step - d.stride) < 0.06, `${d.id}: a step takes her ${d.stride} m (her planted foot slides back ${step.toFixed(2)} m in one)`);
    }
    ok(far < 0.45, `${at} ${d.id}: her hips stay over her spot (${far.toFixed(2)} m out at most)`);
    // 6. the common mistakes in motion (Nov 21), on her first outfit: every frame as the page plays it,
    // her hands kept out of her as the page keeps them (Nov 25; Steve: "帮我查这个舞蹈，手会穿身体")
    if (!checkedDances.has(`${d.id} motion`)) {
      checkedDances.add(`${d.id} motion`);
      const n = h.frames;
      const pose = (k: number) => {
        a.time = (k / n) * h.beats;
        mixer.update(0);
        root.updateMatrixWorld(true);
        if (body) keepHands(body);
        return { at: (b: string) => (bones.get(b) as THREE.Object3D).getWorldPosition(new THREE.Vector3()), turn: (b: string) => (bones.get(b) as THREE.Object3D).quaternion, inside: body ? handDepth(body).depth : undefined };
      };
      const f = motionFacts(n, n / (h.beats * h.beat), pose, { ankle, toe }, !!d.stride);
      if (process.env.MOTION_TABLE) console.log("MOTION", d.id, JSON.stringify(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Math.round(v * 1000) / 1000]))));
      // (her feet may slide as much as the real dancer's did there: support/motion.ts, LIMITS)
      // (a frame either way is only how the file's numbers are rounded)
      const limit = { ...LIMITS, skate: Math.max(LIMITS.skate, (CAPTURED_SKATE[d.id] ?? 0) + 0.1) + 1 / n };
      const bad = (Object.keys(limit) as (keyof typeof limit)[]).filter((k) => f[k] > limit[k]);
      ok(!bad.length, `${d.id}: moves like a person (${bad.length ? bad.map((k) => `${k} ${f[k].toFixed(2)} over ${limit[k].toFixed(2)}`).join(", ") : "no skating, sinking, floating, knees bending back, hands in her, falling off a foot, jerks or seam"})`);
    }
    // 7. the hand-over into it from the dance before (Nov 21; Steve: 换舞时脚滑), blended as the page
    // blends them, her feet planted (dancer/plant.ts): the foot waiting stays where it stood, the one
    // stepping comes off the floor on the way, and at the end she stands as the new dance has her
    if (lastClip && !checkedDances.has(`${d.id} handover`)) {
      checkedDances.add(`${d.id} handover`);
      const mx = new THREE.AnimationMixer(root);
      const a1 = mx.clipAction(lastClip), a2 = mx.clipAction(clip);
      a1.play();
      a2.play();
      const feet = feetOf(root)!;
      const token = {};
      const N = 20;
      let wait = 0;
      let lifted = true;
      let end = 0;
      const anim = [new THREE.Vector3(), new THREE.Vector3()];
      for (let s = -1; s <= N; s++) {
        const k = Math.max(0, s / N);
        const e = k * k * (3 - 2 * k);
        a1.time = (lastClip.duration / 2 + (s + 1) * 0.06) % lastClip.duration;
        a2.time = ((s + 1) * 0.06) % clip.duration;
        a1.setEffectiveWeight(s < 0 ? 1 : 1 - e);
        a2.setEffectiveWeight(s < 0 ? 0 : e);
        mx.update(0);
        root.updateMatrixWorld(true);
        feet.legs.forEach((l, i) => l.foot.getWorldPosition(anim[i]));
        plantFeet(feet, s < 0 ? null : token, k);
        if (s < 0 || !feet.plant) continue;
        // (a foot waiting for its step, along the floor: its heel may rise, when the new dance stands her
        // taller than her leg reaches)
        for (let j = 0; j < 2; j++) {
          const w = feet.legs[j].foot.getWorldPosition(new THREE.Vector3()).sub(feet.plant[j]);
          if (k < feet.start[j]) wait = Math.max(wait, Math.hypot(w.x, w.z));
        }
        const i = feet.first;
        const p = (k - feet.start[i]) / 0.45;
        if (p > 0.3 && p < 0.7 && anim[i].distanceTo(feet.plant[i]) > 0.04) {
          const y = feet.legs[i].foot.getWorldPosition(new THREE.Vector3()).y;
          lifted &&= y > Math.min(feet.plant[i].y, anim[i].y) + 0.005;
        }
      }
      feet.legs.forEach((l, i) => (end = Math.max(end, l.foot.getWorldPosition(new THREE.Vector3()).distanceTo(anim[i]))));
      ok(wait < 0.005 && lifted && end < 0.001, `${at} ${lastClip.name || "before"} into ${d.id}: her feet stay where they stand, then step (waiting foot off ${(wait * 1000).toFixed(1)} mm, at the end ${(end * 1000).toFixed(1)} mm off)`);
      mx.stopAllAction();
      mx.uncacheRoot(root);
    }
    // 8. her standing feet as the page keeps them (Nov 23; Steve: "跳舞的动作太多问题了，仔细核查"; plant.ts
    // standFeet; not her walks, which the page doesn't hold): seven seconds of the dance, and a foot on the floor doesn't slide (nine in ten of its
    // moments under 0.15 m a second, as the motion checks ask of a dance), and no foot ever jumps
    if (!checkedDances.has(`${d.id} stand`) && !walks.some((w) => w.id === d.id)) {
      checkedDances.add(`${d.id} stand`);
      const mx = new THREE.AnimationMixer(root);
      const act = mx.clipAction(clip);
      act.play();
      const feet = feetOf(root)!;
      const fps = 60;
      const slides: number[] = [];
      let fastest = 0;
      const last: (THREE.Vector3 | null)[] = [null, null];
      for (let s = 0; s < fps * 7; s++) {
        act.time = (s / fps) % clip.duration;
        mx.update(0);
        root.updateMatrixWorld(true);
        standFeet(feet, 1 / fps, true);
        feet.legs.forEach((l, i) => {
          const p = l.foot.getWorldPosition(new THREE.Vector3());
          const was = last[i];
          if (was && s > fps) {
            if (p.y < feet.low[i] + 0.02 && was.y < feet.low[i] + 0.02) slides.push(Math.hypot(p.x - was.x, p.z - was.z) * fps);
            fastest = Math.max(fastest, p.distanceTo(was) * fps);
          }
          last[i] = p;
        });
      }
      slides.sort((a, b) => a - b);
      const slide = slides.length ? slides[Math.floor(slides.length * 0.9)] : 0;
      ok(slide < 0.15 && fastest < 7, `${at} ${d.id}: her standing feet stay put (${slide.toFixed(2)} m/s, fastest ${fastest.toFixed(1)} m/s)`);
      mx.stopAllAction();
      mx.uncacheRoot(root);
    }
    // 9. where it starts when it comes in (Nov 25; dancer/entry.ts): on a whole bar, and the bar where her hips
    // face nearest the room through its first beats (or the first bar, unless another is much nearer)
    if (!checkedDances.has(`${d.id} entry`) && DANCES.some((x) => x.id === d.id)) {
      checkedDances.add(`${d.id} entry`);
      const tr = clip.tracks.find((x) => x.name === "Hips.quaternion")!;
      const it = new THREE.QuaternionLinearInterpolant(tr.times, tr.values, 4, new Float32Array(4));
      const turns = {
        beats: () => clip.duration,
        facing: (_: string, t: number) => {
          const v = it.evaluate(((t % clip.duration) + clip.duration) % clip.duration);
          const f = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(v[0], v[1], v[2], v[3]));
          return Math.atan2(f.x, f.z);
        },
      };
      const off = (skip: number) => Math.max(...[0, 0.5, 1, 1.5].map((s) => Math.abs(turns.facing("", skip + s))));
      const skip = entryOf(turns, d.id, 0, 0);
      const bars = Array.from({ length: Math.ceil(clip.duration / 4) }, (_, i) => off(i * 4));
      ok(skip % 4 === 0 && skip < clip.duration && off(skip) <= Math.min(...bars) + 0.3 + 1e-6,
        `${at} ${d.id} comes in ${skip / 4} bars in, her hips ${Math.round((off(skip) * 180) / Math.PI)} degrees from the room at most`);
    }
    lastClip = clip;
    // her hair and skirt through it, as the page moves them: never nowhere, her hair out of her, her skirt out of her too
    // (it lies on her) and hanging down, not ridden up her
    {
      her.still();
      let bad = 0;
      let hairIn = 0;
      let hairMost = 0;
      let skirtIn = 0;
      let moved = 0;
      let short = 0;
      let sleeves = 0;
      let lostSleeve = false;
      let out = 0;
      let seen = 0;
      const tips = chains.map((c) => ({ bone: bones.get(c[c.length - 1].name)!, tail: new THREE.Vector3(...c[c.length - 1].tail), near: Math.min(0, c[c.length - 1].near) }));
      const before = tips.map(() => new THREE.Vector3());
      // (her head turned to the room as on the page; a lock across her throat from one side to the other, like a scarf: Dec 24)
      const head = heedOf(root)!;
      const eye = new THREE.Vector3(0, 1.06, 5.2);
      const chest = bones.get("Spine2")!;
      const locks = chains.map((c) => c.map((j) => bones.get(j.name)!));
      let scarf = 0;
      let looks = 0;
      const fps = 60;
      const beatS = 60 / d.bpm;
      const secs = 3;
      for (let k = 0; k < fps * secs; k++) {
        a.time = (((k / fps / beatS) % h.beats) + h.beats) % h.beats;
        mixer.update(0);
        root.updateMatrixWorld(true);
        heed(head, eye, 1 / fps);
        // (in the air of her stage, at its strongest somewhere in this)
        her.air!(breeze(WINDY + k / fps));
        her.swing(1 / fps);
        root.updateMatrixWorld(true);
        solid.bone(bones.get(solid.name)!.matrixWorld.elements);
        tips.forEach((t, i) => {
          const p = t.tail.clone().applyMatrix4(t.bone.matrixWorld);
          if (!Number.isFinite(p.x + p.y + p.z)) bad++;
          if (k > 0 && p.distanceTo(before[i]) > 1e-4) moved++;
          before[i].copy(p);
          // (a lock spreads round its chain, whose end may lie a few millimetres in her as it was made)
          const deep = solid.depth(p.x, p.y, p.z, t.near);
          hairMost = Math.max(hairMost, deep);
          if (deep > 0.006) hairIn++;
        });
        if (k % 6) continue;
        const inv = chest.matrixWorld.clone().invert();
        looks++;
        if (locks.some((l) => l.some((_, j) => {
          if (!j) return false;
          const [q, p] = [l[j - 1], l[j]].map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv));
          if (q.x * p.x >= 0 || Math.abs(p.x - q.x) < 1.2 * Math.abs(p.y - q.y)) return false;
          const f = q.x / (q.x - p.x);
          return q.z + (p.z - q.z) * f > 0.01 && q.y + (p.y - q.y) * f > 0.06;
        }))) scarf++;
        for (const b of new Set(own.bones)) own.bone(b, bones.get(b)!.matrixWorld.elements);
        for (let i = nu * wear.file.skirt!.sewn; i < skirt.length / 3; i++) {
          const [x, y, z] = [skirt[i * 3], skirt[i * 3 + 1], skirt[i * 3 + 2]];
          if (!Number.isFinite(x + y + z)) bad++;
          if (own.depth(x, y, z, 0) > 0.008) skirtIn++;
        }
        (her.cloths ?? []).forEach((c, i) => {
          const arm = bones.get(`${i ? "Right" : "Left"}Arm`)!.getWorldPosition(new THREE.Vector3()).sub(root.position);
          for (let q = 0; q < c.length; q += 3) {
            const far = Math.hypot(c[q] - arm.x, c[q + 1] - arm.y, c[q + 2] - arm.z);
            if (!Number.isFinite(far)) lostSleeve = true;
            sleeves = Math.max(sleeves, far);
          }
        });
        if (k < fps * 0.5) continue;
        seen++;
        if (!inSkirt()) out++;
        if (hemAt() < long * 0.45) short++;
      }
      ok(bad === 0, `${at} ${d.id}: her hair and skirt swing, never off to nowhere`);
      ok(moved > tips.length * 10, `${at} ${d.id}: and do move (${moved} moves)`);
      ok(hairIn <= tips.length * fps * secs * 0.01, `${at} ${d.id}: her hair stays out of her (${hairIn} ends in her, ${(hairMost * 1000).toFixed(0)} mm at most)`);
      ok(scarf <= looks * 0.2, `${at} ${d.id}: no lock lies across her throat (${scarf} of ${looks} looks)`);
      ok(skirtIn <= skirt.length * 0.03, `${at} ${d.id}: her skirt lies on her, not in her (${skirtIn})`);
      // (a sleeve goes where her arm takes it, and never off to nowhere)
      ok(sleeves <= 0.95 && !lostSleeve, `${at} ${d.id}: ${her.cloths?.length ? `her sleeves hang on her arms (${sleeves.toFixed(2)} m from them at most)` : "no sleeves"}`);
      // (in what she dances it in: nobody does a street dance in a ballgown)
      const worn = LOOKS.filter((l) => OUTFITS[l].some((o) => cutOf(o) === outfit));
      const hers = !("looks" in d) || (d.looks as readonly Look[]).some((l) => worn.includes(l));
      if (!wear.file.skirt!.cuts && hers) ok(out <= seen * 0.08, `${at} ${d.id}: both her legs stay inside it (${out} of ${seen} looks not)`);
      ok(short <= seen * 0.12, `${at} ${d.id}: and hangs down (ridden up in ${short} of ${seen} looks)`);
    }
    a.stop();
    mixer.uncacheRoot(root);
  }
  // standing still a while: they come to rest, hanging
  root.traverse((x) => {
    if ((x as THREE.Bone).isBone && !/^Hair\d/.test(x.name)) x.quaternion.identity();
  });
  hips.position.copy(hipsRest);
  her.still();
  her.air!([0, 0, 0]);
  for (let k = 0; k < 420; k++) her.swing(1 / 60);
  root.updateMatrixWorld(true);
  const tip = bones.get(chains[0][chains[0].length - 1].name)!;
  const p0 = new THREE.Vector3().setFromMatrixPosition(tip.matrixWorld);
  const s0 = skirt.slice();
  for (let k = 0; k < 60; k++) her.swing(1 / 60);
  root.updateMatrixWorld(true);
  const p1 = new THREE.Vector3().setFromMatrixPosition(tip.matrixWorld);
  let still = 0;
  for (let i = 0; i < skirt.length; i++) still = Math.max(still, Math.abs(skirt[i] - s0[i]));
  // (her fingers are never quite still, and a few points of cloth may creep; the skirt as a whole doesn't)
  ok(p0.distanceTo(p1) < 0.003, `${at} standing still, her hair comes to rest (${(p0.distanceTo(p1) * 1000).toFixed(1)} mm in a second)`);
  ok(still < 0.03, `${at} and her skirt (${(still * 1000).toFixed(1)} mm)`);
  her.dispose();
}

async function main() {
  const outfits = [...new Set(Object.values(OUTFITS).flat())];
  const cuts = [...new Set(outfits.map(cutOf))];
  console.log(`her outfits: ${outfits.join(", ")}`);
  // (herself, once: one face in every outfit; her pictures are there, not read here)
  const PICTURES = ["face", "back", "mask", "bump", "smile", "eye", "lash", "hair"];
  // (their addresses change with them: dances.ts MADE)
  const sum = createHash("sha256");
  for (const d of ["fig", "dance"]) for (const f of readdirSync(join(dir, d)).sort()) sum.update(f).update(readFileSync(join(dir, d, f)));
  const made = sum.digest("hex").slice(0, 8);
  ok(MADE === made, `her files' addresses are this making of them (dances.ts: MADE = "${made}")`);
  ok(PICTURES.every((n) => existsSync(join(here, "public", FIG_DIR, `${n}.webp`))), "her pictures are there");
  const me = asSelf(await readFig(unzip(join(here, "public", FIG_DIR, "person.fig.gz"))), Object.fromEntries(PICTURES.map((n) => [n, new THREE.Texture()])) as Maps);
  const checkedDances = new Set<string>();
  for (const cut of cuts) await oneOutfit(me, cut, checkedDances);
  for (const o of outfits.filter((x) => x.includes("/"))) {
    const wear = await readFig(unzip(onDisk(figFile(o))));
    const has = new Set([...Object.values(wear.parts).map((p) => p.file.mat), ...(wear.file.layers ?? []).map((l) => l.mat), ...(wear.file.more ?? []).flatMap((m) => m.layers.map((l) => l.mat))]);
    const lost = Object.keys(COLOURS[o] ?? { none: "" }).filter((m) => !has.has(m));
    ok(!lost.length, `${o}: each stuff it changes is one its cut has${lost.length ? ` (not ${lost.join(", ")})` : ""}`);
  }

  // (her eyes: Dec 24) at rest on the one she looks at, a jump now and then, away for half a second at most, never far; and the air: soft, never still
  {
    let seed = 5;
    const look = makeGlance(() => ((seed = (seed * 16807) % 2147483647) / 2147483647));
    let far = 0, most = 0, away = 0, longest = 0, jumps = 0, was = [0, 0];
    const N = 60 * 120;
    for (let k = 0; k < N; k++) {
      const [x, y] = look(k / 60, 1 / 60);
      const r = Math.hypot(x, y);
      most = Math.max(most, r);
      if (r > 0.06) far++, away++, (longest = Math.max(longest, away));
      else away = 0;
      if (Math.hypot(x - was[0], y - was[1]) > 0.004) jumps++;
      was = [x, y];
    }
    ok(most < 0.23 && far / N > 0.02 && far / N < 0.16 && longest < 60, `her eyes are on the room, now and then off it (${((far / N) * 100).toFixed(0)}% of the time, ${(longest / 60).toFixed(2)} s at most, ${((most * 180) / Math.PI).toFixed(0)} degrees)`);
    ok(jumps > 60 && jumps < N * 0.12, `they rest and jump, they don't swim (${jumps} of ${N} pictures)`);
    const s = Array.from({ length: 3000 }, (_, k) => Math.hypot(...breeze(k / 10)));
    ok(Math.max(...s) < 0.55 && Math.min(...s) > 0.04, `the air on her stage: ${Math.min(...s).toFixed(2)} to ${Math.max(...s).toFixed(2)} m/s`);
  }

  // 4. what she wears and dances when
  ok(lookOf(75, "peak") === "sweet" && lookOf(100, "warm") === "party" && lookOf(128, "warm") === "club", "a song's look by its own tempo: a ballad sweet, one in between party, a fast one club");
  ok(lookOf(null, "cool") === "sweet" && lookOf(null, "slow") === "sweet" && lookOf(null, "warm") === "party" && lookOf(null, "build") === "club" && lookOf(null, "peak") === "club", "no song's tempo: the night's stretch's look");
  ok(LOOKS.every((l) => OUTFITS[l].length > 0), "every look has an outfit to wear");
  // (a song wears the same outfit every time; songs spread over the look's outfits)
  ok(outfitFor("party", "abc") === outfitFor("party", "abc") && outfitFor("sweet", null) === OUTFITS.sweet[0], "a song's outfit is its own");
  const worn = new Set(Array.from({ length: 40 }, (_, i) => outfitFor("club", `song${i}`)));
  ok(worn.size === OUTFITS.club.length, `songs wear all of a look's outfits (${[...worn].join(", ")})`);
  ok(LOOKS.every((l) => WALKS[l].stride > 0.4 && WALKS[l].stride < 0.9), "every look has a walk, a step of half a metre or so");
  ok(stepsPerBeat(87.8, 90) === 1 && stepsPerBeat(124.1, 72) === 1 && stepsPerBeat(87.8, 128) === 0.5, "a step on each beat, on every other when the song is much faster than her walk");
  ok(danceAt(40, "club", 125) === danceAt(40, "club", 125), "the same beat, the same dance (on every screen)");
  ok(danceAt(0, "club", 125) === danceAt(DANCE_BEATS - 1, "club", 125), `one dance for ${DANCE_BEATS} beats`);
  for (const look of LOOKS as readonly Look[])
    for (const bpm of [72, 80, 100, 125, 140]) {
      const seen = new Set<string>();
      let wrong = 0;
      let last = "";
      let repeats = 0;
      for (let k = 0; k < 12; k++) {
        const id = danceAt(k * DANCE_BEATS, look, bpm);
        seen.add(id);
        const d = DANCES.find((x) => x.id === id);
        if (!d || !d.looks.includes(look)) wrong++;
        if (id === last) repeats++;
        last = id;
      }
      ok(wrong === 0, `${look} at ${bpm}: only its look's dances`);
      ok(seen.size > 1 && repeats === 0, `${look} at ${bpm}: never the same dance all song, nor twice running (${seen.size} of them)`);
    }
  // (Dec 24: she dances rather than stands wherever two of her dances fit; the gown to the floor isn't worn in a low wide stance)
  const kinds = (look: Look, bpm: number, outfit?: string) => new Set(Array.from({ length: 24 }, (_, k) => danceAt(k * DANCE_BEATS, look, bpm, outfit)));
  for (const bpm of [108, 125]) ok(![...kinds("sweet", bpm)].some((i) => i.startsWith("idle")) && kinds("sweet", bpm, "cloud").size >= 3, `the DJ warming up at ${bpm}: she dances, not stands (${[...kinds("sweet", bpm, "cloud")].join(", ")})`);
  ok(kinds("sweet", 108).has("salsa_side") && !kinds("sweet", 108, "cloud/jade").has("salsa_side") && !kinds("party", 108, "cloud/rose").has("salsa_side"), "the gown to the floor: not in the salsa's wide steps");
  const near = (bpm: number) => Math.abs(Math.log(bpm / (DANCES.find((d) => d.id === danceAt(0, "club", bpm)) as { bpm: number }).bpm));
  ok(near(118) < Math.log(1.25), "a song at 118: a dance near its tempo");
  // (Nov 25: never hurried: in every look and at every tempo with dances enough, each dance chosen goes at
  // most 12% faster than it was danced, or half-time)
  {
    let hurried = 0;
    let checked = 0;
    for (const look of LOOKS)
      for (let bpm = 70; bpm <= 175; bpm += 5)
        for (let k = 0; k < 8; k++) {
          const id = danceAt(k * DANCE_BEATS, look, bpm);
          const r = danceRate(id, bpm);
          const d = DANCES.find((x) => x.id === id)!;
          const pool = DANCES.filter((x) => x.looks.includes(look) && danceRate(x.id, bpm) !== null);
          if (pool.length < 2) continue;
          checked++;
          if (r === null || (bpm * r) / d.bpm > 1.1201) hurried++;
        }
    ok(checked > 200 && hurried === 0, `no dance hurried: ${checked} choices, ${hurried} more than 12% faster than it was danced`);
  }
  ok(IDLES.some((i) => i.id === idleAt(5).id) && idleAt(5).id !== idleAt(65).id, "with no song, one idle, then the other");
}

main()
  .then(() => {
    if (failed) {
      console.log(`\n${failed} failed`);
      process.exit(1);
    }
    console.log("\nall passed");
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
