/**
 * 国王游戏 · a turn of another game: who won it, who lost it, and what that leaves them to do. The same on one phone
 * (party/king/play/) and at an online table (engine/games/kingPlay.ts); the orders are data/kingPlay.ts.
 */
import type { Play } from "../data/kingKit";
import { inSeason, isList, REC, type ListId, type Reads } from "../data/records";
import type { KingPlayed } from "./protocol";

/** Songs in a turn, and how many of them one alone has to name. */
export const SONGS = 3;
export const PASS = 2;
/** A song stays up this long once it's out, and a drawing (both shorter than in their own games: there's a court waiting). */
export const NEXT_MS = 7000;
export const BACK_MS = 11_000;

/**
 * Who's in it: `up`, the ones called who are still up for it, in the order they were called; `table`, everyone here;
 * `n`, how many numbers the order called. A drawing: the first one draws, and everybody else guesses but a second one
 * called, who has his hand or his ear (or, where the order says so, only that second one may). A race: the ones
 * called. Null: not enough of them left for it.
 */
export function crew(p: Play, up: readonly string[], table: readonly string[], n: number | "all"): string[] | null {
  const [a, b] = up;
  if (!a) return null;
  if (p.game === "tune") {
    const who = [...new Set(up)];
    return who.length >= (n === 1 ? 1 : 2) ? who : null;
  }
  const who = p.only && b && b !== a ? [a, b] : table.filter((id) => id === a || id !== b);
  return who.includes(a) && who.length > 1 ? who : null;
}

/** A drawing: `got`, whoever guessed it, the first one first. Nobody did: that's on the ones called (or the one the order says). */
export function drawn(p: Play, called: readonly string[], got: readonly string[]): KingPlayed {
  if (got.length) return { win: [...got], lose: [] };
  const lose = p.payer === "a" ? called.slice(0, 1) : p.payer === "b" ? called.slice(1, 2) : called;
  return { win: [], lose: [...new Set(lose)] };
}

/**
 * Three songs: points each. Alone, two of the three have to be right (`named`). Everyone at once: whoever got none
 * loses. Otherwise the last do; level, nobody; and when nobody named a single one, they all do.
 */
export function raced(who: readonly string[], score: Readonly<Record<string, number>>, o: { all?: boolean; named: number }): KingPlayed {
  const of = (id: string) => score[id] ?? 0;
  if (who.length < 2) return o.named >= PASS ? { win: [...who], lose: [] } : { win: [], lose: [...who] };
  const hi = Math.max(...who.map(of));
  const lo = Math.min(...who.map(of));
  if (!hi) return { win: [], lose: [...who] };
  if (o.all) return { win: who.filter((id) => of(id) > 0), lose: who.filter((id) => !of(id)) };
  return { win: who.filter((id) => of(id) === hi), lose: lo === hi ? [] : who.filter((id) => of(id) === lo) };
}

/** What it leaves: who pays by itself, whether the king does, and whether the order now has something for them to do. */
export function due(p: Play, o: KingPlayed): { pays: string[]; king: boolean; todo: boolean } {
  if (o.off) return { pays: [], king: false, todo: false };
  const right = !o.lose.length && o.win.length > 0;
  // (a race nobody named a song in has no winner to do anything for)
  const wrong = o.lose.length > 0 && (p.game === "draw" || o.win.length > 0 || o.lose.length === 1);
  return { pays: p.pay ? o.lose : [], king: !!p.king && right, todo: p.then === "any" ? right || wrong : p.then === "lose" ? wrong : p.then === "win" && right };
}

/** What a few of them read, by what each phone has said ("" for one that hasn't: Chinese, the site's own). */
export function readsOf(who: readonly string[], reads: Readonly<Record<string, boolean>> | undefined): Reads {
  const said = who.map((id) => reads?.[id] ?? true);
  return said.every(Boolean) ? "zh" : said.some(Boolean) ? "both" : "en";
}

/** Records a whole table races well to, by what their phones read. */
const FOR: Record<Reads, readonly ListId[]> = {
  zh: ["hits", "hits", "ktv", "y2k", "viral", "love", "screen"],
  en: ["hits-en", "hits-en", "throwback", "en", "ktv-en", "viral-en", "y2k-en"],
  both: ["both"],
};
/** The record a race goes to when the king hasn't picked one: one this table knows; on a night with a record of its own, that one every other time. */
export function recordFor(reads: Reads, day: Date, rand: () => number): ListId {
  const own = Object.values(REC).find((r) => r.season && inSeason(r, day) && (reads === "both" ? r.of === "en" : r.of === reads));
  if (own && isList(own.id) && rand() < 0.5) return own.id;
  const list = FOR[reads];
  return list[Math.floor(rand() * list.length)];
}
