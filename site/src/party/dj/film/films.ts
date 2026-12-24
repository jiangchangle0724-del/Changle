/**
 * Her films: which there are, and which one goes with the music now. Made by site/scripts/dj-dancer/film (README there), each
 * one dance (dances.ts) in one outfit, a loop of whole bars; played on the song's beat like the dances on the page.
 */
import { DANCE_BEATS, danceRate, DANCER_DIR, DANCES, type Look } from "../dancer/dances";

export type FilmId = { id: string; dance: string; looks: readonly Look[]; /** standing, for when no song plays */ idle?: boolean };
export const FILMS: readonly FilmId[] = [{ id: "silk-ballet", dance: "ballet3", looks: ["sweet"], idle: true }];
/** Which making of the films this is, in their addresses (tests/dancer-film.test.ts says what to write when they've changed). */
export const FILMS_MADE = "0";
export const filmFile = (id: string) => `${DANCER_DIR}/film/${id}.film?v=${FILMS_MADE}`;

/** How a film's dance goes to a song (on its beats, or half-time), and how far from natural that is (0: as it was danced; faster counts double). */
export function filmRate(f: FilmId, bpm: number): { rate: 1 | 0.5; off: number } {
  const own = DANCES.find((d) => d.id === f.dance)?.bpm ?? 120;
  const t = Number.isFinite(bpm) && bpm > 40 ? bpm : 120;
  const off = (r: number) => {
    const x = Math.log((t * r) / own);
    return x > 0 ? 2 * x : -x;
  };
  const rate = danceRate(f.dance, t) ?? (off(0.5) < off(1) ? 0.5 : 1);
  return { rate, off: danceRate(f.dance, t) === null ? off(rate) : 0 };
}
/**
 * The film on beat `b` of a song at `bpm`: every eight bars the next of the look's whose dance goes naturally at its tempo;
 * none of the look's does: the others' that do; none at all (a very slow song): the two nearest to it.
 */
export function filmAt(b: number, look: Look, bpm: number): FilmId | null {
  const all = FILMS.map((f) => ({ f, off: filmRate(f, bpm).off }));
  const can = all.filter((x) => !x.off);
  const own = can.filter((x) => x.f.looks.includes(look));
  const list = own.length ? own : can.length ? can : [...all].sort((x, y) => x.off - y.off).slice(0, 2);
  if (!list.length) return null;
  const k = Math.floor(b / DANCE_BEATS);
  return list[((k % list.length) + list.length) % list.length].f;
}
/** No song: she stands easy, or goes slowly, at her own tempo. */
export const idleFilm = (): FilmId | null => FILMS.find((f) => f.idle) ?? null;
