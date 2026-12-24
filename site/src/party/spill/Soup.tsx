import { useEffect, useRef, type RefObject } from "react";
import { reduced } from "../../lib/motion";
import type { Gear } from "../../shared/spill/rules";
import type { Bowl } from "./bowl";

/** A bowl's picture, and the soup drawn in it live. The rim is 0.99 of the picture's half, the inside 0.9. */
export type SoupState = "full" | "empty" | "gold";
type Look = { state: SoupState; gear: Gear | null; full: number };

const pics = new Map<string, HTMLImageElement>();
function pic(name: string) {
  let im = pics.get(name);
  if (!im) {
    im = new Image();
    im.src = `/art/v1/spill/${name}.webp`;
    pics.set(name, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
export const warmSoup = () => ["bowl", "gold", "calm", "scared", "over"].forEach(pic);

/** Drops thrown out when it goes over: from the rim, over the whole screen. */
type Drop = { x: number; y: number; vx: number; vy: number; r: number };

export function Soup({ bowl, look, label }: { bowl: RefObject<Bowl>; look: Look; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(look);
  now.current = look;
  useEffect(() => {
    warmSoup();
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
    const [coral, amber, lemon, mint, danger] = ["gel-coral", "gel-amber", "gel-lemon", "gel-mint", "color-danger"].map(token);
    const still = reduced();
    let frame = 0;
    let side = 0;
    let drops: Drop[] = [];
    let thrown = 0;
    let level = now.current.state === "full" ? 1 : 0;
    const size = () => {
      const w = el.clientWidth;
      side = w * Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(side)) el.width = el.height = Math.round(side);
    };
    const watch = new ResizeObserver(size);
    watch.observe(el);
    size();
    let last = performance.now();
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const b = bowl.current;
      const { state, gear, full } = now.current;
      b.step(t);
      const c = side / 2;
      const R = c * 0.9;
      level += ((state === "full" ? 1 : 0) - level) * Math.min(1, dt * (state === "full" ? 5 : 7));
      g.clearRect(0, 0, side, side);
      const plate = pic(state === "gold" ? "gold" : "bowl");
      if (plate) g.drawImage(plate, 0, 0, side, side);

      if (level > 0.02) {
        const calm = still ? 0.35 : 1;
        const lx = b.lean.x * calm;
        const ly = b.lean.y * calm;
        // the disc of soup: brim-full it leaves no wall; leaning, it climbs one side and bares the other
        const r = R * (0.84 + 0.1 * full) * (0.35 + 0.65 * level);
        const x = c + lx * R * 0.2;
        const y = c + ly * R * 0.2;
        const wobble = still ? 0 : 0.012 + b.danger * 0.05;
        const hot = gear === "fast";
        g.save();
        g.beginPath();
        g.arc(c, c, R * 1.02, 0, Math.PI * 2);
        g.clip();
        g.beginPath();
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * Math.PI * 2;
          const rr = r * (1 + wobble * (Math.sin(a * 5 + t / 130) + 0.6 * Math.sin(a * 8 - t / 90)) + (0.05 * b.spin * Math.cos(a - b.turn)) / 9);
          const px = x + Math.cos(a) * rr;
          const py = y + Math.sin(a) * rr;
          if (i) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.closePath();
        const f = g.createRadialGradient(x - lx * r * 0.4, y - ly * r * 0.4, r * 0.05, x, y, r);
        f.addColorStop(0, `color-mix(in oklab, ${amber} 70%, ${coral})`);
        f.addColorStop(0.75, `color-mix(in oklab, ${coral} 82%, ${amber})`);
        f.addColorStop(1, `color-mix(in oklab, ${coral} ${hot ? 70 : 84}%, ${danger})`);
        g.shadowColor = "rgba(60, 10, 40, 0.45)";
        g.shadowBlur = r * 0.06;
        g.fillStyle = f;
        g.fill();
        g.shadowBlur = 0;
        g.clip();
        // light on it: a bright crescent on the side it climbs, and streaks that go round with the swirl
        g.lineCap = "round";
        g.strokeStyle = "rgba(255, 246, 214, 0.55)";
        g.lineWidth = r * 0.028;
        for (let k = 0; k < 3; k++) {
          const a0 = b.turn + k * 2.1 + t / 9000;
          g.globalAlpha = 0.28 + Math.min(0.5, Math.abs(b.spin) / 14);
          g.beginPath();
          g.arc(x, y, r * (0.42 + k * 0.17), a0, a0 + 0.7 + Math.min(1.6, Math.abs(b.spin) / 6));
          g.stroke();
        }
        g.globalAlpha = 1;
        // scallions, bobbing round the wall
        for (let k = 0; k < 9; k++) {
          const a = b.turn * 0.9 + k * 0.7 + Math.sin(t / 900 + k) * 0.05;
          const q = r * (0.66 + 0.2 * Math.sin(k * 7.3));
          g.beginPath();
          g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, r * 0.036, 0, Math.PI * 2);
          g.strokeStyle = mint;
          g.lineWidth = r * 0.02;
          g.stroke();
          g.beginPath();
          g.arc(x + Math.cos(a + 0.33) * q * 0.86, y + Math.sin(a + 0.33) * q * 0.86, r * 0.018, 0, Math.PI * 2);
          g.fillStyle = lemon;
          g.fill();
        }
        if (hot && !still)
          for (let k = 0; k < 7; k++) {
            const p = (t / 700 + k * 0.37) % 1;
            const a = k * 2.4;
            g.beginPath();
            g.arc(x + Math.cos(a) * r * (0.25 + (k % 4) * 0.17), y + Math.sin(a) * r * (0.25 + (k % 4) * 0.17), r * 0.05 * p, 0, Math.PI * 2);
            g.strokeStyle = `rgba(255, 246, 214, ${0.7 * (1 - p)})`;
            g.lineWidth = r * 0.012;
            g.stroke();
          }
        g.restore();
        // and 团子: it slides to the low side, and round the wall when the soup swirls
        const round = Math.min(1, Math.abs(b.spin) / 6);
        const dx = lx * R * 0.42 * (1 - round) + Math.cos(b.turn) * R * 0.5 * round;
        const dy = ly * R * 0.42 * (1 - round) + Math.sin(b.turn) * R * 0.5 * round;
        const who = pic(b.danger > 0.55 || round > 0.3 ? "scared" : "calm");
        const w = R * 0.92 * (0.4 + 0.6 * level);
        if (who) {
          g.save();
          g.translate(c + dx, c + dy + (still ? 0 : Math.sin(t / 420) * R * 0.012));
          g.rotate(lx * 0.35 + b.spin * 0.03);
          g.beginPath();
          g.ellipse(0, w * 0.2, w * 0.4, w * 0.13, 0, 0, Math.PI * 2);
          g.fillStyle = "rgba(120, 20, 20, 0.28)";
          g.fill();
          g.drawImage(who, -w / 2, -w * 0.56, w, w);
          g.restore();
        }
      }
      // it went over: out it all flies
      if (b.spilledAt && b.spilledAt !== thrown && state !== "gold") {
        thrown = b.spilledAt;
        if (!still)
          drops = Array.from({ length: 34 }, () => {
            const a = Math.random() * Math.PI * 2;
            const v = side * (0.5 + Math.random() * 1.5);
            return { x: c + Math.cos(a) * R * 0.7, y: c + Math.sin(a) * R * 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: side * (0.008 + Math.random() * 0.03) };
          });
      }
      if (drops.length) {
        g.fillStyle = coral;
        for (const d of drops) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vx *= 0.94;
          d.vy *= 0.94;
          d.r *= 0.985;
          g.beginPath();
          g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          g.fill();
        }
        drops = drops.filter((d) => d.r > side * 0.004);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={canvas} className="sp-soup" role="img" aria-label={label} />;
}
