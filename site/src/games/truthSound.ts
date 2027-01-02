/**
 * Truth or Dare's own sounds, synthesized like the rest of the party's (lib/sfx.ts): the bottle
 * knocking to a stop, a heartbeat while it crawls to its last seat, a sting for each kind of card,
 * and a hotter version of each at a hotter table. Nothing to download.
 */
import { bus, burst, clave, crash, duck, kick, midiHz, note, strike, tone } from "../lib/audio/engine";
import { quietly } from "../lib/safely";
import { sfx } from "../lib/sfx";
import type { Look } from "../data/truthDare";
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
  landed(heat: Look, settled = false) {
    const b = bus();
    if (!b) return;
    knock(0.16);
    if (heat === "heart") {
      // (gently: whoever it is has something to say)
      [67, 71, 74, 79].forEach((m, i) => note(b, "musicbox", { f: midiHz(m), at: 0.1 + i * 0.1, peak: 0.07 }));
      return;
    }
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
  beat(heat: Look) {
    sfx.heartbeat(0.45 + (heat === "heart" ? 1 : heat) * 0.18);
  },

  /** 只玩走心, on: a heartbeat, and a music box runs up; off: it runs down again. */
  hearts(on: boolean) {
    const b = bus();
    if (!b) return;
    if (on) sfx.heartbeat(0.6);
    const run = on ? [67, 71, 74, 78, 83] : [79, 74, 71];
    run.forEach((m, i) => note(b, "musicbox", { f: midiHz(m), at: (on ? 0.3 : 0) + i * 0.085, peak: 0.09 }));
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

  /** The lid is off: each kind has its sting, and 特辣 adds the boom and the embers. (只玩走心 has neither brass nor cymbal.) */
  revealed(kind: Kind, heat: Look) {
    const b = bus();
    if (!b) return;
    if (heat === "heart" && kind !== "secret") {
      (kind === "truth" ? [79, 83, 86, 91] : [74, 79, 83, 86]).forEach((m, i) => note(b, "musicbox", { f: midiHz(m), at: i * 0.075, peak: 0.1 }));
      [55, 62, 66, 71].forEach((m) => note(b, "pad", { f: midiHz(m), dur: 1.1, peak: 0.028 }));
      if (kind === "dare") kick(b, { at: 0.02, peak: 0.3, tone: 0.8 });
      return;
    }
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

  /** ...and if it comes from another country: the stamp stuck on, and the postmark thumped over it (truthFrom.css has the moments). */
  stamped(at = 0.3) {
    const b = bus();
    if (!b) return;
    burst(b, { at, dur: 0.008, decay: 0.05, type: "bandpass", f: 1700, q: 0.8, peak: 0.13, wet: 0.06 });
    kick(b, { at: at + 0.18, peak: 0.3, tone: 1.9 });
    burst(b, { at: at + 0.18, dur: 0.012, decay: 0.075, type: "bandpass", f: 640, q: 0.7, peak: 0.2, wet: 0.12 });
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

  /* ---------- the last bottle (TruthFinale.tsx) ---------- */

  /** It shakes, harder each time (`k` 0 to 2): glass rattling on wood, and the gas wanting out. */
  shaken(k: number) {
    const b = bus();
    if (!b) return;
    for (let i = 0; i < 7 + k * 2; i++) strike(b, 1500 + ((i * 97) % 420), [1, 2.4, 4.3], [1, 0.4, 0.2], [0.05, 0.04, 0.03], { at: i * 0.031, peak: 0.05 + k * 0.03, wet: 0.12 });
    burst(b, { dur: 0.24 + k * 0.05, attack: 0.1, type: "highpass", f: 3200 + k * 900, q: 0.7, peak: 0.028 + k * 0.022, wet: 0.2 });
    kick(b, { peak: 0.18 + k * 0.1, tone: 0.7 });
  },

  /** The cork goes, and everything after it. */
  burst() {
    const b = bus();
    if (!b) return;
    duck(b, 2.4, 0.25);
    tone(b, { f: 170, f2: 760, glide: 0.03, peak: 0.6, attack: 0.001, decay: 0.07, wet: 0.35 });
    burst(b, { dur: 0.006, decay: 0.03, type: "bandpass", f: 1300, q: 1.1, peak: 0.42, wet: 0.35 });
    kick(b, { at: 0.015, peak: 0.95, tone: 0.55 });
    crash(b, { at: 0.02, peak: 0.12, decay: 1.7 });
    burst(b, { at: 0.03, dur: 1.15, attack: 0.02, type: "highpass", f: 4200, f2: 2600, q: 0.6, peak: 0.13, wet: 0.3 });
    [72, 79, 84, 91].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.1 + i * 0.055, peak: 0.05 }));
  },

  /** It fills the room (`up`), or drains away. */
  poured(up: boolean, seconds: number) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: seconds, attack: seconds * 0.35, type: "bandpass", f: up ? 260 : 1500, f2: up ? 1500 : 240, q: 0.8, peak: 0.13, wet: 0.35 });
    burst(b, { dur: seconds, attack: seconds * 0.3, type: "lowpass", f: up ? 240 : 700, f2: up ? 700 : 180, q: 0.7, peak: 0.12, wet: 0.2 });
    for (let i = 0; i < 9; i++) {
      const k = i / 9;
      const f = (up ? 210 + 330 * k : 520 - 300 * k) * (0.9 + ((i * 37) % 10) / 45);
      tone(b, { at: 0.08 + k * seconds * 0.85, f, f2: f * 1.75, glide: 0.06, peak: 0.055, attack: 0.006, decay: 0.07, wet: 0.3 });
    }
  },

  /** The light looks about: a roll that grows. */
  sought(seconds: number) {
    const b = bus();
    if (!b) return;
    const n = Math.round(seconds * 30);
    for (let i = 0; i < n; i++) burst(b, { at: (i / n) * seconds, dur: 0.003, decay: 0.035, type: "bandpass", f: 1900, q: 0.7, hp: 500, peak: 0.03 + 0.1 * (i / n) ** 1.6, wet: 0.14 });
    burst(b, { dur: seconds, attack: seconds * 0.9, type: "highpass", f: 5200, q: 0.6, peak: 0.05, wet: 0.35 });
  },

  /** Out of the pool, up; or back down into it. */
  splashed(up: boolean) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.03, attack: 0.004, decay: 0.24, type: "bandpass", f: up ? 1700 : 1000, f2: up ? 3400 : 500, q: 0.6, peak: 0.2, wet: 0.3 });
    burst(b, { dur: 0.02, decay: 0.34, type: "highpass", f: 3600, q: 0.6, peak: 0.07, wet: 0.35 });
    tone(b, { f: up ? 230 : 520, f2: up ? 880 : 150, glide: up ? 0.24 : 0.16, peak: 0.13, attack: 0.006, decay: 0.2, wet: 0.2 });
  },

  /** A title: a chord a step higher each time (`i`), the last one with everything there is. */
  titled(i: number, last: boolean) {
    const b = bus();
    if (!b) return;
    duck(b, 1.2, 0.4);
    const root = 60 + [0, 2, 4, 5, 7][Math.min(i, 4)];
    const chord = last ? [0, 7, 12, 16, 19, 24] : [0, 7, 12, 16];
    chord.forEach((m) => note(b, "brass", { f: midiHz(root + m), dur: last ? 0.75 : 0.34, peak: last ? 0.055 : 0.06 }));
    [12, 16, 19, 24].forEach((m, k) => note(b, "bell", { f: midiHz(root + 12 + m), at: 0.05 + k * 0.05, peak: 0.045 }));
    kick(b, { peak: last ? 0.8 : 0.55, tone: 0.8 });
    crash(b, { peak: last ? 0.15 : 0.08, decay: last ? 1.7 : 0.9 });
    sfx.applause(last ? 1.7 : 1, last ? 0.6 : 0.38);
  },

  /** The scoreboard: a little fanfare, and everybody's glasses. */
  settled() {
    const b = bus();
    if (!b) return;
    duck(b, 1.8, 0.35);
    [
      [67, 0],
      [72, 0.13],
      [76, 0.26],
      [79, 0.4],
    ].forEach(([m, at]) => note(b, "brass", { f: midiHz(m), at, dur: at > 0.3 ? 0.8 : 0.12, peak: 0.075 }));
    [48, 60, 64, 67].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.4, dur: 0.8, peak: 0.045 }));
    kick(b, { at: 0.4, peak: 0.7 });
    crash(b, { at: 0.4, peak: 0.13, decay: 1.6 });
    sfx.clink(0.9);
    sfx.applause(2.2, 0.55);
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
