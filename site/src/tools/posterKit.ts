/**
 * What the tools' share pictures have in common: 1080 by 1440 (小红书's own shape, and a phone shows it
 * whole), cream paper, the headline and 骰子团子 on top, changle.ca and a code to scan at the foot.
 */
import QRCode from "qrcode";
import type { Lang, T } from "../i18n";
import { art } from "../lib/art";
import { round } from "./round";

export const WIDE = 1080;
export const TALL = 1440;
export const EDGE = 56;
/** where a tool's own part goes */
export const BODY = { top: 236, bottom: TALL - 254 };

/** Strips one under another, as tall as there's room for and no taller than `max`, in the middle of what's left over. */
export function strips(n: number, gap: number, max: number) {
  const room = BODY.bottom - BODY.top;
  const high = Math.min(max, (room - gap * (n - 1)) / n);
  const top = BODY.top + Math.max(0, room - n * high - gap * (n - 1)) * 0.4;
  return { high, at: (i: number) => top + i * (high + gap) };
}

export type Ink = { night: string; paper: string; cream: string; cream2: string; soft: string; amber: string; display: string; text: string };

/** The page's own colors and fonts, as a canvas wants them. */
export function inks(): Ink {
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  return { night: token("night"), paper: token("color-paper"), cream: "#fffaf1", cream2: "#fff2dc", soft: "#4b4a5a", amber: token("gel-amber"), display: token("font-display"), text: token("font-text") };
}

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const im = new Image();
    im.onload = () => done(im);
    im.onerror = () => done(null);
    im.src = src;
  });

/** Words on one line, a size smaller each time until they fit. */
export function say(ctx: CanvasRenderingContext2D, words: string, x: number, y: number, o: { size: number; weight?: number; font: string; color: string; width: number; align?: CanvasTextAlign }) {
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = o.color;
  let size = o.size;
  const set = () => (ctx.font = `${o.weight ?? 700} ${size}px ${o.font}`);
  set();
  while (size > o.size * 0.5 && ctx.measureText(words).width > o.width) {
    size -= 1;
    set();
  }
  ctx.fillText(words, x, y);
  return ctx.measureText(words).width;
}

export async function poster(o: { lang: Lang; title: string; under: string; face: "wave" | "cheer" | "wow" | "idle"; link: string; scan: T; /** whose data it shows */ credit?: T; body: (ctx: CanvasRenderingContext2D, ink: Ink) => void }) {
  const ink = inks();
  const [face, qr] = await Promise.all([
    load(art("mascot", o.face)),
    QRCode.toCanvas(o.link, { margin: 0, scale: 8, errorCorrectionLevel: "M", color: { dark: "#0e0c22", light: "#ffffff" } }),
    document.fonts?.load(`600 60px "Unbounded Variable"`).catch(() => []),
    document.fonts?.load(`700 40px "Figtree Variable"`).catch(() => []),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = TALL;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const paper = ctx.createLinearGradient(0, 0, 0, TALL);
  paper.addColorStop(0, ink.cream);
  paper.addColorStop(1, ink.cream2);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, WIDE, TALL);
  if (face) ctx.drawImage(face, WIDE - EDGE - 176, 34, 190, 190);
  say(ctx, o.title, EDGE, 122, { size: 66, weight: 800, font: ink.display, color: ink.night, width: WIDE - 2 * EDGE - 200 });
  say(ctx, o.under, EDGE, 186, { size: 36, weight: 600, font: ink.text, color: ink.soft, width: WIDE - 2 * EDGE - 200 });

  ctx.save();
  o.body(ctx, ink);
  ctx.restore();

  const code = 150;
  const y = TALL - 196;
  ctx.fillStyle = ink.paper;
  ctx.beginPath();
  round(ctx, WIDE - EDGE - code - 28, y - 14, code + 28, code + 28, 26);
  ctx.fill();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, WIDE - EDGE - code - 14, y, code, code);
  ctx.imageSmoothingEnabled = true;
  say(ctx, "changle.ca", EDGE, y + 66, { size: 56, weight: 700, font: ink.display, color: ink.night, width: 640 });
  say(ctx, o.scan[o.lang], EDGE, y + 124, { size: 34, weight: 600, font: ink.text, color: ink.soft, width: 720 });
  if (o.credit) say(ctx, o.credit[o.lang], EDGE, y + 164, { size: 24, weight: 600, font: ink.text, color: ink.soft, width: 720 });
  return canvas;
}
