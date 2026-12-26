import { openingOf, stamp, type GalaLine, type NgLine, type ShowLine } from "../../data/dramaVoiceWords";
import type { T } from "../../i18n";
import { bus, duck, type Bus } from "../../lib/audio/engine";
import type { DramaView } from "../../shared/protocol";

/**
 * 旁白, recorded (Dec 22). The narrator's lines, played through the page's own sound over the music,
 * which steps back for them. (The browser's own voice stops a page's music on an iPhone, WebKit bugs
 * 218815 and 273511, and WeChat on Android has none: there the show had no narrator at all.)
 *
 * Two files a language are for every night (`ng`, a third, for 不 NG 挑战), and one a scene is fetched as it's dealt; where each line is in
 * them is dramaVoice.ts, and scripts/drama_voice.py makes all of it. Only the screen that plays the show
 * loads any of this.
 */
export type Lang = "zh" | "en";
/** One of the narrator's own lines (`ng`: the director's), or a scene's opening or twist, with its words as they are on the screen. */
export type Line = { show: ShowLine } | { gala: GalaLine } | { ng: NgLine } | { scene: string; part: "open" | "twist" | "step"; /** which of a famous scene's steps, from 0 */ k?: number; words: T };

type Table = typeof import("../../data/dramaVoice");
let table: Table | null = null;
let asked: Promise<Table | null> | null = null;
const where = () => (asked ??= import("../../data/dramaVoice").then((t) => (table = t), () => (asked = null)));

const files = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
const keyOf = (b: Bus, lang: Lang, name: string) => `${lang}/${name}@${b.c.sampleRate}`;

function load(b: Bus, lang: Lang, name: string): AudioBuffer | Promise<AudioBuffer | null> {
  const key = keyOf(b, lang, name);
  const had = files.get(key);
  if (had) return had;
  const get = async () => {
    try {
      const t = await where();
      // (a scene written at the table, or since the last recording). A line recorded again moves the ones after it: a new
      // address, so nobody's phone plays an old file by a new table
      const mark = (name === "show" || name === "gala" || name === "ng" ? Object.values(t?.VOICE[lang][name] ?? {}) : t?.VOICE[lang].scenes[name])?.join(".");
      if (!mark) return null;
      const res = await fetch(`/sounds/drama/${lang}/${name}.mp3?${stamp(mark)}`);
      if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
      return await b.c.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  };
  const p = get().then((buf) => {
    // (one that never came is asked for again next time)
    if (buf) files.set(key, buf);
    else files.delete(key);
    // tonight's scenes, not every night's: the last few are enough
    const scenes = [...files.keys()].filter((k) => !/\/(?:show|gala|ng)@/.test(k));
    for (const k of scenes.slice(0, Math.max(0, scenes.length - 3))) files.delete(k);
    return buf;
  });
  files.set(key, p);
  return p;
}

const fileOf = (l: Line) => ("show" in l ? "show" : "gala" in l ? "gala" : "ng" in l ? "ng" : l.scene);

/** Fetch what will be said, ahead of saying it. */
export function warmVoice(lang: Lang, names: string[]) {
  const b = bus();
  if (b) for (const n of names) void load(b, lang, n);
}

/** The curtain call's lines are here: nobody else has to say the names. */
export function recorded(lang: Lang): boolean {
  const b = bus();
  return !!b && files.get(keyOf(b, lang, "gala")) instanceof AudioBuffer;
}

/** Where a line is in its file, or nothing: no recording, or its words have changed since. */
function spot(l: Line, lang: Lang): [number, number] | null {
  const t = table?.VOICE[lang];
  if (!t) return null;
  if ("show" in l) return t.show[l.show] ?? null;
  if ("gala" in l) return t.gala[l.gala] ?? null;
  if ("ng" in l) return t.ng[l.ng] ?? null;
  const s = t.scenes[l.scene];
  // (after the opening, three to a line: its fingerprint, where it starts, how long it is)
  const i = 2 + 3 * (l.k ?? 0);
  const [mark, at, long] = l.part === "open" ? [s?.[0], table!.LEAD, s?.[1]] : [s?.[i], s?.[i + 1], s?.[i + 2]];
  return s && mark === stamp(l.words[lang]) && long ? [Number(at), Number(long)] : null;
}

let talking: { src: AudioBufferSourceNode[]; gain: GainNode; until: number } | null = null;
let turn = 0;

/** Stop, in the middle of a word if need be: the show has moved on. */
export function hushVoice() {
  turn++;
  const t = talking;
  talking = null;
  if (!t) return;
  const c = t.gain.context;
  if (t.until <= c.currentTime) return;
  try {
    t.gain.gain.cancelScheduledValues(c.currentTime);
    t.gain.gain.setTargetAtTime(0, c.currentTime, 0.04);
    for (const s of t.src) s.stop(c.currentTime + 0.2);
  } catch {
    /* already over */
  }
}

/** How much of what's being said is still to come, ms. */
export const voiceLeft = () => (talking ? Math.max(0, (talking.until - talking.gain.context.currentTime) * 1000) : 0);

/** The breath between two lines, s. */
const BREATH = 0.38;

/**
 * Say these, one after another, now: over whatever was being said, or after it (`queue`). A line with no
 * recording is left out. False: there was nothing to say it with (the sound is off, or the recordings
 * haven't come within `wait` ms), and nothing was said.
 */
export async function tell(lang: Lang, lines: Line[], { queue = false, wait = 1200 }: { queue?: boolean; wait?: number } = {}): Promise<boolean> {
  const b = bus();
  if (!b || b.c.state !== "running" || !lines.length) return false;
  const mine = ++turn;
  const late = new Promise<null>((r) => window.setTimeout(() => r(null), wait));
  await Promise.race([Promise.all([where(), ...new Set(lines.map(fileOf))].map((x) => (typeof x === "string" ? load(b, lang, x) : x))), late]);
  // (something newer has been said since, or the show is over)
  if (mine !== turn) return true;
  const ready = lines.flatMap((l) => {
    const at = spot(l, lang);
    const buf = files.get(keyOf(b, lang, fileOf(l)));
    return at && buf instanceof AudioBuffer ? [{ l, at, buf }] : [];
  });
  if (!ready.length) return false;
  const c = b.c;
  const start = queue && talking ? Math.max(c.currentTime, talking.until + BREATH) : c.currentTime;
  if (!queue) {
    hushVoice();
    turn = mine;
  }
  const gain = c.createGain();
  gain.gain.value = 1.25;
  gain.connect(b.dry);
  // a voice in a hall, not in a phone
  const hall = c.createGain();
  hall.gain.value = 0.3;
  gain.connect(hall).connect(b.verb);
  let t = start + 0.02;
  const src = ready.map(({ at: [from, long], buf }) => {
    const s = c.createBufferSource();
    s.buffer = buf;
    s.connect(gain);
    // (a decoder may start the file a few hundredths early or late)
    s.start(t, Math.max(0, from - 0.04), long + 0.1);
    t += long + BREATH;
    return s;
  });
  src[src.length - 1].onended = () => {
    gain.disconnect();
    hall.disconnect();
  };
  talking = { src, gain, until: t - BREATH };
  const long = t - BREATH - start;
  window.setTimeout(() => duck(b, long, 0.42), Math.max(0, (start - c.currentTime) * 1000));
  // (the checks read what was said)
  if (import.meta.env.DEV) ((window as unknown as { __dmSaid?: unknown[] }).__dmSaid ??= []).push({ lines: ready.map((r) => r.l), lang, at: Math.round(performance.now() + (start - c.currentTime) * 1000), long });
  return true;
}

/** A famous scene's step `k` (from 0). */
export const stepLine = (v: Pick<DramaView, "classic">, k: number): Line | null => (v.classic?.beats[k] ? { scene: `classic-${v.classic.id}`, part: "step", k, words: v.classic.beats[k] } : null);

/** The scene or the famous scene on now, as the recordings know it. */
export function sceneLine(v: Pick<DramaView, "scene" | "classic">, part: "open" | "twist"): Extract<Line, { scene: string }> | null {
  if (v.classic) return part === "open" ? { scene: `classic-${v.classic.id}`, part, words: openingOf(v.classic) } : null;
  const s = v.scene;
  if (!s) return null;
  if (part === "open") return { scene: s.id, part, words: openingOf(s) };
  const twist = (v as DramaView).twist;
  return twist ? { scene: s.id, part, words: twist } : null;
}
