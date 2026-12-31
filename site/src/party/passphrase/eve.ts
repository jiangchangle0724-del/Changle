/** 接头暗号 on the night the year turns: the rain has stopped, gold comes down instead, and there are fireworks over the city. */
import { useEffect, useRef, useState } from "react";
import { nyeNow } from "../../router";
import { slowSays } from "./say";
import type { Radio } from "./who";

/** Today in B.C. (UTC-7 all year: AGENTS.md), as 1231. */
const today = (ms: number) => {
  const d = new Date(ms - 7 * 3600e3);
  return (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};
/** December 31, and the day after it: whoever is still up plays on in the new year. */
export const isEve = (ms = nyeNow().getTime()) => [1231, 101].includes(today(ms));
/** (before midnight) */
export const lastDay = (ms = nyeNow().getTime()) => today(ms) === 1231;
/** The year that is coming, or has just come. */
export const newYear = (ms = nyeNow().getTime()) => new Date(ms - 7 * 3600e3 + 20 * 864e5).getUTCFullYear();

/** What headquarters says just now about somebody who takes their time. `key`: what they are at (null: nobody is). */
export function useSlow(phase: "call" | "pick", key: string | null): Radio | null {
  const [s, setS] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    setS(0);
    if (!key) return;
    from.current = performance.now();
    const t = window.setInterval(() => setS(Math.floor((performance.now() - from.current) / 5000) * 5), 1000);
    return () => window.clearInterval(t);
  }, [key]);
  return key ? slowSays(phase, s, lastDay()) : null;
}
