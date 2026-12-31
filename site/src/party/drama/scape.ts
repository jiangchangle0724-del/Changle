import { useEffect, useMemo, useRef, useState } from "react";
import type { ReadCue, ReadStaging } from "../../data/dramaReadStaging";
import type { Sky, Staging } from "../../data/dramaStaging";
import type { T } from "../../i18n";
import { bus, onAudioReset, type Bus } from "../../lib/audio/engine";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { bitsMs, bitsOf, scriptAt, type LiveCue } from "./cues";
import { heardIn } from "./directions";
import { voiceLeft } from "./voice";

/*
 * 现场声 (Steve on Dec 22: "如果有下雨的剧情，你就要有雨的音效，有动物就有动物的叫声，结婚的就有结婚现场的声音，每个剧情的现场
 * 氛围音，音效以及配乐都必须到位"): what's heard where the story happens. The place itself goes on all the way (rain, a
 * banquet, a court at night), low behind the curtain while the story is told, up as it opens; each step brings its
 * own sounds as the act gets to it (the twist's come with the twist); and every so often something of the place's own.
 *
 * What a story sounds like is one line of data/dramaStaging.ts, the recordings are public/sounds/drama/{place,fx},
 * and data/dramaFoley.ts says how each goes round (both made by scripts/drama_foley.py). Only the screen that plays
 * the show loads the sounds; every screen that shows the set hears of each one (`onHit`), so lightning comes with the
 * thunder and the wall shakes with the door (living.tsx). The music is score.ts.
 *
 * 朗读 (Dec 24): a reading's line is in data/dramaReadStaging.ts, and its sounds come with its words: 「我跑了八圈」
 * and somebody runs, as the reader has said it.
 */

type Table = ReadonlyMap<string, Staging>;
let table: Table | null = null;
let asked: Promise<unknown> | null = null;
const fetchTable = () => (asked ??= import("../../data/dramaStaging").then((m) => (table = m.STAGING), () => (asked = null)));
/** (the readings' own, for a table that reads) */
let reads: ReadonlyMap<string, ReadStaging> | null = null;
let readsAsked: Promise<unknown> | null = null;
const fetchReads = () => (readsAsked ??= import("../../data/dramaReadStaging").then((m) => (reads = m.readStaging()), () => (readsAsked = null)));

type Told = Pick<DramaView, "mode" | "scene" | "classic" | "read" | "pk">;

/** The line a story goes by. */
export function stagingOf(v: Told, t: Table, r: Table | null = reads): Staging | null {
  if (v.mode === "pk") return t.get("pk") ?? null;
  if (v.mode === "read") return r?.get(v.read?.id ?? "") ?? t.get(`read-${v.read?.kind}`) ?? null;
  if (v.mode === "classic") return t.get(`classic-${v.classic?.id}`) ?? null;
  if (!v.scene) return null;
  const own = t.get(v.scene.id);
  if (own) return own;
  // one written at the table: the place, the light and the music of the scene whose picture it has borrowed, and sounds
  // that go with any story of its kind
  const any = t.get(`kind-${v.scene.kind}`) ?? t.get("kind-family") ?? null;
  const like = v.scene.art ? t.get(v.scene.art) : null;
  return like && any ? { ...like, steps: any.steps, twist: any.twist } : any;
}

/** How the story on now is staged (nothing until its line has come). */
export function useStaging(v: DramaView): Staging | null {
  const want = v.phase === "brief" || v.phase === "act" || v.phase === "reveal";
  const reading = v.mode === "read";
  const [here, setHere] = useState(!!table && (!reading || !!reads));
  useEffect(() => {
    if (!want) return;
    if (table && (!reading || reads)) return setHere(true);
    let on = true;
    setHere(false);
    void Promise.all([fetchTable(), reading ? fetchReads() : null]).then(() => on && setHere(!!table));
    return () => {
      on = false;
    };
  }, [want, reading]);
  const id = `${v.mode}|${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? ""}|${v.scene?.art ?? ""}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (want && here && table ? stagingOf(v, table) : null), [want, here, id]);
}

/** Which of the story's four steps the act is on: a reading goes through all four by its lines, a duel by halves. */
export function stepOf(v: Pick<DramaView, "phase"> & { twist?: DramaView["twist"] }, c: Pick<LiveCue, "kind" | "i" | "n" | "free" | "step"> | null): number {
  if (v.phase === "reveal") return 3;
  if (v.phase !== "act") return 0;
  // (at a table that plays by the clock, the twist lands before anybody has said they're at the third step)
  const least = v.twist ? 2 : 0;
  if (!c) return least;
  if (c.kind === "read") return Math.min(3, Math.floor((c.i / Math.max(1, c.n)) * 4));
  if (c.kind === "turn") return Math.min(3, c.step * 2);
  return c.free ? 3 : Math.max(least, c.step);
}

export type Look = { light: string; sky: Sky; step: number; /** how many are on stage */ cast: number };
/** The light and the sky over the step on now. */
export function lookOf(st: Staging | null, step: number, cast: number): Look | null {
  const l = st?.looks[step];
  // (a disco has its mirror ball)
  return l ? { light: l[0], sky: l[1] || (l[0] === "disco" ? "mirror" : ""), step, cast } : null;
}

/* ------------------------------------------------------------------ what's heard, for whoever draws it */

type Ear = (name: string, soft: boolean) => void;
const ears = new Set<Ear>();
/** Hear of every sound of the story as it comes, by name (`soft`: one of the place's own, now and then). */
export function onHit(f: Ear): () => void {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
}
const tell = (name: string, soft = false) => ears.forEach((f) => f(name, soft));
// (the checks can make one happen)
if (typeof window !== "undefined" && import.meta.env.DEV) (window as unknown as { __dmHit?: typeof tell }).__dmHit = tell;

/* ------------------------------------------------------------------ the recordings */

type Foley = typeof import("../../data/dramaFoley");
let foley: Foley | null = null;
let foleyAsked: Promise<Foley | null> | null = null;
export const fetchFoley = () => (foleyAsked ??= import("../../data/dramaFoley").then((m) => (foley = m), () => (foleyAsked = null)));
export const foleyNow = () => foley;

const files = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
/** How many to keep, of each kind: this act's (a minute of music is 27 MB once it is decoded). */
const KEEP: Record<string, number> = { place: 4, fx: 40, tune: 2 };

/** A recording, decoded: from here, or on its way. */
export function fetchSound(b: Bus, dir: "place" | "fx" | "tune", name: string, mark: string): AudioBuffer | Promise<AudioBuffer | null> {
  const key = `${dir}/${name}@${b.c.sampleRate}`;
  const had = files.get(key);
  if (had) {
    // (used last, dropped last)
    files.delete(key);
    files.set(key, had);
    return had;
  }
  const p = fetch(`/sounds/drama/${dir}/${name}.mp3?${mark}`)
    .then((r) => (r.ok && /audio|octet/.test(r.headers.get("content-type") ?? "") ? r.arrayBuffer() : Promise.reject(new Error("no such sound"))))
    .then((x) => b.c.decodeAudioData(x))
    .then(
      (buf) => {
        files.set(key, buf);
        const same = [...files.keys()].filter((k) => k.startsWith(`${dir}/`));
        for (const k of same.slice(0, Math.max(0, same.length - KEEP[dir]))) files.delete(k);
        return buf;
      },
      () => {
        files.delete(key);
        return null;
      },
    );
  files.set(key, p);
  return p;
}

const cuesOf = (st: Staging | null): ReadCue[] => (st as Partial<ReadStaging> | null)?.cues ?? [];

/** Where a word of a line ends, in characters (-1: it isn't there). In English, a whole word: the "me" of "some" isn't one. */
export function wordEnd(text: string, word: string, zh: boolean): number {
  if (zh) return text.includes(word) ? text.indexOf(word) + word.length : -1;
  const m = new RegExp(`(?:^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").exec(text);
  return m ? m.index + m[0].length : -1;
}
/** When a word has been said, ms from the line's first (null: it isn't there). */
function saidBy(text: string, word: string | undefined, zh: boolean): number | null {
  const k = word ? wordEnd(text, word, zh) : -1;
  return k < 0 ? null : bitsMs(bitsOf(text.slice(0, k), zh));
}

/** 朗读: how long after a line's first word one of its sounds comes, at an easy pace, ms. */
export function heardAt(x: ReadCue, say: T, zh: boolean): number {
  const all = (z: boolean) => bitsMs(bitsOf(z ? say.zh : say.en, z));
  if (x.at === "start") return 0;
  if (x.at === "end") return all(zh);
  const here = saidBy(zh ? say.zh : say.en, zh ? x.at.zh : x.at.en, zh);
  if (here !== null) return here;
  // (a piece from the other internet, read in this language: as far into the line as the word is in its own)
  const there = saidBy(zh ? say.en : say.zh, zh ? x.at.en : x.at.zh, !zh);
  return there === null ? all(zh) : (there / Math.max(1, all(!zh))) * all(zh);
}

/** Fetch the story's sounds, ahead of the curtain (`said`: and the ones in its lines). */
async function warm(st: Staging, said: string[]) {
  const b = bus();
  const f = await fetchFoley();
  if (!b || !f) return;
  for (const [name] of st.beds) if (f.PLACES[name]) void fetchSound(b, "place", name, f.PLACES[name][2]);
  for (const name of new Set([...st.steps.flat(), ...st.twist, ...st.now, ...cuesOf(st).map((x) => x.name), ...said])) if (f.FX[name]) void fetchSound(b, "fx", name, f.FX[name][1]);
}

/* ------------------------------------------------------------------ the place */

/** 1 to 9 in the staging's line, as a gain: 5 is as usual, each step about 2 dB. */
const loud = (n: number) => 0.42 * Math.pow(1.27, n - 5);

/** The place, going round: each loop twice over, half of it apart, one to the left and one to the right. */
class Place {
  private out: GainNode;
  private dead = false;
  private b: Bus;
  constructor(b: Bus, beds: Staging["beds"], f: Foley) {
    this.b = b;
    this.out = b.c.createGain();
    this.out.gain.value = 0;
    // (with the music: it steps back for the narrator, as the music does)
    this.out.connect(b.music);
    for (const [name, n] of beds) {
      const at = f.PLACES[name];
      if (!at) continue;
      void Promise.resolve(fetchSound(b, "place", name, at[2])).then((buf) => {
        if (!buf || this.dead) return;
        const [from, to] = at;
        const g = b.c.createGain();
        g.gain.value = 0;
        g.gain.setTargetAtTime(loud(n), b.c.currentTime, 0.7);
        g.connect(this.out);
        for (const side of [-1, 1]) {
          const s = b.c.createBufferSource();
          s.buffer = buf;
          s.loop = true;
          s.loopStart = from;
          s.loopEnd = to;
          let into: AudioNode = g;
          if (typeof b.c.createStereoPanner === "function") {
            const pan = b.c.createStereoPanner();
            pan.pan.value = side * 0.8;
            pan.connect(g);
            into = pan;
          }
          s.connect(into);
          s.start(b.c.currentTime, from + (side > 0 ? (to - from) / 2 : 0) + Math.random() * 0.5);
          this.src.push(s);
        }
      });
    }
  }
  private src: AudioBufferSourceNode[] = [];
  to(level: number, secs: number) {
    const t = this.b.c.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.setTargetAtTime(level, t, Math.max(0.03, secs / 3));
  }
  stop(secs: number) {
    if (this.dead) return;
    this.dead = true;
    this.to(0, secs);
    window.setTimeout(() => {
      for (const s of this.src) {
        try {
          s.stop();
        } catch {
          /* already over */
        }
      }
      this.out.disconnect();
    }, secs * 1000 + 900);
  }
}

/** One of the story's sounds, now. (真心话大冒险's short pieces bring their own, line by line: games/guest/acting.tsx) */
export function hit(name: string, gain: number): boolean {
  const b = bus();
  const at = foley?.FX[name];
  if (!b || !at) return false;
  const buf = fetchSound(b, "fx", name, at[1]);
  // (not here yet: a door that slams a second late is worse than none)
  if (!(buf instanceof AudioBuffer)) return false;
  const s = b.c.createBufferSource();
  s.buffer = buf;
  const g = b.c.createGain();
  g.gain.value = gain;
  s.connect(g);
  g.connect(b.dry);
  // in the same hall as everyone else
  const hall = b.c.createGain();
  hall.gain.value = 0.22;
  g.connect(hall).connect(b.verb);
  s.start();
  s.onended = () => {
    g.disconnect();
    hall.disconnect();
  };
  // (the checks read what was played)
  if (import.meta.env.DEV) ((window as unknown as { __dmFx?: unknown[] }).__dmFx ??= []).push([name, Math.round(performance.now())]);
  return true;
}

/** How long a sound has the floor before the next one of the same step, s. */
const floor = (name: string) => Math.min(1.7, foley?.FX[name]?.[0] ?? 0.8) + 0.12;

/** After the twist's sting, when the narrator doesn't say it: how long before its own sounds. */
const STING_MS = 1900;

/** 朗读: somebody acting it is slower than somebody reading it (better a sound just after its word than before it). */
export const READ_PACE = 0.86;
/** A reader who has gone on to the next line this far through one has said the rest of it. */
const MOST = 0.5;
/** The lines they've read so far, the last ones most: how long they are at an easy pace, and how long they took, ms. */
export type SoFar = { easy: number; took: number };
/** One more line of it. (A long laugh in the middle of one, or a flick past it, isn't how fast they read.) */
export const readOne = (r: SoFar, easy: number, took: number): SoFar => ({ easy: r.easy * 0.7 + easy, took: r.took * 0.7 + Math.min(easy / 0.5, Math.max(easy / 2.6, took)) });
/** How fast this reader goes (1: an easy pace): as anybody would at first, then as they do. */
export const paceOf = (r: SoFar) => (r.easy + 2500 * READ_PACE) / (r.took + 2500);

/**
 * The story's sounds through the act, on the screen that plays the show (`plays`), unless the table has 现场声 off; any
 * other screen that shows the set only hears of them (`onHit`). `pace`: how fast a reading goes when this very phone
 * moves it; anyone else's is worked out from the lines they've read.
 */
export function useFoley(v: DramaView, st: Staging | null, c: LiveCue | null, plays: boolean, now: () => number, pace?: number) {
  const on = plays && v.scape !== false;
  const [life, setLife] = useState(0);
  useEffect(() => onAudioReset(() => setLife((n) => n + 1)), []);
  const story = `${v.round}|${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh ?? ""}`;
  const near = !!st && (v.phase === "brief" || v.phase === "act") && !v.film;
  const heard = useRef(false);
  heard.current = on;
  // what has been heard already, and when the last of it was
  const said = useRef(new Set<string>());
  const last = useRef(0);
  const fire = (name: string, soft = false) => {
    last.current = performance.now();
    if (heard.current) hit(name, soft ? 0.42 : 0.9);
    tell(name, soft);
  };

  // ahead of the curtain
  useEffect(() => {
    if (!st || !near || !on) return;
    const said = v.cast.flatMap((_, j) => scriptAt(v, j)?.steps.flatMap((s) => heardIn(s, true).map((x) => x.name)) ?? []);
    void warm(st, said);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, !!st, near, on, life, v.phase]);

  // a line's own directions, （举杯） and the like, as the words get to them
  const zh = useStore().lang === "zh";
  const line = v.phase === "act" && c?.kind === "line" && !c.free ? `${story}|${c.i}|${c.at}` : "";
  useEffect(() => {
    if (!line || !c) return;
    const timers = heardIn(c, zh).flatMap(({ name, at }) => {
      const wait = c.starts + at - now();
      return wait > -300 ? [window.setTimeout(() => fire(name), Math.max(0, wait))] : [];
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line, zh]);

  // 朗读: what a line talks about, as they get to the word; each once, however they scroll back and forth
  const cues = cuesOf(st);
  const reading = v.phase === "act" && c?.kind === "read" && !c.free && c.say && cues.length ? `${story}|${c.i}` : "";
  const onLine = useRef<{ story: string; i: number; starts: number; easy: number; long: number; rest: ReadCue[] } | null>(null);
  const sofar = useRef<SoFar & { story: string }>({ story: "", easy: 0, took: 0 });
  const over = v.phase === "vote";
  useEffect(() => {
    const play = (x: ReadCue) => {
      const key = `${story}|word ${cues.indexOf(x)}`;
      if (said.current.has(key)) return;
      said.current.add(key);
      fire(x.name);
    };
    const was = onLine.current;
    onLine.current = null;
    // (they read faster than that: what the line before still had to come comes now, if they had said most of it)
    if (was?.story === story && was.rest.length && (over || c?.i === was.i + 1) && now() - was.starts > was.long * MOST) play(was.rest[0]);
    if (!reading || !c?.say) return;
    const say = c.say;
    if (sofar.current.story !== story) sofar.current = { story, easy: 0, took: 0 };
    // (not from the first: some start with the clapperboard, some after it)
    if (was?.story === story && was.i > 0 && c.i === was.i + 1) sofar.current = { story, ...readOne(sofar.current, was.easy, c.starts - was.starts) };
    const speed = pace ?? paceOf(sofar.current);
    const easy = bitsMs(bitsOf(zh ? say.zh : say.en, zh));
    const here = { story, i: c.i, starts: c.starts, easy, long: easy / speed, rest: cues.filter((x) => x.line === c.i) };
    onLine.current = here;
    const timers = here.rest.flatMap((x) => {
      const wait = c.starts + heardAt(x, say, zh) / speed - now();
      // (a screen that comes in the middle of a line missed it)
      return wait > -1200 ? [window.setTimeout(() => ((here.rest = here.rest.filter((y) => y !== x)), play(x)), Math.max(0, wait))] : [];
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading, zh, over]);

  // the place: behind the curtain, then all around
  const place = useRef<Place | null>(null);
  const [up, setUp] = useState(0);
  useEffect(() => {
    if (!st || !near || !on) return;
    let gone = false;
    let mine: Place | null = null;
    void fetchFoley().then((f) => {
      const b = bus();
      if (gone || !f || !b) return;
      mine = place.current = new Place(b, st.beds, f);
      if (import.meta.env.DEV) ((window as unknown as { __dmPlace?: unknown[] }).__dmPlace ??= []).push([st.beds.map(([x]) => x).join("+"), Math.round(performance.now())]);
      setUp((n) => n + 1);
    });
    return () => {
      gone = true;
      mine?.stop(2.4);
      if (place.current === mine) place.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, !!st, near, on, life]);
  useEffect(() => {
    place.current?.to(v.phase === "act" ? 1 : 0.36, v.phase === "act" ? 2.4 : 3.5);
  }, [v.phase, up]);

  // each step's sounds, as the act gets to it, one after another
  const step = stepOf(v, c);
  const turned = v.phase === "act" && !!v.twist;
  useEffect(() => {
    if (!st || v.phase !== "act") return;
    const once = (key: string) => !said.current.has(`${story}|${key}`) && !!said.current.add(`${story}|${key}`);
    const list: string[] = [];
    const twisted = turned && once("twist");
    if (twisted) list.push(...st.twist);
    if (once(`${step}`)) list.push(...st.steps[step]);
    if (!list.length) return;
    const began = c?.at || v.endsAt - v.actMs;
    // (a screen that comes in the middle of a step missed them)
    if (now() - began > 7000) return;
    const timers: number[] = [];
    // the first after the slate, the twist's once it has been told, the others as their step begins
    const from = twisted ? (c?.twistUntil ? c.twistUntil - 300 : now() + STING_MS) : step === 0 ? began + 2700 : began + 320;
    const go = () => {
      // 名场面: the step is read out first, and then it happens
      const left = voiceLeft();
      if (left > 0 && !twisted) return void timers.push(window.setTimeout(go, left + 140));
      let at = 0;
      for (const name of list) {
        timers.push(window.setTimeout(() => fire(name), at));
        at += floor(name) * 1000;
      }
    };
    timers.push(window.setTimeout(go, Math.max(0, from - now())));
    return () => timers.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, !!st, v.phase, step, turned]);

  // and now and then, something of the place's own (never over the narrator, or on top of a step's)
  useEffect(() => {
    if (!st?.now.length || v.phase !== "act" || !on) return;
    let id = 0;
    let before = "";
    const wait = () => {
      id = window.setTimeout(() => {
        if (voiceLeft() <= 0 && performance.now() - last.current > 3500) {
          const others = st.now.filter((x) => x !== before);
          const name = (others.length ? others : st.now)[Math.floor(Math.random() * (others.length || st.now.length))];
          before = name;
          fire(name, true);
        }
        wait();
      }, 9000 + Math.random() * 13_000);
    };
    wait();
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, !!st, v.phase, on]);
}
