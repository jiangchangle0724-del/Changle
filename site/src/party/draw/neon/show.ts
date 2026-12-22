import type { Ink } from "../Replay";
import { INK_ERASER } from "../../../shared/protocol";
import type { Look } from "./neon";
import { CALM } from "./neon";

/*
 * What happens to the lights at the big moments of 你画我猜, as plain sums over time: each function
 * says what the board looks like so many milliseconds in, and false once it is over. Nothing here
 * draws or keeps time, so the tests can walk through them.
 *
 * Nobody is dazzled: a light goes on or off at most three times in any second, and with reduced
 * motion the sign simply comes on.
 */

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** how far from a to b, 0..1 */
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const out = (x: number) => 1 - (1 - x) ** 3;

/** the light runs along the drawing from here to here (ms): the tune plays in step with it (tune.ts) */
export const RUN: [number, number] = [620, 2620];
/** the whole show, and the moment the sign is fully lit */
export const ON_MS = 3500;
export const FULL_MS = RUN[1];

/**
 * Somebody got it. The power goes; the sign hangs there as cold glass; then light runs through it in
 * the order it was drawn, and at the end all of it comes on, brighter than it ever was.
 */
export function lightsOn(ms: number, color: string): { look: Partial<Look>; going: boolean } {
  const full = part(ms, RUN[1], RUN[1] + 90);
  const after = part(ms, RUN[1] + 90, RUN[1] + 900);
  const dark = part(ms, 0, 110);
  // one short breath of light while the power tries again
  const breath = ms > 380 && ms < 470 ? 0.4 : 0;
  const lit = ms < RUN[0] ? Math.max(1 - out(dark), breath) : 1 + full * (0.95 - 0.5 * out(after));
  const head = ms < RUN[0] ? -1 : part(ms, RUN[0], RUN[1]) * 1.12 - 0.06;
  return {
    look: {
      lit,
      head: ms >= RUN[1] + 90 ? -1 : head,
      wide: 0.07,
      gain: ms > RUN[0] && ms < RUN[1] + 60 ? 1.5 * (1 - part(ms, RUN[1] - 80, RUN[1] + 60)) : 0,
      ahead: ms < RUN[0] ? 1 : full,
      behind: ms < RUN[0] ? 1 : 0.92 + 0.08 * full,
      frame: ms < RUN[1] ? 0.5 * (1 - out(dark)) : 0.9 * out(part(ms, RUN[1], RUN[1] + 260)),
      frameColor: color,
      fuse: ms < RUN[1] ? CALM.fuse : 1,
      tip: 0,
      spill: 0.75 + 0.75 * full - 0.2 * after,
      haze: 0.16 + 0.2 * full - 0.12 * out(after),
      room: ms < RUN[1] ? 1 - 0.45 * dark : 0.55 + 0.45 * full,
      gelLight: ms < RUN[1] ? CALM.gelLight * (1 - dark) : CALM.gelLight * full,
      gel: color,
    },
    going: ms < ON_MS,
  };
}

/** The lit sign once the show is over (or straight away: a tap skipped it, or reduced motion). */
export const lit = (color: string): Partial<Look> => lightsOn(ON_MS, color).look;

export const OFF_MS = 1250;

/** Nobody got it: the sign stutters twice and shorts out; its last light goes out slowly. */
export function lightsOff(ms: number): { look: Partial<Look>; going: boolean; pop: boolean } {
  const dips = [
    [90, 170, 0.35],
    [420, 520, 0.2],
  ];
  let lit = 1;
  for (const [a, b, low] of dips) if (ms >= a && ms < b) lit = low;
  const popped = ms >= 700;
  if (popped) lit = 0.32 * (1 - out(part(ms, 700, 1150)));
  return {
    look: {
      lit,
      head: -1,
      gain: 0,
      ahead: 1,
      behind: 1,
      frame: popped ? 0 : 0.4 * lit,
      frameColor: "#ff4d6d",
      fuse: 1,
      tip: 0,
      spill: 0.75,
      haze: 0.16,
      room: popped ? 0.6 + 0.4 * part(ms, 900, OFF_MS) : 1,
    },
    going: ms < OFF_MS,
    pop: popped,
  };
}

/** Writing something in light: a digit of the countdown. It is written, stays, and goes. */
export function written(ms: number, whole: number): Partial<Look> {
  const on = part(ms, 0, 260);
  const off = ease(part(ms, whole - 150, whole));
  return { lit: 1.35 * (1 - off), head: on * 1.2 - 0.1, wide: 0.16, gain: on < 1 ? 1.2 : 0, ahead: on < 1 ? 0 : 1, behind: 1, spill: 0.95, haze: 0.22 };
}

/** The color most of a drawing is in, by how much of it there is: the room takes it when the sign comes on. */
export function mainColor(lines: readonly Ink[], fallback = "#ff5fa2"): string {
  const n = new Map<string, number>();
  for (const l of lines) {
    if (l.c === INK_ERASER) continue;
    let long = 0.02;
    for (let i = 2; i < l.p.length; i += 2) long += Math.hypot(l.p[i] - l.p[i - 2], l.p[i + 1] - l.p[i - 1]);
    n.set(l.c, (n.get(l.c) ?? 0) + long * (0.5 + l.w * 20));
  }
  let best = fallback;
  let most = 0;
  for (const [c, v] of n) if (v > most) [best, most] = [c, v];
  return best;
}
