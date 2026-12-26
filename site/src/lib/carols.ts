/**
 * Christmas on the station: from December 17 to the 29th, B.C. time (shared/season.ts), the music around
 * the site is carols (Steve, 2026-12-24: 「圣诞节的皮肤和配套的音乐」), arranged and recorded for it
 * (scripts/xmas_songs), with the two that 木头人蹦迪 has. As on every other day it is one programme: the same
 * song at the same moment on every phone and TV, bells and bands in the evening, a harp at midnight. Their
 * programme is worked out here from the time alone; each is one file, fetched while the one before it plays.
 * A file that doesn't come (a phone changing networks, the TV's Wi-Fi as a picture is sent to it) is asked for again,
 * and it is quiet till then: the everyday station never stands in. It did at first, for the rest of the night, and
 * the TV played one music and the phones around it another (Steve, 2026-12-25).
 */
import { SONG_FILES } from "../party/freeze/songFiles";
import { CLICK_S, clickIn } from "../party/freeze/tape";
import { skinOf } from "../shared/season";
import type { Bus } from "./audio/engine";
import { CAROL_FILES } from "./carolFiles";
import { onAir } from "./onAir";
import { perfOf, runAt, serverNow, shuffled, slew, type Mood } from "./station";

/** `gain`: the quiet ones are mastered quieter; heard one after another they're to sit side by side. `loops`: a round of a dance game's, without an end of its own: it is faded out */
export type Song = { id: string; name: { zh: string; en: string }; file: string; ms: number; gain: number; loops?: boolean };
const danced = (id: "jingle" | "bells", zh: string, en: string): Song => ({ id, name: { zh, en }, file: SONG_FILES[id].file, ms: SONG_FILES[id].secs * 1000, gain: 0.9, loops: true });
export const CAROLS: Song[] = [
  ...CAROL_FILES.map((c) => ({ id: c.id, name: { zh: c.zh, en: c.en }, file: c.file, ms: c.secs * 1000, gain: c.calm ? 1.3 : 1 })),
  danced("jingle", "铃儿响叮当", "Jingle Bells"),
  danced("bells", "钟声颂歌", "Carol of the Bells"),
];

/** The station's own moods (station.ts WEEK), each with the carols that suit it. */
export const CAROL_POOLS: Record<Mood, string[]> = {
  late: ["silent", "noel", "tannenbaum", "godrest"],
  morning: ["noel", "tannenbaum", "jolly", "silent", "angels"],
  brunch: ["tannenbaum", "jolly", "deck", "noel", "godrest"],
  day: ["jolly", "wewish", "deck", "angels", "tannenbaum", "joyworld", "jingle"],
  evening: ["jingle", "wewish", "deck", "joyworld", "angels", "jolly", "bells"],
  party: ["jingle", "bells", "wewish", "deck", "joyworld", "angels", "jolly"],
  night: ["bells", "godrest", "angels", "tannenbaum", "silent", "noel"],
};

const BY_ID = new Map(CAROLS.map((c) => [c.id, c]));
export const carolsOn = (ms: number) => skinOf(ms) === "xmas";

/** One carol on the programme, in the server's milliseconds. `cut`: it is faded out at `end` (its hour is over, or it has no end). */
export type Slot = { song: Song; start: number; end: number; cut: boolean };
export function slotAt(ms: number): Slot {
  const run = runAt(ms);
  let t = run.start;
  for (const song of shuffled(run, CAROL_POOLS[run.mood].map((id) => BY_ID.get(id)!))) {
    const whole = t + song.ms;
    if (whole > ms || whole >= run.end) return { song, start: t, end: Math.min(whole, run.end), cut: whole > run.end || !!song.loops };
    t = whole;
  }
  throw new Error("no carols");
}

/* ---------------- playing them ---------------- */

type Tape = { buf: AudioBuffer; /** where its first beat is (s) */ from: number };
/** the last two asked for: the one playing and the next (a minute of sound is some 20 MB in memory) */
const tapes = new Map<string, Promise<Tape | null>>();
/** where the click is when it can't be made out (make.py writes it at 0.04 s, and a decoder is a little late): a hair off the others is better than nothing */
const CLICK_AT = 0.06;
function fetchTape(b: Bus, song: Song): Promise<Tape | null> {
  const had = tapes.get(song.id);
  if (had) return had;
  const p = (async () => {
    try {
      // (on a line that died without a word it would never say no)
      const res = await fetch(song.file, { signal: AbortSignal.timeout?.(20_000) });
      if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") ?? "")) return null;
      const buf = await b.c.decodeAudioData(await res.arrayBuffer());
      return { buf, from: (clickIn(buf.getChannelData(0), buf.sampleRate) ?? CLICK_AT) + CLICK_S };
    } catch {
      return null;
    }
  })();
  tapes.set(song.id, p);
  while (tapes.size > 2) tapes.delete(tapes.keys().next().value!);
  void p.then((t) => {
    if (!t && tapes.get(song.id) === p) tapes.delete(song.id);
  });
  return p;
}

/** the songs this page has fetched ahead (`ahead`) */
const kept = new Set<string>();

const FADE_S = 2;
/** A song further off than this from where the programme is starts again in its place (a phone that slept). */
const OFF_S = 0.09;

/**
 * Play the programme from where it is, at `volume` on the music bus. `over`: called once, when the season is.
 * `ahead`: the screen a whole room listens to fetches every song once (9 MB), so that it has them when its network hasn't.
 */
export function playCarols(b: Bus, volume: number, over: () => void, ahead = false) {
  const { c } = b;
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(b.music);
  let lag = NaN;
  let dead = false;
  let on: { slot: Slot; src: AudioBufferSourceNode; lane: GainNode; /** what the audio clock said at its first beat */ zero: number } | null = null;
  let asked = "";
  /** the song being fetched; how often in a row one didn't come, and when it is asked for again (performance.now()) */
  let waiting: Slot | null = null;
  let missed = 0;
  let again = 0;

  // (as lib/music.ts does for the everyday station: when a sound put on the audio clock is heard)
  const measure = () => {
    const late = ((c.baseLatency || 0) + ((c as { outputLatency?: number }).outputLatency || 0)) * 1000;
    let a = performance.now() - c.currentTime * 1000 + late;
    try {
      const ts = c.getOutputTimestamp?.();
      if (ts?.contextTime && ts.performanceTime) {
        const o = ts.performanceTime - ts.contextTime * 1000;
        if (Math.abs(o - a) < 500) a = o;
      }
    } catch {
      /* not in this browser */
    }
    lag = Number.isNaN(lag) || Math.abs(a - lag) > 40 ? a : lag + (a - lag) * 0.05;
  };
  const at = (serverMs: number) => (perfOf(serverMs) - lag) / 1000;

  const drop = (fade: number) => {
    if (!on) return;
    const { src, lane } = on;
    on = null;
    const t = c.currentTime;
    lane.gain.cancelScheduledValues(t);
    lane.gain.setTargetAtTime(0, t, fade / 3);
    try {
      src.stop(t + fade * 2);
    } catch {
      /* already over */
    }
  };

  /** Put a song on the clock: from its first beat, or from where the programme is in it by now. */
  const put = (slot: Slot, tape: Tape) => {
    const zero = at(slot.start);
    const end = at(slot.end);
    const when = Math.max(zero, c.currentTime + 0.04);
    if (when > end - 0.3) return;
    const lane = c.createGain();
    const src = c.createBufferSource();
    src.buffer = tape.buf;
    src.connect(lane).connect(out);
    const late = when - zero;
    const full = slot.song.gain;
    // in the middle of it: it comes up rather than breaking in
    lane.gain.setValueAtTime(late > 0.05 ? 0 : full, when);
    if (late > 0.05) lane.gain.linearRampToValueAtTime(full, when + 0.7);
    if (slot.cut) {
      lane.gain.setValueAtTime(full, Math.max(when + 0.75, end - FADE_S));
      lane.gain.linearRampToValueAtTime(0, Math.max(when + 0.8, end));
    }
    src.start(when, tape.from + late);
    src.stop(end + (slot.cut ? 0.05 : 0.1));
    src.onended = () => {
      lane.disconnect();
      // (the last song of one that was stopped rings out after its successor has begun: that one is on the air by then)
      if (!dead && on?.src === src) onAir();
    };
    on = { slot, src, lane, zero };
    onAir(`xmas:${slot.song.id}`);
  };

  const fetchAhead = async () => {
    if (!ahead) return;
    ahead = false;
    for (const { file } of CAROLS) {
      if (kept.has(file)) continue;
      await new Promise((r) => window.setTimeout(r, 1500));
      if (dead) return;
      try {
        const res = await fetch(file, { priority: "low" });
        if (res.ok && (await res.arrayBuffer())) kept.add(file);
      } catch {
        /* the song asks for it itself when its turn comes */
      }
    }
  };

  const same = (a: Slot, z: Slot) => a.start === z.start && a.song === z.song;
  let lastCt = -1;
  const tick = () => {
    if (dead) return;
    const ct = c.currentTime;
    const stopped = c.state !== "running" || ct === lastCt;
    lastCt = ct;
    if (stopped) return;
    slew();
    measure();
    const now = serverNow();
    if (!carolsOn(now)) {
      stop(1.2);
      return over();
    }
    if (on && Math.abs(at(on.slot.start) - on.zero) > OFF_S) drop(0.05);
    // (the next one is on the clock already, waiting for this one to end)
    if (on && on.slot.start > now) return;
    // the one playing; in its last seconds, the one after it, on the clock before it is due
    let slot = slotAt(now + 60);
    if (on && same(on.slot, slot)) {
      if (slot.end - now > 2500) {
        // (what comes next is here by the time it's wanted)
        const next = slotAt(slot.end + 1);
        if (now - slot.start > 8000 || slot.end - now < 20_000)
          if (asked !== next.song.id) {
            asked = next.song.id;
            void fetchTape(b, next.song).then((tape) => tape || window.setTimeout(() => (asked = ""), 4000));
          }
        return;
      }
      slot = slotAt(slot.end + 1);
      if (!carolsOn(slot.start)) return;
    }
    if (on && same(on.slot, slot)) return;
    if (waiting && same(waiting, slot)) return;
    if (!waiting && performance.now() < again) return;
    const want = (waiting = slot);
    void fetchTape(b, want.song).then((tape) => {
      if (waiting === want) waiting = null;
      if (dead || (on && same(on.slot, want))) return;
      if (!tape) {
        again = performance.now() + Math.min(20_000, 1500 * 2 ** missed++);
        return;
      }
      missed = 0;
      if (serverNow() < want.end - 400) put(want, tape);
      void fetchAhead();
    });
  };
  function stop(fade = 0.02) {
    if (dead) return;
    dead = true;
    onAir();
    window.clearInterval(timer);
    // (a game with a soundtrack of its own wants that memory more: the phone keeps the files, so they are back in a moment)
    tapes.clear();
    try {
      const t = c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, fade);
      on?.src.stop(t + fade * 6);
    } catch {
      /* a context being replaced */
    }
    window.setTimeout(() => out.disconnect(), 2500 + fade * 6000);
  }
  const timer = window.setInterval(tick, 200);
  tick();
  return { stop };
}
