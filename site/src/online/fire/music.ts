/**
 * Every celebration has music of its own (Steve, 2026-12-25: 「背景，特效，背景音乐等等都不一样」): a recorded song each, from the
 * moment it begins, by the table's clock, so a room full of phones hears one song. All of them old enough to be anybody's:
 * 生日快乐 (scripts/party_songs), and from the seasons' own shelves the toast from La Traviata, the Radetzky March, The
 * Entertainer, Pachelbel's canon and a carol. Each file opens with a click that isn't part of it (party/freeze/tape.ts).
 */
import { bus } from "../../lib/audio/engine";
import { CLICK_S, clickIn } from "../../party/freeze/tape";
import type { FireSay } from "../../shared/protocol";

/** `slow`: 零点节目's, under the wishes and the words (online/eve) */
type Named = FireSay | "slow";
const SONGS: Record<Named, string> = {
  birthday: "/sounds/party/birthday-9696431e.mp3",
  toast: "/sounds/newyear/brindisi-1e245323.mp3",
  congrats: "/sounds/newyear/radetzky-a07ed57c.mp3",
  welcome: "/sounds/newyear/entertainer-acbb1396.mp3",
  thanks: "/sounds/newyear/canon-543c0fac.mp3",
  xmas: "/sounds/xmas/wewish-19cc22fa.mp3",
  newyear: "/sounds/newyear/auld-5550289f.mp3",
  slow: "/sounds/newyear/auldslow-59c39206.mp3",
};
/** 生日快乐 is over in half a minute: the party goes on with this one. */
const THEN: Partial<Record<Named, string>> = { birthday: "/sounds/newyear/saints-80cc1d67.mp3" };
/** Under the corks and the splashes, over everything else. */
const LOUD = 0.55;
const FADE_S = 0.9;

type Song = { buf: AudioBuffer; from: number };
/** (the last two asked for: a minute of sound is some 20 MB in memory) */
const kept = new Map<string, Promise<Song | null>>();
function song(file: string): Promise<Song | null> {
  const b = bus();
  if (!b) return Promise.resolve(null);
  let p = kept.get(file);
  if (!p) {
    p = fetch(file)
      .then(async (r) => (r.ok && /audio|octet/.test(r.headers.get("content-type") ?? "") ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((a) => b.c.decodeAudioData(a))
      .then((buf) => ({ buf, from: (clickIn(buf.getChannelData(0), buf.sampleRate) ?? -CLICK_S) + CLICK_S }))
      .catch(() => (kept.delete(file), null));
    kept.set(file, p);
    while (kept.size > 2) kept.delete(kept.keys().next().value!);
  }
  return p;
}
/** Somebody has asked for one: its song is on its way while everyone counts down. */
export const warmSong = (say: Named) => void song(SONGS[say]);

/** Its music, till what this gives back is called. `since`: how long it has been going on (s; under 0: it is still to begin). */
export function playSong(say: Named, since: () => number): () => void {
  const b = bus();
  if (!b) return () => {};
  let over = false;
  let src: AudioBufferSourceNode | null = null;
  const out = b.c.createGain();
  out.gain.value = LOUD;
  out.connect(b.music);
  const play = async (file: string, begins: number) => {
    const s = await song(file);
    if (!s || over) return;
    const long = s.buf.duration - s.from;
    const into = since() - begins;
    if (into < long - 0.5) {
      src = b.c.createBufferSource();
      src.buffer = s.buf;
      src.connect(out);
      src.start(b.c.currentTime + Math.max(0, -into), s.from + Math.max(0, into));
    }
    const next = THEN[say] ?? SONGS[say];
    window.setTimeout(() => !over && void play(next, begins + long), Math.max(0, (long - into) * 1000 - 1500));
  };
  void play(SONGS[say], 0);
  return () => {
    if (over) return;
    over = true;
    const t = b.c.currentTime;
    out.gain.setValueAtTime(LOUD, t);
    out.gain.linearRampToValueAtTime(0, t + FADE_S);
    window.setTimeout(() => {
      src?.stop();
      out.disconnect();
    }, FADE_S * 1000 + 100);
  };
}
