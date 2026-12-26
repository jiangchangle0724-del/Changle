import { burst, bus, midiHz, note, strike, tone } from "../../lib/audio/engine";
import type { Feel } from "../../shared/loud";

let last = 0;
/** What a mood sounds like as it comes over somebody (shared/loud.ts, FEELS): short, and made here, like the rest of the table's sounds. */
export function feels(f: Feel, vol = 1) {
  const b = bus();
  const t = performance.now();
  if (!b || t - last < 120) return;
  last = t;
  const hop = (from: number, to: number, at = 0, dur = 0.16, peak = 0.16) => tone(b, { type: "triangle", f: from, f2: to, glide: dur * 0.8, at, attack: 0.012, decay: dur, peak: peak * vol, wet: 0.25 });
  switch (f) {
    case "rage":
      // a growl that climbs, and two jets of steam
      tone(b, { type: "sawtooth", f: 74, f2: 190, glide: 0.5, attack: 0.03, decay: 0.55, peak: 0.16 * vol, wet: 0.2 });
      tone(b, { type: "square", f: 55, f2: 120, glide: 0.5, attack: 0.03, decay: 0.5, peak: 0.07 * vol, wet: 0.15 });
      for (const at of [0.42, 0.7]) burst(b, { at, type: "highpass", f: 2600, f2: 5200, dur: 0.22, attack: 0.02, decay: 0.2, peak: 0.2 * vol, wet: 0.25 });
      return;
    case "cry":
      for (const [i, k] of [1, 0.92, 0.84].entries()) hop(880 * k, 520 * k, i * 0.27, 0.26, 0.15);
      return;
    case "love":
      [76, 81, 85, 88, 93].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: i * 0.07, dur: 1, peak: 0.055 * vol, wet: 0.5 }));
      return;
    case "shy":
      hop(620, 930, 0, 0.1, 0.12);
      hop(780, 560, 0.13, 0.14, 0.1);
      return;
    case "smug":
      hop(300, 250, 0, 0.13, 0.13);
      strike(b, 2900, [1, 2.4, 4.1], [1, 0.5, 0.3], [0.7, 0.5, 0.3], { at: 0.3, peak: 0.11 * vol, wet: 0.45 });
      return;
    case "rich":
      for (let i = 0; i < 11; i++) strike(b, 2500 + Math.random() * 1500, [1, 1.51, 2.74], [1, 0.5, 0.35], [0.16, 0.11, 0.08], { at: i * 0.055 + Math.random() * 0.04, peak: 0.075 * vol, wet: 0.3 });
      return;
    case "drunk":
      hop(210, 420, 0, 0.09, 0.2);
      for (let i = 0; i < 5; i++) tone(b, { at: 0.2 + i * 0.09, f: 240 + 40 * i, f2: 520 + 60 * i, glide: 0.06, decay: 0.07, peak: 0.08 * vol, wet: 0.2 });
      return;
    case "hyped":
      [55, 62, 67, 74, 79].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: i * 0.055, dur: i === 4 ? 0.45 : 0.08, peak: 0.075 * vol, wet: 0.3 }));
      burst(b, { at: 0.22, type: "highpass", f: 5000, dur: 0.1, decay: 0.4, peak: 0.12 * vol, wet: 0.35 });
      return;
    case "frozen":
      for (let i = 0; i < 9; i++) strike(b, 3300 + ((i * 577) % 1500), [1, 2.76], [1, 0.4], [0.2, 0.12], { at: i * 0.045, peak: 0.055 * vol, wet: 0.5 });
      return;
    case "stone":
      tone(b, { f: 118, f2: 44, glide: 0.09, decay: 0.32, peak: 0.42 * vol, wet: 0.2 });
      burst(b, { at: 0.02, type: "bandpass", f: 900, f2: 300, q: 0.8, dur: 0.05, decay: 0.12, peak: 0.24 * vol, wet: 0.2 });
      for (const at of [0.34, 0.46]) burst(b, { at, type: "bandpass", f: 2400, q: 3, dur: 0.02, decay: 0.04, peak: 0.1 * vol, wet: 0.2 });
      return;
    case "ghost":
      tone(b, { f: 420, f2: 860, glide: 0.7, attack: 0.18, decay: 0.75, peak: 0.12 * vol, wet: 0.65 });
      tone(b, { f: 424, f2: 640, glide: 0.8, at: 0.3, attack: 0.2, decay: 0.7, peak: 0.08 * vol, wet: 0.65 });
      return;
    case "sleepy":
      tone(b, { type: "triangle", f: 420, f2: 190, glide: 0.75, attack: 0.16, decay: 0.8, peak: 0.13 * vol, wet: 0.35 });
      return;
  }
}
