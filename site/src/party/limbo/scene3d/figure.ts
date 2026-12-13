import * as THREE from "three";

/**
 * Someone going under the bar, built from capsules at ball joints (no model to download): feet,
 * shins, thighs, hips, chest, arms, head. Posed every frame from a handful of joint angles, so the
 * phone's live lean drives the body directly: the knees go forward, the hips drop, the chest and
 * the head arch back, the arms come out for balance. Pass: through the bar and up with a cheer.
 * Fail: the bar catches the chest, a stumble back, and down on the floor. Fall: leaned much too far,
 * the arms wheel and over they go, flat on their back (the bar isn't touched).
 *
 * Units are metres; the figure stands 1.8 m, facing +z (toward the camera). Everything is leaning
 * about x: a positive rotation tips a hanging limb's end (its -y) toward -z, back, and an upright
 * part's top (its +y) toward +z, forward; so the legs fold forward with negative angles and the
 * body arches back with negative ones too.
 */

export type FigurePose = "idle" | "lean" | "pass" | "fail" | "fall";

/** What the game wants of this figure: the pose, and for a lean, how far back and to which side (degrees). */
export type FigureState = { pose: FigurePose; lean: number; side: number; room?: ArmRoom };

/** The materials every figure shares (skin, trousers and hair, shoes) and its own (the shirt, in its colour). */
export type Wardrobe = { skin: THREE.Material; dark: THREE.Material; shoe: THREE.Material; shirt: THREE.Material };

const RAD = Math.PI / 180;

/**
 * Which way everyone faces, and walks: a little to the left of straight at the camera. A lean
 * straight away from the camera can't be seen (it only shortens the body); turned like this, with
 * the camera off to the right, leaning back reads as the body tipping sideways, the way a limbo
 * picture does.
 */
export const FACE = -24 * RAD;
export const FWD = { x: Math.sin(FACE), z: Math.cos(FACE) };

/** The bar's radius, and the daylight left between its underside and whoever goes under it (metres). */
export const BAR_R = 0.034;
const CLEAR = 0.015;
/** How far out from the middle the stands are, and how thick. */
export const POLE_X = 1.18;
const POLE_R = 0.04;

/** Leg bones (metres), and the ankle's height off the floor. */
const THIGH = 0.46;
const SHIN = 0.44;
const ANKLE = 0.08;
/** Hips to shoulders. */
const CHEST = 0.52;

/** Where the hips are, feet planted, for this much knee bend: `t` the thigh's and `s` the shin's angle from vertical (radians). */
function hips(t: number, s: number) {
  return { y: ANKLE + SHIN * Math.cos(s) + THIGH * Math.cos(t), z: SHIN * Math.sin(s) - THIGH * Math.sin(t) };
}

/**
 * How the legs fold for a crouch of `k` (0 standing, 1 all the way down): the knees go far forward,
 * the shins tilt, and at the bottom the thighs are level and the hips a hand off the floor, the way
 * a limbo dancer goes under the lowest bar.
 */
const FOLD_THIGH = 87;
const FOLD_SHIN = 61;
const legsFor = (k: number) => ({ t: k * FOLD_THIGH * RAD, s: k * FOLD_SHIN * RAD });

/**
 * The bar's height standing straight and flat out, and how far the top of the body is above the
 * hips at every degree of lean. Measured on the body as it is built (`topOf`), not worked out from
 * its bones: the hair, the chin, the chest's thickness and the arms all count, and a guess at them
 * put the bar through the forehead (Steve, 2026-12-04: 「人物会有不符合物理逻辑穿杆子的现象」).
 */
type Dims = { top: number; bottom: number; above: Float32Array };
let dims: Dims | null = null;
function measured(): Dims {
  if (dims) return dims;
  // the bar standing straight: just over the head; flat out: just over the body folded all the way down
  const top = topOf(standing()) + CLEAR + BAR_R;
  const bottom = topOf(leanPose(90, 0, 1)) + CLEAR + BAR_R;
  const above = new Float32Array(91);
  for (let d = 0; d <= 90; d++) {
    // (the body above the hips keeps its shape whatever the legs do: any crouch that keeps the knees under it will do)
    const j = leanPose(d, 0, 0.5);
    above[d] = topOf(j) - j.hipY;
  }
  dims = { top, bottom, above };
  return dims;
}

/**
 * How high the bar sits for a lean of `deg` degrees; the poles' pegs sit here too. Not simply where the
 * top of a body leaning that far would be: that hardly drops in the first thirty degrees (the cosine
 * is flat there), so a moving bar swaying between 8° and 20° moved four centimetres and looked stuck
 * while the gauge swung (Steve, 2026-11-26). The bar comes down a little faster than straight (the
 * 1.25) from just over the head standing straight to just over the body folded flat, and the figure
 * bends its knees to put the top of its body a finger under it (`leaning`), as a real limbo dancer
 * sinks under a bar.
 */
export function barHeight(deg: number) {
  const { top, bottom } = measured();
  const k = Math.max(0, Math.min(1, deg / 90));
  return top - (top - bottom) * Math.pow(k, 1.25);
}

/** How far the legs fold (`legsFor`'s k) to bring the hips down to `y`, feet planted: the hips fall with k, so halve the way in. */
function crouchFor(y: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const { t, s } = legsFor(mid);
    if (hips(t, s).y > y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The joint angles and offsets of one pose (radians and metres). */
export type Joints = {
  x: number; // the whole figure, sideways
  z: number; // the whole figure, forward (+) or back
  hipY: number;
  hipZ: number;
  pelvisX: number;
  chestX: number;
  chestZ: number;
  neckX: number;
  headY: number;
  shoulderX: [number, number]; // left, right
  shoulderZ: [number, number];
  elbow: [number, number];
  thigh: [number, number];
  knee: [number, number];
  ankle: [number, number];
  scale: number; // 1, or shrinking when leaving
};

const JOINT_KEYS = ["x", "z", "hipY", "hipZ", "pelvisX", "chestX", "chestZ", "neckX", "headY", "scale"] as const;
const PAIR_KEYS = ["shoulderX", "shoulderZ", "elbow", "thigh", "knee", "ankle"] as const;

export function standing(): Joints {
  const { y, z } = hips(0, 0);
  return { x: 0, z: 0, hipY: y, hipZ: z, pelvisX: 0, chestX: 0, chestZ: 0, neckX: 0, headY: 0, shoulderX: [0, 0], shoulderZ: [-6 * RAD, 6 * RAD], elbow: [-14 * RAD, -14 * RAD], thigh: [0, 0], knee: [0, 0], ankle: [0, 0], scale: 1 };
}

/** How far the arms are brought in along the body (0 out, 1 all the way in): both, or the left and the right. */
export type Tuck = number | readonly [number, number];
export type ArmRoom = readonly [number, number];
const OPEN_ROOM: ArmRoom = [Infinity, Infinity];
export const ARM_CLEAR = 0.02;

// Whole degrees of lean, quarter tucks, and 5° tilt slices. Measuring the drawn arms once
// also accounts for the sideways movement of the chest when tilted. Reach is projected
// onto the figures' own sideways axis, perpendicular to FACE; walking forward then
// leaves their room unchanged (world x would change throughout a pass).
const TILT_STEP = 5;
const TILT_COUNT = 37;
let armReach: Float32Array | null = null;
let armMeasured: Uint8Array | null = null;
const reachIndex = (tilt: number, deg: number, tuck: number, arm: number) => (((tilt * 91 + deg) * 5 + tuck) * 2 + arm);
/**
 * The table, with the tilt slices `si` and `si + 1` measured: each slice the first time it's
 * needed, a few milliseconds each. (All 37 at once took 165 ms on a laptop: on a phone, a stall
 * the moment everyone leans. Most bars are upright, and only ever need two.)
 */
function measuredArms(si: number) {
  armReach ??= new Float32Array(TILT_COUNT * 91 * 5 * 2);
  armMeasured ??= new Uint8Array(TILT_COUNT);
  const table = armReach;
  for (const s of [si, si + 1]) {
    if (armMeasured[s]) continue;
    const g = gaugeRig();
    for (let d = 0; d <= 90; d++) {
      for (let k = 0; k <= 4; k++) {
        applyJoints(g.rig, leaning(d, s * TILT_STEP - 90, 0, k / 4), 1);
        g.rig.root.position.set(0, 0, 0);
        g.rig.root.updateMatrixWorld(true);
        for (const arm of [0, 1] as const) {
          let reach = -Infinity;
          for (const { mesh, at } of g.parts) {
            if (mesh.parent !== g.rig.shoulders[arm] && mesh.parent !== g.rig.elbows[arm]) continue;
            const e = mesh.matrixWorld.elements;
            for (let p = 0; p < at.length; p += 3) {
              const x = e[0] * at[p] + e[4] * at[p + 1] + e[8] * at[p + 2] + e[12];
              const z = e[2] * at[p] + e[6] * at[p + 1] + e[10] * at[p + 2] + e[14];
              const across = x * FWD.z - z * FWD.x;
              reach = Math.max(reach, arm ? across : -across);
            }
          }
          table[reachIndex(s, d, k, arm)] = reach;
        }
      }
    }
    armMeasured[s] = 1;
  }
  return table;
}

/** The least tuck that fits each arm on its own side of the row's midlines; no geometry work per frame. */
export function tuckFor(deg: number, side: number, room: ArmRoom = OPEN_ROOM): [number, number] {
  const d = Math.max(0, Math.min(90, deg));
  const s = (Math.max(-90, Math.min(90, side)) + 90) / TILT_STEP;
  const di = Math.min(89, Math.floor(d));
  const si = Math.min(TILT_COUNT - 2, Math.floor(s));
  const lying = Math.min(1, Math.abs(side) / 20) * (d / 90) ** 2 * 0.85;
  if (room[0] === Infinity && room[1] === Infinity) return [lying, lying];
  const table = measuredArms(si);
  const reach = (k: number, arm: number) => {
    const at = (tilt: number) => {
      const a = table[reachIndex(tilt, di, k, arm)];
      return a + (table[reachIndex(tilt, di + 1, k, arm)] - a) * (d - di);
    };
    return at(si) + (at(si + 1) - at(si)) * (s - si);
  };
  return [0, 1].map((arm) => {
    if (room[arm] === Infinity) return lying;
    // A millimetre covers interpolation between tilt slices. The quadratic envelope
    // below bounds the curved arm sweep between quarter tucks, rather than cutting
    // across it with a chord that could leave a hand past the midline.
    const limit = room[arm] - ARM_CLEAR - 0.001;
    let prev = reach(0, arm);
    if (prev <= limit) return lying;
    for (let k = 1; k <= 4; k++) {
      const next = reach(k, arm);
      if (next <= limit) {
        const a = Math.max(lying, (k - 1) / 4);
        const b = Math.max(lying, k / 4);
        // The arm is <0.6 m from its shoulder; its two rotation rates total
        // <1.4 radians per tuck, bounding the second derivative by 1.5 m.
        const curve = 0.75 * (b - a) ** 2;
        const slope = next - prev + curve;
        const u = 2 * (prev - limit) / (Math.sqrt(slope * slope + 4 * curve * (prev - limit)) - slope);
        return Math.min(1, a + (b - a) * u);
      }
      prev = next;
    }
    // In a crowded row even a fully tucked arm may cross the midline. Keep it in.
    return 1;
  }) as [number, number];
}

/**
 * The limbo pose: leaning back `deg` degrees, tilted `side` degrees to the right (negative: left).
 * The knees bend as far as it takes to bring the top of the body a finger (CLEAR) under a bar at
 * `barHeight(deg)`, and `drop` metres lower still; `tuck` brings the arms in along the body. Both
 * are for going under the bar: where it is lower than this lean's own, or by a stand (`planPass`).
 */
export function leaning(deg: number, side: number, drop = 0, tuck: Tuck = 0): Joints {
  const d = Math.max(0, Math.min(90, deg));
  const { above } = measured();
  const i = Math.min(89, Math.floor(d));
  const up = above[i] + (above[i + 1] - above[i]) * (d - i);
  return leanPose(d, side, crouchFor(barHeight(d) - BAR_R - CLEAR - up - drop), tuck);
}

/** The limbo pose with the legs folded `crouch` (`legsFor`'s k) of the way down. */
function leanPose(deg: number, side: number, crouch: number, tuck: Tuck = 0): Joints {
  const k = Math.max(0, Math.min(1, deg / 90));
  const a = deg * RAD;
  const { t, s } = legsFor(crouch);
  const h = hips(t, s);
  const j = standing();
  j.hipY = h.y;
  j.hipZ = h.z;
  // the pelvis tips back a little, the chest the rest of the way, the head a touch more
  j.pelvisX = -a * 0.22;
  j.chestX = -a * 0.78;
  j.chestZ = -side * RAD * 0.8;
  j.neckX = -a * 0.12;
  // arms out for balance, wider the deeper the lean: a little forward of the body at a middling lean,
  // and flat out beside it at a deep one, the elbows nearly straight (a forearm held up would be the
  // first thing to meet the bar). Tilted over at a deep lean they come in along the body: lying
  // back, a tilt turns the shoulders on the spot, and an arm out wide would swing round to the bar.
  const lying = Math.min(1, Math.abs(side) / 20) * k * k * 0.85;
  const arm = (i: 0 | 1) => {
    const tucked = Math.max(typeof tuck === "number" ? tuck : tuck[i], lying);
    return { out: ((24 + 58 * k) * (1 - tucked) + 12 * tucked) * RAD, fwd: -(36 * k * (1 - k)) * (1 - tucked) * RAD };
  };
  const left = arm(0);
  const right = arm(1);
  j.shoulderZ = [-left.out, right.out];
  j.shoulderX = [left.fwd, right.fwd];
  const bend = -(22 + 18 * k - 32 * k * k) * RAD;
  j.elbow = [bend, bend];
  // legs: knees forward, shins tilted, feet flat on the floor (the thighs hang from the pelvis, and
  // it is tipped back: that comes out again, or the knees ride up as high as the chest)
  j.thigh = [-t - j.pelvisX, -t - j.pelvisX];
  j.knee = [t + s, t + s];
  j.ankle = [-s, -s];
  return j;
}

/** Down on the floor after a miss: knees up, propped on the hands behind, head hanging. */
export function sitting(): Joints {
  const j = standing();
  j.hipY = 0.2;
  j.hipZ = -0.1;
  j.pelvisX = -24 * RAD;
  j.chestX = 14 * RAD;
  j.neckX = 22 * RAD;
  j.headY = 0;
  j.shoulderX = [50 * RAD, 50 * RAD];
  j.shoulderZ = [-24 * RAD, 24 * RAD];
  j.elbow = [-6 * RAD, -6 * RAD];
  // thighs up and forward, shins back down to the feet
  const t = 68 * RAD;
  const s = 10 * RAD;
  j.thigh = [-t, -t];
  j.knee = [t + s, t + s];
  j.ankle = [-s, -s];
  return j;
}

/**
 * Flat on the back after leaning much too far: arms flung out, one leg out along the floor and the
 * other knee up, its foot on the floor (the legs are `fallLegs`' at the end of the fall). The hips
 * rest wherever puts the back on the floor (measured on the body, like the bar's heights: `lowestOf`).
 */
let backHipY = 0;
export function onBack(): Joints {
  const j = standing();
  j.hipZ = 0;
  // the back flat (a quarter turn in all), the head resting a little forward of it
  j.pelvisX = -72 * RAD;
  j.chestX = -18 * RAD;
  j.neckX = 10 * RAD;
  // the left arm flung out; the right one by the side, along the floor (out wide too, it reached out of the picture for whoever lies at the right end of the row)
  j.shoulderX = [0, 4 * RAD];
  j.shoulderZ = [-104 * RAD, 16 * RAD];
  j.elbow = [-24 * RAD, -18 * RAD];
  if (!backHipY) {
    // both legs out level, so it is the back that finds the floor
    j.thigh = [-90 * RAD - j.pelvisX, -90 * RAD - j.pelvisX];
    j.hipY = 1;
    backHipY = 1 - lowestOf(j) + 0.004;
  }
  j.hipY = backHipY;
  fallLegs(j, 60);
  return j;
}

/**
 * Two bones to a point: where the thigh and the shin point in the room (radians: 0 hanging straight
 * down, negative forward, a quarter turn is level) for an ankle `dz` in front of the hip joint and
 * `ankleY` off the floor, the knee forward and up of the line between them. Out of reach, the leg
 * points straight at it.
 */
function legTo(hipY: number, dz: number, ankleY: number) {
  const dy = hipY - ankleY;
  const d = Math.min(THIGH + SHIN - 1e-4, Math.max(0.05, Math.hypot(dz, dy)));
  const line = Math.atan2(-dz, dy);
  const cos = (near: number, far: number) => Math.acos(Math.max(-1, Math.min(1, (near * near + d * d - far * far) / (2 * near * d))));
  return { thigh: line - cos(THIGH, SHIN), shin: line + cos(SHIN, THIGH) };
}

/** Over backwards: how long the arms wheel before the body goes, how long the way down is, how far back the hips end up, and how far the body twists on the way. */
const FALL_TEETER_S = 0.22;
const FALL_DROP_S = 0.42;
const FALL_SLIDE = 0.12;
const FALL_TURN = 30 * RAD;
/** When the back hits the floor, seconds into the fall. */
export const FALL_LAND_S = FALL_TEETER_S + FALL_DROP_S;

/**
 * How far someone going over backwards has turned, `since` seconds in (radians, added to FACE): a
 * twist toward the camera as they go, so they land with the head away from the near stand and in
 * the picture (straight back, the head went behind that stand, and at the right end of the row out
 * of the picture).
 */
export const fallTurn = (since: number) => FALL_TURN * easeInOut(clamp01((since - FALL_TEETER_S * 0.7) / FALL_DROP_S));
/** Lying there: how far in front of the hips the foot of the knee that's up is, and the heel of the leg that's out. */
const BACK_FOOT = 0.66;
const BACK_LEG = THIGH + SHIN - 0.005;

/**
 * The legs of someone going over backwards, `since` seconds in, for wherever the hips of `j` are:
 * the feet slip forward along the floor as the hips come down (they stay on it: a foot is put where
 * it goes and the leg is bent to reach it, so no shin swings through the floor on the way), and
 * once the back is down the left leg slides on out straight, toes up, the right knee staying up.
 */
function fallLegs(j: Joints, since: number) {
  const u = clamp01((since - FALL_TEETER_S) / FALL_DROP_S);
  const slip = BACK_FOOT * easeOut(u);
  const out = easeInOut(clamp01((since - FALL_TEETER_S - FALL_DROP_S) / 0.45));
  for (const i of [0, 1] as const) {
    const straight = i === 0 ? out : 0;
    const leg = legTo(j.hipY, slip + (BACK_LEG - BACK_FOOT) * straight - j.hipZ, ANKLE + (j.hipY - 0.008 - ANKLE) * straight);
    j.thigh[i] = leg.thigh - j.pelvisX;
    j.knee[i] = leg.shin - leg.thigh;
    // the sole flat on the floor; out straight, the heel on it and the toes up
    j.ankle[i] = -leg.shin * (1 - straight);
  }
}

/** Arms up, straight: through the bar. */
export function cheering(): Joints {
  const j = standing();
  j.shoulderZ = [-150 * RAD, 150 * RAD];
  j.shoulderX = [-10 * RAD, -10 * RAD];
  j.elbow = [-30 * RAD, -30 * RAD];
  j.chestX = -4 * RAD;
  j.neckX = -10 * RAD;
  return j;
}

/** Jogging back round the stand to the line: `stride` counts the steps (radians, a full turn every two), the arms pumping, a little bounce. */
export function jogging(stride: number): Joints {
  const j = standing();
  const s = Math.sin(stride);
  j.hipY -= 0.05 - 0.025 * Math.abs(Math.cos(stride));
  j.chestX = 7 * RAD;
  j.neckX = -4 * RAD;
  // one leg reaching forward as the other trails, its knee tucked up behind
  j.thigh = [-(12 + 30 * s) * RAD, -(12 - 30 * s) * RAD];
  j.knee = [(22 + 26 * (1 - s)) * RAD, (22 + 26 * (1 + s)) * RAD];
  // each arm against its own leg
  j.shoulderX = [34 * s * RAD, -34 * s * RAD];
  j.shoulderZ = [-10 * RAD, 10 * RAD];
  j.elbow = [-75 * RAD, -75 * RAD];
  return j;
}

/** `a` toward `b` by `u` (0..1), every joint. */
export function mix(a: Joints, b: Joints, u: number): Joints {
  const o = { ...a } as Joints;
  for (const k of JOINT_KEYS) o[k] = a[k] + (b[k] - a[k]) * u;
  for (const k of PAIR_KEYS) o[k] = [a[k][0] + (b[k][0] - a[k][0]) * u, a[k][1] + (b[k][1] - a[k][1]) * u];
  return o;
}

/** `cur` eased toward `target`, frame-rate independent (`lambda` per second). */
export function approach(cur: Joints, target: Joints, lambda: number, dt: number) {
  const u = 1 - Math.exp(-lambda * dt);
  for (const k of JOINT_KEYS) cur[k] += (target[k] - cur[k]) * u;
  for (const k of PAIR_KEYS) {
    cur[k][0] += (target[k][0] - cur[k][0]) * u;
    cur[k][1] += (target[k][1] - cur[k][1]) * u;
  }
}

const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

/**
 * Where the figure stands: behind the bar before it (far enough that the hand on the bar's side,
 * the body turned as it is, stays behind it whatever the arms are doing), in front of it once
 * through (well clear of it: a low bar behind their legs read as through them), back from it
 * after a miss.
 */
export const Z_BEFORE = -0.45;
export const Z_AFTER = 0.85;
const Z_FALLEN = -0.65;
/** Going under takes this long the plain way (Z_BEFORE to Z_AFTER), and longer in proportion the long way. */
const PASS_S = 0.75;
/**
 * How far past the bar the last of the body is before it straightens up, and how far from a stand
 * anyone goes under (the arms are still coming in as they get to it: a couple of centimetres of
 * this is for that).
 */
const PAST = 0.1;
const STAND_CLEAR = 0.05;

/**
 * The row along the bar: where its left end is (the back row's a little further in), how long it
 * may get, how far apart people stand, and where one player on their own stands (a little to the
 * left of the middle: leaning back carries the head toward the near stand).
 */
const ROW_LEFT = -0.5;
const ROW_SPAN = 1.25;
const ROW_STEP = 0.5;
const ROW_BACK = -0.32;
const ALONE = -0.1;

/**
 * Where `n` players stand along the bar, left to right (`slot`, their x) and in which row (`depth`,
 * their z: a second row a step back when it's crowded). Not across the whole bar: everyone goes
 * under it a step to the left of where they stood (they walk the way they face, and it is turned
 * that way), and nobody's way under may be through a stand. So a row starts as far left as that
 * allows (the camera looks from the right: whoever stands on the right is behind the near stand, and
 * lying back their head is out of the picture), and whoever is next to a stand brings that arm in
 * going by it (`planPass`).
 */
export function placesFor(n: number): { slot: number; depth: number }[] {
  const span = n <= 1 ? 0 : n === 2 ? 0.9 : Math.min(ROW_SPAN, ROW_STEP * (n - 1));
  const left = n <= 1 ? ALONE : ROW_LEFT;
  return Array.from({ length: n }, (_, i) => {
    const slot = left + (n <= 1 ? 0 : (span * i) / (n - 1));
    // (from the back row it is a longer walk to the bar, and so further to the left by the time they're under it)
    return n > 5 && i % 2 === 1 ? { slot: Math.max(slot, ROW_LEFT + 0.16), depth: ROW_BACK } : { slot, depth: 0 };
  });
}

/**
 * How one figure gets under the bar: how far back it leans and tilts, how much lower than that
 * pose it has to sink (`drop`), how far its arms come in (`tuck`: the left one, the right one),
 * where it comes out (`far`, a `Joints.z`), and how long that takes.
 */
export type Pass = { lean: number; side: number; drop: number; tuck: [number, number]; far: number; time: number };

/**
 * The way under this bar for someone standing at (x, z) on the floor, turned as everyone is: the
 * bar along x over z = 0, `barY` high in the middle and slanted `barRz` (radians about z). The pose
 * for this lean fits under a level bar at this lean's own height. Where the bar is lower than that
 * (a slanted one is, on one side) they go under further back, as anyone would; arms that would
 * catch the bar's low side come in along the body, and so does the arm next to a stand, as far as
 * it takes to go by it; flat out and still not under, they sink on their knees. And they go far
 * enough out that the head is past the bar before the body straightens up (flat out, the head
 * trails a metre behind the feet).
 */
export function planPass(lean: number, side: number, x: number, z: number, barY: number, barRz: number, room: ArmRoom = OPEN_ROOM): Pass {
  const fit = (deg: number, drop: number, tuck: Tuck) => against(leaning(deg, side, drop, tuck), x, z, barY, barRz);
  /** how much of the body is not a finger clear of the bar (a hair's breadth doesn't count) */
  const over = (deg: number, drop: number, tuck: Tuck) => fit(deg, drop, tuck).over + CLEAR - 1e-5;
  const from = Math.max(0, Math.min(90, lean));
  /** how far back it takes to get under, arms out or in: as it stands if that fits, else further back, as far as flat out */
  const backTo = (tuck: Tuck) => {
    if (over(from, 0, tuck) <= 0) return from;
    if (over(90, 0, tuck) > 0) return 91;
    let lo = from;
    let hi = 90;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      if (over(mid, 0, tuck) > 0) lo = mid;
      else hi = mid;
    }
    return hi;
  };
  // arms out if that gets under without much more of a lean; else in along the body (a slanted bar
  // is lower on one side, and arms reach a long way along it)
  const wide = backTo(0);
  const both = wide > from + 4 && (wide > 90 || backTo(1) < wide - 1) ? 1 : 0;
  const neighbour = tuckFor(Math.min(90, wide), side, room);
  const tuck: [number, number] = [Math.max(both, neighbour[0]), Math.max(both, neighbour[1])];
  // and the arm next to a stand comes in as far as it takes to go by it (no further: arms out is the pose)
  const inner = POLE_X - POLE_R - STAND_CLEAR;
  for (const i of [0, 1] as const) {
    const catches = (k: number) => {
      const t: [number, number] = i ? [tuck[0], k] : [k, tuck[1]];
      const f = fit(Math.min(90, backTo(t)), 0, t);
      return i ? f.hi > inner : f.lo < -inner;
    };
    if (tuck[i] >= 1 || !catches(tuck[i])) continue;
    let lo = tuck[i];
    let hi = 1;
    for (let n = 0; n < 5; n++) {
      const mid = (lo + hi) / 2;
      if (catches(mid)) lo = mid;
      else hi = mid;
    }
    tuck[i] = hi;
  }
  let deg = tuck[0] || tuck[1] ? backTo(tuck) : wide;
  // flat out and still not under: lower on the knees, if there's any lower to go
  let drop = 0;
  if (deg > 90) {
    deg = 90;
    drop = Math.max(0, over(90, 0, tuck));
    drop += Math.max(0, over(90, drop, tuck));
  }
  const far = Math.max(Z_AFTER, Z_BEFORE + (BAR_R + PAST - fit(deg, drop, tuck).back - z) / FWD.z);
  return { lean: deg, side, drop, tuck, far, time: (PASS_S * (far - Z_BEFORE)) / (Z_AFTER - Z_BEFORE) };
}

/**
 * How much a bar may slant (radians) when the furthest anyone goes under it is `reach` metres from
 * its middle: never so much that its low end is lower than a body flat out can get under. (A row of
 * six under a deep bar slanted the full way had the bar's low end below the last one's chest.)
 */
export function slantFor(side: number, barY: number, reach: number) {
  const most = Math.atan(Math.max(0, barY - barHeight(90) - 0.012) / Math.max(0.3, reach));
  return -Math.sign(side) * Math.min(Math.abs(side) * RAD * 0.5, most);
}

/**
 * The pose the body is heading for, from the game's state and how long it has been in it. `phase`
 * is this figure's own offset, so a row of them never moves in step. `pass` is its way under the
 * bar (`planPass`; without one, the plain way through at its own lean).
 */
export function targetFor(st: FigureState, since: number, t: number, phase: number, pass?: Pass | null): Joints {
  switch (st.pose) {
    case "lean": {
      const j = leaning(st.lean, st.side, 0, tuckFor(st.lean, st.side, st.room));
      j.z = Z_BEFORE;
      // a shuffle on the spot while leaning: the weight goes from foot to foot
      const w = Math.sin(t * 2.6 + phase) * Math.min(1, st.lean / 30);
      j.thigh[0] += w * 3 * RAD;
      j.thigh[1] -= w * 3 * RAD;
      j.x = w * 0.012;
      return j;
    }
    case "pass": {
      const p = pass ?? { lean: st.lean, side: st.side, drop: 0, tuck: tuckFor(st.lean, st.side, st.room), far: Z_AFTER, time: PASS_S };
      // under and through: still leaning while moving forward, then up with a cheer
      if (since < p.time) {
        const j = leaning(p.lean, p.side, p.drop, p.tuck);
        const u = easeInOut(clamp01(since / p.time));
        j.z = Z_BEFORE + (p.far - Z_BEFORE) * u;
        // stepping through
        const step = Math.sin(since * 11) * 9 * RAD;
        j.thigh[0] += step;
        j.thigh[1] -= step;
        j.knee[0] -= Math.max(0, step) * 1.2;
        j.knee[1] -= Math.max(0, -step) * 1.2;
        return j;
      }
      const j = crowdedArms(cheering(), st.room, true);
      const u = since - p.time;
      // (out from under a deep lean is a long way out: once up, a step back to the line the others stand on)
      j.z = Z_AFTER + (p.far - Z_AFTER) * (1 - easeInOut(clamp01((u - 0.35) / 0.7)));
      // a little hop as the arms go up, then waving
      j.hipY += Math.max(0, Math.sin(Math.min(u, 0.45) * Math.PI / 0.45)) * 0.07;
      const wave = Math.sin(u * 5.5 + phase) * 14 * RAD;
      j.shoulderZ = [j.shoulderZ[0] - wave, j.shoulderZ[1] - wave];
      j.headY = Math.sin(u * 2.2 + phase) * 10 * RAD;
      return j;
    }
    case "fail": {
      // the bar catches the chest: a jolt forward, a stumble back, down on the floor
      if (since < 0.14) {
        const j = leaning(st.lean, st.side, 0, tuckFor(st.lean, st.side, st.room));
        j.z = Z_BEFORE;
        j.chestX += 14 * RAD * easeOut(clamp01(since / 0.14));
        return j;
      }
      const u = clamp01((since - 0.14) / 0.6);
      const j = mix(leaning(Math.max(12, st.lean * 0.5), 0, 0, tuckFor(Math.max(12, st.lean * 0.5), 0, st.room)), crowdedArms(sitting(), st.room), easeInOut(u));
      j.z = Z_BEFORE + (Z_FALLEN - Z_BEFORE) * easeOut(u);
      if (since > 0.74) {
        // sitting there: a slow sag, a shake of the head
        const s = since - 0.74;
        j.neckX += Math.min(1, s / 1.5) * 8 * RAD;
        j.headY = Math.sin(s * 3.1) * Math.max(0, 1 - s / 2.2) * 9 * RAD;
      }
      return j;
    }
    case "fall":
      return falling(st, since, phase);
    default: {
      const j = standing();
      j.z = Z_BEFORE;
      // weight from foot to foot, a breath, a look around
      const w = Math.sin(t * 1.3 + phase);
      j.x = w * 0.018;
      j.chestZ = -w * 1.6 * RAD;
      j.pelvisX = Math.sin(t * 2.1 + phase) * 0.6 * RAD;
      j.shoulderX = [Math.sin(t * 1.3 + phase) * 4 * RAD, -Math.sin(t * 1.3 + phase) * 4 * RAD];
      j.headY = Math.sin(t * 0.7 + phase * 1.7) * 9 * RAD;
      return j;
    }
  }
}

/**
 * Over backwards, `since` seconds after it began: much too far back, the arms wheel for balance,
 * there is none, the feet slip out from under and the back hits the floor (`fallLegs` has the legs).
 */
function falling(st: FigureState, since: number, phase: number): Joints {
  const from = leaning(st.lean, st.side, 0, tuckFor(st.lean, st.side, st.room));
  from.z = Z_BEFORE;
  const wheel = clamp01(since / FALL_TEETER_S);
  // (forward and up, one after the other, the body tipping on)
  from.shoulderX = [from.shoulderX[0] - (55 + 25 * Math.sin(since * 26)) * RAD * wheel, from.shoulderX[1] - (55 - 25 * Math.sin(since * 26)) * RAD * wheel];
  from.shoulderZ = [from.shoulderZ[0] * (1 - 0.5 * wheel), from.shoulderZ[1] * (1 - 0.5 * wheel)];
  from.elbow = [-8 * RAD, -8 * RAD];
  from.chestX -= 5 * RAD * wheel;
  if (since < FALL_TEETER_S) return fallArms(from, st.room);
  const u = clamp01((since - FALL_TEETER_S) / FALL_DROP_S);
  // slow off the mark and fast into the floor
  const j = mix(from, onBack(), u * u);
  j.z = Z_BEFORE - FALL_SLIDE * u * u;
  const s = since - FALL_TEETER_S - FALL_DROP_S;
  if (s > 0) {
    // landed: one small bounce, then lying there, the head rolling from side to side, a hand coming up now and then
    j.hipY += Math.sin(Math.min(1, s / 0.3) * Math.PI) * 0.03 * Math.max(0, 1 - s / 0.3);
    j.headY = Math.sin(s * 2.4 + phase) * Math.min(1, s / 0.8) * 14 * RAD;
    j.elbow[1] -= Math.max(0, Math.sin(s * 1.7 + phase)) * 10 * RAD;
  }
  fallLegs(j, since);
  return fallArms(j, st.room);
}

/** The flung-out arm also comes in beside a neighbour; the outer arm keeps the fall's gesture. */
function fallArms(j: Joints, room: ArmRoom = OPEN_ROOM) {
  const tuck = tuckFor(90, 0, room);
  for (const arm of [0, 1] as const) {
    if (room[arm] === Infinity) continue;
    const out = (82 * (1 - tuck[arm]) + 12 * tuck[arm]) * RAD;
    j.shoulderZ[arm] = (arm ? 1 : -1) * Math.min(Math.abs(j.shoulderZ[arm]), out);
  }
  return j;
}

/** Sitting and cheering also graze in tight rows: inner arms in, with the cheering hands still up. */
function crowdedArms(j: Joints, room: ArmRoom = OPEN_ROOM, up = false) {
  const tuck = tuckFor(0, 0, room);
  for (const arm of [0, 1] as const) {
    if (room[arm] !== Infinity && tuck[arm] === 1) j.shoulderZ[arm] = (arm ? 1 : -1) * (up ? 168 : 12) * RAD;
  }
  return j;
}

/** Where on the floor a figure in this pose stands, from its place along the bar (`slot`) and its row (`depth`): its own steps go the way it faces. */
export function standAt(j: Joints, slot: number, depth: number) {
  const along = j.z - Z_BEFORE;
  return { x: slot + along * FWD.x + j.x * FWD.z, z: Z_BEFORE + depth + along * FWD.z - j.x * FWD.x };
}

/**
 * One frame of a figure on its way to its pose: `cur` eased toward `targetFor`. The live lean is
 * quick to follow and a change of pose flows into the next; going under the bar the body gets down
 * to its pose a little quicker and its feet keep to the path (a body lagging behind its path would
 * still be under the bar when it straightens up).
 */
export function advance(cur: Joints, st: FigureState, since: number, t: number, phase: number, pass: Pass | null | undefined, dt: number) {
  const target = targetFor(st, since, t, phase, pass);
  const under = st.pose === "pass";
  const z = cur.z;
  approach(cur, target, st.pose === "lean" ? 11 : under && since < (pass?.time ?? PASS_S) ? 10 : 7, dt);
  if (under) cur.z = z + (target.z - z) * (1 - Math.exp(-30 * dt));
  // (going over backwards, the legs are bent to wherever the hips have got to, not eased: the feet stay on the floor)
  if (st.pose === "fall") fallLegs(cur, since);
}

/** The jog back round the stand: how wide it goes round, how fast (metres a second), and how long a pair of steps is. */
const BACK_ROUND = 0.55;
const BACK_SPEED = 3;
const BACK_STRIDE = 1.5;

/**
 * The way back behind the bar for someone in front of it: round a stand, never through the bar
 * (they used to slide straight back through it when the next bar came up). Straight to the stand,
 * an arc round the outside of it, straight to their place. `from` is where they stand, `to` their
 * place behind the bar, `poleX` how far out the stands are and `side` which one (-1: the one at -x).
 * `time` is how long the jog takes; `at(u)`, u from 0 to 1, gives the point on the floor, the way the
 * path heads there (a yaw, radians) and the strides run so far (`jogging`).
 */
export function roundTheStand(from: { x: number; z: number }, to: { x: number; z: number }, poleX: number, side: -1 | 1) {
  const cx = side * poleX;
  const d0 = Math.hypot(from.x - cx, from.z);
  const d1 = Math.hypot(to.x - cx, to.z);
  // (someone whose own place is right by the stand goes round it closer)
  const r = Math.min(BACK_ROUND, 0.92 * d0, 0.92 * d1);
  // where the straights meet the circle: angles measured from the outward side of the stand, front
  // positive: on at a0 in front, round through 0, off at a1 behind
  const a0 = Math.atan2(from.z, (from.x - cx) * side) - Math.acos(r / d0);
  const a1 = Math.atan2(to.z, (to.x - cx) * side) + Math.acos(r / d1);
  const sweep = Math.max(0, a0 - a1);
  const t0 = { x: cx + side * r * Math.cos(a0), z: r * Math.sin(a0) };
  const t1 = { x: cx + side * r * Math.cos(a1), z: r * Math.sin(a1) };
  const l0 = Math.hypot(t0.x - from.x, t0.z - from.z);
  const l1 = Math.hypot(to.x - t1.x, to.z - t1.z);
  const arc = r * sweep;
  const length = l0 + arc + l1;
  return {
    time: Math.max(1, length / BACK_SPEED),
    at(u: number) {
      const s = easeInOut(clamp01(u)) * length;
      const stride = (s / BACK_STRIDE) * Math.PI * 2;
      if (s <= l0) {
        const k = l0 ? s / l0 : 0;
        return { x: from.x + (t0.x - from.x) * k, z: from.z + (t0.z - from.z) * k, yaw: Math.atan2(t0.x - from.x, t0.z - from.z), stride };
      }
      if (s <= l0 + arc) {
        const a = a0 - (s - l0) / r;
        // (round the circle with a falling: the heading is the circle's tangent that way)
        return { x: cx + side * r * Math.cos(a), z: r * Math.sin(a), yaw: Math.atan2(side * Math.sin(a), -Math.cos(a)), stride };
      }
      const k = l1 ? (s - l0 - arc) / l1 : 1;
      return { x: t1.x + (to.x - t1.x) * k, z: t1.z + (to.z - t1.z) * k, yaw: Math.atan2(to.x - t1.x, to.z - t1.z), stride };
    },
  };
}

/** One built figure: its root in the scene, and the joints to pose it by. */
export type Rig = {
  root: THREE.Group;
  pelvis: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  shoulders: [THREE.Group, THREE.Group];
  elbows: [THREE.Group, THREE.Group];
  thighs: [THREE.Group, THREE.Group];
  knees: [THREE.Group, THREE.Group];
  ankles: [THREE.Group, THREE.Group];
  chestMesh: THREE.Mesh;
  shadow: THREE.Mesh;
  meshes: THREE.Mesh[];
};

/** The geometries every figure shares. */
export type Parts = ReturnType<typeof makeParts>;

export function makeParts() {
  const cap = (r: number, len: number, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);
  const chest = cap(0.165, 0.3, 12);
  chest.scale(1.08, 1, 0.68);
  const pelvis = cap(0.1, 0.17, 10);
  pelvis.rotateZ(Math.PI / 2);
  pelvis.scale(1, 1, 0.85);
  const head = new THREE.SphereGeometry(0.115, 18, 14);
  head.scale(0.94, 1.06, 1);
  // hair: a cap over the back and top of the head
  const hair = new THREE.SphereGeometry(0.123, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hair.scale(0.96, 1, 1.02);
  hair.rotateX(-0.55);
  hair.translate(0, 0.012, -0.012);
  const eye = new THREE.SphereGeometry(0.014, 8, 6);
  const eyes = eye.clone().translate(-0.038, 0.012, 0.106);
  const eyeR = eye.clone().translate(0.038, 0.012, 0.106);
  eye.dispose();
  const foot = new THREE.CapsuleGeometry(0.045, 0.14, 3, 8);
  foot.rotateX(Math.PI / 2);
  foot.scale(1.05, 0.72, 1);
  foot.translate(0, 0.045, 0.05);
  return {
    chest,
    pelvis,
    head,
    hair,
    eyes: mergeTwo(eyes, eyeR),
    neck: new THREE.CylinderGeometry(0.042, 0.048, 0.09, 10),
    upperArm: cap(0.047, 0.24),
    forearm: cap(0.042, 0.23),
    hand: new THREE.SphereGeometry(0.048, 10, 8),
    thigh: cap(0.072, THIGH - 0.1),
    shin: cap(0.056, SHIN - 0.08),
    foot,
    shadow: new THREE.PlaneGeometry(0.62, 0.62),
    dispose() {
      for (const g of [this.chest, this.pelvis, this.head, this.hair, this.eyes, this.neck, this.upperArm, this.forearm, this.hand, this.thigh, this.shin, this.foot, this.shadow]) g.dispose();
    },
  };
}

/** Two small geometries as one (the eyes), without pulling in the utils. */
function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const pa = a.getAttribute("position");
  const pb = b.getAttribute("position");
  const na = a.getAttribute("normal");
  const nb = b.getAttribute("normal");
  const pos = new Float32Array((pa.count + pb.count) * 3);
  const nor = new Float32Array((pa.count + pb.count) * 3);
  pos.set(pa.array as Float32Array, 0);
  pos.set(pb.array as Float32Array, pa.count * 3);
  nor.set(na.array as Float32Array, 0);
  nor.set(nb.array as Float32Array, pa.count * 3);
  const ia = a.index!.array;
  const ib = b.index!.array;
  const idx = new Uint16Array(ia.length + ib.length);
  idx.set(ia, 0);
  for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + pa.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  a.dispose();
  b.dispose();
  return g;
}

/**
 * Build one figure. `shadowMat` is the soft blob under its feet (shared texture, its own opacity).
 * Meshes: 15 (the eyes are one), all low-poly, so a crowd stays cheap.
 */
export function buildFigure(parts: Parts, w: Wardrobe, shadowMat: THREE.Material): Rig {
  const meshes: THREE.Mesh[] = [];
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(0, y, z);
    o.matrixAutoUpdate = true;
    parent.add(o);
    meshes.push(o);
    return o;
  };
  const joint = (parent: THREE.Object3D, x: number, y: number, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const root = new THREE.Group();
  const pelvis = joint(root, 0, hips(0, 0).y);
  mesh(parts.pelvis, w.dark, pelvis, 0.02);
  const chest = joint(pelvis, 0, 0.08);
  const chestMesh = mesh(parts.chest, w.shirt, chest, 0.26);
  const neck = joint(chest, 0, CHEST - 0.02);
  mesh(parts.neck, w.skin, neck, 0.04);
  const head = joint(neck, 0, 0.09);
  mesh(parts.head, w.skin, head, 0.1);
  mesh(parts.hair, w.dark, head, 0.1);
  mesh(parts.eyes, w.dark, head, 0.1);
  const side = (sgn: -1 | 1): [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group] => {
    const shoulder = joint(chest, sgn * 0.215, CHEST - 0.1);
    mesh(parts.upperArm, w.shirt, shoulder, -0.13);
    const elbow = joint(shoulder, 0, -0.26);
    mesh(parts.forearm, w.skin, elbow, -0.12);
    mesh(parts.hand, w.skin, elbow, -0.26);
    const thigh = joint(pelvis, sgn * 0.1, -0.02);
    mesh(parts.thigh, w.dark, thigh, -THIGH / 2);
    const knee = joint(thigh, 0, -THIGH);
    mesh(parts.shin, w.dark, knee, -SHIN / 2);
    const ankle = joint(knee, 0, -SHIN);
    mesh(parts.foot, w.shoe, ankle, -ANKLE + 0.01);
    return [shoulder, elbow, thigh, knee, ankle];
  };
  const L = side(-1);
  const R = side(1);
  const shadow = new THREE.Mesh(parts.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  shadow.renderOrder = -1;
  root.add(shadow);
  return { root, pelvis, chest, neck, head, shoulders: [L[0], R[0]], elbows: [L[1], R[1]], thighs: [L[2], R[2]], knees: [L[3], R[3]], ankles: [L[4], R[4]], chestMesh, shadow, meshes };
}

/**
 * Put the rig in this pose (where it stands, `x` and `z`, is the world's to place). `breath` (0..1)
 * swells the chest. `tremor` (−1..1, the world's noise) is the strain of a deep lean: the chest, arms
 * and head shake with it and the hips dip a hair, the feet stay planted.
 */
export function applyJoints(rig: Rig, j: Joints, breath: number, tremor = 0) {
  rig.root.scale.setScalar(j.scale);
  rig.pelvis.position.set(0, j.hipY - Math.abs(tremor) * 0.004, j.hipZ);
  rig.pelvis.rotation.x = j.pelvisX;
  rig.chest.rotation.set(j.chestX + tremor * 1.8 * RAD, 0, j.chestZ + tremor * 0.8 * RAD);
  rig.chestMesh.scale.set(1 + breath * 0.025, 1 + breath * 0.012, 1 + breath * 0.04);
  rig.neck.rotation.x = j.neckX + tremor * 1.2 * RAD;
  rig.head.rotation.set(0, j.headY, tremor * 0.9 * RAD);
  for (let i = 0; i < 2; i++) {
    rig.shoulders[i].rotation.set(j.shoulderX[i] + tremor * 1.5 * RAD, 0, j.shoulderZ[i] + (i ? -1 : 1) * tremor * 2.6 * RAD);
    rig.elbows[i].rotation.x = j.elbow[i];
    rig.thighs[i].rotation.x = j.thigh[i];
    rig.knees[i].rotation.x = j.knee[i];
    rig.ankles[i].rotation.x = j.ankle[i];
  }
  // the blob under the feet: bigger and fainter the higher the hips
  const lift = Math.max(0, Math.min(1, (j.hipY - 0.2) / 0.8));
  rig.shadow.scale.setScalar((0.75 + 0.45 * lift) * j.scale);
  rig.shadow.position.z = j.hipZ * 0.5 + 0.02;
  (rig.shadow.material as THREE.MeshBasicMaterial).opacity = 0.5 - 0.22 * lift;
}


// ---- measuring a pose: the bar's heights and the way under it come from the body as it is built

type Gauge = { rig: Rig; parts: { mesh: THREE.Mesh; at: ArrayLike<number> }[] };
let gauge: Gauge | null = null;

/** A figure of its own to measure poses on, turned as the stage turns them; never drawn. */
function gaugeRig(): Gauge {
  if (gauge) return gauge;
  const m = new THREE.MeshBasicMaterial();
  const rig = buildFigure(makeParts(), { skin: m, dark: m, shoe: m, shirt: m }, m);
  rig.root.rotation.y = FACE;
  gauge = { rig, parts: rig.meshes.map((mesh) => ({ mesh, at: mesh.geometry.getAttribute("position").array })) };
  return gauge;
}

/** Every point of the body in this pose, standing at (x, z) on the floor, the chest at its fullest breath. */
function eachPoint(j: Joints, x: number, z: number, see: (x: number, y: number, z: number) => void) {
  const g = gaugeRig();
  applyJoints(g.rig, j, 1);
  g.rig.root.position.set(x, 0, z);
  g.rig.root.updateMatrixWorld(true);
  for (const { mesh, at } of g.parts) {
    const e = mesh.matrixWorld.elements;
    for (let i = 0; i < at.length; i += 3) {
      const px = at[i];
      const py = at[i + 1];
      const pz = at[i + 2];
      see(e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14]);
    }
  }
}

/** The highest point of this pose (metres off the floor). */
function topOf(j: Joints) {
  let top = 0;
  eachPoint(j, 0, 0, (_x, y) => {
    if (y > top) top = y;
  });
  return top;
}

/** The lowest point of this pose (metres off the floor; under it is negative). */
function lowestOf(j: Joints) {
  let low = Infinity;
  eachPoint(j, 0, 0, (_x, y) => {
    if (y < low) low = y;
  });
  return low;
}

/**
 * This pose against a bar, the figure standing at (x, z) and walking its own way forward (FWD)
 * under it: the bar along x over z = 0, `barY` high in the middle, slanted `barRz` (radians about
 * z). `over`: how far the highest point is above the bar's underside where that point goes under
 * it (negative: that much daylight). `back`: how far behind where it stands the rearmost point is
 * (negative, metres along z). `lo` and `hi`: how much of the bar's length the body takes up going
 * under it (x of its leftmost and rightmost points as they cross the bar's line).
 */
export function against(j: Joints, x: number, z: number, barY: number, barRz: number) {
  const slope = Math.tan(barRz);
  const under = barY - BAR_R / Math.cos(barRz);
  let over = -Infinity;
  let back = 0;
  let lo = Infinity;
  let hi = -Infinity;
  eachPoint(j, x, z, (px, py, pz) => {
    // where along the bar this point is when it gets to it
    const at = px - (pz * FWD.x) / FWD.z;
    const o = py - (under + at * slope);
    if (o > over) over = o;
    if (pz - z < back) back = pz - z;
    if (at < lo) lo = at;
    if (at > hi) hi = at;
  });
  return { over, back, lo, hi };
}
