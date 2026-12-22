/**
 * Rain and snow: a small tile of streaks or flakes that joins up with itself on every side. On the
 * page two of them are laid over a window and moved on, one tile at a time, by the browser alone
 * (.fall in styles/tools-day.css), so weather costs the phone nothing to speak of; in a picture that
 * stands still they're drawn as they are.
 */
import type { Fall } from "../../shared/sky";
import { dice } from "./dice";

type Kind = "rain" | "snow" | "sleet";
type Look = { kind: Kind; /** drops to a tile */ many: number; /** a drop's length, or a flake's size */ size: number; alpha: number; /** seconds a tile takes to go by */ pace: number };
const LOOKS: Partial<Record<Fall, Look>> = {
  drizzle: { kind: "rain", many: 9, size: 6.5, alpha: 0.42, pace: 1.15 },
  rain: { kind: "rain", many: 15, size: 10, alpha: 0.5, pace: 0.85 },
  pour: { kind: "rain", many: 24, size: 14, alpha: 0.56, pace: 0.62 },
  storm: { kind: "rain", many: 22, size: 14, alpha: 0.54, pace: 0.62 },
  sleet: { kind: "sleet", many: 18, size: 8, alpha: 0.6, pace: 1.9 },
  flurry: { kind: "snow", many: 9, size: 1.05, alpha: 0.9, pace: 11 },
  snow: { kind: "snow", many: 18, size: 1.3, alpha: 0.95, pace: 8 },
  blizzard: { kind: "snow", many: 34, size: 1.45, alpha: 0.95, pace: 5 },
};
/** a tile's sides, in the page's pixels: what falls goes one across for one down */
export const SIDES: Record<Kind, readonly [wide: number, tall: number]> = { rain: [40, 160], sleet: [48, 160], snow: [80, 160] };

const tiles = new Map<string, HTMLCanvasElement>();
/** The tile, drawn `k` times as large. */
export function tile(fall: Fall, k: number): HTMLCanvasElement | null {
  const look = LOOKS[fall];
  if (!look) return null;
  const key = `${fall} ${k}`;
  const had = tiles.get(key);
  if (had) return had;
  const [w, h] = SIDES[look.kind];
  const el = document.createElement("canvas");
  el.width = Math.round(w * k);
  el.height = Math.round(h * k);
  const ctx = el.getContext("2d");
  if (!ctx) return null;
  ctx.scale(el.width / w, el.height / h);
  ctx.lineCap = "round";
  const r = dice(fall);
  for (let i = 0; i < look.many; i++) {
    // (spread evenly both ways, so there's never a clump or a bare stretch)
    const [x, y, far] = [((i * 0.618 + r() * 0.16) % 1) * w, ((i + r() * 0.8) / look.many) * h, r()];
    const flake = look.kind === "snow" || (look.kind === "sleet" && i % 2 === 0);
    const size = flake ? (look.kind === "sleet" ? 1.1 : look.size) * (0.55 + 0.75 * far) : look.size * (0.6 + 0.6 * far);
    const a = look.alpha * (0.5 + 0.5 * far);
    // what runs over one side comes in at the other
    for (const dx of [-w, 0, w])
      for (const dy of [-h, 0, h]) {
        ctx.beginPath();
        if (flake) {
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
          ctx.arc(x + dx, y + dy, size, 0, 7);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(222,235,255,${a.toFixed(3)})`;
          ctx.lineWidth = 0.55 + 0.4 * far;
          ctx.moveTo(x + dx, y + dy);
          ctx.lineTo(x + dx - (w / h) * size, y + dy + size);
          ctx.stroke();
        }
      }
  }
  tiles.set(key, el);
  return el;
}

/** Over a picture that stands still, `size` times the page's own: fainter where the words are, as on the page. */
export function paintFall(ctx: CanvasRenderingContext2D, w: number, h: number, fall: Fall, size: number) {
  const look = LOOKS[fall];
  const near = tile(fall, 3);
  const el = document.createElement("canvas");
  el.width = Math.ceil(w);
  el.height = Math.ceil(h);
  const air = el.getContext("2d");
  const pattern = near && air?.createPattern(near, "repeat");
  if (!look || !near || !air || !pattern) return;
  const k = (size * SIDES[look.kind][0]) / near.width;
  for (const [scale, alpha] of [[k * 0.7, 0.6], [k, 1]]) {
    air.setTransform(scale, 0, 0, scale, 0, 0);
    air.globalAlpha = alpha;
    air.fillStyle = pattern;
    air.fillRect(0, 0, w / scale, h / scale);
  }
  air.setTransform(1, 0, 0, 1, 0, 0);
  air.globalAlpha = 1;
  air.globalCompositeOperation = "destination-in";
  const g = air.createLinearGradient(0, 0, w, 0);
  for (const [at, a] of [[0.24, 0.42], [0.42, 1], [0.58, 1], [0.76, 0.42]]) g.addColorStop(at, `rgba(0,0,0,${a})`);
  air.fillStyle = g;
  air.fillRect(0, 0, w, h);
  ctx.drawImage(el, 0, 0);
}

const urls = new Map<Fall, string>();
/** Dress the layer over a window (two <i> in a .fall) for what comes down there, or take it off. */
export function dress(el: HTMLElement, fall: Fall) {
  const look = LOOKS[fall];
  if (!look) {
    delete el.dataset.fall;
    return;
  }
  let url = urls.get(fall);
  if (!url) urls.set(fall, (url = `url(${tile(fall, Math.min(3, Math.max(2, window.devicePixelRatio || 1)))?.toDataURL() ?? ""})`));
  const [w, h] = SIDES[look.kind];
  el.style.setProperty("--tile", url);
  el.style.setProperty("--wide", `${w}px`);
  el.style.setProperty("--tall", `${h}px`);
  el.style.setProperty("--pace", `${look.pace}s`);
  el.dataset.fall = fall;
}
