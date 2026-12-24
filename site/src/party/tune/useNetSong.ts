/**
 * An online game's song, on a phone or the big screen: the same preview from the same second as every
 * other one at the table, the same seconds of it (一秒猜歌), or the same tune's notes; and where the
 * needle is, off the server's clock, so every record at the table stands the same way.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Tune } from "../../data/tunes";
import { beatIndexAt, beatsFor } from "../../lib/beats";
import type { TuneHandle } from "../../lib/music";
import { forgetPreviews, loadPreview } from "../../lib/preview";
import { useRoom } from "../../online/RoomContext";
import type { TuneView } from "../../shared/protocol";
import { perfAt } from "../sensors";
import type { DeckLive } from "./Deck";
import { needleDrop } from "./deckSound";
import { clipSeconds, playClip, playSnippets, stageNow, startSong, useSnippetOn, useSongAudio } from "./parts";

/** the arm's way over */
const ARM_MS = 560;

/** the seconds each price lasts to, as the server deals them out (engine/games/tune.ts) */
const spansOf = (v: TuneView) => (v.mode === "melody" ? [8, 18, 34] : v.snap ? [6, 13, v.quiz ? 20 : 25] : v.quiz ? [6, 13, 20] : [8, 18, 29.5]);

export function useNetSong(v: TuneView, sound: boolean) {
  const { now } = useRoom();
  const songs = v.mode === "songs";
  const melody = v.mode === "melody";
  const djMode = v.mode === "dj";
  const ours = !!v.ours;
  const phase = useRef(v.phase);
  phase.current = v.phase;

  /* ---------- songs ---------- */

  const audio = useSongAudio(songs && sound ? v.audio : null);
  useEffect(() => {
    if (songs && sound && v.pre) void loadPreview(v.pre);
  }, [songs, sound, v.pre]);
  // decoded songs are big: none kept for melodies, after the last song, or once the game is left
  useEffect(() => {
    if (!songs || v.phase === "end") forgetPreviews();
  }, [songs, v.phase]);
  useEffect(() => () => forgetPreviews(), []);
  const canPlay = audio.status === "ready" || audio.status === "failed";
  const beats = useMemo(() => (audio.url && audio.buf ? beatsFor(audio.url, audio.buf) : null), [audio.url, audio.buf]);
  const snapKey = v.snap ? `${v.stageAt.join(",")}|${v.endsAt}|${v.hook}` : "";
  useEffect(() => {
    if (!songs || v.phase !== "listen" || !canPlay) return;
    // (a hand on the record: its pitch falls away; on to the reveal, it only hands over)
    const stop = (h: ReturnType<typeof startSong>, fade: number) => (phase.current === "answer" ? h?.stop(0.26, true) : h?.stop(fade));
    if (v.snap) {
      const hs = playSnippets(audio, v.stageAt, v.endsAt, v.hook, now());
      return () => hs.forEach((h) => stop(h, 0.08));
    }
    // picking up after a wrong answer: back up to speed, all the phones together
    const h = startSong(audio, { startPerf: perfAt(v.startAt, now()), offset: 0, wind: now() > v.startAt + 400 ? 0.34 : 0 });
    return () => stop(h, 0.12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs, v.phase, canPlay, audio.url, v.startAt, snapKey]);
  // at the reveal the song plays on from where it stopped
  useEffect(() => {
    if (!songs || v.phase !== "reveal" || !canPlay) return;
    const from = v.revealPos / 1000;
    let h = startSong(audio, { offset: from, seconds: ours ? undefined : 9, fadeIn: 0.35 });
    // (一人一首: whose it was takes them longer than what may be left of the song: round again from the top)
    const left = (audio.buf?.duration ?? 29.9) - from;
    const again = ours && left < 25 ? window.setTimeout(() => (h = startSong(audio, { offset: 0, fadeIn: 0.6 })), Math.max(0, left * 1000 - 150)) : 0;
    return () => {
      window.clearTimeout(again);
      h?.stop(0.5);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs, v.phase, v.round, canPlay, audio.url]);

  /* ---------- melodies: the server sends the notes, not which tune they are ---------- */

  const clip = useMemo<Tune | null>(() => (v.clip ? { title: { zh: "", en: "" }, bpm: v.clip.bpm, notes: v.clip.notes, up: v.clip.up } : null), [v.clip?.bpm, v.clip?.notes, v.clip?.up]);
  const stageKey = v.stageAt.join(",");
  const listening = melody && v.phase === "listen" && !!clip;
  useEffect(() => {
    if (!sound || !listening || !clip) return;
    const handles: (TuneHandle | null)[] = [];
    const current = stageNow(v.stageAt, now());
    v.stageAt.forEach((at, i) => {
      const lead = at - now();
      if (lead > 0) handles.push(playClip(clip, i, perfAt(at, now())));
      else if (i === current && -lead < clipSeconds(clip, i) * 1000 + 4000) handles.push(playClip(clip, i));
    });
    return () => handles.forEach((h) => h?.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, listening, clip, v.round, stageKey]);
  // the reveal plays the whole phrase once, as a little victory lap
  useEffect(() => {
    if (!sound || !melody || v.phase !== "reveal" || !clip) return;
    const h = playClip(clip, 2);
    return () => h?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, melody, v.phase, v.round]);

  /* ---------- the clock of the song: which price, whether it has started ---------- */

  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (v.phase !== "listen") return;
    setStage(stageNow(v.stageAt, now()));
    const timers = v.stageAt.map((at, i) => window.setTimeout(() => setStage(i), Math.max(0, at - now())));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, stageKey]);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (v.phase !== "listen" || djMode) return setStarted(v.phase === "answer" || djMode);
    const at = v.stageAt[0] ?? 0;
    setStarted(now() >= at);
    const id = window.setTimeout(() => setStarted(true), Math.max(0, at - now()));
    // the needle comes down as the song starts (not when it only picks up again)
    const drop = at - now() > 300 && sound ? window.setTimeout(needleDrop, Math.max(0, at - now() - 110)) : 0;
    return () => (window.clearTimeout(id), window.clearTimeout(drop));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, stageKey, djMode, sound]);
  // one second: the record turns while a snippet plays
  const snipOn = useSnippetOn(songs && v.snap && v.phase === "listen", v.stageAt, v.endsAt, now);
  const hearing = v.phase === "listen" && (songs && v.snap ? snipOn : started);

  /* ---------- the needle, and the beat ---------- */

  const spans = spansOf(v);
  const bands = useMemo(() => spans.map((x) => x / spans[2]), [spans[0], spans[1], spans[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = useRef<number | null>(null);
  const live = (): DeckLive => {
    if (v.phase === "ready" || v.phase === "end") return { turning: false, at: null };
    // (the host's own songs: on, and nobody here knows how far)
    if (djMode) return { turning: v.phase === "listen", at: 0.3 };
    if (v.phase === "reveal") return { turning: true, at: rest.current ?? bands[0] };
    const t = v.phase === "answer" ? (v.pausedAt ?? now()) : now();
    const first = v.stageAt[0] ?? t;
    if (t < first) return { turning: t > first - 1500, at: (rest.current = t > first - ARM_MS ? 0 : null) };
    const s = stageNow(v.stageAt, t);
    const a = v.stageAt[s];
    const b = v.stageAt[s + 1] ?? v.endsAt;
    const lo = s ? bands[s - 1] : 0;
    return { turning: hearing, at: (rest.current = lo + (bands[s] - lo) * Math.max(0, Math.min(1, (t - a) / Math.max(1, b - a)))) };
  };
  /** seconds into the preview now (null: nothing playing) */
  const revealAt = useMemo(() => performance.now(), [v.phase === "reveal", v.round]); // eslint-disable-line react-hooks/exhaustive-deps
  const pos = () => {
    if (songs && v.phase === "reveal") return v.revealPos / 1000 + (performance.now() - revealAt) / 1000;
    if (!hearing || djMode) return null;
    if (melody) return (now() - (v.stageAt[stage] ?? 0)) / 1000;
    return v.snap ? v.hook / 1000 + (now() - v.stageAt[stageNow(v.stageAt, now())]) / 1000 : (now() - v.startAt) / 1000;
  };
  /** the beat they dance to: how long it is, and how long ago one fell */
  const beat = useMemo(() => {
    const len = beats?.beats.length ? 60 / beats.bpm : melody && v.clip ? 60 / v.clip.bpm : 0;
    if (!len) return null;
    const at = pos();
    if (at === null) return null;
    if (!beats?.beats.length) return { len: len < 0.42 ? len * 2 : len, since: at % len };
    return { len, since: Math.max(0, at - beats.beats[Math.max(0, beatIndexAt(beats.beats, at))]) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats, melody, v.clip?.bpm, hearing, v.phase, v.round]);
  /** beats into the song, for the big screen's floor (NaN: no music) */
  const beatNow = () => {
    const at = pos();
    if (at === null || !(hearing || v.phase === "reveal")) return NaN;
    if (beats?.beats.length) return Math.max(0, ((at - beats.beats[0]) * beats.bpm) / 60);
    if (melody && v.clip) return Math.max(0, (at * v.clip.bpm) / 60);
    // (a screen with the sound off doesn't know the song's own: an easy one)
    return Math.max(0, (at * 104) / 60);
  };

  return { songs, melody, djMode, audio, beats, stage, started, hearing, bands, live, beat, beatNow };
}
