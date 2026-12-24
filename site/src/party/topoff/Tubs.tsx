import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SIDES, type Side } from "../../shared/topoff/rules";
import { mlSay, sideName } from "./say";
import { aheadSound, pourSound } from "./sound";

const IN_MS = 1300;
/** What the tubs show: a trip's worth goes in as a stream, one team after the other, and a tub that takes the lead rings. */
export function useTubs(real: Record<Side, number>, sound: boolean, most: number, before?: Record<Side, number>) {
  const [ml, setMl] = useState(before ?? real);
  const [pouring, setPouring] = useState<Side[]>([]);
  const at = useRef(ml);
  const target = `${real.pink},${real.mint}`;
  useEffect(() => {
    const ids: number[] = [];
    const wait = (ms: number, f: () => void) => ids.push(window.setTimeout(f, ms));
    let from = 450;
    for (const s of SIDES) {
      if (real[s] <= at.current[s]) continue;
      const [was, to] = [at.current[s], real[s]];
      wait(from, () => {
        setPouring([s]);
        if (sound) pourSound(was / most, to / most, IN_MS);
      });
      wait(from + 180, () => {
        const o = s === "pink" ? "mint" : "pink";
        const led = at.current[s] > at.current[o];
        at.current = { ...at.current, [s]: to };
        setMl(at.current);
        if (!led && to > at.current[o] && at.current[o] > 0 && sound) wait(IN_MS - 200, aheadSound);
      });
      wait(from + IN_MS, () => setPouring([]));
      from += IN_MS + 250;
    }
    // (a trip taken back, a new game: no show)
    if (SIDES.some((s) => real[s] < at.current[s])) {
      at.current = { pink: Math.min(at.current.pink, real.pink), mint: Math.min(at.current.mint, real.mint) };
      setMl(at.current);
    }
    return () => {
      ids.forEach((i) => window.clearTimeout(i));
      setPouring([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return { ml, pouring };
}

/**
 * The two tubs side by side, with a line for every hundred. `pouring`: a stream is coming down into this one.
 * `win`: the fuller one at the end, lit. `solo`: one tub, for one person.
 */
const IN = "M22 18 L38 176 Q40 192 58 192 H142 Q160 192 162 176 L178 18 Z";
export function Tubs({ zh, ml, most, pouring = [], win = null, solo, under, big }: { zh: boolean; ml: Record<Side, number>; /** what would fill one to the top */ most: number; pouring?: Side[]; win?: Side | null; solo?: Side; under?: Partial<Record<Side, ReactNode>>; big?: boolean }) {
  return (
    <div className="tio-tubs" data-big={big || undefined} data-solo={solo || undefined}>
      {SIDES.filter((s) => !solo || s === solo).map((s) => (
        <section key={s} className="tio-tub" data-side={s} data-win={win === s || undefined} aria-label={`${solo ? "" : `${sideName(s, zh)} `}${mlSay(ml[s])}`}>
          <Tub share={Math.min(1, ml[s] / Math.max(1, most))} pouring={pouring.includes(s)} />
          <b className="tabular" aria-hidden="true">
            {ml[s]}
            <small> ml</small>
          </b>
          {!solo && <span aria-hidden="true">{sideName(s, zh)}</span>}
          {under?.[s]}
        </section>
      ))}
    </div>
  );
}

function Tub({ share, pouring }: { share: number; pouring: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 -70 200 270" aria-hidden="true" data-pour={pouring || undefined}>
      <defs>
        <clipPath id={`${id}in`}>
          <path d={IN} />
        </clipPath>
      </defs>
      {pouring && <path className="tio-stream" d={`M150 -70 Q112 -58 106 -10 L104 188 H94 L92 -12 Q92 -52 122 -70 Z`} />}
      <g clipPath={`url(#${id}in)`}>
        <rect className="tio-tub-in" x="0" y="0" width="200" height="200" />
        <g className="tio-level" style={{ transform: `translateY(${192 - share * 166}px)` }}>
          <path className="tio-swell" d="M-200 4 Q-175 -5 -150 4 T-100 4 T-50 4 T0 4 T50 4 T100 4 T150 4 T200 4 T250 4 T300 4 T350 4 T400 4 V240 H-200 Z" />
        </g>
      </g>
      {[0.25, 0.5, 0.75].map((k) => (
        <path key={k} className="tio-mark" d={`M${171 - (1 - k) * 16} ${192 - k * 166} h-18`} />
      ))}
      <path className="tio-rim" d={IN} />
      <path className="tio-lip" d="M14 18 H186" />
    </svg>
  );
}
