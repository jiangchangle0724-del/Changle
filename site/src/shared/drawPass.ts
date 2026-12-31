import type { T } from "../i18n";

/*
 * 传画, 你画我猜's second way to play (2026-12-31): everyone has a word and draws it, all at once; then every drawing goes
 * to the next one round the table, who writes down what it is; what they wrote goes on to be drawn, and so on. At the end
 * each word is told from its first drawing to its last guess. The rules are in engine/games/drawPass.ts; here is what the
 * phones, the big screen and the rooms server all have to agree on.
 */

/** A word of ours in both languages, or what somebody typed. */
export type Said = T | string;

/** One page of a book: the word it began with, a drawing, or what somebody took the drawing for. */
export type PassPage = {
  /** whose it is */
  by: string;
  said?: Said;
  /** a drawing (inkCode.ts) */
  ink?: string;
  /** 团子 did it for them: they had gone, or the time was up and there was nothing on the page */
  dango?: true;
  /** what was said of the drawing before it is what was to be drawn */
  ok?: boolean;
  /** so many laughs */
  ha?: number;
};

/** A drawing for the round's end: the one people laughed at most in its book, or where it first went wrong. */
export type PassPick = { book: number; page: number; by: string; ink: string; /** what was to be drawn */ was: Said; /** what it was taken for (none: nobody guessed it any more) */ now?: Said; guesser?: string; ok: boolean; ha: number };

/** 最好笑 (most laughs), 神笔 (drawings most often read right), 火眼 (read most right), 带歪大师 (where books most often went wrong), 传得最准 (a book that came through). */
export type PassAward = { id: "funny" | "brush" | "eye" | "astray" | "true"; pid: string; n?: number; said?: Said };

export type PassPhase = "word" | "draw" | "guess" | "show" | "end";

export type PassView = {
  phase: PassPhase;
  round: number;
  /** who hands on to whom this round: each to the next, the last to the first */
  order: string[];
  /** the step they are at (0…) of so many: a drawing, a guess, a drawing… */
  step: number;
  steps: number;
  /** when the step is over, and how long it was given (0: nothing runs down) */
  endsAt: number;
  whole: number;
  /** who has finished this step */
  done: string[];
  /** what this phone has to do now (only on the phone of whoever does it) */
  task?: PassTask | null;
  show?: PassShow | null;
  end?: PassEnd | null;
};

export type PassTask = {
  /** whose page this came from, and who gets it next */
  from: string;
  to: string;
  /** choosing: three to choose from, and what was chosen */
  choices?: { said: T; d: 1 | 2 | 3 }[];
  rerolled?: boolean;
  /** drawing: what is to be drawn */
  said?: Said;
  /** guessing: the drawing */
  ink?: string;
  /** what this phone has put on the page so far */
  mine?: Said;
};

/** A book being told, a page at a time. */
export type PassShow = {
  /** which one, of how many */
  book: number;
  of: number;
  owner: string;
  /** the pages up so far (none: its cover), of so many */
  pages: PassPage[];
  all: number;
  /** when the newest of them went up */
  at: number;
  /** all of them are up; when the next book comes by itself */
  over: boolean;
  next: number;
};

export type PassEnd = {
  picks: PassPick[];
  awards: PassAward[];
  /** so many laughs each */
  laughs: Record<string, number>;
  /** every book from its first word to its last */
  books: { owner: string; first: Said; last: Said; ok: boolean }[];
};

/* ------------------------------------------------------------ how long */

/** the fewest it takes: with two, each would only ever get their own back */
export const PASS_MIN = 3;
export const WORD_MS = 30_000;
export const DRAW_MS = 75_000;
export const GUESS_MS = 45_000;
/** after a step's time: what the phones had on the page is still on its way */
export const LATE_MS = 1800;
/** at the start of a step, the pages change hands on every screen */
export const HAND_MS = 1300;
/** somebody's phone is away and everyone else has finished: so long for them to come back */
export const AWAY_MS = 5000;

/** the cover of a book; a word; a drawing lighting up line by line, and then; what it was taken for */
export const COVER_MS = 1900;
export const SAID_MS = 2300;
export const LIGHT_MS = 3200;
export const DRAWN_MS = LIGHT_MS + 900;
export const GUESSED_MS = 2500;
/** a book that's told stays up so long, and longer while people laugh */
export const toldMs = (books: number) => (books <= 6 ? 11_000 : books <= 10 ? 7500 : 5500);
/** With many books to tell, every page has less time: twenty of them take six minutes, not eleven. */
export const pace = (books: number) => (books <= 6 ? 1 : books <= 10 ? 0.85 : 0.7);
export const LAUGH_MS = 3500;
export const TOLD_MOST_MS = 40_000;

/** How long a page is up before the next. */
export const pageMs = (p: PassPage | undefined, books = 1) => Math.round(pace(books) * (!p ? COVER_MS : p.ink !== undefined ? DRAWN_MS : p.ok === undefined ? SAID_MS : GUESSED_MS));

/** Even, so a book ends with what the last one took it for: up to six people have it once each. Four again when there are many books to tell. */
export const stepsFor = (n: number) => (n <= 5 || n > 12 ? 4 : 6);

/** the longest somebody's own words may be */
export const SAID_MOST = 24;

/* ------------------------------------------------------------ words */

export const saidIn = (s: Said, zh: boolean) => (typeof s === "string" ? s : zh ? s.zh : s.en);
