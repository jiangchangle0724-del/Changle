/**
 * 木头人蹦迪 · what the wood sounds like (Dec 21), made in the browser like the rest of the site's
 * sounds: a wooden bar's own overtones for every knock, lower for a heavy fall, ticks running out
 * over the floor as it turns, a crack and a pop as each of them breaks out.
 */
import { burst, bus, midiHz, note, strike, tone, type Bus } from "../../../lib/audio/engine";
import type { ClubEvent } from "./club";

/** One knock of wood: a bar's overtones, gone in a tenth of a second, and the tick of the hit. */
function knock(b: Bus, f: number, peak: number, at = 0, long = 1) {
  strike(b, f, [1, 2.57, 4.64, 6.98], [1, 0.55, 0.28, 0.14], [0.085 * long, 0.05 * long, 0.03, 0.018], { at, peak, wet: 0.16 });
  burst(b, { at, dur: 0.002, decay: 0.012, type: "bandpass", f: Math.min(5200, f * 6), q: 0.9, peak: peak * 0.5, wet: 0.1 });
}

const last: Partial<Record<ClubEvent, { at: number; n: number }>> = {};
/** A whole floor of them can land at once: the first few are heard, spread a little apart. */
function turn(e: ClubEvent, most: number, within: number): number {
  const now = performance.now();
  const l = last[e];
  if (!l || now - l.at > within) {
    last[e] = { at: now, n: 1 };
    return 0;
  }
  l.n++;
  return l.n > most ? -1 : l.n - 1;
}

export function clubNoise(e: ClubEvent) {
  const b = bus();
  if (!b) return;
  if (e === "land") {
    const i = turn(e, 4, 260);
    if (i < 0) return;
    knock(b, 236 + ((i * 67) % 150), 0.3 / (1 + i * 0.35), i * 0.012);
  } else if (e === "thud") {
    const i = turn(e, 5, 90);
    if (i < 0) return;
    // over it goes, and rattles
    tone(b, { f: 120, f2: 62, glide: 0.09, peak: 0.34, attack: 0.002, decay: 0.12, wet: 0.12 });
    knock(b, 172 + i * 21, 0.42, 0, 1.5);
    knock(b, 246 + i * 21, 0.2, 0.115);
    knock(b, 292 + i * 21, 0.11, 0.185);
  } else if (e === "burst") {
    const i = turn(e, 6, 500);
    if (i < 0) return;
    const at = i * 0.01;
    burst(b, { at, dur: 0.004, decay: 0.05, type: "highpass", f: 2300, q: 0.7, peak: 0.24 / (1 + i * 0.4), wet: 0.18 });
    for (let k = 0; k < 3; k++) knock(b, 620 + Math.random() * 900, 0.13 / (1 + i * 0.4), at + 0.018 + k * 0.026 + Math.random() * 0.02);
    tone(b, { at: at + 0.01, f: 300 + i * 46, f2: 760 + i * 60, glide: 0.09, type: "triangle", peak: 0.12, attack: 0.004, decay: 0.08, wet: 0.2 });
  } else if (e === "knock") {
    knock(b, 420, 0.34);
    knock(b, 630, 0.13, 0.055);
  } else if (e === "hop") {
    [72, 76, 79].forEach((m, k) => note(b, "marimba", { f: midiHz(m), at: k * 0.07, peak: 0.12 }));
  } else if (e === "gold") {
    [72, 76, 79, 84, 88, 91, 96].forEach((m, k) => note(b, "bell", { f: midiHz(m), at: k * 0.055, peak: 0.12 }));
  }
}

/** The moment it all turns: a heavy knock under the scratch, then ticks running out across the floor. */
export function woodWave() {
  const b = bus();
  if (!b) return;
  knock(b, 150, 0.5, 0.05, 2.2);
  tone(b, { at: 0.05, f: 96, f2: 44, glide: 0.16, peak: 0.4, attack: 0.002, decay: 0.2, wet: 0.1 });
  let t = 0.09;
  for (let i = 0; i < 22; i++) {
    knock(b, 520 + Math.random() * 1500, 0.05 + 0.05 * Math.random(), t);
    t += 0.012 + 0.034 * (i / 22) * (0.6 + Math.random() * 0.8);
  }
}

/** The hold is over: a breath out, and two light knocks. */
export function atEase() {
  const b = bus();
  if (!b) return;
  knock(b, 720, 0.16);
  knock(b, 960, 0.13, 0.12);
  burst(b, { at: 0.16, dur: 0.3, attack: 0.08, decay: 0.2, type: "bandpass", f: 900, f2: 420, q: 0.8, peak: 0.05, wet: 0.2 });
}

/** The music dropping out for nothing (a fake stop), and coming back. */
export function gotcha() {
  const b = bus();
  if (!b) return;
  [67, 70, 74].forEach((m) => note(b, "brass", { f: midiHz(m), dur: 0.16, peak: 0.07 }));
  [72, 75, 79].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.2, dur: 0.26, peak: 0.08 }));
}
