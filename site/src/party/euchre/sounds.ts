import { bus, burst, clap, crash, duck, kick, midiHz, note, snare, strike, tom, tone } from "../../lib/audio/engine";

/*
 * What the card table sounds like: paper on baize, clay chips, knuckles on the rail, a coin. All made in
 * the browser like the rest of the site's sounds. Each one belongs to something seen landing, so the
 * table (Board.tsx) plays it when that lands and not when the move was made.
 */
const near = (x: number, by: number) => x * (1 + (Math.random() - 0.5) * by);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

export const eu = {
  /** One card off the deck: a snap of paper, each a little different. */
  deal(vol = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.05, attack: 0.004, f: near(3400, 0.3), f2: 1700, q: 0.8, hp: 900, peak: 0.075 * vol, wet: 0.1 });
    burst(b, { at: 0.045, dur: 0.006, decay: 0.022, type: "lowpass", f: near(1300, 0.3), q: 0.7, peak: 0.1 * vol, wet: 0.08 });
  },

  /** A card lands on the cloth; `hit` 0 to 1, how hard it was thrown. */
  slap(hit = 0, vol = 1) {
    const b = bus();
    if (!b) return;
    const k = 0.55 + hit * 0.75;
    burst(b, { dur: 0.008, decay: 0.045 + hit * 0.05, type: "lowpass", f: near(1500 + hit * 900, 0.15), q: 0.7, peak: 0.26 * k * vol, wet: 0.14 });
    tone(b, { f: near(190, 0.1), f2: 92, glide: 0.06, peak: 0.13 * k * vol, attack: 0.002, decay: 0.08 + hit * 0.06, wet: 0.1 });
    burst(b, { dur: 0.003, decay: 0.012, type: "highpass", f: 3600, q: 0.7, peak: 0.055 * k * vol, wet: 0.1 });
    if (hit > 0.35) {
      kick(b, { peak: 0.62 * hit * vol, tone: 1.1 });
      burst(b, { at: 0.004, dur: 0.02, decay: 0.12, type: "lowpass", f: 900, q: 0.6, peak: 0.24 * hit * vol, wet: 0.3 });
    }
  },

  /** A card turned over where it lies. */
  turn(vol = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.09, attack: 0.03, f: 1500, f2: 3600, q: 0.9, hp: 700, peak: 0.07 * vol, wet: 0.15 });
    burst(b, { at: 0.2, dur: 0.006, decay: 0.035, type: "lowpass", f: 1700, q: 0.8, peak: 0.2 * vol, wet: 0.14 });
  },

  /** A finger takes hold of a card, or slides on to the next one. */
  brush(vol = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.035, attack: 0.01, f: near(2900, 0.25), q: 1.1, hp: 1500, peak: 0.032 * vol, wet: 0.05 });
  },

  /** Not that one. */
  no() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 210, f2: 150, glide: 0.07, type: "triangle", peak: 0.12, attack: 0.003, decay: 0.07, wet: 0.1 });
    tone(b, { f: 180, f2: 128, glide: 0.07, type: "triangle", at: 0.1, peak: 0.12, attack: 0.003, decay: 0.09, wet: 0.1 });
  },

  /** Two knuckles on the rail: pass. */
  knock(vol = 1) {
    const b = bus();
    if (!b) return;
    for (const at of [0, 0.13]) {
      tone(b, { f: near(235, 0.06), f2: 150, glide: 0.04, at, peak: 0.24 * vol, attack: 0.001, decay: 0.07, wet: 0.2 });
      burst(b, { at, dur: 0.004, decay: 0.03, type: "bandpass", f: 900, q: 1.6, peak: 0.12 * vol, wet: 0.2 });
    }
  },

  /** Trump is named: the coin rings, and the table's lamps come up under it. */
  named(vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.1);
    strike(b, 1980, [1, 1.51, 2.42, 3.6], [1, 0.55, 0.34, 0.2], [0.9, 0.7, 0.45, 0.3], { peak: 0.1 * vol, wet: 0.4 });
    [60, 64, 67, 72].forEach((m, i) => note(b, "marimba", { f: midiHz(m), at: 0.1 + i * 0.055, peak: 0.15 * vol }));
    note(b, "bell", { f: midiHz(84), at: 0.36, peak: 0.09 * vol });
    kick(b, { at: 0.34, peak: 0.6 * vol });
    crash(b, { at: 0.34, peak: 0.07 * vol, decay: 0.9 });
  },

  /** Someone plays without their partner. */
  alone(vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.8);
    for (let i = 0; i < 12; i++) snare(b, { at: i * 0.045, peak: (0.05 + i * 0.013) * vol });
    [55, 60, 64].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.56, dur: 0.16, peak: 0.075 * vol }));
    [60, 64, 67].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.78, dur: 0.6, peak: 0.08 * vol }));
    kick(b, { at: 0.56, peak: 0.6 * vol });
    kick(b, { at: 0.78, peak: 0.85 * vol });
    crash(b, { at: 0.78, peak: 0.16 * vol });
  },

  /** A trick is swept up and its chip put down: ours climb a scale, theirs only clack. */
  chip(ours: boolean, nth: number, vol = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.2, attack: 0.07, f: 2300, f2: 700, q: 0.9, peak: 0.05 * vol, wet: 0.2 });
    strike(b, near(1650, 0.05), [1, 1.93, 3.1], [1, 0.5, 0.25], [0.07, 0.05, 0.03], { at: 0.3, peak: 0.16 * vol, wet: 0.16 });
    strike(b, near(1500, 0.05), [1, 1.9], [1, 0.4], [0.06, 0.04], { at: 0.36, peak: 0.1 * vol, wet: 0.16 });
    if (ours) note(b, "marimba", { f: midiHz(72 + PENTA[Math.min(PENTA.length - 1, nth * 2)]), at: 0.32, peak: 0.17 * vol });
    else note(b, "marimba", { f: midiHz(55 - nth), at: 0.32, peak: 0.12 * vol });
  },

  /** A lamp on the scoreboard. */
  lamp(step: number, vol = 1) {
    const b = bus();
    if (!b) return;
    note(b, "musicbox", { f: midiHz(79 + PENTA[Math.min(PENTA.length - 1, step)]), peak: 0.13 * vol });
  },

  /** The makers fell short. Good news to one side; to the other, four steps down. */
  euchred(good: boolean, vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.6);
    kick(b, { peak: 0.95 * vol });
    snare(b, { peak: 0.32 * vol });
    crash(b, { peak: 0.2 * vol, decay: 1.3 });
    if (good) {
      [67, 71, 74, 79].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.12 + i * 0.09, dur: i === 3 ? 0.55 : 0.1, peak: 0.08 * vol }));
      for (let i = 0; i < 9; i++) clap(b, { at: 0.45 + i * 0.06 + Math.random() * 0.03, peak: 0.1 * vol });
    } else [58, 57, 56, 55].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.18 + i * 0.24, dur: i === 3 ? 0.75 : 0.2, peak: 0.08 * vol }));
  },

  /** All five tricks. */
  march(vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.5);
    [0, 0.09, 0.18].forEach((at, i) => tom(b, { at, pitch: 0.9 + i * 0.25, peak: 0.35 * vol }));
    [72, 76, 79, 84].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.28 + i * 0.09, dur: i === 3 ? 0.6 : 0.09, peak: 0.075 * vol }));
    crash(b, { at: 0.55, peak: 0.18 * vol });
    kick(b, { at: 0.55, peak: 0.8 * vol });
  },

  /** The hand is counted: a point for us, or for them. */
  point(ours: boolean, vol = 1) {
    const b = bus();
    if (!b) return;
    const up = ours ? [72, 76, 79] : [67, 64, 60];
    up.forEach((m, i) => note(b, "marimba", { f: midiHz(m), at: i * 0.09, peak: 0.17 * vol }));
    if (ours) note(b, "bell", { f: midiHz(91), at: 0.28, peak: 0.07 * vol });
  },
};
