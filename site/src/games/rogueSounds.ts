/**
 * 流氓十三张's five standing powers, each with a sound of its own (Steve, 11-11): a woman's flirty
 * "hello" for 陪酒, a paparazzi burst for 照相机, a clown's horn and nose for 摸鼻子, a toilet flushing
 * for WC 票, a wolf whistle and a cuckoo for 神经病. All but the voice are synthesized like the rest
 * of the table's sounds (lib/sfx). The voice is a recording (Steve, 11-21: a real woman, and
 * sultry): `public/sounds/rogue/hi.mp3`, see the README there; a phone that hasn't got it yet
 * (first use, offline) hears a voice built from parts instead. Not the browser's own speech voice:
 * on an iPhone that stops the page's music, and it may not come back (WebKit bugs 218815 and
 * 273511). A cue plays when its card comes up and whenever the power is used, on one phone and
 * online alike; `render` draws one into any bus, which is how the check script listens to them
 * without a sound card.
 */
import { burst, bus, crash, midiHz, noise, note, snare, tom, tone, voice, type Bus } from "../lib/audio/engine";
import { haptic } from "../lib/sfx";
import type { Power, Rule } from "../data/rogue13";

/** A tone held for `dur` seconds (the engine's `tone` is percussive), gliding to `f2`, with an optional wobble. */
function held(b: Bus, o: { f: number; f2?: number; at: number; dur: number; peak: number; type?: OscillatorType; wet?: number; wobble?: number }) {
  const { c } = b;
  const t0 = c.currentTime + o.at;
  const osc = c.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.f, t0);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
  if (o.wobble) {
    const lfo = c.createOscillator();
    lfo.frequency.value = 7;
    const depth = c.createGain();
    depth.gain.value = o.wobble;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + o.dur + 0.1);
  }
  const amp = c.createGain();
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(o.peak, t0 + 0.02);
  amp.gain.setValueAtTime(o.peak, t0 + Math.max(0.02, o.dur - 0.05));
  amp.gain.linearRampToValueAtTime(0, t0 + o.dur);
  osc.connect(amp).connect(voice(b, o.wet ?? 0.25));
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.05);
}

/* ---------------- 陪酒: a woman's "hello" ---------------- */

/** The recording on the site (trimmed and levelled from a CC0 clip: public/sounds/rogue/README.md). */
export const HI_URL = "/sounds/rogue/hi.mp3";

let hiBytes: Promise<ArrayBuffer | null> | null = null;
const hiClips = new Map<number, AudioBuffer>();
const hiDecoding = new Set<number>();

/** Fetch the recording once (no sound needed yet), and decode it for the bus at hand when there is one. */
export function warmHi() {
  if (typeof window === "undefined") return;
  hiBytes ??= fetch(HI_URL)
    .then((res) => (res.ok && /audio|octet/.test(res.headers.get("content-type") ?? "") ? res.arrayBuffer() : null))
    .catch(() => null);
  const b = bus();
  if (b) void decodeHi(b);
}

/** The recording as this bus's sample rate (decoded once per rate; null until it is, or if it never arrives). */
async function decodeHi(b: Bus): Promise<AudioBuffer | null> {
  const rate = b.c.sampleRate;
  const got = hiClips.get(rate);
  if (got) return got;
  if (hiDecoding.has(rate) || !hiBytes) return null;
  hiDecoding.add(rate);
  try {
    const bytes = await hiBytes;
    if (!bytes) return null;
    // (decodeAudioData detaches the buffer it is given: hand it a copy, so other rates can decode it too)
    const buf = await b.c.decodeAudioData(bytes.slice(0));
    hiClips.set(rate, buf);
    return buf;
  } catch {
    return null;
  } finally {
    hiDecoding.delete(rate);
  }
}

/** Her "hello", if this phone has the recording ready; false if not (the built voice speaks instead, and the recording is fetched for next time). */
function sayHi(b: Bus, vol: number): boolean {
  const buf = hiClips.get(b.c.sampleRate);
  if (!buf) {
    warmHi();
    return false;
  }
  const src = b.c.createBufferSource();
  src.buffer = buf;
  const amp = b.c.createGain();
  amp.gain.value = vol;
  src.connect(amp).connect(voice(b, 0.18));
  src.start();
  return true;
}

/**
 * A "Hi~" built from a voice's parts, for a phone with no voice of its own: a breath, the folds'
 * buzz with a sing-song pitch (up, then down and long) and vibrato, and the mouth's three
 * resonances gliding from /a/ to /i/.
 */
function hiAt(b: Bus, at: number, vol: number) {
  const { c } = b;
  const t0 = c.currentTime + at;
  const end = t0 + 0.95;
  const out = voice(b, 0.3);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 4800;
  lp.connect(out);
  // the mouth: F1, F2, F3 for a woman's /a/, then /i/
  const F: [number, number][] = [
    [820, 320],
    [1250, 2650],
    [2850, 3250],
  ];
  const G: [number, number][] = [
    [1, 0.7],
    [0.5, 2.2],
    [0.25, 1.2],
  ];
  const Q = [9, 12, 16];
  const mouth = F.map(([a, i], k) => {
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = Q[k];
    f.frequency.setValueAtTime(a, t0);
    f.frequency.setValueAtTime(a, t0 + 0.22);
    f.frequency.exponentialRampToValueAtTime(i, t0 + 0.6);
    const g = c.createGain();
    g.gain.setValueAtTime(G[k][0], t0);
    g.gain.setValueAtTime(G[k][0], t0 + 0.22);
    g.gain.linearRampToValueAtTime(G[k][1], t0 + 0.6);
    f.connect(g).connect(lp);
    return f;
  });
  // the buzz
  const osc = c.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(215, t0);
  osc.frequency.exponentialRampToValueAtTime(285, t0 + 0.28);
  osc.frequency.exponentialRampToValueAtTime(190, end);
  const vib = c.createOscillator();
  vib.frequency.value = 5.5;
  const vg = c.createGain();
  vg.gain.setValueAtTime(0, t0);
  vg.gain.linearRampToValueAtTime(7, t0 + 0.4);
  vib.connect(vg).connect(osc.frequency);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.setValueAtTime(0.0001, t0 + 0.06);
  amp.gain.exponentialRampToValueAtTime(0.5 * vol, t0 + 0.18);
  amp.gain.setValueAtTime(0.5 * vol, t0 + 0.55);
  amp.gain.exponentialRampToValueAtTime(0.03 * vol, end - 0.05);
  amp.gain.linearRampToValueAtTime(0, end);
  osc.connect(amp);
  mouth.forEach((f) => amp.connect(f));
  // the breath: the h, then a little air under the whole word
  const air = c.createBufferSource();
  air.buffer = noise(c);
  air.loop = true;
  const ag = c.createGain();
  ag.gain.setValueAtTime(0.0001, t0);
  ag.gain.exponentialRampToValueAtTime(0.35 * vol, t0 + 0.05);
  ag.gain.exponentialRampToValueAtTime(0.06 * vol, t0 + 0.2);
  ag.gain.setValueAtTime(0.06 * vol, t0 + 0.6);
  ag.gain.exponentialRampToValueAtTime(0.0001, end);
  air.connect(ag);
  mouth.forEach((f) => ag.connect(f));
  osc.start(t0);
  osc.stop(end + 0.05);
  vib.start(t0);
  vib.stop(end + 0.05);
  air.start(t0, Math.random());
  air.stop(end + 0.05);
}

/* ---------------- the other parts ---------------- */

/** A camera's shutter, with a flashbulb going off. */
function flashAt(b: Bus, at: number, vol: number) {
  burst(b, { at, dur: 0.004, decay: 0.015, f: 3000, q: 4, peak: 0.26 * vol, wet: 0.12 });
  tone(b, { f: 1200, f2: 420, glide: 0.01, at, peak: 0.07 * vol, attack: 0.001, decay: 0.012, wet: 0.08 });
  burst(b, { at: at + 0.05, dur: 0.004, decay: 0.02, f: 2400, q: 3, peak: 0.2 * vol, wet: 0.15 });
  // the bulb: a pop and a bright ting
  burst(b, { at: at + 0.012, dur: 0.004, decay: 0.05, type: "highpass", f: 1800, q: 0.7, peak: 0.13 * vol, wet: 0.3 });
  tone(b, { f: 4200, f2: 3000, glide: 0.02, at: at + 0.012, peak: 0.05 * vol, attack: 0.001, decay: 0.22, wet: 0.45 });
}

/** A clown's bulb horn: a reedy honk that sags as the bulb empties. */
function honk(b: Bus, at: number, f: number, dur: number, vol: number) {
  const { c } = b;
  const t0 = c.currentTime + at;
  const reed = c.createBiquadFilter();
  reed.type = "bandpass";
  reed.frequency.value = f * 2.6;
  reed.Q.value = 1.1;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2800;
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(0.1 * vol, t0 + 0.02);
  amp.gain.setValueAtTime(0.1 * vol, t0 + dur);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.06);
  reed.connect(lp).connect(amp).connect(voice(b, 0.15));
  for (const mul of [1, 1.007]) {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f * mul, t0);
    o.frequency.exponentialRampToValueAtTime(f * mul * 0.94, t0 + dur);
    o.connect(reed);
    o.start(t0);
    o.stop(t0 + dur + 0.1);
  }
}

/** A rubber nose squeezed: a short squeak that rises as it is pressed. */
function squeak(b: Bus, at: number, pitch: number, vol: number) {
  tone(b, { f: 880 * pitch, f2: 1560 * pitch, glide: 0.08, type: "triangle", at, peak: 0.11 * vol, attack: 0.012, decay: 0.1, wet: 0.2 });
  tone(b, { f: 1760 * pitch, f2: 3120 * pitch, glide: 0.08, type: "sine", at, peak: 0.035 * vol, attack: 0.012, decay: 0.08, wet: 0.2 });
  burst(b, { at, dur: 0.06, attack: 0.01, type: "bandpass", f: 2400 * pitch, q: 3, peak: 0.03 * vol, wet: 0.1 });
}

/** A whistle between the lips: a near-pure tone that slides, with a little air on it. */
function whistle(b: Bus, at: number, f: number, f2: number, dur: number, vol: number) {
  held(b, { f, f2, at, dur, peak: 0.09 * vol, wet: 0.3 });
  held(b, { f: f * 2, f2: f2 * 2, at, dur, peak: 0.012 * vol, wet: 0.3 });
  burst(b, { at, dur, attack: 0.03, type: "bandpass", f, f2, q: 3, peak: 0.02 * vol, wet: 0.2 });
}

/** A flute's note, for the cuckoo: a sine with a soft second harmonic. */
function flute(b: Bus, at: number, f: number, dur: number, vol: number) {
  held(b, { f, at, dur, peak: 0.09 * vol, wet: 0.35 });
  held(b, { f: f * 2, at, dur, peak: 0.022 * vol, wet: 0.35 });
}

/** A toilet flushing: the handle, the water rushing in and swirling down, the gurgles, the last suck. */
function flushAt(b: Bus, at: number, vol: number) {
  const { c } = b;
  const t0 = c.currentTime + at;
  // the handle
  burst(b, { at, dur: 0.015, decay: 0.06, type: "lowpass", f: 700, q: 0.9, peak: 0.14 * vol, wet: 0.1 });
  tone(b, { f: 160, f2: 70, glide: 0.05, at, peak: 0.07 * vol, attack: 0.002, decay: 0.07, wet: 0.1 });
  // the rush: water filling the bowl, wide and dark, swelling then falling away
  const rush = c.createBufferSource();
  rush.buffer = noise(c);
  rush.loop = true;
  const rushLp = c.createBiquadFilter();
  rushLp.type = "lowpass";
  rushLp.Q.value = 0.6;
  rushLp.frequency.setValueAtTime(1600, t0);
  rushLp.frequency.exponentialRampToValueAtTime(400, t0 + 2.3);
  const rushG = c.createGain();
  rushG.gain.setValueAtTime(0.0001, t0);
  rushG.gain.setValueAtTime(0.0001, t0 + 0.1);
  rushG.gain.exponentialRampToValueAtTime(0.2 * vol, t0 + 0.6);
  rushG.gain.setValueAtTime(0.2 * vol, t0 + 1.4);
  rushG.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
  rush.connect(rushLp).connect(rushG).connect(voice(b, 0.35));
  rush.start(t0, Math.random());
  rush.stop(t0 + 2.5);
  // the swirl: the vortex, a wobbling band that drops as the water goes down
  const swirl = c.createBufferSource();
  swirl.buffer = noise(c);
  swirl.loop = true;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 2.5;
  bp.frequency.setValueAtTime(1300, t0 + 0.2);
  bp.frequency.exponentialRampToValueAtTime(220, t0 + 2.2);
  const lfo = c.createOscillator();
  lfo.frequency.value = 5;
  const depth = c.createGain();
  depth.gain.value = 90;
  lfo.connect(depth).connect(bp.frequency);
  const swirlG = c.createGain();
  swirlG.gain.setValueAtTime(0.0001, t0);
  swirlG.gain.setValueAtTime(0.0001, t0 + 0.2);
  swirlG.gain.exponentialRampToValueAtTime(0.17 * vol, t0 + 0.7);
  swirlG.gain.setValueAtTime(0.17 * vol, t0 + 1.8);
  swirlG.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.3);
  swirl.connect(bp).connect(swirlG).connect(voice(b, 0.3));
  swirl.start(t0 + 0.2, Math.random());
  swirl.stop(t0 + 2.4);
  lfo.start(t0);
  lfo.stop(t0 + 2.4);
  // the gurgles as the bowl empties
  for (let i = 0; i < 5; i++) {
    const g = at + 1.85 + i * 0.11 + Math.random() * 0.03;
    tone(b, { f: 170 - i * 12, f2: 70, glide: 0.07, at: g, peak: 0.09 * vol, attack: 0.004, decay: 0.09, wet: 0.3 });
    burst(b, { at: g, dur: 0.03, decay: 0.04, type: "lowpass", f: 500, q: 0.8, peak: 0.08 * vol, wet: 0.2 });
  }
  // the last suck
  tone(b, { f: 150, f2: 42, glide: 0.3, at: at + 2.35, peak: 0.11 * vol, attack: 0.01, decay: 0.32, wet: 0.3 });
}

const cues: Record<Power, (b: Bus, vol: number) => void> = {
  /** 陪酒: "Hi~" (the built voice; a phone with a voice of its own says it instead, see playPower). */
  buddy(b, vol) {
    hiAt(b, 0, vol);
  },

  /** 照相机: the paparazzi, three shots with the flashbulbs going, and a last sparkle. */
  camera(b, vol) {
    [0, 0.14, 0.3].forEach((at) => flashAt(b, at, vol));
    tone(b, { f: 1500, f2: 3000, glide: 0.2, at: 0.5, peak: 0.05 * vol, attack: 0.01, decay: 0.25, wet: 0.45 });
    tone(b, { f: midiHz(103), at: 0.55, peak: 0.05 * vol, attack: 0.002, decay: 0.35, wet: 0.5 });
  },

  /** 摸鼻子: a clown's horn, honk honk, the nose squeezed, then the boing. */
  nose(b, vol) {
    honk(b, 0, 330, 0.2, vol);
    honk(b, 0.27, 262, 0.3, vol);
    squeak(b, 0.64, 1.1, vol);
    held(b, { f: 170, f2: 330, at: 0.8, dur: 0.36, peak: 0.1 * vol, type: "triangle", wobble: 32, wet: 0.25 });
    held(b, { f: 340, f2: 660, at: 0.8, dur: 0.3, peak: 0.03 * vol, type: "sine", wobble: 60, wet: 0.25 });
    burst(b, { at: 0.8, dur: 0.012, decay: 0.04, type: "lowpass", f: 1200, q: 0.8, peak: 0.12 * vol, wet: 0.15 });
  },

  /** WC 票: the toilet flushing. */
  wc(b, vol) {
    flushAt(b, 0, vol);
  },

  /** 神经病: a wolf whistle (wheet-whew), then the cuckoo. */
  trouble(b, vol) {
    whistle(b, 0, 1000, 2100, 0.3, vol);
    tone(b, { f: 1700, f2: 2150, glide: 0.08, at: 0.38, peak: 0.05 * vol, attack: 0.01, decay: 0.1, wet: 0.3 });
    whistle(b, 0.42, 2100, 780, 0.5, vol);
    flute(b, 1.05, midiHz(76), 0.16, vol);
    flute(b, 1.25, midiHz(72), 0.26, vol);
  },
};

/** How long each cue runs, in seconds (for the check script's recordings and for timing what follows). */
export const POWER_SOUND_SECONDS: Record<Power, number> = { buddy: 1.1, camera: 1.0, nose: 1.3, wc: 3.0, trouble: 1.6 };

/** Play a power's cue on the table's speakers (nothing when sound is off). */
export function playPower(power: Power, vol = 1) {
  const b = bus();
  if (!b) return;
  // the buddy's "hello": the recording, once this phone has it
  if (power === "buddy" && sayHi(b, vol)) return;
  cues[power](b, vol);
}

/** Draw a power's cue into `b` (an offline bus, say) instead of the speakers: the built sounds, the voice included. */
export function render(power: Power, b: Bus, vol = 1) {
  cues[power](b, vol);
}

/** A felt pen going once round on a photo: a long squeaky stroke, then the bit where it crosses itself (rogueCamera.tsx). */
export function playMarker(vol = 1) {
  const b = bus();
  if (b) marker(b, vol);
}
export function marker(b: Bus, vol = 1) {
  burst(b, { at: 0, dur: 0.4, attack: 0.05, decay: 0.08, type: "bandpass", f: 2100, q: 2.2, peak: 0.27 * vol, wet: 0.1 });
  held(b, { f: 1250, f2: 1720, at: 0.02, dur: 0.24, peak: 0.038 * vol, type: "triangle", wobble: 90, wet: 0.12 });
  held(b, { f: 1680, f2: 1180, at: 0.26, dur: 0.16, peak: 0.034 * vol, type: "triangle", wobble: 90, wet: 0.12 });
  burst(b, { at: 0.43, dur: 0.008, decay: 0.04, type: "lowpass", f: 900, q: 0.8, peak: 0.2 * vol, wet: 0.1 });
}

/* ---------- each kind of card's own moment as it turns up (Steve, 12-02: 每张牌有自己的仪式) ---------- */

/** What a card's turn sounds and feels like, by what the card asks; a power's card has its power's cue instead. */
export type Sting = "king" | "whip" | "roll" | "wave" | "tick";

export function stingOf(rule: Rule): Sting | null {
  switch (rule.kind) {
    case "self-full":
    case "cup":
      return "king";
    case "pick":
      return "whip";
    case "group":
    case "judge":
      return "roll";
    case "all":
      return "wave";
    case "hold":
      return null;
    default:
      return "tick";
  }
}

const stings: Record<Sting, (b: Bus, vol: number) => void> = {
  // the king: three brass notes up the chord, a shimmer behind
  king(b, vol) {
    note(b, "brass", { at: 0, f: midiHz(67), dur: 0.22, peak: 0.16 * vol });
    note(b, "brass", { at: 0.17, f: midiHz(72), dur: 0.22, peak: 0.17 * vol });
    note(b, "brass", { at: 0.34, f: midiHz(76), dur: 0.55, peak: 0.2 * vol });
    note(b, "brass", { at: 0.34, f: midiHz(67), dur: 0.55, peak: 0.1 * vol });
    crash(b, { at: 0.34, peak: 0.08 * vol, decay: 1.1 });
  },
  // the ace: a whip's crack, a snap and a tail
  whip(b, vol) {
    burst(b, { at: 0, dur: 0.012, decay: 0.05, type: "bandpass", f: 3400, q: 0.5, peak: 0.5 * vol, wet: 0.35 });
    tone(b, { at: 0.004, f: 2200, f2: 320, glide: 0.09, type: "triangle", peak: 0.22 * vol, attack: 0.001, decay: 0.1, wet: 0.3 });
    burst(b, { at: 0.03, dur: 0.05, decay: 0.22, type: "highpass", f: 2600, q: 0.6, peak: 0.1 * vol, wet: 0.45 });
  },
  // a round of the table: a drum roll that gathers speed, and the tom that opens it
  roll(b, vol) {
    let t = 0;
    for (let i = 0; i < 12; i++) {
      snare(b, { at: t, peak: (0.12 + i * 0.016) * vol });
      t += 0.085 - i * 0.0045;
    }
    tom(b, { at: t + 0.02, peak: 0.45 * vol, pitch: 0.9 });
    crash(b, { at: t + 0.02, peak: 0.06 * vol, decay: 0.8 });
  },
  // everyone drinks: a wave rising through the room
  wave(b, vol) {
    burst(b, { at: 0, dur: 0.45, attack: 0.12, decay: 0.5, type: "bandpass", f: 400, f2: 2600, q: 0.8, peak: 0.34 * vol, wet: 0.5 });
    tone(b, { at: 0, f: 180, f2: 720, glide: 0.5, type: "sine", peak: 0.16 * vol, attack: 0.1, decay: 0.5, wet: 0.4 });
    tone(b, { at: 0.05, f: 270, f2: 1080, glide: 0.5, type: "triangle", peak: 0.06 * vol, attack: 0.1, decay: 0.5, wet: 0.4 });
    crash(b, { at: 0.42, peak: 0.11 * vol, decay: 1.2 });
  },
  // a sip for someone: a small wooden tick
  tick(b, vol) {
    tone(b, { at: 0, f: 1800, peak: 0.12 * vol, attack: 0.001, decay: 0.05, wet: 0.2 });
    tone(b, { at: 0.07, f: 1350, peak: 0.08 * vol, attack: 0.001, decay: 0.06, wet: 0.2 });
  },
};

/** The buzz that goes with each sting (Android; iPhones don't buzz for a page). */
const STING_BUZZ: Record<Sting, number | number[]> = { king: [30, 50, 30, 50, 60], whip: 25, roll: [12, 50, 12, 50, 12, 50, 30], wave: [15, 30, 15, 30, 15], tick: 8 };

/** How long each sting runs (for a screen that waits on it). */
export const STING_SECONDS: Record<Sting, number> = { king: 1.3, whip: 0.35, roll: 1.2, wave: 1.4, tick: 0.2 };

/** Play a card's moment: its sting on the table's speakers (nothing when sound is off) and its buzz. */
export function playSting(sting: Sting, vol = 1, buzz = true) {
  if (buzz) haptic(STING_BUZZ[sting]);
  const b = bus();
  if (!b) return;
  stings[sting](b, vol);
}

/** Draw a sting into `b` (an offline bus), the way `render` does a power's cue. */
export function renderSting(sting: Sting, b: Bus, vol = 1) {
  stings[sting](b, vol);
}
