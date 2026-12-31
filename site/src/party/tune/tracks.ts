/**
 * The songs of one game on one phone, picked and dealt before the needle comes down: each with its four
 * titles, whole, so the game never goes back to the list (a reload picks it up with no internet at all
 * but the song itself), and a couple of spares for a song that turns out not to play.
 */
import { TUNES, tunesFor } from "../../data/tunes";
import { heardSongs } from "../../lib/preview";
import { shuffle } from "../../lib/random";
import { deckOf, ourFour, OURS_MOST } from "../../shared/ours";
import { cardOf, fourTitles, pickSong, poolSize, previewUrl, seeded, shownChoices, specialOf, type Song } from "../../shared/songs";
import { loadFinder, type Found } from "./find";
import type { QuizChoice } from "./parts";
import { loadFor } from "./songbook";
import { wholeOf } from "./whole";

export type Track = {
  /** an Apple id, or a built-in tune's place in TUNES */
  id: number;
  /** its preview; null for a built-in tune */
  url: string | null;
  t: string;
  by: string;
  byEn: string;
  y: number;
  art: string;
  link: string;
  /** (a built-in tune's are only its ids: their names come in this phone's language) */
  four: QuizChoice[];
  /** every phone has it, so a challenge can send it on (today's charts are this phone's own) */
  base: boolean;
  /** 一人一首: who put it in, by id */
  from?: string[];
};

export type Deal = { pool: string; total: number; hard: boolean; seed: number; /** a challenge's songs, or today's record's */ fixed?: number[] };

const SPARES = 2;
const breath = () => new Promise<void>((r) => window.setTimeout(r, 0));

function trackOf(s: Song, base: Song[], ids: Set<number>, d: Deal): Track {
  const card = cardOf(s);
  return {
    id: s.id,
    url: previewUrl(s.p),
    t: s.t,
    by: s.a,
    byEn: s.ae || s.a,
    y: s.y,
    art: card.art,
    link: card.url,
    // (a singer special's four are all that singer's: the name would only take up room)
    four: shownChoices(fourTitles(s, base, d.seed, d.hard, d.pool), d.hard || !!specialOf(d.pool)),
    base: ids.has(s.id),
  };
}

/**
 * Deal a game. `onFirst` gets the opening song as soon as there is one, so it can load while the
 * record is still on its way to the player. Null: this pool has no songs (left).
 */
export async function dealSongs(d: Deal, onFirst: (t: Track) => void): Promise<Track[] | null> {
  const { all, base } = await loadFor(d.pool, d.hard);
  const ids = new Set(base.map((s) => s.id));
  const picks: Song[] = [];
  if (d.fixed) picks.push(...d.fixed.map((id) => base.find((s) => s.id === id)).filter((s): s is Song => !!s));
  else {
    const first = pickSong(all, d.pool, new Set(heardSongs()), new Set(), Math.random);
    if (first) picks.push(first);
  }
  if (!picks.length) return null;
  const out = [trackOf(picks[0], base, ids, d)];
  onFirst(out[0]);
  await breath();
  if (!d.fixed) {
    const want = Math.min(d.total, poolSize(all, d.pool)) + SPARES;
    const heard = new Set(heardSongs());
    const game = new Set([picks[0].id]);
    while (picks.length < want) {
      const s = pickSong(all, d.pool, heard, game, Math.random);
      if (!s) break;
      game.add(s.id);
      picks.push(s);
      await breath();
    }
  }
  for (const s of picks.slice(1)) {
    out.push(trackOf(s, base, ids, d));
    await breath();
  }
  return out;
}

/** 一人一首: the record everyone's songs make, each with its four titles. */
export async function dealOurs(put: { pid: string; found: Found }[], hard: boolean, seed: number): Promise<Track[]> {
  const [finder, songs, { RECORD_IDS }] = await Promise.all([loadFinder(), wholeOf(put.map((p) => p.found)), import("../../data/recordIds")]);
  const by = new Map(songs.map((s) => [s.id, s]));
  const deck = deckOf(
    put.flatMap(({ pid, found }) => {
      const song = by.get(found.id);
      return song ? [{ pid, song }] : [];
    }),
    Math.random,
  ).slice(0, OURS_MOST);
  const all = deck.map((d) => d.song);
  return deck.map(({ song, by: from }) => {
    const card = cardOf(song);
    const ours = !!finder.byId(song.id);
    return {
      id: song.id,
      url: previewUrl(song.p),
      t: song.t,
      by: song.a,
      byEn: song.ae || song.a,
      // (the year of a song straight from Apple is its album's, often a collection's: not said)
      y: ours ? song.y : 0,
      art: card.art,
      link: card.url,
      four: shownChoices(ourFour(song, finder.songs, RECORD_IDS, seed, hard, all), hard),
      base: false,
      from,
    };
  });
}

/** A game of the built-in tunes: nothing to load. */
export function dealTunes(total: number, seed: number, zh: boolean): Track[] {
  const known = tunesFor(zh);
  const order = shuffle(known).slice(0, total);
  return order.map((i) => {
    const dice = seeded(seed, i);
    const rest = known.filter((k) => k !== i);
    const four = [i];
    while (four.length < 4) four.push(rest.splice(Math.floor(dice() * rest.length), 1)[0]);
    for (let a = 3; a > 0; a--) {
      const b = Math.floor(dice() * (a + 1));
      [four[a], four[b]] = [four[b], four[a]];
    }
    return { id: i, url: null, t: TUNES[i].title.zh, by: "", byEn: "", y: 0, art: "", link: "", four: four.map((id) => ({ id, t: "", a: "", ae: "" })), base: true };
  });
}
