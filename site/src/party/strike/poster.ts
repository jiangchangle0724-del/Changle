/** 趁热打铁: how it ended, as a picture to send round: the table as it stands with its iron flowers up, who won, who did best, and the way to it. */
import QRCode from "qrcode";
import { recapDate, recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { handOut } from "../../lib/handOut";
import { TOGETHER, type Best, type Outcome, type StrikeMode } from "../../shared/strike/rules";
import { BEST, endTitle, MODE_NAME, sizeName } from "./say";

export type Poster = { lang: Lang; shot: HTMLCanvasElement | null; title?: string; result: Outcome; mode: StrikeMode; n: number; lines: { k: Best; who: string; v: number }[] };
const W = 1080;
const H = 1440;

async function draw(p: Poster): Promise<File> {
  const zh = p.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const [night, moon, muted, paper, gold, jade, violet, display, body] = ["color-bg", "color-text", "color-text-2", "color-paper", "gel-amber", "gel-jade", "gel-violet", "font-display", "font-text"].map(token);
  const [qr] = await Promise.all([QRCode.toCanvas(recapLink("strike-while-hot"), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: paper } }), document.fonts.ready]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = night;
  g.fillRect(0, 0, W, H);
  if (p.shot) {
    // the table over the whole sheet, its middle kept
    const k = Math.max(W / p.shot.width, H / p.shot.height);
    const [w, h] = [p.shot.width * k, p.shot.height * k];
    g.drawImage(p.shot, (W - w) / 2, (H - h) * 0.35, w, h);
  }
  const shade = (y0: number, y1: number, a: number, b: number) => {
    const f = g.createLinearGradient(0, y0, 0, y1);
    f.addColorStop(0, `color-mix(in srgb, ${night} ${a}%, transparent)`);
    f.addColorStop(1, `color-mix(in srgb, ${night} ${b}%, transparent)`);
    g.fillStyle = f;
    g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
  };
  shade(0, 420, 82, 0);
  shade(620, H, 0, 96);
  const text = (s: string, x: number, y: number, size: number, color: string, width: number, font = body, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = `800 ${size}px ${font}`;
    const w = g.measureText(s).width;
    if (w > width) g.font = `800 ${Math.floor((size * width) / w)}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  const { over } = p.result;
  const tone = over === 1 ? jade : gold;
  text(zh ? "趁热打铁 · Strike While Hot" : "Strike While Hot · 趁热打铁", 540, 76, 34, moon, 900, body, "center");
  text(p.title ?? endTitle(p.result, zh), 540, 176, 104, tone, 940, display, "center");
  const both = TOGETHER[p.mode];
  text([MODE_NAME[p.mode][p.lang], sizeName(p.n, both, zh), !both && `${p.result.score[0]} : ${p.result.score[1]}`].filter(Boolean).join(" · "), 540, 270, 40, moon, 900, body, "center");
  const top = 1150 - p.lines.length * 84;
  p.lines.forEach((l, i) => {
    const y = top + i * 84;
    g.beginPath();
    g.roundRect(90, y, 900, 70, 24);
    g.fillStyle = `color-mix(in srgb, ${night} 72%, transparent)`;
    g.fill();
    text(BEST[l.k].name[p.lang], 124, y + 36, 30, muted, 280);
    text(`${l.who}  ${BEST[l.k].say(l.v, zh)}`, 956, y + 36, 36, moon, 540, display, "right");
  });
  text("changle.ca", 90, 1270, 58, violet, 460, display);
  text(zh ? "扫码，点着你的炉子" : "Scan, and light your forge", 92, 1328, 30, moon, 640);
  text(recapDate(Date.now()), 92, 1376, 26, muted, 300);
  g.drawImage(qr, W - 90 - 200, 1200, 200, 200);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-strike-while-hot-${recapDate(Date.now())}.png`, { type: "image/png" });
}
export const sharePoster = async (p: Poster): Promise<boolean> => handOut(await draw(p), { lang: p.lang, title: p.lang === "zh" ? "趁热打铁" : "Strike While Hot" });
