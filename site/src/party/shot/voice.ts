/**
 * 追着镜头跑, out loud (Steve, 2026-12-30): whoever carries the phone can't see its screen, and the squad's backs are turned
 * while its poses are picked, so what they have to know is said: turn round, look, rolling, too fast, keep moving, come
 * and see. Recorded once (scripts/shot_voices.ts has the words) into one file a language, and played through the page's own
 * sound: the browser's speech voice would stop everything else on an iPhone (WebKit bugs 218815, 273511).
 */
import type { Lang } from "../../i18n";
import { audioRunning, bus } from "../../lib/audio/engine";
import { VOICE } from "./voiceLines";

export type Spoken = keyof (typeof VOICE)["zh"]["lines"];
/** a squad's own, by its number */
export const AWAY = ["away0", "away1", "away2", "away3"] as const satisfies readonly Spoken[];
export const LOOK = ["look0", "look1", "look2", "look3"] as const satisfies readonly Spoken[];
export const READY = ["ready0", "ready1", "ready2", "ready3"] as const satisfies readonly Spoken[];
export const WIN = ["win0", "win1", "win2", "win3"] as const satisfies readonly Spoken[];

const loaded = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
const keyOf = (lang: Lang, rate: number) => `${lang}@${rate}`;
/** Fetch this language's lines before they are wanted (nothing is said if they can't be had). */
export function loadVoice(lang: Lang) {
  const b = bus();
  if (!b) return;
  const key = keyOf(lang, b.c.sampleRate);
  if (loaded.has(key)) return;
  const p = (async () => {
    try {
      const res = await fetch(VOICE[lang].file, { priority: "low" });
      if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
      return await b.c.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  })();
  loaded.set(key, p);
  void p.then((buf) => (buf ? loaded.set(key, buf) : loaded.delete(key)));
}
function linesOf(lang: Lang) {
  const b = bus();
  if (!b || !audioRunning()) return null;
  const buf = loaded.get(keyOf(lang, b.c.sampleRate));
  if (buf instanceof AudioBuffer) return { b, buf };
  if (!buf) loadVoice(lang);
  return null;
}
/** The voice is here and can be heard: the screen may send people by it. */
export const speaks = (lang: Lang) => !!linesOf(lang);

let now: { c: AudioContext; src: AudioBufferSourceNode; until: number }[] = [];
/** How much longer it is talking, in seconds. */
export function talking(): number {
  const b = bus();
  // (a page back from another app can have a new context, with a clock of its own)
  return b ? Math.max(0, ...now.filter((x) => x.c === b.c).map((x) => x.until - b.c.currentTime)) : 0;
}
export function hush() {
  for (const { src } of now)
    try {
      src.stop();
    } catch {
      /* over already */
    }
  now = [];
}

const last = new Map<string, Spoken>();
type One = Spoken | readonly Spoken[];
/**
 * Say this, `after` seconds from now, over whatever was being said; several of them, one after the other. Of a list, any one
 * but the last time's. How long it takes in all, from now, in seconds; 0: there's no voice, so it has to be told another way.
 */
export function say(what: One | { each: readonly One[] }, lang: Lang, after = 0): number {
  const on = linesOf(lang);
  if (!on) return 0;
  const { b, buf } = on;
  // (what is being said may finish, if this comes after it)
  if (talking() > after) hush();
  let at = after;
  for (const one of typeof what === "object" && "each" in what ? what.each : [what]) {
    let line: Spoken;
    if (typeof one === "string") line = one;
    else {
      const key = one.join();
      const rest = one.length > 1 ? one.filter((x) => x !== last.get(key)) : one;
      line = rest[Math.floor(Math.random() * rest.length)];
      last.set(key, line);
    }
    const [from, long] = VOICE[lang].lines[line];
    const src = b.c.createBufferSource();
    const g = b.c.createGain();
    src.buffer = buf;
    g.gain.value = 1.2;
    src.connect(g).connect(b.dry);
    src.start(b.c.currentTime + at, from, long);
    const mine = { c: b.c, src, until: b.c.currentTime + at + long };
    now.push(mine);
    src.onended = () => {
      g.disconnect();
      now = now.filter((x) => x !== mine);
    };
    // (the checks read what was said)
    if (import.meta.env.DEV) ((window as unknown as { __shotSaid?: unknown[] }).__shotSaid ??= []).push({ line, lang, at: Math.round(performance.now() + at * 1000) });
    at += long;
  }
  return at;
}

/** The same, but it waits for the voice to come (it is on its way, or an iPhone's sound is being woken), for this long at most. Returns how to call it off. */
export function saySoon(what: One | { each: readonly One[] }, lang: Lang, after = 0, ms = 2500): () => void {
  const from = performance.now();
  let id = 0;
  const go = () => {
    if (!say(what, lang, id ? 0 : after) && performance.now() - from < ms) id = window.setTimeout(go, 120);
  };
  go();
  return () => window.clearTimeout(id);
}
