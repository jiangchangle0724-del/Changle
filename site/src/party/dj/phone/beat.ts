/**
 * The music's beat on a phone (Steve on Dec 2: the look and the motion, upgraded): how long a beat
 * is and when one fell, so the player can pulse with the TV, every phone at the table together.
 * The DJ's own music: the speaker's bars (`grid`). A whole song from YouTube: its own tempo, looked
 * up by its title as the TV's dancer does, counted from its start. None while paused, before the
 * night starts, or for a song file a phone sent (its beat stays on the TV).
 */
import { useEffect, useMemo, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { danceBpm } from "../../../shared/dj/youtube";
import type { DjView } from "../../../shared/protocol";
import { ytBpm } from "./youtube";

export type Beat = { ms: number; at: number };

export function useBeat(v: DjView): Beat | null {
  const d = v.deck;
  const song = d.song;
  const yt = song?.yt ?? null;
  const [tempo, setTempo] = useState<{ yt: string; bpm: number | null } | null>(null);
  useEffect(() => {
    if (!yt) return;
    let gone = false;
    void ytBpm(yt).then((bpm) => {
      if (!gone) setTempo({ yt, bpm });
    });
    return () => {
      gone = true;
    };
  }, [yt]);
  const live = v.phase !== "wait" && v.phase !== "end";
  if (!live || d.paused) return null;
  // (Dec 31: on the song's own beat, once somebody has tapped it: 教她踩拍子)
  if (song?.step) return { ms: 60_000 / danceBpm(song.step.bpm), at: song.at + song.step.first };
  if (song) return yt && tempo?.yt === yt && tempo.bpm ? { ms: 60_000 / danceBpm(tempo.bpm), at: song.at } : null;
  return d.grid ? { ms: 60_000 / d.grid.bpm, at: d.grid.at } : null;
}

/**
 * CSS for a beat: `--beat`, a beat's length, and `--beat-delay`, a negative delay that puts an
 * animation started now on the beat (worked out once per beat: a changed delay on a running
 * animation would move it off the beat). Key the animated element on `key`, so it starts over
 * when the beat changes: a new tempo, or `epoch`, what plays (a song, or the DJ).
 */
export function useBeatStyle(beat: Beat | null, epoch: string): { key: string; style: Record<string, string> | undefined } {
  const { now } = useRoom();
  // (the speaker says its bars again every few seconds, the same beat: a new song or tempo only)
  const key = beat ? `${Math.round(beat.ms)}:${epoch}` : "still";
  const style = useMemo(() => {
    if (!beat) return undefined;
    const into = (((now() - beat.at) % beat.ms) + beat.ms) % beat.ms;
    return { "--beat": `${Math.round(beat.ms)}ms`, "--beat-delay": `${-Math.round(into)}ms` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { key, style };
}
