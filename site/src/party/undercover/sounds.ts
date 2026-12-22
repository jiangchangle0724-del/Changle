/** 谁是卧底 · the office's own noises; the rest are the site's (lib/sfx.ts). */
import { burst, bus, clave, duck, kick, midiHz, note, strike, tone } from "../../lib/audio/engine";

export const ucSfx = {
  /** The switch: a clack, and the hum dies. */
  lampOff() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.012, decay: 0.03, f: 1900, q: 1.4, peak: 0.34, wet: 0.25 });
    tone(b, { f: 150, f2: 62, glide: 0.08, peak: 0.3, attack: 0.002, decay: 0.14, wet: 0.3 });
    tone(b, { f: 98, f2: 40, glide: 0.5, peak: 0.12, attack: 0.01, decay: 0.55, wet: 0.4 });
  },
  /** The lamp comes back on, hard. */
  lampOn() {
    const b = bus();
    if (!b) return;
    duck(b, 0.7);
    kick(b, { peak: 0.9 });
    burst(b, { dur: 0.016, decay: 0.05, f: 2300, q: 1.1, peak: 0.36, wet: 0.35 });
    strike(b, 820, [1, 2.76, 5.4], [0.5, 0.3, 0.16], [0.5, 0.3, 0.2], { peak: 0.12, wet: 0.5 });
  },
  /** The office opens: the switch, and the shade gives a little ring. */
  open() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.01, decay: 0.03, f: 2100, q: 1.3, peak: 0.24, wet: 0.25 });
    strike(b, 820, [1, 2.76, 5.4], [0.5, 0.3, 0.16], [0.5, 0.3, 0.2], { peak: 0.07, wet: 0.5 });
  },
  /** The cage lands: iron on wood, and the bars go on ringing. */
  cage() {
    const b = bus();
    if (!b) return;
    kick(b, { peak: 0.6, tone: 70 });
    strike(b, 318, [1, 1.51, 2.42, 3.63, 5.17], [1, 0.7, 0.55, 0.35, 0.2], [1.1, 0.8, 0.6, 0.4, 0.3], { peak: 0.24, wet: 0.45 });
    strike(b, 402, [1, 1.62, 2.7], [0.6, 0.4, 0.2], [0.7, 0.5, 0.3], { at: 0.07, peak: 0.14, wet: 0.45 });
  },
  /** Handcuffs: a ratchet and a click. */
  cuffs() {
    const b = bus();
    if (!b) return;
    for (let i = 0; i < 5; i++) burst(b, { at: i * 0.026, dur: 0.004, decay: 0.012, f: 3600 + i * 260, q: 3, peak: 0.13, wet: 0.12 });
    strike(b, 2100, [1, 1.48, 2.2], [1, 0.5, 0.3], [0.12, 0.09, 0.06], { at: 0.15, peak: 0.3, wet: 0.2 });
  },
  /** One of them, poked. */
  squeak(k = 0) {
    const b = bus();
    if (!b) return;
    const f = midiHz(72 + [0, 2, 4, 7, 9, 12, 14][Math.abs(k) % 7]);
    tone(b, { f, f2: f * 1.62, glide: 0.07, type: "sine", peak: 0.16, attack: 0.004, decay: 0.11, wet: 0.2 });
    tone(b, { f: f * 2, f2: f * 2.8, glide: 0.06, type: "triangle", peak: 0.03, attack: 0.004, decay: 0.07, wet: 0.2 });
  },
  /** Caught one: the brass section agrees. */
  sting() {
    const b = bus();
    if (!b) return;
    [53, 60, 63, 67, 72].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.02 + i * 0.012, dur: 0.75, peak: 0.13, wet: 0.35 }));
    note(b, "bass", { f: midiHz(41), dur: 0.8, peak: 0.3 });
  },
  /** The wrong one: two muted notes going down. */
  oops() {
    const b = bus();
    if (!b) return;
    [
      [64, 0],
      [63, 0.2],
      [60, 0.42],
    ].forEach(([m, at]) => note(b, "ep", { f: midiHz(m), at, dur: 0.5, peak: 0.2, wet: 0.35 }));
    note(b, "bass", { f: midiHz(36), at: 0.42, dur: 0.8, peak: 0.24 });
  },
  /** The table stops on someone. */
  chosen() {
    const b = bus();
    if (!b) return;
    clave(b, { pitch: 1.1, peak: 0.24 });
    note(b, "marimba", { f: midiHz(79), at: 0.06, peak: 0.2 });
    note(b, "marimba", { f: midiHz(84), at: 0.15, peak: 0.2 });
  },
  /** 三、二、一: drums, each higher. */
  count(n: number) {
    const b = bus();
    if (!b) return;
    kick(b, { peak: 0.8 });
    note(b, "brass", { f: midiHz(n > 0 ? 55 + (3 - n) * 2 : 67), dur: n > 0 ? 0.22 : 0.6, peak: 0.14, wet: 0.3 });
  },
};
