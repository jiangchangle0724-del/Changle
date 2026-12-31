/**
 * 禁词接歌's songs to sing from (Steve on Dec 25: "确保每次都有提示三首歌，点一下也可以听一下这首歌高潮的片段"): for each of its words,
 * songs from the site's own list that have it in their words, mostly in the chorus, the best known first
 * (src/data/relayHints.ts). Only on the rooms server: a phone is sent the three it shows.
 */
import { RELAY_CARDS, type RelayDeck } from "../../data/djRelay";
import { RELAY_HINTS } from "../../data/relayHints";
import { SONG_ROWS } from "../../data/songs";
import type { SongRow } from "../songs";
import { helpFrom, type RelaySong } from "./relay";

let rows: Map<number, SongRow> | null = null;
const song = (r: SongRow, at?: number): RelaySong => ({ t: r[1].replace(/\s*[(（\[【].*$/u, "").trim() || r[1], a: r[2], id: r[0], p: r[6], s: r[8], ...(at ? { at } : {}) });

export function relayHints(deck: RelayDeck, card: string, say: string, ban: string): RelaySong[] {
  const c = RELAY_CARDS[deck].find((x) => x.id === card);
  const list = c && RELAY_HINTS[deck][c.id];
  if (c && list) {
    rows ??= new Map(SONG_ROWS.map((r) => [r[0], r]));
    const no = c.bans.indexOf(ban);
    return list.flatMap(([id, bad, at]) => {
      const r = rows!.get(id);
      return !r || (no >= 0 && (bad >> no) & 1) ? [] : [song(r, at)];
    });
  }
  // (words someone set themselves: songs with it in their name, those that charted first, in the cards' language, then in any)
  const own = (r: SongRow) => (deck === "en" ? r[4] === 1 : r[4] === 0 || r[4] === 2);
  const inOrder = [...SONG_ROWS].sort((a, b) => Number(own(b)) * 2 + b[9] - Number(own(a)) * 2 - a[9]);
  return helpFrom(
    inOrder.map((r) => [r[1], r[2], r] as const),
    say,
    undefined,
    ban,
    36,
  ).map((x) => song(x.of[2]));
}
