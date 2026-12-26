import { useEffect, useRef, useState } from "react";
import { audioRunning } from "../../lib/audio/engine";
import { haptic, sfx } from "../../lib/sfx";
import { CUE_MS, gearAt, LONGEST, type Gear, type Stretch } from "../../shared/spill/rules";
import { kickAudio } from "../freeze/sound";
import { cue, startTune } from "./sound";

export type Beat = { gear: Gear | null; /** the change that is half a second away */ soon: Gear | null; /** 3, 2, 1 before the music */ count: number };
const NONE: Beat = { gear: null, soon: null, count: 0 };

/**
 * A round's two gears on this device's clock (`start`: performance time the music begins at): the tune, the cue
 * half a second before a change, and which gear it is now. `music`: this is the one that plays the tune; the
 * others only sound the cues, in time with it.
 */
export function useGears({ on, start, stretches, music, sound, onChange }: { on: boolean; start: number; stretches: Stretch[]; music: boolean; sound: boolean; onChange?: (g: Gear) => void }) {
  const [beat, setBeat] = useState<Beat>(NONE);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    if (!on) return setBeat(NONE);
    let was: Beat = NONE;
    let cued = -1;
    const tick = () => {
      const ms = performance.now() - start;
      const { gear, next } = gearAt(stretches, ms);
      const to = stretches.find((s) => s.at === next)?.gear ?? null;
      const soon = ms >= 0 && next - ms <= CUE_MS ? to : null;
      const count = ms < 0 ? Math.min(3, Math.ceil(-ms / 1000)) : 0;
      const is: Beat = { gear: ms < 0 ? null : gear, soon, count };
      if (soon && cued !== next) {
        cued = next;
        if (sound) cue(soon);
      }
      if (is.gear === was.gear && is.soon === was.soon && is.count === was.count) return;
      if (is.count && is.count !== was.count && sound) sfx.countdown(is.count);
      if (is.gear && is.gear !== was.gear) {
        haptic(is.gear === "slow" ? [90] : [25, 40, 25]);
        if (was.gear) change.current?.(is.gear);
      }
      was = is;
      setBeat(is);
    };
    tick();
    const id = window.setInterval(tick, 30);
    return () => window.clearInterval(id);
  }, [on, start, stretches, sound]);

  useEffect(() => {
    if (!on || !music || !sound) return;
    let stop: (() => void) | null = null;
    let gone = false;
    const play = () => {
      if (gone) return;
      stop = startTune(stretches.map((s, i) => ({ from: start + s.at, to: start + (stretches[i + 1]?.at ?? LONGEST + 5000), gear: s.gear })));
    };
    // (an iPhone can say its sound runs while it plays nothing: stopped and started before the first note)
    if (audioRunning() && performance.now() < start - 700) void kickAudio().then(play);
    else play();
    return () => {
      gone = true;
      stop?.();
    };
  }, [on, music, sound, start, stretches]);
  return beat;
}
