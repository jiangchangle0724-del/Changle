/**
 * 流氓十三张's voices on tape, the host's (rogueHost.ts) and 小姐's (rogueLadyVoice.ts): one file holds many
 * lines, each a stretch of it. Fetched ahead, kept decoded, and played through the page's own sound; the
 * browser's speech voice would stop the page's music on an iPhone (WebKit bugs 218815, 273511).
 */
import type { Bus } from "../lib/audio/engine";

/** Where each line is in its file: seconds in, seconds long. */
export type Tape = { file: string; lines: Record<string, [number, number]> };

const kept = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
const keyOf = (b: Bus, tape: Tape) => `${tape.file}@${b.c.sampleRate}`;

/** Fetch a tape before it is needed. */
export function fetchTape(b: Bus, tape: Tape): Promise<AudioBuffer | null> {
  const key = keyOf(b, tape);
  const had = kept.get(key);
  if (had) return Promise.resolve(had);
  const get = async () => {
    try {
      const res = await fetch(tape.file);
      if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
      return await b.c.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  };
  const p = get().then((buf) => {
    // (one that never came is asked for again next time)
    if (buf) kept.set(key, buf);
    else kept.delete(key);
    return buf;
  });
  kept.set(key, p);
  return p;
}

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
  /** Stop in the middle of a word: the table has moved on. */
  const hush = () => {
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
