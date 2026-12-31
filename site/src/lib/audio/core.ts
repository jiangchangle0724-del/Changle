/**
 * The audio engine: one AudioContext, a master chain (compressor, limiter, short room reverb),
 * a music bus, and the basic voices. The other instruments load with games and music (engine.ts).
 *
 * Phones only start audio inside a real gesture. Touch `pointerdown` does not count as one,
 * so the unlock listens to touchend / pointerup / click / keydown and stays armed until the
 * context is actually running (and re-arms after iOS interrupts it). On iPhone the page asks
 * for the "playback" audio session so the ring/silent switch does not mute the party.
 *
 * While the page is hidden (another app, the lock screen) the context is stopped on purpose: an
 * iPhone that keeps one playing in the background can hand it back silent for good, still saying
 * "running" (WebKit bugs 276687, 263627, 281955). Coming back, it starts again and its clock is
 * checked; one that a tap still can't bring back is replaced by a new context at the next tap.
 *
 * And an iPhone can lose the sound with the page in front all along, after a notification or another
 * tab made one of its own (WebKit bugs 283419, 276687): still "running", and nothing tells the page.
 * Stopped and started it is back, so that is done whenever nobody would hear it: as a game opens, when
 * the window has the focus again, and before the first sound after a while of silence (`refreshAudio`).
 *
 * An iPhone gives its sound to one of two pages at a time, a page inside this one too: while YouTube's
 * player has it (打碟's big screen), ours isn't started at all, or its song would stop (`lendSound`).
 *
 * And at a table with a big screen a phone makes no sound at all: the big screen has it (`hush`). Everything
 * the site plays asks here first, one way or the other (tests/one-sound.test.ts looks for what doesn't).
 */

export type Bus = { c: AudioContext; out: GainNode; verb: GainNode; music: GainNode; dry: GainNode };

let A: Bus | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;

/* ---------------- unlock ---------------- */

const isIOS = () =>
  typeof navigator !== "undefined" && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** what our sound is to an iPhone (soundAs) */
let as = "playback";

function askForPlaybackSession() {
  try {
    const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (s) {
      if (s.type !== as) s.type = as;
      return true;
    }
  } catch {
    /* older engines */
  }
  return false;
}

let keepAlive: HTMLAudioElement | null = null;
function silentWav() {
  const n = 800;
  const rate = 8000;
  const bytes = new Uint8Array(44 + n);
  const v = new DataView(bytes.buffer);
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i);
  };
  w(0, "RIFF");
  v.setUint32(4, 36 + n, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  w(36, "data");
  v.setUint32(40, n, true);
  bytes.fill(128, 44);
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return "data:audio/wav;base64," + btoa(s);
}

/** Older iPhones (no audioSession API): a silent looping <audio> moves the page into the playback category. */
function startKeepAlive() {
  if (!isIOS() || askForPlaybackSession()) return;
  try {
    if (!keepAlive) {
      keepAlive = document.createElement("audio");
      keepAlive.setAttribute("x-webkit-airplay", "deny");
      keepAlive.setAttribute("playsinline", "");
      keepAlive.preload = "auto";
      keepAlive.loop = true;
      keepAlive.src = silentWav();
    }
    void keepAlive.play().catch(() => {});
  } catch {
    /* fine */
  }
}

const GESTURES = ["touchend", "pointerup", "click", "keydown"] as const;
let armed = false;
/** another page's player inside this one has the phone's sound (`lendSound`): ours keeps quiet */
let lent = false;
/** the table's big screen has the sound (`hush`): this device keeps quiet; and what it says to its owner alone all the same (`ownEar`) */
let hushed = false;
let ears = 0;
/** ...and how many of those let everything through (`ownEar(true)`) */
let aloud = 0;
/** nothing here may sound at all */
const shut = () => hushed && !ears;

/** Who wants to know when sound can or can't play (the "tap for sound" line, the TV's gate). */
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((f) => f());
export function onAudioState(f: () => void) {
  watchers.add(f);
  return () => {
    watchers.delete(f);
  };
}

/**
 * The finger scrolls: its lifting starts no sound on a phone, that takes a tap. Tried all the same, the sound was made and
 * stood still, so "no sound yet" dropped in over a shelf somebody had only swiped along, and pushed it down.
 */
let swiping = false;

function onGesture(e?: Event) {
  if (!enabled || lent || shut() || (swiping && e?.type === "touchend")) return;
  askForPlaybackSession();
  startKeepAlive();
  // the last tap couldn't bring this context back: a new one, made inside this tap so it may start
  // (not more than once in a few seconds, should a new one not play either)
  if (stale && Date.now() - rebuiltAt > 5000) rebuild();
  const b = bus(true);
  if (!b) return;
  try {
    // a one-sample buffer played inside the gesture wakes Safari's output
    const src = b.c.createBufferSource();
    src.buffer = b.c.createBuffer(1, 1, b.c.sampleRate);
    src.connect(b.c.destination);
    src.start(0);
  } catch {
    /* fine */
  }
  void settle(b.c.resume()).then(() =>
    ticking(b.c, (ok) => {
      if (A !== b) return;
      if (ok) {
        stale = false;
        disarm();
      } else stale = true; // still armed: the next tap replaces it
      tell();
    }),
  );
}

function arm() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  GESTURES.forEach((e) => window.addEventListener(e, onGesture, { capture: true, passive: true }));
}

function disarm() {
  if (!armed) return;
  armed = false;
  GESTURES.forEach((e) => window.removeEventListener(e, onGesture, { capture: true }));
}

/** A promise an iPhone may never settle (WebKit bug 281566): give it a moment, then go on. */
function settle(p: Promise<void>, ms = 1500) {
  return Promise.race([p.catch(() => {}), new Promise<void>((ok) => window.setTimeout(ok, ms))]);
}

/** how many stops and starts of our own are under way: meanwhile the sound isn't lost, however it looks */
let restarting = 0;
/** Stop it and start it again. Settles when it runs, or after a moment. */
function restart(c: AudioContext) {
  restarting++;
  const back = c.suspend().then(() => c.resume());
  void settle(back).then(() => {
    restarting--;
    tell();
  });
  return back;
}

/** Whether the context plays: running, with a clock that moves (an iPhone can say running and stand still). */
function ticking(c: AudioContext, then: (ok: boolean) => void, looks = 5) {
  const t0 = c.currentTime;
  window.setTimeout(() => {
    const ok = c.state === "running" && c.currentTime > t0;
    // (we're just starting it again, as every game does when it opens: that says nothing yet. It was taken for lost, and
    // on an iPhone "no sound yet" stood over the game from the tap that opened it to the next one)
    if (!ok && restarting && looks > 1) ticking(c, then, looks - 1);
    else then(ok);
  }, 400);
}

/** a tap tried and the context still doesn't play: the next tap makes a new one */
let stale = false;
let rebuiltAt = 0;
const resets = new Set<() => void>();

/** Hear when the context is replaced, to start again on the new one (the lounge music does). */
export function onAudioReset(f: () => void) {
  resets.add(f);
  return () => {
    resets.delete(f);
  };
}

function rebuild() {
  const old = A;
  A = null;
  stale = false;
  rebuiltAt = Date.now();
  noiseBuf = null;
  if (old) {
    old.c.onstatechange = null;
    void settle(old.c.close());
  }
  resets.forEach((f) => f());
  tell();
}

/** The page went away: stop the sound ourselves, so it can come back (see the top of this file). */
function park() {
  if (keepAlive) keepAlive.pause();
  if (A && A.c.state === "running") void settle(A.c.suspend());
}

/**
 * Stop the sound and start it again (an iPhone only: see the top of this file). Settles when it runs, or after
 * `ms`. For a moment when nothing plays, or when somebody says there is no sound: a game's next round, say.
 */
export const refreshAudio = (ms?: number) => (isIOS() && as !== "play-and-record" ? kickAudio(ms) : Promise.resolve());
/**
 * The same on whatever it is, before a dance game's first beat. Always this way and never by the context itself: while it
 * is stopped the sound isn't lost (`restarting`). The big screen took it for that, asked for its click again, started the
 * round over with the sound back, stopped it once more, and so on: 木头人蹦迪's music never came out of a TV (2026-12-30).
 */
export function kickAudio(ms = 400): Promise<void> {
  if (lent || shut() || !A || A.c.state !== "running" || document.visibilityState === "hidden") return Promise.resolve();
  return settle(restart(A.c), ms);
}

/** when a sound was last asked for, and an ear at the speaker: whether anything is to be heard right now */
let askedAt = 0;
let ear: AnalyserNode | null = null;
function silent() {
  const now = new Float32Array(256);
  ear?.getFloatTimeDomainData(now);
  return now.every((x) => Math.abs(x) < 1e-4);
}

/**
 * `refreshAudio`, if nothing is to be heard right now (no music, nobody's last word). A game with a sound every few
 * seconds never has the 20 quiet ones after which `bus` does it: between two turns, or before a line that mustn't be lost.
 */
export const refreshIfQuiet = (ms?: number): Promise<void> => (A && silent() ? refreshAudio(ms) : Promise.resolve());

let installed = false;
let wakeAt = 0;

/**
 * Coming back from another app: phones hand the speaker to whatever took it (WeChat, a call,
 * the music app) and the context is either stopped ("suspended", or "interrupted" on iPhone)
 * or, worse, still says "running" while producing silence. A stop-and-start cycle fixes both,
 * and the next tap tries again in case the browser only allows it inside a gesture.
 */
function wake() {
  const now = Date.now();
  if (now - wakeAt < 300) return;
  wakeAt = now;
  if (lent || shut()) return;
  askForPlaybackSession();
  if (!A || !enabled) return;
  const c = A.c;
  const state = c.state as string;
  if (state === "closed") return;
  // a tap finishes the job if this can't (an iPhone may want one)
  arm();
  startKeepAlive();
  const back = state === "running" ? settle(c.suspend()).then(() => settle(c.resume())) : settle(c.resume());
  void back.then(() =>
    ticking(c, (ok) => {
      if (ok && A?.c === c) {
        stale = false;
        disarm();
      }
      tell();
    }),
  );
}

/** Call once at startup. */
export function initAudio() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  askForPlaybackSession();
  // (a browser that takes a touch for a scroll takes it from the page: pointercancel, and then only its touchend)
  window.addEventListener("pointerdown", () => (swiping = false), { capture: true, passive: true });
  window.addEventListener("pointercancel", () => (swiping = true), { capture: true, passive: true });
  arm();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") wake();
    else park();
  });
  window.addEventListener("pagehide", park);
  window.addEventListener("pageshow", (e) => {
    if ((e as PageTransitionEvent).persisted) wake();
  });
  // (back from the Control Center or a banner pulled down: the page was never hidden)
  window.addEventListener("focus", () => isIOS() && document.visibilityState === "visible" && wake());
}

/**
 * Say so before a microphone opens, and when it has closed: an iPhone whose page asked for "playback"
 * won't open one, and cuts off one that is open if it is asked for "playback" then (WebKit bug 236219).
 */
export const setRecording = (on: boolean) => soundAs(on ? "play-and-record" : "playback");

/**
 * "playback" has the phone to itself and is heard past the silent switch, and the first sound of it stops whatever
 * music app was on. "ambient" lets that music go on under ours: a game whose songs come from the players' own app.
 */
export function soundAs(type: "playback" | "ambient" | "play-and-record") {
  as = type;
  askForPlaybackSession();
}

/** Call from inside a tap when the person turns sound on, or to be sure audio is awake. */
export function unlockAudio() {
  onGesture();
}

/**
 * Somebody says there is no sound, though all looks well from here: a new context, made inside their tap. (An iPhone that plays into
 * nothing says it runs: see the top of this file. This is what 「没声音？」 does.)
 */
export function renewAudio() {
  if (!enabled || lent) return;
  rebuild();
  arm();
  onGesture();
}

/**
 * On an iPhone or iPad: the sound is YouTube's player's from now on (打碟 on the phone that is the TV), ours stays
 * stopped till it's given back. Steve on Dec 24, his iPhone on the TV: "为什么放一会会自动停下来": a tap on the
 * page, the window's focus coming back, or the little sound of someone sitting down started ours again, the
 * phone took the sound from the song, and the song stopped. Elsewhere both play, and nothing changes.
 */
export function lendSound(on: boolean) {
  if (lent === on || (on && !isIOS())) return;
  lent = on;
  if (on) {
    disarm();
    park();
  } else if (document.visibilityState === "visible") wake();
  tell();
}

/** ...and it is, just now: a page in here that wants to sound needs a tap of its own. */
export const soundLent = () => lent;

/** The sound may be heard again after all: at once where the page is allowed to, else with the next tap. */
function resound() {
  arm();
  wakeAt = 0;
  if (document.visibilityState === "visible") wake();
}
function silence() {
  disarm();
  park();
}

/**
 * One table, one loudspeaker (Steve, 2026-12-26: 「联机大屏模式下，只应该大屏有声音」): with a big screen at the table the
 * phones make no sound, whatever plays in the game they show. Ten of them answering it from ten places were noise,
 * each a little late. Nothing starts, nothing is asked for ("tap for sound"), and it all comes back once the big screen
 * is gone. Who is quiet when: online/oneSound.ts. (A phone's own switch, `setEnabled`, stays as its owner left it.)
 */
export function hush(on: boolean) {
  if (hushed === on) return;
  hushed = on;
  if (!on) resound();
  else if (!ears) silence();
  tell();
}

/**
 * What a phone says to its owner and nobody else while the big screen has the sound, where they can't see it: 林波舞's
 * coach from their chest, 顶住了's glass from their forehead. The sound may be awake for as long as it's wanted (from
 * before the tap it is to start in: an iPhone wants one), and only what asks for it by name (`bus(true)`) is heard.
 * `everything`: all it plays is, for a game somebody has put on this phone because nobody can see the big screen, and
 * that is nothing without its music (真心话大冒险's 木头人). Gives back the way to end it.
 */
export function ownEar(everything = false): () => void {
  if (everything) aloud++;
  if (!ears++ && hushed) resound();
  if (everything) tell();
  let over = false;
  return () => {
    if (over) return;
    over = true;
    if (everything) aloud--;
    if (!--ears && hushed) silence();
    if (everything) tell();
  };
}
/** The sound is the big screen's: not for this device to make. (`onAudioState` tells when that changes.) */
export const isHushed = () => hushed && !aloud;

export function audioRunning() {
  return !!A && A.c.state === "running";
}

/**
 * Sound is on and something wanted to play, but the browser won't let it until someone taps: a
 * page that just opened, a phone back from its lock screen or another app (Steve 2026-11-23: a
 * game started silent until a tap). Any tap brings it back (the gestures armed above).
 */
export function soundBlocked() {
  return enabled && !lent && !shut() && !!A && ((A.c.state !== "running" && !restarting) || stale);
}

/**
 * Start the sound without a tap, where the browser allows it: Safari with auto-play allowed for
 * the site, Chrome once the site is a regular. Elsewhere it waits for a tap as before.
 */
export function tryAudio() {
  const b = bus(true);
  if (!b) return;
  ticking(b.c, (ok) => {
    if (ok && A === b) {
      stale = false;
      disarm();
    }
    tell();
  });
}

export function setEnabled(on: boolean) {
  enabled = on;
  tell();
  if (!A) return;
  if (!on) {
    if (A.c.state === "running") void settle(A.c.suspend());
  } else if (A.c.state !== "running" && !lent && !shut()) {
    void settle(A.c.resume());
    arm();
  }
}

export function isEnabled() {
  return enabled;
}

/* ---------------- the bus ---------------- */

export function impulse(c: BaseAudioContext, seconds: number, decay: number) {
  const rate = c.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = c.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const tt = i / len;
      const early = i < rate * 0.025 && Math.random() < 0.025 ? 1.5 : 1;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - tt, decay) * early;
    }
  }
  return buf;
}

/** The way in for every sound the site makes; null: none now. `own`: for this phone's owner alone, whatever the big screen plays (`ownEar`). */
export function bus(own = false): Bus | null {
  if (!enabled || lent || (isHushed() && !(own && ears)) || typeof window === "undefined") return null;
  try {
    if (!A) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      let c: AudioContext;
      try {
        c = new AC({ latencyHint: "interactive" });
      } catch {
        c = new AC();
      }
      // master: mix -> glue compressor -> makeup -> brickwall-ish limiter -> speakers
      const glue = c.createDynamicsCompressor();
      glue.threshold.value = -18;
      glue.knee.value = 12;
      glue.ratio.value = 3.5;
      glue.attack.value = 0.004;
      glue.release.value = 0.18;
      const makeup = c.createGain();
      makeup.gain.value = 1.3;
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -2;
      limit.knee.value = 0;
      limit.ratio.value = 20;
      limit.attack.value = 0.001;
      limit.release.value = 0.06;
      const out = c.createGain();
      out.gain.value = 1;
      out.connect(glue).connect(makeup).connect(limit).connect(c.destination);
      askedAt = Date.now();
      ear = c.createAnalyser();
      ear.fftSize = 256;
      limit.connect(ear);
      const dry = c.createGain();
      dry.gain.value = 1;
      dry.connect(out);
      const conv = c.createConvolver();
      conv.buffer = impulse(c, 1.5, 3);
      const verb = c.createGain();
      verb.gain.value = 0.28;
      verb.connect(conv).connect(out);
      const music = c.createGain();
      music.gain.value = 0.8;
      music.connect(out);
      c.onstatechange = () => {
        if (c.state !== "running" && !lent && !shut()) arm();
        tell();
      };
      A = { c, out, verb, music, dry };
    }
    // (a sound asked for while the page is hidden waits: the context stays stopped until it's back)
    if (A.c.state !== "running" && A.c.state !== "closed" && document.visibilityState !== "hidden") {
      void settle(A.c.resume());
      tell();
    }
    const now = Date.now();
    if (now - askedAt > 20_000 && silent()) void refreshAudio();
    askedAt = now;
    return A;
  } catch {
    return null;
  }
}

export function noise(c: AudioContext) {
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    const len = c.sampleRate * 2;
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/* ---------------- building blocks ---------------- */

/** A gain stage feeding a destination dry and the reverb wet. */
export function voice(b: Bus, wet: number, dest?: AudioNode) {
  const g = b.c.createGain();
  g.connect(dest ?? b.dry);
  if (wet > 0) {
    const w = b.c.createGain();
    w.gain.value = wet;
    g.connect(w).connect(b.verb);
  }
  return g;
}

/** Percussive envelope: fast attack, exponential fall. */
export function perc(p: AudioParam, t0: number, peak: number, attack: number, decay: number) {
  p.setValueAtTime(0, t0);
  p.linearRampToValueAtTime(peak, t0 + attack);
  p.setTargetAtTime(0, t0 + attack, Math.max(0.004, decay / 4));
}

/** `at` is seconds from now, or an absolute audio-clock time when `abs` is true. */
export type When = { at?: number; abs?: boolean; dest?: AudioNode };
export const t0Of = (b: Bus, o: When) => (o.abs ? Math.max(b.c.currentTime, o.at ?? 0) : b.c.currentTime + (o.at ?? 0));

export type ToneOpt = When & { f: number; f2?: number; glide?: number; type?: OscillatorType; peak?: number; attack?: number; decay?: number; wet?: number; detune?: number };
export function tone(b: Bus, o: ToneOpt) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const decay = o.decay ?? 0.2;
  const osc = c.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.f, t0);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.glide ?? decay));
  if (o.detune) osc.detune.value = o.detune;
  const amp = c.createGain();
  perc(amp.gain, t0, o.peak ?? 0.2, o.attack ?? 0.003, decay);
  osc.connect(amp).connect(voice(b, o.wet ?? 0.25, o.dest));
  osc.start(t0);
  osc.stop(t0 + (o.attack ?? 0.003) + decay * 1.4 + 0.05);
}

export type NoiseOpt = When & { dur: number; peak?: number; attack?: number; type?: BiquadFilterType; f?: number; f2?: number; q?: number; hp?: number; wet?: number; decay?: number };
export function burst(b: Bus, o: NoiseOpt) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const filt = c.createBiquadFilter();
  filt.type = o.type ?? "bandpass";
  filt.frequency.setValueAtTime(o.f ?? 2000, t0);
  if (o.f2) filt.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
  filt.Q.value = o.q ?? 1;
  let head: AudioNode = filt;
  if (o.hp) {
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = o.hp;
    filt.connect(hp);
    head = hp;
  }
  const amp = c.createGain();
  // a new gain starts at 1: begin silent rather than count on the automation at t0 to land first
  // (the 戏精 chat heard a click there, docs/briefs/drama.md; Chrome measured here showed none, 11-11)
  amp.gain.value = 0;
  const attack = o.attack ?? 0.002;
  if (o.decay !== undefined) perc(amp.gain, t0, o.peak ?? 0.2, attack, o.decay);
  else {
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(o.peak ?? 0.2, t0 + attack);
    amp.gain.setValueAtTime(o.peak ?? 0.2, t0 + Math.max(attack, o.dur * 0.6));
    amp.gain.linearRampToValueAtTime(0, t0 + o.dur);
  }
  src.connect(filt);
  head.connect(amp).connect(voice(b, o.wet ?? 0.2, o.dest));
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + o.dur + (o.decay ?? 0) * 1.4 + 0.05);
}

/** A struck body: a few inharmonic partials, each with its own decay. */
export function strike(b: Bus, base: number, ratios: number[], amps: number[], decays: number[], o: When & { peak?: number; wet?: number; glide?: number } = {}) {
  ratios.forEach((r, i) => {
    const f = base * r;
    tone(b, {
      f,
      f2: o.glide ? f * o.glide : undefined,
      glide: o.glide ? decays[i] ?? 1 : undefined,
      at: o.at,
      abs: o.abs,
      dest: o.dest,
      peak: (o.peak ?? 0.2) * (amps[i] ?? 0.3),
      attack: 0.002,
      decay: decays[i] ?? 0.3,
      wet: o.wet ?? 0.35,
    });
  });
}

/* ---------------- pitched instruments ---------------- */

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export type NoteOpt = When & { f: number; dur?: number; peak?: number; wet?: number };

/** Two-operator FM: the electric piano, marimba, music box and bell all come from here. */
export function fmNote(b: Bus, o: NoteOpt, ratio: number, index: number, indexDecay: number, ampDecay: number, extra?: { ratio: number; index: number; decay: number }) {
  const { c } = b;
  const t0 = t0Of(b, o);
  const dur = o.dur ?? ampDecay;
  const end = t0 + Math.min(dur + 0.25, ampDecay * 1.6) + 0.05;
  const car = c.createOscillator();
  car.frequency.value = o.f;
  const mod = c.createOscillator();
  mod.frequency.value = o.f * ratio;
  const depth = c.createGain();
  depth.gain.setValueAtTime(o.f * ratio * index, t0);
  depth.gain.setTargetAtTime(o.f * ratio * index * 0.12, t0, indexDecay / 3);
  mod.connect(depth).connect(car.frequency);
  if (extra) {
    const m2 = c.createOscillator();
    m2.frequency.value = o.f * extra.ratio;
    const d2 = c.createGain();
    d2.gain.setValueAtTime(o.f * extra.ratio * extra.index, t0);
    d2.gain.setTargetAtTime(0, t0, extra.decay / 3);
    m2.connect(d2).connect(car.frequency);
    m2.start(t0);
    m2.stop(end);
  }
  const amp = c.createGain();
  const peak = o.peak ?? 0.2;
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.004);
  amp.gain.setTargetAtTime(0, t0 + 0.004, ampDecay / 4);
  if (o.dur !== undefined) amp.gain.setTargetAtTime(0, t0 + o.dur, 0.05);
  car.connect(amp).connect(voice(b, o.wet ?? 0.3, o.dest));
  car.start(t0);
  mod.start(t0);
  car.stop(end);
  mod.stop(end);
}

export function marimba(b: Bus, o: NoteOpt) {
  return fmNote(b, { peak: 0.2, ...o }, 4, 1.6, 0.06, o.f > 900 ? 0.32 : 0.5);
}

export function bell(b: Bus, o: NoteOpt) {
  return fmNote(b, { peak: 0.12, wet: 0.45, ...o }, 3.5, 2.2, 1.2, 2.2);
}
