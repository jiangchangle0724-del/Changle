/** 接头暗号 on the night the year turns: the rain has stopped, gold comes down instead, and there are fireworks over the city. */
import { useEffect, useState } from "react";
import { nyeNow } from "../../router";
import { GLASS_MS } from "../../shared/passphrase/rules";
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
  // (the seconds go with what they were counted for: what comes next begins at none, from its first picture on)
  const [at, setAt] = useState({ key, s: 0 });
  useEffect(() => {
    if (!key) return;
    const from = performance.now();
    const t = window.setInterval(() => {
      const s = Math.floor((performance.now() - from) / 5000) * 5;
      setAt((was) => (was.key === key && was.s === s ? was : { key, s }));
    }, 1000);
    return () => window.clearInterval(t);
  }, [key]);
  return key && at.key === key ? slowSays(phase, at.s, lastDay()) : null;
}

/** Comes back with another picture at each of these times, by the clock `now` goes by. (A phone that was put away has had its timers stand still: it looks again as it comes back.) */
function useAt(times: number[], now: () => number) {
  const [n, again] = useState(0);
  useEffect(() => {
    const look = () => again((x) => x + 1);
    const timers = times.map((at) => at - now()).filter((ms) => ms > 0).map((ms) => window.setTimeout(look, ms + 20));
    document.addEventListener("visibilitychange", look);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      document.removeEventListener("visibilitychange", look);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [times.join(), n]);
}

/** Is it that time yet? (missing: it isn't going to be) */
export function useDue(at: number | undefined, now: () => number): boolean {
  useAt(at === undefined ? [] : [at], now);
  return at !== undefined && now() >= at;
}

/** How long everybody is told that somebody has turned the sand-glass over, and from when on it has nearly run out. */
const TOLD_MS = 6000;
const LATE_MS = 10_000;
/** What headquarters says of a sand-glass that is running (0: there is none). `turned`: somebody who had to wait has turned it over. */
export function useGlass(endsAt: number, turned: boolean, now: () => number): "glass-on" | "glass-ten" | null {
  useAt(endsAt ? [endsAt - GLASS_MS + TOLD_MS, endsAt - LATE_MS, endsAt] : [], now);
  const left = endsAt - now();
  return !endsAt || left <= 0 ? null : left <= LATE_MS ? "glass-ten" : turned && left > GLASS_MS - TOLD_MS ? "glass-on" : null;
}
