/**
 * 导入歌单 from another app (Steve on Dec 2): a song from a 网易云, QQ 音乐 or Spotify playlist has a name
 * and a singer but no video. Once it's up next, the screen playing the night's sound finds it on
 * YouTube by them (one search; of its videos, one that's a song: `songOf`) and tells the room (`found`); with
 * nothing found, or no key, it tells the room so too, and the song plays as the DJ's remix (the room
 * doesn't wait more than a few seconds either way: DECK.findMs). Only the songs that come up cost a
 * search. A song whose own video wouldn't play here gets another the same way (Dec 22: `lost`). None that plays
 * here, and one YouTube only plays itself is taken (Dec 25, out.ts): the big screen opens it there.
 */
import { useEffect, useRef } from "react";
import { firstOf, namesSong, starred, wordsOf } from "../../shared/dj/playlists";
import { songOf, type YtHit } from "../../shared/dj/youtube";
import type { DjView } from "../../shared/protocol";
import { DECK } from "../../shared/dj/types";
import { REFUSED, THERES } from "./out";
import { playsThere, ytKtv, ytNamed } from "./phone/youtube";

export function useFindVideo(v: DjView, g: (x: string, data?: Record<string, unknown>) => void, speaking: boolean) {
  const up = v.deck?.up ?? null;
  const want = speaking && up?.find && up.text ? up : null;
  // (once a song, and once more for each of its videos refused)
  const key = want ? `${want.id} ${want.lost ?? ""}` : null;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!want || asked.current === key) return;
    asked.current = key;
    const id = want.id;
    // (an answer for a song no longer up next: the room lets it go)
    const text = want.text ?? "";
    const artist = firstOf(want.artist ?? "");
    const words = wordsOf({ t: text, a: artist });
    const is = (t: string) => namesSong(t, { t: text, a: artist });
    // (theirs to sing: a KTV version of it, the next one while there is one; or, none, or the last try, the original as any other)
    const sung = want.sing && (want.tries ?? 0) < DECK.singTries - 1 ? ytKtv(text, artist, REFUSED).catch(() => "none" as const) : Promise.resolve("none" as const);
    // (the second look, for ones only YouTube plays, costs another search: when this one would leave the song with nothing)
    void sung.then((k) => (typeof k !== "string" && k.id !== want.lost ? { hits: [k], out: [] } : ytNamed(words, starred(text) ? is : () => true))).then(
      (r) => {
        const hits = typeof r === "string" ? null : r.hits.filter((x) => !REFUSED.has(x.id));
        // (one with the song's name on it first; a name 网易云 starred out a word of: only such a one, or it's any song of theirs)
        const of = (list: YtHit[]) => songOf(list, artist, want.lost);
        const h = Array.isArray(hits) ? (of(hits.filter((x) => is(x.t))) ?? (starred(text) ? undefined : of(hits))) : undefined;
        if (h) return g("found", { id, yt: [h.id, h.t, h.a] });
        const kept = typeof r === "string" ? [] : r.out.filter(playsThere);
        const x = kept.find((o) => is(o.t)) ?? (starred(text) ? undefined : kept[0]);
        const there = x ? [x.id, x.t, x.a] : want.lost && THERES.has(want.lost) ? [want.lost, text, artist] : null;
        g("found", there ? { id, yt: there, out: true } : { id });
      },
      () => g("found", { id }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
