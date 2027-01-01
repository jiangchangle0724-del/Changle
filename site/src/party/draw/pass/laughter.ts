import { audioRunning, bus } from "../../../lib/audio/engine";

/*
 * The big screen laughs along while a book is told: the more taps come in from the phones, the more of a crowd it is.
 * Recordings the drama game brought (public domain: docs/drama-foley-sources.md), through the site's one loudspeaker.
 */

const CLIPS = { few: "giggle", some: "laughter", many: "laughs" } as const;
type Crowd = keyof typeof CLIPS;
const RANK: Record<Crowd, number> = { few: 0, some: 1, many: 2 };

const loaded = new Map<string, AudioBuffer | Promise<void>>();
function clip(k: Crowd): AudioBuffer | null {
  const b = bus();
  if (!b) return null;
  const key = `${k}@${b.c.sampleRate}`;
  const had = loaded.get(key);
  if (had) return had instanceof AudioBuffer ? had : null;
  loaded.set(
    key,
    (async () => {
      try {
        const res = await fetch(`/sounds/drama/fx/${CLIPS[k]}.mp3`, { priority: "low" });
        if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) throw new Error("no recording");
        loaded.set(key, await b.c.decodeAudioData(await res.arrayBuffer()));
      } catch {
        loaded.delete(key);
      }
    })(),
  );
  return null;
}
/** Have them ready before anything is funny. */
export const loadLaughter = () => void (Object.keys(CLIPS) as Crowd[]).forEach(clip);

/** what came in just now, and what is being heard */
let taps: { at: number; n: number }[] = [];
let on: { rank: number; until: number; gain: GainNode } | null = null;
/** `n` more taps on 哈哈哈: joins in, gets louder, or lets what is playing go on. */
export function roar(n: number) {
  const b = bus();
  if (!b || !audioRunning()) return;
  const now = b.c.currentTime;
  taps = [...taps.filter((t) => now - t.at < 1.6 && now >= t.at), { at: now, n }];
  const all = taps.reduce((s, t) => s + t.n, 0);
  const crowd: Crowd = all > 11 ? "many" : all > 3 ? "some" : "few";
  const loud = crowd === "few" ? 0.5 : Math.min(1.1, 0.55 + all * 0.025);
  if (on && on.until > now + 0.35 && on.rank >= RANK[crowd]) return void on.gain.gain.setTargetAtTime(Math.max(on.gain.gain.value, loud), now, 0.12);
  const buf = clip(crowd);
  if (!buf) return;
  // (a bigger crowd takes over from a smaller one)
  on?.gain.gain.setTargetAtTime(0, now, 0.12);
  const src = b.c.createBufferSource();
  const gain = b.c.createGain();
  src.buffer = buf;
  gain.gain.value = loud;
  src.connect(gain).connect(b.dry);
  src.start();
  const mine = { rank: RANK[crowd], until: now + buf.duration, gain };
  on = mine;
  src.onended = () => {
    gain.disconnect();
    if (on === mine) on = null;
  };
}
