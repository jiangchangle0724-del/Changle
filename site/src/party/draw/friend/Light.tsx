import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { reduced } from "../../../lib/motion";
import { INK_ERASER } from "../../../shared/protocol";
import { paintLines } from "../ink";
import type { Neon } from "../neon/neon";
import type { Ink } from "../Replay";
import { drawSound } from "../sound";
import { beatsOf } from "./rules";

/** `ms`: all of it in so long, whatever there is of it; `hush`: without its notes; `bare`: the tube round the board is somebody else's to burn (a clock) */
export type LightHow = { ms?: number; hush?: boolean; bare?: boolean };
export type LightHandle = {
  /** the lines light up one after another, as they were drawn; `onLine`: so many of them have begun */
  play: (lines: readonly Ink[], onLine: (n: number) => void, onEnd: () => void, how?: LightHow) => void;
  stop: () => void;
  /** all of them at once */
  show: (lines: readonly Ink[]) => void;
};

/**
 * A finished drawing lighting up line by line (画给朋友猜), each line with its notes, while the tube round
 * the board burns down to where there is no more of it to come. On the light board, or flat where there is none.
 */
export const Light = forwardRef<LightHandle, { neon: Neon | null; gel: string }>(function Light({ neon, gel }, ref) {
  const flat = useRef<HTMLCanvasElement>(null);
  const live = useRef({ neon, gel });
  live.current = { neon, gel };
  /** what is up right now, for a board that has to be painted again */
  const up = useRef<readonly Ink[]>([]);
  const raf = useRef(0);

  const paint = (lines: readonly Ink[]) => {
    up.current = lines;
    const c = flat.current;
    if (!c) return;
    const size = c.clientWidth;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(size * dpr)) c.width = c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    paintLines(ctx, lines, size);
  };

  useImperativeHandle(ref, () => {
    const stop = () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      const n = live.current.neon;
      if (n) n.look.tip = 0;
    };
    const show = (lines: readonly Ink[]) => {
      stop();
      live.current.neon?.set(lines, true);
      paint(lines);
    };
    const play: LightHandle["play"] = (lines, onLine, onEnd, { ms, hush, bare } = {}) => {
      show([]);
      if (!lines.length) return onEnd();
      const own = beatsOf(lines);
      const pace = ms ? ms / own[own.length - 1].to : 1;
      const beats = own.map((b) => ({ from: b.from * pace, to: b.to * pace }));
      const whole = beats[beats.length - 1].to;
      const still = reduced();
      let t = 0;
      let then = performance.now();
      /** the line that is lighting up, and how many of its numbers have */
      let k = 0;
      let fed = 0;
      let sparked = 0;
      const step = (now: number) => {
        const n = live.current.neon;
        // (a phone that was put away in the middle of it goes on where it was)
        t += Math.min(250, now - then);
        then = now;
        while (k < lines.length && t >= beats[k].from) {
          const { c, w, p } = lines[k];
          if (!fed) {
            n?.begin(c, w, p[0], p[1]);
            fed = 2;
            onLine(k + 1);
            if (hush) void 0;
            else if (c === INK_ERASER) drawSound.off();
            else drawSound.pen(c, p[1], true);
          }
          const f = still ? 1 : Math.min(1, (t - beats[k].from) / (beats[k].to - beats[k].from));
          const to = 2 * Math.ceil((f * p.length) / 2);
          if (to > fed) {
            n?.extend(p.slice(fed, to));
            fed = to;
            if (c !== INK_ERASER && !hush) drawSound.pen(c, p[to - 1]);
          }
          if (f < 1) break;
          n?.finish();
          k++;
          fed = 0;
        }
        if (n && bare) n.wake(120);
        else if (n) {
          const left = Math.max(0, 1 - t / whole);
          Object.assign(n.look, { fuse: left, frameColor: live.current.gel, frame: 0.3, tip: still || !left ? 0 : 1.5 + 0.35 * Math.sin(now * 0.05) });
          const end = !still && left && now - sparked > 80 ? n.end() : null;
          if (end) {
            sparked = now;
            n.spark({ ...end, vx: (Math.random() - 0.5) * 130, vy: -20 - Math.random() * 90, life: 0.22 + Math.random() * 0.4, size: 0.9, bright: 0.95, color: "#ffcf6b" });
          }
          n.wake(120);
        } else paint([...lines.slice(0, k), ...(fed ? [{ ...lines[k], p: lines[k].p.slice(0, fed) }] : [])]);
        if (k < lines.length || t < whole) raf.current = requestAnimationFrame(step);
        else {
          raf.current = 0;
          onEnd();
        }
      };
      raf.current = requestAnimationFrame(step);
    };
    return { play, stop, show };
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // the flat board: as big as its place
  useEffect(() => {
    if (neon || !flat.current) return;
    paint(up.current);
    const ro = new ResizeObserver(() => paint(up.current));
    ro.observe(flat.current);
    return () => ro.disconnect();
  }, [neon]);

  return neon ? null : (
    <div className="dg-pad" data-flat="" data-locked="">
      <canvas ref={flat} aria-hidden="true" />
    </div>
  );
});
