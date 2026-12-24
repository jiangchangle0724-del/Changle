import { PUNCH_FINAL, PUNCH_NAMED, PUNCH_PROMPTS, type Pack } from "../../data/punchline";

/*
 * One phone's own choices for the game, and the prompts it has already asked (so a table that plays
 * again next week doesn't get the same ones). Both stay on this phone.
 */

export type Choices = {
  /** nobody writes: two at a time say it out loud */
  say: boolean;
  /** what the prompts are about; none picked: all of them */
  packs: Pack[];
  /** some are about somebody at the table */
  named: boolean;
  /** the host reads everything out */
  voice: boolean;
  /** two rounds or three (null: by how many are writing) */
  rounds: 2 | 3 | null;
  /** the other language under the answers */
  gloss: boolean;
};
type Kept = Choices & { seen: { prompts: number[]; named: number[]; finals: number[] } };

const KEY = "changle:punchline";
const FRESH: Kept = { say: false, packs: [], named: true, voice: true, rounds: null, gloss: true, seen: { prompts: [], named: [], finals: [] } };

export function readKept(): Kept {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    const list = (x: unknown, size: number) => (Array.isArray(x) ? x.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < size) : []);
    return {
      say: raw?.say === true,
      packs: Array.isArray(raw?.packs) ? raw.packs.filter((p) => PUNCH_PROMPTS.some((c) => c.in === p)) : [],
      named: raw?.named !== false,
      voice: raw?.voice !== false,
      rounds: raw?.rounds === 2 || raw?.rounds === 3 ? raw.rounds : null,
      gloss: raw?.gloss !== false,
      seen: { prompts: list(raw?.seen?.prompts, PUNCH_PROMPTS.length), named: list(raw?.seen?.named, PUNCH_NAMED.length), finals: list(raw?.seen?.finals, PUNCH_FINAL.length) },
    };
  } catch {
    // (nothing kept, or a browser that keeps nothing)
    return structuredClone(FRESH);
  }
}

export function writeKept(k: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch {
    /* it plays all the same */
  }
}

/** A card from `pool` this phone hasn't had: once they have all been, the ones longest ago come back first. */
export function pickCard(pool: number[], seen: number[]): number {
  let fresh = pool.filter((i) => !seen.includes(i));
  if (!fresh.length) {
    const had = seen.filter((i) => pool.includes(i));
    const back = new Set(had.slice(0, Math.ceil(had.length / 2)));
    seen.splice(0, seen.length, ...seen.filter((i) => !back.has(i)));
    fresh = pool.filter((i) => !seen.includes(i));
  }
  const card = fresh[Math.floor(Math.random() * fresh.length)];
  seen.push(card);
  return card;
}

/** The prompts a table chose, as places in the list. */
export const poolOf = (packs: Pack[]) => PUNCH_PROMPTS.flatMap((p, i) => (!packs.length || packs.includes(p.in) ? [i] : []));
