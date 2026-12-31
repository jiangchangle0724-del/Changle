import { EYE_WORDS } from "../../../data/drawEye";
import { DRAW_WORDS } from "../../../data/drawGuess";
import type { T } from "../../../i18n";
import { FRESH, hash, In, Out } from "../../../shared/inkCode";
import { inkOf, keysOf, OFF } from "../lines";
import type { Ink } from "../Replay";

/*
 * 画给朋友猜 (你画我猜): a drawing sent as a link, for a friend to guess. The whole drawing is in the address
 * and nothing is kept anywhere:
 *
 *   changle.ca/g/draw-and-guess/guess?c=<letters>
 *
 * Six bits a letter (A-Z a-z 0-9 - _), the last two a check of the rest, so a link that lost its end says so:
 *
 *   3 bits   the version (1)
 *   12 bits  the word: which list (0 the game's own, 1 画给团子猜's), and its place there
 *   1 bit    is it an answer to a drawing? Then 34 more: which one (18), the line it was guessed at (6; 0: it
 *            wasn't), only once it was finished (1), after how many tries (3), how many drawings have gone back
 *            and forth so far (6)
 *   ...      each line: a 1, the pen (a 1: the same as before; or a 0, 3 bits of color and 2 of width), and the
 *            points it goes through, each as steps from the one before; a 0 where another line would start
 *
 * Of the hundreds of points a finger leaves only those are kept that a curve through them needs to stay
 * within a hair of the line: most drawings come to 100 to 300 letters. The places of words in both lists are in
 * links people have sent: a list only ever grows at its end.
 */

/** A word by its place: which list, and where in it. */
export type WordAt = { list: 0 | 1; i: number };
/** What this drawing answers: another one (`nameOf` its code), and how the guessing of that went. */
export type Answer = { to: number; /** the line it was guessed at; 0: it wasn't */ at: number; /** only once it was finished */ late: boolean; tries: number; /** this is the how-manieth drawing between the two */ turn: number };
export type Sent = { word: WordAt; lines: readonly Ink[]; answer?: Answer };

/** The most letters a drawing may take: an address is good for more, but people see it in their chats. */
export const MOST = 1500;
const VERSION = 1;
const LISTS: readonly (readonly T[])[] = [DRAW_WORDS, EYE_WORDS];

export const wordOf = (w: WordAt): T => LISTS[w.list][w.i];

/** Where a word stands, by its Chinese (null: in neither list). */
export function findWord(word: T): WordAt | null {
  for (const list of [0, 1] as const) {
    const i = LISTS[list].findIndex((w) => w.zh === word.zh && w.en === word.en);
    if (i >= 0) return { list, i };
  }
  return null;
}

/** Which drawing it is, as an answer to it says. */
export const nameOf = (code: string) => hash(code) % 2 ** 18;

const clamp = (n: number, most: number) => Math.max(0, Math.min(most, Math.round(n)));

/** The drawing as letters; null when there are too many of them, however roughly it is told. */
export function write({ word, lines, answer }: Sent): string | null {
  const drawn = lines.filter((l) => l.p.length >= 2);
  for (const off of OFF) {
    const out = new Out();
    out.put(VERSION, 3);
    out.put(word.list, 1);
    out.put(word.i, 11);
    out.put(answer ? 1 : 0, 1);
    if (answer) {
      out.put(answer.to, 18);
      out.put(clamp(answer.at, 63), 6);
      out.put(answer.late ? 1 : 0, 1);
      out.put(clamp(answer.tries, 7), 3);
      out.put(clamp(answer.turn, 63), 6);
    }
    let pen = FRESH;
    for (const l of drawn) pen = out.line(keysOf(l, off), pen);
    out.put(0, 1);
    const s = out.letters();
    if (s.length <= MOST) return s;
  }
  return null;
}

/** A drawing from its letters, or null when they aren't one (cut short, mistyped, made up). */
export function read(code: unknown): Sent | null {
  const all = In.from(code, MOST);
  if (all?.get(3) !== VERSION) return null;
  const word: WordAt = { list: all.get(1) as 0 | 1, i: all.get(11) };
  if (!wordOf(word)) return null;
  const answer = all.get(1) ? { to: all.get(18), at: all.get(6), late: !!all.get(1), tries: all.get(3), turn: all.get(6) } : undefined;
  const lines = all.lines()?.map(inkOf);
  return lines ? { word, lines, ...(answer ? { answer } : {}) } : null;
}

const costs = new WeakMap<Ink, number>();
/** How many letters a line takes. */
export function costOf(l: Ink): number {
  let n = costs.get(l);
  if (n === undefined) {
    const out = new Out();
    // (its pen said, and from the middle of the board: about what it comes to beside others)
    if (l.p.length >= 2) out.line(keysOf(l, OFF[0]), { ...FRESH, w: -1 });
    costs.set(l, (n = out.bits.length / 6));
  }
  return n;
}

/** The address of a drawing. */
export const linkOf = (code: string, origin = typeof location === "undefined" ? "https://changle.ca" : location.origin) => `${origin}/g/draw-and-guess/guess?c=${code}`;
