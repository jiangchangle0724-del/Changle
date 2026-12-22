/**
 * 歌单空了自动续歌 on the speaker (Steve on Dec 2): when the 歌单 runs out while the night plays, the
 * screen playing the night's sound picks the next song like tonight's (shared/dj/autonext.ts), finds
 * its video on YouTube and puts it on the 歌单 as the table's (`auto`), so it's ready up next when the
 * song on now ends. One at a time; a song asked for always goes first; the host can turn it off. Not
 * before the night's first song asked for (the DJ opens the night), not on a night of the host's own
 * songs, not while paused. Once for each song heard: a search that finds nothing waits for the next.
 * Since Dec 21 it picks from our own party songs first, their videos known (no search spent), and from
 * the whole song list only once those have all been heard. While the DJ has a list for tonight (DJ 配歌,
 * shared/dj/plan.ts), the room plays that, and nothing's picked here.
 */
import { useEffect, useRef } from "react";
import { pickKnown, pickNext } from "../../shared/dj/autonext";
import type { DjView } from "../../shared/protocol";
import { ytSearch } from "./phone/youtube";

export function useAutoNext(v: DjView, g: (x: string, data?: Record<string, unknown>) => void, speaking: boolean, zh: boolean) {
  const d = v.deck;
  const live = v.phase !== "wait" && v.phase !== "end";
  const last = d?.heard.at(-1)?.id ?? null;
  const need = !!d && speaking && live && v.autoNext !== false && !d.paused && !d.local && !!last && !d.up && d.reqs.length === 0;
  const tried = useRef<string | null>(null);
  const heard = useRef(d?.heard ?? []);
  heard.current = d?.heard ?? [];
  useEffect(() => {
    if (!need || !last || tried.current === last) return;
    tried.current = last;
    let gone = false;
    void (async () => {
      const { DJ_SONGS } = await import("../../data/djSongs");
      const day = new Date();
      const known = pickKnown(DJ_SONGS, heard.current.map((h) => ({ ...h, text: h.text ?? undefined })), zh, day.getMonth() + 1, day.getDate());
      if (gone) return;
      if (known) return g("req", { yt: [known[0], known[1], known[2]], auto: true });
      const { SONG_ROWS } = await import("../../data/songs");
      // (the screen's language when nothing tonight was from the song list: 华语, or English)
      const row = pickNext(SONG_ROWS, heard.current, zh ? 0 : 1);
      if (!row || gone) return;
      const hits = await ytSearch(`${row[1]} ${row[2]}`).catch(() => null);
      if (gone || !Array.isArray(hits) || !hits.length) return;
      const h = hits[0];
      g("req", { song: row[0], text: row[1], yt: [h.id, h.t, h.a], auto: true });
    })();
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [need, last]);
}
