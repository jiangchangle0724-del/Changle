import type { Mark, Spot } from "../../shared/shot/rules";
import { apart, flip, SHOT_POSES, type ShotPose } from "../../shared/shot/poses";

/**
 * Who is in a picture and who is in the pose they were given, from the points MediaPipe's pose model found (bodies.ts).
 * Only arms are judged: legs are out of the picture close up. Where it isn't sure it says so, and people look.
 */
export type Point = { x: number; y: number; /** 0 to 1 */ v: number };
/** one body's points, in the picture as it is shown (a mirror), x and y in the picture's heights */
export type Body = { points: Point[]; /** the picture's width, in its heights */ w: number };

/** mean error of the four arm bones, in degrees: right up to here, wrong from there; and one bone all wrong */
export const RIGHT = 33;
export const WRONG = 52;
const ONE_RIGHT = 68;
const ONE_WRONG = 110;
/** a point the model is this sure of */
const SEEN = 0.5;
const L = { nose: 0, sh: [11, 12], el: [13, 14], wr: [15, 16], hip: [23, 24] } as const;

/** Somebody's head and a shoulder are inside the picture. */
export function inFrame(b: Body): boolean {
  const on = (i: number) => {
    const p = b.points[i];
    return !!p && p.v >= SEEN && p.x >= 0 && p.x <= b.w && p.y >= 0 && p.y <= 1;
  };
  return on(L.nose) && (on(L.sh[0]) || on(L.sh[1]));
}
export const middle = (b: Body) => (b.points[L.sh[0]].x + b.points[L.sh[1]].x) / 2;

const wideOf = (b: Body) => Math.hypot(b.points[11].x - b.points[12].x, b.points[11].y - b.points[12].y);
/** The same people found several times over (the whole picture, then parts of it): each once, as they were seen best. */
export function apiece(found: readonly Body[]): Body[] {
  const good = (b: Body) => [0, 11, 12, 13, 14, 15, 16].reduce((a, i) => a + b.points[i].v, 0);
  const at = (b: Body, i: number) => b.points[i];
  const same = (a: Body, b: Body) => {
    const near = Math.max(0.03, wideOf(a), wideOf(b)) * 0.75;
    const y = (c: Body) => (at(c, 11).y + at(c, 12).y) / 2;
    return Math.hypot(middle(a) - middle(b), y(a) - y(b)) < near || Math.hypot(at(a, 0).x - at(b, 0).x, at(a, 0).y - at(b, 0).y) < near * 0.6;
  };
  const kept: Body[] = [];
  for (const b of [...found].sort((a, c) => good(c) - good(a))) if (good(b) > 2 && !kept.some((k) => same(k, b))) kept.push(b);
  return kept;
}

type Bone = { deg: number; ok: boolean };
/** The four arm bones as they are in the picture, the picture's left arm first. */
export function armsOf(b: Body): Bone[] {
  const [a, c] = b.points[L.sh[0]].x <= b.points[L.sh[1]].x ? [0, 1] : [1, 0];
  const wide = Math.max(0.02, Math.hypot(b.points[L.sh[0]].x - b.points[L.sh[1]].x, b.points[L.sh[0]].y - b.points[L.sh[1]].y));
  const bone = (from: Point, to: Point): Bone => ({
    deg: (Math.atan2(to.x - from.x, to.y - from.y) * 180) / Math.PI,
    // (a bone that points at the phone has no direction in the picture)
    ok: from.v >= SEEN && to.v >= SEEN && Math.hypot(to.x - from.x, to.y - from.y) > wide * 0.32,
  });
  return [a, c].flatMap((s) => [bone(b.points[L.sh[s]], b.points[L.el[s]]), bone(b.points[L.el[s]], b.points[L.wr[s]])]);
}
/** How far off a pose: the mean and the worst bone; `bones`: how many could be read. Left for right is all right. */
export function off(b: Body, pose: Pick<ShotPose, "la" | "ra">): { mean: number; worst: number; bones: number } {
  const have = armsOf(b);
  const against = (q: Pick<ShotPose, "la" | "ra">) => {
    const e = [...q.la, ...q.ra].map((d, i) => (have[i].ok ? apart(have[i].deg, d) : null)).filter((x) => x !== null);
    return { mean: e.length ? e.reduce((x, y) => x + y, 0) / e.length : 90, worst: Math.max(0, ...e), bones: e.length };
  };
  const [one, other] = [against(pose), against(flip(pose))];
  return one.mean <= other.mean ? one : other;
}
export function verdict(b: Body, pose: Pick<ShotPose, "la" | "ra">): "yes" | "no" | "maybe" {
  const o = off(b, pose);
  if (o.bones < 3) return "maybe";
  if (o.mean <= RIGHT && o.worst <= ONE_RIGHT) return "yes";
  if (o.mean >= WRONG || o.worst >= ONE_WRONG) return "no";
  return "maybe";
}

/**
 * Which body is whom: left to right, as they were lined up. With somebody missing, the way of leaving them out
 * that fits the poses best. Somebody who isn't in the squad (more bodies than people) is left out the same way.
 */
export function mark(bodies: readonly Body[], line: readonly Spot[]): Mark[] {
  const seen = bodies.filter(inFrame).sort((a, b) => middle(a) - middle(b));
  const [n, m] = [line.length, seen.length];
  const cost = line.map((s) => seen.map((b) => off(b, SHOT_POSES[s.pose]).mean));
  const pairs = Math.min(n, m);
  // best[i][j]: the least cost of the first i people and the first j bodies, matching as many as can be
  type Way = { n: number; cost: number; who: (number | null)[] };
  const best: Way[][] = Array.from({ length: n + 1 }, () => []);
  const better = (a: Way, b: Way) => (a.n !== b.n ? (a.n > b.n ? a : b) : a.cost <= b.cost ? a : b);
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      if (!i) best[i][j] = { n: 0, cost: 0, who: [] };
      else {
        const without: Way = { ...best[i - 1][j], who: [...best[i - 1][j].who, null] };
        best[i][j] = j ? better(better({ n: best[i - 1][j - 1].n + 1, cost: best[i - 1][j - 1].cost + cost[i - 1][j - 1], who: [...best[i - 1][j - 1].who, j - 1] }, without), best[i][j - 1]) : without;
      }
    }
  const way = best[n][m];
  return way.who.map((k, i) => {
    if (k === null) return { seen: false, ok: false, sure: pairs === m };
    const v = verdict(seen[k], SHOT_POSES[line[i].pose]);
    return { seen: true, ok: v !== "no", sure: v !== "maybe" };
  });
}

/* ------------------------------------------------------------------ how the phone moves */
export type Move = "ok" | "fast" | "still";
/** Quicker than this and a picture smears (degrees a second; m/s²). */
const FAST_TURN = 95;
const FAST_PUSH = 5.5;
const STILL_TURN = 7;
const STILL_PUSH = 0.35;
export const STILL_MS = 2600;
/** Feed it the motion sensor: is the phone moving too fast for a picture, or not at all? */
export function mover() {
  let turn = 0;
  let push = 0;
  let last = 0;
  let movedAt = 0;
  return {
    feed(t: number, rot: number, acc: number) {
      const k = last ? 1 - Math.exp(-(t - last) / 120) : 1;
      last = t;
      turn += (rot - turn) * k;
      push += (acc - push) * k;
      if (!movedAt || turn > STILL_TURN || push > STILL_PUSH) movedAt = t;
    },
    now(t: number): Move {
      // (no word from the sensor: nothing is known, and pictures are taken)
      if (!last || t - last > 700) return "ok";
      if (turn > FAST_TURN || push > FAST_PUSH) return "fast";
      return t - movedAt > STILL_MS ? "still" : "ok";
    },
    /** a nudge was given: wait a while before the next */
    nudged(t: number) {
      movedAt = t;
    },
  };
}
