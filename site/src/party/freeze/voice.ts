/**
 * 木头人蹦迪 · the voice (Dec 21): nobody dancing is looking at a phone, so what matters is said out
 * loud. 「木头人！」 the moment the music cuts, the pose to strike before the round, a new trick in one
 * line, 「慢动作」 and 「骗你的！」. Recorded once with an open voice model (scripts/freeze_voice.py,
 * LICENSES.md) into one file a language, and played through the page's own sound: the browser's
 * speech voice would stop the music on an iPhone (WebKit bugs 218815, 273511).
 */
import { bus } from "../../lib/audio/engine";
import type { Plan } from "../../shared/engine/games/freezeRound";
import type { Lang } from "../../i18n";
import { VOICE } from "./voiceLines";

export type Line = keyof (typeof VOICE)["zh"]["lines"];

const loaded = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();

async function fetchVoice(c: BaseAudioContext, lang: Lang): Promise<AudioBuffer | null> {
  try {
    // (280 KB, first heard ten seconds in: after what the first screen needs)
    const res = await fetch(VOICE[lang].file, { priority: "low" });
    if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
    return await c.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/** Fetch this language's voice ahead of the first round (it stays quiet if it can't). */
export function loadVoice(lang: Lang) {
  const b = bus();
  if (!b) return;
  const key = `${lang}@${b.c.sampleRate}`;
  if (loaded.has(key)) return;
  const p = fetchVoice(b.c, lang).then((buf) => {
    if (buf) loaded.set(key, buf);
    else loaded.delete(key);
    return buf;
  });
  loaded.set(key, p);
}

/** This language's voice for a film (film/sound.ts): it speaks even on a phone whose own sound is off, so it's made ready on the film's context `c`. */
export async function voiceFor(c: BaseAudioContext, lang: Lang): Promise<AudioBuffer | null> {
  for (const [key, v] of loaded) if (key.startsWith(`${lang}@`)) return (await v) ?? fetchVoice(c, lang);
  return fetchVoice(c, lang);
}

let talking: { src: AudioBufferSourceNode; until: number } | null = null;

/** Say a line `after` seconds from now, over whatever was being said. How long it takes, in seconds (0: not said). */
export function say(line: Line, lang: Lang, after = 0, volume = 1): number {
  const b = bus();
  if (!b) return 0;
  const buf = loaded.get(`${lang}@${b.c.sampleRate}`);
  if (!(buf instanceof AudioBuffer)) {
    if (!buf) loadVoice(lang);
    return 0;
  }
  const at = VOICE[lang].lines[line];
  if (!at) return 0;
  const [from, long] = at;
  try {
    if (talking && talking.until > b.c.currentTime + after) talking.src.stop(b.c.currentTime + after);
  } catch {
    /* already over */
  }
  const src = b.c.createBufferSource();
  src.buffer = buf;
  const g = b.c.createGain();
  g.gain.value = 1.15 * volume;
  src.connect(g);
  g.connect(b.dry);
  // a little of the room, so it's in the club and not in the phone
  const wet = b.c.createGain();
  wet.gain.value = 0.35 * volume;
  g.connect(wet);
  wet.connect(b.verb);
  const t = b.c.currentTime + after;
  src.start(t, from, long);
  talking = { src, until: t + long };
  src.onended = () => {
    g.disconnect();
    wet.disconnect();
  };
  // (the checks read what was said: freeze_club_check.py)
  if (import.meta.env.DEV) ((window as unknown as { __fzSaid?: unknown[] }).__fzSaid ??= []).push({ line, lang, at: Math.round(performance.now() + after * 1000) });
  return long;
}

const poseLine = (i: number) => `pose${i}` as Line;

/** How long before the first beat a round needs for what is said first (ms): the server leaves about as long online. */
export const roundLead = (p: Pick<Plan, "fresh" | "pose">) => (p.fresh === "pose" ? 3700 : p.fresh ? 3400 : p.pose >= 0 ? 1700 : 700);

/** Before a round: its new trick, and its pose. */
export function sayRound(p: Pick<Plan, "fresh" | "pose">, lang: Lang, after = 0.25) {
  let at = after;
  if (p.fresh) at += say(p.fresh === "pose" ? "newPose" : p.fresh === "slow" ? "newSlow" : "newFake", lang, at) + 0.05;
  if (p.pose >= 0 && (!p.fresh || p.fresh === "pose")) sayNext(poseLine(p.pose), lang, at);
}

/** One line straight after another, without cutting it off. */
function sayNext(line: Line, lang: Lang, after: number) {
  talking = null;
  say(line, lang, after);
}
