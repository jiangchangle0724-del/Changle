/**
 * 接头暗号 by ear. A band in three layers that play the same bars together and are faded in and out (what is up decides which:
 * a captain thinking, a team deciding, nearly over), rain on the window sill, knocks and blinds, everybody's voice, and a
 * clue in Morse. The files are made by scripts/passphrase_sound.py (clips.ts) and passphrase_voice.py (voice.ts).
 *
 * All of it goes through the site's own sound (`bus()`): with a big screen at the table a phone gets none, and one switch
 * turns it off. Who makes which sound is useShow.ts's business.
 */
import { useEffect, useRef } from "react";
import type { Lang } from "../../i18n";
import { audioRunning, burst, bus, duck, onAudioReset, onAudioState, tone, voice, type Bus } from "../../lib/audio/engine";
import { sfx } from "../../lib/sfx";
import { FX, MUSIC, RAIN } from "./clips";
import { VOICE } from "./voice";
import { morse, type Line, type Radio } from "./who";

export type { Radio } from "./who";
type Fx = keyof typeof FX.at;
const nothing = () => {};

/* ------------------------------------------------------------------ the files */

const asked = new Map<string, Promise<AudioBuffer | null>>();
const here = new Map<string, AudioBuffer>();
/** A file, once. (Decoded on whatever is playing: without that there is nothing to play it on either.) */
function get(url: string): Promise<AudioBuffer | null> {
  const was = asked.get(url);
  if (was) return was;
  const b = bus();
  if (!b) return Promise.resolve(null);
  const p = fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((a) => b.c.decodeAudioData(a))
    .then((buf) => {
      here.set(url, buf);
      return buf;
    })
    .catch(() => {
      // (no network for a moment: the next one who asks tries again)
      asked.delete(url);
      return null;
    });
  asked.set(url, p);
  return p;
}
function drop(url: string) {
  asked.delete(url);
  here.delete(url);
}

const lags = new WeakMap<AudioBuffer, number>();
/**
 * An mp3 starts a little late, by how much is up to whoever decodes it. The first sound of a tape is a tenth of a second in:
 * where it really is says how late.
 */
function lagOf(buf: AudioBuffer): number {
  const was = lags.get(buf);
  if (was !== undefined) return was;
  const x = buf.getChannelData(0);
  let i = 0;
  while (i < buf.sampleRate * 0.3 && Math.abs(x[i]) < 0.03) i++;
  const lag = Math.min(0.1, Math.max(0, i / buf.sampleRate - 0.1));
  lags.set(buf, lag);
  return lag;
}

type How = { /** seconds from now */ at?: number; gain?: number; rate?: number; pan?: number; wet?: number };
/** A piece of a tape. Gives back a way to stop it. */
function clip(b: Bus, buf: AudioBuffer, [from, long]: readonly [number, number], o: How = {}): () => void {
  const src = b.c.createBufferSource();
  src.buffer = buf;
  const rate = o.rate ?? 1;
  src.playbackRate.value = rate;
  const out = voice(b, o.wet ?? 0);
  out.gain.value = o.gain ?? 1;
  if (o.pan && b.c.createStereoPanner) {
    const p = b.c.createStereoPanner();
    p.pan.value = o.pan;
    src.connect(p).connect(out);
  } else src.connect(out);
  src.start(b.c.currentTime + (o.at ?? 0), from + lagOf(buf), long);
  return () => {
    try {
      src.stop();
    } catch {
      // (it is over already)
    }
  };
}
function fx(name: Fx, o: How = {}): () => void {
  const b = bus();
  const tape = here.get(FX.file);
  if (!b) return nothing;
  if (!tape) {
    void get(FX.file);
    return nothing;
  }
  return clip(b, tape, FX.at[name], o);
}
const near = (x: number, by: number) => x + (Math.random() * 2 - 1) * by;

/** What this device is going to need, before it does. */
export function load(lead: boolean, lang: Lang) {
  void get(FX.file);
  if (lead) void get(VOICE[lang].file);
}
/** The same on a page nobody has tapped yet, where there is nothing to decode it on: by the time somebody does, it is on the phone. */
export function warm(lang: Lang) {
  for (const url of [FX.file, VOICE[lang].file]) void fetch(url).then((r) => r.arrayBuffer()).catch(nothing);
}

/* ------------------------------------------------------------------ what happens */

/** The building wakes up: the operation's name is stamped and typed, and the lamps come on from one corner to the other. */
export function lights() {
  fx("stamp", { at: 0.2, gain: 0.8 });
  for (let k = 0; k < 5; k++) fx("key", { at: 0.36 + k * 0.13, gain: 0.7, rate: near(1, 0.06) });
  for (let w = 0; w < 9; w++) fx("lamp", { at: 0.37 + w * 0.12, gain: 0.55 - Math.abs(4 - w) * 0.05, rate: near(1, 0.09), pan: (w - 4) / 6 });
}
/** Three knocks, and somebody comes to the window. */
export function knock() {
  const off = [0, 0.17, 0.34].map((at, k) => fx("knock", { at, gain: 0.9 + k * 0.05, rate: near(0.97 + k * 0.025, 0.01) }));
  [0.5, 0.72, 0.93, 1.1].forEach((at, k) => off.push(fx("step", { at, gain: 0.35 + k * 0.16, rate: near(1, 0.05), pan: k % 2 ? 0.12 : -0.12 })));
  return () => off.forEach((f) => f());
}
export const blind = () => fx("blind", { gain: 0.8, rate: near(1.04, 0.04) });
const STEPS = [0, 2, 4, 7, 9, 12];
/** One of ours, a step higher each time in a row. */
export const found = (streak: number) => fx("found", { gain: 0.85, rate: 2 ** (STEPS[Math.min(STEPS.length, Math.max(1, streak)) - 1] / 12) });
/** Two in a row and more: a stamp for each, quicker and higher, and from three on the whole street claps. */
export function streak(n: number) {
  for (let k = 0; k < Math.min(n, 5); k++) fx("stamp", { at: k * 0.09, gain: 0.5 + k * 0.1, rate: 1 + k * 0.09 });
  if (n > 2) sfx.cheer(0.7 + Math.min(n, 5) * 0.3, 0.5);
}
export const nobody = () => fx("nobody", { gain: 0.75 });
export const theirs = () => fx("theirs", { gain: 0.75 });
export const jump = () => fx("chute", { gain: 0.7 });
export const landed = () => fx("van", { gain: 0.6 });
export const sweep = () => fx("light", { gain: 0.7 });
export const foul = () => fx("foul", { gain: 0.7 });
export const won = () => fx("won", { gain: 0.95 });
export const lost = () => fx("lost", { gain: 0.9 });
/** A firework over the city, across the water. `near`: 0, somebody else's, far away; 1, ours. */
export function pop(near: number) {
  const b = bus();
  if (!b) return;
  const pan = Math.random() * 0.5;
  tone(b, { f: 118, f2: 42, glide: 0.28, decay: 0.45, peak: 0.05 + near * 0.2, wet: 0.45 });
  burst(b, { type: "lowpass", f: 700 + near * 700, f2: 110, dur: 0.7, decay: 0.6, peak: 0.035 + near * 0.12, q: 0.6, wet: 0.6 });
  for (let i = 0; i < 4 + near * 5; i++) burst(b, { at: 0.3 + pan + Math.random() * 0.7, dur: 0.02, decay: 0.03, f: 3400 + Math.random() * 3600, q: 2.5, peak: 0.006 + near * 0.016, wet: 0.4 });
}
/** A sand-glass is turned over: off the table, round, and down again. Then there is only the sand. */
export function glass() {
  const b = bus();
  if (!b) return;
  for (const [at, f, peak] of [[0, 560, 0.1], [0.34, 410, 0.2]] as const) {
    tone(b, { at, f, f2: f * 0.72, glide: 0.04, decay: 0.08, peak, wet: 0.12 });
    burst(b, { at, dur: 0.02, decay: 0.03, f: 2100, q: 1.3, peak: peak * 0.8, wet: 0.12 });
  }
  burst(b, { at: 0.05, f: 480, f2: 1500, dur: 0.28, decay: 0.2, q: 0.8, peak: 0.05, wet: 0.1 });
  for (let k = 0; k < 16; k++) burst(b, { at: 0.44 + k * 0.055, f: 5200 + Math.random() * 2600, dur: 0.05, decay: 0.05, q: 0.9, peak: 0.034 * (1 - k / 18), wet: 0.05 });
}
/** The power goes, and somebody is standing there. */
export function blackout() {
  fx("power", { at: 0.1 });
  fx("thunder", { at: 0.86, gain: 0.95 });
  fx("killer", { at: 0.9, gain: 0.95 });
}
/** The clue as it came in: its dots and dashes, and the printer taking it down. */
export function telegraph(word: string) {
  const b = bus();
  if (!b) return;
  let at = 0.05;
  const unit = 0.044;
  for (const c of morse(word)) {
    if (c === " ") at += unit * 2;
    else {
      const long = c === "-" ? unit * 3 : unit;
      tone(b, { at, f: 640, peak: 0.075, attack: 0.004, decay: long, wet: 0.12 });
      at += long + unit;
    }
  }
  for (let k = 0; k < Math.min(12, [...word].length); k++) fx("key", { at: 0.27 + k * 0.07, gain: 0.8, rate: near(1, 0.06) });
}

/* ------------------------------------------------------------------ voices */

let talks = 0;
let mouth: () => void = nothing;
/** One of them says their line; whoever was talking stops, unless it is headquarters, who waits its turn. */
export function say(line: Line | Radio, lang: Lang) {
  const b = bus();
  if (!b) return;
  const tape = here.get(VOICE[lang].file);
  if (!tape) {
    // (the first line of somebody who has just come: a moment late is better than not at all)
    const asked = performance.now();
    void get(VOICE[lang].file).then((there) => there && performance.now() - asked < 1200 && say(line, lang));
    return;
  }
  const spot = VOICE[lang].at[line];
  const radio = line.includes("-") || line === "fail" || line === "foul";
  const now = b.c.currentTime;
  const wait = radio ? Math.max(0, talks - now) : 0;
  // (it would come too late to mean anything)
  if (wait > 2.5) return;
  if (!radio) mouth();
  mouth = clip(b, tape, spot, { at: wait, gain: radio ? 0.68 : 0.76, wet: radio ? 0.02 : 0.1 });
  talks = now + wait + spot[1] + 0.12;
  duck(b, wait + spot[1], 0.4);
}

/* ------------------------------------------------------------------ the band and the rain */

/** `after`: it is over, and they are still talking about it */
export type Mood = "think" | "go" | "close" | "end" | "after";
const LAYERS = ["think", "go", "close"] as const;
const MIX: Record<Mood, readonly [number, number, number]> = { think: [0.66, 0, 0], go: [0.6, 0.6, 0], close: [0.5, 0.36, 0.62], end: [0, 0, 0], after: [0.4, 0, 0] };
/** (clips.ts: a loop starts a quarter of a second into its file) */
const LEAD_IN = 0.25;

type Band = { set: (mood: Mood, dark: boolean) => void; stop: () => void };

/** The band sits down: every layer from the same moment, and the rain. */
function play(b: Bus, tune: { beat: number; loop: number }, stems: AudioBuffer[], rain: AudioBuffer | null): Band {
  const { c } = b;
  const start = c.currentTime + 0.12;
  const all: AudioBufferSourceNode[] = [];
  const round = (buf: AudioBuffer, loop: number, out: AudioNode) => {
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = LEAD_IN;
    src.loopEnd = LEAD_IN + loop;
    src.connect(out);
    src.start(start, LEAD_IN);
    all.push(src);
  };
  const gains = stems.map((buf) => {
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(b.music);
    round(buf, tune.loop, g);
    return g;
  });
  const wet = c.createGain();
  wet.gain.value = 0;
  wet.connect(b.music);
  if (rain) round(rain, RAIN.loop, wet);
  wet.gain.setTargetAtTime(0.7, c.currentTime, 0.8);
  return {
    set(mood, dark) {
      const now = c.currentTime;
      // (a layer comes in on the beat, and goes a little slower than it came)
      const beat = start + Math.ceil((now - start) / tune.beat) * tune.beat;
      gains.forEach((g, k) => {
        const to = dark ? 0 : MIX[mood][k];
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(to, dark ? now : Math.max(now, beat), dark ? 0.05 : mood === "end" ? 0.5 : to ? 0.18 : 0.6);
      });
      wet.gain.setTargetAtTime(dark ? 1 : 0.7, now, 0.4);
    },
    stop() {
      const now = c.currentTime;
      for (const g of [...gains, wet]) {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, 0.12);
      }
      for (const s of all) {
        try {
          s.stop(now + 0.8);
        } catch {
          // (never started)
        }
      }
    },
  };
}

/** The game's own music while `on`: the site's is held meanwhile (lib/music.ts, holdBackground). */
export function useScore({ on, mood, night, dark }: { on: boolean; mood: Mood; night: boolean; dark: boolean }) {
  const band = useRef<Band | null>(null);
  const now = useRef({ mood, dark });
  now.current = { mood, dark };
  useEffect(() => {
    if (!on) return;
    const tune = MUSIC[night ? "motel" : "town"];
    let over = false;
    let busy = false;
    const begin = () => {
      const b = bus();
      if (over || busy || band.current || !b || !audioRunning()) return;
      busy = true;
      void Promise.all([...LAYERS.map((l) => get(tune[l])), get(RAIN.file)]).then((got) => {
        busy = false;
        const b = bus();
        const stems = got.slice(0, 3).filter((x): x is AudioBuffer => !!x);
        if (over || band.current || !b || stems.length < 3) return;
        band.current = play(b, tune, stems, got[3]);
        band.current.set(now.current.mood, now.current.dark);
      });
    };
    const end = () => {
      band.current?.stop();
      band.current = null;
    };
    begin();
    // (nobody has tapped yet, the sound was off, a big screen has just gone: when it can be heard, it plays)
    const off = [
      onAudioState(() => (bus() ? begin() : end())),
      onAudioReset(() => {
        band.current = null;
        begin();
      }),
    ];
    // (a file that didn't arrive is asked for again)
    const again = window.setInterval(begin, 8000);
    return () => {
      over = true;
      window.clearInterval(again);
      off.forEach((f) => f());
      end();
      // (a minute and a half of music, unpacked, is a lot for a phone to keep)
      LAYERS.forEach((l) => drop(tune[l]));
    };
  }, [on, night]);
  useEffect(() => band.current?.set(mood, dark), [mood, dark]);
}
