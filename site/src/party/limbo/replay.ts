import { useCallback, useEffect, useRef, useState } from "react";
import type { LimboBar, LimboKind, LimboView } from "../../shared/protocol";
import { brief, type Word } from "./Backdrop";

/**
 * 精彩回放: every turn is kept as the phone measured it, moment by moment, and once the game is over the
 * stage plays the best of them again. The one who leaned never saw it: the phone was on their chest.
 * It stays in the page (a few numbers a turn) and goes with the game.
 */

/** A moment of a lean: when (ms from the tape's start), how far back, how far to the side (degrees). */
export type Beat = [t: number, lean: number, side: number];
export type Clip = { who: string; angle: number; kind: LimboKind; side: number; how: "pass" | "fail" | "fall"; path: Beat[]; /** the furthest back they got */ top: number; /** how much they shook over the last three seconds (`shake`) */ shook: number };
export type Highlight = Clip & { title: [zh: string, en: string] };

/** How much of a lean is played again, and how far apart its moments are. */
const KEEP_MS = 3000;
const STEP_MS = 40;
/** A bar's own time is up before this: all of a lean is there while it goes on. */
const ALL_MS = 16_000;
/** Of a long one: the way down up to a moment after they got there, and the end of it. */
const DOWN_MS = 1500;
const THERE_MS = 200;
/** Somebody first heard of halfway back (another phone's reading, a few times a second) got there from standing in about this long. */
const IN_MS = 380;

/** The moments from one time to another, with one right on each (somebody holding still has none of their own in between). */
function between(p: Beat[], from: number, to: number): Beat[] {
  const at = (t: number): Beat => {
    const [, lean, side] = beatAt(p, t);
    return [t, lean, side];
  };
  return [at(from), ...p.filter((b) => b[0] > from && b[0] < to), at(to)];
}

/**
 * What of a lean (over at `t`) is played again: three seconds. All of it, less the standing about before it,
 * if it was no longer; if they were down there for longer, the way down and the last of it. They hardly
 * moved in between, and the last three seconds alone could be somebody holding still.
 */
function best(p: Beat[], t: number, top: number, how: Clip["how"]): Beat[] {
  // (not more than a moment of standing there before it)
  const off = p.findIndex((b) => b[1] > 4);
  const start = Math.max(p[0][0], p[Math.max(0, off - 1)][0] - 260);
  // (over backwards: it's the end that counts)
  if (how === "fall" || t - start <= KEEP_MS) return between(p, Math.max(start, t - KEEP_MS), t);
  const there = p.find((b) => b[1] >= top * 0.85)![0];
  const till = there + THERE_MS;
  const last = t - (KEEP_MS - DOWN_MS - THERE_MS);
  if (till > last - STEP_MS) return between(p, t - KEEP_MS, t);
  const skip = last - STEP_MS - till;
  return [...between(p, Math.max(start, there - DOWN_MS), till).map(([a, l, s]): Beat => [a + skip, l, s]), ...between(p, last, t)];
}

export function makeTape() {
  const running = new Map<string, Beat[]>();
  /** whose first moments are gone already */
  const long = new Set<string>();
  let clips: Clip[] = [];
  return {
    /** Where somebody is just now. */
    beat(who: string, t: number, lean: number, side = 0) {
      let p = running.get(who);
      if (!p) running.set(who, (p = []));
      const last = p[p.length - 1];
      if (last && t - last[0] < STEP_MS) return;
      p.push([t, lean, side]);
      while (p.length > 2 && t - p[1][0] > ALL_MS) {
        p.shift();
        long.add(who);
      }
    },
    /** That's their turn over, and how it went. (A moving bar is left out: without it moving along, its replay would make no sense.) */
    done(who: string, at: Pick<Clip, "angle" | "kind" | "side" | "how">, t: number) {
      const p = running.get(who);
      const cut = long.delete(who);
      running.delete(who);
      if (!p?.length || at.kind === "moving") return;
      if (!cut && p[0][1] > 4) p.unshift([p[0][0] - IN_MS, 0, 0]);
      const top = Math.max(...p.map((b) => b[1]));
      // (stood there all the while: nothing to see)
      if (top < 6) return;
      const of = best(p, t, top, at.how);
      const path = of.map(([a, l, s]): Beat => [a - of[0][0], l, s]);
      if (path.length < 2 || path[path.length - 1][0] < 300) return;
      clips.push({ who, ...at, path, top, shook: shake(between(p, Math.max(p[0][0], t - KEEP_MS), t)) });
      if (clips.length > 90) clips.shift();
    },
    /** That one doesn't count: it is as if it hadn't begun. */
    drop(who: string) {
      running.delete(who);
      long.delete(who);
    },
    clear() {
      running.clear();
      long.clear();
      clips = [];
    },
    clips: () => clips,
  };
}
export type Tape = ReturnType<typeof makeTape>;

/**
 * The same at a table: everybody's, from where their phones say they are (a few times a second), and this
 * phone's own player's from its sensor (`mine`). `live`: the bar is up and open; `own` is each one's angle at it.
 */
export function useNetTape(v: LimboView, live: boolean, bar: LimboBar, own: (id: string) => number, mine?: { id: string; lean: number; side: number } | null) {
  const tape = useRef(makeTape());
  const told = useRef(new Set<string>());
  const blind = v.mode === "blind";
  const at = useRef(own);
  at.current = own;
  useEffect(() => {
    if (v.phase !== "ready") return;
    tape.current.clear();
    told.current.clear();
  }, [v.phase]);
  const mineId = mine?.id;
  useEffect(() => {
    if (!live || blind) return;
    const t = performance.now();
    for (const [id, deg] of Object.entries(v.leans ?? {})) if (id !== mineId && !v.passed.includes(id) && !v.failed.includes(id)) tape.current.beat(id, t, deg);
  }, [live, blind, v.leans, v.passed, v.failed, mineId]);
  const lean = mine?.lean ?? 0;
  const side = mine?.side ?? 0;
  useEffect(() => {
    if (mineId) tape.current.beat(mineId, performance.now(), lean, side);
  }, [mineId, lean, side]);
  useEffect(() => {
    if (blind || v.phase === "ready") return;
    for (const how of ["pass", "fail"] as const)
      for (const id of how === "pass" ? v.passed : v.failed) {
        const key = `${v.startAt}|${id}`;
        if (told.current.has(key)) continue;
        told.current.add(key);
        tape.current.done(id, { angle: at.current(id), kind: bar.kind, side: bar.kind === "tilt" ? bar.side : 0, how: how === "fail" && v.fell?.includes(id) ? "fall" : how }, performance.now());
      }
  }, [blind, v.phase, v.startAt, v.passed, v.failed, v.fell, bar]);
  return tape;
}

/** How much somebody shook: all their moving about, less the way there. */
export const shake = (path: Beat[]) => {
  let all = 0;
  for (let i = 1; i < path.length; i++) all += Math.abs(path[i][1] - path[i - 1][1]);
  const l = path.map((b) => b[1]);
  return all - (Math.max(...l) - Math.min(...l));
};

/** The two funniest turns of the game and its deepest, each somebody else's if it can be. */
export function highlights(clips: Clip[]): Highlight[] {
  const out: Highlight[] = [];
  const take = (title: [string, string], from: Clip[]) => {
    const fresh = from.filter((c) => !out.some((o) => o.path === c.path));
    const c = fresh.find((x) => !out.some((o) => o.who === x.who)) ?? fresh[0];
    if (c) out.push({ ...c, title });
  };
  // (of two bars as deep, the later one: that one decided something)
  const passes = clips.filter((c) => c.how === "pass").reverse().sort((a, b) => b.angle - a.angle);
  take(["最深的一杆", "The deepest"], passes);
  const fun: [[string, string], Clip[]][] = [
    [["最惨的一摔", "The great fall"], clips.filter((c) => c.how === "fall").sort((a, b) => b.top - b.angle - (a.top - a.angle))],
    [["就差一点", "So close"], clips.filter((c) => c.how === "fail" && c.angle - c.top < 9).sort((a, b) => a.angle - a.top - (b.angle - b.top))],
    [["最抖的一杆", "The shakiest"], passes.filter((c) => c.shook > 12).sort((a, b) => b.shook - a.shook)],
  ];
  for (const [title, from] of fun) if (out.length < 3) take(title, from);
  // the laughs first, and the deepest to finish on
  return passes.length ? [...out.slice(1), out[0]] : out;
}

/**
 * The same in the order the film has them (film/): as the evening went, the shallow bars first, and the last one
 * (the deepest anyone got under) still last. Whoever is no longer here isn't in it.
 */
export function inOrder(clips: Highlight[], here: (id: string) => boolean = () => true): Highlight[] {
  const all = clips.filter((c) => here(c.who));
  return [...all.slice(0, -1).sort((a, b) => a.angle - b.angle), ...all.slice(-1)];
}

/** Where a lean was at `t` (ms), between the moments that were kept. */
export function beatAt(path: Beat[], t: number): Beat {
  if (t <= path[0][0]) return path[0];
  const i = path.findIndex((b) => b[0] >= t);
  if (i < 0) return path[path.length - 1];
  const [a, b] = [path[i - 1], path[i]];
  const k = (t - a[0]) / Math.max(1, b[0] - a[0]);
  return [t, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** The champion has the stage first, and between rounds; how long the bar's stripes take to wipe across (the picture changes behind them); and how long how it went is shown. */
const FIRST_MS = 4200;
const REST_MS = 9000;
export const WIPE_MS = 660;
const HOW_MS = { pass: 3400, fail: 2500, fall: 3200 };
/** The last of a lean that ended badly goes by slowly. */
const SLOW_MS = 450;
/** Then the champion keeps the stage: a phone left lying there needn't go on all night. */
const ROUNDS = 3;

export type Take = { clip: Highlight; stage: "lean" | "how"; lean: number; side: number };

/**
 * Plays them, for as long as `on`: the champion, a wipe, the first one leaning as they did and how it
 * went, a wipe, the next... `cut` goes up each time the picture jumps, `wipe` as each wipe begins.
 */
export function useReplay(on: boolean, list: () => Highlight[]) {
  const [take, setTake] = useState<Take | null>(null);
  const [cut, setCut] = useState(0);
  const [wipe, setWipe] = useState(0);
  const pick = useRef(list);
  pick.current = list;
  const showing = useRef(false);
  const show = useCallback((t: Take | null) => {
    if (!t && !showing.current) return;
    showing.current = !!t;
    setTake(t);
    setCut((c) => c + 1);
  }, []);
  useEffect(() => {
    if (!on) return;
    const clips = pick.current();
    if (!clips.length) return;
    let timer = 0;
    let raf = 0;
    const wait = (ms: number, then: () => void) => {
      timer = window.setTimeout(then, ms);
    };
    const wiped = (then: () => void) => {
      setWipe((w) => w + 1);
      wait(WIPE_MS / 2, then);
    };
    const play = (i: number, round: number) => {
      const clip = clips[i];
      if (!clip) {
        show(null);
        if (round + 1 < ROUNDS) wait(REST_MS, () => wiped(() => play(0, round + 1)));
        return;
      }
      const end = clip.path[clip.path.length - 1][0];
      const first = clip.path[0];
      show({ clip, stage: "lean", lean: first[1], side: first[2] });
      let t = 0;
      let was = performance.now();
      const frame = () => {
        const now = performance.now();
        t += (now - was) * (clip.how !== "pass" && end - t < SLOW_MS ? 0.45 : 1);
        was = now;
        if (t >= end) {
          const last = clip.path[clip.path.length - 1];
          setTake({ clip, stage: "how", lean: last[1], side: last[2] });
          wait(HOW_MS[clip.how], () => wiped(() => play(i + 1, round)));
          return;
        }
        const b = beatAt(clip.path, t);
        setTake({ clip, stage: "lean", lean: b[1], side: b[2] });
        raf = requestAnimationFrame(frame);
      };
      // (a breath on the first picture before it moves)
      wait(500, () => {
        was = performance.now();
        frame();
      });
    };
    wait(FIRST_MS, () => wiped(() => play(0, 0)));
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      show(null);
    };
  }, [on, show]);
  return { take, cut, wipe };
}

/** What a replay writes on the sky. */
export function takeWord({ clip, stage, lean }: Take, name: string, zh: boolean): Word {
  const over = `${zh ? "回放" : "Replay"} · ${clip.title[zh ? 0 : 1]} · ${brief(name)}`;
  if (stage === "lean") return { text: `${Math.round(lean)}°`, id: `re-${clip.title[1]}`, fit: "88°", tone: takeLight({ clip, stage, lean, side: 0 }).flood ? "night" : "moon", className: "tabular", over };
  // (a near miss: by how much; one who was deep enough shook or tilted wrong)
  const short = Math.round(clip.angle - clip.top);
  const text = clip.how === "pass" ? (zh ? "过了" : "Under!") : clip.how === "fall" ? (zh ? "摔了" : "Splash!") : short > 0 ? (zh ? `差 ${short}°` : `${short}° short`) : zh ? "没过" : "Missed";
  return { text, id: `re-${clip.title[1]}-how`, tone: clip.how === "pass" ? "gel" : "stop", enter: "slam", over };
}
/** And the light it is in: up with the lean, all lit at the bar, red once it's much too far. */
export function takeLight({ clip, stage, lean }: Take): { near: number; flood: number; tone: "gel" | "stop" } {
  if (stage === "how") return { near: 0, flood: 0, tone: "gel" };
  const far = clip.how === "fall" && lean > clip.angle + 13;
  return { near: Math.max(0, Math.min(1, lean / clip.angle)) * 0.86, flood: far || lean >= clip.angle ? 1 : 0, tone: far ? "stop" : "gel" };
}
