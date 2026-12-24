/** 木头人蹦迪 · choosing the music, in the settings: everything mixed, one kind of it, or one song; a song plays a few bars when it's tapped. */
import { Music as Note } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { unlockAudio } from "../../lib/audio/engine";
import { SONG_KINDS } from "../../shared/engine/games/freezeRound";
import { useStore } from "../../store";
import { startFreezeGroove, type FreezeGroove } from "./groove";
import { kindOf, MUSIC_KINDS, songName, songsOf } from "./songs";
import { warm } from "./tape";

/** how much of a song is heard before it fades */
const TASTE_MS = 9000;

/** Play a few bars of a song: which one was asked for (null: none), whether it's here yet, and the way to start and stop it. */
function useTaste() {
  const [on, setOn] = useState<{ id: string; heard: boolean } | null>(null);
  const now = useRef<{ id: string; groove: FreezeGroove | null; timer: number } | null>(null);
  const stop = useCallback(() => {
    if (!now.current) return;
    window.clearTimeout(now.current.timer);
    now.current.groove?.stop(0.12);
    now.current = null;
    setOn(null);
  }, []);
  const play = useCallback(
    (id: string) => {
      stop();
      unlockAudio();
      const mine = { id, groove: null as FreezeGroove | null, timer: 0 };
      now.current = mine;
      setOn({ id, heard: false });
      // (its own recording or nothing: what stands in for it in a round is another tune)
      void warm(id, true).then(() => {
        if (now.current !== mine) return;
        mine.groove = startFreezeGroove(id, { startPerf: performance.now() + 90 });
        if (!mine.groove) return stop();
        mine.timer = window.setTimeout(stop, TASTE_MS);
        setOn({ id, heard: true });
      });
    },
    [stop],
  );
  useEffect(() => stop, [stop]);
  return { on, play, stop };
}

export function MusicChoice({ music, onPick }: { music: string; onPick: (music: string) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const kind = kindOf(music);
  const taste = useTaste();
  const box = useRef<HTMLElement>(null);
  // the sheet it's in stays on the page when it's closed: the music stops with it
  useEffect(() => {
    const sheet = box.current?.closest("dialog");
    sheet?.addEventListener("close", taste.stop);
    return () => sheet?.removeEventListener("close", taste.stop);
  }, [taste.stop]);
  const pick = (next: string) => {
    taste.stop();
    onPick(next);
  };
  return (
    <section className="set-item fz-music" ref={box}>
      <h3 className="set-label">{zh ? "音乐" : "Music"}</h3>
      <div className="fz-kinds" role="group" aria-label={zh ? "哪种音乐" : "Kind of music"}>
        <button type="button" className="chip" aria-pressed={!kind} onClick={() => pick("mix")}>
          {zh ? "随机换" : "Mix it up"}
        </button>
        {SONG_KINDS.map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => pick(k)}>
            {zh ? MUSIC_KINDS[k].zh : MUSIC_KINDS[k].en}
          </button>
        ))}
      </div>
      {kind && (
        <div className="picker fz-songs" role="group" aria-label={zh ? "哪一首" : "Which song"}>
          {songsOf(kind).map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip ${taste.on?.id !== s.id ? "" : taste.on.heard ? "is-heard" : "is-coming"}`}
              aria-pressed={music === s.id}
              onClick={() => {
                // (tapped again: back to all of its kind)
                if (music === s.id) return pick(kind);
                onPick(s.id);
                taste.play(s.id);
              }}
            >
              <Bars />
              {zh ? s.name.zh : s.name.en}
            </button>
          ))}
        </div>
      )}
      <p className="set-note">
        {!kind
          ? zh
            ? "两轮换一首，换着种类放"
            : "A new song every two rounds, a different kind each time"
          : songName(music)
            ? zh
              ? "整局都放这首。再点一下，这一类轮着放"
              : "This one all game. Tap it again to play through them all"
            : zh
              ? "这几首轮着放。点一首先听听，整局就放它"
              : "Plays through these. Tap one to hear it and keep it for the game"}
      </p>
    </section>
  );
}

const Bars = () => (
  <span className="fz-bars" aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
);

/** What's playing, by its name. */
export function NowPlaying({ song }: { song: string }) {
  const { lang } = useStore();
  const name = songName(song);
  if (!name) return null;
  return (
    <span className="fz-playing">
      <Note size={15} aria-hidden="true" />
      {lang === "zh" ? name.zh : name.en}
    </span>
  );
}
