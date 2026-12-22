/**
 * How 额头便利贴 sounds and feels in the hand: the paper's own noises, made in the browser like the
 * rest of the party's sounds (lib/sfx.ts), and the buzzes that go with them.
 *
 * Buzzing: Android phones buzz to a pattern (lib/sfx.ts haptic). iPhones' browsers can't buzz at
 * all; the one tick they give is a switch being flicked, and only while a finger is on the screen,
 * so on an iPhone a tap on one of this game's buttons ticks (tick) and the rest stays silent.
 */
import { bus, burst, midiHz, note, tone } from "../../lib/audio/engine";
import { haptic } from "../../lib/sfx";

/** the happy scale every rising run here is drawn from: C major pentatonic from C5 */
const STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const step = (n: number) => midiHz(72 + STEP[Math.max(0, Math.min(STEP.length - 1, n))]);
/** no two rips sound the same */
const vary = (x: number, by = 0.12) => x * (1 + (Math.random() - 0.5) * 2 * by);

export const paper = {
  /** A sheet torn off the pad, downwards: the glue lets go in a run of little snaps, then it flies. */
  tear() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.17, attack: 0.008, type: "bandpass", f: vary(1100), f2: vary(4600), q: 0.8, hp: 420, peak: 0.17, wet: 0.08 });
    for (let i = 0; i < 7; i++) burst(b, { at: 0.012 + i * 0.019 * vary(1, 0.3), dur: 0.004, decay: 0.012, type: "bandpass", f: vary(2600 + i * 420, 0.2), q: 1.6, peak: 0.07 - i * 0.005, wet: 0.06 });
    burst(b, { at: 0.13, dur: 0.16, attack: 0.03, type: "bandpass", f: 2400, f2: 700, q: 0.7, peak: 0.06, wet: 0.16 });
  },
  /** A sheet flipped up and over: a soft flap, no rip to speak of. */
  flip() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.13, attack: 0.02, type: "bandpass", f: 800, f2: 2600, q: 0.7, peak: 0.12, wet: 0.1 });
    burst(b, { at: 0.12, dur: 0.12, attack: 0.012, type: "bandpass", f: 2200, f2: 800, q: 0.8, peak: 0.08, wet: 0.14 });
  },
  /** One pad sliding past another on the shelf. */
  slide(way: 1 | -1 = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.045, attack: 0.004, type: "bandpass", f: way > 0 ? 1500 : 2100, f2: way > 0 ? 2400 : 1300, q: 1.1, peak: 0.055, wet: 0.08 });
    tone(b, { f: 190, f2: 130, glide: 0.03, peak: 0.035, attack: 0.001, decay: 0.04, wet: 0.06 });
  },
  /** A note pressed on: a soft thump with a crisp edge. */
  stick() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 170, f2: 92, glide: 0.06, peak: 0.15, attack: 0.002, decay: 0.08, wet: 0.08 });
    burst(b, { dur: 0.012, decay: 0.028, f: 2600, q: 1.2, peak: 0.1, wet: 0.1 });
  },
  /** One of the turn's notes landing on the wall: each a step up the scale (a passed one lands dull). */
  land(n: number, ok = true) {
    const b = bus();
    if (!b) return;
    if (ok) note(b, "marimba", { f: step(n), peak: 0.12 });
    burst(b, { dur: 0.01, decay: 0.022, f: vary(ok ? 2400 : 900), q: 1.1, peak: ok ? 0.05 : 0.07, wet: 0.08 });
  },
  /** Got one: the tear, and a chime a step higher for each one in a row. */
  got(run: number) {
    const b = bus();
    if (!b) return;
    paper.tear();
    const n = Math.min(run - 1, 6);
    note(b, "marimba", { f: step(2 + n), peak: 0.17 });
    note(b, "marimba", { f: step(4 + n), at: 0.075, peak: 0.17 });
    if (run >= 3) note(b, "bell", { f: step(Math.min(10, 5 + n)), at: 0.15, peak: 0.05 + Math.min(0.05, run * 0.008) });
  },
  /** The marker's squeak as somebody draws. */
  squeak(speed: number) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.03, attack: 0.008, type: "bandpass", f: 1800 + Math.min(1400, speed * 900), q: 5, peak: 0.012 + Math.min(0.02, speed * 0.012), wet: 0.05 });
  },
};

/** Buzz patterns, in milliseconds (on, off, on…). */
export const BUZZ = {
  tick: 8,
  notch: 5,
  count: 16,
  go: 45,
  ok: [16, 36, 26],
  pass: 20,
  last: 12,
  timeUp: [110, 70, 180],
  land: 7,
} as const;

const IOS = typeof navigator !== "undefined" && /iP(hone|ad|od)/.test(navigator.userAgent) && !("vibrate" in navigator);
let flicker: HTMLLabelElement | null = null;

/**
 * A buzz to the pattern where the phone can (Android). On an iPhone, the switch's own tick instead:
 * Safari ticks for a switch flicked while a finger is on the screen, and for nothing else, so there
 * it only answers taps (a nod or the clock stay silent in the hand).
 */
export function buzz(pattern: number | readonly number[]) {
  if (!IOS) return haptic(typeof pattern === "number" ? pattern : [...pattern]);
  try {
    if (!flicker) {
      flicker = document.createElement("label");
      flicker.setAttribute("aria-hidden", "true");
      flicker.className = "pi-flicker";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.tabIndex = -1;
      flicker.append(input);
      document.body.append(flicker);
    }
    const was = document.activeElement as HTMLElement | null;
    flicker.click();
    // (the switch must not keep the focus: the keyboard, or the button, keep it)
    if (was && document.activeElement !== was) was.focus({ preventScroll: true });
  } catch {
    /* no tick on this phone */
  }
}

/** A light tick for a tap on one of the game's buttons. */
export const tick = () => buzz(BUZZ.tick);
