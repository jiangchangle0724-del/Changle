import { bus, type Bus } from "../../lib/audio/engine";
import type { Lang } from "./voice";

/**
 * The announcer (Steve, 2026-12-04: 「类似英雄联盟激情澎湃的声音，unbelievable、unstoppable、so
 * crazy、good job…跟着难度升级，叫的越激情词汇越夸张」): a shout when someone gets under the bar,
 * the deeper the bar the bigger the words, and a groan at a miss. In the page's language since
 * 2026-12-24 (Steve: 「能不能给提示音也做中文」; it was English for everybody). Recorded once with
 * MiniMax voices by `scripts/limbo_voices.py --hype` into `public/sounds/limbo/hype/<id>.mp3`
 * (English) and `hype/zh/<id>.mp3`; this file only plays them (Web Audio, like the coach's lines:
 * voice.ts says why not the browser's own voice). Without the files nothing is said, and the crowd
 * and the chime still are.
 */

/** 0 is the first bars, 4 the deepest; "miss" is for someone who didn't make it. */
export type HypeTier = 0 | 1 | 2 | 3 | 4 | "miss";
export type HypeLine = { id: string; tier: HypeTier; zh: string; en: string };

/** The lines, with their tier (the script that records them reads this table: keep the shape). The Chinese isn't the English in Chinese: it's what somebody would shout. */
export const HYPE_LINES: HypeLine[] = [
  { id: "nice", tier: 0, zh: "漂亮！", en: "Nice!" },
  { id: "good-job", tier: 0, zh: "可以啊！", en: "Good job!" },
  { id: "clean", tier: 0, zh: "干净利落！", en: "Clean!" },
  { id: "too-easy", tier: 1, zh: "太轻松了！", en: "Too easy!" },
  { id: "oh-yeah", tier: 1, zh: "稳得很！", en: "Oh yeah!" },
  { id: "smooth", tier: 1, zh: "太丝滑了！", en: "Smooth!" },
  { id: "impressive", tier: 2, zh: "厉害了！", en: "Impressive!" },
  { id: "unstoppable", tier: 2, zh: "势不可挡！", en: "Unstoppable!" },
  { id: "are-you-kidding", tier: 2, zh: "这都行？！", en: "Are you kidding me?!" },
  { id: "unbelievable", tier: 3, zh: "难以置信！", en: "Unbelievable!" },
  { id: "so-crazy", tier: 3, zh: "太疯狂了！", en: "So crazy!" },
  { id: "insane", tier: 3, zh: "这也太离谱了！", en: "That's insane!" },
  { id: "legendary", tier: 4, zh: "封神了！", en: "Legendary!" },
  { id: "godlike", tier: 4, zh: "神了！神了！", en: "Godlike!" },
  { id: "not-human", tier: 4, zh: "这还是人吗？！", en: "That's not human!" },
  { id: "oh-no", tier: "miss", zh: "哎呀，完蛋！", en: "Oh no!" },
  { id: "so-close", tier: "miss", zh: "就差一点点！", en: "Ooh, so close!" },
];

/** Walking under a bar (走过去) is worth a shout for one this much deeper (degrees). */
export const WALK_CHEER = 18;

/** Which tier a bar at this angle earns. */
export const hypeTier = (angle: number): HypeTier => (angle >= 79 ? 4 : angle >= 67 ? 3 : angle >= 56 ? 2 : angle >= 38 ? 1 : 0);

/** (English was there first, and phones have those files already: it keeps its place.) */
export const hypeUrl = (id: string, lang: Lang) => `/sounds/limbo/hype/${lang === "en" ? "" : `${lang}/`}${id}.mp3`;

type Clips = Map<string, AudioBuffer>;
const loaded = new Map<string, Promise<Clips>>();

/** Every line of a language decoded once per sample rate (a line that isn't there is left out). */
function clips(b: Bus, lang: Lang): Promise<Clips> {
  const key = `${lang}@${b.c.sampleRate}`;
  let p = loaded.get(key);
  if (!p) {
    p = Promise.all(
      HYPE_LINES.map(async (l): Promise<[string, AudioBuffer | null]> => {
        try {
          const res = await fetch(hypeUrl(l.id, lang));
          if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return [l.id, null];
          return [l.id, await b.c.decodeAudioData(await res.arrayBuffer())];
        } catch {
          return [l.id, null];
        }
      }),
    ).then((pairs) => new Map(pairs.filter((x): x is [string, AudioBuffer] => !!x[1])));
    loaded.set(key, p);
  }
  return p;
}

const ready: Partial<Record<Lang, Clips>> = {};
let lastId = "";

function load(b: Bus, lang: Lang) {
  void clips(b, lang).then((c) => {
    ready[lang] = c;
  });
}

/** Start the lines loading (when the game starts, so the first shout isn't late). */
export function preloadHype(lang: Lang) {
  const b = bus();
  if (b && !ready[lang]) load(b, lang);
}
let playing: AudioBufferSourceNode | null = null;
const MUSIC_GAIN = 0.8; // the engine's music bus at rest (coach.ts has the same)

function shout(tier: HypeTier, lang: Lang, volume: number, only?: string) {
  const b = bus();
  if (!b) return 0;
  const lines = ready[lang];
  if (!lines) {
    load(b, lang);
    return 0;
  }
  const pool = HYPE_LINES.filter((l) => l.tier === tier && (!only || l.id === only) && lines.has(l.id));
  if (!pool.length) return 0;
  const pick = pool.length > 1 ? pool.filter((l) => l.id !== lastId) : pool;
  const line = pick[Math.floor(Math.random() * pick.length)];
  lastId = line.id;
  const buf = lines.get(line.id)!;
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
  if (import.meta.env.DEV) ((window as unknown as { __limboHyped?: unknown[] }).__limboHyped ??= []).push({ id: line.id, tier, lang, at: Math.round(performance.now()) });
  return buf.duration;
}

/** Someone got under a bar at this angle: a shout to match. How long it is, in seconds (0 if there's nothing to shout with). */
export const cheerFor = (angle: number, lang: Lang, volume = 1) => shout(hypeTier(angle), lang, volume);

/** Someone didn't: a groan. */
export const groanFor = (lang: Lang, volume = 0.9) => shout("miss", lang, volume);

/** Someone leaned too far and went over backwards: the groan that fits (the other one is "so close", and this was anything but). */
export const groanForFall = (lang: Lang, volume = 0.9) => shout("miss", lang, volume, "oh-no");
