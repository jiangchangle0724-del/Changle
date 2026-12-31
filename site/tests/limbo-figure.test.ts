/*
 * 林波舞's 3D figure against the bar (src/party/limbo/scene3d/figure.ts): nobody goes through it
 * (Steve, 2026-12-04: 「人物会有不符合物理逻辑穿杆子的现象」). Run with `npx tsx tests/limbo-figure.test.ts`.
 * The body here is the one the stage draws (the same parts, built and posed the same way), every
 * point of it, placed on the floor the way the stage places it.
 *  1. The bar's heights: over the head standing straight, knee-high flat out, lower every degree.
 *  2. Leaning at any bar's angle, the top of the body is a finger under that bar: never over its
 *     underside, never far below it (the figure is the gauge: at the bar's angle it just fits).
 *     (Every bar there is: the two shallower ones of whoever has theirs two notches higher as well.)
 *  3. Going under, frame by frame as the stage plays it (the pose eased in from wherever the lean
 *     was, at 60 and at 30 frames a second, anywhere along the bar, front row and back): no point of
 *     the body is ever inside the bar, at every bar of the ladder; nor under a slanted bar (歪着过),
 *     which is lower on one side.
 *  4. The plan for it: a level bar at the lean's own height needs no sinking; a deep lean comes out
 *     further (the head trails behind) and takes longer; then a step back to the line.
 *  5. The way back for the next bar goes round the stand away from the camera: never across the
 *     bar, clear of the stand, on the mat, and ends in its own place.
 *  6. Who stands where (`placesFor`): one player to fifteen. Nobody goes through a stand either:
 *     the arm next to one comes in going by it.
 *  7. Over backwards (lean much too far past a bar and stay there: measure.ts): from the lean to
 *     flat on the back, frame by frame, nothing goes through the floor to speak of, the bar isn't
 *     touched and no stand is, and it ends lying down.
 *  8. Arms beside same-row neighbours: two players clear every lean and frame of a pass;
 *     three and four fully tuck the inner arms, printing the accepted grazing distances.
 *  9. The season's hats (hats.ts): they stand up over the head, so they give as the bar goes over;
 *     frame by frame no corner of one is in the bar, and they stand up again after.
 * 10. Waving in the group photo (one row of two, three or four): from the hand going up to it being
 *     down again, it touches nobody else's head, hair or hat.
 * 11. Walking under (走过去): a stretch of the way with every step, however quick or slow the steps come and
 *     however far back they really are; out on the other side after the last one; and down on their back
 *     where they are when they come up half way. Never through the bar or a stand, nor through the floor.
 *  As CI runs it (half a minute or so) it goes through the ends of the rows and a spread of the rest;
 *  `FULL=1 npx tsx tests/limbo-figure.test.ts` goes through every place and every way under (ten minutes).
 */
import * as THREE from "three";
import { ARM_CLEAR, BAR_R, FACE, FWD, POLE_X, Z_AFTER, Z_BEFORE, advance, applyJoints, barHeight, buildFigure, fallTurn, jogging, leaning, makeParts, onBack, placesFor, planPass, roundTheStand, slantFor, standAt, standing, targetFor, tuckFor, walkedOut, wayAt, type ArmRoom, type FigureState, type Joints, type Pass } from "../src/party/limbo/scene3d/figure";
import { FALL_DEG, WALK_GIVE, fallLine } from "../src/party/limbo/measure";
import { DUCK, hatOn, press } from "../src/party/limbo/scene3d/hats";
import { photo, type Place } from "../src/party/limbo/scene3d/places";
import { cone, santa } from "../src/party/limbo/scene3d/shapes";
import { EASE_FIRST, LIMBO_ANGLES, POSE_DEEPEST, TILT_SIDES, WALK_STEPS } from "../src/shared/engine/games/limbo";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const RAD = Math.PI / 180;
const cm = (m: number) => (m * 100).toFixed(1);
/** The stands and the mat, as world.ts has them. */
const POLE_R = 0.04;
const BAR_LEN = 2.5;
const MAT = 1.95;
/** Every angle a bar can lie at: everybody's, and the two that somebody whose own is two notches higher starts from (ease.ts). */
const BARS = [...EASE_FIRST, ...LIMBO_ANGLES];
/** Every place and every way under, or (as CI runs it) the ends of the rows and a spread of the rest. */
const FULL = !!process.env.FULL;
const uniq = (ps: { slot: number; depth: number }[]) => [...new Map(ps.map((p) => [`${p.slot.toFixed(3)}|${p.depth}`, p])).values()];
/** Every place anyone stands, one player to twenty (the same place twice is one). */
const EVERY = uniq(Array.from({ length: 20 }, (_, i) => placesFor(i + 1)).flat());
/** One, two, three and six players' places, and both ends of both rows of fifteen and of twenty. */
const PLACES = FULL ? EVERY : uniq([...placesFor(1), ...placesFor(2), ...placesFor(3), ...placesFor(6), placesFor(15)[0], placesFor(15)[1], placesFor(15)[13], placesFor(15)[14], placesFor(20)[1], placesFor(20)[18], placesFor(20)[19]]);
/** A few of them: the middle, both ends of the longest row, the back row's left end. */
const SOME = [placesFor(1)[0], placesFor(15)[0], placesFor(15)[14], placesFor(15)[1]];

// the stage's own figure, to measure on
const rig = buildFigure(makeParts());
rig.root.rotation.y = FACE;
const NAMES = ["pelvis", "chest", "neck", "head", "hair", "eyes", "left upper arm", "left forearm", "left hand", "left thigh", "left shin", "left foot", "right upper arm", "right forearm", "right hand", "right thigh", "right shin", "right foot", "phone"];
const v = new THREE.Vector3();
type Pt = { part: string; x: number; y: number; z: number };

/**
 * The points each part is measured at: its corners, and every 4 cm or less along its edges. A limb
 * is a capsule with corners only at its two ends, and the bar is thinner than a limb is long: with
 * the corners alone, a forearm could lie right across the bar and no corner be in it.
 */
const GRAIN = 0.04;
const SAMPLES = rig.meshes.map((m) => {
  const pos = m.geometry.getAttribute("position");
  const out: number[] = [];
  for (let k = 0; k < pos.count; k++) out.push(pos.getX(k), pos.getY(k), pos.getZ(k));
  const index = m.geometry.getIndex();
  const seen = new Set<number>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let t = 0; index && t < index.count; t += 3) {
    for (let e = 0; e < 3; e++) {
      const i0 = index.getX(t + e);
      const i1 = index.getX(t + ((e + 1) % 3));
      const key = Math.min(i0, i1) * pos.count + Math.max(i0, i1);
      if (seen.has(key)) continue;
      seen.add(key);
      a.fromBufferAttribute(pos, i0);
      b.fromBufferAttribute(pos, i1);
      const n = Math.ceil(a.distanceTo(b) / GRAIN);
      for (let k = 1; k < n; k++) out.push(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, a.z + ((b.z - a.z) * k) / n);
    }
  }
  return new Float32Array(out);
});

/** Every point of the body in this pose, standing where the stage would stand it: `see(part, x, y, z)`, the part by its number in NAMES. */
function eachPoint(j: Joints, slot: number, depth: number, see: (part: number, x: number, y: number, z: number) => void, breath = 1) {
  applyJoints(rig, j, breath, 0);
  const at = standAt(j, slot, depth);
  rig.root.position.set(at.x, 0, at.z);
  rig.root.updateMatrixWorld(true);
  for (let i = 0; i < rig.meshes.length; i++) {
    const at = SAMPLES[i];
    const e = rig.meshes[i].matrixWorld.elements;
    for (let k = 0; k < at.length; k += 3) {
      const x = at[k];
      const y = at[k + 1];
      const z = at[k + 2];
      see(i, e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    }
  }
}
function points(j: Joints, slot = 0, depth = 0): Pt[] {
  const out: Pt[] = [];
  eachPoint(j, slot, depth, (i, x, y, z) => out.push({ part: NAMES[i] ?? `part ${i}`, x, y, z }));
  return out;
}
const top = (pts: Pt[]) => pts.reduce((a, p) => (p.y > a.y ? p : a));

// 1. the bar's heights
{
  const stood = top(points(standing()));
  ok(barHeight(0) - BAR_R > stood.y && barHeight(0) - BAR_R - stood.y < 0.03, `standing straight, the bar is just over the ${stood.part}: ${cm(barHeight(0) - BAR_R - stood.y)} cm of daylight`);
  ok(barHeight(90) > 0.4 && barHeight(90) < 0.62, `flat out, it's knee-high (${cm(barHeight(90))} cm)`);
  let falls = true;
  for (let d = 1; d <= 90; d++) falls &&= barHeight(d) < barHeight(d - 1);
  ok(falls, "and lower with every degree between");
  // (the moving bar's first sway, 8° to 20°: enough to see)
  ok(barHeight(8) - barHeight(20) > 0.12, `from 8° to 20° it comes down ${cm(barHeight(8) - barHeight(20))} cm, enough to see it move`);
}

// 2. leaning at the bar's angle, the body is a finger under the bar
{
  let least = Infinity;
  let most = -Infinity;
  let worst = "";
  for (let d = 0; d <= 90; d += 0.5) {
    const j = leaning(d, 0);
    j.z = Z_BEFORE;
    const t = top(points(j));
    const gap = barHeight(d) - BAR_R - t.y;
    if (gap < least) {
      least = gap;
      worst = `${t.part} at ${d}°`;
    }
    most = Math.max(most, gap);
  }
  ok(least >= 0.012, `at every half degree from 0° to 90°, the top of the body is under the bar's underside: at least ${cm(least)} cm of daylight (${worst})`);
  ok(most <= 0.02, `and never more than ${cm(most)} cm under it: at the bar's angle the figure just fits`);
  const flat = top(points(leaning(90, 0)));
  ok(/chest|head|hair|eyes|neck|phone|left hand/.test(flat.part), `flat out, the highest point is the ${flat.part}: the body, or the hand with the phone on it, not an arm held up`);
}

/**
 * This pose against the bar and the stands: how far inside the bar its deepest point is, and how far
 * inside a stand (metres; negative: outside), and which part that is. The bar: along x through
 * (0, y, 0), slanted `rz`. The stands: the posts at ±POLE_X on the bar's line (their feet are flat
 * on the floor and don't count).
 */
function touching(j: Joints, slot: number, depth: number, y: number, rz: number) {
  const c = Math.cos(rz);
  const s = Math.sin(rz);
  let bar = -Infinity;
  let barPart = 0;
  let stand = -Infinity;
  let standPart = 0;
  eachPoint(j, slot, depth, (i, px, py, pz) => {
    // along the bar and across it, in the bar's own turn about z
    const along = px * c + (py - y) * s;
    const d = Math.abs(along) > BAR_LEN / 2 ? -1 : BAR_R - Math.hypot(-px * s + (py - y) * c, pz);
    if (d > bar) {
      bar = d;
      barPart = i;
    }
    const e = POLE_R - Math.hypot(Math.abs(px) - POLE_X, pz);
    if (e > stand) {
      stand = e;
      standPart = i;
    }
  });
  return { bar, barPart: NAMES[barPart], stand, standPart: NAMES[standPart] };
}

/**
 * Someone going under the bar as the stage plays it: leaning `from` degrees when the phone says
 * they're through, then `advance` every frame. The deepest any point of the body gets into the bar.
 */
function goUnder(o: { bar: number; from: number; side?: number; barSide?: number; reach?: number; slot?: number; depth?: number; fps?: number; lean?: number; after?: number }) {
  const { bar, from, side = 0, barSide = 0, slot = 0, depth = 0, fps = 60 } = o;
  const y = barHeight(bar);
  const rz = slantFor(barSide, y, o.reach ?? Math.abs(slot) + 0.45);
  const cur = leaning(from, side);
  cur.z = Z_BEFORE;
  // (the stage: no shallower than the bar; a tilt bar tilts whoever goes under it)
  const lean = Math.max(o.lean ?? from, bar);
  const pass: Pass = planPass(lean, side || barSide, slot, Z_BEFORE + depth, y, rz);
  const st: FigureState = { pose: "pass", lean: from, side };
  let worst = { d: -Infinity, part: "", t: 0 };
  let stand = { d: -Infinity, part: "", t: 0 };
  const frames = Math.ceil((pass.time + (o.after ?? 0.7)) * fps);
  for (let f = 0; f <= frames; f++) {
    const since = f / fps;
    advance(cur, st, since, since, 1.3, pass, 1 / fps);
    const now = touching(cur, slot, depth, y, rz);
    if (now.bar > worst.d) worst = { d: now.bar, part: now.barPart, t: since };
    if (now.stand > stand.d) stand = { d: now.stand, part: now.standPart, t: since };
  }
  return { ...worst, stand, pass, end: standAt(cur, slot, depth), cur };
}

// 3. leaning there, nothing is in the bar either: any lean and tilt, under any bar (a moving one is
// anywhere), anywhere along it; then going under, frame by frame
{
  let near = { d: -Infinity, part: "", at: "" };
  let runs = 0;
  let post = { d: -Infinity, part: "", at: "" };
  for (const bar of [20, 38, 56, 70, 82, 90]) {
    for (const barSide of bar <= 82 ? [0, -25, 25] : [0]) {
      for (const { slot, depth } of SOME) {
        const y = barHeight(bar);
        const rz = slantFor(barSide, y, 1.35);
        for (let lean = 0; lean <= 90; lean += 6) {
          for (const side of barSide ? [barSide * 0.3, barSide, barSide * 1.3] : [0]) {
            const j = leaning(lean, side);
            j.z = Z_BEFORE;
            runs++;
            const now = touching(j, slot, depth, y, rz);
            const at = `leaning ${lean}° tilted ${side.toFixed(0)}° at the ${bar}° bar${barSide ? ` slanted ${barSide}°` : ""}, at ${slot.toFixed(2)}${depth ? " in the back row" : ""}`;
            if (now.bar > near.d) near = { d: now.bar, part: now.barPart, at };
            if (now.stand > post.d) post = { d: now.stand, part: now.standPart, at };
          }
        }
      }
    }
  }
  ok(near.d < -0.015, `leaning behind the bar (${runs} poses): nothing reaches it; the nearest is ${cm(-near.d)} cm (${near.part}, ${near.at})`);
  ok(post.d < -0.02, `nor a stand: the nearest is ${cm(-post.d)} cm (${post.part}, ${post.at})`);
}
{
  let worst = { d: -Infinity, part: "", t: 0, at: "" };
  let post = { d: -Infinity, part: "", t: 0, at: "" };
  let tucks = 0;
  let runs = 0;
  const DEEP = [14, 20, 38, 56, 70, 82, 90];
  for (const bar of BARS) {
    // through at the bar's angle; and (a spread of bars) two degrees short of it, the give once you're there, or lying flat
    for (const from of FULL || DEEP.includes(bar) ? [bar, Math.max(0, bar - 2), 90] : [bar]) {
      // (at a spread of bars: every place at 60 frames a second at the bar's angle, a few of them the other ways, those at 30 too; at the bars between, a few)
      const where60 = from === bar && (FULL || DEEP.includes(bar)) ? PLACES : [...SOME, ...placesFor(3)];
      for (const [where, fps] of [...where60.map((p) => [p, 60] as const), ...(DEEP.includes(bar) ? SOME : []).map((p) => [p, 30] as const)]) {
        const r = goUnder({ bar, from, slot: where.slot, depth: where.depth, fps });
        runs++;
        tucks += Math.max(...r.pass.tuck);
        const at = `the ${bar}° bar from ${from}°, at ${where.slot.toFixed(2)}${where.depth ? " in the back row" : ""}, ${fps} fps`;
        if (r.d > worst.d) worst = { d: r.d, part: r.part, t: r.t, at };
        if (r.stand.d > post.d) post = { d: r.stand.d, part: r.stand.part, t: r.stand.t, at };
      }
    }
  }
  ok(worst.d < -0.004, `under every bar of the ladder, from ${FULL ? "every place" : "both ends of the rows and a spread of the places between"} (${runs} ways through): nothing touches the bar; the nearest anything comes is ${cm(-worst.d)} cm (${worst.part}, ${worst.t.toFixed(2)} s in, ${worst.at})`);
  ok(post.d < -0.01, `and nobody goes through a stand: the nearest is ${cm(-post.d)} cm (${post.part}, ${post.t.toFixed(2)} s in, ${post.at})`);
  // the arms: out is the pose; the one next to a stand comes in, as far as it takes to go by it
  const tuckOf = (n: number, i: number, bar: number) => {
    const at = placesFor(n)[i];
    return planPass(bar, 0, at.slot, Z_BEFORE + at.depth, barHeight(bar), 0).tuck;
  };
  const none = (t: [number, number]) => t[0] === 0 && t[1] === 0;
  const [solo56, solo70, solo90] = [tuckOf(1, 0, 56), tuckOf(1, 0, 70), tuckOf(1, 0, 90)];
  ok(none(solo56) && none(tuckOf(3, 1, 90)) && none(tuckOf(5, 2, 90)) && none(tuckOf(2, 1, 90)), "one player keeps both arms out down to the 56° bar; whoever is in the middle of a row, and the second of two, even flat out");
  ok(none(solo70) && none(solo90), "nor lower than that: the left hand is on their chest with the phone, and the right one has room");
  const [first, last20, last90, end] = [tuckOf(3, 0, 20), tuckOf(3, 2, 20), tuckOf(3, 2, 90), tuckOf(15, 14, 90)];
  ok(tucks > 0 && first[1] === 0 && none(last20) && last90[1] > 0 && last90[1] < 0.5 && end[1] > last90[1] + 0.3, `whoever is last in a row brings the right one in to go by the near stand: the last of three, flat out, ${last90[1].toFixed(2)} of the way; the last of a full row ${end[1].toFixed(2)}`);

  // a slanted bar (歪着过): lower on one side, and arms reach a long way along it. One player, a
  // row of three, and a crowd from stand to stand (the bar slants as far as the row lets it: slantFor)
  let slant = { d: -Infinity, part: "", t: 0, at: "" };
  let sunk = 0;
  let back = 0;
  let tucked = 0;
  runs = 0;
  for (const bar of BARS.filter((a) => a <= 82 && (FULL || [14, 20, 45, 64, 76, 82].includes(a)))) {
    for (const tilt of [TILT_SIDES[0], TILT_SIDES[TILT_SIDES.length - 1]]) {
      for (const sgn of [-1, 1]) {
        for (const row of [1, 3, 6].map((k) => placesFor(k).map((p) => p.slot))) {
          const reach = Math.max(...row.map((x) => Math.abs(x))) + 0.45;
          for (const slot of row) {
            // (tilted as far as the bar asks, and the phone's own figure a little further)
            for (const side of FULL ? [tilt * sgn, (tilt + 6) * sgn] : [(tilt + (bar % 2 ? 6 : 0)) * sgn]) {
              const r = goUnder({ bar, from: bar + 1, side, barSide: tilt * sgn, reach, slot });
              runs++;
              sunk = Math.max(sunk, r.pass.drop);
              back = Math.max(back, r.pass.lean - (bar + 1));
              tucked += Math.max(...r.pass.tuck);
              if (r.d > slant.d) slant = { d: r.d, part: r.part, t: r.t, at: `the ${bar}° bar slanted ${tilt * sgn}°, at ${slot.toFixed(2)}, ${row.length} playing` };
            }
          }
        }
      }
    }
  }
  ok(slant.d < -0.004, `under a slanted bar (${runs} ways through): nothing touches it either; the nearest is ${cm(-slant.d)} cm (${slant.part}, ${slant.t.toFixed(2)} s in, ${slant.at})`);
  ok(back > 3 && back < 40 && sunk < 0.03, `where the bar is lower the body goes under further back (${back.toFixed(0)}° more at the most), hardly ever lower on the knees (${cm(sunk)} cm at the most)`);
  ok(tucked > 0 && tucked < runs, `and brings its arms in when they'd catch (${tucked.toFixed(1)} arms' worth in ${runs} ways through)`);
  // the slant itself: the full half of the tilt for one player, less for a crowd under a deep bar, never the wrong way
  ok(Math.abs(slantFor(25, barHeight(45), 0.55) + 12.5 * RAD) < 1e-9 && Math.abs(slantFor(-25, barHeight(45), 0.55) - 12.5 * RAD) < 1e-9, "a 25° tilt slants the bar 12.5°, down toward the side asked for");
  const crowd = slantFor(25, barHeight(82), 1.4);
  ok(crowd < 0 && crowd > -12.5 * RAD && barHeight(82) - 1.4 * Math.tan(-crowd) > barHeight(90), `under a deep bar a crowd's bar slants less (${(-crowd / RAD).toFixed(1)}°): its low end stays above where a body flat out can go`);

  // a moving bar stopped at its top, the next bar's deeper angle already asked for (online, the last one through)
  const late = goUnder({ bar: 70, from: 71, lean: 90 });
  ok(late.d < -0.004, `the bar still at 70° and the pose already the next bar's: under it with room to spare (${cm(-late.d)} cm)`);
}

// 4. the plan
{
  const plain = planPass(30, 0, 0, Z_BEFORE, barHeight(30), 0);
  ok(plain.drop === 0 && plain.far === Z_AFTER && Math.abs(plain.time - 0.75) < 1e-9, "a level bar at the lean's own height: no sinking, out to the line, three quarters of a second");
  const deep = planPass(90, 0, 0, Z_BEFORE, barHeight(90), 0);
  ok(deep.drop === 0 && deep.tuck[0] === 0 && deep.tuck[1] === 0 && deep.far > Z_AFTER + 0.1 && deep.time > 0.8 && deep.time < 1.1, `flat out, the head trails behind: ${cm(deep.far - Z_AFTER)} cm further out before straightening up, in ${deep.time.toFixed(2)} s`);
  const row2 = planPass(90, 0, 0, Z_BEFORE - 0.32, barHeight(90), 0);
  ok(row2.far > deep.far + 0.3, "from the back row, further still");
  const lower = planPass(45, 0, 0, Z_BEFORE, barHeight(45) - 0.1, 0);
  ok(lower.drop === 0 && lower.lean > 48 && lower.lean < 56 && Math.abs(barHeight(lower.lean) - (barHeight(45) - 0.1)) < 0.01, `a bar 10 cm lower than the lean's own: further back, to ${lower.lean.toFixed(1)}°, the lean that bar is for`);
  // once up, everyone ends on the same line whatever the lean
  const a = goUnder({ bar: 30, from: 30, after: 2.2 });
  const b = goUnder({ bar: 90, from: 90, after: 2.2 });
  ok(Math.abs(a.end.z - b.end.z) < 0.02 && Math.abs(a.cur.z - Z_AFTER) < 0.02, `two seconds after, both stand on the line in front of the bar (${cm(a.end.z)} and ${cm(b.end.z)} cm from it)`);
}

// 5. the way back round the stand (the one at -x, away from the camera)
{
  let nearBar = Infinity;
  let nearFoot = Infinity;
  let far = 0;
  let turn = 0;
  let ends = 0;
  let n = 0;
  let quick = Infinity;
  let slow = 0;
  for (const { slot, depth } of EVERY) {
    {
      // from the line in front of the bar (or, flat out, from further out) to its place behind it
      for (const out of [Z_AFTER, Z_AFTER + 0.16]) {
        const j = standing();
        j.z = out;
        const from = standAt(j, slot, depth);
        const to = { x: slot, z: Z_BEFORE + depth };
        const way = roundTheStand(from, to, POLE_X, -1);
        quick = Math.min(quick, way.time);
        slow = Math.max(slow, way.time);
        let was = 0;
        for (let i = 0; i <= 300; i++) {
          const p = way.at(i / 300);
          n++;
          // across the bar's line only outside the stands, with room for the body
          if (Math.abs(p.z) < 0.22) nearBar = Math.min(nearBar, -p.x - POLE_X);
          nearFoot = Math.min(nearFoot, Math.hypot(p.x + POLE_X, p.z));
          far = Math.max(far, Math.hypot(p.x, p.z));
          if (i) turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(p.yaw - was), Math.cos(p.yaw - was))));
          was = p.yaw;
          if (i === 300) ends = Math.max(ends, Math.hypot(p.x - to.x, p.z - to.z));
        }
      }
    }
  }
  ok(nearBar > 0.25, `${n} points along the ways back: where one crosses the bar's line it is ${cm(nearBar)} cm outside the stand or more, never under the bar`);
  // (whoever stands right by a stand goes round it closer: the stand is 4 cm thick, its foot 27 across and flat)
  ok(nearFoot > 0.33, `and never nearer than ${cm(nearFoot)} cm to the stand`);
  ok(far < MAT - 0.05, `on the mat all the way (${cm(far)} cm out at the most, the mat is ${cm(MAT)})`);
  ok(ends < 1e-9, "each ends in its own place behind the bar");
  ok(turn < 12 * RAD, `no sudden turn on the way (${(turn / RAD).toFixed(1)}° between two of 300 steps at the most)`);
  ok(quick >= 1 && slow < 1.9, `from next to the stand it takes ${quick.toFixed(2)} s, from the far end of the row ${slow.toFixed(2)} s`);
  // the jog itself: nothing below the floor to speak of
  let low = 0;
  for (let s = 0; s < Math.PI * 2; s += 0.1) low = Math.min(low, ...points(jogging(s)).map((p) => p.y));
  ok(low > -0.03, `jogging, the feet stay on the floor (${cm(-low)} cm into it at the most)`);
}

// 6. who stands where: the row keeps clear of the stands, a second row when it's crowded
{
  const rows = Array.from({ length: 15 }, (_, i) => placesFor(i + 1));
  ok(rows.every((r, i) => r.length === i + 1 && r.every((p, k) => !k || p.slot > r[k - 1].slot)), "one place each, left to right, for 1 to 15 players");
  ok(rows.every((r) => r.every((p) => p.slot >= -0.5 - 1e-9 && p.slot <= 0.9 + 1e-9 && (p.depth === 0 || p.slot >= -0.35))), `nobody stands further left than ${Math.min(...rows.flat().map((p) => p.slot)).toFixed(2)} (the back row ${Math.min(...rows.flat().filter((p) => p.depth).map((p) => p.slot)).toFixed(2)}) or further right than ${Math.max(...rows.flat().map((p) => p.slot)).toFixed(2)}`);
  ok(rows.slice(0, 5).every((r) => r.every((p) => p.depth === 0)) && rows.slice(5).every((r) => r.some((p) => p.depth < 0) && r.some((p) => p.depth === 0)), "one row up to five players, two from six");
  ok(Math.abs(placesFor(1)[0].slot + 0.2) < 1e-9 && placesFor(2)[1].slot - placesFor(2)[0].slot > 0.8 && rows.slice(1).every((r) => r[0].slot === -0.5), "one player stands just left of the middle; two stand well apart; every row starts at the same place on the left");
}

// 7. over backwards
{
  const flat = points(onBack());
  const low = Math.min(...flat.map((p) => p.y));
  const high = flat.reduce((a, b) => (b.y > a.y ? b : a));
  ok(low > 0 && low < 0.01, `flat on the back, the lowest of the body rests on the floor (${cm(low)} cm off it)`);
  ok(high.y < 0.62 && /right (thigh|shin)/.test(high.part), `and the highest is the knee that's up (${cm(high.y)} cm, the ${high.part})`);
  rig.root.rotation.y = FACE;
  // every bar that has a fall line, from just past the line and from flat out, every place, 60 and 30 frames a second
  let under = { d: 0, part: "", at: "" };
  let bar = { d: -Infinity, part: "", at: "" };
  let post = { d: -Infinity, part: "", at: "" };
  let top = 0;
  let runs = 0;
  let feet = 0;
  for (const angle of BARS) {
    const line = fallLine(angle);
    if (line === null) continue;
    for (const lean of [line + 1, Math.min(90, line + 15)]) {
      for (const [where, fps] of [...PLACES.map((p) => [p, 60] as const), ...SOME.map((p) => [p, 30] as const)]) {
        if (!FULL && fps === 30 && lean !== line + 1) continue;
        runs++;
        const st: FigureState = { pose: "fall", lean, side: 0 };
        const cur = leaning(lean, 0);
        cur.z = Z_BEFORE;
        const y = barHeight(angle);
        const at = `the ${angle}° bar from ${lean}°, at ${where.slot.toFixed(2)}${where.depth ? " in the back row" : ""}, ${fps} fps`;
        for (let i = 1; i <= 2.6 * fps; i++) {
          const since = i / fps;
          advance(cur, st, since, since, 1.3, null, 1 / fps);
          // (with the twist on the way down, as the stage turns them)
          rig.root.rotation.y = FACE + fallTurn(since);
          const now = touching(cur, where.slot, where.depth, y, 0);
          if (now.bar > bar.d) bar = { d: now.bar, part: now.barPart, at: `${since.toFixed(2)} s in, ${at}` };
          if (now.stand > post.d) post = { d: now.stand, part: now.standPart, at: `${since.toFixed(2)} s in, ${at}` };
          let lowest = Infinity;
          let lowPart = 0;
          let highest = 0;
          let toes = -Infinity;
          eachPoint(cur, where.slot, where.depth, (part, _x, py, pz) => {
            if (py < lowest) {
              lowest = py;
              lowPart = part;
            }
            if (py > highest) highest = py;
            if (pz > toes) toes = pz;
          });
          if (lowest < under.d) under = { d: lowest, part: NAMES[lowPart], at: `${since.toFixed(2)} s in, ${at}` };
          if (i === Math.floor(2.6 * fps)) {
            top = Math.max(top, highest);
            feet = Math.max(feet, toes);
          }
        }
      }
    }
  }
  rig.root.rotation.y = FACE;
  ok(fallTurn(0) === 0 && Math.abs(fallTurn(2) - 30 * RAD) < 1e-9, "going over, a twist of 30° toward the camera on the way down");
  ok(under.d > -0.04, `falling (${runs} falls, from ${FALL_DEG}° past each bar that has a line and from further): nothing goes through the floor to speak of (${cm(-under.d)} cm at the most${under.at ? `: the ${under.part}, ${under.at}` : ""})`);
  ok(bar.d < -0.1, `the bar isn't touched: the nearest anything comes is ${cm(-bar.d)} cm (${bar.part}, ${bar.at})`);
  ok(post.d < -0.05, `nor a stand: ${cm(-post.d)} cm (${post.part}, ${post.at})`);
  ok(top < 0.7, `and two and a half seconds on everyone is lying down (nothing higher than ${cm(top)} cm)`);
  ok(feet < 0.6, `their feet no further than ${cm(feet)} cm past the bar's line, on the floor under it`);
}

// 8. Arms beside people in the same row. The full body still counts as the neighbour:
// measuring only hand-to-hand would miss a hand inside somebody else's chest.
const isArm = (p: Pt) => / (upper arm|forearm|hand)$/.test(p.part);
function roomsFor(places: { slot: number; depth: number }[]): ArmRoom[] {
  return places.map((p) => {
    const row = places.filter((q) => q.depth === p.depth);
    const i = row.indexOf(p);
    return [i ? (p.slot - row[i - 1].slot) * FWD.z / 2 : Infinity, i + 1 < row.length ? (row[i + 1].slot - p.slot) * FWD.z / 2 : Infinity];
  });
}

// Sort on world x, then prune by the current nearest distance. This still compares the
// original 4 cm samples; no coarser collision proxy is substituted for the drawn parts.
function armGap(a: Pt[], b: Pt[]) {
  const sorted = b.slice().sort((p, q) => p.x - q.x);
  let best = Infinity;
  let who = "";
  for (const p of a) {
    if (!isArm(p)) continue;
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sorted[mid].x < p.x) lo = mid + 1;
      else hi = mid;
    }
    for (const dir of [-1, 1]) {
      for (let i = dir < 0 ? lo - 1 : lo; i >= 0 && i < sorted.length; i += dir) {
        const q = sorted[i];
        const dx = p.x - q.x;
        if (dx * dx >= best) break;
        const d = dx * dx + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
        if (d < best) {
          best = d;
          who = `${p.part} to ${q.part}`;
        }
      }
    }
  }
  return { d: Math.sqrt(best), who };
}
function rowGap(poses: Pt[][], places: { slot: number; depth: number }[]) {
  let near = { d: Infinity, who: "" };
  for (let i = 0; i < places.length; i++) {
    for (let k = i + 1; k < places.length; k++) {
      if (places[i].depth !== places[k].depth) continue;
      for (const [a, b] of [[i, k], [k, i]]) {
        const gap = armGap(poses[a], poses[b]);
        if (gap.d < near.d) near = { d: gap.d, who: `${a + 1} to ${b + 1}, ${gap.who}` };
      }
    }
  }
  return near;
}
{
  for (const n of FULL ? [2, 3, 4, 5, 6, 15] : [2, 3, 4]) {
    const places = placesFor(n);
    const rooms = roomsFor(places);
    // (three or more graze even fully tucked, as accepted: their distances are only printed, and
    // finding them is most of this section's time, so only in a full run)
    const measure = n === 2 || FULL;
    let near = { d: Infinity, who: "", at: "" };
    for (let deg = 0; deg <= 90; deg += FULL ? 1 : 5) {
      if (n === 3 || n === 4) ok(rooms.every((room) => tuckFor(deg, 0, room).every((tuck, arm) => room[arm] === Infinity || tuck === 1)), `${n} players at ${deg}°: every inner arm is fully tucked`);
      if (!measure) continue;
      const poses = places.map((p, i) => {
        const st: FigureState = { pose: "lean", lean: deg, side: 0, room: rooms[i] };
        return points(targetFor(st, 0, deg / 10, i * 1.7), p.slot, p.depth);
      });
      const gap = rowGap(poses, places);
      if (n === 3 || n === 4) console.log("info", `${n} players at ${deg}°: nearest arm ${cm(gap.d)} cm (${gap.who}); grazing accepted`);
      if (gap.d < near.d) near = { ...gap, at: `${deg}°` };
    }
    const msg = `${n} players leaning 0–90°: nearest arm ${cm(near.d)} cm (${near.who}, ${near.at})`;
    if (n === 2) ok(near.d >= 0.01, msg);
    else if (measure) console.log("info", msg, "; three or more still graze");
  }

  // Check the lookup independently between its samples, including tilted bodies and the
  // no-neighbour side. Only assert the midline where even full tuck can fit.
  let excess = 0;
  let outer = true;
  let tilt = true;
  for (const deg of [0.5, 20.3, 40.7, 60.2, 80.8, 90]) {
    for (const side of [-25.5, 0, 23.4]) {
      for (const room of [[0.45, Infinity], [Infinity, 0.45], [0.25, 0.25]] as ArmRoom[]) {
        const tuck = tuckFor(deg, side, room);
        const lying = Math.min(1, Math.abs(side) / 20) * Math.pow(deg / 90, 1.2) * 0.85;
        tilt &&= tuck.every((k) => k >= lying);
        outer &&= room.every((r, i) => r !== Infinity || tuck[i] === lying);
        const j = leaning(deg, side, 0, tuck);
        j.z = Z_BEFORE;
        const ps = points(j);
        for (const arm of [0, 1] as const) {
          if (tuck[arm] === 1 || room[arm] === Infinity) continue;
          const prefix = arm ? "right " : "left ";
          const reach = Math.max(...ps.filter((p) => isArm(p) && p.part.startsWith(prefix)).map((p) => (arm ? 1 : -1) * (p.x * FWD.z - p.z * FWD.x + Z_BEFORE * FWD.x)));
          excess = Math.max(excess, reach - (room[arm] - ARM_CLEAR));
        }
      }
    }
  }
  ok(excess < 0.002, `interpolated arm lookup at fractional leans and tilts: at most ${cm(excess)} cm past its 2 cm clearance`);
  ok(outer && tilt, "no neighbour leaves the outer arm out; a tilt never untucks the arms leanPose already brings in");

  for (const n of [2, 3, 4]) {
    const places = placesFor(n);
    const rooms = roomsFor(places);
    const measure = n === 2 || FULL;
    for (const bar of [40, 75]) {
      let near = { d: Infinity, who: "", at: "" };
      let barGap = Infinity;
      let standGap = Infinity;
      for (let moving = 0; moving < n; moving++) {
        const p = places[moving];
        const pass = planPass(bar, 0, p.slot, Z_BEFORE + p.depth, barHeight(bar), 0, rooms[moving]);
        const st: FigureState = { pose: "pass", lean: bar, side: 0, room: rooms[moving] };
        const cur = targetFor({ ...st, pose: "lean" }, 0, 0, 1.3);
        for (let f = 0; f <= Math.ceil((pass.time + 0.7) * 60); f++) {
          const t = f / 60;
          advance(cur, st, t, t, 1.3, pass, 1 / 60);
          const contact = touching(cur, p.slot, p.depth, barHeight(bar), 0);
          barGap = Math.min(barGap, -contact.bar);
          standGap = Math.min(standGap, -contact.stand);
          if (!measure) continue;
          const poses = places.map((q, i) => points(i === moving ? cur : targetFor({ ...st, pose: "lean", room: rooms[i] }, t, t, i * 1.7), q.slot, q.depth));
          // Only compare the moving figure with the waiting neighbours here.
          for (let i = 0; i < n; i++) {
            if (i === moving) continue;
            for (const [a, b] of [[moving, i], [i, moving]]) {
              const gap = armGap(poses[a], poses[b]);
              if (gap.d < near.d) near = { ...gap, at: `${moving + 1} passing, ${t.toFixed(2)} s` };
            }
          }
        }
      }
      const msg = `${n} players, under ${bar}° beside a leaning neighbour, every frame: ${cm(near.d)} cm (${near.who}, ${near.at})`;
      if (n === 2) ok(near.d >= 0.01, msg);
      else if (measure) console.log("info", msg, "; grazing accepted");
      ok(barGap > 0.004 && standGap > 0.01, `${n} players, neighbour tucks under ${bar}° still clear the bar (${cm(barGap)} cm) and stands (${cm(standGap)} cm)`);
    }
    for (const pose of ["idle", "pass", "fail", "fall"] as const) {
      if (!measure && pose !== "fall") continue;
      let near = { d: Infinity, who: "", at: "" };
      let floor = Infinity;
      for (let f = 0; f <= 30; f++) {
        const t = f / 10;
        rig.root.rotation.y = FACE + (pose === "fall" ? fallTurn(t) : 0);
        const poses = places.map((p, i) => points(targetFor({ pose, lean: 75, side: 0, room: rooms[i] }, pose === "pass" ? t + 1.2 : t, t, i * 1.7), p.slot, p.depth));
        if (pose === "fall") for (const pts of poses) for (const p of pts) floor = Math.min(floor, p.y);
        if (!measure) continue;
        const gap = rowGap(poses, places);
        if (gap.d < near.d) near = { ...gap, at: `${t.toFixed(1)} s` };
      }
      rig.root.rotation.y = FACE;
      const msg = `${n} players in ${pose}: nearest arm ${cm(near.d)} cm (${near.who}, ${near.at})`;
      if (n === 2) ok(near.d >= 0.01, msg);
      else if (measure) console.log("info", msg, "; grazing accepted");
      if (pose === "fall") ok(floor > -0.04, `${n} players falling with neighbour tucks: no point more than ${cm(Math.max(0, -floor))} cm into the floor`);
    }
  }
}

// 9. the season's hats
{
  const at = new THREE.Matrix4();
  for (const kind of ["xmas", "nye"] as const) {
    const corners = (kind === "xmas" ? santa() : cone()).getAttribute("position");
    let worst = { d: -Infinity, at: "" };
    let flattest = 1;
    let after = 1;
    let free = -Infinity;
    for (const bar of [14, 20, 30, 38, 51, 60, 73, 90])
      for (const fps of [60, 30]) {
        const y = barHeight(bar);
        const { slot, depth } = placesFor(1)[0];
        const cur = leaning(bar, 0);
        cur.z = Z_BEFORE;
        const pass = planPass(bar, 0, slot, Z_BEFORE + depth, y - DUCK[kind], 0);
        const st: FigureState = { pose: "pass", lean: bar, side: 0 };
        let k = 1;
        for (let f = 0; f <= (pass.time + 1.2) * fps; f++) {
          advance(cur, st, f / fps, f / fps, 1.3, pass, 1 / fps);
          applyJoints(rig, cur, 1, 0);
          const p = standAt(cur, slot, depth);
          rig.root.position.set(p.x, 0, p.z);
          rig.root.updateMatrixWorld(true);
          const room = press(kind, rig.meshes[3].matrixWorld, () => y - BAR_R);
          // (as the stage has it: down at once, up again a little at a time)
          k = room < k ? room : k + (room - k) * (1 - Math.exp(-10 / fps));
          flattest = Math.min(flattest, k);
          for (const [pressed, on] of [[true, k], [false, 1]] as const) {
            hatOn(at, rig.meshes[3].matrixWorld, kind, on);
            for (let i = 0; i < corners.count; i++) {
              v.fromBufferAttribute(corners, i).applyMatrix4(at);
              const d = BAR_R - Math.hypot(v.y - y, v.z);
              if (!pressed) free = Math.max(free, d);
              else if (d > worst.d) worst = { d, at: `the ${bar}° bar, ${(f / fps).toFixed(2)} s in, ${fps} fps, pressed to ${k.toFixed(2)}` };
            }
          }
        }
        after = Math.min(after, k);
      }
    // waiting behind the bar and going down to it, however low it is: nothing to duck under yet, and the hat isn't in it on the way
    let standing = { k: 1, bar: 0 };
    let going = { d: -Infinity, at: "" };
    for (const bar of [14, 17, 20, 25, 30, 38, 45, 51, 60, 67, 73, 78, 82, 86, 90]) {
      const y = barHeight(bar);
      const { slot, depth } = placesFor(1)[0];
      for (let deg = 0; deg <= bar; deg++) {
        const cur = leaning(deg, 0);
        cur.z = Z_BEFORE;
        applyJoints(rig, cur, 1, 0);
        const p = standAt(cur, slot, depth);
        rig.root.position.set(p.x, 0, p.z);
        rig.root.updateMatrixWorld(true);
        const k = press(kind, rig.meshes[3].matrixWorld, () => y - BAR_R);
        if (deg === 0 && k < standing.k) standing = { k, bar };
        hatOn(at, rig.meshes[3].matrixWorld, kind, k);
        for (let i = 0; i < corners.count; i++) {
          v.fromBufferAttribute(corners, i).applyMatrix4(at);
          const d = BAR_R - Math.hypot(v.y - y, v.z);
          if (d > going.d) going = { d, at: `${deg}° back behind the ${bar}° bar, pressed to ${k.toFixed(2)}` };
        }
      }
    }
    const name = kind === "xmas" ? "a Santa hat" : "a paper cone";
    ok(standing.k > 0.97, `${name} stands up while whoever wears it stands behind the bar (${standing.k.toFixed(2)} of its height${standing.bar ? ` at the ${standing.bar}° bar` : ""})`);
    ok(going.d < 0, `and it isn't in the bar on the way down to it: ${cm(-going.d)} cm off it at the nearest (${going.at})`);
    ok(worst.d < 0, `${name} is never in the bar: ${cm(-worst.d)} cm off it at the nearest (${worst.at}); left standing it would be ${cm(free)} cm in`);
    ok(flattest < 0.6 && after > 0.97, `it is pressed down to ${flattest.toFixed(2)} of its height, and stands again after (${after.toFixed(2)})`);
  }
}

// 10. waving in the group photo
{
  const at = new THREE.Matrix4();
  const hats = [santa(), cone()].map((g) => g.getAttribute("position"));
  /** The corners of some of the body's parts in the photo's place `p` (and of both hats, for a head). */
  const corners = (j: Joints, p: Place, parts: number[], hat = false) => {
    applyJoints(rig, j, 1, 0);
    rig.root.rotation.y = p.yaw;
    rig.root.position.set(p.x, 0, p.z);
    rig.root.updateMatrixWorld(true);
    const out: [number, number, number][] = [];
    const add = (pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, m: THREE.Matrix4) => {
      for (let i = 0; i < pos.count; i++) out.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray());
    };
    for (const i of parts) add(rig.meshes[i].geometry.getAttribute("position"), rig.meshes[i].matrixWorld);
    if (hat) (["xmas", "nye"] as const).forEach((kind, i) => add(hats[i], hatOn(at, rig.meshes[3].matrixWorld, kind, 1)));
    return out;
  };
  // (only what is within a hand's breadth is looked at: the heads' corners are kept by the 5 cm cube they are in)
  const CUBE = 0.05;
  let near = { d: CUBE, at: "nobody nearer than that" };
  for (const n of [2, 3, 4]) {
    const spots = photo(n).filter((p) => !p.sit);
    const heads = spots.map((p) => {
      const cubes = new Map<string, [number, number, number][]>();
      for (const c of corners(standing(), p, [NAMES.indexOf("head"), NAMES.indexOf("hair")], true)) {
        const key = c.map((q) => Math.floor(q / CUBE)).join();
        const cube = cubes.get(key);
        if (cube) cube.push(c);
        else cubes.set(key, [c]);
      }
      return cubes;
    });
    spots.forEach((p, i) => {
      for (const phase of [0.4, 2.1, 4.2]) {
        const cur = standing();
        const st: FigureState = { pose: "wave", lean: 0, side: 0 };
        for (let f = 0; f < 45; f++) {
          // (two seconds of it, and the hand comes down)
          advance(cur, f < 30 ? st : { ...st, pose: "idle" }, (f % 30) / 15, f / 15, phase, null, 1 / 15);
          const arm = corners({ ...cur, x: 0, z: 0 }, p, ["right forearm", "right hand"].map((x) => NAMES.indexOf(x)));
          heads.forEach((head, k) => {
            if (k === i || Math.abs(spots[k].x - p.x) > 0.8) return;
            for (const a of arm) {
              const [x, y, z] = a.map((q) => Math.floor(q / CUBE));
              for (let c = 0; c < 27; c++)
                for (const b of head.get([x + (c % 3) - 1, y + (Math.floor(c / 3) % 3) - 1, z + Math.floor(c / 9) - 1].join()) ?? []) {
                  const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
                  if (d < near.d) near = { d, at: `${n} people, number ${i + 1} to number ${k + 1}, ${(f / 15).toFixed(2)} s in` };
                }
            }
          });
        }
      }
    });
  }
  rig.root.rotation.y = FACE;
  ok(near.d > 0.01, `waving in the group photo, a hand is never nearer than ${cm(near.d)} cm to anyone else's head or hat (${near.at})`);
}

// 11. walking under
{
  /** Someone at the `bar`, really `live` degrees back, taking `steps` steps `gap` seconds apart as the stage plays it; then out, or down. */
  const walk = (o: { bar: number; live: number; gap: number; steps?: number; slot?: number; depth?: number; fps?: number }) => {
    const { bar, live, gap, steps = WALK_STEPS, slot = 0, depth = 0, fps = 60 } = o;
    const y = barHeight(bar);
    const cur = leaning(live, 0);
    cur.z = Z_BEFORE;
    const pass = planPass(bar, 0, slot, Z_BEFORE + depth, y, 0);
    const worst = { bar: -Infinity, barAt: "", stand: -Infinity, standAt: "", low: Infinity, lowAt: "", back: 0 };
    let t = 0;
    const play = (st: FigureState, way: Pass, seconds: number) => {
      for (let f = 1; f <= Math.ceil(seconds * fps); f++) {
        t += 1 / fps;
        const was = cur.z;
        advance(cur, st, f / fps, t, 1.3, way, 1 / fps);
        if (st.pose === "lean") worst.back = Math.max(worst.back, was - cur.z);
        const now = touching(cur, slot, depth, y, 0);
        const at = `the ${bar}° bar at ${live}°, ${st.pose} ${(f / fps).toFixed(2)} s in, ${steps} steps ${gap} s apart, at ${slot.toFixed(2)}${depth ? " in the back row" : ""}, ${fps} fps`;
        if (now.bar > worst.bar) [worst.bar, worst.barAt] = [now.bar, `${now.barPart}, ${at}`];
        if (now.stand > worst.stand) [worst.stand, worst.standAt] = [now.stand, `${now.standPart}, ${at}`];
        // (coming up with a cheer is as after any bar: the feet dip into the water a little)
        if (f % 6 || st.pose === "pass") continue;
        const foot = points(cur, slot, depth).reduce((a, b) => (b.y < a.y ? b : a));
        if (foot.y < worst.low) [worst.low, worst.lowAt] = [foot.y, `${foot.part}, ${at}`];
      }
    };
    // (down there first, about to go)
    play({ pose: "lean", lean: live, side: 0, go: 0 }, pass, 0.3);
    for (let n = 1; n <= steps; n++) play({ pose: "lean", lean: live, side: 0, go: n / WALK_STEPS }, pass, n < steps ? gap : 1 / fps);
    const from = cur.z;
    if (steps === WALK_STEPS) play({ pose: "pass", lean: live, side: 0 }, walkedOut(pass, cur.z), 1.6);
    else play({ pose: "fall", lean: live, side: 0, go: steps / WALK_STEPS }, pass, 1.6);
    return { ...worst, pass, from, cur };
  };
  type Walk = ReturnType<typeof walk>;
  const all = { bar: -Infinity, barAt: "", stand: -Infinity, standAt: "", low: Infinity, lowAt: "", back: 0 };
  const keep = (r: Walk) => {
    if (r.bar > all.bar) [all.bar, all.barAt] = [r.bar, r.barAt];
    if (r.stand > all.stand) [all.stand, all.standAt] = [r.stand, r.standAt];
    if (r.low < all.low) [all.low, all.lowAt] = [r.low, r.lowAt];
    all.back = Math.max(all.back, r.back);
  };
  const DEEP = [14, 38, 70, 82];
  let runs = 0;
  let lying = true;
  let aside = true;
  for (const bar of BARS.filter((b) => b <= POSE_DEEPEST && (FULL || DEEP.includes(b))))
    for (const { slot, depth } of FULL ? PLACES : SOME)
      for (const live of [Math.max(0, bar - WALK_GIVE), bar, Math.min(90, bar + 14)])
        for (const [gap, fps] of FULL ? [[0.29, 60], [0.29, 30], [0.6, 60], [1.5, 30]] : [[0.29, 60], [0.7, 30]]) {
          keep(walk({ bar, live, gap, slot, depth, fps }));
          runs++;
          // and not all the way
          for (let steps = 1; steps < WALK_STEPS; steps++) {
            if (!FULL && (gap > 0.5 || live === bar)) continue;
            const r = walk({ bar, live, gap, steps, slot, depth, fps });
            keep(r);
            runs++;
            lying &&= top(points(r.cur, slot, depth)).y < barHeight(POSE_DEEPEST) - BAR_R - 0.02;
            // (when they get up again it's from one side of the bar)
            aside &&= Math.abs(standAt(r.cur, slot, 0).z) > 0.2;
          }
        }
  ok(all.bar < -0.004, `walking under it, out or down half way (${runs} ways): nothing touches the bar; the nearest is ${cm(-all.bar)} cm (${all.barAt})`);
  ok(all.stand < -0.005, `nor a stand: ${cm(-all.stand)} cm (${all.standAt})`);
  ok(all.low > -0.03, `nor goes through the floor to speak of (${cm(Math.max(0, -all.low))} cm: ${all.lowAt})`);
  ok(all.back < 0.004, "with every step they are further on, never back");
  ok(lying, "who comes up half way ends flat on their back, under the lowest bar there is");
  ok(aside, "and on one side of the bar or the other");
  const r = walk({ bar: 45, live: 47, gap: 0.6 });
  const steps = Array.from({ length: WALK_STEPS + 1 }, (_, n) => wayAt(r.pass, n / WALK_STEPS));
  ok(steps[0] === Z_BEFORE && steps[WALK_STEPS] === r.pass.far && r.from > steps[WALK_STEPS - 1] - 0.05 && r.from < steps[WALK_STEPS], `the last step takes them from ${r.from.toFixed(2)} to ${r.pass.far.toFixed(2)}, and up`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
