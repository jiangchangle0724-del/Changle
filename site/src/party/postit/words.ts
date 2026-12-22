import { wordsOf, type HeadsDeck } from "../../data/postit";
import type { T } from "../../i18n";
import { shuffle } from "../../lib/random";

/**
 * What comes up, and when: no word twice in a night on this phone, whoever is up and whatever deck it
 * comes from. A word that has been on the pad waits a night before it is anywhere but the bottom of
 * the pile; a table that gets through a whole deck sees again first what it saw longest ago.
 */
const KEY = "changle.postit.seen";
export const NIGHT_MS = 14 * 3600_000;

type Seen = Record<string, number>;

function read(now: number): Seen {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Seen;
    return Object.fromEntries(Object.entries(all).filter(([, at]) => typeof at === "number" && now - at < NIGHT_MS && at <= now));
  } catch {
    return {};
  }
}

/** Shown to the room: not again tonight. */
export function markSeen(w: T, now = Date.now()) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(now), [w.zh]: now }));
  } catch {
    // private browsing, or full: words may come round again, that is all
  }
}

/** A deck, ready to be drawn from the end: new words in any order, then the ones seen longest ago. */
export function pileOf(deck: HeadsDeck, family: boolean, seen: Seen = read(Date.now())): T[] {
  const words = wordsOf(deck, family);
  const fresh = shuffle(words.filter((w) => !(w.zh in seen)));
  const old = words.filter((w) => w.zh in seen).sort((a, b) => seen[b.zh] - seen[a.zh]);
  return [...old, ...fresh];
}

/** How many of a deck's words haven't come up tonight. */
export const freshIn = (deck: HeadsDeck, family: boolean, seen: Seen = read(Date.now())) => wordsOf(deck, family).filter((w) => !(w.zh in seen)).length;
