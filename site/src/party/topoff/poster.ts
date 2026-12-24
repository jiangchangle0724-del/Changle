/** 顶住了: how it ended, as a picture to send round: the two tubs, who won, and the night's three titles. */
import QRCode from "qrcode";
import { recapDate, recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { handOut } from "../../lib/handOut";
import type { Side } from "../../shared/topoff/rules";
import { sideName } from "./say";

export type Poster = { lang: Lang; title: string; sub: string; ml: Record<Side, number>; most: number; win: Side | null; solo?: Side; lines: { label: string; who: string; say: string }[] };
const W = 1080;
const H = 1440;
const load = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });

async function draw(p: Poster): Promise<File> {
  const zh = p.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const [night, moon, muted, paper, pink, mint, gold, display, body] = ["color-bg", "color-text", "color-text-2", "color-paper", "gel-pink", "gel-mint", "gel-amber", "font-display", "font-text"].map(token);
  const juice: Record<Side, string> = { pink, mint };
  const [who, qr] = await Promise.all([
    load("/art/v1/topoff/carry.webp"),
    QRCode.toCanvas(recapLink("top-it-off"), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: paper } }),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = night;
  g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string, much: number) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `color-mix(in srgb, ${color} ${much}%, transparent)`);
    f.addColorStop(1, `color-mix(in srgb, ${color} 0%, transparent)`);
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
  };
  glow(120, 620, 760, pink, 36);
  glow(960, 620, 760, mint, 32);
  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  text(zh ? "顶住了 · Top It Off" : "Top It Off · 顶住了", 540, 76, 34, muted, 900, body, "center");
  text(p.title, 540, 168, 100, p.win ? juice[p.win] : gold, 940, display, "center");
  text(p.sub, 540, 256, 38, moon, 900, body, "center");

  const tub = (side: Side, cx: number) => {
    const [top, bottom, a, b] = [430, 760, 150, 116];
    const shape = () => {
      g.beginPath();
      g.moveTo(cx - a, top);
      g.lineTo(cx - b, bottom - 30);
      g.quadraticCurveTo(cx - b + 4, bottom, cx - b + 34, bottom);
      g.lineTo(cx + b - 34, bottom);
      g.quadraticCurveTo(cx + b - 4, bottom, cx + b, bottom - 30);
      g.lineTo(cx + a, top);
      g.closePath();
    };
    g.save();
    shape();
    g.fillStyle = `color-mix(in srgb, ${paper} 8%, transparent)`;
    g.fill();
    g.clip();
    const y = bottom - (bottom - top) * 0.92 * Math.min(1, p.ml[side] / Math.max(1, p.most));
    const f = g.createLinearGradient(0, y, 0, bottom);
    f.addColorStop(0, juice[side]);
    f.addColorStop(1, `color-mix(in srgb, ${juice[side]} 60%, ${night})`);
    g.fillStyle = f;
    if (p.ml[side] > 0) {
      g.beginPath();
      g.moveTo(cx - a, bottom);
      for (let i = 0; i <= 30; i++) g.lineTo(cx - a + (i / 30) * a * 2, y + Math.sin(i / 2.4) * 5);
      g.lineTo(cx + a, bottom);
      g.fill();
    }
    g.restore();
    shape();
    g.lineWidth = 9;
    g.lineJoin = "round";
    g.strokeStyle = p.win === side ? gold : `color-mix(in srgb, ${paper} 70%, transparent)`;
    g.stroke();
    text(`${p.ml[side]} ml`, cx, 806, 54, moon, 330, display, "center");
    if (!p.solo) text(sideName(side, zh), cx, 856, 30, juice[side], 300, body, "center");
  };
  if (p.solo) {
    tub(p.solo, 660);
    if (who) g.drawImage(who, 160, 400, 380, 380);
  } else {
    tub("pink", 230);
    tub("mint", 850);
    if (who) g.drawImage(who, 370, 420, 340, 340);
  }
  p.lines.slice(0, 3).forEach((l, i) => {
    const y = 900 + i * 92;
    g.beginPath();
    g.roundRect(90, y, 900, 78, 26);
    g.fillStyle = `color-mix(in srgb, ${paper} 9%, ${night})`;
    g.fill();
    text(l.label, 124, y + 40, 30, muted, 300);
    text(`${l.who} ${l.say}`, 956, y + 40, 36, moon, 520, display, "right");
  });
  text("changle.ca", 90, 1270, 58, token("gel-violet"), 460, display);
  text(zh ? "扫码，手机顶头上试试" : "Scan, and put your phone on your head", 92, 1328, 30, muted, 640);
  text(recapDate(Date.now()), 92, 1376, 26, muted, 300);
  g.drawImage(qr, W - 90 - 200, 1200, 200, 200);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-top-it-off-${recapDate(Date.now())}.png`, { type: "image/png" });
}
export const sharePoster = async (p: Poster): Promise<boolean> => handOut(await draw(p), { lang: p.lang, title: p.lang === "zh" ? "顶住了" : "Top It Off" });
