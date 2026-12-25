/**
 * 导入歌单 from another app (Steve on Dec 2): a song from a 网易云, QQ 音乐 or Spotify playlist has a name
 * and a singer but no video. Once it's up next, the screen playing the night's sound finds it on
 * YouTube by them (one search; of its videos, one that's a song: `songOf`) and tells the room (`found`); with
 * nothing found, or no key, it tells the room so too, and the song plays as the DJ's remix (the room
 * doesn't wait more than a few seconds either way: DECK.findMs). Only the songs that come up cost a
 * search. A song whose own video wouldn't play here gets another the same way (Dec 22: `lost`).
 */
import { useEffect, useRef } from "react";
import { firstOf, namesSong, starred, wordsOf } from "../../shared/dj/playlists";
import { songOf, type YtHit } from "../../shared/dj/youtube";
import type { DjView } from "../../shared/protocol";
import { karaoke, ytSearch } from "./phone/youtube";

export function useFindVideo(v: DjView, g: (x: string, data?: Record<string, unknown>) => void, speaking: boolean) {
  const up = v.deck?.up ?? null;
  const want = speaking && up?.find && up.text ? up : null;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!want || asked.current === want.id) return;
    asked.current = want.id;
    const id = want.id;
    // (an answer for a song no longer up next: the room lets it go)
    const text = want.text ?? "";
    const artist = firstOf(want.artist ?? "");
    const words = wordsOf({ t: text, a: artist });
    void ytSearch(want.sing ? karaoke(words) : words).then(
      (hits) => {
        // (one with the song's name on it first; a name 网易云 starred out a word of: only such a one, or it's any song of theirs)
        const of = (list: YtHit[]) => songOf(list, artist, want.lost);
        const h = Array.isArray(hits) ? (of(hits.filter((x) => namesSong(x.t, { t: text, a: artist }))) ?? (starred(text) ? undefined : of(hits))) : undefined;
        g("found", h ? { id, yt: [h.id, h.t, h.a] } : { id });
      },
      () => g("found", { id }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want?.id]);
}
