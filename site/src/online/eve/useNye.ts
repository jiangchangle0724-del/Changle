import { useEffect, useState } from "react";
import { hereOffset } from "../../lib/here";
import { PREVIEW_MS } from "../../party/dj/midnight/clock";
import { eveKey, stepAfter, stepNow, type EveShow, type EveStep } from "../../shared/eve";
import { useStore } from "../../store";
import { useRoom } from "../RoomContext";
import { isTv, onTv } from "../onTv";

/** New Year's Eve, from this long before the midnight here till this long after it (s): the program can be put together, tried out, or played once more. */
const FROM_S = 44 * 3600;
const TILL_S = 5 * 3600;

export type Nye = { key: string; y: number; /** the midnight here, server time */ at: number; /** whole seconds to go; 0 and less: since */ left: number };

function nyeAt(now: number): Nye | null {
  const t = now + PREVIEW_MS;
  const off = hereOffset(t);
  // (the 1 January nearest to now)
  const y = new Date(t + off * 60_000 + 20 * 86_400_000).getUTCFullYear();
  const at = Date.UTC(y, 0, 1) - off * 60_000;
  const left = Math.ceil((at - t) / 1000);
  return left <= FROM_S && left > -TILL_S ? { key: `nye${y}`, y, at: at - PREVIEW_MS, left } : null;
}

/** The new year's midnight near now where this screen is, or null on any other day; a tick on each whole second. */
export function useNye(): Nye | null {
  const { now } = useRoom();
  const [near, setNear] = useState(() => nyeAt(now()));
  useEffect(() => {
    let id = 0;
    const step = () => {
      const t = now();
      const n = nyeAt(t);
      setNear((was) => (was?.key === n?.key && was?.left === n?.left ? was : n));
      id = window.setTimeout(step, n ? 1000 - (((t - n.at) % 1000) + 1000) % 1000 + 12 : 60_000);
    };
    step();
    document.addEventListener("visibilitychange", step);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", step);
    };
  }, [now]);
  return near;
}
/** (a render that only wants to know whether it is that day) */
export const nyeNear = (now: number) => !!nyeAt(now) && !!eveKey(now + PREVIEW_MS);

/** Whose word it is that a step is over, or that the last wishes may go: a big screen's; without one, the host's phone's. Null: somebody else's. */
export function useRuns(): { done: (show: EveShow) => void; rest: () => void } | null {
  const { room, me, screen, act } = useRoom();
  if (!room) return null;
  if (screen || isTv(room, me)) return { done: (show) => act({ a: "tv", done: show.n }), rest: () => act({ a: "tv", rest: true }) };
  if (room.host === me && !onTv(room)) return { done: (show) => act({ a: "show", go: "next", n: show.n }), rest: () => act({ a: "show", go: "rest" }) };
  return null;
}

/** How long a step has been going on by the table's clock (s; under 0: it is about to begin). */
export function useSince(at: number, every = 250): number {
  const { now } = useRoom();
  const [s, setS] = useState(() => (now() - at) / 1000);
  useEffect(() => {
    const look = () => setS((now() - at) / 1000);
    look();
    const id = window.setInterval(look, every);
    return () => window.clearInterval(id);
  }, [at, now, every]);
  return s;
}

/** The step that is on here: with the film's last second the year begins on this screen too, to the moment (the table says so a little later). */
export function useStep(show: EveShow | undefined): EveStep | undefined {
  const { now } = useRoom();
  const [, again] = useState(0);
  const zero = show?.step === "film" ? show.zero : undefined;
  useEffect(() => {
    if (zero === undefined) return;
    let id = 0;
    const look = () => {
      const ms = zero - now();
      if (ms <= 0) again((n) => n + 1);
      // (the table's clock may be set right meanwhile)
      else id = window.setTimeout(look, ms > 3000 ? ms - 2000 : ms > 60 ? ms - 30 : ms + 1);
    };
    look();
    return () => window.clearTimeout(id);
  }, [zero, now]);
  return show && stepNow(show, now());
}

/** When a film this long begins, so that it ends at midnight: 23:55 */
export function filmFrom(secs: number): string {
  const s = 86_400 - Math.round(secs);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
}

/** What each step is called, for whoever runs the evening. */
export const STEP_NAMES: Record<EveStep, { zh: string; en: string }> = {
  sky: { zh: "倒数和烟花", en: "Countdown and fireworks" },
  lamps: { zh: "放天灯", en: "Sky lanterns" },
  film: { zh: "短片", en: "Our film" },
  words: { zh: "结语", en: "A few words" },
  toast: { zh: "一起干杯", en: "The toast" },
  sing: { zh: "大合唱", en: "Sing along" },
  bye: { zh: "合影", en: "A photo together" },
};
/** The one after this one, as the table would have it (`stepAfter`), for the button that goes there. */
export function useNext(show: EveShow | undefined): EveStep | null {
  const { room } = useRoom();
  const eve = room?.eve;
  if (!show || !eve) return null;
  return stepAfter(show.step, { lamps: Object.fromEntries(eve.lamps.map((l) => [l.id, { t: "" }])), has: eve.has, show }, onTv(room));
}
export const useZh = () => useStore().lang === "zh";
