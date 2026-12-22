import { useEffect, useRef } from "react";
import { reduced } from "../../lib/motion";
import { paintLines } from "./ink";

/** A line of a drawing as the replays keep it: ink (or the eraser), width, and its points (0..1 of the board). */
export type Ink = { c: string; w: number; p: readonly number[] };

/** A copy of a drawing's lines, to keep after the board is wiped for the next round. */
export function keepInk(lines: readonly Ink[]): Ink[] {
  return lines.map((l) => ({ c: l.c, w: l.w, p: [...l.p] }));
}

/**
 * A drawing drawn again, line by line as it was drawn, sped up to `ms` (all at once with reduced
 * motion, or when `play` is off), then left up. On the board's own surface, square.
 */
export function Replay({ ink, ms = 2600, delay = 0, play = true, label, className = "" }: { ink: readonly Ink[]; ms?: number; delay?: number; play?: boolean; label?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const size = c.clientWidth || 320;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const total = ink.reduce((n, l) => n + (l.p.length >> 1), 0);
    // the first `k` points of the drawing, in the order they were drawn
    const paint = (k: number) => {
      ctx.clearRect(0, 0, size, size);
      let left = k;
      const some: Ink[] = [];
      for (const l of ink) {
        if (left <= 0) break;
        const n = l.p.length >> 1;
        some.push(n <= left ? l : { ...l, p: l.p.slice(0, left * 2) });
        left -= n;
      }
      paintLines(ctx, some, size);
    };
    if (!play || reduced() || !total) {
      paint(total);
      return;
    }
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (now: number) => {
      const f = Math.max(0, Math.min(1, (now - t0) / ms));
      // quick at first, easing into the last lines
      paint(Math.ceil(total * (1 - (1 - f) ** 2)));
      if (f < 1) raf = requestAnimationFrame(step);
    };
    paint(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ink, ms, delay, play]);
  return (
    <div className={`plate-surface draw-replay ${className}`}>
      <canvas ref={ref} className="plate-canvas" role="img" aria-label={label} />
    </div>
  );
}
