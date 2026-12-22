import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AV_COLORS } from "../../account/Avatar";
import { audioRunning, sfx } from "../../lib/sfx";
import { reduced } from "../../lib/motion";
import type { Member } from "./cast";
import type { StageEngine } from "./engine";

export type Thread = { from: string; to: string };

/** How long the threads take to fly over, all of them together (one after another, quicker when there are many). */
export const threadStep = (n: number) => Math.max(60, Math.min(190, 1500 / Math.max(1, n)));
const FLY = 420;
export const threadsTime = (n: number) => (n ? threadStep(n) * (n - 1) + FLY : 0);

/**
 * Who points at whom, as on a detective's board: a thread in each one's colour, thrown over to
 * whom they named. Where people are is asked of the stage once they have stopped moving.
 */
export function Yarn({ engine, threads, cast }: { engine: StageEngine; threads: Thread[]; cast: Member[] }) {
  const [ends, setEnds] = useState<{ x1: number; y1: number; x2: number; y2: number; key: string; color: string }[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const key = threads.map((t) => `${t.from}>${t.to}`).join("|");
  useLayoutEffect(() => {
    const place = () => {
      const into: Record<string, number> = {};
      const total: Record<string, number> = {};
      for (const t of threads) total[t.to] = (total[t.to] ?? 0) + 1;
      setEnds(
        threads.flatMap((t) => {
          // from the pip on one forehead to the pip on another: those are the pins
          const a = engine.middleOf(t.from, 0.67);
          const b = engine.middleOf(t.to, 0.67);
          if (!a || !b) return [];
          // the ones that land on the same person spread out a little
          const k = (into[t.to] = (into[t.to] ?? 0) + 1);
          const off = (k - (total[t.to] + 1) / 2) * Math.min(9, 40 / total[t.to]);
          return [{ x1: a.x, y1: a.y, x2: b.x + off, y2: b.y + Math.abs(off) * 0.4, key: `${t.from}>${t.to}`, color: AV_COLORS[cast.find((m) => m.id === t.from)?.color ?? 0] }];
        }),
      );
    };
    place();
    const ro = new ResizeObserver(place);
    if (svg.current) ro.observe(svg.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, key]);
  const step = threadStep(ends.length);
  const n = ends.length;
  useEffect(() => {
    if (!n || reduced() || !audioRunning()) return;
    const ts = Array.from({ length: n }, (_, i) => window.setTimeout(() => sfx.pluck(2 + (i % 8), 0.7), i * step + FLY * 0.62));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [n, step, key]);
  return (
    <svg ref={svg} className="uc-yarn" aria-hidden="true">
      {ends.map((e, i) => {
        const dx = e.x2 - e.x1;
        const dy = e.y2 - e.y1;
        const d = Math.hypot(dx, dy);
        // it hangs a little, and bows to its own right: two who point at each other get a thread each
        const bow = Math.min(26, d * 0.1);
        const mx = (e.x1 + e.x2) / 2 - (dy / (d || 1)) * bow;
        const my = (e.y1 + e.y2) / 2 + (dx / (d || 1)) * bow + Math.min(30, d * 0.1);
        const path = `M${e.x1.toFixed(1)} ${e.y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${e.x2.toFixed(1)} ${e.y2.toFixed(1)}`;
        return (
          <g key={e.key} style={{ "--d": `${Math.round(i * step)}ms`, color: e.color } as React.CSSProperties}>
            <path d={path} className="uc-yarn-shade" pathLength={1} />
            <path d={path} className="uc-yarn-line" pathLength={1} />
            <circle cx={e.x1} cy={e.y1} r="3.5" className="uc-yarn-pin is-start" />
            <circle cx={e.x2} cy={e.y2} r="5" className="uc-yarn-pin" />
          </g>
        );
      })}
    </svg>
  );
}
