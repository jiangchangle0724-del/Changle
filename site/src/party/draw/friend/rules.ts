import { DRAW_WORDS } from "../../../data/drawGuess";
import type { T } from "../../../i18n";
import { bankOf, enPieces, zhPieces } from "../../../shared/engine/games/drawBank";
import { INK_ERASER } from "../../../shared/protocol";
import type { Ink } from "../Replay";
import { dice } from "../soloRules";
import type { WordAt } from "./link";

/*
 * 画给朋友猜 without a screen: how fast a drawing lights up, the pieces its word is guessed from, and what is
 * said about how it went. A guess is never lost whole: the pieces that were right stay where they are.
 */

/* ------------------------------------------------------------ the drawing, line by line */

/** When a line begins and ends (ms since the start). */
export type Beat = { from: number; to: number };

const lengthOf = (p: readonly number[]) => {
  let long = 0;
  for (let i = 2; i < p.length; i += 2) long += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return long;
};

/** a breath before the first line, and between two; a line by its length (board widths) */
const FIRST = 350;
const GAP = 190;
const lineMs = (long: number) => Math.min(1700, 150 + 720 * long);
/** all of it, at the least and at the most: one line isn't over at once, and forty don't take a minute */
const SHORT = 4200;
const LONG = 17_000;

/** When each line lights up: a hand's own pace, slower for a drawing of two lines, faster for one of forty. */
export function beatsOf(lines: readonly Ink[]): Beat[] {
  const ms = lines.map((l) => lineMs(lengthOf(l.p)));
  const whole = ms.reduce((a, b) => a + b, 0) + GAP * (lines.length - 1);
  const k = whole > LONG ? LONG / whole : Math.min(2.4, Math.max(1, SHORT / whole));
  let at = FIRST;
  return ms.map((m) => {
    const from = at;
    at += (m + GAP) * k;
    return { from, to: from + m * k };
  });
}

/** How many lines there are to see in the first `n` (what the eraser does is no line). */
export const linesIn = (lines: readonly Ink[], n = lines.length) => lines.slice(0, n).filter((l) => l.c !== INK_ERASER).length;

/* ------------------------------------------------------------ guessing */

/** How many characters a word has to somebody guessing it in Chinese. */
export const zhLetters = (word: T) => zhPieces(word.zh).length;

/** The word in pieces, and the pieces to find them among: the same ones each time the same link is opened. */
export function piecesOf(word: T, zh: boolean, seed: number): { all: string[]; right: string[] } {
  const roll = dice(seed);
  const int = (n: number) => Math.floor(roll() * n);
  const shuffle = <X>(a: X[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const bank = bankOf(word, { int, shuffle });
  return zh ? { all: bank.zh, right: zhPieces(word.zh) } : { all: bank.en, right: enPieces(word.en) };
}

/** What has been tapped: which piece is in each place of the word (null: none yet), and which places are right for sure. */
export type Try = { at: readonly (number | null)[]; sure: readonly boolean[] };

export const noTry = (n: number): Try => ({ at: Array(n).fill(null), sure: Array(n).fill(false) });
export const isFull = (t: Try) => t.at.every((x) => x !== null);
export const isEmpty = (t: Try) => t.at.every((x, i) => x === null || t.sure[i]);

/** A piece goes into the first empty place. */
export function put(t: Try, piece: number): Try {
  const i = t.at.indexOf(null);
  return i < 0 || t.at.includes(piece) ? t : { ...t, at: t.at.map((x, k) => (k === i ? piece : x)) };
}

/** The last one put in comes out again. */
export function takeBack(t: Try): Try {
  const i = Math.max(...t.at.map((x, k) => (x !== null && !t.sure[k] ? k : -1)));
  return i < 0 ? t : { ...t, at: t.at.map((x, k) => (k === i ? null : x)) };
}

/** The word is full: is it right? The pieces that are stay. */
export function judge(t: Try, all: readonly string[], right: readonly string[]): { yes: boolean; next: Try; found: number } {
  const sure = t.at.map((x, i) => x !== null && all[x] === right[i]);
  return { yes: sure.every(Boolean), next: { at: t.at.map((x, i) => (sure[i] ? x : null)), sure }, found: sure.filter((x, i) => x && !t.sure[i]).length };
}

/** A hint: the first place that isn't sure yet gets its piece. */
export function give(t: Try, all: readonly string[], right: readonly string[]): Try {
  const i = t.sure.indexOf(false);
  if (i < 0) return t;
  const piece = all.findIndex((p, k) => p === right[i] && !t.at.some((x, j) => x === k && t.sure[j]));
  return { at: t.at.map((x, k) => (k === i ? piece : x === piece ? null : x)), sure: t.sure.map((x, k) => x || k === i) };
}

/** One character of a word of one is the word: then there is only the kind to tell. */
export const hintsFor = (right: readonly string[]) => (right.length > 1 ? 2 : 1);

/* ------------------------------------------------------------ how it went */

/** `at`: the line it was guessed at (0: it wasn't). `late`: once the drawing was finished. */
export type Went = { at: number; late: boolean; tries: number };

/** "第 4 笔就猜中了": the words about somebody's guessing, to go on after who it was. */
export function wentWords({ at, late }: Went, zh: boolean): string {
  if (!at) return zh ? "没猜出来" : "couldn't tell";
  if (late) return zh ? "看完才猜中" : "got it at the end";
  if (at === 1) return zh ? "第一笔就猜中了" : "got it on the very first line";
  return zh ? `第 ${at} 笔就猜中了` : `got it on line ${at}`;
}

/** Three words to draw, an easy, a middling and a hard one. `not`: just had. */
export function threeWords(random: () => number, not: readonly number[] = []): WordAt[] {
  return ([1, 2, 3] as const).map((d) => {
    const all = DRAW_WORDS.flatMap((w, i) => (w.d === d && !not.includes(i) ? [i] : []));
    return { list: 0, i: all[Math.floor(random() * all.length)] };
  });
}
