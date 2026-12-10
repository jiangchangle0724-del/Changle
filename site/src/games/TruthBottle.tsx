import { motion, type MotionValue } from "motion/react";
import { useEffect, useId, useMemo, useRef, type MutableRefObject, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { PorcelainDefs } from "../components/Dish";
import type { Heat } from "../data/truthDare";
import { polar } from "../lib/geom";
import { fitName } from "./truthRules";
import "./TruthDare.css";

export type RingSeat = { id: string; name: string; on?: boolean };

/** the bottle's glass, shoulder to punt: a green bottle under the room's light (an illustration's colors) */
const GLASS = ["#0b5a3f", "#1d9e72", "#5df0bb", "#22b884", "#0a4c35"];
const WINE = ["#0a3d2b", "#062a1e"];
/** the bottle's outline, neck up when it points at the first seat */
const OUTLINE = "M 164 236 L 164 152 C 164 134 170 130 174 118 L 174 98 L 186 98 L 186 118 C 190 130 196 134 196 152 L 196 236 Q 180 246 164 236 Z";

/*
 * The bottle and what happens round it, drawn in a 360 x 360 box with the plate in the middle: the
 * phones' TruthBottle and the big screen (online/games/TvTruth.tsx) draw the same bottle with these.
 */

export type BottleIds = { glass: string; wine: string; body: string; clip: string; beam: string; glow: string; shade: string };

/** ids for one bottle's gradients (several bottles can share a page) */
export function useBottleIds(): BottleIds {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return useMemo(() => ({ glass: `tbg${uid}`, wine: `tbw${uid}`, body: `tbb${uid}`, clip: `tbc${uid}`, beam: `tbm${uid}`, glow: `tbl${uid}`, shade: `tbs${uid}` }), [uid]);
}

/** The glass, the wine and the light's gradients; `reach`: how far the beam runs from the middle. */
export function BottleDefs({ id, reach = 150 }: { id: BottleIds; reach?: number }) {
  return (
    <defs>
      <linearGradient id={id.glass} x1="0" y1="0" x2="1" y2="0">
        {GLASS.map((c, i) => (
          <stop key={i} offset={`${[0, 30, 46, 62, 100][i]}%`} stopColor={c} />
        ))}
      </linearGradient>
      <linearGradient id={id.wine} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={WINE[1]} stopOpacity={0.85} />
        <stop offset="50%" stopColor={WINE[0]} stopOpacity={0.55} />
        <stop offset="100%" stopColor={WINE[1]} stopOpacity={0.85} />
      </linearGradient>
      <clipPath id={id.clip}>
        <path d={OUTLINE} />
      </clipPath>
      <linearGradient id={id.beam} gradientUnits="userSpaceOnUse" x1="180" y1="180" x2="180" y2={180 - reach}>
        <stop offset="0%" className="beam-stop" stopOpacity={0} />
        <stop offset="45%" className="beam-stop" stopOpacity={0.16} />
        <stop offset="100%" className="beam-stop" stopOpacity={0.5} />
      </linearGradient>
      <radialGradient id={id.glow}>
        <stop offset="0%" className="beam-stop" stopOpacity={0.7} />
        <stop offset="100%" className="beam-stop" stopOpacity={0} />
      </radialGradient>
      {/* the plate's shadow, soft at the edge */}
      <radialGradient id={id.shade}>
        <stop offset="0%" className="shade-stop" stopOpacity={0.6} />
        <stop offset="82%" className="shade-stop" stopOpacity={0.55} />
        <stop offset="100%" className="shade-stop" stopOpacity={0} />
      </radialGradient>
    </defs>
  );
}

/**
 * The shadows under the plate and under the bottle, drawn as plain shapes. They used to be an SVG
 * drop-shadow filter, which made a phone redraw the whole table every frame of a spin with the
 * room's light behind it (WebKit, three times as long per frame; Steve heard the sound stutter, 12-04).
 */
export function PlateShadow({ id, r = 100 }: { id: BottleIds; r?: number }) {
  return <circle cx={180} cy={186} r={r + 12} fill={`url(#${id.shade})`} />;
}
export function BottleShade({ refs }: { refs: MutableRefObject<SVGPathElement | null> }) {
  return <path ref={refs} d={OUTLINE} className="bottle-shade" />;
}

/** The plate's rim catching the room's light, and a notch for each seat. */
export function PlateMarks({ slots, r = 100 }: { slots: number; r?: number }) {
  const step = 360 / Math.max(1, slots);
  return (
    <>
      <circle className="plate-rim" cx={180} cy={180} r={r} fill="none" />
      {Array.from({ length: slots }, (_, i) => {
        const a = polar(180, 180, r - 7, -90 + i * step);
        const b = polar(180, 180, r - 1, -90 + i * step);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="plate-notch" />;
      })}
    </>
  );
}

/** The beam from the bottle to the seat it picked (slot `at` of `slots`). */
export function BottleBeam({ id, at, slots, seat, reach = 150 }: { id: BottleIds; at: number; slots: number; seat: string; reach?: number }) {
  const step = 360 / Math.max(1, slots);
  // narrower when the table is crowded
  const half = Math.min(15, step * 0.4);
  const l = polar(180, 180, reach, -90 - half);
  const r = polar(180, 180, reach, -90 + half);
  return (
    <g transform={`rotate(${at * step} 180 180)`}>
      <path key={`beam-${seat}`} className="truth-beam" d={`M 180 180 L ${l.x} ${l.y} A ${reach} ${reach} 0 0 1 ${r.x} ${r.y} Z`} fill={`url(#${id.beam})`} />
    </g>
  );
}

/** Glass trailing behind a fast spin: two faint copies of the bottle (useBottleTrail moves them). */
export function BottleGhosts({ id, refs }: { id: BottleIds; refs: MutableRefObject<(SVGUseElement | null)[]> }) {
  return (
    <>
      {[0, 1].map((k) => (
        <use
          key={k}
          ref={(el) => {
            refs.current[k] = el;
          }}
          href={`#${id.body}`}
          className="bottle-ghost"
          style={{ opacity: 0 }}
        />
      ))}
    </>
  );
}

/** The bottle itself: body, wine, cap, label and the light on the glass. Inside the group that turns. */
export function BottleGlass({ id, landed }: { id: BottleIds; landed: boolean }) {
  return (
    <g className={landed ? "bottle-lands" : undefined}>
      <g id={id.body}>
        <path d={OUTLINE} fill={`url(#${id.glass})`} />
        {/* the wine inside, lying along the glass; it rocks when the bottle stops */}
        <g clipPath={`url(#${id.clip})`}>
          <rect className="bottle-wine" x={158} y={190} width={44} height={60} fill={`url(#${id.wine})`} />
        </g>
        <path d="M 164 236 Q 180 246 196 236" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth={2} />
        <rect x={171} y={86} width={18} height={14} rx={3} fill="var(--moon)" />
        <rect x={171} y={95} width={18} height={2.5} className="bottle-band" />
        <rect x={169} y={100} width={22} height={3} fill="rgba(0,0,0,0.25)" />
        <rect x={168} y={162} width={24} height={40} rx={3} fill="var(--moon)" opacity={0.95} />
        <rect x={172} y={171} width={16} height={2} fill="var(--night)" opacity={0.7} />
        <rect x={174} y={179} width={12} height={2.4} className="bottle-mark" />
        <rect x={172} y={187} width={16} height={2} fill="var(--night)" opacity={0.7} />
        <rect x={169} y={140} width={3.5} height={92} rx={1.75} fill="rgba(255,255,255,0.38)" />
        <rect x={176.5} y={100} width={2} height={24} rx={1} fill="rgba(255,255,255,0.32)" />
        <rect x={191} y={150} width={2} height={78} rx={1} fill="rgba(255,255,255,0.12)" />
        <circle cx={170.5} cy={146} r={1.8} fill="rgba(255,255,255,0.7)" />
      </g>
    </g>
  );
}

/**
 * Turns the bottle with the rotation, smears the glass behind a fast spin, and marks (`is-front`)
 * the seat it points at while it moves. `seats`: one element per slot, SVG or HTML.
 */
export function useBottleTrail(
  rotation: MotionValue<number>,
  slots: number,
  refs: {
    bottle: RefObject<SVGGElement | null>;
    ghosts: MutableRefObject<(SVGUseElement | null)[]>;
    seats: MutableRefObject<(Element | null)[]>;
    /** the bottle's shadow: it turns with the bottle, a little below it */
    shade?: MutableRefObject<SVGPathElement | null>;
  },
) {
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
      refs.bottle.current?.setAttribute("transform", `rotate(${-r} 180 180)`);
      refs.shade?.current?.setAttribute("transform", `translate(0 6) rotate(${-r} 180 180)`);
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
        g.setAttribute("transform", `rotate(${-(r - dir * lag * (k + 1))} 180 180)`);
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

/**
 * The plate, the names round it and the bottle, for one phone and online alike. The bottle is drawn
 * where it last pointed from the first frame (it used to start pointing up after each card and jump
 * back on the next spin).
 *
 * While it spins, the seat it points at catches the light and a blur of glass trails behind it; when
 * it stops, a beam runs from the bottle to whoever it picked, their seat glows and rings out, the
 * others fall back into the dark, and the wine inside rocks once.
 */
export function TruthBottle({
  seats,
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
  /** slots round the plate (online: never fewer than 2) */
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
  const id = useBottleIds();
  const bottle = useRef<SVGGElement>(null);
  const ghosts = useRef<(SVGUseElement | null)[]>([]);
  const seatEls = useRef<(Element | null)[]>([]);
  const shade = useRef<SVGPathElement | null>(null);
  const refs = useMemo(() => ({ bottle, ghosts, seats: seatEls, shade }), []);
  const slots = Math.max(1, count);
  const step = 360 / slots;
  useBottleTrail(rotation, slots, refs);

  const base = seats.length > 8 ? 9 : 10.5;
  const ring = useMemo(
    () =>
      seats.map((s, i) => ({
        ...s,
        ...polar(180, 180, 132, -90 + i * step),
        label: fitName(s.name, base),
      })),
    [seats, step, base],
  );
  const litAt = ring.findIndex((s) => lit(s.id));

  return (
    <svg
      viewBox="0 0 360 360"
      className={`bottle-svg${litAt >= 0 ? " has-lit" : ""}`}
      data-heat={heat}
      data-mood={mood}
      {...handlers}
      style={{ touchAction: "none", cursor: grab ? "grab" : "default" }}
    >
      <PorcelainDefs />
      <BottleDefs id={id} />
      <circle cx={180} cy={180} r={170} fill="url(#lampPool)" />
      <PlateShadow id={id} />
      <circle cx={180} cy={180} r={100} fill="url(#plate)" />
      <circle cx={180} cy={180} r={92} fill="none" stroke="var(--line)" strokeWidth={1.6} opacity={0.9} />
      <circle cx={180} cy={180} r={86} fill="none" stroke="var(--line)" strokeWidth={0.8} opacity={0.6} />
      <PlateMarks slots={slots} />
      {litAt >= 0 && <BottleBeam id={id} at={litAt} slots={slots} seat={ring[litAt].id} />}

      {ring.map((s, i) => {
        const on = i === litAt;
        return (
          <g
            key={s.id}
            ref={(el) => {
              seatEls.current[i] = el;
            }}
            className={`truth-seat${on ? " is-lit" : ""}`}
            transform={`translate(${s.x} ${s.y})`}
            opacity={s.on === false ? 0.45 : 1}
          >
            {on && (
              <>
                <circle r={46} fill={`url(#${id.glow})`} className="seat-glow" />
                <circle r={22} className="seat-wave" />
                <circle r={22} className="seat-wave seat-wave-2" />
              </>
            )}
            <motion.g
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
              animate={{ scale: on ? 1.25 : 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
            >
              <title>{s.name}</title>
              <circle
                r={22}
                className="seat-disc"
                fill={on ? "var(--gel)" : "rgba(255,255,255,0.07)"}
                stroke={on || s.id === me ? "var(--moon)" : "rgba(181,178,220,0.3)"}
                strokeWidth={s.id === me ? 2.2 : 1.5}
              />
              <text textAnchor="middle" dominantBaseline="central" fontSize={s.label.size} fontWeight={700} fill={on ? "var(--night)" : "var(--moon)"}>
                {s.label.text}
              </text>
            </motion.g>
          </g>
        );
      })}

      <BottleShade refs={shade} />
      <BottleGhosts id={id} refs={ghosts} />
      {/* the bottle: points up when rotation is 0 */}
      <g ref={bottle} transform={`rotate(${-rotation.get()} 180 180)`}>
        <BottleGlass id={id} landed={litAt >= 0} />
      </g>
    </svg>
  );
}
