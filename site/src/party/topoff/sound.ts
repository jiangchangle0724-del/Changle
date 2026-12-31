/**
 * 顶住了 by ear: whoever carries the glass is looking at the ceiling, so everything they need to know is heard. With a big
 * screen at the table the game is heard there, and from the phone on their forehead only the glass itself (`bus(true)`:
 * it lies still, it drips, a finger is on it).
 */
import { audioRunning, burst, bus, note, tone } from "../../lib/audio/engine";
import { isHushed, midiHz } from "../../lib/audio/core";
import { voiceFor, voiceSafe } from "../dj/announce";
import type { End } from "../../shared/topoff/rules";

/** It lies still: two soft notes up. It moved: one down. */
export function settledSound(on: boolean) {
  const b = bus(true);
  if (!b) return;
  if (on) [76, 83].forEach((n, i) => note(b, "musicbox", { f: midiHz(n), peak: 0.22, at: i * 0.09, dur: 0.5 }));
  else tone(b, { f: midiHz(55), f2: midiHz(48), glide: 0.18, type: "triangle", peak: 0.22, decay: 0.25 });
}
/** 3, 2, 1 */
export function countSound(n: number) {
  const b = bus();
  if (b) note(b, "marimba", { f: midiHz(n === 1 ? 74 : 69), peak: 0.36, dur: 0.3 });
}
/** 起！ A whistle going up; and the word itself, where a page's voice doesn't stop its sound (dj/announce.ts). */
export function goSound(zh: boolean) {
  const b = bus();
  if (b) {
    tone(b, { f: 700, f2: 1900, glide: 0.32, type: "triangle", peak: 0.3, attack: 0.01, decay: 0.42, wet: 0.2 });
    tone(b, { f: 704, f2: 1912, glide: 0.32, type: "sine", peak: 0.2, attack: 0.01, decay: 0.42, wet: 0.2 });
    burst(b, { dur: 0.2, decay: 0.25, type: "highpass", f: 5000, peak: 0.1, at: 0.28 });
  }
  const voice = voiceSafe() && !isHushed() ? voiceFor(zh) : null;
  if (!voice) return;
  const u = new SpeechSynthesisUtterance(zh ? "起！" : "Up!");
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 1.1;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** The glass itself: silent while it's level, a drip, drips, a trickle. */
export function drips(danger: () => number, vol = 1): () => void {
  let next = 0;
  const id = window.setInterval(() => {
    const d = danger();
    const now = performance.now();
    const b = bus(true);
    if (!b || !audioRunning() || d < 0.06 || now < next) return;
    next = now + 60 + 950 * (1 - d) ** 2.2;
    const f = 620 + 500 * d + Math.random() * 180;
    tone(b, { f, f2: f * 1.9, glide: 0.05, peak: (0.16 + 0.16 * d) * vol, attack: 0.002, decay: 0.09, wet: 0.35 });
    if (d > 0.55) burst(b, { dur: 0.1, decay: 0.14, type: "bandpass", f: 1500 + 1500 * d, q: 1.2, peak: 0.12 * d * vol, wet: 0.2 });
  }, 25);
  return () => window.clearInterval(id);
}
export function splashSound(vol = 1) {
  const b = bus(true);
  if (!b) return;
  burst(b, { dur: 0.22, decay: 0.28, type: "bandpass", f: 2400, f2: 800, q: 0.8, peak: 0.34 * vol, wet: 0.2 });
}
/** The last ten seconds. */
export function lateTick(left: number) {
  const b = bus();
  if (b) note(b, "marimba", { f: midiHz(left <= 3 ? 86 : 79), peak: 0.3, dur: 0.15 });
}
/** A finger on the glass. */
export function warnSound() {
  const b = bus(true);
  if (!b) return;
  for (let i = 0; i < 2; i++) tone(b, { f: 196, type: "square", peak: 0.13, attack: 0.004, decay: 0.16, at: i * 0.2, wet: 0.05 });
}

/** How it ended, each its own. */
export function endSound(end: End) {
  const b = bus();
  if (!b) return;
  if (end === "home") {
    [72, 76, 79, 84].forEach((n, i) => note(b, "brass", { f: midiHz(n), peak: 0.13, at: i * 0.09, dur: i === 3 ? 0.6 : 0.12 }));
  } else if (end === "drop") {
    burst(b, { dur: 0.05, decay: 0.12, type: "lowpass", f: 800, peak: 0.6 });
    for (let i = 0; i < 12; i++) note(b, "bell", { f: 1400 + Math.random() * 2600, peak: 0.07, at: 0.02 + Math.random() * 0.35, dur: 0.25 });
    burst(b, { dur: 0.5, decay: 0.5, type: "bandpass", f: 2200, f2: 600, q: 0.7, peak: 0.36, at: 0.04, wet: 0.2 });
  } else if (end === "dry") {
    // the last of it down the drain
    for (let i = 0; i < 7; i++) tone(b, { f: 420 - i * 34, f2: 250 - i * 18, glide: 0.09, type: "triangle", peak: 0.2, decay: 0.11, at: i * 0.1 + (i % 2) * 0.03 });
  } else {
    tone(b, { f: 233, f2: 220, glide: 0.5, type: "sawtooth", peak: 0.13, attack: 0.02, decay: 0.6 });
    tone(b, { f: 117, f2: 110, glide: 0.5, type: "square", peak: 0.07, attack: 0.02, decay: 0.6 });
  }
}
/** Into the tub: the pitch goes up as it fills, so the ear knows who has more. */
export function pourSound(from: number, to: number, ms: number) {
  const b = bus();
  if (!b) return;
  const s = ms / 1000;
  burst(b, { dur: s, decay: s + 0.15, type: "bandpass", f: 700 + 900 * from, f2: 700 + 1500 * to, q: 1.1, peak: 0.34, wet: 0.25 });
  const n = Math.round(ms / 55);
  for (let i = 0; i < n; i++) {
    const f = 300 + 620 * (from + ((to - from) * i) / n) + Math.random() * 90;
    tone(b, { f, f2: f * 1.5, glide: 0.05, peak: 0.12, attack: 0.002, decay: 0.08, at: (i * s) / n, wet: 0.3 });
  }
}
/** This tub is ahead now. */
export function aheadSound() {
  const b = bus();
  if (!b) return;
  [79, 84, 88, 91].forEach((n, i) => note(b, "bell", { f: midiHz(n), peak: 0.13, at: i * 0.06, dur: 0.7 }));
}
