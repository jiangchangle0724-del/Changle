import { DECK_KIND, QUESTION, suggest, type Answer, type Question } from "../../data/postitQuestions";
import type { T } from "../../i18n";

/**
 * 面对面: two people face to face, each with a word on their forehead that only the other one has seen.
 * They ask by turns, questions that yes or no answers, and whoever says their own word first wins. The
 * phone lies between them (Board.tsx); whoever is asked taps the answer. Nothing here knows about the
 * screen: what is so far goes in, what is next comes out (tests/postit.test.ts).
 */
export type Side = 0 | 1;
export const other = (s: Side): Side => (s ? 0 : 1);

/** An answer they got: yes or no, and to which card. (A question of their own is only said out loud.) */
export type Said = { yes: boolean; q?: string };
/** peek: they look at each other's word, one after the other. won: said it, and takes the note off. over: both notes turned round. final: which side it is. */
export type Step = "peek" | "board" | "won" | "over" | "final";

export type Duel = {
  /** which pair is up, from 0 */
  round: number;
  /** what is on each of the two foreheads */
  words: [T, T];
  step: Step;
  /** whose turn it is to look at the other's word */
  looks: Side;
  /** looking once more, in the middle of it */
  again: boolean;
  asks: Side;
  /** the question card they pushed across the table */
  card: string | null;
  said: [Said[], Said[]];
  /** the cards each has put aside */
  aside: [string[], string[]];
  /** how much of the words is given away (HINTS at most) */
  hints: number;
  won: Side | null;
  wins: [number, number];
};

export const HINTS = 2;

/** The next two up. Whoever started last time starts second. */
export function facing(words: [T, T], round = 0, wins: [number, number] = [0, 0]): Duel {
  return { round, words, step: "peek", looks: 0, again: false, asks: (round % 2) as Side, card: null, said: [[], []], aside: [[], []], hints: 0, won: null, wins };
}

const at = <V>(pair: [V, V], s: Side, v: V): [V, V] => (s ? [pair[0], v] : [v, pair[1]]);

/** They have seen it: the other one looks, or on it goes. */
export function looked(d: Duel): Duel {
  if (d.step !== "peek") return d;
  if (d.again || d.looks === 1) return { ...d, step: "board", again: false };
  return { ...d, looks: 1 };
}
/** Forgotten: `s` looks once more. */
export const lookAgain = (d: Duel, s: Side): Duel => (d.step === "board" ? { ...d, step: "peek", looks: s, again: true } : d);

/** What a side has found out from cards. */
const known = (said: Said[]) => Object.fromEntries(said.flatMap((x) => (x.q ? [[x.q, (x.yes ? "yes" : "no") as Answer]] : [])));
/** A question for a side that can't think of one: the deck says what kind of thing it is (both have been told that), and what they have found out leads on from there. */
export function offer(d: Duel, s: Side, deck: string): Question | undefined {
  const kind = DECK_KIND[deck];
  const some = suggest({ ...(kind && { [kind]: "yes" }), ...known(d.said[s]) }, [...d.aside[s], ...d.said[s].flatMap((x) => x.q ?? [])], deck, 4);
  // (not the same one to begin with every time)
  return some[(d.round + s) % Math.min(3, some.length || 1)];
}
/** Not that one. */
export const setAside = (d: Duel, q: string): Duel => ({ ...d, aside: at(d.aside, d.asks, [...d.aside[d.asks], q]) });
/** That one: over to the other side with it. */
export const push = (d: Duel, q: string): Duel => (d.step === "board" && !d.card && QUESTION.has(q) ? { ...d, card: q } : d);

/** Yes, or no; and now the other one asks. */
export function answered(d: Duel, yes: boolean): Duel {
  if (d.step !== "board") return d;
  const s = d.asks;
  return { ...d, said: at(d.said, s, [...d.said[s], d.card ? { yes, q: d.card } : { yes }]), card: null, asks: other(s) };
}
/** That wasn't what was said: the last answer a side got, the other way round. */
export function mended(d: Duel, s: Side): Duel {
  const said = d.said[s];
  const last = said[said.length - 1];
  return last ? { ...d, said: at(d.said, s, [...said.slice(0, -1), { ...last, yes: !last.yes }]) } : d;
}

/** Whoever is asking has just said their own word. */
export function gotIt(d: Duel): Duel {
  if (d.step !== "board") return d;
  const s = d.asks;
  return { ...d, step: "won", won: s, card: null, wins: at(d.wins, s, d.wins[s] + 1) };
}
/** No, they hadn't (a tap beside it): back to the table. */
export function notYet(d: Duel): Duel {
  if (d.step !== "won" || d.won === null) return d;
  return { ...d, step: "board", won: null, wins: at(d.wins, d.won, d.wins[d.won] - 1) };
}
/** The note is off: both words are out. */
export const turned = (d: Duel): Duel => (d.step === "won" ? { ...d, step: "over" } : d);
/** Neither of them gets it: both words are out, and nobody has won. */
export const giveUp = (d: Duel): Duel => (d.step === "board" ? { ...d, step: "over", won: null, card: null } : d);
export const hinted = (d: Duel): Duel => ({ ...d, hints: Math.min(HINTS, d.hints + 1) });

/** How many pairs go up before it's settled: everybody once, on the bigger side. One against one goes on as long as they like (0). */
export const rounds = (teams: string[][]) => {
  const most = Math.max(...teams.map((t) => t.length));
  return most > 1 ? most : 0;
};
export const last = (d: Duel, teams: string[][]) => rounds(teams) > 0 && d.round + 1 >= rounds(teams);

const LETTER = /[\p{L}\p{N}]/u;
/** A word with its letters covered (□): how many there are, then the first of them as well. */
export function covered(word: T, zh: boolean, hints: number): string {
  if (hints <= 0) return "";
  let open = hints > 1 ? 1 : 0;
  return [...(zh ? word.zh : word.en)].map((c) => (LETTER.test(c) && open-- <= 0 ? "□" : c)).join("");
}
