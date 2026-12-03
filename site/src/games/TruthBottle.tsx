import { motion, type MotionValue } from "motion/react";
import { useEffect, useId, useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { PorcelainDefs } from "../components/Dish";
import type { Heat } from "../data/truthDare";
import { polar } from "../lib/geom";
import { fitName } from "./truthRules";

export type RingSeat = { id: string; name: string; on?: boolean };

/** the bottle's glass, shoulder to punt: a green bottle under the room's light (an illustration's colors) */
const GLASS = ["#0b5a3f", "#1d9e72", "#5df0bb", "#22b884", "#0a4c35"];
const WINE = ["#0a3d2b", "#062a1e"];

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
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = { glass: `tbg${uid}`, wine: `tbw${uid}`, body: `tbb${uid}`, clip: `tbc${uid}`, beam: `tbm${uid}`, glow: `tbl${uid}` };
  const bottle = useRef<SVGGElement>(null);
  const ghosts = useRef<(SVGUseElement | null)[]>([]);
  const seatEls = useRef<(SVGGElement | null)[]>([]);
  const slots = Math.max(1, count);
  const step = 360 / slots;

  useEffect(() => {
    let last = rotation.get();
    let lastT = performance.now();
    let front = -1;
    let idle: number | null = null;
    const mark = (i: number) => {
      if (i === front) return;
      seatEls.current[front]?.classList.remove("is-front");
      front = i;
      if (i >= 0) seatEls.current[i]?.classList.add("is-front");
    };
    const calm = () => {
      for (const g of ghosts.current) if (g) g.style.opacity = "0";
      mark(-1);
    };
    const apply = (r: number) => {
      bottle.current?.setAttribute("transform", `rotate(${-r} 180 180)`);
      const t = performance.now();
      const dt = Math.max(1, t - lastT);
      const d = r - last;
      // a jump (a phone catching up) isn't motion
      const speed = Math.abs(d) > 90 && dt < 40 ? 0 : (Math.abs(d) / dt) * 1000;
      last = r;
      lastT = t;
      if (!speed) return;
      // glass smeared along its path, the faster the longer
      const lag = Math.min(30, speed * 0.02);
      const fade = Math.max(0, Math.min(1, (speed - 200) / 700));
      const dir = Math.sign(d);
      ghosts.current.forEach((g, k) => {
        if (!g) return;
        g.setAttribute("transform", `rotate(${-(r - dir * lag * (k + 1))} 180 180)`);
        g.style.opacity = String(fade * (k ? 0.15 : 0.3));
      });
      // the seat it points at right now catches the light
      mark(((Math.round(-r / step) % slots) + slots) % slots);
      if (idle !== null) window.clearTimeout(idle);
      idle = window.setTimeout(calm, 170);
    };
    bottle.current?.setAttribute("transform", `rotate(${-rotation.get()} 180 180)`);
    const unsub = rotation.on("change", apply);
    return () => {
      unsub();
      if (idle !== null) window.clearTimeout(idle);
      calm();
    };
  }, [rotation, step, slots]);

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
  // the beam's half width: narrower when the table is crowded
  const half = Math.min(15, step * 0.4);
  const edge = (a: number) => polar(180, 180, 150, -90 + a);
  const [l, r] = [edge(-half), edge(half)];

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
          <path d="M 164 236 L 164 152 C 164 134 170 130 174 118 L 174 98 L 186 98 L 186 118 C 190 130 196 134 196 152 L 196 236 Q 180 246 164 236 Z" />
        </clipPath>
        <linearGradient id={id.beam} gradientUnits="userSpaceOnUse" x1="180" y1="180" x2="180" y2="30">
          <stop offset="0%" className="beam-stop" stopOpacity={0} />
          <stop offset="45%" className="beam-stop" stopOpacity={0.16} />
          <stop offset="100%" className="beam-stop" stopOpacity={0.5} />
        </linearGradient>
        <radialGradient id={id.glow}>
          <stop offset="0%" className="beam-stop" stopOpacity={0.7} />
          <stop offset="100%" className="beam-stop" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={180} cy={180} r={170} fill="url(#lampPool)" />
      <circle cx={180} cy={180} r={100} fill="url(#plate)" filter="url(#dishShadow)" />
      <circle cx={180} cy={180} r={92} fill="none" stroke="var(--line)" strokeWidth={1.6} opacity={0.9} />
      <circle cx={180} cy={180} r={86} fill="none" stroke="var(--line)" strokeWidth={0.8} opacity={0.6} />
      {/* the rim catches the room's light; a notch for each seat */}
      <circle className="plate-rim" cx={180} cy={180} r={100} fill="none" />
      {Array.from({ length: slots }, (_, i) => {
        const a = polar(180, 180, 93, -90 + i * step);
        const b = polar(180, 180, 99, -90 + i * step);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="plate-notch" />;
      })}

      {/* the beam from the bottle to whoever it picked */}
      {litAt >= 0 && (
        <g transform={`rotate(${litAt * step} 180 180)`}>
          <path key={`beam-${ring[litAt].id}`} className="truth-beam" d={`M 180 180 L ${l.x} ${l.y} A 150 150 0 0 1 ${r.x} ${r.y} Z`} fill={`url(#${id.beam})`} />
        </g>
      )}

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

      {/* glass trailing behind a fast spin */}
      {[0, 1].map((k) => (
        <use
          key={k}
          ref={(el) => {
            ghosts.current[k] = el;
          }}
          href={`#${id.body}`}
          className="bottle-ghost"
          style={{ opacity: 0 }}
        />
      ))}

      {/* the bottle: body, neck, cap; points up when rotation is 0 */}
      <g ref={bottle} transform={`rotate(${-rotation.get()} 180 180)`}>
        <g filter="url(#dishShadow)" className={litAt >= 0 ? "bottle-lands" : undefined}>
          <g id={id.body}>
            <path
              d="M 164 236 L 164 152 C 164 134 170 130 174 118 L 174 98 L 186 98 L 186 118 C 190 130 196 134 196 152 L 196 236 Q 180 246 164 236 Z"
              fill={`url(#${id.glass})`}
            />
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
      </g>
    </svg>
  );
}
