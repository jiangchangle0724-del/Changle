// Sounds in the golden-age-of-travel style, synthesised in the browser: the airport chime, a rubber
// stamp, a till, an auctioneer's gavel, a propeller plane. Each city's first arrival plays a few
// seconds of a real recording made there (media/sounds, credited in media.ts), and the sketch made
// here in the browser while the recording hasn't loaded (or can't: the single-file demo).
// Phones (and WeChat) only allow sound after a tap, so the first tap unlocks it.
import { file } from "./base";

let ctx: AudioContext | null = null;
let muted = false;
/** The room has a big screen, and the sound is there: this phone makes none, whatever its own switch says. */
let elsewhere = false;
const off = () => muted || elsewhere;
/** It says it runs and its clock stands still (an iPhone back from another app): the next tap starts
 * it again. */
let stale = false;

/** A promise an iPhone may never settle (WebKit bug 281566): give it a moment, then go on. */
function settle(p: Promise<void> | undefined, ms = 1500): Promise<void> {
  return Promise.race([Promise.resolve(p).catch(() => {}), new Promise<void>((ok) => setTimeout(ok, ms))]);
}

/**
 * Starts the sound again from wherever the phone left it: "suspended" (before the first tap, or parked
 * here while the page was away), "interrupted" (iOS, once another app has been in front, a call, Siri),
 * or running with a clock that stands still (WebKit bug 273511: stopped and started again). It used to
 * start only a "suspended" one, so after a look at another app the game stayed silent until the next
 * look away and back (Steve, 11-29). Refused without a tap, the next tap asks again.
 */
function restart(c: AudioContext): Promise<void> {
  try {
    if (c.state === "closed") return Promise.resolve();
    if (c.state === "running") return settle(c.suspend()).then(() => settle(c.resume()));
    return settle(c.resume());
  } catch {
    return Promise.resolve();
  }
}

/** Whether it plays: running, with a clock that moves; if not, and `again`, one more start. */
function check(c: AudioContext, again = false) {
  const t0 = c.currentTime;
  setTimeout(() => {
    if (ctx !== c) return;
    stale = !(c.state === "running" && c.currentTime > t0);
    if (stale && again) void restart(c).then(() => check(c));
  }, 400);
}

/** One sample of silence, played inside a tap: it wakes Safari's output. */
function prime(c: AudioContext) {
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch {
    // (fine: it's only a nudge)
  }
}

export function unlockAudio() {
  try {
    if (ctx && ctx.state !== "closed") {
      // (the big screen has the sound: this phone's waits)
      if (elsewhere || (ctx.state === "running" && !stale)) return;
      const c = ctx;
      prime(c);
      void restart(c).then(() => check(c));
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    stale = false;
    prime(ctx);
    // (a phone sounds only once it has been tapped: this tap counts for when the big screen has gone)
    if (elsewhere) void settle(ctx.suspend());
  } catch {
    ctx = null;
  }
}

/** Back in front (from another app, the lock screen, another tab): the sound comes back at once where
 * the phone allows it without a tap, else with the next tap. */
function wakeAudio() {
  const c = ctx;
  if (elsewhere || !c || c.state === "closed" || document.visibilityState === "hidden") return;
  if (c.state === "running") return check(c, true);
  void restart(c).then(() => check(c));
}

/** A phone's page goes away (another app, the lock screen): its sound stops here, so it comes back
 * from a stop of the page's own rather than from whatever the phone made of it. */
function parkAudio() {
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  if (!touch || !ctx || ctx.state !== "running") return;
  try {
    void settle(ctx.suspend());
  } catch {
    // (it stays on: the phone stops it anyway)
  }
}

export function installAudioUnlock() {
  // (on the window and before anything else hears it, so a tap the page keeps to itself counts too)
  for (const ev of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  // iOS WeChat fires this when its bridge is ready; sound can start without a tap.
  document.addEventListener("WeixinJSBridgeReady", unlockAudio);
  document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? parkAudio() : wakeAudio()));
  window.addEventListener("pagehide", parkAudio);
  window.addEventListener("pageshow", wakeAudio);
  window.addEventListener("focus", wakeAudio);
}

export const setMuted = (m: boolean) => (muted = m);
export const isMuted = off;

/**
 * One room, one loudspeaker (Steve, 2026-12-26: only the big screen should sound): with a big screen in the room the phones
 * make no sound (ui/App.tsx says when). Until then each phone sounded the game along with it.
 */
export function setElsewhere(on: boolean) {
  if (elsewhere === on) return;
  elsewhere = on;
  if (!on) return wakeAudio();
  if (ctx?.state === "running") void settle(ctx.suspend());
}

/** Whether sound can play now (a phone or TV needs a first tap before it may). */
export const audioReady = () => !off() && !!ctx && ctx.state === "running" && !stale;

/** Seconds on the audio clock now (to schedule music against). */
export const audioNow = () => ctx?.currentTime ?? 0;

/** The page's audio, once a tap has allowed it (for the local hits, music.ts), or null. */
export const audioCtx = (): AudioContext | null => (ctx && ctx.state !== "closed" ? ctx : null);

/**
 * Where a local hit (music.ts) and the game's own music (bgm.ts) play: under the game's own sounds,
 * which duck them while they play. Every sound below calls `duck` with when it ends; nothing is done
 * while neither is on.
 */
let bus: GainNode | null = null;
let songOn = false;
let themeOn = false;
let duckEnd = 0;
/** How far a song dips under a game sound, and how quickly it comes back. */
const DUCK = 0.3;
const DUCK_BACK = 0.6;

export function musicBus(): GainNode | null {
  if (!ctx) return null;
  if (!bus || bus.context !== ctx) {
    bus = ctx.createGain();
    bus.connect(ctx.destination);
  }
  return bus;
}

/** A song is on (or isn't): game sounds duck it from now on. */
export function setSongOn(on: boolean) {
  songOn = on;
  if (!songOn && !themeOn) duckEnd = 0;
}

/** The game's music is on (or isn't): game sounds duck it too. */
export function setThemeOn(on: boolean) {
  themeOn = on;
  if (!songOn && !themeOn) duckEnd = 0;
}

function duck(until: number) {
  if ((!songOn && !themeOn) || !bus || !ctx) return;
  const now = ctx.currentTime;
  duckEnd = Math.max(duckEnd, until);
  const g = bus.gain;
  try {
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(DUCK, now + 0.04);
    g.setValueAtTime(DUCK, Math.max(now + 0.04, duckEnd));
    g.linearRampToValueAtTime(1, Math.max(now + 0.04, duckEnd) + DUCK_BACK);
  } catch {
    // (an engine that won't take the ramps: the song just doesn't dip)
  }
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number } = {}) {
  if (off() || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + (opts.at ?? 0);
  duck(t0 + dur);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(opts.slide, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(opts.vol ?? 0.12, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A burst of filtered noise: paper, wood, wind. */
function burst(dur: number, o: { vol?: number; at?: number; type?: BiquadFilterType; freq?: number; q?: number; sweep?: number } = {}) {
  if (off() || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + (o.at ?? 0);
  duck(t0 + dur);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = o.type ?? "bandpass";
  filter.frequency.setValueAtTime(o.freq ?? 1200, t0);
  if (o.sweep) filter.frequency.exponentialRampToValueAtTime(o.sweep, t0 + dur);
  filter.Q.value = o.q ?? 0.8;
  gain.gain.value = o.vol ?? 0.1;
  src.buffer = buf;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

/** A bell: a few out-of-tune partials that ring on. */
function bell(freq: number, o: { at?: number; vol?: number; dur?: number } = {}) {
  for (const [m, g] of [[1, 1], [2, 0.5], [2.76, 0.32], [5.4, 0.12]])
    tone(freq * m, (o.dur ?? 1.6) / Math.pow(m, 0.3), { at: o.at, vol: (o.vol ?? 0.08) * g });
}

/** A marimba's bar: a round note that's gone in a moment, and the knock of the mallet two octaves up. */
function bar(freq: number, o: { at?: number; vol?: number; dur?: number } = {}) {
  tone(freq, o.dur ?? 0.24, { at: o.at, vol: o.vol ?? 0.07 });
  tone(freq * 4, 0.05, { at: o.at, vol: (o.vol ?? 0.07) * 0.3 });
}

/** The five notes a walk goes up, space by space: F's own, as the theme's (scripts/music/score.mjs), so they
 * never sound wrong over it. */
const LADDER = [349.2, 392, 440, 523.3, 587.3, 698.5, 784, 880, 1046.5, 1174.7, 1396.9, 1568, 1760];

/** Noise that rises and falls: water, waves, wind, a crowd. */
function swell(dur: number, o: { at?: number; vol?: number; type?: BiquadFilterType; freq?: number; q?: number; sweep?: number } = {}) {
  if (off() || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + (o.at ?? 0);
  duck(t0 + dur);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = o.type ?? "lowpass";
  filter.frequency.setValueAtTime(o.freq ?? 600, t0);
  if (o.sweep) filter.frequency.exponentialRampToValueAtTime(o.sweep, t0 + dur);
  filter.Q.value = o.q ?? 0.7;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(o.vol ?? 0.08, t0 + dur * 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.buffer = buf;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

/** Notes held together, swelling in: a bandoneón's bellows, a street organ, a ship's horn. */
function chord(freqs: number[], dur: number, o: { at?: number; vol?: number; type?: OscillatorType; detune?: number } = {}) {
  if (off() || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + (o.at ?? 0);
  duck(t0 + dur);
  const voices = freqs.length * (o.detune ? 2 : 1);
  const peak = (o.vol ?? 0.05) / Math.sqrt(voices);
  const out = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2400;
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.35, dur / 3));
  out.gain.setValueAtTime(peak, t0 + dur * 0.7);
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  out.connect(lp).connect(ctx.destination);
  for (const f of freqs)
    for (const d of o.detune ? [-o.detune, o.detune] : [0]) {
      const osc = ctx.createOscillator();
      osc.type = o.type ?? "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = d;
      osc.connect(out);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
}

const horn = (at: number, dur: number, f = 110) => chord([f, f * 1.5], dur, { type: "sawtooth", vol: 0.09, at });
const honk = (at: number, f: number, dur = 0.3) => chord([f, f * 1.26], dur, { type: "square", vol: 0.05, at });
const gulls = (at: number) => {
  tone(1900, 0.35, { at, vol: 0.03, slide: 1300 });
  tone(2100, 0.3, { at: at + 0.42, vol: 0.025, slide: 1500 });
};

/** The recorded city sounds: fetched when a team lands, decoded once the phone allows sound. */
const clipFiles = new Map<string, ArrayBuffer | "loading" | "decoding" | "missing">();
const clips = new Map<string, AudioBuffer>();

/** Start fetching a city's recording (a team has just landed there; its sound comes a few seconds later). */
export function preloadCity(id: string) {
  if (clipFiles.has(id) || clips.has(id) || typeof fetch !== "function") return;
  clipFiles.set(id, "loading");
  fetch(file(`sounds/${id}.mp3`))
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => {
      clipFiles.set(id, b ?? "missing");
      decodeClip(id);
    })
    .catch(() => clipFiles.set(id, "missing"));
}

function decodeClip(id: string) {
  const b = clipFiles.get(id);
  if (!ctx || !(b instanceof ArrayBuffer)) return;
  clipFiles.set(id, "decoding");
  const done = (buf: AudioBuffer) => {
    clips.set(id, buf);
    clipFiles.delete(id);
  };
  const fail = () => clipFiles.set(id, "missing");
  try {
    // (the callback form: older Safari has no promise from decodeAudioData)
    const p = ctx.decodeAudioData(b, done, fail) as Promise<AudioBuffer> | undefined;
    p?.catch(fail);
  } catch {
    fail();
  }
}

/** Play the city's recording if it's ready; false if not (the sketch plays instead). */
function cityClip(id: string): boolean {
  if (off() || !ctx || ctx.state !== "running") return false;
  const buf = clips.get(id);
  if (!buf) {
    decodeClip(id);
    return false;
  }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 0.45;
  src.buffer = buf;
  src.connect(gain).connect(ctx.destination);
  src.start();
  duck(ctx.currentTime + buf.duration);
  return true;
}

/**
 * A sound sketch for each city, made in the browser like the other sounds: what plays on a first
 * arrival while the city's recording hasn't loaded.
 */
const CITY_SOUND: Record<string, () => void> = {
  // bells over the Thames
  london: () => [415.3, 370, 329.6, 246.9].forEach((f, i) => bell(f, { at: i * 0.55, vol: 0.09, dur: 2.2 })),
  // station chimes as a train pulls in
  tokyo: () => [1046.5, 784, 1318.5, 1174.7, 1046.5].forEach((f, i) => tone(f, 0.45, { type: "triangle", at: i * 0.2, vol: 0.06 })),
  seoul: () => [659.3, 784, 880, 1046.5].forEach((f, i) => tone(f, 0.5, { at: i * 0.24, vol: 0.07 })),
  singapore: () => [1318.5, 1046.5, 784].forEach((f, i) => tone(f, 0.6, { at: i * 0.3, vol: 0.07 })),
  // the tram's ding-ding
  hongkong: () => {
    bell(1250, { vol: 0.07, dur: 0.9 });
    bell(1250, { at: 0.28, vol: 0.07, dur: 1.2 });
    swell(2.4, { freq: 500, vol: 0.03 });
  },
  // bicycle bells down a hutong
  beijing: () => {
    for (let i = 0; i < 6; i++) bell(2100 + (i % 2) * 90, { at: i * 0.07, vol: 0.035, dur: 0.5 });
    swell(2.2, { freq: 700, vol: 0.025, at: 0.2 });
  },
  // ferries, horns and gulls on the water
  istanbul: () => {
    horn(0, 1.4);
    gulls(1.0);
    swell(3, { freq: 400, vol: 0.04 });
  },
  shanghai: () => {
    horn(0, 1.6, 98);
    swell(3, { freq: 350, vol: 0.05 });
  },
  sydney: () => {
    swell(1.6, { freq: 900, sweep: 300, vol: 0.06 });
    swell(1.6, { at: 1.3, freq: 900, sweep: 300, vol: 0.06 });
    gulls(0.6);
  },
  capetown: () => {
    swell(2.2, { freq: 1200, sweep: 250, vol: 0.07 });
    swell(2.2, { at: 1.6, freq: 1100, sweep: 250, vol: 0.06 });
  },
  // water lapping in a canal, a church bell beyond
  venice: () => {
    for (const at of [0, 0.7, 1.4, 2.1]) swell(0.9, { at, freq: 420, vol: 0.05, q: 2 });
    bell(330, { at: 1.1, vol: 0.05, dur: 2.4 });
  },
  // horns in traffic
  newyork: () => {
    honk(0, 349.2);
    honk(0.35, 349.2);
    tone(700, 0.8, { type: "sawtooth", vol: 0.02, at: 0.9, slide: 1100 });
    tone(1100, 0.8, { type: "sawtooth", vol: 0.02, at: 1.7, slide: 700 });
  },
  mumbai: () => {
    [0, 0.18, 0.36, 0.9, 1.05].forEach((at, i) => honk(at, i % 2 ? 622 : 587, 0.12));
    swell(2.6, { freq: 300, vol: 0.05 });
  },
  // a tuk-tuk putters past a temple bell
  bangkok: () => {
    for (let i = 0; i < 20; i++) burst(0.05, { at: i * 0.083, type: "lowpass", freq: 300, vol: 0.07 });
    honk(1.0, 660, 0.14);
    bell(880, { at: 1.6, vol: 0.04, dur: 1.6 });
  },
  // samba on the beach
  rio: () => {
    for (let i = 0; i < 8; i++) {
      const at = i * 0.3;
      if (i % 2 === 0) tone(62, 0.3, { at, vol: 0.2, slide: 48 });
      burst(0.04, { at: at + 0.15, freq: 3500, q: 6, vol: 0.06 });
      if (i % 4 === 3) burst(0.04, { at: at + 0.075, freq: 3500, q: 6, vol: 0.05 });
    }
  },
  // a bandoneón breathing in
  buenosaires: () => chord([220, 261.6, 329.6], 2.4, { vol: 0.07, detune: 9 }),
  // an accordion on a café terrace
  paris: () => chord([293.7, 349.2, 440], 2.2, { type: "square", vol: 0.05, detune: 12 }),
  // a street organ's waltz
  mexicocity: () => [392, 493.9, 587.3, 493.9, 392, 493.9, 587.3, 784].forEach((f, i) => tone(f, 0.28, { type: "square", at: i * 0.22, vol: 0.035 })),
  // slot machines paying out
  lasvegas: () => {
    for (let i = 0; i < 10; i++) tone(880 * Math.pow(2, ((i % 5) * 3) / 12), 0.1, { type: "square", at: i * 0.08, vol: 0.03 });
    for (let i = 0; i < 6; i++) tone(2600 + (i % 3) * 300, 0.12, { type: "triangle", at: 0.9 + i * 0.09, vol: 0.04 });
  },
  // the Gastown steam clock's whistles
  vancouver: () => {
    chord([523.3, 659.3, 784], 1.6, { type: "sine", vol: 0.07 });
    swell(1.8, { type: "highpass", freq: 3000, vol: 0.03 });
  },
  // wind at the top of the tower, and the lift arriving
  dubai: () => {
    swell(2.8, { type: "bandpass", freq: 500, sweep: 1400, q: 1.5, vol: 0.05 });
    tone(659.3, 0.6, { at: 1.6, vol: 0.06 });
    tone(523.3, 0.9, { at: 1.85, vol: 0.06 });
  },
  // a market: voices and tea glasses
  cairo: () => {
    for (let i = 0; i < 14; i++) burst(0.18, { at: i * 0.17, freq: 500 + ((i * 337) % 900), q: 3, vol: 0.035 });
    for (const at of [0.6, 1.3, 1.9]) tone(3200, 0.15, { type: "triangle", at, vol: 0.035 });
  },
};

/**
 * Rio's samba school, synthesised, at 100 beats a minute (Latin dance competitions' samba: 50 bars
 * a minute in 2/4): `beats` beats of the band (the big surdo heavy on the second beat and answered
 * on the first, the shaker in sixteenths, the tamborim's syncopation, the agogô's two bells marking
 * the change of foot; every eighth beat the snare rolls and the whistle calls the next figure) and
 * one last hit. `delay` is when beat 0 falls, in seconds from now (negative: the band is already
 * playing, and joins in time); `beat`, a beat's length in seconds.
 *
 * A lesson is 64 beats long: the band is put on the audio clock a few beats ahead as it goes, not all
 * at once. Returns how to stop it (a pause, the page leaving the lesson).
 */
export function samba(delay: number, beats: number, beat = 0.6): () => void {
  if (off() || !ctx || ctx.state !== "running") return () => {};
  const audio = ctx;
  const t0 = audio.currentTime + delay;
  let next = Math.max(0, Math.ceil((-delay - 0.02) / beat));
  const play = (b: number) => {
    // (when this beat falls, from now)
    const at = Math.max(0, t0 + b * beat - audio.currentTime);
    if (b >= beats) {
      tone(55, 0.6, { vol: 0.32, at, slide: 40 });
      burst(0.3, { type: "highpass", freq: 3000, q: 0.7, vol: 0.12, at });
      return;
    }
    const second = b % 2 === 1;
    tone(second ? 58 : 78, 0.35, { vol: second ? 0.34 : 0.2, at, slide: second ? 44 : 62 });
    for (let k = 0; k < 4; k++) burst(0.03, { type: "highpass", freq: 6000, q: 0.8, vol: k === 0 || k === 3 ? 0.06 : 0.028, at: at + (k * beat) / 4 });
    for (const k of [[0, 3], [1, 2], [0, 2], [1, 3]][b % 4]) burst(0.02, { type: "bandpass", freq: 2600, q: 6, vol: 0.08, at: at + (k * beat) / 4 });
    tone(second ? 740 : 990, 0.14, { type: "triangle", vol: 0.035, at });
    // The last beat of a figure: a roll on the snare, and the whistle calls the next one.
    if (b % 8 === 7 && b < beats - 1) {
      for (let k = 0; k < 4; k++) burst(0.05, { type: "bandpass", freq: 1900, q: 1.4, vol: 0.05 + k * 0.012, at: at + (k * beat) / 4 });
      tone(2600, 0.1, { type: "sine", vol: 0.05, at: at + beat / 2, slide: 2450 });
      tone(2600, 0.1, { type: "sine", vol: 0.05, at: at + (beat * 3) / 4, slide: 2450 });
    }
  };
  const ahead = () => {
    if (off() || audio.state !== "running") return;
    while (next <= beats && t0 + next * beat < audio.currentTime + 1.6) play(next++);
    if (next > beats) clearInterval(timer);
  };
  const timer = setInterval(ahead, 400);
  ahead();
  return () => clearInterval(timer);
}

/**
 * The whistle counting down to a dance: a pip as each of the countdown's `steps` numerals comes up
 * (5 4 3 2 1, a second each: `step`, in seconds), the last one long. `delay` is when the dance starts,
 * in seconds from now.
 */
export function sambaCount(delay: number, steps: number, step = 1) {
  for (let n = steps; n >= 1; n--) {
    const at = delay - n * step;
    if (at < -0.02) continue;
    tone(n > 1 ? 2600 : 2500, (n > 1 ? 0.12 : 0.42) * Math.min(1, step), { type: "sine", vol: 0.07, at: Math.max(0, at), slide: n > 1 ? 2450 : 2250 });
  }
}

export const sfx = {
  /** Your turn: an airport chime's shape, three rising notes 0.2 s apart, done in under a second. */
  turn: () => {
    [523.3, 659.3, 784].forEach((f, i) => {
      tone(f, 0.42, { vol: 0.1, at: i * 0.2 });
      tone(f * 3, 0.18, { vol: 0.012, at: i * 0.2 });
    });
  },
  /** A finger on the button. */
  tap: () => burst(0.025, { type: "bandpass", freq: 2400, q: 1.2, vol: 0.12 }),
  /** The dice settle and their number comes up. */
  result: () => tone(880, 0.16, { type: "triangle", vol: 0.08 }),
  /** A split-flap departures board turning over: one space passed. */
  flap: () => {
    burst(0.012, { type: "highpass", freq: 4200, q: 1.5, vol: 0.09 });
    burst(0.02, { type: "bandpass", freq: 900, q: 3, vol: 0.06, at: 0.004 });
  },
  /** Two dice rattling in a wooden cup. */
  dice: () => {
    [0, 0.06, 0.11, 0.19].forEach((at, i) => burst(0.04, { at, freq: 1800 + i * 300, q: 4, vol: 0.12 }));
  },
  /** The dice shaken in the hand, the `n`th shake of it: two knocks, never quite the same, quiet under what's to come. */
  rattle: (n: number) => {
    [0, 0.052, 0.085].slice(n % 3 ? 0 : 1).forEach((at, i) => burst(0.03, { at, freq: 1500 + ((n * 5 + i * 3) % 7) * 190, q: 4.5, vol: 0.055 + (i % 2) * 0.02 }));
  },
  /** The till: a bell and the drawer. */
  coin: () => {
    burst(0.05, { freq: 2500, q: 1.5, vol: 0.08 });
    tone(1568, 0.25, { type: "triangle", vol: 0.07, at: 0.04 });
    tone(2093, 0.35, { type: "triangle", vol: 0.06, at: 0.09 });
  },
  pay: () => tone(392, 0.28, { type: "triangle", slide: 262, vol: 0.1 }),
  /** A quiz-show buzzer, but polite: a question the waiting teams can answer. */
  ask: () => {
    tone(988, 0.12, { type: "square", vol: 0.035 });
    tone(1319, 0.2, { type: "square", vol: 0.035, at: 0.11 });
  },
  /** The auctioneer's gavel. */
  bid: () => {
    burst(0.05, { type: "lowpass", freq: 900, vol: 0.25 });
    tone(150, 0.08, { vol: 0.16 });
  },
  /** A rubber stamp on a passport page, `at` seconds from now (the moment it touches the page). */
  stamp: (at = 0) => {
    tone(110, 0.12, { vol: 0.22, slide: 70, at });
    burst(0.07, { freq: 900, q: 0.7, vol: 0.18, at: at + 0.01 });
  },
  /** A ship's horn: time's up, or a party forfeit. */
  alert: () => {
    tone(196, 0.5, { type: "sawtooth", vol: 0.05 });
    tone(247, 0.5, { type: "sawtooth", vol: 0.04 });
  },
  /** A propeller plane passing over: a token flies to another region (big screen). */
  flight: () => {
    burst(1.4, { type: "bandpass", freq: 300, sweep: 1400, q: 1.2, vol: 0.16 });
    tone(55, 1.2, { type: "sawtooth", vol: 0.025, slide: 70 });
  },
  /** The seat-belt chime: the plane is coming in to land. */
  cabin: () => {
    tone(1174.7, 0.9, { vol: 0.07 });
    tone(880, 1.2, { vol: 0.07, at: 0.32 });
  },
  /** Air rushing past the window on the way down. */
  descent: () => swell(1.4, { type: "bandpass", freq: 300, sweep: 1400, q: 0.8, vol: 0.07 }),
  /** The city's own sound: its recording, or its sketch (see CITY_SOUND) until that has loaded. */
  city: (id: string) => {
    if (!cityClip(id)) CITY_SOUND[id]?.();
  },
  /** Travel news: a newsroom ticker. */
  news: () => [880, 1108.7, 1318.5, 1760].forEach((f, i) => tone(f, 0.11, { type: "square", vol: 0.035, at: i * 0.085 })),
  /** The last seconds of a city's year (ui/Midnight.tsx), a tick each: the last three higher. */
  tick: (left: number) => {
    tone(left <= 3 ? 1174.7 : 880, 0.08, { type: "triangle", vol: left <= 3 ? 0.09 : 0.065 });
    burst(0.02, { type: "bandpass", freq: 3200, q: 3, vol: 0.05 });
  },
  /**
   * It's New Year there, `wait` seconds from now: the hour struck, a crowd, and each of its fireworks going
   * up, bursting and crackling as it does on the board (world3d/year.ts). At home, the old song after it on a
   * musical box ("Auld Lang Syne", a tune of 1799).
   */
  newYear: (shells: readonly { t: number; kind: string }[], home: boolean, wait = 0) => {
    bell(196, { at: wait, vol: 0.13, dur: 3.4 });
    bell(523.3, { at: wait, vol: 0.05, dur: 1.8 });
    swell(home ? 4.6 : 3.2, { at: wait + 0.05, type: "bandpass", freq: 850, sweep: 1500, q: 0.6, vol: home ? 0.15 : 0.11 });
    shells.forEach((s, i) => {
      const at = wait + s.t;
      if (s.t > 0.7) tone(560 + (i % 3) * 90, 0.62, { slide: 1500 + (i % 4) * 160, vol: 0.014, at: at - 0.66 });
      // (a thump a television has, and a crack a phone's little speaker has too)
      burst(0.55, { type: "lowpass", freq: 150, q: 0.5, vol: s.kind === "ring" ? 0.2 : 0.3, at });
      burst(0.42, { type: "lowpass", freq: 520, q: 0.5, vol: s.kind === "ring" ? 0.16 : 0.24, at });
      if (s.kind !== "ring") for (let k = 0; k < 5; k++) burst(0.025, { type: "highpass", freq: 4200, vol: 0.05, at: at + 0.45 + k * 0.08 + (i % 3) * 0.03 });
    });
    if (!home) return;
    const q = 0.58;
    let at = wait + 1.1;
    for (const [f, n] of [[523.25, 1], [698.46, 1.5], [698.46, 0.5], [698.46, 1], [880, 1], [783.99, 1.5], [698.46, 0.5], [783.99, 1], [880, 1], [698.46, 1.5], [698.46, 0.5], [880, 1], [1046.5, 1], [1174.7, 3]]) {
      tone(f, n * q + 0.7, { type: "triangle", vol: 0.055, at });
      tone(f * 2, n * q + 0.25, { vol: 0.016, at });
      at += n * q;
    }
    [[174.6, 220, 261.6], [196, 233.1, 261.6], [174.6, 220, 261.6], [174.6, 233.1, 293.7]].forEach((c, i) => chord(c, 4 * q, { type: "triangle", vol: 0.04, at: wait + 1.1 + (1 + i * 4) * q }));
  },
  /** 世界大动荡: a newsroom's breaking-news call, then the event's own sound. */
  world: (id: string) => {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, 0.16, { type: "square", vol: 0.04, at: i * 0.11 }));
    tone(1046.5, 0.5, { type: "triangle", vol: 0.05, at: 0.44 });
    const at = 0.8;
    if (id === "crash") tone(523.3, 1.3, { type: "sawtooth", vol: 0.035, at, slide: 98 });
    else if (id === "meteor") {
      swell(0.9, { type: "bandpass", freq: 2400, sweep: 500, q: 0.8, vol: 0.07, at });
      burst(1.1, { type: "lowpass", freq: 130, q: 0.4, vol: 0.32, at: at + 0.85 });
    } else if (id === "terror") chord([196, 233.1, 293.7], 1.8, { vol: 0.05, at, detune: 6 });
    else if (id === "ai") [784, 988, 1174.7, 1568, 1318.5, 1975.5].forEach((f, i) => tone(f, 0.09, { type: "square", vol: 0.03, at: at + i * 0.07 }));
    else if (id === "invention") {
      swell(1.2, { type: "bandpass", freq: 400, sweep: 2600, q: 0.7, vol: 0.06, at });
      chord([523.3, 659.3, 784], 1, { type: "triangle", vol: 0.05, at: at + 0.9 });
    } else if (id === "boom") {
      [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, 0.3, { type: "triangle", vol: 0.06, at: at + i * 0.09 }));
      burst(0.4, { type: "highpass", freq: 5000, vol: 0.05, at: at + 0.4 });
    }
  },
  /** The weather we land in: rain on the window, a roll of thunder, wind with the snow or fog. */
  weather: (kind: string) => {
    if (kind === "rain" || kind === "storm" || kind === "drizzle") {
      const heavy = kind !== "drizzle";
      swell(3.4, { type: "highpass", freq: heavy ? 1500 : 2600, q: 0.4, vol: heavy ? 0.06 : 0.035 });
      if (heavy) swell(3.4, { type: "lowpass", freq: 450, vol: 0.035 });
    }
    if (kind === "storm") burst(2.6, { type: "lowpass", freq: 140, q: 0.5, vol: 0.32, at: 1.1 });
    if (kind === "snow" || kind === "fog") swell(3.2, { type: "bandpass", freq: 520, sweep: 300, q: 0.6, vol: 0.045 });
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.26, { at: i * 0.13, type: "triangle" }));
    tone(1319, 0.6, { at: 0.55, type: "triangle", vol: 0.08 });
  },
  /** The dice hitting the table. */
  clack: () => {
    burst(0.03, { type: "bandpass", freq: 2600, q: 3, vol: 0.14 });
    burst(0.05, { type: "lowpass", freq: 500, vol: 0.12, at: 0.02 });
  },
  /** A token's step on the board: a soft wooden tick, and a note, each space's (`n`, from 1) a step up from the
   * last one's: how far a throw goes is heard, and the last of it (`last`) rings home. */
  step: (n = 1, last = false) => {
    burst(0.025, { type: "bandpass", freq: 1500, q: 6, vol: 0.05 });
    if (!last) return bar(LADDER[Math.min(n, LADDER.length) - 1], { vol: 0.055 });
    const home = n <= 5 ? 698.5 : 1396.9;
    bar(home, { vol: 0.07, dur: 0.5 });
    bar(home * 0.75, { vol: 0.045, dur: 0.5 });
  },
  /** A city bought: its landmark springs up on its island (world3d/isles.ts GROW), a pop and a little run up to a ring. */
  grow: (at = 0) => {
    burst(0.07, { type: "lowpass", freq: 520, vol: 0.13, at });
    tone(180, 0.16, { vol: 0.12, slide: 420, at });
    [698.5, 880, 1046.5, 1396.9].forEach((f, i) => bar(f, { at: at + 0.1 + i * 0.075, vol: 0.06, dur: 0.34 }));
    bell(1396.9, { at: at + 0.42, vol: 0.035, dur: 1 });
  },
  /** A token landing: a thud with a little ring. */
  land: () => {
    tone(140, 0.16, { vol: 0.14, slide: 90 });
    burst(0.06, { type: "lowpass", freq: 700, vol: 0.12 });
    tone(988, 0.3, { type: "triangle", vol: 0.03, at: 0.05 });
  },
  /** Air past the camera: in (1) as it leans down to the token, out (-1) as it pulls back up. */
  whoosh: (dir: number) =>
    dir > 0
      ? swell(0.55, { type: "bandpass", freq: 260, sweep: 1500, q: 0.9, vol: 0.05 })
      : swell(0.6, { type: "bandpass", freq: 1500, sweep: 240, q: 0.9, vol: 0.04 }),
  /** Banknotes leaving a hand (ui/Moments.tsx MoneyFx): a riffle, a flick for each, as they set off. */
  riffle: (n: number) => {
    for (let i = 0; i < Math.min(n, 6); i++) burst(0.03, { type: "bandpass", freq: 2600 + ((i * 530) % 1400), q: 0.9, vol: 0.045, at: i * 0.07 });
  },
  /** A card off the pile. */
  card: () => {
    burst(0.07, { type: "highpass", freq: 2200, vol: 0.06 });
    burst(0.05, { type: "bandpass", freq: 900, q: 1.2, vol: 0.05, at: 0.06 });
  },
  /**
   * A building comes up out of the ground (art.css b-rise, in time with it): the ground gives with a
   * rumble, the house shoots up out of it, lands on its foot with a wooden thunk, and a little chime.
   * A hotel: its floors land one on another, 0.16 s apart, and a fanfare when its sign is up.
   */
  build: (hotel = false) => {
    swell(0.5, { type: "lowpass", freq: 170, sweep: 80, vol: 0.14 });
    burst(0.12, { type: "lowpass", freq: 380, vol: 0.16, at: 0.04 });
    swell(0.32, { type: "bandpass", freq: 380, sweep: 2000, q: 1, vol: 0.06, at: 0.1 });
    const lands = hotel ? [0, 1, 2, 3] : [0];
    for (const i of lands) {
      const at = 0.44 + i * 0.16;
      tone(hotel ? 170 - i * 12 : 150, 0.15, { vol: 0.2, slide: 80, at });
      burst(0.06, { type: "lowpass", freq: 650, vol: 0.13, at });
      burst(0.03, { type: "bandpass", freq: 2200, q: 2.5, vol: 0.05, at: at + 0.06 });
    }
    const done = 0.5 + (lands.length - 1) * 0.16;
    [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, 0.32, { type: "triangle", vol: 0.05, at: done + i * 0.07 }));
    if (hotel) {
      chord([523.3, 659.3, 784], 0.9, { type: "triangle", vol: 0.06, at: done + 0.24 });
      bell(1046.5, { at: done + 0.26, vol: 0.05, dur: 1.2 });
    }
  },
  /** The baggage claim comes up (world3d/carousel.ts, in time with it): its buzzer twice, the belt's motor taking
   * up, and the suitcases coming down on it one after another (`lands`: when each does, s). */
  claim: (lands: readonly number[]) => {
    for (const at of [0, 0.24]) {
      tone(233, 0.17, { type: "square", vol: 0.045, at });
      tone(247, 0.17, { type: "square", vol: 0.03, at });
    }
    swell(1.5, { type: "lowpass", freq: 120, sweep: 260, vol: 0.1, at: 0.1 });
    lands.forEach((at, i) => {
      tone(118 + (i % 4) * 9, 0.11, { vol: 0.1, slide: 62, at });
      burst(0.045, { type: "lowpass", freq: 620, vol: 0.07, at });
    });
  },
  /** A finger on a suitcase: its two latches. */
  latch: () => {
    burst(0.02, { type: "bandpass", freq: 3100, q: 5, vol: 0.13 });
    burst(0.02, { type: "bandpass", freq: 2500, q: 5, vol: 0.11, at: 0.055 });
  },
  /** What was in it comes out: a pop, and its own sound (`kind`: socks, a camera's shutter, a diamond), a step higher for the
   * second one of a kind (`nth`), when one more would do it. */
  found: (kind: number, nth = 1) => {
    const up = nth > 1 ? 1.26 : 1;
    tone(210, 0.1, { vol: 0.1, slide: 420 });
    if (kind === 0) {
      burst(0.09, { type: "bandpass", freq: 760, q: 1.1, vol: 0.07, at: 0.05 });
      bar(523.3 * up, { at: 0.07, vol: 0.055 });
    } else if (kind === 1) {
      burst(0.016, { type: "bandpass", freq: 3600, q: 4, vol: 0.13, at: 0.07 });
      burst(0.03, { type: "bandpass", freq: 1900, q: 3, vol: 0.1, at: 0.12 });
      bar(698.5 * up, { at: 0.13, vol: 0.06 });
      bar(880 * up, { at: 0.19, vol: 0.05 });
    } else {
      [1046.5, 1318.5, 1568].forEach((f, i) => bar(f * up, { at: 0.06 + i * 0.05, vol: 0.05 }));
      bell(2093 * up, { at: 0.2, vol: 0.035, dur: 1 });
    }
  },
  /** Three alike: a note as each takes its place, a wave along the row, and a chord as they burst (`burst`, s). The
   * dearer, the fuller. */
  three: (kind: number, at = 1.45) => {
    [698.5, 880, 1046.5].forEach((f, i) => bar(f, { at: 0.4 + i * 0.09, vol: 0.08 }));
    [1046.5, 1174.7, 1396.9].forEach((f, i) => bar(f, { at: 0.72 + i * 0.1, vol: 0.06 }));
    chord(kind === 2 ? [349.2, 440, 523.3, 698.5, 880] : kind === 1 ? [349.2, 440, 523.3, 698.5] : [349.2, 440, 523.3], 0.5 + 0.35 * kind, { type: "triangle", vol: 0.06, at });
    burst(0.14, { type: "highpass", freq: 3800, vol: 0.06, at });
    bell(1396.9, { at, vol: 0.05, dur: 1.3 });
    if (kind === 2) [1396.9, 1760, 2093, 2793.8].forEach((f, i) => bell(f, { at: at + 0.1 + i * 0.09, vol: 0.03, dur: 1.2 }));
  },
  /** What lay at the lounge, taken: coins pouring out, more of them the more it was, up to a full chord. */
  pot: (amount: number) => {
    const n = Math.min(16, 6 + Math.floor(amount / 80));
    for (let i = 0; i < n; i++) {
      const at = 0.05 + i * 0.062;
      burst(0.02, { type: "bandpass", freq: 3400 + ((i * 617) % 1500), q: 6, vol: 0.06, at });
      bar(LADDER[Math.min(LADDER.length - 1, 3 + Math.floor((i * 9) / n))] * 2, { at, vol: 0.035, dur: 0.16 });
    }
    const end = 0.12 + n * 0.062;
    chord([349.2, 440, 523.3, 698.5], 1, { type: "triangle", vol: 0.06, at: end });
    bell(1396.9, { at: end, vol: 0.05, dur: 1.4 });
  },
  /** A drop (ui/Drop.tsx): the plane from one side to the other, its parachutes opening behind it, and a rising call. */
  dropIn: () => {
    chord([98, 147, 196], 2.1, { vol: 0.1, detune: 9 });
    swell(2.1, { type: "lowpass", freq: 240, sweep: 620, vol: 0.07 });
    [1.15, 1.36, 1.55, 1.72].forEach((at, i) => burst(0.13, { type: "bandpass", freq: 520 + i * 90, sweep: 1500, q: 0.8, vol: 0.085, at }));
    [523.3, 698.5, 880, 1046.5].forEach((f, i) => bar(f, { at: 1.62 + i * 0.11, vol: 0.085 }));
  },
  /** One caught: a pop and a coin, a note higher for each in a run (`quiet`: the big screen's, everybody's together). */
  caught: (n: number, quiet = false) => {
    const f = LADDER[Math.min(LADDER.length - 1, 3 + Math.max(0, n))];
    const k = quiet ? 0.6 : 1;
    if (!quiet) tone(260, 0.07, { vol: 0.1, slide: 640 });
    bar(f, { at: quiet ? 0 : 0.03, vol: 0.085 * k, dur: 0.2 });
    burst(0.02, { type: "bandpass", freq: 4200, q: 6, vol: 0.05 * k, at: 0.05 });
    tone(f * 2, 0.16, { type: "triangle", vol: 0.03 * k, at: 0.06 });
  },
  /** A knock on the big one: on its wood, the lid a little further up each time. */
  knock: (n: number) => {
    burst(0.05, { type: "lowpass", freq: 760, vol: 0.26 });
    tone(150 + n * 26, 0.12, { vol: 0.2, slide: 92 });
    tone(330 + n * 90, 0.18, { type: "triangle", vol: 0.05, slide: 520 + n * 160, at: 0.03 });
  },
  /** …and it bursts: a crash of wood, and coins all the way up. */
  jackpot: () => {
    burst(0.16, { type: "lowpass", freq: 1100, vol: 0.28 });
    burst(0.22, { type: "highpass", freq: 3200, vol: 0.07, at: 0.02 });
    LADDER.slice(4).forEach((f, i) => bar(f, { at: 0.06 + i * 0.045, vol: 0.06, dur: 0.18 }));
    chord([349.2, 523.3, 698.5, 880], 0.9, { type: "triangle", vol: 0.07, at: 0.3 });
    bell(1396.9, { at: 0.48, vol: 0.05, dur: 1.2 });
  },
  /** Somebody who was keeping quiet couldn't: a breath in, held, and a small sneeze (Seoul). */
  sneeze: () => {
    swell(0.34, { type: "bandpass", freq: 700, sweep: 1900, q: 1.4, vol: 0.07 });
    tone(420, 0.16, { type: "triangle", vol: 0.05, slide: 620, at: 0.12 });
    burst(0.05, { type: "highpass", freq: 2600, vol: 0.2, at: 0.46 });
    burst(0.16, { type: "bandpass", freq: 1500, q: 0.8, vol: 0.16, at: 0.48 });
    tone(540, 0.18, { type: "triangle", vol: 0.1, slide: 250, at: 0.47 });
  },
  /** A pair of dice earned (我的护照): the two rattle in the cup and are thrown, and a bright run up over a held chord. */
  earned: () => {
    [0, 0.07, 0.13, 0.22].forEach((at, i) => burst(0.04, { at, freq: 1800 + i * 260, q: 4, vol: 0.1 }));
    [0.5, 0.7, 0.8].forEach((at) => burst(0.04, { type: "bandpass", at, freq: 1500, q: 2, vol: 0.14 }));
    LADDER.slice(2, 8).forEach((f, i) => bar(f, { at: 0.52 + i * 0.055, vol: 0.055, dur: 0.2 }));
    chord([349.2, 440, 523.3, 698.5], 1.3, { type: "triangle", vol: 0.065, at: 0.86 });
    [1396.9, 1760, 2093].forEach((f, i) => bell(f, { at: 0.9 + i * 0.09, vol: 0.035, dur: 1.3 }));
  },
  /** All of it down: a roll as the columns come up, then who had the most (`won`: it's this phone's). */
  dropOut: (any: boolean, won: boolean, at: number) => {
    for (let i = 0; i < 9; i++) burst(0.03, { type: "bandpass", freq: 900, q: 1.2, vol: 0.05 + i * 0.008, at: (i * at) / 10 });
    if (!any) return tone(330, 0.5, { type: "triangle", vol: 0.06, slide: 196, at });
    if (won) {
      chord([349.2, 440, 523.3, 698.5, 880], 1.1, { type: "triangle", vol: 0.08, at });
      [1046.5, 1396.9, 1760].forEach((f, i) => bell(f, { at: at + 0.05 + i * 0.1, vol: 0.045, dur: 1.2 }));
    } else {
      chord([349.2, 440, 523.3], 0.8, { type: "triangle", vol: 0.055, at });
      bell(1046.5, { at: at + 0.06, vol: 0.035, dur: 0.9 });
    }
  },
  /** A building sold back: a creak, and it sinks back into the ground with a falling thud. */
  sink: () => {
    tone(330, 0.5, { type: "triangle", vol: 0.05, slide: 165 });
    swell(0.6, { type: "lowpass", freq: 260, sweep: 90, vol: 0.12, at: 0.08 });
    tone(110, 0.2, { vol: 0.14, slide: 60, at: 0.55 });
  },
  /** A city mortgaged: its chip turned face down, a card flipped onto the table. */
  flip: () => {
    burst(0.05, { type: "highpass", freq: 3000, vol: 0.05 });
    burst(0.08, { type: "bandpass", freq: 1100, q: 1.3, vol: 0.07, at: 0.3 });
    tone(220, 0.1, { vol: 0.08, at: 0.34, slide: 160 });
  },
  /** Doubles: the dice knock together, and a quick run up to a bright ring. */
  doubles: () => {
    burst(0.03, { type: "bandpass", freq: 2900, q: 3, vol: 0.12 });
    [784, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, 0.16, { type: "triangle", vol: 0.065, at: 0.06 + i * 0.06 }));
    bell(2093, { at: 0.3, vol: 0.04, dur: 0.7 });
  },
  /** Speeding: a police car's two notes, three times, not loud. */
  siren: () => {
    for (let k = 0; k < 3; k++) {
      tone(940, 0.26, { type: "triangle", vol: 0.05, at: k * 0.52, slide: 720 });
      tone(720, 0.26, { type: "triangle", vol: 0.05, at: k * 0.52 + 0.26, slide: 940 });
    }
  },
  /**
   * A full set: a short brass call, three notes up to a held chord with a bell on top (`mine`: this
   * phone's team; another team's is the same call, quieter).
   */
  set: (mine = true) => {
    const v = mine ? 1 : 0.55;
    [392, 523.3, 659.3].forEach((f, i) => tone(f, 0.14, { type: "sawtooth", vol: 0.035 * v, at: i * 0.11 }));
    chord([523.3, 659.3, 784, 1046.5], 0.95, { type: "triangle", vol: 0.055 * v, at: 0.34 });
    bell(1568, { at: 0.36, vol: 0.045 * v, dur: 1.1 });
  },
  /**
   * Rent paid on a city (the big screen, as its buildings bounce): the till, a bright ring over a
   * coin's chink. A big one rings twice, a fifth higher, over a deeper drawer.
   */
  rent: (big = false) => {
    burst(0.04, { type: "bandpass", freq: 3200, q: 4, vol: 0.08 });
    bell(1318.5, { at: 0.03, vol: 0.05, dur: 0.9 });
    if (!big) return;
    burst(0.12, { type: "lowpass", freq: 420, vol: 0.12, at: 0.02 });
    bell(1975.5, { at: 0.2, vol: 0.05, dur: 1.2 });
    [1568, 2093].forEach((f, i) => tone(f, 0.18, { type: "triangle", vol: 0.03, at: 0.34 + i * 0.08 }));
  },
  /** A deal done (a trade): two hands clap together and two notes go up, as the chips turn over. */
  deal: () => {
    burst(0.05, { type: "bandpass", freq: 1500, q: 1.1, vol: 0.14 });
    burst(0.05, { type: "bandpass", freq: 1100, q: 1.1, vol: 0.12, at: 0.13 });
    tone(784, 0.2, { type: "triangle", vol: 0.06, at: 0.22 });
    tone(1174.7, 0.42, { type: "triangle", vol: 0.06, at: 0.32 });
    bell(2349.3, { at: 0.34, vol: 0.025, dur: 0.8 });
  },
  /** A team gone broke: its token falls over to four notes sliding down, quietly. */
  broke: () => {
    [392, 370, 349.2, 311.1].forEach((f, i) => tone(f, i === 3 ? 0.9 : 0.26, { type: "triangle", vol: 0.06, at: i * 0.26, slide: i === 3 ? 262 : f * 0.98 }));
    burst(0.12, { type: "lowpass", freq: 300, vol: 0.12, at: 1.0 });
  },
  /** Sent to Immigration: the gate comes down. */
  jail: () => {
    burst(0.08, { type: "bandpass", freq: 700, q: 2, vol: 0.2 });
    tone(196, 0.5, { type: "square", vol: 0.04, at: 0.02 });
    tone(147, 0.7, { type: "square", vol: 0.04, at: 0.22 });
  },
};
