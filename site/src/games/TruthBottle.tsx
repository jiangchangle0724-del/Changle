import type { MotionValue } from "motion/react";
import { useEffect, useId, useMemo, useRef, type CSSProperties, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import type { Heat } from "../data/truthDare";
import { ART } from "../lib/art";
import { polar } from "../lib/geom";
import { BOTTLE_LONG, prop, TABLE_LIP } from "../ui/props";
import "./TruthDare.css";

export type RingSeat = { id: string; name: string; on?: boolean };

/*
 * The table from above and what happens on it, in a 360 x 360 box with the table in the middle: the
 * phones' TruthBottle and the big screen (online/games/TvTruth.tsx) lay the same table with these.
 *
 * Everything that stands still is laid once; the bottle is a picture on a layer of its own that only
 * turns, so a phone redraws nothing while it spins (it used to be an SVG that was drawn again on every
 * frame, and on iPhone the sound stuttered: Steve, 12-04).
 */

const pct = (units: number) => `${((units / 360) * 100).toFixed(3)}%`;

/** The lazy Susan the bottle lies on, the same one as on the home page: lacquer, its gold inlay, its bulbs. `r`: how far out its lip is. */
export function BottleTable({ r }: { r: number }) {
  const lip = (2 * r) / TABLE_LIP;
  // (the inlay and the bulbs are drawn to the lacquer's edge, just inside the lip)
  const top = 2 * r * (1.42 / 1.475);
  return (
    <div className="bt-table" aria-hidden="true">
      <img src={prop("table")} alt="" draggable={false} style={{ width: pct(lip), height: pct(lip) }} />
      <img src={`${ART}/table/inlay.svg`} alt="" draggable={false} style={{ width: pct(top), height: pct(top) }} />
      <img className="bt-bulbs" src={`${ART}/table/bulbs.svg`} alt="" draggable={false} style={{ width: pct(top), height: pct(top) }} />
      <i className="bt-pool" style={{ width: pct(2 * r * 0.92), height: pct(2 * r * 0.92) }} />
    </div>
  );
}

/** The beam from the bottle to the seat it picked (slot `at` of `slots`). `reach`: how far it runs from the middle. */
export function BottleBeam({ at, slots, seat, reach = 150 }: { at: number; slots: number; seat: string; reach?: number }) {
  const id = `tbm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const step = 360 / Math.max(1, slots);
  // narrower when the table is crowded
  const half = Math.min(15, step * 0.4);
  const l = polar(180, 180, reach, -90 - half);
  const r = polar(180, 180, reach, -90 + half);
  return (
    <svg className="bt-beam" viewBox="0 0 360 360" aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="180" y1="180" x2="180" y2={180 - reach}>
          <stop offset="0%" className="beam-stop" stopOpacity={0} />
          <stop offset="45%" className="beam-stop" stopOpacity={0.22} />
          <stop offset="100%" className="beam-stop" stopOpacity={0.62} />
        </linearGradient>
      </defs>
      <g transform={`rotate(${at * step} 180 180)`}>
        <path key={`beam-${seat}`} className="truth-beam" d={`M 180 180 L ${l.x} ${l.y} A ${reach} ${reach} 0 0 1 ${r.x} ${r.y} Z`} fill={`url(#${id})`} />
      </g>
    </svg>
  );
}

/** what turns with the bottle: itself, its shadow, and two faint copies trailing a fast spin */
export type BottleRefs = {
  bottle: RefObject<HTMLElement | null>;
  shade: RefObject<HTMLElement | null>;
  ghosts: MutableRefObject<(HTMLElement | null)[]>;
  seats: MutableRefObject<(Element | null)[]>;
};
export function useBottleRefs(): BottleRefs {
  const bottle = useRef<HTMLElement>(null);
  const shade = useRef<HTMLElement>(null);
  const ghosts = useRef<(HTMLElement | null)[]>([]);
  const seats = useRef<(Element | null)[]>([]);
  return useMemo(() => ({ bottle, shade, ghosts, seats }), []);
}

/** The bottle lying on the table (`long`: from its foot to its cap), pointing up at rotation 0. */
export function Bottle({ refs, long, landed }: { refs: BottleRefs; long: number; landed: boolean }) {
  const side = pct(long / BOTTLE_LONG);
  const box = { width: side, height: side };
  const src = prop("bottle");
  return (
    <div className="bt-bottle" aria-hidden="true">
      <span ref={refs.shade} className="bt-shade" style={box}>
        <img src={src} alt="" draggable={false} />
      </span>
      {[0, 1].map((k) => (
        <span
          key={k}
          ref={(el) => {
            refs.ghosts.current[k] = el;
          }}
          className="bt-ghost"
          style={{ ...box, opacity: 0 }}
        >
          <img src={src} alt="" draggable={false} />
        </span>
      ))}
      <span ref={refs.bottle} className="bt-glass" style={box}>
        <img className={landed ? "bottle-lands" : undefined} src={src} alt="" draggable={false} />
      </span>
    </div>
  );
}

/**
 * Turns the bottle with the rotation, smears the glass behind a fast spin, and marks (`is-front`)
 * the seat it points at while it moves. `refs.seats`: one element per slot.
 */
export function useBottleTrail(rotation: MotionValue<number>, slots: number, refs: BottleRefs) {
  const n = Math.max(1, slots);
  useEffect(() => {
    const step = 360 / n;
    let last = rotation.get();
    let lastT = performance.now();
    let front = -1;
    let idle: number | null = null;
    const mark = (i: number) => {
      if (i === front) return;
      refs.seats.current[front]?.classList.remove("is-front");
      front = i;
      if (i >= 0) refs.seats.current[i]?.classList.add("is-front");
    };
    const calm = () => {
      for (const g of refs.ghosts.current) if (g) g.style.opacity = "0";
      mark(-1);
    };
    const turn = (r: number) => {
      if (refs.bottle.current) refs.bottle.current.style.transform = `rotate(${-r}deg)`;
      // (the shadow falls straight down the screen, whichever way the bottle lies)
      if (refs.shade.current) refs.shade.current.style.transform = `translateY(3.4%) rotate(${-r}deg)`;
    };
    const apply = (r: number) => {
      turn(r);
      const t = performance.now();
      const dt = Math.max(1, t - lastT);
      const d = r - last;
      // a jump (a screen catching up) isn't motion
      const speed = Math.abs(d) > 90 && dt < 40 ? 0 : (Math.abs(d) / dt) * 1000;
      last = r;
      lastT = t;
      if (!speed) return;
      // glass smeared along its path, the faster the longer
      const lag = Math.min(30, speed * 0.02);
      const fade = Math.max(0, Math.min(1, (speed - 200) / 700));
      const dir = Math.sign(d);
      refs.ghosts.current.forEach((g, k) => {
        if (!g) return;
        g.style.transform = `rotate(${-(r - dir * lag * (k + 1))}deg)`;
        g.style.opacity = String(fade * (k ? 0.15 : 0.3));
      });
      // the seat it points at right now catches the light
      mark(((Math.round(-r / step) % n) + n) % n);
      if (idle !== null) window.clearTimeout(idle);
      idle = window.setTimeout(calm, 170);
    };
    turn(rotation.get());
    const unsub = rotation.on("change", apply);
    return () => {
      unsub();
      if (idle !== null) window.clearTimeout(idle);
      calm();
    };
  }, [rotation, n, refs]);
}

/** the table's lip, and the ring the faces sit on, across its edge */
const LIP = 116;
const RING = 146;

/**
 * The table, everyone round it and the bottle, for one phone and online alike. The bottle is drawn
 * where it last pointed from the first frame (it used to start pointing up after each card and jump
 * back on the next spin).
 *
 * While it spins, the seat it points at catches the light and a blur of glass trails behind it; when
 * it stops, a beam runs from the bottle to whoever it picked, their seat glows and rings out, and the
 * others fall back into the dark.
 */
export function TruthBottle({
  seats,
  face,
  count,
  rotation,
  lit,
  me,
  grab,
  handlers,
  heat = 1,
  mood = "still",
}: {
  seats: RingSeat[];
  /** someone's face, this many px across */
  face: (seat: RingSeat, size: number) => ReactNode;
  /** slots round the table (online: never fewer than 2) */
  count: number;
  rotation: MotionValue<number>;
  /** the seat the bottle has picked, lit up */
  lit: (id: string) => boolean;
  /** this phone's own seat, ringed (online) */
  me?: string;
  /** this phone may spin it now */
  grab: boolean;
  handlers: {
    onPointerDown: (e: ReactPointerEvent<Element>) => void;
    onPointerMove: (e: ReactPointerEvent<Element>) => void;
    onPointerUp: (e: ReactPointerEvent<Element>) => void;
    onPointerCancel: (e: ReactPointerEvent<Element>) => void;
  };
  heat?: Heat;
  /** how the bottle is moving (TruthRoom's useSpinMood) */
  mood?: "still" | "fast" | "slow";
}) {
  const refs = useBottleRefs();
  const slots = Math.max(1, count);
  useBottleTrail(rotation, slots, refs);
  const size = seats.length > 11 ? 34 : seats.length > 8 ? 40 : 48;
  const litAt = seats.findIndex((s) => lit(s.id));

  return (
    <div className={`bottle-svg${litAt >= 0 ? " has-lit" : ""}`} data-heat={heat} data-mood={mood} {...handlers} style={{ touchAction: "none", cursor: grab ? "grab" : "default" }}>
      <BottleTable r={LIP} />
      {litAt >= 0 && <BottleBeam at={litAt} slots={slots} seat={seats[litAt].id} reach={RING} />}
      <Bottle refs={refs} long={LIP * 1.36} landed={litAt >= 0} />
      {seats.map((s, i) => {
        const p = polar(180, 180, RING, -90 + (i * 360) / slots);
        const on = i === litAt;
        return (
          <span
            key={s.id}
            ref={(el) => {
              refs.seats.current[i] = el;
            }}
            className={`truth-seat${on ? " is-lit" : ""}${s.id === me ? " is-me" : ""}${s.on === false ? " is-away" : ""}`}
            style={{ left: pct(p.x), top: pct(p.y), "--face": `${size}px` } as CSSProperties}
          >
            {on && (
              <>
                <i className="seat-wave" />
                <i className="seat-wave seat-wave-2" />
              </>
            )}
            {face(s, size)}
            <span className="truth-seat-name">{s.name}</span>
          </span>
        );
      })}
    </div>
  );
}
