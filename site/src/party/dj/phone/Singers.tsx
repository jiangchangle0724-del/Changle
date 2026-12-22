/**
 * 打碟 · 歌手 (Dec 22): the singers we have songs by, a face each, as a KTV's own screen has them. A tap
 * for all of one's songs; each of those starts at once too, no search spent. For a song whose name
 * won't come to mind, and there's more by whoever is asked for most.
 */
import { ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import type { DjSong } from "../../../data/djSongs";
import { haptic } from "../../../lib/sfx";
import { singersOf } from "../../../shared/dj/moods";
import { Cover } from "../art";
import { FACE_FROM } from "./faces";

/** faces at once: four rows of four on a phone */
export const FACES = 16;

export function Singers({ songs, zh, n, pick }: { songs: readonly DjSong[]; zh: boolean; /** faces shown */ n: number; pick: (a: string) => void }) {
  const all = useMemo(() => singersOf(songs, zh, FACE_FROM), [songs, zh]);
  return (
    <ul className="djr-stars">
      {all.slice(0, n).map((x) => (
        <li key={x.a}>
          <button
            type="button"
            className="djr-star"
            aria-label={zh ? `${x.a}，${x.n} 首` : `${x.a}, ${x.n} songs`}
            onClick={() => {
              haptic(8);
              pick(x.a);
            }}
          >
            <Cover yt={x.yt} name={x.a} />
            <b className={/[a-z]{11}/i.test(x.a) ? "is-long" : undefined}>{x.a}</b>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Over one singer's songs: whose they are, and the way back to the rest. */
export function SingerHead({ a, songs, zh, back }: { a: string; songs: readonly DjSong[]; zh: boolean; back: () => void }) {
  const n = songs.length;
  const here = useRef<HTMLDivElement>(null);
  // (their face may have been at the foot of the page; braces: scrollIntoView has a promise to return in newer browsers)
  useEffect(() => {
    here.current?.scrollIntoView({ block: "nearest" });
  }, [a]);
  return (
    <div ref={here} className="djr-star-head">
      <button type="button" className="djr-star-back" aria-label={zh ? "所有歌手" : "All artists"} onClick={back}>
        <ChevronLeft size={24} aria-hidden="true" />
      </button>
      <Cover yt={(songs.find((s) => s[1] === FACE_FROM[a]) ?? songs[0])?.[0]} name={a} />
      <span>
        <b>{a}</b>
        <small>{zh ? `${n} 首，点了就放` : `${n} songs, one tap each`}</small>
      </span>
    </div>
  );
}
