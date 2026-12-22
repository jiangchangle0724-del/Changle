import { burst, bus, midiHz, note, strike, tone } from "../../lib/audio/engine";

/** A rocket on its way up: a thin whistle, further off than what follows. */
export function whistle(far = 0.4) {
  const b = bus();
  if (!b) return;
  const f = 620 + Math.random() * 380;
  tone(b, { f, f2: f * 2.1, glide: 0.5, decay: 0.46, attack: 0.05, peak: 0.02 * (1 - far * 0.5), wet: 0.5 });
}

let boomed = 0;
/** It opens: a thump in the chest, the air after it, and sparks crackling out. `size`: 1 for most. */
export function boom(size = 1) {
  const b = bus();
  const now = performance.now();
  // (ten at once are one big one: more would only be noise)
  if (!b || now - boomed < 70) return;
  boomed = now;
  const low = 92 / size;
  tone(b, { f: low, f2: low * 0.38, glide: 0.3, decay: 0.5 * size, peak: 0.42, wet: 0.3 });
  burst(b, { type: "lowpass", f: 1500, f2: 110, dur: 0.9 * size, decay: 0.75 * size, peak: 0.26, q: 0.6, wet: 0.5 });
  for (let i = 0; i < 7; i++) burst(b, { at: 0.32 + Math.random() * 0.75, dur: 0.02, decay: 0.03, f: 3600 + Math.random() * 3800, q: 2.5, peak: 0.028, wet: 0.35 });
}

/** 3, 2, 1 */
export function beat(left: number) {
  const b = bus();
  if (!b) return;
  tone(b, { f: 150, f2: 52, glide: 0.16, decay: 0.3, peak: 0.4, wet: 0.15 });
  strike(b, midiHz(67 + (3 - left) * 2), [1, 2.8], [1, 0.3], [0.5, 0.2], { peak: 0.15, wet: 0.3 });
}

/** Everyone knows this one (the tune is from 1893). A music box, from the moment the sky opens. */
const TUNE: [midi: number, beats: number][] = [
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
  [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 2.6],
];
const UNDER: [midi: number, at: number][] = [[48, 1], [43, 4], [43, 7], [48, 10], [48, 13], [53, 16.5], [48, 20.5], [43, 22.5], [48, 23.5]];
export function birthday() {
  const b = bus();
  if (!b) return;
  const beatS = 0.43;
  let at = 0.5;
  for (const [m, n] of TUNE) {
    note(b, "musicbox", { f: midiHz(m + 12), at, dur: n * beatS, peak: 0.17, wet: 0.45 });
    note(b, "bell", { f: midiHz(m), at, dur: n * beatS, peak: 0.05, wet: 0.4 });
    at += n * beatS;
  }
  for (const [m, n] of UNDER) for (const up of [0, 7, 12]) note(b, "pluck", { f: midiHz(m + up), at: 0.5 + n * beatS + up * 0.006, dur: beatS * 2, peak: 0.07, wet: 0.3 });
}

/** For everything else: a bright chord going up as the first ones open. */
export function chord() {
  const b = bus();
  if (!b) return;
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.35 + i * 0.07, dur: 1.6, peak: 0.08, wet: 0.45 }));
}
