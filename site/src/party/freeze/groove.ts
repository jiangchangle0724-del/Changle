/**
 * 木头人蹦迪's music. A round plays a song from its first beat, at half speed for the slow-motion stretch
 * (慢动作) and gone for a moment at a fake stop (假停). The stretch starts and ends on bar lines (the server
 * picks them online), so every phone slows on the same kick: the music goes dark and long, like a tape
 * slowing down, with a sweep down into it and a sweep up out of it.
 *
 * Most songs are recordings (tape.ts). The club's nine are played live, step by step: the night's own
 * songs (lib/nightset.ts) and grooves (lib/music.ts). They also stand in for a recording that isn't here
 * yet, at its tempo, until the bar line after it arrives: there is always music to dance to.
 */
import { bus, burst, crash, ctxTimeAt, tone } from "../../lib/audio/engine";
import { GROOVES, playStep, type GrooveId, type Style } from "../../lib/music";
import { sectionStyle, SONGS } from "../../lib/nightset";
import { FREEZE_SONGS, olden, sectionOf, songBpm } from "../../shared/engine/games/freezeRound";
import { playTape, tapeOf, warm, type Tape } from "./tape";

/** What is played live for a song: itself, one of the club's nine; or the nearest of them, at the song's tempo. (An old page's server may still name a groove.) */
export function styleOf(id: string): Style {
  const live = (x: string) => SONGS.find((s) => s.id === x)?.style ?? GROOVES[x as GrooveId];
  return live(id) ?? (FREEZE_SONGS.some((s) => s.id === id) ? { ...live(olden(id).song), bpm: songBpm(id) } : GROOVES.disco);
}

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
type Round = { startPerf: number; slowAtPerf?: number; slowEndPerf?: number; fakeAtPerf?: number; fakeEndPerf?: number; volume?: number; /** which one it is: it picks the part of the song (sectionOf) */ round?: number };
/** one way of playing the round, from a moment on the context's clock to another */
type Playing = { end: (t: number, fade: number) => void };

/** what makes the recordings as loud as the live music, out of the phone's speaker */
const TAPE_GAIN = 1.25;

/**
 * Play a song from `startPerf` (its first beat, performance.now ms), slowing between `slowAtPerf` and
 * `slowEndPerf` if given. A phone that comes in late joins on the beat.
 */
export function startFreezeGroove(id: string, o: Round): FreezeGroove | null {
  const b = bus();
  if (!b) return null;
  const { c } = b;
  const bpm = styleOf(id).bpm;
  const stepS = 60 / bpm / 4;
  const origin = ctxTimeAt(b, o.startPerf);
  const slow = o.slowAtPerf && o.slowEndPerf ? slowSteps(bpm, o.slowAtPerf - o.startPerf, o.slowEndPerf - o.startPerf) : { from: 0, steps: 0 };
  const grid = slowGrid(stepS, slow.from, slow.steps);
  const out = c.createGain();
  const full = o.volume ?? 1;
  out.gain.value = full;
  out.connect(b.music);
  let over = false;
  let cut = Infinity;
  // the sounds laid over the music are made just before they're heard: the round may be cut before that
  const near = (t: number, make: () => void) => void window.setTimeout(() => !over && t < cut && t > c.currentTime - 0.05 && make(), Math.max(0, (t - c.currentTime - 0.15) * 1000));
  // the fake stop: everything gone at once, and back at once, still on the beat
  if (o.fakeAtPerf && o.fakeEndPerf) {
    const [off, on] = [ctxTimeAt(b, o.fakeAtPerf), ctxTimeAt(b, o.fakeEndPerf)];
    const g = out.gain;
    if (on > c.currentTime) {
      if (off > c.currentTime) g.setValueAtTime(full, off);
      g.setTargetAtTime(0, Math.max(c.currentTime, off), 0.012);
      g.setValueAtTime(full, on);
      near(on, () => crash(b, { at: on, abs: true, dest: out, peak: 0.16, decay: 1 }));
    }
  }
  if (slow.steps) {
    // it slows: a sweep down
    const down = origin + grid.at(slow.from);
    near(down, () => {
      tone(b, { at: down, abs: true, dest: out, f: 700, f2: 90, glide: 0.8, type: "triangle", peak: 0.16, attack: 0.01, decay: 0.8, wet: 0.3 });
      burst(b, { at: down, abs: true, dest: out, dur: 0.7, attack: 0.05, f: 2400, f2: 260, q: 1.1, peak: 0.12, wet: 0.35 });
    });
    // and speeds up again: one up, over the last slow step
    const [up, dur] = [origin + grid.at(slow.from + slow.steps - 1), stepS * 2];
    near(up, () => burst(b, { at: up, abs: true, dest: out, dur, attack: dur * 0.8, f: 300, f2: 2600, q: 1.2, peak: 0.12, wet: 0.3 }));
  }

  const onTape = (tape: Tape, from: number): Playing => {
    const g = c.createGain();
    g.gain.value = TAPE_GAIN;
    g.connect(out);
    const bar = tape.starts[sectionOf(o.round ?? 1, tape.starts.length)] ?? 0;
    const p = playTape(b, g, tape, { origin, bar, slow: slow.steps ? grid.at(slow.from) : 0, end: slow.steps ? grid.at(slow.from + slow.steps) : 0, from });
    return {
      end(t, fade) {
        g.gain.setValueAtTime(TAPE_GAIN, t);
        g.gain.setTargetAtTime(0, t, fade);
        p.stop(t + fade * 8 + 0.05);
      },
    };
  };

  const live = (): Playing => {
    const s = styleOf(id);
    // two bars of groove, then the tune comes in over it
    const opening = sectionStyle(s, { loops: 1, mute: ["lead"] });
    const g = c.createGain();
    g.gain.value = s.gain;
    g.connect(out);
    // the slow part plays through a low-pass: muffled, as if heard under water
    const dark = c.createBiquadFilter();
    dark.type = "lowpass";
    dark.frequency.value = 850;
    dark.Q.value = 0.9;
    dark.connect(g);
    let step = origin < c.currentTime + 0.02 ? grid.after(c.currentTime + 0.03 - origin) : 0;
    let until = Infinity;
    const timer = window.setInterval(() => {
      const horizon = c.currentTime + 0.14;
      for (;;) {
        const t = origin + grid.at(step);
        if (t >= horizon) break;
        if (t >= until - 0.001) {
          window.clearInterval(timer);
          return;
        }
        const len = grid.isSlow(step) ? stepS * 2 : stepS;
        const swing = step % 2 === 1 ? (s.swing ?? 0) * len : 0;
        playStep(b, step < 32 ? opening : s, step, t + swing, len, grid.isSlow(step) ? dark : g);
        step++;
      }
    }, 25);
    return {
      end(t, fade) {
        until = Math.min(until, t);
        g.gain.setValueAtTime(s.gain, t);
        g.gain.setTargetAtTime(0, t, fade);
      },
    };
  };

  const tape = tapeOf(id);
  let now = tape ? onTape(tape, 0) : live();
  // the recording arrives while its stand-in plays: it takes over at the next bar line
  if (!tape)
    void warm(id, true).then((t) => {
      if (!t || over) return;
      const at = origin + grid.at(Math.ceil(grid.after(c.currentTime + 0.12 - origin) / 16) * 16);
      if (at > cut - 1) return;
      const was = now;
      now = onTape(t, at);
      was.end(at, 0.006);
      if (cut < Infinity) now.end(cut, 0.012);
    });
  const finish = (t: number, fade: number) => {
    cut = t;
    now.end(t, fade);
    window.setTimeout(
      () => {
        over = true;
        out.disconnect();
      },
      (t - c.currentTime) * 1000 + 2500,
    );
  };
  return {
    stop(fade = 0.02) {
      if (over) return;
      over = true;
      const t = c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, fade);
      finish(t, fade);
    },
    stopAt(perfMs: number) {
      if (over) return;
      const t = Math.max(c.currentTime, ctxTimeAt(b, perfMs));
      out.gain.setValueAtTime(full, t);
      out.gain.setTargetAtTime(0, t, 0.012);
      finish(t, 0.012);
    },
  };
}
