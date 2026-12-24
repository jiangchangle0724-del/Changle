/** 端稳了: how it ended, as a picture to send round: the golden bowl, whose it is, and the night's three records. */
import QRCode from "qrcode";
import { recapDate, recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { handOut } from "../../lib/handOut";

export type Poster = { lang: Lang; title: string; sub: string; lines: { label: string; say: string }[]; gold: boolean };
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
  const [night, moon, muted, paper, coral, cyan, gold, display, body] = ["color-bg", "color-text", "color-text-2", "color-paper", "gel-coral", "gel-cyan", "gel-amber", "font-display", "font-text"].map(token);
  const [bowl, who, qr] = await Promise.all([
    load(p.gold ? "/art/v1/spill/gold.webp" : "/art/v1/spill/bowl.webp"),
    load("/art/v1/spill/calm.webp"),
    QRCode.toCanvas(recapLink("dont-spill"), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: paper } }),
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
  glow(540, 520, 700, gold, 34);
  glow(80, 1200, 700, coral, 26);
  glow(1040, 160, 620, cyan, 22);
  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  text(zh ? "端稳了 · Don't Spill" : "Don't Spill · 端稳了", 540, 76, 34, muted, 900, body, "center");
  text(p.title, 540, 168, 104, gold, 940, display, "center");
  text(p.sub, 540, 256, 38, moon, 900, body, "center");
  if (bowl) g.drawImage(bowl, 270, 310, 540, 540);
  g.beginPath();
  g.arc(540, 580, 232, 0, Math.PI * 2);
  g.fillStyle = coral;
  g.fill();
  if (who) g.drawImage(who, 390, 410, 300, 300);
  p.lines.slice(0, 3).forEach((l, i) => {
    const y = 890 + i * 96;
    g.beginPath();
    g.roundRect(90, y, 900, 82, 26);
    g.fillStyle = `color-mix(in srgb, ${paper} 9%, ${night})`;
    g.fill();
    text(l.label, 124, y + 42, 30, muted, 330);
    text(l.say, 956, y + 42, 38, moon, 480, display, "right");
  });
  text("changle.ca", 90, 1270, 58, token("gel-violet"), 460, display);
  text(zh ? "扫码端一碗，看谁的手最稳" : "Scan to play. Whose hands are steadiest?", 92, 1328, 30, muted, 640);
  text(recapDate(Date.now()), 92, 1376, 26, muted, 300);
  g.drawImage(qr, W - 90 - 200, 1200, 200, 200);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-dont-spill-${recapDate(Date.now())}.png`, { type: "image/png" });
}
export const sharePoster = async (p: Poster): Promise<boolean> => handOut(await draw(p), { lang: p.lang, title: p.lang === "zh" ? "端稳了" : "Don't Spill" });
