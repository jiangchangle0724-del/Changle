/**
 * Fireworks over a city, for the first part of a year's first hour (feast.ts says when). They go up
 * between the name and the time and open behind the skyline: a ball of sparks each, seen from the
 * side. `beat`, in seconds, moves them.
 */
import { dice } from "./dice";
import type { Kind } from "./feast";
import { css, hex, mix, type Rgb } from "./sky";

const COLORS: Record<Kind, Rgb[]> = {
  year: ["#ffb52e", "#ff4f86", "#3fbcff", "#4fe08f", "#a873ff"].map(hex),
  lunar: ["#ff3f36", "#ffb52e", "#ff7a2e", "#ffcf5c"].map(hex),
};
const GOLD = hex("#ffc04a");
const WHITE: Rgb = [255, 255, 255];
/** the part of its life a firework spends going up */
const RISE = 0.17;
/** long tails, short ones, or gold that hangs and falls */
type Shape = "aster" | "peony" | "willow";
const TAIL: Record<Shape, number> = { aster: 0.42, peony: 0.74, willow: 0.3 };

export type Burst = {
  x: number;
  y: number;
  size: number;
  shape: Shape;
  color: Rgb;
  second: Rgb;
  /** which way round its sparks are */
  turn: number;
  /** on its way up, 0 to 1 */
  up: number;
  /** open, 0 to 1; under 0 while it's going up */
  open: number;
};

/** What is in the air at a beat over a city's window, `w` wide: each has its own. */
export function burstsAt(name: string, w: number, kind: Kind, beat: number): Burst[] {
  const own = dice(name)() * 9;
  const many = Math.max(4, Math.min(9, Math.round(w / 62)));
  return Array.from({ length: many }, (_, i) => {
    const t = beat / (2.7 + (i % 3) * 0.4) + i * 0.618 + own;
    const n = Math.floor(t);
    const life = t - n;
    const r = dice(`${name} ${kind} ${i} ${n}`);
    const colors = COLORS[kind];
    const pick = Math.floor(r() * colors.length);
    const kindOf = r();
    const shape: Shape = kindOf < (kind === "lunar" ? 0.42 : 0.22) ? "willow" : kindOf < 0.62 ? "peony" : "aster";
    // (big and small take turns along the row)
    const size = i % 2 ? 12 + r() * 4 : 18 + r() * 5;
    return {
      x: w * (0.365 + (0.21 * (((i * 3) % many) + 0.15 + 0.7 * r())) / many),
      y: size + 3 + r() * 9,
      size,
      shape,
      color: shape === "willow" ? GOLD : colors[pick],
      second: colors[(pick + 1 + Math.floor(r() * (colors.length - 1))) % colors.length],
      turn: r() * 7,
      up: Math.min(1, life / RISE),
      open: (life - RISE) / (1 - RISE),
    };
  });
}

/** For a picture that stands still: of a minute's beats, the one with the most of them in full bloom. */
export function stillBeat(name: string, w: number, kind: Kind) {
  let [best, most] = [0, -1];
  for (let beat = 0; beat < 60; beat += 0.5) {
    const bloom = burstsAt(name, w, kind, beat).reduce((sum, b) => sum + (b.open > 0.12 && b.open < 0.55 ? b.size : 0), 0);
    if (bloom > most) [best, most] = [beat, bloom];
  }
  return best;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: Rgb, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(color, a));
  g.addColorStop(0.4, css(color, a * 0.35));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
/** how bright one is as it opens and burns out */
const burn = (q: number) => (q < 0.45 ? 1 : 1 - ((q - 0.45) / 0.55) ** 1.3);

/** In the sky, before the city is drawn in front of it; `floor` is where the ground begins. */
export function paintFireworks(ctx: CanvasRenderingContext2D, bursts: Burst[], floor: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (const b of bursts) {
    if (b.open < 0) {
      // going up, slower as it nears the top, on a tail of sparks
      const y = floor - 6 + (b.y - floor + 6) * (1 - (1 - b.up) ** 2);
      const tail = 15 * (1 - b.up * 0.75);
      const g = ctx.createLinearGradient(0, y, 0, y + tail);
      g.addColorStop(0, css(mix(GOLD, WHITE, 0.5), 0.95));
      g.addColorStop(1, css(GOLD, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(b.x, y + tail);
      ctx.lineTo(b.x, y);
      ctx.stroke();
      continue;
    }
    const q = b.open;
    const a = burn(q);
    const willow = b.shape === "willow";
    /** thrown out at once, then hanging in the air */
    const out = b.size * (1 - (1 - q) ** 4.2);
    const drop = (willow ? 17 : 8) * q ** 2.2;
    glow(ctx, b.x, b.y + drop * 0.4, b.size * 2.3, b.color, 0.42 * a * (1 - q * 0.7));
    // sparks thrown evenly over a ball: from the side, most of them near its edge
    const count = Math.round(b.size * (b.shape === "peony" ? 2.6 : 2.1));
    const sparks = Array.from({ length: count }, (_, k) => {
      const z = 1 - (2 * (k + 0.5)) / count;
      const wide = Math.sqrt(1 - z * z);
      const at = k * 2.39996 + b.turn;
      // (a spark thrown sideways or down falls a little further)
      return { x: Math.cos(at) * wide * out, y: z * out + drop * (0.8 + 0.35 * wide), second: k % 3 === 0 };
    });
    /** from this far out along its way: nearer the end of it as the tail burns up */
    const from = Math.min(0.96, TAIL[b.shape] + (1 - TAIL[b.shape]) * q * (willow ? 0.45 : 0.9));
    for (const second of [false, true]) {
      const color = second && !willow ? b.second : b.color;
      const mine = sparks.filter((s) => s.second === second);
      const tails = (start: number) => {
        ctx.beginPath();
        for (const s of mine) {
          ctx.moveTo(b.x + s.x * start, b.y + s.y * start);
          ctx.lineTo(b.x + s.x, b.y + s.y);
        }
        ctx.stroke();
      };
      ctx.lineWidth = 0.62;
      ctx.strokeStyle = css(color, 0.42 * a);
      tails(from);
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = css(mix(color, WHITE, 0.4 * (1 - q) ** 3), 0.86 * a);
      tails(from + (1 - from) * 0.55);
      ctx.fillStyle = css(mix(color, WHITE, 0.16), 0.8 * a);
      ctx.beginPath();
      const dot = (b.shape === "peony" ? 0.72 : 0.52) * (1 - q * 0.35);
      for (const s of mine) {
        ctx.moveTo(b.x + s.x + dot, b.y + s.y);
        ctx.arc(b.x + s.x, b.y + s.y, dot, 0, 7);
      }
      ctx.fill();
    }
    // white hot at the heart as it opens
    if (q < 0.22) glow(ctx, b.x, b.y, b.size * 0.75, WHITE, 0.8 * (1 - q / 0.22));
  }
  ctx.restore();
}

/** Their light on the water, once the city stands there: in broken strokes, as a lamp's is. */
export function paintGlints(ctx: CanvasRenderingContext2D, bursts: Burst[], floor: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineWidth = 0.9;
  for (const b of bursts) {
    if (b.open < 0) continue;
    ctx.strokeStyle = css(b.color, 0.62 * burn(b.open) * (1 - b.open * 0.5));
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const run = b.size * (0.85 - i * 0.14);
      const x = b.x + (i % 2 ? 2.4 : -1.6);
      ctx.moveTo(x - run / 2, floor + 1 + i * 1.75);
      ctx.lineTo(x + run / 2, floor + 1 + i * 1.75);
    }
    ctx.stroke();
  }
  ctx.restore();
}
