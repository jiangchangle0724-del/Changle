/**
 * Truth or Dare's own sounds, synthesized like the rest of the party's (lib/sfx.ts): the bottle
 * knocking to a stop, a heartbeat while it crawls to its last seat, a sting for each kind of card,
 * and a hotter version of each at a hotter table. Nothing to download.
 */
import { bus, burst, clave, crash, duck, kick, midiHz, note, strike, tone } from "../lib/audio/engine";
import { quietly } from "../lib/safely";
import { sfx } from "../lib/sfx";
import type { Heat } from "../data/truthDare";
import type { Season } from "../shared/season";

type Kind = "truth" | "dare" | "secret";

/** Glass on porcelain: a short knock with a ring in it. */
function knock(peak: number, at = 0) {
  const b = bus();
  if (!b) return;
  tone(b, { at, f: 150, f2: 92, glide: 0.07, peak: peak * 0.9, attack: 0.002, decay: 0.12, wet: 0.1 });
  strike(b, 1480, [1, 2.32, 4.25, 6.63], [1, 0.5, 0.25, 0.12], [0.32, 0.22, 0.14, 0.09], { at, peak: peak * 0.55, wet: 0.3 });
}

/** A few sparks from the embers: tiny crackles scattered over `seconds`. */
function crackle(seconds: number, peak: number, at = 0) {
  const b = bus();
  if (!b) return;
  // a handful is enough to hear embers; every spark is a few audio nodes for the phone to run
  for (let i = 0; i < Math.round(seconds * 6); i++) {
    burst(b, {
      at: at + Math.random() * seconds,
      dur: 0.002,
      decay: 0.006 + Math.random() * 0.01,
      type: "highpass",
      f: 2600 + Math.random() * 4200,
      q: 0.8,
      peak: peak * (0.4 + Math.random() * 0.6),
      wet: 0.2,
    });
  }
}

export const truthSfx = /* @__PURE__ */ quietly({
  /** The cork comes out: a round pop with the gas behind it. */
  cork() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 190, f2: 620, glide: 0.028, peak: 0.42, attack: 0.001, decay: 0.05, wet: 0.2 });
    burst(b, { dur: 0.004, decay: 0.02, type: "bandpass", f: 1100, q: 1.2, peak: 0.26, wet: 0.25 });
    burst(b, { at: 0.02, dur: 0.24, attack: 0.01, type: "highpass", f: 5200, q: 0.6, peak: 0.05, wet: 0.3 });
  },

  /** ...and lands on a head: wood on a dumpling, and it springs. */
  bonk() {
    const b = bus();
    if (!b) return;
    strike(b, 720, [1, 2.7, 4.9], [1, 0.4, 0.16], [0.07, 0.05, 0.03], { peak: 0.24, wet: 0.12 });
    tone(b, { at: 0.02, f: 240, f2: 420, glide: 0.09, peak: 0.12, attack: 0.004, decay: 0.12, wet: 0.1 });
  },

  /** The two choices come up off the table: two cards sliding, one just after the other. */
  dealt() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.09, attack: 0.02, type: "bandpass", f: 2100, f2: 3800, q: 0.8, peak: 0.09, wet: 0.15 });
    burst(b, { at: 0.07, dur: 0.1, attack: 0.02, type: "bandpass", f: 2300, f2: 4300, q: 0.8, peak: 0.09, wet: 0.15 });
  },

  /** A card taken up and turned over: the air, then the snap of it landing. */
  turned() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.3, attack: 0.14, type: "bandpass", f: 700, f2: 2600, q: 0.9, peak: 0.07, wet: 0.25 });
    burst(b, { at: 0.36, dur: 0.012, decay: 0.05, type: "bandpass", f: 2400, q: 1, peak: 0.13, wet: 0.12 });
  },

  /** A card thrown off the table: right, done, rises; left, the penalty, falls. */
  thrown(dir: 1 | -1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.24, attack: 0.05, type: "bandpass", f: dir > 0 ? 900 : 2400, f2: dir > 0 ? 3600 : 500, q: 0.9, peak: 0.1, wet: 0.2 });
  },

  /** A dumpling poked: a small squeak, a different one for each. */
  poke(i: number) {
    const b = bus();
    if (!b) return;
    const f = midiHz(76 + ((i * 5) % 12));
    tone(b, { f, f2: f * 1.5, glide: 0.07, peak: 0.1, attack: 0.004, decay: 0.09, wet: 0.15 });
  },

  /**
   * The bottle comes to rest on someone: the glass knocks, then the table's heat answers. `settled`:
   * the spin already rang its own little chime (online), so mild adds nothing more.
   */
  landed(heat: Heat, settled = false) {
    const b = bus();
    if (!b) return;
    knock(0.16);
    if (heat === 1) {
      if (settled) return;
      note(b, "marimba", { f: midiHz(79), at: 0.08, peak: 0.18 });
      note(b, "marimba", { f: midiHz(84), at: 0.19, peak: 0.2 });
      note(b, "bell", { f: midiHz(91), at: 0.19, peak: 0.05 });
      return;
    }
    if (heat === 2) {
      duck(b, 0.9);
      kick(b, { at: 0.07, peak: 0.5, tone: 0.9 });
      [62, 65, 69, 74].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.07, dur: 0.2, peak: 0.06 }));
      note(b, "bell", { f: midiHz(86), at: 0.16, peak: 0.05 });
      return;
    }
    // 特辣: a deep boom, a dark chord, the cymbal hanging in the air and the heart going
    duck(b, 1.6, 0.25);
    kick(b, { at: 0.06, peak: 0.9, tone: 0.5 });
    [50, 53, 56, 61].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.06, dur: 0.7, peak: 0.055 }));
    crash(b, { at: 0.06, peak: 0.1, decay: 1.6 });
    kick(b, { at: 0.62, peak: 0.42, tone: 0.55 });
    kick(b, { at: 0.8, peak: 0.32, tone: 0.5 });
    crackle(1.2, 0.05, 0.1);
  },

  /** One beat of a held breath while the bottle crawls; a hotter table hears it louder. */
  beat(heat: Heat) {
    sfx.heartbeat(0.45 + heat * 0.18);
  },

  /** What the one picked chose: porcelain for a truth, a brass dare, a hush for a whisper. */
  picked(kind: Kind) {
    const b = bus();
    if (!b) return;
    if (kind === "truth") {
      strike(b, 2200, [1, 2.76, 5.4], [1, 0.42, 0.2], [0.7, 0.45, 0.25], { peak: 0.08, wet: 0.45 });
      note(b, "bell", { f: midiHz(88), at: 0.06, peak: 0.06 });
    } else if (kind === "dare") {
      burst(b, { dur: 0.26, attack: 0.18, f: 300, f2: 2600, q: 1.1, peak: 0.06, wet: 0.3 });
      kick(b, { at: 0.22, peak: 0.45, tone: 1.1 });
      note(b, "brass", { f: midiHz(67), at: 0.22, dur: 0.12, peak: 0.08 });
      note(b, "brass", { f: midiHz(74), at: 0.22, dur: 0.22, peak: 0.07 });
    } else {
      burst(b, { dur: 0.6, attack: 0.14, type: "bandpass", f: 5200, f2: 3600, q: 0.9, peak: 0.07, wet: 0.35 });
      note(b, "bell", { f: midiHz(75), at: 0.2, peak: 0.04 });
      note(b, "bell", { f: midiHz(78), at: 0.32, peak: 0.035 });
    }
  },

  /** 听天由命: the choice flickering between truth and dare, a little higher each time. */
  fate(step: number) {
    const b = bus();
    if (!b) return;
    clave(b, { pitch: step % 2 ? 1.26 : 1, peak: 0.13 + Math.min(step, 8) * 0.01 });
  },

  /** The lid is off: each kind has its sting, and 特辣 adds the boom and the embers. */
  revealed(kind: Kind, heat: Heat) {
    const b = bus();
    if (!b) return;
    if (kind === "truth") {
      [79, 84, 88, 91].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: i * 0.06, peak: 0.06 }));
    } else if (kind === "dare") {
      duck(b, 1);
      note(b, "brass", { f: midiHz(67), dur: 0.1, peak: 0.07 });
      note(b, "brass", { f: midiHz(72), at: 0.09, dur: 0.1, peak: 0.07 });
      note(b, "brass", { f: midiHz(76), at: 0.18, dur: 0.4, peak: 0.08 });
      kick(b, { at: 0.18, peak: 0.45 });
      crash(b, { at: 0.18, peak: 0.08, decay: 0.9 });
    } else {
      [57, 60, 64].forEach((m) => note(b, "pad", { f: midiHz(m), dur: 1, peak: 0.035 }));
      note(b, "bell", { f: midiHz(81), at: 0.22, peak: 0.04 });
    }
    if (heat === 3) {
      duck(b, 1.4, 0.3);
      kick(b, { at: 0.02, peak: 0.7, tone: 0.45 });
      burst(b, { at: 0.02, dur: 0.5, attack: 0.01, type: "lowpass", f: 900, f2: 120, q: 0.7, peak: 0.08, wet: 0.3 });
      kick(b, { at: 0.5, peak: 0.36, tone: 0.55 });
      kick(b, { at: 0.68, peak: 0.28, tone: 0.5 });
      crackle(1.4, 0.05, 0.05);
    }
  },

  /** ...and if it only comes up on a feast, that too, just after: sleigh bells, a clock striking with a sparkle, a drum and a gong. */
  feast(season: Season) {
    const b = bus();
    if (!b) return;
    if (season === "xmas") {
      for (const at of [0.42, 0.58, 0.74]) {
        strike(b, 2790, [1, 1.31, 1.72, 2.23, 2.9], [0.7, 1, 0.8, 0.5, 0.3], [0.22, 0.18, 0.15, 0.1, 0.07], { at, peak: at > 0.7 ? 0.075 : 0.05, wet: 0.3 });
        burst(b, { at, dur: 0.02, decay: 0.07, type: "highpass", f: 6400, q: 0.7, peak: 0.028, wet: 0.2 });
      }
      note(b, "bell", { f: midiHz(100), at: 0.74, peak: 0.03 });
    } else if (season === "nye") {
      strike(b, midiHz(76), [1, 2, 2.4, 3, 4.2], [1, 0.6, 0.35, 0.25, 0.12], [1.5, 1, 0.7, 0.5, 0.3], { at: 0.4, peak: 0.07, wet: 0.45 });
      [96, 100, 103, 108].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.52 + i * 0.05, peak: 0.022 }));
    } else {
      kick(b, { at: 0.36, peak: 0.34, tone: 1.5 });
      kick(b, { at: 0.54, peak: 0.4, tone: 1.5 });
      strike(b, 311, [1, 1.48, 1.93, 2.56, 3.4], [1, 0.8, 0.7, 0.5, 0.3], [1.3, 1, 0.8, 0.5, 0.3], { at: 0.72, peak: 0.09, wet: 0.3 });
      crash(b, { at: 0.72, peak: 0.05, decay: 0.8 });
    }
  },

  /** A card kept as a picture: the shutter, there and back... */
  snap() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.004, decay: 0.03, type: "highpass", f: 3600, q: 0.8, peak: 0.24, wet: 0.1 });
    burst(b, { at: 0.075, dur: 0.006, decay: 0.045, type: "bandpass", f: 2000, q: 0.9, peak: 0.2, wet: 0.12 });
  },
  /** ...and it's there. */
  developed() {
    const b = bus();
    if (!b) return;
    [79, 84, 91].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: i * 0.07, peak: 0.045 }));
  },

  /** Done: two glasses touch and the table claps. */
  done() {
    sfx.clink(0.8);
    sfx.applause(1.1, 0.4);
  },

  /** The coin goes up spinning, and lands. */
  coinUp() {
    const b = bus();
    if (!b) return;
    strike(b, 3900, [1, 1.52, 2.4], [1, 0.5, 0.3], [0.5, 0.35, 0.2], { peak: 0.06, wet: 0.35 });
    for (let i = 0; i < 9; i++) burst(b, { at: 0.08 + i * 0.07, dur: 0.003, decay: 0.012, type: "bandpass", f: 5200 - i * 180, q: 3, peak: 0.03, wet: 0.2 });
  },
  coinDown() {
    knock(0.08);
    const b = bus();
    if (!b) return;
    strike(b, 3300, [1, 1.52, 2.4], [1, 0.45, 0.25], [0.9, 0.6, 0.3], { at: 0.03, peak: 0.07, wet: 0.4 });
  },
});
