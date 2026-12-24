/*
 * What 我从来没有 on one phone (PromptDecks.tsx) keeps between games: which cards this phone has
 * dealt, so a table that plays every week meets new ones first, and the cards the table wrote itself
 * (the same ideas as truth or dare's, truthRules.ts).
 */
import type { Mode, Prompt } from "../data/prompts";
import type { T } from "../i18n";
import { shuffle } from "../lib/random";
import { fitCard } from "../shared/prompts";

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
 * The order to deal `cards` in (places in the list, dealt from the end; the ones put away left out):
 * the ones this phone hasn't dealt in earlier games first. Once every card of the list has come up,
 * the phone forgets them (that list's only) and starts over.
 */
export function freshFirst(mode: Mode, cards: readonly (T & { off?: boolean })[]): number[] {
  const seen = new Set(readSeen()[mode]);
  const places = cards.map((_, i) => i).filter((i) => !cards[i].off);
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

/* ---------- 自己出题 ---------- */

/** A card the table wrote: what comes after the lead line, in whatever language they wrote it. */
export type OwnPrompt = { id: string; mode: Mode; text: string };
export const OWN_MAX = 60;
/** What friends wrote for each other isn't dealt to the family, nor the other way round: a list each. */
const ownKey = (family: boolean) => (family ? "changle.prompts.own.family.v1" : "changle.prompts.own.v1");

/** The table's own cards on this phone (kept for the next game too). */
export function readOwn(family: boolean): OwnPrompt[] {
  try {
    const list = JSON.parse(localStorage.getItem(ownKey(family)) ?? "[]") as unknown;
    if (!Array.isArray(list)) return [];
    return list
      .filter((c): c is OwnPrompt => !!c && typeof c === "object" && typeof c.id === "string" && typeof c.text === "string" && (c.mode === "never" || c.mode === "likely"))
      .slice(0, OWN_MAX);
  } catch {
    return [];
  }
}

export function writeOwn(list: readonly OwnPrompt[], family: boolean) {
  try {
    localStorage.setItem(ownKey(family), JSON.stringify(list.slice(0, OWN_MAX)));
  } catch {
    /* private mode or full: the cards last for this game only */
  }
}

/** What they typed, reading on from the lead line: without the lead line if they typed that too (`deed`: 谁干的's says 我, and so does whoever writes one). */
export const tidyOwn = (text: string, deed = false) => {
  const said = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(我(曾经|从来没有)|在座谁最有可能|谁最有可能|never have i ever|who'?s most likely to|most likely to)[\s.,…，。：:]*/i, "")
    .replace(/[。.]$/, "");
  return fitCard(deed ? said.replace(/^(我(?!们)|i(['’]ve| have)?\s+)/i, "") : said);
};

/** As a card: it has one language, so both are what they wrote. */
export const ownCard = (c: OwnPrompt): Prompt => ({ zh: c.text, en: c.text, cat: "life" });
