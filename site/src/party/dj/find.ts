/**
 * 导入歌单 from another app (Steve on Dec 2): a song from a 网易云, QQ 音乐 or Spotify playlist has a name
 * and a singer but no video. Once it's up next, the screen playing the night's sound finds it on
 * YouTube by them (one search, its first video that can play here) and tells the room (`found`); with
 * nothing found, or no key, it tells the room so too, and the song plays as the DJ's remix (the room
 * doesn't wait more than a few seconds either way: DECK.findMs). Only the songs that come up cost a
 * search.
 */
import { useEffect, useRef } from "react";
import type { DjView } from "../../shared/protocol";
import { ytSearch } from "./phone/youtube";

export function useFindVideo(v: DjView, g: (x: string, data?: Record<string, unknown>) => void, speaking: boolean) {
  const up = v.deck?.up ?? null;
  const want = speaking && up?.find && up.text ? up : null;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!want || asked.current === want.id) return;
    asked.current = want.id;
    const id = want.id;
    // (an answer for a song no longer up next: the room lets it go)
    void ytSearch(`${want.text} ${want.artist ?? ""}`.trim()).then(
      (hits) => g("found", Array.isArray(hits) && hits.length ? { id, yt: [hits[0].id, hits[0].t, hits[0].a] } : { id }),
      () => g("found", { id }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want?.id]);
}
