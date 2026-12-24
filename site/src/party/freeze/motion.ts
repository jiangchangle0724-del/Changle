import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * How a phone held in the hand judges itself in 木头人蹦迪.
 *
 * Each reading's strength is how far past a held-still phone it moves: acceleration of 1.7 m/s²
 * (gravity taken out) or turning at 75°/s counts as 1. The readings are smoothed over about 150 ms,
 * so one bump of the hand doesn't give you away but a step does (the old rule took two readings in a
 * row, 33 ms apart, and a twitch could do that). Like the webcam red-light-green-light games, which
 * loosen the bar for a player far from the camera, it learns this phone's own resting jitter in the
 * first 300 ms of the hold and raises the bar to 2.5 times that, at most 1.8: a phone whose sensor
 * reads noisy isn't caught for holding still, and someone still settling isn't let off for long.
 */
const ACC = 1.7;
const ROT = 75;
const SMOOTH_S = 0.15;
const LEARN_MS = 300;

type Reading = { acc: number; rot: number };
export type Prev = { x: number; y: number; z: number } | null;

/** One reading's strength: 1 is the most a still hand moves. */
export function strengthOf({ acc, rot }: Reading) {
  return Math.max(acc / ACC, rot / ROT);
}

export function readingOf(e: DeviceMotionEvent, prev: { p: Prev }): Reading {
  let acc = 0;
  const a = e.acceleration;
  if (a && a.x !== null && a.y !== null && a.z !== null) acc = Math.hypot(a.x, a.y, a.z);
  else {
    // phones without gravity taken out: how much the pull changed since the last reading
    const g = e.accelerationIncludingGravity;
    if (g && g.x !== null && g.y !== null && g.z !== null) {
      if (prev.p) acc = Math.hypot(g.x - prev.p.x, g.y - prev.p.y, g.z - prev.p.z) * 1.4;
      prev.p = { x: g.x, y: g.y, z: g.z };
    }
  }
  const r = e.rotationRate;
  const rot = r ? Math.hypot(r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0) : 0;
  return { acc, rot };
}

/**
 * The judge, as numbers: feed it each reading's strength and the time (ms); it says when the phone
 * moved. Kept apart from the sensor so the test can drive it.
 */
export function freezeJudge() {
  let ema = 0;
  let last = 0;
  let start = 0;
  let noise = 0;
  return {
    /** true when this reading gives the holder away */
    feed(strength: number, t: number) {
      if (!start) start = t;
      const dt = last ? Math.min(0.1, Math.max(0.001, (t - last) / 1000)) : 1 / 60;
      last = t;
      ema += (strength - ema) * (1 - Math.exp(-dt / SMOOTH_S));
      if (t - start < LEARN_MS) {
        noise = Math.max(noise, ema);
        return false;
      }
      return ema > Math.min(1.8, Math.max(1, noise * 2.5));
    },
    /** how still, 1 perfectly, 0 a dance move (for the meter) */
    get still() {
      return Math.max(0, Math.min(1, 1 - ema));
    },
  };
}

/**
 * While `on`, calls `onMove` once when the held phone moves. What it gives back is read every frame by
 * the club: how near it is to giving itself away (0 still, 1 caught), which shows as cracks.
 */
export function useFreezeWatch(on: boolean, onMove: () => void): RefObject<number> {
  const cb = useRef(onMove);
  cb.current = onMove;
  const shaky = useRef(0);
  useEffect(() => {
    shaky.current = 0;
    if (!on) return;
    const judge = freezeJudge();
    const prev = { p: null as Prev };
    let fired = false;
    const fn = (e: DeviceMotionEvent) => {
      const moved = judge.feed(strengthOf(readingOf(e, prev)), performance.now());
      // (a hand's own tremor shows nothing)
      shaky.current = Math.max(0, Math.min(1, (1 - judge.still - 0.3) / 0.7));
      if (moved && !fired) {
        fired = true;
        cb.current();
      }
    };
    window.addEventListener("devicemotion", fn);
    return () => {
      window.removeEventListener("devicemotion", fn);
      shaky.current = 0;
    };
  }, [on]);
  return shaky;
}

/** How much the phone in the hand is moving, 0 still to 1 dancing, read every frame (below 0 while off): the ready room's 团子 follows it. */
export function useEnergy(on: boolean): RefObject<number> {
  const energy = useRef(-1);
  useEffect(() => {
    if (!on) {
      energy.current = -1;
      return;
    }
    const prev = { p: null as Prev };
    let ema = 0;
    let last = 0;
    energy.current = 0.4;
    const fn = (e: DeviceMotionEvent) => {
      const t = performance.now();
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 1 / 60;
      last = t;
      const s = strengthOf(readingOf(e, prev));
      // up at once, down over a third of a second
      ema += (s - ema) * (1 - Math.exp(-dt / (s > ema ? 0.05 : 0.3)));
      energy.current = Math.max(0, Math.min(1, (ema - 0.35) / 2.2));
    };
    window.addEventListener("devicemotion", fn);
    return () => window.removeEventListener("devicemotion", fn);
  }, [on]);
  return energy;
}

/**
 * In the slow stretch (慢动作) the phone in the hand may move, but slowly. Smoothed over 250 ms, a
 * slow-motion dance (turning the hand under about 190°/s, pushing it under 4 m/s²) passes and an
 * ordinary dance move doesn't. Kept apart from the sensor so the test can drive it.
 */
const FAST = 2.5;
const FAST_SMOOTH_S = 0.25;
export function slowJudge() {
  let ema = 0;
  let last = 0;
  return {
    /** true when this reading is too fast */
    feed(strength: number, t: number) {
      const dt = last ? Math.min(0.1, Math.max(0.001, (t - last) / 1000)) : 1 / 60;
      last = t;
      ema += (strength - ema) * (1 - Math.exp(-dt / FAST_SMOOTH_S));
      return ema > FAST;
    },
  };
}

/** While `on`, calls `onFast` once when the phone in the hand moves too fast for slow motion. */
export function useSlowWatch(on: boolean, onFast: () => void) {
  const cb = useRef(onFast);
  cb.current = onFast;
  useEffect(() => {
    if (!on) return;
    const judge = slowJudge();
    const prev = { p: null as Prev };
    let fired = false;
    const fn = (e: DeviceMotionEvent) => {
      if (!fired && judge.feed(strengthOf(readingOf(e, prev)), performance.now())) {
        fired = true;
        cb.current();
      }
    };
    window.addEventListener("devicemotion", fn);
    return () => window.removeEventListener("devicemotion", fn);
  }, [on]);
}

/**
 * While the music plays, whether the phone in the hand is dancing: false once it has stayed about
 * as still as a held phone for `quietMs` (for a nudge, 动起来, like Joust's music that keeps
 * everyone moving). True while off.
 */
export function useDancing(on: boolean, quietMs = 4000) {
  const [dancing, setDancing] = useState(true);
  useEffect(() => {
    if (!on) {
      setDancing(true);
      return;
    }
    const prev = { p: null as Prev };
    let lastMove = performance.now();
    let ema = 0;
    const fn = (e: DeviceMotionEvent) => {
      ema = ema * 0.9 + strengthOf(readingOf(e, prev)) * 0.1;
      if (ema > 0.6) lastMove = performance.now();
    };
    const id = window.setInterval(() => setDancing(performance.now() - lastMove < quietMs), 400);
    window.addEventListener("devicemotion", fn);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("devicemotion", fn);
    };
  }, [on, quietMs]);
  return on ? dancing : true;
}
