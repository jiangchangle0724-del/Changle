// Every move the coach dances, by its id: the real steps (basics.ts), six songs' own (hits.ts), the other
// songs' (songmoves.ts, partymoves.ts, newyearmoves.ts), and here the few for the arms alone that a
// warm-up, a cool-down and the chair dance use, each a loop of key frames on the beat (pose.ts). `p` is
// the beat position in the move's 8-count: 0 is count 1, 7.5 is halfway through count 8. A key at a whole
// beat is where the body is ON that count; "hit" keys land hard on it (claps, punches, arms flung up),
// "snap" ones get there early and hold.
//
// The moves are mirrored for the room (pose.ts): "step to the screen's left" is the players' left.
import type { Part as Lesson } from "../../shared/lesson";
import type { Feet } from "./footwork";
import { BASIC_ANIMS } from "./basics";
import { AKIMBO, APART, CLAP, DOWN, P, UP, add, both, elbows, feet, fingers, hand, palms, type MoveAnim } from "./kit";
import { BASE, groove, keys, over, type Pose } from "./pose";
import { PARTY_ANIMS } from "./partymoves";
import { NY_ANIMS } from "./newyearmoves";
import { SONG_ANIMS } from "./songmoves";
import { DANCE_ANIMS } from "./dances";
import { detour } from "./detours";
import { EXERCISE_ANIMS } from "./exercise";
import { HIT_ANIMS } from "./hits";
import { HUAGU_ANIMS } from "./huagu";

const A: Record<string, MoveAnim> = {};

A["side-wave"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, P(palms(0, 0, 1), elbows(1, 0, -0.3), { hR: [0.36, 0.44, 0.1], hL: [-0.06, 0.52, 0.1], cRoll: -0.14, roll: 0.05, px: -0.03, hRoll: -0.08 }), "snap"],
    [1, P(UP, palms(0, 0, 1))],
    [2, P(palms(0, 0, 1), elbows(1, 0, -0.3), { hR: [0.06, 0.52, 0.1], hL: [-0.36, 0.44, 0.1], cRoll: 0.14, roll: -0.05, px: 0.03, hRoll: 0.08 }), "snap"],
    [3, P(UP, palms(0, 0, 1))],
  ]),
};

A["handkerchief-flower"] = {
  len: 2,
  groove: 0.6,
  pose: keys(BASE, 2, [
    [0, P(palms(0, -0.3, 1), elbows(1, -0.4, -0.3), { hR: [0.46, 0.2, 0.2], hL: [-0.4, -0.2, 0.24], cYaw: 0.12, hYaw: 0.1, hankyOn: 1 })],
    [1, P(palms(0, -0.3, 1), elbows(1, -0.4, -0.3), { hR: [0.4, -0.2, 0.24], hL: [-0.46, 0.2, 0.2], cYaw: -0.12, hYaw: -0.1, hankyOn: 1 })],
  ]),
  extra: (p, o) => {
    const a = 2 * Math.PI * p;
    o.hanky = a * 1.5;
    o.hR = add(o.hR, 0.045 * Math.cos(a), 0.045 * Math.sin(a), 0);
    o.hL = add(o.hL, -0.045 * Math.cos(a), 0.045 * Math.sin(a), 0);
  },
};

A["shoulder-roll"] = {
  len: 2,
  groove: 0.35,
  pose: keys(BASE, 2, [
    [0, P(DOWN, { hRoll: 0.04 })],
    [1, P(DOWN, { hRoll: -0.04 })],
  ]),
  extra: (p, o) => {
    // backwards: forward, up, back, down, once every two beats
    const a = Math.PI * p;
    const up = 0.05 * Math.sin(a);
    const fwd = 0.05 * Math.cos(a);
    o.sR = [up, fwd];
    o.sL = [up, fwd];
  },
};

A["open-arms"] = {
  len: 2,
  groove: 0.6,
  pose: keys(BASE, 2, [
    [0, P(both(0.7, 0.02, -0.04), palms(0, 0, 1), elbows(0, -1, -0.4), { cPitch: -0.09, hPitch: -0.09 }), "hit"],
    [1, P(both(0.1, -0.02, 0.3), palms(0, -1, 0.2), elbows(1, 0.15, 0))],
  ]),
};

/** The count-in and the metronome: a clap on every beat. */
const CLAPPING: MoveAnim = {
  len: 1,
  groove: 1,
  pose: keys(BASE, 1, [
    [0, CLAP, "hit"],
    [0.5, APART],
  ]),
};

/** The results: arms up, cheering. */
const CHEER: MoveAnim = {
  len: 2,
  groove: 1,
  pose: keys(BASE, 2, [
    [0, P(UP, palms(0, 0, 1), { hR: [0.3, 0.52, 0.1], hL: [-0.24, 0.5, 0.12], cRoll: 0.06, py: 0.01 }), "snap"],
    [1, P(UP, palms(0, 0, 1), { hR: [0.24, 0.5, 0.12], hL: [-0.3, 0.52, 0.1], cRoll: -0.06, py: 0.01 }), "snap"],
  ]),
};

export const moveAnim = (id: string): MoveAnim | null => DANCE_ANIMS[id] ?? BASIC_ANIMS[id] ?? A[id] ?? HIT_ANIMS[id] ?? SONG_ANIMS[id] ?? PARTY_ANIMS[id] ?? NY_ANIMS[id] ?? EXERCISE_ANIMS[id] ?? HUAGU_ANIMS[id] ?? null;
/** The library's moves the coach dances (the songs' are in songmoves.ts). */
export const animatedMoves = () => [...new Set([...Object.keys(BASIC_ANIMS), ...Object.keys(A), ...Object.keys(HIT_ANIMS)])];
export type { MoveAnim } from "./kit";
/** A move's steps, when it has any to show: written as steps, or key frames with steps to show (kit.ts prints). */
export const sheetOf = (id: string): Feet | undefined => {
  const a = moveAnim(id);
  return a?.feet ?? a?.prints;
};
/** Which foot comes down on each of the eight counts: 1 the right one, -1 the left, 0 neither (or both at once). */
export function footOn(id: string): (1 | -1 | 0)[] {
  const F = sheetOf(id);
  return Array.from({ length: 8 }, (_, k) => {
    const on = (F?.list ?? []).filter((f) => f.at >= (k % F!.len) - 0.01 && f.at < (k % F!.len) + 0.3);
    const feet = new Set(on.map((f) => f.foot));
    return feet.size === 1 ? on[0]!.foot : 0;
  });
}

/** In the lobby: one hand on the hip, the other pointing people to the code beside the coach. */
const INVITE: MoveAnim = {
  len: 2,
  groove: 0.9,
  pose: keys(BASE, 2, [
    [0, P({ hL: [-0.235, -0.40, 0.06], eL: [-1, -0.1, -0.35], pL: [0.4, 0, -1], hR: [0.60, 0.02, 0.20], pR: [0, -0.4, 1], eR: [0.5, -1, -0.2], px: 0.035, roll: -0.05, cRoll: -0.05, cYaw: 0.12, hYaw: 0.20, hRoll: -0.10 }), "hit"],
    [1, P({ hL: [-0.235, -0.40, 0.06], eL: [-1, -0.1, -0.35], pL: [0.4, 0, -1], hR: [0.45, -0.06, 0.25], pR: [0, -0.4, 1], eR: [0.5, -1, -0.2], px: 0.015, roll: -0.02, cRoll: -0.02, cYaw: 0.05, hYaw: 0.05, hRoll: 0.05 })],
  ]),
};

// ---------- the lesson: the four beats before each part, and a move's feet or hands alone

/** "watch me": two fingers at your own eyes, then out at everyone */
const EYES_ON_ME: MoveAnim = {
  len: 4,
  groove: 0.7,
  pose: keys(BASE, 4, [
    [0, P(AKIMBO, hand(1, [0.075, -0.015, 0.275], [-0.15, 0, -1], [0.8, -0.8, 0], [-0.16, 0.95, -0.2]), feet(0.12), { hPitch: 0.04 }), "snap"],
    [1.5, P(AKIMBO, hand(1, [0.075, -0.015, 0.275], [-0.15, 0, -1], [0.8, -0.8, 0], [-0.16, 0.95, -0.2]), feet(0.12), { hPitch: 0.04 })],
    [2, P(AKIMBO, hand(1, [0.24, 0.02, 0.5], [-0.35, -1, 0], [0.6, -1, -0.2], [0.02, 0.1, 1]), feet(0.12), { hYaw: 0.05 }), "snap"],
    [3.4, P(AKIMBO, hand(1, [0.24, 0.02, 0.5], [-0.35, -1, 0], [0.6, -1, -0.2], [0.02, 0.1, 1]), feet(0.12), { hYaw: 0.05 })],
  ]),
};
/** "only the feet": hands on the hips, looking down at a tapping toe */
const FEET_READY: MoveAnim = {
  len: 4,
  groove: 0.5,
  pose: keys(BASE, 4, [[0, P(AKIMBO, feet(0.12), { hPitch: 0.2, cPitch: 0.05, px: -0.03 })]]),
  extra: (p, o) => {
    const f = p - Math.floor(p);
    const up = Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 0.3) / 0.7)));
    o.fR = { ...o.fR, z: 0.05, lift: 0.03 * up, pitch: 0.42 * up };
  },
};
/** "only the hands": both up and shaken loose */
const HANDS_READY: MoveAnim = {
  len: 4,
  groove: 0.7,
  pose: keys(BASE, 4, [[0, P(both(0.27, 0.02, 0.26), palms(0, 0.05, 1), fingers(0.1, 1, 0.1), elbows(0.7, -1, -0.2), feet(0.13))]]),
  extra: (p, o) => {
    const w = Math.sin(4 * Math.PI * p);
    o.pR = [0.55 * w, 0.05, 1];
    o.pL = [0.55 * w, 0.05, 1];
    o.hR = add(o.hR, 0.012 * w, 0.02 * Math.cos(2 * Math.PI * p), 0);
    o.hL = add(o.hL, 0.012 * w, 0.02 * Math.cos(2 * Math.PI * p), 0);
  },
};
const READY: Record<Lesson, MoveAnim> = { look: EYES_ON_ME, feet: FEET_READY, hands: HANDS_READY, slow: CLAPPING, full: CLAPPING, link: CLAPPING };

const HIPS = over(BASE, AKIMBO);
/** A move's feet alone: the hands stay on the hips, the head looks where the feet go. */
function feetOnly(o: Pose): Pose {
  for (const k of ["hR", "hL", "pR", "pL", "eR", "eL", "qR", "qL", "sR", "sL"] as const) o[k] = [...HIPS[k]] as never;
  o.cYaw *= 0.5;
  o.cRoll *= 0.6;
  o.cPitch *= 0.4;
  o.hYaw *= 0.3;
  o.hRoll *= 0.4;
  o.hPitch = o.hPitch * 0.4 + 0.12;
  o.hankyOn = 0;
  return o;
}
/** A move's hands alone: the feet stand, the knees keep the beat. */
function handsOnly(o: Pose, p: number): Pose {
  o.fR = { ...BASE.fR, x: 0.13 };
  o.fL = { ...BASE.fL, x: -0.13 };
  o.px = o.pz = o.rx = o.rz = o.turn = o.yaw = o.roll = 0;
  o.pitch *= 0.5;
  o.py = 0;
  return groove(o, p - Math.floor(p), 0.7);
}

/** `only`: the move's feet or its hands alone (the lesson); ready: the beats before a part of it */
export type Doing = { kind: "move"; id: string; only?: "feet" | "hands" } | { kind: "ready"; part: Lesson } | { kind: "clap" } | { kind: "cheer" } | { kind: "invite" } | { kind: "idle" };
/** The steps a doing is danced on, when its move is written as steps and its feet are danced. */
export const feetOf = (d: Doing) => (d.kind === "move" && d.only !== "hands" ? moveAnim(d.id)?.feet : undefined);

/**
 * The coach's pose: dancing `doing` at beat position `p` (in its 8-count; `frac` how far through the
 * beat), or standing by (idle: `secs` is the page's clock).
 */
export function poseOf(doing: Doing, p: number, secs: number): Pose {
  if (doing.kind === "idle") return idle(secs);
  const anim = doing.kind === "move" ? (moveAnim(doing.id) ?? CLAPPING) : doing.kind === "ready" ? READY[doing.part] : doing.kind === "cheer" ? CHEER : doing.kind === "invite" ? INVITE : CLAPPING;
  const o = anim.pose(p);
  anim.extra?.(p, o);
  if (doing.kind === "move") detour(doing.id, p, o, anim.len);
  if (doing.kind === "move" && doing.only === "hands") return handsOnly(o, p);
  groove(o, p - Math.floor(p), anim.groove);
  return doing.kind === "move" && doing.only === "feet" ? feetOnly(o) : o;
}

/** Standing by: breathing, a little sway, a wave now and then. */
function idle(secs: number): Pose {
  const o = over(BASE, {});
  const s = Math.sin((2 * Math.PI * secs) / 4);
  o.py = -0.006 + 0.006 * s;
  o.cPitch = -0.01 * s;
  o.roll = 0.015 * Math.sin((2 * Math.PI * secs) / 7);
  o.hYaw = 0.12 * Math.sin((2 * Math.PI * secs) / 9);
  // every 8 s, a two-second wave with the screen-right hand
  const w = secs % 8;
  if (w < 2) {
    const up = Math.sin((Math.PI * w) / 2);
    const wag = Math.sin(2 * Math.PI * w * 1.6) * up;
    o.hR = [0.23 + 0.2 * up + 0.06 * wag, -0.5 + 0.95 * up, 0.06 + 0.08 * up];
    o.pR = [-0.3, 0, 1];
    o.eR = [1, -0.6 * (1 - up), -0.4];
    o.hRoll = -0.06 * up;
  }
  return o;
}
