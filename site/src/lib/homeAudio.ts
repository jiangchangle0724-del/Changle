/** Only these cues, the audio unlock and the music switch are needed on the front page. */
import { bell, bus, burst, isEnabled, marimba, midiHz, setEnabled, strike, tone } from "./audio/core";
export { audioRunning, initAudio, onAudioState, soundBlocked, tryAudio, unlockAudio } from "./audio/core";

let lastTick = 0;

// the lounge music (off unless asked for) loads the first time it's wanted, not with the home page
let music: Promise<typeof import("./music")> | null = null;
const loadMusic = () => (music ??= import("./music"));

export function setSfxEnabled(on: boolean) {
  setEnabled(on);
  if (!on) stopMusic();
}

export function isSfxEnabled() {
  return isEnabled();
}

/** What a season adds to the sounds of the front page (season/Xmas.tsx). */
export const extra: { tick?: () => void } = {};

export const homeSfx = {
  /** A wheel's pointer clicking past a peg. */
  tick(speed = 1) {
    const b = bus();
    if (!b) return;
    const now = performance.now();
    if (now - lastTick < 26) return;
    lastTick = now;
    extra.tick?.();
    const s = Math.max(0.35, Math.min(1.2, speed));
    burst(b, { dur: 0.004, decay: 0.012, f: 3200 + s * 600, q: 2.5, peak: 0.1 * s, wet: 0.1 });
    tone(b, { f: 1700 + s * 300, f2: 1100, glide: 0.015, peak: 0.04 * s, attack: 0.001, decay: 0.018, wet: 0.08 });
  },

  /** Something lands on its spot: a two-note marimba ding. */
  settle() {
    const b = bus();
    if (!b) return;
    marimba(b, { f: midiHz(84), peak: 0.16 });
    bell(b, { f: midiHz(88), at: 0.07, peak: 0.07 });
  },

  /** A soft click for ordinary buttons. */
  tap() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 1250, f2: 820, glide: 0.02, peak: 0.07, attack: 0.001, decay: 0.03, wet: 0.08 });
  },

  /** Something small appears (a chip, a vote). */
  pop() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 480, f2: 980, glide: 0.035, peak: 0.12, attack: 0.002, decay: 0.06, wet: 0.2 });
  },

  /** Glasses touching. */
  clink(vol = 1) {
    const b = bus();
    if (!b) return;
    const j = 1 + (Math.random() - 0.5) * 0.04;
    strike(b, 2370 * j, [1, 1.65, 2.31, 3.09], [1, 0.6, 0.38, 0.22], [0.95, 0.6, 0.42, 0.28], { peak: 0.13 * vol, wet: 0.4 });
    strike(b, 2690 * j, [1, 1.57, 2.24], [0.75, 0.45, 0.25], [0.8, 0.5, 0.3], { at: 0.028, peak: 0.13 * vol, wet: 0.4 });
    burst(b, { dur: 0.004, decay: 0.008, type: "highpass", f: 5200, q: 0.7, peak: 0.06 * vol, wet: 0.1 });
  },
};

/* ---------------- background music ---------------- */

export function startMusic() {
  void loadMusic().then((m) => m.startBackground());
}

export function stopMusic() {
  // (nothing to stop if it never loaded)
  void music?.then((m) => m.stopBackground());
}

export function haptic(pattern: number | number[] = 8) {
  try {
    // (a browser refuses, and says so in the console, until the page has been touched once)
    if (typeof navigator !== "undefined" && "vibrate" in navigator && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
  } catch {
    /* no haptics on this device */
  }
}
