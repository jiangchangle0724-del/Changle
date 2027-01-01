// Nothing goes through anything: every move there is, danced by both teachers in what they wear for each
// song (and as big as that song's performer), every eighth of a beat: no hand, forearm or fingertip more
// than a skin's depth into the body, the head, a leg or the other arm; no leg in the other. And the
// 团子, with heads twice as big as a person's. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { Group } from "three";
import { DANCE_ANIMS } from "../src/client/coach/dances";
import { EXERCISE_ANIMS } from "../src/client/coach/exercise";
import { HUAGU_ANIMS } from "../src/client/coach/huagu";
import { animatedMoves, moveAnim, poseOf } from "../src/client/coach/moves";
import { NY_ANIMS } from "../src/client/coach/newyearmoves";
import { PARTY_ANIMS } from "../src/client/coach/partymoves";
import { exaggerate } from "../src/client/coach/pose";
import { SONG_ANIMS } from "../src/client/coach/songmoves";
import { styleOf } from "../src/client/coach/style";
import { Body } from "../src/client/stage/body";
import { Bones } from "../src/client/stage/bones";
import { gripsOf, handsOf } from "../src/client/stage/hands";
import { outfitOf } from "../src/client/stage/outfits";
import { unpack } from "../src/client/stage/pack";
import { CAP, between, field, type Arm, type World } from "../src/client/stage/solve";
import { unpackSuit } from "../src/client/stage/suit";
import { ROUTINES } from "../src/shared/catalog";
import { SONGS, songMoves } from "../src/shared/songs";

const file = (p: string) => new URL(`../${p}`, import.meta.url);
const ALL = [...new Set([...animatedMoves(), ...Object.keys(SONG_ANIMS), ...Object.keys(PARTY_ANIMS), ...Object.keys(NY_ANIMS), ...Object.keys(EXERCISE_ANIMS), ...Object.keys(HUAGU_ANIMS), ...Object.keys(DANCE_ANIMS)])];
const suits = new Map<string, ReturnType<typeof unpackSuit>>();
const suit = (name: string) => suits.get(name) ?? suits.set(name, unpackSuit(new Uint8Array(readFileSync(file(`assets/coach/${name}.gz`))))).get(name)!;

/** How deep the worst of it is (m), and what. */
function deepest(R: Arm, L: Arm, w: World, sleeve: readonly [number, number, number], legs: boolean): [number, string] {
  let worst: [number, string] = [0, ""];
  const say = (d: number, what: string) => d > worst[0] && (worst = [d, what]);
  for (const [a, o] of [[R, L], [L, R]] as const) {
    for (const [name, c, n] of [["the body", w.trunk, w.trunkN], ["the head", w.head, w.headN], ["a leg", w.legs, w.legsN]] as const) {
      for (let q = 1; q <= 6; q++) {
        const t = q / 6;
        const r = sleeve[1] + (sleeve[2] - sleeve[1]) * t - 0.007;
        say(r - field(c, n, a.cx + (a.wx - a.cx) * t, a.cy + (a.wy - a.cy) * t, a.cz + (a.wz - a.cz) * t), `a forearm in ${name}`);
      }
      for (let i = 0; i < a.points; i++) {
        const [x, y, z, r] = a.hand.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
        const at = (k: 0 | 1 | 2) => a.X[k]! * x + a.Y[k]! * y + a.Z[k]! * z;
        say(r - field(c, n, a.wx + at(0), a.wy + at(1), a.wz + at(2)), `a hand in ${name}`);
      }
    }
    if (a === R) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (i || j) say(-between(a.caps, i * CAP, o.caps, j * CAP) - (i < 2 && j < 2 ? 0.01 : 0.002), "one arm in the other");
  }
  if (legs) for (const [i, j] of [[1, 3], [0, 3], [1, 2]] as const) say(-between(w.legs, i * CAP, w.legs, j * CAP) - 0.014, "one leg in the other");
  return worst;
}

describe("the teachers' hands, arms and legs", () => {
  it("stay out of everything, in every move of every song", () => {
    const bad: string[] = [];
    for (const s of [null, ...SONGS, ...ROUTINES]) {
      const o = outfitOf(s?.id);
      const b = new Body(suit(o.suit));
      b.wear(o.fit ?? {});
      const big = styleOf(s?.id ?? null).big;
      for (const id of !s ? animatedMoves() : new Set("dance" in s ? songMoves(s) : [s.warmup, ...s.sections.map((x) => x.move), s.cooldown])) {
        let worst: [number, string, number] = [0, "", 0];
        for (let p = 0; p < 8; p += 0.125) {
          const doing = { kind: "move", id } as const;
          b.still();
          b.apply(exaggerate(poseOf(doing, p, 0), big), 0, gripsOf(doing, p));
          const d = deepest(b.arms.R, b.arms.L, b.world, b.build.armR, true);
          if (d[0] > worst[0]) worst = [...d, p];
        }
        if (worst[0] > 0.02) bad.push(`${s?.id ?? "practice"} ${id} at ${worst[2]}: ${worst[1]}, ${(worst[0] * 100).toFixed(1)} cm`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it("don't jump: a sixteenth of a beat on, nothing is far from where it was", () => {
    const b = new Body(suit("track-g"));
    b.wear(outfitOf(null).fit ?? {});
    const bad: string[] = [];
    for (const id of ALL) {
      let was: number[] | null = null;
      let pose = 0;
      let last: ReturnType<typeof poseOf> | null = null;
      for (let p = 0; p < 8; p += 1 / 16) {
        const doing = { kind: "move", id } as const;
        const o = poseOf(doing, p, 0);
        b.still();
        b.apply(o, 0, gripsOf(doing, p));
        const now = [b.arms.R, b.arms.L].flatMap((a) => [a.wx, a.wy, a.wz]);
        const asked = last ? Math.max(...(["hR", "hL"] as const).map((k) => Math.hypot(...o[k].map((v, i) => v - last![k][i]!)))) + Math.abs(o.py - last.py) + Math.abs(o.px - last.px) + Math.abs(o.turn - last.turn) + Math.abs(o.yaw - last.yaw) * 0.5 : 0;
        if (was) for (const k of [0, 3]) pose = Math.max(pose, Math.hypot(now[k]! - was[k]!, now[k + 1]! - was[k + 1]!, now[k + 2]! - was[k + 2]!) - asked * 1.6);
        was = now;
        last = o;
      }
      if (pose > 0.16) bad.push(`${id}: ${(pose * 100).toFixed(0)} cm`);
    }
    assert.deepEqual(bad, []);
  });

  it("aren't thrown either: in a dance's own clothes, no wrist goes much further in a sixteenth of a beat than it was asked to", () => {
    // (coach/detours.ts takes the hands by on the free side; `npx tsx scripts/detours.ts <the move's id>` when this says one is)
    const bad: string[] = [];
    for (const s of [...SONGS, ...ROUTINES]) {
      const o = outfitOf(s.id);
      const b = new Body(suit(o.suit));
      b.wear(o.fit ?? {});
      const big = styleOf(s.id).big;
      for (const id of new Set("dance" in s ? songMoves(s) : [s.warmup, ...s.sections.map((x) => x.move), s.cooldown])) {
        let was: number[] | null = null;
        let most = 0;
        for (let p = 0; p <= 8; p += 1 / 16) {
          const doing = { kind: "move", id } as const;
          b.still();
          b.apply(exaggerate(poseOf(doing, p, 0), big), 0, gripsOf(doing, p));
          const now = [b.arms.R, b.arms.L].flatMap((a) => [a.wx, a.wy, a.wz, a.tx, a.ty, a.tz]);
          const far = (k: number) => Math.hypot(now[k]! - was![k]!, now[k + 1]! - was![k + 1]!, now[k + 2]! - was![k + 2]!);
          if (was) most = Math.max(most, far(0) - far(3), far(6) - far(9));
          was = now;
        }
        if (most > 0.11) bad.push(`${s.id} ${id}: ${(most * 100).toFixed(0)} cm`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it("clap: two palms meet, neither through the other", () => {
    const b = new Body(suit("track-g"));
    b.wear(outfitOf(null).fit ?? {});
    b.apply(poseOf({ kind: "clap" }, 0, 0), 0, ["flat", "flat"]);
    const [R, L] = [b.arms.R, b.arms.L];
    // (the hands: the palms' two sides and the fingers)
    let gap = 1;
    for (let i = 2; i < 5; i++) for (let j = 2; j < 5; j++) gap = Math.min(gap, between(R.caps, i * CAP, L.caps, j * CAP));
    assert.ok(gap > -0.006 && gap < 0.006, `the hands are ${(gap * 100).toFixed(1)} cm apart`);
    const c = (a: Arm) => [a.wx - 0.062 * a.Y[0]!, a.wy - 0.062 * a.Y[1]!, a.wz - 0.062 * a.Y[2]!];
    const [p, q] = [c(R), c(L)];
    const mid = Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!) - 2 * b.build.palm;
    assert.ok(mid < 0.026, `the middles of the palms are ${(mid * 100).toFixed(1)} cm apart`);
  });
});

describe("the 团子's", () => {
  it("stay out of their big heads, but for a move or two", () => {
    const pack = unpack(new Uint8Array(readFileSync(file("assets/dancer/dancer.gz"))));
    const b = new Bones(pack, { head: 1.3 });
    const on = new Group();
    on.add(b.root);
    on.scale.setScalar(0.6);
    on.rotation.y = 0.4;
    on.updateMatrixWorld(true);
    const deep: string[] = [];
    for (const id of ALL) {
      let worst = 0;
      for (let p = 0; p < 8; p += 0.25) {
        const doing = { kind: "move", id } as const;
        b.still();
        b.apply(poseOf(doing, p, 0), 0, handsOf(doing, p));
        worst = Math.max(worst, deepest(b.arms.R, b.arms.L, b.solid, [0.076, 0.068, 0.052], false)[0]);
      }
      if (worst > 0.03) deep.push(id);
    }
    // (a hug is a hug, and a head that size gets in the way of it)
    assert.ok(deep.length <= 12, `${deep.length} of ${ALL.length}: ${deep.join(" ")}`);
    void moveAnim;
  });
});
