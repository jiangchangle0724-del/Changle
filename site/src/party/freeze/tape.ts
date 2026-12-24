/**
 * 木头人蹦迪 · the recorded songs: one loop each (scripts/freeze_songs makes them), fetched before the
 * round they're for and played from the shared beat, so every phone at a table is in the same bar.
 *
 * Each file opens with a click that isn't part of the song. An MP3 comes out of a decoder a little late,
 * by a different amount in every browser, and the click says by how much: the loop starts CLICK_S after it.
 */
import { bus, type Bus } from "../../lib/audio/engine";
import { SONG_FILES } from "./songFiles";

/** seconds from the click to the first beat, and how far into the file the click can be (make.py writes it at 0.04) */
export const CLICK_S = 0.12;
const LOOK_S = 0.15;
/** songs kept ready to play: this round's and the next one's (a minute of sound is some 20 MB in memory) */
const KEEP = 2;

export type Tape = { buf: AudioBuffer; /** where the first beat is in it (s) */ from: number; secs: number; bars: number; starts: number[] };

const tapes = new Map<string, Tape | Promise<Tape | null>>();

/** Where the click is (s), or null when there isn't one: a file that isn't a song of ours. */
export function clickIn(x: Float32Array, rate: number): number | null {
  const n = Math.min(x.length, Math.round(LOOK_S * rate));
  let at = -1;
  let most = 0.25;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(x[i]);
    if (v > most) {
      most = v;
      at = i;
    }
  }
  return at < 0 ? null : at / rate;
}

async function load(c: BaseAudioContext, id: string, now: boolean): Promise<Tape | null> {
  const f = SONG_FILES[id];
  try {
    const res = await fetch(f.file, { priority: now ? "high" : "low" });
    if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
    const buf = await c.decodeAudioData(await res.arrayBuffer());
    const click = clickIn(buf.getChannelData(0), buf.sampleRate);
    if (click == null || click + CLICK_S + f.secs > buf.duration + 0.001) return null;
    return { buf, from: click + CLICK_S, secs: f.secs, bars: f.bars, starts: f.starts };
  } catch {
    return null;
  }
}

/** Fetch a song ahead of its round (`now`: someone is waiting to hear it). Null when it has no recording, or it can't be had: it's played live then (groove.ts). */
export function warm(id: string | null | undefined, now = false): Promise<Tape | null> {
  if (!id || !SONG_FILES[id]) return Promise.resolve(null);
  const had = tapes.get(id);
  if (had) {
    // (the last ones asked for are the ones kept)
    tapes.delete(id);
    tapes.set(id, had);
    return Promise.resolve(had);
  }
  const b = bus();
  // someone who asked their phone to save data gets the live music, which needs none
  if (!b || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return Promise.resolve(null);
  const p = load(b.c, id, now).then((t) => {
    if (tapes.get(id) !== p) return t;
    if (t) tapes.set(id, t);
    else tapes.delete(id);
    return t;
  });
  tapes.set(id, p);
  while (tapes.size > KEEP) tapes.delete(tapes.keys().next().value!);
  return p;
}

/** A song for a film (film/sound.ts): it has its sound even on a phone whose own is off, so it's made ready on the film's context `c`. What's kept for the next round stays as it is. */
export async function tapeFor(c: BaseAudioContext, id: string): Promise<Tape | null> {
  if (!SONG_FILES[id]) return null;
  return (await tapes.get(id)) ?? load(c, id, true);
}

/** The song, if it's here already. */
export function tapeOf(id: string): Tape | null {
  const t = tapes.get(id);
  return t && !(t instanceof Promise) ? t : null;
}

/** Seconds of music heard `t` seconds after the first beat, when it runs at half speed from `slow` to `end` (0 and 0: it doesn't). */
export const heardBy = (t: number, slow: number, end: number) => (end <= slow || t <= slow ? t : t <= end ? slow + (t - slow) / 2 : t - (end - slow) / 2);

/** how long the tape takes to slow down and to get going again: half before the bar line and half after, so the beat stays where it was */
const RAMP_S = 0.26;

/**
 * Play a song into `dest`: its first beat at `origin` on the context's clock, from section `bar`, at half
 * speed between `slow` and `end` (seconds after the first beat). `from`: when it starts sounding, if later.
 */
export function playTape(b: Bus, dest: AudioNode, tape: Tape, o: { origin: number; bar: number; slow: number; end: number; from: number }) {
  const { c } = b;
  const src = c.createBufferSource();
  src.buffer = tape.buf;
  src.loop = true;
  src.loopStart = tape.from;
  src.loopEnd = tape.from + tape.secs;
  // the slow part is dark as well as slow: heard from under water
  const dark = c.createBiquadFilter();
  dark.type = "lowpass";
  dark.Q.value = 0.6;
  const OPEN = Math.min(20000, c.sampleRate * 0.45);
  src.connect(dark);
  dark.connect(dest);
  const at = Math.max(o.from, o.origin, c.currentTime + 0.02);
  const t = at - o.origin;
  const slow = o.end > o.slow;
  const inSlow = slow && t >= o.slow && t < o.end;
  src.playbackRate.setValueAtTime(inSlow ? 0.5 : 1, 0);
  dark.frequency.setValueAtTime(inSlow ? 2400 : OPEN, 0);
  if (slow) {
    const turn = (when: number, rate: [number, number], tone: [number, number]) => {
      const x = o.origin + when - RAMP_S / 2;
      if (x <= at) return;
      src.playbackRate.setValueAtTime(rate[0], x);
      src.playbackRate.linearRampToValueAtTime(rate[1], x + RAMP_S);
      dark.frequency.setValueAtTime(tone[0], x);
      dark.frequency.exponentialRampToValueAtTime(tone[1], x + RAMP_S);
    };
    turn(o.slow, [1, 0.5], [OPEN, 2400]);
    turn(o.end, [0.5, 1], [2400, OPEN]);
  }
  src.start(at, tape.from + (((o.bar / tape.bars) * tape.secs + heardBy(t, slow ? o.slow : 0, slow ? o.end : 0)) % tape.secs));
  return {
    stop(when: number) {
      try {
        src.stop(when);
      } catch {
        /* already over */
      }
    },
  };
}
