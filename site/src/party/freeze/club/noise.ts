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

/** Where a noise goes: the phone's speaker now, or a film being made (film/sound.ts), `at` seconds into it. */
export type On = { b: Bus; at: number; /** what has been heard already, and when (ms) */ last: Partial<Record<ClubEvent, { at: number; n: number }>>; now: number };
const heard: On["last"] = {};
const here = (): On | null => {
  const b = bus();
  return b && { b, at: 0, last: heard, now: performance.now() };
};
/** A whole floor of them can land at once: the first few are heard, spread a little apart. */
function turn({ last, now }: On, e: ClubEvent, most: number, within: number): number {
  const l = last[e];
  if (!l || now - l.at > within) {
    last[e] = { at: now, n: 1 };
    return 0;
  }
  l.n++;
  return l.n > most ? -1 : l.n - 1;
}

export function clubNoise(e: ClubEvent, on = here()) {
  if (!on) return;
  const { b, at: t0 } = on;
  if (e === "land") {
    const i = turn(on, e, 4, 260);
    if (i < 0) return;
    knock(b, 236 + ((i * 67) % 150), 0.3 / (1 + i * 0.35), t0 + i * 0.012);
  } else if (e === "thud") {
    const i = turn(on, e, 5, 90);
    if (i < 0) return;
    // over it goes, and rattles
    tone(b, { at: t0, f: 120, f2: 62, glide: 0.09, peak: 0.34, attack: 0.002, decay: 0.12, wet: 0.12 });
    knock(b, 172 + i * 21, 0.42, t0, 1.5);
    knock(b, 246 + i * 21, 0.2, t0 + 0.115);
    knock(b, 292 + i * 21, 0.11, t0 + 0.185);
  } else if (e === "burst") {
    const i = turn(on, e, 6, 500);
    if (i < 0) return;
    const at = t0 + i * 0.01;
    burst(b, { at, dur: 0.004, decay: 0.05, type: "highpass", f: 2300, q: 0.7, peak: 0.24 / (1 + i * 0.4), wet: 0.18 });
    for (let k = 0; k < 3; k++) knock(b, 620 + Math.random() * 900, 0.13 / (1 + i * 0.4), at + 0.018 + k * 0.026 + Math.random() * 0.02);
    tone(b, { at: at + 0.01, f: 300 + i * 46, f2: 760 + i * 60, glide: 0.09, type: "triangle", peak: 0.12, attack: 0.004, decay: 0.08, wet: 0.2 });
  } else if (e === "knock") {
    knock(b, 420, 0.34, t0);
    knock(b, 630, 0.13, t0 + 0.055);
  } else if (e === "hop") {
    [72, 76, 79].forEach((m, k) => note(b, "marimba", { f: midiHz(m), at: t0 + k * 0.07, peak: 0.12 }));
  } else if (e === "gold") {
    [72, 76, 79, 84, 88, 91, 96].forEach((m, k) => note(b, "bell", { f: midiHz(m), at: t0 + k * 0.055, peak: 0.12 }));
  }
}

/** The moment it all turns: a heavy knock under the scratch, then ticks running out across the floor. */
export function woodWave(on = here()) {
  if (!on) return;
  const { b, at: t0 } = on;
  knock(b, 150, 0.5, t0 + 0.05, 2.2);
  tone(b, { at: t0 + 0.05, f: 96, f2: 44, glide: 0.16, peak: 0.4, attack: 0.002, decay: 0.2, wet: 0.1 });
  let t = t0 + 0.09;
  for (let i = 0; i < 22; i++) {
    knock(b, 520 + Math.random() * 1500, 0.05 + 0.05 * Math.random(), t);
    t += 0.012 + 0.034 * (i / 22) * (0.6 + Math.random() * 0.8);
  }
}

/** The wood about to give, for `secs`: dry cracks, closer and closer together, and a low groan under them (the film; on the page the strain is only seen). */
export function creak(on: On, secs: number) {
  const { b, at: t0 } = on;
  for (let u = 0, i = 0; u < 1 && i < 40; i++) {
    knock(b, 300 + Math.random() * 1100, 0.04 + 0.13 * u, t0 + u * secs, 0.8);
    u += 0.15 * (1 - u) ** 1.2 + 0.022 + Math.random() * 0.02;
  }
  tone(b, { at: t0, f: 58, f2: 118, glide: secs, type: "sawtooth", peak: 0.05, attack: secs * 0.8, decay: 0.08, wet: 0.3 });
  burst(b, { at: t0, dur: secs, attack: secs * 0.85, type: "bandpass", f: 400, f2: 3200, q: 0.9, peak: 0.09, wet: 0.3 });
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
