import * as THREE from "three";
import { WALK_STEPS } from "../../../shared/engine/games/limbo";
import { HEAD_Y, bodyShapes } from "./shapes";

/**
 * Someone going under the bar: a skeleton of ball joints with a shape on each (shapes.ts: no model
 * to download). Posed every frame from a handful of joint angles, so the phone's live lean drives
 * the body directly: the knees go forward, the hips drop, the chest and the head arch back, one arm
 * comes out for balance and the other hand keeps the phone on the chest, the way it is played.
 * Pass: through the bar and up with a cheer. Fail: the bar catches the chest, a stumble back, and
 * down on the floor. Fall: leaned much too far, the arms wheel and over they go, flat on their back
 * (the bar isn't touched). Or, where the phone counts their steps, under it on their own feet, a
 * stretch of the way with each step (`go`), and flat on their back where they are if they come up.
 *
 * Units are metres; the figure stands 1.8 m, facing +z (toward the camera). Everything is leaning
 * about x: a positive rotation tips a hanging limb's end (its -y) toward -z, back, and an upright
 * part's top (its +y) toward +z, forward; so the legs fold forward with negative angles and the
 * body arches back with negative ones too.
 */

/**
 * What someone is doing. At the bar: `idle`, `demo` (their turn next: showing how it goes, a small lean
 * and back, over and over), `lean`, `pass`, `fail`, `fall`. Round it: `sit`, `wave`, `clap`, `gasp`,
 * and `champ`, on the plinth.
 */
export type FigurePose = "idle" | "demo" | "lean" | "pass" | "fail" | "fall" | "sit" | "wave" | "clap" | "gasp" | "champ";

/** What the game wants of this figure: the pose, for a lean how far back and to which side (degrees), how much of the way under the bar they have walked (`go`, 0 to 1), and whether they have the phone. */
export type FigureState = { pose: FigurePose; lean: number; side: number; go?: number; room?: ArmRoom; phone?: boolean; /** how far round their head is turned to look at something (radians, left is positive) */ look?: number };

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
/** Hips to the neck, and where the arms hang from (out from the middle, and up from the waist). */
const CHEST = 0.49;
const SHOULDER_X = 0.192;
const SHOULDER_Y = CHEST - 0.105;
/** The arm: shoulder to elbow. */
const UPPER_ARM = 0.26;
/** The hips to where the body bends. */
const WAIST = 0.08;

/**
 * The left arm with the phone: the elbow out, the hand flat on the lower corner of the phone, the
 * phone flat on the chest. (Worked out once as two bones to a point: the angles below put the hand
 * at (-0.052, 0.178, 0.15) from the waist.) The same whatever the body does: it hangs from the chest.
 */
const HOLD = { x: 32.3 * RAD, y: 53.3 * RAD, z: -48.4 * RAD, bend: -114.8 * RAD };
/** The phone on the chest: where its middle is (from the waist) and how it lies back with it. */
const PHONE_AT: [number, number, number] = [0, 0.262, 0.139];
const PHONE_TIP = 4.8 * RAD;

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
const FOLD_SHIN = 69;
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
  shoulderY: [number, number];
  shoulderZ: [number, number];
  elbow: [number, number];
  thigh: [number, number];
  knee: [number, number];
  ankle: [number, number];
  scale: number; // 1, or shrinking when leaving
};

const JOINT_KEYS = ["x", "z", "hipY", "hipZ", "pelvisX", "chestX", "chestZ", "neckX", "headY", "scale"] as const;
const PAIR_KEYS = ["shoulderX", "shoulderY", "shoulderZ", "elbow", "thigh", "knee", "ankle"] as const;

export function standing(): Joints {
  const { y, z } = hips(0, 0);
  return { x: 0, z: 0, hipY: y, hipZ: z, pelvisX: 0, chestX: 0, chestZ: 0, neckX: 0, headY: 0, shoulderX: [0, 0], shoulderY: [0, 0], shoulderZ: [-6 * RAD, 6 * RAD], elbow: [-14 * RAD, -14 * RAD], thigh: [0, 0], knee: [0, 0], ankle: [0, 0], scale: 1 };
}

/** The left hand to the chest, holding the phone there. */
function holding(j: Joints, k = 1) {
  j.shoulderX[0] += (HOLD.x - j.shoulderX[0]) * k;
  j.shoulderY[0] += (HOLD.y - j.shoulderY[0]) * k;
  j.shoulderZ[0] += (HOLD.z - j.shoulderZ[0]) * k;
  j.elbow[0] += (HOLD.bend - j.elbow[0]) * k;
  return j;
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

/** How far in along the body the arms are for a lean (`k`: 0 to 1) tilted `side` degrees: a tilt lying back turns the shoulders on the spot, and an arm out wide would swing round to the bar. */
const lyingIn = (k: number, side: number) => Math.min(1, Math.abs(side) / 20) * Math.pow(k, 1.2) * 0.85;

/** The least tuck that fits each arm on its own side of the row's midlines; no geometry work per frame. */
export function tuckFor(deg: number, side: number, room: ArmRoom = OPEN_ROOM): [number, number] {
  const d = Math.max(0, Math.min(90, deg));
  const s = (Math.max(-90, Math.min(90, side)) + 90) / TILT_STEP;
  const di = Math.min(89, Math.floor(d));
  const si = Math.min(TILT_COUNT - 2, Math.floor(s));
  const lying = lyingIn(d / 90, side);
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

/** How far out an arm is held at a lean (`k` of the way to flat), and brought in along the body (degrees). */
const armOut = (k: number) => 24 + 58 * k;
const ARM_IN = 12;
/** An arm brought in this much at one lean, as far out as that at a deeper one: how much that is brought in. */
function noWider(tuck: number, from: number, deg: number) {
  const out = armOut(from / 90) * (1 - tuck) + ARM_IN * tuck;
  return clamp01((armOut(deg / 90) - out) / (armOut(deg / 90) - ARM_IN));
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
  const lying = lyingIn(k, side);
  const arm = (i: 0 | 1) => {
    const tucked = Math.max(typeof tuck === "number" ? tuck : tuck[i], lying);
    return { out: (armOut(k) * (1 - tucked) + ARM_IN * tucked) * RAD, fwd: -(36 * k * (1 - k)) * (1 - tucked) * RAD };
  };
  const left = arm(0);
  const right = arm(1);
  j.shoulderZ = [-left.out, right.out];
  j.shoulderX = [left.fwd, right.fwd];
  const bend = -(22 + 18 * k - 32 * k * k) * RAD;
  j.elbow = [bend, bend];
  // (the left one has the phone)
  holding(j);
  // legs: knees forward, shins tilted, feet flat on the floor (the thighs hang from the pelvis, and
  // it is tipped back: that comes out again, or the knees ride up as high as the chest)
  j.thigh = [-t - j.pelvisX, -t - j.pelvisX];
  j.knee = [t + s, t + s];
  j.ankle = [-s, -s];
  return j;
}

/** Down on the floor after a miss: knees up, feet flat, propped on the hands behind, head hanging. */
export function sitting(): Joints {
  const j = standing();
  j.hipY = 0.125;
  j.hipZ = -0.1;
  j.pelvisX = -22 * RAD;
  j.chestX = 10 * RAD;
  j.neckX = 20 * RAD;
  j.headY = 0;
  j.shoulderX = [44 * RAD, 44 * RAD];
  j.shoulderZ = [-24 * RAD, 24 * RAD];
  j.elbow = [-8 * RAD, -8 * RAD];
  // (each foot put flat on the floor in front and the leg bent to reach it: legs worked out by hand went through the floor)
  footTo(j, 0, 0.52);
  footTo(j, 1, 0.6);
  return j;
}

/** One leg bent so its foot stands flat on the floor, `dz` in front of the hips. */
function footTo(j: Joints, i: 0 | 1, dz: number) {
  const leg = legTo(j.hipY - 0.02, dz, ANKLE);
  j.thigh[i] = leg.thigh - j.pelvisX;
  j.knee[i] = leg.shin - leg.thigh;
  j.ankle[i] = -leg.shin;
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
  // the left arm flung out, the phone still in the hand; the right one by the side, along the floor (out wide too, it reached out of the picture for whoever lies at the right end of the row)
  j.shoulderX = [-48 * RAD, 20 * RAD];
  j.shoulderZ = [-112 * RAD, 16 * RAD];
  j.elbow = [-8 * RAD, -10 * RAD];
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
/** Under the bar there is no wheeling, only the knock of it, for as long; and how far along they come to lie at most (back on this side of it), or at least (out on the other). */
const FLOP_S = FALL_TEETER_S;
const FLOP_BACK = 0.12;
const FLOP_ON = 0.8;
/** Walking under, how much further back than the bar asks they are drawn, however far back they are (degrees). */
const WALK_DEEPER = 14;
/** Walking under, how quickly the body follows a step (per second): there in a third of a second. */
const WALK_EASE = 8;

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
    const leg = legTo(j.hipY, slip + (BACK_LEG - BACK_FOOT) * straight - j.hipZ, ANKLE + 0.006 + (j.hipY - 0.014 - ANKLE) * straight);
    j.thigh[i] = leg.thigh - j.pelvisX;
    j.knee[i] = leg.shin - leg.thigh;
    // the sole flat on the floor; out straight, the heel on it and the toes up
    j.ankle[i] = -leg.shin * (1 - straight);
  }
}

/** Arms up, straight: through the bar. */
export function cheering(): Joints {
  const j = standing();
  j.shoulderZ = [-152 * RAD, 150 * RAD];
  j.shoulderX = [-10 * RAD, -10 * RAD];
  j.elbow = [-20 * RAD, -30 * RAD];
  j.chestX = -4 * RAD;
  j.neckX = -6 * RAD;
  return j;
}

/** Jogging back round the stand to the line: `stride` counts the steps (radians, a full turn every two), the arms pumping, a little bounce. */
export function jogging(stride: number): Joints {
  const j = standing();
  const s = Math.sin(stride);
  j.hipY -= 0.04 - 0.025 * Math.abs(Math.cos(stride));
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
const ALONE = -0.2;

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
 * where it comes out (`far`, a `Joints.z`), and how long that takes; and, for someone who has walked
 * most of the way already, where from (`walkedOut`).
 */
export type Pass = { lean: number; side: number; drop: number; tuck: [number, number]; far: number; time: number; from?: number };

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

/** Where somebody who has walked `go` of the way under (0 to 1) is on it (a `Joints.z`). */
export const wayAt = (pass: Pass, go: number) => Z_BEFORE + (pass.far - Z_BEFORE) * clamp01(go);
/** The last of a way under that was walked, from `z` on: a step's worth of time for it, and up. */
export const walkedOut = (pass: Pass, z: number): Pass => ({ ...pass, from: z, time: Math.max(0.3, pass.time * clamp01((pass.far - z) / (pass.far - Z_BEFORE))) });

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
      if (st.go && pass) {
        // on their way under it: as low as that takes, and lower when they are (the arms no wider for it: there may be a stand to go by)
        const deg = Math.max(pass.lean, Math.min(90, st.lean, pass.lean + WALK_DEEPER));
        const j = leaning(deg, pass.side, pass.drop, [noWider(pass.tuck[0], pass.lean, deg), noWider(pass.tuck[1], pass.lean, deg)]);
        j.z = wayAt(pass, st.go);
        return j;
      }
      // (going to walk under it: the arms are in already as far as that takes)
      const near = tuckFor(st.lean, st.side, st.room);
      const j = leaning(st.lean, st.side, 0, st.go === undefined || !pass ? near : [Math.max(near[0], pass.tuck[0]), Math.max(near[1], pass.tuck[1])]);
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
        const from = p.from ?? Z_BEFORE;
        j.z = from + (p.far - from) * u;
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
      return st.go && pass ? flopping(st, since, phase, pass) : falling(st, since, phase);
    case "demo": {
      // how it goes, over and over: standing straight, back as far as the first bar asks, held, and up again
      const back = demoBack(since, st.go !== undefined);
      const j = leaning(DEMO_DEG * back, 0);
      const still = idling(t, phase, st.look);
      j.z = Z_BEFORE;
      j.x = still.x * (1 - back);
      j.chestZ = still.chestZ * (1 - back);
      j.headY = still.headY * (1 - back);
      // (a bar to walk under: the steps too, on the spot)
      if (st.go !== undefined) treading(j, ((since % DEMO_WALK_S) - DEMO_STEPS_AT) / DEMO_STEP_S);
      return j;
    }
    case "sit": {
      const j = sitting();
      j.z = Z_BEFORE;
      const w = Math.sin(t * 1.1 + phase);
      // up on the hands, looking on; the knees sway
      j.chestX += (4 + 2 * w) * RAD;
      j.neckX = (4 + 3 * Math.sin(t * 0.9 + phase)) * RAD;
      j.headY = (st.look ?? 0) * 0.85 + w * 5 * RAD;
      return j;
    }
    case "wave": {
      const j = idling(t, phase, st.look);
      if (st.phone) holding(j);
      // (the elbow in front of them, the hand beside their own cheek, going from side to side: a whole arm held up
      // goes across the next one's face on the way, and any higher the hand is in the brim of their hat)
      const u = easeInOut(clamp01(since / 0.4));
      j.shoulderX[1] = -70 * RAD * u;
      j.shoulderZ[1] = (6 + 4 * u) * RAD;
      j.shoulderY[1] = (14 + Math.sin(t * 8.5 + phase) * 16) * RAD * u;
      j.elbow[1] = (-14 - 82 * u) * RAD;
      return j;
    }
    case "clap": {
      // hopping and clapping, each to their own beat
      const j = idling(t, phase, st.look);
      const hop = Math.abs(Math.sin(t * 5.2 + phase));
      const bend = 0.16 * (1 - hop);
      const { t: th, s: sh } = legsFor(bend);
      const h = hips(th, sh);
      j.hipY = h.y + 0.075 * hop;
      j.hipZ = h.z;
      j.thigh = [-th, -th];
      j.knee = [th + sh, th + sh];
      j.ankle = [-sh, -sh];
      const c = 0.5 + 0.5 * Math.sin(t * 17 + phase);
      j.shoulderX = [-38 * RAD, -38 * RAD];
      j.shoulderY = [(26 + 20 * c) * RAD, -(26 + 20 * c) * RAD];
      j.shoulderZ = [-10 * RAD, 10 * RAD];
      j.elbow = [-98 * RAD, -98 * RAD];
      j.neckX = -6 * RAD;
      return j;
    }
    case "gasp": {
      // hands to the head
      const j = idling(t, phase, st.look);
      const u = easeOut(clamp01(since / 0.22));
      j.chestX = -5 * RAD * u;
      j.shoulderX = [-34 * RAD * u, -34 * RAD * u];
      j.shoulderZ = [(-6 - 104 * u) * RAD, (6 + 104 * u) * RAD];
      j.shoulderY = [48 * RAD * u, -48 * RAD * u];
      j.elbow = [(-14 - 104 * u) * RAD, (-14 - 104 * u) * RAD];
      return j;
    }
    case "champ": {
      const j = crowdedArms(cheering(), OPEN_ROOM, true);
      j.z = Z_BEFORE;
      // one arm pumping, the phone held high in the other; a jump every so often
      const pump = 0.5 + 0.5 * Math.sin(t * 6.4 + phase);
      j.shoulderZ = [-158 * RAD, (118 + 34 * pump) * RAD];
      j.elbow = [-16 * RAD, (-64 + 40 * pump) * RAD];
      const cyc = (t * 0.55 + phase) % 1;
      const jump = cyc < 0.36 ? Math.sin((cyc / 0.36) * Math.PI) : 0;
      const dip = cyc > 0.9 ? (cyc - 0.9) / 0.1 : cyc >= 0.36 && cyc < 0.5 ? 1 - (cyc - 0.36) / 0.14 : 0;
      const { t: th, s: sh } = legsFor(0.14 * dip + 0.1 * jump);
      const h = hips(th, sh);
      j.hipY = h.y + 0.17 * jump;
      j.hipZ = h.z;
      j.thigh = [-th, -th];
      j.knee = [th + sh, th + sh];
      j.ankle = [-sh, -sh];
      j.headY = (st.look ?? 0) * 0.8 + Math.sin(t * 1.4) * 8 * RAD;
      return j;
    }
    default: {
      const j = idling(t, phase, st.look);
      if (st.phone) holding(j);
      return j;
    }
  }
}

/** The demonstration: how long once through takes, and how far back it goes. */
const DEMO_S = 4.4;
const DEMO_DEG = 26;
/** ...and with steps in it: when they begin, how long each is, and all of it. */
const DEMO_STEPS_AT = 2;
const DEMO_STEP_S = 0.52;
const DEMO_WALK_S = DEMO_STEPS_AT + WALK_STEPS * DEMO_STEP_S + 1.7;
/** How far back a demonstration is, `since` seconds into it (0 straight, 1 as far as it goes): down, held (or walked) there, and up. */
export function demoBack(since: number, walk: boolean) {
  const long = walk ? DEMO_WALK_S : DEMO_S;
  const s = since % long;
  const up = walk ? DEMO_STEPS_AT + WALK_STEPS * DEMO_STEP_S + 0.15 : DEMO_S * 0.66;
  return easeInOut(clamp01((s - DEMO_S * 0.22) / (DEMO_S * 0.2))) * (1 - easeInOut(clamp01((s - up) / (DEMO_S * 0.14))));
}

/** Standing about: weight from foot to foot, a breath, a look round. */
function idling(t: number, phase: number, look = 0): Joints {
  const j = standing();
  j.z = Z_BEFORE;
  const w = Math.sin(t * 1.3 + phase);
  j.x = w * 0.018;
  j.chestZ = -w * 1.6 * RAD;
  j.pelvisX = Math.sin(t * 2.1 + phase) * 0.6 * RAD;
  j.shoulderX = [Math.sin(t * 1.3 + phase) * 4 * RAD, -Math.sin(t * 1.3 + phase) * 4 * RAD];
  j.headY = look * 0.85 + Math.sin(t * 0.7 + phase * 1.7) * 7 * RAD;
  return j;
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

/**
 * Down where they are, `since` seconds after they came up into the bar half way under it (or leaned
 * much too far there): no wheeling of arms with a bar right over them, just flat on their back in the
 * water, the phone still held to the chest, which is under any bar there is. It is slippery: they end up
 * on one side of the bar or the other, so that when they get up again it isn't right over them.
 */
function flopping(st: FigureState, since: number, phase: number, pass: Pass): Joints {
  const go = st.go ?? 0;
  const u = clamp01((since - FLOP_S) / FALL_DROP_S);
  const flat = onBack();
  holding(flat);
  const j = mix(leaning(pass.lean, pass.side, pass.drop, pass.tuck), flat, u * u);
  const z = wayAt(pass, go) - Z_BEFORE;
  const to = go < 0.6 ? Math.min(z, FLOP_BACK) : Math.max(z, FLOP_ON);
  j.z = Z_BEFORE + z + (to - z) * u * u;
  const s = since - FALL_LAND_S;
  if (s > 0) j.headY = Math.sin(s * 2.4 + phase) * Math.min(1, s / 0.8) * 14 * RAD;
  fallLegs(j, since);
  return j;
}

/** The flung-out arm also comes in beside a neighbour; the outer arm keeps the fall's gesture. */
function fallArms(j: Joints, room: ArmRoom = OPEN_ROOM) {
  const tuck = tuckFor(90, 0, room);
  for (const arm of [0, 1] as const) {
    if (room[arm] === Infinity) continue;
    const out = (72 * (1 - tuck[arm]) + 12 * tuck[arm]) * RAD;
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
  const walking = st.pose === "lean" && !!st.go && !!pass;
  const z = cur.z;
  if (walking) striding(target, z, st.go!, pass!);
  approach(cur, target, st.pose === "lean" ? 11 : under && since < (pass?.time ?? PASS_S) ? 10 : 7, dt);
  if (under) cur.z = z + (target.z - z) * (1 - Math.exp(-30 * dt));
  else if (walking) cur.z = z + (target.z - z) * (1 - Math.exp(-WALK_EASE * dt));
  // (going over backwards, the legs are bent to wherever the hips have got to, not eased: the feet stay on the floor)
  if (st.pose === "fall") fallLegs(cur, since);
}

/** Walking under: a stride from one foot to the other at most, and how high the foot comes (metres)... */
const STRIDE = 0.3;
const STEP_UP = 0.05;
/** ...with the hips this high up; none to speak of with them down here, the knees folded right up. */
const STRIDE_FROM = 0.6;
const STRIDE_TO = 0.26;

/**
 * Walking under, the legs as the body (at `z` now) gets to where the last step takes it: the foot whose
 * step it is comes up, on and down in front, the other one stays where it stands on the floor, and so
 * falls behind; then it is that one's turn. In between they stand with one foot in front.
 */
function striding(j: Joints, z: number, go: number, pass: Pass) {
  const n = Math.round(go * WALK_STEPS);
  const long = (pass.far - Z_BEFORE) / WALK_STEPS;
  const k = 1 - clamp01((wayAt(pass, go) - z) / long);
  const half = (Math.min(long, STRIDE) / 2) * clamp01((j.hipY - STRIDE_TO) / (STRIDE_FROM - STRIDE_TO));
  const foot = n % 2 ? 0 : 1;
  for (const i of [0, 1] as const) {
    const to = i === foot ? half : -half;
    // (the first step is from both feet together)
    const from = n > 1 ? -to : 0;
    const leg = legTo(j.hipY, from + (to - from) * (i === foot ? easeInOut(k) : k) - j.hipZ, ANKLE + (i === foot ? STEP_UP * Math.sin(Math.PI * k) : 0));
    j.thigh[i] = leg.thigh - j.pelvisX;
    j.knee[i] = leg.shin - leg.thigh;
    j.ankle[i] = -leg.shin;
  }
  // (and the weight is over the one that stands)
  j.x += (foot ? -1 : 1) * 0.014 * Math.sin(Math.PI * k);
}

/** The `k`th step (from 0, and how far into it) of so many on the spot: a foot up and down again, and then the other. */
function treading(j: Joints, k: number) {
  if (k <= 0 || k >= WALK_STEPS) return;
  const i = Math.floor(k) % 2 ? 1 : 0;
  const up = Math.sin(Math.PI * (k % 1));
  const leg = legTo(j.hipY, 0.07 * up - j.hipZ, ANKLE + 0.08 * up);
  j.thigh[i] = leg.thigh - j.pelvisX;
  j.knee[i] = leg.shin - leg.thigh;
  j.ankle[i] = -leg.shin;
  j.x += (i ? -1 : 1) * 0.02 * up;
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

/** One built figure: its root, and the joints to pose it by. It is never drawn itself: `meshes` say where each part is, and the crew (crew.ts) draws everyone's together. */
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
  /** what hangs from the back of the head (a ponytail): it swings, and nothing is measured on it */
  tail: THREE.Group;
  /** how the phone sits in the left hand: flat on the chest, and held up at the end of a raised arm */
  grip: { chest: { p: THREE.Vector3; q: THREE.Quaternion }; up: { p: THREE.Vector3; q: THREE.Quaternion } };
  /** pelvis, chest, neck, head, hair, face; the left arm (upper, fore, hand) and leg (thigh, shin, foot), the right ones; the phone */
  meshes: THREE.Mesh[];
};

/** The shapes every figure shares. */
export type Parts = ReturnType<typeof makeParts>;

export function makeParts() {
  const shapes = bodyShapes(THIGH, SHIN, ANKLE);
  return {
    ...shapes,
    dispose() {
      for (const g of Object.values(shapes)) g.dispose();
    },
  };
}

/** Build one figure's skeleton, a shape on every joint. */
export function buildFigure(parts: Parts): Rig {
  const meshes: THREE.Mesh[] = [];
  const mesh = (g: THREE.BufferGeometry, parent: THREE.Object3D, y = 0) => {
    const o = new THREE.Mesh(g);
    o.position.y = y;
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
  mesh(parts.pelvis, pelvis);
  const chest = joint(pelvis, 0, WAIST);
  const chestMesh = mesh(parts.chest, chest);
  const neck = joint(chest, 0, CHEST - 0.02);
  mesh(parts.neck, neck, 0.02);
  const head = joint(neck, 0, 0.052);
  mesh(parts.head, head, HEAD_Y);
  mesh(parts.hair, head, HEAD_Y);
  mesh(parts.eyes, head, HEAD_Y);
  const tail = joint(head, 0, HEAD_Y);
  const side = (sgn: -1 | 1): [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group] => {
    const shoulder = joint(chest, sgn * SHOULDER_X, SHOULDER_Y);
    mesh(parts.upperArm, shoulder);
    const elbow = joint(shoulder, 0, -UPPER_ARM);
    mesh(parts.forearm, elbow);
    mesh(parts.hand, elbow, -0.26);
    const thigh = joint(pelvis, sgn * 0.088, -0.02);
    mesh(parts.thigh, thigh);
    const knee = joint(thigh, 0, -THIGH);
    mesh(parts.shin, knee);
    const ankle = joint(knee, 0, -SHIN);
    mesh(parts.foot, ankle, 0);
    return [shoulder, elbow, thigh, knee, ankle];
  };
  const L = side(-1);
  const R = side(1);
  // the phone goes with the left hand: put where it lies flat on the chest while that hand holds it there
  const phone = mesh(parts.phone, L[1]);
  L[0].rotation.set(HOLD.x, HOLD.y, HOLD.z);
  L[1].rotation.x = HOLD.bend;
  root.updateMatrixWorld(true);
  const want = new THREE.Matrix4().compose(new THREE.Vector3(...PHONE_AT), new THREE.Quaternion().setFromEuler(new THREE.Euler(PHONE_TIP, 0, 0)), new THREE.Vector3(1, 1, 1)).premultiply(chest.matrixWorld);
  want.premultiply(L[1].matrixWorld.clone().invert()).decompose(phone.position, phone.quaternion, phone.scale);
  const grip = {
    chest: { p: phone.position.clone(), q: phone.quaternion.clone() },
    up: { p: new THREE.Vector3(0, -0.335, 0.03), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI)) },
  };
  return { root, pelvis, chest, neck, head, shoulders: [L[0], R[0]], elbows: [L[1], R[1]], thighs: [L[2], R[2]], knees: [L[3], R[3]], ankles: [L[4], R[4]], chestMesh, tail, grip, meshes };
}

/**
 * Put the rig in this pose (where it stands, `x` and `z`, is the world's to place). `breath` (0..1)
 * swells the chest. `tremor` (−1..1, the world's noise) is the strain of a deep lean: the chest, arms
 * and head shake with it and the hips dip a hair, the feet stay planted.
 */
const PHONE = 18;
export function applyJoints(rig: Rig, j: Joints, breath: number, tremor = 0) {
  rig.root.scale.setScalar(j.scale);
  rig.pelvis.position.set(0, j.hipY - Math.abs(tremor) * 0.004, j.hipZ);
  rig.pelvis.rotation.x = j.pelvisX;
  rig.chest.rotation.set(j.chestX + tremor * 1.8 * RAD, 0, j.chestZ + tremor * 0.8 * RAD);
  rig.chestMesh.scale.set(1 + breath * 0.025, 1 + breath * 0.012, 1 + breath * 0.04);
  rig.neck.rotation.x = j.neckX + tremor * 1.2 * RAD;
  rig.head.rotation.set(0, j.headY, tremor * 0.9 * RAD);
  for (let i = 0; i < 2; i++) {
    rig.shoulders[i].rotation.set(j.shoulderX[i] + tremor * 1.5 * RAD * (i ? 1 : 0.3), j.shoulderY[i], j.shoulderZ[i] + (i ? -2.6 : 0.4) * tremor * RAD);
    rig.elbows[i].rotation.x = j.elbow[i];
    rig.thighs[i].rotation.x = j.thigh[i];
    rig.knees[i].rotation.x = j.knee[i];
    rig.ankles[i].rotation.x = j.ankle[i];
  }
  // the phone: flat on the chest while the left hand has it there, turned to face the way they do as that arm goes up
  const k = Math.max(0, Math.min(1, (j.elbow[0] - HOLD.bend) / (-45 * RAD - HOLD.bend)));
  const phone = rig.meshes[PHONE];
  phone.position.lerpVectors(rig.grip.chest.p, rig.grip.up.p, k);
  phone.quaternion.slerpQuaternions(rig.grip.chest.q, rig.grip.up.q, k);
}

// ---- measuring a pose: the bar's heights and the way under it come from the body as it is built

type Gauge = { rig: Rig; parts: { mesh: THREE.Mesh; at: ArrayLike<number> }[] };
let gauge: Gauge | null = null;

/** A figure of its own to measure poses on, turned as the stage turns them; never drawn. */
function gaugeRig(): Gauge {
  if (gauge) return gauge;
  const rig = buildFigure(makeParts());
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
