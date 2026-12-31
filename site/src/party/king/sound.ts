/**
 * 国王游戏 · what it all sounds like: bamboo in a lacquer cup, a court drum that climbs as the table
 * beats it, a gong when the crown comes down, the thud of the seal. Made on the spot with the site's
 * own instruments (lib/audio/engine.ts); each phone's sound switch turns all of it off, and nothing
 * here says who is king: every slip clicks, pops and turns the same.
 */
import { burst, bus, crash, duck, kick, midiHz, note, snare, strike, tom, tone, type Bus } from "../../lib/audio/engine";
import { haptic as buzz } from "../../lib/sfx";
import type { Cue } from "./stage/stage";

/** The sounds of what this phone's own hand does. The rest is the show's: a big screen at the table has those to itself. */
export const OWN: ReadonlySet<Cue> = new Set<Cue>(["tick", "notch", "drop", "pop", "flip", "stow"]);

/** A tap in the hand, once a hand has touched the page (before that the browser won't, and complains). */
const haptic = (pattern: number | number[]) => {
  if (navigator.userActivation?.hasBeenActive !== false) buzz(pattern);
};

/** Two bamboo slips touching. */
function clack(b: Bus, pitch: number, peak: number, at = 0) {
  tone(b, { at, f: 1240 * pitch, f2: 1080 * pitch, glide: 0.03, type: "triangle", peak: peak * 0.8, attack: 0.001, decay: 0.035, wet: 0.16 });
  burst(b, { at, dur: 0.004, decay: 0.018, f: 2900 * pitch, q: 2.2, peak: peak * 0.7, wet: 0.14 });
  tone(b, { at, f: 430 * pitch, peak: peak * 0.4, attack: 0.001, decay: 0.045, wet: 0.1 });
}
/** The big drum: a skin, a belly, the stick. */
function taiko(b: Bus, pitch: number, peak: number, at = 0) {
  tone(b, { at, f: 150 * pitch, f2: 62 * pitch, glide: 0.16, peak: peak * 0.9, attack: 0.002, decay: 0.36, wet: 0.3 });
  tone(b, { at, f: 236 * pitch, f2: 128 * pitch, glide: 0.07, type: "triangle", peak: peak * 0.3, attack: 0.001, decay: 0.12, wet: 0.2 });
  burst(b, { at, dur: 0.004, decay: 0.03, type: "lowpass", f: 2300, q: 0.7, peak: peak * 0.4, wet: 0.16 });
}
function gong(b: Bus, at: number, peak: number, base = 92) {
  strike(b, base, [1, 1.48, 2.01, 2.52, 3.17, 4.23, 5.4], [1, 0.62, 0.5, 0.42, 0.3, 0.2, 0.12], [2.6, 2.2, 1.7, 1.3, 1, 0.7, 0.5], { at, peak, wet: 0.5, glide: 0.985 });
  burst(b, { at, dur: 0.006, decay: 0.5, type: "bandpass", f: 2600, q: 0.6, peak: peak * 0.4, wet: 0.5 });
}
const chord = (b: Bus, midis: number[], at: number, dur: number, peak: number) => midis.forEach((m) => note(b, "brass", { f: midiHz(m), at, dur, peak }));

const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86];

/** Everything the stage calls out, turned into sound and, where a phone can, a tap in the hand. */
export function playCue(c: Cue, k = 0, sound = true) {
  switch (c) {
    case "tick":
      haptic(5);
      break;
    case "notch":
      haptic(4);
      break;
    case "pop":
      haptic([14, 20, 8]);
      break;
    case "flip":
      haptic(6);
      break;
    case "seal":
      haptic(35);
      break;
    case "land":
      haptic([40, 30, 80]);
      break;
    case "sit":
      haptic(30);
      break;
    case "found":
      haptic([25, 40, 25]);
      break;
    case "catch":
      haptic([30, 30, 60]);
      break;
    default:
      break;
  }
  const b = sound ? bus() : null;
  if (!b) return;
  switch (c) {
    case "tick":
      // each slip its own pitch: running a finger across them plays the cup
      return clack(b, 0.9 + ((k * 5) % 7) * 0.045, 0.13);
    case "notch":
      return clack(b, 0.74 + k * 0.62, 0.07 + k * 0.05);
    case "drop":
      clack(b, 0.82, 0.16);
      return clack(b, 0.7, 0.1, 0.05);
    case "deal":
      return clack(b, 0.8 + k * 0.35, 0.12);
    case "pop":
      tone(b, { f: 300, f2: 980, glide: 0.05, peak: 0.22, attack: 0.001, decay: 0.07, wet: 0.2 });
      clack(b, 1.25, 0.2);
      return burst(b, { at: 0.02, dur: 0.3, attack: 0.09, f: 500, f2: 3200, q: 1, peak: 0.06, wet: 0.35 });
    case "flip":
      burst(b, { dur: 0.05, attack: 0.012, f: k ? 1500 : 2500, f2: k ? 2900 : 1300, q: 0.9, peak: 0.12, wet: 0.14 });
      return note(b, "pluck", { f: midiHz(k ? 76 : 69), at: 0.05, peak: 0.1, dur: 0.3 });
    case "stow":
      return burst(b, { dur: 0.34, attack: 0.08, f: 2600, f2: 500, q: 1, peak: 0.07, wet: 0.25 });
    case "hop":
      note(b, "marimba", { f: midiHz(PENTA[Math.min(PENTA.length - 1, Math.floor(k * 8) + Math.floor(Math.random() * 3))]), peak: 0.13 + k * 0.05 });
      return;
    case "whirl":
      for (let i = 0; i < 9; i++) note(b, "pluck", { f: midiHz(PENTA[2 + i]), at: i * 0.045, peak: 0.09 + i * 0.006, dur: 0.3 });
      return burst(b, { dur: 0.6, attack: 0.4, f: 340, f2: 3800, q: 1.1, peak: 0.08, wet: 0.4 });
    case "land":
      duck(b, 1.6);
      kick(b, { peak: 0.95 });
      taiko(b, 0.8, 0.7);
      gong(b, 0.01, 0.3);
      crash(b, { peak: 0.14, decay: 1.6 });
      chord(b, [60, 64, 67], 0.12, 0.14, 0.085);
      chord(b, [60, 64, 67], 0.3, 0.1, 0.085);
      chord(b, [65, 69, 72], 0.42, 0.18, 0.09);
      return chord(b, [67, 71, 74, 79], 0.64, 0.75, 0.085);
    case "ride":
      // up on the cloud: air under it, and a run of plucked strings
      burst(b, { dur: 1.1, attack: 0.5, f: 420, f2: 1500, q: 0.8, peak: 0.05, wet: 0.45 });
      [67, 69, 72, 74, 76, 79, 81, 84].forEach((m, i) => note(b, "pluck", { f: midiHz(m), at: 0.06 + i * 0.085, peak: 0.07 + i * 0.005, dur: 0.5 }));
      return;
    case "sit":
      kick(b, { peak: 0.6, tone: 0.8 });
      return taiko(b, 0.62, 0.45);
    case "neon":
      // the tubes catching
      for (const [at, dur, p] of [[0, 0.06, 0.05], [0.16, 0.07, 0.06], [0.4, 0.05, 0.045]] as const) {
        tone(b, { at, f: 118, type: "sawtooth", peak: p, attack: 0.002, decay: dur, wet: 0.1 });
        burst(b, { at, dur, f: 5200, q: 3, peak: p * 0.8, wet: 0.2 });
      }
      note(b, "bell", { f: midiHz(84), at: 0.54, peak: 0.09 });
      note(b, "bell", { f: midiHz(91), at: 0.62, peak: 0.07 });
      return note(b, "pad", { f: midiHz(60), at: 0.5, dur: 1.4, peak: 0.02 });
    case "seal":
      return seal(b);
    case "beam":
      burst(b, { dur: 0.012, decay: 0.05, type: "lowpass", f: 900, q: 0.8, peak: 0.34, wet: 0.3 });
      tone(b, { f: 96, f2: 60, glide: 0.1, peak: 0.24, attack: 0.002, decay: 0.16, wet: 0.3 });
      // a low roll while they look
      for (let i = 0; i < 22; i++) tom(b, { at: 0.06 + i * 0.062, pitch: 0.55 + i * 0.012, peak: 0.05 + i * 0.007 });
      return;
    case "step":
      if (k >= 1) return clack(b, 0.66, 0.1);
      return note(b, "bass", { f: midiHz(41 + Math.round(k * 5)), dur: 0.09, peak: 0.16 });
    case "found":
      kick(b, { peak: 0.8 });
      crash(b, { peak: 0.1, decay: 0.9 });
      chord(b, [55, 58, 62], 0, 0.12, 0.1);
      return chord(b, [53, 56, 59, 65], 0.17, 0.62, 0.1);
    case "toss":
      for (let i = 0; i < 7; i++) note(b, "bell", { f: midiHz(88 + (i % 2) * 3), at: i * 0.12, peak: 0.055 - i * 0.004 });
      return burst(b, { dur: 0.5, attack: 0.3, f: 500, f2: 3600, q: 1.2, peak: 0.06, wet: 0.4 });
    case "catch":
      duck(b, 1);
      kick(b, { peak: 0.8 });
      snare(b, { at: 0.02, peak: 0.2 });
      if (k === 1) {
        // the revolt came off
        chord(b, [62, 66, 69], 0.02, 0.1, 0.09);
        chord(b, [62, 66, 69], 0.16, 0.1, 0.09);
        return chord(b, [67, 71, 74, 78], 0.3, 0.6, 0.09);
      }
      if (k === 0) {
        [58, 57, 56, 55].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.05 + i * 0.19, dur: i === 3 ? 0.55 : 0.16, peak: 0.1 }));
        return;
      }
      return chord(b, [67, 71, 74], 0.02, 0.4, 0.08);
  }
}

/** The seal comes down on the edict: wood on silk on a table, with the court's gong behind it. */
function seal(b: Bus) {
  duck(b, 1.2);
  kick(b, { peak: 1 });
  taiko(b, 0.7, 0.8);
  burst(b, { dur: 0.02, decay: 0.09, type: "lowpass", f: 1100, q: 0.7, peak: 0.6, wet: 0.2 });
  clack(b, 0.5, 0.2, 0.01);
  gong(b, 0.02, 0.2, 116);
}

/** A hand on the drum: `power` 0 to 1, how worked up the table is; `side` left or right of it. */
export function playDrum(power: number, side: number) {
  haptic(Math.round(10 + power * 16));
  const b = bus();
  if (!b) return;
  taiko(b, 0.86 + power * 0.3 + side * 0.09, 0.42 + power * 0.32);
  if (power > 0.55) burst(b, { dur: 0.004, decay: 0.05, type: "highpass", f: 5200, q: 0.6, peak: 0.03 + power * 0.03, wet: 0.2 });
}

/** A number put into a blank (the first, second, third): up a little ladder. */
export function playCoin(i: number, off = false) {
  haptic(8);
  const b = bus();
  if (!b) return;
  clack(b, off ? 0.8 : 1.05, 0.1);
  note(b, "marimba", { f: midiHz(off ? 67 : [72, 76, 79][i] ?? 79), peak: 0.16 });
}

/** 天意: a reel goes by one more, and then it stops (the last with a flourish). */
export function playReel(k: number) {
  const b = bus();
  if (b) clack(b, 1.2 + (k % 3) * 0.07, 0.05);
}
export function playReelStop(i: number, last: boolean) {
  haptic(last ? [16, 30, 24] : 12);
  const b = bus();
  if (!b) return;
  taiko(b, 1.18 + i * 0.1, 0.3);
  note(b, "marimba", { f: midiHz([72, 76, 79][i] ?? 79), peak: 0.22 });
  if (last) [79, 84, 88].forEach((m, k) => note(b, "pluck", { f: midiHz(m), at: 0.1 + k * 0.06, peak: 0.1, dur: 0.5 }));
}

/** The edict unrolled. */
export function playUnroll() {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.36, attack: 0.05, f: 2200, f2: 900, q: 0.7, hp: 500, peak: 0.12, wet: 0.2 });
  [67, 72, 76].forEach((m, i) => note(b, "pluck", { f: midiHz(m), at: 0.08 + i * 0.07, peak: 0.1, dur: 0.4 }));
}

/** 留影: the shutter. */
export function playShutter(sound: boolean) {
  haptic(14);
  const b = sound ? bus() : null;
  if (!b) return;
  burst(b, { dur: 0.004, decay: 0.03, type: "highpass", f: 3400, q: 0.8, peak: 0.3, wet: 0.1 });
  clack(b, 1.5, 0.16);
  burst(b, { at: 0.07, dur: 0.006, decay: 0.045, type: "bandpass", f: 2100, q: 0.9, peak: 0.26, wet: 0.12 });
  clack(b, 1.15, 0.12, 0.072);
}

/** The picture's ready: a seal on paper, softly. */
export function playDevelop(sound: boolean) {
  haptic(10);
  const b = sound ? bus() : null;
  if (!b) return;
  [76, 81, 84].forEach((m, i) => note(b, "pluck", { f: midiHz(m), at: i * 0.06, peak: 0.1, dur: 0.4 }));
}
