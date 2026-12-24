import { HEADS_DECKS, type HeadsDeck } from "../../data/postit";
import type { T } from "../../i18n";
import { asDeck, packDeck, said, unpackDeck } from "./own";

/**
 * 面对面 with a phone each: what the first phone hands to the second in a QR code. After that nothing goes between the
 * two any more, so there is no server and nothing to wait for. One pile is dealt out into two, so no word is ever on
 * both foreheads. The words travel after the link's #, which browsers never send anywhere, and as numbers, so nobody
 * who sees the link can read what is going to be on somebody's forehead (tests/postit.test.ts).
 */
export type Pair = {
  /** the deck they come from: its id, or "own" for words that somebody wrote (they come along whole) */
  deck: string;
  name: T;
  /** what goes on this phone's forehead, one after the other */
  words: T[];
};

const LETTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
/** a code has to be read off a screen in a dark room: words that go along as words, as many as fit in this many letters */
const ROOM = 260;

/** The two halves of a pile, by turns, at most so many each; a pile is drawn from its end (words.ts). */
export function halves(pile: readonly T[], most = LETTERS.length): [T[], T[]] {
  const all = [...pile].reverse().slice(0, 2 * most);
  return [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)];
}

/** A pile dealt out for the two of them: this phone's words, and the other one's in a code. */
export function dealPair(deck: HeadsDeck, pile: readonly T[]): { words: T[]; code: string } {
  for (let most = deck.group === "own" ? 12 : LETTERS.length; ; most--) {
    const [words, theirs] = halves(pile, most);
    const code = packPair(deck, theirs);
    if (deck.group !== "own" || code.length <= ROOM || most <= 3) return { words, code };
  }
}

/** One half, as letters for a link. */
export function packPair(deck: HeadsDeck, words: readonly T[]): string {
  if (deck.group === "own") return `own.${packDeck({ name: deck.name.zh === "我们的词" ? "" : deck.name.zh, words: words.map((w) => (w.zh === w.en ? w.zh : `${w.zh}=${w.en}`)) })}`;
  return `${deck.id}.${words.map((w) => LETTERS[deck.words.findIndex((x) => x.zh === w.zh)] ?? "").join("")}`;
}
/** What came in a code, or null if it is none. */
export function unpackPair(code: string): Pair | null {
  const at = code.indexOf(".");
  const [id, rest] = [code.slice(0, at), code.slice(at + 1)];
  if (at < 1 || !rest) return null;
  if (id === "own") {
    const own = unpackDeck(rest);
    return own && { deck: "own", name: asDeck({ id: "", ...own }).name, words: own.words.map(said) };
  }
  const deck = HEADS_DECKS.find((d) => d.id === id);
  if (!deck) return null;
  // (a phone with an older page may have a deck that is shorter: what it hasn't got is left out)
  const words = [...new Set(rest)].flatMap((c) => deck.words[LETTERS.indexOf(c)] ?? []);
  return words.length ? { deck: id, name: deck.name, words } : null;
}

/** (no ?from= in it: the router tidies an address with one, and what stands after its # goes with it) */
export const pairLink = (code: string) => `${location.origin}/g/post-it/play#vs=${code}`;
/** The half a link brought, if this page was opened by one ("broken": some of the link got lost on the way). */
export const pairIn = (hash: string): Pair | "broken" | null => {
  const m = /^#vs=(.*)$/.exec(hash);
  return m ? (unpackPair(m[1]) ?? "broken") : null;
};
