import { burst, bus, midiHz, note, strike, tone } from "../../lib/audio/engine";
import type { Throw } from "../../shared/protocol";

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

/** A bright chord going up as it all begins. */
export function chord() {
  const b = bus();
  if (!b) return;
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.35 + i * 0.07, dur: 1.6, peak: 0.08, wet: 0.45 }));
}

const last = new Map<string, number>();
/** What a thing sounds like as it leaves a hand, and where it gets to (things.ts). A table all throwing at once is one splash, not fifteen. */
export function hear(what: Throw, when: "go" | "land") {
  const b = bus();
  const now = performance.now();
  if (!b || now - (last.get(what + when) ?? 0) < 85) return;
  last.set(what + when, now);
  const air = () => burst(b, { type: "bandpass", f: 520, f2: 1700, q: 0.9, dur: 0.18, attack: 0.05, peak: 0.07, wet: 0.25 });
  if (when === "go")
    switch (what) {
      case "streamer":
        burst(b, { type: "bandpass", f: 1900, f2: 700, q: 0.7, dur: 0.06, decay: 0.09, peak: 0.5, wet: 0.35 });
        tone(b, { f: 260, f2: 82, glide: 0.07, decay: 0.12, peak: 0.34, wet: 0.2 });
        for (let i = 0; i < 9; i++) burst(b, { at: 0.08 + i * 0.055 + Math.random() * 0.03, type: "highpass", f: 4200, dur: 0.03, decay: 0.04, peak: 0.035, wet: 0.3 });
        return;
      case "champagne":
        tone(b, { f: 620, f2: 130, glide: 0.045, decay: 0.09, peak: 0.55, wet: 0.35 });
        burst(b, { type: "bandpass", f: 1200, q: 0.8, dur: 0.03, decay: 0.05, peak: 0.4, wet: 0.35 });
        burst(b, { at: 0.05, type: "highpass", f: 3800, f2: 6200, dur: 1.15, decay: 1, attack: 0.04, peak: 0.12, wet: 0.2 });
        for (let i = 0; i < 6; i++) tone(b, { at: 0.18 + Math.random() * 0.8, f: 900 + Math.random() * 900, f2: 1900, glide: 0.05, decay: 0.05, peak: 0.025, wet: 0.3 });
        return;
      case "balloon":
        tone(b, { type: "triangle", f: 420, f2: 980, glide: 0.13, attack: 0.02, decay: 0.15, peak: 0.12, wet: 0.25 });
        tone(b, { at: 0.15, type: "triangle", f: 760, f2: 620, glide: 0.08, decay: 0.09, peak: 0.07, wet: 0.25 });
        return;
      default:
        return air();
    }
  switch (what) {
    case "beer":
      // (two mugs, a hair apart)
      strike(b, 1960, [1, 2.32, 3.9], [1, 0.55, 0.3], [0.5, 0.32, 0.2], { peak: 0.17, wet: 0.3 });
      strike(b, 2210, [1, 2.4, 3.7], [1, 0.5, 0.3], [0.42, 0.28, 0.18], { at: 0.018, peak: 0.13, wet: 0.3 });
      burst(b, { at: 0.03, type: "lowpass", f: 2700, f2: 480, dur: 0.38, decay: 0.34, attack: 0.02, peak: 0.24, wet: 0.25 });
      for (let i = 0; i < 4; i++) tone(b, { at: 0.12 + i * 0.07 + Math.random() * 0.04, f: 260 + Math.random() * 160, f2: 720, glide: 0.06, decay: 0.07, peak: 0.07, wet: 0.2 });
      return;
    case "cake":
      burst(b, { type: "lowpass", f: 1300, f2: 190, dur: 0.16, decay: 0.2, peak: 0.6, q: 0.8, wet: 0.12 });
      tone(b, { f: 210, f2: 62, glide: 0.1, decay: 0.16, peak: 0.38, wet: 0.1 });
      burst(b, { at: 0.05, type: "bandpass", f: 2300, f2: 900, q: 1.6, dur: 0.12, decay: 0.12, peak: 0.14, wet: 0.1 });
      return;
    case "snow":
      burst(b, { type: "lowpass", f: 1900, f2: 260, dur: 0.14, decay: 0.2, peak: 0.44, wet: 0.2 });
      burst(b, { at: 0.02, type: "highpass", f: 3400, dur: 0.2, decay: 0.22, peak: 0.06, wet: 0.25 });
      return;
    case "rose":
      [84, 88, 91, 96].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: i * 0.055, dur: 0.9, peak: 0.055, wet: 0.5 }));
      return;
    case "coin":
      for (let i = 0; i < 9; i++) strike(b, 2500 + Math.random() * 1500, [1, 1.51, 2.74], [1, 0.5, 0.35], [0.16, 0.11, 0.08], { at: i * 0.05 + Math.random() * 0.05, peak: 0.075, wet: 0.3 });
      return;
    case "gift":
      burst(b, { type: "bandpass", f: 1500, q: 0.7, dur: 0.05, decay: 0.08, peak: 0.34, wet: 0.35 });
      [60, 64, 67, 72].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.03, dur: 0.12, peak: 0.075, wet: 0.35 }));
      [65, 69, 72, 77].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.19, dur: 0.5, peak: 0.085, wet: 0.4 }));
      return;
    default:
  }
}

/** The beer has come up to the top of the screen: over it goes, and the drain. */
export function brim() {
  const b = bus();
  if (!b) return;
  burst(b, { type: "lowpass", f: 900, f2: 3200, dur: 0.9, decay: 0.9, attack: 0.25, peak: 0.36, wet: 0.35 });
  [55, 59, 62, 67, 71, 74].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.12 + i * 0.02, dur: 0.9, peak: 0.07, wet: 0.4 }));
  for (let i = 0; i < 16; i++) tone(b, { at: 1.3 + i * 0.1, f: 180 + 14 * i + Math.random() * 60, f2: 420 + 20 * i, glide: 0.06, decay: 0.08, peak: 0.11, wet: 0.2 });
}

/** The year's last minute: a clock in the room, louder as it comes nearer; from ten on, a drum under it. `left`: seconds to go. */
export function lastTick(left: number) {
  const b = bus();
  if (!b) return;
  const near = 1 - Math.min(1, Math.max(0, left - 10) / 50);
  // (tick, tock)
  strike(b, left % 2 ? 1760 : 1320, [1, 2.7, 4.3], [1, 0.4, 0.2], [0.07, 0.05, 0.03], { peak: 0.05 + 0.09 * near, wet: 0.35 });
  if (left % 5 === 0 && left > 10) note(b, "bell", { f: midiHz(60 + (60 - left) / 5), dur: 1.8, peak: 0.05 + 0.03 * near, wet: 0.5 });
  if (left <= 10) {
    const hard = 1 - left / 14;
    tone(b, { f: 118, f2: 44, glide: 0.18, decay: 0.42, peak: 0.34 + 0.2 * hard, wet: 0.25 });
    burst(b, { type: "lowpass", f: 700, f2: 140, dur: 0.16, decay: 0.22, peak: 0.16 + 0.14 * hard, wet: 0.35 });
    if (left <= 5) tone(b, { at: 0.5, f: 104, f2: 42, glide: 0.14, decay: 0.3, peak: 0.24, wet: 0.25 });
  }
}

/** The year has turned: the big bells of the town, one over another, and a crash under them. */
export function yearBells() {
  const b = bus();
  if (!b) return;
  burst(b, { type: "highpass", f: 3200, f2: 1800, dur: 1.9, decay: 2.2, peak: 0.24, wet: 0.5 });
  tone(b, { f: 98, f2: 30, glide: 0.5, decay: 1.4, peak: 0.6, wet: 0.35 });
  [60, 67, 64, 72, 67, 76, 72, 79].forEach((m, i) => strike(b, midiHz(m - 12), [0.5, 1, 1.19, 1.5, 2, 2.6], [0.5, 1, 0.5, 0.4, 0.3, 0.2], [2.8, 2.4, 1.8, 1.4, 1, 0.7], { at: 0.15 + i * 0.42, peak: 0.13, wet: 0.55 }));
}

/** A wish let go: warm air, and three small bells further and further up. `n`: how many have gone before it. */
export function lampGoes(n = 0) {
  const b = bus();
  if (!b) return;
  burst(b, { type: "lowpass", f: 420, f2: 1500, dur: 1.1, attack: 0.35, decay: 0.9, peak: 0.1, wet: 0.4 });
  const up = [0, 2, 4, 7, 9][n % 5];
  [67, 71, 74].forEach((m, i) => note(b, "bell", { f: midiHz(m + up), at: 0.12 + i * 0.16, dur: 1.9, peak: 0.055, wet: 0.55 }));
}

let sizzled = 0;
/** A sparkler, for as long as the finger moves: dry crackling, never twice the same. */
export function sizzle() {
  const b = bus();
  const now = performance.now();
  if (!b || now - sizzled < 70) return;
  sizzled = now;
  burst(b, { type: "highpass", f: 5200 + Math.random() * 1600, dur: 0.09, decay: 0.09, peak: 0.035, wet: 0.2 });
  for (let i = 0; i < 2; i++) burst(b, { at: Math.random() * 0.08, dur: 0.012, decay: 0.02, f: 3800 + Math.random() * 4200, q: 3, peak: 0.05, wet: 0.25 });
}

/** A paper party horn, unrolled in somebody's face. `n`: another pitch each time. */
export function toot(n = 0) {
  const b = bus();
  if (!b) return;
  const f = midiHz([62, 65, 60, 67, 64][n % 5]);
  tone(b, { type: "sawtooth", f: f * 0.92, f2: f * 1.04, glide: 0.09, attack: 0.02, decay: 0.34, peak: 0.075, wet: 0.2 });
  tone(b, { type: "square", f: f * 1.84, f2: f * 2.1, glide: 0.09, attack: 0.02, decay: 0.3, peak: 0.03, wet: 0.2 });
  burst(b, { type: "bandpass", f: 1300, f2: 2400, q: 0.8, dur: 0.3, decay: 0.26, peak: 0.05, wet: 0.2 });
}

/** A jar of bamboo sticks, shaken once. */
export function rattle() {
  const b = bus();
  if (!b) return;
  for (let i = 0; i < 7; i++) strike(b, 900 + Math.random() * 900, [1, 2.4, 4.1], [1, 0.5, 0.3], [0.05, 0.035, 0.02], { at: Math.random() * 0.13, peak: 0.075, wet: 0.2 });
}
