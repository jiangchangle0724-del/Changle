// The songs' own dances as the coach dances them (src/shared/songmoves.ts names them): 江南Style's
// horse dance, Macarena's 16 counts, 科目三's ankle rolls and twirling hands, 最炫民族风's square
// dance, 爱你's sweet steps, APT.'s hand stack. Written like the library's (moves.ts): a loop of key
// frames on the beat, `p` the beat position in the move's 8-count (0 is count 1).
//
// Sides are the players': R is their right, the screen's right (+x); the coach is their mirror.
import { AKIMBO, APART, CLAP, P, TAU, UP, both, clapAt, countAt as at, ease, elbows, feet, fingers, footOf, hand, palms, type MoveAnim } from "./kit";
import { BASE, keys, over, type Foot, type Part, type Pose, type V3 } from "./pose";
import { onFeet } from "./songfeet";

const S: Record<string, MoveAnim> = {};

// ---------- 江南Style: the horse dance

/** wide and low, as if on a horse */
const SADDLE: Part = { fR: { x: 0.26, yaw: 0.42 }, fL: { x: -0.26, yaw: -0.42 }, py: -0.12, cPitch: 0.08, pitch: 0.04 };
/** the reins: wrists crossed in front of the chest, right over left, fists */
const REINS: Part = { hR: [-0.035, -0.07, 0.4], hL: [0.035, -0.1, 0.38], pR: [0, -0.7, 0.7], pL: [0, -0.7, 0.7], eR: [0.8, -0.5, -0.2], eL: [-0.8, -0.5, -0.2] };
/** which foot gallops on each count: R L R R, L R L L */
const GALLOP = [1, -1, 1, 1, -1, 1, -1, -1] as const;
/** the gallop: the next count's foot comes up after the half beat and lands on its beat, the body hopping with it */
function gallop(p: number, o: Pose) {
  const { i, f } = at(p);
  const side = GALLOP[(i + 1) % 8]!;
  const up = f > 0.4 ? Math.sin((Math.PI * (f - 0.4)) / 0.6) : 0;
  const foot = footOf(o, side);
  foot.lift += 0.13 * up;
  foot.z += 0.05 * up;
  foot.pitch -= 0.3 * up;
  o.py += 0.045 * up;
  o.px += 0.03 * side * up;
  o.cYaw += 0.09 * side * up;
  // the whole rider bobbing: the head nodding, the shoulders hopping with each stride
  o.hPitch -= 0.1 * up;
  o.sR = [o.sR[0] + 0.035 * up, o.sR[1]];
  o.sL = [o.sL[0] + 0.035 * up, o.sL[1]];
}

S["horse-ride"] = {
  len: 8,
  groove: 0.9,
  // the reins pumped down on every beat
  pose: keys(BASE, 1, [
    [0, P(SADDLE, REINS, { hR: [-0.035, -0.17, 0.39], hL: [0.035, -0.2, 0.37] }), "hit"],
    [0.5, P(SADDLE, REINS)],
  ]),
  extra: gallop,
};

S["horse-lasso"] = {
  len: 8,
  groove: 0.8,
  pose: keys(BASE, 1, [[0, P(SADDLE, { hL: [0.06, -0.1, 0.27], pL: [0, -1, 0.2], eL: [-1, -0.1, 0], eR: [1, 0.5, 0], pR: [0, -1, 0.2], hYaw: 0.08, hPitch: -0.06 })]]),
  extra: (p, o) => {
    gallop(p, o);
    // the right hand swings the lasso round over the head, once a count, the body turning with it
    const a = TAU * p;
    o.hR = [0.14 + 0.15 * Math.cos(a), 0.54 + 0.03 * Math.sin(2 * a), 0.07 + 0.15 * Math.sin(a)];
    o.cYaw += 0.08 * Math.cos(a);
    o.hYaw += 0.1 * Math.cos(a);
  },
};

/**
 * "Eh~ Sexy Lady": hands on the hips, the hips popped out to one side on the beat, the other knee
 * bending in, the chin up and the head tipping away (the riding hall and the subway in the video).
 */
const shake = (side: 1 | -1): Part =>
  P(AKIMBO, feet(0.22), { py: -0.07, px: 0.16 * side, roll: 0.2 * side, cRoll: -0.12 * side, hRoll: 0.12 * side, hPitch: -0.18 }, side > 0 ? { fL: { x: -0.17, yaw: 0.4, pitch: -0.45, lift: 0.025 } } : { fR: { x: 0.17, yaw: -0.4, pitch: -0.45, lift: 0.025 } });
S["sexy-lady"] = {
  len: 8,
  groove: 0.4,
  pose: keys(BASE, 2, [
    [0, shake(1), "hit"],
    [1, shake(-1), "hit"],
  ]),
};

/** wide and low, as if half sitting on the bus's seat */
const DISCO: Part = { fR: { x: 0.28, yaw: 0.4 }, fL: { x: -0.28, yaw: -0.4 }, py: -0.12, cPitch: 0.04 };
/** the left arm up and out on the diagonal, pointing; the right hand down by the right knee, pointing at the floor */
const pointUp = (jab: number): Part =>
  P(DISCO, hand(-1, [0.5 + 0.04 * jab, 0.36 + 0.06 * jab, 0.16], [0, 0.3, 1], [1, 0.2, -0.3]), hand(1, [0.34, -0.5, 0.3], [-0.4, -0.6, 0.7], [0.8, -0.1, -0.5]), { cRoll: -0.08, cYaw: 0.07, hYaw: -0.1, hPitch: -0.08 });
/** both arms up in a V, swaying to one side */
const discoV = (side: 1 | -1): Part => P(DISCO, both(0.36, 0.5, 0.12), palms(0, 0.2, 1), elbows(1, 0.3, -0.3), { py: -0.07, px: 0.05 * side, roll: -0.05 * side, cRoll: -0.04 * side });
S["disco-point"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    // 1-4: point up and down, the up hand jabbing on every beat
    [0, pointUp(1), "hit"],
    [0.5, pointUp(0)],
    [1, pointUp(1), "hit"],
    [1.5, pointUp(0)],
    [2, pointUp(1), "hit"],
    [2.5, pointUp(0)],
    [3, pointUp(1), "hit"],
    [3.6, pointUp(0)],
    // 5-8: both arms up, swaying
    [4, discoV(1)],
    [5, discoV(-1)],
    [6, discoV(1)],
    [7, discoV(-1)],
  ]),
};

/** the right palm flat on the chest */
const HAND_ON_CHEST: Part = hand(1, [-0.03, -0.09, 0.17], [0, 0.2, -1], [1, -0.5, 0.1]);
/** a step to one side (count 1 or 3), then the other foot tapping in by it (2 or 4), the shoulders swinging that way */
const strut = (side: 1 | -1, tap: boolean): Part => {
  // (on the step both feet are wide; on the tap the other foot is in by the first)
  const out: Foot = { x: 0.26 * side, z: 0, lift: 0, yaw: 0.2 * side, pitch: 0 };
  const other: Partial<Foot> = tap ? { x: 0.08 * side, lift: 0.02, pitch: -0.4 } : { x: -0.26 * side };
  const swing = hand(-1, [0.2, -0.45, side > 0 ? 0.17 : -0.05], [1, 0, 0.2], [0.5, -0.3, -1]);
  return P(HAND_ON_CHEST, swing, side > 0 ? { fR: out, fL: other } : { fL: out, fR: other }, { px: (tap ? 0.15 : 0.09) * side, roll: 0.03 * side, cRoll: (tap ? -0.07 : -0.03) * side, sR: tap && side > 0 ? [0.04, 0] : [0, 0], sL: tap && side < 0 ? [0.04, 0] : [0, 0], hPitch: tap ? -0.06 : -0.12 });
};
S["gangnam-strut"] = {
  len: 8,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, strut(1, false), "snap"],
    [1, strut(1, true), "hit"],
    [2, strut(-1, false), "snap"],
    [3, strut(-1, true), "hit"],
  ]),
};

/** little PSY's groove: fists at the chest, the knees bouncing, the hips pushed forward on 2 and 4 */
const PSY_FISTS: Part = P(both(0.11, -0.15, 0.23), palms(-0.3, -1, 0.3), elbows(1, -0.4, -0.2));
S["gangnam-bounce"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 2, [
    [0, P(feet(0.17), PSY_FISTS), "hit"],
    [1, P(feet(0.17), PSY_FISTS, both(0.12, -0.26, 0.25), { py: -0.03, pz: 0.08, pitch: -0.14, cPitch: 0.08, hPitch: 0.06, sR: [0.03, 0], sL: [0.03, 0] }), "hit"],
  ]),
};

const swayAt = (side: 1 | -1): Part => P(feet(0.18), { px: 0.05 * side, roll: -0.04 * side, cRoll: -0.05 * side, hR: [0.18, -0.2, 0.26], hL: [-0.18, -0.2, 0.26], pR: [-0.6, 0, 0.6], pL: [0.6, 0, 0.6], eR: [0.7, -0.7, -0.3], eL: [-0.7, -0.7, -0.3] });
/** "hey!": an arm straight out forward and up, the other hand on the hip */
const hey = (side: 1 | -1): Part => P(feet(0.18), hand(side, [0.42, 0.22, 0.42], [0, -0.3, 1], [1, 0, -0.3]), hand(-side as 1 | -1, [0.215, -0.4, -0.01], [-1, 0, -0.3], [1, 0, -0.25]), { px: 0.04 * side, cYaw: -0.1 * side, hPitch: -0.12 });
S["hey-point"] = {
  len: 8,
  groove: 0.8,
  pose: keys(BASE, 8, [
    [0, swayAt(1)],
    [1, swayAt(-1)],
    [2, swayAt(1)],
    [3, hey(1), "hit"],
    [3.6, hey(1)],
    [4, swayAt(-1)],
    [5, swayAt(1)],
    [6, swayAt(-1)],
    [7, hey(-1), "hit"],
    [7.6, hey(-1)],
  ]),
};

const FINAL: Part = { fR: { x: 0.44, z: 0.06, lift: 0.13, pitch: -0.35, yaw: 0.35 }, fL: { x: -0.06 }, px: -0.08, roll: 0.13, cRoll: 0.08, hR: [0.48, 0.36, 0.16], pR: [0, 0, 1], eR: [1, 0, -0.3], hL: [-0.215, -0.4, -0.01], pL: [1, 0, -0.3], eL: [-1, 0, -0.25], hYaw: 0.12, hRoll: 0.12 };
S["gangnam-pose"] = {
  len: 8,
  groove: 0.15,
  pose: keys(BASE, 8, [
    [0, FINAL, "snap"],
    [7.9, FINAL],
  ]),
};

// ---------- Macarena: 16 counts, arms then hips

const FWD = (side: 1 | -1, up: boolean): Part => hand(side, [0.3, -0.04, 0.5], [0, up ? 1 : -1, 0.1], [1, -0.2, -0.4]);
const SIDE_DOWN = (side: 1 | -1): Part => hand(side, [0.23, -0.5, 0.06], [-1, 0, 0.2], [0.5, -0.3, -1]);
// (the second hand to cross goes over the first: further forward)
const SHOULDER = (side: 1 | -1, over = false): Part => hand(side, [-0.105, -0.05, over ? 0.235 : 0.165], [-0.1, -0.1, -1], [0.35, -1, 0.25], [-0.8, 0.45, -0.15]);
const HEAD = (side: 1 | -1): Part => hand(side, [0.155, 0.25, -0.05], [-0.9, 0.1, 0.2], [1, 0.25, 0.1], [-0.7, 0.3, -0.62]);
const HIP_FRONT = (side: 1 | -1, over = false): Part => hand(side, [-0.115, -0.385, over ? 0.225 : 0.165], [-0.2, 0, -1], [0.9, -0.35, 0.1], [-0.55, -0.8, -0.05]);
const POCKET = (side: 1 | -1): Part => hand(side, [0.15, -0.42, -0.14], [0, 0, 1], [1, -0.1, -0.4], [-0.3, -0.95, 0]);
S["macarena-arms"] = {
  len: 8,
  groove: 0.6,
  pose: keys(BASE, 8, [
    [0, P(feet(0.13), FWD(1, false), SIDE_DOWN(-1)), "snap"],
    [1, P(feet(0.13), FWD(1, false), FWD(-1, false)), "snap"],
    [2, P(feet(0.13), FWD(1, true), FWD(-1, false)), "snap"],
    [3, P(feet(0.13), FWD(1, true), FWD(-1, true)), "snap"],
    [4, P(feet(0.13), SHOULDER(1), FWD(-1, true), { hR: [-0.07, -0.03, 0.18] }), "snap"],
    [5, P(feet(0.13), SHOULDER(1), SHOULDER(-1, true)), "snap"],
    [6, P(feet(0.13), HEAD(1), SHOULDER(-1, true)), "snap"],
    [7, P(feet(0.13), HEAD(1), HEAD(-1)), "snap"],
  ]),
};

const POCKETS = P(feet(0.13), POCKET(1), POCKET(-1));
S["macarena-hips"] = {
  len: 8,
  groove: 0.5,
  pose: keys(BASE, 8, [
    [0, P(feet(0.13), HIP_FRONT(1), HEAD(-1)), "snap"],
    [1, P(feet(0.13), HIP_FRONT(1), HIP_FRONT(-1, true)), "snap"],
    [2, P(feet(0.13), POCKET(1), HIP_FRONT(-1, true)), "snap"],
    [3, P(feet(0.13), POCKET(1), POCKET(-1)), "snap"],
    [4, POCKETS],
    [6.5, POCKETS],
    // 8: land from the jump, a quarter turn to the left, and clap (hey!)
    [7, P(CLAP, feet(0.13)), "hit"],
    [7.7, P(CLAP, feet(0.13))],
  ]),
  extra: (p, o) => {
    const { q } = at(p);
    // the jump: up off both feet, and round in the air
    const air = Math.sin(Math.PI * Math.min(1, Math.max(0, (q - 6.52) / 0.5)));
    o.fR.lift += 0.13 * air;
    o.fL.lift += 0.13 * air;
    o.fR.pitch -= 0.5 * air;
    o.fL.pitch -= 0.5 * air;
    o.py += 0.11 * air;
    o.turn = (-Math.PI / 2) * ease((q - 6.56) / 0.42);
    // 5, 6, 7: the hips roll round, once a count
    if (q < 4 || q >= 7) return;
    const a = TAU * (q - 4);
    o.px += 0.06 * Math.sin(a);
    o.pz += 0.05 * Math.cos(a) - 0.05;
    o.roll -= 0.05 * Math.sin(a);
  },
};

// ---------- 科目三 (一笑江湖), as the video everybody learned it from dances it (watched half a beat at a time,
// 2026-12-30). 拐, the ankle rolled out, goes on under all of it: on every beat the weight drops onto one
// foot and the other tips over onto its outer edge, the knee swinging out with it, nothing on it. Over that
// the hands: swung out low to one side and the other, rolled, thrown up and held; crossed at the neck and
// opened; the flower hands (花手) by the chin; wiping a table. (Two of the ids are the first version's:
// kms-open-up is the flower hands now, kms-open-guai the wiping.)

const own = (side: 1 | -1, h: V3, pa: V3, el: V3, fi?: V3): Part => hand(side, h, pa, el, fi);
/** 拐, a foot a beat, the right one first: how it lies on the floor, and the hips over the other leg */
function rolling(p: number, o: Pose, k = 1) {
  const q = ((p % 2) + 2) % 2;
  for (const side of [1, -1] as const) {
    // this foot's beat: off a little before it, out on it, home again before the next
    let t = q - (side > 0 ? 0 : 1);
    if (t > 1.2) t -= 2;
    if (t < -0.8) t += 2;
    const out = k * ease((t + 0.36) / 0.40) * (1 - ease((t - 0.36) / 0.42));
    const up = k * Math.sin(Math.PI * Math.min(1, Math.max(0, (t + 0.36) / 1.14)));
    const f = footOf(o, side);
    f.x = side * (0.115 + 0.155 * out);
    f.z = 0.03 * out;
    f.yaw = side * (0.14 + 0.52 * out);
    f.lift = 0.035 * up * (1 - out);
    f.pitch = -0.10 * out - 0.2 * up * (1 - out);
    f.edge = 0.85 * out;
    o.px -= 0.058 * side * out;
    o.roll += 0.075 * side * out;
    o.cRoll -= 0.06 * side * out;
    o.py -= 0.035 * out;
  }
}
const LOOSE: Part = P(both(0.41, -0.40, 0.07), palms(0, -1, 0.15), fingers(0.9, 0.12, 0.35), elbows(0.4, 0, -1));

const FIST_PALM: Part = { hR: [0.01, -0.12, 0.27], hL: [-0.012, -0.13, 0.29], pR: [-1, 0, 0.3], pL: [1, 0, 0.3], eR: [0.8, -0.6, -0.2], eL: [-0.8, -0.6, -0.2], fR: { x: 0.09 }, fL: { x: -0.09 } };
const BOWED: Part = P(FIST_PALM, { pitch: 0.36, cPitch: 0.2, hPitch: 0.26, pz: -0.04 });
S["kms-bow"] = {
  len: 8,
  groove: 0.15,
  pose: keys(BASE, 8, [
    [0, FIST_PALM],
    [1, FIST_PALM],
    [3, BOWED],
    [4.5, BOWED],
    [6.5, FIST_PALM],
  ]),
};

/** the arms hanging loose like a penguin's, the hands flapping at the hips */
const flap = (p: number, o: Pose, k = 1) => {
  const w = Math.cos(TAU * p) * k;
  for (const h of ["hR", "hL"] as const) o[h] = [o[h][0], o[h][1] - 0.028 * w, o[h][2]];
  const s = Math.cos(Math.PI * p) * k;
  o.hRoll += 0.10 * s;
  o.cRoll -= 0.05 * s;
};
S["kms-guai"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [[0, LOOSE]]),
  extra: (p, o) => {
    rolling(p, o);
    flap(p, o);
  },
};

/** one arm out low to its side, the other's elbow up: both flung that way from the middle */
const FLUNG = (side: 1 | -1): Part => P(own(side, [0.59, -0.26, 0.12], [0, -1, 0.2], [0.3, -0.2, -1]), own(-side as 1 | -1, [0.38, 0.07, 0.16], [0, -1, 0.2], [1, 0.4, -0.2]), { cRoll: -0.13 * side, hRoll: 0.07 * side, cYaw: 0.10 * side });
const MIDDLE: Part = P({ hR: [0.05, -0.24, 0.29], hL: [-0.04, -0.29, 0.25] }, palms(0, -1, 0.2), elbows(0.9, -0.3, -0.3));
/** the forearms one over the other in front of the chest, going round each other once a beat */
function roll(p: number, o: Pose, k: number) {
  if (k <= 0) return;
  const a = TAU * p, r = 0.082;
  const to = (v: V3, w: V3): V3 => [v[0] + (w[0] - v[0]) * k, v[1] + (w[1] - v[1]) * k, v[2] + (w[2] - v[2]) * k];
  o.hR = to(o.hR, [-0.02, -0.13 + r * Math.sin(a), 0.285 + 0.8 * r * Math.cos(a)]);
  o.hL = to(o.hL, [0.02, -0.13 - r * Math.sin(a), 0.285 - 0.8 * r * Math.cos(a)]);
  o.pR = to(o.pR, [0, -1, 0.3]);
  o.pL = to(o.pL, [0, -1, 0.3]);
  o.eR = to(o.eR, [1, 0, -0.1]);
  o.eL = to(o.eL, [-1, 0, -0.1]);
}
S["kms-swing"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    [0, FLUNG(1), "hit"],
    [0.5, MIDDLE],
    [1, FLUNG(-1), "hit"],
    [1.5, MIDDLE],
    [2, FLUNG(1), "hit"],
    [2.5, MIDDLE],
    [3, FLUNG(-1), "hit"],
    [3.5, MIDDLE],
    [7.4, MIDDLE],
  ]),
  extra: (p, o) => {
    const { q } = at(p);
    roll(p, o, ease((q - 3.45) / 0.45) * (1 - ease((q - 7.2) / 0.5)));
    rolling(p, o);
  },
};

/** both arms thrown up to the right: that one straight, the other fist by its shoulder; the body leaning away */
const UP_THERE: Part = P(own(1, [0.51, 0.42, 0.11], [0.1, -0.5, 0.8], [0.6, -0.4, -0.6]), own(-1, [-0.13, 0.0, 0.225], [0, -0.7, -0.6], [0.9, -0.5, 0]), { cRoll: 0.16, hRoll: -0.10, hYaw: 0.22, cYaw: 0.12 });
const WIND_UP: Part = P(own(-1, [0.38, -0.38, 0.10], [-0.5, -0.6, 0.3], [0.5, -0.1, -1]), own(1, [-0.14, -0.30, 0.25], [0, -0.6, -0.6], [1, -0.4, -0.2]), { cYaw: -0.22, cRoll: 0.05 });
S["kms-roll-throw"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    [-0.42 + 8, WIND_UP],
    [0, UP_THERE, "hit"],
    [3.4, UP_THERE],
    [4, LOOSE],
    [7.05, LOOSE],
  ]),
  extra: (p, o) => {
    const { q } = at(p);
    rolling(p, o);
    if (q > 3.6 && q < 7.5) flap(p, o, ease((q - 3.6) / 0.4) * (1 - ease((q - 7.1) / 0.4)));
    // (held up there, the arms bob with the knees)
    else if (q < 3.6) o.hR = [o.hR[0], o.hR[1] - 0.03 * Math.cos(TAU * p) * ease(q / 0.3), o.hR[2]];
  },
};

/** the wrists crossed at the neck, the elbows out; then the hands bloom out of it; flat; and the arms wide open */
const AT_NECK: Part = P({ hR: [-0.125, 0.015, 0.205], hL: [0.125, -0.01, 0.165], pR: [0, -0.9, 0.4], pL: [0, -0.9, 0.4], eR: [1, 0.12, 0.25], eL: [-1, 0.12, 0.25] });
const BLOOM: Part = P({ hR: [-0.075, 0.075, 0.33], hL: [0.075, 0.045, 0.285], pR: [0.15, 0.1, 1], pL: [-0.15, 0.1, 1], qR: [-0.72, 0.66, 0.15], qL: [0.72, 0.66, 0.15], eR: [1, -0.4, 0.1], eL: [-1, -0.4, 0.1] });
const LEVEL: Part = P({ hR: [-0.10, -0.045, 0.255], hL: [0.10, 0.02, 0.31], pR: [0, -1, 0], pL: [0, -1, 0], eR: [1, 0.05, 0.1], eL: [-1, 0.05, 0.1] });
const OPENED: Part = P(both(0.725, 0.0, 0.06), palms(0.7, -0.7, 0), fingers(0.5, 0.85, 0), elbows(0.1, -0.6, -1));
S["kms-cross"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    [0, P(AT_NECK, { hYaw: 0.42 }), "snap"],
    [0.7, P(AT_NECK, { hYaw: 0.42 })],
    [1, P(AT_NECK, { hYaw: -0.42 }), "snap"],
    [1.6, P(AT_NECK, { hYaw: -0.36 })],
    [2, BLOOM, "hit"],
    [2.6, BLOOM],
    [3, LEVEL, "hit"],
    [3.4, LEVEL],
    [4, OPENED, "hit"],
    [7.4, OPENED],
  ]),
  extra: (p, o) => {
    const { q } = at(p);
    rolling(p, o);
    if (q > 4) {
      const w = Math.cos(TAU * p) * ease((q - 4) / 0.3) * (1 - ease((q - 7.2) / 0.3));
      for (const h of ["hR", "hL"] as const) o[h] = [o[h][0], o[h][1] - 0.035 * w, o[h][2]];
    }
  },
};

/** 花手: by the chin, wrist round wrist, the palms turning over; four on the right, four on the left */
S["kms-open-up"] = {
  len: 8,
  groove: 0.9,
  pose: (p) => {
    const { q } = at(p);
    const s = 1 - 2 * ease((q - 3.45) / 0.6) + 2 * ease((q - 7.45) / 0.55);
    const a = TAU * p, r = 0.066;
    const o = over(BASE, P(elbows(1, -0.45, -0.1), { cYaw: 0.20 * s, hYaw: -0.12 * s, hRoll: 0.10 * s }));
    o.hR = [0.15 * s + 0.055, -0.02 + r * Math.sin(a), 0.30 + 0.6 * r * Math.cos(a)];
    o.hL = [0.15 * s - 0.055, -0.02 - r * Math.sin(a), 0.30 - 0.6 * r * Math.cos(a)];
    o.pR = [-0.4 * Math.sin(a), -Math.cos(a), 0.7];
    o.pL = [0.4 * Math.sin(a), Math.cos(a), 0.7];
    o.qR = [0.45, 0.75, 0.3];
    o.qL = [-0.45, 0.75, 0.3];
    return o;
  },
  extra: (p, o) => rolling(p, o),
};

/** 擦桌子: both hands flat, one a little over the other, pressing on a table off to one side */
const WIPE = (side: 1 | -1): Part => P(own(side, [0.44, -0.10, 0.29], [0, -1, 0.05], [1, 0.05, -0.3], [0.75, 0.05, 0.6]), own(-side as 1 | -1, [-0.21, -0.02, 0.37], [0, -1, 0.05], [1, -0.05, 0.2], [-0.75, 0.05, 0.6]), { cYaw: 0.30 * side, cPitch: 0.07, py: -0.045, cRoll: -0.09 * side, hYaw: 0.05 * side });
/** from one side to the other: down past the middle */
const PAST: Part = P({ hR: [0.05, -0.36, 0.27], hL: [-0.04, -0.33, 0.24] }, palms(0, -1, 0.2), elbows(0.9, -0.2, -0.4), { cPitch: 0.10, py: -0.05 });
const press = (p: number, o: Pose) => {
  const w = 0.5 + 0.5 * Math.cos(TAU * p);
  for (const h of ["hR", "hL"] as const) o[h] = [o[h][0], o[h][1] - 0.05 * w, o[h][2]];
};
S["kms-open-guai"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    [0, WIPE(1), "hit"],
    [3.3, WIPE(1)],
    [3.6, PAST],
    [4, WIPE(-1), "hit"],
    [7.3, WIPE(-1)],
    [7.6, PAST],
  ]),
  extra: (p, o) => {
    rolling(p, o);
    press(p, o);
  },
};

/** wiped right, left, right, left; then ta-da: the arms flung open, the hands up, twice */
const TADA: Part = P(both(0.68, 0.10, 0.12), palms(0, 0.7, 0.8), elbows(0.3, -0.9, -0.5), { hPitch: -0.08, cPitch: -0.05 });
const HANDS_UP: Part = P(both(0.40, 0.17, 0.17), palms(0, 0, 1), fingers(0.2, 1, 0.1), elbows(0.8, -0.9, -0.2));
S["kms-xiao"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    [0, WIPE(1), "hit"],
    [0.5, PAST],
    [1, WIPE(-1), "hit"],
    [1.5, PAST],
    [2, WIPE(1), "hit"],
    [2.5, PAST],
    [3, WIPE(-1), "hit"],
    [3.5, P(HANDS_UP, both(0.22, 0.02, 0.27))],
    [4, TADA, "hit"],
    [5, HANDS_UP],
    [6, TADA, "hit"],
    [7, HANDS_UP],
    [7.5, PAST],
  ]),
  extra: (p, o) => {
    rolling(p, o);
    if (at(p).q > 4.2) o.hRoll += 0.10 * Math.cos(Math.PI * p);
  },
};

// ---------- 最炫民族风: the square dance

const FISTS: Part = { hR: [0.2, -0.16, 0.24], hL: [-0.2, -0.16, 0.24], pR: [-1, 0, 0.2], pL: [1, 0, 0.2], eR: [0.6, -1, -0.2], eL: [-0.6, -1, -0.2] };
const swingTo = (side: 1 | -1): Part => P(feet(0.2), hand(side, [0.34, -0.15, 0.16], [-1, 0, 0.2], [0.6, -1, -0.2]), hand(-side as 1 | -1, [-0.04, -0.15, 0.3], [-1, 0, 0.2], [0.6, -1, -0.2]), { px: 0.06 * side, cYaw: 0.2 * side, hYaw: 0.15 * side });
S["zx-swing"] = {
  len: 4,
  groove: 0.8,
  pose: keys(BASE, 4, [
    [0, swingTo(-1), "snap"],
    [1.2, swingTo(-1)],
    [2, swingTo(1), "snap"],
    [3.2, swingTo(1)],
  ]),
};

const ARMS_UP: Part = P(both(0.16, 0.6, 0.05), palms(0, 0, 1), elbows(1, 0, -0.2), { hPitch: -0.15 });
const stepOut = (side: 1 | -1): Part => (side > 0 ? { fR: { x: 0.32 }, px: 0.08 } : { fL: { x: -0.32 }, px: -0.08 });
S["zx-raise"] = {
  len: 4,
  groove: 0.7,
  pose: keys(BASE, 4, [
    [0, P(ARMS_UP, stepOut(1)), "hit"],
    [1, FISTS, "snap"],
    [2, P(ARMS_UP, stepOut(-1)), "hit"],
    [3, FISTS, "snap"],
  ]),
};

const PUSH: Part = P(both(0.27, -0.04, 0.48), palms(0, -1, 0.2), elbows(0.9, -0.4, -0.3));
S["zx-push-walk"] = {
  len: 8,
  groove: 0.7,
  pose: keys(BASE, 8, [
    // 1-3: forward right, left, right, pushing; 4: together. 5-7: back left, right, left; 8: together
    [0, P(PUSH, { fR: { z: 0.15 }, pz: 0.07 }), "hit"],
    [1, P(FISTS, { fR: { z: 0.15 }, fL: { z: 0.3 }, pz: 0.15 })],
    [2, P(PUSH, { fR: { z: 0.45 }, fL: { z: 0.3 }, pz: 0.23 }), "hit"],
    [3, P(FISTS, { fR: { z: 0.45 }, fL: { z: 0.45 }, pz: 0.3 })],
    [4, P(PUSH, { fR: { z: 0.45 }, fL: { z: 0.3 }, pz: 0.23 }), "hit"],
    [5, P(FISTS, { fR: { z: 0.15 }, fL: { z: 0.3 }, pz: 0.15 })],
    [6, P(PUSH, { fR: { z: 0.15 }, fL: { z: 0 }, pz: 0.07 }), "hit"],
    [7, FISTS],
  ]),
};

/** the oath: a fist up by the temple, the elbow out at shoulder height, the other hand on the hip */
const oath = (side: 1 | -1): Part => P(stepOut(side), hand(side, [0.21, 0.2, 0.05], [-1, 0, 0.3], [1, 0, 0]), hand(-side as 1 | -1, [0.215, -0.4, -0.01], [-1, 0, -0.3], [1, 0, -0.25]), { hPitch: -0.12 });
S["zx-oath"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, oath(1), "hit"],
    [1, FISTS, "snap"],
    [2, oath(-1), "hit"],
    [3, FISTS, "snap"],
  ]),
};

const ARMS_SIDE: Part = P(both(0.6, -0.02, 0.06), palms(0, -0.3, 1), elbows(0.2, -1, -0.3));
const clapOver = (side: 1 | -1): Part => ({ ...clapAt(0.13 * side, 0.1, 0.25, 1.1), cRoll: -0.06 * side });
S["zx-travel-clap"] = {
  len: 8,
  groove: 0.8,
  pose: keys(BASE, 8, [
    // 1-4: step together to the left twice, a clap on 4; 5-8: a hop and a clap over each shoulder, back
    [0, P(ARMS_SIDE, { fL: { x: -0.36 }, fR: { x: 0.12 }, px: -0.1 }), "snap"],
    [1, P(ARMS_SIDE, { fL: { x: -0.36 }, fR: { x: -0.14 }, px: -0.25 }), "snap"],
    [2, P(ARMS_SIDE, { fL: { x: -0.6 }, fR: { x: -0.14 }, px: -0.37 }), "snap"],
    [3, P(CLAP, { fL: { x: -0.6 }, fR: { x: -0.38 }, px: -0.49 }), "hit"],
    [4, P(clapOver(1), { fR: { x: -0.14, lift: 0.04 }, fL: { x: -0.4 }, px: -0.3, py: 0.03 }), "hit"],
    [5, P(ARMS_SIDE, { fR: { x: -0.14 }, fL: { x: -0.34 }, px: -0.24 })],
    [6, P(clapOver(-1), { fL: { x: -0.12, lift: 0.04 }, fR: { x: 0.12 }, px: 0, py: 0.03 }), "hit"],
    [7, P(ARMS_SIDE, feet(0.12))],
  ]),
};

const CUPPED: V3 = [0, 1, 0.2];
const CUP_CHEST: Part = { hR: [0.05, -0.15, 0.26], hL: [-0.05, -0.15, 0.26], pR: CUPPED, pL: CUPPED, eR: [0.7, -0.7, -0.3], eL: [-0.7, -0.7, -0.3] };
const offer = (side: 1 | -1): Part => P({ hR: [0.16 * side + 0.05, 0.2, 0.46], hL: [0.16 * side - 0.05, 0.18, 0.46], pR: CUPPED, pL: CUPPED, eR: [0.6, -0.8, -0.2], eL: [-0.6, -0.8, -0.2], pz: 0.06, px: 0.05 * side, pitch: 0.06, cPitch: 0.08, hRoll: -0.1 * side, hYaw: 0.1 * side, hPitch: -0.1 }, side > 0 ? { fR: { x: 0.26, z: 0.24, yaw: 0.35 } } : { fL: { x: -0.26, z: 0.24, yaw: -0.35 } });
S["zx-flower"] = {
  len: 8,
  groove: 0.5,
  pose: keys(BASE, 8, [
    [0, P(CUP_CHEST, side(1))],
    [1, offer(1), "snap"],
    [2, CUP_CHEST],
    [3, CUP_CHEST],
    [4, P(CUP_CHEST, side(-1))],
    [5, offer(-1), "snap"],
    [6, CUP_CHEST],
    [7, CUP_CHEST],
  ]),
};
function side(s: 1 | -1): Part {
  return s > 0 ? { fR: { x: 0.26, z: 0.24, yaw: 0.35 }, px: 0.04, pz: 0.04 } : { fL: { x: -0.26, z: 0.24, yaw: -0.35 }, px: -0.04, pz: 0.04 };
}

const REACH: Part = P(both(0.17, -0.02, 0.56), palms(0, 1, 0.2), elbows(1, -0.3, -0.3), { cPitch: -0.04 });
const PULL: Part = P(both(0.2, -0.32, -0.06), palms(-1, 0, 0), elbows(0.6, -0.2, -1));
S["zx-reach-pull"] = {
  len: 8,
  groove: 0.6,
  pose: keys(BASE, 8, [
    [0, P(REACH, { fR: { z: 0.28 }, pz: 0.08 }), "snap"],
    [1, P(REACH, { fR: { z: 0.28 }, pz: 0.08 })],
    [2, PULL, "hit"],
    [3, PULL],
    [4, P(REACH, { fL: { z: 0.28 }, pz: 0.08 }), "snap"],
    [5, P(REACH, { fL: { z: 0.28 }, pz: 0.08 })],
    [6, PULL, "hit"],
    [7, PULL],
  ]),
};

const vUp = (s: 1 | -1): Part => P({ hR: [0.36 + 0.06 * s, 0.48, 0.1], hL: [-0.36 + 0.06 * s, 0.48, 0.1], pR: [0, 0, 1], pL: [0, 0, 1], eR: [1, 0, -0.3], eL: [-1, 0, -0.3], cRoll: -0.08 * s, roll: -0.03 * s, hPitch: -0.12 });
S["zx-wave-high"] = {
  len: 4,
  groove: 0.8,
  pose: keys(BASE, 4, [
    [0, P(vUp(1), { fR: { x: 0.34 }, px: 0.09 }), "snap"],
    [1, P(vUp(1), { fR: { x: 0.34 }, fL: { x: 0.14 }, px: 0.2 }), "snap"],
    [2, P(vUp(-1), { fR: { x: 0.14 }, fL: { x: -0.08 }, px: 0.03 }), "snap"],
    [3, P(vUp(-1), feet(0.12)), "snap"],
  ]),
  extra: (p, o) => {
    // a flick of the wrists on each count
    const flick = Math.cos(TAU * p);
    o.pR = [0.3 * flick, -0.2, 1];
    o.pL = [0.3 * flick, -0.2, 1];
  },
};

const ZX_POSE: Part = { hR: [0.12, 0.62, 0.05], pR: [-0.3, 0, 1], eR: [1, 0, -0.2], hL: [-0.17, -0.02, 0.56], pL: [0, -1, 0.2], eL: [-1, -0.2, -0.4], fR: { x: 0.12, z: 0.26, pitch: -0.5, lift: 0.02 }, fL: { x: -0.1 }, px: -0.04, hPitch: -0.12 };
S["zx-pose"] = {
  len: 8,
  groove: 0.15,
  pose: keys(BASE, 8, [
    [0, ZX_POSE, "snap"],
    [7.9, ZX_POSE],
  ]),
};

// ---------- 爱你: arms out like wings, kicking the shuttlecock, the sweet tap

const WINGS: Part = P(both(0.42, -0.33, 0.1), palms(0, -1, 0.25), elbows(1, -0.2, -0.5));
S["aini-wings"] = {
  len: 4,
  groove: 1,
  pose: keys(BASE, 4, [
    [0, P(WINGS, feet(0.15), { px: 0.04, roll: -0.03, hRoll: -0.07 })],
    [2, P(WINGS, feet(0.15), { px: -0.04, roll: 0.03, hRoll: 0.07 })],
  ]),
  extra: (p, o) => {
    const flick = 0.35 * Math.cos(TAU * p);
    o.pR = [0, -1, 0.25 + flick];
    o.pL = [0, -1, 0.25 + flick];
  },
};

/** 踢毽子: a foot comes up on the inside, in front of the other knee, sole up */
const kick = (s: 1 | -1): Part => (s > 0 ? { fR: { x: 0.01, z: 0.12, lift: 0.24, yaw: 1.15, pitch: 0.1 }, fL: { x: -0.1 }, px: -0.04 } : { fL: { x: -0.01, z: 0.12, lift: 0.24, yaw: -1.15, pitch: 0.1 }, fR: { x: 0.1 }, px: 0.04 });
S["aini-jianzi"] = {
  len: 2,
  groove: 0.7,
  pose: keys(BASE, 2, [
    [0, P(WINGS, kick(1), { hPitch: 0.08 }), "snap"],
    [0.55, P(WINGS, feet(0.12))],
    [1, P(WINGS, kick(-1), { hPitch: 0.08 }), "snap"],
    [1.55, P(WINGS, feet(0.12))],
  ]),
};

S["aini-skip-turn"] = {
  len: 8,
  groove: 0.7,
  pose: keys(BASE, 8, [
    // 1-4: a skipping turn, the left hand on the waist, the right drawing a half circle over the head
    [0, P(hand(-1, [0.215, -0.4, -0.01], [-1, 0, -0.3], [1, 0, -0.25]), { hR: [0.42, 0.1, 0.12], pR: [0, -0.3, 1], eR: [1, 0, -0.3] })],
    [2, P(hand(-1, [0.215, -0.4, -0.01], [-1, 0, -0.3], [1, 0, -0.25]), { hR: [0.1, 0.56, 0.08], pR: [-0.3, 0, 1], eR: [1, 0.2, -0.2] })],
    [3.1, P(hand(-1, [0.215, -0.4, -0.01], [-1, 0, -0.3], [1, 0, -0.25]), { hR: [-0.2, 0.42, 0.12], pR: [-0.6, 0, 1], eR: [1, 0.2, -0.2] })],
    // 5-8: both hands on the waist, a twist each count
    [4, P(AKIMBO, feet(0.14), { yaw: 0.22, cYaw: 0.08 }), "snap"],
    [5, P(AKIMBO, feet(0.14), { yaw: -0.22, cYaw: -0.08 }), "snap"],
    [6, P(AKIMBO, feet(0.14), { yaw: 0.22, cYaw: 0.08 }), "snap"],
    [7, P(AKIMBO, feet(0.14), { yaw: -0.22, cYaw: -0.08 }), "snap"],
  ]),
  extra: (p, o) => {
    const { q, f } = at(p);
    if (q >= 4) return;
    o.turn = TAU * ease(q / 4);
    // a skip on each count
    const up = Math.sin(Math.PI * f);
    const foot = Math.floor(q) % 2 === 0 ? o.fR : o.fL;
    foot.lift += 0.1 * up;
    o.py += 0.02 * up;
  },
};

/** two hands make a heart: each half of it, the fingertips and the thumbs meeting */
const HEART: Part = P(hand(1, [0.082, -0.075, 0.25], [-1, -0.1, 0.12], [0.9, -0.8, 0], [-0.12, 1, 0.16]), hand(-1, [0.082, -0.075, 0.25], [-1, -0.1, 0.12], [0.9, -0.8, 0], [-0.12, 1, 0.16]));
S["aini-heart"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, P(HEART, feet(0.13), { px: 0.04, roll: -0.04, hRoll: -0.16, cRoll: -0.05 }), "snap"],
    [1.2, P(HEART, feet(0.13), { px: 0.04, roll: -0.04, hRoll: -0.16, cRoll: -0.05 })],
    [2, P(HEART, feet(0.13), { px: -0.04, roll: 0.04, hRoll: 0.16, cRoll: 0.05 }), "snap"],
    [3.2, P(HEART, feet(0.13), { px: -0.04, roll: 0.04, hRoll: 0.16, cRoll: 0.05 })],
  ]),
};

// ---------- APT.: the apartment game's hand stack, and the moves everyone does to the chorus

S["apt-stack"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 1, [[0, P(feet(0.17), { pR: [0, -1, 0.3], pL: [0, -1, 0.3], eR: [1, -0.3, -0.2], eL: [-1, -0.3, -0.2] })]]),
  extra: (p, o) => {
    // a floor a count, the bottom fist to the top: right, left, right, left, right, left (up to the
    // chin); 7: hold, nodding; 8: both back down for the next round
    const { q } = at(p);
    const level = (k: number) => -0.3 + 0.07 * Math.max(-1, k);
    if (q >= 7) {
      const t = ease(q - 7);
      o.hR = [0.02, level(4) + (level(-1) - level(4)) * t, 0.3];
      o.hL = [-0.02, level(5) + (level(-1) - level(5)) * t, 0.3];
      return;
    }
    const n = Math.min(5, Math.floor(q));
    const t = q >= 6 ? 1 : Math.min(1, (q - Math.floor(q)) / 0.35);
    const moving = level(n - 2) + (level(n) - level(n - 2)) * ease(t);
    const still = level(n - 1);
    o.hR = [0.02, n % 2 === 0 ? moving : still, 0.3];
    o.hL = [-0.02, n % 2 === 0 ? still : moving, 0.3];
    if (q >= 6) o.hPitch += 0.12 * Math.sin(TAU * q);
  },
};

S["apt-drum"] = {
  len: 8,
  groove: 1,
  pose: keys(BASE, 8, [
    [0, P(feet(0.18), { hR: [0.13, -0.46, 0.16], hL: [-0.2, -0.3, 0.2], pR: [0, -1, 0], pL: [0, -1, 0] }), "hit"],
    [1, P(feet(0.18), { hR: [0.2, -0.3, 0.2], hL: [-0.13, -0.46, 0.16], pR: [0, -1, 0], pL: [0, -1, 0] }), "hit"],
    [2, P(feet(0.18), { hR: [0.13, -0.46, 0.16], hL: [-0.2, -0.3, 0.2], pR: [0, -1, 0], pL: [0, -1, 0] }), "hit"],
    [3, P(feet(0.18), { hR: [0.2, -0.3, 0.2], hL: [-0.13, -0.46, 0.16], pR: [0, -1, 0], pL: [0, -1, 0] }), "hit"],
    [4, P(feet(0.18), { hR: [0.13, -0.46, 0.16], hL: [-0.2, -0.3, 0.2], pR: [0, -1, 0], pL: [0, -1, 0] }), "hit"],
    [5, P(feet(0.18), { hR: [0.2, -0.3, 0.2], hL: [-0.13, -0.46, 0.16], pR: [0, -1, 0], pL: [0, -1, 0] }), "hit"],
    [6, P(feet(0.18), CLAP), "hit"],
    [7, P(feet(0.18), hand(1, [0.2, 0.5, 0.15], [0, 0, 1], [1, 0, -0.3]), hand(-1, [0.215, -0.4, -0.01], [-1, 0, -0.3], [1, 0, -0.25])), "hit"],
  ]),
};

/** one hand up, the other down, the body on a diagonal */
const upHand = (s: 1 | -1, facing: 1 | -1): Part => P(feet(0.22), hand(s, [0.2, 0.5, 0.15], [0, 0, 1], [1, 0, -0.3]), hand(-s as 1 | -1, [0.24, -0.34, 0.12], [-1, 0, 0.2], [0.6, -0.4, -0.8]), { yaw: 0.28 * facing, cPitch: -0.05 });
S["apt-rlr-clap"] = {
  len: 8,
  groove: 0.8,
  pose: keys(BASE, 8, [
    [0, upHand(1, 1), "hit"],
    [1, upHand(-1, 1), "hit"],
    [2, upHand(1, 1), "hit"],
    [3, P(CLAP, feet(0.22), { yaw: 0.28, fL: { x: -0.22, lift: 0.08 } }), "hit"],
    [4, upHand(-1, -1), "hit"],
    [5, upHand(1, -1), "hit"],
    [6, upHand(-1, -1), "hit"],
    [7, P(CLAP, feet(0.22), { yaw: -0.28, fR: { x: 0.22, lift: 0.08 } }), "hit"],
  ]),
};

const climb = (k: number): Part => {
  const r = k % 2 === 0;
  const y = -0.25 + 0.17 * k;
  return P(r ? { fR: { x: 0.3 }, fL: { x: -0.06 }, px: 0.06 } : { fL: { x: -0.3 }, fR: { x: 0.06 }, px: -0.06 }, {
    hR: [0.1, r ? y : y - 0.17, 0.3],
    hL: [-0.1, r ? y - 0.17 : y, 0.3],
    pR: [0, 0, 1],
    pL: [0, 0, 1],
    eR: [1, -0.4, -0.2],
    eL: [-1, -0.4, -0.2],
    py: -0.05,
  });
};
const WIDE_OPEN: Part = P(both(0.62, 0.12, 0.1), palms(0, 0, 1), elbows(0.3, -1, -0.3), feet(0.16), { cPitch: -0.06, hPitch: -0.1 });
S["apt-climb"] = {
  len: 8,
  groove: 0.7,
  pose: keys(BASE, 8, [
    [0, climb(0), "snap"],
    [1, climb(1), "snap"],
    [2, climb(2), "snap"],
    [3, climb(3), "snap"],
    [4, WIDE_OPEN, "snap"],
    [5, P(WIDE_OPEN, { hPitch: 0.12 })],
    [6, WIDE_OPEN],
    [7, P(WIDE_OPEN, { hPitch: 0.12 })],
  ]),
};

const EARS: Part = P(hand(1, [0.165, 0.085, 0.02], [-1, 0, -0.1], [1, -0.8, 0.1], [-0.22, 1, -0.02]), hand(-1, [0.165, 0.085, 0.02], [-1, 0, -0.1], [1, -0.8, 0.1], [-0.22, 1, -0.02]));
S["apt-headphones"] = {
  len: 8,
  groove: 0.9,
  pose: keys(BASE, 8, [
    [0, P(hand(1, [0.55, 0, 0.2], [0, 0, 1], [1, -0.4, -0.3]), { fR: { x: 0.34 }, px: 0.08 }), "snap"],
    [1, P(feet(0.12), APART)],
    [2, P(hand(-1, [0.55, 0, 0.2], [0, 0, 1], [1, -0.4, -0.3]), { fL: { x: -0.34 }, px: -0.08 }), "snap"],
    [3, P(feet(0.12), APART)],
    [4, P(feet(0.15), clapAt(0.16, -0.04, 0.28), { cYaw: 0.3 }), "hit"],
    [5, P(EARS, feet(0.15)), "snap"],
    [6, P(EARS, feet(0.15), { px: 0.03 })],
    [7, P(EARS, feet(0.15), { px: -0.03 })],
  ]),
};

export const SONG_ANIMS: Record<string, MoveAnim> = onFeet(S);
