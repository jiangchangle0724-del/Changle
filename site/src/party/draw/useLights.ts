import { useCallback, useEffect, useMemo, useRef } from "react";
import { reduced, setLight } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { CALM, type Neon } from "./neon/neon";
import { FULL_MS, lightsOff, lightsOn, lit } from "./neon/show";
import type { Ink } from "./Replay";
import { drawSound } from "./sound";
import { tuneOf } from "./tune";

/** a place on one of the drawing's lines */
function anywhere(lines: readonly Ink[]): { x: number; y: number; c: string } | null {
  const drawn = lines.filter((l) => l.p.length >= 2 && l.c.startsWith("#"));
  if (!drawn.length) return null;
  const l = drawn[Math.floor(Math.random() * drawn.length)];
  const k = Math.floor((Math.random() * l.p.length) / 2) * 2;
  return { x: l.p[k], y: l.p[k + 1], c: l.c };
}

/** So many sparks off the drawing's own lines, in their colors. */
export function sparks(neon: Neon, lines: readonly Ink[], many: number) {
  for (let i = 0; i < many; i++) {
    const at = anywhere(lines);
    if (at) neon.spark({ x: at.x, y: at.y, vx: (Math.random() - 0.5) * 320, vy: -60 - Math.random() * 260, life: 0.7 + Math.random() * 0.9, size: 1.1 + Math.random() * 0.8, bright: 1.2, color: at.c, board: true });
  }
}

/**
 * The lights at the big moments of 你画我猜, with their sounds and sparks (neon/show.ts says what they
 * look like). The same on one phone, on every phone at an online table and on the big screen; `soft` on
 * the phones that only join in with the tune.
 */
export function useLights(neon: Neon | null, gel: string, soft = false) {
  const stopTune = useRef<(chord: boolean) => void>(() => {});
  const skip = useRef<() => void>(() => {});
  useEffect(() => () => stopTune.current(false), []);

  /** The wall as it is between rounds: the tube round the board glowing, nothing going on. */
  const calm = useCallback(() => {
    stopTune.current(false);
    skip.current = () => {};
    setLight(gel);
    if (!neon) return;
    neon.tick = null;
    Object.assign(neon.look, CALM, { gel, frameColor: gel });
    neon.wake();
  }, [neon, gel]);

  /**
   * Somebody got it: the power goes, light runs through the drawing to its tune, and the sign comes on.
   * `full` is called once, the moment it does.
   */
  const on = useCallback(
    (lines: readonly Ink[], color: string, full: () => void) => {
      let done = false;
      const fullOn = () => {
        if (done) return;
        done = true;
        setLight(color, 0.5);
        haptic([18, 30, 40]);
        if (neon && !reduced()) sparks(neon, lines, 46);
        full();
      };
      if (!neon || reduced()) {
        sfx.correct();
        if (neon) {
          neon.set(lines, true);
          neon.tick = null;
          Object.assign(neon.look, lit(color));
          neon.wake();
        }
        const t = window.setTimeout(fullOn, 120);
        skip.current = () => {
          window.clearTimeout(t);
          fullOn();
        };
        return;
      }
      neon.set(lines, true);
      stopTune.current = drawSound.tune(tuneOf(lines), soft);
      const t0 = performance.now();
      neon.tick = (now) => {
        const ms = now - t0;
        const { look, going } = lightsOn(ms, color);
        Object.assign(neon.look, look);
        if (ms >= FULL_MS) fullOn();
        return going;
      };
      skip.current = () => {
        if (done) return;
        stopTune.current(true);
        neon.tick = null;
        Object.assign(neon.look, lit(color));
        neon.wake(1600);
        fullOn();
      };
      neon.wake();
    },
    [neon, soft],
  );

  /** Nobody got it: the sign shorts out in a shower of sparks. `end` is called when it's dark. */
  const off = useCallback(
    (lines: readonly Ink[], end: () => void) => {
      if (!neon || reduced()) {
        if (neon) {
          neon.tick = null;
          Object.assign(neon.look, { lit: 0.12, frame: 0 });
          neon.wake();
        }
        end();
        return;
      }
      drawSound.short();
      const t0 = performance.now();
      let popped = false;
      let ended = false;
      neon.tick = (now) => {
        const { look, going, pop } = lightsOff(now - t0);
        Object.assign(neon.look, look);
        if (pop && !popped) {
          popped = true;
          haptic([40, 30, 80]);
          for (let i = 0; i < 26; i++) {
            const at = anywhere(lines) ?? { x: Math.random(), y: 0 };
            neon.spark({ x: at.x, y: at.y, vx: (Math.random() - 0.5) * 260, vy: -20 - Math.random() * 160, life: 0.5 + Math.random() * 0.8, bright: 1.4, board: true });
          }
        }
        if (!going && !ended) {
          ended = true;
          end();
        }
        return going;
      };
      neon.wake();
    },
    [neon],
  );

  return useMemo(() => ({ calm, on, off, /** a tap during the show: straight to its end */ skip: () => skip.current(), hush: () => stopTune.current(false) }), [calm, on, off]);
}
