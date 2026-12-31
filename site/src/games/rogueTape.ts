/**
 * 流氓十三张's voices on tape, the host's (rogueHost.ts) and 小姐's (rogueLadyVoice.ts): one file holds many
 * lines, each a stretch of it. Fetched ahead, kept decoded, and played through the page's own sound; the
 * browser's speech voice would stop the page's music on an iPhone (WebKit bugs 218815, 273511).
 */
import type { Bus } from "../lib/audio/engine";
import { oops } from "../lib/oops";

/** Where each line is in its file: seconds in, seconds long. */
export type Tape = { file: string; lines: Record<string, [number, number]> };

const kept = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
const keyOf = (b: Bus, tape: Tape) => `${tape.file}@${b.c.sampleRate}`;

const pause = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
/** A tape that was lost is asked for once more after `AGAIN_MS`; so is one with nothing to show for itself after `SLOW_MS` (an iPhone may never settle a promise: WebKit bug 281566). */
const AGAIN_MS = 1200;
const SLOW_MS = 12_000;
/** With neither here by then, it is given up. */
const OVER_MS = 60_000;

async function get(b: Bus, file: string): Promise<AudioBuffer> {
  const res = await fetch(file);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !/audio|octet/.test(type)) throw new Error(`answered ${res.status} ${type}`);
  return b.c.decodeAudioData(await res.arrayBuffer());
}

/** Whichever comes first, however late: a slow phone's first one isn't thrown away. */
async function twice(ask: () => Promise<AudioBuffer>): Promise<AudioBuffer> {
  const first = ask();
  const well = await Promise.race([first.then(() => true, () => pause(AGAIN_MS)), pause(SLOW_MS)]);
  if (well) return first;
  return new Promise((ok, no) => {
    first.then(ok, () => {});
    ask().then(ok, (e: unknown) => first.then(ok, () => no(e)));
    void pause(OVER_MS).then(() => no(new Error("it was never read")));
  });
}

/** Fetch a tape before it is needed. One that can't be had is told of (lib/oops.ts), and asked for again next time. */
export function fetchTape(b: Bus, tape: Tape): Promise<AudioBuffer | null> {
  const key = keyOf(b, tape);
  const had = kept.get(key);
  if (had) return Promise.resolve(had);
  const p = twice(() => get(b, tape.file)).then(
    (buf) => {
      kept.set(key, buf);
      return buf;
    },
    (e: unknown) => {
      kept.delete(key);
      oops("error", new Error(`${tape.file} can't be played: ${e instanceof Error ? e.message : String(e)}`));
      return null;
    },
  );
  kept.set(key, p);
  return p;
}

/** The same for somebody who is about to speak: it, or nothing if it isn't here within `ms`. */
export const tapeWithin = (b: Bus, tape: Tape, ms: number) => Promise.race([fetchTape(b, tape), pause(ms).then(() => null)]);

/** A tape, if it is here; if not it is asked for, for next time. */
export function tapeOf(b: Bus, tape: Tape): AudioBuffer | null {
  const buf = kept.get(keyOf(b, tape));
  if (buf instanceof AudioBuffer) return buf;
  if (!buf) void fetchTape(b, tape);
  return null;
}

/** Everyone who speaks at this table: they don't talk over each other. */
const mouths: { hush: () => void; left: () => number }[] = [];

/** Somebody who says one thing at a time. */
export function speaker(loud: number, room: number) {
  let talking: { src: AudioBufferSourceNode; gain: GainNode; until: number } | null = null;
  // (everything said and every hush counts: who waited for a tape sees whether the moment has gone)
  let turn = 0;
  /** Stop in the middle of a word: the table has moved on. */
  const hush = () => {
    turn++;
    const t = talking;
    talking = null;
    if (!t) return;
    const now = t.src.context.currentTime;
    if (t.until <= now) return;
    try {
      t.gain.gain.cancelScheduledValues(now);
      t.gain.gain.setTargetAtTime(0, now, 0.03);
      t.src.stop(now + 0.15);
    } catch {
      /* already over */
    }
  };
  const me = {
    hush,
    /** How much of it is still to come, in milliseconds. */
    left: () => (talking ? Math.max(0, (talking.until - talking.src.context.currentTime) * 1000) : 0),
    /** From now on: whether nothing else has been said here, and nobody has hushed it, since. */
    mark() {
      const mine = turn;
      return () => turn === mine;
    },
    /** Say a line `after` seconds from now, over whatever was being said; false if its tape isn't here yet. */
    say(b: Bus, tape: Tape, line: string, after = 0): boolean {
      const buf = tapeOf(b, tape);
      const at = Object.prototype.hasOwnProperty.call(tape.lines, line) ? tape.lines[line] : null;
      if (!buf || !at) return false;
      hush();
      // (whoever else is still talking by then stops for it)
      mouths.forEach((m) => m !== me && m.left() > after * 1000 && m.hush());
      const [from, long] = at;
      const src = b.c.createBufferSource();
      src.buffer = buf;
      const gain = b.c.createGain();
      gain.gain.value = loud;
      src.connect(gain).connect(b.dry);
      // a little of the room, so they are at the table and not in the phone
      const wet = b.c.createGain();
      wet.gain.value = room;
      gain.connect(wet).connect(b.verb);
      const t = b.c.currentTime + after;
      src.start(t, from, long);
      talking = { src, gain, until: t + long };
      src.onended = () => {
        gain.disconnect();
        wet.disconnect();
      };
      // (the checks read what was said)
      if (import.meta.env.DEV) ((window as unknown as { __rgSaid?: unknown[] }).__rgSaid ??= []).push({ line, file: tape.file, at: Math.round(performance.now() + after * 1000), long });
      return true;
    },
  };
  mouths.push(me);
  return me;
}
