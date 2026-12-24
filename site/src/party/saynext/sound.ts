/** 接得上 by ear: a fuse that hisses and ticks faster the less there is of it, and what's at the end of it. */
import { audioRunning, burst, bus, crash, kick, note, tone } from "../../lib/audio/engine";
import { midiHz } from "../../lib/audio/core";

/** The burning: `left` is how much of the fuse there is (1 to 0), or null while it waits. */
export function burning(left: () => number | null, vol = 1): () => void {
  let next = 0;
  let tock = 0;
  let k = 0;
  const id = window.setInterval(() => {
    const l = left();
    const b = bus();
    const now = performance.now();
    if (l === null || l <= 0 || !b || !audioRunning()) return;
    if (now >= next) {
      next = now + 70 + Math.random() * 60;
      burst(b, { dur: 0.09, decay: 0.12, type: "bandpass", f: 4200 + Math.random() * 3000, q: 0.9, peak: (0.03 + 0.06 * (1 - l)) * vol, wet: 0.08 });
    }
    if (now >= tock) {
      tock = now + 130 + 620 * l;
      k ^= 1;
      note(b, "marimba", { f: midiHz((k ? 57 : 52) + Math.round((1 - l) * 12)), peak: (0.13 + 0.17 * (1 - l)) * vol, dur: 0.12 });
    }
  }, 30);
  return () => window.clearInterval(id);
}
/** Slapped over: each side its own note, higher as the chain gets longer. */
export function passSound(left: boolean, n: number) {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.05, decay: 0.08, type: "lowpass", f: 1400, peak: 0.4 });
  const f = midiHz((left ? 67 : 72) + Math.min(12, n));
  note(b, "pluck", { f, peak: 0.24, dur: 0.3 });
  tone(b, { f: f / 2, f2: f, glide: 0.09, type: "triangle", peak: 0.16, decay: 0.16 });
}
export function lightSound() {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.5, decay: 0.6, type: "highpass", f: 2400, f2: 6000, peak: 0.22, wet: 0.1 });
  [60, 67, 72].forEach((n, i) => note(b, "brass", { f: midiHz(n), peak: 0.1, at: i * 0.09, dur: 0.16 }));
}
export function waitSound() {
  const b = bus();
  if (!b) return;
  [70, 64].forEach((n, i) => tone(b, { f: midiHz(n), type: "square", peak: 0.08, decay: 0.18, at: i * 0.16 }));
}
export function ruledSound(counts: boolean) {
  const b = bus();
  if (!b) return;
  if (counts) [72, 79].forEach((n, i) => note(b, "bell", { f: midiHz(n), peak: 0.16, at: i * 0.08, dur: 0.4 }));
  else tone(b, { f: 210, f2: 150, glide: 0.25, type: "sawtooth", peak: 0.14, decay: 0.35 });
}
export function boomSound() {
  const b = bus();
  if (!b) return;
  kick(b, { peak: 0.9 });
  burst(b, { dur: 0.7, decay: 0.8, type: "lowpass", f: 1800, f2: 160, peak: 0.6, wet: 0.35 });
  crash(b, { peak: 0.28, decay: 1.3 });
  for (let i = 0; i < 14; i++) burst(b, { dur: 0.03, decay: 0.05, type: "bandpass", f: 1800 + Math.random() * 4000, q: 1.5, peak: 0.2 * Math.random(), at: 0.1 + Math.random() * 0.8 });
}
