/**
 * Our own toy banknotes, one a currency: its color, a lace of fine lines like the ones real notes are
 * made of (drawn by arithmetic, copied from none), and a gold coin with its sign. On the page and in
 * the picture people send.
 */
import type { Code } from "../money";
import { round } from "../round";
import { css, hex, mix, type Rgb } from "../clock/sky";

export type Note = {
  /** deep, main and light: white words stand on the first two */
  ink: [deep: string, main: string, light: string];
  /** what its coin says */
  sign: string;
  /** how many petals its lace has: each its own */
  petals: number;
};
export const NOTES: Record<Code, Note> = {
  CAD: { ink: ["#432a9c", "#7a4fd0", "#c79bff"], sign: "C$", petals: 7 },
  CNY: { ink: ["#97132a", "#d23540", "#ffa07a"], sign: "¥", petals: 9 },
  USD: { ink: ["#0f5636", "#22804f", "#9fe0a8"], sign: "$", petals: 8 },
  HKD: { ink: ["#6b400a", "#9c6614", "#ffd97a"], sign: "HK$", petals: 6 },
  EUR: { ink: ["#173f96", "#2f6fd2", "#9fd0ff"], sign: "€", petals: 12 },
  GBP: { ink: ["#0a4f5a", "#157f8a", "#93e6da"], sign: "£", petals: 5 },
  JPY: { ink: ["#50301f", "#94664a", "#f0c49a"], sign: "円", petals: 16 },
  KRW: { ink: ["#8a3806", "#bd560f", "#ffc478"], sign: "₩", petals: 10 },
  TWD: { ink: ["#232f7c", "#4c62c9", "#b9c6ff"], sign: "NT$", petals: 11 },
  SGD: { ink: ["#851a54", "#c03f80", "#ffb3d2"], sign: "S$", petals: 13 },
  AUD: { ink: ["#41590c", "#637f16", "#dbee7a"], sign: "A$", petals: 14 },
};
const WHITE: Rgb = [255, 255, 255];

/** A rosette: ten turns of one wavy ring. */
function lace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petals: number, color: Rgb, alpha: number, line: number) {
  ctx.lineWidth = line;
  ctx.strokeStyle = css(color, alpha);
  const steps = petals * 30;
  for (let k = 0; k < 10; k++) {
    const turn = (k * Math.PI) / 5;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const d = r * (0.66 + 0.26 * Math.cos(petals * t + turn) + 0.08 * Math.cos(2 * petals * t - 2 * turn));
      ctx.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d);
    }
    ctx.stroke();
  }
}

export function paintCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, sign: string, font: string) {
  const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  rim.addColorStop(0, "#fff3c4");
  rim.addColorStop(0.45, "#f7c64a");
  rim.addColorStop(1, "#c98a14");
  ctx.save();
  ctx.shadowColor = "rgba(10, 8, 30, 0.4)";
  ctx.shadowBlur = r * 0.36;
  ctx.shadowOffsetY = r * 0.14;
  const round = (size: number, fill: CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 7);
    ctx.fill();
  };
  round(r, rim);
  ctx.restore();
  const step = ctx.createLinearGradient(x, y - r, x, y + r);
  step.addColorStop(0, "#e8a92c");
  step.addColorStop(1, "#ffdf80");
  round(r * 0.8, step);
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r * 0.8);
  face.addColorStop(0, "#ffe795");
  face.addColorStop(1, "#f3b93a");
  round(r * 0.74, face);
  ctx.font = `700 ${r * (sign.length > 2 ? 0.56 : sign.length > 1 ? 0.74 : 1.02)}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255, 246, 206, 0.9)";
  ctx.fillText(sign, x, y + r * 0.075);
  ctx.fillStyle = "#8a5406";
  ctx.fillText(sign, x, y + r * 0.03);
}

/** Fill (0, 0, w, h) with a currency's note; `k` is how much larger than on a phone it's drawn. */
export function paintNote(ctx: CanvasRenderingContext2D, w: number, h: number, code: Code, font: string, k = 1) {
  const { ink, sign, petals } = NOTES[code];
  const [deep, main, light] = ink.map(hex);
  const base = ctx.createLinearGradient(0, 0, w, h * 0.6);
  base.addColorStop(0, css(deep));
  base.addColorStop(0.55, css(main));
  base.addColorStop(1, css(mix(main, deep, 0.25)));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const cx = w * 0.47;
  const cy = h / 2;
  const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 1.1);
  bloom.addColorStop(0, css(light, 0.3));
  bloom.addColorStop(1, css(light, 0));
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 0.6 * k;
  ctx.strokeStyle = css(light, 0.17);
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    for (let x = -4; x <= w / k + 4; x += 5) ctx.lineTo(x * k, h * (i / 25) + (Math.sin(x / 31 + i * 0.42 + petals) * 6 + Math.sin(x / 13 - i * 0.3) * 2.2) * k);
    ctx.stroke();
  }
  lace(ctx, cx, cy, Math.max(h * 0.74, 48 * k), petals, light, 0.5, 0.55 * k);
  lace(ctx, cx, cy, Math.max(h * 0.36, 24 * k), petals + 3, WHITE, 0.3, 0.55 * k);
  ctx.strokeStyle = css(WHITE, 0.32);
  ctx.lineWidth = 0.8 * k;
  ctx.beginPath();
  round(ctx, 5 * k, 5 * k, w - 10 * k, h - 10 * k, 18 * k);
  ctx.stroke();
  const shine = ctx.createLinearGradient(0, 0, 0, h);
  shine.addColorStop(0, css(WHITE, 0.16));
  shine.addColorStop(0.4, css(WHITE, 0));
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, w, h);
  paintCoin(ctx, 40 * k, cy, Math.min(22 * k, h * 0.31), sign, font);
}
