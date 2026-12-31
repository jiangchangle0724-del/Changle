// The famous songs' moves, on real feet. Their arms and bodies are key frames (songmoves.ts,
// partymoves.ts, newyearmoves.ts); how their feet go is written here the way a step sheet says it
// (footwork.ts), like the real steps' own (basics.ts): which foot comes down where, on which count, and
// whether it takes the weight. So the standing foot stands, a step lands on its count and not after it,
// and the lesson's footprints (stage/prints.ts) are the steps that are danced. Sides are the screen's:
// +1 is the screen's right, the players' own right.
import { facing, march, stepTouch } from "./basics";
import { Feet, L, R, standOn, type Fall, type Manner } from "./footwork";
import { TAU, ease, type MoveAnim } from "./kit";
import type { Pose } from "./pose";

interface Footed {
  /** beats before the steps come round again */
  len: number;
  falls: readonly Fall[];
  manner?: Manner;
  /** how much of the key frames' own lean stays on top of the weight's (0.4) */
  lean?: number;
  /** it ends somewhere else than it began: the next move goes on from there */
  goes?: true;
  /** which way the body faces along the count (radians, + to the screen's right); its steps are written as they lie on the floor */
  face?: (q: number) => number;
  /** the feet stay the key frames' own (a gallop, a jump, a foot tipped on its edge): the steps are only for the lesson to show */
  shown?: true;
}

/** weight from one foot to the other, both staying where they are */
const sway = (x: number, every = 1, first: 1 | -1 = 1, yaw = 0.14): Fall[] => {
  const [a, b] = first > 0 ? [R, L] : [L, R];
  return [a(0, "lean", first * x, 0, first * yaw), b(every, "lean", -first * x, 0, -first * yaw)];
};
/** a step on the spot by a body that's facing `a`: `side`'s own place, wherever that has come to lie */
const round = (at: number, side: 1 | -1, a: number, w = 0.11, does: Fall["does"] = "step"): Fall => (side > 0 ? R : L)(at, does, side * w * Math.cos(a), -side * w * Math.sin(a), a + 0.14 * side);
/** out to one side and home again, one foot then the other */
const outHome = (x: number): Fall[] => [R(0, "step", x, 0, 0.2), R(1, "step", 0.12), L(2, "step", -x, 0, -0.2), L(3, "step", -0.12)];

const QUARTER = -Math.PI / 2;
/** a quarter turn to the left over the eight counts */
const walkRound = (q: number) => QUARTER * ease((q + 0.1) / 6.4);
/** "Turn it out": the same quarter in two beats */
const turnOut = (q: number) => QUARTER * ease((q - 0.35) / 2.1);
/** turned a little to the right for four counts, to the left for four */
const flutter = (q: number) => 0.7 - 1.4 * ease((q - 3.5) / 0.55) + 1.4 * ease((q - 7.5) / 0.55);
/** all the way round to the left on count 1 */
const spin = (q: number) => (q < 1.15 ? -TAU * ease((q + 0.15) / 1.3) : 0);
/** a skipping turn, all the way round in four */
const skipRound = (q: number) => (q < 4 ? TAU * ease((q + 0.25) / 3.9) : 0);

const NOD: Manner = { bounce: 0.032, hip: 0.8 };
const LOW: Manner = { bounce: 0.03, hip: 0.4, sink: 0.02 };

export const SONG_FEET: Readonly<Record<string, Footed>> = {
  // ---------- 江南Style: R L R-hop, L R L-hop
  "horse-ride": { len: 8, shown: true, falls: [R(0, "step", 0.26, 0, 0.42), L(1, "step", -0.26, 0, -0.42), R(2, "step", 0.26, 0, 0.42), R(3, "step", 0.26, 0, 0.42), L(4, "step", -0.26, 0, -0.42), R(5, "step", 0.26, 0, 0.42), L(6, "step", -0.26, 0, -0.42), L(7, "step", -0.26, 0, -0.42)] },
  "sexy-lady": { len: 2, falls: [R(0, "step", 0.23, 0, 0.14), L(0, "touch", -0.19, 0, 0.4), L(1, "step", -0.23, 0, -0.14), R(1, "touch", 0.19, 0, -0.4)], manner: { bounce: 0.01, hip: 1.9 }, lean: 0.7 },
  "gangnam-strut": { len: 4, falls: [R(0, "step", 0.26, 0, 0.2), L(1, "touch", 0.09, 0.02), L(2, "step", -0.26, 0, -0.2), R(3, "touch", -0.09, 0.02)], manner: { bounce: 0.024, hip: 0.9 } },
  // ---------- 科目三: on every beat one ankle tips out while the other foot has the weight
  ...Object.fromEntries(["kms-guai", "kms-swing", "kms-roll-throw", "kms-cross", "kms-open-up", "kms-open-guai", "kms-xiao"].map((id): [string, Footed] => [id, { len: 2, shown: true, falls: [R(0, "touch", 0.26, 0.02, 0.95), L(1, "touch", -0.26, 0.02, -0.95)] }])),
  // ---------- 最炫民族风
  "zx-raise": { len: 4, falls: outHome(0.32), manner: NOD },
  "zx-oath": { len: 4, falls: outHome(0.32), manner: NOD },
  "zx-push-walk": {
    len: 8,
    falls: [R(0, "step", 0.10, 0.20), L(1, "step", -0.10, 0.38), R(2, "step", 0.10, 0.54), L(3, "step", -0.11, 0.54), R(4, "step", 0.10, 0.36), L(5, "step", -0.10, 0.18), R(6, "step", 0.11), L(7, "step", -0.11)],
    manner: { bounce: 0.026, hip: 0.6, turn: 0.5 },
  },
  "zx-travel-clap": {
    len: 8,
    falls: [L(0, "step", -0.32, 0, -0.2), R(1, "step", -0.11), L(2, "step", -0.48, 0, -0.2), R(3, "touch", -0.29, 0.02), R(4, "step", -0.07, 0, 0.2), L(5, "step", -0.27), R(6, "step", 0.13, 0, 0.2), L(7, "step", -0.11)],
    manner: { bounce: 0.034, hip: 0.7 },
  },
  "zx-flower": { len: 8, falls: [R(0, "step", 0.27, 0.24, 0.4), R(2, "step", 0.12), L(4, "step", -0.27, 0.24, -0.4), L(6, "step", -0.12)], manner: { bounce: 0.02, hip: 0.6 } },
  "zx-reach-pull": { len: 8, falls: [R(0, "step", 0.12, 0.30), R(2, "step", 0.12), L(4, "step", -0.12, 0.30), L(6, "step", -0.12)], manner: { bounce: 0.022, hip: 0.4, turn: 0.4 } },
  "zx-wave-high": { len: 4, falls: [R(0, "step", 0.36, 0, 0.2), L(1, "step", 0.14), L(2, "step", -0.12), R(3, "touch", 0.09, 0.02)], manner: NOD },
  // ---------- 爱你
  "aini-jianzi": { len: 2, falls: [R(0, "knee", 0.0, 0.13, 1.1, 0.30), R(0.5, "step", 0.12), L(1, "knee", 0.0, 0.13, -1.1, 0.30), L(1.5, "step", -0.12)], manner: { bounce: 0.02, up: true, hip: 0.4 } },
  "aini-skip-turn": {
    len: 8,
    face: skipRound,
    falls: [round(0, 1, 0.5), round(1, -1, 2.2), round(2, 1, 4.2), round(3, -1, TAU - 0.2), R(4, "step", 0.14), L(5, "lean", -0.12), R(6, "lean", 0.14), L(7, "lean", -0.12)],
    manner: { bounce: 0.026, hip: 0.8 },
  },
  // ---------- APT.
  "apt-climb": { len: 8, falls: [R(0, "step", 0.24, 0, 0.2), L(1, "step", -0.24, 0, -0.2), R(2, "step", 0.24, 0, 0.2), L(3, "step", -0.24, 0, -0.2), R(4, "step", 0.17), L(5, "lean", -0.24, 0, -0.2), R(6, "lean", 0.17), L(7, "lean", -0.24, 0, -0.2)], manner: { bounce: 0.024, hip: 0.9 } },
  "apt-headphones": { len: 8, falls: [R(0, "step", 0.34, 0, 0.2), R(1, "step", 0.13), L(2, "step", -0.34, 0, -0.2), L(3, "step", -0.13), R(4, "lean", 0.13), L(5, "lean", -0.13), R(6, "lean", 0.13), L(7, "lean", -0.13)], manner: { bounce: 0.026, hip: 0.8 } },
  // ---------- Cupid Shuffle: four to the right, four to the left, kick, walk it round
  "cupid-right": {
    len: 8,
    goes: true,
    falls: [R(0, "step", 0.21), L(1, "step", 0.01), R(2, "step", 0.31), L(3, "step", 0.11), R(4, "step", 0.41), L(5, "step", 0.21), R(6, "step", 0.50), L(7, "touch", 0.31, 0.02)],
    manner: { bounce: 0.03, hip: 0.9 },
  },
  "cupid-left": {
    len: 8,
    goes: true,
    falls: [L(0, "step", -0.21), R(1, "step", -0.01), L(2, "step", -0.31), R(3, "step", -0.11), L(4, "step", -0.41), R(5, "step", -0.21), L(6, "step", -0.50), R(7, "touch", -0.31, 0.02)],
    manner: { bounce: 0.03, hip: 0.9 },
  },
  "cupid-kick": { len: 4, falls: [R(0, "kick", 0.13, 0.36, 0.16, 0.24), R(1, "step", 0.11), L(2, "kick", -0.13, 0.36, -0.16, 0.24), L(3, "step", -0.11)], manner: { bounce: 0.02, up: true, hip: 0.4 } },
  "cupid-walk": { len: 8, face: walkRound, falls: Array.from({ length: 8 }, (_, k) => round(k, k % 2 ? -1 : 1, walkRound(k + 0.6))), manner: { bounce: 0.026, hip: 1.1 } },
  // ---------- Cha-Cha Slide: each from its call; then it stands and waits for the next one
  "cha-left": { len: 64, goes: true, falls: [L(0.7, "step", -0.46, 0, -0.2), R(1.7, "slide", -0.24)], manner: { bounce: 0.016, hip: 0.6 } },
  "cha-right": { len: 64, goes: true, falls: [R(0.7, "step", 0.46, 0, 0.2), L(1.7, "slide", 0.24)], manner: { bounce: 0.016, hip: 0.6 } },
  "cha-back": { len: 64, goes: true, falls: [R(0.9, "step", 0.11, -0.18), L(1.9, "step", -0.11, -0.34), R(2.9, "step", 0.11, -0.48), L(3.9, "step", -0.11, -0.48)], manner: { bounce: 0.018, hip: 0.5, turn: 0.5 } },
  "cha-stomp-r": { len: 64, shown: true, falls: [R(0.75, "stomp", 0.13)] },
  "cha-stomp-l": { len: 64, shown: true, falls: [L(0.75, "stomp", -0.13)] },
  "cha-stomp2-r": { len: 64, shown: true, falls: [R(0.75, "stomp", 0.13), R(1.75, "stomp", 0.13)] },
  "cha-stomp2-l": { len: 64, shown: true, falls: [L(0.75, "stomp", -0.13), L(1.75, "stomp", -0.13)] },
  "cha-cha": {
    len: 8,
    falls: [R(0, "step", 0.11, 0.24), L(1, "lean", -0.12), R(2, "step", 0.13), L(2.5, "step", -0.08), R(3, "step", 0.13), L(4, "step", -0.11, 0.24), R(5, "lean", 0.13), L(6, "step", -0.12), R(6.5, "step", 0.09), L(7, "step", -0.12)],
    manner: { bounce: 0.016, hip: 1.2, turn: 0.6 },
  },
  "cha-turn": { len: 64, goes: true, face: turnOut, falls: [round(0.8, -1, -0.35), round(1.4, 1, -0.95), round(2, -1, -1.45), round(2.6, 1, QUARTER)], manner: { bounce: 0.016, hip: 0.5 } },
  "cha-clap": { len: 2, falls: [R(0, "step", 0.21), L(1, "step", -0.21)], manner: NOD },
  "cha-charlie": { len: 4, falls: [R(0, "step", 0.09, 0.16), L(1, "kick", -0.08, 0.5, -0.05, 0.26), L(2, "step", -0.10, -0.05), R(3, "toe", 0.10, -0.38)], manner: { bounce: 0.026, up: true, hip: 0.4, turn: 0.4 } },
  // ---------- Y.M.C.A.
  "ymca-groove": { len: 4, falls: stepTouch, manner: { bounce: 0.034, hip: 1.0 } },
  "ymca-pump": { len: 4, falls: stepTouch, manner: { bounce: 0.03, hip: 0.9 } },
  "ymca-letters": {
    len: 8,
    falls: [R(0, "step", 0.21, 0, 0.2), L(1, "lean", -0.24), R(2, "lean", 0.21, 0, 0.2), L(3, "lean", -0.24), R(4, "step", 0.24), L(5, "touch", 0.07, 0.02), L(6, "step", -0.24), R(7, "touch", -0.07, 0.02)],
    manner: { bounce: 0.022, hip: 0.6 },
  },
  // ---------- Watch Me
  "wm-watch": { len: 8, falls: [R(0, "lean", 0.17), L(2, "lean", -0.17), R(4, "lean", 0.17), L(5, "lean", -0.17), R(6, "lean", 0.17), L(7, "lean", -0.17)], manner: { bounce: 0.034, hip: 0.6 } },
  "wm-whip": { len: 8, falls: [R(0, "lean", 0.17), L(1, "lean", -0.17), R(2, "step", 0.17, 0.24, 0.3), R(4, "step", 0.17), L(5, "lean", -0.17), R(6, "lean", 0.17), L(7, "lean", -0.17)], manner: { bounce: 0.026, hip: 0.8, turn: 0.3 } },
  "wm-whip2": { len: 8, falls: [R(0, "step", 0.17, 0.24, 0.3), R(1, "step", 0.17), R(2, "step", 0.17, 0.24, 0.3), R(4, "step", 0.17), L(5, "lean", -0.17), R(6, "lean", 0.17), L(7, "lean", -0.17)], manner: { bounce: 0.026, hip: 0.8, turn: 0.3 } },
  "wm-bop": {
    len: 8,
    falls: [R(0, "step", 0.05), L(1, "step", -0.25), R(2, "step", -0.05), L(3, "step", -0.36), R(4, "step", 0.02), L(5, "step", -0.19), R(6, "step", 0.14), L(7, "step", -0.11)],
    manner: { bounce: 0.03, up: true, hip: 0.6 },
  },
  "wm-duff": { len: 2, falls: sway(0.19), manner: { bounce: 0.036, hip: 1.5 } },
  // ---------- The Ketchup Song
  "ketchup-sway": { len: 4, falls: stepTouch, manner: { bounce: 0.022, hip: 1.4 } },
  "ketchup-head": { len: 2, falls: sway(0.16), manner: { bounce: 0.022, hip: 1.5 } },
  // ---------- Gee
  "gee-groove": { len: 4, falls: stepTouch, manner: { bounce: 0.03, hip: 1.0 } },
  "gee-crab": {
    len: 8,
    falls: [
      R(0, "step", 0.33, 0, 0.5), L(0.5, "step", -0.16, 0, -0.5), R(1, "step", 0.42, 0, 0.5), L(1.5, "step", -0.07, 0, -0.5), R(2, "step", 0.51, 0, 0.5), L(2.5, "step", 0.02, 0, -0.5), R(3, "step", 0.60, 0, 0.5), R(3.5, "lean", 0.60, 0, 0.5),
      L(4, "step", -0.07, 0, -0.5), R(4.5, "step", 0.51, 0, 0.5), L(5, "step", -0.16, 0, -0.5), R(5.5, "step", 0.42, 0, 0.5), L(6, "step", -0.25, 0, -0.5), R(6.5, "step", 0.33, 0, 0.5), L(7, "step", -0.25, 0, -0.5), R(7.5, "touch", 0.24, 0, 0.5),
    ],
    manner: LOW,
  },
  // ---------- 海草舞
  "hc-bounce": { len: 4, falls: stepTouch, manner: { bounce: 0.036, hip: 0.9 } },
  // ---------- 極楽浄土
  "gj-sway": { len: 4, falls: [R(0, "step", 0.25, 0, 0.2), L(1, "touch", 0.05, 0.02), L(2, "step", -0.25, 0, -0.2), R(3, "touch", -0.05, 0.02)], manner: { bounce: 0.02, hip: 0.9 } },
  "gj-step": { len: 8, falls: [R(0, "step", 0.15), L(1, "lean", -0.15), R(2, "knee", 0.08, 0.14, 0.1, 0.32), R(3, "step", 0.15), L(6, "knee", -0.08, 0.14, -0.1, 0.32), L(7, "step", -0.15)], manner: { bounce: 0.02, hip: 0.4 } },
  "gj-butterfly": { len: 8, face: flutter, falls: Array.from({ length: 8 }, (_, k) => round(k, k % 2 ? -1 : 1, k < 4 ? 0.7 : -0.7)), manner: { bounce: 0.022, hip: 0.8 } },
  "gj-sing": {
    len: 8,
    face: spin,
    falls: [round(0, 1, -0.9), round(0.5, -1, -Math.PI), round(1, 1, -TAU), L(1.5, "step", -0.14), R(2, "knee", 0.08, 0.14, 0.1, 0.32), R(3, "step", 0.15), L(6, "knee", -0.08, 0.14, -0.1, 0.32), L(7, "step", -0.15)],
    manner: { bounce: 0.02, hip: 0.4, turn: 0 },
  },
  "gj-dance": { len: 4, falls: [L(0, "step", -0.14), R(1, "knee", 0.08, 0.14, 0.1, 0.32), R(2, "step", 0.14), L(3, "knee", -0.08, 0.14, -0.1, 0.32)], manner: { bounce: 0.022, up: true, hip: 0.4 } },
  // ---------- 新年
  "ny-gongxi": { len: 8, falls: [R(2, "step", 0.24, 0, 0.3), L(4, "step", -0.24, 0, -0.3), R(6, "step", 0.12), L(7, "step", -0.12)], manner: { bounce: 0.016, hip: 0.6 } },
  "ny-thumbs": { len: 4, falls: stepTouch, manner: { bounce: 0.026, hip: 0.8 } },
  "ny-zhaocai": { len: 4, falls: stepTouch, manner: { bounce: 0.026, hip: 0.8 } },
  "ny-swagger": { len: 2, falls: march(0), manner: { bounce: 0.024, hip: 1.2, turn: 0.2 }, lean: 0.8 },
  "ny-ribbon": { len: 4, falls: stepTouch, manner: { bounce: 0.024, hip: 0.9 } },
  "ny-lantern": { len: 2, falls: sway(0.17), manner: { bounce: 0.028, hip: 1.5 } },
};

/** A key-framed move danced on these feet: its arms, its trunk and its face as they were, the legs, the hips and the bounce the steps' own. */
function footed(old: MoveAnim, f: Footed): MoveAnim {
  const feet = new Feet(f.len, f.falls, f.manner?.over, f.goes);
  if (f.shown) return { ...old, prints: feet };
  const lean = f.lean ?? 0.4;
  return {
    len: Math.max(old.len, f.len),
    groove: 0,
    feet,
    pose: (p) => {
      const o: Pose = old.pose(p);
      old.extra?.(p, o);
      o.px = o.pz = o.rx = o.rz = o.turn = 0;
      o.py = Math.min(0, o.py);
      o.roll *= lean;
      o.yaw *= lean;
      standOn(o, feet, p, f.manner);
      if (f.face) facing(o, f.face(p < 0 ? p : ((p % f.len) + f.len) % f.len));
      return o;
    },
  };
}

/** The songs' key frames, each on its feet. */
export function onFeet(anims: Record<string, MoveAnim>): Record<string, MoveAnim> {
  return Object.fromEntries(Object.entries(anims).map(([id, a]) => [id, SONG_FEET[id] ? footed(a, SONG_FEET[id]!) : a]));
}
