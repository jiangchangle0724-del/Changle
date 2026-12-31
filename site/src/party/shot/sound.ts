/** 追着镜头跑's chase: a quick, light beat that gets a little higher with every picture taken. */
import { midiHz } from "../../lib/audio/core";
import { audioRunning, bus, clap, hat, kick, note, tone } from "../../lib/audio/engine";

const BASS = [45, 45, 57, 45, 48, 48, 60, 50];
export function chase(up: () => number, loud: () => number = () => 1): () => void {
  const beat = 60_000 / 148 / 2;
  let i = 0;
  let next = performance.now() + 60;
  const id = window.setInterval(() => {
    const b = bus();
    if (!b || !audioRunning()) return;
    const now = performance.now();
    const vol = loud();
    if (next < now - 200) next = now;
    while (next < now + 120) {
      const at = Math.max(0, (next - now) / 1000);
      const k = i % 8;
      if (k % 4 === 0) kick(b, { at, peak: 0.34 * vol });
      if (k === 4) clap(b, { at, peak: 0.14 * vol });
      hat(b, { at, peak: (k % 2 ? 0.09 : 0.05) * vol });
      note(b, "pluck", { f: midiHz(BASS[k] + up() * 2), at, peak: 0.16 * vol, dur: 0.16 });
      if (k % 3 === 0) note(b, "marimba", { f: midiHz(69 + [0, 3, 7, 10][(i >> 1) % 4] + up() * 2), at, peak: 0.09 * vol, dur: 0.12 });
      i++;
      next += beat;
    }
  }, 40);
  return () => window.clearInterval(id);
}
export function nudgeSound() {
  const b = bus();
  if (!b) return;
  [0, 0.12].forEach((at) => tone(b, { f: 880, f2: 1180, glide: 0.07, type: "square", peak: 0.07, decay: 0.1, at }));
}
