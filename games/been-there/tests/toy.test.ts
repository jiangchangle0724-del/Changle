// The travelers as toys: their files (made by scripts/toys), the bounds they go by, and everything they
// can do, played through on every one of them without a screen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Texture, Vector3 } from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { CHARACTERS } from "../src/client/art/characters";
import { bound, stride, when } from "../src/client/stride";
import { FACES, readToy, SHEET, Toy, type Act, type ToyIn, type Who } from "../src/client/world3d/toy";

const bytes = (key: string) => {
  const b = readFileSync(new URL(`../src/client/media/3d/${key}.toy`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const STAND: ToyIn = { base: "idle", walk: null, drift: 0, air: 0, scared: false, mood: "idle", above: 0.7 };
const FRAME = 1 / 60;

test("a walk by the clock: `when` is `stride` the other way round, and each space gets one whole bound", () => {
  for (const steps of [1, 2, 3, 6, 12]) {
    for (let s = 0; s <= steps + 1e-9; s += 0.05) assert.ok(Math.abs(stride(when(s, steps), steps) - Math.min(s, steps)) < 1e-6, `${s} of ${steps}`);
    let last = bound(0, steps);
    assert.deepEqual(last, { n: 0, u: 0 });
    const seen = new Set<number>();
    for (let k = 0; k <= steps; k += 0.004) {
      const b = bound(k, steps);
      seen.add(b.n);
      assert.ok(b.n + b.u >= last.n + last.u - 1e-6, "never back");
      assert.ok(b.n - last.n <= 1, "none skipped");
      // (its feet touch each space as the walk gets there)
      if (b.n > last.n) assert.ok(Math.abs(stride(k, steps) - b.n) < 0.02);
      last = b;
    }
    assert.equal(seen.size, steps);
    assert.deepEqual(bound(steps, steps), { n: steps - 1, u: 1 });
    assert.deepEqual(bound(steps + 3, steps), { n: steps - 1, u: 1 });
  }
  assert.deepEqual(bound(1, 0), { n: 0, u: 0 });
});

test("each traveler's file: one mesh, light enough for six at once on a phone, every point held by its joints, a sheet of faces", async () => {
  await MeshoptDecoder.ready;
  for (const { key } of CHARACTERS) {
    const buf = bytes(key);
    assert.ok(buf.byteLength < 120_000, `${key}: ${buf.byteLength} bytes`);
    const { geo } = await readToy(buf, new Texture());
    const tris = geo.index!.count / 3;
    assert.ok(tris > 5_000 && tris < 13_000, `${key}: ${tris} triangles`);
    const n = geo.getAttribute("position").count;
    const pos = geo.getAttribute("position");
    const bone = geo.getAttribute("skinIndex");
    const pull = geo.getAttribute("skinWeight").array;
    const stuff = geo.getAttribute("stuff").array;
    let faces = 0;
    for (let i = 0; i < n; i++) {
      assert.equal(pull[i * 4] + pull[i * 4 + 1] + pull[i * 4 + 2] + pull[i * 4 + 3], 255);
      for (let c = 0; c < 4; c++) assert.ok(bone.array[i * 4 + c] < 13);
      assert.ok(Math.abs(pos.getX(i)) < 1.9 && pos.getY(i) > -0.06 && pos.getY(i) < 2.9 && Math.abs(pos.getZ(i)) < 1.3, `${key}: a point at ${pos.getX(i)}, ${pos.getY(i)}, ${pos.getZ(i)}`);
      if (stuff[i * 4 + 2]) faces++;
    }
    assert.ok(faces > 200, `${key} has a face`);
    for (let i = 0; i < geo.index!.count; i++) assert.ok(geo.index!.getX(i) < n);
    // (the picture is a webp, big enough for what's on it)
    const len = new DataView(buf).getUint32(4, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))) as { at: { face: [number, number] } };
    const face = new Uint8Array(buf, 8 + len + head.at.face[0], head.at.face[1]);
    assert.equal(new TextDecoder("latin1").decode(face.subarray(8, 12)), "WEBP");
  }
  assert.ok(FACES.length <= SHEET.cols * SHEET.rows);
});

test("everything a toy does: its legs stay under it, nothing goes astray, and it's standing again when it's done", async () => {
  const acts: Act[] = ["wave", "cheer", "shock", "sad", "think", "smug", "nod", "shake", "look", "own"];
  const a = new Vector3();
  const b = new Vector3();
  for (const { key } of CHARACTERS) {
    const kit = await readToy(bytes(key), new Texture());
    const toy = new Toy(key as Who, kit);
    const under = (what: string) => {
      const hips = toy.joint("hips").getWorldPosition(a).y;
      for (const f of toy.feet) {
        f.getWorldPosition(b);
        assert.ok(Number.isFinite(b.x + b.y + b.z), `${key}, ${what}`);
        assert.ok(b.y < hips - 0.05, `${key}, ${what}: a foot at ${b.y.toFixed(2)}, its hips at ${hips.toFixed(2)}`);
      }
      const head = toy.joint("head").getWorldPosition(b).y;
      assert.ok(head > hips + 0.2, `${key}, ${what}: its head at ${head.toFixed(2)}`);
      toy.root.traverse((o) => assert.ok(Number.isFinite(o.quaternion.w + o.position.y + o.scale.y), `${key}, ${what}`));
    };
    for (let i = 0; i < 30; i++) toy.update(FRAME, STAND);
    for (const act of acts) {
      toy.do(act);
      assert.equal(toy.acting, act);
      let made = false;
      let t = 0;
      for (; toy.acting && t < 6; t += FRAME) {
        toy.update(FRAME, STAND);
        under(`${act} at ${t.toFixed(2)} s`);
        if (toy.looks !== "own" && toy.looks !== "shut") made = true;
      }
      assert.ok(t > 0.9 && t < 5, `${act}: ${t} s`);
      assert.ok(made || act === "shake", `${key} makes a face: ${act}`);
      for (let i = 0; i < 40; i++) toy.update(FRAME, STAND);
      assert.ok(["own", "shut"].includes(toy.looks), "its own face again");
    }
    // A dozen spaces, one bound to each: up in the air between them, down on each.
    const per = 0.25;
    let ups = 0;
    let up = false;
    for (let t = 0; t <= 12 * per; t += FRAME) {
      toy.update(FRAME, { ...STAND, base: "walk", walk: { k: t / per, steps: 12 } });
      under(`walking, ${t.toFixed(2)} s`);
      const y = toy.mesh.skeleton.bones[0].parent!.position.y;
      if (y > 0.2 && !up) ups++;
      up = y > 0.2;
    }
    assert.equal(ups, 12);
    // Sent over the middle it flies, lying nearly flat: its feet about level with its hips, never over them.
    for (const scared of [false, true]) {
      let flat = -1;
      for (let i = 0; i < 180; i++) {
        toy.update(FRAME, { ...STAND, air: Math.min(1, i / 30), scared, mood: scared ? "shock" : "idle" });
        const hips = toy.joint("hips").getWorldPosition(a).y;
        for (const f of toy.feet) flat = Math.max(flat, f.getWorldPosition(b).y - hips);
      }
      assert.ok(flat > -0.1 && flat < 0.03, `${key}, flying: its feet ${flat.toFixed(2)} over its hips`);
      for (let i = 0; i < 60; i++) toy.update(FRAME, STAND);
      under("down again");
    }
    // Halfway through a wave, off for a walk: the wave is dropped.
    toy.do("wave");
    for (let i = 0; i < 20; i++) toy.update(FRAME, STAND);
    toy.update(FRAME, { ...STAND, base: "walk", walk: { k: 0, steps: 3 } });
    assert.equal(toy.acting, null);
    // The samba, and a long frame in the middle of it (a phone that stuttered).
    for (let i = 0; i < 200; i++) {
      toy.update(i % 50 ? FRAME : 0.06, { ...STAND, base: "samba" });
      under("dancing");
    }
    // Its mood lasts after it has acted it out.
    for (let i = 0; i < 60; i++) toy.update(FRAME, { ...STAND, mood: "smug" });
    assert.equal(toy.looks, "smug");
  }
});
