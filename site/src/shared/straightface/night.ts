/**
 * What each player did over a game, counted from its rounds: the end of the night turns it into a
 * dictionary entry for everyone (data/straightfaceNight.ts has the wording).
 */
import type { GameState } from "./types";

export type Career = {
  /** as judge: read it right, or was fooled */
  sawThrough: number;
  misled: number;
  /** as a bluffer: fooled the judge, wore the tag, or did neither */
  fooled: number;
  caught: number;
  unheard: number;
  /** as the honest one: believed, or not */
  believed: number;
  doubted: number;
  /** pointed at (or bet on) the honest one */
  spotted: number;
};

const none = (): Career => ({ sawThrough: 0, misled: 0, fooled: 0, caught: 0, unheard: 0, believed: 0, doubted: 0, spotted: 0 });

/** By player id, for everyone still at the table. */
export function careers(state: GameState): Record<string, Career> {
  const out: Record<string, Career> = Object.fromEntries(state.players.map((p) => [p.id, none()]));
  const add = (id: string | null, k: keyof Career) => {
    if (id && out[id]) out[id][k] += 1;
  };
  for (const r of state.rounds) {
    const right = r.accusedId === r.honestId;
    add(r.judgeId, right ? "sawThrough" : "misled");
    add(r.honestId, right ? "believed" : "doubted");
    for (const id of r.speakOrder) {
      if (id === r.honestId) continue;
      if (id === r.accusedId) add(id, "fooled");
      else if (id === r.suspectId) add(id, "caught");
      else add(id, "unheard");
    }
    for (const [who, target] of Object.entries(r.bets)) if (target === r.honestId && who !== r.honestId && who !== r.judgeId) add(who, "spotted");
  }
  return out;
}

export type Trait = keyof Career | "came";
/** What is worth writing about first, for one time each (more times, more so). */
const WEIGHT: Record<keyof Career, number> = { fooled: 3, sawThrough: 2.6, doubted: 2.4, caught: 2.2, believed: 2, misled: 1.9, spotted: 1.5, unheard: 1 };

/**
 * One trait each. The most telling go first, and nobody gets one that somebody else already has while
 * another of their own is free, so a table of five reads five different entries.
 */
export function traits(c: Record<string, Career>): Record<string, Trait> {
  const all = Object.entries(c)
    .flatMap(([id, x]) => (Object.keys(WEIGHT) as (keyof Career)[]).filter((k) => x[k] > 0).map((k) => ({ id, k, w: WEIGHT[k] * (1 + 0.45 * (x[k] - 1)) })))
    .sort((a, b) => b.w - a.w);
  const out: Record<string, Trait> = {};
  const taken = new Set<Trait>();
  for (const { id, k } of all) {
    if (out[id] || taken.has(k)) continue;
    out[id] = k;
    taken.add(k);
  }
  for (const id of Object.keys(c)) out[id] ??= all.find((x) => x.id === id)?.k ?? "came";
  return out;
}
