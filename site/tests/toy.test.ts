/**
 * 公仔 (src/account/toy): the lists agree with each other and with the files, a toy from anywhere is a
 * toy, every move loops without a jolt, and on its way no hand goes through the head or the body.
 *
 *   npx tsx tests/toy.test.ts        (add --all to see every move's worst moment)
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { Vector3 } from "three";
import { MOVES, runMove } from "../src/account/toy/moves";
import { PARTS } from "../src/account/toy/parts";
import { P, REST, SIZE, Springs } from "../src/account/toy/pose";
import { makeRig } from "../src/account/toy/rig";
import { checkToy, FIRST_TOY, randomToy, readSticker, stickerOf, TOY_BEARDS, TOY_COLORS, TOY_HAIRS, TOY_MOVES, TOY_SPECS, TOY_TOPS, TOY_WEAR, type Toy } from "../src/shared/toy";
// (the shapes themselves, from the scripts that make the parts)
import { skull, torso } from "../scripts/toy/body.mjs";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

// ---- the lists ----
assert.deepEqual(MOVES.map((m) => m.id), [...TOY_MOVES]);
ok("the moves are the ones an account may keep");

const parts: [readonly { id: string }[], Record<string, string>][] = [[TOY_HAIRS, PARTS.hair], [TOY_WEAR, PARTS.wear], [TOY_TOPS, PARTS.tops], [TOY_SPECS, PARTS.specs], [TOY_BEARDS, PARTS.beards]];
for (const [list, files] of parts) for (const { id } of list) if (id !== "none") assert.ok(files[id], `${id} has no part`);
const all = Object.values(PARTS).flatMap((v): string[] => (typeof v === "string" ? [v] : Object.values(v)));
for (const f of all) assert.ok(existsSync(new URL(`../public/models/toy/${f}`, import.meta.url)), `${f} is missing: node scripts/toy/build.mjs`);
ok(`everything on the shelves has its part (${all.length} files)`);

// ---- a toy from anywhere ----
for (const junk of [null, 7, "x", [], {}, { v: 1, hair: "short02", skin: 99, color: -4, topColor: -2, move: "fly" }]) assert.deepEqual(checkToy(junk), FIRST_TOY);
assert.deepEqual(checkToy({ ...FIRST_TOY, hair: "afro", topColor: -1, extra: "<script>" }), { ...FIRST_TOY, hair: "afro" });
for (let i = 0; i < 3000; i++) {
  const t = randomToy();
  assert.deepEqual(checkToy(t), t);
}
const kept: Toy = randomToy(Math.random, { move: "flip", skin: 3 });
assert.ok(kept.move === "flip" && kept.skin === 3);
for (const c of TOY_COLORS) for (const v of Object.values(c)) assert.match(v, /^#[0-9a-f]{6}$/);
ok("junk becomes the first toy, and every random one is whole");

for (let i = 0; i < 3000; i++) {
  const t = randomToy();
  assert.deepEqual(readSticker(stickerOf(t, "tea")), { toy: t, move: "tea" });
}
for (const [list] of [[TOY_HAIRS], [TOY_WEAR], [TOY_TOPS], [TOY_MOVES], [TOY_COLORS]] as const) assert.ok(list.length < 36, "one letter isn't enough any more");
for (const s of ["", "hi", "[toy:fly:0000000000000000]", "[toy:wave:00]", "[toy:wave:0000000000000000] hi", "[toy:wave:zzzzzzzzzzzzzzzz"]) assert.equal(readSticker(s), null);
assert.deepEqual(readSticker("[toy:wave:zzzzzzzzzzzzzzzz]"), { move: "wave", toy: FIRST_TOY });
ok("a sticker is a line of text that says the whole toy and its move, and nothing else is one");

// ---- the moves ----
const HAND = 0.088;
const rig = makeRig();
const w = new Float32Array(SIZE);
const show = process.argv.includes("--all");
let worst = "";
for (const m of MOVES) {
  // it ends where it starts: the last moment and the first are next to each other
  const a = new Float32Array(SIZE);
  const b = new Float32Array(SIZE);
  runMove(m.id, 0, a);
  runMove(m.id, m.loop - 1 / 240, b);
  for (const [k, i] of Object.entries(P) as [string, number][]) {
    const wrap = k === "yaw" || k === "pitch" ? 360 : 0;
    const d = Math.abs(a[i] - b[i]);
    const jump = wrap ? Math.min(d % wrap, wrap - (d % wrap)) : d;
    // (the springs take care of the arms and the head; the whole toy has to be continuous by itself)
    if (i < 7) if (!(jump < (wrap || k === "roll" ? 4 : 0.03))) worst += `\n${m.id}: ${k} jumps ${jump.toFixed(3)} where it loops`;
  }
  const s = new Springs();
  s.set(REST);
  let deep = 0;
  let when = "";
  for (let t = 0; t < Math.min(2 * m.loop + 0.5, 24); t += 1 / 60) {
    runMove(m.id, t, w);
    for (const v of w) assert.ok(Number.isFinite(v) && Math.abs(v) < 1500, `${m.id} at ${t}`);
    const mv = m as { hz?: number; z?: number };
    s.step(w, 1 / 60, mv.hz ?? 3.2, mv.z ?? 0.52);
    rig.pose(s.at);
    rig.root.updateMatrixWorld(true);
    for (const [side, hand] of [["left", rig.handL], ["right", rig.handR]] as const) {
      const at = hand.getWorldPosition(new Vector3());
      const inHead = rig.neck.worldToLocal(at.clone());
      const inBody = rig.bones[1].worldToLocal(at.clone());
      // (the neck joint is at 0.9 and the chest's at 0.58 of the toy standing still)
      const head = skull(inHead.x, inHead.y + 0.9, inHead.z) - HAND;
      const body = torso(inBody.x, inBody.y + 0.58, inBody.z) - HAND;
      for (const [what, d] of [["head", head], ["body", body]] as const) if (-d > deep) ((deep = -d), (when = `${side} hand in the ${what} at ${(t % m.loop).toFixed(2)} s`));
    }
  }
  if (show) console.log(`     ${m.id.padEnd(8)} ${(deep * 100).toFixed(1)} ${when}`);
  // (it's 194 high: 5 is a fingertip pressed against a cheek)
  if (deep > 0.052) worst += `\n${m.id}: ${(deep * 100).toFixed(1)} deep, ${when}`;
}
assert.equal(worst, "", `hands go through it:${worst}`);
ok(`${MOVES.length} moves loop smoothly, and no hand goes through the toy`);

console.log(`\nall ${n} passed`);
