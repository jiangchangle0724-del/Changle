import { useEffect, useRef } from "react";
import type { DjView } from "../../shared/protocol";
import type { LocalSong } from "./local/LocalDj";
import type { Speaker } from "./speaker/speaker";

/** How fast the DJ lets go into the song, and how slowly it comes back after (as for a YouTube one). */
const LET_GO_S = 0.15;
const BACK_S = 3;
/** a song's sound fading in, and out when it's skipped or paused */
const FADE_S = 0.05;
/** how loud it plays under something else (`low`) */
const LOW = 0.2;

type Playing = { key: string; src: AudioBufferSourceNode; gain: GainNode; stopped: boolean };

/** local runs: what the checks read: the song file playing, from where, and whether it still is */
function told(x: { id: string; local?: string; from: number; length: number } | null) {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as { __phoneSong?: { playing: boolean } };
  if (x) w.__phoneSong = { ...x, playing: true };
  else if (w.__phoneSong) w.__phoneSong = { ...w.__phoneSong, playing: false };
}

/**
 * 真歌时间 for a song file a player's phone sent (Steve on Nov 13: "要允许所有玩家都可以上传自己的歌上
 * 去，不仅是host"): it plays whole in this page's own sound (the music's on already: no tap), from the
 * room's moment for it; the DJ gives way while it plays and comes back after. The next one from a
 * phone is decoded while the one before plays, so it starts on time; one decoded late starts where
 * the room is in it. 暂停 stops it where it is; 播放 carries it on from there. The stage shows its record
 * and its name, as any other song's (tv/Stage.tsx).
 */
export function PhoneSong({ v, crate, speaker, now, done, len, muted, low = false }: { v: DjView; crate: LocalSong[]; speaker: Speaker | null; now: () => number; done: (id: string) => void; len: (id: string, seconds: number) => void; muted: string | null; /** its sound down under something else */ low?: boolean }) {
  const d = v.deck;
  // (a video plays with its own sound, PhoneVideo.tsx; one this browser plays muted gives its sound to this page)
  const song = d.song?.local && (!d.song.video || d.song.id === muted) ? d.song : null;
  const file = song ? (crate.find((c) => c.id === song.local) ?? null) : null;
  const next = d.up?.local && !d.up.video && !d.local ? (crate.find((c) => c.id === d.up!.local) ?? null) : null;
  const held = !!d.paused;
  const ctx = speaker?.ctx ?? null;
  // decoded songs: the one playing and the next (about 100 MB each for four minutes)
  const decoded = useRef(new Map<string, Promise<AudioBuffer | null>>());
  const playing = useRef<Playing | null>(null);
  const away = useRef(false);
  const latest = useRef({ done, now, len, low });
  latest.current = { done, now, len, low };

  const decode = (s: LocalSong): Promise<AudioBuffer | null> => {
    let p = decoded.current.get(s.id);
    if (!p && ctx) {
      p = s.file
        .arrayBuffer()
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null);
      decoded.current.set(s.id, p);
    }
    return p ?? Promise.resolve(null);
  };

  // ready ahead: the one playing and the next; any other let go
  const keepKey = `${file?.id ?? ""}|${next?.id ?? ""}`;
  useEffect(() => {
    for (const id of [...decoded.current.keys()]) if (id !== file?.id && id !== next?.id) decoded.current.delete(id);
    if (next) void decode(next);
    if (file) void decode(file);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keepKey, ctx]);

  const stop = () => {
    const p = playing.current;
    if (!p) return;
    p.stopped = true;
    playing.current = null;
    told(null);
    try {
      const t = p.gain.context.currentTime;
      p.gain.gain.cancelScheduledValues(t);
      p.gain.gain.setTargetAtTime(0, t, FADE_S);
      p.src.stop(t + FADE_S * 5);
    } catch {
      /* already stopped */
    }
  };

  // its moment: play from where the room is in it; skipped, over or paused: stop
  const key = song && file ? `${song.id}@${song.at}` : "";
  useEffect(() => {
    if (!key || held || !ctx || !speaker || !file || !song) {
      stop();
      if (!song && away.current) {
        away.current = false;
        // (straight on with another song, a video: the DJ stays away)
        if (!held && !d.song) speaker?.giveWay(false, BACK_S);
      }
      return;
    }
    // (a fresh speaker, made when the sound stopped: the song goes on in it, from where the room is)
    if (playing.current?.key === key && playing.current.gain.context === ctx) return;
    stop();
    let gone = false;
    void decode(file).then((buf) => {
      if (gone) return;
      if (!buf) {
        latest.current.done(song.id);
        return;
      }
      if (!song.len) latest.current.len(song.id, buf.duration);
      const from = Math.max(0, (latest.current.now() - song.at) / 1000);
      if (from >= buf.duration - 0.5) {
        latest.current.done(song.id);
        return;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.setTargetAtTime(latest.current.low ? LOW : 1, t, FADE_S);
      src.connect(gain).connect(ctx.destination);
      const p: Playing = { key, src, gain, stopped: false };
      src.onended = () => {
        if (p.stopped) return;
        if (playing.current === p) playing.current = null;
        told(null);
        latest.current.done(song.id);
      };
      src.start(t, from);
      playing.current = p;
      away.current = true;
      speaker.giveWay(true, LET_GO_S);
      told({ id: song.id, local: song.local, from, length: buf.duration });
    });
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, held, ctx, speaker, !!file]);

  // its sound down under something else (报幕, the year's last seconds), and back up
  useEffect(() => {
    const g = playing.current?.gain;
    if (g) g.gain.setTargetAtTime(low ? LOW : 1, g.context.currentTime, 0.12);
  }, [low]);

  // the page going: its song with it
  useEffect(
    () => () => {
      stop();
      if (away.current) speaker?.giveWay(false, 0.5);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // (nothing to see here: the stage shows its record and its name, tv/Stage.tsx)
  return null;
}
