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

/*
 * The tub is a picture (scripts/art/topoff.py, tub: 560 square, seen from 14 degrees up); the water in it is drawn here,
 * behind the glass. Inside, the bottom is an ellipse 154.5 by 37.4 round (280, 390.5), the lip one of 191.2 by 46.2
 * round (280, 148.8).
 */
const LIP = { y: 148.8, rx: 191.2, ry: 46.2 };
const FOOT = { y: 390.5, rx: 154.5, ry: 37.4 };
const IN = `M${280 - LIP.rx} ${LIP.y} L${280 - FOOT.rx} ${FOOT.y} A${FOOT.rx} ${FOOT.ry} 0 0 0 ${280 + FOOT.rx} ${FOOT.y} L${280 + LIP.rx} ${LIP.y} A${LIP.rx} ${LIP.ry} 0 0 0 ${280 - LIP.rx} ${LIP.y} Z`;

function Tub({ share, pouring }: { share: number; pouring: boolean }) {
  const id = useId();
  const y = FOOT.y - share * (FOOT.y - LIP.y - 14);
  const wide = (FOOT.rx + share * (LIP.rx - FOOT.rx)) / LIP.rx;
  // (it comes from a glass nobody sees: thin air at the top, or it ended like a cut hose)
  const stream = <path className="tio-stream" style={{ fill: `url(#${id}fall)` }} d={`M296 -60 Q272 -20 270 60 L268 ${y} H292 L294 60 Q296 -16 322 -60 Z`} />;
  return (
    <svg viewBox="20 0 520 466" aria-hidden="true" data-pour={pouring || undefined} data-dry={share === 0 || undefined}>
      <defs>
        <clipPath id={`${id}in`}>
          <path d={IN} />
        </clipPath>
        <clipPath id={`${id}up`}>
          <rect x="200" y="-80" width="160" height="262" />
        </clipPath>
        <linearGradient id={`${id}fall`} gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="0" y2="50">
          <stop className="tio-fall" offset="0" stopOpacity="0" />
          <stop className="tio-fall" offset="1" />
        </linearGradient>
        <linearGradient id={`${id}water`} x1="0" y1="0" x2="0" y2="1">
          <stop className="tio-water-top" offset="0" />
          <stop className="tio-water-deep" offset="1" />
        </linearGradient>
      </defs>
      <path className="tio-tub-in" d={IN} />
      <g clipPath={`url(#${id}in)`}>
        <g className="tio-level" style={{ transform: `translateY(${y}px)` }}>
          <rect x="60" y="0" width="440" height="300" fill={`url(#${id}water)`} />
          <g className="tio-face" style={{ transform: `scale(${wide})` }}>
            <ellipse className="tio-top" cx="0" cy="0" rx={LIP.rx} ry={LIP.ry} />
            <ellipse className="tio-shine" cx="-54" cy="-13" rx="72" ry="11" />
            {pouring && <ellipse className="tio-ring" cx="0" cy="0" rx="70" ry="17" />}
          </g>
          {[
            [196, 120, 5],
            [236, 170, 7],
            [312, 140, 4],
            [352, 190, 6],
          ].map(([cx, cy, r], i) => (
            <circle key={cx} className="tio-bead" cx={cx} cy={cy} r={r} style={{ animationDelay: `${-i * 0.9}s` }} />
          ))}
        </g>
      </g>
      {pouring && stream}
      <image href="/art/v1/topoff/tub.webp" width="560" height="560" />
      {/* (what comes down is in front of the far side of the lip, behind the near one) */}
      {pouring && <g clipPath={`url(#${id}up)`}>{stream}</g>}
    </svg>
  );
}
