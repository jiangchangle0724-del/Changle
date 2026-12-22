import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { gsap, reduced } from "../../../lib/anim";

/*
 * The show runs on the room's clock: every animation counts from the moment its phase began, so all
 * screens in the room land on the same beat, and one that joins halfway jumps to the right moment.
 */

export type Timeline = gsap.core.Timeline;

/** Whole seconds left until `endsAt` (0: no deadline). */
export function useCountdown(endsAt: number, now: () => number) {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const id = window.setInterval(() => bump((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now()) / 1000)) : 0;
}

/**
 * Build a timeline for this phase and start it where the room's clock says we are: a screen that
 * arrives late skips straight to the right moment (its sounds stay quiet). When the phase moves on
 * early (the host skipped ahead), the timeline jumps to its end first, so what it leaves is whole.
 */
export function usePhaseTimeline(build: (tl: Timeline, q: (sel: string) => HTMLElement[]) => void, root: RefObject<HTMLElement | null>, phaseAt: number, now: () => number, deps: unknown[]) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = gsap.utils.selector(el) as unknown as (sel: string) => HTMLElement[];
    const tl = gsap.timeline({ paused: true });
    build(tl, q);
    const at = () => Math.min(Math.max(0, (now() - phaseAt) / 1000), tl.duration());
    if (reduced()) {
      tl.progress(1, true);
      return () => {
        tl.kill();
      };
    }
    tl.time(at(), true);
    tl.play();
    // stay on the room's clock: a hidden tab or a slow frame lets the animation fall behind, and
    // every screen should land each beat together (skipped beats stay quiet)
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      const want = at();
      if (Math.abs(tl.time() - want) > 0.3) tl.time(want, true);
    };
    const id = window.setInterval(sync, 1000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
      tl.progress(1, true);
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * True once the room's clock passes `at` (null: not yet asked). A timeline's own callbacks are
 * skipped when it jumps ahead (a late phone, reduced motion), so anything the layout depends on
 * also comes from the clock.
 */
export function usePassed(at: number | null, now: () => number) {
  const [, bump] = useState(0);
  const passed = at !== null && now() >= at;
  useEffect(() => {
    if (at === null || passed) return;
    const id = window.setTimeout(() => bump((n) => n + 1), Math.max(0, at - now()) + 250);
    return () => window.clearTimeout(id);
  }, [at, passed, now]);
  return passed;
}

/** Something at a moment in the timeline, only on the device it is for (a sound, the voice). */
export function cue(tl: Timeline, on: boolean, at: number, fn: () => void) {
  if (on) tl.call(fn, [], at);
}

/** A number on screen counting up inside a timeline (also right when the timeline is seeked). */
export function countUp(tl: Timeline, el: Element | null | undefined, from: number, to: number, at: number, duration: number) {
  if (!el) return;
  tl.fromTo(el, { textContent: from }, { textContent: to, snap: { textContent: 1 }, duration, ease: "power2.out" }, at);
}

/** A number a timeline can move that isn't a style: setting it runs `set` (also while seeking). */
export function dial(start: number, set: (v: number) => void) {
  let v = start;
  return {
    get v() {
      return v;
    },
    set v(next: number) {
      v = next;
      set(next);
    },
  };
}
export type Dial = ReturnType<typeof dial>;
