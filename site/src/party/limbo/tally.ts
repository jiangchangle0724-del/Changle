import { useRef } from "react";
import { blindError } from "../../shared/engine/games/limbo";
import type { LimboView } from "../../shared/protocol";

/**
 * How everyone did in a game of 林波舞: the deepest bar each of them got under, who went out when, and
 * (one phone) the record it remembers. The record stays on the phone (a name, an angle, a
 * day); nothing here is sent anywhere.
 */

/** One player's game so far: the deepest bar they got under (degrees, 0 for none), how many bars, the deepest they leaned, blind lean's misses added up, and how and at which bar they went out. */
export type Score = { deg: number; bars: number; lean: number; off?: { sum: number; n: number }; out?: { level: number; how: "miss" | "fall" } };
export type Scores = Record<string, Score>;

const none = (): Score => ({ deg: 0, bars: 0, lean: 0 });

export function under(s: Scores, id: string, deg: number, lean: number): Scores {
  const was = s[id] ?? none();
  return { ...s, [id]: { ...was, deg: Math.max(was.deg, deg), bars: was.bars + 1, lean: Math.max(was.lean, lean) } };
}
export function leaned(s: Scores, id: string, lean: number): Scores {
  const was = s[id] ?? none();
  return { ...s, [id]: { ...was, lean: Math.max(was.lean, lean) } };
}
export function missedBy(s: Scores, id: string, off: number): Scores {
  const was = s[id] ?? none();
  return { ...s, [id]: { ...was, off: { sum: (was.off?.sum ?? 0) + off, n: (was.off?.n ?? 0) + 1 } } };
}
export function outAt(s: Scores, ids: string[], level: number, fell: string[]): Scores {
  const next = { ...s };
  for (const id of ids) next[id] = { ...(next[id] ?? none()), out: { level, how: fell.includes(id) ? "fall" : "miss" } };
  return next;
}

export type Standing = { id: string; place: number; score: Score; title: [zh: string, en: string] };

/** Everyone in order: the champion, then whoever stayed in longest, then the deepest bar. Each gets a title. */
export function standings(ids: string[], scores: Scores, winner: string | null, blind: boolean): Standing[] {
  const of = (id: string) => scores[id] ?? none();
  const last = (id: string) => (id === winner ? Infinity : (of(id).out?.level ?? of(id).bars));
  const avg = (id: string) => (of(id).off ? of(id).off!.sum / of(id).off!.n : 90);
  const order = [...ids].sort((a, b) => last(b) - last(a) || (blind ? avg(a) - avg(b) : of(b).deg - of(a).deg || of(b).lean - of(a).lean));
  // (the deepest anyone but the champion leaned, if it was anything to speak of)
  const bendy = order.filter((id) => id !== winner && of(id).lean >= 30).sort((a, b) => of(b).lean - of(a).lean)[0];
  let place = 0;
  // (each title goes to one person: the first in the order it fits)
  const given = new Set<string>();
  const give = (zh: string, en: string, fits: boolean): [string, string] | null => (fits && !given.has(zh) ? (given.add(zh), [zh, en]) : null);
  return order.map((id, i) => {
    const s = of(id);
    const before = i ? order[i - 1] : null;
    if (before === null || last(before) !== last(id)) place = i + 1;
    const title: [string, string] =
      (blind ? give("手感之王", "Perfect feel", id === winner) : give("林波之王", "Limbo champion", id === winner)) ??
      give("就差一点", "So close", i === 1 && order.length > 2) ??
      give("水花最大", "Biggest splash", s.out?.how === "fall") ??
      give("腰最软", "Bendiest", id === bendy && !blind) ??
      give("热身而已", "Just warming up", (s.out?.level ?? 0) === 0) ??
      ["下次再来", "Next time"];
    return { id, place, score: s, title };
  });
}

/** Out this early (at the first, second or third bar), with at least this many more bars played without them: a long sit. */
const EARLY = 2;
const SAT = 2;
/** Whoever a bar two notches higher would have kept in: out at one of the first bars, and then the game went on (`last`: the bar it ended at). */
export const outEarly = (ids: string[], scores: Scores, last: number) =>
  ids.filter((id) => {
    const out = scores[id]?.out;
    return !!out && out.level <= EARLY && last - out.level >= SAT;
  });

/**
 * Online each phone keeps the same tally for itself, from what it sees of the room (a phone that
 * joined halfway has seen half of it: the order still comes from who went out when). `angle` is the
 * bar being played: once it's settled the view is already at the next one; and `own` each one's angle at it.
 */
export function useNetTally(v: LimboView, angle: number, blind: boolean, own: (id: string) => number): Scores {
  const kept = useRef<{ scores: Scores; seen: Set<string> }>({ scores: {}, seen: new Set() });
  const k = kept.current;
  if (v.phase === "ready") {
    if (k.seen.size) kept.current = { scores: {}, seen: new Set() };
    return kept.current.scores;
  }
  const once = (key: string, count: () => Scores) => {
    if (k.seen.has(key)) return;
    k.seen.add(key);
    k.scores = count();
  };
  if (blind) for (const [id, lock] of Object.entries(v.locks)) once(`lock${v.musicAt}-${v.angle}-${id}`, () => missedBy(k.scores, id, blindError(lock, v.angle)));
  else {
    for (const id of v.passed) once(`under${angle}-${id}`, () => under(k.scores, id, own(id), v.best[id] ?? own(id)));
    for (const id of v.failed) once(`miss${angle}-${id}`, () => leaned(k.scores, id, v.best[id] ?? 0));
  }
  // (the ones out so far, in the order they went: whoever is there already the first time this phone looks went before)
  const fresh = v.out.filter((id) => !k.seen.has(`out${id}`));
  if (fresh.length) {
    const level = v.phase === "result" ? v.level - 1 : v.level;
    for (const id of fresh) k.seen.add(`out${id}`);
    k.scores = outAt(k.scores, fresh, Math.max(0, level), v.fell ?? []);
  }
  return k.scores;
}

export type Best = { deg: number; name: string; at: number };
const KEY = "changle.limbo.best.v1";

export function bestHere(): Best | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Best | null;
    return v && typeof v.deg === "number" && v.deg > 0 && typeof v.name === "string" ? { deg: v.deg, name: v.name, at: Number(v.at) || 0 } : null;
  } catch {
    return null;
  }
}
/** Keep it if it beats what's there (the first one counts too): true when it does. */
export function keepBest(deg: number, name: string, at: number): boolean {
  const was = bestHere();
  if (deg <= 0 || (was && was.deg >= deg)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ deg, name, at }));
  } catch {
    // (private browsing: said, not kept)
  }
  return true;
}
