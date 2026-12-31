/**
 * Her films: which there are, and which one goes with the music now. Made by site/scripts/dj-dancer/film (README there), each
 * one dance (dances.ts) in one outfit, a loop of whole bars; played on the song's beat like the dances on the page.
 */
import { cutOf, DANCE_BEATS, danceRate, DANCER_DIR, DANCES, type Look } from "../dancer/dances";

export type FilmId = {
  id: string;
  dance: string;
  wears: string;
  looks: readonly Look[];
  /** slowly, for when no song plays */
  idle?: boolean;
  /** a dance only her films have (a real dancer's, made for her: scripts/dj-dancer/mocap/onto.py): its own tempo */
  bpm?: number;
  /**
   * A stretch of a longer dance, from 1 on: each goes on where the one before it stopped, hair and all, so they follow one
   * another with no cut to be seen, and none goes round (Dec 31; Steve: "感觉她的舞步不够真实…目前看起来还有点像ai": two seconds
   * of a dance, round and round for eight bars, was a good part of that). Eight bars long, or `beats`.
   */
  part?: number;
  beats?: number;
};
export const FILMS: readonly FilmId[] = [
  { id: "silk-ballet", dance: "ballet3", wears: "silk-red", looks: ["sweet"], idle: true },
  { id: "cloud-ballet", dance: "ballet3", wears: "cloud", looks: ["sweet"] },
  { id: "silk-shenyun", dance: "shenyun5", wears: "silk-red", looks: ["sweet"] },
  { id: "cloud-shenyun", dance: "shenyun5", wears: "cloud", looks: ["sweet"] },
  { id: "party-rumba", dance: "rumba", wears: "party", looks: ["party"] },
  { id: "party-salsa", dance: "salsa_side", wears: "party", looks: ["party"] },
  { id: "party-samba", dance: "samba", wears: "party", looks: ["party"] },
  { id: "club-wave", dance: "bodywave", wears: "club", looks: ["club"] },
  { id: "club-itsme", dance: "itsme4", wears: "club", looks: ["club"] },
  { id: "club-itsme5", dance: "itsme5", wears: "club", looks: ["club"] },
];
/** Films still in the folder that no song has any more. */
export const RETIRED: readonly string[] = [];
/** Which making of the films this is, in their addresses (tests/dancer-film.test.ts says what to write when they've changed). */
export const FILMS_MADE = "64f8eb65";
export const filmFile = (id: string) => `${DANCER_DIR}/film/${id}.film?v=${FILMS_MADE}`;
/** What she wears in the films for a cut of the figure drawn on the page (the song's: dances.ts outfitFor) no film of a dance is in. */
const WEARS: Record<string, string> = { gown: "silk-red", qipao: "silk-red" };
/** A film's dance's own tempo. */
const danceOf = (dance: string): { bpm: number; slow?: number } => {
  const own = FILMS.find((f) => f.dance === dance && f.bpm);
  return own ? { bpm: own.bpm! } : (DANCES.find((d) => d.id === dance) ?? { bpm: 120 });
};
export const filmBpm = (f: Pick<FilmId, "dance">) => danceOf(f.dance).bpm;

/** How a film's dance goes to a song (on its beats, or half-time), and how far from natural that is (0: as it was danced; a hurried one looks wrong long before a slow one does). */
export function filmRate(f: Pick<FilmId, "dance">, bpm: number): { rate: 1 | 0.5; off: number } {
  const d = danceOf(f.dance);
  const own = d.bpm;
  const t = Number.isFinite(bpm) && bpm > 40 ? bpm : 120;
  const off = (r: number) => {
    const x = Math.log((t * r) / own);
    return x > 0 ? 3.5 * x : -x;
  };
  const natural = danceRate(d, t);
  const rate = natural ?? (off(0.5) < off(1) ? 0.5 : 1);
  return { rate, off: natural === null ? off(rate) : 0 };
}
/** What she wears in the films for a song's outfit (as dances.ts has it): the cut itself, or what goes for it. */
const wearsFor = (outfit: string): string[] => {
  const cut = cutOf(outfit);
  return WEARS[cut] ? [cut, WEARS[cut]] : [cut];
};
/**
 * The dances for a song at `bpm`, never one all song: the look's that go naturally at its tempo (fewer than two of them, the
 * look's two nearest); of those the ones filmed in what this song wears, where there are two or more: she doesn't change in
 * the middle of it.
 */
function dancesFor(look: Look, bpm: number, outfit: string): { dance: string; wears: string }[] {
  const own = [...new Set(FILMS.filter((f) => f.looks.includes(look)).map((f) => f.dance))].map((dance) => ({ dance, off: filmRate({ dance }, bpm).off }));
  const can = own.filter((x) => !x.off);
  const list = (can.length > 1 ? can : own.sort((x, y) => x.off - y.off).slice(0, 2)).map((x) => x.dance);
  const filmed = (dance: string, w: string) => FILMS.some((f) => f.dance === dance && f.wears === w && f.looks.includes(look));
  for (const w of wearsFor(outfit)) {
    const in_ = list.filter((d) => filmed(d, w));
    if (in_.length > 1) return in_.map((dance) => ({ dance, wears: w }));
  }
  return list.map((dance) => ({ dance, wears: wearsFor(outfit).find((w) => filmed(dance, w)) ?? FILMS.find((f) => f.dance === dance && f.looks.includes(look))!.wears }));
}
/** One turn of what she dances to a song: a film, how it goes to the song, and how many of the song's beats it's on. */
type Turn = { film: FilmId; rate: 1 | 0.5; beats: number };
/** Her turns over a song at `bpm`, one after another and round again: eight bars of each dance, all of a longer one; in what this song wears (`outfit`, as dances.ts has it) where it's been filmed in that. */
function turnsFor(look: Look, bpm: number, outfit: string): Turn[] {
  // (asked for every picture: worked out once for each song)
  const key = `${look} ${bpm} ${outfit}`;
  if (key !== lastTurns.key) lastTurns = { key, turns: workOut(look, bpm, outfit) };
  return lastTurns.turns;
}
let lastTurns: { key: string; turns: Turn[] } = { key: "", turns: [] };
function workOut(look: Look, bpm: number, outfit: string): Turn[] {
  return dancesFor(look, bpm, outfit).flatMap(({ dance, wears }) => {
    const on = FILMS.filter((f) => f.dance === dance && f.wears === wears && f.looks.includes(look));
    const { rate } = filmRate({ dance }, bpm);
    // (a longer dance's eight bars are eight of its own: half-time they take the song sixteen)
    if (on[0].part) return [...on].sort((a, b) => a.part! - b.part!).map((film) => ({ film, rate, beats: (film.beats ?? DANCE_BEATS) / rate }));
    return [{ film: on[0], rate, beats: DANCE_BEATS }];
  });
}
/**
 * What's on at beat `b` of a song at `bpm`: the film, how many beats into it she is, how many of the song's are left of it,
 * and the one after it. `first`: which of her dances this song starts with (any number: another for another song).
 */
export function filmOn(b: number, look: Look, bpm: number, outfit = "", first = 0): { film: FilmId; beat: number; left: number; next: FilmId } | null {
  const turns = turnsFor(look, bpm, outfit);
  if (!turns.length) return null;
  const starts = turns.flatMap((t, i) => ((t.film.part ?? 1) === 1 ? [i] : []));
  const from = starts[((Math.floor(first) % starts.length) + starts.length) % starts.length] ?? 0;
  const list = [...turns.slice(from), ...turns.slice(0, from)];
  const whole = list.reduce((s, t) => s + t.beats, 0);
  let at = ((b % whole) + whole) % whole;
  let i = 0;
  while (i < list.length - 1 && at >= list[i].beats) at -= list[i++].beats;
  return { film: list[i].film, beat: at * list[i].rate, left: list[i].beats - at, next: list[(i + 1) % list.length].film };
}
/** Whether `b` goes on where `a` stopped: the same dance's next eight bars. */
export const goesOn = (a: FilmId, b: FilmId) => a.dance === b.dance && a.wears === b.wears && !!a.part && b.part === a.part + 1;
/** The film on beat `b` of a song at `bpm`. */
export const filmAt = (b: number, look: Look, bpm: number, outfit = "", first = 0): FilmId | null => filmOn(b, look, bpm, outfit, first)?.film ?? null;
/** No song: she goes slowly, at her own tempo. */
export const idleFilm = (): FilmId | null => FILMS.find((f) => f.idle) ?? null;
