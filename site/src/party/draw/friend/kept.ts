import type { Ink } from "../Replay";
import { pack, unpack } from "../pack";
import { nameOf, wordOf, type Answer, type WordAt } from "./link";

/*
 * What this phone remembers of 画给朋友猜, on the phone only: the drawings it sent (an answer that comes back
 * says which one it is an answer to, and only the phone that drew it knows what that was), the ones it has
 * opened, and the drawing it is in the middle of.
 */

const KEY = "changle.draw.friend";
const DRAFT = "changle.draw.draft";
/** a drawing somebody left lying longer than this (ms) isn't there any more; a word with nothing drawn yet, not for long */
const OLD = 24 * 3600_000;
const EMPTY = 30 * 60_000;
const MANY = 40;

type Kept = { sent: { n: number; w: WordAt }[]; /** the ones it has open once, and the ones it has guessed (or given up) */ seen: number[]; done: number[] };

function kept(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    const list = <X>(a: X[] | undefined) => (Array.isArray(a) ? a : []);
    return { sent: list(k?.sent), seen: list(k?.seen), done: list(k?.done) };
  } catch {
    return { sent: [], seen: [], done: [] };
  }
}
function save(k: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ sent: k.sent.slice(-MANY), seen: k.seen.slice(-MANY), done: k.done.slice(-MANY) }));
  } catch {
    /* a full or closed storage: then this phone doesn't know its own drawing again */
  }
}

/** This phone made it. */
export function rememberSent(code: string, w: WordAt) {
  const k = kept();
  const n = nameOf(code);
  save({ ...k, sent: [...k.sent.filter((s) => s.n !== n), { n, w }] });
}
export const isMine = (code: string) => kept().sent.some((s) => s.n === nameOf(code));
/** The word of this phone's own drawing that an answer is about (null: it was somebody else's). */
export function sentWord(a: Answer | undefined): WordAt | null {
  const w = a && kept().sent.find((s) => s.n === a.to)?.w;
  return w && wordOf(w) ? w : null;
}

/** A friend's drawing is open (`seen`), or guessed (`done`): true the first time. */
export function firstTime(code: string, what: "seen" | "done"): boolean {
  const k = kept();
  const n = nameOf(code);
  if (k[what].includes(n)) return false;
  save({ ...k, [what]: [...k[what], n] });
  return true;
}

/** A drawing that isn't finished: its word, what it answers, and its lines so far. */
export type Draft = { word: WordAt; answer?: Answer; lines: Ink[] };

export function keepDraft(d: Draft) {
  try {
    localStorage.setItem(DRAFT, JSON.stringify({ t: Date.now(), word: d.word, answer: d.answer, art: pack(d.lines) }));
  } catch {
    /* then a reload starts it over */
  }
}
export function readDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as { t: number; word: WordAt; answer?: Answer; art: string } | null;
    const lines = d && Date.now() - d.t < (d.art ? OLD : EMPTY) ? unpack(d.art) : null;
    return d && lines && wordOf(d.word) ? { word: d.word, answer: d.answer, lines } : null;
  } catch {
    return null;
  }
}
export function dropDraft() {
  try {
    localStorage.removeItem(DRAFT);
  } catch {
    /* nothing to drop */
  }
}
