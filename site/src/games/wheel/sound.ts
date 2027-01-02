import { bus, burst, clap, crash, ctxTimeAt, duck, kick, midiHz, note, snare, strike, tone, voice, type Bus } from "../../lib/audio/engine";
import { sfx } from "../../lib/sfx";
import type { Turn } from "../../shared/wheelSpin";

/**
 * 命运转盘's own sounds, made here like the rest of the party's (lib/audio): nothing to download. The
 * clicks of a spin are known the moment it leaves the hand, so all of them go onto the audio clock at
 * once and never wait for the picture; the last ones, as the wheel crawls, climb a scale, and the
 * landing answers them with what it landed on.
 */

/** A springy flapper let go by a peg: a short knock with a little ring in it. Three of them, so no two in a row are the same. */
let clicks: { c: BaseAudioContext; list: AudioBuffer[] } | null = null;
function clickBuffers(b: Bus): AudioBuffer[] {
  if (clicks?.c === b.c) return clicks.list;
  const rate = b.c.sampleRate;
  const list = [1, 1.07, 0.94].map((k, n) => {
    const len = Math.floor(rate * 0.11);
    const buf = b.c.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    // (frequency, loudness, how fast it dies)
    const parts = [
      [1980 * k, 0.5, 0.011],
      [3270 * k, 0.32, 0.007],
      [5150 * k, 0.2, 0.004],
      [690 * k, 0.42, 0.016],
      [208 * k, 0.55, 0.022],
    ];
    let seed = 7 + n * 13;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      let v = 0;
      for (const [f, a, tau] of parts) v += a * Math.exp(-t / tau) * Math.sin(2 * Math.PI * f * t);
      seed = (seed * 16807) % 2147483647;
      v += (seed / 1073741823.5 - 1) * 0.5 * Math.exp(-t / 0.0014);
      // a soft edge, so it knocks and doesn't crackle
      d[i] = v * Math.min(1, t / 0.0004) * 0.6;
    }
    return buf;
  });
  clicks = { c: b.c, list };
  return list;
}

function clickAt(b: Bus, when: number, speed: number, n: number, out: AudioNode) {
  const fast = Math.min(1, speed / 1500);
  const src = b.c.createBufferSource();
  src.buffer = clickBuffers(b)[n % 3];
  src.playbackRate.value = 0.94 + 0.2 * fast;
  const g = b.c.createGain();
  // a blur of them is softer than the last few, one by one
  g.gain.value = 0.2 + 0.42 * (1 - fast) ** 1.5;
  src.connect(g).connect(out);
  src.start(Math.max(b.c.currentTime, when));
}

/** the last clicks climb this (semitones over G4) */
const CLIMB = [0, 2, 4, 7, 9, 12, 14, 16];

let playing: { stop: () => void } | null = null;

export const wheelSfx = {
  /** One click under the finger. */
  click(slice: number) {
    const b = bus();
    if (b) clickAt(b, b.c.currentTime, 260, slice, voice(b, 0.12));
  },

  /** A whole spin, from `at` (on the page's clock) on: the push, the clicks, the hum of the bearing, the held breath at the end. */
  spin(t: Turn, at: number, vol = 1) {
    playing?.stop();
    const b = bus();
    if (!b) return;
    const t0 = ctxTimeAt(b, at);
    const out = b.c.createGain();
    out.gain.value = vol;
    const send = voice(b, 0.16);
    out.connect(send);
    const n = t.clicks.length;
    // (a phone that joins late hears only what is still to come)
    const left = t.clicks.map((c, i) => ({ ...c, n: i })).filter((c) => t0 + c.t > b.c.currentTime - 0.01);
    for (const c of left) clickAt(b, t0 + c.t, c.v, c.n, out);
    const last = left.filter((c) => c.v < 430).slice(-CLIMB.length);
    last.forEach((c, i) => {
      const step = CLIMB[CLIMB.length - last.length + i];
      note(b, "marimba", { f: midiHz(67 + step), at: t0 + c.t, abs: true, peak: (0.05 + 0.1 * (i / CLIMB.length)) * vol, wet: 0.4 });
    });
    if (at > performance.now() - 200) sfx.whoosh(0.55, true);
    // the bearing's hum, following the speed
    const src = b.c.createBufferSource();
    const hum = b.c.createBuffer(1, b.c.sampleRate, b.c.sampleRate);
    const d = hum.getChannelData(0);
    let low = 0;
    for (let i = 0; i < d.length; i++) d[i] = low = low * 0.96 + (Math.random() * 2 - 1) * 0.12;
    src.buffer = hum;
    src.loop = true;
    const band = b.c.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.9;
    const g = b.c.createGain();
    g.gain.value = 0;
    for (let s = Math.max(0, b.c.currentTime - t0); s < t.time; s += 0.12) {
      const v = Math.min(1, Math.abs(t.at(s).speed) / 1500);
      g.gain.linearRampToValueAtTime(0.5 * v * vol, Math.max(b.c.currentTime, t0 + s));
      band.frequency.linearRampToValueAtTime(150 + 620 * v, Math.max(b.c.currentTime, t0 + s));
    }
    g.gain.linearRampToValueAtTime(0, Math.max(b.c.currentTime + 0.05, t0 + t.time));
    src.connect(band).connect(g).connect(voice(b, 0.1));
    src.start();
    src.stop(Math.max(b.c.currentTime + 0.1, t0 + t.time + 0.1));
    // the last click has gone by and it is still creeping: the room holds its breath
    const from = n ? t.clicks[n - 1].t : 0;
    if (t.time - from > 0.7) for (const k of [0.34, 0.86]) if (from + k < t.time - 0.12 && t0 + from + k > b.c.currentTime) for (const [o, p] of [[0, 0.5], [0.18, 0.36]]) kick(b, { at: t0 + from + k + o, abs: true, peak: p * vol, tone: 0.55 });
    duck(b, Math.min(4, t.time * 0.6), 0.45);
    playing = {
      stop() {
        out.gain.setTargetAtTime(0, b.c.currentTime, 0.02);
        g.gain.cancelScheduledValues(b.c.currentTime);
        g.gain.setTargetAtTime(0, b.c.currentTime, 0.02);
        playing = null;
      },
    };
  },
  hush() {
    playing?.stop();
  },

  /** It stands still: what it landed on. (The stamp that follows brings its own slam and pour.) */
  land(kind: "drink" | "all" | "pick" | "safe" | "truth" | "dare" | "again" | "custom" | "game" | "rule" | "who", vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.1);
    strike(b, 1568, [1, 2.76, 5.4], [1, 0.4, 0.18], [0.7, 0.4, 0.22], { peak: 0.12 * vol, wet: 0.45 });
    const at = 0.07;
    const chord = (inst: "brass" | "bell" | "marimba" | "steel", list: number[], gap: number, dur: number, peak: number, from = at) => list.forEach((m, i) => note(b, inst, { f: midiHz(m), at: from + i * gap, dur, peak: peak * vol }));
    switch (kind) {
      case "safe":
        chord("bell", [79, 84, 88, 91, 96], 0.055, 0.9, 0.075);
        chord("steel", [72, 76, 79], 0, 0.6, 0.05, at + 0.26);
        break;
      case "drink":
        // two notes down, and the room knows
        kick(b, { at, peak: 0.5 * vol });
        chord("brass", [60, 64, 67], 0, 0.14, 0.055);
        chord("brass", [55, 59, 62], 0, 0.42, 0.06, at + 0.17);
        snare(b, { at: at + 0.17, peak: 0.16 * vol });
        break;
      case "all":
        kick(b, { at, peak: 0.7 * vol });
        chord("brass", [60, 64, 67, 72], 0.07, 0.5, 0.05);
        crash(b, { at: at + 0.21, peak: 0.14 * vol, decay: 1.2 });
        for (const k of [0.3, 0.45, 0.6]) clap(b, { at: at + k, peak: 0.16 * vol });
        break;
      case "pick":
        chord("marimba", [67, 71, 74, 79], 0.08, 0.3, 0.14);
        note(b, "marimba", { f: midiHz(78), at: at + 0.4, peak: 0.12 * vol });
        break;
      case "truth":
        chord("bell", [76, 81, 84, 88], 0.07, 0.8, 0.065);
        break;
      case "dare":
        kick(b, { at, peak: 0.55 * vol });
        chord("brass", [62, 66, 69], 0.08, 0.12, 0.06);
        chord("brass", [62, 66, 69, 74], 0, 0.45, 0.05, at + 0.28);
        crash(b, { at: at + 0.28, peak: 0.1 * vol, decay: 0.9 });
        break;
      case "again":
        tone(b, { at, f: 420, f2: 1260, glide: 0.22, type: "triangle", peak: 0.12 * vol, attack: 0.01, decay: 0.26, wet: 0.3 });
        chord("marimba", [72, 79], 0.1, 0.2, 0.13, at + 0.12);
        break;
      case "game":
        // a game: everybody up, two claps and off it goes
        chord("marimba", [67, 72, 76, 79], 0.065, 0.2, 0.13);
        for (const k of [0.34, 0.49]) clap(b, { at: at + k, peak: 0.15 * vol });
        chord("steel", [76, 79, 84], 0, 0.5, 0.05, at + 0.64);
        kick(b, { at: at + 0.64, peak: 0.45 * vol });
        break;
      case "rule":
        // a rule: the gavel comes down twice, and that is that
        for (const k of [0, 0.2]) {
          kick(b, { at: at + k, peak: 0.6 * vol, tone: 1.3 });
          strike(b, 392, [1, 2.3, 3.9], [1, 0.3, 0.12], [0.12, 0.08, 0.05], { at: at + k, peak: 0.16 * vol, wet: 0.3 });
        }
        chord("brass", [48, 55, 60], 0, 0.55, 0.05, at + 0.44);
        break;
      case "who":
        kick(b, { at, peak: 0.6 * vol, tone: 0.8 });
        chord("brass", [57, 60, 64], 0, 0.5, 0.055);
        crash(b, { at, peak: 0.1 * vol, decay: 0.8 });
        break;
      default:
        chord("marimba", [72, 76, 79, 84, 79, 84], 0.075, 0.25, 0.13);
    }
  },

  /** The toy jumps off its slice. */
  pop() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 330, f2: 880, glide: 0.09, peak: 0.2, attack: 0.002, decay: 0.12, wet: 0.3 });
    burst(b, { dur: 0.004, decay: 0.02, f: 2400, q: 1.2, peak: 0.08, wet: 0.2 });
  },

  /** The disc turns over. */
  over() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.42, attack: 0.16, type: "bandpass", f: 500, f2: 2600, q: 0.9, peak: 0.12, wet: 0.35 });
    tone(b, { at: 0.3, f: 190, f2: 96, glide: 0.09, peak: 0.24, attack: 0.002, decay: 0.16, wet: 0.2 });
    strike(b, 1175, [1, 2.4, 4.1], [1, 0.4, 0.2], [0.3, 0.2, 0.12], { at: 0.3, peak: 0.07, wet: 0.35 });
  },

  /** 骰子团子, poked. */
  poke() {
    const b = bus();
    if (!b) return;
    const k = 0.94 + Math.random() * 0.16;
    tone(b, { f: 560 * k, f2: 1040 * k, glide: 0.07, peak: 0.16, attack: 0.004, decay: 0.09, wet: 0.2 });
    tone(b, { at: 0.09, f: 980 * k, f2: 720 * k, glide: 0.08, peak: 0.12, attack: 0.004, decay: 0.1, wet: 0.2 });
  },

  /** The button held down: a note that climbs as the bulbs fill. Returns how to let it go. */
  charge(): () => void {
    const b = bus();
    if (!b) return () => {};
    const { c } = b;
    const o = c.createOscillator();
    o.type = "triangle";
    const g = c.createGain();
    const t0 = c.currentTime;
    o.frequency.setValueAtTime(150, t0);
    o.frequency.exponentialRampToValueAtTime(620, t0 + 0.9);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.075, t0 + 0.12);
    // full: it trembles
    const lfo = c.createOscillator();
    lfo.frequency.value = 9;
    const depth = c.createGain();
    depth.gain.setValueAtTime(0, t0 + 0.8);
    depth.gain.linearRampToValueAtTime(16, t0 + 1);
    lfo.connect(depth).connect(o.frequency);
    o.connect(g).connect(voice(b, 0.25));
    o.start();
    lfo.start();
    return () => {
      const t = c.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 0.03);
      o.stop(t + 0.2);
      lfo.stop(t + 0.2);
    };
  },
};
