import { bus, type Bus } from "../../lib/audio/engine";

/**
 * The announcer (Steve, 2026-12-04: 「类似英雄联盟激情澎湃的声音，unbelievable、unstoppable、so
 * crazy、good job…跟着难度升级，叫的越激情词汇越夸张」): a shout when someone gets under the bar,
 * the deeper the bar the bigger the words, and a groan at a miss. English whatever the page's
 * language, the way a game's announcer is. Recorded once with a MiniMax voice by
 * `scripts/limbo_voices.py --hype` into `public/sounds/limbo/hype/<id>.mp3`; this file only plays
 * them (Web Audio, like the coach's lines: voice.ts says why not the browser's own voice). Without
 * the files nothing is said, and the crowd and the chime still are.
 */

/** 0 is the first bars, 4 the deepest; "miss" is for someone who didn't make it. */
export type HypeTier = 0 | 1 | 2 | 3 | 4 | "miss";
export type HypeLine = { id: string; text: string; tier: HypeTier };

/** The lines, with their tier (the script that records them reads this table: keep the shape). */
export const HYPE_LINES: HypeLine[] = [
  { id: "nice", text: "Nice!", tier: 0 },
  { id: "good-job", text: "Good job!", tier: 0 },
  { id: "clean", text: "Clean!", tier: 0 },
  { id: "too-easy", text: "Too easy!", tier: 1 },
  { id: "oh-yeah", text: "Oh yeah!", tier: 1 },
  { id: "smooth", text: "Smooth!", tier: 1 },
  { id: "impressive", text: "Impressive!", tier: 2 },
  { id: "unstoppable", text: "Unstoppable!", tier: 2 },
  { id: "are-you-kidding", text: "Are you kidding me?!", tier: 2 },
  { id: "unbelievable", text: "Unbelievable!", tier: 3 },
  { id: "so-crazy", text: "So crazy!", tier: 3 },
  { id: "insane", text: "That's insane!", tier: 3 },
  { id: "legendary", text: "Legendary!", tier: 4 },
  { id: "godlike", text: "Godlike!", tier: 4 },
  { id: "not-human", text: "That's not human!", tier: 4 },
  { id: "oh-no", text: "Oh no!", tier: "miss" },
  { id: "so-close", text: "Ooh, so close!", tier: "miss" },
];

/** Which tier a bar at this angle earns. */
export const hypeTier = (angle: number): HypeTier => (angle >= 79 ? 4 : angle >= 67 ? 3 : angle >= 56 ? 2 : angle >= 38 ? 1 : 0);

export const hypeUrl = (id: string) => `/sounds/limbo/hype/${id}.mp3`;

type Clips = Map<string, AudioBuffer>;
const loaded = new Map<number, Promise<Clips>>();

/** Every line decoded once per sample rate (a line that isn't there is left out). */
function clips(b: Bus): Promise<Clips> {
  let p = loaded.get(b.c.sampleRate);
  if (!p) {
    p = Promise.all(
      HYPE_LINES.map(async (l): Promise<[string, AudioBuffer | null]> => {
        try {
          const res = await fetch(hypeUrl(l.id));
          if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return [l.id, null];
          return [l.id, await b.c.decodeAudioData(await res.arrayBuffer())];
        } catch {
          return [l.id, null];
        }
      }),
    ).then((pairs) => new Map(pairs.filter((x): x is [string, AudioBuffer] => !!x[1])));
    loaded.set(b.c.sampleRate, p);
  }
  return p;
}

let ready: Clips | null = null;
let lastId = "";

function load(b: Bus) {
  void clips(b).then((c) => {
    ready = c;
  });
}

/** Start the lines loading (when the game starts, so the first shout isn't late). */
export function preloadHype() {
  const b = bus();
  if (b && !ready) load(b);
}
let playing: AudioBufferSourceNode | null = null;
const MUSIC_GAIN = 0.8; // the engine's music bus at rest (coach.ts has the same)

function shout(tier: HypeTier, volume: number, only?: string) {
  const b = bus();
  if (!b) return 0;
  if (!ready) {
    load(b);
    return 0;
  }
  const pool = HYPE_LINES.filter((l) => l.tier === tier && (!only || l.id === only) && ready!.has(l.id));
  if (!pool.length) return 0;
  const pick = pool.length > 1 ? pool.filter((l) => l.id !== lastId) : pool;
  const line = pick[Math.floor(Math.random() * pick.length)];
  lastId = line.id;
  const buf = ready.get(line.id)!;
  try {
    playing?.stop();
  } catch {
    /* already over */
  }
  const g = b.c.createGain();
  g.gain.value = volume;
  g.connect(b.dry);
  const src = b.c.createBufferSource();
  src.buffer = buf;
  src.connect(g);
  src.start();
  playing = src;
  src.onended = () => {
    if (playing === src) {
      playing = null;
      // (said again here, in case a coach stopping mid-shout cleared what was scheduled below:
      // the music would stay down)
      b.music.gain.setTargetAtTime(MUSIC_GAIN, b.c.currentTime, 0.25);
    }
    window.setTimeout(() => g.disconnect(), 300);
  };
  // the music steps back while it shouts
  const t = b.c.currentTime;
  b.music.gain.setTargetAtTime(MUSIC_GAIN * 0.35, t, 0.03);
  b.music.gain.setTargetAtTime(MUSIC_GAIN, t + buf.duration + 0.1, 0.25);
  if (import.meta.env.DEV) ((window as unknown as { __limboHyped?: unknown[] }).__limboHyped ??= []).push({ id: line.id, tier, at: Math.round(performance.now()) });
  return buf.duration;
}

/** Someone got under a bar at this angle: a shout to match. How long it is, in seconds (0 if there's nothing to shout with). */
export const cheerFor = (angle: number, volume = 1) => shout(hypeTier(angle), volume);

/** Someone didn't: a groan. */
export const groanFor = (volume = 0.9) => shout("miss", volume);

/** Someone leaned too far and went over backwards: the groan that fits (the other one is "so close", and this was anything but). */
export const groanForFall = (volume = 0.9) => shout("miss", volume, "oh-no");
