import { bus } from "../../lib/audio/engine";
import { voiceUrl } from "../../shared/loud";

/**
 * The voices of 弹幕 and 打碟's sounds, at any table: every screen that sounds the table plays them at the same moment by the table's clock
 * (the TV alone, when there is one). A voice is fetched the first time it is wanted, and kept.
 */
const kept = new Map<string, Promise<AudioBuffer | null>>();
/** a voice this late has missed it: said after its own words have gone it would only puzzle */
const MISSED_MS = 1600;

function voice(id: string, lang: "zh" | "en") {
  const url = voiceUrl(id, lang);
  let is = kept.get(url);
  if (!is) {
    is = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => bus()?.c.decodeAudioData(b) ?? null)
      .catch(() => null);
    kept.set(url, is);
    // (one that didn't come is asked for again the next time)
    void is.then((b) => b || kept.delete(url));
  }
  return is;
}
/** Ahead of a tap: whoever has the voices open will want one in a moment. */
export const warmVoice = (id: string, lang: "zh" | "en") => void (bus() && voice(id, lang));

/** Says it `inMs` from now. */
export async function say(id: string, lang: "zh" | "en", inMs: number, loud = 1) {
  const due = performance.now() + inMs;
  const buffer = await voice(id, lang);
  const b = bus();
  const late = performance.now() - due;
  if (!buffer || !b || late > MISSED_MS) return;
  const src = b.c.createBufferSource();
  const gain = b.c.createGain();
  src.buffer = buffer;
  gain.gain.value = loud;
  src.connect(gain).connect(b.dry);
  src.start(b.c.currentTime + Math.max(0, -late) / 1000);
}

/** One of 打碟's sounds, `inMs` from now (its own player: party/dj/sfx). */
export function sound(i: number, inMs: number) {
  const due = performance.now() + inMs;
  void import("../../party/dj/sfx/here").then((m) => window.setTimeout(() => m.playHere(i), Math.max(0, due - performance.now())), () => {});
}
