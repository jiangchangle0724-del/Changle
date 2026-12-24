/**
 * 木头人蹦迪 · a round of an online game on this phone or screen (NetFreeze.tsx, TvFreeze.tsx): the
 * server's times on this device's clock, the song on the shared beat, and everything said and heard
 * at the shared moments: the round's trick or pose before the first beat, the cut, a fake stop, the
 * end of the hold.
 */
import { useEffect, useMemo, useRef } from "react";
import { audioRunning, onAudioReset } from "../../lib/audio/engine";
import { haptic, sfx } from "../../lib/sfx";
import { useRoom } from "../../online/RoomContext";
import { songBpm } from "../../shared/engine/games/freezeRound";
import type { FreezeView } from "../../shared/protocol";
import type { Lang } from "../../i18n";
import { perfAt } from "../sensors";
import { atEase, gotcha, woodWave } from "./club/noise";
import { startFreezeGroove, type FreezeGroove } from "./groove";
import { kickAudio } from "./sound";
import { warm } from "./tape";
import { usePart, type Tempo } from "./usePart";
import { loadVoice, roundLead, say, sayRound } from "./voice";

const OLD_BPM: Record<string, number> = { disco: 118, house: 124, funk: 104, electro: 128, hiphop: 90 };

export function useRound(v: FreezeView, lang: Lang, sound: boolean) {
  const { now } = useRoom();
  // (a server from before Dec 23 only names one of the nine it had; one from before Dec 21, a groove)
  const song = v.tune ?? v.song ?? v.groove;
  // the round on this device's clock, worked out once per round
  const tempo = useMemo<Tempo>(() => {
    const at = (t: number | undefined) => (t ? perfAt(t, now()) : undefined);
    return { bpm: v.tune || v.song ? songBpm(song) : (OLD_BPM[v.groove] ?? 120), start: perfAt(v.musicAt, now()), slowAt: at(v.slowAt), slowEnd: at(v.slowEnd), fakeAt: at(v.fakeAt), fakeEnd: at(v.fakeEnd) };
  }, [v.round, v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const cutAt = useMemo(() => perfAt(v.stopAt, now()), [v.stopAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const holdEnds = useMemo(() => perfAt(v.judgeAt, now()), [v.judgeAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const { part, fooled } = usePart(tempo, v.phase === "dance");
  useEffect(() => {
    if (sound) loadVoice(lang);
  }, [sound, lang]);
  // the next round's song, fetched while this one plays; the first while everyone gets ready, once the host has settled on the music
  useEffect(() => {
    if (!sound || v.phase === "end") return;
    const id = window.setTimeout(() => void warm(v.next), v.phase === "ready" ? 1200 : 0);
    return () => window.clearTimeout(id);
  }, [sound, v.phase, v.next]);

  // the cut, once a round: at its time on this device's clock, or when the server says so if that comes first
  const cutDone = useRef(-1);
  const cut = () => {
    if (cutDone.current === v.round) return;
    cutDone.current = v.round;
    sfx.scratch();
    woodWave();
    say("freeze", lang, 0.16);
    haptic([60, 40, 60]);
  };
  const cutNow = useRef(cut);
  cutNow.current = cut;

  // every phone plays the same song and cuts at the same instant
  const restart = useRef<() => void>(() => {});
  useEffect(() => {
    if (!sound || v.phase !== "dance") return;
    const { start, slowAt, slowEnd, fakeAt, fakeEnd } = tempo;
    let h: FreezeGroove | null = null;
    let gone = false;
    const quiet = () => {
      try {
        h?.stop(0.05);
      } catch {
        /* a context being replaced */
      }
      h = null;
    };
    // start on the shared beat, or join it on the next step. Only while the sound runs: a stopped
    // context's clock stands still, and a groove laid on it would play late and out of step
    const play = () => {
      if (gone || !audioRunning() || performance.now() > cutAt - 300) return;
      quiet();
      h = startFreezeGroove(song, { startPerf: start, slowAtPerf: slowAt, slowEndPerf: slowEnd, fakeAtPerf: fakeAt, fakeEndPerf: fakeEnd, round: v.round });
      h?.stopAt(cutAt);
    };
    restart.current = () => void kickAudio().then(play);
    // before the first beat (the server leaves 1.8 s, more with a new trick): stop and start this
    // phone's sound, so a context an iPhone left silent plays again (sound.tsx); then the song, and
    // what there is to say, on every phone at the same moment
    void kickAudio().then(() => {
      play();
      const speak = (start - roundLead({ fresh: v.fresh ?? null, pose: v.pose }) + 250 - performance.now()) / 1000;
      if (!gone && speak > -0.9) sayRound({ fresh: v.fresh ?? null, pose: v.pose }, lang, Math.max(0.02, speak));
    });
    // a phone whose sound was asleep, or whose page was hidden, joins the beat once it is back
    const again = window.setInterval(() => {
      if (!h) play();
    }, 250);
    // the engine replaced a context that wouldn't play: the music goes on, on the new one
    const offReset = onAudioReset(quiet);
    const stop = window.setTimeout(() => cutNow.current(), Math.max(0, cutAt - performance.now()));
    return () => {
      gone = true;
      window.clearInterval(again);
      window.clearTimeout(stop);
      offReset();
      quiet();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, v.phase, v.round, tempo, cutAt]);

  useEffect(() => {
    if (!sound || v.phase !== "dance") return;
    if (part === "slow") say("slow", lang);
    if (fooled) {
      gotcha();
      say("gotcha", lang);
    }
  }, [sound, v.phase, part, fooled, lang]);

  // the hold is over: at ease
  const was = useRef(v.phase);
  useEffect(() => {
    if (v.phase === "ready") cutDone.current = -1;
    if (sound && was.current === "dance" && v.phase === "freeze") cutNow.current();
    if (sound && was.current === "freeze" && (v.phase === "result" || v.phase === "check")) atEase();
    if (sound && was.current !== "end" && v.phase === "end" && v.winner) say("win", lang, 1);
    was.current = v.phase;
  }, [sound, v.phase, v.winner, lang]);

  return { tempo, cutAt, holdEnds, part, fooled, restart };
}
