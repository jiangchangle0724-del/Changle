// Sounds, made in the page (no sound files): a punch's whoosh, a cartoon bonk when it lands, a body
// hitting the floor, the ferry horn, the seawall's bike (its bell, and its crash into someone), the
// busker's riff, the transit hall's lights going out, the opera gong, the theatre's follow spot and
// its drill (the
// stage's count and the crowd's punches), the night market's firecrackers and fireworks, a bite at a
// stall and a feast, the other ways to play (a hot dumpling's fuse and its boom, the crown and its glint, the
// big dumpling's knocks), the last seconds' ticks, a whistle to start and a little fanfare at the end; on the big
// screen (and in practice) a light loop for the place. Phones only allow sound after a tap, so the
// first tap unlocks it. The menu's two switches turn the sounds off (hc.sound) and the music
// (hc.music), and the game plays the same without. With a big screen in the room the phones make no
// sound at all (setElsewhere).
import { BLACKOUT_MS, DRILL_BEAT_MS, DRILL_GO_MS, SPOT_MS, type ArenaId } from "../engine";
import { art } from "./base";
import { FIREWORK_RISE_MS, FIREWORK_SHOTS } from "./fireworks";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let on = readFlag("hc.sound");
let music = readFlag("hc.music");
/** how loud everything is, the music under it, and the announcer over it (his lines are recorded near full level) */
const MASTER_LEVEL = 1.4;
const MUSIC_LEVEL = 0.16;
const VOICE_LEVEL = 0.66;

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) !== "0";
  } catch {
    return true;
  }
}

function keepFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // private mode: forgotten next time
  }
}

export const soundOn = () => on;
export const musicOn = () => music;

/** The room has a big screen, and the sound is there: this phone makes none, whatever its own switches say. */
let elsewhere = false;
/**
 * One room, one loudspeaker (Steve, 2026-12-26: 「联机大屏模式下，只应该大屏有声音」): ten phones answering the big screen from ten
 * places were noise. Until then a phone played its own things beside it, and everything beside one that couldn't be heard.
 */
export function setElsewhere(value: boolean): void {
  if (elsewhere === value) return;
  elsewhere = value;
  if (!ctx) return;
  if (value) void ctx.suspend().catch(() => undefined);
  else unlockAudio();
}

/** Whether this screen can be heard now: its sound on, and unlocked by a touch, a click or a key. */
export const audible = () => on && ctx?.state === "running";
const audibleWatchers = new Set<(heard: boolean) => void>();
let lastAudible = false;
function tellAudible(): void {
  const heard = audible();
  if (heard === lastAudible) return;
  lastAudible = heard;
  for (const watcher of audibleWatchers) watcher(heard);
}
/**
 * Told now, and each time it changes, whether this screen can be heard (a big screen passes it on to
 * the room: the phones speak for a big screen that can't). Returns how to stop.
 */
export function watchAudible(watcher: (heard: boolean) => void): () => void {
  audibleWatchers.add(watcher);
  watcher(audible());
  return () => void audibleWatchers.delete(watcher);
}

export function setSound(value: boolean): void {
  on = value;
  keepFlag("hc.sound", value);
  if (master && ctx) master.gain.setTargetAtTime(value ? MASTER_LEVEL : 0, ctx.currentTime, 0.03);
  if (value) unlockAudio();
  tellAudible();
}

export function setMusic(value: boolean): void {
  music = value;
  keepFlag("hc.music", value);
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(value ? MUSIC_LEVEL : 0, ctx.currentTime, 0.05);
  if (value) unlockAudio();
}

export function unlockAudio(): void {
  try {
    if (ctx) {
      // (the big screen has the sound: this phone's waits)
      if (elsewhere) return;
      // (not only "suspended": an iPhone leaves the sound "interrupted" after a call, the lock screen
      // or a moment in another app, and only a touch brings it back)
      if (ctx.state !== "running" && ctx.state !== "closed") void ctx.resume().catch(() => undefined);
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    ctx.addEventListener("statechange", tellAudible);
    master = ctx.createGain();
    master.gain.value = on ? MASTER_LEVEL : 0;
    // (a limiter last: several big sounds at once stay loud and clean instead of crackling)
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    master.connect(limiter).connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = music ? MUSIC_LEVEL : 0;
    musicBus.connect(master);
    // (a silent blip: iOS only opens the speaker for a sound started inside the tap)
    const blip = ctx.createBufferSource();
    blip.buffer = ctx.createBuffer(1, 1, 22050);
    blip.connect(ctx.destination);
    blip.start(0);
    // (this tap counts for when the big screen has gone: until then not a sound from here)
    if (elsewhere) void ctx.suspend().catch(() => undefined);
    tellAudible();
    // (the announcer's lines, asked for before the sound could play: they load now)
    if (voicesAsked) loadVoices();
  } catch {
    ctx = null;
  }
}

let installed = false;
export function installAudioUnlock(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  for (const name of ["pointerdown", "touchend", "keydown"]) document.addEventListener(name, unlockAudio, { passive: true });
  // back on this page from another app or the lock screen: the sound comes back where the browser
  // lets it without a touch (where it doesn't, the next touch does it, above)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ctx) unlockAudio();
  });
}

/** the audio clock, when sound may play now */
function now(): number | null {
  if (!on || elsewhere || !ctx || !master || ctx.state !== "running") return null;
  return ctx.currentTime;
}

/**
 * The announcer's lines (art/voice/*.mp3, English for every screen: made with Kokoro TTS and given a
 * stinger by tools/voice/make.py). Each file is the whole call, its stinger in it. Fetched and decoded
 * once the sound has been unlocked (a round's start asks), about 525 KB for the seventeen.
 */
export type VoiceLine =
  | "first"
  | "kill"
  | "double"
  | "triple"
  | "quadra"
  | "penta"
  | "spree"
  | "rampage"
  | "unstoppable"
  | "godlike"
  | "legendary"
  | "shutdown"
  | "final"
  | "qualified"
  | "eliminated"
  | "champion"
  | "overtime";
const VOICE_LINES: readonly VoiceLine[] = [
  "first",
  "kill",
  "double",
  "triple",
  "quadra",
  "penta",
  "spree",
  "rampage",
  "unstoppable",
  "godlike",
  "legendary",
  "shutdown",
  "final",
  "qualified",
  "eliminated",
  "champion",
  "overtime"
];
const voices = new Map<VoiceLine, AudioBuffer>();
/** the lines being fetched now, and when one last failed (it is asked for again, a little later) */
const voicesComing = new Set<VoiceLine>();
let voiceFailedAt = 0;
const VOICE_RETRY_MS = 4_000;
let speaking: AudioBufferSourceNode | null = null;

/** where the lines are, once anyone has asked for them (they load as soon as the sound is unlocked) */
let voicesAsked = false;

/**
 * Fetch the lines not here yet (asked when a room opens, so they are there before the first tag, and
 * again with every call: a line whose fetch failed, on a train or a weak Wi-Fi, comes the next time
 * instead of never). Before the sound is unlocked nothing can be decoded: they load at the first touch.
 */
export function loadVoices(): void {
  voicesAsked = true;
  if (!ctx || typeof fetch === "undefined" || voices.size === VOICE_LINES.length) return;
  if (Date.now() - voiceFailedAt < VOICE_RETRY_MS) return;
  const context = ctx;
  for (const line of VOICE_LINES) {
    if (voices.has(line) || voicesComing.has(line)) continue;
    voicesComing.add(line);
    fetch(art(`voice/${line}.mp3`))
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
      .then((data) => context.decodeAudioData(data))
      .then((buffer) => void voices.set(line, buffer))
      .catch(() => {
        // (no voice for now: the call keeps its synthesised stinger)
        voiceFailedAt = Date.now();
      })
      .finally(() => voicesComing.delete(line));
  }
}

/** Say a line, cutting off one still ringing; false when it can't (not loaded yet, or the sound off). */
export function say(line: VoiceLine): boolean {
  const t = now();
  const buffer = voices.get(line);
  if (t === null || !buffer) return false;
  try {
    speaking?.stop(t + 0.04);
  } catch {
    // (already over)
  }
  const source = ctx!.createBufferSource();
  source.buffer = buffer;
  const level = ctx!.createGain();
  level.gain.value = VOICE_LEVEL;
  source.connect(level);
  level.connect(master!);
  source.start(t);
  duck(t, buffer.duration * 0.8);
  speaking = source;
  source.onended = () => {
    if (speaking === source) speaking = null;
  };
  return true;
}

/** One voice: an oscillator gliding from one pitch to another, with a quick attack and a fall. */
function voice(type: OscillatorType, from: number, to: number, start: number, length: number, level: number, out: AudioNode = master!, attack = 0.006): void {
  const c = ctx!;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;
/** A second of white noise, made once. */
function noise(): AudioBuffer {
  const c = ctx!;
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** A breath of noise through a sweeping band-pass: whooshes, scuffs, the crack of a hit. */
function hiss(start: number, length: number, level: number, from: number, to: number, q = 1.2, out: AudioNode = master!): void {
  const c = ctx!;
  const source = c.createBufferSource();
  source.buffer = noise();
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + Math.min(0.03, length / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(start, Math.random() * 0.5);
  source.stop(start + length + 0.05);
}

/** A fuse burning: a thin, spitting hiss that holds until the bang. */
function sizzle(start: number, length: number, level: number): void {
  const c = ctx!;
  const source = c.createBufferSource();
  source.buffer = noise();
  source.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 4_500;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + 0.04);
  // (it spits: the level flickers)
  for (let at = start + 0.06; at < start + length - 0.05; at += 0.07) gain.gain.setValueAtTime(level * (0.55 + Math.random() * 0.45), at);
  gain.gain.setValueAtTime(level, start + Math.max(0.05, length - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(master!);
  source.start(start, Math.random() * 0.5);
  source.stop(start + length + 0.05);
}

/** A crowd's roar: noise through one of a shout's formants, swelling in, holding, and settling. */
function roar(start: number, length: number, level: number, from: number, to: number, q: number): void {
  const c = ctx!;
  const source = c.createBufferSource();
  source.buffer = noise();
  source.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  // (up as the shout opens, then slowly down)
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.linearRampToValueAtTime(to, start + length * 0.22);
  filter.frequency.linearRampToValueAtTime(from * 1.05, start + length);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + length * 0.14);
  // (many throats: it never holds quite still)
  for (let at = start + length * 0.18; at < start + length * 0.6; at += 0.11) gain.gain.linearRampToValueAtTime(level * (0.78 + Math.random() * 0.22), at);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(master!);
  source.start(start, Math.random() * 0.5);
  source.stop(start + length + 0.05);
}

/** One pair of hands. */
const clap = (start: number, level: number, out: AudioNode = master!) => hiss(start, 0.06, level, 1_350 + Math.random() * 900, 1_050, 1.1, out);

/** The music dips under the big moments, and comes back. */
function duck(start: number, length: number): void {
  if (!musicBus || !ctx || !music) return;
  musicBus.gain.cancelScheduledValues(start);
  musicBus.gain.setTargetAtTime(0.05, start, 0.05);
  musicBus.gain.setTargetAtTime(MUSIC_LEVEL, start + length, 0.4);
}

const midi = (note: number) => 440 * Math.pow(2, (note - 69) / 12);
/** a little higher or lower each time (up to 6%), so the same blow never sounds twice the same */
const vary = () => 0.94 + Math.random() * 0.12;

export const sfx = {
  /** a punch thrown */
  whoosh(): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    hiss(t, 0.18, 0.32, 700 * pitch, 2_600 * pitch, 1.4);
  },
  /** a punch that lands: a cartoon bonk on a thump */
  bonk(): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    voice("sine", 620 * pitch, 150 * pitch, t, 0.18, 0.42);
    voice("triangle", 1_240 * pitch, 300 * pitch, t, 0.1, 0.12);
    voice("sine", 120 * pitch, 48 * pitch, t, 0.24, 0.55);
    hiss(t, 0.06, 0.3, 2_400 * pitch, 900 * pitch, 0.8);
  },
  /** a body hitting the floor */
  thud(delay = 0): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    voice("sine", 95 * pitch, 40 * pitch, t + delay, 0.28, 0.5);
    hiss(t + delay, 0.14, 0.18, 500 * pitch, 160 * pitch, 0.7);
  },
  /**
   * the announcer's stab (roundFx useCallout): a boom, a rush, and a chord that climbs and widens
   * with the moment (1 a first blood or a double, 4 a penta)
   */
  callout(tier: number): void {
    const t = now();
    if (t === null) return;
    duck(t, 1.1);
    voice("sine", 110, 38, t, 0.6, 0.55);
    hiss(t, 0.4, 0.22, 3_200, 500, 0.7);
    const root = 55 + tier * 3;
    const steps = [0, 7, 12, 16, 19, 24].slice(0, 2 + tier);
    steps.forEach((step, index) => {
      voice("sawtooth", midi(root + step), midi(root + step), t + 0.05 + index * 0.05, 0.7, 0.06);
      voice("triangle", midi(root + step + 12), midi(root + step + 12), t + 0.05 + index * 0.05, 0.5, 0.05);
    });
  },
  /** the round's last half minute: a station's three-note chime as the crowd starts to leave */
  thinning(): void {
    const t = now();
    if (t === null) return;
    [76, 72, 67].forEach((note, index) => {
      voice("triangle", midi(note), midi(note), t + index * 0.22, 0.7, 0.13);
      voice("sine", midi(note + 12), midi(note + 12), t + index * 0.22, 0.4, 0.04);
    });
  },
  /** the lobby's warm-up: a 团子 drops into the crowd */
  plop(): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    voice("sine", 260 * pitch, 640 * pitch, t, 0.1, 0.32);
    voice("sine", 900 * pitch, 520 * pitch, t + 0.09, 0.16, 0.16);
  },
  /** 闯关: a star lights up, a step higher each (0 the first) */
  star(index: number): void {
    const t = now();
    if (t === null) return;
    const root = [72, 76, 79][Math.min(2, Math.max(0, index))];
    voice("triangle", midi(root), midi(root), t, 0.5, 0.2);
    voice("sine", midi(root + 12), midi(root + 12), t + 0.04, 0.55, 0.1);
    voice("sine", midi(root + 19), midi(root + 19), t + 0.08, 0.4, 0.05);
    hiss(t, 0.1, 0.06, 5_200, 8_800, 1.2);
  },
  /** and one goes out: two notes down, soft */
  starLost(): void {
    const t = now();
    if (t === null) return;
    voice("triangle", midi(67), midi(66), t, 0.16, 0.1);
    voice("triangle", midi(62), midi(60), t + 0.13, 0.3, 0.1);
  },
  /** your 团子 hops on to the next level on the map */
  hop(): void {
    const t = now();
    if (t === null) return;
    voice("sine", 300, 620, t, 0.2, 0.2);
    voice("sine", 760, 420, t + 0.46, 0.14, 0.16);
    voice("sine", 130, 60, t + 0.5, 0.14, 0.2);
  },
  /** you hit a passer-by: a sheepish two-note slide */
  oops(): void {
    const t = now();
    if (t === null) return;
    voice("square", 392, 370, t, 0.13, 0.09);
    voice("square", 294, 262, t + 0.14, 0.22, 0.09);
  },
  /**
   * a trickster drew a punch: the sad trombone, three notes down and the last one wobbling (the big
   * screen and the one who threw it); the trickster hears `fooledThem`
   */
  fooled(): void {
    const t = now();
    if (t === null) return;
    duck(t, 1.2);
    voice("sawtooth", midi(58), midi(57.6), t + 0.12, 0.2, 0.07);
    voice("sawtooth", midi(57), midi(56.6), t + 0.34, 0.2, 0.07);
    voice("sawtooth", midi(56), midi(55.6), t + 0.56, 0.2, 0.07);
    // (the last one long, sliding down a little, with a slow wobble)
    for (let index = 0; index < 6; index++) {
      const at = t + 0.78 + index * 0.1;
      voice("sawtooth", midi(55 - index * 0.12 + (index % 2 ? -0.25 : 0.25)), midi(55 - (index + 1) * 0.12), at, 0.12, 0.07);
    }
  },
  /** a trickster's punch drawn, on the trickster's own phone: a sly little run up */
  fooledThem(): void {
    const t = now();
    if (t === null) return;
    [67, 71, 74, 79].forEach((note, index) => voice("triangle", midi(note), midi(note), t + index * 0.07, 0.16, 0.12));
    voice("sine", midi(91), midi(91), t + 0.3, 0.3, 0.05);
  },
  /** the big screen's replay starts: a cymbal drawn backwards up into a low hit, and the tape slows */
  replay(): void {
    const t = now();
    if (t === null) return;
    hiss(t, 0.55, 0.13, 700, 7_500, 0.9);
    voice("sine", 110, 42, t + 0.55, 0.5, 0.32);
    voice("triangle", 330, 150, t + 0.55, 0.35, 0.06);
  },
  /** you were spotted */
  spotted(): void {
    const t = now();
    if (t === null) return;
    voice("sawtooth", 520, 120, t, 0.55, 0.12, master!, 0.01);
    voice("sine", 260, 70, t, 0.5, 0.2);
  },
  /** the ferry horn: a long low blast, two pipes a fifth apart */
  horn(): void {
    const t = now();
    if (t === null) return;
    const c = ctx!;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 700;
    filter.connect(master!);
    for (const [pitch, level] of [
      [98, 0.22],
      [147, 0.16],
      [196, 0.06]
    ] as const) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(pitch * 0.97, t);
      osc.frequency.linearRampToValueAtTime(pitch, t + 0.25);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(level, t + 0.18);
      gain.gain.setValueAtTime(level, t + 1.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
      osc.connect(gain).connect(filter);
      osc.start(t);
      osc.stop(t + 2.1);
    }
    duck(t, 2.2);
  },
  /**
   * The seawall's bike: its bell, a thumb's quick trill twice (ring ring) as it sets off, and again as
   * it comes onto the floor. `sinceMs` is how far into the moment this screen came in (a ring already
   * gone isn't played).
   */
  bell(sinceMs = 0): void {
    const t = now();
    if (t === null) return;
    for (const trill of [0, 520, 1_250]) {
      const start = t + (trill - sinceMs) / 1000;
      if (start < t - 0.03) continue;
      for (let strike = 0; strike < 5; strike++) {
        const hit = start + strike * 0.052;
        const level = 0.11 * (1 - strike * 0.12);
        // (two tones a few hertz apart beat like a real bell's dome, over its higher partials)
        voice("sine", 2_380, 2_370, hit, 0.42, level, master!, 0.002);
        voice("sine", 2_396, 2_388, hit, 0.36, level * 0.6, master!, 0.002);
        voice("sine", 3_710, 3_700, hit, 0.22, level * 0.35, master!, 0.002);
        voice("sine", 5_160, 5_150, hit, 0.12, level * 0.18, master!, 0.002);
      }
    }
  },
  /** the bike knocks someone down: a skid, a clank of metal, the bell knocked, and the body hitting the ground */
  crash(): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    hiss(t, 0.22, 0.22, 3_200 * pitch, 900 * pitch, 0.9);
    voice("triangle", 820 * pitch, 610 * pitch, t + 0.02, 0.16, 0.08, master!, 0.002);
    voice("square", 1_240 * pitch, 980 * pitch, t + 0.05, 0.08, 0.035, master!, 0.002);
    voice("sine", 2_380, 2_370, t + 0.06, 0.25, 0.05, master!, 0.002);
    voice("sine", 110 * pitch, 46 * pitch, t + 0.08, 0.3, 0.5);
    hiss(t + 0.08, 0.16, 0.18, 600 * pitch, 180 * pitch, 0.7);
  },
  /**
   * The transit hall's lights going out: the power cutting out (a deep clunk, the lamps' hum dying), the
   * crowd's murmur in the dark, and the lights flickering back on (the starters ticking, a hum). In time
   * with the screen: `elapsedMs` is how far into it this screen came in.
   */
  lightsOut(elapsedMs = 0): void {
    const t = now();
    if (t === null) return;
    const at = (ms: number) => t + (ms - elapsedMs) / 1000;
    const off = at(0);
    if (off >= t - 0.05) {
      voice("sine", 92, 38, off, 0.42, 0.5);
      voice("sawtooth", 120, 60, off, 0.5, 0.05, master!, 0.003);
      hiss(off, 0.12, 0.2, 900, 300, 0.8);
    }
    // (the murmur: "ooh" in the dark)
    const murmur = at(380);
    if (murmur >= t - 0.05) {
      hiss(murmur, 1.1, 0.07, 380, 820, 2.4);
      hiss(murmur + 0.15, 0.9, 0.05, 520, 360, 2.4);
    }
    const back = at(BLACKOUT_MS - 560);
    if (back >= t - 0.05) {
      for (const tick of [0, 0.08, 0.2, 0.28]) hiss(back + tick, 0.03, 0.14, 5_200, 3_800, 2);
      voice("sawtooth", 118, 120, back + 0.41, 0.6, 0.035, master!, 0.08);
    }
    duck(t, Math.max(0.4, (BLACKOUT_MS - elapsedMs) / 1000));
  },
  /**
   * The theatre's follow spot: the big lamp's shutter clacking open (a thud and a metal click), its
   * hum while it sweeps, and the clack shut. `elapsedMs`: how far into it this screen came in.
   */
  spot(elapsedMs = 0): void {
    const t = now();
    if (t === null) return;
    const open = t + (0 - elapsedMs) / 1000;
    const shut = t + (SPOT_MS - 220 - elapsedMs) / 1000;
    if (open >= t - 0.05) {
      voice("sine", 130, 60, open, 0.22, 0.4);
      voice("square", 2_200, 1_600, open + 0.01, 0.03, 0.05, master!, 0.001);
      hiss(open, 0.05, 0.16, 4_000, 2_400, 1.5);
    }
    const hum = Math.max(t, open + 0.05);
    if (shut - hum > 0.1) voice("sawtooth", 98, 100, hum, shut - hum, 0.022, master!, 0.12);
    if (shut >= t) {
      voice("square", 1_900, 1_400, shut, 0.03, 0.045, master!, 0.001);
      voice("sine", 110, 55, shut + 0.01, 0.16, 0.3);
    }
  },
  /** the opera gong: a bright strike that rings and wobbles */
  gong(): void {
    const t = now();
    if (t === null) return;
    for (const [pitch, length, level] of [
      [118, 2.6, 0.24],
      [163, 2.1, 0.16],
      [247, 1.6, 0.12],
      [338, 1.1, 0.08],
      [452, 0.7, 0.06],
      [610, 0.45, 0.05]
    ] as const) {
      voice("sine", pitch * 1.02, pitch * 0.985, t, length, level, master!, 0.004);
    }
    hiss(t, 0.09, 0.2, 3_000, 1_200, 0.9);
    duck(t, 2.4);
  },
  /**
   * The theatre's drill: the stage's count on a big drum, three beats rising, then the call, a deep
   * hit under the whole crowd's punches swishing at once. In time with the screen's count: `elapsedMs`
   * is how far into the drill this screen came in (a beat already gone isn't played).
   */
  drill(elapsedMs = 0): void {
    const t = now();
    if (t === null) return;
    const at = (ms: number) => t + (ms - elapsedMs) / 1000;
    [0, 1, 2].forEach((beat) => {
      const start = at(beat * DRILL_BEAT_MS);
      if (start < t - 0.03) return;
      const pitch = 150 + beat * 22;
      voice("sine", pitch, pitch * 0.42, start, 0.34, 0.5);
      voice("triangle", pitch * 2.02, pitch * 0.9, start, 0.1, 0.1, master!, 0.003);
      hiss(start, 0.05, 0.16, 1_600, 600, 0.9);
    });
    const go = at(DRILL_GO_MS);
    if (go >= t - 0.03) {
      voice("sine", 120, 34, go, 0.55, 0.62);
      voice("square", 240, 120, go, 0.09, 0.06, master!, 0.003);
      hiss(go, 0.3, 0.38, 500, 2_900, 1);
      hiss(go + 0.08, 0.24, 0.26, 2_600, 800, 0.8);
    }
    duck(t, Math.max(0.4, (DRILL_GO_MS + 700 - elapsedMs) / 1000));
  },
  /**
   * The night market's firecrackers, in time with the screen: each one's throw (a whoosh), its landing
   * (a tick on the asphalt), its fuse (a spitting hiss) and its bang, with the crackle of the paper.
   * Times are from now (ms); one already gone isn't played.
   */
  crackers(list: readonly { landsInMs: number; bangsInMs: number }[]): void {
    const t = now();
    if (t === null) return;
    let last = t;
    for (const cracker of list) {
      const land = t + cracker.landsInMs / 1000;
      const bang = t + cracker.bangsInMs / 1000;
      if (bang < t - 0.03) continue;
      if (land >= t) {
        hiss(Math.max(t, land - 0.45), 0.42, 0.07, 800, 2_400, 1.2);
        voice("triangle", 1_900, 1_350, land, 0.05, 0.07, master!, 0.002);
      }
      const fuse = Math.max(t, land);
      if (bang - fuse > 0.08) sizzle(fuse, bang - fuse, 0.035);
      voice("sine", 170, 36, bang, 0.45, 0.6);
      voice("square", 330, 90, bang, 0.07, 0.06, master!, 0.002);
      hiss(bang, 0.3, 0.5, 3_400, 500, 0.7);
      for (let pop = 0; pop < 8; pop++) hiss(bang + 0.07 + pop * 0.042 + ((pop * 29) % 7) / 350, 0.025, 0.13, 6_000, 4_000, 2);
      last = Math.max(last, bang);
    }
    duck(t, last - t + 0.7);
  },
  /** the transit hall's busker strikes up: a bouncy plucked riff over a bass and claps, for the dance */
  busker(): void {
    const t = now();
    if (t === null) return;
    const eighth = 0.165;
    const riff = [67, 71, 74, 71, 76, 74, 71, 69, 67, 71, 74, 79, 76, 74, 71, 67];
    const bass = [43, 43, 48, 50];
    riff.forEach((note, index) => {
      const at = t + index * eighth;
      voice("triangle", midi(note), midi(note), at, eighth * 1.6, 0.16, master!, 0.004);
      voice("square", midi(note + 12), midi(note + 12), at, eighth * 0.6, 0.025, master!, 0.003);
      if (index % 2 === 0) voice("triangle", midi(bass[Math.floor(index / 4)]), midi(bass[Math.floor(index / 4)]), at, eighth * 1.8, 0.2);
      if (index % 4 === 2) hiss(at, 0.07, 0.2, 1_800, 1_200, 1.1);
    });
    duck(t, riff.length * eighth + 0.2);
  },
  /** a side quest spot done: the night market's crunch, the seawall's shutter, the train door's chime, a lantern's whoomp; then a little bell, each spot its own note */
  bite(stall: number, place: "plaza" | "metro" | "gallery" | "market" = "market"): void {
    const t = now();
    if (t === null) return;
    if (place === "plaza") {
      // a camera's shutter: two quick clicks
      hiss(t, 0.018, 0.3, 6_000, 4_000, 2.5);
      hiss(t + 0.075, 0.022, 0.24, 5_000, 3_000, 2.5);
    } else if (place === "metro") {
      // the doors' chime: a high note and its fourth below (the bell, after, is the door's own)
      const high = midi([84, 86, 88, 91][stall % 4]);
      voice("sine", high, high, t, 0.22, 0.13, master!, 0.004);
      voice("sine", high * 0.75, high * 0.75, t + 0.2, 0.34, 0.13, master!, 0.004);
      return;
    } else if (place === "gallery") {
      // a lantern catching: a soft whoomp of flame
      hiss(t, 0.22, 0.14, 500, 1_600, 0.8);
    } else {
      hiss(t, 0.07, 0.26, 3_400, 1_400, 1.1);
      hiss(t + 0.06, 0.05, 0.18, 2_800, 1_200, 1.1);
    }
    const note = midi([79, 81, 84, 86][stall % 4]);
    voice("sine", note, note, t + 0.08, 0.32, 0.16, master!, 0.004);
    voice("triangle", note * 2, note * 2, t + 0.08, 0.12, 0.04, master!, 0.003);
  },
  /** all four tasted: the four stalls' bells running up, and a sparkle */
  feast(): void {
    const t = now();
    if (t === null) return;
    [79, 81, 84, 86, 91].forEach((note, index) => {
      const at = t + index * 0.085;
      voice("triangle", midi(note), midi(note), at, index === 4 ? 0.6 : 0.18, 0.15, master!, 0.004);
      voice("sine", midi(note + 12), midi(note + 12), at, 0.12, 0.05, master!, 0.003);
    });
    for (let index = 0; index < 6; index++) hiss(t + 0.42 + index * 0.05, 0.04, 0.06, 7_000, 6_000, 3);
    duck(t, 0.9);
  },
  /** the night market's fireworks: each rocket whistles up, bursts with a boom and crackles (in time with the picture) */
  fireworks(): void {
    const t = now();
    if (t === null) return;
    for (const shot of FIREWORK_SHOTS) {
      const up = t + shot.at / 1000;
      const burst = up + FIREWORK_RISE_MS / 1000;
      voice("sine", 520, 1_900, up, FIREWORK_RISE_MS / 1000, 0.035, master!, 0.08);
      hiss(up, FIREWORK_RISE_MS / 1000, 0.05, 1_200, 4_000, 2.5);
      voice("sine", 120, 36, burst, 0.6, 0.45, master!, 0.004);
      hiss(burst, 0.7, 0.3, 1_100, 180, 0.6);
      for (let crack = 0; crack < 9; crack++) hiss(burst + 0.18 + crack * 0.055 + ((crack * 37) % 10) / 400, 0.03, 0.07, 6_000, 4_500, 2.2);
    }
    const last = FIREWORK_SHOTS[FIREWORK_SHOTS.length - 1];
    duck(t, (last.at + FIREWORK_RISE_MS) / 1000 + 0.8);
  },
  /** a light switch pulled: the lever's clack, metal on metal (its puller's phone and the big screen) */
  lever(): void {
    const t = now();
    if (t === null) return;
    hiss(t, 0.05, 0.22, 3_800, 1_800, 3);
    voice("square", 220, 90, t, 0.07, 0.06);
    voice("sine", 130, 60, t + 0.01, 0.16, 0.16);
  },
  /** your distraction: a sly little whistle down and up, only for you */
  psst(): void {
    const t = now();
    if (t === null) return;
    hiss(t, 0.16, 0.12, 4_200, 2_600, 2.2);
    voice("sine", 1_480, 990, t + 0.05, 0.16, 0.08, master!, 0.01);
    voice("sine", 990, 1_480, t + 0.22, 0.18, 0.08, master!, 0.01);
  },
  // ---- the other ways to play (engine modes.ts) ----
  /** a round's opening card: a big drum and a brush of cymbal as it lands */
  card(): void {
    const t = now();
    if (t === null) return;
    hiss(t, 0.3, 0.14, 900, 5_200, 0.8);
    voice("sine", 150, 44, t + 0.24, 0.42, 0.5);
    voice("triangle", 294, 196, t + 0.24, 0.16, 0.08, master!, 0.003);
    [60, 64, 67].forEach((note) => voice("triangle", midi(note), midi(note), t + 0.26, 0.5, 0.06));
  },
  /** 烫手团子: one tick of its fuse, higher and sharper the nearer it is to going off (`haste`, 0 to 1); `near`: in your own hands */
  fuse(haste: number, near: boolean): void {
    const t = now();
    if (t === null) return;
    const pitch = 880 + haste * 760;
    const level = (near ? 0.15 : 0.075) * (0.7 + haste * 0.6);
    voice("square", pitch, pitch * 0.82, t, 0.035, level * 0.5, master!, 0.001);
    voice("sine", pitch * 1.5, pitch * 1.1, t, 0.05, level, master!, 0.001);
    if (haste > 0.6) hiss(t, 0.05, 0.05 + haste * 0.05, 5_500, 4_200, 2);
  },
  /** it lands on someone, or is handed on: hands clapped round something hot, and its sizzle */
  hot(handed: boolean): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    if (handed) hiss(t, 0.16, 0.26, 900 * pitch, 3_800 * pitch, 1.2);
    clap(t + (handed ? 0.08 : 0), 0.4);
    voice("triangle", 520 * pitch, 1_180 * pitch, t + 0.08, 0.16, 0.2);
    voice("triangle", 780 * pitch, 1_560 * pitch, t + 0.2, 0.18, 0.14);
    sizzle(t + 0.12, 0.7, 0.05);
  },
  /** it goes off: a crack, a boom that rolls away, bits raining down */
  boom(): void {
    const t = now();
    if (t === null) return;
    voice("sine", 190, 26, t, 0.95, 0.9, master!, 0.002);
    voice("square", 420, 60, t, 0.1, 0.12, master!, 0.001);
    hiss(t, 0.5, 0.6, 4_200, 260, 0.6);
    hiss(t + 0.12, 1.1, 0.24, 900, 120, 0.6);
    for (let bit = 0; bit < 9; bit++) hiss(t + 0.34 + bit * 0.07 + Math.random() * 0.03, 0.03, 0.09 * (1 - bit / 12), 5_200, 3_600, 2.2);
    duck(t, 1.3);
  },
  /** the crown lands on someone, or is taken: a harp run up, and a bright ring at the top */
  crown(taken: boolean): void {
    const t = now();
    if (t === null) return;
    if (taken) hiss(t, 0.14, 0.24, 1_000, 3_600, 1.2);
    [72, 76, 79, 84, 88].forEach((note, index) => voice("triangle", midi(note), midi(note), t + index * 0.055, index === 4 ? 0.8 : 0.24, 0.14, master!, 0.003));
    voice("sine", midi(100), midi(100), t + 0.24, 0.9, 0.05, master!, 0.003);
    duck(t, 0.8);
  },
  /** it glints: two small bells, one over the other */
  glint(): void {
    const t = now();
    if (t === null) return;
    voice("sine", 2_640, 2_630, t, 0.6, 0.085, master!, 0.002);
    voice("sine", 3_520, 3_510, t + 0.07, 0.7, 0.06, master!, 0.002);
    voice("sine", 5_280, 5_260, t + 0.07, 0.3, 0.02, master!, 0.002);
  },
  /** 阿嚏: the breath in, and out with it */
  sneeze(): void {
    const t = now();
    if (t === null) return;
    const pitch = vary();
    voice("sawtooth", 260 * pitch, 420 * pitch, t, 0.2, 0.05, master!, 0.06);
    voice("sawtooth", 520 * pitch, 210 * pitch, t + 0.26, 0.16, 0.08, master!, 0.004);
    hiss(t + 0.26, 0.26, 0.26, 3_600 * pitch, 1_500 * pitch, 0.9);
  },
  /**
   * 木头人: the big dumpling's call, three knocks on wood spread over it, each higher, and the deep tock
   * as it turns round. In time with the screen: `elapsedMs` is how far into the call this screen came in.
   */
  knocks(callMs: number, elapsedMs = 0): void {
    const t = now();
    if (t === null) return;
    [0, 1, 2].forEach((knock) => {
      const at = t + ((callMs / 3) * knock - elapsedMs) / 1000;
      if (at < t - 0.03) return;
      const pitch = 720 + knock * 130;
      voice("sine", pitch, pitch * 0.86, at, 0.09, 0.42, master!, 0.001);
      voice("triangle", pitch * 2.4, pitch * 2, at, 0.04, 0.12, master!, 0.001);
    });
  },
  /** it has turned round: everything stops on a deep tock */
  stare(): void {
    const t = now();
    if (t === null) return;
    voice("sine", 240, 96, t, 0.26, 0.6, master!, 0.001);
    voice("square", 480, 210, t, 0.05, 0.08, master!, 0.001);
    voice("sawtooth", midi(41), midi(40.7), t + 0.03, 1.1, 0.045, master!, 0.02);
    voice("sawtooth", midi(47), midi(46.7), t + 0.03, 1.1, 0.035, master!, 0.02);
  },
  /** it looks away: off you go */
  walkOn(): void {
    const t = now();
    if (t === null) return;
    voice("triangle", 660, 880, t, 0.1, 0.13);
    voice("triangle", 880, 1_320, t + 0.08, 0.14, 0.11);
  },
  /** someone moved: a low buzz, twice */
  caught(yours: boolean): void {
    const t = now();
    if (t === null) return;
    const level = yours ? 0.15 : 0.08;
    voice("square", 165, 160, t, 0.16, level);
    voice("square", 124, 118, t + 0.2, 0.32, level);
  },
  /** across, with more to go (`home`: for good): a bell, or a run of them */
  home(home: boolean): void {
    const t = now();
    if (t === null) return;
    (home ? [76, 79, 84, 88, 91] : [79, 84]).forEach((note, index, all) => voice("triangle", midi(note), midi(note), t + index * 0.075, index === all.length - 1 ? 0.6 : 0.18, 0.16, master!, 0.003));
  },
  /** one of the last five seconds */
  tick(last = false): void {
    const t = now();
    if (t === null) return;
    voice("sine", last ? 1_320 : 1_760, last ? 1_300 : 1_740, t, 0.05, 0.14);
  },
  /** the round starts */
  whistle(): void {
    const t = now();
    if (t === null) return;
    const c = ctx!;
    const osc = c.createOscillator();
    const wobble = c.createOscillator();
    const depth = c.createGain();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.value = 2_100;
    wobble.frequency.value = 28;
    depth.gain.value = 90;
    wobble.connect(depth).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    gain.gain.setValueAtTime(0.16, t + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    osc.connect(gain).connect(master!);
    osc.start(t);
    wobble.start(t);
    osc.stop(t + 0.45);
    wobble.stop(t + 0.45);
  },
  /** the round is over */
  fanfare(): void {
    const t = now();
    if (t === null) return;
    [523, 659, 784, 1_047].forEach((pitch, index) => voice("triangle", pitch, pitch, t + index * 0.11, index === 3 ? 0.5 : 0.16, 0.18));
    duck(t, 0.9);
  },
  /** the crowd rounds on the winner: a cheer that swells and settles, whoops over it, hands clapping (`loud`: 1 on the big screen) */
  cheer(loud = 1): void {
    const t = now();
    if (t === null) return;
    roar(t, 3.4, 0.36 * loud, 560, 830, 2.1);
    roar(t + 0.04, 3.1, 0.24 * loud, 1_150, 1_640, 2.6);
    roar(t + 0.08, 2.6, 0.09 * loud, 2_500, 2_900, 3);
    for (let index = 0; index < 6; index++) {
      // a whoop: up, and over
      const at = t + 0.18 + index * 0.27 + Math.random() * 0.2;
      const pitch = 330 + Math.random() * 300;
      voice("triangle", pitch, pitch * 1.75, at, 0.2, 0.08 * loud, master!, 0.04);
      voice("triangle", pitch * 1.75, pitch * 1.25, at + 0.17, 0.26, 0.07 * loud, master!, 0.03);
    }
    for (let index = 0; index < 44; index++) {
      const along = index / 44;
      clap(t + 0.3 + along * 3 + Math.random() * 0.06, (0.08 + Math.random() * 0.08) * (1 - along * 0.6) * loud);
    }
  }
};

/** A buzz in the hand (Android; iPhones don't let a page do it). */
export function buzz(pattern: number | number[]): void {
  try {
    // (only once the player has tapped the page: before that the browser refuses, with a warning)
    if (on && typeof navigator !== "undefined" && "vibrate" in navigator && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
  } catch {
    // not allowed here
  }
}

// --- the place's loop: a light groove under the round (big screen and practice only) ---

interface Groove {
  bpm: number;
  /** the bass's notes (MIDI), one a bar */
  bass: number[];
  /** the tune's scale (MIDI) and its voice */
  scale: number[];
  lead: OscillatorType;
  /** a woodblock instead of hi-hats (the theatre) */
  block: boolean;
}

const GROOVES: Record<ArenaId, Groove> = {
  // a sunny bayside stroll
  plaza: { bpm: 104, bass: [48, 45, 41, 43], scale: [72, 74, 76, 79, 81, 84], lead: "triangle", block: false },
  // a busy concourse
  metro: { bpm: 116, bass: [45, 45, 41, 43], scale: [69, 72, 74, 76, 79, 81], lead: "square", block: false },
  // the courtyard theatre: pentatonic, plucked, a woodblock keeping time
  gallery: { bpm: 96, bass: [43, 43, 38, 40], scale: [67, 69, 71, 74, 76, 79], lead: "triangle", block: true },
  // the night market: a bright, bustling pentatonic over a walking bass
  market: { bpm: 112, bass: [41, 45, 46, 48], scale: [72, 74, 77, 79, 81, 84], lead: "triangle", block: false }
};

/**
 * How the place's loop plays (Steve, 2026-12-02: bold): as ever (calm); the round's last half minute
 * (tense: a little faster, the hats doubled, the bass pulsing, an extra kick, a riser every four bars);
 * overtime (only a heartbeat, a clock ticking and a low drone under it). `big` (a knockout's final)
 * adds a crash every eight bars, a tom fill every four and the tune doubled an octave up. A change
 * comes in on the next bar (overtime on the next beat).
 */
export type MusicMood = "calm" | "tense" | "overtime";
/** the winner's ring: the place's own notes as a dance tune, four to the floor with the crowd clapping, this many bars and then a last chord */
const PARTY_BARS = 16;

let loop: {
  timer: number;
  arena: ArenaId;
  step: number;
  at: number;
  seed: number;
  /** the mood asked for, and the one this bar plays */
  mood: MusicMood;
  big: boolean;
  playing: MusicMood;
  playingBig: boolean;
  /** the winner's ring (above), not the round's loop */
  party: boolean;
} | null = null;

/** The loop's mood from the next bar (see MusicMood); nothing if no loop is playing. */
export function setMusicMood(mood: MusicMood, big = false): void {
  if (!loop) return;
  loop.mood = mood;
  loop.big = big;
}

/** A crash cymbal: a wash of bright noise. */
function crash(start: number, level: number, out: AudioNode): void {
  hiss(start, 1.3, level, 9_500, 4_800, 0.5, out);
  hiss(start, 0.25, level * 0.8, 5_000, 3_000, 0.9, out);
}

/** One sixteenth of the ring's dance tune; false once it's over. */
function partyStepSound(groove: Groove, tune: readonly number[], index: number, t: number, step: number, out: AudioNode): boolean {
  const bar = Math.floor(index / 16);
  const root = groove.bass[bar % groove.bass.length];
  const chord = [groove.scale[0], groove.scale[2], groove.scale[4]].map((note) => note + (root - groove.bass[0]) - 12);
  if (bar >= PARTY_BARS) {
    // the last chord, and the crowd's last clap
    for (const note of [root, ...chord, chord[0] + 12]) voice("triangle", midi(note), midi(note), t, 1.6, 0.34, out);
    crash(t, 0.34, out);
    for (let hand = 0; hand < 4; hand++) clap(t + hand * 0.011, 0.5, out);
    return false;
  }
  const at = index % 16;
  if (bar % 8 === 0 && at === 0) crash(t, 0.3, out);
  if (at % 4 === 0) voice("sine", 150, 46, t, 0.17, 1.05, out);
  // (the crowd's hands: a few of them, never quite together)
  if (at % 8 === 4) for (let hand = 0; hand < 4; hand++) clap(t + hand * 0.011, 0.44, out);
  if (at % 4 === 2) groove.block ? voice("sine", 1_050, 980, t, 0.05, 0.34, out) : hiss(t, 0.07, 0.22, 8_600, 7_200, 1.3, out);
  // the bass bounces between the kicks, up and down an octave
  if (at % 4 !== 0 && at % 2 === 0) voice("triangle", midi(root), midi(root), t, step * 1.8, 0.56, out);
  if (at % 4 === 3) voice("triangle", midi(root + 12), midi(root + 12), t, step * 1.1, 0.34, out);
  // chords on the off-beats, then the round's own tune, twice as quick
  if (at === 3 || at === 6 || at === 11 || at === 14) for (const note of chord) voice("triangle", midi(note + 12), midi(note + 12), t, step * 1.4, 0.13, out);
  const note = tune[(index % 32) >> 1];
  if (bar >= 2 && at % 2 === 0 && note) voice(groove.lead, midi(note), midi(note), t, step * 2.2, groove.lead === "square" ? 0.1 : 0.24, out);
  // a run of snares into every fourth bar
  if (bar % 4 === 3 && at >= 12) hiss(t, 0.07, 0.17 + (at - 12) * 0.08, 2_300, 1_500, 0.8, out);
  return true;
}

/** Start the place's loop (`party`: the winner's ring, once through). */
export function startMusic(arena: ArenaId, party = false): void {
  if (loop?.arena === arena && loop.party === party) return;
  stopMusic();
  loop = { timer: 0, arena, step: 0, at: 0, seed: (Math.random() * 1e9) | 0, mood: "calm", big: false, playing: "calm", playingBig: false, party };
  const groove = GROOVES[arena];
  const pattern = Array.from({ length: 16 }, (_, index) => {
    // the same little tune for the whole round, made up once
    const value = Math.sin((index + 1) * 12.9898 + loop!.seed) * 43758.5453;
    const roll = value - Math.floor(value);
    return index % 2 === 0 && roll < 0.62 ? groove.scale[Math.floor(roll * 9.7) % groove.scale.length] : roll > 0.86 ? groove.scale[Math.floor(roll * 13) % groove.scale.length] : 0;
  });
  const schedule = () => {
    const current = loop;
    if (!current || !ctx || !musicBus || !on || !music || ctx.state !== "running") return;
    if (current.at < ctx.currentTime) current.at = ctx.currentTime + 0.05;
    while (current.at < ctx.currentTime + 0.25) {
      if (current.party) {
        const sixteenth = 60 / (groove.bpm * 1.12) / 4;
        if (!partyStepSound(groove, pattern, current.step, current.at, sixteenth, musicBus)) return stopMusic();
        current.step++;
        current.at += sixteenth;
        continue;
      }
      const step = current.step % 16;
      const bars = Math.floor(current.step / 16);
      const bar = bars % groove.bass.length;
      const t = current.at;
      // a new mood comes in on the bar (overtime at once); into the last half minute with a crash
      if (step === 0 || (current.mood === "overtime" && current.playing !== "overtime")) {
        if (step === 0 && current.playing === "calm" && current.mood === "tense") crash(t, 0.16, musicBus);
        current.playing = current.mood;
        current.playingBig = current.big;
      }
      const mood = current.playing;
      const big = current.playingBig;
      const beat = 60 / (groove.bpm * (mood === "tense" ? 1.08 : 1)) / 2; // eighth notes
      if (mood === "overtime") {
        // a heartbeat (lub-dub, twice a bar), a clock ticking on the beat, a low drone under it
        if (step % 8 === 0) voice("sine", 96, 40, t, 0.24, 0.6, musicBus);
        if (step % 8 === 1) voice("sine", 84, 38, t, 0.2, 0.36, musicBus);
        if (step % 4 === 2) voice("sine", 1_900, 1_850, t, 0.025, 0.08, musicBus);
        if (step === 0) voice("triangle", midi(groove.bass[0] - 12), midi(groove.bass[0] - 12.3), t, beat * 16, 0.22, musicBus, 0.5);
        current.step++;
        current.at += beat;
        continue;
      }
      // kick on the beat, a light snare on 2 and 4, hats (or the woodblock) on the off-beats
      if (step % 4 === 0 || (mood === "tense" && step === 14)) voice("sine", 140, 45, t, 0.16, 0.5, musicBus);
      if (step % 8 === 4 || (mood === "tense" && step === 15)) hiss(t, 0.09, step === 15 ? 0.12 : 0.22, 2_200, 1_400, 0.8, musicBus);
      // (the last half minute: the hats on every step, the off-beats louder)
      if (step % 2 === 1 || mood === "tense") {
        const level = step % 2 === 1 ? 1 : 0.55;
        if (groove.block) voice("sine", 1_050, 980, t, 0.05, 0.16 * level, musicBus);
        else hiss(t, 0.035, 0.1 * level, 8_000, 7_000, 1.5, musicBus);
      }
      if (step % 4 === 0 || step === 6 || step === 14) voice("triangle", midi(groove.bass[bar]), midi(groove.bass[bar]), t, beat * 1.6, 0.28, musicBus);
      // (tense: the bass pulses an octave up between its notes)
      if (mood === "tense" && step % 2 === 1) voice("triangle", midi(groove.bass[bar] + 12), midi(groove.bass[bar] + 12), t, beat * 0.6, 0.12, musicBus);
      // (tense: a riser up into every fourth bar)
      if (mood === "tense" && bars % 4 === 3 && step === 8) hiss(t, beat * 8, 0.09, 500, 7_000, 1.4, musicBus);
      const note = pattern[step];
      if (note) {
        voice(groove.lead, midi(note), midi(note) * (groove.block ? 0.995 : 1), t, beat * 1.3, groove.lead === "square" ? 0.05 : 0.12, musicBus);
        if (big) voice(groove.lead, midi(note + 12), midi(note + 12), t, beat * 1.1, groove.lead === "square" ? 0.025 : 0.06, musicBus);
      }
      // a knockout's final: a crash every eight bars and a tom fill down into every fourth
      if (big && step === 0 && bars % 8 === 0) crash(t, 0.13, musicBus);
      if (big && bars % 4 === 3 && step >= 12) voice("sine", [210, 175, 145, 120][step - 12], [150, 125, 105, 85][step - 12], t, 0.2, 0.42, musicBus);
      current.step++;
      current.at += beat;
    }
  };
  loop.timer = window.setInterval(schedule, 60);
  schedule();
}

/** 木头人: the music stops dead while everyone must stand still, and goes on when they may walk. */
export function hushMusic(hush: boolean): void {
  if (!musicBus || !ctx || !music) return;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(hush ? 0 : MUSIC_LEVEL, ctx.currentTime, hush ? 0.012 : 0.06);
}

export function stopMusic(): void {
  if (!loop) return;
  window.clearInterval(loop.timer);
  loop = null;
}
