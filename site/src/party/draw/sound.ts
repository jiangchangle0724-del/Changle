import { burst, bus, crash, duck, kick, midiHz, note, shaker, strike, tone, type Bus, type Inst } from "../../lib/audio/engine";
import { RUN } from "./neon/show";
import { degreeAt, STEPS, type TuneNote } from "./tune";

/*
 * 你画我猜's own sounds, made in the browser like the rest of the site's: the pen on the wall, the power
 * going, and the tune a drawing plays as it lights up (tune.ts).
 */

/** the scale, from the bottom of the board to the top: C major without its two sharp corners */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].map((s) => midiHz(60 + s));

/** each ink's instrument */
const VOICE: Record<string, { inst: Inst; peak: number }> = {
  "#f5f4fd": { inst: "bell", peak: 0.13 },
  "#ff4453": { inst: "steel", peak: 0.17 },
  "#ff8c42": { inst: "marimba", peak: 0.22 },
  "#f5df3b": { inst: "musicbox", peak: 0.15 },
  "#4be38f": { inst: "pluck", peak: 0.24 },
  "#31b9ff": { inst: "ep", peak: 0.15 },
  "#b072ff": { inst: "bell", peak: 0.13 },
};
const voiceOf = (c: string) => VOICE[c] ?? { inst: "marimba" as Inst, peak: 0.2 };

let said = -1;
let saidAt = 0;

export const drawSound = {
  /** The pen as it goes: a quiet note each time it reaches another height. */
  pen(c: string, y: number, start = false) {
    const now = performance.now();
    const deg = degreeAt(y);
    if (!start && (deg === said || now - saidAt < 85)) return;
    said = deg;
    saidAt = now;
    const b = bus();
    if (!b) return;
    const v = voiceOf(c);
    note(b, v.inst, { f: SCALE[deg], peak: v.peak * (start ? 0.3 : 0.22), wet: 0.35 });
  },

  /** The line held still became a true shape. */
  snap() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.004, decay: 0.014, f: 3600, q: 2, peak: 0.16, wet: 0.1 });
    note(b, "bell", { f: midiHz(88), peak: 0.07 });
    note(b, "bell", { f: midiHz(95), at: 0.05, peak: 0.05 });
  },

  /** The eraser, or a line taken back. */
  off() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 620, f2: 240, glide: 0.06, type: "triangle", peak: 0.09, attack: 0.002, decay: 0.07, wet: 0.15 });
  },

  /** The whole board goes dark. */
  wipe() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 520, f2: 70, glide: 0.24, type: "sawtooth", peak: 0.05, attack: 0.004, decay: 0.26, wet: 0.2 });
    burst(b, { dur: 0.16, attack: 0.02, f: 2400, f2: 500, q: 0.8, peak: 0.07, wet: 0.2 });
  },

  /** The frame lights up: ready to draw. */
  ready() {
    const b = bus();
    if (!b) return;
    zap(b, 0, 0.1);
    tone(b, { f: 118, f2: 124, glide: 0.5, type: "sawtooth", peak: 0.03, attack: 0.06, decay: 0.6, wet: 0.1 });
    note(b, "bell", { f: midiHz(79), at: 0.06, peak: 0.08 });
    note(b, "bell", { f: midiHz(84), at: 0.14, peak: 0.09 });
  },

  /**
   * Somebody got it: the power cuts out, the drawing plays its tune as light runs through it, and a
   * chord brings the whole sign on (in step with neon/show.ts). Returns a way to stop it early:
   * `true` plays the last chord at once. `soft`: this phone is one of many at the table playing it, so
   * only the melody, quietly.
   */
  tune(notes: readonly TuneNote[], soft = false): (chord: boolean) => void {
    const b = bus();
    if (!b) return () => {};
    const gate = b.c.createGain();
    gate.gain.value = soft ? 0.4 : 1;
    gate.connect(b.dry);
    if (!soft) duck(b, 4, 0.2);
    // the power goes
    burst(b, { dur: 0.006, decay: 0.03, f: 1500, q: 1, peak: 0.24, wet: 0.2 });
    tone(b, { f: 210, f2: 42, glide: 0.34, type: "sawtooth", peak: 0.1, attack: 0.003, decay: 0.4, wet: 0.15 });
    zap(b, 0.38, 0.05, gate);
    const from = RUN[0] / 1000;
    const step = (RUN[1] - RUN[0]) / 1000 / STEPS;
    for (const n of notes) {
      const v = voiceOf(n.c);
      note(b, v.inst, { f: SCALE[n.deg], at: from + n.step * step, peak: v.peak * n.loud, dur: step * 1.6, wet: 0.35, dest: gate });
    }
    // under it, a bass going round, and a shaker
    if (!soft) [48, 45, 41, 43].forEach((m, i) => {
      const at = from + i * 4 * step;
      note(b, "bass", { f: midiHz(m), at, dur: step * 1.6, peak: 0.2, dest: gate });
      note(b, "bass", { f: midiHz(m), at: at + step * 3, dur: step * 0.8, peak: 0.13, dest: gate });
      kick(b, { at, peak: 0.32, dest: gate });
    });
    if (!soft) for (let i = 0; i < STEPS; i++) shaker(b, { at: from + i * step, peak: i % 2 ? 0.05 : 0.025, dest: gate });
    chordAt(b, RUN[1] / 1000, gate);
    let over = false;
    return (chord) => {
      if (over) return;
      over = true;
      gate.gain.setTargetAtTime(0, b.c.currentTime, 0.02);
      window.setTimeout(() => gate.disconnect(), 400);
      if (chord && !soft) chordAt(b, 0);
    };
  },

  /** Walking down the street of a lap's drawings: the `k`th sign comes on as it is passed. */
  sign(k: number) {
    const b = bus();
    if (!b) return;
    zap(b, 0, 0.035);
    note(b, "bell", { f: SCALE[(k * 2) % 10], peak: 0.09, wet: 0.5 });
    note(b, "pluck", { f: SCALE[(k * 2) % 10] / 2, peak: 0.12, wet: 0.35 });
  },

  /** ...and the cinema at its end, with who won. */
  cinema() {
    const b = bus();
    if (b) chordAt(b, 0);
  },

  /** 团子 says something: a little squeak for each syllable (`up`: it's a question, or it's glad). */
  babble(n: number, up = true) {
    const b = bus();
    if (!b) return;
    const many = Math.max(2, Math.min(7, n));
    for (let i = 0; i < many; i++) {
      const last = i === many - 1;
      const f = 470 * 2 ** ((Math.random() - 0.5) * 0.45) * (last ? (up ? 1.32 : 0.78) : 1);
      const at = i * 0.078 + Math.random() * 0.012;
      tone(b, { at, f, f2: f * (last && up ? 1.4 : 1.1), glide: 0.05, type: "triangle", peak: 0.13, attack: 0.006, decay: last ? 0.1 : 0.055, wet: 0.08 });
      tone(b, { at, f: f * 2.02, f2: f * 2.2, glide: 0.04, type: "sine", peak: 0.045, attack: 0.004, decay: 0.05, wet: 0.08 });
    }
  },

  /** 团子 got it (as loud as the site's own "right": it comes up to six times in two minutes). */
  yes() {
    const b = bus();
    if (!b) return;
    zap(b, 0, 0.04);
    kick(b, { at: 0, peak: 0.28 });
    [72, 76, 79, 84].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.02 + i * 0.07, peak: 0.065, wet: 0.35 }));
    [60, 64, 67].forEach((m) => note(b, "ep", { f: midiHz(m), at: 0.02, dur: 0.7, peak: 0.075, wet: 0.35 }));
  },

  /** Nobody got it: two stutters, and it shorts out (neon/show.ts: lightsOff). */
  short() {
    const b = bus();
    if (!b) return;
    zap(b, 0.09, 0.08);
    zap(b, 0.42, 0.1);
    burst(b, { at: 0.7, dur: 0.008, decay: 0.09, type: "highpass", f: 1200, q: 0.7, peak: 0.34, wet: 0.3 });
    tone(b, { at: 0.7, f: 340, f2: 34, glide: 0.45, type: "sawtooth", peak: 0.13, attack: 0.002, decay: 0.55, wet: 0.2 });
    for (let i = 0; i < 9; i++) strike(b, 1800 + Math.random() * 2600, [1, 2.7], [1, 0.4], [0.12, 0.06], { at: 0.78 + Math.random() * 0.4, peak: 0.018, wet: 0.35 });
  },
};

/** electricity jumping a gap */
function zap(b: Bus, at: number, peak: number, dest?: AudioNode) {
  for (let i = 0; i < 4; i++) burst(b, { at: at + i * 0.021, dur: 0.008, decay: 0.012, type: "bandpass", f: 2600 + (i % 2) * 1500, q: 1.6, peak: peak * (1 - i * 0.16), wet: 0.15, dest });
  tone(b, { at, f: 121, type: "square", peak: peak * 0.35, attack: 0.003, decay: 0.09, wet: 0.08, dest });
}

/** the sign is on */
function chordAt(b: Bus, at: number, dest?: AudioNode) {
  kick(b, { at, peak: 0.44, dest });
  crash(b, { at, peak: 0.085, decay: 1.4, dest });
  note(b, "bass", { f: midiHz(48), at, dur: 0.7, peak: 0.19, dest });
  [60, 64, 67, 72].forEach((m, i) => note(b, "ep", { f: midiHz(m), at: at + i * 0.012, dur: 1, peak: 0.1, wet: 0.45, dest }));
  [84, 88, 91, 96].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: at + 0.05 + i * 0.06, peak: 0.06, wet: 0.5, dest }));
}
