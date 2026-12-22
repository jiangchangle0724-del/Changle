/**
 * 木头人蹦迪's music: the night's own songs (lib/nightset.ts) and grooves (lib/music.ts), on a step grid
 * that runs at half speed for the slow-motion stretch (慢动作), and drops out for a fake stop (假停). The stretch starts and ends on bar lines (the
 * server picks them online), so every phone slows on the same kick. In the slow part the music goes
 * dark and long, like a tape slowing down; a sweep down marks its start and a sweep up its end.
 */
import { bus, burst, crash, ctxTimeAt, tone } from "../../lib/audio/engine";
import { GROOVES, playStep, type GrooveId, type Style } from "../../lib/music";
import { sectionStyle, SONGS } from "../../lib/nightset";

/** What a round plays, by its name (shared/engine/games/freezeRound.ts FREEZE_SONGS). */
export const styleOf = (id: string): Style => SONGS.find((s) => s.id === id)?.style ?? GROOVES[id as GrooveId] ?? GROOVES.disco;

/**
 * The step grid, in any unit: step `n`'s time from the first beat when `steps` steps from step
 * `from` take twice as long. Kept apart from the sound so the test can check it.
 */
export function slowGrid(stepLen: number, from: number, steps: number) {
  const slow = steps > 0 ? steps : 0;
  const end = from + slow;
  const at = (n: number) => (!slow || n <= from ? n * stepLen : n <= end ? from * stepLen + (n - from) * 2 * stepLen : from * stepLen + slow * 2 * stepLen + (n - end) * stepLen);
  return {
    at,
    /** the first step at or after time `t` */
    after(t: number) {
      if (!slow || t <= from * stepLen) return Math.max(0, Math.ceil(t / stepLen - 1e-9));
      const t1 = from * stepLen + slow * 2 * stepLen;
      if (t <= t1) return from + Math.ceil((t - from * stepLen) / (2 * stepLen) - 1e-9);
      return end + Math.ceil((t - t1) / stepLen - 1e-9);
    },
    /** whether step `n` is a slow one */
    isSlow: (n: number) => slow > 0 && n >= from && n < end,
  };
}

/** The slow stretch in steps, from its times in ms after the first beat (none when `slowEnd` isn't after `slowAt`). */
export function slowSteps(bpm: number, slowAt: number, slowEnd: number) {
  if (!(slowAt > 0 && slowEnd > slowAt)) return { from: 0, steps: 0 };
  const stepMs = 60000 / bpm / 4;
  return { from: Math.round(slowAt / stepMs), steps: Math.round((slowEnd - slowAt) / (2 * stepMs)) };
}

export type FreezeGroove = { stop: (fade?: number) => void; stopAt: (perfMs: number) => void };

/**
 * Play a groove from `startPerf` (its first beat, performance.now ms), slowing between `slowAtPerf`
 * and `slowEndPerf` if given. A phone that comes in late joins on the next step.
 */
export function startFreezeGroove(id: string, o: { startPerf: number; slowAtPerf?: number; slowEndPerf?: number; fakeAtPerf?: number; fakeEndPerf?: number; volume?: number }): FreezeGroove | null {
  const b = bus();
  if (!b) return null;
  const s = styleOf(id);
  // two bars of groove, then the tune comes in over it
  const opening = sectionStyle(s, { loops: 1, mute: ["lead"] });
  const stepS = 60 / s.bpm / 4;
  const sl = o.slowAtPerf && o.slowEndPerf ? slowSteps(s.bpm, o.slowAtPerf - o.startPerf, o.slowEndPerf - o.startPerf) : { from: 0, steps: 0 };
  const grid = slowGrid(stepS, sl.from, sl.steps);
  const out = b.c.createGain();
  out.gain.value = s.gain * (o.volume ?? 1);
  out.connect(b.music);
  // the slow part plays through a low-pass: muffled, as if heard under water
  const dark = b.c.createBiquadFilter();
  dark.type = "lowpass";
  dark.frequency.value = 850;
  dark.Q.value = 0.9;
  dark.connect(out);
  const originCtx = ctxTimeAt(b, o.startPerf);
  // the fake stop: everything gone at once, and back at once, still on the beat
  if (o.fakeAtPerf && o.fakeEndPerf) {
    const [off, on] = [ctxTimeAt(b, o.fakeAtPerf), ctxTimeAt(b, o.fakeEndPerf)];
    const g = out.gain;
    if (on > b.c.currentTime) {
      if (off > b.c.currentTime) g.setValueAtTime(g.value, off);
      g.setTargetAtTime(0, Math.max(b.c.currentTime, off), 0.012);
      g.setValueAtTime(s.gain * (o.volume ?? 1), on);
      crash(b, { at: on, abs: true, dest: out, peak: 0.16, decay: 1 });
    }
  }
  const now = b.c.currentTime;
  let step = originCtx < now + 0.02 ? grid.after(now + 0.03 - originCtx) : 0;
  let stopCtx = Infinity;
  let dead = false;
  const timer = window.setInterval(() => {
    if (dead) return;
    const horizon = b.c.currentTime + 0.14;
    for (;;) {
      const t = originCtx + grid.at(step);
      if (t >= horizon) break;
      if (t >= stopCtx) {
        finish();
        return;
      }
      const slow = grid.isSlow(step);
      const len = slow ? stepS * 2 : stepS;
      if (sl.steps && step === sl.from) {
        // the tape slows: a sweep down
        tone(b, { at: t, abs: true, dest: out, f: 700, f2: 90, glide: 0.8, type: "triangle", peak: 0.16, attack: 0.01, decay: 0.8, wet: 0.3 });
        burst(b, { at: t, abs: true, dest: out, dur: 0.7, attack: 0.05, f: 2400, f2: 260, q: 1.1, peak: 0.12, wet: 0.35 });
      }
      if (sl.steps && step === sl.from + sl.steps - 1) {
        // and speeds up again, over the last slow step
        const dur = originCtx + grid.at(step + 1) - t;
        burst(b, { at: t, abs: true, dest: out, dur, attack: dur * 0.8, f: 300, f2: 2600, q: 1.2, peak: 0.12, wet: 0.3 });
      }
      const swing = step % 2 === 1 ? (s.swing ?? 0) * len : 0;
      playStep(b, step < 32 ? opening : s, step, t + swing, len, slow ? dark : out);
      step++;
    }
  }, 25);
  function finish() {
    dead = true;
    window.clearInterval(timer);
    window.setTimeout(() => {
      out.disconnect();
      dark.disconnect();
    }, 2500);
  }
  return {
    stop(fade = 0.02) {
      if (dead) return;
      const t = b.c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, fade);
      stopCtx = t;
      finish();
    },
    stopAt(perfMs: number) {
      if (dead) return;
      const t = Math.max(b.c.currentTime, ctxTimeAt(b, perfMs));
      stopCtx = t;
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.setTargetAtTime(0, t, 0.012);
      window.setTimeout(() => finish(), Math.max(0, perfMs - performance.now()) + 200);
    },
  };
}
