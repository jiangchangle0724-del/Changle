import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { mod, near, ringOf, under } from "../../shared/wheelSpin";
import { restingLook, type Painter } from "./engine";
import { createFlat } from "./flat";
import { here, hostPic, picture, type StageSlice } from "./pictures";
import { faceOf, fontReady } from "./Stage";
import "./shop.css";

/** Little wheels are painted one a frame, so the sheet still comes up smoothly. */
const line: (() => void)[] = [];
let walking = false;
function inLine(f: () => void) {
  line.push(f);
  if (walking) return;
  walking = true;
  const step = () => {
    line.shift()?.();
    if (line.length) requestAnimationFrame(step);
    else walking = false;
  };
  requestAnimationFrame(step);
}

/** How fast it goes round while it's waited for (deg/s), and how fast it gets there (deg/s²). */
const ROUND = 560;
const GATHER = 1400;

/**
 * A wheel drawn small. `front`: the slice under its flapper; it turns there when that changes. `busy`:
 * round and round for as long as there's nothing to stop on yet, and then to a stop on `front`.
 */
export function SmallWheel({ slices, sizes, front = 0, busy = false, onPick, className = "" }: { slices: StageSlice[]; sizes: number[]; front?: number; busy?: boolean; onPick?: (i: number) => void; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const turned = useRef(0);
  const speed = useRef(0);
  const ring = useMemo(() => ringOf(sizes), [sizes]);
  const key = JSON.stringify([slices, sizes]);
  const draw = () => painter.current?.render({ ...restingLook(turned.current), speed: speed.current }, 0);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    let gone = false;
    const paint = () => {
      if (gone) return;
      const w = cv.clientWidth || 140;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const p = (painter.current ??= createFlat(cv, true));
      p.resize(w, w, dpr);
      p.place(w / 2, w / 2 + w * 0.006, w / 2 - 3);
      const f = faceOf(slices, sizes, Math.min(1024, Math.round(w * dpr)));
      p.setFace(f.canvas, f.ring, f.colors, f.spots);
      p.setHost(here.get(hostPic("idle")) ?? null, null);
      if (!turning.current && !speed.current) turned.current = -near(f.ring.mid[Math.min(front, slices.length - 1)] ?? 0);
      draw();
    };
    inLine(paint);
    void Promise.all([fontReady(), picture(hostPic("idle")), ...slices.map((s) => (s.pic ? picture(s.pic) : null))]).then(() => !gone && inLine(paint));
    const ro = new ResizeObserver(() => inLine(paint));
    ro.observe(cv);
    return () => {
      gone = true;
      ro.disconnect();
    };
    // (compared by what they say)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // another slice comes under the flapper the short way round; a wheel that is going round slows down
  // evenly till it's there
  const turning = useRef(0);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (busy) {
      if (still) return;
      let was = performance.now();
      const round = () => {
        const now = performance.now();
        const s = Math.min(50, now - was) / 1000;
        was = now;
        speed.current = Math.min(ROUND, speed.current + GATHER * s);
        turned.current += speed.current * s;
        draw();
        turning.current = requestAnimationFrame(round);
      };
      turning.current = requestAnimationFrame(round);
      return () => {
        cancelAnimationFrame(turning.current);
        turning.current = 0;
      };
    }
    const to = -(ring.mid[Math.min(front, ring.mid.length - 1)] ?? 0);
    const from = turned.current;
    const v = speed.current;
    const by = v ? mod(to - from - 100, 360) + 100 : near(to - from);
    if (Math.abs(by) < 0.01) return;
    const ms = v ? (2000 * by) / v : 340;
    const t0 = performance.now();
    const step = () => {
      const k = still ? 1 : Math.min(1, (performance.now() - t0) / ms);
      turned.current = from + by * (1 - (1 - k) ** (v ? 2 : 3));
      speed.current = v * (1 - k);
      draw();
      turning.current = k < 1 ? requestAnimationFrame(step) : 0;
    };
    turning.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(turning.current);
      turning.current = 0;
      speed.current = 0;
      turned.current = to;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, key, busy]);

  const pick = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!onPick) return;
    const b = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - b.left - b.width / 2;
    const y = e.clientY - b.top - b.height / 2;
    const r = Math.hypot(x, y) / (b.width / 2);
    if (r > 0.14 && r < 0.96) onPick(under(ring, turned.current - (Math.atan2(x, -y) * 180) / Math.PI));
  };
  return <canvas ref={canvas} className={`ws-wheel ${className}`} aria-hidden="true" onPointerUp={pick} />;
}
