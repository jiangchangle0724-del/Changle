/**
 * Her films: which there are, and which one goes with the music now. Made by site/scripts/dj-dancer/film (README there), each
 * one dance (dances.ts) in one outfit, a loop of whole bars; played on the song's beat like the dances on the page.
 */
import { cutOf, DANCE_BEATS, danceRate, DANCER_DIR, DANCES, type Look } from "../dancer/dances";

export type FilmId = { id: string; dance: string; wears: string; looks: readonly Look[]; /** slowly, for when no song plays */ idle?: boolean };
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
/** Which making of the films this is, in their addresses (tests/dancer-film.test.ts says what to write when they've changed). */
export const FILMS_MADE = "1314ff8c";
export const filmFile = (id: string) => `${DANCER_DIR}/film/${id}.film?v=${FILMS_MADE}`;
/** What she wears in the films for each cut of the figure drawn on the page (the song's: dances.ts outfitFor). */
const WEARS: Record<string, string> = { gown: "silk-red", qipao: "silk-red" };

/** How a film's dance goes to a song (on its beats, or half-time), and how far from natural that is (0: as it was danced; a hurried one looks wrong long before a slow one does). */
export function filmRate(f: Pick<FilmId, "dance">, bpm: number): { rate: 1 | 0.5; off: number } {
  const own = DANCES.find((d) => d.id === f.dance)?.bpm ?? 120;
  const t = Number.isFinite(bpm) && bpm > 40 ? bpm : 120;
  const off = (r: number) => {
    const x = Math.log((t * r) / own);
    return x > 0 ? 3.5 * x : -x;
  };
  const rate = danceRate(f.dance, t) ?? (off(0.5) < off(1) ? 0.5 : 1);
  return { rate, off: danceRate(f.dance, t) === null ? off(rate) : 0 };
}
/** The dances for a song at `bpm`, never one all song: the look's that go naturally at its tempo; fewer than two of them, the look's two nearest. */
function dancesFor(look: Look, bpm: number): string[] {
  const own = [...new Set(FILMS.filter((f) => f.looks.includes(look)).map((f) => f.dance))].map((dance) => ({ dance, off: filmRate({ dance }, bpm).off }));
  const can = own.filter((x) => !x.off);
  return (can.length > 1 ? can : own.sort((x, y) => x.off - y.off).slice(0, 2)).map((x) => x.dance);
}
/** The film on beat `b` of a song at `bpm`: every eight bars the next dance, in what this song wears (`outfit`, as dances.ts has it) where it's been filmed in that. */
export function filmAt(b: number, look: Look, bpm: number, outfit = ""): FilmId | null {
  const list = dancesFor(look, bpm);
  if (!list.length) return null;
  const k = Math.floor(b / DANCE_BEATS);
  const those = FILMS.filter((f) => f.dance === list[((k % list.length) + list.length) % list.length]);
  const cut = cutOf(outfit);
  return those.find((f) => f.wears === (WEARS[cut] ?? cut)) ?? those[0];
}
/** No song: she goes slowly, at her own tempo. */
export const idleFilm = (): FilmId | null => FILMS.find((f) => f.idle) ?? null;
