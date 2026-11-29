/*
 * 我从来没有 on one phone (PromptDecks.tsx): which cards this phone has dealt, so a table that
 * plays every week meets new ones first (the same idea as truth or dare's, truthRules.ts).
 */
import type { Mode } from "../data/prompts";
import type { T } from "../i18n";
import { shuffle } from "../lib/random";

const SEEN_KEY = "changle.prompts.seen.v1";
type Seen = Record<Mode, string[]>;

function readSeen(): Seen {
  try {
    const s = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Partial<Seen>;
    const list = (m: Mode) => (Array.isArray(s[m]) ? (s[m] as string[]).filter((x) => typeof x === "string") : []);
    return { never: list("never"), likely: list("likely") };
  } catch {
    return { never: [], likely: [] };
  }
}

function writeSeen(seen: Seen) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* nothing kept: the next game shuffles all of them again */
  }
}

/** A card this phone has dealt: the next games deal the others first. */
export function markSeen(mode: Mode, card: T) {
  const seen = readSeen();
  if (seen[mode].includes(card.zh)) return;
  seen[mode].push(card.zh);
  writeSeen(seen);
}

/**
 * The order to deal `cards` in, for `Deck.restore` (places in the list; it deals from the end): the
 * ones this phone hasn't dealt in earlier games first. Once every card of the list has come up, the
 * phone forgets them (that list's only) and starts over.
 */
export function freshFirst(mode: Mode, cards: readonly T[]): number[] {
  const seen = new Set(readSeen()[mode]);
  const places = cards.map((_, i) => i);
  const fresh = places.filter((i) => !seen.has(cards[i].zh));
  if (!fresh.length) {
    const all = readSeen();
    const mine = new Set(cards.map((c) => c.zh));
    all[mode] = all[mode].filter((zh) => !mine.has(zh));
    writeSeen(all);
    return shuffle(places);
  }
  return [...shuffle(places.filter((i) => seen.has(cards[i].zh))), ...shuffle(fresh)];
}
