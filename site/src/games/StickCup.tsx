import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useMemo } from "react";
import { useStore } from "../store";
import { prop, warm } from "../ui/props";

/*
 * King's Game's cup of sticks (scripts/art/props.py), one for every screen: one phone, online and the
 * TV. The cup is one picture drawn twice, whole behind the sticks and its front half before them.
 */

/** where the mouth of the cup is in the 360 x 390 box: its middle, and how far it opens each way */
const MOUTH = { x: 180, y: 173, rx: 110.7, ry: 37.9 };
const CUP = { x: -6, y: 76, side: 372 };

type Stick = { i: number; x: number; y: number; tilt: number; depth: number };

/** A handful of sticks: spread across the mouth, front and back in turn, leaning out like a bundle does. */
function bundle(count: number, k: number): Stick[] {
  return Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const x = MOUTH.x + t * 88;
    const room = MOUTH.ry * Math.sqrt(1 - ((x - MOUTH.x) / MOUTH.rx) ** 2);
    const depth = count > 2 ? (i % 2 ? 0.45 : -0.55) * room : 0;
    const tall = 112 + ((i * 37) % 5) * 6;
    return { i, x, y: MOUTH.y + depth * 0.4 - tall + 121 * k, tilt: t * 9, depth };
  }).sort((a, b) => a.depth - b.depth);
}

export function StickCup({
  count,
  gone,
  pulled = null,
  token = null,
  onPull,
  className = "holder-svg",
}: {
  count: number;
  /** sticks already taken */
  gone: (i: number) => boolean;
  /** the one this hand holds up */
  pulled?: number | null;
  /** what its hidden end says, once it shows: a number, or the king */
  token?: number | "K" | null;
  /** tap a stick (without it the cup is only a picture) */
  onPull?: (i: number) => void;
  className?: string;
}) {
  const { lang } = useStore();
  const front = `cup${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  useEffect(() => warm(["cup", "stick", "stick-number", "stick-king"]), []);
  const k = count > 10 ? 0.82 : 1;
  const sticks = useMemo(() => bundle(count, k), [count, k]);
  const side = 256 * k;
  const hit = Math.min(26, 96 / Math.max(1, count - 1));
  const cup = <image href={prop("cup")} x={CUP.x} y={CUP.y} width={CUP.side} height={CUP.side} />;
  return (
    <svg viewBox="0 0 360 390" className={className} aria-hidden={onPull ? undefined : true}>
      <defs>
        {/* everything below the near edge of the mouth */}
        <clipPath id={front}>
          <path d={`M -10 ${MOUTH.y} H ${MOUTH.x - MOUTH.rx} A ${MOUTH.rx} ${MOUTH.ry} 0 0 0 ${MOUTH.x + MOUTH.rx} ${MOUTH.y} H 370 V 400 H -10 Z`} />
        </clipPath>
      </defs>
      <ellipse cx={180} cy={366} rx={118} ry={20} fill="var(--night)" opacity={0.6} />
      {cup}
      {sticks.map((s) => {
        const up = pulled === s.i;
        const out = gone(s.i) && !up;
        const can = !!onPull && !out && pulled === null;
        const shown = up && token !== null;
        return (
          <motion.g
            key={s.i}
            style={{ cursor: can ? "pointer" : "default", originX: "50%", originY: "100%" }}
            initial={false}
            animate={up ? { x: (MOUTH.x - s.x) * 0.55, y: -146, rotate: 0, opacity: 1 } : { x: 0, y: out ? -90 : 0, rotate: s.tilt, opacity: out ? 0 : 1 }}
            transition={{ type: "spring", stiffness: 210, damping: 21 }}
            onClick={() => can && onPull?.(s.i)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              if (can) onPull?.(s.i);
            }}
            role={onPull ? "button" : undefined}
            tabIndex={onPull ? (can ? 0 : -1) : undefined}
            aria-label={onPull ? (lang === "zh" ? `第 ${s.i + 1} 支签` : `Stick ${s.i + 1}`) : undefined}
            aria-disabled={onPull ? !can : undefined}
          >
            {/* a finger-wide target round the thin stick (as wide as the gap to the next one allows) */}
            {onPull && <rect x={s.x - hit} y={s.y - side / 2 - 6} width={hit * 2} height={side} fill="transparent" />}
            <image href={prop("stick")} x={s.x - side / 2} y={s.y - side / 2} width={side} height={side} pointerEvents="none" />
            <AnimatePresence>
              {shown && (
                <motion.g initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 20 }} style={{ originX: "50%", originY: "85%" }}>
                  <image href={prop(token === "K" ? "stick-king" : "stick-number")} x={s.x - side / 2} y={s.y - side / 2} width={side} height={side} />
                  {token !== "K" && (
                    <text x={s.x} y={s.y + 90 * k} textAnchor="middle" dominantBaseline="central" fontSize={28 * k} fontWeight={800} fill="var(--night)" style={{ fontFamily: "var(--font-display)" }}>
                      {token}
                    </text>
                  )}
                </motion.g>
              )}
            </AnimatePresence>
          </motion.g>
        );
      })}
      <g clipPath={`url(#${front})`} pointerEvents="none">
        {cup}
      </g>
    </svg>
  );
}
