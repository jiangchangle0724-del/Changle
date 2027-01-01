// How a song's own dance is written when it's danced as its video dances it (coach/dances/): positions by the
// count they're hit on, stopped there, and left again just in time for the next one, over feet that step. At 132
// to 149 beats a minute a hand has a quarter of a second: it goes late and fast and stops dead. Spread over the
// whole beat instead, the same positions look like wading (Steve, 2026-12-31: "动作有一点偏慢").
import { facing } from "./basics";
import { Feet, L, R, mirrored, standOn, type Fall, type Manner } from "./footwork";
import type { MoveAnim } from "./kit";
import { BASE, flipped, keys, type Ease, type Part, type Pose } from "./pose";

/** A position: the count it's there on (1 to 8.5: the "and" of 8), how many beats it takes to get there, and by way of what. */
export type Hit = [count: number, to: Part, takes?: number, via?: Part];

export interface More {
  /** beats before it comes round again (8) */
  len?: number;
  /** how many beats a position takes to get to, if it doesn't say (0.46) */
  quick?: number;
  /** what else moves: shimmies, rolls, a hop */
  extra?: (p: number, o: Pose) => void;
  /** which way the body faces (radians, + to the screen's right); the feet are written as they lie on the floor */
  face?: (p: number) => number;
  /** once it stands on its feet: a leg in the air */
  legs?: (p: number, o: Pose) => void;
  /** the feet are its own (`legs`: a gallop, a jump): the steps are for the lesson's footprints only */
  shown?: true;
}

/** The positions as key frames. */
export function hits(list: readonly Hit[], len = 8, quick = 0.46): (p: number) => Pose {
  const ks: [number, Part, Ease?][] = [];
  list.forEach(([count, to, takes = quick, via], i) => {
    const at = count - 1;
    const [c, , t = quick] = list[(i + 1) % list.length]!;
    const off = c - 1 - t + (i + 1 < list.length ? 0 : len);
    if (via) ks.push([(at - takes * 0.52 + len) % len, via, "smooth"]);
    ks.push([at, to, "hit"]);
    if (off > at + 0.04) ks.push([off % len, to]);
  });
  return keys(BASE, len, ks, true);
}

/** A dance's moves by their ids, and the way to write one into it (`both`: `…-r` too, the same to the other side). */
export function routine() {
  const D: Record<string, MoveAnim> = {};
  const move = (id: string, falls: readonly Fall[], manner: Manner, arms: readonly Hit[] | ((p: number) => Pose), more: More = {}, both = false) => {
    const len = more.len ?? 8;
    const feet = new Feet(len, falls, manner.over);
    const at = typeof arms === "function" ? arms : hits(arms, len, more.quick);
    const one: MoveAnim = {
      len: 8,
      groove: 0,
      ...(more.shown ? { prints: feet } : { feet }),
      pose: (p) => {
        const o = at(p);
        more.extra?.(p, o);
        if (!more.shown) standOn(o, feet, p, manner);
        more.legs?.(p, o);
        if (more.face) facing(o, more.face(p));
        return o;
      },
    };
    D[id] = one;
    if (both) {
      const other = new Feet(len, mirrored(falls), manner.over);
      D[`${id}-r`] = { ...one, ...(more.shown ? { prints: other } : { feet: other }), pose: (p) => flipped(one.pose(p)) };
    }
  };
  return { D, move };
}

/** the weight from foot to foot, a beat each, right first, the feet staying where they are */
export const rock = (x: number, yaw = 0.25, len = 8): Fall[] => Array.from({ length: len }, (_, i) => (i % 2 ? L(i, "lean", -x, 0, -yaw) : R(i, "lean", x, 0, yaw)));
export const wrap = (p: number, len = 8) => ((p % len) + len) % len;
/** 0 to 1 between a and b, softly */
export const from = (q: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (q - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** on from beat a to beat b, softly at both ends (`soft` beats) */
export const during = (q: number, a: number, b: number, soft = 0.2) => from(q, a - soft, a) * (1 - from(q, b - soft, b));
/** there and back once a beat: 1 on the beat, 0 half way between two */
export const pulse = (p: number, sharp = 1) => (0.5 + 0.5 * Math.cos(2 * Math.PI * p)) ** sharp;
/** a hit on the beat that dies away before the next */
export const thump = (p: number) => Math.exp(-wrap(p, 1) / 0.28);
