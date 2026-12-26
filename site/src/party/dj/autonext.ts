/**
 * 歌单空了自动续歌 on the speaker (Steve on Dec 2): when the 歌单 runs out while the night plays, the
 * screen playing the night's sound picks the next song like tonight's (shared/dj/autonext.ts), finds
 * its video on YouTube and puts it on the 歌单 as the table's (`auto`), so it's ready up next when the
 * song on now ends. One at a time; a song asked for always goes first; the host can turn it off. Not on
 * a night of the host's own songs, not while paused. Once for each song heard: a search that finds
 * nothing waits for the next.
 * Since Dec 25 the night opens with one too (Steve: "不需要这个页面，直接开始进行": the screen that opens is the
 * party's, not a page to press on): one of our own party songs, and the first song anyone asks for takes
 * its place at once (engine/games/dj.ts `cutIn`).
 * Since Dec 21 it picks from our own party songs first, their videos known (no search spent), and from
 * the whole song list only once those have all been heard. One YouTube won't play here is left for another of them
 * (Dec 26; the room's `nosong`). While the DJ has a list for tonight (DJ 配歌,
 * shared/dj/plan.ts), the room plays that, and nothing's picked here.
 */
import { useEffect, useRef, useState } from "react";
import { pickKnown, pickNext } from "../../shared/dj/autonext";
import type { DjView } from "../../shared/protocol";
import { REFUSALS, REFUSED } from "./out";
import { ytSearch } from "./phone/youtube";

/** how long after the night began (songs asked for already come first), or after a song came on, and again this often while the room hasn't got the pick (a word lost with a connection), this many times */
const OPEN_MS = 700;
const NEXT_MS = 1500;
const AGAIN_MS = 5000;
const TIMES = 3;

export function useAutoNext(v: DjView, g: (x: string, data?: Record<string, unknown>) => void, speaking: boolean, zh: boolean) {
  const d = v.deck;
  const live = v.phase !== "wait" && v.phase !== "end";
  const last = d?.heard.at(-1)?.id ?? null;
  const need = !!d && speaking && live && v.autoNext !== false && !d.paused && !d.local && (!!last || !d.song) && !d.up && d.reqs.length === 0;
  const tried = useRef({ after: "-", n: 0 });
  const [round, setRound] = useState(0);
  const heard = useRef(d?.heard ?? []);
  heard.current = d?.heard ?? [];
  useEffect(() => {
    const after = last ?? "";
    if (tried.current.after !== after) tried.current = { after, n: 0 };
    const mine = tried.current;
    if (!need || mine.n >= TIMES) return;
    let gone = false;
    let t = window.setTimeout(() => void pick(), last ? NEXT_MS : OPEN_MS);
    async function pick() {
      // (YouTube plays nothing here: none till one does)
      if (REFUSALS.row >= REFUSALS.most) {
        t = window.setTimeout(() => void pick(), AGAIN_MS);
        return;
      }
      mine.n++;
      const { DJ_SONGS } = await import("../../data/djSongs");
      const day = new Date();
      // (never one YouTube wouldn't play here tonight)
      const known = pickKnown(DJ_SONGS.filter((s) => !REFUSED.has(s[0])), heard.current.map((h) => ({ ...h, text: h.text ?? undefined })), zh, day.getMonth() + 1, day.getDate());
      if (gone) return;
      if (known) {
        g("req", { yt: [known[0], known[1], known[2]], auto: true });
        t = window.setTimeout(() => setRound((n) => n + 1), AGAIN_MS);
        return;
      }
      // (a search is the whole site's to spend: once)
      mine.n = TIMES;
      const { SONG_ROWS } = await import("../../data/songs");
      // (the screen's language when nothing tonight was from the song list: 华语, or English)
      const row = pickNext(SONG_ROWS, heard.current, zh ? 0 : 1);
      if (!row || gone) return;
      const hits = await ytSearch(`${row[1]} ${row[2]}`).catch(() => null);
      if (gone || !Array.isArray(hits) || !hits.length) return;
      const h = hits[0];
      g("req", { song: row[0], text: row[1], yt: [h.id, h.t, h.a], auto: true });
    }
    return () => {
      gone = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [need, last, round]);
}
