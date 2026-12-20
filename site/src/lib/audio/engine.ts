// Games and music use the same context and basic voices as the front page.
import { bell, burst, fmNote, impulse, marimba, strike, t0Of, tone, voice, type Bus, type NoteOpt, type When } from "./core";
export * from "./core";

/**
 * The same voices on an OfflineAudioContext, to render music ahead of time (the DJ booth's
 * stand-in tracks): the mix and the music bus, without the live master chain (whatever plays the
 * result brings its own) and without the room reverb: WebKit keeps every offline context that had a
 * reverb (a convolver) in memory for good, about 5 to 10 MB a recording, and the stand-in records
 * one every half minute or so through a night. The speaker adds the room to the stand-in instead
 * (speaker.ts `setRoom`). `out` goes to the context's destination.
 */
export function offlineBus(oc: OfflineAudioContext): Bus {
  return busTo(oc, oc.destination, false);
}

/**
 * The same voices into any node of any context (the DJ booth's speaker plays its effects into its
 * own chain): the mix, the room reverb (unless `room` is false: the send goes nowhere) and the
 * music bus, ending in `dest`.
 */
export function busTo(ctx: BaseAudioContext, dest: AudioNode, room = true): Bus {
  // the voices only create nodes and read the clock, which every context does the same way
  const c = ctx as unknown as AudioContext;
  const out = c.createGain();
  out.connect(dest);
  const dry = c.createGain();
  dry.connect(out);
  const verb = c.createGain();
  verb.gain.value = 0.28;
  if (room) {
    const conv = c.createConvolver();
    conv.buffer = impulse(c, 1.5, 3);
    verb.connect(conv).connect(out);
  }
  const music = c.createGain();
  music.gain.value = 0.8;
  music.connect(out);
  return { c, out, verb, music, dry };
}

/** Seconds on the audio clock for a moment on the performance.now() clock. */
export function ctxTimeAt(b: Bus, perfMs: number) {
  return b.c.currentTime + (perfMs - performance.now()) / 1000;
}

/** Lower the music for a moment so a cue reads clearly. */
export function duck(b: Bus, seconds = 0.9, depth = 0.35) {
  const g = b.music.gain;
  const t = b.c.currentTime;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(0.8 * depth, t, 0.03);
  g.setTargetAtTime(0.8, t + seconds, 0.25);
}

export type Inst = "ep" | "marimba" | "musicbox" | "bell" | "steel" | "pluck" | "brass" | "bass" | "lead" | "pad";

/** Additive steel pan: bright, ringing, a little hollow. */
function steelNote(b: Bus, o: NoteOpt) {
  const peak = o.peak ?? 0.18;
  strike(b, o.f, [1, 2, 3.01, 4.07], [1, 0.62, 0.3, 0.12], [0.85, 0.55, 0.32, 0.18], { at: o.at, abs: o.abs, dest: o.dest, peak, wet: o.wet ?? 0.3 });
  burst(b, { at: o.at, abs: o.abs, dest: o.dest, dur: 0.004, decay: 0.012, f: o.f * 3, q: 3, peak: peak * 0.4, wet: 0.1 });
}

/** Saw stack through an opening filter: fanfares and stabs. */
function brassNote(b: Bus, o: NoteOpt & { vibrato?: boolean; bendTo?: number }) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const dur = o.dur ?? 0.4;
  const peak = o.peak ?? 0.12;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(380, t0);
  lp.frequency.linearRampToValueAtTime(2600, t0 + 0.06);
  lp.frequency.setTargetAtTime(1500, t0 + 0.06, 0.15);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.03);
  amp.gain.setValueAtTime(peak * 0.85, t0 + Math.max(0.04, dur - 0.06));
  amp.gain.linearRampToValueAtTime(0, t0 + dur + 0.08);
  lp.connect(amp).connect(voice(b, o.wet ?? 0.3, o.dest));
  const lfo = c.createOscillator();
  lfo.frequency.value = 5.6;
  const lfoDepth = c.createGain();
  lfoDepth.gain.setValueAtTime(0, t0);
  if (o.vibrato) lfoDepth.gain.linearRampToValueAtTime(o.f * 0.012, t0 + Math.min(0.25, dur));
  lfo.connect(lfoDepth);
  lfo.start(t0);
  lfo.stop(t0 + dur + 0.12);
  for (const det of [-7, 0, 7]) {
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(o.f * 0.97, t0);
    osc.frequency.linearRampToValueAtTime(o.f, t0 + 0.035);
    if (o.bendTo) osc.frequency.linearRampToValueAtTime(o.bendTo, t0 + dur);
    osc.detune.value = det;
    lfoDepth.connect(osc.frequency);
    osc.connect(lp);
    osc.start(t0);
    osc.stop(t0 + dur + 0.12);
  }
}

function bassNote(b: Bus, o: NoteOpt) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const dur = o.dur ?? 0.2;
  const peak = o.peak ?? 0.3;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 5;
  lp.frequency.setValueAtTime(1100, t0);
  lp.frequency.setTargetAtTime(240, t0, 0.07);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.006);
  amp.gain.setValueAtTime(peak * 0.8, t0 + Math.max(0.01, dur - 0.03));
  amp.gain.linearRampToValueAtTime(0, t0 + dur + 0.04);
  const saw = c.createOscillator();
  saw.type = "sawtooth";
  saw.frequency.value = o.f;
  const sub = c.createOscillator();
  sub.type = "sine";
  sub.frequency.value = o.f;
  const subG = c.createGain();
  subG.gain.value = 0.9;
  saw.connect(lp);
  sub.connect(subG).connect(amp);
  lp.connect(amp).connect(voice(b, o.wet ?? 0.05, o.dest));
  saw.start(t0);
  sub.start(t0);
  saw.stop(t0 + dur + 0.08);
  sub.stop(t0 + dur + 0.08);
}

function leadNote(b: Bus, o: NoteOpt) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const dur = o.dur ?? 0.2;
  const peak = o.peak ?? 0.08;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(3200, t0);
  lp.frequency.setTargetAtTime(1600, t0, 0.1);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.01);
  amp.gain.setTargetAtTime(peak * 0.6, t0 + 0.01, 0.08);
  amp.gain.setTargetAtTime(0, t0 + dur, 0.04);
  const sq = c.createOscillator();
  sq.type = "square";
  sq.frequency.value = o.f;
  const tri = c.createOscillator();
  tri.type = "triangle";
  tri.frequency.value = o.f * 2;
  tri.detune.value = 6;
  sq.connect(lp);
  tri.connect(lp);
  lp.connect(amp).connect(voice(b, o.wet ?? 0.3, o.dest));
  sq.start(t0);
  tri.start(t0);
  sq.stop(t0 + dur + 0.3);
  tri.stop(t0 + dur + 0.3);
}

function padNote(b: Bus, o: NoteOpt) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const dur = o.dur ?? 1.5;
  const peak = o.peak ?? 0.04;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1400;
  const amp = c.createGain();
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.35, dur * 0.3));
  amp.gain.setValueAtTime(peak, t0 + dur * 0.8);
  amp.gain.linearRampToValueAtTime(0, t0 + dur + 0.3);
  lp.connect(amp).connect(voice(b, o.wet ?? 0.5, o.dest));
  for (const det of [-9, 9]) {
    const s = c.createOscillator();
    s.type = "sawtooth";
    s.frequency.value = o.f;
    s.detune.value = det;
    s.connect(lp);
    s.start(t0);
    s.stop(t0 + dur + 0.35);
  }
}

/** Karplus-Strong plucked string: harp and guitar. */
const plucks = new Map<number, AudioBuffer>();
function pluckBuffer(c: AudioContext, freq: number) {
  const key = Math.round(freq);
  const hit = plucks.get(key);
  if (hit && hit.sampleRate === c.sampleRate) return hit;
  const sr = c.sampleRate;
  const len = Math.floor(sr * 1.8);
  const n = Math.max(2, Math.round(sr / freq));
  const buf = c.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const ring = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const r = Math.random() * 2 - 1;
    ring[i] = r * 0.5 + prev * 0.5; // a soft fingertip
    prev = r;
  }
  const decay = Math.min(0.9985, 0.996 + 120 / (freq * 400));
  let idx = 0;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx];
    const b2 = ring[(idx + 1) % n];
    out[i] = a;
    ring[idx] = decay * 0.5 * (a + b2);
    idx = (idx + 1) % n;
    if (Math.abs(a) > peak) peak = Math.abs(a);
  }
  if (peak > 0) for (let i = 0; i < len; i++) out[i] /= peak;
  plucks.set(key, buf);
  return buf;
}

function pluckNote(b: Bus, o: NoteOpt) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const src = c.createBufferSource();
  src.buffer = pluckBuffer(c, o.f);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(5200, t0);
  lp.frequency.exponentialRampToValueAtTime(1600, t0 + 1);
  const amp = c.createGain();
  amp.gain.setValueAtTime(o.peak ?? 0.2, t0);
  amp.gain.setTargetAtTime(0, t0 + Math.min(o.dur ?? 0.5, 0.6), 0.35);
  src.connect(lp).connect(amp).connect(voice(b, o.wet ?? 0.3, o.dest));
  src.start(t0);
  src.stop(t0 + 1.8);
}

/** Play one pitched note on an instrument. */
export function note(b: Bus, inst: Inst, o: NoteOpt) {
  switch (inst) {
    case "ep":
      return fmNote(b, { peak: 0.14, ...o }, 1, 1.8, 0.7, o.f > 600 ? 1.1 : 1.8, { ratio: 14, index: 0.35, decay: 0.06 });
    case "marimba":
      return marimba(b, o);
    case "musicbox":
      return fmNote(b, { peak: 0.16, wet: 0.4, ...o }, 5, 0.9, 0.18, 1.3);
    case "bell":
      return bell(b, o);
    case "steel":
      return steelNote(b, o);
    case "pluck":
      return pluckNote(b, o);
    case "brass":
      return brassNote(b, o);
    case "bass":
      return bassNote(b, o);
    case "lead":
      return leadNote(b, o);
    case "pad":
      return padNote(b, o);
  }
}

/* ---------------- drums ---------------- */

export function kick(b: Bus, o: When & { peak?: number; tone?: number } = {}) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const peak = o.peak ?? 0.85;
  const f = o.tone ?? 1;
  const osc = c.createOscillator();
  osc.frequency.setValueAtTime(165 * f, t0);
  osc.frequency.exponentialRampToValueAtTime(46 * f, t0 + 0.11);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.002);
  amp.gain.setTargetAtTime(0, t0 + 0.002, 0.1);
  osc.connect(amp).connect(voice(b, 0.04, o.dest));
  osc.start(t0);
  osc.stop(t0 + 0.6);
  burst(b, { at: o.at, abs: o.abs, dest: o.dest, dur: 0.003, decay: 0.006, type: "lowpass", f: 3500, q: 0.7, peak: peak * 0.22, wet: 0 });
}

export function snare(b: Bus, o: When & { peak?: number } = {}) {
  const peak = o.peak ?? 0.4;
  burst(b, { ...o, dur: 0.01, decay: 0.13, type: "bandpass", f: 2300, q: 0.6, hp: 900, peak, wet: 0.22 });
  tone(b, { ...o, f: 190, f2: 160, glide: 0.06, type: "triangle", peak: peak * 0.55, attack: 0.001, decay: 0.07, wet: 0.15 });
}

export function clap(b: Bus, o: When & { peak?: number } = {}) {
  const peak = o.peak ?? 0.3;
  const base = o.at ?? 0;
  for (const d of [0, 0.011, 0.023]) burst(b, { abs: o.abs, dest: o.dest, at: base + d, dur: 0.002, decay: 0.012, f: 1300, q: 1.1, peak, wet: 0.2 });
  burst(b, { abs: o.abs, dest: o.dest, at: base + 0.03, dur: 0.004, decay: 0.12, f: 1150, q: 0.9, peak: peak * 0.75, wet: 0.35 });
}

export function hat(b: Bus, o: When & { peak?: number; open?: boolean } = {}) {
  burst(b, { ...o, dur: 0.002, decay: o.open ? 0.17 : 0.028, type: "highpass", f: 7600, q: 0.7, peak: o.peak ?? 0.12, wet: 0.08 });
}

export function shaker(b: Bus, o: When & { peak?: number } = {}) {
  burst(b, { ...o, dur: 0.03, attack: 0.012, decay: 0.035, type: "bandpass", f: 6200, q: 1.3, peak: o.peak ?? 0.07, wet: 0.08 });
}

export function crash(b: Bus, o: When & { peak?: number; decay?: number } = {}) {
  const peak = o.peak ?? 0.22;
  burst(b, { ...o, dur: 0.004, decay: o.decay ?? 1.5, type: "highpass", f: 4200, q: 0.5, peak, wet: 0.4 });
  burst(b, { ...o, dur: 0.004, decay: (o.decay ?? 1.5) * 0.6, type: "bandpass", f: 7800, q: 0.8, peak: peak * 0.6, wet: 0.4 });
}

export function tom(b: Bus, o: When & { peak?: number; pitch?: number } = {}) {
  const p = o.pitch ?? 1;
  tone(b, { ...o, f: 210 * p, f2: 92 * p, glide: 0.2, peak: o.peak ?? 0.5, attack: 0.002, decay: 0.32, wet: 0.25 });
  burst(b, { ...o, dur: 0.01, decay: 0.04, type: "lowpass", f: 1400, q: 0.7, peak: (o.peak ?? 0.5) * 0.3, wet: 0.15 });
}

export function clave(b: Bus, o: When & { peak?: number; pitch?: number } = {}) {
  const p = o.pitch ?? 1;
  tone(b, { ...o, f: 2450 * p, peak: o.peak ?? 0.2, attack: 0.001, decay: 0.05, wet: 0.2 });
  tone(b, { ...o, f: 980 * p, peak: (o.peak ?? 0.2) * 0.35, attack: 0.001, decay: 0.03, wet: 0.1 });
}
