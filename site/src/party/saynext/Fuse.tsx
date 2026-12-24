import { useEffect, useRef, type ReactNode } from "react";
import { reduced } from "../../lib/motion";
import "./saynext.css";

/** What a fuse is doing: burning until then (performance.now()), waiting with this much left (ms), or gone. */
export type Burning = { span: number; until?: number; left?: number; out?: boolean };
export const leftOf = (b: Burning) => (b.out ? 0 : Math.max(0, Math.min(1, (b.until !== undefined ? b.until - performance.now() : (b.left ?? b.span)) / b.span)));

/** once round the card, from the bottom left where the charge is */
const ROPE = "M46 214 H36 Q14 214 14 192 V38 Q14 16 36 16 H324 Q346 16 346 38 V192 Q346 214 324 214 H70";

/**
 * The card with the fuse round it: it burns from its end towards the charge, and what is left is the time. `turned`:
 * the other team sits across the phone, and the card turns to whoever has to answer.
 */
export function Fuse({ burning, turned = false, side, children }: { burning: Burning; turned?: boolean; side: string; children: ReactNode }) {
  const rope = useRef<SVGPathElement>(null);
  const spark = useRef<SVGGElement>(null);
  const now = useRef(burning);
  now.current = burning;
  useEffect(() => {
    let id = 0;
    // (both kept here: React lets go of the refs a moment before it stops this)
    const path = rope.current!;
    const g = spark.current!;
    const svg = path.ownerSVGElement!;
    const long = path.getTotalLength();
    const calm = reduced();
    let was = -1;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const l = leftOf(now.current);
      if (l === was) return;
      was = l;
      path.style.strokeDashoffset = String(1 - l);
      const at = path.getPointAtLength(long * l);
      g.style.display = l > 0 && l < 1 ? "" : "none";
      g.setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${calm ? 0 : Math.floor(performance.now() / 45) * 47}) scale(${calm ? 1 : 0.85 + Math.random() * 0.4})`);
      svg.dataset.hot = l < 0.35 ? "yes" : "";
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="sn-fuse" data-side={side} data-turned={turned || undefined} data-out={burning.out || undefined}>
      <svg viewBox="0 0 360 230" aria-hidden="true">
        <path className="sn-ash" d={ROPE} />
        <path ref={rope} className="sn-rope" d={ROPE} pathLength={1} strokeDasharray="1 1" />
        <g className="sn-charge">
          <rect x="22" y="200" width="42" height="28" rx="8" />
          <path d="M31 200v28M43 200v28M55 200v28" />
        </g>
        <g ref={spark} className="sn-spark">
          <path d="M0-17 4-5 16-9 7 0 17 8 4 6 0 18-4 6-17 8-7 0-16-9-4-5Z" />
          <circle r="5" />
        </g>
      </svg>
      <div className="sn-card">{children}</div>
    </div>
  );
}
