import { bus, burst, crash, ctxTimeAt, duck, kick, midiHz, note, strike, tone, tom, voice, type Bus } from "../../lib/audio/engine";
import { haptic, sfx } from "../../lib/sfx";
import type { DiceOutcome } from "../../shared/protocol";
import type { Hit } from "./throw";

/**
 * 七八九's own sounds, made here like the rest of the party's (lib/audio): nothing to download. Every
 * knock of a throw is known before the dice leave the hand (throw.ts), so all of them go onto the audio
 * clock at once: each clink of the porcelain falls on the very frame the die touches it. Beer is a
 * noise that climbs as the glass fills, as it does in a real one: you can hear how full it is.
 */

let made: { c: BaseAudioContext; bowl: AudioBuffer[]; die: AudioBuffer[] } | null = null;

/** A knock: a few ringing tones (how high, how loud, how long) and the grit of the touch itself. */
function knock(b: Bus, seconds: number, parts: [number, number, number][], grit: number, seed: number) {
  const rate = b.c.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = b.c.createBuffer(1, len, rate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / rate;
    let v = 0;
    for (const [f, a, tau] of parts) v += a * Math.exp(-t / tau) * Math.sin(2 * Math.PI * f * t);
    seed = (seed * 16807) % 2147483647;
    v += (seed / 1073741823.5 - 1) * grit * Math.exp(-t / 0.0011);
    d[i] = v * Math.min(1, t / 0.00025) * 0.5;
  }
  return buf;
}
function knocks(b: Bus) {
  if (made?.c === b.c) return made;
  // a rice bowl on a table: high, clear, soon over; a pair of tones a hair apart gives it its shimmer
  const bowl = [1, 1.062, 0.945, 1.12].map((k, i) =>
    knock(b, 0.34, [[2140 * k, 0.5, 0.075], [2166 * k, 0.4, 0.09], [4870 * k, 0.26, 0.036], [7720 * k, 0.14, 0.016], [1010 * k, 0.3, 0.012], [330, 0.34, 0.01]], 0.55, 7 + i * 13),
  );
  const die = [1, 1.09, 0.93].map((k, i) => knock(b, 0.06, [[2950 * k, 0.5, 0.0062], [4420 * k, 0.34, 0.0045], [1320 * k, 0.42, 0.008], [6900 * k, 0.16, 0.003]], 0.7, 31 + i * 17));
  return (made = { c: b.c, bowl, die });
}

function play(b: Bus, h: { hard: number; on: "bowl" | "die"; x: number }, when: number, n: number, out: AudioNode) {
  const set = knocks(b)[h.on === "bowl" ? "bowl" : "die"];
  const src = b.c.createBufferSource();
  src.buffer = set[n % set.length];
  // a hard knock is brighter as well as louder
  src.playbackRate.value = 0.94 + 0.12 * h.hard + ((n * 7) % 5) * 0.008;
  const g = b.c.createGain();
  g.gain.value = (h.on === "bowl" ? 0.5 : 0.62) * Math.pow(h.hard, 1.15) + 0.03;
  src.connect(g);
  if (b.c.createStereoPanner) {
    const p = b.c.createStereoPanner();
    p.pan.value = h.x * 0.45;
    g.connect(p).connect(out);
  } else g.connect(out);
  src.start(Math.max(b.c.currentTime, when));
}

let flying: GainNode | null = null;
let pouring: { level(x: number): void; stop(): void } | null = null;
let running: (() => void) | null = null;

/** Two seconds of noise, to go round and round. */
function hiss(c: BaseAudioContext) {
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

export const diceSfx = {
  /** The whole throw, from `at` on the page's clock: a phone that joins late hears only what is still to come. */
  throw(hits: Hit[], at: number, vol = 1) {
    const b = bus();
    flying?.gain.setTargetAtTime(0, flying.context.currentTime, 0.02);
    flying = null;
    if (!b) return;
    const t0 = ctxTimeAt(b, at);
    const out = b.c.createGain();
    out.gain.value = vol;
    out.connect(voice(b, 0.2));
    flying = out;
    hits.forEach((h, i) => {
      const when = t0 + h.at / 1000;
      if (when > b.c.currentTime - 0.01) play(b, h, when, i, out);
    });
  },
  /** The same knocks in the hand, on phones that can (Android): a buzz for each, as hard as it was. */
  feel(hits: Hit[]) {
    const pattern: number[] = [];
    let now = 0;
    for (const h of hits.slice(0, 26)) {
      const gap = Math.round(h.at - now);
      const buzz = Math.round(4 + 14 * h.hard);
      if (gap < 12 && pattern.length) continue;
      // (a pattern starts with a buzz: the wait before the first knock comes after an empty one)
      if (!pattern.length) pattern.push(1);
      pattern.push(Math.max(1, gap - 1), buzz);
      now = h.at + buzz;
    }
    if (pattern.length) haptic(pattern);
  },
  /** Shaken in the hand: the two knock together. */
  rattle(hard: number) {
    const b = bus();
    if (!b) return;
    const out = voice(b, 0.08);
    play(b, { hard: 0.3 + 0.5 * hard, on: "die", x: 0 }, b.c.currentTime, Math.floor(Math.random() * 9), out);
    if (hard > 0.5) play(b, { hard: 0.25 + 0.4 * hard, on: "die", x: 0 }, b.c.currentTime + 0.028, Math.floor(Math.random() * 9), out);
  },
  /** Picked up out of the bowl. */
  pick() {
    const b = bus();
    if (!b) return;
    const out = voice(b, 0.12);
    play(b, { hard: 0.3, on: "bowl", x: 0 }, b.c.currentTime, 1, out);
    play(b, { hard: 0.36, on: "die", x: 0 }, b.c.currentTime + 0.045, 2, out);
  },

  /** What the number means, a beat after it is up. */
  say(o: DiceOutcome, vol = 1) {
    const b = bus();
    if (!b) return;
    switch (o) {
      case "safe":
        note(b, "marimba", { f: midiHz(79), peak: 0.13 * vol });
        note(b, "marimba", { f: midiHz(84), at: 0.09, peak: 0.12 * vol });
        return;
      case "double":
        // the other way round: a run up, and back down
        [72, 76, 79, 84, 79, 76, 72].forEach((m, i) => note(b, "marimba", { f: midiHz(m), at: i * 0.062, peak: 0.12 * vol }));
        sfx.whoosh(0.5, true);
        return;
      case "seven": {
        // a cap comes off
        burst(b, { dur: 0.012, decay: 0.03, type: "bandpass", f: 1700, q: 1.2, peak: 0.5 * vol, wet: 0.25 });
        tone(b, { f: 520, f2: 1250, glide: 0.05, type: "sine", peak: 0.34 * vol, attack: 0.001, decay: 0.07, wet: 0.2 });
        burst(b, { at: 0.02, dur: 0.05, decay: 0.42, type: "highpass", f: 4200, q: 0.6, peak: 0.1 * vol, wet: 0.2 });
        note(b, "marimba", { f: midiHz(76), at: 0.12, peak: 0.13 * vol });
        note(b, "marimba", { f: midiHz(83), at: 0.2, peak: 0.13 * vol });
        return;
      }
      case "eight":
        tom(b, { peak: 0.5 * vol, pitch: 1.1 });
        tom(b, { at: 0.16, peak: 0.55 * vol, pitch: 0.86 });
        return;
      case "nine":
        [1.2, 1, 0.8, 0.66].forEach((p, i) => tom(b, { at: i * 0.1, peak: (0.42 + i * 0.06) * vol, pitch: p }));
        kick(b, { at: 0.42, peak: 0.7 * vol });
        return;
      case "ones":
        duck(b, 1.4);
        crash(b, { peak: 0.16 * vol, decay: 1.6 });
        for (const [m, d] of [[58, 0], [61, 0.1], [64, 0.2], [70, 0.32]] as const) note(b, "brass", { f: midiHz(m), at: d, dur: d === 0.32 ? 0.7 : 0.14, peak: 0.11 * vol });
        return;
    }
  },

  /** The bottle runs: `level` says how full the glass is, and the sound climbs with it. */
  pour(level: number, vol = 1) {
    pouring?.stop();
    const b = bus();
    if (!b) return;
    const { c } = b;
    const src = hiss(c);
    // the air left in the glass rings, higher as there is less of it; and the splash itself
    const ring = c.createBiquadFilter();
    ring.type = "bandpass";
    ring.Q.value = 5.5;
    const ring2 = c.createBiquadFilter();
    ring2.type = "bandpass";
    ring2.Q.value = 7;
    const splash = c.createBiquadFilter();
    splash.type = "bandpass";
    splash.frequency.value = 2600;
    splash.Q.value = 0.6;
    // heard when it gets there, and for as long as the last of it is still on its way (table.ts, FALL)
    const LAND = 0.19;
    const from = c.currentTime + LAND;
    const g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.setValueAtTime(0, from);
    g.gain.linearRampToValueAtTime(vol, from + 0.07);
    const sway = c.createGain();
    sway.connect(g);
    const mix = (n: AudioNode, k: number) => {
      const m = c.createGain();
      m.gain.value = k;
      src.connect(n);
      n.connect(m).connect(sway);
    };
    mix(ring, 0.62);
    mix(ring2, 0.32);
    mix(splash, 0.055);
    // the bottle drinks air: a slow glug under it all
    const glug = c.createOscillator();
    glug.frequency.value = 7.2;
    const deep = c.createGain();
    deep.gain.value = 0.24;
    glug.connect(deep).connect(sway.gain);
    glug.start();
    g.connect(voice(b, 0.14));
    src.start();
    const at = (x: number) => {
      const f = 360 + 1240 * Math.pow(Math.min(1, x), 1.9);
      ring.frequency.setTargetAtTime(f, c.currentTime, 0.04);
      ring2.frequency.setTargetAtTime(f * 2.7, c.currentTime, 0.04);
    };
    at(level);
    pouring = {
      level: at,
      stop() {
        pouring = null;
        const end = Math.max(c.currentTime + LAND, from + 0.07);
        g.gain.setTargetAtTime(0, end, 0.035);
        src.stop(end + 0.3);
        glug.stop(end + 0.3);
      },
    };
  },
  pourLevel(level: number) {
    pouring?.level(level);
  },
  pourStop() {
    pouring?.stop();
  },
  /** The head goes on rising by itself. */
  fizz(vol = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.1, decay: 1.1, type: "highpass", f: 5200, q: 0.5, peak: 0.085 * vol, wet: 0.1 });
    for (let i = 0; i < 14; i++) tone(b, { f: 3200 + Math.random() * 3600, at: 0.05 + Math.random() * 0.9, peak: 0.012 * vol, attack: 0.001, decay: 0.014, wet: 0.1 });
  },
  /** It stayed in the glass. */
  held(vol = 1) {
    const b = bus();
    if (!b) return;
    strike(b, midiHz(88), [1, 2.76, 5.4], [1, 0.4, 0.2], [0.5, 0.2, 0.1], { peak: 0.1 * vol, wet: 0.35 });
  },
  /** Over the rim. */
  spill(vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.2);
    burst(b, { dur: 0.05, decay: 0.7, type: "bandpass", f: 900, f2: 380, q: 0.7, peak: 0.42 * vol, wet: 0.25 });
    burst(b, { at: 0.08, dur: 0.08, decay: 0.9, type: "highpass", f: 3000, q: 0.5, peak: 0.12 * vol, wet: 0.2 });
    tone(b, { f: 740, f2: 190, glide: 0.62, type: "triangle", at: 0.05, peak: 0.2 * vol, attack: 0.01, decay: 0.7, wet: 0.2 });
    for (let i = 0; i < 7; i++) tone(b, { f: 900 + Math.random() * 900, f2: 420, glide: 0.05, at: 0.5 + i * 0.11 + Math.random() * 0.05, peak: 0.05 * vol, attack: 0.002, decay: 0.06, wet: 0.3 });
  },
  /** Tipped, it runs out over the edge of the glass: a soft stream under the gulps, for as long as it does. */
  run(on: boolean, vol = 1) {
    if (!on) return running?.();
    if (running) return;
    const b = bus();
    if (!b) return;
    const { c } = b;
    const src = hiss(c);
    const g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(0.2 * vol, c.currentTime + 0.12);
    const wobble = c.createGain();
    for (const [f, k] of [[780, 1], [2300, 0.3]] as const) {
      const band = c.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = f;
      band.Q.value = 1.6;
      const m = c.createGain();
      m.gain.value = k;
      src.connect(band).connect(m).connect(wobble);
    }
    // (over a lip it comes in little rushes)
    const lfo = c.createOscillator();
    lfo.frequency.value = 6.3;
    const deep = c.createGain();
    deep.gain.value = 0.4;
    lfo.connect(deep).connect(wobble.gain);
    wobble.connect(g).connect(voice(b, 0.08));
    src.start();
    lfo.start();
    running = () => {
      running = null;
      g.gain.setTargetAtTime(0, c.currentTime, 0.06);
      src.stop(c.currentTime + 0.5);
      lfo.stop(c.currentTime + 0.5);
    };
  },
  /** A mouthful. */
  gulp(last: boolean, vol = 1) {
    const b = bus();
    if (!b) return;
    const k = 0.94 + Math.random() * 0.14;
    tone(b, { f: 178 * k, f2: 430 * k, glide: 0.075, type: "sine", peak: 0.42 * vol, attack: 0.008, decay: 0.1, wet: 0.06 });
    tone(b, { f: 300 * k, f2: 150 * k, glide: 0.09, type: "sine", at: 0.095, peak: 0.24 * vol, attack: 0.006, decay: 0.09, wet: 0.06 });
    if (last) {
      // the glass back on the table
      strike(b, 1480, [1, 2.71, 5.15], [1, 0.5, 0.3], [0.34, 0.16, 0.07], { at: 0.3, peak: 0.16 * vol, wet: 0.25 });
      burst(b, { at: 0.3, dur: 0.006, decay: 0.05, type: "lowpass", f: 420, q: 0.8, peak: 0.5 * vol, wet: 0.1 });
    }
  },
  /** One more sweet in the glass, a step higher each. */
  sweet(n: number, vol = 1) {
    const b = bus();
    if (!b) return;
    strike(b, midiHz(79 + [0, 2, 4, 7, 9, 12, 14][Math.min(6, n)]), [1, 2.9, 5.2], [1, 0.45, 0.2], [0.26, 0.09, 0.04], { peak: 0.2 * vol, wet: 0.25 });
  },
};
