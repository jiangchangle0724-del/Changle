import { useEffect, useRef } from "react";
import { reduced } from "../../lib/anim";

/** From the first beat: at least this long, and at most this long, whatever they do (ms). */
const LEAST = 2300;
const MOST = 5200;

/**
 * The table beating the drum for the crown. It starts at the first beat; a table going at it hard gets
 * its king in a couple of seconds, a shy one a little later. Nobody can miss it and nobody waits long.
 */
export function useDrumming(on: boolean, done: () => void) {
  const first = useRef(0);
  const peak = useRef(0);
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    first.current = 0;
    peak.current = 0;
    if (!on) return;
    const id = window.setInterval(() => {
      if (!first.current) return;
      const t = performance.now() - first.current;
      if (t > (reduced() ? 700 : peak.current >= 0.95 ? LEAST : MOST)) {
        window.clearInterval(id);
        end.current();
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [on]);
  return {
    hit: (power: number) => {
      if (!first.current) first.current = performance.now();
      peak.current = Math.max(peak.current, power);
    },
  };
}
