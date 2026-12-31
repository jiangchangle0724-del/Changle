import { useEffect, useRef, useState, type RefObject } from "react";
import { burst, bus, crash, ctxTimeAt, isHushed, onAudioReset, onAudioState, snare, tom, tone, type Bus } from "../../lib/audio/engine";
import { GROOVES, playStep, v, type Style } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import type { Grid } from "./coach";

/**
 * 林波舞's band: the calypso from lib/music, a notch harder every bar. Each bar is quicker (6% a
 * bar, up to 30% from bar 6), adds a layer (off-beat hats, then a backbeat, then a driving kick,
 * then open hats and tom fills, then everything), and from bar 4 goes up a key a bar. The grid is
 * shared: every phone and the TV work the same bar out from the same start time, so they play in
 * time, and the coach's cues land on it. It also makes the band's own noises: the riser under the
 * count-in, the ratchet as the bar comes down, the crowd when a deep bar is cleared, and the water they
 * all stand on when somebody goes into it.
 */

/** How much quicker than the first bar: 6% a bar, up to 30% quicker from bar 6 on. */
export const limboRate = (level: number) => 1 + 0.06 * Math.min(Math.max(0, level), 5);
/** How many semitones up: a key higher at bars 4, 5, 6, 7 and 8, then it stays. */
export const limboLift = (level: number) => Math.min(5, Math.max(0, level - 2));

const up = (n: number) => (x: number | null) => (x == null ? null : x + n);

/** The calypso as this bar (level 0 is bar 1) plays it. */
export function limboStyle(level: number): Style {
  const l = Math.max(0, Math.floor(level));
  const base = GROOVES.calypso;
  const n = limboLift(l);
  const s: Style = {
    ...base,
    bpm: Math.round(base.bpm * limboRate(l)),
    bass: base.bass?.map((bar) => bar.map(up(n))),
    chords: base.chords && { ...base.chords, prog: base.chords.prog.map((ch) => ch.map((x) => x + n)) },
    lead: base.lead && { ...base.lead, bars: base.lead.bars.map((bar) => bar.map(up(n))) },
  };
  if (l >= 1) s.hat = v("..o...o...o...o.");
  if (l >= 2) {
    s.snare = v("....x.......x...");
    s.clap = v("....o.......o...");
  }
  if (l >= 3) s.kick = v("x...x.x.x...x.x.");
  if (l >= 4) {
    s.ohat = v("......x.......x.");
    s.tom = v("...o..o....o..o.");
  }
  if (l >= 5) {
    s.shaker = v("xxxxxxxxxxxxxxxx");
    s.bassLen = 1;
    if (s.lead) s.lead = { ...s.lead, peak: 0.18 };
  }
  return s;
}

/** From bar 4: a snare fill through the last beat of the four-bar loop, and a cymbal on the one. */
function fills(b: Bus, level: number, step: number, t: number, dest: AudioNode) {
  if (level < 3) return;
  const i = step % 16;
  const bar = Math.floor(step / 16) % 4;
  const o = { at: t, abs: true, dest };
  if (bar === 3 && i >= 12) snare(b, { ...o, peak: 0.12 + 0.05 * (i - 12) });
  if (bar === 0 && i === 0) crash(b, { ...o, peak: 0.09, decay: 1.1 });
  if (level >= 5 && bar === 3 && i >= 12) tom(b, { ...o, peak: 0.2, pitch: 1.5 - 0.12 * (i - 12) });
}

/** One sixteenth of this bar's calypso, at `t` on `b`'s clock: what everything that plays it is made of (the film's band too, film/sound.ts). */
export function bandStep(b: Bus, s: Style, level: number, step: number, t: number, stepS: number, out: AudioNode) {
  const swing = step % 2 === 1 ? (s.swing ?? 0) * stepS : 0;
  playStep(b, s, step, t + swing, stepS, out);
  fills(b, level, step, t, out);
}

export type LimboMusic = { stop: (fade?: number) => void; grid: Grid; level: number };

/**
 * Play this bar's calypso. `startPerf` (performance.now() ms, maybe long ago) is the grid's origin:
 * every phone given the same moment and level plays the same thing at the same time, and one that
 * starts late joins on the next step.
 */
export function startLimboMusic(level: number, opts: { startPerf?: number; volume?: number } = {}): LimboMusic | null {
  const b = bus();
  if (!b) return null;
  const s = limboStyle(level);
  const stepS = 60 / s.bpm / 4;
  const out = b.c.createGain();
  out.gain.value = s.gain * (opts.volume ?? 1);
  out.connect(b.music);
  const startPerf = opts.startPerf ?? performance.now() + 80;
  const originCtx = ctxTimeAt(b, startPerf);
  let step = 0;
  const now = b.c.currentTime;
  if (originCtx < now + 0.02) step = Math.ceil((now + 0.03 - originCtx) / stepS);
  let nextTime = originCtx + step * stepS;
  let dead = false;
  const timer = window.setInterval(() => {
    if (dead) return;
    const horizon = b.c.currentTime + 0.14;
    while (nextTime < horizon) {
      bandStep(b, s, level, step, nextTime, stepS, out);
      step++;
      nextTime = originCtx + step * stepS;
    }
  }, 25);
  const finish = () => {
    dead = true;
    window.clearInterval(timer);
    window.setTimeout(() => out.disconnect(), 2500);
  };
  return {
    level,
    grid: { originPerf: startPerf, beatMs: (60 / s.bpm) * 1000 },
    stop(fade = 0.02) {
      if (dead) return;
      const t = b.c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, fade);
      finish();
    },
  };
}

/**
 * Goes up when what plays here has to start over: a big screen has just come to the table and has the sound from now on,
 * or it has gone; or this phone's sound was made anew (an iPhone that had lost it: lib/audio/core.ts). In the middle of a
 * bar the phones used to play on beside the big screen, or stay silent, until the next one.
 */
export function useSoundTurn(): number {
  const [n, turn] = useState(0);
  useEffect(() => {
    let was = isHushed();
    const undo = [
      onAudioReset(() => turn((k) => k + 1)),
      onAudioState(() => {
        if (was === isHushed()) return;
        was = !was;
        turn((k) => k + 1);
      }),
    ];
    return () => undo.forEach((f) => f());
  }, []);
  return n;
}

/**
 * The band while `playing`, at this bar's level (it changes gear when the level does), on the grid
 * from `anchor()` (performance time; online, the table's shared moment). Returns the grid, for the
 * coach.
 */
export function useLimboMusic(playing: boolean, level: number, anchor: () => number): RefObject<Grid | null> {
  const grid = useRef<Grid | null>(null);
  const turn = useSoundTurn();
  useEffect(() => {
    if (!playing) return;
    const startPerf = anchor();
    const h = startLimboMusic(level, { startPerf });
    // (the big screen has the band: the coach on this phone keeps its time all the same)
    grid.current = h?.grid ?? (isHushed() ? { originPerf: startPerf, beatMs: (60 / limboStyle(level).bpm) * 1000 } : null);
    return () => h?.stop(0.4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, level, turn]);
  return grid;
}

/* ---------------- the band's own noises ---------------- */

/** Where a noise is made, and when (seconds from now on that clock): in the room, at once; or somewhere in a film (film/sound.ts). */
export type On = { b: Bus; at: number };
const here = (): On | null => {
  const b = bus();
  return b && { b, at: 0 };
};

/** Under the count-in: a riser that swells for `seconds`, louder at a deeper bar. */
export function riser(seconds: number, level: number, on = here()) {
  if (!on) return;
  const { b, at } = on;
  const loud = Math.min(1, 0.45 + 0.11 * level);
  burst(b, { at, dur: seconds, attack: seconds * 0.85, type: "bandpass", f: 400, f2: 3600, q: 1.2, peak: 0.07 * loud, wet: 0.3 });
  tone(b, { at, f: 110, f2: 440, glide: seconds, type: "sawtooth", peak: 0.035 * loud, attack: seconds * 0.9, decay: 0.12, wet: 0.2 });
}

/** The bar coming down: a ratchet, then the thud as it settles, once for every notch. */
export function barDrops(notches = 1) {
  const b = bus();
  if (!b) return;
  for (let n = 0; n < notches; n++) {
    const at = n * 0.62;
    for (let i = 0; i < 5; i++) burst(b, { at: at + i * 0.09, dur: 0.004, decay: 0.03, type: "bandpass", f: 2600 - i * 260 - n * 420, q: 3, peak: 0.16, wet: 0.15 });
    tom(b, { at: at + 0.5, peak: 0.6 + n * 0.12, pitch: 0.9 - n * 0.16 });
  }
}

/** The bar going up for whoever's own is higher (ease.ts): the ratchet the other way, and a small bright note as it settles. */
export function barRises() {
  const b = bus();
  if (!b) return;
  for (let i = 0; i < 6; i++) burst(b, { at: i * 0.08, dur: 0.004, decay: 0.03, type: "bandpass", f: 1500 + i * 280, q: 3, peak: 0.14, wet: 0.15 });
  tone(b, { at: 0.52, f: 784, type: "triangle", peak: 0.08, attack: 0.004, decay: 0.12, wet: 0.3 });
  tone(b, { at: 0.6, f: 1175, type: "triangle", peak: 0.07, attack: 0.004, decay: 0.2, wet: 0.35 });
}

/** Walking under it (走过去), the `n`th step: the foot, and a note for it, do mi so do, so everybody hears how far they are with their eyes on something else. (On the phone that counts them it is the coach's: coach.ts) */
const STEP_NOTES = [0, 4, 7, 12, 16, 19];
export function footstep(n: number) {
  const b = bus(true);
  if (!b) return;
  const f = 523.25 * 2 ** (STEP_NOTES[Math.min(n, STEP_NOTES.length) - 1] / 12);
  tom(b, { peak: 0.55, pitch: 0.75 });
  tone(b, { f, type: "triangle", peak: 0.3, attack: 0.003, decay: 0.34, wet: 0.3 });
  tone(b, { f: f * 2, peak: 0.1, attack: 0.003, decay: 0.16, wet: 0.3 });
}
/** Up into the bar half way under it: a pole that rings, and rattles on its pegs. */
export function clank() {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.004, decay: 0.05, type: "bandpass", f: 2300, q: 1.6, peak: 0.4, wet: 0.2 });
  for (const [f, peak, decay] of [[587, 0.2, 0.5], [1571, 0.16, 0.7], [2946, 0.1, 0.5], [4480, 0.05, 0.3]] as const) tone(b, { f, peak, attack: 0.001, decay, wet: 0.3 });
  for (let i = 1; i < 6; i++) burst(b, { at: i * 0.12 * (1 - i * 0.04), dur: 0.003, decay: 0.03, type: "bandpass", f: 1900, q: 3, peak: 0.2 / i, wet: 0.2 });
}

/** Through a deep bar: the crowd, bigger the deeper it was (nothing for the first two). */
export function crowdFor(level: number) {
  if (level < 2) return;
  sfx.applause(0.7 + 0.2 * Math.min(level, 6), 0.3 + 0.07 * Math.min(level, 6));
}

/** Somebody going over backwards: down, down, down, until the splash (which the stage makes as they land). */
export function whoops(on = here()) {
  if (!on) return;
  const { b, at } = on;
  tone(b, { at, f: 1250, f2: 260, glide: 0.56, type: "triangle", peak: 0.14, attack: 0.04, decay: 0.56, wet: 0.25 });
}
/** Into the water: the slap of a back on it, what it throws up, and the drops coming down again. `loud` 0 to 1. */
export function splash(loud = 1, on = here()) {
  if (!on || loud <= 0) return;
  const { b, at } = on;
  tone(b, { at, f: 170, f2: 46, glide: 0.18, peak: 0.55 * loud, attack: 0.002, decay: 0.24, wet: 0.2 });
  burst(b, { at, dur: 0.05, attack: 0.002, decay: 0.5, type: "lowpass", f: 6200, f2: 700, q: 0.6, peak: 0.42 * loud, wet: 0.35 });
  burst(b, { at: at + 0.05, dur: 0.14, attack: 0.05, decay: 0.75, type: "bandpass", f: 2100, f2: 5200, q: 0.7, peak: 0.16 * loud, wet: 0.45 });
  for (let i = 0; i < 9; i++) {
    const f = 620 + Math.random() * 1100;
    tone(b, { at: at + 0.36 + i * 0.075 + Math.random() * 0.05, f, f2: f * 1.75, glide: 0.05, peak: 0.055 * loud * (1 - i / 12), attack: 0.002, decay: 0.06, wet: 0.45 });
  }
}
/** The bar into it: a smaller one. */
export function plop(loud = 1, on = here()) {
  if (!on || loud <= 0) return;
  const { b, at } = on;
  tone(b, { at, f: 300, f2: 95, glide: 0.09, peak: 0.26 * loud, attack: 0.002, decay: 0.12, wet: 0.25 });
  burst(b, { at, dur: 0.03, attack: 0.002, decay: 0.26, type: "bandpass", f: 2600, f2: 1100, q: 0.7, peak: 0.17 * loud, wet: 0.35 });
  for (let i = 0; i < 3; i++) {
    const f = 700 + Math.random() * 700;
    tone(b, { at: at + 0.16 + i * 0.09, f, f2: f * 1.7, glide: 0.05, peak: 0.04 * loud, attack: 0.002, decay: 0.05, wet: 0.4 });
  }
}
/** A firework opening a long way off: the thump, and then the crackle of it burning out. */
export function boom(loud = 1, on = here()) {
  if (!on || loud <= 0) return;
  const { b, at } = on;
  tone(b, { at, f: 96 + Math.random() * 26, f2: 38, glide: 0.2, peak: 0.34 * loud, attack: 0.003, decay: 0.42, wet: 0.5 });
  burst(b, { at, dur: 0.03, attack: 0.002, decay: 0.38, type: "lowpass", f: 1500, f2: 240, q: 0.5, peak: 0.2 * loud, wet: 0.6 });
  for (let i = 0; i < 11; i++) burst(b, { at: at + 0.26 + i * 0.058 + Math.random() * 0.05, dur: 0.004, decay: 0.022, type: "bandpass", f: 2700 + Math.random() * 3300, q: 1.4, peak: 0.042 * loud * (1 - i / 13), wet: 0.55 });
}
/** The mascot, poked; or, lower than that (`k` under 1), somebody else. */
export function squeak(k = 1) {
  const b = bus();
  if (!b) return;
  const f = (640 + Math.random() * 160) * k;
  tone(b, { f, f2: f * 1.9, glide: 0.08, peak: 0.16, attack: 0.004, decay: 0.09, wet: 0.2 });
  tone(b, { at: 0.11, f: f * 1.25, f2: f * 2.3, glide: 0.07, peak: 0.14, attack: 0.004, decay: 0.1, wet: 0.25 });
}
