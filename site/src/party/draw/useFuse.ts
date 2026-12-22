import { useEffect, useRef, useState } from "react";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import type { Neon } from "./neon/neon";

const RED = "#ff4453";

/**
 * The round's clock (你画我猜): the tube round the board burns down like a fuse, throwing sparks where it
 * burns; the last ten seconds it is red and beats once a second. Returns the seconds left. It waits
 * while `running` is off and goes on from there; a new `round` starts it over. Online the table's
 * server says when it ends (`endsAt`, with this phone's `offset` to its clock), and nothing waits.
 */
export function useFuse(
  neon: Neon | null,
  { seconds, running, round, gel, onEnd, endsAt, offset = 0, quiet }: { seconds: number; running: boolean; round: number; gel: string; onEnd?: () => void; endsAt?: number; offset?: number; /** no ticking: the big screen ticks for the room */ quiet?: boolean },
): number {
  const [secs, setSecs] = useState(seconds);
  const left = useRef(seconds * 1000);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    left.current = seconds * 1000;
    setSecs(seconds);
  }, [seconds, round]);

  useEffect(() => {
    if (!running) return;
    const online = endsAt !== undefined;
    const from = online ? Math.max(0, Math.min(seconds * 1000, endsAt - (Date.now() + offset))) : left.current;
    setSecs(Math.ceil(from / 1000));
    const t0 = performance.now();
    const still = reduced();
    const fresh = from >= seconds * 1000 - 600;
    let raf = 0;
    let said = Math.ceil(from / 1000);
    let sparked = 0;
    const step = () => {
      const now = performance.now();
      const l = online ? Math.max(0, endsAt - (Date.now() + offset)) : Math.max(0, from - (now - t0));
      left.current = l;
      const whole = Math.ceil(l / 1000);
      const news = whole !== said;
      if (news) {
        said = whole;
        setSecs(whole);
        if (whole > 0 && whole <= 10 && !quiet) {
          sfx.countdown(whole);
          haptic(8);
        }
        if (!whole && !quiet) {
          sfx.timeUp();
          haptic([30, 40, 60]);
        }
      }
      if (neon && (!still || news || l === from)) {
        const last = l <= 10_000;
        const beat = 1 - ((l / 1000) % 1);
        // it fills up first (the round has just started), then burns
        const charge = fresh && !still ? Math.min(1, (now - t0) / 420) : 1;
        Object.assign(neon.look, {
          fuse: Math.min(l / (seconds * 1000), charge),
          frameColor: last ? RED : gel,
          frame: last && !still ? 0.26 + 0.6 * Math.exp(-beat * 4.5) : 0.3,
          tip: still || !l ? 0 : 1.5 + 0.35 * Math.sin(now * 0.05) + 0.25 * Math.sin(now * 0.131),
        });
        if (!still && now - sparked > (last ? 38 : 70)) {
          sparked = now;
          const at = neon.end();
          if (at) neon.spark({ ...at, vx: (Math.random() - 0.5) * 130, vy: -20 - Math.random() * 90, life: 0.22 + Math.random() * 0.4, size: 0.9, bright: 0.95, color: last ? "#ff8a6b" : "#ffcf6b" });
        }
        neon.wake(still ? 60 : 120);
      }
      if (!l) {
        if (neon) Object.assign(neon.look, { fuse: 0, tip: 0 });
        end.current?.();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      if (neon) neon.look.tip = 0;
    };
  }, [running, round, neon, seconds, gel, endsAt, offset, quiet]);

  return secs;
}
