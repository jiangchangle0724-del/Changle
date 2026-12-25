import { useEffect, useRef, useState } from "react";
import type { DjView } from "../../shared/protocol";
import type { LocalSong } from "./local/LocalDj";
import type { Speaker } from "./speaker/speaker";

/** How fast the DJ lets go into it, and how slowly it comes back after (as for a phone's song, PhoneSong.tsx). */
const LET_GO_S = 0.15;
const BACK_S = 3;
/** nothing playing this long after its moment: this browser can't, the next song comes on */
const STUCK_MS = 12_000;
/** the picture this far from its sound (or from the room, after 快进) jumps; a little off, it catches up by itself */
const JUMP_S = 0.5;

/** local runs: what the checks read: the video on, where it is, whose sound */
function told(x: { id: string; muted: boolean } | null, el?: HTMLVideoElement | null) {
  if (!import.meta.env.DEV) return;
  (window as unknown as { __phoneVideo?: unknown }).__phoneVideo = x && el ? { ...x, el } : null;
}

/**
 * A video a phone sent, or one of this computer's own, with its picture (Steve on Dec 22: "另外我自己上传的
 * MP4视频为什么直接没了"; before, only its sound played, its record on the stage): in the middle, where a
 * YouTube one plays, or over the whole TV. It plays from this browser's shelf (local/shelf.ts), never
 * from the internet, from the room's moment for it; 暂停, 快进 and the bar move it as any other song.
 * With its own sound; a browser that wants a tap for that (Safari) plays it muted, and its sound
 * comes out of this page's own, which is on already (`onMute`: PhoneSong.tsx plays it).
 */
export function PhoneVideo({
  v,
  crate,
  speaker,
  now,
  done,
  len,
  muted,
  onMute,
  low = false,
}: {
  v: DjView;
  crate: LocalSong[];
  speaker: Speaker | null;
  now: () => number;
  done: (id: string) => void;
  len: (id: string, seconds: number) => void;
  /** the song whose own sound this browser wouldn't play */
  muted: string | null;
  onMute: (id: string) => void;
  /** its sound down under something else (the year's last seconds) */
  low?: boolean;
}) {
  const d = v.deck;
  const song = d.song?.local && d.song.video ? d.song : null;
  const file = song ? (crate.find((c) => c.id === song.local) ?? null) : null;
  const held = !!d.paused;
  const el = useRef<HTMLVideoElement>(null);
  const wash = useRef<HTMLCanvasElement>(null);
  const away = useRef(false);
  const [seen, setSeen] = useState(false);
  const latest = useRef({ done, now, len, song, speaker, onMute, held });
  latest.current = { done, now, len, song, speaker, onMute, held };
  const place = () => {
    const s = latest.current.song;
    return s ? Math.max(0, (latest.current.now() - s.at) / 1000) : 0;
  };

  // its file, while it's on (the page's own address for it, let go after)
  const fileId = file?.id ?? "";
  useEffect(() => {
    const x = el.current;
    if (!x || !file) return;
    const url = URL.createObjectURL(file.file);
    x.src = url;
    x.load();
    setSeen(false);
    return () => {
      x.pause();
      x.removeAttribute("src");
      x.load();
      URL.revokeObjectURL(url);
      told(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId]);

  // its moment, 暂停 and 播放, 快进 and the bar
  const songId = song?.id ?? "";
  const quiet = !!songId && muted === songId;
  useEffect(() => {
    const x = el.current;
    if (!x) return;
    if (!song || !file) {
      if (away.current) {
        away.current = false;
        // (straight on with another song: the DJ stays away)
        if (!latest.current.held && !d.song) speaker?.giveWay(false, BACK_S);
      }
      return;
    }
    if (held) {
      x.pause();
      return;
    }
    const go = () => {
      const at = place();
      if (Number.isFinite(x.duration) && x.duration > 0 && at >= x.duration - 0.3) return latest.current.done(song.id);
      if (Math.abs(x.currentTime - at) > JUMP_S) x.currentTime = at;
      x.muted = quiet;
      void x.play().catch((e: unknown) => {
        // (this browser wants a tap before a video plays with sound: the picture alone, the sound from this page's own)
        if ((e as { name?: string })?.name === "NotAllowedError" && !x.muted) latest.current.onMute(song.id);
      });
    };
    if (x.readyState >= 1) go();
    else x.addEventListener("loadedmetadata", go, { once: true });
    // nothing yet a good while on: not one this browser plays
    const stuck = window.setTimeout(() => {
      if (x.readyState < 2) latest.current.done(song.id);
    }, STUCK_MS);
    return () => {
      x.removeEventListener("loadedmetadata", go);
      window.clearTimeout(stuck);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId, song?.at, held, !!file, quiet, speaker]);

  // muted, its sound from this page: the picture kept with it
  useEffect(() => {
    if (!quiet || held) return;
    const id = window.setInterval(() => {
      const x = el.current;
      if (!x || x.paused || x.readyState < 2) return;
      const off = place() - x.currentTime;
      if (Math.abs(off) > JUMP_S) x.currentTime = place();
      x.playbackRate = Math.abs(off) < 0.05 ? 1 : 1 + Math.max(-0.06, Math.min(0.06, off));
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiet, held, songId]);

  useEffect(() => {
    if (el.current) el.current.volume = low ? 0.15 : 1;
  }, [low, songId]);

  // a phone's upright video: its own colours either side of it, not black
  useEffect(() => {
    if (!songId || !seen) return;
    const paint = () => {
      const x = el.current;
      const c = wash.current?.getContext("2d");
      if (!x || !c || x.readyState < 2 || !x.videoWidth) return;
      const w = c.canvas.width;
      const h = c.canvas.height;
      const k = Math.max(w / x.videoWidth, h / x.videoHeight);
      c.drawImage(x, (w - x.videoWidth * k) / 2, (h - x.videoHeight * k) / 2, x.videoWidth * k, x.videoHeight * k);
    };
    paint();
    const id = window.setInterval(paint, 500);
    return () => window.clearInterval(id);
  }, [songId, seen]);

  // the page going: the DJ back
  useEffect(
    () => () => {
      if (away.current) latest.current.speaker?.giveWay(false, 0.5);
    },
    [],
  );

  const on = !!song && !!file;
  return (
    <section className={`tvx-film${on ? " is-on" : ""}${on && v.full ? " is-full" : ""}`} aria-hidden="true">
      <canvas ref={wash} width={16} height={9} />
      <video
        ref={el}
        playsInline
        preload="auto"
        disablePictureInPicture
        tabIndex={-1}
        onDurationChange={(e) => {
          const s = latest.current.song;
          const sec = e.currentTarget.duration;
          if (s && !s.len && Number.isFinite(sec) && sec > 0) latest.current.len(s.id, sec);
        }}
        onPlaying={(e) => {
          const s = latest.current.song;
          if (!s) return;
          setSeen(true);
          told({ id: s.id, muted: e.currentTarget.muted }, e.currentTarget);
          // (muted, PhoneSong.tsx has the DJ give way as it plays the sound)
          if (e.currentTarget.muted) return;
          away.current = true;
          latest.current.speaker?.giveWay(true, LET_GO_S);
        }}
        onEnded={() => {
          const s = latest.current.song;
          if (s) latest.current.done(s.id);
        }}
        onError={(e) => {
          const s = latest.current.song;
          // (its address taken away, not a file it can't play)
          if (s && e.currentTarget.getAttribute("src")) latest.current.done(s.id);
        }}
      />
    </section>
  );
}
