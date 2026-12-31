// How a dance is taught to somebody who has never danced. A move at a time, the way a teacher takes a
// class through it: watch it; only the feet; only the hands; both together, slowly; then at the dance's
// own speed. After every second move, the two run into each other. Before each part everybody gets four
// beats to hear what comes and to be counted in. The moves that make up most of the dance come first in
// line for this; a move whose feet have been learned already doesn't drill them again. The room, the TV
// and the phones all work it out from here, so they agree on every beat (show.ts puts it in the lead).
import { moveById, type Move } from "./catalog";
import { STEPS } from "./steps";

/** look: watch it. feet, hands: only those. slow, full: all of it, slowly, then at the dance's speed. link: two moves run together. */
export type Part = "look" | "feet" | "hands" | "slow" | "full" | "link";

export interface LessonBeat {
  move: Move;
  part: Part;
  /** 1 to 8; counting in to the part (`ready`): 5, 6, 7, 8 */
  count: number;
  /** nobody dances yet: what comes is said, and counted in */
  ready: boolean;
  /** which of the lesson's moves it is (from 1), of how many */
  n: number;
  of: number;
  /** ms from the lesson's first beat */
  at: number;
  ms: number;
}

/** Each part's share of the dance's tempo ... */
const SHARE: Record<Part, number> = { look: 0.7, feet: 0.6, hands: 0.7, slow: 0.7, full: 1, link: 0.85 };
/** ... but no slower than this (BPM): a slow song is slow already */
const FLOOR: Record<Part, number> = { look: 72, feet: 64, hands: 72, slow: 72, full: 0, link: 80 };
export const partBpm = (part: Part, bpm: number): number => Math.min(bpm, Math.max(bpm * SHARE[part], FLOOR[part]));
/** The beats everybody gets before a part. */
export const READY_BEATS = 4;

/** Moves with words for both halves, where one of them is no work at all: drilling it apart would only take time. */
const ONE_HALF = new Set(["march", "walk-swing", "hip-bump", "skater", "twist", "floss", "sprinkler", "body-roll", "cabbage-patch", "eight-step-sway", "t-step", "running-man", "gm-arrogant", "gm-snap", "gm-turn", "waka-hips", "swim", "shopping-cart", "lawnmower"]);
/** Whether a move's feet and hands are worth learning apart. */
export function twoHalves(id: string): boolean {
  const s = STEPS[id];
  return !!s?.feet?.length && !!s.hands?.length && !ONE_HALF.has(id);
}
const stepsKey = (id: string) => (STEPS[id]?.feet ?? []).map((l) => l[2]).join("|");

/** A move that's over in a count or two and then held (a stomp, a slide, a pose): seen once, it's known. */
export function quick(id: string): boolean {
  const cue = STEPS[id]?.cue;
  if (!cue?.length) return false;
  return cue.filter((c) => c && c !== "hold").length * (8 / cue.length) <= 3;
}

/** The parts one move is taught in; `known`: the steps learned so far in this lesson. */
export function partsOf(id: string, bpm: number, known: ReadonlySet<string> = new Set(), apart = true): Part[] {
  if (quick(id)) return ["look", "full"];
  const parts: Part[] = ["look"];
  if (apart && twoHalves(id)) {
    if (!known.has(stepsKey(id))) parts.push("feet");
    parts.push("hands");
  }
  // (a song so slow that slowly is nearly its own speed: straight to that)
  if (partBpm("slow", bpm) < bpm * 0.93) parts.push("slow");
  parts.push("full");
  return parts;
}

const LINK_EVERY = 2;

interface Taught {
  id: string;
  /** its feet and hands drilled apart */
  apart: boolean;
}

function lay(moves: readonly Taught[], bpm: number, short = false): LessonBeat[] {
  const out: LessonBeat[] = [];
  let at = 0;
  const of = moves.length;
  const beats = (part: Part, n: number, list: readonly [Move, number, boolean][]) => {
    const ms = 60000 / partBpm(part, bpm);
    for (const [move, count, ready] of list) {
      out.push({ move, part, count, ready, n, of, at, ms });
      at += ms;
    }
  };
  const ready = (m: Move): [Move, number, boolean][] => Array.from({ length: READY_BEATS }, (_, k) => [m, 9 - READY_BEATS + k, true]);
  const eight = (m: Move): [Move, number, boolean][] => Array.from({ length: 8 }, (_, k) => [m, k + 1, false]);
  const known = new Set<string>();
  moves.forEach(({ id, apart }, k) => {
    const move = moveById(id)!;
    const parts = short ? shortParts(id, bpm) : partsOf(id, bpm, known, apart);
    for (const part of parts) beats(part, k + 1, [...ready(move), ...eight(move)]);
    if (parts.includes("feet")) known.add(stepsKey(id));
    if (!short && (k + 1) % LINK_EVERY === 0) {
      const first = moveById(moves[k - 1]!.id)!;
      beats("link", k + 1, [...ready(first), ...eight(first), ...eight(move)]);
    }
  });
  return out;
}
/** In a song's short turn: watched once, then danced slowly (a quick move, or a slow song's: as it goes). */
const shortParts = (id: string, bpm: number): Part[] => ["look", quick(id) || partBpm("slow", bpm) >= bpm * 0.93 ? "full" : "slow"];
/** The lesson of a song's short turn (bits.ts): these moves, in this order, nothing apart and no run-through. */
export const shortLesson = (ids: readonly string[], bpm: number): LessonBeat[] => lay(ids.map((id) => ({ id, apart: false })), bpm, true);

export const lessonMs = (l: readonly LessonBeat[]): number => (l.length ? l[l.length - 1]!.at + l[l.length - 1]!.ms : 0);

export interface LessonPlan {
  /** about as long as it may take (ms) */
  budget: number;
  /** the most moves taught */
  most: number;
  /** every one of them, whatever it takes (a practice dance): those danced least get no drill apart */
  all?: boolean;
}

/**
 * The lesson for a dance: `beats` says how many beats each of its moves has in it, in the order they come.
 * Those danced most are taught, in the dance's own order, until the time is used up.
 */
export function lessonFor(beats: ReadonlyMap<string, number>, bpm: number, plan: LessonPlan): LessonBeat[] {
  const order = [...beats.keys()].filter((id) => moveById(id));
  const most = [...order].sort((a, b) => beats.get(b)! - beats.get(a)!);
  const laid = (ids: readonly Taught[]) => lay([...ids].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), bpm);
  if (plan.all) {
    const list = most.map((id): Taught => ({ id, apart: true }));
    for (let k = list.length - 1; k >= 0 && lessonMs(laid(list)) > plan.budget; k--) list[k]!.apart = false;
    return laid(list);
  }
  let list: Taught[] = [];
  for (const id of most.slice(0, plan.most)) {
    const whole = [...list, { id, apart: true }], short = [...list, { id, apart: false }];
    if (list.length < 2 || lessonMs(laid(whole)) <= plan.budget) list = whole;
    else if (lessonMs(laid(short)) <= plan.budget) list = short;
  }
  return laid(list);
}

/** What the lesson's helpers need of a beat (a ShowBeat of the lead has them too). */
type Spot = { part?: Part; ready?: boolean; n?: number };

/** Where the part that beat `i` is in begins (its count-in's first beat). */
export function partStart(l: readonly Spot[], i: number): number {
  let k = Math.min(l.length - 1, Math.max(0, i));
  const { part, n } = l[k]!;
  while (k > 0 && l[k - 1]!.part === part && l[k - 1]!.n === n) k--;
  return k;
}

/** The parts the move that beat `i` teaches goes through, in order. */
export function partsRound(l: readonly Spot[], i: number): Part[] {
  const n = l[i]?.n;
  const out: Part[] = [];
  if (n !== undefined) for (const b of l) if (b.n === n && b.part && !out.includes(b.part)) out.push(b.part);
  return out;
}

/** Where 再来一遍 goes from beat `i`: this part again; the full speed goes back to slowly, and a move only just begun to the one before it. */
export function againAt(l: readonly Spot[], i: number): number {
  if (!l[i]?.part) return Math.max(0, i);
  let k = partStart(l, i);
  if (l[k]!.part === "look" && i - k < 6 && k > 0 && l[k - 1]!.part) k = partStart(l, k - 1);
  if (l[k]!.part === "full" && k > 0 && l[k - 1]!.part === "slow") k = partStart(l, k - 1);
  return k;
}

/** Where 会了，下一个 goes from beat `i`: the next move, or two run together; null: that was all, on with the dance. From the warm-up: to the lesson. */
export function onAt(l: readonly Spot[], i: number): number | null {
  const now = l[Math.max(0, i)];
  for (let k = Math.max(0, i) + 1; k < l.length; k++) {
    const b = l[k]!;
    if (b.ready && !l[k - 1]?.ready && (b.part === "look" || (b.part === "link" && now?.part !== "link"))) return k;
  }
  return null;
}
