import { useEffect, useRef, type RefObject } from "react";
import { reduced } from "../../lib/motion";
import type { Side } from "../../shared/topoff/rules";
import type { Cup } from "./cup";

/**
 * The whole screen is the glass: it stands as high as there is left, leans with the phone, and says how much in
 * figures anybody across the room can read. The figures are night-colored under the water and light above it.
 */
export function Water({ cup, side, ml, label }: { cup: RefObject<Cup>; side: Side; ml: number; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ side, ml });
  now.current = { side, ml };
  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
    const [night, moon, pink, mint, stop, display] = ["color-bg", "color-text", "gel-pink", "gel-mint", "stop", "font-display"].map(token);
    const calm = reduced();
    let w = 0;
    let h = 0;
    const size = () => {
      const k = Math.min(2, window.devicePixelRatio || 1);
      w = Math.round(el.clientWidth * k);
      h = Math.round(el.clientHeight * k);
      if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
    };
    const watch = new ResizeObserver(size);
    watch.observe(el);
    size();
    const fizz = Array.from({ length: 22 }, (_, i) => ({ x: (i * 0.618) % 1, s: 0.05 + ((i * 7) % 5) * 0.022, p: (i * 0.37) % 1, r: 0.004 + ((i * 3) % 4) * 0.0022 }));
    let shown = 0;
    let last = performance.now();
    let frame = 0;
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const c = cup.current;
      const { side: s, ml: full } = now.current;
      c.step(t);
      shown += (c.left - shown) * Math.min(1, dt * 9);
      const juice = s === "pink" ? pink : mint;
      g.clearRect(0, 0, w, h);
      // brim-full it stands just under the top
      const top = h * (1 - 0.86 * shown);
      const lean = c.slope * w * (calm ? 0.1 : 0.34);
      const wave = calm ? 0 : h * (0.004 + 0.02 * c.wave + 0.012 * c.danger);
      const path = (lift: number) => {
        g.beginPath();
        g.moveTo(0, h);
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          g.lineTo(u * w, top + lift - lean * (u - 0.5) + Math.sin(u * 7 + t / 260 + lift) * wave + Math.sin(u * 13 - t / 170) * wave * 0.5);
        }
        g.lineTo(w, h);
        g.closePath();
      };
      const number = (color: string) => {
        const px = Math.min(w * 0.36, h * 0.24);
        g.fillStyle = color;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = `900 ${px}px ${display}`;
        g.fillText(String(Math.round(shown * full)), w / 2, h * 0.42);
        g.font = `800 ${px * 0.24}px ${display}`;
        g.fillText("ml", w / 2, h * 0.42 + px * 0.62);
      };
      number(moon);
      if (shown > 0.004) {
        g.save();
        path(-h * 0.012);
        g.fillStyle = `color-mix(in oklab, ${juice} 45%, transparent)`;
        g.fill();
        path(0);
        const f = g.createLinearGradient(0, top, 0, h);
        f.addColorStop(0, `color-mix(in oklab, ${juice}, ${stop} ${Math.round(c.danger * 45)}%)`);
        f.addColorStop(1, `color-mix(in oklab, ${juice} 62%, ${night})`);
        g.fillStyle = f;
        g.fill();
        g.clip();
        g.fillStyle = "rgba(255, 255, 255, 0.4)";
        for (const b of fizz) {
          const y = 1 - ((b.p + (calm ? 0 : (t / 1000) * b.s)) % 1);
          g.beginPath();
          g.arc((b.x + Math.sin(t / 700 + b.p * 9) * 0.01) * w, top + (h - top) * y, b.r * h, 0, Math.PI * 2);
          g.fill();
        }
        number(night);
        g.restore();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [cup]);
  return <canvas ref={canvas} className="tio-water" role="img" aria-label={label} />;
}
